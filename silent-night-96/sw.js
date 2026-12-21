// the game moved to silentnight.victorianuestra.com: remove the old offline copy
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sn96-')).map(k => caches.delete(k)))).then(() => self.registration.unregister())));
