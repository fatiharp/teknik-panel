/* TERZİHANE (2026-12-22, Fatih: terzihane 2 üst katta kendi bilgisayarında girsin, atölye burada görsün)
   Terzihane terzihane.html'den kendi şifresiyle girer ve yazar; Atölyeler Şefliği ana programda menüden sadece GÖRÜR (sunucu da engeller).
   Kayıtlar Supabase'de: terzi_urun, terzi_stok, terzi_cikis, terzi_stok_kayit; yazma sadece fonksiyonlarla (docs/TERZIHANE_KURULUM.sql). */
"use strict";
const TZ_YERLER = ["TERZİHANE", "TUZLA DEPO"];
const TZ_ALAN = "id,tarih,birim,kisi,urun_id,urun_ad,model,beden,yer,adet,neden,talep_eden,aciklama";
// Arama: Türkçe harf duyarsız, T-SORT = TİŞÖRT. Sunucudaki terzi_cikis.ara sütunu aynı kuralla dolu (terzi_sade), alanlar sırayla |b:|k:|u:|e:|n:|t:|a:|z:
function tzSade(s) { return dpSade(s).replace(/\|/g, " ").replace(/t[- ]?(sort|shirt)/g, "tisort"); }
const TZ_SIRA = "bkuentaz";
function tzSuzgec(q, f) {   // f: { hepsi, b, k, u, e, n, t, a } — her alandaki kelimelerin hepsi geçmeli
  const kel = s => tzSade(s || "").split(/\s+/).filter(Boolean).map(x => x.replace(/[\\%_]/g, "\\$&"));
  kel(f.hepsi).forEach(w => { q = q.like("ara", "%" + w + "%"); });
  for (const h of "bkunta") kel(f[h]).forEach(w => { q = q.like("ara", "%|" + h + ":%" + w + "%|" + TZ_SIRA[TZ_SIRA.indexOf(h) + 1] + ":%"); });
  if (f.e && f.e.trim()) q = q.like("ara", "%|e:" + tzSade(f.e.trim()).replace(/[\\%_]/g, "\\$&") + "|n:%");   // beden tam eşleşir (L yazınca XL gelmesin)
  return q;
}
let tzSekme = "", tzUrunler = [], tzStoklar = [], tzSec = { birim: [], neden: [], kayit: 0 }, tzSepet = [];
let tzBas = "", tzBit = "", tzSuz = "", tzKisiAra = "", tzStokAra = "", tzAcikUrun = 0;
let tzForm = { tarih: "", birim: "", kisi: "", neden: "", talep: "", ack: "" };
let tzFormGun = "";
function tzYazar() { return seflikAdi() === "Terzihane"; }
function tzTemiz(s) { return trBuyuk(s).replace(/\s+/g, " ").trim(); }
async function tzRpc(ad, p) { const { data, error } = await sbClient().rpc(ad, p || {}); if (error) throw new Error(error.message); return data; }
function tzUrun(id) { return tzUrunler.find(u => u.id === +id); }
function tzStokOf(id) { return tzStoklar.filter(s => s.urun_id === +id); }
function tzTop(l) { return l.reduce((t, x) => t + (+x.adet || 0), 0); }
function tzSay(n) { return (+n || 0).toLocaleString("tr-TR"); }
function tzAdetsiz(l) { const n = l.filter(x => x.adet == null).length; return n ? tzSay(n) + " kaydın adedi eski Excel dosyasında yazılmamış, toplama girmedi" : ""; }
function tzHata(e) { bildir(e.message, true); }
// Düğme iş bitene kadar kilitli: üst üste basınca aynı kayıt iki kez gitmesin
function tzTikla(b, f) { if (b) b.onclick = async () => { if (b.disabled) return; b.disabled = true; try { await f(); } catch (e) { tzHata(e); } finally { b.disabled = false; } }; }
async function tzSayfali(kur) { const l = []; for (let b = 0; ; b += 1000) { const d = await dpSorgu(kur().range(b, b + 999)); l.push(...d); if (d.length < 1000) return l; } }

SAYFALAR.terzi = function () { ortakSayfa(terziCiz); };
async function tzYukle() {
  const sb = sbClient();
  [tzUrunler, tzStoklar, tzSec] = await Promise.all([
    dpSorgu(sb.from("terzi_urun").select("*").order("sira").order("id")),
    tzSayfali(() => sb.from("terzi_stok").select("urun_id,yer,model,beden,adet").order("urun_id").order("yer").order("model").order("beden")),
    tzRpc("terzi_secenek")]);
}
// window.tzPanel (terzihane.html): bölümler sekme yerine sol menüde; ana programda atölye sekmelerle görür
const TZ_BOLUM = [["ana", "🏠 Ana Sayfa"], ["ver", "👕 Kıyafet ver"], ["cikis", "📤 Çıkışlar"], ["ara", "🔍 Ara"], ["kisi", "👤 Kişi kartı"], ["stok", "📦 Stok"], ["eksik", "⚠ Eksikler"]];
function terziCiz() {
  const y = tzYazar(), p = !!window.tzPanel, sek = TZ_BOLUM.filter(s => y || s[0] !== "ver");
  if (!sek.some(s => s[0] === tzSekme)) tzSekme = "ana";
  $("#icerik").innerHTML = '<div class="ust"><h1>' + (p ? sek.find(s => s[0] === tzSekme)[1] : "🧵 Terzihane") + "</h1>" + ortakRozet() + "</div>" +
    (y ? "" : '<div class="not" style="margin:-6px 0 10px">Kayıtları Terzihane girer; burada sadece görürsün. <button class="kucuk" id="tzKlasor">📁 Excel dosyalarını klasöre yaz</button></div>') +
    (p ? "" : '<div class="sekmeler" style="margin-bottom:10px">' + sek.map(s => '<button data-tzs="' + s[0] + '"' + (s[0] === tzSekme ? ' class="secili"' : "") + ">" + s[1] + "</button>").join("") + "</div>") +
    '<div id="tzGovde"><div class="kutu">Yükleniyor…</div></div>';
  if (p) { $$("#menu a").forEach(a => a.classList.toggle("secili", a.dataset.sayfa === tzSekme)); if (location.hash !== "#" + tzSekme) history.pushState(null, "", "#" + tzSekme); }
  ortakRozetBagla();
  tzTikla($("#tzKlasor"), async () => { bildir("Excel dosyaları hazırlanıyor…"); const n = await tzYedekle(true); if (n) bildir("Klasöre yazıldı: " + TZ_KLASOR); });
  $$("[data-tzs]").forEach(b => b.onclick = () => tzGit(b.dataset.tzs));
  const sekme = tzSekme;
  tzYukle().then(() => {
    if (tzSekme !== sekme || !$("#tzGovde")) return;   // bu arada başka sekmeye / sayfaya geçildi
    if (!tzUrunler.length) return tzIlkKurulum();
    return { ana: tzAna, ver: tzVer, cikis: tzCikis, ara: tzAra, kisi: tzKisi, stok: tzStok, eksik: tzEksik }[sekme]();
  }).catch(e => { const g = $("#tzGovde"); if (g) g.innerHTML = '<div class="kutu eksi">Yüklenemedi: ' + esc(/terzi_/.test(e.message) && /find|exist/i.test(e.message) ? "Terzihane tabloları henüz kurulmamış." : e.message) + "</div>"; });
}
function tzGit(s) { tzSekme = s; terziCiz(); }

