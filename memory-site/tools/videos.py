"""Finds YouTube videos for the songs in people.js: Wikidata (P1651), then checks each one with YouTube's oEmbed. -> ../archive/videos.js"""
import json,re,subprocess,sys,time,unicodedata,urllib.parse as U,pathlib
from concurrent.futures import ThreadPoolExecutor
H=pathlib.Path(__file__).parent;UA="memorial-site-build/1.0 (static site script)"
P=[json.loads(l.strip().rstrip(",")) for l in (H.parent/"archive/people.js").read_text("utf8").splitlines() if l.startswith("{")]
def N(s):
    s=unicodedata.normalize("NFKD",re.sub(r"\([^)]*\)","",s)).encode("ascii","ignore").decode().lower().replace("&","and")
    return re.sub(r"[^a-z0-9]+","",s)
songs=[(p["id"],p["wiki"],t,a) for p in P for t,a in p.get("listen",[])]
# exact song titles as English labels, with any performer; matched to our performer below
want=sorted({v for _,_,t,_ in songs for v in(t,t.replace("'","’"),re.sub(r"^\([^)]*\) ","",t))})
def q(ts):
    v=" ".join(json.dumps(t,ensure_ascii=False)+"@en" for t in ts)
    s=f"SELECT ?t ?v ?al WHERE{{VALUES ?t{{{v}}} ?s rdfs:label ?t;wdt:P1651 ?v;wdt:P175 ?a. ?a rdfs:label ?al FILTER(lang(?al)='en')}}"
    for n in range(3):
        r=subprocess.run(["curl","-s","--fail","-m","30","-A",UA,"-H","Accept: application/sparql-results+json","--data-urlencode","query="+s,"https://query.wikidata.org/sparql"],capture_output=True)
        if r.returncode==0:return [{k:x["value"] for k,x in b.items()} for b in json.loads(r.stdout)["results"]["bindings"]]
        time.sleep(6)
    print("Wikidata refused a batch");return []
with ThreadPoolExecutor(2) as x:R=[r for l in x.map(q,[want[i:i+70] for i in range(0,len(want),70)]) for r in l]
cand={}
for i,w,t,a in songs:
    names={N(a),N(a.split(" & ")[0]),N(next(p["name"] for p in P if p["id"]==i))}
    for r in R:
        if N(r["t"])==N(t) and any(n and (n in N(r["al"]) or N(r["al"]) in n) for n in names):cand.setdefault((i,t),[]).append(r["v"])
def ok(v):
    r=subprocess.run(["curl","-s","-m","15","-w","\n%{http_code}","https://www.youtube.com/oembed?format=json&url="+U.quote("https://www.youtube.com/watch?v="+v)],capture_output=True,text=True).stdout.rsplit("\n",1)
    return (r[1],json.loads(r[0]) if r[1]=="200" else None)
ids=sorted({v for l in cand.values() for v in l})
with ThreadPoolExecutor(4) as x:st=dict(zip(ids,x.map(ok,ids)))
LABELS=r"VEVO$| - Topic$|Official$|^(RHINO|Chrysalis Records|emimusic|SearchlightPictures|WhamVEVO)$"
art={(i,t):a for i,_,t,a in songs};name={p["id"]:p["name"] for p in P}
def ours(i,t,v):
    """Only official channels, and only when the artist is named in the title or the channel."""
    d=st[v][1]
    if not d or re.search(r"wrote|cover|lyrics|karaoke",d["title"],re.I):return False
    who=[N(x) for x in(art[i,t],name[i],art[i,t].split(" & ")[0])];ch=N(d["author_name"]);both=N(d["title"])+ch
    return any(w in both for w in who) and bool(re.search(LABELS,d["author_name"]) or any(w in ch for w in who)) and "Bocelli" not in d["title"]
out={}
for (i,t),l in cand.items():
    for v in dict.fromkeys(l):
        if ours(i,t,v):out.setdefault(i,{})[t]=v;break
(H.parent/"archive/videos.js").write_text("// Built by tools/videos.py: song -> YouTube video.\nwindow.VIDEOS = "+json.dumps(out,ensure_ascii=False,indent=0)+";\n","utf8")
print("songs",len(songs),"found",sum(map(len,out.values())),"people",len(out),"of",sum("listen" in p for p in P),"codes",{c:sum(s[0]==c for s in st.values()) for c in {s[0] for s in st.values()}})
(H/"work/vt.txt").write_text("\n".join(f"{i} | {t} | {v} | {st[v][1]['title']} | {st[v][1]['author_name']}" for i,d in out.items() for t,v in d.items()),"utf8")
