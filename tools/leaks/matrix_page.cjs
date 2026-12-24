'use strict';
/* Страница «Мои матрицы» → tgbot/data/leaks/матрицы.html (не в git). Запуск после ranges.cjs all */
const fs=require('fs'),P=require('./policy.cjs'),PP=require('./pko_push.cjs'),L=require('./lib.cjs'),HF=require('../../lib/handfix.js');
const {H,DIR,ORD}=P,CUT=process.env.Q30?JSON.parse(fs.readFileSync(DIR+'opt30.json','utf8')).cut:null,J=JSON.parse(fs.readFileSync(DIR+'matr30_all.json','utf8')),M=J.out;P.bins(M);
const RK='AKQJT98765432',ORDER=[];
for(let r=0;r<13;r++)for(let c=0;c<13;c++)ORDER.push(H.findIndex(h=>h.label===(r===c?RK[r]+RK[r]:r<c?RK[r]+RK[c]+'s':RK[c]+RK[r]+'o')));
/* мои раздачи в тех же спотах */
const pos=(lab,n)=>{if(/SB/.test(lab))return'SB';if(lab==='BB'||lab==='BTN')return lab;for(let m=Math.max(n,4);m<=9;m++){const A=HF.POS_NAMES[m],i=A.indexOf(lab);if(i>=0){const d=A.length-i;return d===1?'CO':d===2?'HJ':d===3?'MP':'EP'}}return''};
const bi=e=>e<12?0:e<20?1:e<36?2:e<60?3:e<100?4:5,MY={};
for(const d of L.hero()){const me=pos(d.pos,d.n),op=d.opp?pos(d.opp,d.n):'';let s=null;
 if(d.tbl==='RFI')s='RFI|'+me;else if(d.tbl==='VSO'&&!d.dn)s=(d.C==='C0'?'VSO|':'SQZ|')+me+'|'+op;
 else if(d.tbl==='VS3'&&d.nR===2&&d.C==='C0')s=(d.dn===1?'F3|':'C3|')+me+'|'+op;else if(d.tbl==='ISO'&&!d.dn&&!(me==='BB'&&d.L==='L1'))s=`ISO|${me}|${d.L==='L1'?1:2}`;
 if(!s)continue;const a=['open','iso','3bet','4bet'].includes(d.act)?'raise':d.act,k=s+'|'+bi(d.eff),x=MY[k]||(MY[k]={}),y=x[d.h]||(x[d.h]={});y[a]=(y[a]||0)+1}
const AC=['raise','call','limp','shove'],OUT={},MIN=700;let thin=0;
for(const k in M){const O=M[k],b=+k.split('|').pop(),s=k.split('|').slice(0,-1).join('|');if(O.n<MIN){thin++;continue}
 const base=O.p.check?'check':'fold',a=AC.filter(x=>O.ev[x]),f=a.map(()=>[]),e=a.map(()=>[]),se=a.map(()=>[]),t=a.map(()=>[]),n=a.map(()=>[]),tot=a.map(()=>0);
 const RG=P.range(O,b,k),rc=RG.reach,SW=rc?O.cnt.reduce((s,n,h)=>s+(rc[h]?n:0),0):0,wt=h=>rc?(rc[h]?O.cnt[h]/SW*100:0):H[h].combos/13.26;for(const h of ORDER){const pi=RG.R[h];a.forEach((x,i)=>{const v=Math.round((pi[x]||0)*100);f[i].push(v);tot[i]+=v/100*wt(h);const [ee,ss]=P.evc(O,h,x,k);e[i].push(+ee.toFixed(1));se[i].push(+ss.toFixed(1));t[i].push(Math.round(O.p[x][h]*100));n[i].push(O.nh[x][h])})}
 const rc0=P.range(O,b,k).reach,SW0=rc0?O.cnt.reduce((s,n,h)=>s+(rc0[h]?n:0),0):0;
 const top=a.map((x,i)=>ORDER.reduce((q,h,j)=>q+t[i][j]*(rc0?(rc0[h]?O.cnt[h]/SW0:0):H[h].combos/1326),0)),my=MY[k]?Object.fromEntries(ORDER.map((h,q)=>[q,MY[k][h]]).filter(x=>x[1])):0;
 (OUT[s]=OUT[s]||{})[b]={n:O.n,nT:O.nT,lim:O.lim,base,a,f,e,se,t,nh:n,tot:tot.map(x=>+x.toFixed(1)),top:top.map(x=>+x.toFixed(1)),fx:ORDER.map((h,q)=>RG.fix.has(h)?q:-1).filter(q=>q>=0),my};if(rc)OUT[s][b].w=ORDER.map(h=>rc[h]?O.cnt[h]:0)}
