/* AyaSoft PWA Service Worker
 * Tidak menyimpan halaman, API, sesi, atau data akun ke cache.
 * Hanya aset statis yang di-cache agar aman untuk panel multi-user.
 */
const CACHE_NAME = "ayasoft-static-v3"; // naikkan versi setiap ada perubahan aset agar cache lama dibuang
const STATIC_ASSETS = [
  "/assets/ayasoft-icon-192.png",
  "/assets/ayasoft-icon-512.png",
  "/assets/logo-ayasoft.png"
];

self.addEventListener("install", (event) => {
  // Satu aset yang gagal diunduh tidak boleh menggagalkan instalasi service worker.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(STATIC_ASSETS.map((url) =>
        fetch(url, { cache: "no-store" }).then((res) => (res.ok ? cache.put(url, res) : null)).catch(() => null)
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("ayasoft-static-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API dan navigasi selalu ke server agar autentikasi serta data tetap aktual.
  if (url.pathname.startsWith("/api/") || request.mode === "navigate") return;

  // CSS: network-first, supaya perubahan tampilan langsung terlihat (cache hanya cadangan saat offline).
  if (/\.css$/i.test(url.pathname)) {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request))
    );
    return;
  }

  // Gambar dan font: cache-first (jarang berubah).
  if (/\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      }))
    );
  }
});
