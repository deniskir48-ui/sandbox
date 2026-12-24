"""One-folder preview without a server: ../preview (photos packed into a few scripts)."""
import base64,json,pathlib,shutil
H=pathlib.Path(__file__).parent.parent;S=H/"public";D=H/"preview";shutil.rmtree(D,ignore_errors=True);D.mkdir()
for f in("style.css","app.js","filter.js","houses.js","city.js","keepsakes.js","videos.js","people.js","credits.js"):shutil.copy(S/f,D/f)
im=sorted((S/"img").glob("*.jpg"));tags="<script>window.PREVIEW=true;window.IMG={}</script>\n"
for n in range(0,len(im),45):
    (D/f"img{n//45}.js").write_text("Object.assign(window.IMG,"+json.dumps({f.stem:"data:image/jpeg;base64,"+base64.b64encode(f.read_bytes()).decode() for f in im[n:n+45]},indent=0)+");")
    tags+=f'<script src="img{n//45}.js"></script>\n'
(D/"index.html").write_text((S/"index.html").read_text("utf8").replace('<script src="people.js">',tags+'<script src="people.js">'),"utf8")
print([f.name for f in D.iterdir()])
