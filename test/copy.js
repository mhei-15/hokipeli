// a copy of the match, stepped with the same taps, must play out identically; and what a copy costs
// the same with breakaways, with penalty shots (every fourth game is full of them), and of the shootout
for (const f of ['engine','spots','ai','teams','solo','shootout']) require('../js/'+f+'.js'); const H=Hockey; let bad=0,goals=0,ms=0,k=0,late=0,free=0,swipes=0;
const G0=+(process.argv[2]||0),GN=+(process.argv[3]||25); // first game and how many, to run it in parts
for(let g=G0;g<G0+GN;g++){const M=new H.Match({teams:HockeyTeams,seed:g+1,user:0,level:1,solos:g%2===1});HockeySolo.HAUL.often=g%4===3?40:0.5;let n=0,tape=[],taps=[],q=g*7+1,sw=-1;const r=()=>(q=(q*16807)%2147483647)/2147483647;
 while(M.state!=='over'&&n<120*900){ if(M.solo&&r()<0.03){const u=r()*6-3,z=r()*4,f=M.solo.me?(r()<0.3?['tapShoot',0,0,true]:r()<0.5?['swipe',Math.abs(u)<1?0:u<0?-1:1,z>2&&Math.abs(u)>=1?1:-1,r()<0.2]:['cut',u*8]):['stop',u,z];taps.push({n,f});M[f[0]](...f.slice(1));}
  if(r()<0.012){const T=M.teams[0];const p=T.sk[Math.floor(r()*T.sk.length)];const f=r()<0.3?['tapShoot',0,0,r()<0.5]:['tapPass',p.x,p.y];taps.push({n,f});M[f[0]](...f.slice(1));if(f[0]==='tapShoot')sw=n+4+Math.floor(r()*14);}
  if(n===sw){const f=['swipe',r()<0.5?-1:1,r()<0.5?-1:1,r()<0.3];taps.push({n,f});M[f[0]](...f.slice(1));if(f[3])sw=n+20;else swipes++;}
  if(M.held&&r()<0.02){taps.push({n,f:['lift']});M.lift();}
  M.step(1/120);n++;if(n%60===0&&(M.state==='play'||M.state==='faceoff')){const t=performance.now();tape.push({n,m:M.copy()});ms+=performance.now()-t;k++;if(tape.length>16)tape.shift();}
  let goal=false;for(const e of M.ev){if(e.k==='goal')goal=true;if(e.k==='setup'){tape.length=0;taps.length=0;}}M.ev.length=0;
  if(goal&&tape.length){goals++;if(M.goals[M.goals.length-1].free)free++;const s=tape[0],R=s.m;let i=s.n,got=0;while(i<n){for(const t of taps)if(t.n===i)R[t.f[0]](...t.f.slice(1));R.step(1/120);i++;for(const e of R.ev)if(e.k==='goal')got=i;R.ev.length=0;}
   const a=M.goals[M.goals.length-1],b=R.goals[R.goals.length-1];if(got!==n||!b||a.who.name!==b.who.name||Math.abs(M.puck.x-R.puck.x)>1e-9)bad++;}}}
for(let g=G0;g<G0+GN;g++){const M=new HockeyShootout.Shootout({teams:HockeyTeams,seed:g+1,level:1});for(let k=0;k<4;k++){let t=null,taps=[],n=0,q=g*9+k+1;const r=()=>(q=(q*16807)%2147483647)/2147483647;while(!M.res){if(n===200)t=M.copy();if(r()<0.02){const u=r()*6-3,z=r()*4,f=M.side?['stop',u,z]:r()<0.2?['tapShoot',0,0,true]:r()<0.6?['swipe',Math.abs(u)<1?0:u<0?-1:1,z>2&&Math.abs(u)>=1?1:-1,r()<0.2]:['cut',u*8];if(n>=200)taps.push({n,f});M[f[0]](...f.slice(1));}M.step(1/120);n++;}
 if(t){goals++;let i=200;while(!t.res&&i<n+9){for(const x of taps)if(x.n===i)t[x.f[0]](...x.f.slice(1));t.step(1/120);i++;}if(i!==n||t.res!==M.res||Math.abs(t.puck.x-M.puck.x)>1e-9)bad++;}if(!M.another())break;}}
console.log('swipes',swipes,'goals and shootout attempts replayed',goals,'of them from penalty shots',free,'different',bad,'copy ms',(ms/k).toFixed(2));
