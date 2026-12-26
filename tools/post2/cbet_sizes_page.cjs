'use strict';
/* Страница «Конбет регов: размеры и блеф» из пост2/конбет_размеры.json. node tools/post2/cbet_sizes_page.cjs → docs/разборы/конбет_60бб.html */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '../..'), J = JSON.parse(fs.readFileSync(path.join(R, 'pipeline/rec/пост2/конбет_размеры.json'), 'utf8'));
const EX = { 'Туз и вторая крупная': 'AK7, AQ5, AT3', 'Туз и две мелкие': 'A83, A54, A72', 'Король и вторая крупная': 'KQ6, KJ4, KT8', 'Король и две мелкие': 'K72, K95, K63', 'Дама старшая': 'QJ4, Q83, QT7', 'Валет / десятка, связанные': 'JT8, T97, J98', 'Валет / десятка, разрозненные': 'J62, T73, J84', 'Девятка и ниже, связанные': '987, 765, 854', 'Девятка и ниже, разрозненные': '932, 842, 962', 'Спаренный, есть десятка и выше': 'KK4, Q77, A55', 'Спаренный мелкий': '774, 933, 885', 'Одна масть': 'любые три карты одной масти' };
const G = Object.entries(J).map(([k, v]) => ({ k, ex: EX[k] || '', n: v.n, r: v.r.map(x => ({ n: x.n, s: +(x.sh * 100).toFixed(1), f: x.fcr.map(y => Math.round(y * 100)), sd: x.sd, e: x.e.map(y => Math.round(y * 1000) / 10), kn: x.kn, kp: x.kp, k: x.k.map(y => Math.round(y * 1000) / 10) })) }));
const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Конбет регов: размеры и блеф</title><style>
:root{--bg:#0f1318;--c:#171d24;--c2:#1f2731;--l:#2b3541;--t:#e8edf2;--m:#a3b0bd;--b:#6db6ff;--v1:#2f9e63;--v2:#74c794;--w:#8795a4;--d:#e5b548;--a:#e0705c}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--t);font:16px/1.5 "Segoe UI",system-ui,sans-serif}main{max-width:1120px;margin:0 auto;padding:24px 16px 60px}h1{font-size:28px;line-height:1.2;margin:0 0 8px}h2{font-size:21px;margin:38px 0 6px}p{margin:6px 0;color:var(--m);max-width:78ch}p b,li b{color:var(--t)}ul{margin:8px 0;padding-left:20px;max-width:78ch}li{margin:6px 0}
.key{background:var(--c);border-radius:12px;padding:12px 20px 12px 38px;margin:18px 0}
.sc{overflow-x:auto}table{border-collapse:separate;border-spacing:3px;width:100%;min-width:820px;font-variant-numeric:tabular-nums}th{font-weight:500;font-size:14px;color:var(--m);text-align:center;padding:4px}th:first-child{text-align:left}tbody th{color:var(--t);font-size:15px;white-space:nowrap}tbody th button{all:unset;cursor:pointer;display:block}tbody th button:hover{color:var(--b)}tbody th small{display:block;color:var(--m);font-size:13px}
td{border-radius:7px;text-align:center;padding:5px 4px;font-size:17px;font-weight:600;background:var(--c)}td small{display:block;font-weight:400;font-size:13px}td.no{color:var(--m);font-weight:400}
.ch{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 16px}.ch button{font:inherit;font-size:15px;color:var(--t);background:var(--c2);border:1px solid var(--l);border-radius:8px;padding:5px 12px;cursor:pointer}.ch button[aria-pressed=true]{background:#1d4f86;border-color:var(--b)}button:focus-visible{outline:2px solid var(--b);outline-offset:2px}
.lg{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;color:var(--m);margin:10px 0}.lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.r{display:grid;grid-template-columns:86px 92px 1fr 88px 150px;gap:14px;align-items:center;background:var(--c);border-radius:10px;padding:10px 14px;margin:6px 0;font-variant-numeric:tabular-nums}.r.hd{background:none;padding:0 14px;margin:0;font-size:13px;color:var(--m)}.r .z{font-weight:600}.r small{display:block;color:var(--m);font-size:13px;font-weight:400}.r .q{font-size:20px;font-weight:700}.bar{display:flex;height:30px;border-radius:6px;overflow:hidden;gap:2px}.bar span{display:grid;place-items:center;color:#0d1217;font-size:13px;font-weight:600;overflow:hidden}.r .no{color:var(--m)}
@media(max-width:760px){.r{grid-template-columns:1fr 1fr 1fr;gap:6px 12px}.r .bar,.r .nb{grid-column:1/-1;order:5}.r .rs{grid-column:1/-1;order:6}.r.hd{display:none}h1{font-size:24px}}
</style></head><body><main>
<h1>Конбет регов на флопе: какими размерами и сколько блефа</h1>
<p>Опен с баттона или катоффа, колл большого блайнда, один на один, эффективный стек от 60 бб, банк с одним рейзом. Все 1 755 разных флопов собраны в 12 групп похожих. ${G[0].n.toLocaleString('ru')} раздач регов.</p>
<!--KEY-->
<h2>Все группы флопов сразу</h2>
<p>Крупная цифра — сколько блефа среди ставок этого размера. Мелкая — как часто реги выбирают этот размер. Чем краснее клетка, тем больше блефа, чем зеленее, тем больше готовых рук. В последнем столбце — как часто реги чекают и сколько среди чеков рук без пары. Нажмите на группу, чтобы открыть её ниже.</p>
<div class="sc"><table id="T"></table></div>
<h2 id="H">Подробно по группе</h2><div class="ch" id="C"></div><p id="X"></p>
<div class="lg"><span><i style="background:var(--v1)"></i>две пары и сильнее</span><span><i style="background:var(--v2)"></i>топ-пара или оверпара</span><span><i style="background:var(--w)"></i>слабая пара</span><span><i style="background:var(--d)"></i>дро, это тоже блеф</span><span><i style="background:var(--a)"></i>пусто: ни пары, ни дро</span></div>
<div id="D"></div>
<h2>Как посчитано</h2>
<!--HOW-->
</main><script>
const G=${JSON.stringify(G)},SZ=['до 30%','30–45%','45–60%','60–85%','85–110%','овербет','чек'],CL=['v1','v2','w','d','a'];let cur=0;const $=i=>document.getElementById(i),MIN=100;
const ok=r=>r.kn>=MIN,bl=r=>Math.round(r.k[3]+r.k[4]);
function col(b){const t=Math.max(0,Math.min(1,(b-35)/40)),A=[36,96,66],M=[58,66,76],B=[142,58,46],m=(p,q,k)=>p.map((v,i)=>Math.round(v+(q[i]-v)*k));return'rgb('+(t<.5?m(A,M,t*2):m(M,B,t*2-1))+')'}
$('T').innerHTML='<thead><tr><th>Флоп</th>'+SZ.map((s,i)=>'<th>'+(i<6?s+(i<5?' банка':''):'чек, без пары')+'</th>').join('')+'</tr></thead><tbody>'+G.map((g,i)=>/^ТОЛЬКО/.test(g.k)?'':'<tr><th><button data-g="'+i+'">'+nm(g.k)+'<small>'+g.ex+'</small></button></th>'+g.r.map(r=>ok(r)?'<td style="background:'+col(bl(r))+'">'+bl(r)+'%<small>'+pc(r.s)+'</small></td>':'<td class="no">—<small>'+pc(r.s)+'</small></td>').join('')+'</tr>').join('')+'</tbody>';
function pc(s){return (s<10?String(s).replace('.',','):Math.round(s))+'%'}
function nm(k){return k==='ВСЕ ДОСКИ, BTN + CO'?'Все флопы':k==='ТОЛЬКО BTN'?'Все, только баттон':k==='ТОЛЬКО CO'?'Все, только катофф':k}
$('C').innerHTML=G.map((g,i)=>'<button data-g="'+i+'">'+nm(g.k)+'</button>').join('');
function show(i,go){cur=i;const g=G[i];document.querySelectorAll('#C button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));$('X').innerHTML='<b>'+nm(g.k)+'</b>'+(g.ex?', например '+g.ex:'')+'. Раздач: '+g.n.toLocaleString('ru')+'.';
$('D').innerHTML='<div class="r hd"><span>размер</span><span>как часто</span><span>с чем ставят</span><span>блеф</span><span>что делает ББ</span></div>'+g.r.map((r,z)=>'<div class="r"><span class="z">'+SZ[z]+'</span><span>'+pc(r.s)+'<small>'+r.n.toLocaleString('ru')+' раз</small></span>'+(ok(r)?'<span class="bar">'+r.k.map((v,k)=>'<span style="width:'+v+'%;background:var(--'+CL[k]+')" title="'+Math.round(v)+'%">'+(v>=7?Math.round(v):'')+'</span>').join('')+'</span><span class="q">'+bl(r)+'%<small>из '+r.kn.toLocaleString('ru')+'</small></span>':'<span class="no nb">мало данных</span><span class="no">—</span>')+'<span class="rs">'+(z===6?'':r.n>=100?'фолд '+r.f[0]+'%<small>колл '+r.f[1]+' · рейз '+r.f[2]+'</small>':'<span class="no">мало данных</span>')+'</span></div>').join('');if(go)$('H').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(b)show(+b.dataset.g,!!b.closest('table'))});show(0);
</script></body></html>`;
const K = path.join(R, 'tools/post2/cbet_sizes_text.json'), T = fs.existsSync(K) ? JSON.parse(fs.readFileSync(K, 'utf8')) : { key: '', how: '' };
fs.writeFileSync(path.join(R, 'docs/разборы/конбет_60бб.html'), html.replace('<!--KEY-->', () => T.key).replace('<!--HOW-->', () => T.how)); console.log('готово');
