/* TEKNİK PANEL: YENİ GÖRÜNÜM (2026-12-30, Fatih örneği onayladı), SADECE Atölyeler Şefliği.
   Logolu menü, kısa açılış ekranı, ana sayfada büyük kartlar, karttan sayfaya akan geçiş. Diğer şefliklerde hiçbir şey değişmez.
   Stil: stil.css sonunda, hepsi body.yeni altında. */
"use strict";

const GR_ANAHTAR = "__tp_yeniGorunum";
/* Açılış ekranı: şeflik ayarlardan geç öğrenildiği için son açılışta atölye olduğu hatırlanır. Süresi stil dosyasında, kendiliğinden kapanır. */
(function () {
  try {
    if (localStorage.getItem(GR_ANAHTAR) !== "1") return;
    document.body.classList.add("yeni");
    if (sessionStorage.getItem("acilisGoruldu")) return;
    sessionStorage.setItem("acilisGoruldu", "1");
    const d = document.createElement("div");
    d.id = "acilis"; d.setAttribute("aria-hidden", "true");
    d.innerHTML = '<img src="formlar/logo_ibb.png" alt=""><span>Teknik Panel, Atölyeler Şefliği</span>';
    d.addEventListener("animationend", e => { if (e.target === d) d.remove(); });
    document.body.appendChild(d);
  } catch (e) {}
})();

/* sefBaslikYaz çağırır: şeflik belli olunca görünümü açar ya da kapatır */
function grUygula() {
  const a = atolyeMi();
  document.body.classList.toggle("yeni", a);
  try { if (a) localStorage.setItem(GR_ANAHTAR, "1"); else localStorage.removeItem(GR_ANAHTAR); } catch (e) {}
  const mi = document.getElementById("menuIzin"), ma = document.querySelector('#menu a[data-sayfa="ana"]');
  if (mi) mi.hidden = !a;
  const md = document.getElementById("menuDogum"); if (md) md.hidden = !a;
  if (ma) ma.textContent = a ? "🏠 Ana Sayfa" : "🏠 Ana Sayfa / İzinler";
  grMenu(a);
}

/* ---------- menü: çizgi simgeler ve sayaçlar (Fatih 2 numaralı örneği seçti) ----------
   Simgeler Tabler Icons (MIT lisansı), dosyaya gömülü; internet istemez. Öteki şefliklerde menü emojili kalır. */
