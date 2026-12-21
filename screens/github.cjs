'use strict';
/* Обмен раздачами через закрытое хранилище на GitHub: правила те же, что в sync.cjs (каждый выкладывает только свои файлы и свою опись),
   меняется только место. Одна порция правок — один коммит, поэтому друг никогда не увидит половину раздачи.
   Кроме раздач: ветка on-<id> — «я в сети» (одна метка, без истории); ask/<раздача>.json и ans/<раздача>.json — просьба прочитать скриншот и ответ. */
const fs = require('fs'), path = require('path');
const { Sync } = require('./sync.cjs');

const API = () => process.env.RAZBOR_TEST_GH || 'https://api.github.com';
const NAME = 'razbor-obmen', BEAT = +process.env.RAZBOR_TEST_BEAT || 300000, ALIVE = BEAT * 1.4;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = (msg, code) => Object.assign(new Error(msg), { code });

async function call(token, method, url, body, headers = {}, ms = 60000) {
  let r;
  try {
    r = await fetch(API() + url, { method, signal: AbortSignal.timeout(ms), body: body === undefined ? undefined : JSON.stringify(body),
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'razbor-razdach', ...headers } });
  } catch { throw fail('Нет связи с интернетом'); }
  if (r.status === 401) throw fail('Ключ хранилища не подходит: он удалён или закончился его срок', 401);
  if (r.status === 429 || (r.status === 403 && (r.headers.get('retry-after') || r.headers.get('x-ratelimit-remaining') === '0'))) {
    const s = +r.headers.get('retry-after') || Math.max(60, +r.headers.get('x-ratelimit-reset') - Date.now() / 1000 || 60);
    throw Object.assign(fail('Хранилище просит подождать, обмен продолжится сам'), { pause: Math.min(s, 3700) * 1000 });
  }
  if (r.status === 403) throw fail('У ключа нет права записи в хранилище (нужно Contents: Read and write)', 403);
  return r;
}

class GitSync extends Sync {
  /* o: { root, me, repo, token, branch, onStatus, onPulled, onPeers([{id,on,at}]), onSynced() } */
  constructor(o) {
    super({ ...o, url: 'github:' + o.repo + '#' + (o.branch || 'main'), login: '', pass: '', folder: '' });
    this.branch = o.branch || 'main'; this.tree = null; this.beatAt = 0; this.peers = {}; this.pauseTo = 0;
  }
  api(method, url, body, headers) { return call(this.token, method, '/repos/' + this.repo + url, body, headers); }
  async json(method, url, body) {
    const r = await this.api(method, url, body);
    if (r.status === 404) throw fail('Хранилище не найдено или ключ к нему не подходит', 404);
    if (!r.ok) throw Object.assign(fail('Хранилище ответило ' + r.status), { status: r.status });
    return r.json();
  }

