'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const crypto = require('crypto');
const assert = require('assert').strict;

const mode = process.argv[2] || 'test';

if (mode === 'test') {
  process.env.MDA_HEAVY_TEST =
    crypto.randomBytes(12).toString('hex');

  delete process.env.MDA_HEAVY_TOKEN;
  delete process.env.MDA_HEAVY_OWNER;
}

const Heavy = require('../tools/heavy.cjs');

const DIR = path.join(
  os.tmpdir(),
  'MDA_heavy_' + process.env.MDA_HEAVY_TEST
);

const sleep = ms => new Promise(r => setTimeout(r, ms));

function fork(kind, args = [], env = {}) {
  const p = cp.fork(
    __filename,
    [kind, ...args],
    {
      env: {
        ...process.env,
        ...env
      },
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      windowsHide: true
    }
  );

  p.result = new Promise((resolve, reject) => {
    p.once('error', reject);

    p.once('exit', (code, signal) => {
      resolve({ code, signal });
    });
  });

  return p;
}

function message(p, limit = 10000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      clean();
      reject(Error('Не дождались сообщения, PID ' + p.pid));
    }, limit);

    function clean() {
      clearTimeout(timer);
      p.removeListener('message', received);
      p.removeListener('exit', ended);
      p.removeListener('error', failed);
    }

    function received(m) {
      clean();
      resolve(m);
    }

    function ended(code) {
      clean();
      reject(Error('Процесс завершился раньше сообщения: ' + code));
    }

    function failed(e) {
      clean();
      reject(e);
    }

    p.once('message', received);
    p.once('exit', ended);
    p.once('error', failed);
  });
}

async function waitFile(file, limit = 15000) {
  const until = Date.now() + limit;

  while (!fs.existsSync(file)) {
    if (Date.now() >= until) {
      throw Error('Не дождались файла ' + file);
    }

    await sleep(50);
  }
}

function send(m) {
  return new Promise((resolve, reject) => {
    process.send(m, e => {
      if (e) reject(e);
      else resolve();
    });
  });
}

async function candidate() {
  const name = process.argv[3];

  try {
    const lock = await Heavy.acquire(name);

    await send({
      ok: true,
      pid: process.pid,
      name
    });

    await new Promise(resolve => {
      const t = setTimeout(resolve, 12000);

      process.once('message', () => {
        clearTimeout(t);
        resolve();
      });
    });

    await lock.release();
  } catch (e) {
    if (e.code !== 'MDA_HEAVY_BUSY') throw e;

    await send({
      ok: false,
      text: e.message
    });
  }
}

async function orphan() {
  const lock = await Heavy.worker('Оставшийся работник');

  try {
    fs.writeFileSync(
      path.join(DIR, 'работник_жив'),
      String(process.pid)
    );

    const until = Date.now() + 20000;

    while (
      !fs.existsSync(path.join(DIR, 'закончить')) &&
      Date.now() < until
    ) {
      await sleep(50);
    }
  } finally {
    lock.release();

    fs.writeFileSync(
      path.join(DIR, 'работник_закончил'),
      'OK'
    );
  }
}

async function crashedParent() {
  const lock = await Heavy.acquire('Аварийная очередь');

  /*
    Отдельный процесс без IPC с родителем. Обычного работника Windows закрывает вместе
    с упавшим родителем (проверено 29.12.2026), поэтому здесь detached: он переживёт аварию.
  */

  const p = cp.spawn(
    process.execPath,
    [__filename, 'orphan'],
    {
      env: {
        ...process.env,
        ...lock.env()
      },
      stdio: 'ignore',
      detached: process.argv[3] !== 'обычный',
      windowsHide: true
    }
  );

  p.on('error', e => {
    console.error(e);
    process.exit(1);
  });

  await waitFile(path.join(DIR, 'работник_жив'));

  await send({
    ok: true,
    worker: p.pid
  });

  /*
    Имитируем аварию без release.
    Завершается только этот испытательный родитель.
  */

  process.exit(71);
}

async function brokenResult() {
  await Heavy.acquire('Запись неполного результата');

  fs.writeFileSync(
    path.join(DIR, 'результат.json.tmp'),
    '{"готово":'
  );

  /*
    Авария во время записи выдуманного результата.
  */

  process.exit(72);
}

async function race(a, b) {
  const x = fork('candidate', [a]);
  const y = fork('candidate', [b]);

  const [u, v] = await Promise.all([
    message(x),
    message(y)
  ]);

  try {
    assert.equal(
      Number(u.ok) + Number(v.ok),
      1,
      'Ровно один запуск обязан получить замок'
    );

    const winner = u.ok ? u : v;
    const loser = u.ok ? v : u;

    assert.ok(
      loser.text.includes(winner.name),
      'В отказе должно быть имя владельца'
    );

    console.log(
      'ПРОЙДЕНО:',
      a, '/', b,
      '— владелец', winner.name
    );
  } finally {
    if (u.ok && x.connected) x.send('закончить');
    if (v.ok && y.connected) y.send('закончить');

    await Promise.all([x.result, y.result]);
  }
}

