'use strict';
/* Хранилище «Разбора раздач» — обычная папка на диске (её можно сделать общей через облачную папку).
   <папка>/razbor.json                     — метка
   <папка>/people/<автор>.json             — { id, name, color }
   <папка>/hands/<раздача>/hand.json       — { id, created, author, title, titleBy, img, tag }   (tag: pre | post; replay — раздача для реплеера, replay.js)
                         /<img>             — скрин раздачи
                         /notes/<автор>.json — { author, text, updated }   (каждый пишет только свой файл)
                         /att/<id>.json + файл   — прикреплённые скрины { id, author, created, file }
                         /voice/<id>.json + файл — голосовые { id, author, created, dur, file }
   Сначала пишется картинка/звук, потом описание: полусинхронизированная запись просто не видна. */
const fs = require('fs'), path = require('path');

let root = null;
const IMG = /\.(png|jpe?g|webp|gif|bmp)$/i;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const okId = id => { if (!/^[\w-]{3,64}$/.test(String(id))) throw new Error('bad id'); return id; };
const okExt = e => (/^[a-z0-9]{2,5}$/i.test(e || '') ? e.toLowerCase() : 'png');

function writeAtomic(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const t = p + '.tmp' + process.pid;
  fs.writeFileSync(t, data);
  fs.renameSync(t, p);
}
const writeJson = (p, o) => writeAtomic(p, JSON.stringify(o, null, 1));
function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }
const ls = d => { try { return fs.readdirSync(d); } catch { return []; } };
/* раздачи стрима лежат отдельно, в stream/: в хранилище друга они не уходят */
const hdir = id => { const s = path.join(root, 'stream', okId(id)); return fs.existsSync(s) ? s : path.join(root, 'hands', okId(id)); };

function setRoot(r) {
  root = r;
  fs.mkdirSync(path.join(r, 'hands'), { recursive: true });
  fs.mkdirSync(path.join(r, 'people'), { recursive: true });
  const m = path.join(r, 'razbor.json');
  if (!fs.existsSync(m)) writeJson(m, { app: 'razbor-hands', v: 2 });
}
const getRoot = () => root;

function metaList(dir) {
  const out = [];
  for (const f of ls(dir)) {
    if (!f.endsWith('.json')) continue;
    const m = readJson(path.join(dir, f));
    if (m && m.file && fs.existsSync(path.join(dir, m.file))) out.push({ ...m, path: path.join(dir, m.file) });
  }
  return out.sort((a, b) => a.created - b.created);
}

function loadAll() {
  const people = {};
  for (const f of ls(path.join(root, 'people'))) {
    const p = f.endsWith('.json') && readJson(path.join(root, 'people', f));
    if (p && p.id) people[p.id] = p;
  }
  const hands = [];
  for (const [dir, id] of ['hands', 'stream'].flatMap(k => ls(path.join(root, k)).map(id => [k, id]))) {
    const d = path.join(root, dir, id);
    const h = readJson(path.join(d, 'hand.json'));
    if (!h || !h.img || (dir === 'stream') !== !!h.stream || !fs.existsSync(path.join(d, h.img))) continue;
    const notes = [];
    for (const f of ls(path.join(d, 'notes'))) {
      const n = f.endsWith('.json') && readJson(path.join(d, 'notes', f));
      if (n && n.author && (n.text || '').trim()) notes.push(n);
    }
    const ranges = {}, bounty = {};
    for (const f of ls(path.join(d, 'ranges'))) { const n = f.endsWith('.json') && readJson(path.join(d, 'ranges', f)); if (n && n.author && n.r) ranges[n.author] = n.r; if (n && n.author && n.b) bounty[n.author] = n.b; }
    const seen = {};                       // кто когда открывал раздачу: seen/<автор>.json
    for (const f of ls(path.join(d, 'seen'))) {
      const n = f.endsWith('.json') && readJson(path.join(d, 'seen', f));
      if (n && n.author) seen[n.author] = n.seen;
    }
    hands.push({ ...h, imgPath: path.join(d, h.img), notes, seen, ranges, bounty,
      att: metaList(path.join(d, 'att')), voice: metaList(path.join(d, 'voice')) });
  }
  return { root, people, hands };
}

