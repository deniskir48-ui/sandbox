"""Who lives in the city now: city.txt + ../archive (everybody) -> ../public (only the open windows), ../worker/ids.json
and the names of those who wait, for the search and for "Ask for a window": ../public/waiting.js, ../worker/waiting.json.
python3 city.py          builds the city
python3 city.py add 10   the next 10 people from the archive move in today
python3 city.py add nick-drake sandy-denny   these people move in today"""
import datetime,json,pathlib,re,shutil,sys
H=pathlib.Path(__file__).parent;R=H.parent;A=R/"archive";PUB=R/"public";LINE="--- archive, in the order they move in ---"
def read(f):
    s=(A/f).read_text("utf8");i=s.index("=")+1;return s[:i],json.loads(s[i:].strip().rstrip(";"))
L=[l.strip() for l in (H/"city.txt").read_text("utf8").splitlines() if l.strip()]
head=[l for l in L if l[0]=="#"];L=[l for l in L if l[0]!="#"];k=L.index(LINE);live,wait=L[:k],L[k+1:]
top,P=read("people.js");ids=[p["id"] for p in P];names={l.split()[0] for l in live}|set(wait)
if sys.argv[1:2]==["add"]:
    a=sys.argv[2:];new=wait[:int(a[0])] if a and a[0].isdigit() else a
    for i in new:
        if i not in wait:sys.exit(f"{i} is not in the archive")
        wait.remove(i);live.append(f"{i} {datetime.date.today()}")
    print("moved in:",", ".join(new))
wait+=[i for i in ids if i not in names] # cards that are new in people.txt wait at the end
(H/"city.txt").write_text("\n".join(head+live+[LINE]+wait)+"\n","utf8")
since={l.split()[0]:(l.split()+[""])[1] for l in live};bad=[i for i in [*since,*wait] if i not in ids]
if bad:sys.exit(f"city.txt: no card for {bad}")
out=[p|({"since":since[p["id"]]} if since[p["id"]] else {}) for p in P if p["id"] in since]
(PUB/"people.js").write_text(top+" [\n"+",\n".join(json.dumps(p,ensure_ascii=False) for p in out)+"\n];\n","utf8")
for f in("rooms.js","videos.js","credits.js","things.js","why.js"):
    t,d=read(f);(PUB/f).write_text(t+" "+json.dumps({i:v for i,v in d.items() if i in since},ensure_ascii=False,separators=(",",":")).replace("],","],\n")+";\n","utf8")
for d,x in(("img",".jpg"),("sign",".png")):
    (PUB/d).mkdir(exist_ok=True)
    for f in (PUB/d).iterdir():
        if f.stem not in since or not (A/d/f.name).exists():f.unlink()
    for i in since:
        s,t=A/d/(i+x),PUB/d/(i+x)
        if s.exists() and (not t.exists() or t.stat().st_size!=s.stat().st_size):shutil.copy(s,t)
(R/"worker/ids.json").write_text(json.dumps(list(since))+"\n","utf8")
name={p["id"]:p["name"] for p in P};W={i:name[i] for i in wait}
(R/"worker/waiting.json").write_text(json.dumps(W,ensure_ascii=False)+"\n","utf8")
(PUB/"waiting.js").write_text("export default "+json.dumps(list(W.items()),ensure_ascii=False,separators=(",",":")).replace("],","],\n")+";\n","utf8")
print(len(since),"in the city,",len(wait),"in the archive")
