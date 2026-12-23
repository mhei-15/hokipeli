for (const f of ['engine','spots','ai','teams']) require('../js/'+f+'.js');
const H=Hockey; let one=0,n=0,two=0,m2=0;
for(let g=0;g<40;g++){ const M=new H.Match({teams:HockeyTeams,seed:g+1,user:0,level:1}); M.state='play'; const pk=M.puck; pk.hidden=false; const P=[[-20,76],[6,62],[22,70],[-12,40],[16,34]]; M.teams[0].sk.forEach((s,i)=>{s.x=P[i][0];s.y=P[i][1]}); M.teams[1].sk.forEach((s,i)=>{s.x=-30+i*4;s.y=20}); M.teams[0].wasIn=true; const c=M.teams[0].sk[1]; pk.c=c; pk.x=c.x+3; pk.y=c.y; c.gotT=0;
 M.tapPass(P[2][0],P[2][1]); n++; if(g%2){ M.tapShoot(1); for(let i=0;i<120;i++){M.step(1/120); if(M.ev.some(e=>e.k==='shot'&&e.one)){one++;break} M.ev.length=0;} } else { M.step(1/120); M.tapPass(P[0][0],P[0][1]); m2++; for(let i=0;i<120;i++){ M.step(1/120); if(pk.pass&&pk.pass.to===M.teams[0].sk[0]){two++;break} M.ev.length=0; } } }
console.log('one-timers',one+'/'+(n-m2),'one-touch passes',two+'/'+m2);
