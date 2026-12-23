// Node only. Do the defencemen stay in when their team has the puck in the other end? And how does the puck get out of there again?
// Usage: points.js <games> <first seed> <-1 two computers | 0 a person who shoots and passes>
const D=process.env.D||'js'; for (const f of ['engine','spots','ai','teams']) require('../'+D+'/'+f+'.js'); const H=Hockey,N=+process.argv[2]||12,S0=+(process.argv[3]||0),U=+(process.argv[4]??-1),R={},add=(k,v=1)=>R[k]=(R[k]||0)+v;
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:500+S0+g,user:U,level:1}); let own=null,since=0,lx=null,who=null,nx=0; const inn=new Map();
 while(M.state!=='over'&&M.period<4){ M.step(1/120); M.ev.length=0; const pk=M.puck,c=pk.c; if(M.state!=='play'){own=null;inn.clear();who=null;continue;}
  if(c&&c.team===U&&c.wind<=0){ if(c!==who){who=c;nx=M.t+.6;} if(M.t>nx){nx=M.t+.4;HockeyAI.decide(M,c);} } else if(!c)who=null;
  if(c&&c.pos!=='G')own=c.T; if(c&&c.pos==='G')own=null; if(!own||pk.dump)continue; const T=own,y=pk.y*T.dir; // own: had it last
  if(T.wasIn&&y<25&&lx===T){ add('puck out of the zone after having it'); add('  out: '+(c?(c.pos[1]==='D'?'defenceman':'forward')+' carries it, '+c.role:pk.pass?'pass':'loose')); if(!c&&!pk.pass)for(const p of T.sk)if(p.pos[1]==='D'&&Math.hypot(p.x-pk.x,p.y-pk.y)<9)add('  loose past a defenceman within 9 ft'); }
  if(y<25){lx=null;inn.clear();continue;} lx=T; if(M.up(T)<0)continue; const kind=c?'has it':pk.pass?'pass on its way':'loose, had it last'; add('zone '+kind,1/120);
  for(const p of T.sk)if(p.pos[1]==='D'&&p!==c){ const l=p.y*T.dir; if(l>27)inn.set(p,1); if(l<25&&T.wasIn){ add('D outside: '+kind,1/120); if(inn.get(p)){ inn.delete(p); add('D goes out: '+kind); add('    '+kind+' | '+(p.sub?'line change':p.role)+(T.has?'':' (AI thinks they lost it)')); } } } } }
for(const k of Object.keys(R).sort())console.log(k.padEnd(78),(R[k]/N).toFixed(2));
