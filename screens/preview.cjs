'use strict';
/* Превью окна в браузере, без установки: node preview.cjs → http://127.0.0.1:8795. Раздачи учебные, на диск ничего не пишет. */
const http = require('http'), fs = require('fs'), path = require('path');
const { HANDS } = require('./test_replay.cjs');
const ME = 'userAAA1', FR = 'userBBB2';
const pic = t => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700"><rect width="100%" height="100%" fill="#12161c"/><ellipse cx="600" cy="350" rx="430" ry="215" fill="#14452f" stroke="#232a33" stroke-width="12"/><text x="600" y="345" fill="#cbd5e1" font-family="Segoe UI" font-size="34" text-anchor="middle">${t}</text><text x="600" y="395" fill="#7b8794" font-family="Segoe UI" font-size="22" text-anchor="middle">здесь будет ваш скриншот</text></svg>`);
const hands = HANDS.map((h, i) => ({ id: 'demo' + i, author: i === 1 ? FR : ME, created: 1766000000000 - i * 36e5, title: h.title || 'Раздача ' + (i + 1), tag: 'postflop', img: 'x.png', imgUrl: pic('Учебная раздача ' + (i + 1)), replay: h, notes: [], seen: {}, att: [], voice: [], ranges: {}, bounty: {} }));
const demo = hands[0].replay.players.find(p => !p.hero && hands[0].replay.streets[1]?.acts.some(a => p.pos === a.pos)) || hands[0].replay.players.find(p => !p.hero);
hands[0].ranges[FR] = { [demo.pos]: { t: '77+, ATs+, KQs, AQo+', f: {} } };
const stub = `<script>(() => { const ME = '${ME}', hands = ${JSON.stringify(hands).replace(/</g, '\\u003c')}, no = async () => null;
  const saved = JSON.parse(localStorage.getItem('demoRanges2') || '{}'); for (const h of hands) if (saved[h.id]) { h.ranges[ME] = saved[h.id].r; h.bounty[ME] = saved[h.id].b; }
  const people = { ${ME}: { id: '${ME}', name: 'Вы', color: '#34d399' }, ${FR}: { id: '${FR}', name: 'Друг', color: '#60a5fa' } }, base = {
    settings: async () => ({ me: people[ME], root: 'превью', migrated: true, defaultRoot: 'превью', rootOk: true }), loadAll: async () => JSON.parse(JSON.stringify({ people, hands })),
    replayKey: async () => ({ has: true, wait: [], share: false }), syncGet: async () => ({ on: false, linked: false, online: [], peers: [] }), countHands: async () => 0,
    setRanges: async (id, r, b) => { saved[id] = { r, b }; localStorage.setItem('demoRanges2', JSON.stringify(saved)); const h = hands.find(h => h.id === id); h.ranges[ME] = r; h.bounty[ME] = b; },
    setNote: async (id, t) => { const h = hands.find(x => x.id === id); h.notes = h.notes.filter(n => n.author !== ME); if (t) h.notes.push({ author: ME, text: t, updated: Date.now() }); } };
  window.api = new Proxy(base, { get: (o, k) => o[k] || (/^on[A-Z]/.test(k) ? () => {} : no) }); })();</script>`;
const TYPE = { '.js': 'text/javascript; charset=utf-8', '.png': 'image/png' };
http.createServer((q, a) => {
  const f = path.basename(new URL(q.url, 'http://x').pathname) || 'index.html';
  if (f === 'index.html') { a.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return a.end(fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/<meta[^>]*Content-Security-Policy[^>]*>/i, '').replace('<script src="replay.js">', () => stub + '\n<script src="replay.js">')); }
  if (!['replay.js', 'bounty.js', 'range.js', 'rangeui.js', 'rangepush.js', 'replayer.js', 'icon.png'].includes(f)) { a.writeHead(404); return a.end(); }
  a.writeHead(200, { 'content-type': TYPE[path.extname(f)], 'cache-control': 'no-store' }); a.end(fs.readFileSync(path.join(__dirname, f)));
}).listen(8795, '127.0.0.1', () => console.log('http://127.0.0.1:8795'));
