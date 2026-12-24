/* цена отклонений: (частота топов − моя) × EV руки (топы+реги, рука известна), по рукам; устойчивость по румам, половинам и времени */
const L=require('./lib.cjs'),Q=require('./hands.cjs'),K=require('../../lib/cards.js');const {pr,ks,E,fam,H}=Q;
/* EV: рука в споте → семейство в споте → семейство в tbl|поз|банд */
const F1=new Map(),F2=new Map();const add=(M,k,e)=>{let x=M.get(k);if(!x)M.set(k,x=[0,0,0]);for(let i=0;i<3;i++)x[i]+=e[i]};
for(const [k,e] of E){const a=k.split('|'),h=+a.pop(),act=a.pop();const s=a.join('|');add(F1,s+'|'+act+'|'+fam(h),e);add(F2,[a[0],a[2],a[4],a[5],act,fam(h)].join('|'),e)}
function ev(s,act,h){const a=s.split('|'),z=[0,0,0],e=E.get(s+'|'+act+'|'+h)||z,f=F1.get(s+'|'+act+'|'+fam(h))||z,g=F2.get([a[0],a[2],a[4],a[5],act,fam(h)].join('|'))||z;const mg=g[0]?g[1]/(g[0]+20):0,mf=(f[1]+150*mg)/(f[0]+150);return (e[1]+150*mf)/(e[0]+150)}
function sef(s,act,h){const a=s.split('|');const g=F2.get([a[0],a[2],a[4],a[5],act,fam(h)].join('|'));if(!g||g[0]<5)return 5;const m=g[1]/g[0];return Math.sqrt(Math.max(g[2]/g[0]-m*m,1)/g[0])}
const late=d=>d.dn>0;const P=d=>L.pb(d.pos);
const spots={};for(const [p,t] of [['EP','EP'],['MP','HJ'],['CO','CO'],['BTN','BTN'],['SB','SB']])for(const [b,f] of [['<12',d=>d.eff<12],['12-19',d=>d.band==='12-19'],['20-35',d=>d.band==='20-35'],['36-59',d=>d.band==='36-59'],['60-99',d=>d.band==='60-99'],['100+',d=>d.eff>=100]])spots[`RFI ${t} ${b}`]=d=>d.tbl==='RFI'&&P(d)===p&&f(d);
const bn=[['<12',d=>d.band==='<12'],['12-19',d=>d.band==='12-19'],['20-35',d=>d.band==='20-35'],['36-59',d=>d.band==='36-59'],['60+',d=>d.eff>=60]];
for(const [b,f] of bn){for(const [o,os] of [['EP/HJ',['EP','MP']],['CO',['CO']],['BTN',['BTN']],['SB',['SB']]]){spots[`BB vs ${o} ${b}`]=d=>d.tbl==='VSO'&&d.C==='C0'&&d.pos==='BB'&&os.includes(L.pb(d.opp))&&f(d);if(o!=='SB')spots[`SB vs ${o} ${b}`]=d=>d.tbl==='VSO'&&d.C==='C0'&&P(d)==='SB'&&os.includes(L.pb(d.opp))&&f(d)}
 for(const p of ['BTN','CO','MP','EP'])spots[`${p} vs open ${b}`]=d=>d.tbl==='VSO'&&d.C==='C0'&&P(d)===p&&f(d);
 spots[`BB vs open+call ${b}`]=d=>d.tbl==='VSO'&&d.C!=='C0'&&d.pos==='BB'&&f(d);spots[`SB vs open+call ${b}`]=d=>d.tbl==='VSO'&&d.C!=='C0'&&P(d)==='SB'&&f(d);spots[`IP vs open+call ${b}`]=d=>d.tbl==='VSO'&&d.C!=='C0'&&!['SB','BB'].includes(P(d))&&f(d);
 spots[`my open vs 3bet ${b}`]=d=>d.tbl==='VS3'&&d.nR===2&&d.dn>0&&f(d);spots[`vs first shove ${b}`]=d=>d.tbl==='AI'&&d.L==='R1'&&d.dn===0&&f(d);spots[`my open vs shove ${b}`]=d=>d.tbl==='AI'&&d.L==='R2'&&d.dn>0&&f(d);spots[`cold vs open+shove ${b}`]=d=>d.tbl==='AI'&&d.L==='R2'&&d.dn===0&&f(d);
 spots[`ISO BB ${b}`]=d=>d.tbl==='ISO'&&d.pos==='BB'&&f(d);spots[`ISO SB ${b}`]=d=>d.tbl==='ISO'&&P(d)==='SB'&&f(d);spots[`ISO IP ${b}`]=d=>d.tbl==='ISO'&&!['BB','SB'].includes(P(d))&&f(d);}
