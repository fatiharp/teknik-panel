/* TEKNİK PANEL — masaüstü programı arayüzü
   Veriler sunucu.ps1 üzerinden Belgeler\TeknikPanel\veri\*.json dosyalarında tutulur. */
"use strict";

const V = { personel: [], izinler: [], bakiye: [], tatiller: [], giris: [], tesisler: [], mesai: [], mesai_devir: [], zimmet: [], emanet: [], emanet_urun: [], cihaz: [], cihaz_foto: {}, ic_talep: [], depo_min: {}, is_kaza: [], uniforma: [], uniforma_foto: {}, tamir: [], tamir_foto: {}, ayarlar: {} };
const GIRIS_LINK = "https://personel.ibb.istanbul/";
async function panoyaKopyala(metin, dugme) {
  if (!metin) { bildir("Kopyalanacak bir şey yok.", true); return; }
  try { await navigator.clipboard.writeText(metin); }
  catch (e) { const t = document.createElement("textarea"); t.value = metin; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e2) {} t.remove(); }
  if (dugme) { const e = dugme.textContent; dugme.textContent = "✓"; setTimeout(() => { dugme.textContent = e; }, 1200); }
  bildir("Kopyalandı.");
}
let BILGI = {};
const IZIN_TURLERI = ["YILLIK İZİN", "ÜCRETSİZ İZİN", "FAZLA MESAİ İZNİ", "DİĞER İZİN / İDARİ İZİN", "ÖLÜM İZNİ", "EVLİLİK İZNİ", "BABALIK İZNİ", "MAZERET İZNİ", "SAĞLIK RAPORU"];
// Bu türlerde gün sayısı takvim günüdür (hafta sonu ve tatiller izne eklenmez)
const TAKVIM_GUNU = ["ÖLÜM İZNİ", "EVLİLİK İZNİ", "BABALIK İZNİ", "SAĞLIK RAPORU"];
// Puantaj kodları (Fatih'in puantaj şablonundaki gibi)
const IZIN_KOD = { "YILLIK İZİN": "Yİ", "SAĞLIK RAPORU": "R", "ÖLÜM İZNİ": "Öİ", "EVLİLİK İZNİ": "Eİ", "BABALIK İZNİ": "Bİ", "MAZERET İZNİ": "Mİ", "ÜCRETSİZ İZİN": "Üİ", "DİĞER İZİN / İDARİ İZİN": "İİ", "FAZLA MESAİ İZNİ": "HD" };
const PUANTAJ_KODLARI = [["X", "Çalıştı"], ["HT", "Hafta tatili (Pazar)"], ["AT", "Akdi tatil (Cumartesi)"], ["RT", "Resmi tatil"], ["Yİ", "Yıllık izin"], ["R", "Rapor"], ["Öİ", "Ölüm izni"], ["Eİ", "Evlilik izni"], ["Bİ", "Babalık izni"], ["Mİ", "Mazeret izni"], ["Üİ", "Ücretsiz izin"], ["İİ", "İdari / diğer izin"], ["HD", "Denkleştirme (fazla mesai) izni"], ["DVMZ", "Devamsızlık"]];
// Bir izinde o günün puantaj kodu: takvim günü sayılan izinlerde (ölüm, evlilik, babalık, rapor) her gün izin kodu;
// diğerlerinde (yıllık vb.) Cumartesi AT, Pazar HT, resmi tatil RT — bunlar izinden sayılmaz.
function izinGunKodu(iz, t) {
  const kod = IZIN_KOD[iz.tur] || "İİ";
  if (TAKVIM_GUNU.includes(iz.tur)) return kod;
  const g = tarihNesne(t).getDay();
  if (g === 0) return "HT";
  if (g === 6 && !V.ayarlar.cumartesiIsGunu) return "AT";
  if (tatilKume.has(t)) return "RT";
  return kod;
}
const RAPOR = "SAĞLIK RAPORU";
const FORM_ISARET = { "YILLIK İZİN": "C18", "ÜCRETSİZ İZİN": "C19", "FAZLA MESAİ İZNİ": "C20", "DİĞER İZİN / İDARİ İZİN": "C21",
  "ÖLÜM İZNİ": "H18", "EVLİLİK İZNİ": "H19", "BABALIK İZNİ": "H20", "MAZERET İZNİ": "H21" };
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

/* ---------------- yardımcılar ---------------- */
const $ = (s, k) => (k || document).querySelector(s);
const $$ = (s, k) => Array.from((k || document).querySelectorAll(s));
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function iki(n) { return (n < 10 ? "0" : "") + n; }
// Şeflik bilgileri (Ayarlar > Şeflik bilgileri). Ayarlarda şeflik adı yoksa Avrupa'nın bugünkü değerleri geçerli;
// başka şeflik (ör. Atölyeler) kendi adını girdiyse boş bırakılan alanlar Avrupa'dan doldurulmaz, boş kalır.
const SEF_VARSAYILAN = { sefAdi: "Avrupa Bakım Şefliği", sefFormAdi: "Avrupa Yakası Bakım Şefliği", izinAmiri: "Celal ARAL", isperBina: "FLORYA TEKNİK",
  cirakBirim: "Florya Sosyal Tesisi", cirakDahili: "3400", cirakImza1Ad: "Ömer ÇALIŞAN", cirakImza1Unvan: "Tesis Amiri", cirakImza2Ad: "Yalçın ŞAHİN", cirakImza2Unvan: "İşletmeler Müdür Yardımcısı", izinMudurYrd: "" };
