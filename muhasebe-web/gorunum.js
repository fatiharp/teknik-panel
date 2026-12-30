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
  if (ma) ma.textContent = a ? "🏠 Ana Sayfa" : "🏠 Ana Sayfa / İzinler";
}

/* ---------- ana sayfa kartları ---------- */
let grAzalan = null, grAzZaman = 0, grAzIs = null;   // depo internetten okunur: arkadan gelir, 1 dakika bellekte kalır
function grAnaMi() { return (location.hash || "#ana") !== "#izinler"; }
function grKart(sayfa, simge, ad, sayi_, satirlar, uyar) {
  return '<a class="gr-kart' + (uyar ? " gr-uyar" : "") + '" href="#' + sayfa + '" data-gr="' + sayfa + '"><span class="gr-ad">' + simge + " " + ad + '</span><span class="gr-sayi">' + sayi_ + '</span><span class="gr-alt">' +
    satirlar.filter(Boolean).slice(0, 2).map(x => "<span>" + esc(x) + "</span>").join("") + "</span></a>";
}
function grAzalanKart() {
  const l = grAzalan;
  return grKart("depo", "🏭", "Azalan malzeme", l ? l.length : "…", l ? (l.length ? l.slice(0, 2).map(u => u.ad + ", " + dpSayi(u.stok) + " " + (u.birim || "")) : ["Asgarinin altında malzeme yok"]) : ["Depo okunuyor"], l && l.length);
}
function grKartlar() {
  const b = bugun(), d = new Date();
  const izin = V.izinler.filter(i => i.baslangic <= b && i.isBasi > b), kisi = i => (personelBul(i.personelId) || { ad: "" }).ad;
  const donecek = izin.filter(i => i.isBasi <= gunEkle(b, 7)).length, yaklasan = V.izinler.filter(i => i.baslangic > b && i.baslangic <= gunEkle(b, 14)).length;
  const tamir = V.tamir.filter(tmAcik), emanet = V.emanet.filter(emAcik);
  const cmt = gunEkle(b, d.getDay() === 0 ? -1 : 6 - d.getDay()), paz = gunEkle(cmt, 1);
  const mesai = V.mesai.filter(m => (m.tarih === cmt || m.tarih === paz) && (m.durum === "plan" || m.durum === "geldi") && personelBul(m.personelId));
  const gunSay = t => mesai.filter(m => m.tarih === t).length;
  setTimeout(grAzalanOku, 0);
  return '<header class="gr-serit"><div><div class="gr-baslik">' + esc(sef("sefAdi")) + '</div><div class="gr-tarih">İşletmeler Müdürlüğü, ' + d.getDate() + " " + d.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) + " " + GUNLER[d.getDay()] +
    '</div></div><img src="formlar/logo_sosyal_tesisler_yeni.png" alt="İBB Sosyal Tesisleri"></header><div class="gr-kartlar">' +
    grKart("izinler", "🌴", "Bugün izinde", izin.length, [izin.slice(0, 2).map(kisi).filter(Boolean).join(", ") + (izin.length > 2 ? " ve " + (izin.length - 2) + " kişi" : ""), "7 günde dönecek: " + donecek]) +
    grAzalanKart() +
    grKart("tamir", "🔧", "Atölyede tamirde", tamir.length, tamir.length ? tamir.slice(0, 2).map(m => tmEt(m) + ", " + tmBaslik(m)) : ["Tamirde malzeme yok"]) +
    grKart("emanet", "🎪", "Dışarıdaki emanet", emanet.length, emanet.length ? emanet.slice(0, 2).map(r => r.birim || "") : ["Dışarıda malzeme yok"]) +
    grKart("mesai", "⏱", "Hafta sonu mesaisi", new Set(mesai.map(m => m.personelId)).size, ["Cumartesi: " + gunSay(cmt) + " kişi", "Pazar: " + gunSay(paz) + " kişi"]) +
    grKart("personel", "👥", "Aktif personel", V.personel.filter(p => p.aktif).length, ["14 günde izne çıkacak: " + yaklasan]) + "</div>";
}
async function grAzalanOku() {
  if (grAzalan && Date.now() - grAzZaman < 6e4) return;
  let hata = "";
  try {
    if (!grAzIs) grAzIs = (async () => { if (!(await sbGiris())) throw new Error("Görmek için Depo sayfasını aç"); return dpAzalanlar(await dpStokYerli()).sort((a, b) => (a.stok - dpMin(a)) - (b.stok - dpMin(b))); })().finally(() => { grAzIs = null; });
    grAzalan = await grAzIs; grAzZaman = Date.now();
  } catch (e) { hata = "Depo okunamadı, açmak için tıkla"; }
  const k = document.querySelector('.gr-kart[data-gr="depo"]'); if (!k) return;
  k.outerHTML = grAzalan ? grAzalanKart() : grKart("depo", "🏭", "Azalan malzeme", "?", [hata]);
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest('.gr-kart[data-gr="depo"]')) dpSekme = "azalan"; });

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
  const no = ++grSira, kart = ad => ic.querySelector('.gr-kart[data-gr="' + ad + '"]');
  const temizle = () => { ic.style.viewTransitionName = ""; ic.querySelectorAll(".gr-kart").forEach(k => { k.style.viewTransitionName = ""; }); };
  temizle();
  (kart(yeni) || ic).style.viewTransitionName = "kutu";
  const t = document.startViewTransition(() => { temizle(); cizBas(); if (no === grSira) (kart(eski) || ic).style.viewTransitionName = "kutu"; });
  t.ready.catch(() => {});
  t.finished.catch(() => {}).then(() => { if (no === grSira) temizle(); });
}
