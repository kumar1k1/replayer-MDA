'use strict';
/* ЗАКРЫТЫЕ ЧАСТИ ВТОРОЙ ЗАГРУЗКИ (pipeline/rec_new2, 01.01.2027; доли согласованы с Codex 29.12.2026 до загрузки). Единственное место, где решается, куда идёт раздача.
   part(корзина): 'b' учить (60%), 'k' калибровка (15%), 'y' закрытый экзамен 2 (15%), 'x' закрытый экзамен 1 (10%).
   of(группа, буква файла, раздача) → 'учить' | 'калибровка' | 'экзамен1' | 'экзамен2' | 'новый игрок' (люди, чьих карт раньше не видели; 15% отложены) | 'нет' (экзаменный турнир уже был в базе; или за столом в обучении сидит отложенный, а карты не его).
   Списки — pipeline/rec_new2/экзамены.json, собирает pipeline/sd_exam2.cjs один раз, отпечаток — lib/exam2.lock. open(ключ) — читать экзаменные файлы только так: без ключа ошибка */
const fs = require('fs'), path = require('path'), N = path.join(__dirname, '../pipeline/rec_new2'), F = path.join(N, 'экзамены.json'), GR = ['общая', 'winamax', 'скрытые'];
let E = null; const load = () => { if (E) return E; const s = fs.readFileSync(F, 'utf8'), h = require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 16); if (fs.readFileSync(path.join(__dirname, 'exam2.lock'), 'utf8').trim() !== h) throw Error('списки второго экзамена изменены: ' + h); const j = JSON.parse(s); E = { old: new Set(j.совпавшие), P: Object.fromEntries(GR.map(g => [g, new Set(j.игроки[g])])) }; return E; };
const part = (b) => b < 307 ? 'b' : b < 384 ? 'k' : b < 461 ? 'y' : 'x';
function of(g, c, r) { const e = load(), t = r.room + ':' + r.tour; if (c === 'x' || c === 'y') return e.old.has(t) ? 'нет' : c === 'x' ? 'экзамен1' : 'экзамен2'; for (const p of r.P) if (e.P[g].has(p.nm)) return r.hero >= 0 && e.P[g].has(r.P[r.hero].nm) ? 'новый игрок' : 'нет'; return c === 'k' ? 'калибровка' : 'учить'; }
/* файлы для чтения; экзаменные — только с ключом EXAM2=1 или EXAM2=2 в окружении */
function files(g, letters) { for (const c of letters) { const k = c === 'x' ? '1' : c === 'y' ? '2' : ''; if (k && process.env.EXAM2 !== k) throw Error('закрытый экзамен ' + k + ' без ключа не открывается'); } return fs.readdirSync(path.join(N, g)).filter(f => /^[bkyx]\d+\.(rec|dop)$/.test(f) && letters.includes(f[0])).map(f => path.join(N, g, f)); }
module.exports = { GR, part, of, files, load, N };