/* самый частый размер рейза у топов (мало — у регов), доля */
const SZ={};for(const f of fs.readdirSync(DIR).filter(f=>/^pk_\d+\.json$/.test(f)))for(const [k,z] of Object.entries(JSON.parse(fs.readFileSync(DIR+f,'utf8')).ZS)){const a=k.split('|'),c0=a.pop(),b=[0,0,1,1,2,2,3,4,5][+a.pop()],q=a.join('|')+'|'+b,cls=!CUT?c0:/[Oz]/.test(c0)?'O':'abcdef'.indexOf(c0)>=(CUT[q]??5)?'T':'R',y=((SZ[q]||(SZ[q]={}))[cls]||(SZ[q][cls]={}));for(const t in z)y[t]=(y[t]||0)+z[t]}
for(const s in OUT)for(const b in OUT[s]){const z=SZ[s+'|'+b];if(!z)continue;const sm=x=>Object.values(x||{}).reduce((q,v)=>q+v,0),y=sm(z.T)>=100?z.T:sm(z.R)>=100?z.R:null;if(!y)continue;const N=sm(y),t=Object.entries(y).sort((p,q)=>q[1]-p[1])[0];OUT[s][b].sz=[+t[0],Math.round(t[1]/N*100)]}
/* колл пушей: перекрываю / перекрыт */
PP.load();const PUSH={};let stN=0;
for(const t of ['AI1','F3AI','FSQAI','F4AI'])for(const me of ORD)for(const op of ORD){const I=ORD.indexOf(op),Me=ORD.indexOf(me),ok=t==='AI1'||t==='F4AI'?I<Me:I>Me;if(!ok||(t==='AI1'&&op==='BB')||(t==='FSQAI'&&me==='SB'))continue;
 for(let B=0;B<7;B++)for(const [cov,st] of [[1],[0],[1,0],[1,1],[1,2],[1,3],[1,4],[1,5]]){const c=PP.call(t,me,op,B,cov,st);if(!c)continue;if(st!==undefined)stN++;const k=[t,me,op,cov].join('|')+(st===undefined?'':'|s'+st);let w=0;const O=t==='F3AI'||t==='FSQAI'?M['RFI|'+me+'|'+[0,0,1,1,2,2,3][B]]:t==='F4AI'?M['VSO|'+me+'|'+op+'|'+[0,0,1,1,2,2,3][B]]:null;if(O&&O.p.raise)w=ORDER.map(h=>O.p.raise[h]>=.05?+(O.p.raise[h]*H[h].combos).toFixed(2):0);if(w&&w.reduce((a,x)=>a+x,0)<8)continue;
  (PUSH[k]=PUSH[k]||{})[B]={n:c.n,eff:+c.eff.toFixed(1),b:+c.b.toFixed(1),need:Math.round(c.need*100),th:PP.thrC(B),ev:ORDER.map(h=>+c.ev[h].toFixed(2)),eq:ORDER.map(h=>Math.round(c.eq[h]*1000)/10),w}}}
const page=fs.readFileSync(__dirname+'/matrix_page.html','utf8').replace('/*DATA*/',()=>'const M='+JSON.stringify(OUT)+',PU='+JSON.stringify(PUSH)+',LAB='+JSON.stringify(ORDER.map(h=>H[h].label))+',CMB='+JSON.stringify(ORDER.map(h=>H[h].combos))+',HANDS='+Object.entries(OUT).filter(([k])=>!/F3Z|\*/.test(k)).reduce((s,[,x])=>s+Object.values(x).reduce((u,z)=>u+z.n,0),0)+';');
fs.writeFileSync(DIR+'матрицы.html',page);
console.log('матриц коллов по стадиям',stN);console.log('спотов',Object.keys(OUT).length,'матриц',Object.values(OUT).reduce((s,x)=>s+Object.keys(x).length,0),'мало данных',thin,'размер',(page.length/1e6).toFixed(1)+' МБ');
if(process.argv[2]==='-v')for(const k of Object.keys(OUT).sort())for(const b in OUT[k]){const z=OUT[k][b];console.log(k.padEnd(15),['<12','12-19','20-35','36-59','60-99','100+'][b].padEnd(6),String(z.n).padStart(7),z.a.map((x,i)=>`${x} ${z.tot[i]} (${z.top[i]})`).join('  '))}
