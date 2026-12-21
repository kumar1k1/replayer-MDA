'use strict';
/* Адрес для друга: VPN, общая сеть, обычная сеть. Без интернета. node test_net.cjs */
const { sortIps, extAddr } = require('./net.cjs');
const a = (address, mac = '40:c7:3c:41:36:51') => [{ family: 'IPv4', internal: false, address, mac }];
const WIFI = { 'Беспроводная сеть': a('192.168.100.200') }, TAP = { 'Подключение по локальной сети': a('10.88.192.100', '00:ff:63:37:b8:03') };
const net = m => async from => m[from] || '';
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); };
(async () => {
  let r = sortIps({ ...WIFI, ...TAP, 'Radmin VPN': a('26.10.20.30', '02:50:00:00:00:01'), 'vEthernet (WSL)': a('172.20.0.1'), x: a('169.254.1.1') });
  ok('сети разложены', r.home + '|' + r.vpn + '|' + r.shared === '192.168.100.200|10.88.192.100|26.10.20.30', r);
  r = await extAddr({ ...WIFI, ...TAP }, net({ '': '5.5.5.5', '192.168.100.200': '9.9.9.9' })); ok('VPN включён — настоящий адрес', r.ip === '9.9.9.9' && r.vpn, r);
  r = await extAddr({ ...WIFI, ...TAP }, net({ '': '5.5.5.5' })); ok('VPN не пускает мимо себя — адрес VPN не показываем', r.ip === '' && r.vpn, r);
  r = await extAddr(WIFI, net({ '': '9.9.9.9', '192.168.100.200': '9.9.9.9' })); ok('без VPN — как раньше', r.ip === '9.9.9.9' && !r.vpn, r);
  r = await extAddr(WIFI, net({})); ok('нет интернета', r.ip === '' && !r.vpn, r);
  console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ');
})();
