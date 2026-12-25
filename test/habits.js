// Habits VISION.md asks for that test/critic.js does not look at: shifts of penalty killers, who goes after a dumped puck, shots with the back to the net, the puck shielded and on the forehand, how long a game takes.
// node test/habits.js <games> <first seed> [level|ai]. ai: two computers at full strength, both counted. With a level an ordinary person's bot is team 0 and only the computer is counted. SHOW=1: when a shot leaves more than 100 degrees off his chest
for (const f of ['engine','spots','ai','teams','solo']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, hyp=Math.hypot, N=+process.argv[2]||12, S0=+(process.argv[3]||1), AI=(process.argv[4]||'ai')==='ai', R={}, A={}, add=(k,v=1)=>R[k]=(R[k]||0)+v, put=(k,v)=>(A[k]=A[k]||[]).push(v), F=p=>p.pos==='LW'||p.pos==='C'||p.pos==='RW'||p.pos==='XF';
let sd=S0*7919; const rnd=()=>{sd=(sd*1103515245+12345)%2147483648;return sd/2147483648;};
for(let g=0;g<N;g++){
  const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:AI?-1:0,level:AI?undefined:+process.argv[4],auto:true}), counted=T=>AI||T.id===1; let who=null,nx=0,n=0,dumps=[],kill=[null,null];
  while(M.state!=='over'&&M.period<4){
    M.step(1/120); n++; const pk=M.puck,c=pk.c;
    for(const e of M.ev){ const T=e.p&&e.p.T;
      if(e.k==='change'){ const Q=M.teams[e.team]; if(counted(Q)&&(M.teams[0].box.length||M.teams[1].box.length))add('changes in play while somebody is in the box'); }
      if(e.k==='dump'&&counted(T)&&e.p.y*T.dir>0)dumps.push({t:M.t,T,x:e.p.x,slap:e.slap});
      if(e.k==='shot'&&counted(T)&&e.p.y*T.dir>25&&!M.solo){ const p=e.p,a=Math.atan2(89*T.dir-p.y,-p.x),o=Math.abs(H.angDiff(a,p.face))*57.3; add('shots'); put('degrees between his front and the net, at the shot',o); if(o>100){add('shots with his back to the net');if(process.env.SHOW)console.log('back',S0+g,M.t.toFixed(2),p.pos,o.toFixed(0),(p.y*T.dir).toFixed(0),e.one?'one-timer':'');} } }
    M.ev.length=0;
    if(!AI&&M.state==='play'&&c&&c.team===0&&c.wind<=0){ const T=M.teams[0]; if(who!==c){who=c;nx=M.t+.45+rnd()*.5;} if(M.t>=nx){ nx=M.t+.3; const d=hyp(c.x,89-c.y); let best=null,bv=-9; for(const m of T.sk)if(m!==c){const v=HockeyAI.lane(M,T,pk.x,pk.y,m.x,m.y,65)*1.2+(m.y-c.y)*.022+rnd()*.5-(c.y>25&&m.y<27?1:0); if(v>bv){bv=v;best=m;}} if(c.y>30&&c.y<86&&d<42&&rnd()<(d<30?.65:.3))M.tapShoot(0); else if(rnd()<.6)M.tapPass(best.x,best.y); } } else if(!c||c.team!==0)who=null;
    if(n%12)continue; const live=M.state==='play';
    for(const T of M.teams){ if(!counted(T))continue; const short=live&&M.up(T)<0;
      if(live)for(const p of T.sk)if(p.shT>45)add(short?'man-seconds past 45 s, a man short':'man-seconds past 45 s, otherwise',.1);
      const k=T.id; if(M.up(T)<0&&M.state!=='over'){ kill[k]=kill[k]||{set:new Set(),t:0,out:0}; if(live){kill[k].t+=.1; for(const p of T.sk)kill[k].set.add(p.a); kill[k].last=T.sk.map(p=>p.shT);} } else if(kill[k]){ if(kill[k].t>12){ add('penalties killed, over 12 s of play'); put('men used on one',kill[k].set.size); put('shift of the killers at its end, s',kill[k].last.reduce((a,b)=>a+b)/kill[k].last.length); } kill[k]=null; } }
    if(!live){dumps=[];continue;}
    if(c&&c.pos!=='G'&&counted(c.T)&&M.t-c.gotT>.3&&c.wind<=0){ add('t carrying'); const hs=c.a.left?1:-1,l=-(pk.x-c.x)*Math.sin(c.face)+(pk.y-c.y)*Math.cos(c.face); let o=null,d=99; for(const q of M.teams[1-c.team].sk){const e=hyp(q.x-c.x,q.y-c.y);if(e<d){d=e;o=q;}}
      if(d>12){ add('t nobody near'); if(l*hs>-.3)add('  on the forehand'); } if(d<6){ add('t a man within 6 ft'); const u=Math.abs(H.angDiff(Math.atan2(pk.y-c.y,pk.x-c.x),Math.atan2(o.y-c.y,o.x-c.x)))*57.3; if(u>90)add('  his body between man and puck'); if(hyp(o.x-pk.x,o.y-pk.y)<2.6)add('  the puck within reach of his stick'); if(Math.abs(H.angDiff(c.face,Math.atan2(89*c.T.dir-c.y,-c.x)))<1&&u<60)add('  skating straight at him with it'); } }
    dumps=dumps.filter(q=>{ const T=q.T,d=T.dir; if(!q.look&&M.t-q.t>1.5){ q.look=1; add('dumps'); const s=T.sk.filter(F),toward=s.filter(p=>p.y*d>25||p.vy*d>8).length; put('forwards going in after it, 1.5 s later',toward); put('nearest of them to the puck then, ft',Math.min(...s.map(p=>hyp(p.x-pk.x,p.y-pk.y)))); put('nearest of the others to the puck then, ft',Math.min(...M.teams[1-T.id].sk.map(p=>hyp(p.x-pk.x,p.y-pk.y)))); }
      if(M.t-q.t>.4&&c){ add('dumps '+(c.team===T.id?'won back':c.pos==='G'?'to their goalie':'to their skaters')); if(c.team!==T.id&&c.pos!=='G'){ const e=Math.min(...T.sk.map(p=>hyp(p.x-c.x,p.y-c.y))); put('nearest checker when their man gets it, ft',e); } return false; } return M.t-q.t<8; });
  }
  put('a game on the clock and off it, s',M.t);
}
const S=AI?2*N:N; console.log(`${N} games, a team a game${AI?'':', the computer only'} (t: tenths of a second)`); for(const k of Object.keys(R).sort((a,b)=>a.trim()<b.trim()&&0))console.log('  '+k.padEnd(48)+(R[k]/S).toFixed(2)); const q=(a,p)=>a[Math.floor(a.length*p)].toFixed(1); for(const k in A){const a=A[k].sort((x,y)=>x-y);console.log('  '+k.padEnd(56)+`${a.length}: ${q(a,.1)} / ${q(a,.5)} / ${q(a,.9)}`);}
