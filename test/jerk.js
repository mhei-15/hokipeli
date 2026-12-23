// how smooth is the skating? lower is smoother
const dir=process.argv[2]||'js'; for (const f of ['engine','spots','ai','teams']) require('../'+dir+'/'+f+'.js');
const H=Hockey; let T=0,flip=0,rev=0,jerk=0,jn=0,stops=0,starts=0,faceRate=0,crab=0,cn=0,slow=0;
for(let g=0;g<6;g++){ const M=new H.Match({teams:HockeyTeams,seed:300+g,user:-1}); const S=new Map(); let k=0;
 while(M.state!=='over'){ M.step(1/120); M.ev.length=0; if(M.state!=='play'){S.clear();continue} if(++k%4)continue; const dt=1/30;
  for(const p of M.players){ if(p.pos==='G')continue; const v=Math.hypot(p.vx,p.vy), a=Math.atan2(p.vy,p.vx); const o=S.get(p); if(o){ T+=dt; const ax=(p.vx-o.vx)/dt, ay=(p.vy-o.vy)/dt; if(o.ax!==undefined){ jerk+=Math.hypot(ax-o.ax,ay-o.ay)/dt; jn++; if(v>6){ const la=-ax*Math.sin(a)+ay*Math.cos(a), sg=la>6?1:la<-6?-1:0; if(sg&&o.sg&&sg!==o.sg)rev++; if(sg)o.sg=sg; } }
     if(v>4){ const bk=Math.cos(a-p.face)<-.3; if(o.bk!==undefined&&bk!==o.bk)flip++; o.bk=bk; cn++; const q=Math.abs(H.angDiff(a,p.face)); if(q>.9&&q<2.2)crab++; }
     faceRate+=Math.abs(H.angDiff(p.face,o.f))/dt; const mv=o.mv?v>2.5:v>6; if(mv&&!o.mv)starts++; o.mv=mv; Object.assign(o,{ax,ay,vx:p.vx,vy:p.vy,f:p.face}); } else S.set(p,{vx:p.vx,vy:p.vy,f:p.face,mv:v>4}); } } }
const m=T/60; console.log(dir,'| per player-minute: weave reversals',(rev/m).toFixed(0),' fwd/back flips',(flip/m).toFixed(0),' stop-starts',(starts/m).toFixed(1),'| mean jerk',(jerk/jn).toFixed(0),'ft/s3 | body turn',(faceRate/jn).toFixed(2),'rad/s | sideways skating',(crab/cn*100).toFixed(0)+'%');
