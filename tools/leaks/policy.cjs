'use strict';
/* EV + частоты топов → готовая стратегия руки; колл пушей — эквити против вскрытых рук поля */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..'),DIR=path.join(R,'tgbot','data','leaks')+'/'+(process.env.Q30?'q30/':''),K=require(path.join(R,'lib','cards.js')),H=K.H169;
const phi=z=>{const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
/* минимум плюса (правило проекта): обычный ход 0,05 бб, пуш — по стеку */
const thr=(a,b)=>a==='shove'?[.1,.15,.2,.25,.3,.3][b]:.05;
const CJ=fs.existsSync(DIR+'calib.json')?JSON.parse(fs.readFileSync(DIR+'calib.json','utf8')):{};const CAL=CJ.CAL||{},TOPM=new Set(CJ.TOP||[]);/* TOPM — виды спотов, где отбор по плюсу проиграл частотам топов */
const setCal=(c,t)=>{for(const k in CAL)delete CAL[k];Object.assign(CAL,c);TOPM.clear();for(const x of t)TOPM.add(x)},isTop=s=>TOPM.has(s.split('|')[0].replace('*',''));
/* средний плюс таких же ходов (тип спота, ход, глубина, как часто топы так играют) — опора для споров с малой выборкой */
const PB=p=>p<.05?0:p<.15?1:p<.35?2:p<.65?3:p<.9?4:5,DB=b=>b<2?0:b<4?1:2,BIN={};
const raw=(O,h,a)=>O.ev[a][h]-(O.ev.check&&a!=='check'?O.ev.check[h]:0);
function bins(M){for(const k in BIN)delete BIN[k];for(const q in M){const O=M[q],t=q.split('|')[0].replace('*',''),b=+q.split('|').pop();for(const a in O.ev)if(a!=='check'&&O.p[a])for(let h=0;h<169;h++){const n=O.nh[a][h];if(!n)continue;const k=[t,a,DB(b),PB(O.p[a][h])].join(' '),x=BIN[k]||(BIN[k]=[0,0,0,0]),e=raw(O,h,a);x[0]+=n;x[1]+=n*e;x[2]+=n*e*e;x[3]+=n*O.se[a][h]**2}}
 for(const k in BIN){const [n,s,q,v]=BIN[k],m=s/n;BIN[k]={n,m,t2:Math.max(q/n-m*m-.5*v/n,.0225)}}}
function evs(O,h,a,spot){const s=Math.hypot(O.se[a][h],O.ev.check?O.se.check[h]*.5:0,.05),e=raw(O,h,a),q=spot.split('|'),B=BIN[[q[0].replace('*',''),a,DB(+q[q.length-1]),PB(O.p[a][h])].join(' ')];if(!B||B.n<150)return[e,s];const w=1/s**2,u=1/B.t2;return[(e*w+B.m*u)/(w+u),Math.sqrt(1/(w+u))]}
/* плюс руки с поправкой на проверку второй половиной: [EV, ошибка] */
function evc(O,h,a,spot){const [e,s]=evs(O,h,a,spot),c=CAL[spot.split('|')[0].replace('*','')+' '+a]||[0,1,0];return[c[0]+c[1]*e+c[2]*O.p[a][h],Math.hypot(s*Math.max(.6,c[1]),.06)]}
/* сдвиги против топов, которые на обеих половинах раздач оказались в минусе, убираем (tools/leaks/README.md):
   лишние коллы против сквиз-спота, 3-бета и после опена с 3-бетом; колл вместо 3-бета; чек вместо рейза против лимпа SB; 4-бет вместо пуша */
function adj(o,O,h,spot){const t=spot.split('|')[0].replace('*',''),base=O.p.check?'check':'fold',T=a=>O.p[a]?Math.round(O.p[a][h]*20)/20:0,g=a=>o[a]||0,mv=(a,b,x)=>{x=Math.min(x,g(a));if(x<.045)return;o[a]=+(g(a)-x).toFixed(2);o[b]=+(g(b)+x).toFixed(2);if(!o[a])delete o[a]},pos=a=>O.ev[a]&&evc(O,h,a,spot)[0]>.05;
 if(/^(SQZ|F3|FSQ|C3)$/.test(t)&&g('call')>T('call')){const ex=g('call')-T('call');/* сначала — в рейз, если топы рейзят чаще, остальное — фолд */if(pos('raise')&&T('raise')>g('raise'))mv('call','raise',Math.min(ex,T('raise')-g('raise')));mv('call',base,Math.max(0,Math.min(g('call')-T('call'),T(base)-g(base))))}
 if(t==='VSO'&&T('raise')>g('raise')&&pos('raise')){if(g('call')>T('call'))mv('call','raise',Math.min(g('call')-T('call'),T('raise')-g('raise')));if(T('raise')>g('raise')&&g(base)>T(base))mv(base,'raise',Math.min(g(base)-T(base),T('raise')-g('raise')))}
 if(t==='BBvSBlimp'&&T('raise')>g('raise')&&T('raise')>=.1&&pos('raise'))mv(base,'raise',T('raise')-g('raise'));
 if(t==='C3'&&g('raise')>T('raise')&&T('shove')>g('shove')&&pos('shove'))mv('raise','shove',Math.min(g('raise')-T('raise'),T('shove')-g('shove')));return o}
/* ход попадает в матрицу, если выборка показывает плюс И топы так играют (или плюс очень надёжный) */
function handEV(O,h,b,spot){const base=O.p.check?'check':'fold',o={},cond=COND.test(spot);/* мало раздач — ближе к топам */
 /* проверка не подтвердила, что отбор по плюсу лучше топов, — частоты топов как есть */
 if(isTop(spot)){let S=0;for(const a in O.p)if(a!==base&&O.p[a][h]>=.1){o[a]=Math.round(O.p[a][h]*20)/20;S+=o[a]}if(S>.999&&S-1>.001){const m=Object.keys(o).sort((x,y)=>o[y]-o[x])[0];o[m]=+(o[m]-S+1).toFixed(2);S=1}if(S<.999)o[base]=+(1-S).toFixed(2);return o}
 const c=Object.keys(O.ev).filter(a=>a!=='check'&&O.p[a]).map(a=>{const [e,s]=evc(O,h,a,spot),p=O.p[a][h],n=O.nh[a][h];return{a,e,s,p,n,ok:e-thr(a,b)}}).filter(x=>x.ok>0&&(x.p>=.1||(x.n>=15&&x.p>=.04&&x.ok>2*x.s)));
 if(!c.length)return{[base]:1};const topPlay=1-(O.p[base]?O.p[base][h]:0),conf=Math.max(...c.map(x=>phi(x.ok/x.s)))+(topPlay-.5)*.4;
 let play=conf<.5?0:conf>=.85?1:.3+.7*(conf-.5)/.35;if(!play)return{[base]:1};/* шире топов заметно — только при надёжном плюсе */
 if(Math.max(...c.map(x=>x.ok/x.s))<3)play=Math.min(play,topPlay+(cond?.1:.25));if(topPlay<.35)play=Math.min(play,.5);
 /* проверка на раздачах от $30: открытия шире топов — около нуля, поэтому не шире их; в остальных спотах шире — немного и только при надёжном плюсе */
 if(topPlay<.8){const open=/^(RFI|BBvSBlimp)/.test(spot);if(open&&topPlay<.25)return{[base]:1};play=Math.min(play,topPlay+(open?0:Math.max(...c.map(x=>x.ok/x.s))>=3?.2:.05))}
 const mx=Math.max(...c.map(x=>x.e)),sm=Math.min(...c.map(x=>x.s)),l=cond?1+2.5*sm:.5+Math.min(2,sm);let W=0;for(const x of c){x.w=x.p*Math.exp((x.e-mx)/l);W+=x.w}
 let S=0;for(const x of c){let f=play*x.w/W;f=f<.08?0:Math.round(f*20)/20;if(f){o[x.a]=f;S+=f}}const m=Object.keys(o).sort((x,y)=>o[y]-o[x])[0];if(m)o[m]+=Math.round(play*20)/20-S;S=Math.round(play*20)/20;if(S<.999)o[base]=1-S;for(const k in o)o[k]=+o[k].toFixed(2);return o}
/* веса рук (24.12.2026, проверка weights.cjs): сколько руку играть — по отбору, но не меньше сильных регов, если минус не надёжный;
   рейз или колл — в пропорции сильных регов, а не по разнице плюса. MODE: 0 — старый отбор, 1 — только пропорция, 2 — и руки сильных не убираем */
let MODE=2;const setMode=m=>{MODE=m};
function hand(O,h,b,spot){const o=handEV(O,h,b,spot);if(!MODE||isTop(spot))return o;const base=O.p.check?'check':'fold',A=Object.keys(O.ev).filter(a=>a!=='check'&&O.p[a]),top=1-(O.p[base]?O.p[base][h]:0);let play=1-(o[base]||0);
 const X=A.map(a=>{const [e,s]=evc(O,h,a,spot);return{a,e,s,p:O.p[a][h]}});
 if(MODE>1&&play<top&&!(/^(RFI|BBvSBlimp)/.test(spot)&&top<.25)){/* минус надёжен хотя бы на одну ошибку — убираем */const good=X.filter(x=>x.p>=.03&&x.e+x.s>=0&&!(x.e<0&&top<.35)).reduce((s,x)=>s+x.p,0);play=Math.max(play,Math.min(top,good))}
 if(play<.05)return{[base]:1};let U=X.filter(x=>x.p>=.03&&(x.e+x.s>=0||o[x.a]));if(!U.length)U=X.filter(x=>o[x.a]);const W=U.reduce((s,x)=>s+x.p,0);if(!W)return o;const r={};play=Math.min(1,Math.round(play*20)/20);let S=0;for(const x of U){const f=Math.round(play*x.p/W*20)/20;if(f>=.05){r[x.a]=f;S+=f}}const m=Object.keys(r).sort((x,y)=>r[y]-r[x])[0];if(!m)return o;r[m]=+(r[m]+play-S).toFixed(2);for(const k in r)r[k]=+r[k].toFixed(2);if(play<.999)r[base]=+(1-play).toFixed(2);return r}
/* споты, куда приходят только со своим диапазоном (я уже открылся / заколлировал / залимпил): руки, с которыми топы туда не приходят, не показываем */
const COND=/^(F3Z?|FSQ|CSQ|LIMPR|F4)\*?\|/;function reach(O,spot){if(!COND.test(spot))return null;const r=O.cnt.map((n,h)=>n/H[h].combos),q=[...r].sort((a,b)=>b-a)[25];return r.map((x,h)=>x>=.2*q&&O.cnt[h]>=3)}
/* весь спот: рука не играется реже, чем более слабая того же вида (K9s и K8s), если топы её играют и нет явного минуса. fix — такие руки */
const ID={};H.forEach((x,h)=>ID[x.hi+'|'+x.lo+'|'+x.s]=h);
function range(O,b,spot){const base=O.p.check?'check':'fold',in_=reach(O,spot),R=H.map((_,h)=>in_&&!in_[h]?{[base]:1}:isTop(spot)?hand(O,h,b,spot):adj(hand(O,h,b,spot),O,h,spot)),fix=new Set(),pl=h=>1-(R[h][base]||0);
 const ord=H.map((_,h)=>h).sort((x,y)=>H[x].hi+H[x].lo-H[y].hi-H[y].lo||(H[x].s==='o'?-1:1));
 for(const h of ord){if(in_&&!in_[h])continue;const x=H[h],D=[];if(x.s==='p'){if(x.lo>0)D.push(ID[(x.hi-1)+'|'+(x.lo-1)+'|p'])}else{if(x.lo>0&&!(x.hi===12&&x.lo<=7&&x.lo>=4))D.push(ID[x.hi+'|'+(x.lo-1)+'|'+x.s]);if(x.s==='s')D.push(ID[x.hi+'|'+x.lo+'|o'])}
  let need=0;if(isTop(spot))continue;for(const d of D)need=Math.max(need,pl(d));if(!need||pl(h)>=need-.001)continue;const acts=Object.keys(O.ev).filter(a=>a!=='check'&&O.p[a]&&O.p[a][h]>=.1),top=acts.reduce((s,a)=>s+O.p[a][h],0);if(top<.3)continue;
  if(!acts.some(a=>{const [e,s]=evc(O,h,a,spot);return e>-2*s}))continue;if(/^(RFI|BBvSBlimp)/.test(spot)&&top<.8)need=Math.min(need,top);need=Math.min(need,Math.max(.3,top+.25));if(pl(h)>=need-.001)continue;
  const old=R[h],cur=pl(h),o={};let S=0;for(const a of acts){const v=Math.round((cur?(old[a]||0)/cur:O.p[a][h]/top)*need*20)/20;if(v){o[a]=v;S+=v}}const m=Object.keys(o).sort((a,c)=>o[c]-o[a])[0];if(!m)continue;const n=Math.round(need*20)/20;o[m]=+(o[m]+n-S).toFixed(2);if(n<.999)o[base]=+(1-n).toFixed(2);R[h]=o;if(cur<.05)fix.add(h)}
 return{R,fix,reach:in_}}
const EQ=JSON.parse(fs.readFileSync(path.join(R,'data','eq169.json'),'utf8')).eq.map(v=>v/10000);
const eqv=r=>{const s=r.reduce((a,b)=>a+b,0);return H.map((_,h)=>{let e=0,w=0;for(let g=0;g<169;g++){if(!r[g])continue;const av=K.availCombos?avail(h,g):1;const x=r[g]/H[g].combos*av;e+=x*EQ[h*169+g];w+=x}return e/w})};
const AV={};function avail(h,g){const k=h*169+g;if(AV[k]===undefined){const c=K.combosOf(h)[0];AV[k]=K.availCombos(g,c)}return AV[k]}
const RNK=H.map((x,h)=>{let e=0;for(let g=0;g<169;g++)e+=EQ[h*169+g]*H[g].combos;return[h,e]}).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
const topR=p=>{const r=new Array(169).fill(0);let n=p*1326;for(const h of RNK){if(n<=0)break;r[h]=Math.min(H[h].combos,n);n-=r[h]}return r};
const smooth=r=>{const s=r.reduce((a,b)=>a+b,0),t=topR(.2);return r.map((x,h)=>x/s+t[h]/265*.005)};
const RG=fs.existsSync(DIR+'ranges.json')?JSON.parse(fs.readFileSync(DIR+'ranges.json','utf8')):{};
const DEPTH=[6,10,12,15,20,25,30,40],SBN=d=>d<10?[1]:d===10?[1,2]:d===12?[2]:d===15?[2,3]:d===20?[3,4]:d===25?[4,5]:d===30?[5,6]:[6,7];
const BP=p=>p==='MP'?'EP':p==='HJ'?'MP':p,ORD=['EP','MP','HJ','CO','BTN','SB','BB'];const blind=p=>p==='SB'?.5:p==='BB'?1:0;
/* t: AI1 — первый пуш; F3AI — я открылся (2,1 бб; SB 3), мне пуш */
function callEV(t,me,op,d){let rs=null;for(const s of SBN(d)){const x=RG[(t==='AI1'?'O':'VSO')+'|'+BP(op)+'|s'+s];if(!x)continue;const n=x.reduce((a,b)=>a+b,0);rs=rs||new Array(169).fill(0);x.forEach((v,h)=>rs[h]+=v/n)}if(!rs)return null;const e=eqv(smooth(rs));
 const mine=t==='AI1'?blind(me):me==='SB'?3:2.1,dead=1+(t==='FSQAI'?2.1:0)+(me!=='SB'&&op!=='SB'?.5:0)+(me!=='BB'&&op!=='BB'?1:0),toCall=d-mine;const m=t==='AI1'?6-ORD.indexOf(me):0,q=1-(1-(d<=10?.1:.07))**m,e2=m?eqv(topR(d<=10?.1:.07)):null;
 const pct=rs.reduce((s,v,h)=>s,0);return{toCall,pot:2*d+dead,need:toCall/(2*d+dead),eq:e.map(x=>+x.toFixed(4)),ev:e.map((x,h)=>{const v=x*(2*d+dead)-toCall;return +(q?(1-q)*v+q*(x*e2[h]*(3*d+dead)-toCall):v).toFixed(2)}),q}}
const thrCall=d=>d<=12?.1:d<=20?.15:d<=30?.2:.25;
module.exports={setMode,setCal,isTop,hand,range,evc,evs,bins,callEV,thrCall,DEPTH,ORD,H,DIR,K,phi,thr};
if(require.main===module){const pc=ev=>ev.reduce((s,v,h)=>s+(v>=.1?H[h].combos:0),0)/13.26;for(const [t,m,o] of [['AI1','BB','SB'],['AI1','BB','BTN'],['AI1','BB','EP'],['AI1','CO','EP'],['F3AI','BTN','BB'],['F3AI','EP','BTN'],['F3AI','SB','BB']])console.log(t,m,'против',o,DEPTH.map(d=>{const x=callEV(t,m,o,d);return x?d+': '+pc(x.ev).toFixed(0)+'%':d+': -'}).join('  '))}
