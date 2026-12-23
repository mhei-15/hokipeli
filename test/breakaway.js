// carrier with only the goalie ahead: where does he skate if nobody taps?
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js'); const H=Hockey, N=+process.argv[2]||200;
let corner=0,front=0,lost=0,minD=[],tot=0; const ex=[];
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:g+1,user:0,level:1}); M.state='play'; M.clock=100; const pk=M.puck; pk.hidden=false; const r=()=>M.rand(), T=M.teams[0], c=T.sk[g%3], x0=(r()-.5)*60, y0=-5+r()*25;
 M.players.forEach((p,j)=>{ if(p.pos==='G'||p===c)return; const own=p.team===0; p.x=(r()-.5)*60; p.y=y0-(own?14:9)-r()*25; p.vy=16; p.wy=16; p.face=p.hip=own?1.57:1.57; });
 c.x=x0;c.y=y0;c.vy=c.wy=23;c.face=c.hip=1.57; pk.c=c;pk.x=x0;pk.y=y0+4;c.gotT=0;c.rush=0; let best=99,cor=false,path=[],end='time'; for(let i=0;i<120*4.5;i++){ M.step(1/120); if(i%30===0)path.push(c.x.toFixed(0)+','+c.y.toFixed(0)); M.ev.length=0; if(pk.c!==c||M.state!=='play'){end='lost';break;} const d=Math.hypot(c.x,89-c.y); if(d<best)best=d; if(Math.abs(c.x)>22&&c.y>66&&best>22)cor=true; if(d<20&&Math.abs(c.x)<13&&c.y<86){end='front';break;} }
 tot++; if(cor)corner++; if(end==='front')front++; if(end==='lost')lost++; minD.push(best); if(cor&&ex.length<4)ex.push(path.join(' > ')); }
minD.sort((a,b)=>a-b); console.log(`breakaways ${tot}: reached the front of the net ${(front/tot*100).toFixed(0)}%, went to the corner ${(corner/tot*100).toFixed(0)}%, caught ${(lost/tot*100).toFixed(0)}%, median closest ${minD[tot>>1].toFixed(0)} ft`); console.log(ex.join('\n'));
