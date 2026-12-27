'use strict';
/* Общий разбор раздачи PKO: споты, итог с поправкой на олл-ин и с баунти. Используют scan_pko.cjs (вся база от $30) и scan_ip.cjs (iPoker, карты известны) */
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..','..'),DIR=path.join(R,'tgbot','data','leaks')+'/';process.env.OUT_DIR=path.join(R,'pipeline','out2');
const C=require(path.join(R,'pipeline','common.cjs')),K=require(path.join(R,'lib','cards.js')),CLU=require(path.join(R,'lib','clusters.js')),HF=require(path.join(R,'lib','handfix.js')),STG=require(path.join(R,'lib','stage.js'));
const P=C.loadParser(),{frames}=P,parse=C.makeParse(P),rj=f=>JSON.parse(fs.readFileSync(path.join(R,'pipeline','out2',f),'utf8'));
const TJ=rj('tops_all.json'),CL=rj('players_cl_v8.json'),sets=t=>({A:new Set([...Object.keys(t.A||{}),...Object.keys(t.A5||{})]),B:new Set([...Object.keys(t.B||{}),...Object.keys(t.B5||{})])});
/* Q30=1 — вместо «топ / рег» сила рега из quality.cjs (a…f, z — нет оценки), файлы — в папку q30 */const Q30=!!process.env.Q30,OUT=Q30?DIR+'q30/':DIR,QU=Q30?JSON.parse(fs.readFileSync(OUT+'quality.json','utf8')):null,QE=[2,3,4,5,6.5];
const TA=sets(TJ),TS={};for(const st of C.TBANDS){const t=(TJ.bySt||{})[st];if(t&&Object.keys(t.A).length>=30&&Object.keys(t.B).length>=30)TS[st]=sets(t)}
const TOUR=fs.existsSync(DIR+'tour30.json')?JSON.parse(fs.readFileSync(DIR+'tour30.json','utf8')):{},BF=[OUT,DIR].filter(d=>fs.existsSync(d+'bfit.json')).map(d=>JSON.parse(fs.readFileSync(d+'bfit.json','utf8')))[0]||null;
const pos=(lab,n)=>{if(/SB/.test(lab))return'SB';if(lab==='BB'||lab==='BTN')return lab;for(let m=Math.max(n,4);m<=9;m++){const L=HF.POS_NAMES[m],i=L.indexOf(lab);if(i>=0){const d=L.length-i;return d===1?'CO':d===2?'HJ':d===3?'MP':'EP'}}return null};
const BE=[8,12,16,20,28,36,60,100],bnd=x=>{let k=0;while(k<BE.length&&x>=BE[k])k++;return k},SE=[3,6,10,15,20,30,45,70,110],sbk=x=>{let k=0;while(k<SE.length&&x>=SE[k])k++;return k};
const buyin=t=>{const m=/([\d.,]+)(?:\s*\+\s*[^\d\s]{0,3}([\d.,]+))?(?:\s*\+\s*[^\d\s]{0,3}([\d.,]+))?/.exec(t||'');const f=s=>s?+s.replace(/,(?=\d{3})/g,'').replace(',','.')||0:0;return m?[f(m[1]),f(m[2]),f(m[3])]:[0,0,0]};
/* баунти каждого места в бб: прямая половина, пересчёт как в движке реплеера; нет данных — среднее по PS при таком же стеке */
function bounties(rp,h,room){const m=/Tournament #(\d+), ([^\n]*)/.exec(h),T=m&&TOUR[room+':'+m[1]],by=buyin(m&&m[2]);let out=null;if(T&&T.S&&/bounty\)/.test(h)&&by[2]){/* доля поля = стартовый стек / средний стек: по местам вылета нельзя, их пишут только после поздней регистрации */let q=null;const tb=Math.floor(STG.tsOf(rp.date)/600);for(const x of T.bk||[])if(!q||Math.abs(x[0]-tb)<Math.abs(q[0]-tb))q=x;const r=q&&Math.abs(q[0]-tb)<=3?Math.min(1,T.S/q[1]):.5,per=require(path.join(R,'lib','bounty.js')).per(T.S,by[0],by[1],r);out=new Array(rp.n).fill(0);let k=0;for(const q of h.matchAll(/^Seat \d+: (.+?) \([\d.,]+ in chips, [^\d\n]{0,3}([\d.,]+) bounty\)/gm)){const j=rp.nm.indexOf(q[1]);if(j>=0){out[j]=parseFloat(q[2].replace(/,/g,''))/2*per/rp.bb;k++}}if(k<rp.n)out=null}
 if(out)return{b:out,real:1};return{b:rp.stacks.map(s=>BF?BF[sbk(s/rp.bb)]*s/rp.bb:0),real:0}}
