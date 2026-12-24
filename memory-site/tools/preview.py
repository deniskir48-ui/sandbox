"""One-folder preview without a server: ../preview (photos packed into a few scripts)."""
import base64,io,json,pathlib,shutil
H=pathlib.Path(__file__).parent.parent;S=H/"public";D=H/"preview";shutil.rmtree(D,ignore_errors=True);D.mkdir()
for f in("style.css","app.js","filter.js","houses.js","keepsakes.js","icons.js","things.js","why.js","cosy.js","card.js","waiting.js","decor.js","look.js","rooms.js","videos.js","people.js","credits.js"):shutil.copy(S/f,D/f)
from PIL import Image
def small(f): # a preview only: smaller photos load faster
    o=io.BytesIO();Image.open(f).resize((240,300),Image.LANCZOS).save(o,"JPEG",quality=72);return o.getvalue()
im=sorted((S/"img").glob("*.jpg"));tags="<script>window.PREVIEW=true;window.IMG={}</script>\n"
for n in range(0,len(im),120):
    (D/f"img{n//120}.js").write_text("Object.assign(window.IMG,"+json.dumps({f.stem:"data:image/jpeg;base64,"+base64.b64encode(small(f)).decode() for f in im[n:n+120]},indent=0)+");")
    tags+=f'<script src="img{n//120}.js"></script>\n'
import random;R=random.Random(7);ids=json.loads((H/"worker/ids.json").read_text()) # made-up visitors: they never reach the real site
demo={i:R.choice([1,1,2,2,3,4,5,7,9]) for i in R.sample(ids,len(ids)*3//10)}|{i:R.randint(11,48) for i in R.sample(ids,len(ids)//16)}|{"freddie-mercury":264,"david-bowie":231,"albert-einstein":88,"elvis-presley":71,"charlie-chaplin":49,"nina-simone":9,"frida-kahlo":24}
tags+="<script>window.DEMO="+json.dumps({k:v for k,v in demo.items() if k in ids})+"</script>\n"
sg=sorted((S/"sign").glob("*.png"));(D/"sign.js").write_text("window.SIGN="+json.dumps({f.stem:"data:image/png;base64,"+base64.b64encode(f.read_bytes()).decode() for f in sg},indent=0)+";")
tags+='<script src="sign.js"></script>\n'
shutil.copytree(S/"music",D/"music")
(D/"index.html").write_text((S/"index.html").read_text("utf8").replace('<script src="people.js">',tags+'<script src="people.js">'),"utf8")
print([f.name for f in D.iterdir()])
