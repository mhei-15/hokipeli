# Turns the line-ups and this season's real numbers into the game's roster file (js/liiga.js).
import re, json, zlib, os
D=os.path.dirname(os.path.abspath(__file__))+'/'; h=lambda s,k: (zlib.crc32((s+k).encode())%1000)/1000; cl=lambda v,a,b:max(a,min(b,v))
def table(f): return [x.strip() for l in open(D+f) if not l.startswith('#') for x in l.strip().split('|') if x.strip()]
st={}; 
for x in table('stats.txt'): *n,gp,g,a=x.split(); st[' '.join(n)]=(int(gp),int(g),int(a))
gk={' '.join(x.split()[:-2]):tuple(map(int,x.split()[-2:])) for x in table('goalies.txt')}
born={' '.join(x.split()[:-1]):(int(x.split()[-1][:-1]),x.split()[-1][-1]) for x in table('born.txt')}
C={}; cur=None
def who(s): t=s.split(); return int(t[0]),' '.join(t[1:-1]),t[-1]
for l in open(D+'lines.txt'):
    l=l.strip()
    if l.startswith('#') or not l: continue
    if l[0]=='@': cur=C.setdefault(l[1:],{'L':[],'P':[],'X':[],'G':[]}); continue
    k,r=l[0],[x.strip() for x in l[2:].split(',')]
    if k=='X': cur['X']+= [(who(x.rsplit(' ',1)[0]),x.rsplit(' ',1)[1]) for x in r]
    elif k=='G': cur['G']+= [who(x) for x in r]
    else: cur[k].append([who(x) for x in r])
for x in table('more.txt'):
    c,r=x.split(' ',1); C[c]['X'].append((who(r.rsplit(' ',1)[0]),r.rsplit(' ',1)[1]))
pts=dict(LUK=72/34,ILV=66/35,SAI=61/31,JYP=60/32,JUK=56/35,KES=54/35,IFK=52/33,TPS=52/34,TAP=50/33,ÄSS=49/35,HPK=47/34,PEL=45/33,KAL=44/34,SPO=41/33,JOK=35/34,KOO=24/34); pts['KÄR']=53/35
seen=set(); miss=[]
def find(t,last,first):
    for k in (last+' '+first,last):
        if k in t: seen.add(k); return t[k]
out={}
for c,v in C.items():
    lift=(pts[c]-1.52)*0.02; ros=[]
    def add(w,pos,slot,side):
        num,last,first=w; key=last+first; s=find(st,last,first); b=find(born,last,first)
        age=b[0] if b else 21+int(h(key,'a')*10); left=(b[1]=='L') if b else (h(key,'h')> (0.55 if side=='R' else 0.12))
        if pos=='G':
            sv=find(gk,last,first) or (60,7); q=(sv[0]+350*0.9)/(sum(sv)+350); return dict(n=num,l=last,f=first,p='G',s='Goalie',a=age,h=int(left),r=[0,0,0,0,(q-0.9)*3])
        if not s: miss.append((c,last,slot)); s=(30,4,5) if slot<3 and pos!='D' else (30,1,3)
        gp,g,a=s; p=(g+a+2.4)/(gp+8); share=(g+1.6)/(g+a+4); r1,r2,r3_=h(key,'1')-.5,h(key,'2')-.5,h(key,'3')-.5
        if pos=='D':
            bs=cl((p-.3)*.13,-.035,.07)+lift; style='Mover' if p>.27 else 'Stopper'; top=[.014,.004,-.006,-.012][min(slot,3)]
            r=[bs*.5+r1*.04,bs*.9+r2*.03,bs*1.2+r3_*.03,bs+(share-.3)*.12+r1*.03,top+lift*1.5+(.022 if style=='Stopper' else -.004)+r2*.03]
        else:
            bs=cl((p-.42)*.13,-.045,.085)+lift; style='Grinder' if p<.33 else 'Shooter' if share>.5 else 'Playmaker' if share<.4 or h(key,'s')<.5 else 'Shooter'
            d=(share-.44)*.16; r=[bs*.55+r1*.045+(.008 if age<25 else -.012 if age>33 else 0),bs*1.05+r2*.03,bs-d+(.0 if style!='Grinder' else -.008),bs+d+r3_*.02,(.03 if style=='Grinder' else -.012)+lift+r1*.03]
        return dict(n=num,l=last,f=first,p=pos,s=style,a=age,h=int(left),r=r)
    for i,l in enumerate(v['L']): ros+= [add(w,'WCW'[j],i,'LCR'[j]) for j,w in enumerate(l)]
    for i,l in enumerate(v['P']): ros+= [add(w,'D',i,'LR'[j]) for j,w in enumerate(l)]
    for w,p in v['X']: ros.append(add(w,p,3,'L'))
    gs=[add(w,'G',0,'L') for w in v['G']]; ros+=gs; out[c]=ros
# centre every skill on the averages the game is balanced around
par={'F':[1.006,1.007,1.004,1.014,1.0],'D':[.999,.993,1.009,1.008,1.02],'G':[1,1,1,1,1.007]}
for gp in 'FDG':
    P=[p for r in out.values() for p in r if (p['p'] if p['p'] in 'DG' else 'F')==gp]
    for k in range(5):
        m=sum(p['r'][k] for p in P)/len(P)
        for p in P: p['r'][k]=round(cl(par[gp][k]+p['r'][k]-m,.88,1.14),3)
for r in out.values():
    from collections import Counter
    n=Counter(p['l'] for p in r)
    for p in r: p['d']=p['f']+' '+p['l'] if n[p['l']]>1 else p['l']
js='// This season\'s Liiga line-ups. Each player: number, name, position, style, age, shoots left, [speed, hands, passing, shot, defence].\n// Names, numbers and lines from liiga.fi, December 2026; the skill numbers are this game\'s own estimates from real scoring and save figures.\n// Built by data/build.py. First nine: the three lines; next six: the three pairs; then the rest; goalies last, first choice first.\n(typeof window !== \'undefined\' ? window : globalThis).LiigaRosters = {\n'+',\n'.join(json.dumps(c,ensure_ascii=False)+': [\n'+',\n'.join('  '+json.dumps([p['n'],p['d'],p['p'],p['s'],p['a'],p['h']]+p['r'],ensure_ascii=False) for p in r)+']' for c,r in out.items())+'\n};\n'
open(D+'../js/liiga.js','w').write(js); print('clubs',len(out),'players',sum(map(len,out.values())),'bytes',len(js.encode())); print('no stats:',[m[0]+' '+m[1] for m in miss]); print('unused stats:',[k for k in list(st)+list(gk)+list(born) if k not in seen])