  /* ---------- чтение: список всех файлов одним запросом, без изменений — почти бесплатный ответ 304 ---------- */
  async refresh() {
    const r = await this.api('GET', '/git/ref/heads/' + this.branch, undefined, this.refTag ? { 'If-None-Match': this.refTag } : {});
    if (r.status === 304) return;
    if (r.status === 404) throw fail('Хранилище не найдено или ключ к нему не подходит', 404);
    if (!r.ok) throw fail('Хранилище ответило ' + r.status);
    const head = (await r.json()).object.sha, tag = r.headers.get('etag');
    if (head !== this.head) await this.load(head);
    this.refTag = tag;
  }
  async load(head) {
    const t = await this.json('GET', '/git/trees/' + head + '?recursive=1');
    if (t.truncated) throw fail('В хранилище слишком много файлов');
    this.tree = new Map(t.tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha])); this.head = head;
  }
  async list(rel) { return [...this.tree].filter(([p]) => p.startsWith(rel + '/') && !p.slice(rel.length + 1).includes('/')).map(([p, sha]) => ({ name: p.slice(rel.length + 1), etag: sha, dir: false })); }
  async mkdirs() {}
  async get(rel) {
    const sha = this.tree.get(rel); if (!sha) return null;
    const r = await this.api('GET', '/git/blobs/' + sha);
    if (r.status === 404) return null;
    if (!r.ok) throw fail('Не удалось скачать файл (' + r.status + ')');
    return Buffer.from((await r.json()).content, 'base64');
  }
  async pull() { await this.refresh(); return super.pull(); }

  /* ---------- запись: порция файлов одним коммитом; кто-то успел раньше — повторяем поверх его правок ---------- */
  async commit(files, msg) {                         // [{ path, buf }], buf = null — удалить
    const items = [];
    for (const f of files) {
      if (!f.buf) { items.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
      if (/\.json$/.test(f.path)) { items.push({ path: f.path, mode: '100644', type: 'blob', content: f.buf.toString('utf8') }); continue; }
      const b = await this.json('POST', '/git/blobs', { content: f.buf.toString('base64'), encoding: 'base64' });
      items.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
      if (!process.env.RAZBOR_TEST_GH) await sleep(800);     // GitHub просит не больше 80 записей в минуту
    }
    for (let n = 0; n < 8; n++) {
      if (n) await sleep(200 + Math.random() * 400 * n);
      const head = (await this.json('GET', '/git/ref/heads/' + this.branch)).object.sha;
      if (head !== this.head) await this.load(head);
      const use = items.filter(i => i.sha !== null || this.tree.has(i.path)); if (!use.length) return;
      const t = await this.json('POST', '/git/trees', { base_tree: head, tree: use });
      const c = await this.json('POST', '/git/commits', { message: msg, tree: t.sha, parents: [head] });
      const r = await this.api('PATCH', '/git/refs/heads/' + this.branch, { sha: c.sha, force: false });
      if (r.ok) { await this.load(c.sha); this.refTag = null; return; }
      if (r.status !== 422 && r.status !== 409) throw fail('Не удалось выложить правки (' + r.status + ')');
    }
    throw fail('Хранилище занято, повторю чуть позже');
  }
  async push() {
    const man = this.scanMine(), up = this.st.uploaded, rels = Object.keys(man).filter(r => up[r] !== man[r]), gone = Object.keys(up).filter(r => !(r in man));
    if (!rels.length && !gone.length && this.st.manifestUp) return false;
    const read = rel => { try { return fs.readFileSync(path.join(this.root, rel)); } catch { return null; } };
    const load = rels.map(rel => ({ path: rel, buf: read(rel) })).filter(f => f.buf);
    while (load.length > 15) {                       // много раздач сразу — порциями: оборвётся связь, сделанное не пропадёт
      const part = load.splice(0, 15); await this.commit(part, 'раздачи');
      for (const f of part) up[f.path] = man[f.path]; this.save();
    }
    const opis = { path: `people/${this.me}.files.json`, buf: Buffer.from(JSON.stringify({ author: this.me, files: man, updated: Date.now() })) };
    await this.commit([...load, ...gone.map(p => ({ path: p, buf: null })), opis], 'раздачи');
    for (const f of load) up[f.path] = man[f.path]; for (const p of gone) delete up[p];
    this.st.manifestUp = true; this.save();
    return true;
  }

  /* ---------- кто в сети ---------- */
  async mark(word) {
    if (!this.head) return;
    const top = await this.json('GET', '/git/commits/' + this.head);      // список файлов отвечает номером коммита, здесь нужен номер дерева
    const c = await this.json('POST', '/git/commits', { message: word, tree: top.tree.sha, parents: [] }), ref = '/git/refs/heads/on-' + this.me;
    const r = await this.api('PATCH', ref, { sha: c.sha, force: true });
    if (!r.ok) await this.json('POST', '/git/refs', { ref: 'refs/heads/on-' + this.me, sha: c.sha });
  }
  async presence() {
    if (Date.now() - this.beatAt > BEAT) { await this.mark('on'); this.beatAt = Date.now(); }
    const r = await this.api('GET', '/git/matching-refs/heads/on-', undefined, this.onTag ? { 'If-None-Match': this.onTag } : {});
    const clock = Date.parse(r.headers.get('date')) || Date.now(); this.skew = clock - Date.now();
    if (r.ok) {
      const seen = new Set();
      for (const x of await r.json()) {
        const id = x.ref.replace('refs/heads/on-', ''); seen.add(id);
        if (id === this.me || this.peers[id]?.sha === x.object.sha) continue;
        const c = await this.json('GET', '/git/commits/' + x.object.sha);
        this.peers[id] = { sha: x.object.sha, word: c.message, at: Date.parse(c.committer.date) - this.skew };
      }
      for (const id of Object.keys(this.peers)) if (!seen.has(id)) delete this.peers[id];
      this.onTag = r.headers.get('etag');
    }
    this.onPeers?.(this.who());
  }
  who() { return Object.entries(this.peers).map(([id, p]) => ({ id, at: p.at, on: p.word === 'on' && Date.now() - p.at < ALIVE })); }
  async leave() { this.stop(); try { await this.busy; await this.mark('off'); } catch {} }

  /* ---------- чтение скриншотов друга ---------- */
  async note(kind, id) { const b = await this.get(`${kind}/${id}.json`); try { return b && JSON.parse(b.toString('utf8')); } catch { return null; } }
  has(kind, id) { return this.tree.has(`${kind}/${id}.json`); }
  ids(kind) { return [...this.tree.keys()].filter(p => p.startsWith(kind + '/')).map(p => p.slice(kind.length + 1, -5)).filter(x => /^[\w-]+$/.test(x)); }

  run() {
    if (!this.busy && Date.now() < this.pauseTo) return Promise.resolve();
    return super.run();
  }
  status(s) { if (s.pause) this.pauseTo = Date.now() + s.pause; super.status(s); }
  async after() { await this.presence(); await this.onSynced?.(this); }
}

