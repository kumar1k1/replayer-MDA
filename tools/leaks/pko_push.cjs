'use strict';
/* Колл пушей в PKO от $30: эквити против рук, с которыми поле реально пушит (вскрытия, все румы), плюс баунти, если я перекрываю.
   node pko_push.cjs — проверка: расчёт против факта по вскрытым коллам */
const fs=require('fs'),path=require('path'),K=require('../../lib/cards.js'),H=K.H169,DIR=path.join(__dirname,'..','..','tgbot','data','leaks')+'/',ORD=['EP','MP','HJ','CO','BTN','SB','BB'];
const BNF=['<8','8–11','12–15','16–19','20–27','28–35','36–59','60–99'];
const EQ=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','data','eq169.json'),'utf8')).eq.map(v=>v/10000),AV={};const avail=(h,g)=>{const k=h*169+g;if(AV[k]===undefined)AV[k]=K.availCombos(g,K.combosOf(h)[0]);return AV[k]};
const X={},EF={},FC={};
function load(){for(const f of fs.readdirSync(DIR).filter(f=>/^pk_\d+\.json$/.test(f))){const J=JSON.parse(fs.readFileSync(DIR+f,'utf8'));for(const [k,o] of J.S){const [t,me,op,...r]=k.split('|');const a=k.split('|'),act=a.pop(),half=a.pop(),cls=a.pop(),cov=a.pop(),B=a.pop(),s=a.join('|');
  if(act==='shove'){const y=X[s+'|'+B]||(X[s+'|'+B]=new Float64Array(169));for(let i=0;i<o.length;i+=4)y[o[i]]+=o[i+1]}else if(act==='call'&&/AI\d?\|/.test(s)){const y=FC[s+'|'+B+'|'+cov]||(FC[s+'|'+B+'|'+cov]=new Float64Array(507));for(let i=0;i<o.length;i+=4){y[o[i]*3]+=o[i+1];y[o[i]*3+1]+=o[i+2];y[o[i]*3+2]+=o[i+3]}}}
 for(const [k,e] of Object.entries(J.EF)){if(!/AI\d?\|/.test(k))continue;const z=EF[k]||(EF[k]=[0,0,0,0,0,0]);e.forEach((v,i)=>z[i]+=v)}}}
const sum=r=>r?r.reduce((a,b)=>a+b,0):0;
/* чьи руки: первый пуш, пуш поверх моего опена, пуш-сквиз, пуш поверх моего 3-бета */
const src=(t,me,op)=>t==='AI1'?'RFI|'+op:t==='F3AI'?`VSO|${op}|${me}`:t==='FSQAI'?`SQZ|${op}|${me}`:`F3|${op}|${me}`;
function shover(t,me,op,B){const key=src(t,me,op),r=X[key+'|'+B],n=sum(r);if(t==='AI1')return n>=150?{r,n}:null;const pre=key.split('|')[0],pool=new Array(169).fill(0);for(const q in X){const a=q.split('|');if(a[0]===pre&&a[1]===op&&a[3]===String(B))X[q].forEach((v,h)=>pool[h]+=v)}const pn=sum(pool);if(pn<200||n<25&&pn<400)return null;return{r:pool.map((v,h)=>(r?r[h]:0)+v/pn*120),n,pn}}
const RNK=H.map((x,h)=>{let e=0;for(let g=0;g<169;g++)e+=EQ[h*169+g]*H[g].combos;return[h,e]}).sort((a,b)=>b[1]-a[1]).map(x=>x[0]),topR=p=>{const r=new Array(169).fill(0);let n=p*1326;for(const h of RNK){if(n<=0)break;r[h]=Math.min(H[h].combos,n);n-=r[h]}return r};
const eqv=r=>{const T=topR(.25),s=sum(r);return H.map((_,h)=>{let e=0,w=0;for(let g=0;g<169;g++){const v=r[g]/s+T[g]/331*.004;if(!v)continue;const x=v/H[g].combos*avail(h,g);e+=x*EQ[h*169+g];w+=x}return e/w})};
const mem={};function call(t,me,op,B,cov){const g=EF[`${t}|${me}|${op}|${B}|1`];if(!g||g[0]<60)return null;const k=[t,me,op,B].join('|');if(mem[k]===undefined){const s=shover(t,me,op,B);mem[k]=s?{e:eqv(s.r),n:s.n}:null}const m=mem[k];if(!m)return null;const P=g[2]/g[0],C=g[3]/g[0],b=cov?g[4]/g[0]:0,beh=t==='AI1'?6-ORD.indexOf(me):0,pp=B<2?.1:.06,q=1-(1-pp)**beh,e2=beh?mem['t'+B]||(mem['t'+B]=eqv(topR(pp))):null;
 return{n:m.n,eff:g[1]/g[0],P,C,b,need:C/(P+C+b),eq:m.e,ev:m.e.map((x,h)=>{const v=x*(P+C+b)-C;return q?(1-q)*v+q*(x*e2[h]*1.02*(P+2*C+2*b)-C):v})}}
const thrC=B=>[.1,.1,.15,.15,.2,.2,.25,.3][B];
module.exports={eqv,topR,load,call,thrC,BNF,ORD,H,FC};
if(require.main===module){load();const Z={};for(const k in FC){const [t,me,op,B,cov]=k.split('|');if(!/^(AI1|F3AI|FSQAI|F4AI)$/.test(t)||+B>6)continue;const c=call(t,me,op,+B,+cov);if(!c)continue;const y=FC[k];for(let h=0;h<169;h++){const n=y[h*3];if(!n)continue;const e=c.ev[h],g=e<-.1?'а) <0':e<.5?'б) 0…0,5':e<1.5?'в) 0,5…1,5':'г) 1,5+';for(const q of [t+(+cov?' перекрываю':' перекрыт'),t+' '+BNF[B]]){const z=(Z[q]||(Z[q]={}))[g]||(Z[q][g]=[0,0,0,0]);z[0]+=n;z[1]+=y[h*3+1];z[2]+=y[h*3+2];z[3]+=n*e}}}
 for(const k of Object.keys(Z).sort())console.log(k.padEnd(18),Object.entries(Z[k]).sort().map(([g,z])=>`${g}: ${z[0]} р. ${(z[3]/z[0]).toFixed(2)} / ${(z[1]/z[0]).toFixed(2)}±${Math.sqrt((z[2]/z[0]-(z[1]/z[0])**2)/z[0]).toFixed(2)}`).join(' | '));
 const pc=(c,B)=>c?c.ev.reduce((s,v,h)=>s+(v>=thrC(B)?H[h].combos:0),0)/13.26:null;for(const [t,m,o] of [['AI1','BB','SB'],['AI1','BB','BTN'],['AI1','BB','EP'],['AI1','CO','EP'],['F3AI','BTN','BB'],['F3AI','EP','BTN'],['F4AI','BB','BTN'],['FSQAI','CO','BB']])for(const cov of [1,0])console.log(t,m,'против',o,cov?'перекрываю':'перекрыт  ',[0,1,2,3,4,5,6].map(B=>{const c=call(t,m,o,B,cov);return c?BNF[B]+': '+pc(c,B).toFixed(0)+'% (б '+c.b.toFixed(1)+')':BNF[B]+': —'}).join('  '))}
