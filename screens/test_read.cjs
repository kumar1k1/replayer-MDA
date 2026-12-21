'use strict';
/* ПЛАТНО: чтение настоящих скриншотов моделью и сверка с раздачами из test_replay.cjs. Запускать только с согласия владельца.
   node test_read.cjs <haiku|opus> <low|medium|high> <список.json> <файл с ключом>
   список.json — пути к картинкам в порядке HANDS (null — пропустить). */
const fs = require('fs'), R = require('./read.cjs'), Replay = require('./replay.js'), { HANDS } = require('./test_replay.cjs');
const [, , m, effort, list, keyFile] = process.argv;
const files = JSON.parse(fs.readFileSync(list, 'utf8'));
const key = (/sk-ant-[\w-]+/.exec(fs.readFileSync(keyFile, 'utf8')) || [])[0];
const client = new R.Anthropic({ apiKey: key, timeout: 180000 });

function diff(t, r) {
  const d = [], eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) d.push(n + ': надо ' + JSON.stringify(a) + ', прочитано ' + JSON.stringify(b)); };
  for (const k of ['unit', 'sb', 'bb', 'ante', 'board']) eq(k, t[k], r[k]);
  eq('позиции', t.players.map(p => p.pos).join(' '), r.players.map(p => p.pos).join(' '));
  t.players.forEach(p => {
    const q = r.players.find(x => x.pos === p.pos);
    if (q) { eq('стек ' + p.pos, p.stack, q.stack); eq('карты ' + p.pos, p.cards, q.cards); }
  });
  const line = s => s.acts.map(a => a.pos + ' ' + a.a + ' ' + (a.v ?? '') + (a.ai ? ' AI' : '')).join(', ');
  t.streets.forEach((s, i) => { eq(Replay.ST[i], line(s), line(r.streets[i] || { acts: [] })); eq('банк ' + Replay.ST[i], s.pot, r.streets[i]?.pot); });
  eq('выигрыш', t.win, r.win);
  return d;
}

async function one(f, i) {
  if (!f) return null;
  const img = fs.readFileSync(f), t = Date.now();
  try {
    const a = await R.once(client, img, R.kind(img), m === 'opus' ? R.OPUS : R.HAIKU, effort);
    return { i, ...a, s: (Date.now() - t) / 1000 };
  } catch (e) { return { i, err: e.message.slice(0, 300) }; }
}

async function main() {
  let usd = 0;
  for (const o of await Promise.all(files.map(one))) {
    if (!o) continue;
    const name = HANDS[o.i].title;
    if (o.err) { console.log(name, 'ОШИБКА', o.err); continue; }
    usd += o.usd;
    const d = diff(HANDS[o.i], o.r), is = Replay.run(o.r).issues;
    console.log((d.length ? 'НЕТ  ' : 'да   ') + name + ': ' + o.s.toFixed(1) + ' с, $' + o.usd.toFixed(5) + ' (вход ' + o.usage.input_tokens + ', выход ' + o.usage.output_tokens + '), сверка: ' + (is.length ? 'замечаний ' + is.length : 'чисто'));
    d.forEach(x => console.log('       ' + x));
  }
  console.log('Всего $' + usd.toFixed(5));
}
main();