const GR_SIMGE = {
  ana: "M5 12l-2 0l9 -9l9 9l-2 0 M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7 M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6",
  izinler: "M17.553 16.75a7.5 7.5 0 0 0 -10.606 0 M18 3.804a6 6 0 0 0 -8.196 2.196l10.392 6a6 6 0 0 0 -2.196 -8.196z M16.732 10c1.658 -2.87 2.225 -5.644 1.268 -6.196c-.957 -.552 -3.075 1.326 -4.732 4.196 M15 9l-3 5.196 M3 19.25a2.4 2.4 0 0 1 1 -.25a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 1 .25",
  dogum: "M3 20h18v-8a3 3 0 0 0 -3 -3h-12a3 3 0 0 0 -3 3v8z M3 14.803c.312 .135 .654 .204 1 .197a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1c.35 .007 .692 -.062 1 -.197 M12 4l1.465 1.638a2 2 0 1 1 -3.015 .099l1.55 -1.737z",
  personel: "M9 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2 M16 3.13a4 4 0 0 1 0 7.75 M21 21v-2a4 4 0 0 0 -3 -3.85",
  mesai: "M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0 M12 7v5l3 3",
  zimmet: "M7 12h3v4h-3z M10 6h-6a1 1 0 0 0 -1 1v12a1 1 0 0 0 1 1h16a1 1 0 0 0 1 -1v-12a1 1 0 0 0 -1 -1h-6 M10 3m0 1a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v3a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z M14 16h2 M14 12h4",
  kaza: "M8 8v-2a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v2 M4 8m0 2a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z M10 14h4 M12 12v4",
  depo: "M3 21v-13l9 -4l9 4v13 M13 13h4v8h-10v-6h6 M13 21v-9a1 1 0 0 0 -1 -1h-2a1 1 0 0 0 -1 1v3",
  imalat: "M11.414 10l-7.383 7.418a2.091 2.091 0 0 0 0 2.967a2.11 2.11 0 0 0 2.976 0l7.407 -7.385 M18.121 15.293l2.586 -2.586a1 1 0 0 0 0 -1.414l-7.586 -7.586a1 1 0 0 0 -1.414 0l-2.586 2.586a1 1 0 0 0 0 1.414l7.586 7.586a1 1 0 0 0 1.414 0z",
  marangoz: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1v-14a1 1 0 0 1 1 -1 M4 9h16 M4 15h16 M9 4v5 M15 9v6 M9 15v5",
  emanet: "M12 21l-8 -4.5v-9l8 -4.5l8 4.5v4.5 M12 12l8 -4.5 M12 12v9 M12 12l-8 -4.5 M15 18h7 M19 15l3 3l-3 3",
  cihaz: "M9.785 6l8.215 8.215l-2.054 2.054a5.81 5.81 0 1 1 -8.215 -8.215l2.054 -2.054z M4 20l3.5 -3.5 M15 4l-3.5 3.5 M20 9l-3.5 3.5",
  tamir: "M7 10h3v-3l-3.5 -3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1 -3 3l-6 -6a6 6 0 0 1 -8 -8l3.5 3.5",
  tesisler: "M3 21l18 0 M9 8l1 0 M9 12l1 0 M9 16l1 0 M14 8l1 0 M14 12l1 0 M14 16l1 0 M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16",
  ictalep: "M14 3v4a1 1 0 0 0 1 1h4 M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z M9 9l1 0 M9 13l6 0 M9 17l6 0",
  evrak: "M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2",
  uniforma: "M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0",
  terzi: "M3 21c-.667 -.667 3.262 -6.236 11.785 -16.709a3.5 3.5 0 1 1 5.078 4.791c-10.575 8.612 -16.196 12.585 -16.863 11.918z M17.5 6.5l-1 1 M17 7c-2.333 -2.667 -3.5 -4 -5 -4s-2 1 -2 2c0 4 8.161 8.406 6 11c-1.056 1.268 -3.363 1.285 -5.75 .808 M5.739 15.425c-1.393 -.565 -3.739 -1.925 -3.739 -3.425 M19.5 9.5l1.5 1.5",
  ayarlar: "M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"
};
function grMenu(a) {
  document.querySelectorAll("#menu a").forEach(x => {
    const d = GR_SIMGE[x.dataset.sayfa]; if (!d) return;
    if (a && !x.querySelector(".gr-simge")) {
      x.dataset.eski = x.textContent;
      x.innerHTML = '<svg class="gr-simge" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg><span class="gr-yazi">' + esc(x.textContent.replace(/^[^\p{L}]+/u, "")) + '</span><span class="gr-say" hidden></span>';
    } else if (!a && x.querySelector(".gr-simge")) x.textContent = x.dataset.eski;
  });
}
function grSayacYaz(sayfa, n, ne) {
  const x = document.querySelector('#menu a[data-sayfa="' + sayfa + '"]'), s = x && x.querySelector(".gr-say"); if (!s) return;
  s.hidden = !n; s.textContent = n > 99 ? "99+" : n; x.title = n ? ne + ": " + n : "";
}
/* Sayfa değişince ve kayıt yapılınca çağrılır (uygulama.js git, kaydet). Sıfır olan sayaç görünmez. */
function grSayac() {
  if (!document.body.classList.contains("yeni")) return;
  const b = bugun();
  grSayacYaz("izinler", V.izinler.filter(i => i.baslangic <= b && i.isBasi > b).length, "Bugün izinde");
  grSayacYaz("dogum", dgYakin().length, "Yaklaşan doğum günü");
  grSayacYaz("emanet", V.emanet.filter(emAcik).length, "Dışarıdaki emanet");
  grSayacYaz("tamir", V.tamir.filter(tmAcik).length, "Atölyede tamirde");
  grSayacYaz("depo", grAzalan ? grAzalan.length : 0, "Azalan malzeme");
  grAzalanOku(3e5);   // menü için 5 dakikada bir yeter
}