/* h — текст раздачи; cb(спот, ...) по каждому решению */
function hand(h,f,cb,only){let rp;try{rp=parse(h)}catch(e){return 0}if(!rp||!rp.n||!rp.bb)return 0;if(only==='hero'&&(rp.hero==null||!rp.hc||!rp.hc[rp.hero]))return 0;if(C.kindOf(rp,h,f)!=='k')return 0;
 const fr=frames(rp);if(!fr.length)return 0;const fin=fr[fr.length-1];if(!C.handIntact(rp,fin,h))return 0;const room=C.roomOf(h),half=C.halfOf(rp.handId),by=buyin((/Tournament #\d+, ([^\n]*)/.exec(h)||[])[1]),tot=by[0]+by[1]+by[2],Tt=TS[C.tbandOf(tot)]||TA,o=half==='A'?'B':'A',n=rp.n,bb=rp.bb;
 const SD={};if(C.SHOWDOWN_TRUSTED(room))for(const [k,v] of Object.entries(rp.sh||{})){const c=K.parseCards(v);if(c&&c.length===2)SD[+k]={c,h:K.h169(c[0],c[1])}}
 if(rp.hero!=null&&rp.hc&&rp.hc[rp.hero]&&!SD[rp.hero]){const c=K.parseCards(String(rp.hc[rp.hero]));if(c&&c.length===2)SD[rp.hero]={c,h:K.h169(c[0],c[1]),hero:1}}
 const A=C.netAdjusted(rp,fin,SD),B=bounties(rp,h,room);const inv=[],live=[];for(let i=0;i<n;i++){inv[i]=rp.stacks[i]-fin.stacks[i]+fin.won[i];if(!fin.folded[i]&&inv[i]>0)live.push(i)}const Pt=inv.reduce((s,x)=>s+x,0);
 const bon=new Array(n).fill(0);for(const j of live){if(!fin.allin[j])continue;for(const i of live){if(i===j||rp.stacks[i]+1e-9<rp.stacks[j])continue;let e;if(A.adj)e=live.length===2?(A.net[i]+inv[i])/Pt:(A.net[i]+inv[i])/Pt;else e=fin.stacks[j]<=0&&fin.won[i]>0?1/live.filter(x=>fin.won[x]>0).length:0;bon[i]+=e*B.b[j]}}
 const clsC=[];const cls=i=>{if(clsC[i])return clsC[i];const key=C.playerKey(room,rp.nm[i]),c0=CL[key],g=c0?CLU.GROUP[c0[0]]:null;if(Q30){if(g!=='reg')return clsC[i]='O';const v=QU[key];if(!v)return clsC[i]='z';let b=0;while(b<QE.length&&v[half==='A'?1:0]>=QE[b])b++;return clsC[i]='abcdef'[b]}return clsC[i]=(Tt[o].has(key)?'T':g==='reg'?'R':'O')};
 const DD=C.preflopDecisions(rp,()=>''),nb=(a,b)=>{let k=0;for(let i=a+1;i<b;i++){const e=rp.ev[i];if(e.st===0&&e.t==='c'&&e.i>=0)k++}return k},L=tot<59.5?1:tot<119?2:3,before=[];
 for(const d of DD){const i=d.i,me=(only==='hero'&&i!==rp.hero)?null:pos(d.pos,n);const push=()=>before.push(d);if(!me){push();continue}
  const mineB=[],limps=[],raises=[];for(const x of before){if(x.i===i)mineB.push(x);if(x.act==='limp')limps.push(x);if(rp.ev[x.k].t==='r')raises.push(x)}const last=raises[raises.length-1],op=last?pos(last.pos,n):'';let s=null;const c=d.C&&d.C!=='C0'?1:0,ai=d.tbl==='AI';
  if(d.tbl==='RFI')s='RFI|'+me;
  else if(d.tbl==='ISO'){const sb1=me==='BB'&&limps.length===1&&pos(limps[0].pos,n)==='SB';s=mineB.length?null:sb1?'BBvSBlimp|BB|SB':`ISO|${me}|${Math.min(limps.length,2)}`}
  else if(limps.length&&!(mineB.length===1&&mineB[0].act==='limp'&&limps.length===1))s=null;
  else if(mineB.length===1&&mineB[0].act==='limp'&&raises.length===1&&!c)s=(ai?'LIMPAI|':'LIMPR|')+me+'|'+op;
  else if(d.tbl==='VSO'&&!mineB.length)s=(c?'SQZ|':'VSO|')+me+'|'+op;
  else if(raises.length===2&&mineB.length===1&&raises[0].i===i&&!c&&nb(raises[0].k,last.k)===0)s=(ai?'F3AI|':'F3|')+me+'|'+op;
  else if(ai&&!mineB.length&&!c)s=(raises.length===1?'AI1|':raises.length===2?'AI2|':'AI3|')+me+'|'+op;
  else if(ai&&!mineB.length&&c&&raises.length===1)s='AI1C|'+me+'|'+op;
  else if(d.tbl==='VS3'&&!mineB.length&&!c&&raises.length===2)s='C3|'+me+'|'+op;
  else if(raises.length===3&&mineB.length===1&&raises[1].i===i&&!c)s=(ai?'F4AI|':'F4|')+me+'|'+op;
  else if(raises.length===2&&mineB.length===1&&!c&&(raises[0].i===i||(mineB[0].act==='call'&&raises[1].i!==i))&&nb(raises[0].k,last.k)>0)s=(raises[0].i===i?'FSQ':'CSQ')+(ai?'AI|':'|')+me+'|'+op;
  if(s){let a=d.act==='shove'||d.aiEff?'shove':d.act.split(':')[0];if(['open','iso','3bet','4bet'].includes(a))a='raise';const cov=last?(rp.stacks[i]+1e-9>=rp.stacks[last.i]?1:0):2,rel=(A.net[i])/bb+d.inv,z=s.startsWith('F3|')&&d.openTo?d.refTo/d.openTo:0;
   cb({s,B:bnd(d.eff),d,a,cov,rel,relB:rel+bon[i],h:SD[i]?SD[i].h:-1,full:!!(SD[i]&&i===rp.hero&&only==='hero'),sd:live.length>1&&!fin.folded[i]?1:0,cls:cls(i),key:Q30?C.playerKey(room,rp.nm[i]):0,tp:Q30?(Tt[o].has(C.playerKey(room,rp.nm[i]))?1:0):0,half,L,tot,z,me,op,i,last,rp,B0:B,room,to:rp.ev[d.k].t==='r'?(rp.ev[d.k].a||0)/bb:0})}
  push()}
 return 1}
const G3=p=>p==='SB'?'SB':p==='CO'||p==='BTN'?'LP':'EP';
const zkey=(me,op,z)=>{const ip=me!=='SB'&&(op==='SB'||op==='BB')?'ip':'oop';return`F3Z|${G3(me)}-${ip}|${ip==='ip'?(z<3.4?0:z<4.3?2:3):(z<2.7?0:z<3.4?1:2)}`};
module.exports={R,DIR,OUT,Q30,C,K,H:K.H169,STG,hand,bnd,sbk,SE,zkey,G3,buyin,pos,rj};
