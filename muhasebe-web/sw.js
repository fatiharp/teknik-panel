/* Basit çevrimdışı önbellek: ilk açılıştan sonra internet olmadan da açılsın.
   Uygulama kabuğu (html, css, js, simgeler) önbelleğe alınır; kişisel veri önbelleğe GİRMEZ (o klasörde). */
const AD = "muhasebe-v2";
const DOSYALAR = ["./", "index.html", "stil.css", "veri_katmani.js", "uygulama.js", "saha.js", "ortak.js", "depo.js", "marangoz.js", "marangoz.html", "marangoz.webmanifest", "evrak.js", "emanet.js", "cihaz.js", "ictalep.js", "kaza.js", "uniforma.js", "uniforma.css", "tamir.js", "terzi.js", "excel.js", "puantaj.js", "gorunum.js", "maket.js", "kroki.js", "maket.css", "terzihane.html", "terzihane.webmanifest", "sef.html", "sef.webmanifest", "jszip.min.js", "formlar/logo_ibb.png", "formlar/logo_sosyal_tesisler_yeni.png",
  "sablonlar/izin_formu.xlsx", "sablonlar/zimmet_tutanak.xlsx", "sablonlar/talep_sablonu.xlsx", "formlar/bogazici-logo1.jpeg", "formlar/bogazici-logo2.jpeg",
  "manifest.webmanifest", "formlar/tp-favicon.png", "formlar/tp-192.png", "formlar/tp-512.png", "formlar/tp-512-maskable.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(AD).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== AD).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;           // sadece kendi dosyalarımız
  if (u.pathname.indexOf("/api/") >= 0) return;                                      // veri istekleri asla önbelleğe girmez
  // Önce internet (en güncel sürüm gelsin), tarayıcı disk önbelleğini ATLA (reload) → eski JS asla gelmesin.
  // İnternet yoksa kendi önbelleğimizden ver (çevrimdışı çalışsın).
  // 2026-11-29l: başka PC'de ilk açılışta "Bu sayfa şu anda çalışmıyor" (ağ henüz hazır değil + önbellekte eşleşme yok → boş yanıt).
  // Artık: ağ hatası / hatalı yanıt → önbellek (adres sorgusu yok sayılır; sayfa açılışında index.html), o da yoksa 1,5 sn sonra ağı bir kez daha dene.
  if (u.pathname.endsWith(".mp4")) return;                                           // sahne kaydı (8 MB) her açılışta yeniden inmesin: tarayıcının kendi önbelleği
  const sayfa = e.request.mode === "navigate";
  const onbellek = () => caches.match(e.request, { ignoreSearch: true }).then(c => c || (sayfa ? caches.match("index.html").then(x => x || caches.match("./")) : undefined));
  const ag = () => fetch(new Request(e.request.url, { cache: "reload" }));
  e.respondWith(ag().then(r => {
    if (r && r.ok) { const k = r.clone(); caches.open(AD).then(ca => ca.put(e.request, k)); return r; }
    return onbellek().then(c => c || r);
  }).catch(() => onbellek().then(c => c || new Promise(ok => setTimeout(ok, 1500)).then(ag)))
    .catch(() => new Response('<meta charset="utf-8"><body style="font-family:Arial;padding:40px">İnternete bağlanılamadı. <a href="./">Tekrar dene</a></body>', { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
