'use strict'
const {eval7}=require('../../lib/cards.js')
function calc({h,d,r,st,joint,seed=777,target=.0015,max=160000,simulate=false}){
 const used=new Set([...h,...d]),n=r.length,total=st.reduce((a,b)=>a+b)
 if(![1,2,3].includes(n)||st.length!==n+1||st.some(x=>!(x>0))||h.length!==2||used.size!==2+d.length||![3,4,5].includes(d.length)||[...used].some(c=>!Number.isInteger(c)||c<0||c>=52)||joint&&n!==2)throw Error('вход')
 const clean=r.map(row=>row.map(([a,b,w])=>{
 if(![a,b].every(c=>Number.isInteger(c)&&c>=0&&c<52)||a===b||!Number.isFinite(w)||w<0)throw Error('рука')
 return {a,b,w:used.has(a)||used.has(b)?0:w}
 }))
 const ok=(x,y)=>x.a!==y.a&&x.a!==y.b&&x.b!==y.a&&x.b!==y.b
 const rows=clean.map(row=>row.filter(x=>x.w))
 let pairs
 if(joint){
 pairs=[]
 for(let [i,j,w] of joint){
 let x=clean[0][i],y=clean[1][j]
 if(!x||!y||!Number.isFinite(w)||w<0)throw Error('пара')
 if(w&&ok(x,y)&&![x.a,x.b,y.a,y.b].some(c=>used.has(c)))pairs.push({x,y,w})
 }
 }
 let last=0,layers=[]
 for(let cap of [...new Set(st)].sort((a,b)=>a-b)){
 if(cap>st[0])break
 let mask=0,count=1
 for(let i=1;i<=n;i++)if(st[i]>=cap){mask|=1<<(i-1);count++}
 layers.push([mask,(cap-last)*count]);last=cap
 }
 const pay=Array.from({length:27},(_,code)=>{
 let val=0
 for(let [mask,pot] of layers){
 let ties=1
 for(let j=0;j<n;j++)if(mask&(1<<j)){
 let z=Math.floor(code/3**j)%3
 if(z===2){ties=0;break}if(z===1)ties++
 }
 if(ties)val+=pot/ties
 }
 return val
 })
 let cs=[...d,0,0,0,0],hero
 function rank(a,b){cs[5]=a;cs[6]=b;return eval7(cs,7)}
 function rel(x){return 1+Math.sign(rank(x.a,x.b)-hero)}
 let free=52-used.size-2*n
 let cost=(pairs?pairs.length:rows.reduce((s,a)=>s*a.length,1))*(d.length===3?free*(free-1)/2:d.length===4?free:1)
 let extreme=false
 for(let row of pairs?[pairs]:rows){
   let peak=row.reduce((s,x)=>Math.max(s,x.w),0)
   if(!peak)throw Error('нет вариантов')
   for(let x of row){x.log=Math.log(x.w);x.w/=peak;if(x.w<1e-8)extreme=true}
 }
 if((!simulate&&d.length<5&&cost<=45000)||extreme&&cost<=2000000){
   let stack=[],dead=new Set(used),mass=0,s=0,peak=-Infinity
   function run(i,start,w){
     if(i<5){
       for(let c=start;c<52;c++)if(!dead.has(c)){cs[i]=c;run(i+1,c+1,w)}
       return
     }
     hero=rank(...h)
     let k=0
     for(let j=0;j<n;j++)k+=rel(stack[j])*3**j
     mass+=w;s+=w*pay[k]
   }
   function deal(j,l){
     if(j===n){
       if(l>peak){let scale=Math.exp(peak-l);mass*=scale;s*=scale;peak=l}
       run(d.length,0,Math.exp(l-peak));return
     }
     for(let x of rows[j])if(!dead.has(x.a)&&!dead.has(x.b)){
       stack[j]=x;dead.add(x.a);dead.add(x.b);deal(j+1,l+x.log);dead.delete(x.a);dead.delete(x.b)
     }
   }
   if(pairs)for(let {x,y,log} of pairs){stack=[x,y];dead=new Set([...used,x.a,x.b,y.a,y.b]);deal(n,log)}
   else deal(0,0)
   if(!mass)throw Error('нет вариантов')
   return {bb:s/mass,q:s/mass/total,exact:true,se:0}
 }
 if(extreme&&d.length===5&&n===3){
   hero=rank(...h)
   for(let row of rows)for(let x of row)x.z=rel(x)
   /* Отдельные суммы по порядкам величины. Число оставшихся рук
      проверяется целыми числами, чтобы не принять шум за вес. */
   let groups=new Map(),peak=-Infinity,s=0,mass=0
   for(let x of rows[2]){
     let bucket=Math.floor(x.log/6),key=bucket*3+x.z
     if(!groups.has(key))groups.set(key,{z:x.z,offset:bucket*6,v:new Float64Array(2757),count:new Int32Array(2757)})
     let g=groups.get(key),{a,b}=x
     for(let i of [0,1+a,1+b,53+a*52+b,53+b*52+a]){
       g.v[i]+=Math.exp(x.log-g.offset);g.count[i]++
     }
   }
   function left(t,a,b,c,d){
     return t[0]-t[1+a]-t[1+b]-t[1+c]-t[1+d]+t[53+a*52+b]+t[53+a*52+c]+t[53+a*52+d]+t[53+b*52+c]+t[53+b*52+d]+t[53+c*52+d]
   }
   let sorted=[...groups.values()].sort((a,b)=>b.offset-a.offset)
   for(let x of rows[0])for(let y of rows[1])if(ok(x,y)){
     for(let g of sorted){
       let l=x.log+y.log+g.offset
       if(l<peak-70)break
       if(!left(g.count,x.a,x.b,y.a,y.b))continue
       if(l>peak){let scale=Math.exp(peak-l);s*=scale;mass*=scale;peak=l}
       let w=Math.exp(l-peak)*left(g.v,x.a,x.b,y.a,y.b)
       mass+=w;s+=w*pay[x.z+3*y.z+9*g.z]
     }
   }
   if(!mass)throw Error('нет вариантов')
   return {bb:s/mass,q:s/mass/total,exact:true,se:0}
 }
 if(d.length===5){
 hero=rank(...h)
 for(let row of clean)for(let x of row)x.z=rel(x)
 let mass=0,s=0
 const T=new Float64Array(3),C=new Float64Array(156),P=new Float64Array(8112)
 if(n===3)for(let {a,b,w,z} of rows[2]){
 T[z]+=w;C[z*52+a]+=w;C[z*52+b]+=w;P[z*2704+a*52+b]+=w;P[z*2704+b*52+a]+=w
 }
 function add(x,y,w){
 let k=x.z+(y?3*y.z:0)
 if(n<3){mass+=w;s+=w*pay[k];return}
 let a=x.a,b=x.b,c=y.a,e=y.b
 for(let z=0;z<3;z++){
 let i=z*52,j=i*52
 let m=T[z]-C[i+a]-C[i+b]-C[i+c]-C[i+e]+P[j+a*52+b]+P[j+a*52+c]+P[j+a*52+e]+P[j+b*52+c]+P[j+b*52+e]+P[j+c*52+e]
 if(m>1e-14*T[z]){mass+=w*m;s+=w*m*pay[k+9*z]}
 }
 }
 if(pairs){for(let {x,y,w} of pairs)add(x,y,w)}
 else for(let x of rows[0]){if(n===1)add(x,null,x.w);else for(let y of rows[1])if(ok(x,y))add(x,y,x.w*y.w)}
 if(!mass)throw Error('нет вариантов')
 return {bb:s/mass,q:s/mass/total,exact:true,se:0}
 }
 let rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function sampler(row){
 let t=0,c=row.map(x=>t+=x.w)
 if(!t)throw Error('нет рук')
 return ()=>{let v=rand()*t,l=0,u=c.length-1;while(l<u){let m=(l+u)>>1;if(c[m]>v)u=m;else l=m+1}return row[l]}
 }
 let draw=pairs?[sampler(pairs)]:rows.map(sampler),m=0,M=0,se=Infinity,N=0,dead=new Uint8Array(52)
 for(let c of used)dead[c]=1
 for(let tries=0;tries<max*40&&N<max;tries++){
 let hands
 if(pairs){let p=draw[0]();hands=[p.x,p.y]}else hands=draw.map(f=>f())
 if(n>1&&!ok(hands[0],hands[1])||n===3&&(!ok(hands[0],hands[2])||!ok(hands[1],hands[2])))continue
 for(let x of hands)dead[x.a]=dead[x.b]=1
 for(let i=d.length;i<5;i++){let c;do c=Math.floor(rand()*52);while(dead[c]);dead[c]=1;cs[i]=c}
 hero=rank(...h);let k=0
 for(let j=0;j<n;j++){let x=hands[j];k+=rel(x)*3**j;dead[x.a]=dead[x.b]=0}
 for(let i=d.length;i<5;i++)dead[cs[i]]=0
 let y=pay[k]/total,delta=y-m;m+=delta/++N;M+=delta*(y-m)
 if(N>=8192&&N%2048===0&&Math.sqrt(M/N/(N-1))<=target)break
 }
 if(N<2)throw Error('мало выборок')
 se=Math.sqrt(M/N/(N-1))
 return {bb:m*total,q:m,exact:false,N,se,reached:se<=target}
}
module.exports=calc
