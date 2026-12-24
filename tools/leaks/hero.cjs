/* решения героя: те же ключи, что в модели топов */
const fs=require('fs'),path=require('path');const R=require('path').join(__dirname,'..','..').replace(/\\/g,'/')+'/';process.chdir(R);
const C=require(R+'pipeline/common.cjs'),K=require(R+'lib/cards.js'),V=require(R+'pipeline/convert.cjs');
const cfg=JSON.parse(fs.readFileSync(R+'data/practice_alias.json','utf8')),mine=new Set(Object.keys(cfg['ники']));
const P=C.loadParser(),{frames}=P,parse=C.makeParse(P);
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(path.join(d,f.name)):[path.join(d,f.name)]);
const ids=new Set(),sigs=new Set();let hands=0,netS=0,netR=0;const out=[],strat={},byRoom={};
const actC=d=>d.act==='shove'||d.aiEff?'shove':d.act.split(':')[0];
for(const f of walk(cfg['папка']).filter(f=>/\.txt$/i.test(f))){
 const t=fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');if(/^\s*Winamax Poker - Tournament summary/.test(t))continue;let parts;
 if(/^\s*Winamax Poker - Tournament "/m.test(t))parts=t.split(/\r?\n(?=Winamax Poker - Tournament ")/).filter(h=>/^\s*Winamax Poker - Tournament "/.test(h)).map(h=>V.wnmxToPS(h.trim()));
 else if(/^\s*Game Hand #/m.test(t))parts=t.split(/\r?\n(?=Game Hand #)/).filter(h=>/^\s*Game Hand #/.test(h)).map(h=>V.wpnToPS(h.trim(),f));
 else parts=t.split(/\r?\n(?=(?:PokerStars Hand #|CoinPoker Hand #|Poker Hand #))/).map(s=>s.trim()).filter(s=>/^(PokerStars |CoinPoker )?Hand #|^Poker Hand #/.test(s)).map(s=>V.isGGasPS(s)?V.ggToPS(s):s);
 for(const h of parts){if(!h)continue;let rp;try{rp=parse(h)}catch(e){}if(!rp||!rp.n||!rp.bb)continue;
  const room=C.roomOf(h),id=room+':'+rp.handId;if(ids.has(id))continue;ids.add(id);
  const fr=frames(rp),fin=fr[fr.length-1];if(!C.handIntact(rp,fin,h))continue;const hero=rp.hero;if(hero==null||hero<0||!mine.has(room+':'+rp.nm[hero]))continue;
  const tm=/Tournament #(\d+)/.exec(h),sg=[room,tm&&tm[1],rp.date,rp.nm.join(','),rp.stacks.join(','),JSON.stringify(rp.hc||''),(rp.bd||[]).join('')].join('|');if(sigs.has(sg))continue;sigs.add(sg);
  const SD={};for(const [k,v] of Object.entries(rp.sh||{})){const c=K.parseCards(v);if(c&&c.length===2)SD[+k]={c}}
  const net=C.netAdjusted(rp,fin,SD).net[hero]/rp.bb;hands++;netS+=net;
  const st=C.stratumOf(path.basename(f),rp.title),kd=C.kindOf(rp,h,f),q=room+' '+st+' '+kd+' '+C.tableOf(rp.n);strat[q]=(strat[q]||0)+1;
  const hc=K.parseCards(String((rp.hc||{})[hero]||''));if(!hc||hc.length!==2)continue;const h169=K.h169(hc[0],hc[1]);
  let dn=0;for(const d of C.preflopDecisions(rp,()=>'')){if(d.i!==hero)continue;
   out.push([hands,room,st,C.tableOf(rp.n),kd,d.tbl,d.pos,d.oppPos||'',C.bandOf(d.eff),d.L,d.C,actC(d),h169,+(net+d.inv).toFixed(3),dn++,+d.eff.toFixed(1),d.refTo&&+d.refTo.toFixed(2),+(net).toFixed(3),rp.n,+d.toCall.toFixed(2),+d.inv.toFixed(3),d.nR,(rp.date||'').slice(0,10),+(d.to||0).toFixed(2),tm&&tm[1],C.halfOf(rp.handId)]);}
 }}
fs.writeFileSync(R+'tgbot/data/leaks/hero.nd',out.map(x=>JSON.stringify(x)).join('\n'));
console.log(hands,out.length,'adj bb/100',(netS/hands*100).toFixed(2));console.log(strat);
