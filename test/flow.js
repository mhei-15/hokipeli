// Does the play move up the ice? Which way passes go in each zone, dumps and clears, how long the puck stays between the blue lines, how often it changes hands there, and how many men crowd round it.
// node test/flow.js <games> <first seed> [level|ai]. With a level the computer (team 1) plays an ordinary person's bot; the passes are the computer's only. ai: two computers, both counted. D=<folder> in front: another copy of js
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||20, S0=+(process.argv[3]||1), L=process.argv[4]||'ai', AI=L==='ai', R={}, add=(k,v=1)=>R[k]=(R[k]||0)+v, hyp=Math.hypot, ZN=['own','middle','theirs'];
const vis=[]; let seed=S0*7919; const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:AI?-1:0,level:AI?undefined:+L}); let who=null,nx=0,v=null,last=-1,n=0,run=0;
  while(M.state!=='over'&&M.period<4){ M.step(1/120); const pk=M.puck,c=pk.c;
    for(const e of M.ev){ if(e.k==='goal')add('goals '+e.team); if(e.k==='shot')add('shots '+e.p.team); if(e.k==='whistle')add('whistle '+e.why);
      if(e.k==='pass'||e.k==='dump'){ const p=e.p,T=p.T,y=p.y*T.dir,z=y<-25?0:y>25?2:1,to=pk.pass&&pk.pass.to; if(!AI&&p.team===0||p.pos==='G')continue; const even=!M.up(T)?'':' (men up or down)'; if(even)continue;
        if(e.k==='dump')add(ZN[z]+' dump'); else if(to){ const dy=pk.vy/hyp(pk.vx,pk.vy)*pk.pass.len*T.dir; add(ZN[z]+' pass'); add(ZN[z]+(dy<-6?' back':dy>6?' ahead':' across')); if(dy<-6&&z===1){ let near=99; for(const o of M.teams[1-p.team].sk)near=Math.min(near,hyp(o.x-p.x,o.y-p.y)); add(near<8?'  back in the middle, man on him':'  back in the middle, free'); if(T.offs||T.sk.some(q=>q!==p&&q.y*T.dir>25))add('  back in the middle, a mate offside'); } } } } M.ev.length=0;
    if(M.state!=='play'){ if(v)v=null; last=-1; who=null; continue; }
    const mid=Math.abs(pk.y)<25; if(mid&&!v)v={t:M.t,ch:0,from:Math.sign(pk.y)}; if(!mid&&v){ vis.push([M.t-v.t,v.ch,Math.sign(pk.y)!==v.from]); v=null; }
    if(c&&c.team!==last){ if(last>=0){add('turnovers');if(v){v.ch++;add('turnovers in the middle');}} last=c.team; }
    if(mid&&n++%12===0){ add('mt'); let k=0,near=0; for(const p of M.players)if(p.pos!=='G'){const d=hyp(p.x-pk.x,p.y-pk.y); if(d<15)k++; if(d<30)near++;} add('m15',k); add('m30',near); if(k>=5)add('crowd'); }
    if(!AI){ if(c&&c.team===0&&c.wind<=0){ if(who!==c){who=c;nx=M.t+.45+rnd()*.5;} if(M.t>=nx){ nx=M.t+.3; const T=M.teams[0],d=hyp(c.x,89-c.y); let best=null,bv=-9; for(const m of T.sk)if(m!==c){const q=HockeyAI.lane(M,T,pk.x,pk.y,m.x,m.y,65)*1.2+(m.y-c.y)*.022+rnd()*.5-(c.y>25&&m.y<27?1:0);if(q>bv){bv=q;best=m;}} if(c.y>30&&c.y<86&&d<42&&rnd()<(d<30?.65:.3))M.tapShoot(0); else if(rnd()<.6)M.tapPass(best.x,best.y); } } else if(!c||c.team!==0)who=null; } } }
const pg=k=>((R[k]||0)/N).toFixed(1), pc=(a,b)=>(100*(R[a]||0)/(R[b]||1)).toFixed(0)+'%', m=(a,f)=>a.reduce((s,x)=>s+f(x),0)/(a.length||1);
if(process.env.RAW)console.log('RAW'+JSON.stringify({N,R,vis})); else show(R,vis,N);
function show(){ console.log(`${N} games, goals ${pg('goals 0')} - ${pg('goals 1')}, shots ${pg('shots 0')} - ${pg('shots 1')}, icing ${pg('whistle icing')}, offside ${pg('whistle offside')}`);
  for(const z of ZN)console.log(`  ${z.padEnd(7)} passes ${pg(z+' pass')} a game: ahead ${pc(z+' ahead',z+' pass')}, across ${pc(z+' across',z+' pass')}, back ${pc(z+' back',z+' pass')} (${pg(z+' back')}) | sent away ${pg(z+' dump')}`);
  console.log(`  back in the middle: man on him ${pg('  back in the middle, man on him')}, free ${pg('  back in the middle, free')}, a mate offside ${pg('  back in the middle, a mate offside')}`);
  console.log(`  between the lines ${(R.mt/10/N).toFixed(0)} s a game, ${(vis.length/N).toFixed(0)} visits of ${m(vis,x=>x[0]).toFixed(1)} s, longer than 6 s ${pcv(x=>x[0]>6)}, changes hands ${m(vis,x=>x[1]).toFixed(2)} times, three or more ${pcv(x=>x[1]>2)}, goes through ${pcv(x=>x[2])} | turnovers ${pg('turnovers')}, there ${pg('turnovers in the middle')}`);
  console.log(`  within 15 ft of the puck there: ${(R.m15/R.mt).toFixed(2)} men, within 30 ${(R.m30/R.mt).toFixed(2)}, five or more within 15 ft ${pc('crowd','mt')} of the time`); }
function pcv(f){ return (100*vis.filter(f).length/(vis.length||1)).toFixed(0)+'%'; }
