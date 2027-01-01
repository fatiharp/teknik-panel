/* MARANGOZ DEPOSU (2026-12-30, Fatih: marangozhanenin kendi deposu olsun, malzemesini kendi girsin, iki taraf birbirinin deposunu görsün)
   Marangozhane paneli marangoz.html: İmalat (depo.js), Bizim depo (buradaki mrDepoCiz), Atölye deposu (sadece bakar).
   Ana programda "Marangoz deposu" (sadece bakar). Kayıtlar depo_hareket tablosunda seflik = 'Marangozhane' (docs/MARANGOZ_KURULUM.sql). */
"use strict";
let mrAra = "";
const MR_BIRIM = ["ADET", "PLAKA", "METRE", "KG", "LİTRE", "PAKET", "KUTU", "TAKIM", "RULO"];

/* ---------- karşı tarafın deposu: sadece liste ---------- */
SAYFALAR.marangoz = () => ortakSayfa(() => mrBak(DP_MARANGOZ, "🪚 Marangoz deposu", "Marangozhane henüz malzeme girmedi."));
function mrBak(depo, baslik, bos) {
  $("#icerik").innerHTML = '<div class="ust"><h1>' + baslik + '</h1><span class="dpill">👁 Sadece görüntüleme</span></div><div id="mrGovde"><div class="kutu">Yükleniyor…</div></div>';
  dpRpcHepsi("depo_stok_seflik", { p_seflik: depo }).then(l => mrTablo(l, "", bos)).catch(mrHata);
}
function mrHata(e) { const k = $("#mrGovde"); if (k) k.innerHTML = '<div class="kutu eksi">Yüklenemedi: ' + esc(e.message) + "</div>"; }
function mrTablo(l, dugmeler, bos, tikla) {
  const k = $("#mrGovde"); if (!k) return;
  k.innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 12px">' + dugmeler + '<input class="ara" id="mrAra" placeholder="Malzeme ara" value="' + esc(mrAra) + '"><span class="not" id="mrSay"></span></div>' +
    '<table class="ptablo" style="width:100%"><thead><tr><th>Malzeme</th><th style="width:110px">Birim</th><th style="width:110px">Kalan</th></tr></thead><tbody id="mrT"></tbody></table></div>';
  const ciz = () => {
    const a = dpSade(mrAra), g = l.filter(s => !a || dpSade(s.ad).includes(a));
    $("#mrSay").textContent = g.length + " çeşit";
    $("#mrT").innerHTML = g.map(s => "<tr" + (tikla ? ' data-mr="' + l.indexOf(s) + '" style="cursor:pointer"' : "") + "><td><b>" + esc(s.ad) + "</b></td><td>" + esc(s.birim || "") + "</td><td>" + (+s.stok > 0 ? "<b>" + dpSayi(s.stok) + "</b>" : '<b style="color:#c0392b">BİTTİ</b>') + "</td></tr>").join("") ||
      '<tr><td colspan="3" class="not">' + (l.length ? "Bulunamadı." : bos) + "</td></tr>";
    if (tikla) $$("#mrT [data-mr]").forEach(r => r.onclick = () => tikla(l[+r.dataset.mr]));
  };
  $("#mrAra").oninput = e => { mrAra = e.target.value; ciz(); };
  ciz();
}

