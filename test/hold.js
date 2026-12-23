// the goalie and the puck: how often a save is held, how long until the whistle, rebounds, and what comes of it when he has the puck
// node test/hold.js <games> <-1 two computers | 0 a person who passes from the goalie after ~0.8 s | 1 a person who never touches the goalie> <first seed>
for (const f of ['engine','spots','ai','teams']) require('../js/'+f+'.js'); const H=Hockey,N=+process.argv[2]||30,U=+(process.argv[3]??-1),S0=+(process.argv[4]||1),R={},add=(k,v=1)=>R[k]=(R[k]||0)+v; const wait=[],held=[],alone=[],cov=[]; let sv=0,g=0,reb=0,rg=0,after=0;
for(let i=0;i<N;i++){ const M=new H.Match({teams:HockeyTeams,seed:S0+i,user:U<0?-1:0,level:1}); let sv0=null,G=null,lost=[-9,-9],who=null,nx=0;
  while(M.state!=='over'){ M.step(1/120); const c=M.puck.c,gp=M.ev.some(e=>e.k==='gplay');
    for(const e of M.ev){ if(e.k==='save'){sv++;add('save '+e.how);if(e.g.sv.held){add('caught');add('  caught '+e.how);}sv0={t:M.t,T:1-e.g.team,seen:0};}
      if(e.k==='shot'&&sv0&&e.p.team===sv0.T&&M.t-sv0.t<3)reb++;
      if(e.k==='goal'){g++;if(sv0&&e.team===sv0.T&&M.t-sv0.t<3)rg++;if(M.t-lost[1-e.team]<5){after++;add('goal soon after the goalie had it, team '+(1-e.team));}}
      if(e.k==='whistle'&&(e.why==='save'||e.why==='cover')){add('whistle '+e.why);if(sv0&&M.t-sv0.t<4)wait.push(M.t-sv0.t);} } M.ev.length=0;
    if(c&&c.pos==='G'&&!G){ const near=Math.min(...M.teams[1-c.team].sk.map(o=>Math.hypot(o.x-c.x,o.y-c.y))); G={c,t:M.t,near,free:near>25,out:!M.crease(c)}; add('goalie has it'+(G.out?', outside':', crease')+(c.team?' (team 1)':' (team 0)')); }
    if(G&&c!==G.c){ const d=M.t-G.t,p=M.puck.pass,how=M.state!=='play'?'covered':gp||p&&p.by===G.c?'played':'lost'; add('  -> '+how+(G.out?', outside':', crease')+' (team '+G.c.team+')'); held.push(d); if(G.free)alone.push([d,how]); if(how==='covered'){const b=G.near<12?0:G.near<25?1:G.near<45?2:3;(cov[b]=cov[b]||[]).push(d);} if(how!=='covered')lost[G.c.team]=M.t; G=null; }
    if(U>=0&&c&&c.team===0&&c.wind<=0&&M.state==='play'){ if(who!==c){who=c;nx=M.t+.5+Math.random()*.6;} if(M.t>nx&&!(U===1&&c.pos==='G')){ nx=M.t+.35; if(c.pos==='G'){ const m=M.teams[0].sk.map(p=>[HockeyAI.lane(M,c.T,M.puck.x,M.puck.y,p.x,p.y,65)+Math.random()*.3,p]).sort((a,b)=>b[0]-a[0])[0][1]; M.tapPass(m.x,m.y); } else HockeyAI.decide(M,c); } } else if(!c||c.team!==0)who=null; } }
const med=a=>a.length?a.sort((x,y)=>x-y)[a.length>>1].toFixed(2):'-',mn=a=>a.length?Math.min(...a).toFixed(2):'-';
console.log(`goals ${(g/N).toFixed(2)} saves ${(sv/N).toFixed(1)} sv% ${(sv/(sv+g)*100).toFixed(1)} | shots within 3 s of a save ${(reb/N).toFixed(2)}, goals ${(rg/N).toFixed(2)} | save to whistle: shortest ${mn(wait)} s, median ${med(wait)} s, ${(wait.length/sv*100).toFixed(0)}% of saves`);
console.log(`goalie keeps it: median ${med(held)} s, with nobody within 25 ft ${med(alone.map(a=>a[0]))} s (${alone.length}, covered at once ${alone.filter(a=>a[0]<1.2&&a[1]==='covered').length})`);
console.log('seconds from getting it to the whistle, by how far away the nearest opponent was: '+cov.map((a,i)=>['under 12 ft','12-25 ft','25-45 ft','further'][i]+' '+med(a)).join(', '));
for(const k of Object.keys(R).sort((a,b)=>a.trim()<b.trim()?-1:1))console.log('  ',k.padEnd(46),(R[k]/N).toFixed(2));
