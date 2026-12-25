// Men who stand in each other: pairs of skaters nearer to each other than their bodies are wide. How often, for how long, and what they were doing.
// node test/crowd.js <games> <first seed> [feet, 3.5]. Level 1, an ordinary person's bot against the computer.
// The engine keeps them 2.7 ft apart (collide()), but the 3D view of the game draws them 1.75 times as large (SIZE in view3d.js), so their shoulders are 3.5 ft wide on the ice
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||10, S0=+(process.argv[3]||1), W=+(process.argv[4]||3.5), Q={mates:[],foes:[]}, why={}, at={mates:0,foes:0}; let sec=0, any=0, sd=S0*7919; const rnd=()=>{sd=(sd*1103515245+12345)%2147483648;return sd/2147483648;}, D=[];
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:0,level:1}), on=new Map(); let n=0,who=null,nx=0;
  while(M.state!=='over'&&M.period<4){ M.step(1/120); M.ev.length=0; if(M.state!=='play'){on.clear();continue;} const pk=M.puck,c=pk.c;
    if(c&&c.team===0&&c.wind<=0){ const T=M.teams[0]; if(who!==c){who=c;nx=M.t+.45+rnd()*.5;} if(M.t>=nx){ nx=M.t+.3; const d=Math.hypot(c.x,89-c.y); let best=null,bv=-9; for(const m of T.sk)if(m!==c){const v=HockeyAI.lane(M,T,pk.x,pk.y,m.x,m.y,65)*1.2+(m.y-c.y)*.022+rnd()*.5-(c.y>25&&m.y<27?1:0); if(v>bv){bv=v;best=m;}} if(c.y>30&&c.y<86&&d<42&&rnd()<(d<30?.65:.3))M.tapShoot(0); else if(rnd()<.6)M.tapPass(best.x,best.y); } } else if(!c||c.team!==0)who=null;
    if(n++%12)continue; sec+=.1; let hit=0; const A=[...M.teams[0].sk,...M.teams[1].sk].filter(p=>!p.fell);
    for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){ const a=A[i],b=A[j],d=Math.hypot(a.x-b.x,a.y-b.y),k=i*10+j,m=a.team===b.team?'mates':'foes'; if(d<W){ hit=1; at[m]+=.1; D.push(d); const o=on.get(k)||{t:0,r:[a,b].map(p=>p===c?'has the puck':p.role||'-').sort().join(' + ')}; o.t+=.1; o.m=m; on.set(k,o); } else if(on.has(k)&&d>W+.6){ const o=on.get(k); Q[o.m].push(o.t); if(o.m==='mates'&&o.t>=.5)why[o.r]=(why[o.r]||0)+1; on.delete(k); } }
    any+=hit*.1; } }
D.sort((a,b)=>a-b); console.log(`${N} games, ${(sec/N).toFixed(0)} s of play each. Somewhere two skaters nearer than ${W} ft: ${(100*any/sec).toFixed(0)}% of the time; median ${(D[D.length>>1]||0).toFixed(2)} ft`);
for(const m in Q)console.log(`  ${m.padEnd(6)} ${(at[m]/N).toFixed(1)} s a game, ${(Q[m].length/N).toFixed(1)} times, half a second or longer ${(Q[m].filter(t=>t>=.5).length/N).toFixed(1)}, over a second ${(Q[m].filter(t=>t>=1).length/N).toFixed(1)}`);
for(const [k,v] of Object.entries(why).sort((a,b)=>b[1]-a[1]).slice(0,12))console.log('    mates, half a second or longer: '+(v/N).toFixed(1)+' '+k);
