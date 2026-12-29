// Team play, on both benches: is the man in the slot checked, do forwards come back in their lanes, does a team a man down stay home,
// and does a carrier with everybody beaten go to the net? node test/shape.js <games> <level, -1 for computer v computer at full strength>
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||16, L=+(process.argv[3]??-1), R={}, add=(k,v=1)=>R[k]=(R[k]||0)+v, hyp=Math.hypot, isD=p=>p.pos[1]==='D', SEED=+process.argv[4]||300;
const med=(a,q=.5)=>a.length?a.sort((x,y)=>x-y)[Math.floor(a.length*q)]:NaN, A={slotNear:[],slotGoal:[],spread:[],pk:[0,0,0,0,0,0],pkHas:[0,0,0,0,0,0]}; let goals=0,shots=0; const W={};
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:SEED+g,user:L<0?-1:0,level:L<0?undefined:L}); let n=0, slotT=0, slotC=null, home=false, run=null, drop=0;
  while(M.state!=='over'&&n++<120*3000){ M.step(1/120); const c=M.puck.c;
    if(L>=0&&c&&c.team===0&&M.t-c.gotT>.6&&n%40===0&&c.wind<=0)HockeyAI.decide(M,c);
    for(const e of M.ev){ if(e.k==='goal'){goals++; if(run&&e.team===run.c.team)run.goal=1;} if(e.k==='shot'){shots++; if(run&&e.p===run.c)run.shot=1;} } M.ev.length=0;
    if(M.state!=='play'){ if(run)end(run); run=null; slotC=null; drop=M.t; continue; } if(n%12) continue; // ten looks a second
    for(const T of M.teams){ const u=M.up(T), d=T.dir, py=M.puck.y*d; if(u<0&&M.period<4&&py>25){ const k=T.sk.filter(p=>p.y*d>25).length; (T.has?A.pkHas:A.pk)[k]++; } }
    if(!c||c.pos==='G'){ slotC=null; if(!(run&&run.c.wind>0)&&run&&!M.puck.shot){ end(run); run=null; } continue; }
    const T=c.T, O=M.teams[1-c.team], d=T.dir, x=c.x*d, y=c.y*d, vx=c.vx*d, vy=c.vy*d, dn=hyp(x,89-y), l=o=>[o.x*d,o.y*d], even=!M.up(T);
    // 1. in the slot with the puck, the defence at home: at least three of them back when he got it there
    const gs=O.sk.filter(o=>{const[a,b]=l(o);return hyp(a,89-b)<dn-1;}), near=Math.min(...O.sk.map(o=>hyp(o.x-c.x,o.y-c.y)));
    if(y>50&&y<84&&Math.abs(x)<18){ if(slotC!==c){slotC=c;slotT=M.t;home=O.sk.filter(o=>l(o)[1]>50).length>2&&T.entryT>2;} if(home&&M.t-slotT>.3){ add('slot'); const ng=Math.min(30,...gs.map(o=>hyp(o.x-c.x,o.y-c.y)));
        A.slotNear.push(near); A.slotGoal.push(ng); if(near>8)add('slot alone'); if(even){ add('slot even'); if(near>8)add('slot even alone'); if(M.t-drop>3){ add('slot set'); if(near>8)add('slot set alone'); } } if(ng>8)add('slot open'); const D=O.sk.filter(isD); if(D.every(p=>hyp(p.x-c.x,p.y-c.y)>8&&p.y*d>68&&Math.abs(p.x)<14&&(p.vx*(c.x-p.x)+p.vy*(c.y-p.y))/hyp(p.x-c.x,p.y-c.y)<4))add('slot statues'); } } else slotC=null;
    // 2. the way back: carrier coming at speed between the lines
    if(even&&vy>9&&y>-30&&y<45){ const F=O.sk.filter(p=>!isD(p)); if(F.length===3){ add('rush'); const tail=F.filter(p=>{const[a,b]=l(p);return b<y-1&&b>y-45&&Math.abs(a-x)<11;}).length; if(tail>1)add('rush queue2'); if(tail>2)add('rush queue3'); const xs=F.map(p=>p.x).sort((a,b)=>a-b); A.spread.push(xs[2]-xs[0]); add('rush goalside',O.sk.filter(o=>l(o)[1]>y+1).length); add('rush F goalside',F.filter(o=>l(o)[1]>y+1).length); let cl=0; for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)if(hyp(F[i].x-F[j].x,F[i].y-F[j].y)<11)cl++; if(cl)add('rush pairs close'); } }
    // 3. everybody beaten: no skater of theirs is nearer to the net, and none can be there first
    const beat=y>0&&y<78&&(!T.offs)&&O.sk.every(o=>{const[a,b]=l(o);return hyp(a,84-b)>hyp(x,84-y)-2;})&&!T.sk.some(p=>p!==c&&p.y*d>25&&y<25);
    if(y>2&&y<74&&!T.offs&&c.wind<=0&&M.t-c.gotT>.35&&!(y<25&&T.sk.some(p=>p!==c&&p.y*d>25))){ const nd=hyp(x,84-y); if(O.sk.every(o=>{const[a,b]=l(o),q=H.segNear(x,y,0,84,a+o.vx*d*.2,b+o.vy*d*.2);return q[0]<=.02||q[1]>6+q[0]*nd*.14;})){ add('lane'); const sp=hyp(vx,vy), cs=(vx*-x+vy*(84-y))/nd/(sp||1); if(sp<13)add('lane slow'); if(sp>=5&&cs<.75)add('lane off'); if(sp<13||cs<.75){ const k=c.role.replace('puck: ','')+(y>25?'':' (nz)'); W[k]=(W[k]||0)+1; } } }
    if(run&&run.c!==c){ end(run); run=null; }
    if(beat&&!run) run={c,t:M.t,n:0,x,y,brake:0,away:0,wide:0}; if(run&&run.c===c){ if(beat&&c.wind<=0&&y<72){ run.n++; const sp=hyp(vx,vy), to=(vx*-x+vy*(86-y))/(hyp(x,86-y)||1); if(sp<13)run.brake++; if(to<sp*.7)run.away++; if(Math.abs(x)>24&&y>45)run.wide++; } if(M.t-run.t>4){end(run);run=null;} }
  } }
