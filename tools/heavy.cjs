'use strict';

/*
  Написал Codex, прочитал и проверил Claude 29.12.2026: node tests/test_heavy.cjs
  Общая блокировка тяжёлых расчётов replayer-MDA.
  Windows, Node.js, без сторонних библиотек.

  Владелец: await Heavy.acquire('название')
  Работник: await Heavy.worker('название')
  Окружение работника: lock.env()
  Освобождение: await lock.release()
*/

const fs = require('fs');
const path = require('path');
const net = require('net');
const crypto = require('crypto');

const TEST = process.env.MDA_HEAVY_TEST || '';

if (TEST && !/^[a-zA-Z0-9_-]{8,64}$/.test(TEST)) {
  throw Error('Неверное имя испытательного замка');
}

const PIPE = '\\\\.\\pipe\\replayer_MDA_heavy_v1' +
  (TEST ? '_test_' + TEST : '');

const DIR = TEST
  ? path.join(require('os').tmpdir(), 'MDA_heavy_' + TEST)
  : path.join(__dirname, '../pipeline/rec/пост2/работники');

const random = () => crypto.randomBytes(24).toString('hex');

function error(message) {
  const e = new Error(message);
  e.code = 'MDA_HEAVY_BUSY';
  return e;
}

function removeOwn(file) {
  try {
    fs.unlinkSync(file);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

function alive(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 0) {
    throw Error('Неверный номер процесса');
  }

  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    if (e.code === 'ESRCH') return false;

    /*
      Если Windows не разрешила проверить процесс,
      считать его завершённым небезопасно.
    */

    if (e.code === 'EPERM' || e.code === 'EACCES') {
      return true;
    }

    throw e;
  }
}

function registrations() {
  fs.mkdirSync(DIR, { recursive: true });

  const list = [];

  for (const name of fs.readdirSync(DIR)) {
    if (!/^worker_\d+_[a-f0-9]+\.json$/.test(name)) {
      continue;
    }

    const file = path.join(DIR, name);
    let r;

    try {
      r = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code === 'ENOENT') continue;

      throw Error(
        'Не удалось проверить регистрацию работника ' +
        name + ': ' + e.message
      );
    }

    if (
      !Number.isSafeInteger(r.pid) ||
      r.pid <= 0 ||
      typeof r.name !== 'string'
    ) {
      throw Error('Повреждена регистрация ' + name);
    }

    if (alive(r.pid)) {
      list.push(r);
    } else {
      removeOwn(file);
    }
  }

  return list;
}

function ask(message, timeout = 2500) {
  return new Promise((resolve, reject) => {
    const s = net.createConnection(PIPE);
    let buf = '';
    let finished = false;

    function finish(e, value) {
      if (finished) return;
      finished = true;
      s.destroy();

      if (e) reject(e);
      else resolve(value);
    }

    s.setEncoding('utf8');
    s.setTimeout(timeout);

    s.once('connect', () => {
      s.write(JSON.stringify(message) + '\n');
    });

    s.on('data', chunk => {
      buf += chunk;

      if (buf.length > 8192) {
        return finish(Error('Слишком длинный ответ замка'));
      }

      const i = buf.indexOf('\n');
      if (i < 0) return;

      try {
        finish(null, JSON.parse(buf.slice(0, i)));
      } catch (e) {
        finish(e);
      }
    });

    s.once('timeout', () => {
      finish(Error('Владелец замка не ответил'));
    });

    s.once('error', e => finish(e));

    s.once('close', () => {
      if (!finished) {
        finish(Error('Канал закрыт без ответа'));
      }
    });
  });
}

