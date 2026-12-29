'use strict';
/* Запуск тяжёлой программы под общим замком (tools/heavy.cjs): node tools/heavy_run.cjs [--max-old-space-size=…] <файл> [аргументы]
   Из очереди — как её работник, вручную — сам берёт замок; занят — выходит с кодом 23 и говорит, кто считает */
const cp = require('child_process'), path = require('path'), H = require('./heavy.cjs'), A = process.argv.slice(2), nm = path.basename(A.find(x => x[0] !== '-') || '');
if (!nm) { console.log('нужен файл программы'); process.exit(1); }
H.run(nm, (lock) => new Promise((ok) => { const p = cp.spawn(process.execPath, A, { stdio: 'inherit', env: { ...process.env, ...lock.env() } }); p.on('error', e => { console.error('ОШИБКА', e.message); process.exitCode = 1; ok(); }); p.on('close', c => { process.exitCode = c == null ? 1 : c; ok(); }); })).catch(H.fail);
