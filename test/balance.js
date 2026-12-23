// an ordinary person: ~0.7 s to react, passes to an open man up ice, shoots when he feels close enough. No AI judgement.
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||20, L=+(process.argv[3]||1), RNG=+(process.argv[4]||42), SEED=+(process.argv[5]||7000); const B={}, Z={}; let gf=0,ga=0,att=0,sog=0,ozt=0,blk=0,wide=0,zero=0,oppAtt=0,oppSog=0,mis=0;
const bin=(d,one)=>(one?'one-timer ':'snapshot  ')+(d<18?'<18 ft':d<30?'18-30':d<45?'30-45':'45+');
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:SEED+g,user:0,level:L}); const T=M.teams[0]; let who=null,next=0,cur=null,s0=0;
  while(M.state!=='over'&&M.period<4){ M.step(1/120); const c=M.puck.c;
    for(const e of M.ev){ if(e.k==='shot'){ if(e.p.team===0){ cur=bin(e.d,e.one); (B[cur]=B[cur]||[0,0,0])[0]++; att++; } else {cur=null;oppAtt++;} } if(e.k==='save'&&cur&&e.g.team===1){B[cur][1]++;} if(e.k==='goal'){ if(e.team===0){gf++; if(cur)B[cur][2]++;} else ga++; cur=null; } if(e.k==='block'&&cur)blk++; if(e.k==='post')mis++; } M.ev.length=0;
    if(M.state!=='play')continue; if(T.has&&M.puck.y>25)ozt+=1/120;
    if(c&&c.team===0&&c.wind<=0){ if(who!==c){who=c;next=M.t+0.45+Math.random()*0.5;} if(M.t>=next){ next=M.t+0.3; const d=Math.hypot(c.x,89-c.y);
        let best=null,bv=-9; for(const m of T.sk) if(m!==c){ const ln=HockeyAI.lane(M,T,M.puck.x,M.puck.y,m.x,m.y,65); const v=ln*1.2+(m.y-c.y)*0.022+Math.random()*0.5-(c.y>25&&m.y<27?1:0); if(v>bv){bv=v;best=m;} }
        if(c.y>30&&c.y<86&&d<RNG&&Math.random()<(d<30?0.65:0.3)) M.tapShoot(Math.random()<0.5?0:Math.random()<0.5?-1:1);
        else if(Math.random()<0.6){ M.tapPass(best.x,best.y); if(best.y>50&&best.y<85&&Math.random()<0.35) M.tapShoot(0); } } } else if(!c||c.team!==0) who=null; }
  sog+=T.st.shots; oppSog+=M.teams[1].st.shots; if(T.score===0)zero++; }
console.log(`level ${L}: goals for ${(gf/N).toFixed(2)} against ${(ga/N).toFixed(2)} | attempts ${(att/N).toFixed(1)}, on goal ${(sog/N).toFixed(1)}, blocked ${(blk/N).toFixed(1)}, scoring ${(gf/att*100).toFixed(0)}% of attempts | attacking time ${(ozt/N).toFixed(0)} s | games without a goal ${(zero/N*100).toFixed(0)}% | opp on goal ${(oppSog/N).toFixed(1)}`);
for(const k of Object.keys(B).sort())console.log('  ',k.padEnd(18),'shots/game',(B[k][0]/N).toFixed(1).padStart(4),' goals',(B[k][2]/B[k][0]*100).toFixed(0)+'%');
