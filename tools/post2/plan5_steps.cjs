'use strict';
/* Шаги очереди plan5.cjs. fn: null — программа ещё пишется, окно ждёт. est — минуты */
module.exports = ({ run, say, P, TEST, fs }) => { const T = 'tools/post2/', q = (a, b) => TEST ? a : b, N = P + (TEST ? 'модель6п/' : 'модель6/'), env = { NETDIR: N, PDIR: N, HFIX: '1' };
  const wipe = () => { for (const f of fs.readdirSync(N)) if (/^h_\d+\.bin$/.test(f)) fs.unlinkSync(N + f); };
  const HD = P + (TEST ? 'охотник_проба/x/' : 'охотник/'), HE = { HDIR: HD };
  return [
    { id: 'баунти', p: '3. Стадия и баунти', nm: 'Цена баунти по всей базе', est: 14, fn: async () => { await run(T + 'bounty_fit.cjs', [q(8, 512), 8]); await run(T + 'bounty_page.cjs'); } },
    { id: 'рука', p: '6. Все комбинации', nm: 'Переобучение: модель верно видит фулл-хаусы и руки, которые играют стол', est: 20, fn: async () => { fs.mkdirSync(N, { recursive: true }); for (const f of fs.readdirSync(P)) if (/\.json$/.test(f) && !/^(бб_жизнь|овербеты|битва|экспл|калибр_до|коллы_до|клетки_до|раннаут)/.test(f) || f === 'net_f.bin' || f === 'обученная.bin') fs.copyFileSync(P + f, N + f); await run(T + 'rows.cjs', [440], { ...env, ONLYH: '1' }, 3000); await run(T + 'net.cjs', ['h', q(1, 16), 8], env, 9000); wipe(); } },
    { id: 'рука_экзамен', p: '6. Все комбинации', nm: 'Экзамен: новая модель против прежней на чужих раздачах', est: 4, need: ['рука'], fn: async () => { await run(T + 'hand_exam.cjs', [N]); } },
    { id: 'привычки', p: '1. Отклонения каждого соперника', nm: 'Чем он ставит, какой размер выдаёт силу, где сдаётся', est: 40, fn: async () => { await run(T + 'tells.cjs', [q(8, 512), 8], q({ SAVE: '' }, {}), 6000); } },
    { id: 'чек3б', p: '4. Сила после чека в 3-бет банках', nm: 'С чем на деле чекают, поправка по базе', est: 6, need: ['рука'], fn: async () => { await run(T + 'check_kind.cjs', [q(15, 280), 8], env); } },
    { id: 'рейзы', p: '5. Рейзы', nm: 'Где расчёт рейза ошибается: сбросы, ответ, вскрытие', est: 7, fn: async () => { await run(T + 'raise_where.cjs', [q(30, 360), 8]); } },
    { id: 'рейз_поправка', p: '5. Рейзы', nm: 'Поправка: кто ставил крупно, на рейз сбрасывает реже', est: 6, need: ['рука'], fn: async () => { await run(T + 'raise_fit.cjs', [q(20, 300), 8], env); } },
    { id: 'стадия', p: '3. Стадия и баунти', nm: 'Как баунти и стадия меняют игру соперников', est: 15, fn: async () => { await run(T + 'stage_fit.cjs', [q(8, 120), 8]); } },
    { id: 'преф_баунти', p: '3. Стадия и баунти', nm: 'Игра соперников до флопа с новой ценой баунти, экзамен', est: 25, fn: async () => { const e = { BNT: '2', PREF: 'преф2', NW: '8' }, F = P + (TEST ? 'преф2_проба.bin' : 'преф2.bin'); await run(T + 'pre_model.cjs', [], e, 6000); await run(T + 'pre_model.cjs', ['руки', F, q(7, 100)], {}, 6000); for (const x of [P + 'преф.bin', F]) await run(T + 'pre_check.cjs', [x, q(1, 2)]); } },
    { id: 'дырки', p: '7. Карта дырок регов', nm: 'Вся база: где реги ошибаются и на каких досках', est: 45, fn: async () => { await run(T + 'leaks.cjs', [q(8, 512), 8], { LG: q(22, 26) }, 9000); } },
    { id: 'охотник_ходы', p: '2. Бот-охотник', nm: 'Запись ходов настоящей модели, чтобы бот мог тренироваться против неё', est: 60, fn: async () => { await run(T + 'hunter_clone.cjs', ['запись', q(.3, 60), 8], HE, 9000); } },
    { id: 'охотник_копия', p: '2. Бот-охотник', nm: 'Быстрая копия модели', est: 4, need: ['охотник_ходы'], fn: async () => { await run(T + 'hunter_clone.cjs', ['учить'], HE, 4000); } },
    { id: 'охотник', p: '2. Бот-охотник', nm: 'Бот учится обыгрывать модель и сдаёт экзамен', est: 60, need: ['охотник_копия'], fn: async () => { await run(T + 'hunter.cjs', [q(1, 6), q(3000, 60000), q(1000, 60000), 8], { ...HE, MODEL: HD + 'копия.bin' }, 4000); } },
    { id: 'охотник_проверка', p: '2. Бот-охотник', nm: 'Бот против настоящей модели: дыра настоящая или только в копии', est: 30, need: ['охотник'], fn: async () => { await run(T + 'hunter_clone.cjs', ['проверка', q(.5, 30), 8], { ...HE, MODEL: HD + 'копия.bin' }, 4000); } }];
};
