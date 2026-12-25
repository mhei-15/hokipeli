// What a goalie does with the puck he has got: after a save, or a puck sent in or left lying; with opponents near or not.
// node test/smother.js <games> <first seed> [level|ai]. With a level team 0 is a person who never touches his goalie. D=<folder> in front: another copy of js
for (const f of ['engine','spots','ai','teams']) require('../'+(process.env.D||'js')+'/'+f+'.js');
const H=Hockey,N=+process.argv[2]||20,S0=+(process.argv[3]||1),L=process.argv[4]||'ai',AI=L==='ai',R={};
for(let g=0;g<N;g++){ const M=new H.Match({teams:HockeyTeams,seed:S0+g,user:AI?-1:0,level:AI?undefined:+L}); let G=null,nx=0; const sv=[-9,-9];
  while(M.state!=='over'&&M.period<4){ M.step(1/120); const c=M.puck.c,play=M.state==='play';
    if(G&&(!play||c!==G.c)){ const h=!play?(M.why==='offside'?'other':'covered'):M.puck.pass&&M.puck.pass.by===G.c?'passed':'lost',k=(G.sv?'after a save':'sent in or loose').padEnd(17)+(G.home?'crease ':'outside')+(G.near<20?' opponent within 20 ft':G.near<40?' within 40 ft':' further away').padEnd(23); const r=R[k]=R[k]||{n:0,covered:0,passed:0,lost:0,other:0,t:[]}; r.n++; r[h]++; if(h==='covered')r.t.push(M.t-G.t); G=null; }
    for(const e of M.ev)if(e.k==='save')sv[e.g.team]=M.t; M.ev.length=0;
    if(play&&c&&c.pos==='G'&&!G)G={c,t:M.t,sv:M.t-sv[c.team]<3,home:M.crease(c),near:Math.min(...M.teams[1-c.team].sk.map(o=>Math.hypot(o.x-c.x,o.y-c.y)))};
    if(!AI&&play&&c&&c.team===0&&c.pos!=='G'&&c.wind<=0&&M.t-c.gotT>.6&&M.t>nx){nx=M.t+.35;HockeyAI.decide(M,c);} } }
console.log(`${N} games, a game:`); for(const k of Object.keys(R).sort()){const r=R[k]; r.t.sort((a,b)=>a-b); console.log('  '+k,(r.n/N).toFixed(2).padStart(6),['covered','passed','lost'].map(h=>h+' '+(100*r[h]/r.n).toFixed(0)+'%').join(', '),r.t.length?`whistle after ${r.t[r.t.length>>1].toFixed(2)} s`:'');}
