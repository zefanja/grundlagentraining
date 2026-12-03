/* Sattelfest · Service Worker: zeigt die tägliche Erinnerung (Web-Push) an.
   Kein Zwischenspeicher für Seiten: Die App lädt immer die aktuelle Fassung vom Server. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  e.waitUntil(self.registration.showNotification(d.title || 'Sattelfest', {
    body: d.body || 'Zeit für deinen Sprint! Eine Minute reicht.',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    tag: 'sattelfest-erinnerung',   // höchstens eine Erinnerung sichtbar
    data: { url: d.url || 'schueler.html' }
  }));
});

// Antippen öffnet die Schüler-App (vorhandenes Fenster bevorzugt)
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || 'schueler.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) { if (c.navigate) c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
