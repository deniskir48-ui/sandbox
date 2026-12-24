"""people.txt + Wikidata -> ../people.js (dates, IMDb ids, checked Wikipedia titles) and work/images.json.
Run: python3 build.py   Titles that Wikidata does not know are printed: fix them in people.txt."""
import json,time,subprocess,re,unicodedata,urllib.parse as U,pathlib,sys
H=pathlib.Path(__file__).parent;W=H/"work";W.mkdir(exist_ok=True)
rows=[l.split("|") for l in (H/"people.txt").read_text("utf8").splitlines() if l and l[0]!="#"]
bad=[r[0] for r in rows if len(r)!=7]
if bad: sys.exit(f"wrong number of columns: {bad}")
def sparql(titles,body,sel):
    out=[]
    for i in range(0,len(titles),60):
        v=" ".join(json.dumps(t,ensure_ascii=False)+"@en" for t in titles[i:i+60])
        q=f"SELECT ?t {sel} WHERE{{VALUES ?t{{{v}}} ?a schema:name ?t;schema:isPartOf <https://en.wikipedia.org/>;schema:about ?p. {body}}}"
        for n in range(3):
            r=subprocess.run(["curl","-s","--fail","-m","30","-A","memorial-site-build/1.0 (static site script)","-H","Accept: application/sparql-results+json","--data-urlencode","query="+q,"https://query.wikidata.org/sparql"],capture_output=True)
            if not r.returncode:break
            time.sleep(12)
        if r.returncode: sys.exit("Wikidata refused, try again in a minute")
        out+=[{k:x["value"] for k,x in b.items()} for b in json.loads(r.stdout)["results"]["bindings"]]
    return out
split=lambda s:[x.strip() for x in s.split(";") if x.strip()]
short=lambda t:re.sub(r" \([^)]*\)$","",t)
slug=lambda t:re.sub(r"[^a-z0-9]+","-",unicodedata.normalize("NFKD",short(t)).encode("ascii","ignore").decode().lower()).strip("-")
# Wikidata gives two dates for these; the ones used by Wikipedia:
DATES={"Marilyn Monroe": ["1926-06-01", "1962-08-04"], "Gene Hackman": ["1930-01-30", "2025-02-18"], "Anna Pavlova": ["1881-02-12", "1931-01-23"], "Bonnie Tyler": ["1951-06-08", "2026-07-08"], "Roger Allers": ["1949-06-29", "2026-01-17"], "Alexander McQueen": ["1969-03-17", "2010-02-11"], "Marcello Mastroianni": ["1924-09-26", "1996-12-19"], "Bessie Smith": ["1892-04-15", "1937-09-26"], "Maria Montessori": ["1870-08-31", "1952-05-06"], "Shirley Jackson": ["1916-12-14", "1965-08-08"], "Jacques Tati": ["1907-10-09", "1982-11-05"], "Michael Ende": ["1929-11-12", "1995-08-28"], "Roy Lichtenstein": ["1923-10-27", "1997-09-29"], "Tito Puente": ["1923-04-20", "2000-05-31"], "John Lee Hooker": ["1912-08-22", "2001-06-21"], "Miriam Makeba": ["1932-03-04", "2008-11-09"], "Les Paul": ["1915-06-09", "2009-08-12"], "Chinua Achebe": ["1930-11-16", "2013-03-21"], "Percy Sledge": ["1940-11-25", "2015-04-14"], "George Martin": ["1926-01-03", "2016-03-08"], "I. M. Pei": ["1917-04-26", "2019-05-16"], "Seiji Ozawa": ["1935-09-01", "2024-02-06"], "Umm Kulthum": ["1898-12-31", "1975-02-03"]}
ABOUT={"Anne Frank":"February or March 1945"}  # the exact day is not known, so no anniversary
BLANK={"curtis-mayfield"}  # the photo on Commons is an empty file
YEARS={"My Left Foot":"1989"}  # wrong in Wikidata
P={}
for x in sparql([r[0] for r in rows],"OPTIONAL{?p wdt:P569 ?b} OPTIONAL{?p wdt:P570 ?d} OPTIONAL{?p wdt:P18 ?i} OPTIONAL{?p wdt:P345 ?m}","?b ?d ?i ?m"):P.setdefault(x["t"],[]).append(x)
films=sorted({f for r in rows for f in split(r[5]) if not f.startswith("yt:")});books=sorted({b for r in rows for b in split(r[6])})
F={}
for x in sparql(films,"OPTIONAL{?p wdt:P345 ?m} OPTIONAL{?p wdt:P577 ?y} OPTIONAL{?p wdt:P580 ?s}","?m ?y ?s"):
    f=F.setdefault(x["t"],{});y=x.get("y",x.get("s","9999"))[:4]
    if x.get("m","").startswith("tt"):f["m"]=x["m"]
    f["y"]=min(f.get("y","9999"),y)
B={x["t"] for x in sparql(books,"","?p")}
out=[];img={}
for t,kind,who,about,songs,watch,read in rows:
    c=P.get(t)
    if not c or not all(k in c[0] for k in "bd"):print("PERSON?",t,c);continue
    ds=sorted({(x["b"][:10],x["d"][:10]) for x in c})
    if t in DATES:ds=[DATES[t]]
    if len(ds)>1:print("dates",t,ds)
    i=slug(t);p=dict(id=i,name=short(t),wiki=t,imdb=c[0].get("m",""),born=ds[-1][0],died=ds[-1][1],kind=kind,who=who,about=about)
    if t in ABOUT:p["diedAbout"]=ABOUT[t]
    if "i" in c[0] and i not in BLANK:img[i]=U.unquote(c[0]["i"].split("FilePath/")[1])
    else:print("noimage",t)
    if songs:p["listen"]=[(s.split("~")+[p["name"]])[:2] for s in split(songs)]
    w=[]
    for f in split(watch):
        if f.startswith("yt:"):w.append([f[3:]]);continue
        m=F.get(f,{})
        if "m" not in m:print("FILM?",f,m)
        yr=re.search(r"\((\d{4}) ",f)
        w.append([short(f),YEARS[f] if f in YEARS else yr[1] if yr else m.get("y","").replace("9999",""),m.get("m","")])
    if w:p["watch"]=w
    if read:
        for b in split(read):
            if b not in B:print("BOOK?",b)
        p["read"]=[[short(b),b] for b in split(read)]
    out.append(p)
(H.parent/"public/people.js").write_text("// Built by tools/build.py from tools/people.txt. Edit people.txt, not this file.\nwindow.PEOPLE = [\n"+",\n".join(json.dumps(p,ensure_ascii=False) for p in out)+"\n];\n","utf8")
(W/"images.json").write_text(json.dumps(img,ensure_ascii=False,indent=0),"utf8")
(H.parent/"worker/ids.json").write_text(json.dumps([p["id"] for p in out])+"\n","utf8")
days={p[k][5:] for p in out for k in("born","died")}
print(len(out),"people,",len(days),"days covered")
