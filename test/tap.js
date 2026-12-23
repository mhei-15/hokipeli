// Node only. A tap from the point against a held press, in the same real situations; and who has the puck after a faceoff in power play practice.
// Usage: tap.js <games> <first seed>, a few of them side by side for more games
for (const f of ['engine','spots','ai','teams']) require('../js/'+f+'.js'); const H=Hockey,N=+process.argv[2]||20,S0=+process.argv[3]||0,R={tap:{},hold:{}}; let bad=0;
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:300+S0+g,user:0,level:1}); let who=null,nx=0;
 while(M.state!=='over'&&M.period<4){ M.step(1/120); M.ev.length=0; const c=M.puck.c; if(M.state!=='play'||!c||c.team||c.pos==='G'||c.wind>0)continue; if(c!==who){who=c;nx=M.t+.5;} if(M.t<nx)continue; nx=M.t+.5;
  if(c.y>27&&c.y<45)for(const k of ['tap','hold']){ const m=M.copy(),o=R[k],add=(x,v=1)=>o[x]=(o[x]||0)+v,t0=m.t; add('n'); m.tapShoot(0,0,k==='hold'); let shot=null,end=null,back=null;
   while(m.t<t0+3&&!back&&end!=='goal'){ m.step(1/120); for(const e of m.ev){ if(e.k==='shot'&&!shot){shot=e;add('shots');add('delay',m.t-t0);add('speed',e.v);if(e.slap)add('slap');} else if(shot&&!end&&(e.k==='goal'||e.k==='save'||e.k==='block'))end=e.k; } m.ev.length=0; if(m.state!=='play')break; if(shot&&end&&m.puck.c)back=m.puck.c; } if(end)add(end); if(back&&!back.team)add('again'); }
  HockeyAI.decide(M,c); } }
for(const k in R){const o=R[k],p=x=>((o[x]||0)/o.shots*100).toFixed(1)+'%'; console.log(k.padEnd(5),`${o.n} presses, got away ${(o.shots/o.n*100).toFixed(0)}%, after ${(o.delay/o.shots).toFixed(2)} s at ${(o.speed/o.shots).toFixed(0)} ft/s | slap shots ${p('slap')} saved ${p('save')} blocked ${p('block')} goals ${p('goal')} (${o.goal||0}) | puck back after a save or block ${p('again')}`);}
if(R.tap.slap||!R.hold.slap){bad++;console.log('BAD: a tap must never be a slap shot, a hold must give some');}
for(const wins of [-1,0]){ let won=0,first=0,out=0; const K=400; for(let i=0;i<K;i++){ const M=new H.Match({teams:HockeyTeams,seed:i+1,user:0,level:1,fouls:0,wins}); const O=M.teams[1]; O.box=[{a:O.def.lines[2][0],kind:'',t:M.minor}]; M.setupFaceoff(i%2?22:-22,69); let f=null; for(let n=0;n<120*6;n++){ M.step(1/120); for(const e of M.ev)if(e.k==='faceoff')won+=e.team===0; M.ev.length=0; if(!f&&M.puck.c){f=M.puck.c;first+=f.team===0;} if(M.puck.y<20){out++;break;} } }
 console.log(wins?'normal faceoff  ':'practice faceoff',`won ${won/K*100}%, first with the puck ${(first/K*100).toFixed(0)}%, puck out of the zone within 6 s, nobody pressing anything ${(out/K*100).toFixed(0)}%`); if(!wins&&(won<K||first<K*.97))bad++; }
if(bad)process.exit(1);
