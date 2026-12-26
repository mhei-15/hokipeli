// Does anybody look at the clock? The last seconds of every period, what a team a goal or two behind (or ahead) does with the puck then, and delayed penalties, where the goalie should make room for a sixth skater.
// node test/clock.js <games> <first seed> [level|ai]. ai: two computers, both counted. With a level the computer (team 1) plays an ordinary person's bot, only the computer is counted. RAW=1 in front: as JSON, and node test/clock.js sum <files> adds up runs made side by side. SHOW=1: every horn with the puck in their zone and no shot
for (const f of ['engine','spots','ai','teams','solo']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||20, S0=+(process.argv[3]||1), L=process.argv[4]||'ai', AI=L==='ai', hyp=Math.hypot; let R={}, A={};
if(process.argv[2]==='sum'){ const q=process.argv.slice(3).map(f=>JSON.parse(require('fs').readFileSync(f,'utf8').trim().split('\n').pop())); for(const z of q){for(const k in z.R)R[k]=(R[k]||0)+z.R[k];for(const k in z.A)A[k]=(A[k]||[]).concat(z.A[k]);} show(q.reduce((s,z)=>s+z.N,0)); process.exit(); }
const add=(k,v=1)=>R[k]=(R[k]||0)+v, put=(k,v)=>(A[k]=A[k]||[]).push(Math.round(v*10)/10); let sd=S0*7919; const rnd=()=>{sd=(sd*1103515245+12345)%2147483648;return sd/2147483648;}, mine=T=>AI||T.id===1;
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:AI?-1:0,level:AI?undefined:+L,solos:!AI}); let who=null,nx=0,n=0,snap=null,dl=null,lastShot=[-9,-9],own=null;
  while(M.state!=='over'&&M.period<4){ const st=M.state, clk=M.clock, per=M.period, c0=M.puck.c, y0=M.puck.y; M.step(1/120); const pk=M.puck,c=pk.c;
    for(const e of M.ev){ if(e.k==='shot')lastShot[e.p.team]=M.t;
      // what is done with the puck in the last ten seconds of the game, a goal or two behind, and ahead
      if((e.k==='pass'||e.k==='dump'||e.k==='shot')&&e.p.pos!=='G'&&per===3&&clk<10&&mine(e.p.T)){ const T=e.p.T,dn=M.teams[1-T.id].score-T.score,y=e.p.y*T.dir; if(dn&&Math.abs(dn)<3){ const w=dn>0?'last 10 s, behind: ':'last 10 s, ahead: ', P=pk.pass; let k=e.k; if(k==='pass'&&P&&P.to){ const dy=pk.vy/hyp(pk.vx,pk.vy)*P.len*T.dir; k='pass '+(dy<-6?'back':dy>6?'ahead':'across'); } else if(k==='dump')k=y<-25?'clear':'dump in'; add(w+k); } }
      if(e.k==='buzzer'){ add('periods'); if(st==='play'){ add('periods that end in play'); if(c0&&c0.pos!=='G'&&mine(c0.T)){ const T=c0.T,y=y0*T.dir,z=y>25?'in their zone':y>-25?'in the middle':'in the own zone',held=M.t-c0.gotT; add('horn, a man has the puck '+z); if(y>25){ const d=hyp(c0.x,89-c0.y*T.dir); put('  how far from the net, ft',d); put('  how long he has had it, s',held); if(held>.8)add('  for 0.8 s and more, and no shot'); if(process.env.SHOW)console.log('horn',S0+g,'period',per,c0.pos,'d',d.toFixed(0),'held',held.toFixed(1)); } } } }
    } M.ev.length=0;
    if(M.state==='play'&&!M.phase){
      // four seconds to go: who has it, where, and does a shot come of it
      if(!snap&&M.clock<4&&M.clock>3.9){ snap={per:M.period}; if(c&&c.pos!=='G'&&mine(c.T)){ const y=c.y*c.T.dir; snap.T=c.T; snap.z=y>25?'their zone':y>-25?'the middle':'the own zone'; snap.t=M.t; add('4 s to go, puck in '+snap.z); } }
      if(M.delayed&&!dl){ dl={t:M.t,T:M.delayed.T}; const O=M.teams[1-dl.T.id]; if(mine(O)){ add('delayed penalties for them'); dl.c=!!(c&&c.T===O); if(dl.c)add('  and we have the puck'); } }
      if(M.delayed&&dl&&mine(M.teams[1-dl.T.id])&&M.teams[1-dl.T.id].out)dl.out=1; }
    if(dl&&!M.delayed){ if(mine(M.teams[1-dl.T.id])){ put('delayed, s until the whistle',M.t-dl.t); if(M.t-dl.t>2.5)add('  over 2.5 s'); if(dl.out)add('  the goalie went off'); if(lastShot[1-dl.T.id]>dl.t)add('  a shot before the whistle'); } dl=null; }
    if(snap&&(M.state!=='play'||M.period!==snap.per)){ if(snap.T&&lastShot[snap.T.id]>snap.t)add('  a shot from '+snap.z); snap=null; }
    if(M.solo&&!AI){ const s=M.solo; if(s.me&&89-s.p.y<18)M.fire((M.rand()<.5?-1:1)*2.3,M.rand()<.5?3.1:.5); if(!s.me&&s.cue&&!s.did&&(s.did=1))M.stop(s.cue.x+(rnd()-.5)*1.4,s.cue.z+(rnd()-.5)*1.1); continue; }
    if(AI||M.state!=='play'){who=null;continue;}
    if(c&&c.team===0&&c.wind<=0){ const T=M.teams[0]; if(who!==c){who=c;nx=M.t+.45+rnd()*.5;} if(M.t>=nx){ nx=M.t+.3; const d=hyp(c.x,89-c.y); let best=null,bv=-9; for(const m of T.sk)if(m!==c){const v=HockeyAI.lane(M,T,pk.x,pk.y,m.x,m.y,65)*1.2+(m.y-c.y)*.022+rnd()*.5-(c.y>25&&m.y<27?1:0); if(v>bv){bv=v;best=m;}} if(c.y>30&&c.y<86&&d<42&&rnd()<(d<30?.65:.3))M.tapShoot(rnd()<.5?0:rnd()<.5?-1:1); else if(rnd()<.6)M.tapPass(best.x,best.y); } } else if(!c||c.team!==0)who=null;
  } }
if(process.env.RAW)console.log(JSON.stringify({N,R,A})); else show(N);
function show(n){ const q=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length*p)];}; console.log(n+' games, counts in all'); for(const k of Object.keys(R).sort((a,b)=>a.trim()<b.trim()?-1:1))console.log('  '+k.padEnd(48)+String(Math.round(R[k])).padStart(6)); for(const k of Object.keys(A).sort())console.log('  '+k.padEnd(40)+A[k].length+': '+[.1,.5,.9].map(p=>q(A[k],p)).join(' / ')); }
