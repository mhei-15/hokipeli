// how often, in real games, does the carrier make a senseless choice?
const D=process.env.D||'js', A=process.env.A||'../js/ai.js'; require('../js/engine.js');require('../js/spots.js'); require(A); require('../js/teams.js'); const H=Hockey; let R={},add=(k,v=1)=>R[k]=(R[k]||0)+v; const N=16;
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:500+g,user:0,level:1}); let k=0,who=null,nx=0,brk=null,spin=0,la=null;
 while(M.state!=='over'){ M.step(1/120); M.ev.length=0; const c=M.puck.c; if(M.state!=='play'||!c){brk=null;who=null;continue;} if(c!==who){who=c;nx=M.t+1.5+M.rand();la=null;spin=0;brk=null;} 
  if(c.team===0&&M.t>nx){nx=M.t+.5; const m=M.teams[0].sk.filter(p=>p!==c).sort((a,b)=>HockeyAI.lane(M,c.T,c.x,c.y,b.x,b.y,65)-HockeyAI.lane(M,c.T,c.x,c.y,a.x,a.y,65))[0]; if(c.y>50&&Math.hypot(c.x,89-c.y)<28)M.tapShoot(0); else M.tapPass(m.x,m.y);}
  if(++k%12||!M.puck.c)continue; const d=c.T.dir,x=c.x*d,y=c.y*d,vx=c.vx*d,vy=c.vy*d,O=M.teams[1-c.team].sk.map(o=>[o.x*d,o.y*d]),s=Math.hypot(vx,vy); add('carrying');
  const ahead=O.filter(o=>o[1]>y-1).length; if(ahead===0&&y>-10&&y<78){ add('nobody ahead'); if(!brk)brk=1; if(Math.abs(x)>20&&y>55&&vx*x>0)add('  ...and heading into the corner'); }
  if(y>25&&y<80&&Math.abs(x)>8){ const near=Math.min(...O.map(o=>H.segNear(x,y,0,80,o[0],o[1])[0]>.05?H.segNear(x,y,0,80,o[0],o[1])[1]:99)); if(near>9){add('open lane to the slot'); if(vx*x>0&&s>8&&vy>0)add('  ...but skating away from it');} }
  if(y>-20&&y<20&&vy<-6&&!O.some(o=>Math.hypot(o[0]-x,o[1]-y)<14))add('turning back in open ice'); if(la!==null)spin+=H.angDiff(Math.atan2(vy,vx),la); la=Math.atan2(vy,vx); if(Math.abs(spin)>6.28){add('full circles');spin=0;} } }
for(const k in R)console.log(k.padEnd(38),(R[k]/N/(k==='full circles'?1:10)).toFixed(1),k==='full circles'?'per game':'s per game');
