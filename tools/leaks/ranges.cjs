'use strict';
/* Матрицы рук: EV каждого хода по реальным раздачам топов и регов (карты известны), сглаженный по соседним рукам и стекам (GP),
   форма между руками — из GTO-профиля; частоты — топы, поправленные на EV. node ranges.cjs [all|A] → matr_*.json. A — обучение на половине A (для проверки на B) */
const fs=require('fs'),path=require('path'),{Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const R=path.join(__dirname,'..','..'),DIR=path.join(R,'tgbot','data','leaks')+'/'+(process.env.Q30?'q30/':''),K=require(path.join(R,'lib','cards.js')),H=K.H169;
const BN=['<12','12-19','20-35','36-59','60-99','100+'],MB=[0,0,1,1,2,2,3,4,5];/* 9 мелких стеков → 6 */
const TR=process.argv[2]||'all';
if(isMainThread){
 const D={},EFF={};
 /* точный спот + группы позиций (со звёздочкой) — на случай, когда по точному раздач мало */
 const G3=p=>p==='SB'?'SB':p==='CO'||p==='BTN'?'LP':'EP',keys=s=>{const [t,me,op]=s.split('|'),io=me!=='SB'&&(op==='SB'||op==='BB')?'ip':'oop',E=op==='EP'||op==='MP'?'EP':op==='HJ'||op==='CO'?'LP':op;
  if(t==='F3'||t==='FSQ'||t==='FSQAI')return[s,t+'*|'+G3(me)+'|'+io];if(t==='CSQ'||t==='CSQAI')return[t+'*|'+(me==='SB'||me==='BB'?'SB':'POS')+'|'+io];if(t==='C3'||t==='F4')return[s,t+'*|'+(me==='SB'||me==='BB'?'BL':'POS')+'|'+E];if(t==='SQZ')return[s,'SQZ*|'+me+'|'+E];if(t==='F3Z'){const z=+op;return[`F3Z|${me}|${me.endsWith('ip')?(z<2?0:z):Math.min(z,2)}`]}if(t==='VSO')return[s,'VSO*|'+me+'|'+E];return[s]};let meta={hands:0,known:0};
 for(const f of fs.readdirSync(DIR).filter(f=>/^ip_\d+\.json$/.test(f))){const J=JSON.parse(fs.readFileSync(DIR+f,'utf8'));meta.known+=J.known;
  for(const [k,o] of J.G){const a=k.split('|'),act=a.pop(),half=a.pop(),cls=a.pop(),b=MB[+a.pop()],s0=a.join('|');if(cls==='O')continue;for(const s of keys(s0)){const x=(((D[s]||(D[s]={}))[b]||(D[s][b]={}))[act]||(D[s][b][act]={}));const y=x[cls+half]||(x[cls+half]=new Float64Array(676));for(let i=0;i<o.length;i+=7){const h=o[i]*3;y[h]+=o[i+1];y[h+1]+=o[i+4];y[h+2]+=o[i+5];y[507+o[i]]+=o[i+6]}}}
  for(const [k,e] of Object.entries(J.EFF)){const a=k.split('|'),b=MB[+a.pop()],s0=a.join('|');for(const s of keys(s0)){const q=s+'|'+b,z=EFF[q]||(EFF[q]=[0,0]);for(let i=0;i<2;i++)z[i]+=e[i]}}}
 /* Q30: плюс рук — реги силой от 3 (c–f); где их решений в ячейке меньше 1 500 — все реги (плюс той же руки у слабых такой же, opt30.cjs) */
 if(process.env.Q30)for(const s in D)for(const b in D[s]){let n=0;for(const a in D[s][b])for(const k in D[s][b][a])if(/[c-f]/.test(k[0]))for(let h=0;h<169;h++)n+=D[s][b][a][k][h*3];if(n>=1500)for(const a in D[s][b])for(const k in D[s][b][a])if(!/[c-f]/.test(k[0]))delete D[s][b][a][k]}
 const spots=Object.keys(D).filter(s=>!/AI/.test(s)&&Object.values(D[s]).reduce((t,b)=>t+Object.values(b).reduce((u,a)=>u+Object.values(a).reduce((v,y)=>{for(let h=0;h<169;h++)v+=y[h*3];return v},0),0),0)>3000);
 const jobs=spots.map(s=>[s,D[s],Object.fromEntries(BN.map((_,b)=>[b,EFF[s+'|'+b]]))]);const NW=8,out={};let left=NW;const t0=Date.now();
 for(let w=0;w<NW;w++){const W=new Worker(__filename,{argv:[TR],workerData:0});const next=()=>{const j=jobs.shift();W.postMessage(j||null)};W.on('message',m=>{if(m)Object.assign(out,m);next()});W.on('error',e=>console.log(e));W.on('exit',()=>{if(!--left){fs.writeFileSync(DIR+'matr_'+TR+'.json',JSON.stringify({meta,EFF,out}));console.log(TR,'спотов',Object.keys(out).length,'из',spots.length,((Date.now()-t0)/1000).toFixed(0)+' с',JSON.stringify(meta))}})}
}else{
 const GT=JSON.parse(fs.readFileSync(path.join(R,'data','gto_profile.json'),'utf8'));const P8={BTN:'BU',CO:'CO',HJ:'HJ',MP:'MP',EP:'EP',SB:'SB',BB:'BB'};
 const F=H.map(h=>{const p=h.s==='p',g=h.hi-h.lo;return[1,h.hi/12,h.lo/12,p?1:0,h.s==='s'?1:0,p?0:Math.max(0,4-g)/3,h.hi===12?1:0,(h.hi/12)**2]});
 const chol=(A,n)=>{for(let j=0;j<n;j++){for(let k=0;k<j;k++){const l=A[j*n+k];if(l)for(let i=j;i<n;i++)A[i*n+j]-=A[i*n+k]*l}const d=Math.sqrt(Math.max(A[j*n+j],1e-9));for(let i=j;i<n;i++)A[i*n+j]/=d}return A};
 const fw=(A,n,b)=>{const x=Float64Array.from(b);for(let i=0;i<n;i++){let s=x[i];for(let k=0;k<i;k++)s-=A[i*n+k]*x[k];x[i]=s/A[i*n+i]}return x};
 function solve(M,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i;r<n;r++)if(Math.abs(M[r][i])>Math.abs(M[p][i]))p=r;[M[i],M[p]]=[M[p],M[i]];[b[i],b[p]]=[b[p],b[i]];for(let r=i+1;r<n;r++){const f=M[r][i]/M[i][i];for(let c=i;c<n;c++)M[r][c]-=f*M[i][c];b[r]-=f*b[i]}}const x=Array(n);for(let i=n-1;i>=0;i--){let s=b[i];for(let c=i+1;c<n;c++)s-=M[i][c]*x[c];x[i]=s/M[i][i]}return x}
 function gto(spot,act,eff){let [t,me,op]=spot.split('|');if(t==='F3Z'){t='F3*';[me,op]=me.split('-')}if(/^(F3|FSQ|CSQ)\*$/.test(t)){t='F3';const ip=op==='ip';if(me==='SB'){op='BB'}else if(me==='LP'||me==='POS'){me=ip?'BTN':'CO';op=ip?'BB':'BTN'}else{me='HJ';op=ip?'BB':'BTN'}}if(t==='FSQ')t='F3';if(t.endsWith('*')){t=t.slice(0,-1);if(op==='LP')op=me==='CO'?'HJ':'CO'}let key,ga=act==='limp'?'call':act;
  if(t==='RFI')key='RFI|'+P8[me];else if(t==='VSO'||t==='SQZ')key='VSO|'+P8[me]+'|'+P8[op];else if(t==='F3')key='VS3|'+P8[me]+'|'+P8[op];else if(t==='ISO'){key='RFI|'+(me==='BB'?'BU':P8[me]);if(act!=='shove')ga='raise'}else if(t==='BBvSBlimp'){key='RFI|BU';if(act!=='shove')ga='raise'}else if(t==='LIMPR'){key='VSO|BB|SB'}else return null;
  let ds=GT.depths.filter(d=>GT.nodes[d+'|'+key]).sort((a,b)=>Math.abs(Math.log(a/eff))-Math.abs(Math.log(b/eff)));
  for(const d of ds.slice(0,3)){const nd=GT.nodes[d+'|'+key];let i=nd.acts.indexOf(ga);if(i<0)i=nd.acts.indexOf(ga==='call'?'limp':ga);if(i<0)continue;const v=H.map(h=>{const r=nd.hands[h.label];return r&&r[i]&&r[i][1]!=null?r[i][1]:null});if(v.filter(x=>x!=null).length<18)continue;
   const m=F[0].length,A=Array.from({length:m},(_,a)=>Array.from({length:m},(_,b)=>a===b?.3:0)),B=Array(m).fill(0);for(let h=0;h<169;h++)if(v[h]!=null)for(let a=0;a<m;a++){B[a]+=F[h][a]*v[h];for(let b=0;b<m;b++)A[a][b]+=F[h][a]*F[h][b]}const w=solve(A,B),mn=Math.min(...v.filter(x=>x!=null));
   return v.map((x,h)=>x!=null?x:Math.min(F[h].reduce((s,f,a)=>s+f*w[a],0),mn+.1,-.05))}
  return null}
 const HK=Array.from({length:169},(_,a)=>Float64Array.from({length:169},(_,b)=>{const x=H[a],y=H[b],d=((x.hi-y.hi)/2.6)**2+((x.lo-y.lo)/2.6)**2;return Math.exp(-d/2)*(x.s===y.s?1:(x.s==='p')!==(y.s==='p')?.25:.55)}));
 parentPort.on('message',j=>{if(!j){parentPort.close();return}const [spot,D,EF]=j,out={};const use=k=>TR==='all'||k[1]===TR;
  for(let b=0;b<6;b++){if(!D[b])continue;const tot=act=>{let s=0;for(const k in D[b][act]||{})if(use(k))for(let h=0;h<169;h++)s+=D[b][act][k][h*3];return s};const acts=Object.keys(D[b]).filter(a=>tot(a)>=(a==='fold'||a==='check'?1:25));const N=acts.reduce((s,a)=>s+tot(a),0);if(N<400)continue;
   const O={n:N,ev:{},se:{},nh:{},p:{}};const eff=i=>EF[i]?EF[i][1]/EF[i][0]:10;
   for(const a of acts){if(a==='fold')continue;const pts=[];let q=0,qn=0;for(const bb of [b-1,b,b+1]){const x=D[bb]&&D[bb][a];if(!x)continue;const X=gto(spot,a,eff(bb));const z=new Float64Array(507);for(const k in x)if(use(k))for(let i=0;i<507;i++)z[i]+=x[k][i];for(let h=0;h<169;h++){const n=z[h*3];if(n>0){pts.push({h,bb,n,m:z[h*3+1]/n,X:X?X[h]:0});q+=z[h*3+2]-n*(z[h*3+1]/n)**2;qn+=n-1}}}
    if(pts.length<8||qn<20)continue;const sd2=Math.max(q/qn,4),X0=gto(spot,a,eff(b)),n=pts.length,has=!!X0;
    const kf=(u,v,t2)=>{const r=u.bb===v.bb?1:Math.abs(u.bb-v.bb)===1?.8:.6;let l=4*r;/* уровень */l+=has?.16*u.X*v.X:0;let f=0;const A=F[u.h],B=F[v.h];for(let i=1;i<A.length;i++)f+=(A[i]-.4)*(B[i]-.4);return l+(has?.3:2)*f*r+t2*HK[u.h][v.h]*r};const pm=u=>has?.8*u.X:0;
    let best=null;for(const t of [.25,.7,1.6]){const t2=t*t,A=new Float64Array(n*n);for(let i=0;i<n;i++)for(let k=0;k<=i;k++)A[i*n+k]=kf(pts[i],pts[k],t2)+(i===k?sd2/pts[i].n:0);chol(A,n);const y=pts.map(p=>p.m-pm(p)),z=fw(A,n,y);let ll=0;for(let i=0;i<n;i++)ll-=.5*z[i]*z[i]+Math.log(A[i*n+i]);if(!best||ll>best.ll)best={ll,t2,A,z}}
    const ev=[],se=[],nh=new Array(169).fill(0);for(const p of pts)if(p.bb===b)nh[p.h]=p.n;for(let h=0;h<169;h++){const u={h,bb:b,X:has?X0[h]:0},kv=pts.map(p=>kf(p,u,best.t2)),v=fw(best.A,n,kv);let m=pm(u),s=kf(u,u,best.t2);for(let i=0;i<n;i++){m+=v[i]*best.z[i];s-=v[i]*v[i]}ev.push(+m.toFixed(2));se.push(+Math.sqrt(Math.max(s,0)).toFixed(2))}O.ev[a]=ev;O.se[a]=se;O.nh[a]=nh}
   /* как часто рука с этим ходом доходит до вскрытия */O.sd={};for(const a of acts){const n=new Float64Array(169),q=new Float64Array(169);let N0=0,Q0=0;for(const k in D[b][a])if(use(k))for(let h=0;h<169;h++){n[h]+=D[b][a][k][h*3];q[h]+=D[b][a][k][507+h]}for(let h=0;h<169;h++){N0+=n[h];Q0+=q[h]}const av=N0?Q0/N0:0;O.sd[a]=H.map((_,h)=>{let x=av*8,y=8;for(let g=0;g<169;g++){const w=HK[h][g]**2*(g===h?1:.3);x+=w*q[g];y+=w*n[g]}return +(x/y).toFixed(4)})}
   /* сколько раз рука вообще приходила в этот спот */O.cnt=new Array(169).fill(0);for(const a of acts)for(const k in D[b][a])if(use(k))for(let h=0;h<169;h++)O.cnt[h]+=D[b][a][k][h*3];
   /* частоты топов (реги — опора) со сглаживанием по соседним рукам */
   const c={};for(const a of acts){c[a]=new Float64Array(169);for(const k in D[b][a])if(use(k))for(let h=0;h<169;h++)c[a][h]+=D[b][a][k][h*3]*(/[Td-f]/.test(k[0])?1:.3)}
   const pw=HK.map((r,h)=>Array.from(r,(x,g)=>g===h?1:x*x*.12));for(const a of acts)O.p[a]=[];for(let h=0;h<169;h++){let T=0;const w={};for(const a of acts){let s=0;for(let g=0;g<169;g++)s+=pw[h][g]*c[a][g]*(g===h?1:.1);w[a]=s;T+=s}for(const a of acts)O.p[a].push(+(T?w[a]/T:0).toFixed(3))}
   out[spot+'|'+b]=O}
  parentPort.postMessage(out)});
 parentPort.postMessage(null);
}
