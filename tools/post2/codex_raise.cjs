'use strict'
/* Независимый счёт рейзов: программа Codex (П19, run.cjs), Claude изменила только отбор: рейз или олл-ин, что выгоднее по V1, частота от PM, перевес от MG (02.01.2027, до открытия новых раздач).
   node tools/post2/codex_raise.cjs <таблица.csv> <часть проверки> <MG> <множитель погрешности> ; таблицу готовит raise_export.cjs */
const fs=require('fs')
const FILE=process.argv[2],G=Number(process.argv[3]),MG=Number(process.argv[4]),ZM=Number(process.argv[5]),PM=.1
if(!(MG>0)||!(ZM>=1.96))throw Error('перевес и множитель')
if(!Number.isInteger(G)||G<1)throw Error('node run.cjs 1 или 2')
const hash=n=>Math.imul(n^(n>>>16),2654435761)>>>31
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0)
const add=(m,k,z)=>m.set(k,(m.get(k)||0)+z)
function fit(T){
let M=new Map(),C=new Map()
function bins(x,train){
return x.f.map(k=>{
if(train&&!M.has(k))M.set(k,{w:[1,1,1,1],a:[0,0,0,0],e:[0,0,0,0]})
return M.get(k)})}
function prob(x,B){
let p=x.p.slice(),s=0
for(let b of B)if(b)for(let j=0;j<4;j++)p[j]*=b.w[j]
for(let j=0;j<4;j++)s+=p[j]
for(let j=0;j<4;j++)p[j]/=s
return p}
for(let x of T){
x.B=bins(x,true)
for(let b of x.B)b.a[x.a]++
for(let k of x.keys){
let m=C.get(k)||Array(8).fill(0)
m[x.a]++;m[x.a+4]+=x.y;C.set(k,m)}}
for(let i=0;i<32;i++){
for(let x of T){
let p=prob(x,x.B)
for(let b of x.B)for(let j=0;j<4;j++)b.e[j]+=p[j]}
for(let b of M.values())for(let j=0;j<4;j++){
b.w[j]*=((b.a[j]+20)/(b.e[j]+20))**.09;b.e[j]=0}}
for(let x of T)x.B=null
return x=>{
let m=[0,0,0,0]
for(let k of x.keys){
let b=C.get(k)
if(b)for(let j=1;j<=3;j++)m[j]=(25*m[j]+b[j+4])/(25+b[j])}
return [prob(x,bins(x,false)),m]}}
function score(x,p,m,n){
let {q,a,y}=x,c=+(a<2),l=+(q[1]>0),w=+(a===n)/p[n],v=w*(p[0]+p[1]),b=+(l&&a===1)/p[1]
let judges=[q,m,[0,0,0,0]]
return {...x,c,w,v,b,P:p[n],V:x.p[n],R:+(a===n),A:judges.map(f=>c*(f[n]-y)+v*(y-f[n])),B:judges.map(f=>f[n]-l*f[1]+w*(y-f[n])-b*(y-f[1]))}}
function stat(D,K,f,d){
let n=sum(D,d),z=sum(D,f)/n,U=new Map(),T=new Map(),B=new Map()
for(let x of D){
let a=f(x)-z*d(x)
add(U,x.u,a);add(T,x.t,a);add(B,x.u+'_'+x.t,a)}
let V=m=>sum([...m.values()],x=>x*x)/n**2,u=V(U),t=V(T),se=Math.sqrt(Math.max(u,t,u+t-V(B)))
return {z,se,player:Math.sqrt(u),tour:Math.sqrt(t),low:z-1.96*se,strict:z-ZM*se}}
const one=()=>1
function cal(D){
if(!D.length)return null
let mean=f=>sum(D,f)/D.length
return {n:D.length,raises:sum(D,x=>x.R),raw:mean(x=>x.V),pred:mean(x=>x.P),real:mean(x=>x.R),gap:stat(D,0,x=>x.R-x.P,one)}}
function stats(D){
let o={cal:cal(D)}
for(let K of ['A','B']){
let d=K==='A'?x=>x.c:one,w=K==='A'?x=>x.v:x=>x.w,n=sum(D,d),s=sum(D,w)
let res=[0,1,2].map(j=>stat(D,K,x=>x[K][j],d))
o[K]={n,ess:s? s*s/sum(D,x=>w(x)**2):0,ratio:s/n,res,shift:res.map(r=>r.z*n/s)}}
return o}
function run(street){
let lines=fs.readFileSync(FILE,'utf8').trim().split(/\r?\n/)
if(lines.shift().replace(/^\uFEFF/,'')!=='часть,турнир,игрок,рум,ход,итог,банк_бб,стек_бб,тип_банка,позиция,рука,сила,цена,q1,q2,q3,P0,P1,P2,P3')throw Error('Заголовок')
let A=[],C=new Map(),Y=new Map(),cnt=Array(G+1).fill(0)
for(let [i,line] of lines.entries()){
let a=line.split(','),v=a.map(Number)
if(a.length!==20||a.some((x,j)=>!x.trim()&&(j<13||j>15))||!v.every(Number.isFinite))throw Error('Строка '+(i+2))
let [g,t,u,r,h,y,b,s,k,pos,H,z,c,q1,q2,q3]=v
if(g>G)continue
if(!Number.isInteger(g)||g<0||![0,1,2,3].includes(h)||(!h&&y!==0)||b<=0||v.slice(16).some(p=>p<0||p>1))throw Error('Значения '+(i+2))
let id=r+'_'+t;if(Y.has(id)&&Y.get(id)!==g)throw Error('Турнир в разных частях '+t)
Y.set(id,g);cnt[g]++
if(g===G)add(C,u,1)
if(!a[13]||!a[14]&&!a[15])continue
let L=s/b<2?0:s/b<5?1:2,p=v.slice(16).map((w,j)=>j===3&&!a[15]?0:Math.max(.0001,w)),price=Math.floor(c*5)
A.push({g,t:id,u,a:h,y,z,q:[0,q1,a[14]?q2:-99,a[15]?q3:-99],p,H:hash(t^Math.imul(r,7919)),U:hash(u),f:['all','i'+pos,'k'+k,'h'+H,'s'+L,'z'+Math.floor(z*5),'r'+r,'c'+price,...p.slice(0,3).map((w,j)=>j+'p'+Math.floor(w*(j===2?40:10)))],keys:[H,[H,pos,Math.floor(z*10)].join(),[H,pos,Math.floor(z*10),price,k,L].join()]})}
if(cnt.some(n=>!n))throw Error('Нет нужных частей')
let D=[]
for(let h of [0,1]){
let fn=fit(A.filter(x=>x.g<G||x.H!==h))
for(let x of A)if(x.g===G&&x.H===h&&x.z<.95){
let [p,m]=fn(x),n=0
for(let j of [2,3])if(p[j]>=PM&&x.q[j]+1e-10>=Math.max(0,x.q[1])+MG&&(!n||x.q[j]>x.q[n]))n=j
if(n)D.push(score(x,p,m,n))}}
let top=new Set([...C].sort((a,b)=>b[1]-a[1]).slice(0,10).map(a=>a[0]))
let all=stats(D),half=['H','U'].flatMap(k=>[0,1].map(j=>stats(D.filter(x=>x[k]===j)))),drop=stats(D.filter(x=>!top.has(x.u)))
let pass=k=>['A','B'].every(a=>all[a].ess>=500&&all[a].res.every(x=>x[k]>0)&&half.every(m=>m[a].res.every(x=>x.z>0)))
let bins=[.05,.075,.1,.15,.25,2]
let out={street,cnt,all,half,drop,cal:bins.slice(1).map((v,j)=>cal(D.filter(x=>x.P>=bins[j]&&x.P<v))),pass:pass('low'),strict:pass('strict')}
console.log(FILE.split(/[\\/]/).pop(),'строк по частям',cnt.join(' / '),'| мест',all.cal.n,'рейзили',all.cal.raises,'| частота: прогноз',all.cal.pred.toFixed(3),'вышло',all.cal.real.toFixed(3),'| пройдено 1,96:',out.pass,', множитель '+ZM+':',out.strict)
const W=r=>(r.z>=0?'+':'')+r.z.toFixed(3)+' ± '+(1.96*r.se).toFixed(3)+' (строгий низ '+r.strict.toFixed(3)+')'
for(let a of ['A','B']){
console.log(a==='A'?'против людей':'против лучшего','| действенных',all[a].ess.toFixed(0),'|',all[a].res.map(W).join(' | '))
;['турниры 0','турниры 1','люди 0','люди 1','без десяти частых'].forEach((t,i)=>console.log('   '+t+': '+[...half,drop][i][a].res.map(x=>x.z.toFixed(3)).join(' / ')))}}
run('')