function addHand({ author, buf, ext, created, title, srcPath }) {
  const id = uid(), d = path.join(root, 'hands', id), img = 'shot.' + okExt(ext);
  fs.mkdirSync(d, { recursive: true });
  if (srcPath) fs.copyFileSync(srcPath, path.join(d, img)); else writeAtomic(path.join(d, img), Buffer.from(buf));
  writeJson(path.join(d, 'hand.json'), { id, created: created || Date.now(), author, title: title || '', titleBy: author, img });
  return id;
}
/* раздача стрима: s = { name, t — секунда записи } ; id один и тот же при повторной загрузке, поэтому раздачи не двоятся, а комментарии остаются */
function addStream({ id, author, srcPath, created, title, tag, stream, replay }) {
  const d = path.join(root, 'stream', okId(id)), img = 'shot' + path.extname(srcPath).toLowerCase(), p = path.join(d, 'hand.json'), old = readJson(p);
  fs.mkdirSync(d, { recursive: true }); fs.copyFileSync(srcPath, path.join(d, img));
  writeJson(p, { id, created, author, title: old?.title || title, titleBy: author, img, tag: old?.tag || tag, stream, replay }); return id;
}
function setTitle(id, title, author) {
  const p = path.join(hdir(id), 'hand.json'), h = readJson(p);
  if (!h || h.author !== author) return false;   // название меняет только автор раздачи
  h.title = title; h.titleBy = author;
  writeJson(p, h); return true;
}
function setTag(id, tag, author) {
  const p = path.join(hdir(id), 'hand.json'), h = readJson(p);
  if (!h || h.author !== author) return false;   // тег, как и название, ставит автор раздачи
  if (tag === 'pre' || tag === 'post') h.tag = tag; else delete h.tag;
  writeJson(p, h); return true;
}
function setReplay(id, replay, author) {
  const p = path.join(hdir(id), 'hand.json'), h = readJson(p);
  if (!h || h.author !== author) return false;   // реплеер делает и правит автор раздачи, друг смотрит
  h.replay = replay; writeJson(p, h); return true;
}
function imgOf(id) { const h = readJson(path.join(hdir(id), 'hand.json')); return h && h.img ? path.join(hdir(id), path.basename(h.img)) : null; }
function setNote(id, author, text) {
  const p = path.join(hdir(id), 'notes', okId(author) + '.json');
  if (!(text || '').trim()) { try { fs.unlinkSync(p); } catch {} return true; }
  writeJson(p, { author, text, updated: Date.now() }); return true;
}
function addMedia(kind, id, { author, buf, ext, dur, created }) {
  const mid = uid(), d = path.join(hdir(id), kind), file = mid + '.' + okExt(ext);
  writeAtomic(path.join(d, file), Buffer.from(buf));
  const m = { id: mid, author, created: created || Date.now(), file };
  if (dur != null) m.dur = dur;
  writeJson(path.join(d, mid + '.json'), m);
  return mid;
}
function delMedia(kind, id, mid, author) {   // только своё
  const d = path.join(hdir(id), kind), m = readJson(path.join(d, okId(mid) + '.json'));
  if (!m || m.author !== author) return false;
  try { fs.unlinkSync(path.join(d, mid + '.json')); } catch {}
  if (m && m.file) try { fs.unlinkSync(path.join(d, path.basename(m.file))); } catch {}
  return true;
}
function setAttCap(id, mid, author, cap) {   // подпись к своему скрину
  const p = path.join(hdir(id), 'att', okId(mid) + '.json'), m = readJson(p);
  if (!m || m.author !== author) return false;
  const t = String(cap || '').slice(0, 500); if (t.trim()) m.cap = t; else delete m.cap;
  writeJson(p, m); return true;
}
function setRanges(id, author, r, b) {      // диапазоны соперников: у каждого свои
  const p = path.join(hdir(id), 'ranges', okId(author) + '.json');
  if ((!r || !Object.keys(r).length) && !b) { try { fs.unlinkSync(p); } catch {} return true; }
  writeJson(p, { author, updated: Date.now(), r: r || {}, ...(b ? { b } : {}) }); return true;
}
function setSeen(id, author, ts) {
  writeJson(path.join(hdir(id), 'seen', okId(author) + '.json'), { author, seen: ts || Date.now() }); return true;
}
function delHand(id, author) {            // удалять можно только свою раздачу
  const h = readJson(path.join(hdir(id), 'hand.json'));
  if (!h || h.author !== author) return false;
  fs.rmSync(hdir(id), { recursive: true, force: true }); return true;
}
function savePerson(p) {   // пишем, только если изменилось: иначе каждый запуск гонял бы файл другу
  const f = path.join(root, 'people', okId(p.id) + '.json'), v = { id: p.id, name: p.name, color: p.color };
  if (JSON.stringify(readJson(f)) !== JSON.stringify(v)) writeJson(f, v);
}

/* все картинки папки (без подпапок), старые первыми */
function imagesIn(dir) {
  return ls(dir).filter(f => IMG.test(f)).map(f => {
    const p = path.join(dir, f); let st; try { st = fs.statSync(p); } catch { return null; }
    return st.isFile() ? { path: p, ext: path.extname(f).slice(1), mtime: st.mtimeMs } : null;
  }).filter(Boolean).sort((a, b) => a.mtime - b.mtime);
}
function importFolder(dir, author) {
  const list = imagesIn(dir), t0 = Date.now();
  list.forEach((f, i) => addHand({ author, srcPath: f.path, ext: f.ext, created: t0 + i }));
  return list.length;
}

/* раздачи в другой папке: сколько их и копирование в текущую (при смене папки) */
function countHands(dir) {
  return ls(path.join(dir, 'hands')).filter(id => fs.existsSync(path.join(dir, 'hands', id, 'hand.json'))).length;
}
function copyFrom(dir) {
  let n = 0;
  for (const [k, id] of ['hands', 'stream'].flatMap(k => ls(path.join(dir, k)).map(id => [k, id]))) {
    const src = path.join(dir, k, id), dst = path.join(root, k, id);
    if (!fs.existsSync(path.join(src, 'hand.json')) || fs.existsSync(dst)) continue;
    fs.cpSync(src, dst, { recursive: true }); if (k === 'hands') n++;
  }
  for (const f of ls(path.join(dir, 'people'))) {
    const dst = path.join(root, 'people', f);
    if (f.endsWith('.json') && !fs.existsSync(dst)) fs.copyFileSync(path.join(dir, 'people', f), dst);
  }
  return n;
}
module.exports = { setAttCap, setRanges, countHands, copyFrom, setSeen, setRoot, getRoot, loadAll, addHand, addStream, setTitle, setTag, setReplay, imgOf, setNote, addMedia, delMedia, delHand,
  savePerson, importFolder, imagesIn, uid };
