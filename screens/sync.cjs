'use strict';
/* Синхронизация папки раздач с Яндекс.Диском по WebDAV (https://webdav.yandex.ru), без программы Яндекс.Диска.
   Вход — логин Яндекса и пароль приложения («Файлы WebDAV» в Яндекс ID).

   Каждый файл в папке принадлежит одному человеку (раздача и её скрин — автору раздачи, notes/<a>, seen/<a>,
   att/<id> — тому, кто их оставил, people/<a>.json — самому человеку). Каждый выкладывает только свои файлы
   и опись people/<a>.files.json — { author, files: { путь: версия } }. Чужие файлы берутся по чужим описям:
   нет в описи — файл удалён у автора, удаляем и у себя. Поэтому правки двух людей не сталкиваются.
   Локальное состояние — <папка>/.sync/state.json (не выкладывается). */
const fs = require('fs'), path = require('path');

const ver = st => st.size + ':' + Math.round(st.mtimeMs);   // размер:время изменения (мс)
const ls = d => { try { return fs.readdirSync(d); } catch { return []; } };
function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }
function writeAtomic(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const t = p + '.tmp' + process.pid;
  fs.writeFileSync(t, data); fs.renameSync(t, p);
}
const safeRel = r => typeof r === 'string' && /^(hands\/[\w-]+\/([\w.-]+|(notes|seen|att|voice|ranges)\/[\w.-]+)|people\/[\w-]+\.json)$/.test(r);

class Sync {
  /* o: { root, me, url, login, pass, folder, onStatus(st), onPulled() } */
  constructor(o) {
    Object.assign(this, o);
    this.url = (o.url || 'https://webdav.yandex.ru').replace(/\/$/, '');
    this.auth = 'Basic ' + Buffer.from(o.login + ':' + o.pass).toString('base64');
    this.stFile = path.join(o.root, '.sync', 'state.json');
    this.st = readJson(this.stFile) || {};
    if (this.st.target !== this.target()) this.st = { target: this.target() };   // другой диск/папка — заново
    this.st.uploaded ||= {}; this.st.downloaded ||= {}; this.st.etag ||= {};
    /* новая версия понимает новые виды файлов (2 — диапазоны): списки людей пересмотреть, прошлая версия такие файлы пропускала */
    if (this.st.v !== 2) { this.st.etag = {}; this.st.v = 2; }
    this.dirs = new Set();
    this.busy = null; this.again = false; this.stopped = false;
  }
  target() { return this.url + '|' + this.login + '|' + this.folder; }
  save() { writeAtomic(this.stFile, JSON.stringify(this.st)); }
  status(s) { this.last = s; this.onStatus && this.onStatus(s); }

