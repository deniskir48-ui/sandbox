"""Makes what search engines and messengers read: public/p/<id>.html, public/year/<year>.html, public/og/<id>.jpg, sitemap.xml, robots.txt,
and public/day/<id>-born.ics, <id>-died.ics: a person's day for a visitor's calendar.
Wrangler runs it before every deploy. Nothing it makes is kept in git. The address of the site: SITE below, or the SITE variable."""
import calendar,datetime,json,html,os,pathlib,re,sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw,ImageFont,ImageFilter
SITE=os.environ.get("SITE","https://alightstillon.com").rstrip("/")
H=pathlib.Path(__file__).parent;PUB=H.parent/"public"
load=lambda f:[json.loads(l.strip().rstrip(",")) for l in (PUB/f).read_text("utf8").splitlines() if l.startswith("{")]
P=load("people.js");BY={p["id"]:p for p in P};T=(PUB/"index.html").read_text("utf8");e=html.escape
MON="January February March April May June July August September October November December".split()
KIND=dict(music="Music",film="Film",word="Books",stage="Art and stage",science="Science",sport="Sport")
WALL=dict(music="#8a3b33",film="#3d5f66",word="#a0662c",stage="#75435a",science="#56557a",sport="#4a6644")
def long(d):y,m,k=d.split("-");return f"{MON[int(m)-1]} {int(k)}, {int(y)}"
YOUNG=len(P)<450 # a young city has a street for every decade, see app.js
street=lambda p:"old-town" if YOUNG and p["died"]<"1950" else f"{p['died'][:3]}0s" if YOUNG or p["died"]<"1950" else p["died"][:4]
sname=lambda s:"Old town" if s=="old-town" else s+" Street"
died=lambda p:p.get("diedAbout") or long(p["died"])
years=lambda p:f"{int(p['born'][:4])}–{int(p['died'][:4])}"
ST={}
for p in sorted(P,key=lambda p:p["died"]):ST.setdefault(street(p),[]).append(p)
KEYS=sorted(ST,key=lambda k:0 if k=="old-town" else int(k[:4]))
def cut(s,n=158):return s if len(s)<=n else s[:n-1].rsplit(" ",1)[0].rstrip(" ,.;:")+"…"
def page(path,title,desc,body,ld,image,kind):
    s=T.replace("<head>",'<head>\n<base href="/">',1)
    s=re.sub(r"<title>.*?</title>",lambda m:f"<title>{e(title)}</title>",s,count=1);s=re.sub(r'<meta name="claude:search".*?>\n',"",s,count=1)
    for k,v in (('name="description"',desc),('property="og:title"',title),('property="og:description"',desc)):
        s,n=re.subn(rf'<meta {k} content="[^"]*">',lambda m:f'<meta {k} content="{e(v)}">',s,count=1);assert n==1,k
    s=re.sub(r'<meta property="og:image" content="[^"]*">\n|<link rel="canonical"[^>]*>\n',"",s)
    head=f'<link rel="canonical" href="{SITE}/{path}">\n<meta property="og:url" content="{SITE}/{path}">\n<meta property="og:type" content="{kind}">\n<meta property="og:site_name" content="A Light Still On">\n<meta property="og:image" content="{SITE}/{image}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False).replace("</","<\\/")}</script>\n'
    s=s.replace("</head>",head+"</head>",1).replace("<h1>A Light Still On</h1>",'<p class="logo"><a href="/">A Light Still On</a></p>',1)
    return s.replace("<body>",f'<body data-page="{path}">\n<main id="page">{body}</main>',1)
link=lambda p:f'<a href="/p/{p["id"]}">{e(p["name"])}</a>'
def person(p):
    s=street(p);n=[x for x in ST[s] if x is not p];n.sort(key=lambda x:abs(int(x["died"].replace("-",""))-int(p["died"].replace("-",""))))
    lst=lambda h,l:f"<h2>{h}</h2><ul>"+"".join(f"<li>{x}</li>" for x in l)+"</ul>" if l else ""
    age=int(p["died"][:4])-int(p["born"][:4])-(p["died"][5:]<p["born"][5:])
    img=f'<img src="/img/{p["id"]}.jpg" alt="{e(p["name"])}" width="400" height="500">' if (PUB/f"img/{p['id']}.jpg").exists() else ""
    wiki="https://en.wikipedia.org/wiki/"+p["wiki"].replace(" ","_")
    w=lambda x:(f'<a href="https://www.imdb.com/title/{x[2]}/">{e(x[0])}</a> ({x[1]})' if len(x)>2 and x[2] else e(x[0]))
    body=f'''<nav><a href="/">A Light Still On</a> / <a href="/year/{s}">{sname(s)}</a></nav>{img}<h1>{e(p["name"])}</h1><p>{e(p["who"])}<br>{long(p["born"])} – {died(p)}, aged {age}</p><p class="about">{e(p["about"])}</p>'''
    body+=lst(f"Songs to remember {e(p['name'])} by",[e(t)+("" if a==p["name"] else f", {e(a)}") for t,a in p.get("listen",[])])+lst("Watch",[w(x) for x in p.get("watch",[])])
    body+=lst("Read",[f'<a href="https://en.wikipedia.org/wiki/{e(b.replace(" ","_"))}">{e(t)}</a>' for t,b in p.get("read",[])])+f'<p><a href="{e(wiki)}">Life story on Wikipedia</a></p>'
    body+=lst(f"Also left in {'the ' if s.endswith('s') else ''}{s}",[link(x)+", "+e(x["who"].lower()) for x in n[:8]])
    ld=[{"@context":"https://schema.org","@type":"Person","name":p["name"],"description":p["who"],"birthDate":p["born"],"deathDate":"1945" if p.get("diedAbout") else p["died"],"url":f"{SITE}/p/{p['id']}","image":f"{SITE}/og/{p['id']}.jpg","sameAs":[wiki]+([f"https://www.imdb.com/name/{p['imdb']}/"] if p.get("imdb") else [])},
        {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"A Light Still On","item":SITE+"/"},{"@type":"ListItem","position":2,"name":sname(s),"item":f"{SITE}/year/{s}"},{"@type":"ListItem","position":3,"name":p["name"]}]}]
    return page(f"p/{p['id']}",f"{p['name']} ({years(p)}), in memory | A Light Still On",cut(f"{p['about']} Leave a light on for {p['name']}, then play a song, watch a film or write a few words."),body,ld,f"og/{p['id']}.jpg","profile")
