/* группы рук: мои частоты, топы (розданные карты известны, включая фолд), EV групп относительно фолда */
const fs=require('fs'),L=require('./lib.cjs'),K=require('../../lib/cards.js');const H=L.hero(),H169=K.H169,CB=H169.map(h=>h.combos);
const D={T:new Map(),R:new Map()},E=new Map();/* spot(без страты) → h → act → n */
for(const l of fs.readFileSync(L.S+'ref.nd','utf8').split('\n')){if(!l.startsWith('["h","D'))continue;const [,k,v]=JSON.parse(l),a=k.split('|');if(a[0]==='DO')continue;
 const act=a[a.length-2],h=+a[a.length-1].slice(1),s=[a[1].slice(1),a[3][0],...a.slice(4,-2)].join('|');/* tbl,стол,поз,опп,банд,L,C */
 const M=D[a[0][1]];let m=M.get(s);if(!m)M.set(s,m={});const c=m[h]||(m[h]={n:0});c[act]=(c[act]||0)+v[0];c.n+=v[0];
 const ek=s+'|'+act+'|'+h;let e=E.get(ek);if(!e)E.set(ek,e=[0,0,0]);for(let i=0;i<3;i++)e[i]+=v[i];}
const ks=d=>[d.tbl,d.tb,L.pb(d.pos),d.opp?L.pb(d.opp):'',d.band,d.L,d.C].join('|');
/* частота руки: топы + реги как подпорка (вес 15), реги — на обоих столах */
const other=s=>{const a=s.split('|');a[1]=a[1]==='6'?'9':'6';return a.join('|')};
function pr(s,h){const z=(M,q)=>{const m=M.get(q);return m&&m[h]||{n:0}};const t=z(D.T,s),r=z(D.R,s),t2=z(D.T,other(s)),r2=z(D.R,other(s));const o={};const acts=new Set([t,r,t2,r2].flatMap(x=>Object.keys(x)));acts.delete('n');
 const base={},bn=r.n+.3*(r2.n+t2.n);if(!bn&&!t.n)return null;for(const a of acts)base[a]=bn?((r[a]||0)+.3*((r2[a]||0)+(t2[a]||0)))/bn:0;const k=bn?15:0;for(const a of acts)o[a]=((t[a]||0)+k*base[a])/(t.n+k);return o}
exports.pr=pr;exports.ks=ks;exports.E=E;exports.H=H;exports.D=D;
const RK='23456789TJQKA';
const fam=h=>{const {hi,lo,s}=H169[h];if(s==='p')return hi<=3?'22-55':hi<=6?'66-88':hi<=8?'99-TT':'JJ+';const S=s==='s';
 if(hi===12)return lo>=10?(S?'AQs+':'AQo+'):S?(lo>=8?'ATs-AJs':lo>=4?'A6s-A9s':'A2s-A5s'):(lo>=8?'ATo-AJo':lo>=5?'A7o-A9o':'A2o-A6o');
 if(lo>=8)return S?'KTs-QJs-JTs':'KTo-QJo-JTo';if(hi===11)return S?(lo>=5?'K7s-K9s':'K2s-K6s'):(lo>=5?'K7o-K9o':'K2o-K6o');
 if(hi>=9&&S)return lo>=6?'Q8s-J8s+':'Q2s-Q7s,J2s-J7s';if(hi>=9)return lo>=6?'Q8o-J8o+':'Q2o-Q7o,J2o-J7o';
 const g=hi-lo;return S?(g<=2?'T8s-32s связки':'слабые одномастные'):(g<=2&&hi>=5?'T8o-75o связки':'мусор разномастный')};exports.fam=fam;
