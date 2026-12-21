'use strict';
/* Какой адрес дать другу. При включённом VPN сайт «какой у меня IP» отвечает адресом сервера VPN — туда друг не попадёт,
   поэтому спрашиваем через домашнюю сеть. Если есть общая виртуальная сеть с другом — годится её адрес, он не требует роутера. */
const os = require('os'), https = require('https');
const SHARED = ip => /^(26|25)\./.test(ip) || (/^100\.(\d+)\./.test(ip) && +ip.split('.')[1] >= 64 && +ip.split('.')[1] <= 127);
const TUNNEL = (name, mac) => /vpn|tap|tun|wireguard|wintun|ppp/i.test(name) || /^00:ff:/i.test(mac || '') || /^(00:){5}00$/.test(mac || '');
const VIRTUAL = name => /vethernet|virtualbox|vmware|docker|wsl/i.test(name);

function sortIps(ifs = os.networkInterfaces()) {
  const o = { home: [], shared: [], vpn: [] };
  for (const [name, list] of Object.entries(ifs)) for (const a of list || []) {
    if (a.family !== 'IPv4' || a.internal || /^169\.254\./.test(a.address)) continue;
    if (SHARED(a.address)) o.shared.push(a.address);
    else if (TUNNEL(name, a.mac)) o.vpn.push(a.address);
    else if (!VIRTUAL(name)) o.home.push(a.address);
  }
  return o;
}
function ask(from, url = 'https://api.ipify.org') {
  return new Promise(res => {
    const q = https.get(url, { family: 4, agent: false, timeout: 6000, ...(from ? { localAddress: from } : {}) }, r => {
      let t = ''; r.on('data', d => { t += d; }); r.on('end', () => { t = t.trim(); res(/^\d+(\.\d+){3}$/.test(t) ? t : ''); }); r.on('error', () => res(''));
    });
    q.on('timeout', () => q.destroy()); q.on('error', () => res(''));
  });
}
/* { ip, vpn }: ip — настоящий внешний адрес, '' — не узнали; vpn — обычный ответ был бы адресом VPN */
async function extAddr(ifs, get = ask) {
  const { home, vpn } = sortIps(ifs), [plain, ...real] = await Promise.all([get(''), ...home.map(i => get(i))]), ip = real.find(Boolean) || '';
  if (ip) return { ip, vpn: !!plain && plain !== ip };
  return vpn.length ? { ip: '', vpn: true } : { ip: plain, vpn: false };
}
module.exports = { sortIps, extAddr };
