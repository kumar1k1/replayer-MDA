'use strict';
/* Раздачи iPoker: карты сидящего игрока известны всегда, включая фолд. Итог каждой руки (поправка на олл-ин) по точным спотам → tgbot/data/leaks/ip_N.json.
   node scan_ip.cjs — запускает 7 потоков; база не меняется */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..'),OUT=path.join(R,'tgbot','data','leaks');
const NW=+(process.env.NW||9);
if(process.argv[2]===undefined){const {spawn}=require('child_process');let left=NW;const t=Date.now();for(let w=0;w<NW;w++)spawn(process.execPath,['--max-old-space-size=1800',__filename,String(w)],{stdio:'inherit'}).on('exit',c=>{if(c)console.log('поток',w,'код',c);if(!--left)console.log('готово',((Date.now()-t)/1000).toFixed(0),'с')});return}
const W=+process.argv[2];process.env.OUT_DIR=path.join(R,'pipeline','out2');
const C=require(path.join(R,'pipeline','common.cjs')),K=require(path.join(R,'lib','cards.js')),CLU=require(path.join(R,'lib','clusters.js')),HF=require(path.join(R,'lib','handfix.js'));
const P=C.loadParser(),{frames}=P,parse=C.makeParse(P);const rj=f=>JSON.parse(fs.readFileSync(path.join(R,'pipeline','out2',f),'utf8'));
const TJ=rj('tops_all.json'),CL=rj('players_cl_v8.json');const sets=t=>({A:new Set([...Object.keys(t.A||{}),...Object.keys(t.A5||{})]),B:new Set([...Object.keys(t.B||{}),...Object.keys(t.B5||{})])});
const TA=sets(TJ),TS={};for(const st of C.TBANDS){const t=(TJ.bySt||{})[st];if(t&&Object.keys(t.A).length>=30&&Object.keys(t.B).length>=30)TS[st]=sets(t)}
const files=[];const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory())walk(p);else if(/\.txt(\.gz)?$/.test(f.name))files.push(p)}};
for(const d of fs.readdirSync(path.join(R,'новые_румы2')))if(/^ipoker__/.test(d))walk(path.join(R,'новые_румы2',d));if(fs.existsSync(path.join(R,'новые_румы','ipoker3')))walk(path.join(R,'новые_румы','ipoker3'));files.sort((a,b)=>fs.statSync(b).size-fs.statSync(a).size);
let mineF=files.filter((f,i)=>i%NW===W);if(process.env.TESTN)mineF=mineF.slice(-1);
const pos=(lab,n)=>{if(/SB/.test(lab))return'SB';if(lab==='BB'||lab==='BTN')return lab;for(let m=Math.max(n,4);m<=9;m++){const L=HF.POS_NAMES[m],i=L.indexOf(lab);if(i>=0){const d=L.length-i;return d===1?'CO':d===2?'HJ':d===3?'MP':'EP'}}return null};
const BE=[8,12,16,20,28,36,60,100],bnd=x=>{let k=0;while(k<BE.length&&x>=BE[k])k++;return k};
const G=new Map(),META={hands:0,known:0};const add=(k,h,v)=>{let a=G.get(k);if(!a)G.set(k,a=new Float64Array(169*3));a[h*3]++;a[h*3+1]+=v;a[h*3+2]+=v*v};const EFF={};
const ids=new Set();
for(const f of mineF){let t=fs.readFileSync(f);if(/\.gz$/.test(f))t=require('zlib').gunzipSync(t);t=t.toString('utf8');for(const h of t.split(/\n(?=iPoker Hand #)/)){if(!/^\s*iPoker Hand #/.test(h))continue;const id=/Hand #(\d+)/.exec(h)[1];if(ids.has(id))continue;ids.add(id);META.hands++;if(!/Dealt to [^\n]+\[/.test(h))continue;
 let rp;try{rp=parse(h)}catch(e){continue}if(!rp||!rp.n||!rp.bb||rp.hero==null||!rp.hc||!rp.hc[rp.hero])continue;const i=rp.hero,hc=K.parseCards(String(rp.hc[i]));if(!hc||hc.length!==2)continue;const h1=K.h169(hc[0],hc[1]);
 const kd=C.kindOf(rp,h,f);if(kd==='m')continue;const fr=frames(rp),fin=fr[fr.length-1];if(!C.handIntact(rp,fin,h))continue;META.known++;
 const key=C.playerKey('ipoker',rp.nm[i]),half=C.halfOf(rp.handId),tb=C.tbandOf(C.buyinOf(f,rp.title)),T=TS[tb]||TA,c0=CL[key],g=c0?CLU.GROUP[c0[0]]:null;const cls=T[half==='A'?'B':'A'].has(key)?'T':g==='reg'?'R':'O';
 const SD={};for(const [k,v] of Object.entries(rp.sh||{})){const c=K.parseCards(v);if(c&&c.length===2)SD[+k]={c}}SD[i]=SD[i]||{c:hc};const net=C.netAdjusted(rp,fin,SD).net[i]/rp.bb;
 const DD=C.preflopDecisions(rp,()=>'');const nb=(a,b)=>rp.ev.slice(a+1,b).filter(e=>e.st===0&&e.t==='c'&&e.i>=0).length;
 for(const d of DD){if(d.i!==i)continue;const me=pos(d.pos,rp.n);if(!me)continue;const before=DD.filter(x=>x.k<d.k),mineB=before.filter(x=>x.i===i),limps=before.filter(x=>x.act==='limp'),raises=before.filter(x=>/r/.test(rp.ev[x.k].t)),last=raises[raises.length-1],op=last?pos(last.pos,rp.n):'';
  let s=null;const c=d.C&&d.C!=='C0'?1:0;
  if(d.tbl==='RFI')s='RFI|'+me;
  else if(d.tbl==='ISO'){const sbOnly=me==='BB'&&limps.length===1&&pos(limps[0].pos,rp.n)==='SB';s=mineB.length?null:sbOnly?'BBvSBlimp|BB|SB':`ISO|${me}|${Math.min(limps.length,2)}`}
  else if(limps.length&&!(mineB.length===1&&mineB[0].act==='limp'&&limps.length===1))s=null;
  else if(mineB.length===1&&mineB[0].act==='limp'&&raises.length===1&&!c)s=(d.tbl==='AI'?'LIMPAI|':'LIMPR|')+me+'|'+op;
  else if(d.tbl==='VSO'&&!mineB.length)s=(c?'SQZ|':'VSO|')+me+'|'+op;
  else if(raises.length===2&&mineB.length===1&&raises[0].i===i&&!c&&nb(raises[0].k,last.k)===0)s=(d.tbl==='AI'?'F3AI|':'F3|')+me+'|'+op;
  else if(d.tbl==='AI'&&!mineB.length&&!c)s=(raises.length===1?'AI1|':raises.length===2?'AI2|':'AI3|')+me+'|'+op;
  else if(raises.length===2&&mineB.length===1&&!c&&(raises[0].i===i||(mineB[0].act==='call'&&raises[1].i!==i))&&nb(raises[0].k,last.k)>0)s=(raises[0].i===i?'FSQ':'CSQ')+(d.tbl==='AI'?'AI|':'|')+me+'|'+op;
  if(!s)continue;let a=d.act==='shove'||d.aiEff?'shove':d.act.split(':')[0];if(['open','iso','3bet','4bet'].includes(a))a='raise';const B=bnd(d.eff);add([s,B,cls,half,a].join('|'),h1,net+d.inv);
  /* размер 3-бета: во сколько раз больше моего опена; IP — я хожу последним */
  if(s.startsWith('F3|')&&d.openTo){const z=d.refTo/d.openTo,zi=z<2.7?0:z<3.4?1:z<4.3?2:3,ip=me!=='SB'&&(op==='SB'||op==='BB')?'ip':'oop',gr=me==='SB'?'SB':me==='CO'||me==='BTN'?'LP':'EP',q=`F3Z|${gr}-${ip}|${zi}`;add([q,B,cls,half,a].join('|'),h1,net+d.inv);const e=EFF[q+'|'+B]||(EFF[q+'|'+B]=[0,0,0,0]);e[0]++;e[1]+=d.eff;e[2]+=d.potBefore;e[3]+=d.toCall}
 const ek=s+'|'+B,e=EFF[ek]||(EFF[ek]=[0,0,0,0]);e[0]++;e[1]+=d.eff;e[2]+=d.potBefore;e[3]+=d.toCall}
}}
fs.writeFileSync(path.join(OUT,`ip_${W}.json`),JSON.stringify({META,EFF,G:[...G].map(([k,a])=>{const o=[];for(let h=0;h<169;h++)if(a[h*3])o.push(h,a[h*3],+a[h*3+1].toFixed(2),+a[h*3+2].toFixed(1));return[k,o]})}));
fs.writeFileSync(path.join(OUT,`ipid_${W}.bin`),Buffer.from(Float64Array.from(ids,Number).buffer));
console.log('поток',W,META.hands,META.known);