if(require.main===module){const spots=[
 ['RFI BTN 20-35',d=>d.tbl==='RFI'&&d.pos==='BTN'&&d.band==='20-35'],['RFI BTN 36+',d=>d.tbl==='RFI'&&d.pos==='BTN'&&d.eff>=36],['RFI BTN 12-19',d=>d.tbl==='RFI'&&d.pos==='BTN'&&d.band==='12-19'],
 ['RFI CO 20+',d=>d.tbl==='RFI'&&d.pos==='CO'&&d.eff>=20],['RFI HJ 20+',d=>d.tbl==='RFI'&&L.pb(d.pos)==='MP'&&d.eff>=20],['RFI EP 20+',d=>d.tbl==='RFI'&&L.pb(d.pos)==='EP'&&d.eff>=20],
 ['RFI SB 20+',d=>d.tbl==='RFI'&&L.pb(d.pos)==='SB'&&d.eff>=20],['RFI SB 12-19',d=>d.tbl==='RFI'&&L.pb(d.pos)==='SB'&&d.band==='12-19'],['RFI <12',d=>d.tbl==='RFI'&&d.band==='<12'],
 ['BB vs open C0 20-35',d=>d.tbl==='VSO'&&d.C==='C0'&&d.pos==='BB'&&d.band==='20-35'],['BB vs open C0 36+',d=>d.tbl==='VSO'&&d.C==='C0'&&d.pos==='BB'&&d.eff>=36],['BB vs open C0 12-19',d=>d.tbl==='VSO'&&d.C==='C0'&&d.pos==='BB'&&d.band==='12-19'],
 ['BB multi 12+',d=>d.tbl==='VSO'&&d.C!=='C0'&&d.pos==='BB'&&d.eff>=12],['SB vs open C0 20+',d=>d.tbl==='VSO'&&d.C==='C0'&&L.pb(d.pos)==='SB'&&d.eff>=20],['BTN vs open 20+',d=>d.tbl==='VSO'&&d.C==='C0'&&d.pos==='BTN'&&d.eff>=20],['CO/HJ/EP vs open 20+',d=>d.tbl==='VSO'&&d.C==='C0'&&['CO','MP','EP'].includes(L.pb(d.pos))&&d.eff>=20],
 ['VS3 opener 20-60',d=>d.tbl==='VS3'&&d.nR===2&&d.dn>0&&d.eff>=20&&d.eff<60],['VS3 opener 60+',d=>d.tbl==='VS3'&&d.nR===2&&d.dn>0&&d.eff>=60],['AI R1',d=>d.tbl==='AI'&&d.L==='R1'],['AI R2 opener',d=>d.tbl==='AI'&&d.L==='R2'&&d.dn>0],['ISO BB 20+',d=>d.tbl==='ISO'&&d.pos==='BB'&&d.eff>=20],['ISO nonblind',d=>d.tbl==='ISO'&&!['BB','SB'].includes(L.pb(d.pos))&&d.eff>=20]];
 for(const [nm,f] of spots){const G={},all={n:0,h:{},t:{}};let miss=0;for(const d of H){if(!f(d))continue;const s=ks(d),p=pr(s,d.h);if(!p){miss++;continue}const k=fam(d.h);const g=G[k]||(G[k]={n:0,h:{},t:{},r:{}});g.n++;all.n++;g.h[d.act]=(g.h[d.act]||0)+1;(g.r[d.act]||(g.r[d.act]=[])).push(d.rel);all.h[d.act]=(all.h[d.act]||0)+1;for(const a in p){g.t[a]=(g.t[a]||0)+p[a];all.t[a]=(all.t[a]||0)+p[a]}
   for(const a in p)if(a!=='fold'){const e=E.get(s+'|'+a+'|'+d.h);if(e){g.e=g.e||{};const x=g.e[a]||(g.e[a]=new Map());x.set(s+d.h,e)}}}
  const line=g=>Object.keys({...g.h,...g.t}).filter(a=>a!=='check'||1).sort().map(a=>`${a} ${((g.h[a]||0)/g.n*100).toFixed(0)}/${((g.t[a]||0)/g.n*100).toFixed(0)}`+(g.e&&g.e[a]?(()=>{let n=0,x=0,q=0;for(const e of g.e[a].values()){n+=e[0];x+=e[1];q+=e[2]}const m=x/n,se=Math.sqrt((q/n-m*m)/n);const r=g.r[a]||[],hm=r.reduce((u,v)=>u+v,0)/r.length,hs=Math.sqrt(r.reduce((u,v)=>u+(v-hm)**2,0)/r.length/r.length);return ` [EV ${m.toFixed(2)}±${se.toFixed(2)}`+(r.length>9?`; я ${hm.toFixed(1)}±${hs.toFixed(1)}`:'')+']'})():'')).join(' ');
  console.log('\n### '+nm+' n='+all.n+' miss '+miss+' '+Object.keys({...all.h,...all.t}).map(a=>`${a} ${((all.h[a]||0)/all.n*100).toFixed(1)}/${((all.t[a]||0)/all.n*100).toFixed(1)}`).join(' '));
  for(const [k,g] of Object.entries(G).sort((a,b)=>b[1].n-a[1].n))console.log('  '+k.padEnd(20),String(g.n).padStart(5),line(g))}}