/* ---------- marangoz panelinin ana sayfası: tam sayfa marangozhane (kroki.js); 3 boyut açılamazsa eski kutular (maket.js) ---------- */
function mrAna() {
  $("#icerik").innerHTML = '<div class="ust"><h1>Marangozhane</h1></div><div id="mrGovde"><div class="kutu">Yükleniyor…</div></div>';
  Promise.all([dpHepsi("imalat", "*", "id", false), dpHepsi("urun", "*", "id", false), dpHepsi("teslim", "*", "id", false), dpHepsi("depo_stok_v", "urun_kodu,ad,birim,stok", "ad", true), dpRpcHepsi("depo_stok_seflik", { p_seflik: DP_ATOLYE })]).then(([im, ur, te, bizim, atolye]) => {
    const k = $("#mrGovde"); if (!k || (location.hash || "#ana") !== "#ana") return;
    const ay = bugun().slice(0, 7), ayda = x => String(x.tarih || "").slice(0, 7) === ay, top = l => l.reduce((t, x) => t + (+x.adet || 0), 0);
    const l = ur.map(u => { const t = te.filter(x => x.urun_id === u.id); return { u, im: im.find(m => m.id === u.imalat_id) || {}, t, ver: top(t) }; }), bek = l.filter(x => x.ver < x.u.adet);
    const sira = bek.concat(l.filter(x => x.ver >= x.u.adet)).slice(0, 10), buAy = l.filter(x => ayda(x.im)), tes = te.filter(ayda), biten = bizim.filter(s => !(+s.stok > 0));
    const ad = new Map(), tek = a => { const n = (ad.get(a) || 0) + 1; ad.set(a, n); return n > 1 ? a + " (" + n + ")" : a; };   // aynı adlı işler karışmasın
    MK.sec = "";
    const kartlar = [
      { href: "#imalat", simge: "takvim", ad: "Bu ay yapılan iş", sayi: buAy.length, alt: buAy.length ? buAy.map(x => x.u.ad) : ["Bu ay kayıt yok"] },
      { href: "#imalat", simge: "arac", ad: "Bu ay teslim edilen adet", sayi: dpSayi(top(tes)), alt: tes.length ? [...new Set(tes.map(t => t.tesis))] : ["Bu ay teslim yok"] },
      { href: "#depo", simge: "tahta", ad: "Bizim depoda çeşit", sayi: bizim.length - biten.length, alt: [biten.length ? "Biten: " + biten.map(s => s.ad).join(", ") : "Biten malzeme yok"] },
      { href: "#atolye", simge: "depo", ad: "Atölye deposunda çeşit", sayi: dpSayi(atolye.filter(s => +s.stok > 0).length), alt: ["Bakmak için tıkla"] }];
    const sahne = krMarangoz(bek.map(x => { const n = x.u.adet - x.ver, ad = tek(mkAd(x.u.ad)); return { ad, n: dpSayi(n), izinde: 0, tarih: dpTarih(x.im.tarih), pano: { buyuk: dpSayi(n), baslik: ad + " teslim bekliyor", satirlar: [["Yapılan", dpSayi(x.u.adet) + " adet"], ["Teslim edilen", dpSayi(x.ver) + " adet"], x.t.length ? ["Nereye", [...new Set(x.t.map(t => mkAd(t.tesis)))].join(", ")] : null, ["Tarih", dpTarih(x.im.tarih)], ["Yapan", mkAd(x.im.yapan) || "Yazılmamış"]] } }; }),
      { buyuk: bek.length, baslik: "iş teslim bekliyor", satirlar: [], yenile: mrAna, kartlar });
    if (sahne) {
      const g = new Date();
      $("#icerik").innerHTML = '<header class="gr-serit"><div><div class="gr-baslik">Marangozhane</div><div class="gr-tarih">Atölyeler Şefliği, ' + g.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long" }) + '</div></div><img src="formlar/logo_sosyal_tesisler_yeni.png" alt="İstanbul Büyükşehir Belediyesi Sosyal Tesisleri"></header>' + sahne;
      return;
    }
    ad.clear();
    k.innerHTML = mkHtml({ bloklar: sira.map(x => ({ ad: tek(mkAd(x.u.ad)), n: dpSayi(x.u.adet), oran: x.ver / (+x.u.adet || 1), pano: { buyuk: dpSayi(x.u.adet), baslik: mkAd(x.u.ad), satirlar: [["Tarih", dpTarih(x.im.tarih)], ["Yapan", mkAd(x.im.yapan) || "Yazılmamış"], ["Teslim edilen", dpSayi(x.ver) + " adet"], x.t.length ? ["Nereye", [...new Set(x.t.map(t => mkAd(t.tesis)))].join(", ")] : null] } })),
      anahtar: 'Sayı yapılan adet: <i class="mk-dolu"></i>teslim edilen <i class="mk-bosluk"></i>bekleyen', bos: "Henüz imalat yok.",
      pano: { buyuk: bek.length, baslik: "iş teslim bekliyor", satirlar: [["Bu ay yapılan", buAy.length + " iş"], ["Bu ay teslim edilen", dpSayi(top(tes)) + " adet"]], dugme: '<a href="#imalat">İmalatı aç</a>' } }) + '<div class="mk-taslar">' +
      kartlar.map(mkKart).join("") + "</div>";
  }).catch(mrHata);
}

