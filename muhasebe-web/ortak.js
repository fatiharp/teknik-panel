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
  $("#icerik").innerHTML = '<div class="ust"><h1>🔁 Şeflikler arası malzeme</h1>' + ortakRozet() + ' <button id="trYeni" class="ana">+ Malzeme iste</button> <button id="trYenile">🔄 Yenile</button></div>' +
    '<div class="not" style="margin:-6px 0 10px">Başka şeflikten malzeme iste; karşı şeflik "Gönderdim" ya da "Reddet" der. Sadece kendi şefliğinin istekleri görünür.</div>' +
    '<div class="sekmeler" style="margin-bottom:10px"><button data-trs="gelen">📥 Bana gelen istekler</button><button data-trs="giden">📤 Benim isteklerim</button></div><div id="trListe" class="kutu">Yükleniyor…</div>';
  ortakRozetBagla();
  $("#trYeni").onclick = transferPencere;
  $("#trYenile").onclick = () => SAYFALAR.transfer();
  $$("[data-trs]").forEach(b => { b.classList.toggle("secili", b.dataset.trs === trSekme); b.onclick = () => { trSekme = b.dataset.trs; transferCiz(); }; });
  try {
    const sb = sbClient(), ben = seflikAdi();
    const { data, error } = await sb.from("transfer").select("*").eq(trSekme === "gelen" ? "gonderen" : "talep_eden", ben).order("talep_tarihi", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    const l = data || [], bek = l.filter(x => x.durum === "Bekliyor").length;
    const renk = d => d === "Bekliyor" ? "#B26A00" : d === "Gönderildi" ? "#2E7D32" : "#c0392b";
    const tarih = s => s ? new Date(s).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
    $("#trListe").innerHTML = (l.length ? '<div class="not" style="margin-bottom:6px">' + l.length + " kayıt" + (bek ? ", <b>" + bek + " bekliyor</b>" : "") + "</div>" +
      '<table class="ptablo" style="width:100%"><thead><tr><th style="width:120px">Tarih</th><th>' + (trSekme === "gelen" ? "İsteyen" : "İstenen") + '</th><th>Malzeme</th><th style="width:110px">Miktar</th><th style="width:110px">Durum</th><th style="width:170px"></th></tr></thead><tbody>' +
      l.map(x => '<tr><td class="not">' + tarih(x.talep_tarihi) + "</td><td>" + esc(trSekme === "gelen" ? x.talep_eden : x.gonderen) + (x.talep_eden_kisi ? '<div class="not">' + esc(x.talep_eden_kisi) + "</div>" : "") + "</td>" +
        "<td><b>" + esc(x.ad) + "</b>" + (x.urun_kodu ? ' <span class="not">(' + esc(x.urun_kodu) + ")</span>" : "") + (x.aciklama ? '<div class="not">' + esc(x.aciklama) + "</div>" : "") + "</td>" +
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
  const digerler = SEFLIKLER.filter(s => s !== seflikAdi());
  let stok = []; try { if (!ihaleStok.length) await ihaleStokYukle(); stok = ihaleStok; } catch (e) {}
  pencereAc('<h2>📤 Başka şeflikten malzeme iste</h2><form id="trf" class="form">' +
    '<div class="tam"><label>Kimden istiyorsun?</label><select name="gonderen">' + digerler.map(s => "<option>" + esc(s) + "</option>").join("") + "</select></div>" +
    '<div class="tam"><label>Malzeme (ihale listesinden seç ya da yaz)</label><input name="ad" list="dlTrStok" placeholder="ör. Menteşe 35 mm"></div>' +
    '<datalist id="dlTrStok">' + stok.map(s => '<option value="' + esc(s.ad) + '">' + esc(s.urun_kodu) + "</option>").join("") + "</datalist>" +
    '<div><label>Miktar</label><input name="miktar" type="number" min="1" step="any" value="1"></div><div><label>Birim</label><input name="birim" placeholder="ADET"></div>' +
    '<div class="tam"><label>Açıklama (isteğe bağlı)</label><input name="aciklama" placeholder="ör. Florya mutfak için acil"></div>' +
    '<div class="tam"><label>İsteyen kişi</label><input name="kisi" value="' + esc((V.ayarlar && V.ayarlar.transferKisi) || "") + '" placeholder="Ad Soyad"></div></form>' +
    '<div class="pencere-alt"><button id="trIptal">Vazgeç</button><button class="ana" id="trGonder">İsteği gönder</button></div>');
  $("#trIptal").onclick = pencereKapat;
  const f = $("#trf");
  f.ad.oninput = () => { const s = stok.find(x => x.ad === f.ad.value); if (s && !f.birim.value) f.birim.value = s.birim || ""; };
  $("#trGonder").onclick = async () => {
    const s = stok.find(x => x.ad === f.ad.value.trim());
    const p = { p_gonderen: f.gonderen.value, p_urun_kodu: s ? s.urun_kodu : "", p_ad: f.ad.value.trim(), p_birim: f.birim.value.trim(), p_miktar: +f.miktar.value, p_aciklama: f.aciklama.value.trim(), p_kisi: f.kisi.value.trim() };
    if (!p.p_ad || !(p.p_miktar > 0)) { bildir("Malzeme ve miktarı yaz.", true); return; }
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
    '<form id="trc" class="form">' + (gonder ? '<div><label>Gönderilen miktar</label><input name="miktar" type="number" min="0" step="any" value="' + esc(x.istenen) + '"></div>' : "") +
    '<div class="tam"><label>' + (gonder ? "Not (isteğe bağlı)" : "Reddetme sebebi") + '</label><input name="cevap" placeholder="' + (gonder ? "ör. Servis aracıyla gönderildi" : "ör. Depoda yok") + '"></div>' +
    '<div class="tam"><label>İşlemi yapan</label><input name="kisi" value="' + esc((V.ayarlar && V.ayarlar.transferKisi) || "") + '"></div></form>' +
    '<div class="pencere-alt"><button id="trcIptal">Vazgeç</button><button class="' + (gonder ? "ana" : "tehlike") + '" id="trcTamam">' + (gonder ? "Gönderildi" : "Reddet") + "</button></div>");
  $("#trcIptal").onclick = pencereKapat;
  $("#trcTamam").onclick = async () => {
    const f = $("#trc");
    const { error } = await sbClient().rpc("transfer_cevap", { p_id: x.id, p_durum: durum, p_gonderilen: gonder ? +f.miktar.value : null, p_cevap: f.cevap.value.trim(), p_kisi: f.kisi.value.trim() });
    if (error) { bildir("Kaydedilemedi: " + error.message, true); return; }
    pencereKapat(); bildir(gonder ? "Gönderildi olarak işaretlendi." : "İstek reddedildi."); transferCiz();
  };
}
