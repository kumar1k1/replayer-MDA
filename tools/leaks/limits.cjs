'use strict';
/* Топы по лимитам, все румы (карты не нужны): частоты и средний плюс каждого хода → limits.json; руки пушей поля по лимитам → ranges_lim.json */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..'),DIR=path.join(R,'tgbot','data','leaks')+'/';
const LM={micro:'low',low:'low',mid:'mid',high:'high'},B={'<12':0,'12-19':1,'20-35':2,'36-59':3,'60-99':4,'100-149':5,'150+':5},ORD=['EP','MP','HJ','CO','BTN','SB','BB'];
const P=(t,p)=>p==='BTN/SB'?'SB':/^UTG/.test(p)?(t==='6'?'MP':'EP'):p==='HJ2'||p==='LJ'?'MP':p;
if(process.argv[2]!=='push'){const o={};for(const l of fs.readFileSync(DIR+'ref.nd','utf8').split('\n')){if(!l.startsWith('["e","T|'))continue;const [,k,v]=JSON.parse(l),a=k.split('|');if(a[1][0]==='~')continue;const [,t,st,tk,p,op,b,Lm,C,act]=a;if(tk[1]==='m'||!LM[st])continue;const me=P(tk[0],p),q=op?P(tk[0],op):'';let s=null;
 if(t==='RFI')s=['RFI|'+me];else if(t==='VSO')s=C==='C0'?['VSO|'+me+'|'+q]:['SQZ|'+me+'|'+q,'SQZ*|'+me+'|'+(q==='EP'||q==='MP'?'EP':q==='HJ'||q==='CO'?'LP':q)];else if(t==='ISO'&&!(me==='BB'&&Lm==='L1'))s=['ISO|'+me+'|'+(Lm==='L1'?1:2)];
 else if(t==='VS3'&&C==='C0'&&ORD.indexOf(q)>ORD.indexOf(me)){const g=me==='SB'?'SB':me==='CO'||me==='BTN'?'LP':'EP';s=['F3|'+me+'|'+q,'F3*|'+g+'|'+(me!=='SB'&&(q==='SB'||q==='BB')?'ip':'oop')]}
 if(!s)continue;const A=/^(open|3bet|iso|4bet)/.test(act)?'raise':act;for(const z of s){const key=z+'|'+B[b],x=(o[key]||(o[key]={})),y=x[LM[st]]||(x[LM[st]]={n:0});y.n+=v[0];const w=y[A]||(y[A]=[0,0,0]);w[0]+=v[0];w[1]+=v[1];w[2]+=v[2]}}
 fs.writeFileSync(DIR+'limits.json',JSON.stringify(o));console.log('спотов',Object.keys(o).length)}
else{const o={};const rl=require('readline').createInterface({input:fs.createReadStream(path.join(R,'pipeline','out2','model_v8.ndjson'))});
 rl.on('line',l=>{if(!l.startsWith('["RS","*|'))return;const [,k,v]=JSON.parse(l),a=k.split('|');if(a[3][1]==='m'||!LM[a[2]])return;const q=LM[a[2]]+'|'+[a[1],a[4],a[5]].join('|'),x=o[q]||(o[q]=new Array(169).fill(0));for(const p of v.split(',')){const [h,c]=p.split(':');x[+h]+=+c}});
 rl.on('close',()=>{fs.writeFileSync(DIR+'ranges_lim.json',JSON.stringify(o));for(const k of ['O|BTN|s2','O|EP|s3','O|SB|s2','VSO|BB|s4'])console.log(k,['low','mid','high'].map(m=>(o[m+'|'+k]||[]).reduce((a,b)=>a+b,0)))})}
