'use strict';
/* Главная программа: принимает подключение друга по IP-адресу и паролю.
   Отдаёт папку раздач тем же простым способом, каким работает sync.cjs (PROPFIND / GET / PUT / DELETE / MKCOL,
   вход — логин razbor и пароль). Друг кладёт сюда свои файлы и забирает наши; наша опись people/<мой id>.files.json
   собирается на лету. Чужие (мои) файлы друг менять и удалять не может. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { Sync } = require('./sync.cjs');

const readJson = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
const fileRel = r => /^(hands\/[\w-]+\/([\w.-]+|(notes|seen|att|voice)\/[\w.-]+)|people\/[\w-]+\.json|people\/[\w-]+\.files\.json)$/.test(r);
const dirRel = r => r === '' || /^(people|hands|hands\/[\w-]+|hands\/[\w-]+\/(notes|seen|att|voice))$/.test(r);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

class Hub {
  /* o: { root, me, port, pass, onStatus(st), onChanged(), onPeer(кто), onRead(картинка) → { replay } | { error } } */
  constructor(o) { Object.assign(this, o); this.fails = 0; this.last = 0; }

  /* кому принадлежит файл (как в sync.cjs scanMine) */
  ownerOf(rel) {
    let m;
    if ((m = /^people\/([\w-]+)(\.files)?\.json$/.exec(rel))) return m[1];
    if ((m = /^hands\/[\w-]+\/(notes|seen)\/([\w-]+)\.json$/.exec(rel))) return m[2];
    const d = rel.split('/').slice(0, 2).join('/');
    if ((m = /^hands\/[\w-]+\/(att|voice)\/([\w.-]+)$/.exec(rel))) {
      const dir = path.join(this.root, d, m[1]);
      const meta = m[2].endsWith('.json') ? readJson(path.join(dir, m[2]))
        : (() => { for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) { const x = readJson(path.join(dir, f)); if (x && x.file === m[2]) return x; } return null; })();
      return meta ? meta.author : null;
    }
    const h = readJson(path.join(this.root, d, 'hand.json'));   // hand.json и скрин раздачи
    return h ? h.author : null;
  }
  myManifest() {
    const s = new Sync({ root: this.root, me: this.me, login: '', pass: '', folder: '' });
    return Buffer.from(JSON.stringify({ author: this.me, files: s.scanMine(), updated: Date.now() }));
  }
  status(s) { this.st = s; this.onStatus && this.onStatus(s); }

  handle(req, res) {
    const auth = req.headers.authorization || '';
    const want = 'Basic ' + Buffer.from('razbor:' + this.pass).toString('base64');
    if (auth !== want) {
      this.fails++;
      return setTimeout(() => { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="razbor"' }); res.end(); }, Math.min(3000, 300 * this.fails));
    }
    this.fails = 0;
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/'); }
    catch { res.writeHead(400); return res.end(); }
    /* кто пришёл: новая версия называет себя сама, у старой видно по его файлам */
    const who = req.headers['x-razbor-id'] || (req.method === 'PUT' && /^people\/([\w-]+?)(\.files)?\.json$/.exec(rel) || [])[1] || '';
    res.setHeader('X-Razbor-Id', this.me);
    this.onPeer && this.onPeer(/^[\w-]{1,64}$/.test(who) ? who : '');
    const p = path.join(this.root, ...rel.split('/'));
    const mine = rel === `people/${this.me}.files.json`;
    const done = (code, body, h) => { res.writeHead(code, h); res.end(body); };
    this.last = Date.now();
    this.status({ state: 'ok', at: this.last });

    if (req.method === 'POST' && rel === 'read-shot') {   // друг просит прочитать скриншот нашим ключом: ключ отсюда не уходит
      const chunks = []; let size = 0;
      req.on('data', c => { size += c.length; if (size > 20e6) req.destroy(); else chunks.push(c); });
      req.on('end', async () => {
        const a = this.onRead ? await this.onRead(Buffer.concat(chunks)).catch(() => null) : null;
        done(200, JSON.stringify(a || { error: 'Главная программа не смогла прочитать скриншот' }), { 'Content-Type': 'application/json; charset=utf-8' });
      });
      return;
    }
    if (req.method === 'PROPFIND') {
      if (!dirRel(rel)) return done(404);
      if (rel !== '' && !fs.existsSync(p)) return done(404);
      const items = [];
      for (const f of (() => { try { return fs.readdirSync(p); } catch { return []; } })()) {
        if (f.startsWith('.') || /\.tmp\d+$/.test(f)) continue;
        let st; try { st = fs.statSync(path.join(p, f)); } catch { continue; }
        if (rel === 'people' && f === `${this.me}.files.json`) continue;
        items.push({ name: f, dir: st.isDirectory(), etag: st.size + '-' + Math.round(st.mtimeMs) });
      }
      if (rel === 'people') {   // наша опись — по содержимому
        const buf = this.myManifest(), j = JSON.parse(buf);
        items.push({ name: `${this.me}.files.json`, dir: false, etag: require('crypto').createHash('md5').update(JSON.stringify(j.files)).digest('hex') });
      }
      const one = (href, it) => `<d:response><d:href>${esc(href)}</d:href><d:propstat><d:prop><d:resourcetype>${it.dir ? '<d:collection/>' : ''}</d:resourcetype><d:getetag>${it.etag || ''}</d:getetag></d:prop></d:propstat></d:response>`;
      const base = '/' + (rel ? rel.split('/').map(encodeURIComponent).join('/') + '/' : '');
      const xml = '<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:">' + one(base, { dir: true })
        + items.map(it => one(base + encodeURIComponent(it.name) + (it.dir ? '/' : ''), it)).join('') + '</d:multistatus>';
      return done(207, xml, { 'Content-Type': 'application/xml; charset=utf-8' });
    }
    if (req.method === 'MKCOL') {
      if (!dirRel(rel)) return done(403);
      if (fs.existsSync(p)) return done(405);
      fs.mkdirSync(p, { recursive: true }); return done(201);
    }
    if (req.method === 'GET') {
      if (mine) return done(200, this.myManifest());
      if (!fileRel(rel)) return done(404);
      fs.readFile(p, (e, b) => e ? done(404) : done(200, b, { 'Content-Type': 'application/octet-stream' }));
      return;
    }
    if (req.method === 'PUT' || req.method === 'DELETE') {
      if (!fileRel(rel) || mine || this.ownerOf(rel) === this.me) return done(403);   // моё друг не трогает
      if (req.method === 'DELETE') {
        try { fs.unlinkSync(p); } catch {}
        this.changed(); return done(204);
      }
      const chunks = []; let size = 0;
      req.on('data', c => { size += c.length; if (size > 60e6) req.destroy(); else chunks.push(c); });
      req.on('end', () => {
        try {
          fs.mkdirSync(path.dirname(p), { recursive: true });
          const t = p + '.tmp' + process.pid; fs.writeFileSync(t, Buffer.concat(chunks)); fs.renameSync(t, p);
          if (!/\.files\.json$/.test(rel)) this.changed();
          done(201);
        } catch { done(500); }
      });
      return;
    }
    done(405);
  }
  changed() { clearTimeout(this.chT); this.chT = setTimeout(() => this.onChanged && this.onChanged(), 600); }

  start() {
    return new Promise(res => {
      this.server = http.createServer((q, r) => { try { this.handle(q, r); } catch { try { r.writeHead(500); r.end(); } catch {} } });
      this.server.on('error', e => { this.status({ state: 'err', msg: e.code === 'EADDRINUSE' ? 'Порт ' + this.port + ' занят — выберите другой' : e.message }); res(false); });
      this.server.listen(this.port, '0.0.0.0', () => { this.status({ state: 'host', at: 0 }); res(true); });
    });
  }
  stop() { try { this.server?.close(); } catch {} }
}

/* адреса этого компьютера в домашней сети */
function localIps() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || [])
    if (a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address)) out.push(a.address);
  return out;
}

module.exports = { Hub, localIps };
