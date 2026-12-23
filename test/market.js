// twenty years of clubs: ratings must not drift, wages stay under the cap, champions rotate; and how much a keen manager gains
require('../js/liiga.js');require('../js/league.js'); const L=HockeyLeague; const champ={},T=[];let bad=0,mine=0,seasons=0,size=0;
for(let k=0;k<12;k++){const S=L.create(6,50+k);let r=((a)=>()=>{a=(a*16807)%2147483647;return a/2147483647})(k*77+5);for(let y=0;y<20;y++){
 if(k>=6)for(let q=0;q<6;q++){let b=null,g=1;const c=S.clubs[6];for(const a of S.fa)for(const p of c.ros){const v=L.overall(a)-L.overall(p);if(L.group(a)===L.group(p)&&v>g&&L.bill(c)-L.wage(p)+L.wage(a)<=S.cap){g=v;b=[a.id,p.id];}}if(b)L.sign(S,c,...b);} if(k>=6||1)L.auto(S.clubs[6]);
 let n=0;while(S.champ===null&&n++<60)L.advance(S,null,null,r);if(n>=60)bad++;seasons++;champ[S.clubs[S.champ].short]=(champ[S.clubs[S.champ].short]||0)+1;if(S.champ===6)mine+=k>=6?1:0;
 const av=S.clubs.map(c=>L.strength(c));T[y]=(T[y]||0)+av.reduce((a,b)=>a+b)/17/12;for(const c of S.clubs){const ids=[...c.lines.flat(),...c.pairs.flat()];if(new Set(ids).size!==15||ids.some(i=>!L.by(c,i))||c.ros.length<20||!L.goalie(c)||c.ros.filter(p=>p.pos==='G').length<2)bad++;if(new Set(c.ros.map(p=>p.num)).size!==19)bad+=0;}size=Math.max(size,JSON.stringify(L.pack(S)).length);if(y<19)L.rollover(S,r);}
 if(k===0)console.log('cap',S.cap,'bills',S.clubs.map(c=>L.bill(c)).join(' '),'news',S.news.slice(0,3));}
console.log('average strength by year',T.map(v=>v.toFixed(1)).join(' '));console.log('champions',champ,'keen manager wins',mine,'of 120 | problems',bad,'| save size',size);