/* ---------- Marangozhane'nin kendi deposu ---------- */
function mrDepoCiz() {
  $("#icerik").innerHTML = '<div class="ust"><h1>📦 Bizim depo</h1></div><div id="mrGovde"><div class="kutu">Yükleniyor…</div></div>';
  dpHepsi("depo_stok_v", "urun_kodu,ad,birim,stok", "ad", true).then(l => {
    mrTablo(l, '<button class="ana" id="mrGir" style="font-size:16px;padding:11px 22px">+ Malzeme girişi</button><button id="mrKul" style="font-size:16px;padding:11px 22px">📤 Kullandım</button>', "Depo boş. “+ Malzeme girişi” ile başla.", s => mrKalem(s).catch(e => bildir("Açılamadı: " + e.message, true)));
    $("#mrGir").onclick = () => mrGiris(l); $("#mrKul").onclick = () => mrKullan(l);
  }).catch(mrHata);
}
function mrSatirlar(kap, satir) {
  kap.innerHTML = satir();
  kap.onclick = e => { const b = e.target.closest("[data-sil]"); if (b) b.parentElement.remove(); };
  return () => { kap.insertAdjacentHTML("beforeend", satir()); $("input", kap.lastElementChild).focus(); };
}
function mrAnahtar(s) { return (s.urun_kodu || "") + "|" + s.ad; }
async function mrYaz(satirlar, mesaj) {
  $("#mrKaydet").disabled = true;
  try { await dpSorgu(sbClient().from("depo_hareket").insert(satirlar).select("id")); }
  catch (e) { bildir("Kaydedilemedi: " + e.message, true); $("#mrKaydet").disabled = false; return; }
  pencereKapat(); bildir(mesaj); if (typeof xlPlan === "function") xlPlan("marangoz"); mrDepoCiz();
}
const MR_SIL = '<button type="button" class="kucuk tehlike" data-sil title="Satırı çıkar">✕</button>';
function mrGiris(l) {
  pencereAc('<h2>+ Malzeme girişi</h2><datalist id="dlMrAd">' + l.map(s => '<option value="' + esc(s.ad) + '">kalan ' + dpSayi(s.stok) + " " + esc(s.birim || "") + "</option>").join("") + '</datalist><datalist id="dlMrB">' + MR_BIRIM.map(b => '<option value="' + b + '">').join("") + "</datalist>" +
    '<div class="not" style="margin-bottom:8px">Depoda olan malzemeyi seçersen üstüne eklenir. Yeni malzemenin adını yaz.<br><b>Atölye deposundan aldığını yazma,</b> o kendiliğinden girer.</div><div id="mrS" style="max-height:50vh;overflow:auto"></div><button class="kucuk" id="mrEkle">+ başka malzeme</button>' +
    '<div class="form" style="grid-template-columns:1fr 2fr;margin-top:12px"><div><label>Tarih</label><input id="mrTarih" type="date" value="' + bugun() + '"></div><div><label>Not (istersen)</label><input id="mrNot"></div></div>' +
    '<div class="pencere-alt"><button id="mrIptal">Vazgeç</button><button class="ana" id="mrKaydet">Kaydet</button></div>');
  $("#mrEkle").onclick = mrSatirlar($("#mrS"), () => '<div class="form" style="grid-template-columns:4fr 1fr 1.2fr auto;gap:6px;margin-bottom:6px" data-r><input data-k="ad" list="dlMrAd" autocomplete="off" placeholder="ör. MDF 18 MM BEYAZ"><input data-k="m" type="number" min="0" step="any" placeholder="Miktar"><input data-k="b" list="dlMrB" value="ADET">' + MR_SIL + "</div>");
  $("#mrS").onchange = e => { if (e.target.dataset.k !== "ad") return; const s = l.find(x => dpSade(x.ad) === dpSade(e.target.value.trim())); if (s && s.birim) $('[data-k="b"]', e.target.parentElement).value = s.birim; };
  $("#mrIptal").onclick = pencereKapat;
  $("#mrKaydet").onclick = () => {
    const y = [], tarih = $("#mrTarih").value || bugun(), not = $("#mrNot").value.trim();
    for (const r of $$("#mrS [data-r]")) {
      const g = k => $('[data-k="' + k + '"]', r).value.trim(); if (!g("ad")) continue;
      if (!(+g("m") > 0)) return bildir(g("ad") + ": miktar gir.", true);
      const s = l.find(x => dpSade(x.ad) === dpSade(g("ad")));
      y.push({ tur: "GİRİŞ", ad: s ? s.ad : trBuyuk(g("ad")), urun_kodu: s && s.urun_kodu || null, birim: s && s.birim || trBuyuk(g("b")) || null, miktar: +g("m"), tarih, aciklama: not || null });
    }
    if (!y.length) return bildir("Malzeme adını yaz.", true);
    mrYaz(y, y.length + " malzeme depoya girdi.");
  };
}
function mrKullan(l, secili) {
  const stok = l.filter(s => +s.stok > 0);
  pencereAc('<h2>📤 Kullandım</h2><div class="not" style="margin-bottom:8px">İmalatta kullandığını buraya yazma, onu “Yeni imalat” kendisi düşer.</div><datalist id="dlMrK">' + stok.map(s => '<option value="' + esc(s.ad) + '">kalan ' + dpSayi(s.stok) + " " + esc(s.birim || "") + "</option>").join("") + '</datalist><div id="mrS" style="max-height:50vh;overflow:auto"></div><button class="kucuk" id="mrEkle">+ başka malzeme</button>' + ortakTesisDatalist() +
    '<div class="form" style="grid-template-columns:1fr 2fr 2fr;margin-top:12px"><div><label>Tarih</label><input id="mrTarih" type="date" value="' + bugun() + '"></div><div><label>Nerede kullanıldı</label><input id="mrYer" list="dlOrtakTesis" placeholder="ör. FLORYA"></div><div><label>Not (istersen)</label><input id="mrNot"></div></div>' +
    '<div class="pencere-alt"><button id="mrIptal">Vazgeç</button><button class="ana" id="mrKaydet">Kaydet</button></div>');
  $("#mrEkle").onclick = mrSatirlar($("#mrS"), () => '<div class="form" style="grid-template-columns:4fr 1fr auto;gap:6px;margin-bottom:6px" data-r><input data-k="ad" list="dlMrK" autocomplete="off" placeholder="Malzeme ara"><input data-k="m" type="number" min="0" step="any" placeholder="Miktar">' + MR_SIL + "</div>");
  if (secili) { $('#mrS [data-k="ad"]').value = secili.ad; $('#mrS [data-k="m"]').focus(); }
  $("#mrIptal").onclick = pencereKapat;
  $("#mrKaydet").onclick = () => {
    const y = [], top = {};
    for (const r of $$("#mrS [data-r]")) {
      const ad = $('[data-k="ad"]', r).value.trim(), m = +$('[data-k="m"]', r).value; if (!ad) continue;
      const s = stok.find(x => x.ad === ad) || stok.find(x => dpSade(x.ad) === dpSade(ad));
      if (!s) return bildir(ad + ": depoda yok. Listeden seç.", true);
      if (!(m > 0)) return bildir(ad + ": miktar gir.", true);
      const a = mrAnahtar(s); top[a] = (top[a] || 0) + m;
      if (top[a] > +s.stok + 1e-9) return bildir(s.ad + ": depoda " + dpSayi(s.stok) + " var.", true);
      y.push({ tur: "SARF ÇIKIŞ", ad: s.ad, urun_kodu: s.urun_kodu || null, birim: s.birim, miktar: -m, tarih: $("#mrTarih").value || bugun(), tesis: $("#mrYer").value.trim() || null, aciklama: $("#mrNot").value.trim() || null });
    }
    if (!y.length) return bildir("Malzemeyi seç.", true);
    mrYaz(y, "Kaydedildi, depodan düştü.");
  };
}
/* Malzemeye tıkla: kalanı düzelt, geçmişi gör, yanlış girilen kaydı sil */
async function mrKalem(s) {
  let q = sbClient().from("depo_hareket").select("*").eq("ad", s.ad).order("id", { ascending: false }).limit(200);
  q = s.urun_kodu ? q.eq("urun_kodu", s.urun_kodu) : q.is("urun_kodu", null);
  const h = await dpSorgu(q);
  pencereAc("<h2>" + esc(s.ad) + '</h2><div class="dp-guncelle"><label>Kalan</label><input type="number" min="0" step="any" id="mrYeni" value="' + esc(+s.stok) + '"> <b>' + esc(s.birim || "") + '</b> <button class="ana" id="mrKaydet">Güncelle</button><span class="not">Sayınca farklı çıktıysa doğrusunu yaz.</span></div>' +
    '<h3 style="margin:12px 0 6px">Geçmiş</h3><div style="max-height:45vh;overflow:auto">' + dpHareketTablo(h, true) + '</div><div class="pencere-alt"><button id="mrIptal">Kapat</button>' + (+s.stok > 0 ? '<button id="mrVer">📤 Kullandım</button>' : "") + "</div>");
  $("#mrIptal").onclick = pencereKapat;
  if ($("#mrVer")) $("#mrVer").onclick = () => mrKullan([s], s);
  $("#mrKaydet").onclick = () => {
    const m = $("#mrYeni").value, fark = Math.round((+m - +s.stok) * 1000) / 1000;
    if (m === "" || +m < 0) return bildir("Kalan miktarı yaz.", true);
    if (!fark) return pencereKapat();
    mrYaz([{ tur: fark > 0 ? "GİRİŞ" : "DÜZELTME", ad: s.ad, urun_kodu: s.urun_kodu || null, birim: s.birim, miktar: fark, tarih: bugun(), aciklama: "Stok güncellendi: " + dpSayi(s.stok) + " → " + dpSayi(+m) }], s.ad + ": " + dpSayi(+m) + " " + (s.birim || ""));
  };
  $$("#pencereKutu [data-dhsil]").forEach(b => b.onclick = async () => {
    const x = h.find(k => String(k.id) === b.dataset.dhsil);
    if (+s.stok - +x.miktar < -1e-9) return bildir("Silinemez: bu malzemenin bir kısmı kullanılmış. Kalanı yukarıdan düzelt.", true);
    if (!confirm(dpTarih(x.tarih) + " · " + dpTurAd(x.tur) + " · " + dpSayi(x.miktar) + " " + (x.birim || "") + "\n\nBu kayıt silinsin mi? Geri alınamaz.")) return;
    b.disabled = true;
    try { if (!(await dpSorgu(sbClient().from("depo_hareket").delete().eq("id", x.id).select("id"))).length) throw new Error("kayıt bulunamadı"); pencereKapat(); bildir("Kayıt silindi."); if (typeof xlPlan === "function") xlPlan("marangoz"); mrDepoCiz(); }
    catch (e) { bildir("Silinemedi: " + e.message, true); b.disabled = false; }
  });
}
