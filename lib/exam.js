'use strict';
/* ЗАКРЫТЫЕ ЭКЗАМЕНЫ НОВЫХ РАЗДАЧ (29.12.2026, согласовано с Codex до обучения). Единственное место, где решается, что раздача — экзамен.
   of(группа, экзаменационный ли файл x*, раздача) → 'А' новый турнир | 'Б' новый игрок | 'В' декабрь 2026 | 'нет' не брать никуда | '' можно учить.
   Группы не пересекаются: сначала А, потом Б, потом В. main(раздача) — то же для основной базы pipeline/rec (там экзаменов нет, есть только «нельзя учить»).
   Списки — pipeline/rec_new/экзамены.json, собирает pipeline/sd_exam.cjs один раз; менять нельзя, отпечаток — ЗАМОК */
const fs = require('fs'), path = require('path'), F = path.join(__dirname, '../pipeline/rec_new/экзамены.json'), DEC = Date.UTC(2026, 11, 1) / 1000, GR = ['общая', 'winamax', 'скрытые'];
let E = null;
const load = () => { if (E) return E; const s = fs.readFileSync(F, 'utf8'), h = require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 16), z = path.join(__dirname, 'exam.lock'); if (fs.existsSync(z) && fs.readFileSync(z, 'utf8').trim() !== h) throw Error('списки экзаменов изменены: ' + h); const j = JSON.parse(s); E = { old: new Set(j.старые), late: new Set(j.декабрь), P: Object.fromEntries(GR.map(g => [g, new Set(j.игроки[g])])) }; return E; };
const seat = (S, r) => { for (const p of r.P) if (S.has(p.nm)) return true; return false; };
module.exports = { DEC, GR, load,
  of(g, x, r) { const e = load(), t = r.room + ':' + r.tour; if (x) return e.old.has(t) ? 'нет' : 'А'; if (seat(e.P[g], r)) return r.hero >= 0 && e.P[g].has(r.P[r.hero].nm) ? 'Б' : 'нет'; if (r.ts >= DEC) return e.late.has(t) ? 'В' : 'нет'; return ''; },
  main(b, r) { const e = load(); return b >= 461 || r.ts >= DEC || seat(e.P['общая'], r) ? 'нет' : ''; } };
