// The old Flutter site registered a worker at this address that serves its cached pages.
// This one replaces it: clear those caches, unregister, reload open tabs. Keep it deployed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({type: 'window'})) client.navigate(client.url);
  })());
});
