'use strict';
/* Страница «Мои матрицы» → tgbot/data/leaks/матрицы.html (не в git). Запуск после ranges.cjs all */
const fs=require('fs'),P=require('./policy.cjs'),L=require('./lib.cjs'),HF=require('../../lib/handfix.js');
const {H,DIR,DEPTH,ORD}=P,J=JSON.parse(fs.readFileSync(DIR+'matr_all.json','utf8')),M=J.out;P.bins(M);
const RK='AKQJT98765432',ORDER=[];
for(let r=0;r<13;r++)for(let c=0;c<13;c++)ORDER.push(H.findIndex(h=>h.label===(r===c?RK[r]+RK[r]:r<c?RK[r]+RK[c]+'s':RK[c]+RK[r]+'o')));
/* мои раздачи в тех же спотах */
const pos=(lab,n)=>{if(/SB/.test(lab))return'SB';if(lab==='BB'||lab==='BTN')return lab;for(let m=Math.max(n,4);m<=9;m++){const A=HF.POS_NAMES[m],i=A.indexOf(lab);if(i>=0){const d=A.length-i;return d===1?'CO':d===2?'HJ':d===3?'MP':'EP'}}return''};
const bi=e=>e<12?0:e<20?1:e<36?2:e<60?3:e<100?4:5,MY={};
for(const d of L.hero()){const me=pos(d.pos,d.n),op=d.opp?pos(d.opp,d.n):'';let s=null;
 if(d.tbl==='RFI')s='RFI|'+me;else if(d.tbl==='VSO'&&!d.dn)s=(d.C==='C0'?'VSO|':'SQZ|')+me+'|'+op;
 else if(d.tbl==='VS3'&&d.nR===2&&d.dn===1&&d.C==='C0')s='F3|'+me+'|'+op;else if(d.tbl==='ISO'&&!d.dn&&!(me==='BB'&&d.L==='L1'))s=`ISO|${me}|${d.L==='L1'?1:2}`;
 if(!s)continue;const a=['open','iso','3bet','4bet'].includes(d.act)?'raise':d.act,k=s+'|'+bi(d.eff),x=MY[k]||(MY[k]={}),y=x[d.h]||(x[d.h]={});y[a]=(y[a]||0)+1}
const AC=['raise','call','limp','shove'],OUT={},MIN=700;let thin=0;
for(const k in M){const O=M[k],b=+k.split('|').pop(),s=k.split('|').slice(0,-1).join('|');if(O.n<MIN){thin++;continue}
 const base=O.p.check?'check':'fold',a=AC.filter(x=>O.ev[x]),f=a.map(()=>[]),e=a.map(()=>[]),se=a.map(()=>[]),t=a.map(()=>[]),n=a.map(()=>[]),tot=a.map(()=>0);
 const RG=P.range(O,b,k),rc=RG.reach,SW=rc?O.cnt.reduce((s,n,h)=>s+(rc[h]?n:0),0):0,wt=h=>rc?(rc[h]?O.cnt[h]/SW*100:0):H[h].combos/13.26;for(const h of ORDER){const pi=RG.R[h];a.forEach((x,i)=>{const v=Math.round((pi[x]||0)*100);f[i].push(v);tot[i]+=v/100*wt(h);const [ee,ss]=P.evc(O,h,x,k);e[i].push(+ee.toFixed(1));se[i].push(+ss.toFixed(1));t[i].push(Math.round(O.p[x][h]*100));n[i].push(O.nh[x][h])})}
 const rc0=P.range(O,b,k).reach,SW0=rc0?O.cnt.reduce((s,n,h)=>s+(rc0[h]?n:0),0):0;
 const top=a.map((x,i)=>ORDER.reduce((q,h,j)=>q+t[i][j]*(rc0?(rc0[h]?O.cnt[h]/SW0:0):H[h].combos/1326),0)),my=MY[k]?Object.fromEntries(ORDER.map((h,q)=>[q,MY[k][h]]).filter(x=>x[1])):0;
 (OUT[s]=OUT[s]||{})[b]={n:O.n,base,a,f,e,se,t,nh:n,tot:tot.map(x=>+x.toFixed(1)),top:top.map(x=>+x.toFixed(1)),fx:ORDER.map((h,q)=>RG.fix.has(h)?q:-1).filter(q=>q>=0),my};if(rc)OUT[s][b].w=ORDER.map(h=>rc[h]?O.cnt[h]:0)}
const PUSH={};
for(const t of ['AI1','F3AI','FSQAI'])for(const me of ORD)for(const op of ORD){const ok=t==='AI1'?ORD.indexOf(op)<ORD.indexOf(me)&&op!=='BB':ORD.indexOf(op)>ORD.indexOf(me);if(!ok||(t==='FSQAI'&&me==='SB'))continue;
 for(const d of DEPTH){const c=P.callEV(t,me,op,d);if(!c)continue;const k=t+'|'+me+'|'+op;(PUSH[k]=PUSH[k]||{})[d]={need:Math.round(c.need*100),th:P.thrCall(d),ev:ORDER.map(h=>c.ev[h]),eq:ORDER.map(h=>Math.round(c.eq[h]*1000)/10)}}}
/* мой опен → пуш: веса — как часто топы открывают руку на этой глубине */
for(const k in PUSH){const [t,me]=k.split('|');if(t==='AI1')continue;for(const d in PUSH[k]){const O=M['RFI|'+me+'|'+Math.max(1,bi(+d))];if(O&&O.p.raise)PUSH[k][d].w=ORDER.map(h=>O.p.raise[h]>=.1?+(O.p.raise[h]*H[h].combos).toFixed(2):0)}}
const page=fs.readFileSync(__dirname+'/matrix_page.html','utf8').replace('/*DATA*/',()=>'const M='+JSON.stringify(OUT)+',PU='+JSON.stringify(PUSH)+',LAB='+JSON.stringify(ORDER.map(h=>H[h].label))+',CMB='+JSON.stringify(ORDER.map(h=>H[h].combos))+',HANDS='+J.meta.known+';');
fs.writeFileSync(DIR+'матрицы.html',page);
console.log('спотов',Object.keys(OUT).length,'матриц',Object.values(OUT).reduce((s,x)=>s+Object.keys(x).length,0),'мало данных',thin,'размер',(page.length/1e6).toFixed(1)+' МБ');
if(process.argv[2]==='-v')for(const k of Object.keys(OUT).sort())for(const b in OUT[k]){const z=OUT[k][b];console.log(k.padEnd(15),['<12','12-19','20-35','36-59','60-99','100+'][b].padEnd(6),String(z.n).padStart(7),z.a.map((x,i)=>`${x} ${z.tot[i]} (${z.top[i]})`).join('  '))}
