// a copy of the match, stepped with the same taps, must play out identically; and what a copy costs
for (const f of ['engine','spots','ai','teams']) require('../js/'+f+'.js'); const H=Hockey; let bad=0,goals=0,ms=0,k=0,late=0;
const G0=+(process.argv[2]||0),GN=+(process.argv[3]||25); // first game and how many, to run it in parts
for(let g=G0;g<G0+GN;g++){const M=new H.Match({teams:HockeyTeams,seed:g+1,user:0,level:1});let n=0,tape=[],taps=[],q=g*7+1;const r=()=>(q=(q*16807)%2147483647)/2147483647;
 while(M.state!=='over'&&n<120*900){ if(r()<0.012){const T=M.teams[0];const p=T.sk[Math.floor(r()*T.sk.length)];const f=r()<0.3?['tapShoot',0,0,r()<0.5]:['tapPass',p.x,p.y];taps.push({n,f});M[f[0]](...f.slice(1));}
  if(M.held&&r()<0.02){taps.push({n,f:['lift']});M.lift();}
  M.step(1/120);n++;if(n%60===0&&(M.state==='play'||M.state==='faceoff')){const t=performance.now();tape.push({n,m:M.copy()});ms+=performance.now()-t;k++;if(tape.length>16)tape.shift();}
  let goal=false;for(const e of M.ev){if(e.k==='goal')goal=true;if(e.k==='setup'){tape.length=0;taps.length=0;}}M.ev.length=0;
  if(goal&&tape.length){goals++;const s=tape[0],R=s.m;let i=s.n,got=0;while(i<n){for(const t of taps)if(t.n===i)R[t.f[0]](...t.f.slice(1));R.step(1/120);i++;for(const e of R.ev)if(e.k==='goal')got=i;R.ev.length=0;}
   const a=M.goals[M.goals.length-1],b=R.goals[R.goals.length-1];if(got!==n||!b||a.who.name!==b.who.name||Math.abs(M.puck.x-R.puck.x)>1e-9)bad++;}}}
console.log('goals replayed',goals,'different',bad,'copy ms',(ms/k).toFixed(2));
