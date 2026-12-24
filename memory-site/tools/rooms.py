"""Things for the walls: birthplace and signature from Wikidata -> ../archive/rooms.js, signatures -> ../archive/sign/<id>.png (black on clear)."""
import json,subprocess,time,re,sys,html,urllib.parse as U,pathlib,io
H=pathlib.Path(__file__).parent;PUB=H.parent/"archive";W=H/"work";S=W/"sign";S.mkdir(exist_ok=True);UA="memorial-site-build/1.0 (static site script)"
P=[json.loads(l.strip().rstrip(",")) for l in (PUB/"people.js").read_text("utf8").splitlines() if l.startswith("{")]
F=W/"rooms.json"
if not F.exists() or "--fresh" in sys.argv:
    R={}
    for i in range(0,len(P),75):
        v=" ".join(json.dumps(p["wiki"],ensure_ascii=False)+"@en" for p in P[i:i+75])
        q=f"""SELECT ?t ?pl ?cl ?s WHERE{{VALUES ?t{{{v}}} ?a schema:name ?t;schema:isPartOf <https://en.wikipedia.org/>;schema:about ?p. OPTIONAL{{?p wdt:P109 ?s}} OPTIONAL{{?p wdt:P19 ?b. ?b rdfs:label ?pl FILTER(lang(?pl)="en") OPTIONAL{{?b wdt:P17 ?c. ?c rdfs:label ?cl FILTER(lang(?cl)="en")}}}}}}"""
        for n in range(3):
            r=subprocess.run(["curl","-s","--fail","-m","40","-A",UA,"-H","Accept: application/sparql-results+json","--data-urlencode","query="+q,"https://query.wikidata.org/sparql"],capture_output=True)
            if r.returncode==0:break
            time.sleep(8)
        else:sys.exit("Wikidata refused, try again")
        for b in json.loads(r.stdout)["results"]["bindings"]:
            x={k:y["value"] for k,y in b.items()};d=R.setdefault(x["t"],{})
            if "pl" in x:d.setdefault("place",x["pl"]);d.setdefault("country",x.get("cl",""))
            if "s" in x:d.setdefault("sign",U.unquote(x["s"].split("FilePath/")[1]))
    F.write_text(json.dumps(R,ensure_ascii=False,indent=0),"utf8")
R=json.loads(F.read_text("utf8"))
print("places",sum("place" in d for d in R.values()),"signatures",sum("sign" in d for d in R.values()),"of",len(P))
# Signatures. Only public domain ones, so no credits are needed. BAD: scans that are too dirty.
BAD={"alexander-calder","bud-spencer","jane-birkin","seamus-heaney","virginia-woolf","ian-fleming","hedy-lamarr"}
def curl(u):
    for n in range(6):
        c=subprocess.run(["curl","-sL","-m","30","-A",UA,"-o",str(W/"sbody"),"-w","%{http_code} %header{retry-after}",u],capture_output=True,text=True).stdout.split()
        if c and c[0]=="200":return (W/"sbody").read_bytes()
        w=float(c[1])+.2 if len(c)>1 and c[1].isdigit() else 5
        if w>70:return None
        time.sleep(w)
SM=W/"sign_meta.json";M=json.loads(SM.read_text("utf8")) if SM.exists() else {}
sig={p["id"]:R[p["wiki"]]["sign"] for p in P if "sign" in R.get(p["wiki"],{})};gone=set()
for turn in range(30):
    need=sorted({f for f in sig.values() if f not in M and f not in gone})[:45]
    if need:
        r=curl("https://commons.wikimedia.org/w/api.php?"+U.urlencode(dict(action="query",format="json",titles="|".join("File:"+x for x in need),prop="imageinfo",iiprop="url|extmetadata",iiurlwidth=500,iiextmetadatafilter="LicenseShortName|Artist")))
        for q in json.loads(r)["query"]["pages"].values() if r else []:
            if "imageinfo" not in q:gone.add(q["title"][5:]);continue
            x=q["imageinfo"][0];g=lambda n:re.sub(r"\s+"," ",html.unescape(re.sub("<[^>]+>"," ",x["extmetadata"].get(n,{}).get("value","")))).strip()
            M[q["title"][5:]]=dict(lic=g("LicenseShortName"),url=x.get("thumburl") or x["url"])
        SM.write_text(json.dumps(M,ensure_ascii=False,indent=0),"utf8")
    left=[k for k,f in sig.items() if f in M and not (S/k).exists()];print("turn",turn,len(M),"left",len(left),flush=True)
    if not need and not left:break
    for k in left:
        d=curl(M[sig[k]]["url"])
        if d:(S/k).write_bytes(d)
        time.sleep(.5)
from PIL import Image,ImageOps,ImageChops
(PUB/"sign").mkdir(exist_ok=True);good=set()
for f in (PUB/"sign").iterdir():f.unlink()
for k,f in sig.items():
    if not (S/k).exists() or not re.search(r"public domain|cc0|^pd",M[f]["lic"],re.I) or k in BAD:continue
    try:
        m=Image.open(S/k).convert("RGBA");bg=Image.new("RGBA",m.size,"white");l=ImageOps.autocontrast(Image.alpha_composite(bg,m).convert("L"),cutoff=1)
        if sum(l.histogram()[:128])>.5*l.width*l.height:l=ImageOps.invert(l) # white ink on black
        a=ImageOps.invert(l).point(lambda v:0 if v<60 else min(255,int((v-60)*1.5)));b=a.getbbox()
        if not b:continue
        a=a.crop(b);share=sum(a.histogram()[128:])/(a.width*a.height)
        if share>.42 or a.width<60:print("skip",k,round(share,2));continue
        a.thumbnail((360,150));o=Image.new("LA",a.size,0);o.putalpha(a);o.save(PUB/f"sign/{k}.png",optimize=True);good.add(k)
    except Exception as x:print("bad",k,x)
# A postcard shows a town, not a hospital or a parish
TOWN={"Liverpool Maternity Hospital": "Liverpool", "12 Arnold Grove": "Liverpool", "Chase Farm Hospital": "London", "Yale – New Haven Hospital": "New Haven", "Centinela Hospital Medical Center": "Inglewood", "West Suburban Medical Center": "Oak Park", "San Francisco Chinese Hospital": "San Francisco", "Methodist Hospital of Indianapolis": "Indianapolis", "Nikola Tesla Memorial Center": "Smiljan", "maternity hospital of São Paulo": "São Paulo", "UCSF Health Saint Francis Hospital": "San Francisco", "Mariinsky Hospital for the Poor": "Moscow", "Maingau Clinic of the Red Cross": "Frankfurt", "Henley House": "London", "Central Middlesex Hospital": "London", "Flower Hospital": "New York", "Brookdale University Hospital and Medical Center": "New York", "Saint Thomas Hospital": "Nashville", "Rachel Carson Homestead": "Springdale", "Rue Keyenveld – Keienveldstraat": "Brussels", "Hedvig Eleonora parish": "Stockholm", "Katarina church parish": "Stockholm", "6th arrondissement of Paris": "Paris", "9th arrondissement of Paris": "Paris", "10th arrondissement of Paris": "Paris", "17th arrondissement of Paris": "Paris"}
town=lambda x:TOWN.get(x,x)
out={p["id"]:[town(R.get(p["wiki"],{}).get("place","")),1 if p["id"] in good else 0] for p in P}
(PUB/"rooms.js").write_text("// Built by tools/rooms.py: birthplace, and 1 when there is a signature in sign/.\nwindow.ROOMS = "+json.dumps(out,ensure_ascii=False,separators=(",",":"))+";\n","utf8")
print("signatures ready",len(good))
