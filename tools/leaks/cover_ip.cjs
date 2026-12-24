'use strict';
/* Оправдано ли играть шире, когда я перекрываю: iPoker PKO, карты известны и при фолде → cov_N.json. Отчёт — cover_rep.cjs */
const fs=require('fs'),path=require('path');const NW=+(process.env.NW||10);
if(process.argv[2]===undefined){const {spawn}=require('child_process');let left=NW;const t=Date.now();for(let w=0;w<NW;w++)spawn(process.execPath,['--max-old-space-size=2300',__filename,String(w)],{stdio:'inherit'}).on('exit',c=>{if(c)console.log('поток',w,'код',c);if(!--left)console.log('готово',((Date.now()-t)/1000).toFixed(0),'с')})}
else{const W=+process.argv[2],P=require('./pko_core.cjs'),{R,DIR}=P,files=[];const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory())walk(p);else if(/\.txt(\.gz)?$/.test(f.name))files.push([p,fs.statSync(p).size])}};
for(const d of fs.readdirSync(path.join(R,'новые_румы2')))if(/^ipoker__/.test(d))walk(path.join(R,'новые_румы2',d));if(fs.existsSync(path.join(R,'новые_румы','ipoker3')))walk(path.join(R,'новые_румы','ipoker3'));files.sort((a,b)=>b[1]-a[1]);
const G={},ids=new Set(),MB=[0,0,1,1,2,2,3,4,5];let known=0;
const cb=o=>{if(!(o.h>=0)||o.i!==o.rp.hero||o.cls==='O')return;const t=o.s.split('|')[0];if(!/^(RFI|VSO|F3)$/.test(t))return;const rp=o.rp;let cv=o.cov;if(t==='RFI'){const act=new Set([o.i]);for(let k=0;k<o.d.k;k++){const e=rp.ev[k];if(e.st===0&&e.i>=0&&/^[fcrkb]/.test(e.t))act.add(e.i)}let nb=0,nc=0;for(let j=0;j<rp.n;j++)if(!act.has(j)){nb++;if(rp.stacks[o.i]+1e-9>=rp.stacks[j])nc++}if(nc&&nc<nb)return;cv=nc?1:0}
 const k=[o.s,MB[o.B],cv,o.tot>=29.5?1:0,o.a].join('|'),x=G[k]||(G[k]=new Float64Array(676)),h=o.h*4;x[h]++;x[h+1]+=o.rel;x[h+2]+=o.relB;x[h+3]+=o.relB**2};
files.forEach(([f],i)=>{if(i%NW!==W)return;let t=fs.readFileSync(f);if(/\.gz$/.test(f))t=require('zlib').gunzipSync(t);for(const h of t.toString('utf8').split(/\n(?=iPoker Hand #)/)){const m=/^\s*iPoker Hand #(\d+)/.exec(h);if(!m||ids.has(m[1])||!/Dealt to [^\n]+\[/.test(h))continue;ids.add(m[1]);known+=P.hand(h,f,cb,'hero')}});
fs.writeFileSync(path.join(DIR,'cov_'+W+'.json'),JSON.stringify(Object.entries(G).map(([k,a])=>[k,Array.from(a,v=>+v.toFixed(1))])))}
