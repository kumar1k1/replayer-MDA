'use strict';
/* Выборка по всем румам: в скольких раздачах карты игрока известны при фолде и на каких лимитах. node rooms.cjs */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..');process.env.OUT_DIR=path.join(R,'pipeline','out2');const C=require(path.join(R,'pipeline','common.cjs'));
const roots=['новые_румы2','новые_румы'].map(d=>path.join(R,d));for(const b of ['raw','raw-ps']){const p=path.join('D:/маининг/реплеер',b);if(fs.existsSync(p))roots.push(p)}
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(path.join(d,f.name)):/\.txt(\.gz)?$/.test(f.name)?[path.join(d,f.name)]:[]);
const by={};for(const r of roots)for(const f of walk(r)){const rel=path.relative(r,f).split(path.sep)[0],k=path.basename(r)+'/'+rel.replace(/-\d{8}T.*/,'');(by[k]=by[k]||[]).push(f)}
for(const k in by){const F=by[k],gb=F.reduce((s,f)=>s+fs.statSync(f).size,0)/1e9,st={};let n=0,kn=0;const step=Math.max(1,Math.floor(F.length/6));for(let i=0;i<F.length&&i<step*6;i+=step){let t=fs.readFileSync(F[i]);if(/\.gz$/.test(F[i])){try{t=require('zlib').gunzipSync(t)}catch(e){continue}}t=t.subarray(0,25e6).toString('utf8');
 for(const h of t.split(/\n(?=[^\n]{0,20}Hand #)/)){if(!/Hand #/.test(h.slice(0,60)))continue;n++;if(!/Dealt to [^\n]+\[/.test(h))continue;kn++;const m=/^[^\n]*?[€$£]\s?([\d.,]+)(?:\+[€$£]?([\d.,]+))?(?:\+[€$£]?([\d.,]+))?/.exec(h),b=m?[m[1],m[2],m[3]].reduce((s,x)=>s+(x?+x.replace(/,/g,''):0),0):null;let s;try{s=C.tbandOf(b)}catch(e){s='?'}s=b==null?'?':String(s);st[s]=(st[s]||0)+1}}
 console.log(k.padEnd(28),'файлов',F.length,'ГБ',gb.toFixed(1),'| раздач',n,'карты известны',(n?kn/n*100:0).toFixed(1)+'%',JSON.stringify(st))}
