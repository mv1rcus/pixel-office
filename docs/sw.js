// sw.js — mínimo pra instalar como app (PWA). Não faz cache: o escritório é ao vivo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
