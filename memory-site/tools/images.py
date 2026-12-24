"""Portraits from Wikimedia Commons -> ../img/<id>.jpg and ../credits.js. Safe to re-run: it continues where it stopped."""
import json,subprocess,re,html,time,pathlib,urllib.parse as U,sys
H=pathlib.Path(__file__).parent;W=H/"work";RAW=W/"raw";RAW.mkdir(exist_ok=True)
im=json.loads((W/"images.json").read_text("utf8"));UA="memorial-site-build/1.0 (static site script)"
im.update(json.loads((H/"image_overrides.json").read_text("utf8")))
def curl(u,*a):
    """One request; on "too many requests" waits exactly as long as the server asks."""
    for n in range(6):
        out=W/"body"
        c=subprocess.run(["curl","-sL","-m","30","-A",UA,"-o",str(out),"-w","%{http_code} %header{retry-after}",u],capture_output=True,text=True).stdout.split()
        if c and c[0]=="200":return out.read_bytes()
        wait=float(c[1])+.2 if len(c)>1 and c[1].isdigit() else 5
        if wait>70:return None
        time.sleep(wait)
M=W/"meta.json";meta=json.loads(M.read_text("utf8")) if M.exists() else {}
gone=set()
for turn in range(60):
    need=sorted({f for f in im.values() if f not in meta and f not in gone})[:45]
    if need:
        r=curl("https://commons.wikimedia.org/w/api.php?"+U.urlencode(dict(action="query",format="json",titles="|".join("File:"+x for x in need),prop="imageinfo",iiprop="url|extmetadata",iiurlwidth=500,iiextmetadatafilter="Artist|LicenseShortName")))
        for p in json.loads(r)["query"]["pages"].values() if r else []:
            if "imageinfo" not in p:print("no file",p["title"],flush=True);gone.add(p["title"][5:]);continue
            x=p["imageinfo"][0];g=lambda n:re.sub(r"\s+"," ",html.unescape(re.sub("<[^>]+>"," ",x["extmetadata"].get(n,{}).get("value","")))).strip()
            meta[p["title"][5:]]=dict(author=g("Artist")[:80],lic=g("LicenseShortName"),src=x["descriptionurl"],url=x.get("thumburl") or x["url"])
        M.write_text(json.dumps(meta,ensure_ascii=False,indent=0),"utf8")
    left=[k for k,f in im.items() if f in meta and not (RAW/k).exists()]
    left.sort(key=lambda k:"/thumb/" not in meta[im[k]]["url"])  # full-size files last
    print("turn",turn,"meta",len(meta),"photos left",len(left),flush=True)
    if not need and not left:break
    for k in left[:60]:
        d=curl(meta[im[k]]["url"])
        if d:(RAW/k).write_bytes(d);time.sleep(.7)
c={k:{a:meta[f][a] for a in("author","lic","src")} for k,f in im.items() if f in meta}
for v in c.values():
    if not v["author"] or v["author"].lower().startswith("unknown"):v["author"]="Unknown author"
(H.parent/"archive/credits.js").write_text("// Portrait sources, Wikimedia Commons. Photos are cropped.\nwindow.CREDITS = "+json.dumps(c,ensure_ascii=False,indent=0)+";\n","utf8")
print("done",len(list(RAW.iterdir())),flush=True)
