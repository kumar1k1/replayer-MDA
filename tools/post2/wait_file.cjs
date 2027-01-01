'use strict';
/* ждёт, пока соседний расчёт допишет свой итог (последняя строка «… с») : node tools/post2/wait_file.cjs <путь внутри pipeline/rec> */
const fs = require('fs'), path = require('path'), f = path.join(__dirname, '../../pipeline/rec', process.argv[2]), go = () => { if (fs.existsSync(f) && /\d+ с\s*$/.test(fs.readFileSync(f, 'utf8'))) return; setTimeout(go, 5000); }; go();
