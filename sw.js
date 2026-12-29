/* Offline režim: najprv sieť (aby sa načítala najnovšia verzia), bez siete uložená kópia. */
const CACHE = 'oapim-555a6dd871';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', "img/antitrombotika-rozsirena-1.jpeg", "img/antitrombotika-rozsirena-2.png", "img/antitrombotika-skratena-1.jpeg", "img/antitrombotika-skratena-2.png", "img/antitrombotika-skratena-3.jpeg", "img/clotpro-flowchart.jpg", "img/crrt-protokol-s1.jpg", "img/crrt-protokol-s2.jpg", "img/das-2025-s1.jpg", "img/das-2025-s2.jpg", "img/glp1-s1.jpg", "img/glp1-s2.jpg", "img/glp1-s3.jpg", "img/glp1-s4.jpg", "img/glp1-s5.jpg", "img/peda-s1.jpg", "img/peda-s2.jpg", "img/peda-s3.jpg", "img/peda-s4.jpg", "img/peda-s5.jpg", "img/pooperacna-bolest-s1.jpg", "img/pooperacna-bolest-s2.jpg", "img/pooperacna-bolest-s3.jpg", "img/pooperacna-bolest-s4.jpg", "img/rotem-s1.jpg", "img/rotem-s2.jpg", "img/rsi-algoritmus.png", "img/rsi-apnoe-nazalna.jpg", "img/rsi-apnoe-nazofaryng.jpg", "img/rsi-cormack-lehane.jpg", "img/rsi-cuchacia.jpg", "img/rsi-handshake.jpg", "img/rsi-help.jpg", "img/rsi-personal.jpg", "img/rsi-poloha-obezny.jpg", "img/stp-ati-algoritmus.jpg", "img/stp-das-efona-technika.jpg", "img/stp-das-formular-1.jpg", "img/stp-das-formular-2.jpg", "img/stp-das-plan-a.jpg", "img/stp-das-plan-b.jpg", "img/stp-das-plan-c.jpg", "img/stp-das-plan-d.jpg", "img/stp-das-prehlad.jpg", "img/vyziva-schema.jpg"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== OCR).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const OCR = 'oapim-ocr-v1'; // knižnica na rozpoznávanie textu – samostatná vyrovnávacia pamäť, prežije aktualizácie
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/ocr/')) {
    e.respondWith(caches.open(OCR).then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
