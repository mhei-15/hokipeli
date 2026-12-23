import base64,glob,os,re,json
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..'))+'/';C={}
for f in sorted(glob.glob(R+'data/sounds/clips/*.mp3'),key=lambda f:(len(f),f)):
    n=re.match(r'([a-z]+)(\d+)',os.path.basename(f));C.setdefault(n[1],[]).append(base64.b64encode(open(f,'rb').read()).decode())
h=open(os.path.dirname(os.path.abspath(__file__))+'/page.html').read()
h=h.replace('/*AUDIOJS*/',open(R+'js/audio.js').read()).replace('/*CLIPS*/{}',json.dumps(C))
open(os.path.dirname(os.path.abspath(__file__))+'/index.html','w').write(h);print(len(h))
