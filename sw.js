const C = 'amp-v33';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./', './index.html', './app.js', './manifest.json', './amp-logo.png']))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== C).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(response => {
      let copy = response.clone();
      caches.open(C).then(c => c.put(e.request, copy));
      return response;
    }).catch(() => caches.match('./index.html'))));
  }
});