async function test() {
  fs.mkdirSync(DIR, { recursive: true });

  console.log('Испытательная папка:', DIR);

  /*
    1. Два запуска очереди одновременно.
  */

  await race('Очередь А', 'Очередь Б');

  /*
    2. Очередь и самостоятельный расчёт.
  */

  await race('Ночная очередь', 'Ручной расчёт');

  /*
    3. Авария владельца при живом работнике.
  */

  const p = fork('crashedParent');
  const ready = await message(p);
  const end = await p.result;

  assert.equal(ready.ok, true);
  assert.equal(end.code, 71);

  try {
    await assert.rejects(
      async () => {
        const lock = await Heavy.acquire('Новая очередь');

        try {
          throw Error('Живой работник не остановил запуск');
        } finally {
          await lock.release();
        }
      },
      e =>
        e.code === 'MDA_HEAVY_BUSY' &&
        e.message.includes('Оставшийся работник') &&
        e.message.includes(String(ready.worker))
    );

    console.log(
      'ПРОЙДЕНО: живой работник блокирует новую очередь'
    );
  } finally {
    fs.writeFileSync(path.join(DIR, 'закончить'), 'OK');
  }

  await waitFile(path.join(DIR, 'работник_закончил'));

  /*
    4. После завершения работника снова можно считать.
  */

  const next = await Heavy.acquire('После восстановления');
  await next.release();

  console.log(
    'ПРОЙДЕНО: после завершения работника замок доступен'
  );

  /*
    4а. Обычный работник умирает вместе с очередью, новый запуск сразу разрешён.
  */

  for (const x of ['работник_жив', 'закончить', 'работник_закончил']) fs.unlinkSync(path.join(DIR, x));

  const p2 = fork('crashedParent', ['обычный']);
  const w2 = await message(p2);
  await p2.result;
  await sleep(500);
  assert.throws(() => process.kill(w2.worker, 0));

  const after = await Heavy.acquire('После аварии с обычным работником');
  await after.release();

  console.log('ПРОЙДЕНО: обычный работник закрыт вместе с очередью, замок свободен');

  /*
    5. Авария при записи результата.
  */

  const f = path.join(DIR, 'результат.json');
  const tmp = f + '.tmp';

  const broken = fork('brokenResult');
  const r = await broken.result;

  assert.equal(r.code, 72);
  assert.equal(fs.existsSync(tmp), true);
  assert.equal(fs.existsSync(f), false);

  /*
    Замок освобождён системой.
    Неполный файл не признаётся результатом.
  */

  const recovered = await Heavy.acquire('Повторный расчёт');

  try {
    fs.writeFileSync(
      tmp,
      JSON.stringify({
        готово: true,
        строк: 123
      })
    );

    fs.renameSync(tmp, f);

    const data = JSON.parse(fs.readFileSync(f, 'utf8'));

    assert.equal(data.готово, true);
    assert.equal(data.строк, 123);
  } finally {
    await recovered.release();
  }

  console.log(
    'ПРОЙДЕНО: неполный файл и восстановление результата'
  );

  /*
    6. Старое разрешение не должно действовать
    при следующем владельце.
  */

  const old = await Heavy.acquire('Старая очередь');
  const oldEnv = old.env();

  await old.release();

  const current = await Heavy.acquire('Другая очередь');

  try {
    const savedToken = process.env.MDA_HEAVY_TOKEN;
    const savedOwner = process.env.MDA_HEAVY_OWNER;

    Object.assign(process.env, oldEnv);

    try {
      await assert.rejects(
        Heavy.worker('Запоздалый работник'),
        e => e.code === 'MDA_HEAVY_BUSY'
      );
    } finally {
      if (savedToken === undefined) {
        delete process.env.MDA_HEAVY_TOKEN;
      } else {
        process.env.MDA_HEAVY_TOKEN = savedToken;
      }

      if (savedOwner === undefined) {
        delete process.env.MDA_HEAVY_OWNER;
      } else {
        process.env.MDA_HEAVY_OWNER = savedOwner;
      }
    }
  } finally {
    await current.release();
  }

  console.log(
    'ПРОЙДЕНО: старое разрешение отклонено'
  );

  console.log('ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');
}

async function main() {
  if (mode === 'candidate') return candidate();
  if (mode === 'orphan') return orphan();
  if (mode === 'crashedParent') return crashedParent();
  if (mode === 'brokenResult') return brokenResult();
  if (mode === 'test') return test();

  throw Error('Неизвестный режим ' + mode);
}

main().catch(e => {
  console.error('ОШИБКА ПРОВЕРКИ:', e.stack);
  process.exitCode = 1;
});
