/* V3. h = [карта,карта], d = доска, st = итоговые вклады от героя,
 r = списки [карта,карта,вес], joint = [индекс,индекс,вес][] для двух.
 q = доля всех вкладов, bb = выплата до вычета колла, interval = границы доли.
 target = цель стандартной ошибки, 0 для фиксированного max. */
'use strict'
const {eval7}=require('../../lib/cards.js')
function compute({h,d,r,st,joint,seed=777,target=.0015,max=160000,simulate=false,folded=[],extra=0,current=false}){
 const start=performance.now()
 if(!Number.isFinite(extra)||extra<0||folded.some(x=>!Number.isFinite(x)||x<0))throw Error('вклады')
 const used=new Set([...h,...d]),n=r.length,total=st.reduce((a,b)=>a+b,extra)+folded.reduce((a,b)=>a+b,0)
 const closed=current||d.length===5
 if(![1,2,3,4].includes(n)||st.length!==n+1||!Number.isFinite(total)||total<=0||st.some(x=>!Number.isFinite(x)||x<0)||st.includes(0)&&!extra||h.length!==2||used.size!==2+d.length||![3,4,5].includes(d.length)||[...used].some(c=>!Number.isInteger(c)||c<0||c>=52)||joint&&n!==2)throw Error('вход')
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
 let amount=(cap-last)*count+(last===0?extra:0)
 for(let v of folded)amount+=Math.max(0,Math.min(v,cap)-last)
 layers.push([mask,amount]);last=cap
 }
 const pay=Array.from({length:3**n},(_,code)=>{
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
 function rank(a,b){let j=current?d.length:5;cs[j]=a;cs[j+1]=b;return eval7(cs,j+2)}
 function rel(x){return 1+Math.sign(rank(x.a,x.b)-hero)}
 let free=52-used.size-2*n
 let cost=(pairs?pairs.length:rows.reduce((s,a)=>s*a.length,1))*(closed?1:d.length===3?free*(free-1)/2:free)
 let extreme=false
 for(let row of pairs?[pairs]:rows){
   let peak=row.reduce((s,x)=>Math.max(s,x.w),0)
   if(!peak)throw Error('нет вариантов')
   for(let x of row){x.log=Math.log(x.w);x.w/=peak;if(x.w<1e-8)extreme=true}
 }
 if((n===4&&closed&&cost<=300000&&!simulate)||(!simulate&&!closed&&cost<=45000)||extreme&&cost<=2000000){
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
       run(closed?5:d.length,0,Math.exp(l-peak));return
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
 if(extreme&&closed&&n===3){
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
 if(n<4&&closed){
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

 /* Для последних двух игроков храним веса по всем подмножествам
    четырёх карт. Индекс подмножества — сумма биномиальных коэффициентов. */
 if(closed&&n===4&&!simulate){
   hero=rank(...h)
   for(let row of rows)for(let x of row)x.z=rel(x)
   let answer=four(rows,pay,total,start)
   if(answer)return answer
 }
 if(!Number.isSafeInteger(max)||max<2||!Number.isFinite(target))throw Error('лимит')
 let state=(seed>>>0)||777
 function rng(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
 let tables=(pairs?[pairs]:rows).map(table),dead=new Int32Array(52),hands=new Array(n)
 for(let c of used)dead[c]=-1
 let low=Math.min(...pay)/total,high=Math.max(...pay)/total
 let N=0,m=0,M=0,positive=0,negative=0,tries=0
 let common=layers.length===1&&layers[0][0]===(1<<n)-1
 if(closed){
   hero=rank(...h)
   for(let row of clean)for(let x of row)x.z=rel(x)
 }
 outer:while(N<max&&tries<max*40){
   tries++
   if(pairs){
     let p=pick(tables[0],rng());hands[0]=p.x;hands[1]=p.y
     dead[p.x.a]=dead[p.x.b]=dead[p.y.a]=dead[p.y.b]=tries
   }else for(let j=0;j<n;j++){
     let x=pick(tables[j],rng())
     if(dead[x.a]===tries||dead[x.b]===tries)continue outer
     dead[x.a]=dead[x.b]=tries;hands[j]=x
   }
   for(let j=closed?5:d.length;j<5;j++){
     let c;do c=Math.floor(rng()*52);while(dead[c]===-1||dead[c]===tries)
     dead[c]=tries;cs[j]=c
   }
   if(!closed)hero=rank(...h)
   let k=0,ties=1,fac=1
   for(let i=0;i<n;i++){
     let z=closed?hands[i].z:rel(hands[i])
     if(common){if(z===2){ties=0;break}if(z===1)ties++}
     else{k+=fac*z;fac*=3}
   }
   let y=common?(ties?1/ties:0):pay[k]/total
   if(y>low)positive++
   if(y<high)negative++
   let delta=y-m;m+=delta/++N;M+=delta*(y-m)
   if(target>0&&N>=8192&&N%2048===0&&Math.sqrt(M/N/(N-1))<=target&&Math.min(positive,negative)>=30)break
 }
 if(N<2)throw Error('мало выборок')
 let se=Math.sqrt(M/N/(N-1)),rare=Math.min(positive,negative)<30
 let interval=[Math.max(low,m-1.96*se),Math.min(high,m+1.96*se)]
 if(rare){
   let alpha=.025/(target>0?1+Math.floor(max/2048):1)
   interval=[low,high]
   if(positive<30)interval[1]=low+(high-low)*upper(positive,N,alpha)
   if(negative<30)interval[0]=high-(high-low)*upper(negative,N,alpha)
 }
 return {bb:m*total,q:m,exact:false,N,se:rare?null:se,rare,positive,interval,reached:target>0&&(rare?interval[1]-interval[0]<=1.96*target:se<=target)}
}
function upper(k,n,alpha){
 if(k===n)return 1
 if(!k)return -Math.expm1(Math.log(alpha)/n)
 let a=0,b=1
 for(let j=0;j<60;j++){
   let p=(a+b)/2,x=Math.exp(n*Math.log1p(-p)),s=x
   for(let i=1;i<=k;i++){x*=((n-i+1)/i)*(p/(1-p));s+=x}
   if(s>alpha)a=p;else b=p
 }
 return b
}
function table(row){
 let n=row.length,s=0,small=[],big=[],p=new Float64Array(n),alt=new Int32Array(n)
 for(let x of row)s+=x.w
 for(let i=0;i<n;i++){p[i]=n*row[i].w/s;(p[i]<1?small:big).push(i)}
 while(small.length&&big.length){
   let i=small.pop(),j=big.pop();alt[i]=j;p[j]+=p[i]-1;(p[j]<1?small:big).push(j)
 }
 for(let i of [...small,...big])p[i]=1
 return {row,p,alt}
}
function pick(t,u){let a=u*t.row.length,i=a|0;return t.row[a-i<t.p[i]?i:t.alt[i]]}
function four(rows,pay,total,start){
 let T=new Float64Array(9*(1+52+1326+22100+270725)),idx=new Int32Array(16)
 let C2=new Int32Array(52),C3=C2.slice(),C4=C2.slice()
 for(let i=0;i<52;i++){C2[i]=i*(i-1)/2;C3[i]=C2[i]*(i-2)/3;C4[i]=C3[i]*(i-3)/4}
 function index(a,b,c,d){
   let t
   if(a>b){t=a;a=b;b=t}if(c>d){t=c;c=d;d=t}
   if(a>c){t=a;a=c;c=t}if(b>d){t=b;b=d;d=t}
   if(b>c){t=b;b=c;c=t}
   idx[1]=9*(1+a);idx[2]=9*(1+b);idx[3]=9*(1+c);idx[4]=9*(1+d)
   let ab=a+C2[b],ac=a+C2[c],bc=b+C2[c]
   idx[5]=9*(53+ab);idx[6]=9*(53+ac);idx[7]=9*(53+bc)
   idx[8]=9*(53+a+C2[d]);idx[9]=9*(53+b+C2[d]);idx[10]=9*(53+c+C2[d])
   idx[11]=9*(1379+ab+C3[c]);idx[12]=9*(1379+ab+C3[d])
   idx[13]=9*(1379+ac+C3[d]);idx[14]=9*(1379+bc+C3[d])
   idx[15]=9*(23479+ab+C3[c]+C4[d])
 }
 let mass=0,s=0
 for(let phase=2;phase>=0;phase-=2){
   for(let x of rows[phase]){
     if(performance.now()-start>820)return null
     for(let y of rows[phase+1]){
       if(x.a===y.a||x.b===y.a||x.a===y.b||x.b===y.b)continue
       index(x.a,x.b,y.a,y.b)
       let z=x.z+3*y.z,w=x.w*y.w
       if(phase){for(let j=0;j<16;j++)T[idx[j]+z]+=w;continue}
       for(let i=0;i<9;i++){
         if(!T[i])continue
         let q=T[i]-T[idx[1]+i]-T[idx[2]+i]-T[idx[3]+i]-T[idx[4]+i]
         for(let j=5;j<=10;j++)q+=T[idx[j]+i]
         for(let j=11;j<=14;j++)q-=T[idx[j]+i]
         q+=T[idx[15]+i]
         if(q>0){mass+=q*w;s+=q*w*pay[z+9*i]}
       }
     }
   }
 }
 let scale=T.slice(0,9).reduce((a,b)=>a+b)
 for(let row of rows.slice(0,2))scale*=row.reduce((a,x)=>a+x.w,0)
 if(!mass||mass<scale*1e-4)return null
 return {bb:s/mass,q:s/mass/total,exact:true,se:0}
}
function calc(x){
 let v=compute(x)
 if(v.exact)v.interval=[v.q,v.q]
 v.upper95=v.interval[1]
 if(v.rare)v.display=v.positive===0?'≤ '+(100*v.upper95).toPrecision(5)+'% (95%)':'95%: '+(100*v.interval[0]).toPrecision(5)+'–'+(100*v.upper95).toPrecision(5)+'%'
 return v
}
module.exports=calc

if(require.main===module){
 const x={h:[0,1],d:[32,36,40,44,48],st:[30,20,10,5,20],r:[[2,3],[4,5],[6,7],[8,9]].map(a=>[[...a,1]])}
 const a=calc(x),b=calc({...x,folded:[4],extra:1})
 if(!a.exact||Math.abs(a.bb-30)>1e-10||Math.abs(b.bb-31)>1e-10)throw Error('делёж')
 const rare=calc({...x,d:[10,14,18,31,43],r:[[[50,51,1]],[[2,3,1]],[[4,5,1]],[[6,7,1]]],st:[1,1,1,1,1],simulate:true,target:0,max:8192})
 if(!rare.rare||!rare.upper95||rare.positive!==0)throw Error('редкий исход')
 console.log('OK',rare.display)
}

