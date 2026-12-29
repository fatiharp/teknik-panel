/* MUHASEBE — 3 şeflik ORTAK alan (Supabase): şeflikler arası malzeme transferi + ortak tesis listesi.
   Giriş uygulama.js'teki ortakSayfa / sbGiris ile. Kimse başka şeflik adına işlem yapamaz:
   transfer_iste / transfer_cevap / transfer_iptal sunucuda benim_seflik() ile kontrol edilir. */
"use strict";

/* ---------------- ortak tesis listesi (1.554 İBB birimi, Access'ten) ---------------- */
let ortakTesisler = null, ortakTesisYukleniyor = null;
async function ortakTesisYukle(zorla) {
  if (ortakTesisler && !zorla) return ortakTesisler;
  if (ortakTesisYukleniyor && !zorla) return ortakTesisYukleniyor;
  ortakTesisYukleniyor = (async () => {
    const sb = sbClient(); if (!sb) throw new Error("Supabase yüklenemedi (internet gerekli).");
    const hepsi = []; let bas = 0;
    while (true) {
      const { data, error } = await sb.from("tesis").select("id,ad,birim_turu,ust_birim,ilce,adres,ekleyen").order("ad").range(bas, bas + 999);
      if (error) throw new Error(error.message);
      hepsi.push(...(data || [])); if (!data || data.length < 1000) break; bas += 1000;
    }
    ortakTesisler = hepsi; ortakTesisYukleniyor = null; return hepsi;
  })();
  return ortakTesisYukleniyor;
}
// Talep sepetindeki "Tesis" kutusu için öneri listesi (yüklenmemişse arkada yükler, sonraki çizimde gelir)
function ortakTesisDatalist() {
  if (!ortakTesisler) { ortakTesisYukle().then(() => { const d = document.getElementById("dlOrtakTesis"); if (d) d.innerHTML = ortakTesisSecenek(); }).catch(() => {}); }
  return '<datalist id="dlOrtakTesis">' + (ortakTesisler ? ortakTesisSecenek() : "") + "</datalist>";
}
function ortakTesisSecenek() { return (ortakTesisler || []).map(t => '<option value="' + esc(t.ad) + '">').join(""); }