function sef(k) {
  const a = V.ayarlar || {}, v = a[k];
  if (v != null && String(v).trim() !== "") return String(v).trim();
  return (a.sefAdi && String(a.sefAdi).trim()) ? (k === "sefFormAdi" ? String(a.sefAdi).trim() : atolyeMi() ? atolyeImza(k) : "") : SEF_VARSAYILAN[k];
}
// Atölye: izin formu imzaları boş bırakılırsa Birim İç Talep "Form bilgileri"ndeki imzalardan gelir ("… Birim Sorumlusu Ad SOYAD" → "Ad SOYAD")
function atolyeImza(k) {
  const ad = n => String((V.ayarlar || {})["icTalepImza" + n] || "").replace(/^.*(Sorumlusu|Yardımcısı)\s+/, "").trim();
  if (k === "izinAmiri" || k === "cirakImza1Ad") return ad(1);
  if (k === "izinMudurYrd" || k === "cirakImza2Ad") return ad(2);
  if (k === "cirakImza1Unvan") return ad(1) ? "Birim Sorumlusu" : "";
  if (k === "cirakImza2Unvan") return ad(2) ? "İşletmeler Şube Müdür Yardımcısı" : "";
  return "";
}
function sefBaslikYaz() {
  const s = document.querySelector("#yan .logo small"); if (s) s.textContent = sef("sefAdi"); document.title = "Teknik Panel – " + sef("sefAdi");
  // Atölye istemedi (2026-12-26): Saha Raporu ve Şeflikler arası sadece Atölyeler Şefliğinde menüde yok
  const m = document.getElementById("menuSaha"); if (m) m.hidden = atolyeMi() || !(V.ayarlar && V.ayarlar.sahaRaporu);
  const tr = document.getElementById("menuTransfer"); if (tr) tr.hidden = atolyeMi();
  const go = document.getElementById("grupOrtak"), gt = document.getElementById("grupTerzi"); if (go) go.hidden = atolyeMi(); if (gt) gt.hidden = !atolyeMi();
  const mp = document.querySelector('#menu a[data-sayfa="mesai"]'); if (mp) mp.textContent = atolyeMi() ? "⏱ Puantaj" : "⏱ Mesai";
  const ts = document.querySelector('#menu a[data-sayfa="tesisler"]'); if (ts) ts.textContent = atolyeMi() ? "🏢 Hizmet verilen kurumlar" : "🏢 Tesisler";
  const atl = trKucuk(sef("sefAdi")).includes("atölye");
  const e = document.getElementById("menuEmanet"); if (e) e.hidden = !(atl || (V.emanet && V.emanet.length));
  const cz = document.getElementById("menuCihaz"); if (cz) cz.hidden = !(atl || (V.cihaz && V.cihaz.length));
  const it = document.getElementById("menuIcTalep"); if (it) it.hidden = !(atl || (V.ic_talep && V.ic_talep.length));
  const ml = document.getElementById("menuImalat"); if (ml) ml.hidden = !atl;
  const mr = document.getElementById("menuMarangoz"); if (mr) mr.hidden = !atl;
  const tm = document.getElementById("menuTamir"); if (tm) tm.hidden = !(atl || (V.tamir && V.tamir.length));
  const tz = document.getElementById("menuTerzi"); if (tz) tz.hidden = !atl;
  const un = document.getElementById("menuUniforma"); if (un) un.hidden = !(atl || (V.uniforma && V.uniforma.length));
  if (typeof grUygula === "function") grUygula();   // atölyenin yeni görünümü (gorunum.js)
}
function tarihNesne(s) { if (!s) return null; const p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
function tarihMetin(d) { return d.getFullYear() + "-" + iki(d.getMonth() + 1) + "-" + iki(d.getDate()); }
function goster(s) { const d = tarihNesne(s); return d ? iki(d.getDate()) + "." + iki(d.getMonth() + 1) + "." + d.getFullYear() : ""; }
function gosterGun(s) { const d = tarihNesne(s); return d ? goster(s) + " " + GUNLER[d.getDay()].slice(0, 3) : ""; }
function bugun() { return tarihMetin(new Date()); }
function gunEkle(s, n) { const d = tarihNesne(s); d.setDate(d.getDate() + n); return tarihMetin(d); }
function sayi(n) { return (Math.round((+n || 0) * 10) / 10).toLocaleString("tr-TR"); }
function trBuyuk(s) { return String(s || "").toLocaleUpperCase("tr-TR"); }
function trKucuk(s) { return String(s || "").toLocaleLowerCase("tr-TR"); }
function dosyaAdi(s) { return String(s).replace(/[\\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim(); }
function yeniId(liste) { return liste.reduce((m, x) => Math.max(m, +x.id || 0), 0) + 1; }
function personelBul(id) { return V.personel.find(p => p.id === +id); }

let SURUM = {};
async function api(yol, govde, ekBaslik) { return DK.api(yol, govde, ekBaslik); }
async function kaydet(ad) {
  try {
    // Her zaman sürüm gönder: ekrandaki bilgi eskiyse sunucu kaydetmeyi reddeder (başkasının/Claude'un değişikliği ezilmesin)
    const c = await api("/api/kaydet/" + ad, JSON.stringify(V[ad], null, 1), { "X-Surum": SURUM[ad] || "yok" });
    SURUM[ad] = c.surum;
    const z = new Date();
    $("#durum").textContent = "Kaydedildi " + iki(z.getHours()) + ":" + iki(z.getMinutes());
    if (typeof xlPlan === "function") xlPlan(ad);   // ilgili Excel dosyası da güncellenir (excel.js)
    if (typeof grSayac === "function") grSayac();
    return true;
  } catch (e) { bildir("Kaydedilemedi: " + e.message, true); return false; }
}
let bildirimZaman;
function bildir(m, hata) {
  const b = $("#bildirim");
  b.textContent = m; b.className = hata ? "hata" : ""; b.hidden = false;
  clearTimeout(bildirimZaman); bildirimZaman = setTimeout(() => { b.hidden = true; }, hata ? 7000 : 3000);
}
function pencereAc(html) { $("#pencereKutu").classList.remove("pk-genis"); $("#pencereKutu").innerHTML = html; $("#pencere").hidden = false; const i = $("#pencereKutu input, #pencereKutu select"); if (i) i.focus(); }
function pencereKapat() { $("#pencere").hidden = true; $("#pencereKutu").innerHTML = ""; }
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#pencere").hidden) pencereKapat(); });

/* ---------------- izin hesapları ---------------- */
let tatilKume = new Set();
function tatilYenile() { tatilKume = new Set(V.tatiller.map(t => t.tarih)); }
function isGunu(s) {
  const g = tarihNesne(s).getDay();
  if (g === 0) return false;
  if (g === 6 && !V.ayarlar.cumartesiIsGunu) return false;
  return !tatilKume.has(s);
}
function isBasiHesapla(bas, gun, tur) {
  if (!bas || !(gun > 0)) return "";
  let x = bas;
  if (TAKVIM_GUNU.includes(tur)) {
    x = gunEkle(bas, Math.ceil(gun));
  } else {
    let kalan = gun;
    for (let i = 0; i < 1000 && kalan > 0; i++) { if (isGunu(x)) kalan -= 1; x = gunEkle(x, 1); }
  }
  // Raporda iş başı = başlangıç + gün (senin rapor takip tablondaki gibi); diğerlerinde ilk iş gününe kaydır
  if (tur !== RAPOR) for (let i = 0; i < 40 && !isGunu(x); i++) x = gunEkle(x, 1);
  return x;
}
function hakTablosu() { const h = V.ayarlar.izinHak || [18, 23, 28]; return [+h[0] || 18, +h[1] || 23, +h[2] || 28]; }
function varsayilanHak(p, yil) {
  const h = hakTablosu();
  if (!p || !p.iseGiris) return h[0];
  const kidem = yil - tarihNesne(p.iseGiris).getFullYear();
  if (kidem < 1) return 0;
  if (kidem < 5) return h[0];
  if (kidem < 15) return h[1];
  return h[2];
}
function kullanilan(pid, yil, haricId, oncesi) {
  return V.izinler.filter(i => i.personelId === pid && i.yil === yil && i.tur === "YILLIK İZİN" && i.id !== haricId &&
    (!oncesi || i.baslangic < oncesi)).reduce((t, i) => t + (+i.gun || 0), 0);
}
function bakiyeOku(pid, yil, derinlik) {
  const b = V.bakiye.find(x => x.personelId === pid && x.yil === yil);
  if (b) return { dev: +b.devreden || 0, hak: +b.hak || 0, onc: +b.onceki || 0, kayitVar: true };
  const p = personelBul(pid);
  let dev = 0;
  if ((derinlik || 0) < 3 && V.bakiye.some(x => x.personelId === pid && x.yil === yil - 1)) dev = Math.max(0, kalanIzin(pid, yil - 1, (derinlik || 0) + 1));
  return { dev, hak: varsayilanHak(p, yil), onc: 0, kayitVar: false };
}
function kalanIzin(pid, yil, derinlik) { const b = bakiyeOku(pid, yil, derinlik); return b.dev + b.hak - b.onc - kullanilan(pid, yil); }
function izinDurumu(iz) {
  const b = bugun();
  if (iz.baslangic > b) return { ad: "Bekliyor", sinif: "r-bekliyor" };
  if (iz.isBasi > b) return { ad: "İzinde", sinif: "r-izinde" };
  return { ad: "Döndü", sinif: "r-dondu" };
}
function suAnIzinde(pid) { const b = bugun(); return V.izinler.find(i => i.personelId === pid && i.baslangic <= b && i.isBasi > b); }

/* ---------------- sayfalar ---------------- */
const SAYFALAR = {};
function git() {
  const ad = (location.hash || "#ana").slice(1).split("/")[0];
  const f = SAYFALAR[ad] || SAYFALAR.ana;
  $$("#menu a").forEach(a => a.classList.toggle("secili", a.dataset.sayfa === ad));
  try { f(); } catch (e) { $("#icerik").innerHTML = '<div class="kutu eksi">Hata: ' + esc(e.message) + "</div>"; console.error(e); }
  if (typeof grSayac === "function") grSayac();   // menüdeki sayaçlar (gorunum.js)
}
window.addEventListener("hashchange", () => { if (typeof grGec === "function") grGec(git); else git(); });

// Ana Sayfa + İzinler tek sayfada: üstteki özet kutular
function izinKartlari() {
  if (atolyeMi() && typeof grKartlar === "function") return grAnaMi() ? grKartlar() : "";   // İzinler sayfasında sadece liste
  const b = bugun(), hafta = gunEkle(b, 7), iki_hafta = gunEkle(b, 14);
  const aktif = V.personel.filter(p => p.aktif).length;
  const izinde = V.izinler.filter(i => i.baslangic <= b && i.isBasi > b).length;
  const donecek = V.izinler.filter(i => i.baslangic <= b && i.isBasi > b && i.isBasi <= hafta).length;
  const yaklasan = V.izinler.filter(i => i.baslangic > b && i.baslangic <= iki_hafta).length;
  return '<div class="kartlar">' +
    '<div class="kart"><div class="sayi">' + aktif + '</div><div class="etiket">Aktif personel</div></div>' +
    '<div class="kart"><div class="sayi">' + izinde + '</div><div class="etiket">Şu an izinde</div></div>' +
    '<div class="kart"><div class="sayi">' + donecek + '</div><div class="etiket">7 gün içinde işe dönecek</div></div>' +
    '<div class="kart"><div class="sayi">' + yaklasan + '</div><div class="etiket">14 gün içinde izne çıkacak</div></div>' +
    "</div>";
}
SAYFALAR.ana = function () { SAYFALAR.izinler(); };

let personelArama = "", pasifGoster = false, personelGrup = "";
const GRUPLAR = [["BOĞAZİÇİ", "Boğaziçi Yönetim"], ["İSPER", "İsper"], ["ÇIRAK", "Çıraklar"], ["MEMUR", "Memur"], ["DİĞER", "Diğer"]];
// Telefonu tek biçimde göster: 0 5xx xxx xx xx
function telefonYaz(t) {
  let r = String(t || "").replace(/\D/g, "");
  if (r.length === 10 && r[0] === "5") r = "0" + r;
  return r.length === 11 ? r.replace(/(\d)(\d{3})(\d{3})(\d{2})(\d{2})/, "$1 $2 $3 $4 $5") : String(t || "");
}
// Beden ölçüleri (2026-11-29j, Fatih istedi): personel kaydında, toplu liste PDF (şirket şirket, çalışanlar)
const BEDEN_ALANLAR = [["bTisort", "Tişört"], ["bGomlek", "Gömlek"], ["bPantolon", "Pantolon"], ["bAyakkabi", "Ayakkabı"], ["bMont", "Yelek / mont"]];
function bedenPdf() {
  const ks = V.personel.filter(p => p.aktif);
  if (!ks.length) { bildir("Çalışan personel yok.", true); return; }
  const th = "border:1px solid #888;padding:5px 6px;background:#1F4E78;color:#fff;text-align:left", td = "border:1px solid #999;padding:5px 6px";
  const govde = GRUPLAR.map(g => [g, ks.filter(p => sirketKlasoru(p) === g[0]).sort((a, b) => a.ad.localeCompare(b.ad, "tr"))]).filter(x => x[1].length).map(([g, l]) =>
    '<div class="blok"><div class="bb"><b>' + esc(g[1]) + "</b> (" + l.length + " kişi)</div>" +
    '<table style="border-collapse:collapse;width:100%"><thead><tr><th style="' + th + ';width:28px">S.N</th><th style="' + th + '">ADI SOYADI</th><th style="' + th + '">BRANŞ</th>' +
    BEDEN_ALANLAR.map(b => '<th style="' + th + ';text-align:center">' + b[1].toLocaleUpperCase("tr-TR") + "</th>").join("") + "</tr></thead><tbody>" +
    l.map((p, i) => "<tr><td style=\"" + td + "\">" + (i + 1) + "</td><td style=\"" + td + "\">" + esc(p.ad) + "</td><td style=\"" + td + "\">" + esc(p.gorev || "") + "</td>" +
      BEDEN_ALANLAR.map(b => '<td style="' + td + ';text-align:center">' + esc(p[b[0]] || "") + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>").join("");
  const bas = '<div style="text-align:center;margin-bottom:10px"><div style="font-size:13pt;font-weight:bold">İŞLETMELER MÜDÜRLÜĞÜ – ' + esc(sef("sefAdi") || "") + '</div><div style="font-size:12pt">PERSONEL BEDEN ÖLÇÜLERİ LİSTESİ</div><div style="font-size:9pt;color:#555">' + goster(bugun()) + "</div></div>";
  tgYazdir("BEDEN LISTESI " + goster(bugun()), bas + govde, true);
}
SAYFALAR.personel = function () {
  const yil = new Date().getFullYear();
  $("#icerik").innerHTML =
    '<div class="ust"><h1>Personel</h1><input class="ara" id="ara" placeholder="Ara: ad, sicil, branş, telefon…" value="' + esc(personelArama) + '">' +
    '<button id="bedenPdf">👕 Beden listesi PDF</button> <button class="ana" id="yeni">+ Yeni personel</button></div>' +
    '<div class="ust" style="margin-top:-4px"><div class="sekmeler" id="gruplar"></div>' +
    '<label class="not" style="margin-left:auto"><input type="checkbox" id="pasif"' + (pasifGoster ? " checked" : "") + "> Ayrılanları da göster</label></div>" +
    '<div id="liste"></div>';
  const ciz = () => {
    const a = trKucuk(personelArama);
    const hepsi = V.personel.filter(p => pasifGoster || p.aktif);
    const l = hepsi.filter(p => (!personelGrup || sirketKlasoru(p) === personelGrup) &&
      (!a || trKucuk([p.ad, p.sicil, p.bina, p.telefon, p.gorev, p.kadro, p.sirket, p.statu].join(" ")).includes(a)))
      .sort((x, y) => x.ad.localeCompare(y.ad, "tr"));
    $("#gruplar").innerHTML = '<button data-g=""' + (!personelGrup ? ' class="secili"' : "") + ">Tümü (" + hepsi.length + ")</button>" +
      GRUPLAR.filter(g => hepsi.some(p => sirketKlasoru(p) === g[0])).map(g => '<button data-g="' + g[0] + '"' + (personelGrup === g[0] ? ' class="secili"' : "") + ">" + g[1] +
        " (" + hepsi.filter(p => sirketKlasoru(p) === g[0]).length + ")</button>").join("");
    $$("#gruplar [data-g]").forEach(b => b.onclick = () => { personelGrup = b.dataset.g; ciz(); });
    const satir = p => {
      const b = bakiyeOku(p.id, yil), k = kalanIzin(p.id, yil), iz = suAnIzinde(p.id), bilgi = p.iseGiris || b.kayitVar;
      const renk = !bilgi ? "k-yok" : k <= 0 ? "k-kirmizi" : k < 10 ? "k-turuncu" : "k-yesil";
      const durum = !p.aktif ? '<span class="rozet r-pasif">Ayrıldı</span>' : iz ? '<span class="rozet r-izinde">' + (iz.tur === "SAĞLIK RAPORU" ? "Raporlu" : "İzinde") + " · " + goster(iz.isBasi) + " dönüş</span>" : "";
      return '<tr class="tikla" data-id="' + p.id + '"><td><div class="pad">' + esc(p.ad) + '</div><div class="palt">' + esc([p.gorev, p.statu].filter(Boolean).join(" · ")) + "</div></td>" +
        '<td class="sol-not">' + esc(p.sicil) + '</td><td class="tel">' + esc(telefonYaz(p.telefon)) + "</td>" +
        '<td class="sag"><span class="kalan ' + renk + '">' + (bilgi ? sayi(k) + " gün" : "bilgi yok") + "</span></td><td>" + durum + "</td></tr>";
    };
    const gruplar = GRUPLAR.map(g => [g, l.filter(p => sirketKlasoru(p) === g[0])]).filter(x => x[1].length);
    $("#liste").innerHTML = l.length ? gruplar.map(([g, ks]) =>
      '<div class="kutu pgrup"><div class="pbas"><h2>' + g[1] + '</h2><span class="not">' + ks.length + " kişi</span></div>" +
      '<table class="ptablo"><colgroup><col style="width:38%"><col style="width:12%"><col style="width:18%"><col style="width:12%"><col style="width:20%"></colgroup>' +
      '<thead><tr><th>Ad Soyad</th><th>Sicil</th><th>Telefon</th><th class="sag">Kalan izin</th><th>Durum</th></tr></thead><tbody>' + ks.map(satir).join("") + "</tbody></table></div>").join("")
      : '<div class="kutu bos">Kayıt bulunamadı.</div>';
    $$("#liste [data-id]").forEach(t => t.onclick = () => personelPencere(+t.dataset.id));
  };
  $("#ara").oninput = e => { personelArama = e.target.value; ciz(); };
  $("#pasif").onchange = e => { pasifGoster = e.target.checked; ciz(); };
  $("#yeni").onclick = () => personelPencere(null);
  $("#bedenPdf").onclick = bedenPdf;
  ciz();
  $("#ara").focus();
};

/* Kişinin klasöründeki evraklar: 4-PERSONEL\<ŞİRKET>\<AD SOYAD>\İZİN · RAPOR · TUTANAK · ÖZLÜK · BORDRO */
const BELGE_GRUPLARI = ["İZİN", "RAPOR", "TUTANAK", "ÖZLÜK", "BORDRO"];
let belgeGrubu = "İZİN";
function belgeSimge(ad) { const u = (ad.split(".").pop() || "").toLowerCase(); return u === "pdf" ? "📕" : /jpe?g|png|jfif|tiff?/.test(u) ? "🖼" : /xlsx?|xls/.test(u) ? "📗" : /docx?/.test(u) ? "📘" : "📄"; }
async function kisiBelgeleri(p) {
  const kutu = $("#pBelge"); if (!kutu) return;
  let c;
  try { c = await api("/api/kisi-belgeler", { ad: p.ad, sirket: sirketKlasoru(p) }); } catch (e) { kutu.innerHTML = '<h2>📁 Belgeler</h2><div class="eksi">' + esc(e.message) + "</div>"; return; }
  const klasor = c.klasor || (BILGI.personelKlasoru + "\\" + sirketKlasoru(p) + "\\" + dosyaAdi(p.ad));
  const l = [].concat(c.belgeler || []);
  const gruplar = BELGE_GRUPLARI.concat(Array.from(new Set(l.map(b => b.grup).filter(g => g && !BELGE_GRUPLARI.includes(g)))));
  if (l.some(b => !b.grup)) gruplar.push("");
  if (!gruplar.includes(belgeGrubu)) belgeGrubu = gruplar[0];
  // RAPOR bölümüne yüklenen dosyanın adı için tarih/gün: son 14 gündeki rapor kaydından, yoksa bugün / 1 gün
  const sonRapor = V.izinler.filter(i => i.personelId === p.id && i.tur === RAPOR && i.baslangic >= gunEkle(bugun(), -14)).sort((a, b) => a.baslangic < b.baslangic ? 1 : -1)[0];
  const rv = { t: sonRapor ? sonRapor.baslangic : bugun(), g: sonRapor ? +sonRapor.gun || 1 : 1 };
  const raporOrnek = () => (rv.t ? dosyaAdi(raporDosyaAdi(rv.t, p.ad, rv.g || 1)) : "—") + ".jpeg / .pdf";
  const ciz = () => {
    const secili = l.filter(b => b.grup === belgeGrubu).sort((a, b) => a.tarih < b.tarih ? 1 : -1);
    kutu.innerHTML =
      '<div class="ust" style="margin-bottom:6px"><h2 style="margin:0;flex:1">📁 Belgeler</h2>' + (c.klasor ? '<button class="kucuk" id="bKlasor">📂 Klasörü aç</button>' : "") + "</div>" +
      '<div class="sekmeler" style="margin-bottom:8px">' + gruplar.map(g => '<button class="kucuk' + (g === belgeGrubu ? " secili" : "") + '" data-bg="' + esc(g) + '">' + (g || "Diğer") +
        " (" + l.filter(b => b.grup === g).length + ")</button>").join("") + "</div>" +
      (secili.length ? '<div style="max-height:240px;overflow:auto;border:1px solid var(--cizgi);border-radius:8px"><table><tbody>' + secili.map((b, n) =>
        '<tr class="tikla" data-b="' + n + '"><td style="width:28px">' + belgeSimge(b.ad) + "</td><td>" + esc(b.ad) +
        (b.alt && b.alt !== b.grup ? '<div class="not">' + esc(b.alt.replace(b.grup + "\\", "")) + "</div>" : "") + '</td><td class="not" style="white-space:nowrap">' + goster(b.tarih) + '</td><td class="sag" style="width:44px"><button class="kucuk tehlike" data-bsl="' + n + '" title="Sil (dosya kalıcı silinir)">🗑</button></td></tr>').join("") + "</tbody></table></div>"
        : '<div class="not" style="padding:8px 0">' + (c.klasor ? "Bu bölümde belge yok." : "Bu kişinin henüz klasörü yok; ilk belgeyi eklediğinde oluşur.") + "</div>") +
      (belgeGrubu === "RAPOR" ? '<div class="form" style="grid-template-columns:1fr 1fr;margin-top:8px"><div><label>Rapor başlangıç tarihi</label><input type="date" id="bRTarih" value="' + esc(rv.t) + '"></div>' +
        '<div><label>Kaç gün</label><input type="number" id="bRGun" min="0.5" step="0.5" value="' + esc(rv.g) + '"></div>' +
        '<div class="tam not">Yüklenen rapor şu adla kaydedilir: <b id="bROrnek">' + esc(raporOrnek()) + "</b></div></div>" : "") +
      '<div id="bBirak" style="margin-top:8px;padding:12px;border:2px dashed #9cb3cc;border-radius:8px;text-align:center;background:#f7fafd" class="not">' +
      "📎 <b>" + (belgeGrubu || "Diğer") + '</b> bölümüne belge eklemek için dosyaları buraya sürükle ya da <label style="color:var(--mavi);text-decoration:underline;cursor:pointer">dosya seç<input type="file" id="bDosya" multiple hidden></label></div>';
    $$("[data-bg]", kutu).forEach(b => b.onclick = () => { belgeGrubu = b.dataset.bg; ciz(); });
    $$("[data-b]", kutu).forEach(t => t.onclick = () => belgeAc(secili[+t.dataset.b].yol));
    $$("[data-bsl]", kutu).forEach(x => x.onclick = async ev => {
      ev.stopPropagation();
      const b = secili[+x.dataset.bsl];
      const bagli = V.izinler.filter(i => (i.belgeler || []).some(y => y.yol && DK.ayniYol(y.yol, b.yol)));
      if (!confirm("Bu belge silinsin mi?\n\n" + b.ad + (bagli.length ? "\n\nBu dosya " + bagli.length + " izin kaydına bağlı; o kayıtlardan çıkarılacak (izin kayıtlarının kendisi silinmez)." : "") +
        "\n\n⚠ Dosya kişinin klasöründen KALICI olarak silinir, geri alınamaz.")) return;
      try {
        if (bagli.length) { bagli.forEach(i => { i.belgeler = i.belgeler.filter(y => !(y.yol && DK.ayniYol(y.yol, b.yol))); }); if (!(await kaydet("izinler"))) return; }
        await DK.dosyaSil(b.yol);
        bildir("Belge silindi.");
      } catch (e) { bildir("Silinemedi: " + e.message, true); }
      kisiBelgeleri(p);
    });
    if (c.klasor) $("#bKlasor").onclick = () => belgeAc(c.klasor);
    if (belgeGrubu === "RAPOR") {
      const guncelle = () => { rv.t = $("#bRTarih").value; rv.g = +$("#bRGun").value || 1; $("#bROrnek").textContent = raporOrnek(); };
      $("#bRTarih").oninput = guncelle; $("#bRGun").oninput = guncelle;
    }
    const yukle = async dosyalar => {
      if (belgeGrubu === "RAPOR" && !rv.t) { bildir("Önce rapor başlangıç tarihini gir.", true); return; }
      let n = 0;
      for (const d of Array.from(dosyalar || [])) {
        const uzanti = (d.name.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
        const hedef = belgeGrubu === "RAPOR"
          ? klasor + "\\RAPOR\\" + dosyaAdi(raporDosyaAdi(rv.t, p.ad, rv.g || 1)) + uzanti
          : klasor + (belgeGrubu ? "\\" + belgeGrubu : "") + "\\" + dosyaAdi(belgeDosyaAdi(p.ad, d.name)) + uzanti;
        try {
          const r = await DK.dosyaYazResp(hedef, d);
          const j = await r.json(); if (!r.ok || j.hata) throw new Error(j.hata || r.status); n++;
        } catch (e) { bildir(d.name + " eklenemedi: " + e.message, true); }
      }
      if (n) { bildir(n + " belge eklendi."); kisiBelgeleri(p); }
    };
    $("#bDosya").onchange = e => yukle(e.target.files);
    const z = $("#bBirak");
    z.ondragover = e => { e.preventDefault(); z.style.background = "#e3effb"; };
    z.ondragleave = () => { z.style.background = "#f7fafd"; };
    z.ondrop = e => { e.preventDefault(); z.style.background = "#f7fafd"; yukle(e.dataTransfer.files); };
  };
  ciz();
}

function personelPencere(id) {
  const p = id ? personelBul(id) : { id: 0, ad: "", sicil: "", tc: "", iseGiris: "", kadro: "", gorev: "", sirket: "", statu: "", bina: "", mudurluk: "İŞLETMELER MÜDÜRLÜĞÜ", telefon: "", adres: "", aktif: true, aciklama: "" };
  const secenek = (alanAdi) => Array.from(new Set(V.personel.map(x => x[alanAdi]).filter(Boolean))).sort((a, b) => a.localeCompare(b, "tr")).map(v => '<option value="' + esc(v) + '">').join("");
  const yil = new Date().getFullYear();
  const alan = (ad, etiket, tip, tam) => '<div' + (tam ? ' class="tam"' : "") + '><label>' + etiket + '</label><input name="' + ad + '" type="' + (tip || "text") + '" value="' + esc(p[ad]) + '"></div>';
  const bk = id ? bakiyeOku(id, yil) : null;
  const gecmis = id ? V.izinler.filter(i => i.personelId === id).sort((a, c) => a.baslangic < c.baslangic ? 1 : -1) : [];
  pencereAc(
    '<div class="pk-duzen"><aside class="pk-kart" id="pkKart"></aside><div class="pk-sag">' +
    "<h2>" + (id ? esc(p.ad) : "Yeni personel") + "</h2>" +
    '<form id="pf" class="form pk-form" autocomplete="off">' +
    alan("ad", "Adı soyadı *") + alan("sicil", "Sicil no") + alan("tc", "T.C. kimlik no") + alan("iseGiris", "İşe giriş tarihi", "date") +
    alan("gorev", "Branş / yaptığı iş (ör. ELEKTRİK)") + alan("kadro", "Kadro (ör. USTA YARDIMCISI)") +
    '<div><label>Şirket</label><input name="sirket" list="dlSirket" value="' + esc(p.sirket) + '"><datalist id="dlSirket">' + secenek("sirket") + "</datalist></div>" +
    '<div><label>Statü</label><input name="statu" list="dlStatu" value="' + esc(p.statu) + '"><datalist id="dlStatu">' + secenek("statu") + "</datalist></div>" +
    alan("bina", "Çalıştığı bina") + alan("mudurluk", "Müdürlük") +
    alan("telefon", "Telefon") + '<div><label>Durum</label><select name="aktif"><option value="1"' + (p.aktif ? " selected" : "") + '>Çalışıyor</option><option value="0"' + (!p.aktif ? " selected" : "") + ">Ayrıldı</option></select></div>" +
    alan("babaAdi", "Baba adı") + alan("dogumYeriYili", "Doğum yeri / yılı (ör. Kahramanmaraş / 2006)") + alan("ogrenim", "Öğrenim durumu") + (atolyeMi() ? alan("dogumTarihi", "Doğum tarihi", "date") : "") +
    '<div class="tam"><h3 class="pk-bas">👕 Beden ölçüleri</h3><div class="pk-beden">' + BEDEN_ALANLAR.map(b => alan(b[0], b[1])).join("") + "</div></div>" +
    '<div class="tam pk-iki">' + alan("adres", "Adres") + alan("aciklama", "Not") + "</div>" +
    (id ? '<div class="tam"><h2 style="margin-top:8px">' + yil + ' yıllık izin bakiyesi</h2><div class="form" style="grid-template-columns:repeat(3,1fr)">' +
      '<div><label>Önceki yıldan devreden</label><input name="b_dev" type="number" step="0.5" value="' + bk.dev + '"></div>' +
      '<div><label>Bu yıl hak edilen</label><input name="b_hak" type="number" step="0.5" value="' + bk.hak + '"></div>' +
      '<div><label>Program dışında kullanılan</label><input name="b_onc" type="number" step="0.5" value="' + bk.onc + '"></div></div>' +
      '<div class="ozet"><span>Bu yıl programda girilen yıllık izin: <b>' + sayi(kullanilan(id, yil)) + '</b> gün</span><span>Kalan: <b id="kalanGoster">' + sayi(kalanIzin(id, yil)) + "</b> gün</span></div>" +
      (bk.kayitVar ? "" : '<div class="not">Bu yıl için bakiye kaydı yok; değerler kıdeme göre hesaplandı. Kaydet\'e basınca kaydedilir.</div>') + "</div>" : "") +
    "</form>" +
    (id ? '<h2 style="margin-top:16px">İzin geçmişi</h2>' + (gecmis.length
      ? '<table><thead><tr><th>Tür</th><th>Başlangıç</th><th class="sag">Gün</th><th>İş başı</th><th>Durum</th></tr></thead><tbody>' +
        gecmis.map(i => { const d = izinDurumu(i); return '<tr class="tikla" data-izin="' + i.id + '"><td>' + esc(i.tur) + "</td><td>" + goster(i.baslangic) + '</td><td class="sag">' + sayi(i.gun) + "</td><td>" + goster(i.isBasi) + '</td><td><span class="rozet ' + d.sinif + '">' + d.ad + "</span>" + (imzaliBelge(i) ? " 📎" : "") + "</td></tr>"; }).join("") + "</tbody></table>"
      : '<div class="not">Kayıtlı izin yok.</div>') : "") +
    (id ? (function () { const gr = V.giris.find(x => x.personelId === id) || {};
      return '<h2 style="margin-top:16px">🔐 İBB sistem girişi (mesai takibi)</h2>' +
        '<div class="form"><div><label>Kullanıcı adı</label><div style="display:flex;gap:6px"><input name="g_kullanici" value="' + esc(gr.kullanici || "") + '" autocomplete="off" style="flex:1"><button type="button" class="kucuk" id="gKopyaK" title="Kullanıcı adını kopyala">📋</button></div></div>' +
        '<div><label>Şifre</label><div style="display:flex;gap:6px"><input name="g_sifre" type="password" value="' + esc(gr.sifre || "") + '" autocomplete="new-password" style="flex:1"><button type="button" class="kucuk" id="gKopyaS" title="Şifreyi kopyala">📋</button><button type="button" class="kucuk" id="gGoster">👁 Göster</button></div></div>' +
        '<div class="tam"><a href="' + GIRIS_LINK + '" target="_blank" rel="noopener" class="ana" style="display:inline-block;text-decoration:none;padding:9px 16px">🔗 Giriş sayfasını aç (personel.ibb.istanbul)</a>' +
        ' <span class="not">Sayfa açılır, bilgileri buradan kopyalayıp girişini kendin yaparsın. Bu bilgiler bu bilgisayarda kalır, internete gitmez.</span></div></div>'; })() : "") +
    (id ? '<div id="pBelge" style="margin-top:16px"><h2>📁 Belgeler</h2><div class="not">Yükleniyor…</div></div>' : "") +
    "</div></div>" +
    '<div class="pencere-alt">' + (id ? '<button class="sol" id="pIzin">+ Bu kişiye izin gir</button>' : "") +
    '<button id="pIptal">Vazgeç</button><button class="ana" id="pKaydet">Kaydet</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  // Sol künye kartı (2026-12-01b): formdaki değerlerden canlı çizilir
  const kartCiz = () => {
    const f = $("#pf"); if (!f) return;
    const g = n => (f.elements[n] ? f.elements[n].value.trim() : "");
    const ad = g("ad"), bas = ad.split(/\s+/).filter(Boolean), harf = ((bas[0] || "?")[0] + (bas.length > 1 ? bas[bas.length - 1][0] : "")).toLocaleUpperCase("tr-TR");
    const aktif = g("aktif") !== "0", gir = g("iseGiris");
    let kidem = "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(gir)) { const ay = (new Date().getFullYear() - +gir.slice(0, 4)) * 12 + (new Date().getMonth() + 1 - +gir.slice(5, 7)); kidem = ay >= 12 ? Math.floor(ay / 12) + " yıl" + (ay % 12 ? " " + (ay % 12) + " ay" : "") : Math.max(0, ay) + " ay"; }
    const satir = (et, v) => v ? '<div class="pk-satir"><span>' + et + "</span><b>" + esc(v) + "</b></div>" : "";
    $("#pkKart").innerHTML = '<div class="pk-avatar">' + esc(harf) + '</div><div class="pk-ad">' + esc(ad || "Yeni personel") + "</div>" +
      '<div class="pk-alt">' + esc([g("gorev"), g("kadro")].filter(Boolean).join(" · ")) + "</div>" +
      '<div class="pk-durum ' + (aktif ? "" : "ayrildi") + '">' + (aktif ? "Çalışıyor" : "Ayrıldı") + "</div>" +
      satir("Sicil", g("sicil")) + satir("Kıdem", kidem) + satir("Şirket", g("sirket")) + satir("Bina", g("bina")) + satir("Telefon", g("telefon")) +
      (id ? satir("Kalan izin", sayi(kalanIzin(id, yil)) + " gün") : "");
  };
  kartCiz();
  $("#pf").addEventListener("input", kartCiz); $("#pf").addEventListener("change", kartCiz);
  $("#pIptal").onclick = pencereKapat;
  if (id) {
    $("#pIzin").onclick = () => izinPencere(null, id);
    $$("#pencereKutu [data-izin]").forEach(t => t.onclick = () => izinPencere(+t.dataset.izin));
    const gg = $("#gGoster"); if (gg) gg.onclick = () => { const i = $("[name=g_sifre]"); i.type = i.type === "password" ? "text" : "password"; gg.textContent = i.type === "password" ? "👁 Göster" : "🙈 Gizle"; };
    const gkk = $("#gKopyaK"); if (gkk) gkk.onclick = () => panoyaKopyala($("[name=g_kullanici]").value, gkk);
    const gks = $("#gKopyaS"); if (gks) gks.onclick = () => panoyaKopyala($("[name=g_sifre]").value, gks);
    kisiBelgeleri(p);
  }
  $("#pKaydet").onclick = async () => {
    const f = $("#pf"), g = n => f.elements[n].value.trim();
    if (!g("ad")) { bildir("Adı soyadı boş olamaz.", true); return; }
    const yeni = Object.assign({}, p, {
      ad: trBuyuk(g("ad")), sicil: g("sicil"), tc: g("tc"), iseGiris: g("iseGiris"), kadro: g("kadro"), gorev: g("gorev"), sirket: trBuyuk(g("sirket")), statu: trBuyuk(g("statu")),
      bina: g("bina"), mudurluk: g("mudurluk"), telefon: g("telefon"), adres: g("adres"), aciklama: g("aciklama"), aktif: g("aktif") === "1",
      babaAdi: g("babaAdi"), dogumYeriYili: g("dogumYeriYili"), ogrenim: g("ogrenim")
    });
    if (f.elements.dogumTarihi) yeni.dogumTarihi = g("dogumTarihi");
    BEDEN_ALANLAR.forEach(b => { const v = trBuyuk(g(b[0])); if (v) yeni[b[0]] = v; else delete yeni[b[0]]; });
    if (!id) { yeni.id = yeniId(V.personel); V.personel.push(yeni); }
    else V.personel[V.personel.findIndex(x => x.id === id)] = yeni;
    let bakiyeDegisti = false;
    if (id) {
      const dv = +g("b_dev") || 0, hk = +g("b_hak") || 0, on = +g("b_onc") || 0;
      if (!bk.kayitVar || dv !== bk.dev || hk !== bk.hak || on !== bk.onc) {
        const i = V.bakiye.findIndex(x => x.personelId === id && x.yil === yil);
        const kayit = { personelId: id, yil, devreden: dv, hak: hk, onceki: on, aciklama: i >= 0 ? V.bakiye[i].aciklama : "" };
        if (i >= 0) V.bakiye[i] = kayit; else V.bakiye.push(kayit);
        bakiyeDegisti = true;
      }
    }
    let girisDegisti = false;
    if (id) {
      const gkEl = $("[name=g_kullanici]"), gsEl = $("[name=g_sifre]");
      const gk = gkEl ? gkEl.value.trim() : "", gs = gsEl ? gsEl.value : "", i = V.giris.findIndex(x => x.personelId === id);
      const mevcut = i >= 0 ? V.giris[i] : null;
      if ((mevcut ? mevcut.kullanici : "") !== gk || (mevcut ? mevcut.sifre : "") !== gs) {
        if (gk || gs) { const kayit = { personelId: id, kullanici: gk, sifre: gs }; if (i >= 0) V.giris[i] = kayit; else V.giris.push(kayit); }
        else if (i >= 0) V.giris.splice(i, 1);
        girisDegisti = true;
      }
    }
    if (await kaydet("personel") && (!bakiyeDegisti || await kaydet("bakiye")) && (!girisDegisti || await kaydet("giris"))) { pencereKapat(); bildir("Kaydedildi."); git(); }
  };
}

const AYLAR = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];
let tabloYil = new Date().getFullYear();
// Excel'deki "İZİN TAKİP FORMU" gibi: kişi başına devreden, hak, ay ay kullanılan yıllık izin ve kalan
function izinTablosu() {
  const yil = tabloYil;
  const kisiler = V.personel.filter(p => p.aktif).sort((a, c) => (a.sirket || "").localeCompare(c.sirket || "", "tr") || a.ad.localeCompare(c.ad, "tr"));
  const gruplar = {};
  kisiler.forEach(p => { const g = p.sirket || "ŞİRKETİ GİRİLMEMİŞ"; (gruplar[g] = gruplar[g] || []).push(p); });
  const st = "padding:5px 6px;text-align:center;border:1px solid #d5dde6";
  let html = '<div class="ust" style="margin-bottom:8px"><span class="not">Yıl:</span><select id="tyil" style="width:auto">' +
    [yil - 1, yil, yil + 1].map(y => "<option" + (y === yil ? " selected" : "") + ">" + y + "</option>").join("") + "</select>" +
    '<span class="not">Sadece <b>yıllık izinler</b> sayılır; izin hangi ayda başladıysa o aya yazılır. "Ay belirsiz" = programa tarihli kaydı girilmemiş, bakiyeden düşülmüş günler.</span></div>';
  Object.keys(gruplar).forEach(g => {
    let topKalan = 0, topOnceki = 0;
    html += '<div class="kutu" style="padding:10px;overflow:auto"><h2>' + esc(g) + " — " + yil + " izin takip</h2>" +
      '<table style="font-size:12.5px;min-width:1340px"><thead><tr><th style="' + st + '">S.No</th><th style="' + st + ';text-align:left">Adı soyadı</th><th style="' + st + '">İşe giriş</th>' +
      '<th style="' + st + ';background:#fff3d6">' + (yil - 1) + "'den devreden</th><th style=\"" + st + ';background:#fff3d6">' + yil + " hak</th><th style=\"" + st + ';background:#fff3d6">Toplam</th>' +
      AYLAR.map(a => '<th style="' + st + '">' + a.slice(0, 3) + "</th>").join("") +
      '<th style="' + st + '">Ay belirsiz</th><th style="' + st + '">Kullanılan</th><th style="' + st + ';background:#e2f0d9">' + (yil - 1) + "'den kalan</th><th style=\"" + st + ';background:#c62828;color:#fff">KALAN</th></tr></thead><tbody>';
    gruplar[g].forEach((p, n) => {
      const b = bakiyeOku(p.id, yil), aylik = new Array(12).fill(0);
      V.izinler.filter(i => i.personelId === p.id && i.yil === yil && i.tur === "YILLIK İZİN").forEach(i => { aylik[tarihNesne(i.baslangic).getMonth()] += +i.gun || 0; });
      const kul = aylik.reduce((t, x) => t + x, 0) + b.onc, kalan = b.dev + b.hak - kul;
      // Program dışında kullanılan ama hangi ayda olduğu bilinen günler (bakiye.aylik: {"7":7,"9":4}) kendi ayına yazılır
      const br = V.bakiye.find(x => x.personelId === p.id && x.yil === yil), disAy = (br && br.aylik) || {};
      let disTop = 0; Object.keys(disAy).forEach(m => { const g = +disAy[m] || 0; if (+m >= 1 && +m <= 12) { aylik[+m - 1] += g; disTop += g; } });
      const belirsiz = Math.max(0, b.onc - disTop), oncekiKalan = Math.max(0, b.dev - kul);
      const bilgiYok = !p.iseGiris && !b.kayitVar;
      topKalan += bilgiYok ? 0 : kalan; topOnceki += bilgiYok ? 0 : oncekiKalan;
      const renk = bilgiYok ? "#eee" : kalan <= 5 ? "#f08a24" : "#3d8b3d";
      html += '<tr class="tikla" data-id="' + p.id + '"><td style="' + st + '">' + (n + 1) + '</td><td style="' + st + ';text-align:left;white-space:nowrap">' + esc(p.ad) + '</td><td style="' + st + '">' + goster(p.iseGiris) + "</td>" +
        '<td style="' + st + '">' + sayi(b.dev) + '</td><td style="' + st + '">' + sayi(b.hak) + '</td><td style="' + st + ';font-weight:700">' + sayi(b.dev + b.hak) + "</td>" +
        aylik.map(x => '<td style="' + st + (x ? ";background:#dbe9f7;font-weight:700" : "") + '">' + (x ? sayi(x) : "") + "</td>").join("") +
        '<td style="' + st + ';color:#777">' + (belirsiz ? sayi(belirsiz) : "") + '</td><td style="' + st + '">' + sayi(kul) + "</td>" +
        '<td style="' + st + ';background:#e2f0d9;font-weight:700">' + (bilgiYok ? "" : sayi(oncekiKalan)) + "</td>" +
        '<td style="' + st + ";background:" + renk + ";color:" + (bilgiYok ? "#777" : "#fff") + ';font-weight:700">' + (bilgiYok ? "bilgi yok" : sayi(kalan)) + "</td></tr>";
    });
    html += '<tr><td colspan="20" style="' + st + ';text-align:right;font-weight:700">Toplam personel: ' + gruplar[g].length + '</td><td style="' + st + ';font-weight:700">' + sayi(topOnceki) + '</td><td style="' + st + ';font-weight:700;color:#c62828">' + sayi(topKalan) + "</td></tr></tbody></table></div>";
  });
  return html;
}

let izinSekme = "izinde", izinArama = "";
// Ana sayfada emanet malzeme kutuları (26l, sadece atölye): dışarıda malzeme varsa görünür, tıklayınca Emanet açılır
function anaEmanet() {
  if (!atolyeMi() || typeof emKartlar !== "function" || (typeof grAnaMi === "function" && !grAnaMi())) return "";
  const k = emKartlar(emUrunDurum());
  return k ? '<a href="#emanet" class="ana-emanet" title="Emanet sayfasını aç"><h2>🎪 Emanet malzemeler</h2>' + k + "</a>" : "";
}
SAYFALAR.izinler = function () {
  const b = bugun(), yil = new Date().getFullYear();
  const sekmeler = [["izinde", "Şu an izinde"], ["yaklasan", "Yaklaşan"], ["yil", yil + " yılı"], ["tumu", "Tümü"], ["tablo", "📊 Ay ay tablo"]];
  const ust = izinKartlari();
  if (ust.includes("kr-var")) {   // atölye sahnesi bütün sayfayı kaplar, izin listesi İzinler sayfasında (2027-01-01e)
    $("#icerik").innerHTML = ust; $("#yeni").onclick = () => izinPencere(null); $("#wpDonus").onclick = () => izinDonusPenceresi(); return;
  }
  if (izinSekme === "tablo") {
    $("#icerik").innerHTML = ust + '<div class="ust"><h1>İzinler</h1><div class="sekmeler">' + sekmeler.map(s => '<button data-s="' + s[0] + '"' + (s[0] === izinSekme ? ' class="secili"' : "") + ">" + s[1] + "</button>").join("") +
      "</div></div>" + izinTablosu() + anaEmanet() + anaTerzi();
    $$("[data-s]").forEach(x => x.onclick = () => { izinSekme = x.dataset.s; SAYFALAR.izinler(); });
    $("#tyil").onchange = e => { tabloYil = +e.target.value; SAYFALAR.izinler(); };
    $$("[data-id]").forEach(t => t.onclick = () => personelPencere(+t.dataset.id));
    return;
  }
  $("#icerik").innerHTML = ust +
    '<div class="ust"><h1>İzinler</h1><div class="sekmeler">' + sekmeler.map(s => '<button data-s="' + s[0] + '"' + (s[0] === izinSekme ? ' class="secili"' : "") + ">" + s[1] + "</button>").join("") +
    '</div><input class="ara" id="ara" placeholder="Personel ara…" value="' + esc(izinArama) + '"><button class="ana" id="yeni">+ Yeni izin</button> <button id="wpDonus">📱 Dönüşleri paylaş</button></div>' +
    '<div class="tablo-kap"><table><thead><tr><th>Personel</th><th>İzin türü</th><th>Başlangıç</th><th class="sag">Gün</th><th>İş başı</th><th>Durum</th><th>İmzalı form</th><th></th></tr></thead><tbody id="liste"></tbody></table></div>' + anaEmanet() + anaTerzi();
  const ciz = () => {
    const a = trKucuk(izinArama);
    let l = V.izinler.filter(i => {
      if (izinSekme === "izinde") return i.baslangic <= b && i.isBasi > b;
      if (izinSekme === "yaklasan") return i.baslangic > b;
      if (izinSekme === "yil") return i.yil === yil;
      return true;
    }).filter(i => !a || trKucuk((personelBul(i.personelId) || {}).ad).includes(a));
    l.sort((x, y) => izinSekme === "yaklasan" ? (x.baslangic < y.baslangic ? -1 : 1) : (x.baslangic < y.baslangic ? 1 : -1));
    $("#liste").innerHTML = l.length ? l.map(i => {
      const p = personelBul(i.personelId) || { ad: "(silinmiş personel)" }, d = izinDurumu(i);
      return '<tr class="tikla" data-izin="' + i.id + '"><td><b>' + esc(p.ad) + "</b></td><td>" + esc(i.tur) + "</td><td>" + gosterGun(i.baslangic) + '</td><td class="sag">' + sayi(i.gun) +
        "</td><td>" + gosterGun(i.isBasi) + '</td><td><span class="rozet ' + d.sinif + '">' + (i.tur === RAPOR && d.ad === "İzinde" ? "Raporlu" : d.ad) + "</span></td><td>" +
        (imzaliBelge(i) ? '<button class="kucuk" data-imza="' + i.id + '">📎 Aç</button>' : '<span class="not">' + (i.baslangic <= b ? "⚠ yok" : "—") + "</span>") + "</td><td>" +
        (i.tur === RAPOR ? "" : '<button class="kucuk" data-form="' + i.id + '">📄 İzin formu</button> ') +
        '<button class="kucuk" data-wp="' + i.id + '" title="Bu izni WhatsApp\'ta paylaş">📱 Paylaş</button>' + "</td></tr>";
    }).join("") : '<tr><td colspan="8" class="bos">Bu listede izin yok.</td></tr>';
    $$("#liste [data-izin]").forEach(t => t.onclick = e => { if (!e.target.dataset.form && !e.target.dataset.imza && !e.target.dataset.wp) izinPencere(+t.dataset.izin); });
    $$("#liste [data-form]").forEach(t => t.onclick = () => atolyeMi() ? izinFormuBak(+t.dataset.form) : izinFormu(+t.dataset.form));
    $$("#liste [data-wp]").forEach(t => t.onclick = () => { const iz = V.izinler.find(x => x.id === +t.dataset.wp), p = personelBul(iz.personelId) || {}; formPaylasPrompt(iz, p, "📱 İzni WhatsApp'ta paylaş"); });
    $$("#liste [data-imza]").forEach(t => t.onclick = () => belgeAc(imzaliBelge(V.izinler.find(x => x.id === +t.dataset.imza)).yol));
  };
  $$("[data-s]").forEach(x => x.onclick = () => { izinSekme = x.dataset.s; SAYFALAR.izinler(); });
  $("#ara").oninput = e => { izinArama = e.target.value; ciz(); };
  $("#yeni").onclick = () => izinPencere(null);
  { const w = $("#wpDonus"); if (w) w.onclick = () => izinDonusPenceresi(); }
  ciz();
};

function izinPencere(id, pidVarsayilan, varsayilan) {
  const iz = id ? V.izinler.find(i => i.id === id) : Object.assign({ id: 0, personelId: pidVarsayilan || 0, tur: "YILLIK İZİN", yil: new Date().getFullYear(), baslangic: "", gun: "", isBasi: "", adres: "", aciklama: "" }, varsayilan || {});
  const kisiler = V.personel.filter(p => p.aktif || p.id === iz.personelId).sort((a, c) => a.ad.localeCompare(c.ad, "tr"));
  let isBasiElle = !!id;
  pencereAc(
    "<h2>" + (id ? "İzni düzenle" : "Yeni izin") + "</h2>" +
    '<form id="izf" class="form" autocomplete="off">' +
    '<div class="tam"><label>Personel *</label><select name="personelId"><option value="">— Personel seç —</option>' +
    kisiler.map(p => '<option value="' + p.id + '"' + (p.id === iz.personelId ? " selected" : "") + ">" + esc(p.ad) + (p.bina ? " — " + esc(p.bina) : "") + "</option>").join("") + "</select></div>" +
    '<div><label>İzin türü</label><select name="tur">' + IZIN_TURLERI.map(t => "<option" + (t === iz.tur ? " selected" : "") + ">" + t + "</option>").join("") + "</select></div>" +
    '<div><label>İzin yılı</label><input name="yil" type="number" value="' + iz.yil + '"></div>' +
    '<div><label>İzne çıkış tarihi *</label><input name="baslangic" type="date" value="' + esc(iz.baslangic) + '"></div>' +
    '<div><label id="gunEtiket">Kaç gün *</label><input name="gun" type="number" min="0.5" step="0.5" value="' + esc(iz.gun) + '"></div>' +
    '<div><label>İşe başlama tarihi (otomatik hesaplanır, değiştirebilirsin)</label><input name="isBasi" type="date" value="' + esc(iz.isBasi) + '"></div>' +
    '<div><label>&nbsp;</label><div class="not" id="isBasiGun"></div></div>' +
    '<div class="tam"><label>İzinde bulunacağı adres (boşsa personelin adresi yazılır)</label><input name="adres" value="' + esc(iz.adres) + '"></div>' +
    '<div><label>Yerine bakacak personel (çırak kâğıdında yazılır)</label><select name="yerineBakacak"><option value="">—</option>' +
    kisiler.map(p => "<option" + (p.ad === iz.yerineBakacak ? " selected" : "") + ">" + esc(p.ad) + "</option>").join("") + "</select></div>" +
    '<div><label>Not</label><input name="aciklama" value="' + esc(iz.aciklama) + '"></div>' +
    '<div class="tam" id="izOzet"></div></form>' + belgeBolumu(iz) +
    '<div class="pencere-alt">' + (id ? '<button class="sol tehlike" id="izSil">Sil</button>' : "") +
    '<button id="izIptal">Vazgeç</button><button id="izKaydet">Kaydet</button>' + (atolyeMi() ? '<button class="ana" id="izBak">👁 Formu gör</button>' : '<button class="ana" id="izKaydetForm">Kaydet + İzin formu</button>') + "</div>");
  const f = $("#izf"), g = n => f.elements[n].value;
  function guncelle() {
    const tur = g("tur"), gun = +g("gun"), bas = g("baslangic"), pid = +g("personelId");
    $("#gunEtiket").textContent = TAKVIM_GUNU.includes(tur) ? "Kaç gün * (takvim günü)" : "Kaç iş günü *";
    if (!isBasiElle) f.elements.isBasi.value = isBasiHesapla(bas, gun, tur);
    if (bas && !id) f.elements.yil.value = tarihNesne(bas).getFullYear();
    const ib = g("isBasi");
    $("#isBasiGun").textContent = ib ? "İşe başlama günü: " + GUNLER[tarihNesne(ib).getDay()] : "";
    let h = "";
    if (pid) {
      const yil = +g("yil"), b = bakiyeOku(pid, yil);
      const once = b.onc + kullanilan(pid, yil, iz.id);
      const bu = tur === "YILLIK İZİN" ? (gun || 0) : 0, kalan = b.dev + b.hak - once - bu;
      h = '<div class="ozet"><span>' + yil + " toplam hak: <b>" + sayi(b.dev + b.hak) + "</b> (devreden " + sayi(b.dev) + " + " + sayi(b.hak) + ")</span><span>Daha önce kullanılan: <b>" + sayi(once) +
        "</b></span>" + (tur === "YILLIK İZİN" ? "<span>Bu izin: <b>" + sayi(bu) + '</b></span><span>Kalan: <b class="' + (kalan < 0 ? "eksi" : "") + '">' + sayi(kalan) + "</b></span>" : "<span>Bu izin yıllık izinden düşmez.</span>") + "</div>";
      const cak = bas && ib && V.izinler.find(x => x.personelId === pid && x.id !== iz.id && x.baslangic < ib && x.isBasi > bas);
      if (cak) h += '<div class="eksi" style="margin-top:6px">⚠ Bu tarihlerde bu kişinin başka bir izni var: ' + esc(cak.tur) + " " + goster(cak.baslangic) + " – " + goster(cak.isBasi) + "</div>";
      if (kalan < 0 && tur === "YILLIK İZİN") h += '<div class="eksi" style="margin-top:6px">⚠ Yıllık izin bakiyesi yetmiyor.</div>';
    }
    $("#izOzet").innerHTML = h;
  }
  ["personelId", "tur", "baslangic", "gun", "yil"].forEach(n => f.elements[n].addEventListener("input", () => { if (n !== "yil" && n !== "personelId") isBasiElle = false; guncelle(); }));
  f.elements.isBasi.addEventListener("input", () => { isBasiElle = true; guncelle(); });
  guncelle();
  belgeOlaylari(iz, () => { izinPencere(id); git(); });
  $("#izIptal").onclick = pencereKapat;
  if (id) $("#izSil").onclick = async () => {
    const dosyalar = (iz.belgeler || []).map(b => b.yol).filter(Boolean);
    if (!confirm("Bu izin kaydı silinsin mi?" + (dosyalar.length ? "\n\nBağlı " + dosyalar.length + " dosya da kişinin klasöründen kaldırılacak:\n• " +
      dosyalar.map(y => y.split("\\").pop()).join("\n• ") + "\n\n⚠ Dosyalar KALICI olarak silinir, geri alınamaz." : ""))) return;
    V.izinler = V.izinler.filter(i => i.id !== id);
    if (!(await kaydet("izinler"))) return;
    let tasinan = 0, hata = "";
    for (const y of dosyalar) {
      if (belgeKullaniliyor(y)) continue;  // başka bir izin de bu dosyayı gösteriyorsa dokunma
      try { if (await DK.dosyaSil(y)) tasinan++; } catch (e) { hata = e.message; }
    }
    pencereKapat(); git();
    if (hata) bildir("İzin silindi ama bazı dosyalar silinemedi: " + hata, true);
    else bildir("İzin silindi" + (tasinan ? "; " + tasinan + " dosya da silindi." : "."));
  };
  // Yeni izinde eklenen dosyalar burada bekler; Kaydet'e basınca izinle birlikte yüklenir
  const bekleyen = [];
  if (!id) {
    const liste = () => {
      $("#bekleyenListe").innerHTML = bekleyen.length ? "<table><tbody>" + bekleyen.map((f, n) => "<tr><td>📎 " + esc(f.name) +
        '</td><td class="sag"><button class="kucuk tehlike" data-bkl="' + n + '" title="Listeden çıkar">✕</button></td></tr>').join("") + "</tbody></table>" : "Dosya eklenmedi.";
      $$("[data-bkl]").forEach(b => b.onclick = () => { bekleyen.splice(+b.dataset.bkl, 1); liste(); });
    };
    const ekle = fl => {
      for (const f of Array.from(fl || [])) {
        const uz = (f.name.match(/\.[a-z0-9]+$/i) || [""])[0].toLowerCase();
        if (![".pdf", ".jpg", ".jpeg", ".png", ".tif", ".tiff", ".jfif"].includes(uz)) { bildir(f.name + ": sadece PDF ya da resim eklenebilir.", true); continue; }
        bekleyen.push(f);
      }
      liste();
    };
    $("#bdosya").onchange = e => { ekle(e.target.files); e.target.value = ""; };
    const z = $("#birak");
    z.ondragover = e => { e.preventDefault(); z.style.background = "#e3effb"; };
    z.ondragleave = () => { z.style.background = "#f7fafd"; };
    z.ondrop = e => { e.preventDefault(); z.style.background = "#f7fafd"; ekle(e.dataTransfer.files); };
  }
  async function kaydetIzin(formDa, bak) {
    const pid = +g("personelId"), gun = +g("gun");
    if (!pid) { bildir("Personel seç.", true); return; }
    if (!g("baslangic")) { bildir("İzne çıkış tarihini gir.", true); return; }
    if (!(gun > 0)) { bildir("Gün sayısını gir.", true); return; }
    if (!g("isBasi") || g("isBasi") <= g("baslangic")) { bildir("İşe başlama tarihi izin başlangıcından sonra olmalı.", true); return; }
    const yeni = Object.assign({}, iz, { personelId: pid, tur: g("tur"), yil: +g("yil"), baslangic: g("baslangic"), gun, isBasi: g("isBasi"), adres: g("adres").trim(), aciklama: g("aciklama").trim(), yerineBakacak: g("yerineBakacak") });
    if (bak) return izinOnizle(yeni, kaydetIzin);
    if (!id) { yeni.id = yeniId(V.izinler); yeni.kayit = bugun(); V.izinler.push(yeni); }
    else V.izinler[V.izinler.findIndex(i => i.id === id)] = yeni;
    if (!await kaydet("izinler")) return;
    let eklenen = 0;
    if (bekleyen.length) { bildir("Dosyalar kaydediliyor…"); for (const f of bekleyen) { if (await belgeYukle(yeni.id, f)) eklenen++; } }
    pencereKapat(); git();
    if (eklenen < bekleyen.length) bildir("İzin kaydedildi ama " + (bekleyen.length - eklenen) + " dosya eklenemedi; izni açıp tekrar ekle.", true);
    else bildir("İzin kaydedildi" + (eklenen ? " ve " + eklenen + " dosya eklendi." : "."));
    if (formDa && yeni.tur !== RAPOR) izinFormu(yeni.id);
    izinKlasoreYaz(yeni, iz, formDa);
  }
  $("#izKaydet").onclick = () => kaydetIzin(false);
  if ($("#izBak")) $("#izBak").onclick = () => kaydetIzin(true, true);
  else $("#izKaydetForm").onclick = () => kaydetIzin(true);
}
/* İzin kaydedilince formu kişinin İZİN klasörüne de yazılır (atölye): Boğaziçi Excel, İsper ve çırak PDF. Formu olan ve değişmeyen izinde yeni dosya yazmaz. */
async function izinKlasoreYaz(iz, eski, formDa) {
  const p = personelBul(iz.personelId);
  if (!atolyeMi() || !DK.handle || !p || iz.tur === RAPOR) return;
  const pdf = isperMi(p) || cirakMi(p), tur = pdf ? "PDF form" : "Excel form";
  if (formDa && !pdf) return;   // Boğaziçi formunu izinFormu zaten yazıyor
  const ayni = ["personelId", "tur", "yil", "baslangic", "gun", "isBasi", "adres", "yerineBakacak"].every(a => String(eski[a] || "") === String(iz[a] || ""));
  if (ayni && (iz.belgeler || []).some(b => b.tur === tur)) return;
  try {
    const blob = pdf ? await izinFormPdf(iz, p) : await bogaziciFormu(iz, p, true);
    if (!blob) return;
    if (await izinFormTekYaz(iz, p, blob, tur)) bildir("İzin kaydedildi, formu klasöre yazıldı.");
  } catch (e) { bildir("İzin kaydedildi ama formu klasöre yazılamadı: " + e.message, true); }
}
/* Bir iznin klasörde tek formu olur (atölye): programın yazdığı eski form yenisiyle değişir.
   Excel'de elle değiştirilmiş forma dokunulmaz (Excel kaydedince inlineStr hücreler kalmaz); o zaman yanına yenisi yazılır. */
async function izinFormTekYaz(iz, p, blob, tur) {
  const programin = async b => {
    if (b.tur !== tur) return false;
    if (tur === "PDF form") return true;
    try { return (await (await JSZip.loadAsync(await DK.dosyaBlob(b.yol))).file("xl/worksheets/sheet1.xml").async("string")).includes('<c r="D8" s="353" t="inlineStr">'); } catch (e) { return false; }
  };
  const hedef = izinKlasoru(iz, p) + "\\" + dosyaAdi(izinDosyaAdi(iz, p)) + (tur === "PDF form" ? ".pdf" : ".xlsx"), eski = [];
  for (const b of iz.belgeler || []) if (await programin(b)) eski.push(b);
  const baskasinin = V.izinler.some(i => i.id !== iz.id && (i.belgeler || []).some(b => b.yol && DK.ayniYol(b.yol, hedef)));
  const r = await DK.dosyaYazResp(hedef, blob, !baskasinin && eski.some(b => DK.ayniYol(b.yol, hedef))), c = await r.json();
  if (!r.ok) throw new Error(c.hata || "yazılamadı");
  iz.belgeler = (iz.belgeler || []).filter(b => !eski.includes(b)).concat([{ tur, yol: c.dosya, tarih: bugun() }]);
  if (!(await kaydet("izinler"))) return false;
  for (const b of eski) if (!belgeKullaniliyor(b.yol)) { try { await DK.dosyaSil(b.yol); } catch (e) { bildir("Eski form silinemedi, açıksa kapat: " + e.message, true); } }
  return true;
}
// İsper / çırak formunun PDF dosyası (yazdırılan formun aynısı)
async function izinFormPdf(iz, p) {
  const G = 794, Y = 1123, O = 2, isper = isperMi(p), d = new DOMParser().parseFromString((isper ? isperFormu : cirakFormu)(iz, p, true), "text/html");
  let css = d.querySelector("style").textContent;
  if (isper) {
    const b = await (await fetch("formlar/isper_izin_formu.png")).blob();
    const veri = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => no(f.error); f.readAsDataURL(b); });
    css = css.replace(/url\([^)]*\)/, () => "url(" + veri + ")");
  }
  const sayfalar = isper ? [d.querySelector(".sayfa")] : [...d.body.children].filter(e => e.tagName === "DIV" && !e.classList.contains("arac")), resimler = [];
  for (const s of sayfalar) {
    const kap = document.createElement("div"), stil = document.createElement("style");
    kap.style.cssText = "width:" + G + "px;height:" + Y + "px;box-sizing:border-box;background:#fff;color:#000;font:13px/1.5 Arial,sans-serif;" + (isper ? "" : "padding:18mm");
    stil.textContent = css; kap.append(stil, document.importNode(s, true));
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + G * O + '" height="' + Y * O + '" viewBox="0 0 ' + G + " " + Y + '"><foreignObject x="0" y="0" width="' + G + '" height="' + Y + '">' + new XMLSerializer().serializeToString(kap) + "</foreignObject></svg>");
    await img.decode();
    const cv = document.createElement("canvas"); cv.width = G * O; cv.height = Y * O;
    const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
    const jb = await new Promise(ok => cv.toBlob(ok, "image/jpeg", 0.9));
    resimler.push({ bayt: new Uint8Array(await jb.arrayBuffer()), g: cv.width, y: cv.height });
  }
  return sahaPdfYaz(resimler, true);
}
/* Kaydetmeden önce doldurulmuş izin formunu gösterir (atölye) */
async function izinOnizle(iz, kaydetF, kayitli) {
  const p = personelBul(iz.personelId);
  if (iz.tur === RAPOR) { bildir("Sağlık raporunun izin formu yok, Kaydet’e bas.", true); return; }
  try {
    let ham;
    if (isperMi(p) || cirakMi(p)) {
      ham = (isperMi(p) ? isperFormu : cirakFormu)(iz, p, true).replace(/<script>[\s\S]*?<\/script>/, "").replace(/<div class="arac">[\s\S]*?<\/div>/, "");
      if (!isperMi(p)) ham = ham.replace("</style>", "body{padding:18mm;box-sizing:border-box}.sayfa2{margin-top:40px;border-top:2px dashed #999;padding-top:18mm}@media print{body{padding:0}.sayfa2{margin-top:0;border:0;padding-top:0}}</style>");
    } else { const b = await bogaziciFormu(iz, p, true); if (!b) return; ham = await xlOnizleBelge([b]); }
    const yazdir = izinDosyaAdi(iz, p);
    formOnizle("", kaydetF, kayitli ? { ham, yazdir, baslik: "📄 " + yazdir, duzelt: "Kapat", yaz: "", kaydet: isperMi(p) || cirakMi(p) ? "" : "📁 Excel’i klasöre kaydet" } : { ham, yaz: "Kaydet + İzin formu", yazdir });
  } catch (e) { bildir("Form gösterilemedi: " + e.message, true); }
}

// Listedeki "İzin formu" düğmesi: kayıtlı iznin formunu gösterir (atölye); Yazdır ya da Excel buradan
function izinFormuBak(id) {
  const iz = V.izinler.find(i => i.id === id);
  if (!iz || !personelBul(iz.personelId)) { bildir("İzin ya da personel bulunamadı.", true); return; }
  return izinOnizle(iz, () => izinFormu(id), true);
}

/* ---------------- izin belgeleri (imzalı form taraması, Excel form) ---------------- */
function imzaliBelge(iz) { const l = iz.belgeler || []; return l.find(b => b.tur === "İmzalı form") || (iz.tur === RAPOR ? l[0] : undefined); }
function izinDosyaKoku() { return (V.ayarlar.izinKlasoru || BILGI.varsayilanIzinKlasoru || "").replace(/\\+$/, ""); }
// Formlar kişinin kendi klasörüne gider: 4-PERSONEL\<ŞİRKET>\<AD SOYAD>\İZİN\<yıl>
function sirketKlasoru(p) {
  const s = trBuyuk(p.sirket) + " " + trBuyuk(p.statu);
  return /İSPER/.test(s) ? "İSPER" : /ÇIRAK/.test(s) ? "ÇIRAK" : /BOĞAZİÇİ/.test(s) ? "BOĞAZİÇİ" : /MEMUR/.test(s) ? "MEMUR" : "DİĞER";
}
function izinKlasoru(iz, p) {
  if (V.ayarlar.izinKlasoru) return izinDosyaKoku() + "\\" + dosyaAdi(p.ad) + "\\" + iz.yil;
  return izinDosyaKoku() + "\\" + sirketKlasoru(p) + "\\" + dosyaAdi(p.ad) + "\\İZİN\\" + iz.yil;
}
function izinDosyaAdi(iz, p) {
  const d = tarihNesne(iz.baslangic);
  return d.getFullYear() + "." + iki(d.getMonth() + 1) + "." + iki(d.getDate()) + " - " + p.ad + " - " + sayi(iz.gun) + " GÜN " + iz.tur;
}
// Rapor dosya adı: "2026.11.10- EREN SARICI - 1 GÜN RAPOR"
function raporDosyaAdi(bas, ad, gun) { const d = tarihNesne(bas); return d.getFullYear() + "." + iki(d.getMonth() + 1) + "." + iki(d.getDate()) + "- " + ad + " - " + sayi(gun) + " GÜN RAPOR"; }
function raporKlasoru(p) { return (BILGI.personelKlasoru || "4-PERSONEL") + "\\" + sirketKlasoru(p) + "\\" + dosyaAdi(p.ad) + "\\RAPOR"; }
// Belgeler bölümüne yüklenen her dosyanın adı: "2026.11.12 - AD SOYAD - <dosya adı>"
function belgeDosyaAdi(adSoyad, orijinalAd) {
  const g = new Date(), tarih = g.getFullYear() + "." + iki(g.getMonth() + 1) + "." + iki(g.getDate());
  const taban = String(orijinalAd || "").replace(/\.[a-z0-9]+$/i, "").trim() || "belge";
  return tarih + " - " + adSoyad + " - " + taban;
}
async function belgeAc(yol) {
  try { await api("/api/ac", { yol }); } catch (e) { bildir("Açılamadı: " + e.message, true); }
}
async function belgeYukle(izinId, dosya) {
  const iz = V.izinler.find(i => i.id === izinId), p = iz && personelBul(iz.personelId);
  if (!iz || !p) return false;
  const uz = (dosya.name.match(/\.[a-z0-9]+$/i) || [".pdf"])[0].toLowerCase();
  if (![".pdf", ".jpg", ".jpeg", ".png", ".tif", ".tiff", ".jfif"].includes(uz)) { bildir("Sadece PDF ya da resim (JPG, PNG) yüklenebilir.", true); return false; }
  const rapor = iz.tur === RAPOR;
  const hedef = rapor ? raporKlasoru(p) + "\\" + dosyaAdi(raporDosyaAdi(iz.baslangic, p.ad, iz.gun)) + uz
    : izinKlasoru(iz, p) + "\\" + dosyaAdi(izinDosyaAdi(iz, p) + " - İMZALI") + uz;
  bildir("Yükleniyor…");
  try {
    const r = await DK.dosyaYazResp(hedef, dosya);
    const c = await r.json();
    if (!r.ok || c.hata) throw new Error(c.hata || ("Hata " + r.status));
    iz.belgeler = (iz.belgeler || []).concat([{ tur: rapor ? "Rapor" : "İmzalı form", yol: c.dosya, tarih: bugun() }]);
    if (await kaydet("izinler")) { bildir(rapor ? "Rapor kaydedildi: " + c.dosya.split("\\").pop() : "İmzalı form kaydedildi."); return true; }
  } catch (e) { bildir("Yüklenemedi: " + e.message, true); }
  return false;
}
function belgeBolumu(iz) {
  if (!iz.id) return '<h2 style="margin-top:16px">Belgeler</h2><div id="bekleyenListe" class="not">Dosya eklenmedi.</div>' +
    '<div id="birak" style="margin-top:10px;padding:14px;border:2px dashed #9cb3cc;border-radius:8px;text-align:center;background:#f7fafd">' +
    '📎 Taranmış <b>imzalı izin formunu</b> ya da <b>raporu</b> buraya sürükle ya da <label style="color:var(--mavi);text-decoration:underline;cursor:pointer">dosya seç<input type="file" id="bdosya" multiple accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff,.jfif" hidden></label>' +
    '<div class="not" style="margin-top:4px">Dosya, <b>Kaydet</b>\'e bastığında izinle birlikte doğru klasöre otomatik adla kaydedilir.</div></div>';
  const l = iz.belgeler || [];
  return '<h2 style="margin-top:16px">Belgeler</h2>' +
    (l.length ? "<table><tbody>" + l.map((b, n) => "<tr><td>" + (b.tur === "İmzalı form" ? "✅ " : "📄 ") + esc(b.tur) + '</td><td class="not">' + esc(b.yol.split("\\").pop()) +
      '</td><td class="sag" style="white-space:nowrap"><button class="kucuk" data-bac="' + n + '">Aç</button> <button class="kucuk tehlike" data-bsil="' + n + '" title="Sil (dosya kalıcı silinir)">✕</button></td></tr>').join("") + "</tbody></table>"
      : '<div class="not">Bu izne bağlı belge yok.</div>') +
    '<div id="birak" style="margin-top:10px;padding:14px;border:2px dashed #9cb3cc;border-radius:8px;text-align:center;background:#f7fafd">' +
    '📎 Taranmış <b>imzalı izin formunu</b> buraya sürükle ya da <label style="color:var(--mavi);text-decoration:underline;cursor:pointer">dosya seç<input type="file" id="bdosya" accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff,.jfif" hidden></label></div>';
}
// Bir dosyayı hâlâ bir izin kaydı gösteriyor mu? (silmeden önce bakılır)
function belgeKullaniliyor(yol) { return V.izinler.some(i => (i.belgeler || []).some(b => b.yol && DK.ayniYol(b.yol, yol))); }
function belgeOlaylari(iz, yenile) {
  if (!iz.id) return;
  $$("[data-bac]").forEach(b => b.onclick = () => belgeAc(iz.belgeler[+b.dataset.bac].yol));
  $$("[data-bsil]").forEach(b => b.onclick = async () => {
    const bel = iz.belgeler[+b.dataset.bsil];
    if (!confirm("Bu belge silinsin mi?\n\n" + bel.yol.split("\\").pop() + "\n\n⚠ Dosya kişinin klasöründen KALICI olarak silinir, geri alınamaz.")) return;
    iz.belgeler.splice(+b.dataset.bsil, 1);
    if (!(await kaydet("izinler"))) return;
    if (!belgeKullaniliyor(bel.yol)) {
      try { await DK.dosyaSil(bel.yol); bildir("Belge silindi."); }
      catch (e) { bildir("Kayıttan çıkarıldı ama dosya silinemedi: " + e.message, true); }
    } else bildir("Belge bu izinden çıkarıldı (başka bir izin de kullandığı için dosya yerinde bırakıldı).");
    yenile();
  });
  const yukle = async f => { if (f && await belgeYukle(iz.id, f)) yenile(); };
  $("#bdosya").onchange = e => yukle(e.target.files[0]);
  const z = $("#birak");
  z.ondragover = e => { e.preventDefault(); z.style.background = "#e3effb"; };
  z.ondragleave = () => { z.style.background = "#f7fafd"; };
  z.ondrop = e => { e.preventDefault(); z.style.background = "#f7fafd"; yukle(e.dataTransfer.files[0]); };
}

/* İsper personeli için İsper'in kendi "Çalışan İzin Formu" (FR.İKGMY.01): orijinal formun resmi üstüne bilgiler yazılıp yazdırılır.
   Konumlar formlar/isper_izin_formu.png (1622x2296 ölçeğinde ölçüldü) üzerinden mm'ye çevrilir. */
function isperMi(p) { return /İSPER/.test(trBuyuk(p.sirket)); }
function isperFormu(iz, p, bak) {
  const mm = (x, y) => "left:" + (x / 1622 * 210).toFixed(2) + "mm;top:" + (y / 2296 * 297).toFixed(2) + "mm";
  const yaz = (x, y, metin, ek) => metin ? '<div class="y" style="' + mm(x, y) + ";" + (ek || "") + '">' + esc(metin) + "</div>" : "";
  const isaret = (x, y) => '<div class="x" style="' + mm(x, y) + '">X</div>';
  const kutu = { "YILLIK İZİN": [301, 614], "ÖLÜM İZNİ": [301, 651], "EVLİLİK İZNİ": [301, 688], "ÜCRETSİZ İZİN": [589, 651] };
  const k = kutu[iz.tur] || [1124, 686];
  const cmt = V.ayarlar.cumartesiIsGunu ? "PAZAR" : "CUMARTESİ - PAZAR";
  const html = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>' + esc(izinDosyaAdi(iz, p)) + " - İSPER İZİN FORMU</title><style>" +
    "@page{size:A4;margin:0}html,body{margin:0;background:#888}" +
    ".sayfa{position:relative;width:210mm;height:297mm;margin:0 auto;background:#fff url(" + new URL("formlar/isper_izin_formu.png", location.href).href + ") no-repeat 0 0/210mm 297mm}" +
    ".y{position:absolute;transform:translateY(-50%);font:600 2.9mm Arial,sans-serif;white-space:nowrap;color:#000}" +
    ".x{position:absolute;transform:translate(-50%,-50%);font:700 3.6mm Arial,sans-serif}" +
    ".arac{text-align:center;padding:10px;font:15px Arial}.arac button{font:15px Arial;padding:8px 16px;margin:0 6px;cursor:pointer}" +
    "@media print{.arac{display:none}html,body{background:#fff}}</style></head><body>" +
    '<div class="arac"><button onclick="print()">🖨 Yazdır</button> <span style="color:#fff">Yazıcı penceresinde “PDF olarak kaydet” de seçebilirsin.</span></div>' +
    '<div class="sayfa">' +
    yaz(395, 347, p.ad, "font-size:2.6mm;max-width:32mm;overflow:hidden") + yaz(735, 347, p.tc) + yaz(1468, 347, p.sicil, "font-size:2.5mm") +
    yaz(395, 381, p.bina || sef("isperBina")) + yaz(395, 412, [p.kadro, p.gorev].filter(Boolean).join(" / ")) +
    yaz(395, 444, iz.adres || p.adres, "font-size:2.6mm;max-width:108mm;overflow:hidden") + yaz(418, 504, p.telefon) +
    yaz(388, 560, goster(iz.baslangic)) + yaz(1392, 560, sayi(iz.gun)) + yaz(388, 590, cmt) +
    isaret(k[0], k[1]) + (kutu[iz.tur] ? "" : yaz(1212, 694, iz.tur, "font-size:2.3mm")) +
    yaz(1272, 858, p.ad, "transform:translate(-50%,-50%)") +
    '</div><script>setTimeout(function(){print()},400)<\/script></body></html>';
  if (bak) return html;
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) { bildir("Form penceresi açılamadı.", true); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

/* Çıraklar için "ÇIRAK PERSONEL İZİN KAĞIDI" (dilekçe + mütalaa kâğıdı), Word şablonu: sablonlar\cirak_izin_kagidi.doc */
function cirakMi(p) { return /ÇIRAK/.test(trBuyuk(p.sirket) + " " + trBuyuk(p.statu)); }
function adYazimi(ad) {
  const k = String(ad || "").trim().split(/\s+/);
  const bas = s => s.charAt(0) + s.slice(1).toLocaleLowerCase("tr-TR");
  return k.length < 2 ? bas(k[0] || "") : k.slice(0, -1).map(bas).join(" ") + " " + trBuyuk(k[k.length - 1]);
}
// Türkçe ses uyumuyla iyelik eki: SAKIZLI’nın, AKDERE’nin, KOÇ’un, ÖZTÜRK’ün
function iyelikEki(ad) {
  const s = trKucuk(String(ad || "").trim().split(/\s+/).pop()), unluler = s.match(/[aeıioöuü]/g) || ["e"];
  const son = unluler[unluler.length - 1], unluyleBiter = /[aeıioöuü]$/.test(s);
  const u = { a: "ı", ı: "ı", e: "i", i: "i", o: "u", u: "u", ö: "ü", ü: "ü" }[son];
  return "’" + (unluyleBiter ? "n" : "") + u + "n";
}
function cirakFormu(iz, p, bak) {
  const yillik = iz.tur === "YILLIK İZİN", kucuk = trKucuk(iz.tur);
  const yonelme = yillik ? "yıllık izne" : /izni$/.test(kucuk) ? kucuk + "ne" : kucuk.replace(/izin$/, "izne");
  const d = {
    SICIL: p.sicil || "", AD: adYazimi(p.ad), ADIN: adYazimi(p.ad) + iyelikEki(p.ad), BABA: p.babaAdi || "", DOGUM: p.dogumYeriYili || "", UNVAN: (p.gorev ? adYazimi(p.gorev).trim() + " " : "") + "(Çırak)",
    OGRENIM: p.ogrenim || "", GIRIS: goster(p.iseGiris), BAS: goster(iz.baslangic), GUN: sayi(iz.gun), TUR: kucuk, TURE: yonelme,
    MAHSUBEN: yillik ? iz.yil + " yılı senelik iznime mahsuben " : "", AIT: yillik ? iz.yil + " yılına ait " : "",
    TC: p.tc || "", TEL: p.telefon || "", YER: iz.adres || "", YERINE: iz.yerineBakacak ? adYazimi(iz.yerineBakacak) : "", DONUS: goster(iz.isBasi)
  };
  const sat = (e, v) => '<tr><td class="e">' + e + '</td><td>:&nbsp;' + esc(v) + '</td></tr>';
  const html = '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>' + esc(izinDosyaAdi(iz, p)) + ' - ÇIRAK İZİN KAĞIDI</title><style>' +
    '@page{size:A4;margin:18mm}body{margin:0;font:13px/1.5 Arial,sans-serif;color:#000}' +
    '.arac{text-align:center;padding:8px}.arac button{font:14px Arial;padding:7px 16px;cursor:pointer}@media print{.arac{display:none}}' +
    '.sayfa2{page-break-before:always}' +
    'table.bilgi{border-collapse:collapse;margin:0 0 10px}table.bilgi td{padding:2px 4px;vertical-align:top}.e{font-weight:bold;white-space:nowrap}' +
    'h3{text-align:center;margin:18px 0 14px;letter-spacing:1px}.govde{margin:14px 0;text-align:justify}' +
    '.imzalar{margin-top:70px;display:flex;justify-content:space-around;text-align:center}.imzalar b{display:block;margin-bottom:2px}' +
    '.sag{margin-top:46px;text-align:right}' +
    '</style></head><body>' +
    '<div class="arac"><button onclick="print()">🖨 Yazdır / PDF kaydet</button></div>' +
    '<div>' +
    '<table class="bilgi">' + sat("Sicil Numarası", d.SICIL) + sat("Adı Soyadı", d.AD) + sat("Baba Adı", d.BABA) + sat("Doğum Yeri / Yılı", d.DOGUM) + sat("Unvanı", d.UNVAN) + sat("Öğrenim Durumu", d.OGRENIM) + sat("İşe Giriş Tarihi", d.GIRIS) + '</table>' +
    '<h3>İŞLETMELER MÜDÜRLÜĞÜNE</h3>' +
    '<div class="govde">' + esc(d.BAS) + ' tarihinden itibaren ' + esc(d.MAHSUBEN) + esc(d.GUN) + ' gün ' + esc(d.TUR) + ' kullanmak istiyorum.</div>' +
    '<div class="govde">Bilgilerinizi ve gereğini arz ederim.</div>' +
    '<div class="sag">İmza<br><br><b>' + esc(d.AD) + '</b></div>' +
    '</div>' +
    '<div class="sayfa2">' +
    '<h3>MÜTALAA KÂĞIDI</h3>' +
    '<div class="govde">' + esc(sef("cirakBirim")) + ' Çırak personelimizden ' + esc(d.TC) + ' T.C. Kimlik numaralı ' + esc(d.ADIN) + ' ' + esc(d.BAS) + ' tarihinden itibaren ' + esc(d.AIT) + esc(d.GUN) + ' gün ' + esc(d.TURE) + ' çıkması tarafımızca uygun görülmüştür.</div>' +
    '<table class="bilgi" style="margin-top:20px">' + sat("Birimi", sef("cirakBirim")) + sat("Dahili Numarası", sef("cirakDahili")) + sat("İletişim Bilgisi (Telefon)", d.TEL) + sat("İznini Geçireceği Yer", d.YER) + sat("Yerine Bakacak Personel", d.YERINE) + sat("İzinden Dönüş Tarihi", d.DONUS) + '</table>' +
    '<div class="imzalar"><div><br><br><b>' + esc(sef("cirakImza1Ad")) + '</b>' + esc(sef("cirakImza1Unvan")) + '</div><div><br><br><b>' + esc(sef("cirakImza2Ad")) + '</b>' + esc(sef("cirakImza2Unvan")) + '</div></div>' +
    '</div>' +
    '<scr' + 'ipt>setTimeout(function(){print()},500)</scr' + 'ipt></body></html>';
  if (bak) return html;
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) { bildir("Form penceresi açılamadı. Açılır pencere engelini kaldır.", true); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

async function bogaziciFormu(iz, p, bak) {
  const b = bakiyeOku(p.id, iz.yil);
  const once = b.onc + kullanilan(p.id, iz.yil, iz.id, iz.baslangic);
  const bu = iz.tur === "YILLIK İZİN" ? iz.gun : 0;
  const toplam = b.dev + b.hak, kalan = toplam - once - bu;
  const gunAdi = s => s ? "(" + GUNLER[tarihNesne(s).getDay()] + ")" : "";
  const imzaAdi = sef("izinAmiri");
  const isaret = FORM_ISARET[iz.tur] || "C21";
  const STIL = { D8: 353, K8: 445, D9: 348, D10: 348, D11: 348, D12: 348, D13: 348, D14: 379, D15: 376, L15: 449, D16: 365, C18: 102, C19: 104, C20: 104, C21: 106, H18: 104, H19: 104, H20: 104, H21: 108, H23: 473, D25: 307, D26: 322, F26: 322, I26: 46, L26: 480, D27: 301, F27: 302, D28: 303, F28: 305, C32: 486, E32: 486 };
  const deger = {
    D8: p.ad, K8: p.sicil, D9: p.tc, D10: p.mudurluk, D11: p.bina,
    D12: (p.kadro || "") + (p.gorev ? " (" + p.gorev + ")" : ""), D13: iz.adres || p.adres, D14: p.telefon,
    D15: goster(iz.baslangic), L15: sayi(iz.gun), D16: String(iz.yil),
    H23: p.ad, D25: goster(p.iseGiris),
    D26: sayi(toplam), F26: sayi(bu), I26: sayi(once), L26: sayi(kalan),
    D27: goster(iz.baslangic), F27: gunAdi(iz.baslangic), D28: goster(iz.isBasi), F28: gunAdi(iz.isBasi),
    C32: atolyeMi() ? (imzaAdi ? imzaAdi + "\n" : "") + sef("sefFormAdi") + "\nBirim Sorumlusu" : sef("sefFormAdi") + "\nBirim Sorumlusu\n" + imzaAdi
  };
  if (sef("izinMudurYrd")) deger.E32 = sef("izinMudurYrd") + "\nİşletmeler Şube\nMüdür Yardımcısı";
  deger[isaret] = "X";
  if (typeof JSZip === "undefined") { bildir("Excel aracı yüklenemedi (internet gerekebilir).", true); return; }
  if (!bak) bildir("İzin formu (Excel) hazırlanıyor…");
  try {
    const ab = await (await fetch("sablonlar/izin_formu.xlsx", { cache: "force-cache" })).arrayBuffer();
    const zip = await JSZip.loadAsync(ab);
    const yolXml = "xl/worksheets/sheet1.xml";
    let xml = await zip.file(yolXml).async("string");
    const xmlEsc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    Object.keys(deger).forEach(ref => {
      const st = STIL[ref]; if (st == null) return;
      const metin = xmlEsc(deger[ref]).replace(/\r?\n/g, "&#10;");
      const yeniHucre = '<c r="' + ref + '" s="' + st + '" t="inlineStr"><is><t xml:space="preserve">' + metin + '</t></is></c>';
      const re = new RegExp('<c r="' + ref + '"[^>]*?/>|<c r="' + ref + '"[^>]*?>[\\s\\S]*?</c>');
      xml = xml.replace(re, yeniHucre);
    });
    zip.file(yolXml, xml);
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
    if (bak) return blob;
    const dad = dosyaAdi(izinDosyaAdi(iz, p)) + ".xlsx";
    const hedef = izinKlasoru(iz, p) + "\\" + dad;
    let c = null;
    if (atolyeMi() && DK.handle) { if (!(await izinFormTekYaz(iz, p, blob, "Excel form"))) return; }
    else {
      const r = await DK.dosyaYazResp(hedef, blob);
      c = await r.json();
      if (!r.ok) throw new Error(c.hata || "kaydedilemedi");
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = dad;
    a.style.display = "none"; document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
    if (c && !(iz.belgeler || []).some(x => x.yol === c.dosya)) { iz.belgeler = (iz.belgeler || []).concat([{ tur: "Excel form", yol: c.dosya, tarih: bugun() }]); await kaydet("izinler"); }
    bildir("İzin formu kişinin İZİN klasörüne kaydedildi ve indirildi.");
  } catch (e) { bildir("İzin formu hazırlanamadı: " + e.message, true); }
}
async function izinFormu(id) {
  const iz = V.izinler.find(i => i.id === id), p = iz && personelBul(iz.personelId);
  if (!iz || !p) { bildir("İzin ya da personel bulunamadı.", true); return; }
  if (iz.tur === RAPOR) { bildir("Sağlık raporu için izin formu hazırlanmaz.", true); return; }
  if (isperMi(p)) { isperFormu(iz, p); setTimeout(() => formPaylasPrompt(iz, p), 600); return; }
  if (cirakMi(p)) { await cirakFormu(iz, p); formPaylasPrompt(iz, p); return; }
  await bogaziciFormu(iz, p); formPaylasPrompt(iz, p);
}
// İzin formu oluşturulunca: hemen WhatsApp'ta paylaşma kutusu (unutmamak için)
function izinMesaji(iz, p) {
  return "📋 İZİN BİLGİSİ\n" + (p.ad || "") + "\nTür: " + iz.tur + "\nÇıkış: " + gosterGun(iz.baslangic) + "\nDönüş (işbaşı): " + gosterGun(iz.isBasi) + "\nGün: " + sayi(iz.gun);
}
function formPaylasPrompt(iz, p, baslik) {
  const metin = izinMesaji(iz, p);
  pencereAc(
    "<h2>" + (baslik || "✅ İzin formu hazır") + "</h2>" +
    '<div class="not" style="margin-bottom:8px">Bu bilgiyi WhatsApp grubunda paylaş; böylece unutmazsın. Metni düzenleyebilirsin.</div>' +
    '<textarea id="fpMetin" style="width:100%;height:150px;box-sizing:border-box;font:13px Consolas,monospace;border:1px solid #9aa9b8;border-radius:6px;padding:8px">' + esc(metin) + "</textarea>" +
    '<div class="pencere-alt"><button id="fpKapat">Kapat</button><button id="fpKopya">📋 Kopyala</button><button class="ana" id="fpWa">📱 WhatsApp\'ta paylaş</button></div>');
  $("#fpKapat").onclick = pencereKapat;
  $("#fpKopya").onclick = () => panoyaKopyala($("#fpMetin").value);
  $("#fpWa").onclick = () => { const t = $("#fpMetin").value.trim(); if (t) window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank"); };
}

SAYFALAR.ayarlar = function () {
  const a = V.ayarlar, h = hakTablosu(), yil = new Date().getFullYear();
  let tatilYil = yil;
  $("#icerik").innerHTML =
    "<h1>Ayarlar</h1>" +
    '<div class="kutu"><h2>İzin kuralları</h2><form id="af" class="form">' +
    '<div class="tam not">Yıllık izin hakkı (iş günü), kıdeme göre:</div>' +
    '<div><label>1–5 yıl</label><input name="h0" type="number" value="' + h[0] + '"></div><div><label>6–14 yıl</label><input name="h1" type="number" value="' + h[1] + '"></div>' +
    '<div><label>15 yıl ve üstü</label><input name="h2" type="number" value="' + h[2] + '"></div>' +
    '<div><label>Cumartesi</label><select name="cmt"><option value="0">Tatil (izne sayılmaz)</option><option value="1"' + (a.cumartesiIsGunu ? " selected" : "") + ">İş günü (izne sayılır)</option></select></div>" +
    '<div><label>İzin formunda imza atan amir (ad soyad)</label><input name="amir" value="' + esc(a.izinAmiri) + '" placeholder="' + esc(sef("izinAmiri")) + '"></div>' +
    '<div><label>İzin formlarının kaydedileceği klasör (boş = her kişinin kendi İZİN klasörü)</label><input name="klasor" value="' + esc(a.izinKlasoru) + '" placeholder="' + esc(BILGI.personelKlasoru) + '\\<ŞİRKET>\\<AD>\\İZİN\\<yıl>"></div>' +
    '<div class="tam"><button class="ana" type="button" id="aKaydet">Kaydet</button></div></form></div>' +
    '<div class="kutu"><h2>🏢 Şeflik bilgileri</h2><div class="not" style="margin-bottom:8px">Programın üst başlığında ve izin formlarında yazan bilgiler. Boş bırakılan kutuda gri yazan değer kullanılır.</div><form id="sf" class="form">' +
    [["sefAdi", "Şeflik adı (sol üst başlık)"], ["sefFormAdi", "Boğaziçi izin formundaki birim adı"], ["isperBina", "İsper formunda boş bina yerine"],
     ["cirakBirim", "Çırak formu: birimi"], ["cirakDahili", "Çırak formu: dahili numara"], ["cirakImza1Ad", "Çırak formu 1. imza: ad soyad"], ["cirakImza1Unvan", "Çırak formu 1. imza: unvan"],
     ["cirakImza2Ad", "Çırak formu 2. imza: ad soyad"], ["cirakImza2Unvan", "Çırak formu 2. imza: unvan"]].concat(atolyeMi() ? [["izinMudurYrd", "Boğaziçi izin formu: müdür yardımcısı"]] : [])
      .map(([k, l]) => '<div><label>' + l + '</label><input name="' + k + '" value="' + esc(a[k]) + '" placeholder="' + esc(sef(k)) + '"></div>').join("") +
    (atolyeMi() ? "" : '<div><label>📸 Haftalık saha raporu</label><select name="sahaRaporu"><option value="0">Menüde gösterme</option><option value="1"' + (a.sahaRaporu ? " selected" : "") + '>Menüde göster</option></select></div>' +
    '<div><label>Saha raporu branşları (virgülle ayır)</label><input name="sahaBranslar" value="' + esc(a.sahaBranslar) + '" placeholder="Elektrik, Tesisat, İnşaat, Mekanik"></div>') +
    '<div class="tam"><button class="ana" type="button" id="sKaydet">Kaydet</button></div></form></div>' +
    '<div class="kutu"><div class="ust"><h2 style="flex:1;margin:0">Resmi tatiller</h2><select id="ty" style="width:auto"></select></div>' +
    '<div class="form" style="grid-template-columns:180px 1fr auto;align-items:end;margin-bottom:10px"><div><label>Tarih</label><input type="date" id="tt"></div><div><label>Adı</label><input id="ta" placeholder="ör. Kurban Bayramı 2. gün"></div><button id="tEkle">Ekle</button></div>' +
    '<div id="tListe"></div></div>' +
    '<div class="kutu"><h2>Verilerin</h2><div class="not">Bütün çalışman tek klasörde: <b>' + esc(BILGI.veriKlasoru) + '</b><br>1-PROGRAM · 2-KAYITLAR (programın kayıtları; her gün otomatik yedek, son 60 gün) · 3-ŞABLONLAR · 4-PERSONEL (her kişinin İZİN, RAPOR, TUTANAK, ÖZLÜK, BORDRO klasörü) · 5-İZİN TAKİP · 6-PUANTAJ VE BORDRO</div>' +
    '<div style="margin-top:10px"><button id="vAc">Klasörü aç</button></div></div>' +
    '<div class="kutu"><h2>☁ Ortak veri (birden çok bilgisayar)</h2><div class="not">' + (DK.bulut
      ? "✅ Bu bilgisayar <b>ortak veriye bağlı</b> (" + esc(seflikAdi()) + "). Personel, izin, mesai, zimmet, emanet, cihaz, iç talep, iş kazası, tesis ve ayarlar kayıtları internetteki ortak alanda; aynı şeflik girişiyle bağlanan tüm bilgisayarlar güncel kayıtları görür. Her kayıt bu klasöre de yedeklenir. Yüklenen dosyalar (belge, form, PDF, fotoğraf) sadece bu bilgisayarın klasörüne kaydedilir."
      : "Bu bilgisayar kayıtları sadece kendi klasöründe tutuyor. <b>Ortak veriye bağla</b> dersen kayıtlar şeflik girişinle internetteki ortak alana taşınır; aynı şeflik kullanıcısıyla bağlanan diğer bilgisayarlar da aynı kayıtları görür ve girer. Ortak alanda zaten kayıt varsa onlar kullanılır (bu bilgisayardakiler üstüne yazılmaz).") +
    '</div><div style="margin-top:10px">' + (DK.bulut ? '<button id="bYedek" class="ana">📁 Tüm kayıtları klasöre yedekle</button> <button id="bCik" class="tehlike">Bu bilgisayarı ortak veriden ayır</button>' : '<button id="bGec" class="ana">☁ Ortak veriye bağla</button>') + "</div></div>" +
    '<div class="kutu"><h2>🔒 Program kilidi</h2><div class="not" id="kilitDurum"></div>' +
    '<div class="form" style="grid-template-columns:1fr auto;align-items:end;margin-top:8px"><div><label id="kilitEt">Şifre belirle</label><input type="password" id="kSifre" autocomplete="new-password"></div><button class="ana" id="kKaydet">Kaydet</button></div>' +
    '<div style="margin-top:8px"><button id="kKaldir" class="tehlike">Kilidi kaldır</button></div>' +
    '<div class="not" style="margin-top:6px">Program açılınca bu şifre sorulur. Şifre yalnızca bu bilgisayarda (şifrelenmiş) saklanır, internete gitmez. Unutursan sıfırlanabilir.</div></div>';
  const yillar = Array.from(new Set(V.tatiller.map(t => +t.tarih.slice(0, 4)).concat([yil, yil + 1]))).sort();
  $("#ty").innerHTML = yillar.map(y => "<option" + (y === yil ? " selected" : "") + ">" + y + "</option>").join("");
  const tCiz = () => {
    const l = V.tatiller.filter(t => t.tarih.startsWith(tatilYil + "-")).sort((x, y) => x.tarih < y.tarih ? -1 : 1);
    $("#tListe").innerHTML = l.length ? "<table><tbody>" + l.map(t => "<tr><td>" + gosterGun(t.tarih) + "</td><td>" + esc(t.ad) + '</td><td class="sag"><button class="kucuk tehlike" data-sil="' + t.tarih + '">Sil</button></td></tr>').join("") + "</tbody></table>"
      : '<div class="not">Bu yıl için tatil girilmemiş.</div>';
    $$("[data-sil]").forEach(x => x.onclick = async () => { V.tatiller = V.tatiller.filter(t => t.tarih !== x.dataset.sil); tatilYenile(); await kaydet("tatiller"); tCiz(); });
  };
  $("#ty").onchange = e => { tatilYil = +e.target.value; tCiz(); };
  $("#tEkle").onclick = async () => {
    const t = $("#tt").value, ad = $("#ta").value.trim() || "Resmi tatil";
    if (!t) { bildir("Tarih seç.", true); return; }
    if (V.tatiller.some(x => x.tarih === t)) { bildir("Bu tarih zaten listede.", true); return; }
    V.tatiller.push({ tarih: t, ad }); tatilYenile();
    if (await kaydet("tatiller")) { $("#tt").value = ""; $("#ta").value = ""; tatilYil = +t.slice(0, 4); $("#ty").value = tatilYil; tCiz(); }
  };
  $("#aKaydet").onclick = async () => {
    const f = $("#af");
    V.ayarlar = Object.assign({}, V.ayarlar, {
      izinHak: [+f.h0.value || 18, +f.h1.value || 23, +f.h2.value || 28], cumartesiIsGunu: f.cmt.value === "1",
      izinAmiri: f.amir.value.trim(), izinKlasoru: f.klasor.value.trim()
    });
    if (await kaydet("ayarlar")) bildir("Ayarlar kaydedildi.");
  };
  $("#sKaydet").onclick = async () => {
    const y = Object.assign({}, V.ayarlar);
    Object.keys(SEF_VARSAYILAN).filter(k => k !== "izinAmiri" && $("#sf")[k]).concat($("#sf").sahaBranslar ? ["sahaBranslar"] : []).forEach(k => { const v = $("#sf")[k].value.trim(); if (v) y[k] = v; else delete y[k]; });
    if ($("#sf").sahaRaporu) { if ($("#sf").sahaRaporu.value === "1") y.sahaRaporu = true; else delete y.sahaRaporu; }
    V.ayarlar = y;
    if (await kaydet("ayarlar")) { sefBaslikYaz(); bildir("Şeflik bilgileri kaydedildi."); git(); }
  };
  $("#vAc").onclick = () => api("/api/ac", { yol: BILGI.veriKlasoru }).catch(e => bildir(e.message, true));
  const bGec = $("#bGec");
  if (bGec) bGec.onclick = () => {
    if (DK.demo) { bildir("Deneme modunda kullanılamaz.", true); return; }
    const devam = async () => {
      if (!confirm("Bu bilgisayar " + seflikAdi() + " ortak verisine bağlanacak.\n\nOrtak alanda henüz olmayan kayıtlar (personel, izin, mesai…) bu klasörden yüklenecek; ortak alanda olanlar korunacak.\n\nDevam?")) { git(); return; }
      try { const y = await DK.bulutaGec(); bildir("Ortak veriye bağlandı." + (y.length ? " Yüklenen: " + y.join(", ") : "")); await window.baslat(); }
      catch (e) { bildir("Bağlanamadı: " + e.message, true); }
    };
    ortakSayfa(devam);
  };
  const anaPc = $("#anaPc");
  if (anaPc) anaPc.onchange = async () => {
    if (anaPc.checked && !confirm("Bu bilgisayar ANA bilgisayar olsun mu?\n\nTüm kayıtların ve ortak dosyaların kopyası bu klasörde tutulur. Sadece bir bilgisayarda işaretle.")) { anaPc.checked = false; return; }
    try { await DK.anaAyarla(anaPc.checked); bildir(anaPc.checked ? "Ana bilgisayar yapıldı; eşitleme başlıyor." : "Ana bilgisayar işareti kaldırıldı."); git(); if (anaPc.checked) anaEsitleBaslat(true); }
    catch (e) { bildir("Kaydedilemedi: " + e.message, true); }
  };
  const anaE = $("#anaEsitle"); if (anaE) anaE.onclick = () => anaEsitleBaslat(true);
  const bYedek = $("#bYedek"); if (bYedek) bYedek.onclick = () => kayitYedekle(true);
  const bCik = $("#bCik");
  if (bCik) bCik.onclick = async () => {
    if (!confirm("Bu bilgisayar ortak veriden ayrılsın mı?\n\nBundan sonra bu klasördeki yedek kayıtlarla çalışır; diğer bilgisayarlardaki değişiklikleri görmez. Ortak alandaki kayıtlar silinmez.")) return;
    await DK.buluttanCik(); bildir("Ortak veriden ayrıldı."); await window.baslat();
  };
  const kilitDurumYaz = () => {
    const d = $("#kilitDurum"); if (d) d.textContent = V.ayarlar.kilit ? "✅ Kilit açık — program açılışta şifre soruyor." : "⚠ Kilit yok — program şifresiz açılıyor.";
    const et = $("#kilitEt"); if (et) et.textContent = V.ayarlar.kilit ? "Yeni şifre (değiştir)" : "Şifre belirle";
  };
  kilitDurumYaz();
  $("#kKaydet").onclick = async () => {
    const s = $("#kSifre").value.trim();
    if (s.length < 3) { bildir("Şifre en az 3 karakter olmalı.", true); return; }
    const salt = rastgeleSalt(), h = await sifreHashle(s, salt);
    V.ayarlar = Object.assign({}, V.ayarlar, { kilit: { h, s: salt } });
    if (await kaydet("ayarlar")) { try { sessionStorage.setItem("kilitAcik", "1"); } catch (e) {} $("#kSifre").value = ""; kilitDurumYaz(); bildir("Program şifresi kaydedildi."); }
  };
  $("#kKaldir").onclick = async () => {
    if (!V.ayarlar.kilit) { bildir("Zaten kilit yok.", true); return; }
    if (!confirm("Program kilidi kaldırılsın mı? Bundan sonra şifresiz açılır.")) return;
    const y = Object.assign({}, V.ayarlar); delete y.kilit; V.ayarlar = y;
    if (await kaydet("ayarlar")) { kilitDurumYaz(); bildir("Kilit kaldırıldı."); }
  };
  tCiz();
};

/* ---------------- İzin dönüşlerini WhatsApp'ta paylaş ----------------
   WhatsApp gruba otomatik mesaj atılamaz (API yok); program metni hazırlar,
   WhatsApp'ı hazır metinle açar, kullanıcı grubu seçip gönderir. */
function izinDonusPenceresi() {
  pencereAc(
    "<h2>📱 İzin dönüşlerini paylaş</h2>" +
    '<div class="form" style="grid-template-columns:repeat(2,1fr)"><div><label>İşbaşı tarihi</label><input type="date" id="wpTarih" value="' + bugun() + '"></div>' +
    '<div><label>Kapsam</label><select id="wpKapsam"><option value="gun">Sadece seçili gün</option><option value="hafta">Bugünden itibaren 7 gün</option></select></div></div>' +
    '<div class="tam" style="margin-top:8px"><label>Mesaj (düzenleyebilirsin)</label><textarea id="wpMetin" style="width:100%;height:190px;box-sizing:border-box;font:13px Consolas,monospace;border:1px solid #9aa9b8;border-radius:6px;padding:8px"></textarea></div>' +
    '<div class="pencere-alt"><button id="wpIptal">Kapat</button><button id="wpKopya">📋 Kopyala</button><button class="ana" id="wpAc">📱 WhatsApp\'ta aç</button></div>');
  const olustur = () => {
    const g = $("#wpTarih").value, kapsam = $("#wpKapsam").value;
    if (!g) { $("#wpMetin").value = ""; return; }
    let liste;
    if (kapsam === "hafta") { const son = gunEkle(g, 6); liste = V.izinler.filter(i => i.isBasi >= g && i.isBasi <= son); }
    else liste = V.izinler.filter(i => i.isBasi === g);
    liste = liste.filter(i => i.tur !== RAPOR || true).sort((a, c) => a.isBasi < c.isBasi ? -1 : 1);
    let m = "📋 İZİN DÖNÜŞLERİ\n";
    if (kapsam === "hafta") m += goster(g) + " – " + goster(gunEkle(g, 6)) + "\n\n"; else m += gosterGun(g) + "\n\n";
    if (!liste.length) m += "Bu tarihlerde işbaşı yapan personel yok.";
    else if (kapsam === "hafta") {
      const gunler = Array.from(new Set(liste.map(i => i.isBasi)));
      m += gunler.map(gn => gosterGun(gn) + " işbaşı:\n" + liste.filter(i => i.isBasi === gn).map(i => { const p = personelBul(i.personelId) || {}; return "• " + p.ad + " (" + i.tur.toLocaleLowerCase("tr-TR") + ")"; }).join("\n")).join("\n\n");
    } else {
      m += "Bugün işbaşı yapanlar:\n" + liste.map(i => { const p = personelBul(i.personelId) || {}; return "• " + p.ad + " — " + goster(i.baslangic) + "/" + goster(gunEkle(i.isBasi, -1)) + " " + i.tur.toLocaleLowerCase("tr-TR"); }).join("\n");
    }
    $("#wpMetin").value = m;
  };
  $("#wpTarih").oninput = olustur; $("#wpKapsam").onchange = olustur; olustur();
  $("#wpIptal").onclick = pencereKapat;
  $("#wpKopya").onclick = () => panoyaKopyala($("#wpMetin").value);
  $("#wpAc").onclick = () => { const t = $("#wpMetin").value.trim(); if (!t) return; window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank"); };
}

/* ---------------- Zimmet (malzeme teslim) ----------------
   Kayıtlar zimmet.json'da; her teslim için ayrı tutanak + toplu liste TEKNİK PANEL\10-ZİMMET'e Excel yazılır. */
function xlsxSutunHarf(n) { let s = ""; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; }
function xlsxKacir(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
async function xlsxBlob(sayfaAdi, satirlar) {
  let rowsXml = "";
  satirlar.forEach((row, ri) => {
    let c = "";
    (row || []).forEach((cell, ci) => {
      if (cell == null) return;
      const ref = xlsxSutunHarf(ci) + (ri + 1), st = cell.s ? ' s="' + cell.s + '"' : "";
      if (cell.sayi) c += '<c r="' + ref + '"' + st + '><v>' + (+cell.v || 0) + "</v></c>";
      else c += '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xlsxKacir(cell.v) + "</t></is></c>";
    });
    rowsXml += '<row r="' + (ri + 1) + '">' + c + "</row>";
  });
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="8"/><col min="2" max="2" width="40"/><col min="3" max="8" width="16"/></cols><sheetData>' + rowsXml + "</sheetData></worksheet>";
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F1"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/></cellXfs></styleSheet>';
  const zip = new JSZip();
  zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  zip.file("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xlsxKacir(sayfaAdi).slice(0, 31) + '" sheetId="1" r:id="rId1"/></sheets></workbook>');
  zip.file("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  zip.file("xl/styles.xml", styles);
  zip.file("xl/worksheets/sheet1.xml", sheet);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
}
// Teslim alan: personel, atölye (teslimAlanTip "atolye", ad z.atolye) ya da dış tesis
function atolyeMi() { return trKucuk(sef("sefAdi")).includes("atölye"); }
// Personel kartındaki atölye adları; "...HANE" ya da ONARIM geçenler (OFİS, USTA gibi yazılanlar atölye sayılmaz), hiç yoksa hepsi
function atolyeAdlari() {
  const l = [...new Set(V.personel.filter(p => p.aktif).map(p => trBuyuk((p.bina || "").trim())).filter(Boolean))], h = l.filter(x => /HANE$|ONARIM/.test(x));
  return (h.length ? h : l).sort((a, b) => a.localeCompare(b, "tr"));
}
function zimmetAtolyeler() { return [...new Set(atolyeAdlari().concat((V.zimmet || []).map(z => z.teslimAlanTip === "atolye" ? z.atolye : "")).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr")); }
function zimmetBolum(z) { return z.teslimAlanTip === "atolye" || z.teslimAlanTip === "dis" ? "" : trBuyuk(((personelBul(z.personelId) || {}).bina || "").trim()); }
function zimmetTeslimAlan(z) { return z.teslimAlanTip === "atolye" ? z.atolye : z.teslimAlanTip === "dis" ? (z.disAd || "(isim yok)") : ((personelBul(z.personelId) || {}).ad || "(silinmiş personel)"); }
function zimmetMalzemeOzet(z) { return (z.kalemler || []).map(k => k.malzeme + (+k.adet > 1 ? " ×" + sayi(k.adet) : "")).join(", "); }
function zimmetTarihDosya(s) { const d = tarihNesne(s) || new Date(); return d.getFullYear() + "." + iki(d.getMonth() + 1) + "." + iki(d.getDate()); }
async function zimmetListeExcel() {
  if (typeof xlAcik === "function" && xlAcik()) return xlSiraya("zimmet");   // atölyede formüllü ZİMMET TAKİP dosyası
  const ls = [[{ v: "S.No", s: 2 }, { v: "Tarih", s: 2 }, { v: "Teslim Alan", s: 2 }, { v: "Tesis / Durum", s: 2 }, { v: "Malzeme", s: 2 }, { v: "Adet", s: 2 }, { v: "Teslim Eden", s: 2 }, { v: "Açıklama", s: 2 }]];
  let sira = 1;
  (V.zimmet || []).slice().sort((a, b) => a.tarih < b.tarih ? 1 : -1).forEach(z => {
    const al = zimmetTeslimAlan(z), td = z.teslimAlanTip === "dis" ? ("Dış: " + (z.disTesis || "")) : z.teslimAlanTip === "atolye" ? "Atölye" : (zimmetBolum(z) || "Personel");
    (z.kalemler || []).forEach(k => ls.push([{ v: sira++, sayi: true }, { v: goster(z.tarih) }, { v: al }, { v: td }, { v: k.malzeme }, { v: k.adet, sayi: true }, { v: z.teslimEden || "" }, { v: z.aciklama || "" }]));
  });
  const blob = await xlsxBlob("Zimmet Kayıtları", ls);
  const r = await DK.dosyaYazResp("10-ZİMMET\\ZİMMET KAYITLARI.xlsx", blob, true);
  const c = await r.json(); if (!r.ok) throw new Error(c.hata || "liste yazılamadı");
}
// Tutanak klasörü: personel → kişi adı klasörü, dış → "DIŞ TESİSLER" klasörü
function zimmetKlasor(z) {
  return "10-ZİMMET\\" + (z.teslimAlanTip === "dis" ? "DIŞ TESİSLER" : z.teslimAlanTip === "atolye" ? "ATÖLYELER\\" + dosyaAdi(z.atolye) : dosyaAdi(zimmetTeslimAlan(z)));
}
// Resmi "Teknik Malzeme Zimmet Tutanağı" şablonunu (sablonlar/zimmet_tutanak.xlsx) doldurur.
// 9'dan çok kalem varsa birden çok sayfa (dosya) üretir. Döner: [{blob, ek}]
async function zimmetTutanaklar(z) {
  if (typeof JSZip === "undefined") throw new Error("Excel aracı yüklenemedi (internet gerekebilir).");
  const ab = await (await fetch("sablonlar/zimmet_tutanak.xlsx", { cache: "force-cache" })).arrayBuffer();
  const al = zimmetTeslimAlan(z), tarih = z.tarih ? goster(z.tarih) : "__ / __ / ______";
  const kalemler = z.kalemler || [], sayfa = Math.max(1, Math.ceil(kalemler.length / 9));
  const xmlEsc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const cikti = [];
  for (let s = 0; s < sayfa; s++) {
    const dilim = kalemler.slice(s * 9, s * 9 + 9), deger = {};
    deger["E2"] = { v: tarih, s: 7 };
    if (atolyeMi()) { deger["A1"] = { v: "İBB İŞLETMELER MÜDÜRLÜĞÜ " + trBuyuk(sef("sefAdi")) + "\nTEKNİK MALZEME ZİMMET TUTANAĞI", s: 6 }; deger["B2"] = { v: sef("sefAdi"), s: 7 }; }
    for (let i = 0; i < 9; i++) { const k = dilim[i]; deger["B" + (4 + i)] = { v: k ? k.malzeme : "", s: 4 }; deger["F" + (4 + i)] = { v: k && k.adet != null && k.adet !== "" ? sayi(k.adet) : "", s: 3 }; }
    deger["A13"] = { v: "Teslim Eden\nAdı Soyadı / İmza: " + (z.teslimEden || ""), s: 5 };
    deger["D13"] = { v: "Teslim Alan\nAdı Soyadı / İmza: " + al, s: 5 };
    const zip = await JSZip.loadAsync(ab), yolXml = "xl/worksheets/sheet1.xml";
    let xml = await zip.file(yolXml).async("string");
    Object.keys(deger).forEach(ref => {
      const c = deger[ref], metin = xmlEsc(c.v).replace(/\r?\n/g, "&#10;");
      const yeni = '<c r="' + ref + '" s="' + c.s + '" t="inlineStr"><is><t xml:space="preserve">' + metin + '</t></is></c>';
      const re = new RegExp('<c r="' + ref + '"[^>]*?/>|<c r="' + ref + '"[^>]*?>[\\s\\S]*?</c>');
      xml = xml.replace(re, yeni);
    });
    zip.file(yolXml, xml);
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
    cikti.push({ blob, ek: sayfa > 1 ? " (" + (s + 1) + ")" : "" });
  }
  return cikti;
}
// Bir kaydın tutanak(lar)ını kişi klasörüne yazar (üstüne yazar)
async function zimmetYaz(z) {
  const parcalar = await zimmetTutanaklar(z), klasor = zimmetKlasor(z), al = zimmetTeslimAlan(z);
  const adBase = "ZİMMET-" + z.id + " - " + zimmetTarihDosya(z.tarih) + " - " + al;
  for (const p of parcalar) {
    const hedef = klasor + "\\" + dosyaAdi(adBase + p.ek) + ".xlsx";
    const r = await DK.dosyaYazResp(hedef, p.blob, true);
    const c = await r.json(); if (!r.ok) throw new Error(c.hata || "tutanak yazılamadı");
  }
}
async function zimmetExceller(z) {
  try { await zimmetYaz(z); await zimmetListeExcel(); }
  catch (e) { bildir("Excel kaydedilemedi: " + e.message, true); }
}
// Tüm kayıtların tutanaklarını kişi klasörlerine yeniden yazar (geçmiş aktarılan kayıtlar için tek tık)
async function zimmetTumTutanaklariYaz() {
  const list = V.zimmet || [];
  if (!list.length) { bildir("Kayıt yok."); return; }
  if (!confirm("Tüm zimmet tutanakları (" + list.length + " kayıt) kişiye göre klasörlere yeniden yazılacak.\nEski düz yerleşimdeki tutanaklar temizlenecek. Devam edilsin mi?")) return;
  bildir("Tutanaklar hazırlanıyor, lütfen bekle…");
  try { const dl = await DK.klasorListe("10-ZİMMET"); for (const d of dl) { if (/^ZİMMET-\d+ - /.test(d.ad)) { try { await DK.dosyaSil(d.yol); } catch (e) {} } } } catch (e) {}
  let n = 0, hata = 0;
  for (const z of list) { try { await zimmetYaz(z); n++; } catch (e) { hata++; } }
  try { await zimmetListeExcel(); } catch (e) {}
  bildir(n + " tutanak kişi klasörlerine yazıldı" + (hata ? " (" + hata + " hata)" : "") + " · 10-ZİMMET", hata > 0);
}
async function zimmetSil(id) {
  const z = V.zimmet.find(x => x.id === id); if (!z) return false;
  if (!confirm("Bu zimmet kaydı silinsin mi?\n\n" + zimmetTeslimAlan(z) + " — " + zimmetMalzemeOzet(z) + "\n\n⚠ Bu teslime ait tutanak Excel'i de klasörden KALICI silinir.")) return false;
  const klasor = zimmetKlasor(z);
  V.zimmet = V.zimmet.filter(x => x.id !== id);
  if (!await kaydet("zimmet")) return false;
  for (const kl of [klasor, "10-ZİMMET"]) { try { const dl = await DK.klasorListe(kl); for (const d of dl) { if (d.ad.indexOf("ZİMMET-" + id + " - ") === 0) { try { await DK.dosyaSil(d.yol); } catch (e) {} } } } catch (e) {} }
  try { await zimmetListeExcel(); } catch (e) {}
  bildir("Zimmet kaydı ve tutanağı silindi.");
  return true;
}
let zimmetArama = "";
SAYFALAR.zimmet = function () {
  $("#icerik").innerHTML =
    '<div class="ust"><h1>Zimmet</h1><input class="ara" id="ara" placeholder="Ara: kişi, atölye, malzeme…" value="' + esc(zimmetArama) + '"><button class="ana" id="yeni">+ Yeni zimmet</button> <button id="zAc">⊕ Tümünü aç</button> <button id="zExcel">📊 Toplu liste</button> <button id="zYaz">📁 Tutanakları klasöre yaz</button></div>' +
    '<div class="not" style="margin-top:-6px;margin-bottom:12px">Kişi başlığına tıkla malzemeleri aç/kapat. Teslim satırına tıkla düzenle. Kaydedince resmi tutanak <b>10-ZİMMET → Kişi Adı</b> klasörüne yazılır (atölyeler → <b>ATÖLYELER</b>, dış tesisler → <b>DIŞ TESİSLER</b>).</div>' +
    '<div class="kartlar" id="ozet"></div>' +
    '<div id="liste"></div>';
  const ciz = () => {
    const a = trKucuk(zimmetArama);
    const l = (V.zimmet || []).filter(z => !a || trKucuk([zimmetTeslimAlan(z), zimmetBolum(z), z.disTesis, z.teslimEden, (z.kalemler || []).map(k => k.malzeme).join(" ")].join(" ")).includes(a));
    const gruplar = {};
    l.forEach(z => { const ad = zimmetTeslimAlan(z); (gruplar[ad] = gruplar[ad] || []).push(z); });
    const adlar = Object.keys(gruplar).sort((x, y) => x.localeCompare(y, "tr"));
    const toplamAdet = l.reduce((t, z) => t + (z.kalemler || []).reduce((s, k) => s + (+k.adet || 0), 0), 0);
    $("#ozet").innerHTML = l.length ?
      '<div class="kart"><div class="sayi">' + adlar.length + '</div><div class="etiket">Kişi / atölye / tesis</div></div>' +
      '<div class="kart"><div class="sayi">' + l.length + '</div><div class="etiket">Teslim kaydı</div></div>' +
      '<div class="kart"><div class="sayi">' + toplamAdet + '</div><div class="etiket">Toplam malzeme (adet)</div></div>' : "";
    $("#liste").innerHTML = adlar.length ? adlar.map(ad => {
      const ks = gruplar[ad].slice().sort((x, y) => (x.tarih || "") < (y.tarih || "") ? 1 : -1);
      const toplamKalem = ks.reduce((t, z) => t + (z.kalemler || []).reduce((s, k) => s + (+k.adet || 0), 0), 0);
      const dis = ks[0].teslimAlanTip === "dis", bolum = ks[0].teslimAlanTip === "atolye" ? "atölye" : zimmetBolum(ks[0]);
      return '<details class="kutu pgrup"' + (a ? ' open' : '') + '><summary class="pbas"><h2>' + esc(ad) + '</h2>' + (dis ? '<span class="dpill">dış tesis</span>' : bolum ? '<span class="dpill">' + esc(bolum) + '</span>' : "") + '<span class="not sag-ozet">' + ks.length + ' teslim · ' + toplamKalem + ' adet</span></summary>' +
        '<table class="ptablo"><thead><tr><th style="width:118px">Tarih</th><th>Malzemeler</th><th style="width:150px">Teslim eden</th><th style="width:44px"></th></tr></thead><tbody>' +
        ks.map(z => '<tr class="tikla" data-id="' + z.id + '"><td style="white-space:nowrap">' + (z.tarih ? goster(z.tarih) : '<span class="not">tarih yok</span>') + '</td><td>' + esc(zimmetMalzemeOzet(z)) + '</td><td class="not">' + esc(z.teslimEden || "") + '</td><td class="sag"><button class="kucuk tehlike" data-zsil="' + z.id + '" title="Sil (Excel de silinir)">🗑</button></td></tr>').join("") +
        '</tbody></table></details>';
    }).join("") : '<div class="kutu bos">Kayıt yok. "+ Yeni zimmet" ile ekle.</div>';
    $$("#liste [data-id]").forEach(t => t.onclick = e => { if (!e.target.dataset.zsil) zimmetPencere(+t.dataset.id); });
    $$("#liste [data-zsil]").forEach(b => b.onclick = async ev => { ev.stopPropagation(); if (await zimmetSil(+b.dataset.zsil)) git(); });
  };
  $("#ara").oninput = e => { zimmetArama = e.target.value; ciz(); };
  $("#yeni").onclick = () => zimmetPencere(null);
  $("#zAc").onclick = () => { const ds = $$("#liste details"); const hepsiAcik = ds.length && ds.every(d => d.open); ds.forEach(d => d.open = !hepsiAcik); $("#zAc").textContent = hepsiAcik ? "⊕ Tümünü aç" : "⊖ Tümünü kapat"; };
  $("#zExcel").onclick = async () => { try { bildir("Excel hazırlanıyor…"); await zimmetListeExcel(); bildir("Zimmet Excel’i güncellendi (10-ZİMMET)."); } catch (e) { bildir("Excel yazılamadı: " + e.message, true); } };
  $("#zYaz").onclick = zimmetTumTutanaklariYaz;
  ciz();
};
function zimmetPencere(id) {
  const z = id ? (V.zimmet.find(x => x.id === id) || {}) : { id: 0, tarih: bugun(), teslimAlanTip: "personel", personelId: 0, disAd: "", disTesis: "", teslimEden: (V.ayarlar.zimmetTeslimEden || ""), kalemler: [{ malzeme: "", adet: 1 }], aciklama: "" };
  const kisiler = V.personel.filter(p => p.aktif || p.id === z.personelId).sort((a, c) => a.ad.localeCompare(c.ad, "tr"));
  pencereAc(
    "<h2>" + (id ? "Zimmet kaydı" : "Yeni zimmet") + "</h2>" +
    '<form id="zf" class="form" autocomplete="off">' +
    '<div><label>Tarih</label><input type="date" name="tarih" value="' + esc(z.tarih) + '"></div>' +
    '<div><label>Teslim eden (zimmetleyen)</label><input name="teslimEden" value="' + esc(z.teslimEden) + '"></div>' +
    '<div class="tam"><label>Teslim alan</label><select name="kim"><option value="dis"' + (z.teslimAlanTip === "dis" ? " selected" : "") + ">— Dış tesisten / kadro dışı —</option><optgroup label='Atölyeler'>" + zimmetAtolyeler().map(x => '<option value="a:' + esc(x) + '"' + (z.teslimAlanTip === "atolye" && z.atolye === x ? " selected" : "") + ">" + esc(x) + "</option>").join("") + '</optgroup><optgroup label="Kişiler">' + kisiler.map(p => '<option value="' + p.id + '"' + (z.teslimAlanTip !== "dis" && z.teslimAlanTip !== "atolye" && p.id === z.personelId ? " selected" : "") + ">" + esc(p.ad) + (p.bina ? " — " + esc(p.bina) : "") + "</option>").join("") + "</optgroup></select></div>" +
    '<div id="disAlan" class="tam" style="' + (z.teslimAlanTip === "dis" ? "" : "display:none") + '"><div class="form" style="grid-template-columns:1fr 1fr"><div><label>Dış kişi adı</label><input name="disAd" value="' + esc(z.disAd) + '"></div><div><label>Geldiği tesis</label><input name="disTesis" value="' + esc(z.disTesis) + '"></div></div></div>' +
    '<div class="tam"><label>Verilen malzemeler</label><div id="zKalemler"></div><button type="button" class="kucuk" id="zEkle">+ Satır ekle</button></div>' +
    '<div class="tam"><label>Açıklama</label><input name="aciklama" value="' + esc(z.aciklama) + '"></div>' +
    "</form>" +
    '<div class="pencere-alt">' + (id ? '<button class="sol tehlike" id="zSil">Sil</button>' : "") + '<button id="zIptal">Vazgeç</button>' + (atolyeMi() ? '<button class="ana" id="zBak">👁 Tutanağı gör</button>' : '<button class="ana" id="zKaydet">Kaydet</button>') + "</div>");
  const f = $("#zf");
  f.elements.kim.onchange = () => { $("#disAlan").style.display = f.elements.kim.value === "dis" ? "" : "none"; };
  f.elements.kim.onchange();
  const kutu = $("#zKalemler");
  const satirHtml = k => '<div class="zk" style="display:flex;gap:6px;margin-bottom:6px"><input class="zkMal" placeholder="Malzeme" value="' + esc(k.malzeme || "") + '" style="flex:1"><input class="zkAdet" type="number" min="0" step="1" value="' + esc(k.adet == null ? 1 : k.adet) + '" style="width:90px" placeholder="Adet"><button type="button" class="kucuk tehlike zkSil" title="Satırı çıkar">✕</button></div>';
  const silBagla = () => $$(".zkSil", kutu).forEach(b => b.onclick = () => { if (kutu.children.length > 1) b.closest(".zk").remove(); });
  kutu.innerHTML = ((z.kalemler && z.kalemler.length) ? z.kalemler : [{ malzeme: "", adet: 1 }]).map(satirHtml).join(""); silBagla();
  $("#zEkle").onclick = () => { kutu.insertAdjacentHTML("beforeend", satirHtml({ malzeme: "", adet: 1 })); silBagla(); };
  $("#zIptal").onclick = pencereKapat;
  if (id) $("#zSil").onclick = async () => { if (await zimmetSil(id)) { pencereKapat(); git(); } };
  const kaydetZ = async (yaz, bak) => {
    const g = n => f.elements[n].value.trim();
    const kalemler = $$(".zk", kutu).map(d => ({ malzeme: $(".zkMal", d).value.trim(), adet: +$(".zkAdet", d).value || 0 })).filter(k => k.malzeme);
    if (!kalemler.length) { bildir("En az bir malzeme gir.", true); return; }
    const kim = f.elements.kim.value;
    const yeni = Object.assign({}, z, { tarih: g("tarih") || bugun(), teslimEden: g("teslimEden"), aciklama: g("aciklama"), kalemler });
    if (kim === "dis") { yeni.teslimAlanTip = "dis"; yeni.personelId = 0; yeni.disAd = g("disAd"); yeni.disTesis = g("disTesis"); if (!yeni.disAd) { bildir("Dış kişinin adını gir.", true); return; } }
    else if (kim.startsWith("a:")) { yeni.teslimAlanTip = "atolye"; yeni.atolye = kim.slice(2); yeni.personelId = 0; yeni.disAd = ""; yeni.disTesis = ""; }
    else { yeni.teslimAlanTip = "personel"; yeni.personelId = +kim; yeni.disAd = ""; yeni.disTesis = ""; }
    if (bak) {
      try { formOnizle("", kaydetZ, { ham: await xlOnizleBelge((await zimmetTutanaklar(yeni)).map(x => x.blob)), yaz: "", yazdir: "ZİMMET TUTANAĞI - " + zimmetTeslimAlan(yeni) + " - " + goster(yeni.tarih) }); } catch (e) { bildir("Tutanak gösterilemedi: " + e.message, true); }
      return;
    }
    if (!id) { yeni.id = yeniId(V.zimmet); V.zimmet.push(yeni); } else V.zimmet[V.zimmet.findIndex(x => x.id === id)] = yeni;
    if (!await kaydet("zimmet")) return;
    if (yeni.teslimEden && V.ayarlar.zimmetTeslimEden !== yeni.teslimEden) { V.ayarlar = Object.assign({}, V.ayarlar, { zimmetTeslimEden: yeni.teslimEden }); await kaydet("ayarlar"); }
    await zimmetExceller(yeni);
    pencereKapat(); bildir("Zimmet kaydedildi; Excel 10-ZİMMET klasörüne yazıldı."); git();
  };
  if ($("#zBak")) $("#zBak").onclick = () => kaydetZ(false, true);
  else $("#zKaydet").onclick = () => kaydetZ(false);
}

/* ---------------- Tesisler ---------------- */
let tesisArama = "", tesisKategori = "";
const TESIS_KATEGORILER = ["Sosyal Tesis", "Kent Lokantası", "İtfaiye", "Otel / Konaklama", "Büfe"];
// Gösterilecek kategoriler verinin kendisinden gelir: önce bilinen sıra, sonra veride olan diğerleri. Sayılar hep otomatik.
function tesisKategorileri(hepsi) {
  const varOlan = Array.from(new Set((hepsi || []).map(t => t.kategori || "Diğer")));
  return TESIS_KATEGORILER.filter(k => varOlan.includes(k)).concat(varOlan.filter(k => !TESIS_KATEGORILER.includes(k)).sort((a, b) => a.localeCompare(b, "tr")));
}
/* Atölyeler Şefliği: hizmet verilen kurumlar (2026-12-26). tesisler koleksiyonu + atolyeler: ["MARANGOZHANE"]; atölyesi boş olanlar sadece "Tüm tesisler"de görünür.
   KURUM_LISTE: "AD|atölye harfleri", kaynak Atolyeler_Malzeme_Dagilimi_2026_6.xlsx (2026 iş kayıtları) + bilinen tesisler. */
const KURUM_ATOLYE = { M: ["MARANGOZHANE", "CİLAHANE"], D: ["DÖŞEMEHANE"], K: ["KAYNAKHANE"], B: ["BOYAHANE"], E: ["ELEKTRİKHANE"] };
const KURUM_LISTE = {
  "Depo / Lojistik": "LOJİSTİK DESTEK MERKEZİ|MDKBE;KARTAL DEPO|MDKBE;LEVAZIM DEPO|ME;AYDINLI DEPO|E",
  "Sosyal Tesis": "FLORYA SOSYAL TESİSİ|MDKBE;ALTINBOYNUZ SOSYAL TESİSİ|MDKBE;AVCILAR SOSYAL TESİSİ|MDKE;ARNAVUTKÖY SOSYAL TESİSİ|MDKBE;ÇAMLICA SOSYAL TESİSİ|MDKBE;HALİÇ SOSYAL TESİSİ|MDKE;FETHİPAŞA SOSYAL TESİSİ|MDKE;DRAGOS SOSYAL TESİSİ|MDKE;BEYKOZ SAHİL SOSYAL TESİSİ|MDKE;KASIMPAŞA SOSYAL TESİSİ|MDKE;GÖZDAĞI SOSYAL TESİSİ|MDE;YAKUPLU SOSYAL TESİSİ|MDKBE;CİHANGİR SOSYAL TESİSİ|MDKE;SAFATEPESİ SOSYAL TESİSİ|MDE;SULTANBEYLİ GÖLET SOSYAL TESİSİ|MDKE;İSTİNYE SOSYAL TESİSİ|MDKE;KÜÇÜK ÇAMLICA SOSYAL TESİSİ|MDBE;PAŞALİMANI SOSYAL TESİSİ|MDE;BEYKOZ KORU SOSYAL TESİSİ|MDKE;GAZİ SOSYAL TESİSİ|MDKE;PEMBE KÖŞK SOSYAL TESİSİ|MDKE;EMİRGAN KORUSU / BEYAZ KÖŞK|MD;DENİZKÖŞK SOSYAL TESİSİ|KE;1453 ÇIRPICI SOSYAL TESİSİ|MDE;BEŞİKTAŞ KIR KAHVESİ|MDBE;KIR BAHÇESİ SOSYAL TESİSİ|MDE;KÜÇÜKÇEKMECE SOSYAL TESİSİ|MDE;GÜNGÖREN SOSYAL TESİSİ|MK;KIR KAHVESİ SOSYAL TESİSİ|MDE;BOĞAZKÖY SOSYAL TESİSİ|MD;ZEYTİNBURNU SOSYAL TESİSİ|ME",
  "Hizmet binası ve diğer": "SARAÇHANE|MDKBE;BAKIRKÖY EK HİZMET BİNASI|MKE;KASIMPAŞA EK HİZMET BİNASI|MKE;İBB PLAJ KABİNLERİ|KBE;TUZLA İŞÇİ LOKALİ|MD;ENVER ÖREN KÜLTÜR MERKEZİ|KE;ALİ EMİRİ KÜLTÜR MERKEZİ|E;FESHANE|MK;HAYVAN BARINAĞI|K;ESENLER GENÇLİK MERKEZİ|K;GAZİOSMANPAŞA|B",
  "Otel / Konaklama": "GÜNEŞ MOTEL|MKBE;ZEYTİNBURNU OTEL|MDKE;FLORYA YERLEŞİM BİRİMLERİ|E;LEM OTEL|;L MOTEL KAFETERYA|",
  "Kent Lokantası": "ESENLER KENT LOKANTASI|MK;SULTANGAZİ KENT LOKANTASI|MDK;ÇATALCA KENT LOKANTASI|DK;EYÜPSULTAN KENT LOKANTASI|DKE;ARNAVUTKÖY KENT LOKANTASI|MKB;TUZLA KENT LOKANTASI|MK;KÜÇÜKÇEKMECE KENT LOKANTASI|MD;PENDİK KENT LOKANTASI|D;BAĞCILAR KENT LOKANTASI|M;ÇEKMEKÖY KENT LOKANTASI|K;ATAŞEHİR KENT LOKANTASI|M;AVCILAR KENT LOKANTASI|D;BÜYÜKÇEKMECE KENT LOKANTASI|M;SİLİVRİ KENT LOKANTASI|D;HİSARÜSTÜ KENT LOKANTASI|M;BEŞYOL KENT LOKANTASI|;ÇAPA KENT LOKANTASI|;ESENYURT KENT LOKANTASI|;SULTANAHMET KENT LOKANTASI|;ŞİRİNEVLER KENT LOKANTASI|;ZEYTİNBURNU ÇIRPICI KENT LOKANTASI|",
  "Büfe": "BEYAZIT KÜLLÜK KAFE|ME;ÇINARALTI KAFE|MBE",
  "İtfaiye": "KARTAL ZABITA / İTFAİYE|E;AVCILAR İTFAİYE|;ESENLER İTFAİYE|;FATİH İTFAİYE|;SİLİVRİ İTFAİYE|;ŞİŞLİ İTFAİYE|;TURGUT REİS İTFAİYE|"
};
let kurumAtolye = "", kurumArama = "";   // kurumAtolye: "" = hizmet verilenler, "*" = tüm tesisler, yoksa atölye adı
function kurumAtolyeleri() { return [...new Set(atolyeAdlari().concat((V.tesisler || []).flatMap(t => t.atolyeler || [])))].sort((a, b) => a.localeCompare(b, "tr")); }
function kurumHazir() { return Object.entries(KURUM_LISTE).flatMap(([kategori, l]) => l.split(";").map(x => { const [ad, h] = x.split("|"); return { kategori, ad, atolyeler: [...h].flatMap(k => KURUM_ATOLYE[k]) }; })); }
async function kurumListeYukle() {
  const eski = V.tesisler, l = (eski || []).map(x => Object.assign({}, x)); let n = 0;
  kurumHazir().forEach(k => {   // yazılı olanı bozma, sadece eksik atölyesini ekle
    const var_ = l.find(x => trBuyuk(x.ad) === k.ad);
    if (var_) var_.atolyeler = [...new Set((var_.atolyeler || []).concat(k.atolyeler))];
    else { l.push({ id: yeniId(l), kategori: k.kategori, ad: k.ad, bagli: "", tur: "", amir: "", amirDahili: "", amirCep: "", muhasebeci: "", muhDahili: "", not: "", atolyeler: k.atolyeler }); n++; }
  });
  V.tesisler = l;
  if (await kaydet("tesisler")) { bildir(n + " kurum eklendi."); git(); } else { V.tesisler = eski; git(); }
}
function kurumSayfasi() {
  const adlar = new Set((V.tesisler || []).map(t => trBuyuk(t.ad))), hazir = kurumHazir(), yuklu = hazir.filter(k => adlar.has(k.ad)).length >= 10;
  $("#icerik").innerHTML = '<div class="ust"><h1>Hizmet verilen kurumlar</h1><input class="ara" id="ara" placeholder="Ara: kurum, kişi, not…" value="' + esc(kurumArama) + '"><button class="ana" id="yeni">+ Kurum ekle</button></div>' +
    (yuklu ? "" : '<div class="kutu" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1">2026 iş kayıtlarından çıkan kurumlar, kent lokantaları ve diğer tesisler hazır (' + hazir.length + ' kurum).</span><button class="ana" id="kurumYukle">📂 Hazır listeyi ekle</button></div>') +
    '<div class="ust" style="margin-top:-4px"><div class="sekmeler" id="kurumSek"></div></div><div id="liste"></div>' +
    '<div class="kutu" id="envanterKutu" style="margin-top:14px"><h2>📁 Envanter dosyaları</h2><div class="not">Yükleniyor…</div></div>';
  const ciz = () => {
    const a = trKucuk(kurumArama.trim()), hepsi = V.tesisler || [], atl = kurumAtolyeleri();
    if (kurumAtolye && kurumAtolye !== "*" && !atl.includes(kurumAtolye)) kurumAtolye = "";
    const uyan = x => hepsi.filter(t => x === "*" || (x ? (t.atolyeler || []).includes(x) : (t.atolyeler || []).length));
    $("#kurumSek").innerHTML = [["", "Hizmet verilenler"]].concat(atl.map(x => [x, x]), [["*", "🏢 Tüm tesisler"]])
      .map(([x, e]) => '<button data-ka="' + esc(x) + '"' + (kurumAtolye === x ? ' class="secili"' : "") + ">" + esc(e) + " (" + uyan(x).length + ")</button>").join("");
    $$("#kurumSek [data-ka]").forEach(b => b.onclick = () => { kurumAtolye = b.dataset.ka; ciz(); });
    const l = uyan(kurumAtolye).filter(t => !a || trKucuk([t.ad, t.amir, t.amirCep, t.not].join(" ")).includes(a)).sort((x, y) => x.ad.localeCompare(y.ad, "tr"));
    $("#liste").innerHTML = tesisKategorileri(l).map(k => { const ts = l.filter(t => (t.kategori || "Diğer") === k);
      return '<div class="kutu"><div class="pbas"><h2>' + esc(k) + '</h2><span class="not">' + ts.length + " kurum</span></div>" +
        '<table><thead><tr><th style="width:38%">Kurum</th><th style="width:20%">İlgili kişi</th><th style="width:140px">Telefon</th><th>Not</th></tr></thead><tbody>' +
        ts.map(t => '<tr class="tikla" data-id="' + t.id + '"><td><b>' + esc(t.ad) + '</b></td><td>' + esc(t.amir) + '</td><td class="tel">' + esc(telefonYaz(t.amirCep)) + '</td><td class="not">' + esc(t.not) + "</td></tr>").join("") + "</tbody></table></div>"; }).join("") ||
      '<div class="kutu bos">' + (a ? "Aramaya uyan kurum yok." + (kurumAtolye === "*" ? "" : " Tüm tesisler sekmesine de bak.") : "Burada henüz kurum yok.") + "</div>";
    $$("#liste [data-id]").forEach(x => x.onclick = () => kurumPencere(+x.dataset.id));
  };
  $("#ara").oninput = e => { kurumArama = e.target.value; ciz(); };
  $("#yeni").onclick = () => kurumPencere(null);
  if (!yuklu) $("#kurumYukle").onclick = async e => { e.target.disabled = true; await kurumListeYukle(); };
  ciz(); envanterListele();
}
function kurumPencere(id) {
  const t = id ? V.tesisler.find(x => x.id === id) : { atolyeler: kurumAtolye && kurumAtolye !== "*" ? [kurumAtolye] : [] }; if (!t) return;
  const atl = kurumAtolyeleri();
  pencereAc("<h2>" + (id ? esc(t.ad) : "Kurum ekle") + '</h2><div class="form">' +
    '<div class="tam"><label>' + (id ? "Kurum adı" : "Kurum adı (birden çoksa her satıra bir kurum)") + "</label>" + (id ? '<input id="kuAd" value="' + esc(t.ad) + '">' : '<textarea id="kuAd" rows="5" style="width:100%;box-sizing:border-box"></textarea>') + "</div>" +
    '<div class="tam"><label>Türü</label><select id="kuKat">' + [...new Set(Object.keys(KURUM_LISTE).concat((V.tesisler || []).map(x => x.kategori), t.kategori).filter(Boolean))].map(k => "<option" + (k === (t.kategori || "Hizmet binası ve diğer") ? " selected" : "") + ">" + esc(k) + "</option>").join("") + "</select></div>" +
    '<div class="tam"><label>Hangi atölyenin sekmesinde görünsün (boş bırakırsan sadece Tüm tesisler)</label><div style="display:flex;flex-wrap:wrap;gap:6px 16px">' + atl.map(x => '<label style="display:flex;align-items:center;gap:6px;margin:0"><input type="checkbox" style="width:auto" data-kat="' + esc(x) + '"' + ((t.atolyeler || []).includes(x) ? " checked" : "") + ">" + esc(x) + "</label>").join("") + "</div></div>" +
    '<div><label>İlgili kişi</label><input id="kuKisi" value="' + esc(t.amir || "") + '"></div><div><label>Telefon</label><input id="kuTel" value="' + esc(t.amirCep || "") + '"></div>' +
    '<div class="tam"><label>Not</label><input id="kuNot" value="' + esc(t.not || "") + '"></div></div>' +
    '<div class="pencere-alt">' + (id ? '<button class="sol tehlike" id="kuSil">Sil</button>' : "") + '<button id="kuIptal">Vazgeç</button><button class="ana" id="kuKaydet">Kaydet</button></div>');
  $("#kuAd").focus();
  $("#kuIptal").onclick = pencereKapat;
  const yaz = async (yeniListe, mesaj) => {
    const eski = V.tesisler; V.tesisler = yeniListe;
    if (await kaydet("tesisler")) { pencereKapat(); bildir(mesaj); git(); } else V.tesisler = eski;
  };
  if (id) $("#kuSil").onclick = () => { if (confirm(t.ad + " silinsin mi?")) yaz(V.tesisler.filter(x => x.id !== id), "Kurum silindi."); };
  $("#kuKaydet").onclick = async () => {
    const adlar = [...new Set($("#kuAd").value.split("\n").map(x => trBuyuk(x.replace(/\s+/g, " ").trim())).filter(Boolean))], atolyeler = $$("#pencereKutu [data-kat]").filter(x => x.checked).map(x => x.dataset.kat);
    if (!adlar.length) { bildir("Kurum adını yaz.", true); return; }
    const kategori = $("#kuKat").value, amir = $("#kuKisi").value.trim(), amirCep = $("#kuTel").value.trim(), not = $("#kuNot").value.trim();
    if (id) { await yaz(V.tesisler.map(x => x.id === id ? Object.assign({}, x, { ad: adlar[0], kategori, atolyeler, amir, amirCep, not }) : x), "Kaydedildi."); return; }
    const l = V.tesisler.map(x => Object.assign({}, x));
    adlar.forEach(ad => {   // aynı kurum varsa ikinci kez yazma, atölyesini ekle
      const var_ = l.find(x => trBuyuk(x.ad) === ad);
      if (var_) { var_.atolyeler = [...new Set((var_.atolyeler || []).concat(atolyeler))]; if (amir) var_.amir = amir; if (amirCep) var_.amirCep = amirCep; if (not) var_.not = not; }
      else l.push({ id: yeniId(l), kategori, ad, bagli: "", tur: "", amir, amirDahili: "", amirCep, muhasebeci: "", muhDahili: "", not, atolyeler });
    });
    await yaz(l, adlar.length + " kurum kaydedildi.");
  };
}
SAYFALAR.tesisler = function () {
  if (atolyeMi()) { kurumSayfasi(); return; }
  $("#icerik").innerHTML =
    '<div class="ust"><h1>Tesisler</h1><input class="ara" id="ara" placeholder="Ara: tesis, amir, dahili, muhasebeci…" value="' + esc(tesisArama) + '"><button class="ana" id="yeni">+ Yeni tesis</button></div>' +
    '<div class="ust" style="margin-top:-4px"><div class="sekmeler" id="kategoriler"></div></div>' +
    '<div id="liste"></div>' +
    '<div class="kutu" id="envanterKutu" style="margin-top:14px"><h2>📁 Envanter dosyaları</h2><div class="not">Yükleniyor…</div></div>';
  const ciz = () => {
    const a = trKucuk(tesisArama), hepsi = V.tesisler || [];
    const l = hepsi.filter(t => (!tesisKategori || t.kategori === tesisKategori) &&
      (!a || trKucuk([t.ad, t.bagli, t.amir, t.amirDahili, t.amirCep, t.muhasebeci, t.not].join(" ")).includes(a)));
    const katlar = tesisKategorileri(hepsi);
    $("#kategoriler").innerHTML = '<button data-k=""' + (!tesisKategori ? ' class="secili"' : "") + ">Tümü (" + hepsi.length + ")</button>" +
      katlar.map(k => '<button data-k="' + esc(k) + '"' + (tesisKategori === k ? ' class="secili"' : "") + ">" + esc(k) + " (" + hepsi.filter(t => (t.kategori || "Diğer") === k).length + ")</button>").join("");
    $$("#kategoriler [data-k]").forEach(b => b.onclick = () => { tesisKategori = b.dataset.k; ciz(); });
    const gruplar = katlar.map(k => [k, l.filter(t => (t.kategori || "Diğer") === k)]).filter(x => x[1].length);
    $("#liste").innerHTML = l.length ? gruplar.map(([k, ts]) =>
      '<div class="kutu"><div class="pbas"><h2>' + k + '</h2><span class="not">' + ts.length + " tesis</span></div>" +
      '<table><thead><tr><th>Tesis</th><th>Bağlı</th><th>Amir</th><th>Dahili</th><th>Cep</th><th>Muhasebeci</th><th>Muh. dahili</th><th>Not</th></tr></thead><tbody>' +
      ts.map(t => '<tr class="tikla" data-id="' + t.id + '"><td><b>' + esc(t.ad) + "</b>" + (t.tur ? ' <span class="not">(' + esc(t.tur) + ")</span>" : "") + '</td><td class="not">' + esc(t.bagli) + "</td><td>" + esc(t.amir) + "</td><td>" + esc(t.amirDahili) + '</td><td class="tel">' + esc(telefonYaz(t.amirCep)) + "</td><td>" + esc(t.muhasebeci) + "</td><td>" + esc(t.muhDahili) + '</td><td class="not">' + esc(t.not) + "</td></tr>").join("") +
      "</tbody></table></div>").join("") : '<div class="kutu bos">Kayıt bulunamadı.</div>';
    $$("#liste [data-id]").forEach(t => t.onclick = () => tesisPencere(+t.dataset.id));
  };
  $("#ara").oninput = e => { tesisArama = e.target.value; ciz(); };
  $("#yeni").onclick = () => tesisPencere(null);
  ciz();
  envanterListele();
};
async function envanterListele() {
  const kutu = $("#envanterKutu"); if (!kutu) return;
  let l = [];
  try { l = await api("/api/klasor-belgeler", { klasor: "9-TESİS ENVANTER" }); } catch (e) { kutu.innerHTML = '<h2>📁 Envanter dosyaları</h2><div class="eksi">' + esc(e.message) + "</div>"; return; }
  l.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  kutu.innerHTML = "<h2>📁 Envanter dosyaları (" + l.length + ")</h2>" +
    '<div class="not" style="margin-bottom:6px">Tesis envanterleri, kombi/VRF kayıtları, kuver ve itfaiye listeleri. Satıra tıkla → Excel\'de açılır. İçeriğini değiştirmek için Excel\'de aç, kaydet.</div>' +
    (l.length ? '<div style="max-height:260px;overflow:auto;border:1px solid var(--cizgi);border-radius:8px"><table><tbody>' + l.map((b, n) =>
      '<tr><td class="tikla" data-e="' + n + '" style="width:28px">' + belgeSimge(b.ad) + '</td><td class="tikla" data-e="' + n + '">' + esc(b.ad) + '</td><td class="not" style="white-space:nowrap">' + goster(b.tarih) +
      '</td><td class="sag" style="width:44px"><button class="kucuk tehlike" data-esil="' + n + '" title="Sil (dosya kalıcı silinir)">🗑</button></td></tr>').join("") + "</tbody></table></div>" : '<div class="not">Dosya yok.</div>') +
    '<div id="envBirak" style="margin-top:8px;padding:12px;border:2px dashed #9cb3cc;border-radius:8px;text-align:center;background:#f7fafd" class="not">📎 Yeni envanter dosyası eklemek için buraya sürükle ya da <label style="color:var(--mavi);text-decoration:underline;cursor:pointer">dosya seç<input type="file" id="envDosya" multiple hidden></label></div>';
  $$("#envanterKutu [data-e]").forEach(x => x.onclick = () => belgeAc(l[+x.dataset.e].yol));
  $$("#envanterKutu [data-esil]").forEach(x => x.onclick = async () => {
    const b = l[+x.dataset.esil];
    if (!confirm("Bu envanter dosyası silinsin mi?\n\n" + b.ad + "\n\n⚠ Dosya KALICI olarak silinir, geri alınamaz.")) return;
    try { await DK.dosyaSil(b.yol); bildir("Dosya silindi."); } catch (e) { bildir("Silinemedi: " + e.message, true); }
    envanterListele();
  });
  const yukle = async dosyalar => {
    let n = 0;
    for (const d of Array.from(dosyalar || [])) {
      try { const r = await DK.dosyaYazResp("9-TESİS ENVANTER\\" + dosyaAdi(d.name), d); const j = await r.json(); if (!r.ok || j.hata) throw new Error(j.hata || "yazılamadı"); n++; }
      catch (e) { bildir(d.name + " eklenemedi: " + e.message, true); }
    }
    if (n) { bildir(n + " dosya eklendi."); envanterListele(); }
  };
  const ed = $("#envDosya"); if (ed) ed.onchange = e => { yukle(e.target.files); e.target.value = ""; };
  const z = $("#envBirak");
  if (z) { z.ondragover = e => { e.preventDefault(); z.style.background = "#e3effb"; }; z.ondragleave = () => { z.style.background = "#f7fafd"; }; z.ondrop = e => { e.preventDefault(); z.style.background = "#f7fafd"; yukle(e.dataTransfer.files); }; }
}
function tesisPencere(id) {
  const t = id ? (V.tesisler.find(x => x.id === id) || {}) : { id: 0, kategori: "Sosyal Tesis", ad: "", bagli: "", tur: "", amir: "", amirDahili: "", amirCep: "", muhasebeci: "", muhDahili: "", not: "" };
  const alan = (ad, et, tam) => '<div' + (tam ? ' class="tam"' : "") + '><label>' + et + '</label><input name="' + ad + '" value="' + esc(t[ad] || "") + '"></div>';
  pencereAc(
    "<h2>" + (id ? esc(t.ad) : "Yeni tesis") + "</h2>" +
    '<form id="tf" class="form" autocomplete="off">' +
    '<div><label>Kategori</label><select name="kategori">' + Array.from(new Set(TESIS_KATEGORILER.concat((V.tesisler || []).map(x => x.kategori)).concat([t.kategori]).filter(Boolean))).map(k => "<option" + (k === (t.kategori || "Sosyal Tesis") ? " selected" : "") + ">" + esc(k) + "</option>").join("") + "</select></div>" +
    alan("ad", "Tesis adı *") + alan("bagli", "Bağlı (kent lokantası / sosyal tesis / konum)") + alan("tur", "Tür (otel, kafeterya…)") +
    alan("amir", "Tesis amiri") + alan("amirDahili", "Amir dahili") + alan("amirCep", "Amir cep") + alan("muhasebeci", "Muhasebeci") + alan("muhDahili", "Muhasebeci dahili") +
    alan("not", "Not", true) + "</form>" +
    '<div class="pencere-alt">' + (id ? '<button class="sol tehlike" id="tSil">Sil</button>' : "") + '<button id="tIptal">Vazgeç</button><button class="ana" id="tKaydet">Kaydet</button></div>');
  $("#tIptal").onclick = pencereKapat;
  if (id) $("#tSil").onclick = async () => { if (!confirm("Bu tesis kaydı silinsin mi?")) return; V.tesisler = V.tesisler.filter(x => x.id !== id); if (await kaydet("tesisler")) { pencereKapat(); bildir("Tesis silindi."); git(); } };
  $("#tKaydet").onclick = async () => {
    const f = $("#tf"), g = n => f.elements[n].value.trim();
    if (!g("ad")) { bildir("Tesis adı boş olamaz.", true); return; }
    const yeni = Object.assign({}, t, { kategori: f.elements.kategori.value, ad: g("ad"), bagli: g("bagli"), tur: g("tur"), amir: g("amir"), amirDahili: g("amirDahili"), amirCep: g("amirCep"), muhasebeci: g("muhasebeci"), muhDahili: g("muhDahili"), not: g("not") });
    if (!id) { yeni.id = yeniId(V.tesisler); V.tesisler.push(yeni); } else V.tesisler[V.tesisler.findIndex(x => x.id === id)] = yeni;
    if (await kaydet("tesisler")) { pencereKapat(); bildir("Kaydedildi."); git(); }
  };
}
/* ---------------- Mesai (fazla mesai / hafta sonu puantajı) ----------------
   Kayıt: { id, personelId, tarih:"2026-11-14", durum:"plan"|"geldi"|"gelmedi"|"gece", saat:7.5, gece:4, not }   (gece = gece çalışılan saat; durum "gece" = mesai yok, sadece gece saati, saat 0. Sadece atölye.)
   Sadece "geldi" olanlar mesai sayılır. 2027'den itibaren gelmediği günün saati toplamdan düşer (net). */
const MESAI_NET_YIL = 2027;
function mesaiNetMi() { return +mesaiAy.slice(0, 4) >= MESAI_NET_YIL; }
const MESAI_SAAT = 7.5;
let mesaiAy = bugun().slice(0, 7), mesaiGrup = "", mesaiTumGunler = false;
const KISA_GUN = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
function mesaiKayit(pid, t) { return V.mesai.find(m => m.personelId === pid && m.tarih === t); }
function mesaiIzinde(pid, t) { return V.izinler.find(i => i.personelId === pid && i.baslangic <= t && i.isBasi > t); }
function mesaiGunleri(ay, hepsi) {
  const [y, a] = ay.split("-").map(Number), son = new Date(y, a, 0).getDate(), l = [];
  for (let g = 1; g <= son; g++) {
    const t = ay + "-" + iki(g), gun = new Date(y, a - 1, g).getDay(), hs = gun === 0 || gun === 6, tatil = tatilKume.has(t);
    if (hepsi || hs || tatil || V.mesai.some(m => m.tarih === t)) l.push({ t, g, gun, hs, tatil });
  }
  return l;
}
function mesaiKisiler() {
  const ilk = mesaiAy + "-01", son = mesaiAy + "-31";
  return V.personel.filter(p => (p.aktif || V.mesai.some(m => m.personelId === p.id && m.tarih >= ilk && m.tarih <= son)) && (!mesaiGrup || sirketKlasoru(p) === mesaiGrup))
    .sort((x, y) => GRUPLAR.findIndex(g => g[0] === sirketKlasoru(x)) - GRUPLAR.findIndex(g => g[0] === sirketKlasoru(y)) || x.ad.localeCompare(y.ad, "tr"));
}
function mesaiOzet(pid) {
  const l = V.mesai.filter(m => m.personelId === pid && m.tarih.startsWith(mesaiAy));
  const geldi = l.filter(m => m.durum === "geldi");
  const saat = geldi.reduce((t, m) => t + (+m.saat || 0), 0), gelmediSaat = l.filter(m => m.durum === "gelmedi").reduce((t, m) => t + (+m.saat || 0), 0);
  return { gun: geldi.length, saat, gelmediSaat, gece: l.reduce((t, m) => t + (+m.gece || 0), 0), net: saat - gelmediSaat, gelmedi: l.filter(m => m.durum === "gelmedi").length, plan: l.filter(m => m.durum === "plan").length };
}
SAYFALAR.mesai = function () {
  if (mesaiGor === "devir") { mesaiDevirCiz(); return; }
  const net = mesaiNetMi(), geceli = atolyeMi(), sutun = (net ? 5 : 4) + (geceli ? 1 : 0);
  const [y, a] = mesaiAy.split("-").map(Number);
  const gunler = mesaiGunleri(mesaiAy, true), kisiler = mesaiKisiler();
  const aktifHepsi = V.personel.filter(p => p.aktif);
  const hucre = (p, d) => {
    const m = mesaiKayit(p.id, d.t), iz = mesaiIzinde(p.id, d.t);
    let ic = "", stil = "";
    if (m && m.durum === "geldi") { ic = "✔" + (+m.saat !== MESAI_SAAT ? '<div style="font-size:10px">' + sayi(m.saat) + "s</div>" : ""); stil = "background:#d9f2dc;color:#1e7b34;font-weight:700"; }
    else if (m && m.durum === "gelmedi") { ic = "✗" + (net ? '<div style="font-size:10px">-' + sayi(m.saat) + "s</div>" : ""); stil = "background:#fde2e2;color:#c0392b;font-weight:700"; }
    else if (m && m.durum === "plan") { ic = "📋"; stil = "background:#fff4d6"; }
    else if (m && m.durum === "gece") stil = "background:#e6e4f7";
    else if (iz) { const kd = izinGunKodu(iz, d.t), izinGunu = kd === (IZIN_KOD[iz.tur] || "İİ"); const rk = MESAI_IZIN_RENK[kd] || ["#f1ebfa", "#6b4e9b"]; ic = '<span style="font-size:11px;font-weight:700;color:' + (izinGunu ? rk[1] : "#8a96a3") + '">' + kd + "</span>"; stil = "background:" + (izinGunu ? rk[0] : "#f4f6f8"); }
    else { const kd = d.gun === 0 ? "HT" : (d.gun === 6 && !V.ayarlar.cumartesiIsGunu) ? "AT" : d.tatil ? "RT" : ""; if (kd) { ic = '<span style="font-size:11px;font-weight:700;color:#8a96a3">' + kd + "</span>"; stil = "background:#f4f6f8"; } }
    if (m && +m.gece) ic += '<div style="font-size:10px;color:#4b3f9e;font-weight:700">🌙' + sayi(m.gece) + "s</div>";
    return '<td class="mh" data-p="' + p.id + '" data-t="' + d.t + '" title="' + esc(p.ad) + " · " + goster(d.t) + (iz ? " · " + esc(iz.tur) : "") + (m && m.not ? " · " + esc(m.not) : "") + '" style="text-align:center;cursor:pointer;border:1px solid #e3e8ee;min-width:38px;' +
      (d.hs || d.tatil ? "" : "") + stil + '">' + ic + "</td>";
  };
  let grupOnce = "";
  const satirlar = kisiler.map(p => {
    const g = sirketKlasoru(p), o = mesaiOzet(p.id);
    let bas = "";
    if (!mesaiGrup && g !== grupOnce) { grupOnce = g; bas = '<tr><td colspan="' + (gunler.length + sutun) + '" style="background:#eef3f8;font-weight:700;color:#1F4E78;padding:5px 8px">' + ((GRUPLAR.find(x => x[0] === g) || [g, g])[1]) + "</td></tr>"; }
    return bas + '<tr><td style="white-space:nowrap;padding:4px 8px;border:1px solid #e3e8ee"><b>' + esc(p.ad) + "</b>" + (p.aktif ? "" : ' <span class="not">(ayrıldı)</span>') + "</td>" +
      gunler.map(d => hucre(p, d)).join("") +
      '<td style="text-align:center;font-weight:700;border:1px solid #e3e8ee;background:#f3faf4">' + (o.gun || "") + '</td><td style="text-align:center;font-weight:700;border:1px solid #e3e8ee;background:#f3faf4">' + (o.saat ? sayi(o.saat) : "") +
      '</td><td style="text-align:center;border:1px solid #e3e8ee;color:#c0392b;font-weight:700">' + (o.gelmedi || "") + (net && o.gelmedi ? '<div style="font-size:10px">-' + sayi(o.gelmediSaat) + "s</div>" : "") + "</td>" +
      (net ? '<td style="text-align:center;font-weight:700;border:1px solid #e3e8ee;background:#e3effb;color:#1F4E78">' + (o.gun || o.gelmedi ? sayi(o.net) : "") + "</td>" : "") + (geceli ? '<td style="text-align:center;font-weight:700;border:1px solid #e3e8ee;background:#efedfb;color:#4b3f9e">' + (o.gece ? sayi(o.gece) : "") + "</td>" : "") + "</tr>";
  }).join("");
  const gunGeldi = d => V.mesai.filter(m => m.tarih === d.t && m.durum === "geldi" && kisiler.some(p => p.id === m.personelId)).length;
  const topGun = kisiler.reduce((t, p) => t + mesaiOzet(p.id).gun, 0), topSaat = kisiler.reduce((t, p) => t + mesaiOzet(p.id).saat, 0), topGelmedi = kisiler.reduce((t, p) => t + mesaiOzet(p.id).gelmedi, 0), topNet = kisiler.reduce((t, p) => t + mesaiOzet(p.id).net, 0), topGece = kisiler.reduce((t, p) => t + mesaiOzet(p.id).gece, 0);
  $("#icerik").innerHTML =
    '<div class="ust"><h1>' + (atolyeMi() ? "Puantaj" : "Mesai Takibi") + '</h1>' + mesaiGorSekme() +
    '<div style="display:flex;align-items:center;gap:6px"><button id="mOnce" title="Önceki ay">‹</button><b style="min-width:120px;text-align:center">' + AYLAR[a - 1] + " " + y + '</b><button id="mSonra" title="Sonraki ay">›</button></div>' +
    (atolyeMi() ? '<button class="ana" id="mPuan">📥 Puantaj dosyası doldur</button>' : "") + '<button id="mWa" style="margin-left:auto">📱 WhatsApp\'ta paylaş</button><button class="ana" id="mExcel">📄 Excel\'e aktar</button></div>' +
    '<div class="ust" style="margin-top:-4px"><div class="sekmeler" id="mGrup">' +
    '<button data-g=""' + (!mesaiGrup ? ' class="secili"' : "") + ">Tümü (" + aktifHepsi.length + ")</button>" +
    GRUPLAR.filter(g => aktifHepsi.some(p => sirketKlasoru(p) === g[0])).map(g => '<button data-g="' + g[0] + '"' + (mesaiGrup === g[0] ? ' class="secili"' : "") + ">" + g[1] + " (" + aktifHepsi.filter(p => sirketKlasoru(p) === g[0]).length + ")</button>").join("") +
    "</div></div>" +
    '<div class="not" style="margin:-2px 0 8px">Kutuya tıkla → 📋 Planlı / ✔ Geldi / ✗ Gelmedi seç ya da izin türü (Yİ, R, Öİ…) gir. Gün başlığına tıkla → o günü herkes için toplu işaretle. Sadece <b style="color:#1e7b34">✔ Geldi</b> olanlar mesai sayılır.' + (net ? " <b>Toplam = geldiği saat - gelmediği saat.</b> Gelmedi işaretlerken düşecek saati yaz." : "") + ' Ayın tüm günleri görünür.</div>' +
    '<div class="kutu" style="padding:8px;overflow:auto"><table style="border-collapse:collapse;font-size:13px">' +
    '<thead><tr><th style="text-align:left;padding:6px 8px;border:1px solid #e3e8ee;position:sticky;left:0;background:#fff">Personel</th>' +
    gunler.map(d => '<th class="mg" data-t="' + d.t + '" title="' + goster(d.t) + ' — tıkla, bu günü toplu işaretle" style="cursor:pointer;padding:4px 3px;border:1px solid #e3e8ee;font-size:11px;line-height:1.2;' +
      (d.tatil ? "background:#fde2e2;color:#c0392b" : d.hs ? "background:#e3effb;color:#1F4E78" : "background:#f7f9fb") + '">' + KISA_GUN[d.gun] + "<br><b style=\"font-size:13px\">" + d.g + "</b></th>").join("") +
    '<th style="padding:4px 6px;border:1px solid #e3e8ee;background:#e8f5ea">Gün</th><th style="padding:4px 6px;border:1px solid #e3e8ee;background:#e8f5ea">Saat</th><th style="padding:4px 6px;border:1px solid #e3e8ee;background:#fdecec;color:#c0392b">Gelmedi</th>' + (net ? '<th style="padding:4px 6px;border:1px solid #e3e8ee;background:#e3effb;color:#1F4E78">Toplam</th>' : "") + (geceli ? '<th style="padding:4px 6px;border:1px solid #e3e8ee;background:#efedfb;color:#4b3f9e">Gece saati</th>' : "") + "</tr></thead>" +
    "<tbody>" + (satirlar || '<tr><td colspan="' + (gunler.length + sutun) + '" class="bos">Bu grupta personel yok.</td></tr>') + "</tbody>" +
    '<tfoot><tr><td style="padding:5px 8px;border:1px solid #e3e8ee;font-weight:700;text-align:right">Gelen kişi</td>' + gunler.map(d => { const n = gunGeldi(d); return '<td style="text-align:center;border:1px solid #e3e8ee;font-weight:700;color:#1e7b34">' + (n || "") + "</td>"; }).join("") +
    '<td style="text-align:center;border:1px solid #e3e8ee;font-weight:700">' + (topGun || "") + '</td><td style="text-align:center;border:1px solid #e3e8ee;font-weight:700">' + (topSaat ? sayi(topSaat) : "") + '</td><td style="text-align:center;border:1px solid #e3e8ee;font-weight:700;color:#c0392b">' + (topGelmedi || "") + "</td>" + (net ? '<td style="text-align:center;border:1px solid #e3e8ee;font-weight:700;color:#1F4E78">' + (topGun || topGelmedi ? sayi(topNet) : "") + "</td>" : "") + (geceli ? '<td style="text-align:center;font-weight:700;border:1px solid #e3e8ee;background:#efedfb;color:#4b3f9e">' + (topGece ? sayi(topGece) : "") + "</td>" : "") + "</tr></tfoot></table></div>" +
    '<div class="not" style="margin-top:6px;line-height:1.9">Puantaj kodları: ' + PUANTAJ_KODLARI.map(k => '<span style="display:inline-block;margin-right:10px"><b style="' + (MESAI_IZIN_RENK[k[0]] ? "padding:1px 5px;border-radius:4px;background:" + MESAI_IZIN_RENK[k[0]][0] + ";color:" + MESAI_IZIN_RENK[k[0]][1] : "color:#6b4e9b") + '">' + k[0] + "</b> " + k[1] + "</span>").join("") +
    ' · <b style="color:#1e7b34">✔</b> mesaiye geldi · <b style="color:#c0392b">✗</b> mesaiye gelmedi · 📋 mesai planlı' + (geceli ? ' · <b style="color:#4b3f9e">🌙</b> gece saati' : "") + "</div>";
  const ayKaydir = n => { const d = new Date(y, a - 1 + n, 1); mesaiAy = d.getFullYear() + "-" + iki(d.getMonth() + 1); SAYFALAR.mesai(); };
  $("#mOnce").onclick = () => ayKaydir(-1); $("#mSonra").onclick = () => ayKaydir(1);
  $$("#mGrup [data-g]").forEach(b => b.onclick = () => { mesaiGrup = b.dataset.g; SAYFALAR.mesai(); });
  $$("#icerik .mh").forEach(td => td.onclick = () => mesaiHucrePencere(+td.dataset.p, td.dataset.t));
  $$("#icerik .mg").forEach(th => th.onclick = () => mesaiGunPencere(th.dataset.t));
  mesaiGorBagla();
  if ($("#mPuan")) $("#mPuan").onclick = puSec;
  $("#mExcel").onclick = mesaiExcel;
  $("#mWa").onclick = mesaiPaylasPencere;
};
/* Birikmiş mesai (2026-12-26): kişinin biriken saati (devir) aylara yazılır, kalan = devir - yazılanlar.
   mesai_devir: [{ id, yil, personelId, devir, aylar: { "1": 10 } }]. Ay tablosundan bağımsızdır. */
const MESAI_IZIN_RENK = { "Yİ": ["#d92d20", "#fff"], "R": ["#ffd60a", "#4a3b00"] };   // yıllık izin kırmızı, rapor sarı
let mesaiGor = "ay", mdYil = Math.max(MESAI_NET_YIL, +bugun().slice(0, 4)), mdDolu = false, mdSira = Promise.resolve();
function mesaiGorSekme() {
  return '<div class="sekmeler" id="mGor"><button data-mg="ay"' + (mesaiGor === "ay" ? ' class="secili"' : "") + '>📅 Ay tablosu</button><button data-mg="devir"' + (mesaiGor === "devir" ? ' class="secili"' : "") + ">⏳ Birikmiş mesai</button></div>";
}
function mesaiGorBagla() { $$("#mGor [data-mg]").forEach(b => b.onclick = () => { mesaiGor = b.dataset.mg; SAYFALAR.mesai(); }); }
function mdBul(pid) { return V.mesai_devir.find(x => x.personelId === pid && x.yil === mdYil); }
function mdYazilan(k) { return k ? Object.values(k.aylar || {}).reduce((t, x) => t + (+x || 0), 0) : 0; }
function mesaiDevirCiz() {
  const kisiler = V.personel.filter(p => (p.aktif || mdBul(p.id)) && (!mdDolu || mdBul(p.id))).sort((x, y) => x.ad.localeCompare(y.ad, "tr"));
  const h = "border:1px solid #e3e8ee;text-align:center;padding:3px;";
  const kutu = (p, a, v) => '<td style="' + h + '"><input type="number" min="0" step="0.5" data-mdp="' + p.id + '" data-mda="' + a + '" aria-label="' + esc(p.ad) + " " + (a ? AYLAR[a - 1] : "birikmiş") + '" value="' + (v || "") + '" style="width:' + (a ? 50 : 62) + 'px;text-align:center;padding:4px 2px' + (a ? "" : ";font-weight:700") + '"></td>';
  $("#icerik").innerHTML = '<div class="ust"><h1>' + (atolyeMi() ? "Puantaj" : "Mesai Takibi") + '</h1>' + mesaiGorSekme() +
    '<div style="display:flex;align-items:center;gap:6px"><button id="mdOnce" title="Önceki yıl">‹</button><b style="min-width:60px;text-align:center">' + mdYil + '</b><button id="mdSonra" title="Sonraki yıl">›</button></div>' +
    '<label style="margin-left:auto;display:flex;align-items:center;gap:6px"><input type="checkbox" id="mdDolu" style="width:auto"' + (mdDolu ? " checked" : "") + '> Sadece mesaisi olanlar</label><button class="ana" id="mdExcel">📄 Excel\'e aktar</button></div>' +
    '<div class="not" style="margin:-2px 0 8px"><b>Birikmiş</b> kutusuna kişinin alacağı toplam saati yaz, sonra aylara dağıt. Yazınca kendiliğinden kaydedilir. <b>Kalan = birikmiş - aylara yazılan.</b></div>' +
    '<div class="kutu" style="padding:8px;overflow:auto"><table style="border-collapse:collapse;font-size:13px"><thead><tr><th style="' + h + 'text-align:left;padding:6px 8px">Personel</th><th style="' + h + 'background:#fff4d6">Birikmiş</th>' +
    AYLAR.map(x => '<th style="' + h + 'background:#f7f9fb;font-size:11px">' + x.slice(0, 3) + "</th>").join("") + '<th style="' + h + 'background:#e8f5ea">Yazılan</th><th style="' + h + 'background:#e3effb;color:#1F4E78;min-width:52px">Kalan</th></tr></thead><tbody>' +
    (kisiler.map(p => { const k = mdBul(p.id); return '<tr><td style="' + h + 'text-align:left;white-space:nowrap;padding:4px 8px"><b>' + esc(p.ad) + "</b>" + (p.aktif ? "" : ' <span class="not">(ayrıldı)</span>') + "</td>" + kutu(p, 0, k && k.devir) +
      AYLAR.map((x, i) => kutu(p, i + 1, k && (k.aylar || {})[i + 1])).join("") + '<td id="mdy' + p.id + '" style="' + h + 'font-weight:700;background:#f3faf4"></td><td id="mdk' + p.id + '" style="' + h + '"></td></tr>'; }).join("") || '<tr><td colspan="16" class="bos">Birikmiş mesaisi yazılmış personel yok.</td></tr>') +
    '</tbody><tfoot><tr><td style="' + h + 'text-align:right;font-weight:700">Toplam</td>' + Array.from({ length: 15 }, (x, i) => '<td id="mdt' + i + '" style="' + h + 'font-weight:700"></td>').join("") + "</tr></tfoot></table></div>";
  const hesap = () => {
    const top = Array(15).fill(0);
    kisiler.forEach(p => {
      const k = mdBul(p.id), y = mdYazilan(k), kalan = (k ? +k.devir || 0 : 0) - y, hk = $("#mdk" + p.id);
      $("#mdy" + p.id).textContent = y ? sayi(y) : "";
      hk.textContent = k ? sayi(kalan) : ""; hk.title = kalan < 0 ? "Birikmişten fazla yazılmış" : "";
      hk.style.fontWeight = "700"; hk.style.background = kalan < 0 ? "#fde2e2" : "#e3effb"; hk.style.color = kalan < 0 ? "#c0392b" : "#1F4E78";
      if (k) { top[0] += +k.devir || 0; AYLAR.forEach((x, i) => { top[i + 1] += +(k.aylar || {})[i + 1] || 0; }); top[13] += y; top[14] += kalan; }
    });
    top.forEach((v, i) => { $("#mdt" + i).textContent = v ? sayi(v) : ""; });
  };
  hesap(); mesaiGorBagla();
  $("#mdOnce").onclick = () => { mdYil--; mesaiDevirCiz(); }; $("#mdSonra").onclick = () => { mdYil++; mesaiDevirCiz(); };
  $("#mdDolu").onchange = e => { mdDolu = e.target.checked; mesaiDevirCiz(); };
  $("#mdExcel").onclick = mesaiDevirExcel;
  $$("#icerik [data-mdp]").forEach(el => el.onchange = () => {
    const pid = +el.dataset.mdp, a = +el.dataset.mda, v = Math.max(0, +el.value || 0), yil = mdYil;
    el.value = v || "";
    mdSira = mdSira.then(async () => {   // kayıtlar sırayla gitsin, sürüm çakışmasın
      const eski = JSON.stringify(V.mesai_devir);
      let k = V.mesai_devir.find(x => x.personelId === pid && x.yil === yil);
      if (!k) { k = { id: yeniId(V.mesai_devir), yil, personelId: pid, devir: 0, aylar: {} }; V.mesai_devir.push(k); }
      if (!a) k.devir = v; else if (v) k.aylar[a] = v; else delete k.aylar[a];
      if (!k.devir && !mdYazilan(k)) V.mesai_devir = V.mesai_devir.filter(x => x !== k);
      const oldu = await kaydet("mesai_devir");
      if (!oldu) V.mesai_devir = JSON.parse(eski);
      if (!document.getElementById("mdDolu") || mdYil !== yil) return;
      if (oldu) hesap(); else mesaiDevirCiz();
    });
  });
}
async function mesaiDevirExcel() {
  if (typeof JSZip === "undefined") { bildir("Excel aracı yüklenemedi.", true); return; }
  await mdSira;
  const l = V.mesai_devir.filter(k => k.yil === mdYil && personelBul(k.personelId)).sort((x, y) => personelBul(x.personelId).ad.localeCompare(personelBul(y.personelId).ad, "tr"));
  if (!l.length) { bildir("Bu yıl için birikmiş mesai yazılmamış.", true); return; }
  const s = [["BİRİKMİŞ MESAİ TAKİBİ " + mdYil + " (SAAT)"], [], ["SIRA NO", "PERSONEL ADI SOYADI", "BİRİKMİŞ"].concat(AYLAR.map(trBuyuk), ["YAZILAN", "KALAN"])];
  l.forEach((k, i) => { const y = mdYazilan(k); s.push([i + 1, personelBul(k.personelId).ad, +k.devir || 0].concat(AYLAR.map((x, n) => +(k.aylar || {})[n + 1] || ""), [y, (+k.devir || 0) - y])); });
  try {
    const blob = await basitXlsx("BİRİKMİŞ MESAİ", s, [0, 2], [8, 34, 11].concat(AYLAR.map(() => 10), [10, 10])), dad = mdYil + " BİRİKMİŞ MESAİ.xlsx";
    const r = await DK.dosyaYazResp("6-PUANTAJ VE BORDRO\\MESAİ TAKİP\\" + mdYil + "\\" + dad, blob), c = await r.json();
    const url = URL.createObjectURL(blob), el = document.createElement("a"); el.href = url; el.download = dad; el.style.display = "none"; document.body.appendChild(el); el.click();
    setTimeout(() => { el.remove(); URL.revokeObjectURL(url); }, 4000);
    bildir(r.ok ? "Excel hazır, klasöre de kaydedildi." : "Excel indirildi (klasöre kaydedilemedi: " + (c.hata || "") + ")", !r.ok);
  } catch (e) { bildir("Excel hazırlanamadı: " + e.message, true); }
}
/* Hafta sonu mesai listesini WhatsApp'ta paylaş (2026-12-07, Fatih: Atölye'de her atölye sorumlusu gruba elle yazıyordu).
   Planlı + geldi kayıtlarından tarih tarih, atölye (personel.bina) ya da şirket başlıklı tek tip mesaj; düzenlenebilir, kopyala / wa.me. */
function mesaiAdYaz(ad) {   // "MURAT ACAR" → "Murat ACAR"
  const p = String(ad || "").trim().split(/\s+/);
  return p.map((k, i) => i === p.length - 1 ? trBuyuk(k) : trBuyuk(k.charAt(0)) + trKucuk(k.slice(1))).join(" ");
}
function mesaiPaylasPencere() {
  const bg = tarihNesne(bugun()), g = bg.getDay();
  const cmt = gunEkle(bugun(), g === 0 ? -1 : 6 - g);   // bu haftanın cumartesisi (pazar günü açılırsa dünkü)
  const grupAd = p => trBuyuk((p.bina || "").trim()) || ((GRUPLAR.find(x => x[0] === sirketKlasoru(p)) || ["", "DİĞER"])[1]);
  const gruplar = [...new Set(V.personel.filter(p => p.aktif !== false).map(grupAd))].sort((a, b) => a.localeCompare(b, "tr"));
  pencereAc('<h2>📱 Mesai listesini WhatsApp\'ta paylaş</h2><div class="not" style="margin-bottom:8px">Mesai tablosunda 📋 Planlı ya da ✔ Geldi işaretli olanlar listelenir. Metni düzenleyebilirsin.</div>' +
    '<div class="form" style="grid-template-columns:repeat(3,1fr)"><div><label>Başlangıç</label><input type="date" id="mwB" value="' + cmt + '"></div><div><label>Bitiş</label><input type="date" id="mwS" value="' + gunEkle(cmt, 1) + '"></div>' +
    '<div><label>Atölye / bölüm</label><select id="mwG"><option value="">Hepsi</option>' + gruplar.map(x => "<option>" + esc(x) + "</option>").join("") + "</select></div></div>" +
    '<textarea id="mwMetin" style="width:100%;height:300px;box-sizing:border-box;margin-top:10px;font:13px Consolas,monospace;border:1px solid #9aa9b8;border-radius:6px;padding:8px"></textarea>' +
    '<div class="pencere-alt"><button id="mwKapat">Kapat</button><button id="mwKopya">📋 Kopyala</button><button class="ana" id="mwWa">📱 WhatsApp\'ta paylaş</button></div>');
  const yap = () => {
    const bas = $("#mwB").value, bit = $("#mwS").value || bas, sec = $("#mwG").value;
    const l = V.mesai.filter(m => m.tarih >= bas && m.tarih <= bit && (m.durum === "plan" || m.durum === "geldi"))
      .map(m => ({ m, p: personelBul(m.personelId) })).filter(x => x.p && (!sec || grupAd(x.p) === sec));
    if (!l.length) { $("#mwMetin").value = "Bu tarihlerde planlı mesai yok. Mesai tablosunda kişilere 📋 Planlı işaretle."; return; }
    const tarihler = [...new Set(l.map(x => x.m.tarih))].sort();
    let t = "📋 *HAFTA SONU MESAİ LİSTESİ*" + (sec ? "\n🔧 *" + sec + "*" : "") + "\n";
    tarihler.forEach(tr => {
      const d = tarihNesne(tr), gunL = l.filter(x => x.m.tarih === tr);
      t += "\n📅 *" + goster(tr) + " " + trBuyuk(GUNLER[d.getDay()]) + "*" + (tatilKume.has(tr) ? " (resmi tatil)" : "") + "\n";
      const gr = [...new Set(gunL.map(x => grupAd(x.p)))].sort((a, b) => a.localeCompare(b, "tr"));
      gr.forEach(gAd => {
        const kisiler = gunL.filter(x => grupAd(x.p) === gAd).sort((a, b) => a.p.ad.localeCompare(b.p.ad, "tr"));
        if (!sec) t += "🔧 " + gAd + " (" + kisiler.length + ")\n";
        kisiler.forEach((x, i) => { t += (i + 1) + ". " + mesaiAdYaz(x.p.ad) + (+x.m.saat && +x.m.saat !== MESAI_SAAT ? " (" + sayi(x.m.saat) + " saat)" : "") + "\n"; });
      });
      t += "Toplam: " + gunL.length + " kişi\n";
    });
    $("#mwMetin").value = t.trim();
  };
  ["mwB", "mwS", "mwG"].forEach(id => $("#" + id).onchange = yap);
  yap();
  $("#mwKapat").onclick = pencereKapat;
  $("#mwKopya").onclick = () => panoyaKopyala($("#mwMetin").value);
  $("#mwWa").onclick = () => { const t = $("#mwMetin").value.trim(); if (t) window.open("https://wa.me/?text=" + encodeURIComponent(t), "_blank"); };
}
async function mesaiYaz(pid, t, durum, saat, not, gece) {   // gece verilmezse eskisi korunur
  const i = V.mesai.findIndex(m => m.personelId === pid && m.tarih === t);
  if (!durum) { if (i >= 0) V.mesai.splice(i, 1); return; }
  const kayit = { id: i >= 0 ? V.mesai[i].id : yeniId(V.mesai), personelId: pid, tarih: t, durum, saat: durum === "gece" ? 0 : durum === "geldi" ? (+saat > 0 ? +saat : MESAI_SAAT) : (+saat || MESAI_SAAT), not: not || "" };
  const gs = Math.max(0, +(gece === undefined ? (V.mesai[i] || {}).gece : gece) || 0);
  if (gs && (durum === "geldi" || durum === "gece")) kayit.gece = gs;
  if (i >= 0) V.mesai[i] = kayit; else V.mesai.push(kayit);
}
function mesaiHucrePencere(pid, t) {
  const p = personelBul(pid), m = mesaiKayit(pid, t) || {}, iz = mesaiIzinde(pid, t), d = tarihNesne(t);
  const btn = (durum, etiket, renk) => '<button class="kucuk" data-d="' + durum + '" style="padding:10px 14px;font-size:15px;' + (m.durum === durum ? "outline:3px solid " + renk + ";" : "") + "border-color:" + renk + ";color:" + renk + '">' + etiket + "</button>";
  pencereAc("<h2>" + esc(p.ad) + "</h2>" +
    '<div class="not" style="margin-bottom:10px">' + goster(t) + " " + GUNLER[d.getDay()] + (tatilKume.has(t) ? " · resmi tatil" : "") + (iz ? ' · <span class="eksi">bu gün ' + esc(trKucuk(iz.tur)) + "de</span>" : "") + "</div>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">' + btn("plan", "📋 Planlı", "#b7791f") + btn("geldi", "✔ Geldi", "#1e7b34") + btn("gelmedi", "✗ Gelmedi", "#c0392b") + (atolyeMi() ? btn("gece", "🌙 Sadece gece", "#4b3f9e") : "") + btn("", "Temizle", "#666") + "</div>" +
    '<div class="form"><div><label>Mesai saati</label><input id="mhSaat" type="number" min="0.5" step="0.5" value="' + (m.saat || MESAI_SAAT) + '"></div>' + (atolyeMi() ? '<div><label>🌙 Gece saati (yoksa boş bırak)</label><input id="mhGece" type="number" min="0" step="0.5" value="' + (m.gece || "") + '"></div>' : "") + '<div><label>Not</label><input id="mhNot" value="' + esc(m.not || "") + '"></div></div>' +
    '<h2 style="margin-top:16px">İzin / puantaj kodu</h2>' +
    (iz ? '<div class="ozet"><span>Bu gün <b style="color:#6b4e9b">' + izinGunKodu(iz, t) + "</b> — " + esc(iz.tur) + " (" + goster(iz.baslangic) + ", " + sayi(iz.gun) + " gün, iş başı " + goster(iz.isBasi) + ')</span></div><button class="kucuk" id="mhIzinAc" style="margin-top:8px">İzin kaydını aç</button>'
      : '<div class="not" style="margin-bottom:6px">Bu güne izin girmek için türünü seç; izin penceresi bu tarihle dolu açılır, gün sayısını girip kaydedersin (izin listesine, kalan izne ve forma işler).</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' + IZIN_TURLERI.map(tur => '<button class="kucuk" data-it="' + esc(tur) + '" title="' + esc(tur) + '"><b style="color:#6b4e9b">' + IZIN_KOD[tur] + "</b> " + esc(tur.replace(" / İDARİ İZİN", "").toLocaleLowerCase("tr-TR")) + "</button>").join("") + "</div>") +
    '<div class="pencere-alt"><button id="mhKapat">Kapat</button></div>');
  $("#mhKapat").onclick = pencereKapat;
  if (iz) $("#mhIzinAc").onclick = () => izinPencere(iz.id);
  $$("#pencereKutu [data-it]").forEach(b => b.onclick = () => izinPencere(null, pid, { tur: b.dataset.it, baslangic: t, yil: +t.slice(0, 4) }));
  $$("#pencereKutu [data-d]").forEach(b => b.onclick = async () => {
    const gc = document.getElementById("mhGece");
    if (gc && +gc.value > 0 && (b.dataset.d === "plan" || b.dataset.d === "gelmedi")) { bildir("Gece saati sadece Geldi ya da Sadece gece ile yazılır.", true); return; }
    if (b.dataset.d === "gece" && !(+gc.value > 0)) { bildir("Gece saatini yaz.", true); gc.focus(); return; }
    await mesaiYaz(pid, t, b.dataset.d, $("#mhSaat").value, $("#mhNot").value.trim(), gc ? gc.value : undefined);
    if (await kaydet("mesai")) { pencereKapat(); SAYFALAR.mesai(); }
  });
}
function mesaiGunPencere(t) {
  const kisiler = mesaiKisiler(), d = tarihNesne(t);
  const sec = (pid) => { const m = mesaiKayit(pid, t) || {}; return '<select data-mp="' + pid + '" style="width:auto">' +
    [["", "—"], ["plan", "📋 Planlı"], ["geldi", "✔ Geldi"], ["gelmedi", "✗ Gelmedi"]].concat(m.durum === "gece" ? [["gece", "🌙 Sadece gece"]] : []).map(o => '<option value="' + o[0] + '"' + ((m.durum || "") === o[0] ? " selected" : "") + ">" + o[1] + "</option>").join("") + "</select>"; };
  pencereAc("<h2>" + goster(t) + " " + GUNLER[d.getDay()] + " — toplu işaretle</h2>" +
    '<div class="not" style="margin-bottom:8px">Her personel için durumu seç, en altta Kaydet\'e bas. Planlı olanları tek tıkla "Geldi" yapabilirsin.</div>' +
    '<div style="display:flex;gap:6px;margin-bottom:8px"><button class="kucuk" id="mgPlanGeldi">📋 Planlıların hepsi → ✔ Geldi</button><button class="kucuk" id="mgPlanGelmedi">📋 Planlıların hepsi → ✗ Gelmedi</button></div>' +
    '<div style="max-height:55vh;overflow:auto;border:1px solid var(--cizgi);border-radius:8px"><table><tbody>' +
    kisiler.map(p => { const m = mesaiKayit(p.id, t) || {}, iz = mesaiIzinde(p.id, t);
      return "<tr><td>" + esc(p.ad) + (iz ? ' <span class="not">(' + esc(trKucuk(iz.tur)) + ")</span>" : "") + '</td><td class="not">' + esc(((GRUPLAR.find(x => x[0] === sirketKlasoru(p)) || ["", ""])[1])) + "</td><td>" + sec(p.id) +
        '</td><td><input data-ms="' + p.id + '" type="number" min="0.5" step="0.5" value="' + (m.saat || MESAI_SAAT) + '" style="width:70px" title="saat"></td></tr>'; }).join("") +
    "</tbody></table></div>" +
    '<div class="pencere-alt"><button id="mgIptal">Vazgeç</button><button class="ana" id="mgKaydet">Kaydet</button></div>');
  $("#mgIptal").onclick = pencereKapat;
  const toplu = hedef => $$("#pencereKutu [data-mp]").forEach(s => { if (s.value === "plan") s.value = hedef; });
  $("#mgPlanGeldi").onclick = () => toplu("geldi"); $("#mgPlanGelmedi").onclick = () => toplu("gelmedi");
  $("#mgKaydet").onclick = async () => {
    for (const s of $$("#pencereKutu [data-mp]")) {
      const pid = +s.dataset.mp, eski = mesaiKayit(pid, t), saat = $('#pencereKutu [data-ms="' + pid + '"]').value;
      if ((eski ? eski.durum : "") === s.value && (!eski || +eski.saat === +saat)) continue;
      await mesaiYaz(pid, t, s.value, saat, eski ? eski.not : "");
    }
    if (await kaydet("mesai")) { pencereKapat(); bildir("Kaydedildi."); SAYFALAR.mesai(); }
  };
}
// Basit Excel (.xlsx) üretici: satirlar = [[hücre,...],...]; kalin = kalın yazılacak satır numaraları (0'dan)
async function basitXlsx(sayfaAdi, satirlar, kalin, genislik) {
  const xe = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const harf = i => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const rows = satirlar.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => {
    if (v === "" || v == null) return "";
    const ref = harf(ci) + (ri + 1), st = (kalin || []).includes(ri) ? ' s="1"' : "";
    return typeof v === "number" ? '<c r="' + ref + '"' + st + "><v>" + v + "</v></c>" : '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xe(v) + "</t></is></c>";
  }).join("") + "</row>").join("");
  const cols = (genislik || []).length ? "<cols>" + genislik.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join("") + "</cols>" : "";
  const z = new JSZip();
  z.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  z.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xe(sayfaAdi).slice(0, 31) + '" sheetId="1" r:id="rId1"/></sheets></workbook>');
  z.file("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file("xl/styles.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>');
  z.file("xl/worksheets/sheet1.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + cols + "<sheetData>" + rows + "</sheetData></worksheet>");
  return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", compression: "DEFLATE" });
}
async function mesaiExcel() {
  if (typeof JSZip === "undefined") { bildir("Excel aracı yüklenemedi.", true); return; }
  const [y, a] = mesaiAy.split("-").map(Number), kisiler = mesaiKisiler();
  const l = V.mesai.filter(m => m.tarih.startsWith(mesaiAy) && kisiler.some(p => p.id === m.personelId)).sort((x, z) => x.tarih < z.tarih ? -1 : x.tarih > z.tarih ? 1 : personelBul(x.personelId).ad.localeCompare(personelBul(z.personelId).ad, "tr"));
  const geldi = l.filter(m => m.durum === "geldi"), gelmedi = l.filter(m => m.durum === "gelmedi");
  const grupAdi = p => ((GRUPLAR.find(x => x[0] === sirketKlasoru(p)) || ["", ""])[1]);
  const s = [], kalin = [], geceli = l.some(m => +m.gece);
  s.push(["PERSONEL FAZLA MESAİ TAKİP ÇİZELGESİ"]); kalin.push(0);
  s.push(["DÖNEM: " + AYLAR[a - 1] + " / " + y + (mesaiGrup ? " — " + ((GRUPLAR.find(x => x[0] === mesaiGrup) || ["", ""])[1]) : "")]);
  s.push([]);
  kalin.push(s.length); s.push(["SIRA NO", "PERSONEL ADI SOYADI", "ŞİRKET", "TARİH", "GÜN", "MESAİ SÜRESİ (SAAT)", "NOT"].concat(geceli ? ["GECE SAATİ"] : []));
  (geceli ? l.filter(m => m.durum === "geldi" || m.durum === "gece") : geldi).forEach((m, n) => { const p = personelBul(m.personelId); s.push([n + 1, p.ad, grupAdi(p), goster(m.tarih), GUNLER[tarihNesne(m.tarih).getDay()], +m.saat || 0, m.not || ""].concat(geceli ? [+m.gece || ""] : [])); });
  s.push([]);
  kalin.push(s.length); s.push(["PERSONEL TOPLAM MESAİ ÖZETİ"]);
  kalin.push(s.length); s.push(["", "PERSONEL ADI SOYADI", "ŞİRKET", "MESAİ GÜN SAYISI", mesaiNetMi() ? "GELDİĞİ SAAT" : "TOPLAM MESAİ (SAAT)", "GELMEDİĞİ GÜN"].concat(mesaiNetMi() ? ["GELMEDİĞİ SAAT", "TOPLAM (GELDİĞİ - GELMEDİĞİ)"] : [], geceli ? ["GECE SAATİ"] : []));
  kisiler.forEach(p => { const o = mesaiOzet(p.id); if (o.gun || o.gelmedi || o.gece) s.push(["", p.ad, grupAdi(p), o.gun, o.saat, o.gelmedi].concat(mesaiNetMi() ? [o.gelmediSaat, o.net] : [], geceli ? [o.gece || ""] : [])); });
  if (gelmedi.length) {
    s.push([]);
    kalin.push(s.length); s.push(["PLANLANIP GELMEYENLER (MESAİ ALAMAZ)"]);
    kalin.push(s.length); s.push(["", "PERSONEL ADI SOYADI", "ŞİRKET", "TARİH", "GÜN", mesaiNetMi() ? "DÜŞEN SAAT" : "", "NOT"]);
    gelmedi.forEach(m => { const p = personelBul(m.personelId); s.push(["", p.ad, grupAdi(p), goster(m.tarih), GUNLER[tarihNesne(m.tarih).getDay()], mesaiNetMi() ? +m.saat || 0 : "", m.not || ""]); });
  }
  try {
    const blob = await basitXlsx("MESAİ", s, kalin, [8, 34, 18, 18, 20, 20, 30, 30, 14]);
    const dad = AYLAR[a - 1] + " " + y + " FAZLA MESAİ" + (mesaiGrup ? " - " + mesaiGrup : "") + ".xlsx";
    const r = await DK.dosyaYazResp("6-PUANTAJ VE BORDRO\\MESAİ TAKİP\\" + y + "\\" + dad, blob); const c = await r.json();
    const url = URL.createObjectURL(blob), el = document.createElement("a"); el.href = url; el.download = dad; el.style.display = "none"; document.body.appendChild(el); el.click();
    setTimeout(() => { el.remove(); URL.revokeObjectURL(url); }, 4000);
    bildir(r.ok ? "Excel hazır: " + c.dosya.split("\\").pop() + " (6-PUANTAJ VE BORDRO\\MESAİ TAKİP klasörüne de kaydedildi)" : "Excel indirildi (klasöre kaydedilemedi: " + (c.hata || "") + ")", !r.ok);
  } catch (e) { bildir("Excel hazırlanamadı: " + e.message, true); }
}
function yakinda(baslik, metin) {
  return function () { $("#icerik").innerHTML = "<h1>" + baslik + '</h1><div class="kutu"><p>' + metin + '</p><p class="not">Bu bölüm sıradaki adımlarda eklenecek.</p></div>'; };
}
SAYFALAR.rehber = yakinda("Rehber", "Binaların dahili numaraları ve önemli telefonlar burada aranabilir olacak.");
SAYFALAR.ustyazi = yakinda("Üst Yazılar", "Konu ve muhatap seçilerek resmi biçimde üst yazı (Word) hazırlanacak; gönderilen yazılar listelenecek.");
SAYFALAR.saha = yakinda("Haftalık Saha Raporu", "Haftanın işleri girilecek, rapor senin şablonunla Word olarak hazırlanacak.");

/* ---------------- İhale / Talep (3 şeflik ortak — Supabase bulut) ---------------- */
const SB_URL = "https://zhxtojsjvmwozyggdscw.supabase.co";
const SB_KEY = "sb_publishable_dfouaK3GykJsWHGxOBWKyQ_tPcPfe5b";
let SB = null;
// 2026-12-02: auth.lock kapatıldı — supabase-js'in tarayıcı kilidi (navigator.locks) birden çok pencere/arka plan kontrolünde
// takılıp getSession'ı sonsuza kadar bekletebiliyor ("Ortak alana bağlanıyor…" ekranında kalma).
function sbClient() { if (!SB) { if (!window.supabase) return null; SB = window.supabase.createClient(SB_URL, SB_KEY, { auth: { lock: async (ad, sure, fn) => await fn() } }); } return SB; }
function sbSureli(p, sn, ne) { return Promise.race([p, new Promise((_, red) => setTimeout(() => red(new Error((ne || "Ortak alan") + " " + sn + " saniyede cevap vermedi (internet yavaş ya da kesik).")), sn * 1000))]); }
const SEFLIKLER = ["Avrupa Yakası Bakım Şefliği", "Anadolu Yakası Bakım Şefliği", "Atölyeler Şefliği"];
// Ortak alan girişi (2026-11-29): şeflik artık seçilmez, Supabase kullanıcısından gelir (seflik_kullanici tablosu, benim_seflik()).
// Kullanıcı adı "atolye" → atolye@teknikpanel.app. Oturum tarayıcıda hatırlanır. Kimse başka şeflik adına işlem yapamaz (sunucu kontrol eder).
let SB_SEF = null, SB_KULLANICI = "";
function seflikAdi() { return SB_SEF || ""; }
function sbEposta(ad) { ad = String(ad || "").trim().toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g"); return ad.includes("@") ? ad : ad + "@teknikpanel.app"; }
async function sbGiris() {
  const sb = sbClient(); if (!sb) throw new Error("Supabase yüklenemedi (internet gerekli).");
  const { data } = await sbSureli(sb.auth.getSession(), 10, "Giriş kontrolü");
  if (!data || !data.session) { SB_SEF = null; return false; }
  if (!SB_SEF) {
    const r = await sbSureli(sb.rpc("benim_seflik"), 10, "Şeflik bilgisi"); if (r.error) throw new Error(r.error.message);
    SB_SEF = r.data || null; SB_KULLANICI = String(data.session.user.email || "").split("@")[0];
    // 2026-11-29o: açık klasörün şefliği ile ortak alan kullanıcısı uyuşmazsa (Avrupa klasöründe atolye girişi gibi) oturumu kapat, yeniden sor.
    const ilk = s => String(s || "").trim().split(/\s+/)[0].toLocaleLowerCase("tr-TR");
    if (SB_SEF && ilk(SB_SEF) !== ilk(sef("sefAdi"))) {
      try { await sb.auth.signOut({ scope: "local" }); } catch (e) {}
      const bulunan = SB_SEF; SB_SEF = null; SB_KULLANICI = "";
      throw new Error("Açık klasör " + sef("sefAdi") + ", ama ortak alan girişi " + bulunan + ". Doğru şeflik kullanıcısıyla tekrar gir.");
    }
  }
  return !!SB_SEF;
}
function sbGirisEkrani(sonra) {
  $("#icerik").innerHTML = '<div class="og-sahne"><div class="og-kart">' +
    '<div class="og-ust"><div class="og-kilit">🔐</div><h1>Ortak alan girişi</h1><div class="og-sef">' + esc(sef("sefAdi")) + "</div></div>" +
    '<form id="gf" class="og-form" autocomplete="on">' +
    '<label>Kullanıcı adı</label><input name="k" autocomplete="username" placeholder="avrupa / atolye / anadolu">' +
    '<label>Şifre</label><input name="s" type="password" autocomplete="current-password">' +
    '<button class="ana" type="submit">Giriş yap</button><div class="eksi" id="gHata"></div></form>' +
    '<div class="og-bilgi"><div>🏭 Depo · 🔁 Şeflikler arası</div>' +
    (V.ayarlar && V.ayarlar.bulutVeri ? "<div>Bu bilgisayar şefliğin ortak verisine bağlı: personel, izin, mesai ve diğer kayıtlar girişten sonra yüklenir. Başka şeflik göremez.</div></div>"
      : "<div>Bir kez girince bu bilgisayar hatırlar. Personel, izin, mesai ve zimmet kayıtların bu bilgisayarda kalır, başka şeflik göremez.</div></div>") +
    "</div></div>";
  const ki = $("#gf").k; if (ki) ki.focus();
  $("#gf").onsubmit = async e => {
    e.preventDefault(); const f = e.target; $("#gHata").textContent = "";
    try {
      const sb = sbClient();
      const { error } = await sb.auth.signInWithPassword({ email: sbEposta(f.k.value), password: f.s.value });
      if (error) throw new Error(/invalid login/i.test(error.message) ? "Kullanıcı adı ya da şifre yanlış." : error.message);
      SB_SEF = null;
      if (!(await sbGiris())) { await sb.auth.signOut(); throw new Error("Bu kullanıcı bir şefliğe bağlanmamış."); }
      bildir("Giriş yapıldı: " + SB_SEF); sonra();
    } catch (x) { $("#gHata").textContent = x.message; }
  };
}
async function sbCikis() {
  if (!confirm("Ortak alandan çıkış yapılsın mı? Tekrar girmek için şifre gerekir.")) return;
  // 2026-11-29k: başka PC'de "çıkış yapıldı" deyip oturum kalıyordu (sunucu signOut hatası sessizce yutuluyordu).
  // Yerel oturumu kesin sil (scope local, sunucuya gitmez) + tarayıcıdaki anahtarı elle de temizle.
  const sb = sbClient();
  try { await sb.auth.signOut({ scope: "local" }); } catch (e) {}
  try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  SB_SEF = null; SB_KULLANICI = ""; DK.bdKull = null; bildir("Ortak alandan çıkış yapıldı."); git();
}
function ortakSayfa(ciz) {
  $("#icerik").innerHTML = '<div class="kutu">Ortak alana bağlanıyor…</div>';
  (async () => {
    try { if (await sbGiris()) ciz(); else sbGirisEkrani(ciz); }
    catch (e) { $("#icerik").innerHTML = '<div class="kutu eksi">Ortak alana bağlanılamadı: ' + esc(e.message) + ' <button id="oTekrar">Tekrar dene</button></div>'; const t = $("#oTekrar"); if (t) t.onclick = () => ortakSayfa(ciz); }
  })();
}
function ortakRozet() { return '<span class="dpill" style="background:#e8f0fb;color:#1F4E78;border-color:#cfe0f5">🔐 ' + esc(seflikAdi()) + '</span> <button id="oCikis" class="kucuk">Çıkış</button>'; }
function ortakRozetBagla() { const b = $("#oCikis"); if (b) b.onclick = sbCikis; }
let ihaleStok = [], ihaleArama = "", ihaleKategori = "", talepSepet = [], talepTesis = "", talepBrans = "";

async function ihaleStokYukle() {
  const sb = sbClient(); if (!sb) throw new Error("Supabase yüklenemedi (internet gerekli).");
  const hepsi = []; let bas = 0; const sayfa = 1000;
  while (true) {
    const { data, error } = await sb.from("stok").select("urun_kodu,ad,birim,kategori,ihale_miktari,kalan").order("ad").range(bas, bas + sayfa - 1);
    if (error) throw new Error(error.message);
    hepsi.push(...(data || []));
    if (!data || data.length < sayfa) break;
    bas += sayfa;
  }
  ihaleStok = hepsi;
}
SAYFALAR.ihale = function () { ortakSayfa(ihaleCiz); };
function ihaleCiz() {
  if (typeof ihaleSekme !== "undefined" && ihaleSekme === "gecmis") return talepGecmisSayfa("ihale");
  $("#icerik").innerHTML =
    '<div class="ust"><h1>İhale / Talep</h1>' + ortakRozet() +
    ' <button id="iYenile">🔄 Yenile</button></div>' + talepSekmeleri("ihale") +
    '<div class="not" style="margin-top:-6px;margin-bottom:10px">Ortak ihale stoğu — 3 şeflik aynı listeyi görür. Talep oluşturunca <b>kalan</b> düşer ve talep formu Excel olarak iner. <b>İnternet gerekir.</b></div>' +
    '<div id="iDurum" class="kutu">Stok yükleniyor…</div>' +
    '<div id="iGovde" hidden>' +
      '<div id="iSepet"></div>' +
      '<div class="ust" style="margin:4px 0 8px"><input class="ara" id="iAra" placeholder="Ara: ürün kodu, malzeme…" value="' + esc(ihaleArama) + '"><select id="iKat" style="max-width:240px"></select><span class="not" id="iSay"></span></div>' +
      '<div class="kutu" style="padding:8px;overflow:auto;max-height:calc(100vh - 300px);min-height:320px"><table class="ptablo" style="width:100%"><thead style="position:sticky;top:0;background:#fff;z-index:1"><tr>' +
      '<th style="width:88px">Kod</th><th>Malzeme</th><th style="width:64px">Birim</th><th style="width:60px">Kalan</th><th style="width:150px"></th></tr></thead><tbody id="iTablo"></tbody></table></div>' +
    '</div>';
  ortakRozetBagla();
  $("#iYenile").onclick = () => SAYFALAR.ihale();
  talepSekmeBagla("ihale");
  (async () => {
    try {
      await ihaleStokYukle();
      $("#iDurum").hidden = true; $("#iGovde").hidden = false;
      const kats = [...new Set(ihaleStok.map(s => s.kategori))].sort();
      $("#iKat").innerHTML = '<option value="">Tüm kategoriler</option>' + kats.map(k => '<option' + (ihaleKategori === k ? ' selected' : '') + '>' + esc(k) + '</option>').join("");
      $("#iAra").oninput = e => { ihaleArama = e.target.value; ihaleTabloCiz(); };
      $("#iKat").onchange = e => { ihaleKategori = e.target.value; ihaleTabloCiz(); };
      ihaleTabloCiz(); sepetCiz();
    } catch (e) { $("#iDurum").innerHTML = '<span class="eksi">Stok yüklenemedi: ' + esc(e.message) + '</span> <button id="iTekrar">Tekrar dene</button>'; const t = $("#iTekrar"); if (t) t.onclick = () => SAYFALAR.ihale(); }
  })();
};
function ihaleTabloCiz() {
  const a = trKucuk(ihaleArama);
  const l = ihaleStok.filter(s => (!ihaleKategori || s.kategori === ihaleKategori) && (!a || trKucuk(s.ad + " " + s.urun_kodu).includes(a)));
  if ($("#iSay")) $("#iSay").textContent = l.length + " / " + ihaleStok.length + " kalem";
  $("#iTablo").innerHTML = l.slice(0, 400).map(s => {
    const sep = talepSepet.find(x => x.urun_kodu === s.urun_kodu), az = s.kalan <= 0;
    return '<tr><td class="not">' + esc(s.urun_kodu) + '</td><td>' + esc(s.ad) + '</td><td class="not">' + esc(s.birim || "") + '</td>' +
      '<td style="font-weight:700;color:' + (az ? "#c0392b" : s.kalan <= 5 ? "#b7791f" : "#1e7b34") + '">' + s.kalan + '</td>' +
      '<td class="sag">' + (sep ? '<span class="not">sepette ' + sep.miktar + '</span> <button class="kucuk tehlike" data-cik="' + esc(s.urun_kodu) + '">çıkar</button>' :
        (az ? '<span class="not">stok yok</span>' : '<button class="kucuk ana" data-ekle="' + esc(s.urun_kodu) + '">+ sepete</button>')) + '</td></tr>';
  }).join("") + (l.length > 400 ? '<tr><td colspan="5" class="not">… ilk 400 gösterildi, aramayı daralt</td></tr>' : (l.length ? "" : '<tr><td colspan="5" class="not">Sonuç yok.</td></tr>'));
  $$("#iTablo [data-ekle]").forEach(b => b.onclick = () => { const s = ihaleStok.find(x => x.urun_kodu === b.dataset.ekle); if (s) { talepSepet.push({ urun_kodu: s.urun_kodu, ad: s.ad, birim: s.birim, kalan: s.kalan, miktar: 1, aciklama: "" }); ihaleTabloCiz(); sepetCiz(); } });
  $$("#iTablo [data-cik]").forEach(b => b.onclick = () => { talepSepet = talepSepet.filter(x => x.urun_kodu !== b.dataset.cik); ihaleTabloCiz(); sepetCiz(); });
}
function sepetCiz() {
  const el = $("#iSepet"); if (!el) return;
  if (!talepSepet.length) { el.innerHTML = ""; return; }
  el.innerHTML = '<div class="kutu" style="background:#f7fbf8;border-color:#cfe8d6"><div class="ust" style="margin-bottom:8px"><h2 style="margin:0;font-size:16px">🧾 Talep sepeti (' + talepSepet.length + ')</h2>' +
    '<input id="tTesis" list="dlOrtakTesis" placeholder="Tesis (ör. FLORYA)" style="max-width:220px" value="' + esc(talepTesis) + '">' + ortakTesisDatalist() + '<input id="tBrans" placeholder="Branş (ör. HIRDAVAT)" style="max-width:180px" value="' + esc(talepBrans) + '">' +
    '<button class="ana" id="tOlustur">✓ Talep oluştur + Excel</button> <button id="tTemizle">Temizle</button></div>' +
    '<table class="ptablo" style="width:100%"><thead><tr><th>Malzeme</th><th style="width:90px">Miktar</th><th style="width:60px">Birim</th><th>Açıklama</th><th style="width:40px"></th></tr></thead><tbody>' +
    talepSepet.map((it, i) => '<tr><td>' + esc(it.ad) + ' <span class="not">(' + esc(it.urun_kodu) + ', kalan ' + it.kalan + ')</span></td>' +
      '<td><input type="number" min="1" max="' + it.kalan + '" value="' + it.miktar + '" data-mik="' + i + '" style="width:72px"></td>' +
      '<td class="not">' + esc(it.birim || "") + '</td><td><input data-ack="' + i + '" value="' + esc(it.aciklama) + '" placeholder="(isteğe bağlı)"></td>' +
      '<td class="sag"><button class="kucuk tehlike" data-sepsil="' + i + '">🗑</button></td></tr>').join("") +
    '</tbody></table></div>';
  $("#tTesis").oninput = e => talepTesis = e.target.value;
  $("#tBrans").oninput = e => talepBrans = e.target.value;
  $$("#iSepet [data-mik]").forEach(inp => inp.onchange = e => { const it = talepSepet[+inp.dataset.mik]; it.miktar = Math.max(1, Math.min(it.kalan || 999999, +e.target.value || 1)); e.target.value = it.miktar; });
  $$("#iSepet [data-ack]").forEach(inp => inp.oninput = e => talepSepet[+inp.dataset.ack].aciklama = e.target.value);
  $$("#iSepet [data-sepsil]").forEach(b => b.onclick = () => { talepSepet.splice(+b.dataset.sepsil, 1); ihaleTabloCiz(); sepetCiz(); });
  $("#tTemizle").onclick = () => { talepSepet = []; ihaleTabloCiz(); sepetCiz(); };
  $("#tOlustur").onclick = talepOlustur;
}
async function talepOlustur() {
  const sepet = talepSepet.filter(x => +x.miktar > 0);
  if (!sepet.length) { bildir("Sepet boş.", true); return; }
  for (const it of sepet) { if (+it.miktar > it.kalan) { bildir(it.ad + ": kalan " + it.kalan + ", " + it.miktar + " istenemez.", true); return; } }
  if (!confirm(sepet.length + " kalem için talep oluşturulacak; ortak stoktan düşecek (geri alınmaz). Devam?")) return;
  const kalemler = sepet.map(it => ({ urun_kodu: it.urun_kodu, ad: it.ad, birim: it.birim || "", miktar: +it.miktar, aciklama: it.aciklama || "", brans: talepBrans, tesis: talepTesis }));
  try {
    bildir("Talep gönderiliyor…");
    const sb = sbClient();
    const { data, error } = await sb.rpc("talep_olustur", { p_seflik: seflikAdi(), p_birim_adi: "İşletmeler Müdürlüğü - " + seflikAdi(), p_olusturan: seflikAdi(), p_kalemler: kalemler });
    if (error) throw new Error(error.message);
    await talepExcel({ id: data, tarih: bugun(), seflik: seflikAdi(), kalemler });
    talepSepet = [];
    await ihaleStokYukle(); ihaleTabloCiz(); sepetCiz();
    bildir("Talep #" + data + " oluşturuldu, stok düştü, Excel indi.");
  } catch (e) { bildir("Talep oluşturulamadı: " + e.message, true); }
}
// Talep formu (2026-11-29): Fatih'in "AL NALBUR TALEP" Excel'inden temizlenmiş şablon (sablonlar/talep_sablonu.xlsx) BİREBİR doldurulur.
// Şablon: B7 BİRİM ADI, B8 TALEP TARİHİ, 11. satır başlık, 12. satır örnek veri satırı (stiller s4 S.N, s6 kod, s7 cins, s8 miktar, s9 birim/branş/tesis, s10 açıklama).
// Dosya: 11-TALEPLER\<yıl>\TALEP No N - gg.aa.yyyy.xlsx (genel talepte "GENEL TALEP No N"). Talep silinince dosyası da silinir.
const TALEP_KLASOR = "11-TALEPLER";
function talepDosyaAdi(t) { return (t.genel ? "GENEL TALEP No " : "TALEP No ") + t.id + " - " + goster(String(t.tarih || bugun()).slice(0, 10)) + ".xlsx"; }
function talepKlasoru(t) { return TALEP_KLASOR + "\\" + String(t.tarih || bugun()).slice(0, 4); }
async function talepSablonBlob(t) {
  const zip = await JSZip.loadAsync(await (await fetch("sablonlar/talep_sablonu.xlsx")).arrayBuffer());
  let sh = await zip.file("xl/worksheets/sheet1.xml").async("string");
  const X = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const yazi = (ref, st, v) => '<c r="' + ref + '" s="' + st + '" t="inlineStr"><is><t xml:space="preserve">' + X(v) + "</t></is></c>";
  const sayi = (ref, st, v) => (v === "" || v == null || isNaN(+v)) ? yazi(ref, st, v) : '<c r="' + ref + '" s="' + st + '"><v>' + (+v) + "</v></c>";
  sh = sh.replace(/<c r="B7" s="(\d+)" t="s"><v>\d+<\/v><\/c>/, (m, s) => yazi("B7", s, "BİRİM ADI       : İşletmeler Müdürlüğü - " + t.seflik))
         .replace(/<c r="B8" s="(\d+)" t="s"><v>\d+<\/v><\/c>/, (m, s) => yazi("B8", s, "TALEP TARİHİ :  " + goster(String(t.tarih || bugun()).slice(0, 10))));
  const satirlar = (t.kalemler || []).map((k, i) => {
    const r = 12 + i, uzun = Math.max(String(k.aciklama || "").length / 55, String(k.ad || "").length / 50);
    const ht = Math.max(24, Math.ceil(uzun) * 13);
    return '<row r="' + r + '" spans="2:9" ht="' + ht + '" customHeight="1">' + sayi("B" + r, 4, i + 1) + sayi("C" + r, 6, k.urun_kodu || "") + yazi("D" + r, 7, k.ad) + sayi("E" + r, 8, k.miktar) +
      yazi("F" + r, 9, k.birim || "") + yazi("G" + r, 10, k.aciklama || "") + yazi("H" + r, 9, k.brans || "") + yazi("I" + r, 9, k.tesis || "") + "</row>";
  }).join("");
  const son = Math.max(12, 11 + (t.kalemler || []).length);
  // Dikkat: replace'e düz metin verme ("$2" gibi ifadeler grup sanılır) — hep fonksiyon kullan
  sh = sh.replace(/<row r="12"[\s\S]*?<\/row>/, () => satirlar || '<row r="12" spans="2:9"/>').replace(/<dimension ref="[^"]*"\/>/, () => '<dimension ref="B2:I' + son + '"/>');
  zip.file("xl/worksheets/sheet1.xml", sh);
  let wb = await zip.file("xl/workbook.xml").async("string");
  wb = wb.replace(/(<definedName name="Print_Area"[^>]*>)[^<]*(<\/definedName>)/, (m, a, b) => a + "'AL NALBUR'!$B$2:$I$" + son + b);
  zip.file("xl/workbook.xml", wb);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
async function talepExcel(t, indirme) {
  const blob = await talepSablonBlob(t);
  const dad = talepDosyaAdi(t);
  try { if (!DK.demo && DK.handle) { await DK.klasorHazir(talepKlasoru(t)); await DK.dosyaYazResp(talepKlasoru(t) + "\\" + dad, blob, true); } } catch (e) { console.error(e); }
  if (indirme === false) return;
  const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = dad; a.style.display = "none"; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
async function talepDosyaSil(t) {
  try { if (DK.demo || !DK.handle) return; await DK.dosyaSil(talepKlasoru(t) + "\\" + talepDosyaAdi(t)); } catch (e) {}
}
async function talepGecmis() {
  try {
    const sb = sbClient(); if (!sb) throw new Error("Supabase yok");
    const { data, error } = await sb.from("talep").select("*").order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error(error.message);
    const l = data || [];
    pencereAc('<h2>📜 Son talepler (' + l.length + ')</h2><div class="not" style="margin-bottom:8px">Sil → malzemeler stoğa GERİ eklenir. Düzelt → miktarları değiştir, stok farkı kendiliğinden ayarlanır.</div>' + (l.length ? '<div style="max-height:58vh;overflow:auto">' + l.map(t => {
      const kal = (t.kalemler || []), adet = kal.reduce((s, k) => s + (+k.miktar || 0), 0);
      return '<div class="kutu" style="margin-bottom:8px"><div class="ust" style="margin:0 0 6px"><b>No ' + t.id + '</b> · ' + esc(t.seflik || "") + ' · ' + esc(goster(t.tarih)) + ' <span class="not">(' + kal.length + ' kalem, ' + adet + ' adet)</span>' +
        '<span style="margin-left:auto"></span><button class="kucuk" data-tx="' + t.id + '">📄 Excel</button>' + (t.seflik === seflikAdi() ? ' <button class="kucuk" data-tduz="' + t.id + '">✏ Düzelt</button> <button class="kucuk tehlike" data-tsil="' + t.id + '">🗑 Sil</button>' : ' <span class="not">başka şefliğin talebi</span>') + '</div>' +
        '<div class="not">' + kal.map(k => esc(k.ad) + " ×" + k.miktar).join(", ") + '</div></div>';
    }).join("") + '</div>' : '<div class="not">Henüz talep yok.</div>') + '<div class="pencere-alt"><button id="tgKapat">Kapat</button></div>');
    $("#tgKapat").onclick = pencereKapat;
    $$("#pencereKutu [data-tx]").forEach(b => b.onclick = () => { const t = l.find(x => x.id == b.dataset.tx); if (t) talepExcel({ id: t.id, tarih: t.tarih, seflik: t.seflik, kalemler: t.kalemler || [] }); });
    $$("#pencereKutu [data-tsil]").forEach(b => b.onclick = () => talepSil(l.find(x => x.id == b.dataset.tsil)));
    $$("#pencereKutu [data-tduz]").forEach(b => b.onclick = () => { const t = l.find(x => x.id == b.dataset.tduz); if (t) talepDuzeltPencere(t); });
  } catch (e) { bildir("Geçmiş alınamadı: " + e.message, true); }
}
async function talepSil(t) {
  if (typeof t !== "object") t = { id: t };
  const id = t.id;
  if (!confirm("Talep No " + id + " silinsin mi?\n\nİçindeki malzemeler ortak stoğa GERİ eklenecek, talep Excel dosyası da klasörden KALICI olarak silinecek.")) return;
  try {
    const sb = sbClient(); const { error } = await sb.rpc("talep_sil", { p_id: id });
    if (error) throw new Error(error.message);
    if (t.tarih) await talepDosyaSil(t);
    bildir("Talep #" + id + " silindi, stok geri eklendi, dosyası silindi.");
    try { await ihaleStokYukle(); if ($("#iTablo")) ihaleTabloCiz(); } catch (e) {}
    talepGecmis();
  } catch (e) { bildir("Silinemedi: " + e.message, true); }
}
function talepDuzeltPencere(t) {
  const kal = (t.kalemler || []).map(k => ({ ...k }));
  pencereAc('<h2>✏ Talep No ' + t.id + ' düzelt</h2><div class="not" style="margin-bottom:8px">Miktarı değiştir ya da satırı 0 yap/çıkar. Kaydedince stok farkı ayarlanır (örn. 5→3 ise 2 adet stoğa döner).</div>' +
    '<div style="max-height:50vh;overflow:auto"><table class="ptablo" style="width:100%"><thead><tr><th>Malzeme</th><th style="width:90px">Miktar</th><th style="width:40px"></th></tr></thead><tbody id="tdTablo">' +
    kal.map((k, i) => '<tr data-r="' + i + '"><td>' + esc(k.ad) + ' <span class="not">(' + esc(k.urun_kodu) + ')</span></td><td><input type="number" min="0" value="' + (+k.miktar || 0) + '" data-dm="' + i + '" style="width:72px"></td><td class="sag"><button class="kucuk tehlike" data-dsil="' + i + '">🗑</button></td></tr>').join("") +
    '</tbody></table></div><div class="pencere-alt"><button class="ana" id="tdKaydet">Kaydet</button> <button id="tdKapat">Vazgeç</button></div>');
  $("#tdKapat").onclick = pencereKapat;
  $$("#pencereKutu [data-dm]").forEach(inp => inp.onchange = e => { kal[+inp.dataset.dm].miktar = Math.max(0, +e.target.value || 0); });
  $$("#pencereKutu [data-dsil]").forEach(b => b.onclick = () => { kal[+b.dataset.dsil].miktar = 0; b.closest("tr").style.opacity = .4; const inp = b.closest("tr").querySelector("[data-dm]"); if (inp) inp.value = 0; });
  $("#tdKaydet").onclick = async () => {
    const yeni = kal.filter(k => +k.miktar > 0).map(k => ({ urun_kodu: k.urun_kodu, ad: k.ad, birim: k.birim || "", miktar: +k.miktar, aciklama: k.aciklama || "", brans: k.brans || "", tesis: k.tesis || "" }));
    if (!yeni.length) { if (!confirm("Tüm kalemler 0 — bu talep silinecek (stok geri eklenecek). Devam?")) return; pencereKapat(); return talepSil(t); }
    try {
      const sb = sbClient(); const { error } = await sb.rpc("talep_guncelle", { p_id: t.id, p_kalemler: yeni });
      if (error) throw new Error(error.message);
      try { await talepExcel({ id: t.id, tarih: t.tarih, seflik: t.seflik, kalemler: yeni }, false); } catch (e) {}
      bildir("Talep #" + t.id + " güncellendi, stok farkı ayarlandı, Excel dosyası yenilendi.");
      try { await ihaleStokYukle(); if ($("#iTablo")) ihaleTabloCiz(); } catch (e) {}
      talepGecmis();
    } catch (e) { bildir("Güncellenemedi: " + e.message, true); }
  };
}
function seflikSec() {
  pencereAc('<h2>Bu bilgisayar hangi şeflik?</h2><div class="not" style="margin-bottom:10px">Talep bu şeflik adına oluşturulur. Bir kez seç, kayıtlı kalır.</div>' +
    '<div style="display:flex;flex-direction:column;gap:8px">' + SEFLIKLER.map(s => '<button class="' + (seflikAdi() === s ? "ana" : "") + '" data-sf="' + esc(s) + '">' + esc(s) + '</button>').join("") + '</div>' +
    '<div class="pencere-alt"><button id="sfKapat">Kapat</button></div>');
  $("#sfKapat").onclick = pencereKapat;
  $$("#pencereKutu [data-sf]").forEach(b => b.onclick = async () => { V.ayarlar = V.ayarlar || {}; V.ayarlar.seflik = b.dataset.sf; await kaydet("ayarlar"); pencereKapat(); bildir("Şeflik: " + b.dataset.sf); SAYFALAR.ihale(); });
}

/* ---------------- başlat ---------------- */
window.baslat = async function () {
  try {
    // Ortak veri (Atölye 4 bilgisayar): klasördeki ayarlarda bulutVeri varsa önce ortak alan girişi, sonra veriler Supabase'ten
    DK.bulut = false;
    if (!DK.demo) {
      const yerel = (await DK.jsonOku("ayarlar")).veri || {};
      if (yerel.bulutVeri) {
        V.ayarlar = yerel;
        if (!(await sbGiris())) { sbGirisEkrani(() => window.baslat()); return; }
        DK.bulut = true; DK.ana = !!yerel.anaBilgisayar; DK.bdKull = null;
      }
    }
    const [veri, bilgi] = await Promise.all([api("/api/veri"), api("/api/bilgi")]);
    SURUM = veri._surum || {}; delete veri._surum;
    Object.assign(V, veri); BILGI = bilgi;
    if (!V.ayarlar || Array.isArray(V.ayarlar)) V.ayarlar = {};
    window.__veriHazir = true;   // ortak.js transfer bildirimi bundan önce çalışmasın (şeflik adı ayarlardan gelir)
    tatilYenile();
    sefBaslikYaz();
    // Program her açılışta Mesai sayfasında başlasın (adres çubuğunda kalan eski iz önemsenmesin)
    try { history.replaceState(null, "", location.pathname + location.search + "#ana"); } catch (e) { location.hash = "#ana"; }
    if (V.ayarlar && V.ayarlar.kilit && !kilitAcikMi()) kilitEkrani(); else git();
    if (DK.bulut && DK.handle) DK.fotoYukle(V).then(n => { if (n && /^#(cihaz|tamir)$/.test(location.hash) && $("#pencere").hidden) git(); }).catch(() => {});
    if (DK.bulut && typeof mrTakip === "function") mrTakip();
    if (DK.bulut) setTimeout(() => kayitYedekle(false), 3000);   // ortak verideki tüm kayıtlar klasöre de (2-KAYITLAR)
  } catch (e) {
    $("#icerik").innerHTML = '<div class="kutu eksi">Program başlatılamadı: ' + esc(e.message) + ' <button id="bTekrar">Tekrar dene</button></div>';
    const t = $("#bTekrar"); if (t) t.onclick = () => window.baslat();
  }
};
// Kayıt yedeği (2026-12-22, Fatih: ortak verideki tüm bilgiler klasörde de olsun): her koleksiyon + depo hareketleri 2-KAYITLAR'a json
let yedekleniyor = false;
async function imalatYedek() {   // imalat ve marangoz deposu kayıtları 2-KAYITLAR'a
  let say = 0, hata = 0;
  for (const t of ["imalat", "urun", "teslim"]) { try { await DK.jsonYazYerel("imalat_" + t, JSON.stringify(await dpHepsi(t, "*", "id", true), null, 1), null); say++; } catch (e) { hata++; } }
  if (typeof dpRpcHepsi === "function") for (const [t, f] of [["imalat_malzeme", "imalat_malzeme"], ["marangoz_depo", "marangoz_hareket"]]) { try { await DK.jsonYazYerel(t, JSON.stringify(await dpRpcHepsi(f), null, 1), null); say++; } catch (e) { hata++; } }
  return [say, hata];
}
async function kayitYedekle(elle) {
  if (yedekleniyor || !DK.bulut || !DK.handle) { if (elle && !DK.handle) bildir("Kayıt klasörü seçili değil.", true); return; }
  yedekleniyor = true;
  let say = 0, hata = 0;
  try {
    for (const ad of Object.keys(DK.KOKLER)) {
      if (ad === "ayarlar" || DK.FOTO[ad] || V[ad] == null) continue;   // cihaz/tamir fotoğrafları zaten klasörde JPG
      try { await DK.jsonYazYerel(ad, JSON.stringify(V[ad], null, 1), null); say++; } catch (e) { hata++; }
    }
    try { if (typeof dpHepsi === "function") { const h = await dpHepsi("depo_hareket", "*", "id", true); await DK.jsonYazYerel("depo_hareket", JSON.stringify(h, null, 1), null); say++; } } catch (e) { hata++; }
    if (atolyeMi() && typeof dpHepsi === "function") { const [s, h] = await imalatYedek(); say += s; hata += h; }
    try { if (typeof tzYedekle === "function") say += await tzYedekle(elle); } catch (e) { if (/^Yazılamadı/.test(e.message)) bildir("Terzihane: " + e.message, true); else if (elle) hata++; }   // terzihane tabloları kurulmadıysa açılışta uyarma
    let xs = 0; if (typeof xlHepsi === "function") xs = await xlHepsi();
    if (elle || hata) bildir("Klasöre yedeklendi: " + say + " kayıt dosyası (2-KAYITLAR)" + (xs ? ", " + xs + " Excel / PDF" : "") + (hata ? " · " + hata + " dosyada hata" : "") + ".", !!hata);
  } finally { yedekleniyor = false; }
}
// Ana bilgisayar eşitlemesi (2026-12-02): açılışta arka planda; sonuç sol altta ve bildirimde
let anaEsitleniyor = false;
async function anaEsitleBaslat(elle) {
  if (anaEsitleniyor) { if (elle) bildir("Eşitleme zaten sürüyor."); return; }
  anaEsitleniyor = true;
  const d = $("#durum"), eski = d ? d.innerHTML : "";
  try {
    const s = await DK.anaEsitle(V, m => { if (d) d.textContent = m; });
    // depo hareketleri ayrı tabloda: ana bilgisayarın klasörüne de yedek (2-KAYITLAR\depo_hareket.json)
    try { if (typeof dpHepsi === "function") { const h = await dpHepsi("depo_hareket", "*", "id", true); await DK.jsonYazYerel("depo_hareket", JSON.stringify(h), null); } } catch (e) {}
    if (s && (elle || s.indirilen || s.yuklenen || s.silinen || s.hata))
      bildir("Klasör eşitlendi: " + s.indirilen + " indirildi, " + s.yuklenen + " yüklendi" + (s.silinen ? ", " + s.silinen + " silindi" : "") + (s.hata ? " · " + s.hata + " dosyada hata" : "") + ". Kayıt yedeği alındı.", !!s.hata);
  } catch (e) { bildir("Klasör eşitlenemedi: " + e.message, true); }
  finally { anaEsitleniyor = false; if (d) d.innerHTML = eski; }
}
/* ---------------- Program giriş kilidi (basit, yerel) ---------------- */
async function sifreHashle(sifre, saltHex) {
  const b = new TextEncoder().encode((saltHex || "") + ":" + sifre);
  const d = await crypto.subtle.digest("SHA-256", b);
  return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, "0")).join("");
}
function rastgeleSalt() { const a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a).map(x => x.toString(16).padStart(2, "0")).join(""); }
function kilitAcikMi() { try { return sessionStorage.getItem("kilitAcik") === "1"; } catch (e) { return false; } }
function kilitEkrani() {
  let o = document.getElementById("kilit");
  if (!o) { o = document.createElement("div"); o.id = "kilit"; document.body.appendChild(o); }
  o.style.cssText = "position:fixed;inset:0;z-index:200;background:#eef3f8;display:flex;align-items:center;justify-content:center;padding:16px";
  o.innerHTML = '<div style="background:#fff;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.12);padding:26px 28px;max-width:380px;width:100%;text-align:center;font:15px system-ui,Arial">' +
    '<div style="font-size:40px">🔒</div><div style="color:#1F4E78;font-weight:bold;font-size:20px;margin:4px 0">TEKNİK PANEL</div>' +
    '<div style="color:#64748b;margin-bottom:10px">Devam etmek için şifreyi gir.</div>' +
    '<input id="kilitSifre" type="password" style="width:100%;box-sizing:border-box;padding:10px;font-size:16px;border:1px solid #9aa9b8;border-radius:8px;text-align:center" autocomplete="current-password">' +
    '<div id="kilitHata" style="color:#c0392b;min-height:18px;margin:8px 0;font-size:13px"></div>' +
    '<button id="kilitGir" style="width:100%;padding:11px;font-size:16px;border:0;border-radius:9px;background:#1F4E78;color:#fff;cursor:pointer">Gir</button></div>';
  const dene = async () => {
    const k = V.ayarlar.kilit || {}, h = await sifreHashle(document.getElementById("kilitSifre").value, k.s);
    if (h === k.h) { try { sessionStorage.setItem("kilitAcik", "1"); } catch (e) {} o.remove(); git(); }
    else { document.getElementById("kilitHata").textContent = "Şifre yanlış."; const i = document.getElementById("kilitSifre"); i.value = ""; i.focus(); }
  };
  document.getElementById("kilitGir").onclick = dene;
  document.getElementById("kilitSifre").onkeydown = e => { if (e.key === "Enter") dene(); };
  document.getElementById("kilitSifre").focus();
}