  /* ---------- WebDAV ---------- */
  href(rel) {
    const parts = [...this.folder.split(/[\\/]+/), ...(rel ? rel.split('/') : [])].filter(Boolean);   // папка может быть вложенной: Покер/Разбор раздач
    return this.url + '/' + parts.map(encodeURIComponent).join('/') + (rel === '' ? '/' : '');
  }
  async req(method, rel, body, headers = {}) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 60000);
    try {
      const r = await fetch(this.href(rel), { method, body, headers: { Authorization: this.auth, 'X-Razbor-Id': this.me, ...headers }, signal: ctl.signal });
      if (r.status === 401) throw Object.assign(new Error('Неверный пароль'), { code: 401 });
      if (r.ok && this.onPeer) this.onPeer(r.headers.get('x-razbor-id') || '');
      return r;
    } finally { clearTimeout(t); }
  }
  async list(rel) {                    // содержимое папки: [{ name, etag, dir }]
    const r = await this.req('PROPFIND', rel, undefined, { Depth: '1' });
    if (r.status === 404) return null;
    if (r.status !== 207) throw new Error('Диск ответил ' + r.status);
    const xml = await r.text(), out = [];
    const tag = (s, n) => { const m = new RegExp('<(?:[\\w-]+:)?' + n + '\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?' + n + '>', 'i').exec(s); return m ? m[1].trim() : ''; };
    for (const m of xml.matchAll(/<(?:[\w-]+:)?response\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?response>/gi)) {
      const href = decodeURIComponent(tag(m[1], 'href')).replace(/\/$/, '');
      out.push({ name: href.split('/').pop(), dir: /collection/i.test(tag(m[1], 'resourcetype')),
        etag: tag(m[1], 'getetag') || (tag(m[1], 'getlastmodified') + '|' + tag(m[1], 'getcontentlength')) });
    }
    return out.slice(1);                // первая запись — сама папка
  }
  async mkdirs(rel) {
    const parts = rel.split('/'); let cur = '';
    for (const p of parts) {
      cur = cur ? cur + '/' + p : p;
      if (this.dirs.has(cur)) continue;
      const r = await this.req('MKCOL', cur);
      if (![201, 405, 409].includes(r.status) && !r.ok) throw new Error('Не удалось создать папку на диске (' + r.status + ')');
      this.dirs.add(cur);
    }
  }
  async put(rel, buf) {
    const d = rel.split('/').slice(0, -1).join('/');
    if (d) await this.mkdirs(d);
    const r = await this.req('PUT', rel, buf, { 'Content-Type': 'application/octet-stream' });
    if (!r.ok) throw new Error('Не удалось выложить файл (' + r.status + ')');
  }
  async get(rel) {
    const r = await this.req('GET', rel);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Не удалось скачать файл (' + r.status + ')');
    return Buffer.from(await r.arrayBuffer());
  }
  async del(rel) { const r = await this.req('DELETE', rel); if (!r.ok && r.status !== 404) throw new Error('Не удалось удалить (' + r.status + ')'); }

  /* ---------- мои файлы ---------- */
  scanMine() {
    const me = this.me, out = {}, add = rel => {
      try { const st = fs.statSync(path.join(this.root, rel)); if (st.isFile()) out[rel] = ver(st); } catch {}
    };
    add('people/' + me + '.json');
    for (const id of ls(path.join(this.root, 'hands'))) {
      const d = path.join(this.root, 'hands', id), h = readJson(path.join(d, 'hand.json'));
      if (h && h.author === me) { add(`hands/${id}/hand.json`); if (h.img) add(`hands/${id}/${h.img}`); }
      for (const k of ['notes', 'seen', 'ranges']) if (fs.existsSync(path.join(d, k, me + '.json'))) add(`hands/${id}/${k}/${me}.json`);
      for (const k of ['att', 'voice']) for (const f of ls(path.join(d, k))) {
        if (!f.endsWith('.json')) continue;
        const m = readJson(path.join(d, k, f));
        if (m && m.author === me && m.file) { add(`hands/${id}/${k}/${f}`); add(`hands/${id}/${k}/${m.file}`); }
      }
    }
    return out;
  }
  async push() {
    const man = this.scanMine(), up = this.st.uploaded;
    let changed = !this.st.manifestUp;
    // сначала картинки, описание раздачи — последним: друг не увидит раздачу без скрина
    const rels = Object.keys(man).sort((a, b) => a.endsWith('hand.json') - b.endsWith('hand.json'));
    for (const rel of rels) {
      if (up[rel] === man[rel]) continue;
      let buf; try { buf = fs.readFileSync(path.join(this.root, rel)); } catch { continue; }
      await this.put(rel, buf); up[rel] = man[rel]; changed = true; this.save();
    }
    for (const rel of Object.keys(up)) if (!(rel in man)) { await this.del(rel); delete up[rel]; changed = true; this.save(); }
    if (changed) {
      await this.put(`people/${this.me}.files.json`, Buffer.from(JSON.stringify({ author: this.me, files: man, updated: Date.now() })));
      this.st.manifestUp = true; this.save();
    }
    return changed;
  }

  /* ---------- чужие файлы (и свои — при первом запуске на новом компьютере) ---------- */
  async pull() {
    let list = await this.list('people');
    if (!list) {
      if (!(await this.list(''))) {       // папки нет — создаём (у владельца); у друга — значит, приглашение не принято
        await this.mkdirs('');
      }
      await this.mkdirs('people'); list = [];
    }
    let got = 0;
    for (const e of list) {
      const m = /^([\w-]+)\.files\.json$/.exec(e.name); if (!m) continue;
      const a = m[1], mine = a === this.me;
      if (mine && this.st.pulledMine) continue;
      if (this.st.etag[a] === e.etag) continue;
      const buf = await this.get(`people/${a}.files.json`); if (!buf) continue;
      let man; try { man = JSON.parse(buf.toString('utf8')); } catch { continue; }
      const files = man.files || {}, dl = this.st.downloaded[a] ||= {};
      for (const [rel, v] of Object.entries(files)) {
        if (!safeRel(rel)) continue;
        const p = path.join(this.root, rel);
        if (mine) {                         // свои: только недостающие, ничего не перезаписываем
          if (fs.existsSync(p)) continue;
        } else if (dl[rel] === v && fs.existsSync(p)) continue;
        const data = await this.get(rel); if (!data) continue;
        writeAtomic(p, data);
        const ms = +String(v).split(':')[1]; if (ms) try { fs.utimesSync(p, ms / 1000, ms / 1000); } catch {}   // то же время, что у автора
        if (mine) this.st.uploaded[rel] = v; else dl[rel] = v;
        got++;
      }
      if (!mine) for (const rel of Object.keys(dl)) if (!(rel in files)) {   // автор удалил
        try { fs.unlinkSync(path.join(this.root, rel)); got++; } catch {}
        delete dl[rel];
      }
      this.st.etag[a] = e.etag;
      this.save();
    }
    if (!this.st.pulledMine) { this.st.pulledMine = true; this.save(); }
    return got;
  }

  /* один проход: сначала забрать, потом выложить */
  run() {
    if (this.busy) { this.again = true; return this.busy; }
    this.busy = (async () => {
      try {
        this.status({ state: 'busy' });
        const got = await this.pull();
        if (got && this.onPulled) this.onPulled(got);
        await this.push();
        if (this.after) await this.after();
        this.status({ state: 'ok', at: Date.now() });
      } catch (e) {
        this.status({ state: 'err', msg: e.name === 'AbortError' ? 'Нет ответа от Яндекс.Диска' : (e.message || String(e)), code: e.code, pause: e.pause });
      } finally {
        this.busy = null;
        if (this.again && !this.stopped) { this.again = false; this.run(); }
      }
    })();
    return this.busy;
  }
  start(every = 15000) { this.run(); this.timer = setInterval(() => this.run(), every); }
  stop() { this.stopped = true; clearInterval(this.timer); }
}

/* проверка входа: есть ли доступ и есть ли папка */
async function check({ url, login, pass, folder }) {
  const s = new Sync({ root: require('os').tmpdir(), me: 'check', url, login, pass, folder });
  const top = await s.list('');
  return { ok: true, folder: !!top };
}

module.exports = { Sync, check };