def year(s):
    l=ST[s];i=KEYS.index(s);the="the years before 1950" if s=="old-town" else "the "+s if s.endswith("s") else s
    body=f'<nav><a href="/">A Light Still On</a></nav><h1>{sname(s)}</h1><p>People we lost in {the}: {len(l)} on this street. Every one has a window, and you can leave a light on.</p>'
    for k,v in KIND.items():
        x=[p for p in l if p["kind"]==k]
        if x:body+=f"<h2>{v}</h2><ul>"+"".join(f"<li>{link(p)} ({years(p)}), {e(p['who'].lower())}. {e(p['about'])}</li>" for p in x)+"</ul>"
    body+="<p>"+" ".join(f'<a href="/year/{KEYS[j]}">{sname(KEYS[j])}</a>' for j in(i-1,i+1) if 0<=j<len(KEYS))+"</p>"
    names=", ".join(p["name"] for p in l[:4])
    ld={"@context":"https://schema.org","@type":"ItemList","name":f"People we lost in {the}","itemListElement":[{"@type":"ListItem","position":n+1,"name":p["name"],"url":f"{SITE}/p/{p['id']}"} for n,p in enumerate(l)]}
    return page(f"year/{s}",f"Famous people who died in {the} | A Light Still On",cut(f"{names}{' and others' if len(l)>4 else ''}. Walk down {sname(s)} and leave a light on for someone whose work you love."),body,ld,"og/city.jpg","website")
# A day that comes back every year in the visitor's own calendar
def ics(p,k,today=None):
    today=today or datetime.date.today();y,m,d=map(int,p[k].split("-"));leap=(m,d)==(2,29)
    on=lambda n:datetime.date(n,m,calendar.monthrange(n,2)[1] if leap else d) # February 29 falls on the last day of February
    day=on(today.year) if on(today.year)>=today else on(today.year+1);url=f"{SITE}/p/{p['id']}"
    t=lambda s:s.replace("\\","\\\\").replace(";","\\;").replace(",","\\,").replace("\n","\\n")
    L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//A Light Still On//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",
       f"UID:{p['id']}-{k}@{SITE.split('//')[-1]}",f"DTSTAMP:{today:%Y%m%d}T000000Z",f"DTSTART;VALUE=DATE:{day:%Y%m%d}",f"DTEND;VALUE=DATE:{day+datetime.timedelta(1):%Y%m%d}",
       "RRULE:FREQ=YEARLY"+(";BYMONTH=2;BYMONTHDAY=-1" if leap else ""),f"SUMMARY:{t('Leave a light on for '+p['name'])}",f"DESCRIPTION:{t(('Born' if k=='born' else 'Died')+' '+long(p[k])+'.'+chr(10)+url)}",f"URL:{url}","TRANSP:TRANSPARENT",
       "BEGIN:VALARM","ACTION:DISPLAY",f"DESCRIPTION:{t('Leave a light on for '+p['name'])}","TRIGGER:PT9H","END:VALARM","END:VEVENT","END:VCALENDAR"]
    out=[]
    for l in L: # lines of the format are at most 75 bytes
        while len(l.encode())>75:
            n=74
            while len(l[:n].encode())>74:n-=1
            out.append(l[:n]);l=" "+l[n:]
        out.append(l)
    return "\r\n".join(out)+"\r\n"
# Pictures for links: the lit window
def F(n,s):return ImageFont.truetype(str(H/f"fonts/{n}.ttf"),s)
def fit(d,t,w,size):
    while size>34:
        f=F("YoungSerif",size);lines=[];cur=""
        for x in t.split():
            if d.textlength((cur+" "+x).strip(),font=f)<=w:cur=(cur+" "+x).strip()
            else:lines.append(cur);cur=x
        lines.append(cur)
        if len(lines)<=3 and all(d.textlength(x,font=f)<=w for x in lines) and "" not in lines:return f,lines,size
        size-=4
    return f,lines,size
