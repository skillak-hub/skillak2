const CACHE = 'skillak-v11';
const ASSETS = [
  './', './index.html', './style.css', './script.js',
  './patch.js', './patch2.js', './patch3.js',
  './skillak.png', './icon-192.png', './icon-512.png',
  './manifest.webmanifest', './style_patch.css'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k!==CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if(e.request.method!=='GET')return;
  e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request).then(resp => { const copy=resp.clone(); caches.open(CACHE).then(c => c.put(e.request,copy)).catch(()=>{}); return resp; }).catch(()=>cached)));
});