/* ---------- ana sayfa kartları ---------- */
let grAzalan = null, grAzZaman = 0, grAzIs = null;   // depo internetten okunur: arkadan gelir, 1 dakika bellekte kalır
function grAnaMi() { return (location.hash || "#ana") !== "#izinler"; }
function grKart(sayfa, simge, ad, sayi_, satirlar, uyar, ek) { return ({ href: "#" + sayfa, ozellik: 'data-gr="' + sayfa + '"', simge, ad, sayi: sayi_, alt: satirlar, uyar, ek }); }
// Bu ayın (ve gelecek hafta sonunun ayının) resmi tatilleri; art arda gelen aynı bayram tek satır, o gün gelecek kişi varsa sayısı da yazar
function grTatil(b, cmt) {
  const g = [];
  V.tatiller.filter(t => [b.slice(0, 7), cmt.slice(0, 7)].includes(t.tarih.slice(0, 7))).sort((x, y) => x.tarih < y.tarih ? -1 : 1).forEach(t => {
    const s = g[g.length - 1];
    if (s && s.ad === t.ad && gunEkle(s.son, 1) === t.tarih) s.son = t.tarih; else g.push({ ad: t.ad, bas: t.tarih, son: t.tarih });
  });
  const yaz = (t, gun) => tarihNesne(t).toLocaleDateString("tr-TR", gun ? { day: "numeric", month: "long", weekday: "long" } : { day: "numeric", month: "long" });
  return g.map(x => {
    const n = new Set(V.mesai.filter(m => m.tarih >= x.bas && m.tarih <= x.son && (m.durum === "plan" || m.durum === "geldi") && personelBul(m.personelId)).map(m => m.personelId)).size;
    return '<span class="gr-tatil">Resmi tatil: ' + esc((x.bas === x.son ? yaz(x.bas, true) : yaz(x.bas) + " - " + yaz(x.son)) + ", " + x.ad + (n ? ", " + n + " kişi" : "")) + "</span>";
  }).join("");
}
function grAzalanKart() {
  const l = grAzalan;
  return grKart("depo", "depo", "Azalan malzeme", l ? l.length : "…", l ? (l.length ? l.slice(0, 2).map(u => u.ad + ", " + dpSayi(u.stok) + " " + (u.birim || "")) : ["Asgarinin altında malzeme yok"]) : ["Depo okunuyor"], l && l.length);
}
function grKartlar() {
  const b = bugun(), d = new Date();
  const izin = V.izinler.filter(i => i.baslangic <= b && i.isBasi > b && personelBul(i.personelId)), aktif = V.personel.filter(p => p.aktif);
  const donecek = izin.filter(i => i.isBasi <= gunEkle(b, 7)).length, yaklasan = V.izinler.filter(i => i.baslangic > b && i.baslangic <= gunEkle(b, 14)).length;
  const tamir = V.tamir.filter(tmAcik), emanet = V.emanet.filter(emAcik);
  const cmt = gunEkle(b, d.getDay() === 0 ? -1 : 6 - d.getDay()), paz = gunEkle(cmt, 1);
  const mesai = V.mesai.filter(m => (m.tarih === cmt || m.tarih === paz) && (m.durum === "plan" || m.durum === "geldi") && personelBul(m.personelId));
  const gunSay = t => mesai.filter(m => m.tarih === t).length;
  const tatil = grTatil(b, cmt), sonraki = V.tatiller.filter(t => t.tarih >= b).sort((x, y) => x.tarih < y.tarih ? -1 : 1)[0], dg = new Map();
  dgYakin().forEach(x => { const a = dgYaz(x) + " doğum günü"; dg.set(a, (dg.get(a) || []).concat(x.k.ad)); });
  const izinli = new Set(izin.map(i => i.personelId)), mesaili = new Set(mesai.map(m => m.personelId)), iznde = aktif.filter(p => izinli.has(p.id)).length;
  const isGunu = d.getDay() % 6 !== 0 && !V.tatiller.some(t => t.tarih === b);   // hafta sonu ve resmi tatilde "iş başında" yazmaz
  setTimeout(grAzalanOku, 0);
  MK.sec = "";
  return '<header class="gr-serit"><div><div class="gr-baslik">' + esc(sef("sefAdi")) + '</div><div class="gr-tarih">İşletmeler Müdürlüğü, ' + d.getDate() + " " + d.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) + " " + GUNLER[d.getDay()] +
    '</div></div><img src="formlar/logo_sosyal_tesisler_yeni.png" alt="İBB Sosyal Tesisleri"></header>' + 
    krHtml(aktif.map(p => ({ ad: p.ad, bina: p.bina, izinde: izinli.has(p.id), mesai: mesaili.has(p.id) })),
      { buyuk: isGunu ? aktif.length - iznde : aktif.length, baslik: isGunu ? "kişi bugün iş başında" : "aktif personel", satirlar: [["Bugün izinde", iznde + " kişi"], ["7 günde dönecek", donecek + " kişi"], ["14 günde izne çıkacak", yaklasan + " kişi"]]
        .concat([...dg].map(x => [x[0], mkAdlar(x[1])]), [!tatil && sonraki && ["Sıradaki resmi tatil", dgGun(sonraki.tarih)]]), yenile: git, ek: anaTerzi() + '<div class="kr-dug"><button type="button" id="yeni">+ Yeni izin</button><button type="button" id="wpDonus">Dönüşleri paylaş</button></div>', kartlar: [
    grAzalanKart(),
    grKart("tamir", "tamir", "Atölyede tamirde", tamir.length, tamir.length ? tamir.slice(0, 2).map(m => tmEt(m) + ", " + tmBaslik(m)) : ["Tamirde malzeme yok"]),
    grKart("emanet", "emanet", "Dışarıdaki emanet", emanet.length, emanet.length ? emanet.slice(0, 2).map(r => r.birim || "") : ["Dışarıda malzeme yok"]),
    grKart("mesai", "takvim", "Hafta sonu mesaisi", mesaili.size, ["Cumartesi: " + gunSay(cmt) + " kişi", "Pazar: " + gunSay(paz) + " kişi"], false, tatil)] });
}
async function grAzalanOku(omur) {
  if (grAzalan && Date.now() - grAzZaman < (omur || 6e4)) return;
  let hata = "";
  try {
    if (!grAzIs) grAzIs = (async () => { if (!(await sbGiris())) throw new Error("Görmek için Depo sayfasını aç"); return dpAzalanlar(await dpStokYerli()).sort((a, b) => (a.stok - dpMin(a)) - (b.stok - dpMin(b))); })().finally(() => { grAzIs = null; });
    grAzalan = await grAzIs; grAzZaman = Date.now();
    grSayacYaz("depo", grAzalan.length, "Azalan malzeme");
  } catch (e) { hata = "Depo okunamadı, açmak için tıkla"; }
  const k = document.querySelector('#icerik [data-gr="depo"]'); if (!k) return;
  k.outerHTML = (k.matches(".mk-l") ? mkSatir : mkKart)(grAzalan ? grAzalanKart() : grKart("depo", "depo", "Azalan malzeme", "?", [hata]));
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest('[data-gr="depo"]')) dpSekme = "azalan"; });

