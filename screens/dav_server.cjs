'use strict';
/* Тестовый WebDAV-сервер вместо webdav.yandex.ru (для test_e2e): node dav_server.cjs <папка> */
const { v2: webdav } = require('webdav-server');
const um = new webdav.SimpleUserManager(), u = um.addUser('dima', 'app-pass', false);
const pm = new webdav.SimplePathPrivilegeManager(); pm.setRights(u, '/', ['all']);
const s = new webdav.WebDAVServer({ port: 1920, httpAuthentication: new webdav.HTTPBasicAuthentication(um), privilegeManager: pm });
s.setFileSystem('/', new webdav.PhysicalFileSystem(process.argv[2]), () => s.start(() => console.log('dav ready')));
