// Passes by the position of whoever gives them: where he passes to, seen from his chest, and which side the puck is on. How often, how hard, how far beside the man, and who has them in the end.
// node test/passes.js <games> <first seed> [level|ai]. ai: two computers at full strength, both counted. With a level an ordinary person's bot is team 0, and the two teams are counted apart
// node test/passes.js rules: posed: one man, a mate all the way round him, how hard and how exact the passes are, with the puck on his forehand and on his backhand
// RAW=1 in front and `sum <files>` add up runs made side by side, GAME=<folder> takes another copy of the game
const path=require('path'), fs=require('fs'), GAME=path.resolve(process.env.GAME||path.join(__dirname,'..')); for (const f of ['engine','spots','ai','teams','solo']) require(path.join(GAME,'js',f+'.js'));
const H=Hockey, hyp=Math.hypot, [,,A1,A2,A3]=process.argv, deg=180/Math.PI;
const KIND=['forehand, in front','backhand, in front','to the side','behind his back'], kind=(o,fore)=>o>120?3:o>75?2:fore?0:1, MEN=['to somebody ahead','level with him','back'];
// where the pass goes seen from his chest, 0 to 180, and whether the puck is on his forehand
const seen=(c,pk,a)=>{ const hs=c.a.left?1:-1, l=-(pk.x-c.x)*Math.sin(c.face)+(pk.y-c.y)*Math.cos(c.face); return [Math.abs(H.angDiff(a,c.face))*deg,l*hs>-0.8]; };
if(A1==='rules'){
  const row=(fore)=>{ const L=[]; for(let g=-180;g<180;g+=30){ let v=0,s=0,n=0; for(let i=0;i<400;i++){
    const M=new H.Match({teams:HockeyTeams,seed:900+i%8,user:-1}); M.state='play'; M.t=5; const T=M.teams[0], c=T.sk[1], m=T.sk[2], hs=c.a.left?1:-1; for(const p of M.players)if(p!==c&&p!==m){p.x=(p.team?35:-35);p.y=p.team?90:-90;p.vx=p.vy=0;}
    c.x=0;c.y=0;c.vx=c.vy=0;c.face=c.hip=Math.PI/2; const a=c.face-g/deg*hs; /* to the right of the list: across his body, for a left hand */ m.vx=m.vy=0; m.face=a; M.puck.c=c; M.puck.x=c.x-(fore?1:-1)*hs*1.6; M.puck.y=c.y+3.8; m.x=M.puck.x+Math.cos(a)*30; m.y=M.puck.y+Math.sin(a)*30; M._s=i*7919+1; for(let k=0;k<i%50;k++)M.rand(); M.pass(c,m); const w=hyp(M.puck.vx,M.puck.vy), e=H.angDiff(Math.atan2(M.puck.vy,M.puck.vx),a)*deg; v+=w; s+=e*e; n++; } L.push([g,v/n,Math.sqrt(s/n)]); } return L; };
  for(const fore of [true,false]){ console.log(fore?'puck on the forehand':'puck on the backhand'); for(const [g,v,s] of row(fore))console.log(`  ${String(g).padStart(5)} degrees  ${v.toFixed(0)} ft/s  off by ${s.toFixed(1)} degrees`); } process.exit();
}
const merge=(a,b)=>{ for(const k in b)if(typeof b[k]==='number')a[k]=(a[k]||0)+b[k]; else a[k]=merge(a[k]||{},b[k]); return a; }; let R={games:0};
if(A1==='sum') for(const f of process.argv.slice(3))merge(R,JSON.parse(fs.readFileSync(f,'utf8')));
else { const N=+A1||10, S0=+(A2||1), AI=(A3||'ai')==='ai'; let sd=S0*7919; const rnd=()=>{sd=(sd*1103515245+12345)%2147483648;return sd/2147483648;};
  for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:AI?-1:0,level:AI?undefined:+A3,auto:true}); let P=null,who=null,nx=0; R.games++;
    const end=(k)=>{ P.r[k]=(P.r[k]||0)+1; if(P.up)P.up[k]=(P.up[k]||0)+1; P=null; };
    while(M.state!=='over'&&M.period<4){ M.step(1/120); const pk=M.puck,c=pk.c;
      for(const e of M.ev){ if(P&&e.k==='shot'&&e.p.T===P.T){ if(e.p===P.to)P.r.man=(P.r.man||0)+1; end('us'); } if(P&&e.k==='whistle')P=null;
        if(e.k==='pass'&&e.p.pos!=='G'&&pk.pass&&pk.pass.to){ const a=Math.atan2(pk.vy,pk.vx),[o,f]=seen(e.p,pk,a),t=AI?'computer':e.p.team?'computer':'person',r=((R[t]=R[t]||{})[KIND[kind(o,f)]]=R[t][KIND[kind(o,f)]]||{}), to=pk.pass.to; r.n=(r.n||0)+1; r.v=(r.v||0)+hyp(pk.vx,pk.vy); r.d=(r.d||0)+e.d;
          const h=(to.y-e.p.y)*e.p.T.dir, u=((R[t].way=R[t].way||{})[MEN[h>8?0:h<-8?2:1]]=R[t].way[MEN[h>8?0:h<-8?2:1]]||{}); u.n=(u.n||0)+1; P={T:e.p.T,p:e.p,to,r,up:u}; } }
      M.ev.length=0; if(P&&c&&c!==P.p){ if(c.team===P.T.id){ if(c===P.to)P.r.man=(P.r.man||0)+1; end('us'); } else end('them'); } else if(P&&c)P=null;
      if(!AI&&M.state==='play'&&c&&c.team===0&&c.wind<=0){ const T=M.teams[0]; if(who!==c){who=c;nx=M.t+.45+rnd()*.5;} if(M.t>=nx){ nx=M.t+.3; const d=hyp(c.x,89-c.y); let best=null,bv=-9; for(const m of T.sk)if(m!==c){const v=HockeyAI.lane(M,T,pk.x,pk.y,m.x,m.y,65)*1.2+(m.y-c.y)*.022+rnd()*.5-(c.y>25&&m.y<27?1:0); if(v>bv){bv=v;best=m;}} if(c.y>30&&c.y<86&&d<42&&rnd()<(d<30?.65:.3))M.tapShoot(0); else if(rnd()<.6)M.tapPass(best.x,best.y); } } else if(!c||c.team!==0)who=null; } } }
if(process.env.RAW)console.log(JSON.stringify(R)); else for(const t of ['person','computer'])if(R[t]){ const Q=R[t], all=KIND.reduce((s,k)=>s+(Q[k]?Q[k].n:0),0), p=(a,b)=>((a||0)/b*100).toFixed(0).padStart(3)+'%'; console.log(`${R.games} games, the ${t}: ${(all/R.games).toFixed(1)} passes a game`);
  for(const k of KIND)if(Q[k]){const r=Q[k];console.log(`  ${k.padEnd(20)}${p(r.n,all)} of them  ${(r.v/r.n).toFixed(0)} ft/s  ${(r.d/r.n).toFixed(0)} ft  the man has it ${p(r.man,r.n)}  a teammate ${p(r.us,r.n)}  the others ${p(r.them,r.n)}`);}
  for(const k of MEN)if(Q.way[k]){const r=Q.way[k];console.log(`  ${k.padEnd(20)}${p(r.n,all)} of them  a teammate ${p(r.us,r.n)}  the others ${p(r.them,r.n)}`);} }