async function acquire(name) {
  if (typeof name !== 'string' || !name.trim()) {
    throw Error('Нужно название расчёта');
  }

  fs.mkdirSync(DIR, { recursive: true });

  const token = random();

  const owner = {
    name: name.slice(0, 200),
    pid: process.pid,
    started: new Date().toISOString()
  };

  let ready = false;
  let released = false;
  let closing = null;

  const sockets = new Set();

  const server = net.createServer(s => {
    sockets.add(s);

    s.once('close', () => sockets.delete(s));
    s.on('error', () => s.destroy());
    s.setTimeout(3000, () => s.destroy());
    s.setEncoding('utf8');

    let buf = '';
    let answered = false;

    s.on('data', chunk => {
      if (answered) return;

      buf += chunk;

      if (buf.length > 8192) {
        s.destroy();
        return;
      }

      const i = buf.indexOf('\n');
      if (i < 0) return;

      answered = true;

      let q;

      try {
        q = JSON.parse(buf.slice(0, i));
      } catch (e) {
        s.destroy();
        return;
      }

      const answer = { ...owner, ready };

      if (q && q.op === 'worker') {
        answer.allowed = Boolean(
          ready &&
          !released &&
          q.token === token &&
          Number.isSafeInteger(q.pid) &&
          q.pid > 0
        );
      }

      s.end(JSON.stringify(answer) + '\n');
    });
  });

  function release() {
    if (closing) return closing;

    ready = false;
    released = true;

    closing = new Promise((resolve, reject) => {
      for (const s of sockets) s.destroy();

      if (!server.listening) {
        resolve();
        return;
      }

      server.close(e => {
        if (e) reject(e);
        else resolve();
      });
    });

    return closing;
  }

  try {
    await new Promise((resolve, reject) => {
      function failed(e) {
        server.removeListener('listening', opened);
        reject(e);
      }

      function opened() {
        server.removeListener('error', failed);
        resolve();
      }

      server.once('error', failed);
      server.once('listening', opened);

      server.listen({
        path: PIPE,
        exclusive: true
      });
    });
  } catch (e) {
    if (
      e.code !== 'EADDRINUSE' &&
      e.code !== 'EACCES' &&
      e.code !== 'EPERM'
    ) {
      throw e;
    }

    let who;

    try {
      who = await ask({ op: 'info' });
    } catch (infoError) {
      throw error(
        'Тяжёлый расчёт не начат. Общий замок занят ' +
        'или недоступен. Узнать владельца не удалось: ' +
        infoError.message
      );
    }

    throw error(
      'Уже работает «' + who.name + '», PID ' +
      who.pid + ', начало ' + who.started +
      '. Второй тяжёлый расчёт не запущен.'
    );
  }

  /*
    Не продолжать работу при неожиданной потере канала.
    Нештатная ошибка должна быть видна в журнале.
  */

  server.on('error', e => {
    console.error('ОШИБКА общего замка:', e);
    process.exit(1);
  });

  try {
    const old = registrations();

    if (old.length) {
      throw error(
        'Остались живые работники прежнего запуска: ' +
        old.map(r => '«' + r.name + '», PID ' + r.pid)
          .join(', ') +
        '. Новый расчёт не начат. Ничего не остановлено.'
      );
    }

    ready = true;

    return {
      owner,

      env() {
        if (!ready || released) {
          throw Error('Общий замок уже закрыт');
        }

        return {
          MDA_HEAVY_TOKEN: token,
          MDA_HEAVY_OWNER: String(owner.pid),
          MDA_HEAVY_TEST: TEST
        };
      },

      release
    };
  } catch (e) {
    await release();
    throw e;
  }
}

async function worker(name) {
  const token = process.env.MDA_HEAVY_TOKEN;
  const ownerPID = Number(process.env.MDA_HEAVY_OWNER);

  if (
    !token ||
    !/^[a-f0-9]{48}$/.test(token) ||
    !Number.isSafeInteger(ownerPID) ||
    ownerPID <= 0
  ) {
    throw error(
      'Работник не получил разрешение действующей очереди'
    );
  }

  fs.mkdirSync(DIR, { recursive: true });

  const id = random();

  const file = path.join(
    DIR,
    'worker_' + process.pid + '_' + id + '.json'
  );

  const tmp = file + '.tmp';

  const record = {
    name: String(name).slice(0, 200),
    pid: process.pid,
    owner: ownerPID,
    started: new Date().toISOString()
  };

  /*
    Сначала регистрация, затем разрешение.
    До получения разрешения тяжёлую работу не начинать.
  */

  try {
    fs.writeFileSync(tmp, JSON.stringify(record), {
      flag: 'wx',
      encoding: 'utf8'
    });

    fs.renameSync(tmp, file);
  } catch (e) {
    removeOwn(tmp);
    throw e;
  }

  let released = false;

  function release() {
    if (released) return;
    removeOwn(file);
    released = true;
    process.removeListener('exit', onExit);
  }

  function onExit() {
    try {
      release();
    } catch (e) {
      console.error(
        'Не удалена регистрация работника:', e.message
      );
    }
  }

  process.once('exit', onExit);

  try {
    const a = await ask({
      op: 'worker',
      token,
      pid: process.pid
    });

    if (!a.allowed || a.pid !== ownerPID) {
      throw error(
        'Очередь уже завершилась или сменилась. ' +
        'Работник не запущен.'
      );
    }

    return {
      release,

      env() {
        if (released) {
          throw Error('Работник уже завершён');
        }

        return {
          MDA_HEAVY_TOKEN: token,
          MDA_HEAVY_OWNER: String(ownerPID),
          MDA_HEAVY_TEST: TEST
        };
      }
    };
  } catch (e) {
    release();
    throw e;
  }
}

async function enter(name) {
  if (
    process.env.MDA_HEAVY_TOKEN ||
    process.env.MDA_HEAVY_OWNER
  ) {
    return worker(name);
  }

  return acquire(name);
}

async function run(name, fn) {
  const lock = await enter(name);

  try {
    return await fn(lock);
  } finally {
    await lock.release();
  }
}

function fail(e) {
  console.error(
    e.code === 'MDA_HEAVY_BUSY'
      ? e.message
      : e.stack || e.message
  );

  process.exitCode = e.code === 'MDA_HEAVY_BUSY' ? 23 : 1;
}

module.exports = {
  acquire,
  worker,
  enter,
  run,
  fail
};
