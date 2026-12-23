// What the person's puck carriers do by themselves, with a person who takes about a second to decide. node test/carry.js <games> <first seed> <level>
// turned back: with nobody in front of him within 16 ft. ran into: a man within 9 ft straight ahead at speed. lost: puck taken off him while he carries it
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||16, S=+(process.argv[3]||900), L=+(process.argv[4]||1), o={'carrying, s':0,'turned back':0,'...with open ice ahead':0,'ran into somebody':0,'lost the puck':0,'...within 1 s of getting it':0}, by={}; let q=7+S; const rnd=()=>(q=(q*16807)%2147483647)/2147483647;
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:S+g,user:0,level:L}); let who=null,next=0,k=0,inB=false,inI=false,last=null;
 while(M.state!=='over'){ M.step(1/120); const c=M.puck.c; M.ev.length=0; if(M.state!=='play'){who=last=null;continue;}
  if(c&&c.team===0){ if(who!==c){who=c;next=M.t+0.8*(0.6+rnd()*0.8);inB=inI=false;}
   if(c.pos!=='G'&&k++%12===0&&M.t-c.gotT>0.2){ o['carrying, s']+=.1; const d=c.T.dir,x=c.x*d,y=c.y*d,vx=c.vx*d,vy=c.vy*d,s=Math.hypot(vx,vy)||1,a=Math.atan2(c.ty*d-y,c.tx*d-x),n=Math.hypot(x,89-y)||1; let fr=99,near=99,into=false;
     for(const p of M.teams[1].sk){const ox=p.x*d-x,oy=p.y*d-y,l=Math.hypot(ox,oy)||1;near=Math.min(near,l);if((oy*(89-y)-ox*x)/(l*n)>0.8)fr=Math.min(fr,l);if(s>9&&l<9&&(ox*vx+oy*vy)/(l*s)>0.85)into=true;}
     const b=Math.sin(a)<-0.35&&y>-20&&y<78; if(b&&!inB){o['turned back']++;if(near>8&&fr>16){o['...with open ice ahead']++;const r=c.role.replace('puck: ','');by[r]=(by[r]||0)+1;}} inB=b; if(into&&!inI)o['ran into somebody']++; inI=into; last={t:M.t,held:M.t-c.gotT}; }
   if(M.t>=next&&c.wind<=0){next=M.t+0.35;HockeyAI.decide(M,c);}
  } else { if(last&&M.t-last.t<0.12&&!M.puck.pass&&!M.puck.shot){o['lost the puck']++;if(last.held<1)o['...within 1 s of getting it']++;} last=who=null; } } }
console.log(N+' games, per game'); for(const k in o)console.log(' ',k.padEnd(28),(o[k]/N).toFixed(1)); console.log('  open-ice turns, doing what:',JSON.stringify(by));