/* ---------- ключ владельца и код для друга ---------- */
const pack = (repo, token) => 'razbor-' + Buffer.from(JSON.stringify({ r: repo, t: token })).toString('base64url');
function unpack(s) { try { const o = JSON.parse(Buffer.from(s.slice(7), 'base64url').toString()); return /^[\w.-]+\/[\w.-]+$/.test(o.r) && o.t ? { repo: o.r, token: o.t } : null; } catch { return null; } }
/* текст из поля → { repo, token, owner }; заодно проверяем, что хранилище закрытое и ключ открывает только его */
async function open(text) {
  const s = String(text || '').replace(/\s+/g, '');
  if (s.startsWith('razbor-')) {
    const c = unpack(s); if (!c) throw fail('Код скопирован не полностью');
    const r = await call(c.token, 'GET', '/repos/' + c.repo, undefined, {}, 15000);
    if (!r.ok) throw fail('Код больше не действует, попросите у друга новый');
    if (!(await r.json()).private) throw fail('Хранилище открыто для всех, обмен через него небезопасен');
    return { ...c, owner: false };
  }
  if (/^gh[a-z]_/.test(s)) throw fail('Этот ключ открывает весь ваш GitHub. Нужен ключ вида github_pat_… только для хранилища ' + NAME);
  if (!/^github_pat_\w{20,}$/.test(s)) throw fail('Это не похоже на ключ GitHub или код от друга');
  const u = await call(s, 'GET', '/user', undefined, {}, 15000); if (!u.ok) throw fail('Ключ не подходит', 401);
  const repo = (await u.json()).login + '/' + NAME, r = await call(s, 'GET', '/repos/' + repo, undefined, {}, 15000);
  if (!r.ok) throw fail('Ключ не открывает хранилище ' + NAME + ': выберите его при создании ключа');
  if (!(await r.json()).private) throw fail('Хранилище ' + NAME + ' открыто для всех, сделайте его закрытым');
  const l = await call(s, 'GET', '/user/repos?visibility=private&per_page=100', undefined, {}, 15000);
  if (l.ok && (await l.json()).some(x => x.private && x.full_name !== repo)) throw fail('Ключ открывает и другие ваши хранилища. Создайте ключ только для ' + NAME);
  const w = await call(s, 'POST', '/repos/' + repo + '/git/blobs', { content: 'ok', encoding: 'utf-8' }, {}, 15000);
  if (!w.ok) throw fail('У ключа нет права записи: включите Contents → Read and write');
  return { repo, token: s, owner: true };
}
module.exports = { GitSync, open, pack, unpack };
