'use strict';
/* ЧЕСТНЫЙ НАБОР (29.12.2026, согласовано с Codex): новые раздачи с открытыми картами из турниров с меткой 7. Новые сети их не учили (known_rows.cjs, метка 1), рабочая модель новых файлов не видела вовсе. Закрытые экзамены А / Б / В здесь не читаются.
   Прежняя проверка (TSET в calib_run.cjs) была несправедлива к новым сетям: 13 871 из 15 408 решений рабочая модель видела при обучении (номер раздачи не на 7).
   load(поток, потоков) → [{o: порядок, z: номер, b: запись, g: группа}], порядок случайный и всегда один и тот же; раздачи, которые есть и в старых файлах, убраны. type(группа) → функция типа игрока; room(группа) → поправка на рум для рабочей модели; key(r) → [турнир, половина, игрок] */
const fs = require('fs'), KR = require('./known_rows.cjs'), HR = require('../../lib/handrec.js'), GR = ['общая', 'winamax', 'скрытые'], OLD = KR.SP + '../пост2/честный_повторы.json';
const isFair = (r) => (KR.hash(r.tour + '/' + r.room) >>> 4) % 10 === 7, id = (r) => r.room + ':' + r.tour + ':' + r.id;
function dups() { if (fs.existsSync(OLD)) return new Set(JSON.parse(fs.readFileSync(OLD, 'utf8'))); const S = new Set(), D = []; for (const g of GR) KR.each(KR.SP + 'нов_' + g + '_учить.rec', r => { if (isFair(r)) S.add(id(r)); }); for (let f = 0; f < 8; f++) KR.each(KR.SP + 'known_' + f + '.rec', r => { if (S.has(id(r))) D.push(id(r)); }); fs.writeFileSync(OLD, JSON.stringify(D)); return new Set(D); }
function load(w, NW) { const X = dups(), J = []; let z = 0; GR.forEach((g, gi) => { const B = fs.readFileSync(KR.SP + 'нов_' + g + '_учить.rec'); let i = 0; while (i < B.length) { const l = B.readUInt16LE(i), o = i + 2; i = o + l; const r = HR.dec(B, x => x, o); if (!isFair(r) || !r.A.some(a => a[0] > 0 && a[1] === r.hero) || X.has(id(r))) continue; z++; if (z % NW === w) J.push({ o: Math.imul(z, 2654435761) >>> 0, z, b: Buffer.from(B.subarray(o - 2, i)), g }); } }); return J.sort((a, b) => a.o - b.o); }
let T = null; const type = (g) => g === 'общая' ? (T || (process.env.TYP = 'старые', T = KR.types()), (n) => T[n]) : () => -1;
let W = null; const room = (g) => { if (g !== 'winamax' || process.env.NETH) return null; if (!W) W = JSON.parse(fs.readFileSync(KR.D + 'rec/пост2/винамакс.json', 'utf8')).C; return W; };
const key = (g, r) => { const t = KR.hash(r.tour + '/' + r.room) >>> 0; return [t, KR.hash(KR.pk(g, r)) >>> 0]; };
module.exports = { load, type, room, key, dups, GR, half: (t) => (t >>> 3) & 1 };
if (require.main === module) console.log('повторов со старыми файлами', dups().size, 'раздач в наборе', load(0, 1).length);
