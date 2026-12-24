'use strict';
/* Турниры PS / PS.es PKO от $30: стартовый стек, игроки, призовые → tour30.json (для баунти). Запуск: node --max-old-space-size=4000 pko_tours.cjs */
const fs=require('fs'),P=require('./pko_core.cjs'),T=P.rj('tourn_v8.json'),o={};let n=0;
for(const k in T){const x=T[k];if(!/^ps/.test(k)||x.kd!=='k'||!x.S)continue;const b=P.buyin(x.title);if(b[0]+b[1]+b[2]<29.5)continue;o[k]={S:x.S,N:x.N,Pb:x.Pb,ev:x.ev,bk:x.bk};n++}
fs.writeFileSync(P.DIR+'tour30.json',JSON.stringify(o));console.log('турниров',n);
