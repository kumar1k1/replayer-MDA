'use strict';
/* Руки, с которыми поле пушит (вскрытия из модели, ключи RS), сумма по лимитам и столам → tgbot/data/leaks/ranges.json */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..'),o={};
const rl=require('readline').createInterface({input:fs.createReadStream(path.join(R,'pipeline','out2','model_v8.ndjson'))});
rl.on('line',l=>{if(!/^\["R[SC]","\*\|/.test(l))return;const [t,k,v]=JSON.parse(l),a=k.split('|');let q;if(t==='RS'){if(a[3][1]==='m')return;q=[a[1],a[4],a[5]].join('|')}else{if(a[2][1]==='m')return;q=['C',a[3],a[4],a[5],a[6]].join('|')}const x=o[q]||(o[q]=new Array(169).fill(0));for(const p of v.split(',')){const [h,c]=p.split(':');x[+h]+=+c}});
rl.on('close',()=>{const f=path.join(R,'tgbot','data','leaks',process.argv[2]||'ranges.json');fs.writeFileSync(f,JSON.stringify(o));console.log(Object.keys(o).length)});
