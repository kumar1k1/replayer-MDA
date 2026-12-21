'use strict';
/* Подставной GitHub для проверок: ссылки, деревья, коммиты, файлы. Токены: good — рабочий, остальные — отказ. */
const http = require('http'), crypto = require('crypto');
const sha = x => crypto.createHash('sha1').update(x).digest('hex');
function fake({ token = 'github_pat_goodgoodgoodgoodgoodgood', repo = 'owner/razbor-obmen' } = {}) {
  const blobs = new Map(), trees = new Map(), commits = new Map(), refs = new Map(), st = { priv: true, extra: false, race: 0, limit: 0, calls: 0, n304: 0, off: false };
  const blob = b => { const h = sha('blob' + b.toString('base64')); blobs.set(h, b); return h; };
  const tree = m => { const h = sha('tree' + JSON.stringify([...m].sort())); trees.set(h, m); return h; };
  const commit = (message, t, parents) => { const h = sha(message + t + parents + commits.size); commits.set(h, { message, tree: t, parents, date: new Date().toISOString() }); return h; };
  refs.set('heads/main', commit('init', tree(new Map([['README.md', blob(Buffer.from('x'))]])), []));
  const srv = http.createServer((q, a) => {
    const buf = []; q.on('data', d => buf.push(d)); q.on('end', () => {
      st.calls++; if (st.off) return q.socket.destroy();
      const send = (c, o, h = {}) => { a.writeHead(c, { 'content-type': 'application/json', ...h }); a.end(c === 304 ? undefined : JSON.stringify(o)); };
      if (q.headers.authorization !== 'Bearer ' + token) return send(401, {});
      if (st.limit > 0) { st.limit--; return send(403, {}, { 'retry-after': '1' }); }
      const u = q.url.split('?')[0], b = buf.length ? JSON.parse(Buffer.concat(buf)) : null, tag = o => { const e = '"' + sha(JSON.stringify(o)) + '"'; if (q.headers['if-none-match'] === e) { st.n304++; return send(304); } send(200, o, { etag: e }); };
      if (u === '/user') return send(200, { login: repo.split('/')[0] });
      if (u === '/user/repos') return send(200, [{ full_name: repo, private: true }, ...(st.extra ? [{ full_name: 'owner/secret', private: true }] : [])]);
      const pre = '/repos/' + repo; if (!u.startsWith(pre)) return send(404, {});
      const p = u.slice(pre.length); let m;
      if (!p) return send(200, { private: st.priv });
      if ((m = /^\/git\/ref\/(.+)$/.exec(p))) return refs.has(m[1]) ? tag({ object: { sha: refs.get(m[1]) } }) : send(404, {});
      if ((m = /^\/git\/matching-refs\/(.+)$/.exec(p))) return tag([...refs].filter(([k]) => k.startsWith(m[1])).map(([k, v]) => ({ ref: 'refs/' + k, object: { sha: v } })));
      if ((m = /^\/git\/trees\/(\w+)$/.exec(p))) { const h = commits.get(m[1])?.tree || m[1]; return send(200, { sha: m[1], truncated: false, tree: [...trees.get(h)].map(([path, s]) => ({ path, sha: s, type: 'blob' })) }); }
      if ((m = /^\/git\/blobs\/(\w+)$/.exec(p))) return blobs.has(m[1]) ? send(200, { content: blobs.get(m[1]).toString('base64').replace(/(.{60})/g, '$1\n') }) : send(404, {});
      if ((m = /^\/git\/commits\/(\w+)$/.exec(p))) { const c = commits.get(m[1]); return c ? send(200, { message: c.message, tree: { sha: c.tree }, committer: { date: c.date } }) : send(404, {}); }
      if (p === '/git/blobs') return send(201, { sha: blob(Buffer.from(b.content, b.encoding === 'base64' ? 'base64' : 'utf8')) });
      if (p === '/git/trees') { const t = new Map(trees.get(commits.get(b.base_tree)?.tree || b.base_tree)); for (const e of b.tree) { if (e.sha === null) { if (!t.has(e.path)) return send(422, {}); t.delete(e.path); } else t.set(e.path, e.sha || blob(Buffer.from(e.content))); } return send(201, { sha: tree(t) }); }
      if (p === '/git/commits' && !trees.has(b.tree)) return send(422, {});
      if (p === '/git/commits') return send(201, { sha: commit(b.message, b.tree, b.parents) });
      if (p === '/git/refs') { refs.set(b.ref.replace('refs/', ''), b.sha); return send(201, {}); }
      if ((m = /^\/git\/refs\/(.+)$/.exec(p))) {
        if (!refs.has(m[1])) return send(422, {});
        if (st.race > 0 && !b.force) { st.race--; const h = refs.get(m[1]), t = new Map(trees.get(commits.get(h).tree)); t.set('zz' + st.race + '.json', blob(Buffer.from('1'))); refs.set(m[1], commit('чужой', tree(t), [h])); }
        if (!b.force && !commits.get(b.sha).parents.includes(refs.get(m[1]))) return send(422, {});
        refs.set(m[1], b.sha); return send(200, {});
      }
      send(404, {});
    });
  });
  const files = () => [...trees.get(commits.get(refs.get('heads/main')).tree).keys()];
  return { srv, st, token, repo, files, refs, commits, listen: () => new Promise(r => srv.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + srv.address().port))) };
}
module.exports = { fake };
