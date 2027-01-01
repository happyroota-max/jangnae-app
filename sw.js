// 한 번 연 뒤에는 인터넷 없이도 동작하도록 파일을 저장해 둔다
const C = 'jnfc-v10';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'ocr.js', 'pdf.js', 'manifest.json', 'emblem.png', 'icon.png', 'vendor/font.woff2', 'vendor/tesseract.min.js', 'vendor/worker.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== C).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