def og(p):
    out=PUB/f"og/{p['id']}.jpg";src=PUB/f"img/{p['id']}.jpg"
    c=Image.new("RGB",(1200,630),WALL[p["kind"]]);d=ImageDraw.Draw(c)
    glow=Image.new("L",(1200,630));ImageDraw.Draw(glow).rectangle((60,50,480,580),fill=235);glow=glow.filter(ImageFilter.GaussianBlur(75))
    c.paste(Image.new("RGB",(1200,630),"#ffb84a"),(0,0),glow);d.rectangle((86,66,454,526),fill="#fff3d4")
    if src.exists():c.paste(Image.open(src).resize((344,430),Image.LANCZOS),(98,78))
    else:d.rectangle((98,78,442,508),fill="#b9c2c4");d.text((270,293),"".join(w[0] for w in p["name"].split()),font=F("YoungSerif",120),fill="#1d2a35",anchor="mm")
    d.rectangle((76,526,464,544),fill="#f6f1e6")
    for x in range(20,1200,40):d.ellipse((x-5,16,x+5,26),fill="#ffe9b0")
    f,lines,size=fit(d,p["name"],620,92);y=300-len(lines)*size*.6
    for l in lines:d.text((530,y),l,font=f,fill="#fff7e6");y+=size*1.12
    d.text((532,y+14),years(p),font=F("Figtree",40),fill="#ffd58a");d.text((532,540),"A Light Still On",font=F("YoungSerif",34),fill="#fff7e6")
    c.save(out,quality=80,optimize=True)
def city():
    c=Image.new("RGB",(1200,630));d=ImageDraw.Draw(c)
    stops=[(0,(30,36,64)),(.35,(109,74,92)),(.65,(184,103,79)),(1,(231,154,94))]
    for y in range(630):
        t=y/629;a,b=next((a,b) for a,b in zip(stops,stops[1:]) if t<=b[0]);k=(t-a[0])/(b[0]-a[0]);d.line((0,y,1200,y),fill=tuple(int(m+(n-m)*k) for m,n in zip(a[1],b[1])))
    d.text((600,120),"A Light Still On",font=F("YoungSerif",96),fill="#fff7e6",anchor="mm");d.text((600,205),"Every window belongs to someone we miss",font=F("Figtree",36),fill="#ffd58a",anchor="mm")
    x=0
    for ids,w in((("aretha-franklin","david-bowie","freddie-mercury"),WALL["music"]),(("audrey-hepburn","charlie-chaplin","robin-williams"),WALL["film"]),(("j-r-r-tolkien","maya-angelou","agatha-christie"),WALL["word"])):
        d.rectangle((x,300,x+400,630),fill=w);d.rectangle((x-4,284,x+404,306),fill="#f6f1e6")
        for q in range(x+20,x+400,36):d.ellipse((q-4,318,q+4,326),fill="#ffe9b0")
        for n,i in enumerate(ids):
            a=x+22+n*122;d.rectangle((a,346,a+112,486),fill="#ffd58a");c.paste(Image.open(PUB/f"img/{i}.jpg").resize((100,125)),(a+6,352))
        d.rectangle((x,540,x+400,630),fill="#2a1c20");x+=400
    c.save(PUB/"og/city.jpg",quality=85)
if __name__=="__main__":
    for x in("p","year","og","day"):(PUB/x).mkdir(exist_ok=True)
    keep={"p":set(BY),"year":set(ST),"og":set(BY)|{"city"},"day":{f"{p['id']}-{k}" for p in P for k in(("born",) if p.get("diedAbout") else ("born","died"))}}
    for k,v in keep.items():
        for f in (PUB/k).iterdir():
            if f.stem not in v:f.unlink() # someone was taken out of people.txt
    for p in P:(PUB/f"p/{p['id']}.html").write_text(person(p),"utf8")
    for f in keep["day"]:(PUB/f"day/{f}.ics").write_bytes(ics(BY[f[:-5]],f[-4:]).encode())
    for s in KEYS:(PUB/f"year/{s}.html").write_text(year(s),"utf8")
    todo=[p for p in P if not (PUB/f"og/{p['id']}.jpg").exists() or ((PUB/f"img/{p['id']}.jpg").exists() and (PUB/f"img/{p['id']}.jpg").stat().st_mtime>(PUB/f"og/{p['id']}.jpg").stat().st_mtime)]
    with ProcessPoolExecutor() as x:list(x.map(og,todo,chunksize=20))
    city()
    urls=["/"]+[f"/year/{s}" for s in KEYS]+[f"/p/{p['id']}" for p in P]
    (PUB/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+"\n".join(f"<url><loc>{SITE}{u}</loc></url>" for u in urls)+"\n</urlset>\n","utf8")
    (PUB/"robots.txt").write_text(f"User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: {SITE}/sitemap.xml\n","utf8")
    print(f"{len(P)} people, {len(KEYS)} streets, {len(todo)} new pictures, address {SITE}")
