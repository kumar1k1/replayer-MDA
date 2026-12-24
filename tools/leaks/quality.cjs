'use strict';
/* Сила рега: ожидаемый винрейт на лимитах от $25 (bb/100) по его винрейту и числу рук. Учим на одной половине базы, сверяем с другой.
   → DIR/q30/quality.json {ник: [по половине A, по половине B]}; решения половины A потом оцениваем по B и наоборот */
const fs=require('fs'),path=require('path'),RT=path.join(__dirname,'..','..'),O2=path.join(RT,'pipeline','out2')+'/',QD=path.join(RT,'tgbot','data','leaks','q30')+'/',rd=f=>JSON.parse(fs.readFileSync(O2+f,'utf8'));fs.mkdirSync(QD,{recursive:true});
(async()=>{const CL=rd('players_cl_v8.json'),GR=require('../../lib/clusters.js').GROUP,WS=rd('winq_st.json'),D=[];
const blk=(k,h,bs)=>{const a=WS[k];let n=0,s=0;if(a)for(const b of bs)for(const q of h?[2,3]:[0,1]){n+=a[b*12+q*3]||0;s+=a[b*12+q*3+1]||0}return[n,s]};
for await(const l of require('readline').createInterface({input:fs.createReadStream(O2+'players_v8.ndjson')})){const c=/"k":"((?:[^"\\]|\\.)*)","n":(\d+)/.exec(l);if(!c||+c[2]<2000)continue;const k=JSON.parse('"'+c[1]+'"'),g=CL[k];if(!g||GR[g[0]]!=='reg')continue;const i=l.lastIndexOf('"r":['),r=JSON.parse(l.slice(i+4,l.indexOf(']',i)+1));D.push({k,n:+c[2],r,hi:[blk(k,0,[1,2,3,4]),blk(k,1,[1,2,3,4])]})}
console.log('регов от 2 тыс. рук',D.length);
const G=[1e4,2e4,4e4,7e4,12e4];const mean=f=>{let n=0,v=0;for(const d of D)for(const h of [0,1]){const x=f(d,h);n+=x[0];v+=x[1]}return v/n*100};
const LO=(d,h)=>[Math.max(0,d.r[h*3]-d.hi[h][0]),d.r[h*3+1]-d.hi[h][1]],HI=(d,h)=>d.hi[h],mH=mean(HI),mL=mean(LO);console.log('средний рег: от $25',mH.toFixed(1),'| ниже',mL.toFixed(1));
/* отклонение от среднего рега, стянутое числом рук; сколько рук сыграно на лимитах от $25 и всего */
const feat=(d,h,K)=>{const x=HI(d,h),y=LO(d,h),s=(v,m,K)=>v[0]?(v[1]/v[0]*100-m)*v[0]/(v[0]+K):0;return[1,s(x,mH,K[0]),s(y,mL,K[1]),x[0]/(x[0]+1e4),y[0]/(y[0]+2e4)]};
const solve=(A,b)=>{const n=b.length;A=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<n;i++){let p=i;for(let j=i;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;[A[i],A[p]]=[A[p],A[i]];for(let j=0;j<n;j++)if(j!==i){const f=A[j][i]/A[i][i];for(let c=i;c<=n;c++)A[j][c]-=f*A[i][c]}}return A.map((r,i)=>r[n]/r[i])};
const rows=D.filter(d=>d.hi[0][0]>=300&&d.hi[1][0]>=300);const wt=n=>1/(1/n+1/15000);/* шум и настоящий разброс игроков */
function fit(K,sub,ev){const m=5,A=Array.from({length:m},(_,i)=>Array.from({length:m},(_,j)=>i===j?1e-3:0)),b=Array(m).fill(0);let e=0,W=0;const go=(d,f)=>{for(const h of [0,1]){const y=d.hi[1-h];f(feat(d,h,K),y[1]/y[0]*100,wt(y[0]))}};rows.forEach((d,i)=>{if(i%2===sub)go(d,(x,y,w)=>{for(let p=0;p<m;p++){b[p]+=w*x[p]*y;for(let q=0;q<m;q++)A[p][q]+=w*x[p]*x[q]}})});const c=solve(A,b);rows.forEach((d,i)=>{if(i%2!==sub)go(d,(x,y,w)=>{const v=y-x.reduce((s,t,p)=>s+t*c[p],0);e+=w*v*v;W+=w})});return[c,e,W]}
let best=null;for(const a of G)for(const b of G){const f=[fit([a,b],0),fit([a,b],1)],e=f[0][1]+f[1][1];if(!best||e<best.e)best={K:[a,b],e,f}}
const co=best.f[0][0].map((v,i)=>(v+best.f[1][0][i])/2),pr=(d,h)=>feat(d,h,best.K).reduce((s,t,p)=>s+t*co[p],0);console.log('стягивание (рук)',best.K.join(' / '),'веса',co.map(v=>v.toFixed(2)).join(' '));
/* сверка: ожидали → вышло на другой половине */
const E=[1,2,3,4,5,6,7,8,10],B=Array.from({length:10},()=>[0,0,0,0,0,0]),bin=q=>{let k=0;while(k<E.length&&q>=E[k])k++;return k};const o={},near={};let i=0;
for(const d of D){const v=[pr(d,0),pr(d,1)];o[d.k]=v.map(x=>+x.toFixed(2));for(const h of [0,1]){const y=d.hi[1-h],z=B[bin(v[h])];z[0]++;z[1]+=y[0];z[2]+=y[1];z[3]+=y[0]*v[h];z[4]+=d.r[h*3];z[5]+=d.r[h*3+1]}}
B.forEach((z,i)=>console.log(('сила '+(i?E[i-1]:'<1')+(i<9&&i?'–'+E[i]:i?'+':'')).padEnd(12),'игроков',String(Math.round(z[0]/2)).padStart(6),'| рук от $25, млн',(z[1]/1e6).toFixed(1).padStart(6),'| ожидали',(z[3]/z[1]).toFixed(1),'вышло',(z[2]/z[1]*100).toFixed(1),'±',(775/Math.sqrt(z[1])).toFixed(1),'| винрейт в отборе',(z[5]/z[4]*100).toFixed(1)));
/* какой винрейт нужен при разном числе рук, чтобы получить силу 4 / 5 / 6 / 7 (всё — на лимитах от $25) */
for(const n of [5e3,1e4,2e4,5e4,1e5,3e5])console.log('рук',n,[4,5,6,7].map(q=>{for(let w=-5;w<60;w+=.5){const h=n/2,d={r:[h,h*w/100],hi:[[h,h*w/100]]};if(pr(d,0)>=q)return'сила '+q+': '+w}return'сила '+q+': нет'}).join(' | '));
for(const n of [1e4,2e4,5e4,1e5,3e5])console.log('только ниже $25, рук',n,[4,5,6].map(q=>{for(let w=-5;w<60;w+=.5){const h=n/2,d={r:[h,h*w/100],hi:[[0,0]]};if(pr(d,0)>=q)return'сила '+q+': '+w}return'сила '+q+': нет'}).join(' | '));
fs.writeFileSync(QD+'quality.json',JSON.stringify(o))})()
