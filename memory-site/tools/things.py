"""things.txt -> ../archive/things.js (what stands on each person's shelf), why.txt -> ../archive/why.js (the story behind it)."""
import json,pathlib,re
H=pathlib.Path(__file__).parent;P=H.parent/"public";A=H.parent/"archive"
C=dict(r="#c2452f",b="#3f6fa0",g="#3f7a55",y="#e3ae3c",o="#d9782f",p="#6f4a86",k="#2b2833",w="#fff3da",n="#7a4f30",t="#3a8a8a",i="#dc8aa0",s="#b9bcc2",v="#27385f")
s=(A/"people.js").read_text("utf8");ids=[p["id"] for p in json.loads(s[s.index("["):s.rindex("]")+1])]
icons=set(re.findall(r"^  ([a-z0-9]+)(?::|,)|(?<=[ ,{])([a-z0-9]+)(?=[,:])",(P/"icons.js").read_text("utf8").split("export const ICONS")[1],re.M));icons={a or b for a,b in icons}
drawn=set(re.findall(r'^\s*"([a-z0-9-]+)": \[',(P/"keepsakes.js").read_text("utf8"),re.M))
out={}
for n,l in enumerate((H/"things.txt").read_text("utf8").splitlines(),1):
    if not l or l[0]=="#":continue
    i,d,c,t,*x=l.split("|")
    for bad,why in((i not in ids,"no such person"),(i in out,"twice"),(i in drawn,"already in keepsakes.js"),(d not in icons,"no drawing "+d),(c not in C,"no colour "+c),(len(t)>38,"long caption")):
        if bad:print("line",n,i,why)
    out[i]=[d,C[c],t]+x
print(len(out),"things,",len(drawn),"drawn by hand, missing:",[i for i in ids if i not in out and i not in drawn])
(A/"things.js").write_text("// Built by tools/things.py from tools/things.txt. Edit things.txt, not this file.\nexport const THINGS = "+json.dumps(out,ensure_ascii=False,separators=(",",":")).replace("],","],\n")+";\n","utf8")
why={}
for n,l in enumerate((H/"why.txt").read_text("utf8").splitlines(),1):
    if not l or l[0]=="#":continue
    i,t=l.split("|",1)
    if i not in ids or i in why:print("why.txt line",n,i,"no such person or twice")
    why[i]=t
print("no story:",[i for i in ids if i not in why])
(A/"why.js").write_text("// Built by tools/things.py from tools/why.txt. Loaded when somebody picks a thing up.\nexport const WHY = "+json.dumps(why,ensure_ascii=False,indent=0)+";\n","utf8")
