'use strict';
/* построчное чтение большого файла без загрузки целиком */
const fs = require('fs'); module.exports = (f, cb) => { const fd = fs.openSync(f, 'r'), B = Buffer.allocUnsafe(8 << 20); let rest = Buffer.alloc(0), n; while ((n = fs.readSync(fd, B, 0, B.length, null)) > 0) { let b = Buffer.concat([rest, B.subarray(0, n)]), p = 0, q; while ((q = b.indexOf(10, p)) >= 0) { cb(b.toString('utf8', p, q)); p = q + 1; } rest = Buffer.from(b.subarray(p)); } if (rest.length) cb(rest.toString('utf8')); fs.closeSync(fd); };
