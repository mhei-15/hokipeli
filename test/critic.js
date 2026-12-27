// The game beside VISION.md, in numbers: how goals come about, the play in their zone, power plays and penalty killing, changes, positions, the last half minute.
// node test/critic.js <games> <first seed> [level|ai]. ai: two computers at full strength, both counted. With a level an ordinary person's bot is team 0: "you" is his team, "comp" the other. D=<folder>. RAW=1 in front: as JSON, and node test/critic.js sum <files> adds up runs made side by side. SHOW=1: when somebody alone with the goalie passes
for (const f of ['engine','spots','ai','teams','solo']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey, N=+process.argv[2]||20, S0=+(process.argv[3]||1), L=process.argv[4]||'ai', AI=L==='ai', hyp=Math.hypot, R=[{},{}], A=[{},{}];
if(process.argv[2]==='sum'){ const q=process.argv.slice(3).map(f=>JSON.parse(require('fs').readFileSync(f,'utf8').trim().split('\n').pop())); for(const z of q)for(const i of [0,1]){for(const k in z.R[i])R[i][k]=(R[i][k]||0)+z.R[i][k];for(const k in z.A[i])A[i][k]=(A[i][k]||[]).concat(z.A[i][k]);} show(q.reduce((s,z)=>s+z.N,0),q[0].AI); process.exit(); }
let sd=S0*7919; const rnd=()=>{sd=(sd*1103515245+12345)%2147483648;return sd/2147483648;}, add=(t,k,v=1)=>{const Q=R[AI?0:t];Q[k]=(Q[k]||0)+v;}, put=(t,k,v)=>{const Q=A[AI?0:t];(Q[k]=Q[k]||[]).push(Math.round(v*10)/10);}, isD=p=>p.pos[1]==='D';
for(let g=0;g<N;g++){
  const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:AI?-1:0,level:AI?undefined:+L,solos:!AI,auto:true}), J=[0,1].map(()=>({passes:[],set:0,setP:0,ppP:0,pin:0,clr:null,kill:0,beaten:null}));
  let shot=null, who=null, nx=0, n=0, last=null;
  while(M.state!=='over'&&M.period<4){
    M.step(1/120); const pk=M.puck, c=pk.c; n++;
    for(const e of M.ev){
      if(e.k==='pass'&&e.p.pos!=='G'){ const p=e.p, T=p.T, O=M.teams[1-T.id], d=T.dir, P=pk.pass, to=P&&P.to, x=p.x*d, y=p.y*d; if(!to)continue; const tx=pk.x*d+pk.vx*d/hyp(pk.vx,pk.vy)*P.len, ty=pk.y*d+pk.vy*d/hyp(pk.vx,pk.vy)*P.len, j=J[T.id]; j.passes.push({t:M.t,x,y,tx,ty}); if(y>25)j.zp=(j.zp||0)+1; add(T.id,'passes');
        if(p.alone&&y>25&&M.t-p.gotT>.25&&!M.solo){ add(T.id,'pass when alone with the goalie'); if(ty<y-4)add(T.id,'  alone, and back'); if(process.env.SHOW)console.log('alone',S0+g,M.t.toFixed(2),p.pos,x.toFixed(0),y.toFixed(0),'->',to.pos,tx.toFixed(0),ty.toFixed(0)); }
        if(y<-60&&ty<-60&&x*tx<0){ const k=y+(ty-y)*(-x)/(tx-x); if(k>-87){ add(T.id,'pass across the front of the own net'); last={t:M.t,T}; } }
        if(y>25&&ty>25&&T.entryT>2.3){ const up=M.up(T)>0; add(T.id,up?'pp passes':'set passes'); if(x*tx<0&&Math.abs(tx-x)>24&&y<82&&ty<82&&y>45&&ty>45)add(T.id,up?'pp seam passes':'set seam passes'); if(ty>68&&Math.abs(tx)<16&&Math.abs(tx)>3&&x*tx<0)add(T.id,up?'pp back door passes':'set back door passes'); if(y>62&&ty>70&&x*tx>0&&Math.abs(tx)>14)add(T.id,'low passes on one side'); } }
      if(e.k==='steal'||e.k==='catch'){ if(last&&M.t-last.t<1.2&&pk.c&&pk.c.T!==last.T)add(last.T.id,'  across the net, and lost'); if(last&&M.t-last.t>1.2)last=null; }
      if(e.k==='dump'){ const T=e.p.T,y=e.p.y*T.dir; if(y<-25){ add(T.id,'clears'); J[T.id].clr={t:M.t,subs:0,sh:T.lineT,up:M.up(T)}; } }
      if(e.k==='change'){ const j=J[e.team]; if(j.clr&&M.t-j.clr.t<6)j.clr.subs++; add(e.team,'changes'); if(M.up(M.teams[e.team])<0)add(e.team,'changes a man short'); }
      if(e.k==='shot'){ const p=e.p,T=p.T,O=M.teams[1-T.id],d=T.dir,x=p.x*d,y=p.y*d,j=J[T.id],L=j.passes[j.passes.length-1],up=M.up(T); j.shT=M.t; if(y<25)continue; let b=0; for(const o of O.sk){const q=H.segNear(p.x,p.y,0,89*d,o.x,o.y); if(q[0]>.04&&q[0]<.9&&q[1]<2.2)b++;}
        const near=Math.min(...O.sk.map(o=>hyp(o.x-p.x,o.y-p.y))), rec=L&&M.t-L.t<2.6, how=T.entryT<4?'off the rush':up>0?'power play':'set play'; shot={T,how,one:!!e.one,seam:rec&&L.x*L.tx<0&&Math.abs(L.tx-L.x)>20&&L.y<86,low:rec&&L.y>82,d:e.d,solo:!!M.solo,reb:j.sv&&M.t-j.sv<2.2,near};
        add(T.id,'shots'); add(T.id,'shots '+how); put(T.id,'shot distance',e.d); if(b)add(T.id,'shots with a body in the way'); if(up>0){ add(T.id,'pp shots'); if(e.one)add(T.id,'pp one-timers'); } if(e.one)add(T.id,'one-timers'); if(e.d<28&&Math.abs(x)<16)add(T.id,'shots from the slot'); if(Math.abs(x)>9&&(89-y)<Math.abs(x)*.45)add(T.id,'shots from a hopeless angle');
        if(shot.seam)add(T.id,'shots after a pass across'); if(shot.low)add(T.id,'shots after a pass from behind the net or the goal line'); if(shot.reb)add(T.id,'shots off a rebound'); if(how!=='off the rush')put(T.id,'passes in the zone before a set shot',j.zp||0); }
      if(e.k==='save')J[1-e.g.team].sv=M.t;
      if(e.k==='goal'&&shot&&shot.T.id===e.team){ const s=shot,t=e.team; add(t,'goals'); add(t,'goals '+(s.solo?'on a breakaway':s.how)); if(s.one)add(t,'goals by one-timer'); if(s.seam)add(t,'goals after a pass across'); if(s.low)add(t,'goals after a pass from below'); if(s.reb)add(t,'goals off a rebound'); if(s.near>10)add(t,'goals with nobody within 10 ft of the shooter'); }
    }
    M.ev.length=0;
    if(M.solo){ const s=M.solo; if(s.me&&89-s.p.y<18)M.solo.aim || (M.tapShoot(0, 0, true), M.swipe(M.rand() < .5 ? -1 : 1, M.rand() < .5 ? 1 : -1)); if(!s.me&&s.cue&&!s.did&&(s.did=1))M.stop(s.cue.x+(rnd()-.5)*1.4,s.cue.z+(rnd()-.5)*1.1); continue; }
    if(M.state!=='play'){ for(const T of M.teams){const j=J[T.id]; done(T,j); j.pin=0; j.zp=0; j.in=0;} who=null; continue; }
    if(!AI&&c&&c.team===0&&c.wind<=0){ const T=M.teams[0]; if(who!==c){who=c;nx=M.t+.45+rnd()*.5;} if(M.t>=nx){ nx=M.t+.3; const d=hyp(c.x,89-c.y); let best=null,bv=-9; for(const m of T.sk)if(m!==c){const v=HockeyAI.lane(M,T,pk.x,pk.y,m.x,m.y,65)*1.2+(m.y-c.y)*.022+rnd()*.5-(c.y>25&&m.y<27?1:0); if(v>bv){bv=v;best=m;}} if(c.y>30&&c.y<86&&d<42&&rnd()<(d<30?.65:.3))M.tapShoot(rnd()<.5?0:rnd()<.5?-1:1); else if(rnd()<.6){M.tapPass(best.x,best.y); if(best.y>50&&best.y<85&&rnd()<.35)M.tapShoot(0);} } } else if(!c||c.team!==0)who=null;
    if(n%12)continue; // ten looks a second
    for(const T of M.teams){ const t=T.id,O=M.teams[1-t],j=J[t],d=T.dir,py=pk.y*d,px=pk.x*d,up=M.up(T),even=!up&&!T.out&&!O.out,l=p=>[p.x*d,p.y*d];
      add(t,'t'); if(j.clr&&M.t-j.clr.t>6)done(T,j);
      if(T.has&&py>25){ add(t,'zone t'); } if(c&&c.team===t&&py>25&&!j.in){j.in=M.t;j.zp=0;add(t,'stays in the zone');} else if(j.in&&(py<20||c&&c.team!==t)){put(t,'length of a stay in the zone',M.t-j.in);put(t,'passes in a stay in the zone',j.zp); const L=j.passes[j.passes.length-1], man=M.up(T)>0?'man up, ':''; if(man)put(t,'man up: length of a stay in the zone',M.t-j.in); add(t,man+'stay ends: '+(j.shT&&M.t-j.shT<2.5?'after a shot':py<20?'puck out':L&&M.t-L.t<1.6?'a pass lost':'taken off the carrier')); if(M.t-j.in>8)add(t,'stays over 8 s');j.in=0;j.zp=0;}
      // pinned in: their puck in the own zone
      if(py<-25&&!T.has)j.pin+=.1; else if(py>-20){ if(j.pin>6)put(t,'long stay in the own zone',j.pin); j.pin=0; }
      if(up<0){ add(t,'kill t'); put(t,'shift of penalty killers',T.lineT); if(py<-25&&!T.has){ add(t,'pk t'); const s=T.sk.map(l); const slot=O.sk.filter(o=>{const[x,y]=l(o);return y<-58&&y>-86&&Math.abs(x)<13&&o!==c;}); for(const o of slot){ add(t,'pk slot men'); if(Math.min(...T.sk.map(p=>hyp(p.x-o.x,p.y-o.y)))>7)add(t,'pk slot men free'); }
        if(s.filter(q=>hyp(q[0],q[1]+76)<22).length>=3)add(t,'pk three in front'); } }
      if(up>0&&T.has&&py>25){ add(t,'pp zone t'); }
      if(!even)continue; add(t,'even t');
      const f=T.sk.filter(p=>!isD(p)),D=T.sk.filter(isD),W=Object.fromEntries(T.sk.map(p=>[p.pos,l(p)]));
      if(W.LW&&W.RW&&W.LW[0]>W.RW[0]+6)add(t,'wings swapped'); if(W.LD&&W.RD&&W.LD[0]>W.RD[0]+6)add(t,'defence pair swapped');
      if(D.length===2&&f.length===3){ const ys=f.map(p=>l(p)[1]).sort((a,b)=>a-b), dy=D.map(p=>l(p)[1]).sort((a,b)=>a-b); if(dy[1]>ys[2]+4)add(t,'a defenceman the furthest man up'); if(T.has&&py>25&&dy[0]>45)add(t,'nobody back at their line'); }
      let cl=0; for(let a=0;a<5;a++)for(let b=a+1;b<5;b++)if(T.sk[a]&&T.sk[b]&&hyp(T.sk[a].x-T.sk[b].x,T.sk[a].y-T.sk[b].y)<5)cl=1; if(cl)add(t,'two mates within 5 ft');
      for(const p of T.sk){ add(t,'men'); if(hyp(p.vx,p.vy)<2.5&&p!==c&&!p.fell)add(t,'men standing still'); }
      if(T.has&&py>25&&T.entryT>2.3&&c&&c.team===t){ add(t,'set t'); const w=Math.abs(px); add(t,py>72&&w>14?'set: puck low':py<48?'set: puck at the points':w>18?'set: puck on the wall':'set: puck in the middle'); if(M.t-c.gotT>3)add(t,'set: held over 3 s'); }
      // the last half minute, behind by a goal or two, without the puck
      const dn=O.score-T.score; if(M.period===3&&M.clock<M.periodLen*.25&&dn>0&&dn<3&&c&&c.team!==t&&c.pos!=='G'){ add(t,'late t'); const ds=T.sk.map(p=>hyp(p.x-c.x,p.y-c.y)).sort((a,b)=>a-b); put(t,'late: nearest man to the puck',ds[0]); const n1=T.sk.reduce((a,b)=>hyp(a.x-c.x,a.y-c.y)<hyp(b.x-c.x,b.y-c.y)?a:b), q=((c.x-n1.x)*n1.vx+(c.y-n1.y)*n1.vy)/(ds[0]||1); if(ds[0]>9&&q<0)add(t,'late: nobody within 9 ft and the nearest not coming'); if(ds[0]>15)add(t,'late: nobody within 15 ft'); }
    }
  }
}
function done(T,j){ if(!j.clr)return; const c=j.clr; j.clr=null; if(c.up<0){add(T.id,'clears a man short'); if(c.subs)add(T.id,'  then a change');} else { if(c.sh>25){add(T.id,'clears on tired legs'); if(c.subs)add(T.id,'  tired, then a change'); } } }
if(process.env.RAW)console.log(JSON.stringify({N,R,A,AI})); else show();
function show(n=N,ai=AI){ const S=ai?2*n:n, ks=[...new Set(R.flatMap(q=>Object.keys(q)))].sort(), q=(a,p)=>{a=(a||[]).slice().sort((x,y)=>x-y);return a.length?a[Math.floor(a.length*p)]:NaN;}; console.log(`${n} games; a team a game${ai?'':': you, comp'}. Times in tenths of a second`);
  for(const k of ks)console.log('  '+k.padEnd(52)+(ai?[R[0]]:R).map(r=>((r[k]||0)/S).toFixed(2).padStart(9)).join('')); for(const k of [...new Set(A.flatMap(a=>Object.keys(a)))].sort())console.log('  '+k.padEnd(46)+(ai?[A[0]]:A).map(a=>` ${(a[k]||[]).length}: ${q(a[k],.25)} / ${q(a[k],.5)} / ${q(a[k],.9)}`).join('   |')); }
