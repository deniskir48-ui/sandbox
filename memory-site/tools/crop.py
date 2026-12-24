"""work/raw/* -> ../archive/img/<id>.jpg, 4:5, centred on the face. Fixes by hand go to CROPS: centre x, top y, width (shares of the photo).
Needs: pip install pillow 'opencv-python-headless<5'"""
import cv2,json,pathlib,numpy as np
from PIL import Image
H=pathlib.Path(__file__).parent;OUT=H.parent/"archive/img";OUT.mkdir(exist_ok=True)
CROPS=json.loads((H/"crops.json").read_text())
F=[cv2.CascadeClassifier(cv2.data.haarcascades+n) for n in("haarcascade_frontalface_alt2.xml","haarcascade_profileface.xml")]
guess=[]
for f in sorted((H/"work/raw").iterdir()):
    m=Image.open(f)
    if "A" in m.getbands() or "transparency" in m.info:
        a=m.convert("RGBA");m=Image.alpha_composite(Image.new("RGBA",a.size,"#8d9aa3"),a)
    m=m.convert("RGB");W,Ht=m.size
    if f.name in CROPS:
        cx,t,w=CROPS[f.name];cw=w*W;x=cx*W-cw/2;y=t*Ht
    else:
        g=cv2.equalizeHist(np.array(m.convert("L")));s=int(min(W,Ht)*.12);d=[]
        for c in F:
            d=c.detectMultiScale(g,1.05,5,minSize=(s,s))
            if len(d):break
        if len(d):
            fx,fy,fw,fh=max(d,key=lambda b:b[2]);cw=fw*2.3;x=fx+fw/2-cw/2;y=fy+fh/2-cw*1.25*.42
        else:guess.append(f.name);cw=W;x=y=0
    cw=min(cw,W,Ht*.8);ch=cw*1.25;x=min(max(x,0),W-cw);y=min(max(y,0),Ht-ch)
    m.crop((int(x),int(y),int(x+cw),int(y+ch))).resize((400,500),Image.LANCZOS).save(OUT/(f.name+".jpg"),quality=80,progressive=True)
print("no face found, check by eye:",guess)
