const fs=require('fs'),S=require('path').join(__dirname,'..','..','tgbot','data','leaks')+'/';
exports.S=S;const F=['hn','room','st','tb','kd','tbl','pos','opp','band','L','C','act','h','rel','dn','eff','refTo','net','n','toCall','inv','nR','date','to','tid','half'];
exports.hero=()=>fs.readFileSync(S+'hero.nd','utf8').split('\n').map(l=>{const a=JSON.parse(l),o={};F.forEach((k,i)=>o[k]=a[i]);return o});
const pb=p=>/^(UTG|EP|MP|LJ)/.test(p)?'EP':/^HJ/.test(p)?'MP':p==='BTN/SB'?'SB':p;exports.pb=pb;
exports.loadEV=()=>{const M={T:new Map(),U:new Map(),greg:new Map()};for(const l of fs.readFileSync(S+'ref.nd','utf8').split('\n')){if(!l.startsWith('["e'))continue;const [,k,v]=JSON.parse(l);const a=k.split('|'),c=a[0],act=a[a.length-2],s=a.slice(1,-2).join('|');let m=M[c].get(s);if(!m)M[c].set(s,m={n:0});m[act]=(m[act]||0)+v[0];m.n+=v[0];}return M};
exports.key=(d,st,kd)=>[d.tbl,st||d.st,d.tb+(kd||d.kd),d.pos,d.opp,d.band,d.L,d.C].join('|');
exports.keyb=(d,st,kd)=>'~'+[d.tbl,st||d.st,d.tb+(kd||d.kd),pb(d.pos),d.opp?pb(d.opp):'',d.band,d.L,d.C].join('|');
/* ожидаемые частоты топов в точно таком же споте */
exports.look=(M,d,min=200)=>{const st=d.st==='unknown'?'low':d.st,alt={high:'mid',mid:'low',micro:'low',low:'micro'}[st],kds=d.kd==='m'?['m','k']:[d.kd];
 for(const c of ['T','U'])for(const kd of kds)for(const s of [st,alt])for(const f of [exports.key,exports.keyb]){const m=M[c].get(f(d,s,kd));if(m&&m.n>=min)return[c,m]}
 for(const kd of kds)for(const s of [st,alt])for(const f of [exports.key,exports.keyb]){const m=M.greg.get(f(d,s,kd));if(m&&m.n>=min)return['greg',m]}return null};