/* ---------- ana sayfa: günün özeti ---------- */
async function tzAna() {
  const b = bugun(), h = tzHaftaBas(b), ay = b.slice(0, 8) + "01";
  const l = await tzSayfali(() => sbClient().from("terzi_cikis").select(TZ_ALAN).gte("tarih", ay < h ? ay : h).lte("tarih", b).order("tarih", { ascending: false }).order("id", { ascending: false }));
  if (tzSekme !== "ana" || !$("#tzGovde")) return;
  const hep = tzUrunler.map(u => { const h2 = tzHesap(u); return { u, n: h2.reduce((t, x) => t + x.eksik, 0), iht: h2.reduce((t, x) => t + x.iht, 0) }; }).sort((x, z) => z.n - x.n || z.iht - x.iht), ek = hep.filter(x => x.n);
  const k = (s, simge, n, ad, alt, uyar) => mkKart({ ozellik: 'data-tzg="' + s + '"', simge, ad, sayi: tzSay(n), alt: [alt], uyar });
  const say = l2 => new Set(l2.map(x => x.kisi)).size + " kişi, " + tzSay(l2.length) + " kayıt", G = l.filter(x => x.tarih === b), H = l.filter(x => x.tarih >= h), A = l.filter(x => x.tarih >= ay);
  MK.sec = "";
  $("#tzGovde").innerHTML = (tzYazar() ? '<div class="tz-hizli"><button class="ana" data-tzg="ver">👕 Kıyafet ver</button><button data-tzg="ara">🔍 Kayıt ara</button><button data-tzg="kisi">👤 Kişi ne almış?</button><button data-tzg="stok">📦 Stok gir / güncelle</button></div>' : "") +
    mkHtml({ bloklar: hep.filter(x => x.iht).slice(0, 10).map(x => ({ ad: mkAd(x.u.ad), n: tzSay(x.n), oran: 1 - x.n / x.iht, pano: { buyuk: tzSay(x.n), baslik: mkAd(x.u.ad) + ", eksik adet", satirlar: [["İhtiyaç", tzSay(x.iht) + " adet"], ["Elde olan", tzSay(tzTop(tzStokOf(x.u.id))) + " adet"]] } })),
      anahtar: 'Sayı eksik adet: <i class="mk-dolu"></i>elde olan <i class="mk-bosluk"></i>eksik', bos: "Kişi sayısı girilince eksikler burada görünür.",
      pano: { buyuk: tzSay(tzTop(G)), baslik: "adet kıyafet bugün verildi", satirlar: [["Bugün", say(G)], ["Bu hafta", say(H)], ["Bu ay", say(A)]] } }) +
    '<div class="mk-taslar">' + k("cikis", "arac", tzTop(H), "Bu hafta verilen adet", say(H)) + k("cikis", "takvim", tzTop(A), "Bu ay verilen adet", say(A)) + k("stok", "depo", tzTop(tzStoklar), "Elde olan adet", tzUrunler.length + " ürün, Tuzla dahil") + k("eksik", "kiyafet", ek.length, "Eksiği olan ürün", tzSay(ek.reduce((t, x) => t + x.n, 0)) + " adet eksik", ek.length) + "</div>" +
    '<div class="tz-iki"><div class="kutu tz-tablo"><h2>Son verilenler</h2>' + (l.length ? "<table><thead><tr><th>Tarih</th><th>Kişi</th><th>Birim</th><th>Ürün</th><th>Beden</th><th>Adet</th></tr></thead><tbody>" + l.slice(0, 12).map(x => "<tr><td>" + dpTarih(x.tarih) + '</td><td><a href="javascript:void 0" data-tzk="' + esc(x.kisi) + '">' + esc(x.kisi) + "</a></td><td>" + esc(x.birim) + "</td><td>" + esc(x.urun_ad) + "</td><td>" + esc(x.beden === "STD" ? "" : x.beden) + "</td><td>" + (x.adet == null ? "" : x.adet) + "</td></tr>").join("") + "</tbody></table>" : '<div class="not">Bu ay kayıt yok.</div>') + "</div>" +
    '<div class="kutu"><h2>En çok eksiği olanlar</h2>' + (ek.length ? ek.slice(0, 8).map(x => '<button class="tz-eks" data-tze="' + x.u.id + '"><span>' + esc(x.u.ad) + '</span><b class="tz-eksik">' + tzSay(x.n) + "</b></button>").join("") : '<div class="not">Eksik yok.</div>') + "</div></div>";
  $$("[data-tzg]").forEach(x => x.onclick = () => tzGit(x.dataset.tzg));
  $$("[data-tze]").forEach(x => x.onclick = () => { tzAcikUrun = +x.dataset.tze; tzStokAra = tzUrun(tzAcikUrun).ad; tzGit("stok"); });
  tzTabloBagla();
}

/* ---------- programın ana sayfasında terzihane özeti (26n, sadece atölye): izin listesi çizilir, özet arkadan gelir ---------- */
let anaTzHtml = "", anaTzZaman = 0, anaTzIs = null;
function anaTerzi() {
  if (!atolyeMi() || (typeof grAnaMi === "function" && !grAnaMi())) return "";
  setTimeout(anaTerziDoldur, 0);
  return '<div id="anaTerzi" class="ana-terzi"><h2>🧵 Terzihane özeti</h2><div id="anaTzG">' + (anaTzHtml || '<div class="not">Yükleniyor…</div>') + "</div></div>";
}
async function anaTerziDoldur() {
  const yaz = h => { const g = $("#anaTzG"); if (!g) return; g.innerHTML = h; $$("#anaTzG [data-atz]").forEach(x => x.onclick = () => { tzSekme = x.dataset.atz; location.hash = "#terzi"; }); };
  if (anaTzHtml) yaz(anaTzHtml);
  if (anaTzHtml && Date.now() - anaTzZaman < 3e5) return;   // 5 dakikada bir yeniden okunur
  try {
    if (!anaTzIs) anaTzIs = anaTerziOku().finally(() => { anaTzIs = null; });
    const h = await anaTzIs;
    if (h) { anaTzHtml = h; anaTzZaman = Date.now(); }
    yaz(h || '<button class="kucuk" data-atz="ana">🔐 Görmek için giriş yap</button>');
  } catch (e) { if (!anaTzHtml) yaz('<div class="not">Terzihane özeti alınamadı (internet gerekir): ' + esc(e.message) + "</div>"); }
}
async function anaTerziOku() {
  if (!(await sbGiris())) return "";
  const b = bugun(), h = tzHaftaBas(b), ay = b.slice(0, 8) + "01";
  const [, l] = await Promise.all([tzYukle(), tzSayfali(() => sbClient().from("terzi_cikis").select("id,tarih,kisi,urun_ad,adet").gte("tarih", ay < h ? ay : h).lte("tarih", b).order("id"))]);
  if (!tzUrunler.length) return '<div class="not">Terzihane henüz kayıt yüklemedi.</div>';
  const A = l.filter(x => x.tarih >= ay), ek = tzUrunler.map(x => ({ ad: x.ad, n: tzHesap(x).reduce((t, y) => t + y.eksik, 0) })).filter(x => x.n).sort((x, y) => y.n - x.n);
  const m = new Map(); A.forEach(x => m.set(x.urun_ad, (m.get(x.urun_ad) || 0) + (+x.adet || 0)));
  const cok = [...m].map(([ad, n]) => ({ ad, n })).filter(x => x.n).sort((x, y) => y.n - x.n);
  const kisi = l2 => tzSay(new Set(l2.map(x => x.kisi)).size) + " kişiye";
  const k = (sekme, n, et, alt) => '<button class="kart tz-kart" data-atz="' + sekme + '"><div class="sayi">' + tzSay(n) + '</div><div class="etiket">' + et + '</div><div class="not">' + alt + "</div></button>";
  const liste = (bas, l2, bos) => '<div class="kutu"><h2>' + bas + "</h2>" + (l2.length ? "<table><tbody>" + l2.slice(0, 5).map(x => "<tr><td>" + esc(x.ad) + '</td><td class="sag"><b>' + tzSay(x.n) + "</b></td></tr>").join("") + "</tbody></table>" : '<div class="not">' + bos + "</div>") + "</div>";
  const H = l.filter(x => x.tarih >= h);
  return '<div class="kartlar">' + k("cikis", tzTop(H), "Bu hafta verilen", kisi(H)) + k("cikis", tzTop(A), "Bu ay verilen", kisi(A)) + k("stok", tzTop(tzStoklar), "Elde olan", tzUrunler.length + " çeşit ürün") + k("eksik", ek.length, "Eksiği olan ürün", tzSay(ek.reduce((t, x) => t + x.n, 0)) + " adet eksik") + "</div>" +
    '<div class="ana-tz-iki">' + liste("Bu ay en çok verilenler", cok, "Bu ay kayıt yok.") + liste("En çok eksiği olanlar", ek, "Eksik yok.") + "</div>";
}