function end(r){ if(r.n<4)return; add('beaten'); add('b n',r.n); add('b brake',r.brake); add('b away',r.away); add('b wide',r.wide); if(r.shot)add('b shot'); if(r.goal)add('b goal'); }
const pc=(a,b)=>(100*(R[a]||0)/(R[b]||1)).toFixed(0)+'%', pk=a=>{const s=a.reduce((x,y)=>x+y,0)||1;return a.map((v,i)=>i+': '+(100*v/s).toFixed(0)+'%').join('  ')+'  mean '+(a.reduce((x,y,i)=>x+y*i,0)/s).toFixed(2)+` (${(s/10/N).toFixed(1)} s/game)`;};
console.log(`${N} games, goals ${(goals/N).toFixed(2)} attempts ${(shots/N).toFixed(1)}`);
console.log(`puck in the slot, defence at home ${(R.slot/10/N).toFixed(1)} s/game: nearest checker median ${med(A.slotNear).toFixed(1)} ft, nearest between him and the net ${med(A.slotGoal).toFixed(1)} | nobody within 8 ft ${pc('slot alone','slot')} (at even strength ${pc('slot even alone','slot even')} of ${(R['slot even']/10/N).toFixed(1)} s, and later than 3 s after a faceoff ${pc('slot set alone','slot set')} of ${(R['slot set']/10/N).toFixed(1)} s), nobody in front of him within 8 ft ${pc('slot open','slot')} | both defencemen staying at the net, not coming out ${pc('slot statues','slot')}`);
console.log(`coming back ${(R.rush/10/N).toFixed(1)} s/game: two or more in a line behind the carrier ${pc('rush queue2','rush')}, three ${pc('rush queue3','rush')} | two forwards within 11 ft of each other ${pc('rush pairs close','rush')} | forwards spread over ${med(A.spread).toFixed(0)} ft | goal side ${(R['rush goalside']/R.rush).toFixed(2)} men, of them forwards ${(R['rush F goalside']/R.rush).toFixed(2)}`);
console.log('a man down, puck in their zone, players over the line. Without it',pk(A.pk)); console.log('   with it',pk(A.pkHas));
console.log(`everybody beaten ${(R.beaten/N).toFixed(1)}/game: slow ${pc('b brake','b n')} of the time, not towards the net ${pc('b away','b n')}, out wide ${pc('b wide','b n')} | ends in a shot ${pc('b shot','beaten')}, a goal ${pc('b goal','beaten')}`);
console.log(`open lane to the net in front of him ${(R.lane/10/N).toFixed(1)} s/game: slow ${pc('lane slow','lane')}, skating somewhere else ${pc('lane off','lane')} | what he was doing then: ${Object.entries(W).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([k,v])=>k+' '+(v/10/N).toFixed(1)+' s').join(', ')}`);