/* ---------- doğum günleri (2027-01-01, sadece atölye); şefin sayfasındaki (sef.html) ile aynı kurallar ---------- */
function dgListe() {
  const b = bugun(), y = +b.slice(0, 4);
  return V.personel.filter(p => p.aktif && /^\d{4}-\d\d-\d\d$/.test(p.dogumTarihi || "")).map(p => {
    const gun = n => tarihMetin(new Date(n, +p.dogumTarihi.slice(5, 7) - 1, +p.dogumTarihi.slice(8))); // 29 Şubat, artık olmayan yılda 1 Mart sayılır
    const t = gun(y) >= b ? gun(y) : gun(y + 1);
    return { k: p, t, kala: Math.round((tarihNesne(t) - tarihNesne(b)) / 864e5) };
  }).sort((x, z) => x.kala - z.kala || x.k.ad.localeCompare(z.k.ad, "tr"));
}
// Haber verilecekler: bugün ve yarın; cuma günü hafta sonu ile pazartesi de (o günlerde bilgisayar kapalı olabilir)
function dgYakin() { const s = new Date().getDay() === 5 ? 3 : 1; return dgListe().filter(x => x.kala <= s); }
const dgGun = t => tarihNesne(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
const dgKala = x => x.kala === 0 ? "Bugün" : x.kala === 1 ? "Yarın" : x.kala + " gün sonra";
const dgYaz = x => x.kala > 1 ? dgGun(x.t) : dgKala(x);
const dgKisi = p => p.ad + (p.bina ? " (" + p.bina.trim() + ")" : "");
SAYFALAR.dogum = function () {
  const izin = window.Notification && Notification.permission, l = dgListe(), yok = V.personel.filter(p => p.aktif && !l.some(x => x.k.id === p.id));
  const satir = (p, gun, kala) => '<tr class="tikla" data-id="' + p.id + '"><td><b>' + esc(p.ad) + "</b></td><td>" + esc(p.bina || "") + "</td><td>" + gun + "</td><td>" + kala + "</td></tr>";
  $("#icerik").innerHTML = '<div class="ust"><h1>Doğum günleri</h1>' + (izin && izin !== "granted" ? '<button class="ana" id="dgBil">🔔 Bildirimleri aç</button>' : "") + "</div>" +
    '<div class="tablo-kap"><table><thead><tr><th>Personel</th><th>Atölye</th><th>Doğum günü</th><th>Kalan</th></tr></thead><tbody>' +
    l.map(x => satir(x.k, dgGun(x.t), dgKala(x))).join("") + yok.map(p => satir(p, "Yazılmamış, yazmak için tıkla", "")).join("") + "</tbody></table></div>";
  $$("#icerik [data-id]").forEach(t => t.onclick = () => personelPencere(+t.dataset.id));
  const d = $("#dgBil"); if (d) d.onclick = async () => {
    if (Notification.permission === "default") { try { await Notification.requestPermission(); } catch (e) {} }
    if (Notification.permission === "denied") alert("Bildirim bu programda engelli. Üstteki ⋮ ya da adres çubuğunun solundaki simgeye bas, Bildirimler için İzin ver seç, sonra programı yenile.");
    dgBildir(); SAYFALAR.dogum();
  };
};
// Windows bildirimi: program açıkken dakikada bir bakar, her kişi için bir kez haber verir
function dgBildir() {
  if (!window.__veriHazir || !atolyeMi() || !window.Notification || Notification.permission !== "granted") return;
  if (V.ayarlar && V.ayarlar.kilit && typeof kilitAcikMi === "function" && !kilitAcikMi()) return;
  let g = []; try { g = JSON.parse(localStorage.getItem("__tp_dogum")) || []; } catch (e) {}
  const b = bugun(), n0 = g.length; g = g.filter(a => a.slice(0, 10) >= b); let yaz = g.length !== n0;
  dgYakin().forEach(x => {
    const a = x.t + "|" + x.k.id; if (g.includes(a)) return;
    try {
      const n = new Notification("🎂 " + dgYaz(x) + " doğum günü", { body: dgKisi(x.k), icon: "formlar/tp-192.png", tag: "tp-dogum-" + a, requireInteraction: true });
      n.onclick = () => { window.focus(); location.hash = "#dogum"; n.close(); }; g.push(a); yaz = true;
    } catch (e) {}
  });
  if (yaz) try { localStorage.setItem("__tp_dogum", JSON.stringify(g)); } catch (e) {}
}
setInterval(dgBildir, 60000); setTimeout(dgBildir, 6000);

/* ---------- sayfa geçişi ----------
   Basılan kart ile açılan sayfa aynı adı ("kutu") taşır; tarayıcı birini ötekine dönüştürür. Dönüşte tersi olur.
   Tarayıcı desteklemiyorsa ya da Windows'ta animasyonlar kapalıysa sayfa eskisi gibi hemen açılır. */
let grSira = 0, grOnceki = "ana";
function grGec(ciz) {
  const yeni = (location.hash || "#ana").slice(1).split("/")[0], eski = grOnceki, ic = document.getElementById("icerik");
  grOnceki = yeni;
  if (!document.body.classList.contains("yeni") || yeni === eski) { ciz(); return; }
  const cizBas = () => { ciz(); ic.scrollTop = 0; };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { cizBas(); return; }
  const no = ++grSira, kart = ad => ic.querySelector('[data-gr="' + ad + '"]');
  const temizle = () => { ic.style.viewTransitionName = ""; ic.querySelectorAll("[data-gr]").forEach(k => { k.style.viewTransitionName = ""; }); };
  temizle();
  (kart(yeni) || ic).style.viewTransitionName = "kutu";
  const t = document.startViewTransition(() => { temizle(); cizBas(); if (no === grSira) (kart(eski) || ic).style.viewTransitionName = "kutu"; });
  t.ready.catch(() => {});
  t.finished.catch(() => {}).then(() => { if (no === grSira) temizle(); });
}