/* ---------- ilk kurulum: eski Excel kayıtları ---------- */
function tzIlkKurulum() {
  $("#tzGovde").innerHTML = '<div class="kutu"><h2>Henüz ürün yok</h2>' + (tzYazar()
    ? '<p>Eski Excel kayıtlarını bir kez yükle: <b>TERZIHANE_ESKI_KAYITLAR.json</b> dosyasını seç. Yarıda kalırsa yeniden seç, kaldığı yerden devam eder.</p><button class="ana" id="tzSec">📂 Eski kayıtları yükle</button> <button id="tzYeniU">+ Elle ürün ekle</button><input type="file" id="tzDosya" accept=".json" hidden><div id="tzDurum" class="not" style="margin-top:10px"></div>'
    : "<p>Terzihane eski kayıtlarını yükleyince burada görünecek.</p>") + "</div>";
  if (!tzYazar()) return;
  $("#tzYeniU").onclick = () => tzUrunPencere(null);
  $("#tzSec").onclick = () => $("#tzDosya").click();
  $("#tzDosya").onchange = async e => {
    const f = e.target.files[0]; if (!f) return; e.target.value = "";
    const b = $("#tzSec"), d = $("#tzDurum"), yaz = m => { if (d) d.textContent = m; }; b.disabled = true;
    try {
      const v = JSON.parse(await f.text());
      if (!Array.isArray(v.cikis) || !Array.isArray(v.urun)) throw new Error("Bu dosya terzihane kayıt dosyası değil.");
      const l = v.cikis.map((x, i) => Object.assign({}, x, { aktarim_no: i + 1 }));
      for (let i = 0; i < l.length; i += 500) {
        yaz("Yükleniyor… " + tzSay(i) + " / " + tzSay(l.length) + " kayıt. Pencereyi kapatma.");
        const { error } = await sbClient().from("terzi_cikis").upsert(l.slice(i, i + 500), { onConflict: "aktarim_no", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
      yaz("Stok yükleniyor…");
      const n = await tzRpc("terzi_stok_aktar", { p: v.urun });
      bildir("Yüklendi: " + tzSay(l.length) + " çıkış, " + n + " ürün."); terziCiz();
    } catch (x) { yaz("Yarıda kaldı: " + x.message + " Dosyayı yeniden seç, kaldığı yerden devam eder."); b.disabled = false; }
  };
}

/* ---------- kıyafet ver ---------- */
function tzFormOku() { const f = $("#tzF"); if (f) tzForm = { tarih: f.tarih.value, birim: f.birim.value, kisi: f.kisi.value, neden: f.neden.value, talep: f.talep.value, ack: f.ack.value }; }
function tzVer() {
  const F = tzForm; if (!F.tarih || (tzFormGun !== bugun() && F.tarih === tzFormGun)) F.tarih = bugun(); tzFormGun = bugun();
  const al = (ad, et, ek) => '<div><label>' + et + '</label><input name="' + ad + '" value="' + esc(F[ad]) + '" ' + (ek || "") + "></div>";
  $("#tzGovde").innerHTML = '<div class="kutu"><form id="tzF" class="form tz-form" autocomplete="off">' +
    al("kisi", "Ad soyad", 'placeholder="Kıyafeti alan kişi"') + al("birim", "Birim / tesis", 'list="tzdB"') + al("tarih", "Tarih", 'type="date"') +
    al("neden", "Neden", 'list="tzdN"') + al("talep", "Talep eden", 'placeholder="KENDİSİ ALDI, MAİL…"') + al("ack", "Açıklama") + "</form>" +
    '<datalist id="tzdB">' + tzSec.birim.map(x => '<option value="' + esc(x) + '">').join("") + '</datalist><datalist id="tzdN">' + tzSec.neden.map(x => '<option value="' + esc(x) + '">').join("") + "</datalist>" +
    '<div id="tzOnce"></div></div>' +
    '<div class="kutu"><h2>Ürün ekle</h2><input id="tzUA" placeholder="🔍 Ürün ara (ör. aşçı ceketi)" style="max-width:420px"><div id="tzUL" class="tz-urunler"></div><div id="tzUD"></div>' +
    '<p class="not">Listede olmayan ürün: <button class="kucuk" id="tzSerbest">+ Stoksuz ürün yaz</button></p></div>' +
    '<div class="kutu"><h2>Verilecekler</h2><div id="tzSp"></div><div class="pencere-alt"><button class="ana" id="tzKaydet">✔ Ver ve stoktan düş</button></div></div>';
  $("#tzF").onsubmit = e => e.preventDefault();
  $("#tzF").oninput = tzFormOku;
  $("#tzF").kisi.onchange = tzOnceki; if (F.kisi) tzOnceki();
  $("#tzUA").oninput = tzUrunListe;
  $("#tzSerbest").onclick = () => {
    const ad = tzTemiz(prompt("Ürün adı (stoktan düşmez):") || ""); if (!ad) return;
    const adet = parseInt(prompt("Kaç adet?", "1"), 10); if (!(adet >= 1)) { bildir("Adet en az 1 olmalı.", true); return; }
    tzSepet.push({ urun_id: null, ad, beden: tzTemiz(prompt("Beden (yoksa boş bırak):") || ""), model: "", yer: "", adet }); tzSepetCiz();
  };
  tzTikla($("#tzKaydet"), async () => {
    tzFormOku(); const f = tzForm;
    if (!f.kisi.trim()) throw new Error("Ad soyad yaz.");
    if (!f.birim.trim()) throw new Error("Birim / tesis yaz.");
    if (!tzSepet.length) throw new Error("Önce ürün ekle.");
    const n = await tzRpc("terzi_ver", { p_tarih: f.tarih || bugun(), p_birim: tzTemiz(f.birim), p_kisi: tzTemiz(f.kisi), p_neden: tzTemiz(f.neden), p_talep_eden: tzTemiz(f.talep), p_aciklama: f.ack.trim(), p_kalemler: tzSepet });
    bildir(n + " ürün verildi: " + tzTemiz(f.kisi)); tzSepet = []; tzForm = { tarih: f.tarih, birim: f.birim, kisi: "", neden: f.neden, talep: "", ack: "" }; terziCiz();
  });
  tzUrunListe(); tzSepetCiz();
}
// Aynı kişi daha önce ne almış: mükerrer vermemek ve bedenini görmek için
async function tzOnceki() {
  const ad = tzTemiz($("#tzF").kisi.value), k = $("#tzOnce"); if (!ad) { k.innerHTML = ""; return; }
  try {
    const l = await dpSorgu(sbClient().from("terzi_cikis").select("tarih,birim,urun_ad,beden,adet").eq("kisi", ad).order("tarih", { ascending: false, nullsFirst: false }).limit(8));
    if (!$("#tzOnce") || tzTemiz($("#tzF").kisi.value) !== ad) return;
    k.innerHTML = l.length ? '<div class="tz-once"><b>Son aldıkları</b> ' + l.map(x => '<span class="tz-cip">' + esc(dpTarih(x.tarih) || "tarihsiz") + " · " + esc(x.urun_ad) + (x.beden ? " · <b>" + esc(x.beden) + "</b>" : "") + (x.adet != null ? " ×" + x.adet : "") + "</span>").join("") + "</div>" : '<div class="not" style="margin-top:8px">Bu adla eski kayıt yok.</div>';
    if (l.length && !$("#tzF").birim.value) { $("#tzF").birim.value = l[0].birim; tzFormOku(); }
  } catch (e) {}
}
function tzAraBul(q) { const p = tzSade(q).split(/\s+/).filter(Boolean); return tzUrunler.filter(u => { const a = tzSade(u.ad); return p.every(x => a.includes(x)); }); }
function tzUrunListe() {
  const q = $("#tzUA").value.trim(), l = tzAraBul(q);
  $("#tzUL").innerHTML = (q ? l.slice(0, 30) : []).map(u => '<button data-tzu="' + u.id + '">' + esc(u.ad) + " <small>" + tzSay(tzTop(tzStokOf(u.id))) + "</small></button>").join("") || (q ? '<div class="not">Bulunamadı.</div>' : "");
  $$("#tzUL [data-tzu]").forEach(b => b.onclick = () => tzUrunSec(tzUrun(b.dataset.tzu)));
}
// Beden kutuları: her yer/model satırında kalan adet; dokununca sepete 1 adet eklenir
function tzUrunSec(u) {
  const sat = tzSatirlar(u);
  $("#tzUD").innerHTML = '<div class="tz-sec"><b>' + esc(u.ad) + "</b>" + (sat.length ? sat.map(s => '<div class="tz-satir"><span class="tz-yer">' + esc(tzYerAd(s)) + "</span>" +
    u.bedenler.map(b => { const n = s.b[b] || 0; return '<button data-b="' + esc(b) + '" data-y="' + esc(s.yer) + '" data-m="' + esc(s.model) + '"' + (n ? "" : " disabled") + "><b>" + esc(b === "STD" ? "ADET" : b) + "</b><small>" + n + "</small></button>"; }).join("") + "</div>").join("") : '<div class="not">Bu üründe stok yok. Stok sekmesinden gir.</div>') + "</div>";
  $$("#tzUD [data-b]").forEach(b => b.onclick = () => {
    const v = { urun_id: u.id, ad: u.ad, beden: b.dataset.b, yer: b.dataset.y, model: b.dataset.m };
    const e = tzSepet.find(x => x.urun_id === v.urun_id && x.beden === v.beden && x.yer === v.yer && x.model === v.model);
    if (e) { if (e.adet >= tzVar(e)) { bildir("Stokta bu kadar var.", true); return; } e.adet++; } else tzSepet.push(Object.assign(v, { adet: 1 }));
    tzSepetCiz();
  });
}
function tzVar(k) { const s = tzStoklar.find(x => x.urun_id === k.urun_id && x.yer === k.yer && x.model === k.model && x.beden === k.beden); return s ? s.adet : 0; }
function tzYerAd(s) { return s.yer + (s.model ? " · " + s.model : ""); }
function tzSatirlar(u) {
  const m = new Map();
  tzStokOf(u.id).forEach(s => { const k = s.yer + "|" + s.model; if (!m.has(k)) m.set(k, { yer: s.yer, model: s.model, b: {} }); m.get(k).b[s.beden] = s.adet; });
  return [...m.values()];
}
function tzSepetCiz() {
  $("#tzSp").innerHTML = tzSepet.length ? '<table><thead><tr><th>Ürün</th><th>Beden</th><th>Nereden</th><th style="width:110px">Adet</th><th></th></tr></thead><tbody>' + tzSepet.map((k, i) => "<tr><td>" + esc(k.ad) + "</td><td>" + esc(k.beden === "STD" ? "" : k.beden) + "</td><td>" + esc(k.urun_id ? tzYerAd(k) : "stoksuz") + '</td><td><input type="number" min="1" ' + (k.urun_id ? 'max="' + tzVar(k) + '" ' : "") + 'value="' + k.adet + '" data-tza="' + i + '"></td><td><button class="kucuk" data-tzx="' + i + '" aria-label="Çıkar">✕</button></td></tr>').join("") + "</tbody></table>" : '<div class="not">Yukarıdan ürün ara, bedene dokun.</div>';
  $$("[data-tza]").forEach(x => x.onchange = () => { const k = tzSepet[+x.dataset.tza]; let n = Math.max(1, parseInt(x.value, 10) || 1); if (k.urun_id && n > tzVar(k)) { n = tzVar(k); bildir("Stokta " + n + " adet var.", true); } k.adet = n; x.value = n; });
  $$("[data-tzx]").forEach(x => x.onclick = () => { tzSepet.splice(+x.dataset.tzx, 1); tzSepetCiz(); });
}

/* ---------- çıkışlar ---------- */
function tzHaftaBas(s) { const g = tarihNesne(s).getDay(); return gunEkle(s, -((g + 6) % 7)); }
async function tzCikis() {
  if (!tzBas) { tzBas = tzHaftaBas(bugun()); tzBit = gunEkle(tzBas, 6); }
  const y = tzYazar();
  $("#tzGovde").innerHTML = '<div class="kutu tz-suz"><button class="kucuk" data-h="-7" title="Önceki hafta">◀</button><input type="date" id="tzB1" value="' + tzBas + '"> – <input type="date" id="tzB2" value="' + tzBit + '"><button class="kucuk" data-h="7" title="Sonraki hafta">▶</button>' +
    '<button class="kucuk" data-r="hafta">Bu hafta</button><button class="kucuk" data-r="ay">Bu ay</button><button class="kucuk" data-r="yil">Bu yıl</button>' +
    '<input id="tzQ" placeholder="🔍 Tesis, kişi, ürün" value="' + esc(tzSuz) + '" style="max-width:230px"><button id="tzXl">📊 Excel</button><button id="tzPdf">🖨 PDF</button></div><div id="tzL"><div class="kutu">Yükleniyor…</div></div>';
  const git2 = (a, b) => { if (!a || !b || a > b) { bildir("Tarih aralığı hatalı.", true); return; } tzBas = a; tzBit = b; tzCikis().catch(tzHata); };
  $$("[data-h]").forEach(b => b.onclick = () => { const a = gunEkle(tzHaftaBas(tzBas), +b.dataset.h); git2(a, gunEkle(a, 6)); });
  $$("[data-r]").forEach(b => b.onclick = () => { const t = bugun(); if (b.dataset.r === "hafta") git2(tzHaftaBas(t), gunEkle(tzHaftaBas(t), 6)); else if (b.dataset.r === "ay") git2(t.slice(0, 8) + "01", t); else git2(t.slice(0, 5) + "01-01", t); });
  $("#tzB1").onchange = $("#tzB2").onchange = () => git2($("#tzB1").value, $("#tzB2").value);
  const a = tzBas, b = tzBit, hepsi = await tzSayfali(() => sbClient().from("terzi_cikis").select(TZ_ALAN).gte("tarih", a).lte("tarih", b).order("tarih", { ascending: false }).order("id", { ascending: false }));
  if (!$("#tzL") || a !== tzBas || b !== tzBit) return;
  let l = [];
  const ciz = () => {
    const p = tzSade(tzSuz).split(/\s+/).filter(Boolean);
    l = p.length ? hepsi.filter(x => { const m = tzSade(x.birim + " " + x.kisi + " " + x.urun_ad); return p.every(q => m.includes(q)); }) : hepsi;
    const grup = al => { const m = {}; l.forEach(x => { m[x[al] || "?"] = (m[x[al] || "?"] || 0) + (+x.adet || 0); }); return Object.entries(m).sort((x, z) => z[1] - x[1]).slice(0, 8).map(x => '<span class="tz-cip">' + esc(x[0]) + " <b>" + tzSay(x[1]) + "</b></span>").join(""); };
    $("#tzL").innerHTML = '<div class="kartlar"><div class="kart"><div class="sayi">' + tzSay(tzTop(l)) + '</div><div class="etiket">Verilen adet</div></div><div class="kart"><div class="sayi">' + tzSay(new Set(l.map(x => x.kisi)).size) + '</div><div class="etiket">Kişi</div></div><div class="kart"><div class="sayi">' + tzSay(l.length) + '</div><div class="etiket">Kayıt</div></div></div><div class="not" style="margin-bottom:8px">' + tzAdetsiz(l) + "</div>" +
      (l.length ? '<div class="kutu"><div><b>En çok ürün</b> ' + grup("urun_ad") + '</div><div style="margin-top:8px"><b>En çok birim</b> ' + grup("birim") + "</div></div>" : "") +
      '<div class="kutu tz-tablo">' + (l.length ? tzTablo(l.slice(0, 500), true, y) + (l.length > 500 ? '<div class="not" style="margin-top:8px">İlk 500 kayıt gösteriliyor; Excel ve PDF hepsini içerir.</div>' : "") : "Bu aralıkta kayıt yok.") + "</div>";
    tzTabloBagla();
  };
  $("#tzQ").oninput = e => { tzSuz = e.target.value; ciz(); }; ciz();
  const ad = "TERZİHANE ÇIKIŞ " + goster(a) + " - " + goster(b);
  tzTikla($("#tzXl"), () => tzExcel(ad, l));
  $("#tzPdf").onclick = () => tgPdfYazdir(dosyaAdi(ad), "Terzihane çıkış listesi", goster(a) + " – " + goster(b) + " · " + tzSay(l.length) + " kayıt, " + tzSay(tzTop(l)) + " adet", tzYazTablo(l));
}
const TZ_KOL = [["Tarih", x => dpTarih(x.tarih)], ["Birim", x => x.birim], ["Kişi", x => x.kisi], ["Ürün", x => x.urun_ad + (x.model ? " · " + x.model : "")], ["Beden", x => x.beden === "STD" ? "" : x.beden], ["Adet", x => x.adet == null ? "" : +x.adet], ["Neden", x => x.neden], ["Talep eden", x => x.talep_eden], ["Açıklama", x => x.aciklama]];
function tzTablo(l, kisi, sil) {
  const k = TZ_KOL.filter(c => (kisi || c[0] !== "Kişi") && c[0] !== "Açıklama");
  return "<table><thead><tr>" + k.map(c => "<th>" + c[0] + "</th>").join("") + (sil ? "<th></th>" : "") + "</tr></thead><tbody>" + l.map(x => "<tr" + (x.aciklama ? ' title="' + esc(x.aciklama) + '"' : "") + ">" + k.map(c => "<td>" + (c[0] === "Kişi" && x.kisi ? '<a href="javascript:void 0" data-tzk="' + esc(x.kisi) + '">' + esc(x.kisi) + "</a>" : esc(c[1](x))) + "</td>").join("") + (sil ? '<td><button class="kucuk tehlike" data-tzsil="' + x.id + '" aria-label="Sil">🗑</button></td>' : "") + "</tr>").join("") + "</tbody></table>";
}
function tzTabloBagla() {
  $$("[data-tzk]").forEach(a => a.onclick = () => { tzKisiAra = a.dataset.tzk; tzSekme = "kisi"; terziCiz(); });
  $$("[data-tzsil]").forEach(b => tzTikla(b, async () => {
    if (!confirm("Bu kayıt KALICI silinsin mi?\n\nProgramdan verilmişse adet stoğa geri eklenir.")) return;
    await tzRpc("terzi_cikis_sil", { p_id: +b.dataset.tzsil }); bildir("Silindi."); terziCiz();
  }));
}
function tzYazTablo(l) {
  const s = "border:1px solid #999;padding:3px 5px;text-align:left";
  return '<table style="width:100%;border-collapse:collapse"><thead><tr>' + TZ_KOL.map(c => '<th style="' + s + ';background:#e8eef5">' + c[0] + "</th>").join("") + "</tr></thead><tbody>" + l.map(x => "<tr>" + TZ_KOL.map(c => '<td style="' + s + '">' + esc(c[1](x)) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
}
async function tzExcel(ad, l) { dpIndir(await basitXlsx("TERZİHANE", [[ad], [], TZ_KOL.map(c => trBuyuk(c[0]))].concat(l.map(x => TZ_KOL.map(c => c[1](x)))), [0, 2], [12, 26, 28, 42, 9, 8, 26, 24, 34]), dosyaAdi(ad) + ".xlsx", "14-TERZİHANE"); }

/* ---------- geniş arama (2026-12-22, Fatih: filtreli arama motoru) ---------- */
const TZ_GOR = [["liste", "Kayıt kayıt"], ["kisi", "Kişiye göre"], ["birim", "Birime göre"], ["urun_ad", "Ürüne göre"], ["beden", "Bedene göre"], ["neden", "Nedene göre"], ["ay", "Aya göre"]];
let tzAf = {}, tzAs = null, tzAg = "liste", tzAno = 0;
function tzAra() {
  const al = (h, et, ek) => "<div><label>" + et + '</label><input name="' + h + '" value="' + esc(tzAf[h] || "") + '" ' + (ek || "") + "></div>", yil = +bugun().slice(0, 4);
  const urunAd = [...new Set(["AŞÇI CEKETİ", "SİYAH PANTOLON", "KABAN", "TERLİK", "TİŞÖRT", "GÖMLEK", "AYAKKABI", "POLAR", "YELEK", "ÖNLÜK", "TAKIM ELBİSE"].concat(tzUrunler.map(u => u.ad)))];
  $("#tzGovde").innerHTML = '<form class="kutu" id="tzAF" autocomplete="off"><div class="tz-suz"><input name="hepsi" id="tzAH" placeholder="🔍 Her yerde ara: ad, tesis, ürün, neden…" value="' + esc(tzAf.hepsi || "") + '"><button class="ana" type="submit">Ara</button><button type="button" id="tzAT">Temizle</button></div>' +
    '<div class="form tz-form tz-form4">' + al("k", "Kişi") + al("b", "Birim / tesis", 'list="tzaB"') + al("u", "Ürün", 'list="tzaU"') + al("e", "Beden (tam)", 'placeholder="L, 44, 48/6"') + al("n", "Neden", 'list="tzaN"') + al("t", "Talep eden") + al("bas", "Başlangıç", 'type="date"') + al("bit", "Bitiş", 'type="date"') + "</div>" +
    '<div class="tz-urunler"><button type="button" class="kucuk" data-ay="">Tüm yıllar</button>' + [0, 1, 2, 3, 4, 5, 6].map(i => yil - i).filter(y => y >= 2020).map(y => '<button type="button" class="kucuk" data-ay="' + y + '">' + y + "</button>").join("") + "</div>" +
    [["tzaB", tzSec.birim], ["tzaU", urunAd], ["tzaN", tzSec.neden]].map(d => '<datalist id="' + d[0] + '">' + d[1].map(x => '<option value="' + esc(x) + '">').join("") + "</datalist>").join("") + '</form><div id="tzAL"></div>';
  const f = $("#tzAF");
  const calis = async () => {
    tzAf = {}; ["hepsi", "k", "b", "u", "e", "n", "t", "bas", "bit"].forEach(h => { const v = f.elements[h].value.trim(); if (v) tzAf[h] = v; });
    if (!Object.keys(tzAf).length) { tzAs = null; $("#tzAL").innerHTML = '<div class="kutu not">En az bir kutuyu doldur. Birden çok kutu doldurursan hepsine uyan kayıtlar gelir.</div>'; return; }
    if (tzAf.bas && tzAf.bit && tzAf.bas > tzAf.bit) { bildir("Tarih aralığı hatalı.", true); return; }
    const no = ++tzAno, F = Object.assign({}, tzAf); $("#tzAL").innerHTML = '<div class="kutu">Aranıyor…</div>';
    try {
      const l = await tzSayfali(() => { let q = tzSuzgec(sbClient().from("terzi_cikis").select(TZ_ALAN), F); if (F.bas) q = q.gte("tarih", F.bas); if (F.bit) q = q.lte("tarih", F.bit); return q.order("tarih", { ascending: false, nullsFirst: false }).order("id", { ascending: false }); });
      if (no !== tzAno || !$("#tzAL")) return; tzAs = l; tzAraCiz();
    } catch (e) { if (no === tzAno && $("#tzAL")) $("#tzAL").innerHTML = '<div class="kutu eksi">Aranamadı: ' + esc(e.message) + "</div>"; }
  };
  f.onsubmit = e => { e.preventDefault(); calis(); };
  $$("[data-ay]").forEach(b => b.onclick = () => { f.bas.value = b.dataset.ay ? b.dataset.ay + "-01-01" : ""; f.bit.value = b.dataset.ay ? b.dataset.ay + "-12-31" : ""; calis(); });
  $("#tzAT").onclick = () => { tzAf = {}; tzAs = null; tzAno++; tzAra(); };
  calis();
  $("#tzAH").focus();
}
function tzAraCiz() {
  const l = tzAs, ayAd = t => t ? t.slice(5, 7) + "." + t.slice(0, 4) : "tarihsiz", anahtar = x => tzAg === "ay" ? ayAd(x.tarih) : (x[tzAg] || "(boş)");
  let g = [];
  if (tzAg !== "liste") { const m = new Map(); l.forEach(x => { const k = anahtar(x); let v = m.get(k); if (!v) m.set(k, v = { k, adet: 0, say: 0, kisi: new Set(), son: "" }); v.adet += +x.adet || 0; v.say++; v.kisi.add(x.kisi); if ((x.tarih || "") > v.son) v.son = x.tarih; }); g = [...m.values()]; if (tzAg !== "ay") g.sort((a, b) => b.adet - a.adet || b.say - a.say); }
  const gBas = [{ kisi: "Kişi", birim: "Birim", urun_ad: "Ürün", beden: "Beden", neden: "Neden", ay: "Ay" }[tzAg] || "", "Adet", "Kayıt", "Kişi", "Son tarih"];
  const gSat = g.map(v => [v.k, v.adet, v.say, v.kisi.size, dpTarih(v.son)]);
  $("#tzAL").innerHTML = '<div class="kutu tz-suz"><b>' + tzSay(l.length) + " kayıt · " + tzSay(tzTop(l)) + " adet · " + tzSay(new Set(l.map(x => x.kisi)).size) + ' kişi</b><select id="tzAG" style="width:auto" aria-label="Görünüm">' + TZ_GOR.map(x => '<option value="' + x[0] + '"' + (x[0] === tzAg ? " selected" : "") + ">" + x[1] + "</option>").join("") + '</select><button id="tzAX">📊 Excel</button><button id="tzAP">🖨 PDF</button><span class="not">' + tzAdetsiz(l) + '</span></div><div class="kutu tz-tablo">' +
    (!l.length ? "Bu filtrelere uyan kayıt yok. Bir kutuyu boşaltıp tekrar dene." : tzAg === "liste" ? tzTablo(l.slice(0, 500), true, tzYazar()) : "<table><thead><tr>" + gBas.map(b => "<th>" + b + "</th>").join("") + "</tr></thead><tbody>" + gSat.slice(0, 500).map(r => "<tr><td>" + (tzAg === "kisi" ? '<a href="javascript:void 0" data-tzk="' + esc(r[0]) + '">' + esc(r[0]) + "</a>" : esc(r[0] === "STD" ? "BEDENSİZ" : r[0])) + "</td>" + r.slice(1).map(v => "<td>" + esc(typeof v === "number" ? tzSay(v) : v) + "</td>").join("") + "</tr>").join("") + "</tbody></table>") +
    ((tzAg === "liste" ? l : g).length > 500 ? '<div class="not" style="margin-top:8px">İlk 500 satır gösteriliyor; Excel ve PDF hepsini içerir.</div>' : "") + "</div>";
  tzTabloBagla();
  $("#tzAG").onchange = e => { tzAg = e.target.value; tzAraCiz(); };
  const ad = "TERZİHANE ARAMA " + goster(bugun()), et = { hepsi: "Her yerde", k: "Kişi", b: "Birim", u: "Ürün", e: "Beden", n: "Neden", t: "Talep eden", bas: "Başlangıç", bit: "Bitiş" };
  const ozet = Object.keys(tzAf).map(h => et[h] + ": " + (h === "bas" || h === "bit" ? goster(tzAf[h]) : tzAf[h])).join(" · "), st = "border:1px solid #999;padding:3px 6px;text-align:left";
  tzTikla($("#tzAX"), async () => tzAg === "liste" ? tzExcel(ad, l) : dpIndir(await basitXlsx("ARAMA", [[ad + " — " + ozet], [], gBas.map(trBuyuk)].concat(gSat), [0, 2], [50, 10, 10, 10, 14]), dosyaAdi(ad) + ".xlsx", "14-TERZİHANE"));
  $("#tzAP").onclick = () => tgPdfYazdir(dosyaAdi(ad), "Terzihane arama sonucu", ozet + " — " + tzSay(l.length) + " kayıt, " + tzSay(tzTop(l)) + " adet", tzAg === "liste" ? tzYazTablo(l) : '<table style="width:100%;border-collapse:collapse"><thead><tr>' + gBas.map(b => '<th style="' + st + '">' + b + "</th>").join("") + "</tr></thead><tbody>" + gSat.map(r => "<tr>" + r.map(v => '<td style="' + st + '">' + esc(v) + "</td>").join("") + "</tr>").join("") + "</tbody></table>");
}

/* ---------- kişi kartı ---------- */
function tzKisi() {
  $("#tzGovde").innerHTML = '<div class="kutu"><input id="tzKA" placeholder="🔍 Ad soyad (en az 3 harf)" value="' + esc(tzKisiAra) + '" style="max-width:360px"></div><div id="tzKL"></div>';
  let z; $("#tzKA").oninput = e => { tzKisiAra = e.target.value; clearTimeout(z); z = setTimeout(ara, 350); };
  const ara = async () => {
    const q = tzTemiz(tzKisiAra), k = $("#tzKL"); if (!k) return;
    if (q.length < 3) { k.innerHTML = '<div class="kutu not">Kişinin bugüne kadar aldığı her şey burada çıkar.</div>'; return; }
    try {
      const l = await tzSayfali(() => tzSuzgec(sbClient().from("terzi_cikis").select(TZ_ALAN), { k: q }).order("tarih", { ascending: false, nullsFirst: false }).order("id", { ascending: false }));
      if (!$("#tzKL") || q !== tzTemiz(tzKisiAra)) return;
      const m = new Map(); l.forEach(x => { if (!m.has(x.kisi)) m.set(x.kisi, []); m.get(x.kisi).push(x); });
      const tam = m.has(q) ? q : m.size === 1 ? [...m.keys()][0] : "";
      if (!tam || (m.size > 1 && tam !== q)) {
        k.innerHTML = '<div class="kutu">' + (m.size ? m.size + " kişi bulundu:<div class=\"tz-urunler\">" + [...m].slice(0, 60).map(x => '<button data-tzk="' + esc(x[0]) + '">' + esc(x[0]) + " <small>" + esc(x[1][0].birim) + " · " + x[1].length + " kayıt</small></button>").join("") + "</div>" : "Bulunamadı.") + "</div>"; tzTabloBagla(); return;
      }
      const kl = m.get(tam), bd = {}; kl.forEach(x => { if (x.beden && x.beden !== "STD" && !bd[x.urun_ad]) bd[x.urun_ad] = x.beden; });
      const digerleri = [...m.keys()].filter(x => x !== tam);
      k.innerHTML = '<div class="kutu"><div class="ust"><h2 style="margin:0;flex:1">' + esc(tam) + '</h2><button id="tzKX">📊 Excel</button><button id="tzKP">🖨 PDF</button></div><div>' + esc(kl[0].birim) + " · toplam <b>" + tzSay(tzTop(kl)) + "</b> parça · son: " + esc(dpTarih(kl[0].tarih) || "tarihsiz") + "</div>" +
        (Object.keys(bd).length ? '<div style="margin-top:8px"><b>Son bedenleri</b> ' + Object.entries(bd).slice(0, 14).map(x => '<span class="tz-cip">' + esc(x[0]) + " <b>" + esc(x[1]) + "</b></span>").join("") + "</div>" : "") +
        (digerleri.length ? '<div style="margin-top:8px">Benzer adlar: ' + digerleri.slice(0, 10).map(x => '<a href="javascript:void 0" data-tzk="' + esc(x) + '">' + esc(x) + "</a>").join(", ") + "</div>" : "") + '</div><div class="kutu tz-tablo">' + tzTablo(kl, false, false) + "</div>";
      tzTabloBagla();
      tzTikla($("#tzKX"), () => tzExcel("TERZİHANE - " + tam, kl));
      $("#tzKP").onclick = () => tgPdfYazdir(dosyaAdi("TERZİHANE - " + tam), tam, "Terzihaneden aldıkları · " + tzSay(tzTop(kl)) + " parça", tzYazTablo(kl));
    } catch (e) { k.innerHTML = '<div class="kutu eksi">' + esc(e.message) + "</div>"; }
  };
  ara();
}

/* ---------- stok ---------- */
// İhtiyaç = kişi sayısı × kişi başı adet (terzihanenin Excel'indeki hesap). Kişi sayısı olmayan bedende ihtiyaç yok.
function tzHesap(u) {
  const t = {}; tzStokOf(u.id).forEach(s => { t[s.beden] = (t[s.beden] || 0) + s.adet; });
  return u.bedenler.map(b => { const kisi = +(u.kisi || {})[b] || 0, iht = Math.ceil(kisi * (+u.katsayi || 0) - 1e-9), top = t[b] || 0; return { b, top, kisi, iht, kalan: top - iht, eksik: iht > top ? iht - top : 0 }; });
}
function tzStok() {
  const y = tzYazar();
  $("#tzGovde").innerHTML = '<div class="kutu tz-suz"><input id="tzSA" placeholder="🔍 Ürün ara" value="' + esc(tzStokAra) + '" style="max-width:320px">' + (y ? '<button id="tzYU">+ Yeni ürün</button>' : "") + '<button id="tzSX">📊 Excel</button><span class="not">Kırmızı: ihtiyaca yetmeyen beden</span></div><div id="tzSL"></div>';
  const ciz = () => {
    const l = tzAraBul(tzStokAra); let g = null;
    $("#tzSL").innerHTML = l.map(u => {
      const h = tzHesap(u), ek = h.reduce((t, x) => t + x.eksik, 0), sat = tzSatirlar(u), bas = u.grup !== g ? '<h2 class="tz-grup">' + esc(g = u.grup) + "</h2>" : "", hd = h.map(x => "<th>" + esc(x.b === "STD" ? "ADET" : x.b) + "</th>").join("");
      const r = (ad, f, c) => "<tr" + (c ? ' class="' + c + '"' : "") + "><th>" + ad + "</th>" + h.map(f).join("") + "</tr>";
      return bas + '<details class="kutu tz-urun" data-tzd="' + u.id + '"' + (u.id === tzAcikUrun ? " open" : "") + "><summary><b>" + esc(u.ad) + "</b><span>" + (ek ? '<span class="tz-eksik">' + tzSay(ek) + " eksik</span> " : "") + tzSay(h.reduce((t, x) => t + x.top, 0)) + ' adet</span></summary><div class="tz-tablo"><table class="tz-beden"><thead><tr><th></th>' + hd + "</tr></thead><tbody>" +
        sat.map(s => r(esc(tzYerAd(s)), x => "<td>" + (s.b[x.b] || "") + "</td>")).join("") + r("Toplam", x => "<td" + (x.eksik ? ' class="tz-kir"' : "") + ">" + x.top + "</td>", "tz-top") +
        (h.some(x => x.iht) ? r("Kişi sayısı", x => "<td>" + (x.kisi || "") + "</td>") + r("İhtiyaç (kişi × " + sayi(u.katsayi) + ")", x => "<td>" + (x.iht || "") + "</td>") + r("Kalan", x => "<td" + (x.eksik ? ' class="tz-kir"' : "") + ">" + x.kalan + "</td>") : "") + "</tbody></table></div>" +
        (y ? '<div class="pencere-alt"><button data-tzud="' + u.id + '">✎ Ürün / kişi sayısı</button><button class="ana" data-tzsg="' + u.id + '">📦 Stok güncelle</button></div>' : "") + "</details>";
    }).join("") || '<div class="kutu">Bulunamadı.</div>';
    $$("[data-tzd]").forEach(d => d.ontoggle = () => { if (d.open) tzAcikUrun = +d.dataset.tzd; });
    $$("[data-tzud]").forEach(b => b.onclick = () => tzUrunPencere(tzUrun(b.dataset.tzud)));
    $$("[data-tzsg]").forEach(b => b.onclick = () => tzStokPencere(tzUrun(b.dataset.tzsg)));
  };
  $("#tzSA").oninput = e => { tzStokAra = e.target.value; ciz(); }; ciz();
  if (y) $("#tzYU").onclick = () => tzUrunPencere(null);
  tzTikla($("#tzSX"), async () => {
    const s = [["TERZİHANE STOK " + goster(bugun())], []], kalin = [0];
    tzAraBul(tzStokAra).forEach(u => {
      const h = tzHesap(u), t = al => h.reduce((a, x) => a + x[al], 0); kalin.push(s.length); s.push([u.ad]); kalin.push(s.length); s.push(["BEDENLER"].concat(u.bedenler, ["TOPLAM"]));
      tzSatirlar(u).forEach(r => s.push([tzYerAd(r)].concat(u.bedenler.map(b => r.b[b] || 0), [u.bedenler.reduce((a, b) => a + (r.b[b] || 0), 0)])));
      s.push(["TOPLAM"].concat(h.map(x => x.top), [t("top")])); if (t("iht")) { s.push(["KİŞİ SAYISI"].concat(h.map(x => x.kisi), [t("kisi")])); s.push(["İHTİYAÇ"].concat(h.map(x => x.iht), [t("iht")])); s.push(["KALAN"].concat(h.map(x => x.kalan), [t("kalan")])); } s.push([]);
    });
    dpIndir(await basitXlsx("STOK", s, kalin, [38]), dosyaAdi("TERZİHANE STOK " + goster(bugun())) + ".xlsx", "14-TERZİHANE");
  });
}
function tzStokPencere(u) {
  const sat = tzSatirlar(u); if (!sat.some(s => s.yer === "TERZİHANE" && !s.model) && !sat.some(s => s.yer === "TERZİHANE")) sat.unshift({ yer: "TERZİHANE", model: "", b: {} }); if (!sat.some(s => s.yer === "TUZLA DEPO")) sat.push({ yer: "TUZLA DEPO", model: "", b: {} });
  pencereAc("<h2>Stok güncelle</h2><div class=\"not\"><b>" + esc(u.ad) + '</b> — kutuya yeni toplamı yaz. Tuzla deposundan geldiyse Tuzla satırını düşür, Terzihane satırını artır.</div><div class="tz-tablo" style="margin-top:10px"><table class="tz-beden"><thead><tr><th></th>' + u.bedenler.map(b => "<th>" + esc(b === "STD" ? "ADET" : b) + '</th>').join("") + '</tr></thead><tbody id="tzPT"></tbody></table></div>' +
    '<button class="kucuk" id="tzPM" style="margin-top:8px">+ Model / renk satırı</button><div style="margin-top:10px"><label class="not">Açıklama</label><input id="tzPA" placeholder="Sayım, yeni sipariş geldi…"></div><div class="pencere-alt"><button id="tzPV">Vazgeç</button><button class="ana" id="tzPK">Kaydet</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  const ekle = (s, i) => $("#tzPT").insertAdjacentHTML("beforeend", "<tr><th>" + esc(tzYerAd(s)) + "</th>" + u.bedenler.map(b => '<td><input type="number" min="0" step="1" data-s="' + i + '" data-b="' + esc(b) + '" value="' + (s.b[b] || 0) + '"></td>').join("") + "</tr>");
  sat.forEach(ekle);
  $("#tzPM").onclick = () => { const m = tzTemiz(prompt("Model / renk adı (ör. KIRMIZI, BASKISIZ):") || ""); if (!m) return; const y = confirm("Bu satır TERZİHANE için mi?\n\nTamam = Terzihane, İptal = Tuzla Depo") ? TZ_YERLER[0] : TZ_YERLER[1]; if (sat.some(s => s.yer === y && s.model === m)) { bildir("Bu satır zaten var.", true); return; } sat.push({ yer: y, model: m, b: {} }); ekle(sat[sat.length - 1], sat.length - 1); };
  $("#tzPV").onclick = pencereKapat;
  tzTikla($("#tzPK"), async () => {
    const d = [];
    for (const x of $$("#tzPT input")) { const s = sat[+x.dataset.s], eski = s.b[x.dataset.b] || 0, yeni = Number(x.value === "" ? 0 : x.value); if (!Number.isInteger(yeni) || yeni < 0) throw new Error(x.dataset.b + " bedeni için geçerli sayı yaz."); if (yeni !== eski) d.push({ yer: s.yer, model: s.model, beden: x.dataset.b, eski, yeni }); }
    if (!d.length) { pencereKapat(); return; }
    await tzRpc("terzi_stok_guncelle", { p_urun_id: u.id, p_satirlar: d, p_aciklama: $("#tzPA").value.trim() }); tzAcikUrun = u.id; pencereKapat(); bildir("Stok güncellendi."); terziCiz();
  });
}
function tzUrunPencere(u) {
  const y = u || { ad: "", grup: "", bedenler: ["S", "M", "L", "XL", "2XL", "3XL"], kisi: {}, katsayi: 0 };
  const gruplar = [...new Set(tzUrunler.map(x => x.grup))].filter(Boolean);
  pencereAc("<h2>" + (u ? "Ürün / kişi sayısı" : "Yeni ürün") + '</h2><div class="form"><div class="tam"><label>Ürün adı</label><input id="tzuA" value="' + esc(y.ad) + '"></div><div><label>Grup</label><input id="tzuG" list="tzdG" value="' + esc(y.grup) + '"><datalist id="tzdG">' + gruplar.map(g => '<option value="' + esc(g) + '">').join("") + "</datalist></div>" +
    '<div><label>Kişi başı gereken adet</label><input id="tzuK" type="number" min="0" step="0.1" value="' + (+y.katsayi || 0) + '"></div><div class="tam"><label>Bedenler (virgülle; bedensiz ürün için STD)</label><input id="tzuB" value="' + esc(y.bedenler.join(", ")) + '"></div></div><div class="not" style="margin-top:10px">Her bedende kaç kişi var:</div><div id="tzuS" class="tz-satir"></div>' +
    '<div class="pencere-alt"><button id="tzuV">Vazgeç</button><button class="ana" id="tzuT">Kaydet</button></div>');
  const kisi = Object.assign({}, y.kisi), bd = () => [...new Set($("#tzuB").value.split(",").map(tzTemiz).filter(Boolean))];
  const ciz = () => { $("#tzuS").innerHTML = bd().map(b => '<label class="tz-kisi">' + esc(b) + '<input type="number" min="0" step="1" data-k="' + esc(b) + '" value="' + (kisi[b] || "") + '"></label>').join(""); $$("#tzuS input").forEach(x => x.oninput = () => { kisi[x.dataset.k] = Math.max(0, parseInt(x.value, 10) || 0); }); };
  $("#tzuB").onchange = ciz; ciz(); $("#tzuV").onclick = pencereKapat;
  tzTikla($("#tzuT"), async () => {
    const b = bd(), ad = tzTemiz($("#tzuA").value); if (!ad) throw new Error("Ürün adını yaz."); if (!b.length) throw new Error("En az bir beden yaz.");
    if (tzUrunler.some(x => x.ad === ad && (!u || x.id !== u.id))) throw new Error("Bu adla ürün var.");
    const k = {}; b.forEach(x => { if (kisi[x]) k[x] = kisi[x]; });
    tzAcikUrun = await tzRpc("terzi_urun_kaydet", { p_id: u ? u.id : null, p_ad: ad, p_grup: tzTemiz($("#tzuG").value), p_bedenler: b, p_kisi: k, p_katsayi: Math.max(0, +$("#tzuK").value || 0) });
    pencereKapat(); bildir("Kaydedildi."); tzSekme = "stok"; if (!u) tzStokAra = ad; terziCiz();
  });
}

/* ---------- eksikler ---------- */
function tzEksik() {
  const l = tzUrunler.map(u => ({ u, h: tzHesap(u).filter(x => x.eksik) })).filter(x => x.h.length), top = l.reduce((t, x) => t + x.h.reduce((a, b) => a + b.eksik, 0), 0);
  $("#tzGovde").innerHTML = '<div class="kutu tz-suz"><b>' + l.length + " üründe toplam " + tzSay(top) + ' adet eksik</b><button id="tzEX">📊 Excel</button><button id="tzEP">🖨 PDF</button><span class="not">Eksik = ihtiyaç − (Terzihane + Tuzla stoğu)</span></div><div class="kutu tz-tablo">' + (l.length ? "<table><thead><tr><th>Ürün</th><th>Eksik bedenler</th><th>Toplam</th></tr></thead><tbody>" + l.map(x => "<tr><td>" + esc(x.u.ad) + "</td><td>" + x.h.map(b => '<span class="tz-cip tz-cip-k">' + esc(b.b) + " <b>" + b.eksik + "</b></span>").join("") + "</td><td><b>" + tzSay(x.h.reduce((a, b) => a + b.eksik, 0)) + "</b></td></tr>").join("") + "</tbody></table>" : "Eksik yok.") + "</div>";
  const s = []; l.forEach(x => x.h.forEach(b => s.push([x.u.ad, b.b, b.top, b.iht, b.eksik]))); const bas = ["ÜRÜN", "BEDEN", "STOK", "İHTİYAÇ", "EKSİK"], ad = "TERZİHANE EKSİK LİSTESİ " + goster(bugun());
  tzTikla($("#tzEX"), async () => dpIndir(await basitXlsx("EKSİKLER", [[ad], [], bas].concat(s), [0, 2], [60, 10, 10, 10, 10]), dosyaAdi(ad) + ".xlsx", "14-TERZİHANE"));
  const st = "border:1px solid #999;padding:3px 6px;text-align:left";
  $("#tzEP").onclick = () => tgPdfYazdir(dosyaAdi(ad), "Terzihane eksik listesi", l.length + " ürün, " + tzSay(top) + " adet", '<table style="width:100%;border-collapse:collapse"><thead><tr>' + bas.map(b => '<th style="' + st + ';background:#e8eef5">' + b + "</th>").join("") + "</tr></thead><tbody>" + s.map(r => "<tr>" + r.map(v => '<td style="' + st + '">' + esc(v) + "</td>").join("") + "</tr>").join("") + "</tbody></table>");
}

/* ---------- atölyede klasöre yedek + otomatik Excel (kayitYedekle her açılışta çağırır) ----------
   2-KAYITLAR\terzi_*.json: haftada bir, silme olduysa ya da elle. 14-TERZİHANE\ altındaki Excel'ler: her açılışta sadece değişen yıllar + stok (Fatih: terzihanenin eski Excel düzeni klasörde de olsun).
   Dosya yazılamazsa (Excel'de açıksa) durum kaydedilmez, sonraki açılışta yeniden denenir. */
const TZ_KLASOR = "14-TERZİHANE", TZ_AYK = ["OCA", "ŞUB", "MAR", "NİS", "MAY", "HAZ", "TEM", "AĞU", "EYL", "EKİ", "KAS", "ARA"];
async function tzYedekle(elle) {
  if (seflikAdi() !== "Atölyeler Şefliği") return 0;
  if (!DK.handle) { if (elle) throw new Error("Kayıt klasörü seçili değil."); return 0; }
  const an = "__tp_terziYedek2", sb = sbClient(), CK = TZ_ALAN + ",kaynak,aktarim_no,created_at";
  let e = {}; try { e = JSON.parse(localStorage.getItem(an)) || {}; } catch (x) {}
  const urun = await dpSorgu(sb.from("terzi_urun").select("*").order("sira").order("id"));
  if (!urun.length) return 0;
  const sec = await tzRpc("terzi_secenek"), sonS = await dpSorgu(sb.from("terzi_stok").select("guncelleme").order("guncelleme", { ascending: false }).limit(1));
  const yeni = await tzSayfali(() => sb.from("terzi_cikis").select("id,tarih").gt("id", e.id || 0).order("id"));
  const varMi = (await DK.klasorListe(TZ_KLASOR)).some(x => x.ad === "TERZİHANE STOK.xlsx");
  // kayıt sayısı beklenen kadar artmadıysa silinen var: hangi yıl olduğu bilinmez, hepsi yeniden yazılır
  const tam = elle || !varMi || !e.id || Date.now() - (e.t || 0) > 7 * 864e5 || e.say + yeni.length !== sec.kayit;
  const iz = tzIz(JSON.stringify(urun) + (sonS.length ? sonS[0].guncelleme : "")), hata = [];
  let say = 0;
  const yaz = async (ad, sayfalar) => { const r = await DK.dosyaYazResp(TZ_KLASOR + "\\" + ad, await tzKitap(sayfalar), true); if (r.ok) say++; else hata.push(ad.split("\\").pop()); };
  if (tam || iz !== e.stok) {
    const stok = await tzSayfali(() => sb.from("terzi_stok").select("*").order("urun_id").order("yer").order("model").order("beden"));
    tzUrunler = urun; tzStoklar = stok;
    await yaz("TERZİHANE STOK.xlsx", tzStokSayfalari());
    if (tam) {
      const kayit = await tzSayfali(() => sb.from("terzi_stok_kayit").select("*").order("id"));
      for (const [ad, v] of [["terzi_urun", urun], ["terzi_stok", stok], ["terzi_stok_kayit", kayit]]) { await DK.jsonYazYerel(ad, JSON.stringify(v), null); say++; }
    }
  }
  const yil = x => x.tarih ? x.tarih.slice(0, 4) : "TARİHSİZ", yillar = new Map();
  if (tam) {
    const l = await tzSayfali(() => sb.from("terzi_cikis").select(CK).order("id"));
    await DK.jsonYazYerel("terzi_cikis", JSON.stringify(l), null); say++;
    l.forEach(x => { if (!yillar.has(yil(x))) yillar.set(yil(x), []); yillar.get(yil(x)).push(x); });
  } else for (const y of new Set(yeni.filter(x => x.tarih).map(yil))) yillar.set(y, await tzSayfali(() => sb.from("terzi_cikis").select(TZ_ALAN).gte("tarih", y + "-01-01").lte("tarih", y + "-12-31").order("id")));
  for (const [y, l] of yillar) {
    l.sort((a, b) => (a.tarih || "") < (b.tarih || "") ? -1 : (a.tarih || "") > (b.tarih || "") ? 1 : a.id - b.id);
    await yaz("HAFTALIK ÇIKIŞ\\" + y + " HAFTALIK ÇIKIŞ.xlsx", tzHaftaSayfalari(l));
    await yaz("TESİS TESİS ÇIKIŞ\\" + y + " TESİS TESİS ÇIKIŞ.xlsx", tzTesisSayfalari(l));
  }
  const by = bugun().slice(0, 4);
  if (typeof xlTerzi === "function" && xlAcik() && (tam || iz !== e.stok || yillar.has(by) || !(await DK.klasorListe(TZ_KLASOR)).some(x => x.ad === "TERZİHANE TAKİP " + by + ".xlsx"))) {
    const st = await tzSayfali(() => sb.from("terzi_stok").select("*").order("urun_id").order("yer").order("model").order("beden"));
    const ck = yillar.get(by) || await tzSayfali(() => sb.from("terzi_cikis").select(TZ_ALAN).gte("tarih", by + "-01-01").lte("tarih", by + "-12-31").order("id"));
    try { say += await xlKaydet(xlTerzi(urun, st, ck, xlCtx())); } catch (x) { hata.push("TERZİHANE TAKİP " + by + ".xlsx"); }
  }
  if (hata.length) throw new Error("Yazılamadı, Excel’de açıksa kapat: " + hata.join(", "));
  localStorage.setItem(an, JSON.stringify({ id: yeni.length ? yeni[yeni.length - 1].id : e.id, say: sec.kayit, stok: iz, t: tam ? Date.now() : e.t }));
  return say;
}
function tzIz(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h + "-" + s.length; }
// Hücre: düz değer ya da { v, s }; s: 0 düz, 1 büyük başlık, 2 sütun başlığı, 3 tarih, 4 kırmızı, 5 kalın, 6 not
function tzTarihH(t) { return t ? { v: Math.round(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)) / 864e5) + 25569, s: 3 } : ""; }
const TZ_UYARI = { v: "Bu dosyayı program kendisi yazar; elle yazdığın silinir.", s: 6 };
function tzBedenH(b) { return b === "STD" ? "" : /^[1-9]\d*$/.test(b) ? +b : b; }
function tzAdetH(a) { return a == null ? "" : +a; }
function tzListeSayfa(ad, baslik, sutun, gen, satir, top) {
  return { ad, gen, don: 2, satir: [[{ v: baslik, s: 1 }, "", "", "", "", "", TZ_UYARI], sutun.map(v => ({ v, s: 2 }))].concat(satir, [["", "", { v: "TOPLAM", s: 5 }, "", { v: top, s: 5 }]]) };
}
function tzHaftaSayfalari(l) {
  const m = new Map(); l.forEach(x => { const h = x.tarih ? tzHaftaBas(x.tarih) : ""; if (!m.has(h)) m.set(h, []); m.get(h).push(x); });
  const k = t => +t.slice(8, 10) + " " + TZ_AYK[+t.slice(5, 7) - 1];
  return [...m].map(([h, r]) => tzListeSayfa(h ? k(h) + " - " + k(gunEkle(h, 6)) : "TARİHSİZ", "TERZİHANE VERİLEN" + (h ? "  " + goster(h) + " - " + goster(gunEkle(h, 6)) : ""),
    ["BİRİM", "KİŞİ", "ÜRÜN", "BEDEN", "ADET", "TARİH", "NEDEN", "TALEP EDEN", "AÇIKLAMA"], [30, 32, 42, 9, 8, 13, 30, 24, 34],
    r.map(x => [x.birim, x.kisi, (x.urun_ad + " " + x.model).trim(), tzBedenH(x.beden), tzAdetH(x.adet), tzTarihH(x.tarih), x.neden, x.talep_eden, x.aciklama]), tzTop(r)));
}
function tzTesisSayfalari(l) {
  const m = new Map(); l.forEach(x => { const b = x.birim || "BİRİMSİZ"; if (!m.has(b)) m.set(b, []); m.get(b).push(x); });
  return [...m].sort((a, b) => a[0].localeCompare(b[0], "tr")).map(([b, r]) => tzListeSayfa(b, b,
    ["TALEP EDEN", "ADI SOYADI", "NE VERİLDİĞİ", "BEDENİ", "ADET", "TARİH", "VERİLİŞ NEDENİ", "AÇIKLAMA"], [28, 32, 42, 10, 8, 13, 36, 34],
    r.map(x => [x.talep_eden, x.kisi, (x.urun_ad + " " + x.model).trim(), tzBedenH(x.beden), tzAdetH(x.adet), tzTarihH(x.tarih), x.neden, x.aciklama]), tzTop(r)));
}
function tzStokSayfalari() {
  const m = new Map(); tzUrunler.forEach(u => { const g = u.grup || "DİĞER"; if (!m.has(g)) m.set(g, []); m.get(g).push(u); });
  return [...m].map(([g, ul]) => {
    const s = [[{ v: g + "  " + goster(bugun()), s: 1 }], [TZ_UYARI], []];
    const r = (ad, a, st) => s.push([{ v: ad, s: st || 0 }].concat(a.concat([a.reduce((t, x) => t + x, 0)]).map(v => ({ v, s: v < 0 ? 4 : st || 0 }))));
    ul.forEach(u => {
      const h = tzHesap(u);
      s.push([{ v: u.ad, s: 5 }]); s.push(["BEDENLER"].concat(u.bedenler.map(b => b === "STD" ? "ADET" : tzBedenH(b)), ["TOPLAM"]).map(v => ({ v, s: 2 })));
      tzSatirlar(u).forEach(x => r(tzYerAd(x), u.bedenler.map(b => x.b[b] || 0)));
      r("TOPLAM ELİMİZDE OLAN", h.map(x => x.top), 5);
      if (h.some(x => x.iht)) { r("KİŞİ SAYISI", h.map(x => x.kisi)); r("İHTİYAÇ (KİŞİ × " + sayi(u.katsayi) + ")", h.map(x => x.iht)); r("KALAN", h.map(x => x.kalan)); }
      s.push([]);
    });
    return { ad: g, gen: [46], don: 0, satir: s };
  });
}
// Çok sayfalı Excel üretici: sayfalar = [{ ad, gen:[sütun genişliği], don: dondurulan satır (0 = yok), satir: [[hücre]] }]
async function tzKitap(sayfalar) {
  const xe = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const harf = i => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const adlar = new Set(), adYap = a => {   // Excel sayfa adı: en çok 31 harf, bazı işaretler yasak, aynı ad iki kez olamaz
    const k = String(a).replace(/[\[\]:*?\/\\]/g, "-").replace(/^'+|'+$/g, "").trim() || "SAYFA"; let y = k.slice(0, 31).trim();
    for (let i = 2; adlar.has(tzSade(y)); i++) y = k.slice(0, 25).trim() + " (" + i + ")";
    adlar.add(tzSade(y)); return y;
  };
  const isim = sayfalar.map(p => adYap(p.ad)), z = new JSZip(), B = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', O = "http://schemas.openxmlformats.org/", R = O + "officeDocument/2006/relationships", M = O + "spreadsheetml/2006/main", CT = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  z.file("[Content_Types].xml", B + '<Types xmlns="' + O + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/>' + isim.map((x, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + 'worksheet+xml"/>').join("") + "</Types>");
  z.file("_rels/.rels", B + '<Relationships xmlns="' + O + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file("xl/workbook.xml", B + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><sheets>' + isim.map((x, i) => '<sheet name="' + xe(x) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>");
  z.file("xl/_rels/workbook.xml.rels", B + '<Relationships xmlns="' + O + 'package/2006/relationships">' + isim.map((x, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") + '<Relationship Id="rId' + (isim.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>');
  const yazi = (sz, ek, renk) => "<font>" + ek + '<sz val="' + sz + '"/>' + (renk ? '<color rgb="' + renk + '"/>' : "") + '<name val="Calibri"/></font>', kenar = ["left", "right", "top", "bottom"].map(x => "<" + x + ' style="thin"><color rgb="FFBFBFBF"/></' + x + ">").join("");
  const xf = (n, fo, fi, bo) => '<xf numFmtId="' + n + '" fontId="' + fo + '" fillId="' + fi + '" borderId="' + bo + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>';
  z.file("xl/styles.xml", B + '<styleSheet xmlns="' + M + '"><fonts count="5">' + yazi(11, "") + yazi(16, "<b/>") + yazi(11, "<b/>") + yazi(11, "<b/>", "FFC00000") + yazi(9, "<i/>", "FF808080") + '</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' + kenar + '<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">' + xf(0, 0, 0, 1) + xf(0, 1, 0, 0) + xf(0, 2, 2, 1) + xf(14, 0, 0, 1) + xf(0, 3, 0, 1) + xf(0, 2, 0, 1) + xf(0, 4, 0, 0) + "</cellXfs></styleSheet>");
  sayfalar.forEach((p, i) => {
    const rows = p.satir.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((h, ci) => {
      const o = h !== null && typeof h === "object", v = o ? h.v : h; if (v === "" || v == null) return "";
      const bas = '<c r="' + harf(ci) + (ri + 1) + '" s="' + (o ? h.s : 0) + '"';
      return typeof v === "number" ? bas + "><v>" + v + "</v></c>" : bas + ' t="inlineStr"><is><t xml:space="preserve">' + xe(v) + "</t></is></c>";
    }).join("") + "</row>").join("");
    const n = p.satir.length, son = p.don ? harf(p.satir[p.don - 1].length - 1) : "";
    z.file("xl/worksheets/sheet" + (i + 1) + ".xml", B + '<worksheet xmlns="' + M + '"><sheetViews><sheetView workbookViewId="0">' + (p.don ? '<pane ySplit="' + p.don + '" topLeftCell="A' + (p.don + 1) + '" activePane="bottomLeft" state="frozen"/>' : "") + "</sheetView></sheetViews><cols>" + p.gen.map((w, c) => '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + w + '" customWidth="1"/>').join("") + "</cols><sheetData>" + rows + "</sheetData>" + (p.don ? '<autoFilter ref="A' + p.don + ":" + son + (n - 1) + '"/>' : "") + '<pageSetup paperSize="9" orientation="landscape"/></worksheet>');
  });
  return z.generateAsync({ type: "blob", mimeType: CT + "sheet", compression: "DEFLATE" });
}