let otAra = "", otTur = "";
function ortakTesisBolumu(kap) {
  kap.innerHTML = '<div class="kutu"><div class="ust" style="margin-bottom:8px"><h2 style="margin:0;flex:1">🌐 Ortak tesis listesi <span class="not">(3 şeflik ortak)</span></h2>' + ortakRozet() + ' <button id="otEkle" class="kucuk ana">+ Tesis ekle</button></div>' +
    '<div class="ust" style="margin:0 0 8px"><input class="ara" id="otAra" placeholder="Ara: tesis adı, ilçe, adres…" value="' + esc(otAra) + '"><select id="otTur" style="max-width:220px"></select><span class="not" id="otSay">Yükleniyor…</span></div>' +
    '<div style="max-height:55vh;overflow:auto"><table class="ptablo" style="width:100%"><thead><tr><th>Tesis / birim</th><th style="width:150px">Tür</th><th style="width:120px">İlçe</th><th>Adres</th><th style="width:60px"></th></tr></thead><tbody id="otTablo"></tbody></table></div></div>';
  ortakRozetBagla();
  $("#otEkle").onclick = () => ortakTesisPencere(null);
  ortakTesisYukle().then(l => {
    const turler = [...new Set(l.map(t => t.birim_turu || "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
    $("#otTur").innerHTML = '<option value="">Tüm türler</option>' + turler.map(t => "<option" + (t === otTur ? " selected" : "") + ">" + esc(t) + "</option>").join("");
    $("#otAra").oninput = e => { otAra = e.target.value; ortakTesisCiz(); };
    $("#otTur").onchange = e => { otTur = e.target.value; ortakTesisCiz(); };
    ortakTesisCiz();
  }).catch(e => { $("#otSay").innerHTML = '<span class="eksi">Yüklenemedi: ' + esc(e.message) + "</span>"; });
}
function ortakTesisCiz() {
  const a = trKucuk(otAra), l = (ortakTesisler || []).filter(t => (!otTur || (t.birim_turu || "Diğer") === otTur) && (!a || trKucuk([t.ad, t.ilce, t.adres, t.ust_birim].join(" ")).includes(a)));
  $("#otSay").textContent = l.length + " / " + ortakTesisler.length + " kayıt";
  $("#otTablo").innerHTML = l.slice(0, 300).map(t => '<tr><td><b>' + esc(t.ad) + "</b>" + (t.ust_birim ? '<div class="not">' + esc(t.ust_birim) + "</div>" : "") + '</td><td class="not">' + esc(t.birim_turu || "") +
    '</td><td class="not">' + esc(t.ilce || "") + '</td><td class="not">' + esc(t.adres || "") + '</td><td class="sag"><button class="kucuk" data-otd="' + t.id + '">✏</button></td></tr>').join("") +
    (l.length > 300 ? '<tr><td colspan="5" class="not">… ilk 300 gösterildi, aramayı daralt</td></tr>' : (l.length ? "" : '<tr><td colspan="5" class="not">Sonuç yok.</td></tr>'));
  $$("#otTablo [data-otd]").forEach(b => b.onclick = () => ortakTesisPencere((ortakTesisler || []).find(t => t.id === +b.dataset.otd)));
}
function ortakTesisPencere(t) {
  const d = t || {};
  pencereAc("<h2>" + (t ? "Ortak tesisi düzelt" : "Ortak listeye tesis ekle") + '</h2><div class="not" style="margin-bottom:8px">Bu liste 3 şeflikte ortaktır; değişikliği herkes görür. Kişi adı ve telefon YAZMA (buluta gider).</div>' +
    '<form id="otf" class="form"><div class="tam"><label>Tesis / birim adı</label><input name="ad" value="' + esc(d.ad) + '"></div>' +
    '<div><label>Tür</label><input name="birim_turu" list="dlOtTur" value="' + esc(d.birim_turu) + '"></div><div><label>İlçe</label><input name="ilce" value="' + esc(d.ilce) + '"></div>' +
    '<div class="tam"><label>Bağlı birim</label><input name="ust_birim" value="' + esc(d.ust_birim) + '"></div><div class="tam"><label>Adres</label><input name="adres" value="' + esc(d.adres) + '"></div></form>' +
    '<datalist id="dlOtTur">' + [...new Set((ortakTesisler || []).map(x => x.birim_turu).filter(Boolean))].map(x => '<option value="' + esc(x) + '">').join("") + "</datalist>" +
    '<div class="pencere-alt"><button id="otIptal">Vazgeç</button><button class="ana" id="otKaydet">Kaydet</button></div>');
  $("#otIptal").onclick = pencereKapat;
  $("#otKaydet").onclick = async () => {
    const f = $("#otf"), k = { ad: f.ad.value.trim(), birim_turu: f.birim_turu.value.trim() || null, ilce: f.ilce.value.trim().toLocaleUpperCase("tr-TR") || null, ust_birim: f.ust_birim.value.trim() || null, adres: f.adres.value.trim() || null, ekleyen: seflikAdi(), guncelleme: new Date().toISOString() };
    if (!k.ad) { bildir("Tesis adını yaz.", true); return; }
    try {
      const sb = sbClient();
      const { error } = t ? await sb.from("tesis").update(k).eq("id", t.id) : await sb.from("tesis").insert(k);
      if (error) throw new Error(error.message);
      pencereKapat(); bildir(t ? "Tesis güncellendi." : "Tesis ortak listeye eklendi.");
      await ortakTesisYukle(true); ortakTesisCiz();
    } catch (e) { bildir("Kaydedilemedi: " + e.message, true); }
  };
}
// Tesisler sayfasının altına ortak listeyi ekle (yerel tesis listesi aynen kalır)
(function () {
  const eski = SAYFALAR.tesisler;
  SAYFALAR.tesisler = function () {
    eski();
    if (atolyeMi()) return;   // Atölye istemedi (2026-12-26): sayfada ortak liste yok, öneri kutuları çalışmaya devam eder
    const kap = document.createElement("div"); kap.id = "ortakTesisKap"; kap.style.marginTop = "16px";
    $("#icerik").appendChild(kap);
    kap.innerHTML = '<div class="kutu not">🌐 Ortak tesis listesi yükleniyor…</div>';
    (async () => {
      try {
        if (await sbGiris()) ortakTesisBolumu(kap);
        else kap.innerHTML = '<div class="kutu"><b>🌐 Ortak tesis listesi (3 şeflik)</b><div class="not" style="margin:6px 0">Görmek için ortak alana giriş yap.</div><button class="ana" id="otGiris">🔐 Giriş yap</button></div>', $("#otGiris").onclick = () => sbGirisEkrani(() => { location.hash = "#tesisler"; git(); });
      } catch (e) { kap.innerHTML = '<div class="kutu not">🌐 Ortak tesis listesi açılamadı (internet?): ' + esc(e.message) + "</div>"; }
    })();
  };
})();

/* ---------------- şeflikler arası malzeme transferi ---------------- */
let trSekme = "gelen";
SAYFALAR.transfer = function () { ortakSayfa(transferCiz); };
async function transferCiz() {
  $("#icerik").innerHTML = '<div class="ust"><h1>🔁 Şeflikler arası malzeme</h1>' + ortakRozet() + ' <button id="trYeni" class="ana">+ Malzeme iste</button> <button id="trYenile">🔄 Yenile</button>' + ' <button id="trBildirimAc">' + trBildirimEtiket() + '</button>' + '</div>' +
    '<div class="not" style="margin:-6px 0 10px">Başka şeflikten malzeme iste; karşı şeflik "Gönderdim" ya da "Reddet" der. Sadece kendi şefliğinin istekleri görünür.</div>' +
    '<div class="sekmeler" style="margin-bottom:10px"><button data-trs="gelen">📥 Bana gelen istekler</button><button data-trs="giden">📤 Benim isteklerim</button></div><div id="trListe" class="kutu">Yükleniyor…</div>';
  ortakRozetBagla();
  $("#trYeni").onclick = transferPencere;
  $("#trYenile").onclick = () => SAYFALAR.transfer();
  const tba = $("#trBildirimAc"); if (tba) tba.onclick = trBildirimDugme;
  $$("[data-trs]").forEach(b => { b.classList.toggle("secili", b.dataset.trs === trSekme); b.onclick = () => { trSekme = b.dataset.trs; transferCiz(); }; });
  try {
    const sb = sbClient(), ben = seflikAdi();
    const { data, error } = await sb.from("transfer").select("*").eq(trSekme === "gelen" ? "gonderen" : "talep_eden", ben).order("talep_tarihi", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    const l = data || [], bek = l.filter(x => x.durum === "Bekliyor").length;
    if (trSekme === "giden") trCevapGoruldu();   // cevaplar görüldü → rozet/bildirim sayılmaz
    trBildirimKontrol(true);
    const renk = d => d === "Bekliyor" ? "#B26A00" : d === "Gönderildi" ? "#2E7D32" : "#c0392b";
    const tarih = s => s ? new Date(s).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
    $("#trListe").innerHTML = (l.length ? '<div class="not" style="margin-bottom:6px">' + l.length + " kayıt" + (bek ? ", <b>" + bek + " bekliyor</b>" : "") + "</div>" +
      '<table class="ptablo" style="width:100%"><thead><tr><th style="width:120px">Tarih</th><th>' + (trSekme === "gelen" ? "İsteyen" : "İstenen") + '</th><th>Malzeme</th><th style="width:110px">Miktar</th><th style="width:110px">Durum</th><th style="width:170px"></th></tr></thead><tbody>' +
      l.map(x => '<tr><td class="not">' + tarih(x.talep_tarihi) + "</td><td>" + esc(trSekme === "gelen" ? x.talep_eden : x.gonderen) + (x.talep_eden_kisi ? '<div class="not">' + esc(x.talep_eden_kisi) + "</div>" : "") + "</td>" +
        "<td><b>" + esc(x.ad) + "</b>" + (x.urun_kodu ? ' <span class="not">(' + esc(x.urun_kodu) + ")</span>" : "") + (x.dogrudan ? '<div><span class="dpill" style="background:#fff4e2;color:#8a5200;border-color:#f0dfbf">Doğrudan kullanım → ' + esc(x.kullanim_yeri || "") + "</span></div>" : "") + (x.aciklama ? '<div class="not">' + esc(x.aciklama) + "</div>" : "") + "</td>" +
        "<td>" + esc(x.istenen) + " " + esc(x.birim || "") + (x.durum === "Gönderildi" && x.gonderilen != null && +x.gonderilen !== +x.istenen ? '<div class="not">gönderilen: ' + esc(x.gonderilen) + "</div>" : "") + "</td>" +
        '<td style="font-weight:700;color:' + renk(x.durum) + '">' + esc(x.durum) + (x.cevap ? '<div class="not" style="font-weight:400">' + esc(x.cevap) + "</div>" : "") + (x.cevap_tarihi ? '<div class="not" style="font-weight:400">' + tarih(x.cevap_tarihi) + "</div>" : "") + "</td>" +
        '<td class="sag">' + (x.durum !== "Bekliyor" ? "" : trSekme === "gelen" ? '<button class="kucuk ana" data-trg="' + x.id + '">✔ Gönderdim</button> <button class="kucuk tehlike" data-trr="' + x.id + '">Reddet</button>' : '<button class="kucuk tehlike" data-tri="' + x.id + '">İptal</button>') + "</td></tr>").join("") + "</tbody></table>"
      : '<div class="not">' + (trSekme === "gelen" ? "Sana gelen istek yok." : "Henüz malzeme istemedin. <b>+ Malzeme iste</b> ile başla.") + "</div>");
    $$("#trListe [data-trg]").forEach(b => b.onclick = () => transferCevapPencere(l.find(x => x.id === +b.dataset.trg), "Gönderildi"));
    $$("#trListe [data-trr]").forEach(b => b.onclick = () => transferCevapPencere(l.find(x => x.id === +b.dataset.trr), "Reddedildi"));
    $$("#trListe [data-tri]").forEach(b => b.onclick = async () => {
      if (!confirm("Bu istek iptal edilsin mi?")) return;
      const { error: e2 } = await sbClient().rpc("transfer_iptal", { p_id: +b.dataset.tri });
      if (e2) bildir("İptal edilemedi: " + e2.message, true); else { bildir("İstek iptal edildi."); transferCiz(); }
    });
  } catch (e) { $("#trListe").innerHTML = '<span class="eksi">Liste alınamadı: ' + esc(e.message) + "</span>"; }
}
async function transferPencere() {
  // Malzeme, istenen şefliğin DEPOSUNDA olanlardan seçilir (depo_stok_seflik); ihale stoğuyla ilgisi yok.
  const digerler = SEFLIKLER.filter(s => s !== seflikAdi());
  let stok = [];
  pencereAc('<h2>📤 Başka şeflikten malzeme iste</h2><div class="not" style="margin-bottom:8px">Malzeme karşı şefliğin <b>deposundan</b> gelir; gönderince onların deposundan düşer, senin deponda artar. İhale stoğu değişmez.</div><form id="trf" class="form">' +
    '<div class="tam"><label>Kimden istiyorsun?</label><select name="gonderen">' + digerler.map(s => "<option>" + esc(s) + "</option>").join("") + "</select></div>" +
    '<div class="tam"><label>Malzeme (karşı şefliğin deposundakiler)</label><input name="ad" list="dlTrStok" autocomplete="off" placeholder="Yükleniyor…"></div><datalist id="dlTrStok"></datalist>' +
    '<div><label>Miktar</label><input name="miktar" type="number" min="1" step="any" value="1"></div><div><label>Birim</label><input name="birim" readonly></div>' +
    '<div class="tam not" id="trBilgi"></div>' +
    '<div class="tam" style="background:#fff8ec;border:1px solid #f0dfbf;border-radius:8px;padding:8px 10px"><label style="display:flex;gap:8px;align-items:center;font-weight:600;color:#8a5200"><input type="checkbox" name="dogrudan"> Depoya girmeden doğrudan kullanılacak</label>' +
    '<div id="trYerKap" hidden style="margin-top:6px"><label>Kullanılacağı yer (tesis)</label><input name="yer" list="dlOrtakTesis" placeholder="ör. FLORYA">' + ortakTesisDatalist() + '</div>' +
    '<div class="not" style="margin-top:4px">İşaretlersen malzeme gelince senin deponda görünmez; sadece karşı şefliğin deposundan düşer.</div></div>' +
    '<div class="tam"><label>Açıklama (isteğe bağlı)</label><input name="aciklama" placeholder="ör. Florya mutfak için acil"></div>' +
    '<div class="tam"><label>İsteyen kişi</label><input name="kisi" value="' + esc((V.ayarlar && V.ayarlar.transferKisi) || "") + '" placeholder="Ad Soyad"></div></form>' +
    '<div class="pencere-alt"><button id="trIptal">Vazgeç</button><button class="ana" id="trGonder">İsteği gönder</button></div>');
  $("#trIptal").onclick = pencereKapat;
  const f = $("#trf");
  const bul = () => stok.find(x => x.ad === f.ad.value.trim());
  const bilgi = () => { const s = bul(); f.birim.value = s ? s.birim || "" : ""; $("#trBilgi").innerHTML = s ? "Karşı depoda: <b>" + s.stok + " " + esc(s.birim || "") + "</b>" + (s.urun_kodu ? " · kod " + esc(s.urun_kodu) : "") : (f.ad.value.trim() ? '<span class="eksi">Bu malzeme karşı şefliğin deposunda yok. Listeden seç.</span>' : ""); };
  const yukle = async () => {
    f.ad.value = ""; f.ad.placeholder = "Yükleniyor…"; $("#dlTrStok").innerHTML = ""; bilgi();
    const { data, error } = await sbClient().rpc("depo_stok_seflik", { p_seflik: f.gonderen.value });
    if (error) { $("#trBilgi").innerHTML = '<span class="eksi">Depo listesi alınamadı: ' + esc(error.message) + "</span>"; return; }
    stok = (data || []).map(s => ({ urun_kodu: s.urun_kodu || "", ad: s.ad, birim: s.birim, stok: +s.stok }));
    $("#dlTrStok").innerHTML = stok.map(s => '<option value="' + esc(s.ad) + '">depoda ' + s.stok + " " + esc(s.birim || "") + "</option>").join("");
    f.ad.placeholder = stok.length ? "Listeden seç (" + stok.length + " çeşit malzeme)" : "Bu şefliğin deposunda malzeme yok";
  };
  f.gonderen.onchange = yukle; f.ad.oninput = bilgi;
  f.dogrudan.onchange = () => { $("#trYerKap").hidden = !f.dogrudan.checked; };
  await yukle();
  $("#trGonder").onclick = async () => {
    const s = bul();
    if (!s) { bildir("Malzemeyi karşı şefliğin depo listesinden seç.", true); return; }
    const m = +f.miktar.value;
    if (!(m > 0)) { bildir("Miktarı yaz.", true); return; }
    if (m > s.stok && !confirm("Karşı depoda " + s.stok + " " + (s.birim || "") + " var, sen " + m + " istiyorsun. Yine de istensin mi? (Gönderirken depolarında olandan fazlası gönderilemez.)")) return;
    const p = { p_gonderen: f.gonderen.value, p_urun_kodu: s.urun_kodu, p_ad: s.ad, p_birim: s.birim || "", p_miktar: m, p_aciklama: f.aciklama.value.trim(), p_kisi: f.kisi.value.trim(), p_dogrudan: f.dogrudan.checked, p_yer: f.dogrudan.checked ? f.yer.value.trim() : null };
    if (p.p_dogrudan && !p.p_yer) { bildir("Doğrudan kullanılacaksa kullanılacağı yeri yaz.", true); return; }
    $("#trGonder").disabled = true;
    const { error } = await sbClient().rpc("transfer_iste", p);
    if (error) { bildir("Gönderilemedi: " + error.message, true); $("#trGonder").disabled = false; return; }
    if (p.p_kisi && (!V.ayarlar || V.ayarlar.transferKisi !== p.p_kisi)) { V.ayarlar = Object.assign({}, V.ayarlar, { transferKisi: p.p_kisi }); try { await kaydet("ayarlar"); } catch (e) {} }
    pencereKapat(); bildir("İstek gönderildi: " + p.p_gonderen); trSekme = "giden"; transferCiz();
  };
}
function transferCevapPencere(x, durum) {
  if (!x) return;
  const gonder = durum === "Gönderildi";
  pencereAc("<h2>" + (gonder ? "✔ Gönderildi olarak işaretle" : "Reddet") + '</h2><div class="not" style="margin-bottom:8px"><b>' + esc(x.talep_eden) + "</b> istiyor: " + esc(x.ad) + " — " + esc(x.istenen) + " " + esc(x.birim || "") + "</div>" +
    '<div class="not" id="trcStok" style="margin-bottom:6px"></div><form id="trc" class="form">' + (gonder ? '<div><label>Gönderilen miktar</label><input name="miktar" type="number" min="0" step="any" value="' + esc(x.istenen) + '"></div>' : "") +
    '<div class="tam"><label>' + (gonder ? "Not (isteğe bağlı)" : "Reddetme sebebi") + '</label><input name="cevap" placeholder="' + (gonder ? "ör. Servis aracıyla gönderildi" : "ör. Depoda yok") + '"></div>' +
    '<div class="tam"><label>İşlemi yapan</label><input name="kisi" value="' + esc((V.ayarlar && V.ayarlar.transferKisi) || "") + '"></div></form>' +
    '<div class="pencere-alt"><button id="trcIptal">Vazgeç</button><button class="' + (gonder ? "ana" : "tehlike") + '" id="trcTamam">' + (gonder ? "Gönderildi" : "Reddet") + "</button></div>");
  $("#trcIptal").onclick = pencereKapat;
  if (gonder) (async () => { try { const { data } = await sbClient().rpc("depo_stok_seflik", { p_seflik: seflikAdi() }); const s = (data || []).find(d => d.ad === x.ad && (d.urun_kodu || "") === (x.urun_kodu || "")); const el = $("#trcStok"); if (el) el.innerHTML = "Senin deponda: <b>" + (s ? s.stok : 0) + " " + esc(x.birim || "") + "</b>" + (s ? "" : " — depoda yok, gönderemezsin."); } catch (e) {} })();
  $("#trcTamam").onclick = async () => {
    const f = $("#trc");
    const { error } = await sbClient().rpc("transfer_cevap", { p_id: x.id, p_durum: durum, p_gonderilen: gonder ? +f.miktar.value : null, p_cevap: f.cevap.value.trim(), p_kisi: f.kisi.value.trim() });
    if (error) { bildir("Kaydedilemedi: " + error.message, true); return; }
    pencereKapat(); bildir(gonder ? "Gönderildi olarak işaretlendi." : "İstek reddedildi."); transferCiz();
  };
}

/* ---------------- GENEL TALEP (ihale listesinde olmayan malzeme) ----------------
   genel_talep tablosu; her kalemde isteğe bağlı KARŞILIK ihale kalemi + miktar → ortak ihale stoğundan düşer (genel_talep_olustur).
   Silinince karşılık miktarı ihaleye geri döner (genel_talep_sil) ve Excel dosyası klasörden silinir. Excel aynı talep şablonuyla (ürün kodu boş). */
let gtSatir = 1;
SAYFALAR.gtalep = function () { ortakSayfa(gtalepCiz); };
async function gtalepCiz() {
  if (gtSekme !== "yeni") return talepGecmisSayfa(gtSekme === "gecmis" ? "genel" : "karsilik");
  $("#icerik").innerHTML = '<div class="ust"><h1>📝 Genel Talep</h1>' + ortakRozet() + "</div>" + talepSekmeleri("genel") +
    '<div class="not" style="margin:-6px 0 10px">İhtiyaç duyulan malzemeyi buradan iste. Talep formu aynı şablonla Excel iner ve <b>' + TALEP_KLASOR + '</b> klasörüne kaydedilir.</div>' +
    '<div class="kutu"><div class="form" style="grid-template-columns:1fr 1fr 2fr;margin-bottom:8px"><div><label>Branş (tüm satırlar)</label><input id="gtBrans" placeholder="ör. BOYA"></div><div><label>Tesis (tüm satırlar)</label><input id="gtTesis" list="dlOrtakTesis" placeholder="ör. FLORYA">' + ortakTesisDatalist() + "</div><div></div></div>" +
    '<div style="overflow:auto"><table class="ptablo" style="width:100%;min-width:980px"><thead><tr><th>Malzemenin cinsi</th><th style="width:80px">Miktar</th><th style="width:80px">Birim</th><th>Açıklama</th><th style="width:110px">Branş</th><th style="width:150px">Tesis</th><th style="width:36px"></th></tr></thead><tbody id="gtT"></tbody></table></div>' +
    '<datalist id="dlGtIhale"></datalist><div class="ust" style="margin-top:8px"><button id="gtEkle" class="kucuk">+ satır ekle</button><span style="flex:1"></span><button class="ana" id="gtOlustur">✓ Talep oluştur + Excel</button></div></div>';
  ortakRozetBagla();
  talepSekmeBagla("genel");
  const satir = () => '<tr><td><input data-g="ad" placeholder="ör. Lekeli isli yüzey boyası 2,5 L"></td><td><input data-g="miktar" type="number" min="0" step="any"></td><td><input data-g="birim" placeholder="ADET"></td><td><input data-g="aciklama"></td>' +
    '<td><input data-g="brans"></td><td><input data-g="tesis" list="dlOrtakTesis"></td><td><button class="kucuk tehlike" data-gtsil>✕</button></td></tr>';
  const ekle = () => { $("#gtT").insertAdjacentHTML("beforeend", satir()); const tr = $("#gtT").lastElementChild; $("[data-gtsil]", tr).onclick = () => tr.remove(); };
  for (let i = 0; i < 3; i++) ekle();
  $("#gtEkle").onclick = ekle;
  $("#gtOlustur").onclick = async () => {
    const genBrans = $("#gtBrans").value.trim(), genTesis = $("#gtTesis").value.trim(), kalemler = [];
    for (const tr of $$("#gtT tr")) {
      const g = k => $('[data-g="' + k + '"]', tr).value.trim(), ad = g("ad"); if (!ad) continue;
      if (!(+g("miktar") > 0)) { bildir(ad + ": miktar yaz.", true); return; }
      const k = { ad, miktar: +g("miktar"), birim: g("birim"), aciklama: g("aciklama"), brans: g("brans") || genBrans, tesis: g("tesis") || genTesis };
      kalemler.push(k);
    }
    if (!kalemler.length) { bildir("En az bir malzeme yaz.", true); return; }
    const kars = kalemler.filter(k => k.karsilik_kodu);
    if (!confirm(kalemler.length + " kalemlik genel talep oluşturulacak." + (kars.length ? "\n\nKarşılık olarak ortak ihale stoğundan düşülecek:\n" + kars.map(k => "• " + k.karsilik_ad + " × " + k.karsilik_miktar).join("\n") : "") + "\n\nDevam?")) return;
    $("#gtOlustur").disabled = true;
    const { data, error } = await sbClient().rpc("genel_talep_olustur", { p_olusturan: seflikAdi(), p_kalemler: kalemler });
    if (error) { bildir("Oluşturulamadı: " + error.message, true); $("#gtOlustur").disabled = false; return; }
    await talepExcel({ genel: true, id: data, tarih: bugun(), seflik: seflikAdi(), kalemler: kalemler.map(k => ({ urun_kodu: "", ad: k.ad, miktar: k.miktar, birim: k.birim, aciklama: k.aciklama, brans: k.brans, tesis: k.tesis })) });
    try { await ihaleStokYukle(); } catch (e) {}
    bildir("Genel talep No " + data + " oluşturuldu" + (kars.length ? ", karşılıklar ihaleden düştü" : "") + ", Excel indi ve klasöre kaydedildi.");
    gtalepCiz();
  };
}
async function gtalepGecmis() {
  try {
    const { data, error } = await sbClient().from("genel_talep").select("*").order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error(error.message);
    const l = data || [];
    pencereAc("<h2>📜 Genel talepler (" + l.length + ')</h2><div class="not" style="margin-bottom:8px">Sil → karşılık miktarları ihaleye geri döner, Excel dosyası klasörden silinir.</div>' + (l.length ? '<div style="max-height:58vh;overflow:auto">' + l.map(t => {
      const kal = t.kalemler || [];
      return '<div class="kutu" style="margin-bottom:8px"><div class="ust" style="margin:0 0 6px"><b>Genel No ' + t.id + "</b> · " + esc(t.seflik) + " · " + esc(goster(t.tarih)) + ' <span class="not">(' + kal.length + " kalem)</span><span style=\"margin-left:auto\"></span>" +
        '<button class="kucuk" data-gtx="' + t.id + '">📄 Excel</button>' + (t.seflik === seflikAdi() ? ' <button class="kucuk tehlike" data-gts="' + t.id + '">🗑 Sil</button>' : ' <span class="not">başka şefliğin talebi</span>') + "</div>" +
        '<div class="not">' + kal.map(k => esc(k.ad) + " ×" + k.miktar + (k.karsilik_kodu ? " <i>(karşılık: " + esc(k.karsilik_ad) + " ×" + k.karsilik_miktar + ")</i>" : "")).join(", ") + "</div></div>";
    }).join("") + "</div>" : '<div class="not">Henüz genel talep yok.</div>') + '<div class="pencere-alt"><button id="gtgKapat">Kapat</button></div>');
    $("#gtgKapat").onclick = pencereKapat;
    $$("#pencereKutu [data-gtx]").forEach(b => b.onclick = () => { const t = l.find(x => x.id == b.dataset.gtx); talepExcel({ genel: true, id: t.id, tarih: t.tarih, seflik: t.seflik, kalemler: (t.kalemler || []).map(k => ({ urun_kodu: "", ad: k.ad, miktar: k.miktar, birim: k.birim, aciklama: k.aciklama, brans: k.brans, tesis: k.tesis })) }); });
    $$("#pencereKutu [data-gts]").forEach(b => b.onclick = async () => {
      const t = l.find(x => x.id == b.dataset.gts);
      if (!confirm("Genel talep No " + t.id + " silinsin mi?\n\nKarşılık miktarları ihaleye geri döner, Excel dosyası klasörden KALICI olarak silinir.")) return;
      const { error: e2 } = await sbClient().rpc("genel_talep_sil", { p_id: t.id });
      if (e2) { bildir("Silinemedi: " + e2.message, true); return; }
      await talepDosyaSil({ genel: true, id: t.id, tarih: t.tarih });
      try { await ihaleStokYukle(); } catch (e) {}
      bildir("Genel talep No " + t.id + " silindi."); gtalepGecmis();
    });
  } catch (e) { bildir("Liste alınamadı: " + e.message, true); }
}
/* ---------------- TALEP GEÇMİŞİ / KARŞILIK RAPORU (sayfa içi sekmeler, tarih filtresi, PDF) — 2026-11-29e ----------------
   İhale/Talep: [Yeni talep | Talep geçmişi]; Genel Talep: [Yeni genel talep | Genel talepler | Karşılık düşümleri].
   PDF: tarayıcının yazdır penceresi (A4 yatay) → "PDF olarak kaydet". */
let ihaleSekme = "yeni", gtSekme = "yeni";
function tgGunOnce(n) { const d = new Date(); d.setDate(d.getDate() - n); return tarihMetin(d); }
const TG_FILTRE = { ihale: { bas: tgGunOnce(30), bit: bugun(), kim: "ben", ara: "" }, genel: { bas: tgGunOnce(30), bit: bugun(), kim: "ben", ara: "" }, karsilik: { bas: tgGunOnce(30), bit: bugun(), kim: "ben", ara: "" } };
function talepSekmeleri(sayfa) {
  const l = sayfa === "ihale" ? [["yeni", "🛒 Yeni talep"], ["gecmis", "📜 Talep geçmişi"]] : [["yeni", "📝 Yeni genel talep"], ["gecmis", "📜 Genel talepler"]];
  const secili = sayfa === "ihale" ? ihaleSekme : gtSekme;
  return '<div class="sekmeler" style="margin:0 0 12px">' + l.map(s => '<button data-tsk="' + sayfa + ":" + s[0] + '"' + (s[0] === secili ? ' class="secili"' : "") + ">" + s[1] + "</button>").join("") + "</div>";
}
function talepSekmeBagla() {
  $$("[data-tsk]").forEach(b => b.onclick = () => {
    const [sayfa, s] = b.dataset.tsk.split(":");
    if (sayfa === "ihale") { ihaleSekme = s; ihaleCiz(); } else { gtSekme = s; gtalepCiz(); }
  });
}
// Eski açılır pencere çağrıları artık sayfa içi sekmeyi açar (talep sil/düzelt sonrası da buraya döner)
window.talepGecmis = function () { ihaleSekme = "gecmis"; if (location.hash !== "#ihale") location.hash = "#ihale"; else ihaleCiz(); };
window.gtalepGecmis = function () { gtSekme = "gecmis"; if (location.hash !== "#gtalep") location.hash = "#gtalep"; else gtalepCiz(); };

const TG_TH = "padding:7px 8px;text-align:left;background:#eef3f9;color:#1F4E78;font-size:12px;border-bottom:2px solid #cfdcec;white-space:nowrap";
const TG_TD = "padding:6px 8px;border-bottom:1px solid #e6ebf1;font-size:13px;vertical-align:top";
async function talepGecmisSayfa(tur) {
  const f = TG_FILTRE[tur], sayfa = tur === "ihale" ? "ihale" : "genel";
  const baslik = tur === "ihale" ? "İhale / Talep" : "📝 Genel Talep";
  $("#icerik").innerHTML = '<div class="ust"><h1>' + baslik + "</h1>" + ortakRozet() + "</div>" + talepSekmeleri(sayfa) +
    '<div class="kutu" style="padding:12px 14px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">' +
    '<div><label class="not">Başlangıç</label><br><input type="date" id="tgBas" value="' + f.bas + '"></div>' +
    '<div><label class="not">Bitiş</label><br><input type="date" id="tgBit" value="' + f.bit + '"></div>' +
    '<div><label class="not">Şeflik</label><br><select id="tgKim"><option value="ben">' + esc(seflikAdi()) + '</option><option value="hepsi"' + (f.kim === "hepsi" ? " selected" : "") + ">Tüm şeflikler</option></select></div>" +
    '<div style="flex:1;min-width:200px"><label class="not">Ara (malzeme, kod, tesis, talep no)</label><br><input id="tgAra" style="width:100%" value="' + esc(f.ara) + '" placeholder="ör. boya, 1110314, FLORYA"></div>' +
    '<div style="display:flex;gap:6px"><button data-tgk="ay" class="kucuk">Bu ay</button><button data-tgk="30" class="kucuk">Son 30 gün</button><button data-tgk="yil" class="kucuk">Bu yıl</button></div>' +
    '<button class="ana" id="tgUygula">🔎 Listele</button><button id="tgPdf">📄 PDF al</button></div></div>' +
    '<div id="tgOzet"></div><div id="tgListe"><div class="kutu">Yükleniyor…</div></div>';
  ortakRozetBagla(); talepSekmeBagla();
  const oku = () => { f.bas = $("#tgBas").value || f.bas; f.bit = $("#tgBit").value || f.bit; f.kim = $("#tgKim").value; f.ara = $("#tgAra").value.trim(); if ($("#tgDurum")) f.durum = $("#tgDurum").value; };
  if ($("#tgDurum")) $("#tgDurum").onchange = () => { oku(); talepGecmisSayfa(tur); };
  $("#tgUygula").onclick = () => { oku(); talepGecmisSayfa(tur); };
  $("#tgAra").onkeydown = e => { if (e.key === "Enter") { oku(); talepGecmisSayfa(tur); } };
  $$("[data-tgk]").forEach(b => b.onclick = () => { const k = b.dataset.tgk, y = bugun().slice(0, 4); f.bas = k === "ay" ? bugun().slice(0, 8) + "01" : k === "yil" ? y + "-01-01" : tgGunOnce(30); f.bit = bugun(); oku(); f.bas = k === "ay" ? bugun().slice(0, 8) + "01" : k === "yil" ? y + "-01-01" : tgGunOnce(30); f.bit = bugun(); talepGecmisSayfa(tur); });
  let l = [];
  try {
    let q = sbClient().from(tur === "ihale" ? "talep" : "genel_talep").select("*").gte("tarih", f.bas).lte("tarih", f.bit).order("tarih", { ascending: false }).order("id", { ascending: false }).limit(1000);
    if (f.kim === "ben") q = q.eq("seflik", seflikAdi());
    const { data, error } = await q; if (error) throw new Error(error.message); l = data || [];
  } catch (e) { $("#tgListe").innerHTML = '<div class="kutu eksi">Liste alınamadı: ' + esc(e.message) + "</div>"; return; }
  const a = trKucuk(f.ara);
  const uyar = (t, k) => !a || trKucuk([t.id, k.urun_kodu, k.ad, k.tesis, k.brans, k.aciklama, k.karsilik_kodu, k.karsilik_ad].join(" ")).includes(a);
  const aralik = goster(f.bas) + " – " + goster(f.bit) + (f.kim === "ben" ? " · " + seflikAdi() : " · tüm şeflikler") + (f.ara ? " · arama: " + f.ara : "");
  if (tur === "karsilik") return tgKarsilikCiz(l, uyar, aralik);
  const talepler = l.map(t => Object.assign({}, t, { kal: (t.kalemler || []).filter(k => uyar(t, k)) })).filter(t => t.kal.length);
  const kalemSay = talepler.reduce((s, t) => s + t.kal.length, 0), karsSay = talepler.reduce((s, t) => s + t.kal.filter(k => k.karsilik_kodu).length, 0);
  const kart = (r, b, d) => '<div class="kutu" style="flex:1;min-width:150px;margin:0;border-top:4px solid ' + r + '"><div class="not">' + b + '</div><div style="font-size:24px;font-weight:800;color:' + r + '">' + d + "</div></div>";
  $("#tgOzet").innerHTML = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:0 0 12px">' + kart("#1F4E78", "Talep", talepler.length) + kart("#0a6fbf", "Kalem", kalemSay) +
    '<div class="kutu" style="flex:2;min-width:220px;margin:0;display:flex;align-items:center"><div class="not">Aralık: <b>' + esc(aralik) + "</b></div></div></div>";
  const tablo = t => {
    const g = tur === "genel";
    return '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + TG_TH + ';width:40px">S.N</th>' + (g ? "" : '<th style="' + TG_TH + ';width:90px">Ürün kodu</th>') + '<th style="' + TG_TH + '">Malzemenin cinsi</th><th style="' + TG_TH + ';width:80px">Miktar</th><th style="' + TG_TH + ';width:70px">Birim</th><th style="' + TG_TH + '">Açıklama</th><th style="' + TG_TH + ';width:90px">Branş</th><th style="' + TG_TH + ';width:120px">Tesis</th>' +
      "</tr></thead><tbody>" +
      t.kal.map((k, i) => '<tr><td style="' + TG_TD + '">' + (i + 1) + "</td>" + (g ? "" : '<td style="' + TG_TD + '" class="not">' + esc(k.urun_kodu || "") + "</td>") + '<td style="' + TG_TD + ';font-weight:600">' + esc(k.ad) + '</td><td style="' + TG_TD + '">' + esc(k.miktar) + '</td><td style="' + TG_TD + '">' + esc(k.birim || "") +
        '</td><td style="' + TG_TD + '" class="not">' + esc(k.aciklama || "") + '</td><td style="' + TG_TD + '">' + esc(k.brans || "") + '</td><td style="' + TG_TD + '">' + esc(k.tesis || "") + "</td>" +
        "</tr>").join("") + "</tbody></table>";
  };
  $("#tgListe").innerHTML = talepler.length ? talepler.map(t => '<div class="kutu" style="padding:0;overflow:hidden;margin-bottom:12px">' +
    '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 14px;background:#f6f9fc;border-bottom:1px solid #e3e9f0">' +
    '<span style="font-size:16px;font-weight:800;color:#1F4E78">' + (tur === "genel" ? "Genel Talep No " : "Talep No ") + t.id + "</span>" +
    '<span class="dpill">' + esc(goster(t.tarih)) + '</span><span class="dpill" style="background:#e8f0fb;color:#1F4E78;border-color:#cfe0f5">' + esc(t.seflik) + '</span><span class="not">' + (t.kalemler || []).length + " kalem</span>" +
    '<span style="flex:1"></span><button class="kucuk" data-tgx="' + t.id + '">📊 Excel</button><button class="kucuk" data-tgp="' + t.id + '">📄 PDF</button>' +
    (t.seflik === seflikAdi() ? (tur === "ihale" ? '<button class="kucuk" data-tgd="' + t.id + '">✏ Düzelt</button>' : "") + '<button class="kucuk tehlike" data-tgs="' + t.id + '">🗑 Sil</button>' : "") + "</div>" + tablo(t) + "</div>").join("")
    : '<div class="kutu not">Bu aralıkta talep bulunamadı. Tarihleri genişletip tekrar <b>Listele</b>.</div>';
  const bul = id => l.find(x => x.id == id), excelVeri = t => ({ genel: tur === "genel", id: t.id, tarih: t.tarih, seflik: t.seflik, kalemler: (t.kalemler || []).map(k => ({ urun_kodu: tur === "genel" ? "" : k.urun_kodu, ad: k.ad, miktar: k.miktar, birim: k.birim, aciklama: k.aciklama, brans: k.brans, tesis: k.tesis })) });
  $$("#tgListe [data-tgx]").forEach(b => b.onclick = () => talepExcel(excelVeri(bul(b.dataset.tgx))));
  $$("#tgListe [data-tgp]").forEach(b => b.onclick = () => talepFormPdf(excelVeri(bul(b.dataset.tgp)), null));
  $$("#tgListe [data-tgd]").forEach(b => b.onclick = () => talepDuzeltPencere(bul(b.dataset.tgd)));
  $$("#tgListe [data-tgf]").forEach(b => b.onclick = () => gtKarsilikEditor(bul(b.dataset.tgf), b.closest(".kutu"), () => talepGecmisSayfa(tur)));
  $$("#tgListe [data-tgs]").forEach(b => b.onclick = async () => {
    const t = bul(b.dataset.tgs);
    if (tur === "ihale") return talepSil(t);
    if (!confirm("Genel talep No " + t.id + " silinsin mi?\n\nExcel dosyası klasörden KALICI olarak silinir.")) return;
    const { error } = await sbClient().rpc("genel_talep_sil", { p_id: t.id });
    if (error) { bildir("Silinemedi: " + error.message, true); return; }
    await talepDosyaSil({ genel: true, id: t.id, tarih: t.tarih }); try { await ihaleStokYukle(); } catch (e) {}
    bildir("Genel talep No " + t.id + " silindi."); talepGecmisSayfa(tur);
  });
  $("#tgPdf").onclick = () => {
    const satir = talepler.map(t => '<div class="blok"><div class="bb"><b>' + (tur === "genel" ? "Genel Talep No " : "Talep No ") + t.id + "</b> · " + esc(goster(t.tarih)) + " · " + esc(t.seflik) + "</div>" + tablo(t).replace(/ class="not"/g, "") + "</div>").join("");
    tgPdfYazdir((tur === "genel" ? "GENEL TALEPLER" : "TALEP GEÇMİŞİ") + " " + goster(f.bas) + " - " + goster(f.bit), (tur === "genel" ? "GENEL TALEP LİSTESİ" : "İHALE TALEP LİSTESİ"), aralik + " · " + talepler.length + " talep, " + kalemSay + " kalem", satir || "<p>Kayıt yok.</p>");
  };
}
/* ---- Genel talep: Plantuma yazılan karşılık ihale kalemleri (sonradan girilir; fatura bilgisi tutulmaz). FİYAT TUTULMAZ (Fatih: ihale dosyası değişecek). ---- */
function tl(n) { return (+n || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺"; }
function gtKarsiliklar(t) {
  const l = (t.karsiliklar || []).map(k => ({ urun_kodu: k.urun_kodu, ad: k.ad, birim: k.birim || "", miktar: +k.miktar || 0 }));
  (t.kalemler || []).forEach(k => { if (k.karsilik_kodu) l.push({ urun_kodu: k.karsilik_kodu, ad: k.karsilik_ad, birim: k.karsilik_birim || "", miktar: +k.karsilik_miktar || 0, eski: true }); });
  return l;
}
function gtFaturaBilgi(t) {
  return ""; // fatura bilgisi gösterilmez (Fatih istedi)
}
function gtKarsilikBlok(t, pdf) {
  const l = gtKarsiliklar(t), bilgi = gtFaturaBilgi(t);
  if (!l.length) return '<div style="padding:10px 14px;background:#fff8ec;border-top:1px solid #f0dfbf;color:#8a5200"><b>🟠 Karşılık bekliyor</b> — Plantuma yazılan karşılık ihale kalemleri henüz girilmedi.' + (bilgi ? "<div style=\"margin-top:4px\">" + bilgi + "</div>" : "") + "</div>";
  const th = pdf ? "border:1px solid #999;padding:4px;background:#ffe9c7" : TG_TH + ";background:#fff4e2;color:#8a5200", td = pdf ? "border:1px solid #999;padding:4px" : TG_TD + ";background:#fffaf0";
  return '<div style="border-top:2px solid #f0dfbf"><div style="padding:8px 14px;background:#fff8ec;color:#8a5200;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><b>🟢 Karşılık olarak ihaleden düşülenler</b><span style="font-size:12px">' + bilgi + "</span></div>" +
    '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + th + ';width:110px">Kod</th><th style="' + th + '">İhale kalemi</th><th style="' + th + ';width:140px">Düşülen miktar</th></tr></thead><tbody>' +
    l.map(k => '<tr><td style="' + td + '">' + esc(k.urun_kodu) + '</td><td style="' + td + ';font-weight:600">' + esc(k.ad) + '</td><td style="' + td + ';font-weight:700;color:#8a5200">' + k.miktar + " " + esc(k.birim) + "</td></tr>").join("") + "</tbody></table></div>";
}
async function gtKarsilikEditor(t, kart, yenile) {
  if (!kart) return;
  const eski = kart.querySelector(".gtEdit"); if (eski) { eski.remove(); return; }
  try { if (!ihaleStok.length) await ihaleStokYukle(); } catch (e) {}
  const satirlar = gtKarsiliklar(t).filter(k => !k.eski);
  const kap = document.createElement("div"); kap.className = "gtEdit";
  kap.style.cssText = "border-top:3px solid #1F4E78;background:#f8fbff;padding:12px 14px";
  kap.innerHTML = '<div style="font-weight:800;color:#1F4E78;margin-bottom:4px">🔁 Plantuma yazılan karşılık ihale kalemleri — Genel Talep No ' + t.id + "</div>" +
    '<div class="not" style="margin-bottom:8px">Talep edilen: ' + esc((t.kalemler || []).map(k => k.ad + " ×" + k.miktar + " " + (k.birim || "")).join(", ")) + "</div>" +
    '<datalist id="dlGeIhale">' + ihaleStok.map(s => '<option value="' + esc(s.urun_kodu + " · " + s.ad) + '">kalan ' + s.kalan + " " + esc(s.birim || "") + "</option>").join("") + "</datalist>" +
    '<table style="width:100%;border-collapse:collapse;background:#fff"><thead><tr><th style="' + TG_TH + '">Karşılık ihale kalemi (kod ya da ad yaz, listeden seç)</th><th style="' + TG_TH + ';width:140px">Düşülecek miktar</th><th style="' + TG_TH + ';width:40px"></th></tr></thead><tbody class="geT"></tbody>' +
    '<tfoot><tr><td colspan="3" style="' + TG_TD + '"><button class="kucuk geEkle">+ kalem ekle</button></td></tr></tfoot></table>' +
    '<div class="not" style="margin-top:6px">Plantuma yazdığın karşılık ihale kalemlerini ve miktarlarını gir. Kaydedince eski karşılıklar ihaleye geri döner, yenileri düşer.</div>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button class="geIptal">Vazgeç</button>' + (satirlar.length ? '<button class="tehlike geTemizle">Karşılıkları kaldır</button>' : "") + '<button class="ana geKaydet">💾 Kaydet</button></div>';
  kart.appendChild(kap);
  const tbody = kap.querySelector(".geT");
  const bul = v => { const kod = String(v || "").split(" · ")[0].trim(); return ihaleStok.find(s => s.urun_kodu === kod || s.ad === v); };
  const ekle = k => {
    const tr = document.createElement("tr");
    tr.innerHTML = '<td style="' + TG_TD + '"><input data-k="ad" list="dlGeIhale" style="width:100%" value="' + esc(k ? k.urun_kodu + " · " + k.ad : "") + '"><div class="not geKalan"></div></td><td style="' + TG_TD + '"><input data-k="m" type="number" min="0" step="any" style="width:100%" value="' + (k ? k.miktar : "") + '"></td><td style="' + TG_TD + '"><button class="kucuk tehlike">✕</button></td>';
    tbody.appendChild(tr);
    const ad = tr.querySelector("[data-k=ad]");
    const bilgi = () => { const s = bul(ad.value); tr.querySelector(".geKalan").textContent = s ? "ihalede kalan " + s.kalan + " " + (s.birim || "") : (ad.value ? "listeden seç" : ""); };
    ad.oninput = bilgi; tr.querySelector("button").onclick = () => tr.remove(); bilgi();
  };
  (satirlar.length ? satirlar : [null]).forEach(ekle);
  kap.querySelector(".geEkle").onclick = () => ekle(null);
  kap.querySelector(".geIptal").onclick = () => kap.remove();
  const kaydet = async liste => {
    const g = n => kap.querySelector("[data-ge=" + n + "]").value.trim();
    const { error } = await sbClient().rpc("genel_talep_karsilik", { p_id: t.id, p_fatura_no: null, p_fatura_tarihi: null, p_fatura_tutari: null, p_minerva_no: null,p_karsiliklar: liste });
    if (error) { bildir("Kaydedilemedi: " + error.message, true); return; }
    try { await ihaleStokYukle(); } catch (e) {}
    bildir(liste.length ? "Karşılık kalemleri kaydedildi, ihaleden düştü." : "Karşılıklar kaldırıldı, ihaleye geri döndü."); yenile();
  };
  const tk = kap.querySelector(".geTemizle");
  if (tk) tk.onclick = () => { if (confirm("Bu talebin karşılık kalemleri kaldırılsın mı? Miktarlar ihaleye geri döner.")) kaydet([]); };
  kap.querySelector(".geKaydet").onclick = () => {
    const liste = [];
    for (const tr of tbody.querySelectorAll("tr")) {
      const v = tr.querySelector("[data-k=ad]").value.trim(); if (!v) continue;
      const s = bul(v); if (!s) { bildir(v + ": ihale listesinde yok, listeden seç.", true); return; }
      const m = +tr.querySelector("[data-k=m]").value; if (!(m > 0)) { bildir(s.ad + ": miktar yaz.", true); return; }
      liste.push({ urun_kodu: s.urun_kodu, ad: s.ad, birim: s.birim || "", miktar: m });
    }
    if (!liste.length) { bildir("En az bir karşılık kalemi gir (ya da Karşılıkları kaldır).", true); return; }
    if (!confirm("Karşılık olarak ihaleden düşülecek:\n" + liste.map(k => "• " + k.ad + " × " + k.miktar + " " + k.birim).join("\n") + "\n\nKaydedilsin mi?")) return;
    kaydet(liste);
  };
}
function tgKarsilikCiz(l, uyar, aralik) {
  const satirlar = [];
  l.forEach(t => { const kal = t.kalemler || [], ks = gtKarsiliklar(t); if (!kal.some(k => uyar(t, k)) && !ks.some(k => uyar(t, { ad: k.ad, urun_kodu: k.urun_kodu }))) return; ks.forEach(k => satirlar.push({ t, k, alinan: kal.map(x => x.ad + " ×" + x.miktar).join(", ") })); });
  const top = {}; satirlar.forEach(({ k }) => { const x = top[k.urun_kodu] = top[k.urun_kodu] || { kod: k.urun_kodu, ad: k.ad, birim: k.birim, m: 0, n: 0 }; x.m += k.miktar; x.n++; });
  const toplar = Object.values(top).sort((a, b) => b.m - a.m);
  const ana = '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + TG_TH + ';width:90px">Talep tarihi</th><th style="' + TG_TH + ';width:70px">Genel No</th><th style="' + TG_TH + '">Alınan malzeme</th>' +
    '<th style="' + TG_TH + ';background:#fff4e2;color:#8a5200">Karşılık ihale kalemi</th><th style="' + TG_TH + ';background:#fff4e2;color:#8a5200;width:90px">Kod</th><th style="' + TG_TH + ';background:#fff4e2;color:#8a5200;width:110px">Düşülen</th><th style="' + TG_TH + ';width:150px">Şeflik</th></tr></thead><tbody>' +
    satirlar.map(({ t, k, alinan }) => '<tr><td style="' + TG_TD + '">' + esc(goster(t.tarih)) + '</td><td style="' + TG_TD + '">' + t.id + '</td><td style="' + TG_TD + '" class="not">' + esc(alinan) +
      '</td><td style="' + TG_TD + ';background:#fffaf0;font-weight:600">' + esc(k.ad) + '</td><td style="' + TG_TD + ';background:#fffaf0">' + esc(k.urun_kodu) + '</td><td style="' + TG_TD + ';background:#fffaf0;font-weight:700;color:#8a5200">' + k.miktar + " " + esc(k.birim) + '</td><td style="' + TG_TD + '">' + esc(t.seflik) + "</td></tr>").join("") + "</tbody></table>";
  const ozet = '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="' + TG_TH + ';width:90px">Kod</th><th style="' + TG_TH + '">İhale kalemi</th><th style="' + TG_TH + ';width:90px">Kaç kez</th><th style="' + TG_TH + ';width:160px">Toplam düşülen</th></tr></thead><tbody>' +
    toplar.map(x => '<tr><td style="' + TG_TD + '">' + esc(x.kod) + '</td><td style="' + TG_TD + ';font-weight:600">' + esc(x.ad) + '</td><td style="' + TG_TD + '">' + x.n + '</td><td style="' + TG_TD + ';font-weight:800;color:#8a5200">' + x.m + " " + esc(x.birim) + "</td></tr>").join("") + "</tbody></table>";
  const kart = (r, b, d) => '<div class="kutu" style="flex:1;min-width:150px;margin:0;border-top:4px solid ' + r + '"><div class="not">' + b + '</div><div style="font-size:24px;font-weight:800;color:' + r + '">' + d + "</div></div>";
  $("#tgOzet").innerHTML = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:0 0 12px">' + kart("#b26a00", "Karşılık satırı", satirlar.length) + kart("#1F4E78", "Farklı ihale kalemi", toplar.length) +
    '<div class="kutu" style="flex:2;min-width:220px;margin:0;display:flex;align-items:center"><div class="not">Aralık (talep tarihi): <b>' + esc(aralik) + "</b></div></div></div>";
  $("#tgListe").innerHTML = satirlar.length ? '<div class="kutu" style="padding:0;overflow:hidden;margin-bottom:12px"><div style="padding:10px 14px;background:#fff8ec;border-bottom:1px solid #f0dfbf;font-weight:800;color:#8a5200">🔁 Alınan malzemeye karşılık ihaleden düşülenler</div>' + ana + "</div>" +
    '<div class="kutu" style="padding:0;overflow:hidden"><div style="padding:10px 14px;background:#f6f9fc;border-bottom:1px solid #e3e9f0;font-weight:800;color:#1F4E78">Σ İhale kalemi bazında toplam</div>' + ozet + "</div>"
    : '<div class="kutu not">Bu aralıkta karşılık düşümü yok. Karşılıklar, <b>📜 Genel talepler</b> sekmesinde "🔁 Plantum karşılığı gir" ile girilir.</div>';
  const f = TG_FILTRE.karsilik;
  $("#tgPdf").onclick = () => tgPdfYazdir("KARSILIK DUSUMLERI " + goster(f.bas) + " - " + goster(f.bit), "İHALE KALEMİNDEN KARŞILIK DÜŞÜM LİSTESİ", aralik + " · " + satirlar.length + " satır",
    satirlar.length ? '<div class="blok">' + ana.replace(/ class="not"/g, "") + '</div><div class="blok"><div class="bb"><b>İhale kalemi bazında toplam</b></div>' + ozet + "</div>" : "<p>Kayıt yok.</p>");
}// Tek talebin PDF'i (talep formu görünümünde; genel talepte karşılıklar ayrı tabloda)
function talepFormPdf(t, genelKayit) {
  const th = "border:1px solid #000;background:#ccffcc;padding:4px;font-size:10pt;text-align:center", td = "border:1px solid #000;padding:4px;font-size:10pt;text-align:center;vertical-align:middle";
  let h = '<div style="text-align:center;font-size:13pt">T.C<br>İSTANBUL BÜYÜKŞEHİR BELEDİYE BAŞKANLIĞI<br><span style="font-size:11pt">Destek Hizmetleri Dairesi Başkanlığı İşletmeler Şube Müdürlüğü</span></div>' +
    '<div style="margin:14px 0 10px;font-size:10pt">BİRİM ADI &nbsp;&nbsp;&nbsp;: İşletmeler Müdürlüğü - ' + esc(t.seflik) + "<br>TALEP TARİHİ : " + esc(goster(t.tarih)) + "<br>" + (t.genel ? "GENEL TALEP NO" : "TALEP NO") + " &nbsp;&nbsp;: " + t.id + "</div>" +
    '<table style="width:100%;border-collapse:collapse"><thead><tr>' + ["S.N", "ÜRÜN KODU", "MALZEMENİN CİNSİ", "MİKTAR", "BİRİM", "AÇIKLAMA", "BRANŞ", "TESİS"].map(x => '<th style="' + th + '">' + x + "</th>").join("") + "</tr></thead><tbody>" +
    t.kalemler.map((k, i) => "<tr>" + [i + 1, k.urun_kodu || "", k.ad, k.miktar, k.birim || "", k.aciklama || "", k.brans || "", k.tesis || ""].map((v, j) => '<td style="' + td + (j === 2 || j === 5 ? ";text-align:left" : "") + '">' + esc(v) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  const kars = genelKayit ? gtKarsiliklar(genelKayit) : [];
  if (kars.length) h += '<div style="margin:12px 0 6px;font-weight:bold;font-size:10pt">Karşılık olarak ihaleden düşülen kalemler (kurum içi kayıt)</div><table style="width:100%;border-collapse:collapse"><thead><tr>' +
    ["Kod", "İhale kalemi", "Düşülen"].map(x => '<th style="' + th + ';background:#ffe9c7">' + x + "</th>").join("") + "</tr></thead><tbody>" +
    kars.map(k => "<tr>" + [k.urun_kodu, k.ad, k.miktar + " " + (k.birim || "")].map((v, j) => '<td style="' + td + (j === 1 ? ";text-align:left" : "") + '">' + esc(v) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  tgYazdir((t.genel ? "GENEL TALEP No " : "TALEP No ") + t.id + " - " + goster(t.tarih), h, true);
}
function tgPdfYazdir(dosya, baslik, alt, govde) {
  const h = '<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1F4E78;padding-bottom:6px;margin-bottom:10px"><div><div style="font-size:9pt;color:#555">İSTANBUL BÜYÜKŞEHİR BELEDİYESİ · İşletmeler Şube Müdürlüğü</div><div style="font-size:15pt;font-weight:bold;color:#1F4E78">' + esc(baslik) + "</div>" +
    '<div style="font-size:9pt;color:#555">' + esc(alt) + '</div></div><div style="font-size:9pt;color:#555">Rapor tarihi: ' + goster(bugun()) + "</div></div>" + govde;
  tgYazdir(dosya, h, false);
}
/* Kaydetmeden önce formu A4 olarak göster (2026-12-26, Fatih: "kaydet ve yazdır demeden doldurduğu forma göz atmalıyım").
   Yazı penceresi arkada açık kalır; "Düzelt" oraya döner. kaydetF(yaz) ancak bu ekrandaki düğmeyle çağrılır. */
/* Dolu Excel'in ilk sayfasını A4 görünümünde HTML'e çevirir (sadece göz atmak için; asıl dosya yine Excel) */
async function xlSayfaHtml(blob) {
  const zip = await JSZip.loadAsync(blob), oku = async y => { const f = zip.file(y); return f ? new DOMParser().parseFromString(await f.async("string"), "text/xml") : null; };
  const tum = (n, ad) => n ? Array.from(n.getElementsByTagNameNS("*", ad)) : [], ilk = (n, ad) => tum(n, ad)[0], oz = (n, ad) => n ? n.getAttribute(ad) : null;
  const sutunNo = s => [...s].reduce((t, c) => t * 26 + c.charCodeAt(0) - 64, 0), coz = r => { const m = /([A-Z]+)(\d+)/.exec(r); return [sutunNo(m[1]), +m[2]]; };
  const alan = r => { const [a, b] = r.replace(/\$/g, "").split(":"), x = coz(a), y = coz(b || a); return { c1: x[0], r1: x[1], c2: y[0], r2: y[1] }; };
  const yaprak = await oku("xl/worksheets/sheet1.xml"), stil = await oku("xl/styles.xml"), tema = await oku("xl/theme/theme1.xml"), ortak = await oku("xl/sharedStrings.xml");
  const yazilar = tum(ortak, "si").map(x => tum(x, "t").map(t => t.textContent).join(""));
  const temaRenk = tema ? Array.from(ilk(tema, "clrScheme").children).map(x => oz(x.children[0], "lastClr") || oz(x.children[0], "val")) : [];
  [[0, 1], [2, 3]].forEach(([a, b]) => { [temaRenk[a], temaRenk[b]] = [temaRenk[b], temaRenk[a]]; });
  const renk = n => {
    if (!n) return "";
    let h = oz(n, "rgb") ? oz(n, "rgb").slice(-6) : oz(n, "theme") != null ? temaRenk[+oz(n, "theme")] : ""; if (!h) return "";
    const t = +oz(n, "tint") || 0;
    return "#" + [0, 2, 4].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t).toString(16).padStart(2, "0"); }).join("");
  };
  const cocuk = ad => { const k = ilk(stil, ad); return k ? Array.from(k.children) : []; };
  const fontlar = cocuk("fonts").map(f => { const var_ = ad => { const x = ilk(f, ad); return x && oz(x, "val") !== "0"; }; return "font-family:'" + (oz(ilk(f, "name"), "val") || "Calibri") + "',Arial;font-size:" + (oz(ilk(f, "sz"), "val") || 11) + "pt;" + (var_("b") ? "font-weight:bold;" : "") + (var_("i") ? "font-style:italic;" : "") + (var_("u") ? "text-decoration:underline;" : "") + (renk(ilk(f, "color")) ? "color:" + renk(ilk(f, "color")) + ";" : ""); });
  const dolgular = cocuk("fills").map(f => oz(ilk(f, "patternFill"), "patternType") === "solid" ? "background:" + renk(ilk(f, "fgColor")) + ";" : "");
  const kalin = { hair: "1px dotted", dotted: "1px dotted", dashed: "1px dashed", medium: "2px solid", thick: "3px solid", double: "3px double" };
  const kenarlar = cocuk("borders").map(b => { const k = {}; ["left", "right", "top", "bottom"].forEach(y => { const e = ilk(b, y), s = oz(e, "style"); if (s && s !== "none") k[y] = (kalin[s] || "1px solid") + " " + (renk(ilk(e, "color")) || "#000"); }); return k; });
  const bicim = cocuk("cellXfs").map(x => ({ f: fontlar[+oz(x, "fontId")] || "", d: dolgular[+oz(x, "fillId")] || "", k: kenarlar[+oz(x, "borderId")] || {}, h: ilk(x, "alignment") }));
  const sbf = ilk(yaprak, "sheetFormatPr"), px = g => Math.trunc(g * 7 + 5), genel = +oz(sbf, "defaultColWidth") || 9.14, gen = {}, boy = {}, hucre = {};
  tum(yaprak, "col").forEach(c => { for (let i = +oz(c, "min"); i <= Math.min(+oz(c, "max"), 60); i++) gen[i] = oz(c, "hidden") === "1" ? 0 : px(+oz(c, "width")); });
  tum(yaprak, "row").forEach(r => { if (oz(r, "ht")) boy[+oz(r, "r")] = oz(r, "hidden") === "1" ? 0 : +oz(r, "ht") * 4 / 3; });
  const G = c => gen[c] == null ? px(genel) : gen[c], Y = r => boy[r] == null ? (+oz(sbf, "defaultRowHeight") || 15) * 4 / 3 : boy[r];
  const sifir = oz(ilk(yaprak, "sheetView"), "showZeros") !== "0";
  let son = { c1: 1, r1: 1, c2: 1, r2: 1 };
  tum(yaprak, "c").forEach(c => {
    const ref = oz(c, "r"), v = ilk(c, "v"), t = oz(c, "t"), [k, r] = coz(ref);
    let m = t === "inlineStr" ? tum(c, "t").map(x => x.textContent).join("") : v ? (t === "s" ? yazilar[+v.textContent] : v.textContent) : "";
    if (!sifir && m === "0") m = "";
    hucre[k + "," + r] = { m, sayi: !t || t === "n", b: bicim[+oz(c, "s") || 0] || { f: "", d: "", k: {} } };
    son.c2 = Math.max(son.c2, k); son.r2 = Math.max(son.r2, r);
  });
  const boyut = oz(ilk(yaprak, "dimension"), "ref"); if (boyut && boyut.includes(":")) son = alan(boyut);
  const birlesik = {}, atla = {};
  tum(yaprak, "mergeCell").forEach(x => { const a = alan(oz(x, "ref")); birlesik[a.c1 + "," + a.r1] = a; for (let r = a.r1; r <= a.r2; r++) for (let c = a.c1; c <= a.c2; c++) if (r !== a.r1 || c !== a.c1) atla[c + "," + r] = 1; });
  const top = (f, a, b) => { let t = 0; for (let i = a; i <= b; i++) t += f(i); return t; };
  let h = "<colgroup>"; for (let c = son.c1; c <= son.c2; c++) h += '<col style="width:' + G(c) + 'px">'; h += "</colgroup>";
  for (let r = son.r1; r <= son.r2; r++) {
    h += '<tr style="height:' + Y(r) + 'px">';
    for (let c = son.c1; c <= son.c2; c++) {
      if (atla[c + "," + r]) continue;
      const a = birlesik[c + "," + r] || { c1: c, r1: r, c2: c, r2: r }, x = hucre[c + "," + r] || { m: "", b: { f: "", d: "", k: {} } }, bul = (cc, rr) => (hucre[cc + "," + rr] || x).b.k, hz = x.b.h, yatay = oz(hz, "horizontal"), dikey = oz(hz, "vertical");
      const kn = { left: x.b.k.left, top: x.b.k.top, right: bul(a.c2, r).right, bottom: bul(c, a.r2).bottom };
      h += '<td colspan="' + (a.c2 - a.c1 + 1) + '" rowspan="' + (a.r2 - a.r1 + 1) + '" style="' + esc(x.b.f + x.b.d + Object.keys(kn).map(y => kn[y] ? "border-" + y + ":" + kn[y] + ";" : "").join("") +
        "text-align:" + (yatay === "center" || yatay === "centerContinuous" ? "center" : yatay === "right" || (!yatay && x.sayi && x.m) ? "right" : "left") + ";vertical-align:" + (dikey === "center" ? "middle" : dikey === "top" ? "top" : "bottom") + ";white-space:" + (oz(hz, "wrapText") === "1" || oz(hz, "wrapText") === "true" ? "pre-wrap" : "pre")) +
        '"><div style="max-height:' + top(Y, a.r1, a.r2) + 'px;overflow-y:clip;padding-top:6px;margin-top:-6px">' + esc(x.m) + "</div></td>";
    }
    h += "</tr>";
  }
  // logolar
  let resim = "";
  const cizim = await oku("xl/drawings/drawing1.xml"), bag = await oku("xl/drawings/_rels/drawing1.xml.rels");
  for (const a of tum(cizim, "twoCellAnchor").concat(tum(cizim, "oneCellAnchor"))) {
    const bl = ilk(a, "blip"); if (!bl) continue;
    const id = Array.from(bl.attributes).find(x => x.localName === "embed"), rel = id && tum(bag, "Relationship").find(x => oz(x, "Id") === id.value); if (!rel) continue;
    const yol = "xl/media/" + oz(rel, "Target").split("/").pop(), dosya = zip.file(yol); if (!dosya) continue;
    const yer = n => { const d = ad => +ilk(n, ad).textContent; return [top(G, son.c1, d("col")) + d("colOff") / 9525, top(Y, son.r1, d("row")) + d("rowOff") / 9525]; };
    const [x1, y1] = yer(ilk(a, "from")), bit = ilk(a, "to"), e = ilk(a, "ext"), [x2, y2] = bit ? yer(bit) : [x1 + oz(e, "cx") / 9525, y1 + oz(e, "cy") / 9525];
    resim += '<img src="data:image/' + (/png$/i.test(yol) ? "png" : "jpeg") + ";base64," + await dosya.async("base64") + '" style="position:absolute;left:' + x1 + "px;top:" + y1 + "px;width:" + (x2 - x1) + "px;height:" + (y2 - y1) + 'px">';
  }
  const en = top(G, son.c1, son.c2), oran = Math.min(1, 734 / en, 1060 / top(Y, son.r1, son.r2));
  return '<div class="a4"><div style="position:relative;width:' + en + "px;margin:0 auto;zoom:" + oran.toFixed(4) + '"><table style="width:' + en + 'px">' + h + "</table>" + resim + "</div></div>";
}
async function xlOnizleBelge(bloblar) {
  const s = []; for (const b of bloblar) s.push(await xlSayfaHtml(b));
  return '<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>@page{size:A4;margin:0}body{margin:0;background:#fff;color:#000}.a4{padding:8mm;box-sizing:border-box;min-height:297mm}.a4+.a4{border-top:14px solid #44525f}table{border-collapse:collapse;table-layout:fixed}td{padding:0 3px;line-height:1.2}</style></head><body>' + s.join("") + "</body></html>";
}
// secenek: { baslik, duzelt: soldaki düğmenin yazısı, ham: tam HTML belge, yaz: ana düğmenin yazısı ("" = düğme yok), kaydet: Kaydet düğmesinin yazısı ("" = düğme yok), yazdir: dosya adı (verilirse "🖨 Yazdır" düğmesi çıkar; kaydetmeden, görünen formu yazdırır) }
const FO_BAS_STIL = "@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.a4{min-height:0!important;border:0!important}.a4+.a4{break-before:page}}";
function formOnizle(govde, kaydetF, secenek) {
  if ($("#formOnizle")) return;
  const o = Object.assign({ baslik: "👁 Form böyle çıkacak. Henüz kaydedilmedi.", duzelt: "← Düzelt", yaz: "Kaydet ve yazdır", kaydet: "Kaydet" }, secenek);
  const k = document.createElement("div"); k.id = "formOnizle";
  k.style.cssText = "position:fixed;inset:0;z-index:15;background:#44525f;display:flex;flex-direction:column";
  k.innerHTML = '<div style="background:#fff;padding:10px 18px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="margin-right:auto">' + esc(o.baslik) + '</b><button id="foDuzelt">' + esc(o.duzelt) + "</button>" + (o.yazdir ? '<button id="foBas"' + (o.kaydet ? "" : ' class="ana"') + ">🖨 Yazdır</button>" : "") + (o.kaydet ? '<button id="foKaydet"' + (o.yaz ? "" : ' class="ana"') + ">" + esc(o.kaydet) + "</button>" : "") + (o.yaz ? '<button class="ana" id="foYaz">' + esc(o.yaz) + "</button>" : "") + "</div>" +
    '<div style="flex:1;overflow:auto;padding:18px;text-align:center"><iframe style="width:210mm;height:297mm;border:0;background:#fff;box-shadow:0 6px 30px rgba(0,0,0,.4)"></iframe></div>';
  document.body.appendChild(k);
  const fr = k.querySelector("iframe"), d = fr.contentDocument;
  d.open(); d.write(o.ham || '<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;color:#111;margin:0;padding:10mm;box-sizing:border-box}th,td{font-size:9pt!important}</style></head><body>' + govde + "</body></html>"); d.close();
  fr.style.height = "max(297mm," + (d.body.scrollHeight + 4) + "px)";
  const kapat = () => { k.remove(); document.removeEventListener("keydown", tus, true); }, tus = e => { if (e.key === "Escape") { e.stopPropagation(); kapat(); } };
  document.addEventListener("keydown", tus, true);
  k.querySelector("#foDuzelt").onclick = kapat;
  if (o.yazdir) k.querySelector("#foBas").onclick = () => {
    if (!d.getElementById("foBasStil")) d.head.insertAdjacentHTML("beforeend", '<style id="foBasStil">' + FO_BAS_STIL + "</style>");
    const w = fr.contentWindow, eb = document.title; document.title = o.yazdir;   // PDF kaydedilirse dosya adı bu olur
    w.onafterprint = () => { document.title = eb; }; w.focus(); w.print();
  };
  if (o.kaydet) k.querySelector("#foKaydet").onclick = () => { kapat(); kaydetF(false); };
  if (o.yaz) k.querySelector("#foYaz").onclick = () => { kapat(); kaydetF(true); };
  k.querySelector(o.yaz ? "#foYaz" : o.kaydet ? "#foKaydet" : "#foBas").focus();
}
/* Tam HTML belgeyi (xlOnizleBelge çıktısı) ekranda göstermeden yazdırır */
function hamYazdir(ad, ham) {
  const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(fr);
  const w = fr.contentWindow, eb = document.title; let bitti = false; const temizle = () => { if (bitti) return; bitti = true; document.title = eb; setTimeout(() => fr.remove(), 500); };
  w.document.open(); w.document.write(ham.replace("</style>", () => FO_BAS_STIL + "</style>")); w.document.close();
  document.title = ad; w.onafterprint = temizle; setTimeout(() => { w.focus(); w.print(); setTimeout(temizle, 60000); }, 300);
}
function tgYazdir(ad, govde, dikey) {
  const css = "@page{size:A4 " + (dikey ? "portrait" : "landscape") + ";margin:10mm}body{font-family:Arial,sans-serif;color:#111;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}table{page-break-inside:auto}tr{page-break-inside:avoid}thead{display:table-header-group}" +
    ".blok{margin-bottom:12px;page-break-inside:auto}.bb{font-size:10pt;padding:4px 0;color:#1F4E78}th,td{font-size:9pt!important}";
  const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(fr);
  const w = fr.contentWindow, eb = document.title; let bitti = false; const temizle = () => { if (bitti) return; bitti = true; document.title = eb; setTimeout(() => fr.remove(), 500); };
  w.document.open(); w.document.write('<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>' + esc(ad) + "</title><style>" + css + "</style></head><body>" + govde + "</body></html>"); w.document.close();
  document.title = ad; w.onafterprint = temizle; setTimeout(() => { w.focus(); w.print(); setTimeout(temizle, 60000); }, 300);
}

/* ---- Şeflikler arası istek BİLDİRİMİ (2026-11-29q, Fatih istedi) ----
   Program açıkken 60 sn'de bir (ve pencereye dönünce) kontrol eder; ortak alana giriş yapılmışsa:
   • bana gelen ve bekleyen istekler  • benim isteklerime gelen cevaplar (Gönderildi/Reddedildi, görülmemiş).
   Menüde "Şeflikler arası" yanında kırmızı sayı; YENİ olanlar için ekranda uyarı + (izin verildiyse) Windows bildirimi. */
function trAnahtar(k) { return "__tp_" + k + "_" + (seflikAdi() || "?"); }
function trOku(k, v) { try { const x = localStorage.getItem(trAnahtar(k)); return x == null ? v : JSON.parse(x); } catch (e) { return v; } }
function trYaz(k, v) { try { localStorage.setItem(trAnahtar(k), JSON.stringify(v)); } catch (e) {} }
function trCevapGoruldu() { trYaz("cevapGoruldu", new Date().toISOString()); }
function trRozet(n) {
  const a = document.querySelector('#menu a[data-sayfa="transfer"]'); if (!a) return;
  let r = a.querySelector(".mrozet"); if (!r) { r = document.createElement("span"); r.className = "mrozet"; a.appendChild(r); }
  r.textContent = n > 99 ? "99+" : String(n); r.hidden = !n;
}
function trMasaustu(baslik, metin) {
  try {
    if (!window.Notification || Notification.permission !== "granted") return;
    const n = new Notification(baslik, { body: metin, icon: "formlar/tp-192.png", tag: "tp-transfer-" + Date.now() });
    n.onclick = () => { window.focus(); location.hash = "#transfer"; n.close(); };
  } catch (e) {}
}
let trKontrolSuruyor = false;
async function trBildirimKontrol(sessiz) {
  if (trKontrolSuruyor || !window.__veriHazir) return;
  if (V.ayarlar && V.ayarlar.kilit && typeof kilitAcikMi === "function" && !kilitAcikMi()) return;   // kilit ekranındayken bildirme
  trKontrolSuruyor = true;
  try {
    const sb = sbClient(); if (!sb) return;
    const { data: s } = await sb.auth.getSession(); if (!s || !s.session) { trRozet(0); return; }
    let ok = false; try { ok = await sbGiris(); } catch (e) { ok = false; }
    if (!ok) { trRozet(0); return; }
    const ben = seflikAdi();
    const [g1, g2] = await Promise.all([
      sb.from("transfer").select("id,talep_eden,talep_eden_kisi,ad,istenen,birim,talep_tarihi").eq("gonderen", ben).eq("durum", "Bekliyor"),
      sb.from("transfer").select("id,gonderen,ad,istenen,birim,durum,cevap,cevap_tarihi").eq("talep_eden", ben).in("durum", ["Gönderildi", "Reddedildi"]).gt("cevap_tarihi", trOku("cevapGoruldu", "1970-01-01T00:00:00Z"))
    ]);
    if (g1.error || g2.error) return;
    const gelen = g1.data || [], cevap = g2.data || [];
    trRozet(gelen.length + cevap.length);
    const bilinen = trOku("bildirilen", null), ilk = bilinen === null, set = new Set(bilinen || []);
    const yeniGelen = gelen.filter(x => !set.has("g" + x.id)), yeniCevap = cevap.filter(x => !set.has("c" + x.id + x.durum));
    yeniGelen.forEach(x => set.add("g" + x.id)); yeniCevap.forEach(x => set.add("c" + x.id + x.durum));
    trYaz("bildirilen", Array.from(set).slice(-500));
    if (ilk || sessiz) return;   // ilk çalışmada eski kayıtlar için bildirim yağdırma; sayfa içinden çağrıda da sus
    yeniGelen.forEach(x => {
      const m = x.talep_eden + " senden malzeme istiyor: " + x.ad + " – " + x.istenen + " " + (x.birim || "");
      bildir("📥 " + m); trMasaustu("🔁 Yeni malzeme isteği", m);
    });
    yeniCevap.forEach(x => {
      const m = x.gonderen + " isteğini " + (x.durum === "Gönderildi" ? "GÖNDERDİ" : "REDDETTİ") + ": " + x.ad + (x.cevap ? " (" + x.cevap + ")" : "");
      bildir((x.durum === "Gönderildi" ? "✅ " : "⛔ ") + m, x.durum !== "Gönderildi"); trMasaustu("🔁 İsteğine cevap geldi", m);
    });
  } catch (e) { /* internet yoksa sessizce geç */ }
  finally { trKontrolSuruyor = false; }
}
setInterval(() => trBildirimKontrol(false), 60000);
window.addEventListener("focus", () => trBildirimKontrol(false));
setTimeout(() => trBildirimKontrol(false), 5000);

// Bildirim düğmesi (2026-11-29r): her zaman görünür; durumu gösterir. Açıksa deneme bildirimi atar, engelliyse nasıl açılacağını söyler.
function trBildirimEtiket() {
  if (!window.Notification) return "🔕 Bildirim desteklenmiyor";
  return Notification.permission === "granted" ? "🔔 Bildirim açık (dene)" : Notification.permission === "denied" ? "🔕 Bildirim engelli" : "🔔 Masaüstü bildirimini aç";
}
async function trBildirimDugme() {
  if (!window.Notification) { alert("Bu tarayıcı masaüstü bildirimini desteklemiyor. Chrome kullan."); return; }
  if (Notification.permission === "default") { try { await Notification.requestPermission(); } catch (x) {} }
  if (Notification.permission === "granted") trMasaustu("🔔 Teknik Panel", "Bildirimler açık. Şeflikler arası istek gelince burada göreceksin.");
  else if (Notification.permission === "denied") alert("Bildirim bu programda ENGELLİ.\n\nAçmak için:\n1) Sol üstteki adres/kilit simgesine (ya da ⋮ → Uygulama bilgileri) tıkla\n2) Site ayarları → Bildirimler → İzin ver\n3) Programı yenile (F5)\n\nWindows'ta da kapalıysa: Ayarlar → Sistem → Bildirimler → Google Chrome açık olmalı.");
  const t = $("#trBildirimAc"); if (t) t.textContent = trBildirimEtiket();
}