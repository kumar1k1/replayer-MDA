'use strict';
/* Поправка оценки: по половине A предсказываем плюс руки, сверяем с половиной B (+ частота топов) → calib.json. Запуск после ranges.cjs A */
const fs=require('fs'),P=require('./policy.cjs'),H=P.H,DIR=P.DIR,MB=[0,0,1,1,2,2,3,4,5];
const M=JSON.parse(fs.readFileSync(DIR+'matr_A.json','utf8')).out,T={};P.bins(M);
for(const f of fs.readdirSync(DIR).filter(f=>/^ip_\d+\.json$/.test(f)))for(const [k,o] of JSON.parse(fs.readFileSync(DIR+f,'utf8')).G){const a=k.split('|'),act=a.pop(),half=a.pop(),cls=a.pop(),b=MB[+a.pop()],s=a.join('|');if(cls==='O'||half!=='B')continue;const q=s+'|'+b,x=((T[q]||(T[q]={}))[act]||(T[q][act]=new Float64Array(507)));for(let i=0;i<o.length;i+=4){x[o[i]*3]+=o[i+1];x[o[i]*3+1]+=o[i+2];x[o[i]*3+2]+=o[i+3]}}
const CAL={};const R={};for(const q in M){if(!T[q])continue;const t=q.split('|')[0],b=+q.split('|').pop();for(const a in M[q].ev){const y=T[q][a];if(!y||a==='check')continue;const O=M[q];for(let h=0;h<169;h++){const n=y[h*3];if(!n)continue;const m0=O.ev.check?O.ev.check[h]:0,m=y[h*3+1]/n-m0;(R[t+' '+a]||(R[t+' '+a]=[])).push([P.evs(O,h,a,q)[0],O.p[a][h],O.se[a][h],n,m,y[h*3+2]-2*m0*y[h*3+1]+n*m0*m0])}}}
for(const [k,r] of Object.entries(R)){const N=r.reduce((s,x)=>s+x[3],0);if(N<800)continue;let sd2=r.reduce((s,x)=>s+x[5]-x[3]*x[4]**2,0)/N;
 /* y = a + b e + c p */const A=[[0,0,0],[0,0,0],[0,0,0]],B=[0,0,0];for(const x of r){const f=[1,x[0],x[1]];for(let i=0;i<3;i++){B[i]+=x[3]*f[i]*x[4];for(let j=0;j<3;j++)A[i][j]+=x[3]*f[i]*f[j]}}
 /* осторожно тянем к «оценка верна» (0, 1, 0) */const PR=[.3,.25,.6],P0=[0,1,0];for(let i=0;i<3;i++){A[i][i]+=sd2/PR[i]**2;B[i]+=P0[i]*sd2/PR[i]**2}
 const inv=m=>{const n=3,a=m.map((r,i)=>[...r,...[0,1,2].map(j=>i===j?1:0)]);for(let i=0;i<n;i++){const d=a[i][i];for(let j=0;j<6;j++)a[i][j]/=d;for(let r=0;r<n;r++)if(r!==i){const f=a[r][i];for(let j=0;j<6;j++)a[r][j]-=f*a[i][j]}}return a.map(r=>r.slice(3))};const I=inv(A),w=I.map(r=>r.reduce((s,v,j)=>s+v*B[j],0));
 CAL[k]=w.map(v=>+v.toFixed(3));
 const g=(lo,hi,pl,ph)=>{let n=0,s=0;for(const x of r)if(x[0]>=lo&&x[0]<hi&&x[1]>=pl&&x[1]<ph){n+=x[3];s+=x[3]*x[4]}return n>60?(s/n).toFixed(2)+'±'+Math.sqrt(sd2/n).toFixed(2):'—'};
 console.log(k.padEnd(16),N,'a,b,c',w.map((v,i)=>v.toFixed(2)+'±'+Math.sqrt(sd2*I[i][i]).toFixed(2)).join(' '),'| EV −0,5…0,05: редко',g(-.5,.05,0,.2),'средне',g(-.5,.05,.2,.6),'часто',g(-.5,.05,.6,2),'| <−0,5:',g(-99,-.5,0,2),'| 0,05…0,5: ',g(.05,.5,0,.2),g(.05,.5,.2,.6),g(.05,.5,.6,2))}
fs.writeFileSync(DIR+'calib.json',JSON.stringify(CAL));
