// team 0 is played like a person: slower to react, makes a decision only every so often; team 1 is the normal computer
for (const f of ['engine','spots','ai','teams']) require('../js/'+f+'.js');
const H=globalThis.Hockey, AI=HockeyAI; const N=+process.argv[2]||12, D=+process.argv[3]||0.8; let r=[0,0],sh=[0,0],holds=[],lost=0,poss=0,pass=0,ok=0,dz=0,tt=0;
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:400+g,user:0,level:+(process.argv[4]||1)}); let got=-1,next=0,who=null;
  while(M.state!=='over'){ M.step(1/120); const c=M.puck.c; if(M.state==='play'){tt++; if(M.puck.y<-25)dz++;}
    if(c&&c.team===0){ if(who!==c){who=c;got=M.t;next=M.t+D*(0.6+Math.random()*0.8);poss++;} if(M.t>=next&&c.wind<=0){ next=M.t+0.35; const u=M.user; AI.decide(M,c); if(M.puck.c!==c) holds.push(M.t-got); } } else { if(who&&c&&c.team===1){} who=null; }
    M.ev.length=0; }
  r[0]+=M.teams[0].score; r[1]+=M.teams[1].score; sh[0]+=M.teams[0].st.shots; sh[1]+=M.teams[1].st.shots; pass+=M.teams[0].st.pass; ok+=M.teams[0].st.passOk; }
holds.sort((a,b)=>a-b); console.log('goals',r.map(v=>(v/N).toFixed(1)),'shots',sh.map(v=>(v/N).toFixed(1)),'touches/game',(poss/N).toFixed(0),'passes',(pass/N).toFixed(0),(ok/pass*100).toFixed(0)+'%','own zone',(dz/tt*100).toFixed(0)+'%');