const M=L.loadEV();const N=H[H.length-1].hn;
const res=[];for(const [nm,f] of Object.entries(spots)){const ds=H.filter(f);if(ds.length<60)continue;const R={nm,n:ds.length,me:{},top:{},v:{},cost:0,g:{},grp:{}};let ref=0;
 const D={};/* fam|act → Δ,cost,se */
 for(const d of ds){const r=L.look(M,d);if(r){ref++;const kk={wnmx:'Wx',gg:'GG',ps:'PS',wpn:'WPN'}[d.room];const seg=['half'+d.half,kk,d.date.replace(/\//g,'-')<'2026-07'?'до июля':'с июля'];const inn=d.act==='fold'||d.act==='check'?0:1;let ti=0;
   for(const a in r[1])if(a!=='n'){const q=r[1][a]/r[1].n;R.top[a]=(R.top[a]||0)+q;R.v[a]=(R.v[a]||0)+q*(1-q);if(a!=='fold'&&a!=='check')ti+=q}R.me[d.act]=(R.me[d.act]||0)+1;
   const agg=/open|iso|3bet|4bet|shove|raise/.test(d.act)?1:0;let ta=0;for(const a of ['open','iso','3bet','4bet','shove','raise'])ta+=(r[1][a]||0)/r[1].n;
   for(const s of seg){const g=R.grp[s]||(R.grp[s]=[0,0,0,0,0]);g[0]++;g[1]+=inn;g[2]+=ti;g[3]+=agg;g[4]+=ta}}
  const s=ks(d),p=pr(s,d.h);if(!p)continue;for(const a of new Set([...Object.keys(p),d.act])){if(a==='fold')continue;const dl=(p[a]||0)-(d.act===a?1:0),e=ev(s,a,d.h);const k=fam(d.h)+'|'+a;const x=D[k]||(D[k]=[0,0,0,0,0]);x[0]+=dl;x[1]+=dl*e;x[2]=sef(s,a,d.h);x[3]+=d.act===a?1:0;x[4]+=p[a]||0;R.cost+=dl*e}}
 R.se=Math.sqrt(Object.values(D).reduce((u,x)=>u+(x[0]*x[2])**2,0));R.ref=ref;R.D=D;res.push(R)}
require('fs').writeFileSync(L.S+'res.json',JSON.stringify({N,res}));
if(require.main===module){const pc=(o,a,n)=>((o[a]||0)/n*100).toFixed(1);
for(const R of res.sort((a,b)=>b.cost-a.cost)){console.log(`\n${R.nm} n=${R.n} | цена ${(R.cost/N*100).toFixed(3)}±${(R.se/N*100).toFixed(3)} bb/100 | `+Object.keys({...R.me,...R.top}).filter(a=>+pc(R.me,a,R.ref)+ +pc(R.top,a,R.ref)>.6).map(a=>{const z=((R.me[a]||0)-(R.top[a]||0))/Math.sqrt(R.v[a]||1);return `${a} ${pc(R.me,a,R.ref)}/${pc(R.top,a,R.ref)}(z${z.toFixed(1)})`}).join(' '));
 console.log('   вход: '+Object.entries(R.grp).filter(x=>x[1][0]>=40).map(([k,g])=>`${k} ${(g[1]/g[0]*100).toFixed(0)}/${(g[2]/g[0]*100).toFixed(0)}`).join(', '));}
console.log('ИТОГО',(res.reduce((a,b)=>a+b.cost,0)/N*100).toFixed(2))}
