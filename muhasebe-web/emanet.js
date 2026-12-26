/* TEKNİK PANEL — EMANET TAKİBİ (2026-12-02, Fatih: Atölye'nin "Masa Sandalye Çadır" Excel'i)
   Masa, sandalye, çadır gibi malzemeler birimlere ödünç gönderilir, sonra geri gelir.
   Veri: emanet_urun [{id, ad, toplam}] ve emanet [{id, tarih, birim, irtibat, aciklama, kalemler:[{urunId, ad, giden, gelen, eksik}], gelenTarih, kapali}]
   Kalem açık = giden - gelen - eksik > 0. Mevcut = toplam - dışarıda - kayıp (eksik). Ortak veri açıksa 4 bilgisayar aynı kaydı görür. */
"use strict";

let emSekme = "disarida", emAra = "";

function emKalan(k) { return Math.max(0, (+k.giden || 0) - (+k.gelen || 0) - (+k.eksik || 0)); }
function emAcik(r) { return !r.kapali && (r.kalemler || []).some(k => emKalan(k) > 0); }
function emUrunDurum() {
  const m = {};
  for (const u of V.emanet_urun) m[u.id] = { u, disarida: 0, kayip: 0 };
  for (const r of V.emanet) for (const k of r.kalemler || []) {
    const d = m[k.urunId]; if (!d) continue;
    if (!r.kapali) d.disarida += emKalan(k);
    d.kayip += +k.eksik || 0;
  }
  for (const id in m) { const d = m[id]; d.mevcut = d.u.toplam == null || d.u.toplam === "" ? null : (+d.u.toplam) - d.disarida - d.kayip; }
  return m;
}
function emKalemMetin(r, acik) {   // "30 MASA, 100 SANDALYE" (acik: sadece hâlâ dışarıda olan adetler)
  return (r.kalemler || []).filter(k => !acik || emKalan(k) > 0)
    .map(k => "<b>" + sayi(acik ? emKalan(k) : k.giden) + "</b> " + esc(k.ad)).join(", ");
}
let emSecili = 0;   // ayrıntısı açık olan kayıt

/* Sade görünüm (2026-12-26, Fatih: "çok karmaşık, anlaşılır olmalı"): her gönderim tek satır, tıklayınca ayrıntı.
   Üç sekme: Dışarıda / Geri gelenler / Depoda ne var */
SAYFALAR.emanet = function () {
  const ic = $("#icerik"), durum = emUrunDurum(), a = trKucuk(emAra.trim());
  const acik = V.emanet.filter(emAcik), biten = V.emanet.filter(r => !emAcik(r));
  const sekme = (k, ad) => '<button data-ems="' + k + '"' + (emSekme === k ? ' class="secili"' : "") + ">" + ad + "</button>";
  ic.innerHTML = '<div class="ust"><h1>Emanet</h1><button class="ana" id="emYeni" style="margin-left:auto">+ Malzeme gönder</button></div>' +
    (V.emanet.length || V.emanet_urun.length ? "" :
      '<div class="kutu">Henüz kayıt yok. Eski Excel kayıtları hazırlandıysa yükle: <button id="emYukle">📂 Eski kayıtları yükle</button><input type="file" id="emDosya" accept=".json" hidden></div>') +
    (emSekme === "depo" ? "" : emKartlar(durum)) +
    '<div class="ust"><div class="sekmeler">' + sekme("disarida", "Dışarıda (" + acik.length + ")") + sekme("biten", "Geri gelenler (" + biten.length + ")") + sekme("depo", "Depoda ne var") + "</div>" +
    '<input id="emAra" placeholder="' + (emSekme === "depo" ? "Malzeme ara…" : "Birim, kişi, malzeme ara…") + '" value="' + esc(emAra) + '" style="max-width:260px"></div>' +
    (emSekme === "depo" ? emDepoCiz(durum, a) : emListeCiz(emSekme === "disarida" ? acik : biten, a));
  $("#emYeni").onclick = () => emPencere(null);
  $$("[data-ems]").forEach(x => x.onclick = () => { emSekme = x.dataset.ems; emSecili = 0; SAYFALAR.emanet(); });
  $("#emAra").oninput = ev => { emAra = ev.target.value; const p = ev.target.selectionStart; SAYFALAR.emanet(); const i = $("#emAra"); i.focus(); i.setSelectionRange(p, p); };
  $$("[data-emac]").forEach(x => x.onclick = ev => { if (ev.target.closest("[data-emg]")) return; const id = +x.dataset.emac; emSecili = emSecili === id ? 0 : id; SAYFALAR.emanet(); });
  $$("[data-emg]").forEach(x => x.onclick = () => emGeriPencere(+x.dataset.emg));
  $$("[data-emd]").forEach(x => x.onclick = () => emPencere(V.emanet.find(r => r.id === +x.dataset.emd)));
  $$("[data-emsil]").forEach(x => x.onclick = () => emSil(+x.dataset.emsil));
  const m = $("#emMalz"); if (m) m.onclick = emMalzemePencere;
  const y = $("#emYukle"); if (y) { y.onclick = () => $("#emDosya").click(); $("#emDosya").onchange = ev => emEskiYukle(ev.target.files[0]); }
};
// Üstteki malzeme kutuları (26k: Fatih geri istedi): şu an dışarıda olan her malzeme için Toplam / Dışarıda / Depoda
function emKartlar(durum) {
  const k = Object.values(durum).filter(d => d.disarida).map(d => '<div class="em-kart"><b>' + esc(d.u.ad) + "</b>" +
    "<span>Toplam <b>" + (d.mevcut == null ? "—" : sayi(d.u.toplam)) + "</b></span><span>Dışarıda <b>" + sayi(d.disarida) + "</b></span>" +
    "<span>Depoda <b" + (d.mevcut < 0 ? ' class="eksi"' : "") + ">" + (d.mevcut == null ? "—" : sayi(d.mevcut)) + "</b></span>" +
    (d.kayip ? '<span class="eksi">Kayıp <b class="eksi">' + sayi(d.kayip) + "</b></span>" : "") + "</div>").join("");
  return k ? '<div class="em-kartlar">' + k + "</div>" : "";
}
function emListeCiz(l, a) {
  const disarida = emSekme === "disarida";
  l = l.filter(r => !a || trKucuk([r.birim, r.irtibat, r.aciklama, (r.kalemler || []).map(k => k.ad).join(" ")].join(" ")).includes(a))
    .sort((x, y) => String(y.tarih || "").localeCompare(String(x.tarih || "")) || y.id - x.id);
  if (!l.length) return '<div class="kutu bos">' + (a ? "Aramaya uyan kayıt yok." : disarida ? "Dışarıda malzeme yok, hepsi depoda." : "Geri gelen kayıt yok.") + "</div>";
  return '<div class="kutu" style="padding:0;overflow:auto"><table class="tablo em-tablo"><thead><tr><th style="width:105px">Gittiği gün</th><th style="width:26%">Nereye</th><th>' + (disarida ? "Hâlâ dışarıda olan" : "Giden malzeme") + '</th><th style="width:' + (disarida ? 90 : 120) + 'px">' + (disarida ? "Kaç gündür" : "Geldiği gün") + "</th>" + (disarida ? '<th style="width:130px"></th>' : "") + "</tr></thead><tbody>" +
    l.map(r => {
      const gun = r.tarih ? Math.round((tarihNesne(bugun()) - tarihNesne(r.tarih)) / 864e5) : null, kayip = (r.kalemler || []).reduce((t, k) => t + (+k.eksik || 0), 0);
      return '<tr class="tikla' + (emSecili === r.id ? " em-secili" : "") + '" data-emac="' + r.id + '"><td>' + (r.tarih ? goster(r.tarih) : "—") + '</td><td class="em-birim">' + esc(r.birim || "—") + "</td><td>" + emKalemMetin(r, disarida) + (kayip ? ' <span class="eksi">(' + sayi(kayip) + " kayıp)</span>" : "") + "</td><td>" +
        (disarida ? (gun == null ? "—" : gun + " gün") + '</td><td class="sag"><button class="ana kucuk" data-emg="' + r.id + '">↩ Geri geldi</button>' : r.gelenTarih ? goster(r.gelenTarih) : "—") + "</td></tr>" +
        (emSecili === r.id ? emAyrinti(r, disarida ? 5 : 4) : "");
    }).join("") + '</tbody></table></div><div class="not" style="margin-top:6px">Ayrıntı, düzeltme ve silme için satıra tıkla.</div>';
}
function emAyrinti(r, sutun) {
  const ack = r.aciklama && !/^Excel S\.NO/.test(r.aciklama) ? r.aciklama : "";
  return '<tr class="em-ayrinti"><td colspan="' + sutun + '">' + (r.irtibat ? "<div><b>İrtibat:</b> " + esc(r.irtibat) + "</div>" : "") + (ack ? "<div><b>Açıklama:</b> " + esc(ack) + "</div>" : "") +
    '<table class="tablo"><thead><tr><th>Malzeme</th><th>Giden</th><th>Gelen</th><th>Dışarıda</th><th>Kayıp</th></tr></thead><tbody>' +
    (r.kalemler || []).map(k => "<tr><td>" + esc(k.ad) + "</td><td>" + sayi(k.giden) + "</td><td>" + sayi(k.gelen) + "</td><td><b>" + (emKalan(k) ? sayi(emKalan(k)) : "—") + '</b></td><td class="eksi">' + (+k.eksik ? sayi(k.eksik) : "") + "</td></tr>").join("") +
    '</tbody></table><div style="display:flex;gap:6px;margin-top:8px"><button class="kucuk" data-emd="' + r.id + '">✎ Düzelt</button><button class="kucuk tehlike" data-emsil="' + r.id + '">🗑 Sil</button></div></td></tr>';
}
function emDepoCiz(durum, a) {
  const l = V.emanet_urun.filter(u => !a || trKucuk(u.ad).includes(a)).map(u => durum[u.id]);
  return '<div class="kutu" style="padding:0;overflow:auto"><table class="tablo em-tablo"><thead><tr><th>Malzeme</th><th style="width:110px">Toplam</th><th style="width:110px">Dışarıda</th><th style="width:110px">Kayıp</th><th style="width:110px">Depoda</th></tr></thead><tbody>' +
    (l.map(d => '<tr><td class="em-birim">' + esc(d.u.ad) + "</td><td>" + (d.mevcut == null ? "—" : sayi(d.u.toplam)) + "</td><td>" + (d.disarida ? sayi(d.disarida) : "") + '</td><td class="eksi">' + (d.kayip ? sayi(d.kayip) : "") + "</td><td" + (d.mevcut < 0 ? ' class="eksi"' : "") + "><b>" + (d.mevcut == null ? "—" : sayi(d.mevcut)) + "</b></td></tr>").join("") || '<tr><td colspan="5" class="bos">Malzeme yok.</td></tr>') +
    '</tbody></table></div><div style="margin-top:8px"><button id="emMalz">✎ Malzemeleri ve adetleri düzenle</button></div>';
}

/* ---- gönderim penceresi (yeni / düzelt) ---- */
function emPencere(r) {
  const yeni = !r, durum = emUrunDurum();
  const k0 = yeni ? [{ urunId: "", giden: "" }] : r.kalemler.map(k => Object.assign({}, k));
  const birimler = [...new Set(V.emanet.map(x => x.birim).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const secenek = id => '<option value="">— seç —</option>' + V.emanet_urun.map(u => {
    const d = durum[u.id]; return '<option value="' + u.id + '"' + (+id === u.id ? " selected" : "") + ">" + esc(u.ad) + (d && d.mevcut != null ? " (depoda " + d.mevcut + ")" : "") + "</option>";
  }).join("");
  const satir = k => '<div class="em-satir"><select class="emU">' + secenek(k.urunId) + '</select><input class="emA" type="number" min="0" placeholder="Adet" value="' + esc(k.giden) + '"><button class="emX" title="Satırı sil">✕</button></div>';
  pencereAc("<h2>" + (yeni ? "+ Malzeme gönder" : "✎ Gönderimi düzelt") + '</h2><div class="form" style="grid-template-columns:1fr 1fr">' +
    '<label>Gönderim tarihi<input type="date" id="emT" value="' + esc(yeni ? bugun() : r.tarih || "") + '"></label>' +
    '<label>Gönderilen birim<input id="emB" list="emBL" value="' + esc(yeni ? "" : r.birim) + '"></label>' +
    '<label>İrtibat (ad, telefon)<input id="emI" value="' + esc(yeni ? "" : r.irtibat) + '"></label>' +
    '<label>Açıklama<input id="emAc" value="' + esc(yeni ? "" : r.aciklama || "") + '"></label></div>' +
    '<datalist id="emBL">' + birimler.map(b => '<option value="' + esc(b) + '">').join("") + "</datalist>" +
    '<h3 style="margin:12px 0 6px">Malzemeler</h3><div id="emSatirlar">' + k0.map(satir).join("") + '</div><button id="emEkle">+ Satır</button>' +
    '<div class="pencere-alt"><button id="emIptal">Vazgeç</button><button class="ana" id="emKaydet">Kaydet</button></div>');
  const bagla = () => $$(".emX").forEach(b => b.onclick = () => { b.parentNode.remove(); });
  bagla();
  $("#emEkle").onclick = () => { $("#emSatirlar").insertAdjacentHTML("beforeend", satir({ urunId: "", giden: "" })); bagla(); };
  $("#emIptal").onclick = pencereKapat;
  $("#emKaydet").onclick = async () => {
    const birim = trBuyuk($("#emB").value.trim()), tarih = $("#emT").value;
    if (!birim) return bildir("Gönderilen birimi yaz.", true);
    const kalemler = [];
    for (const s of $$(".em-satir")) {
      const id = +s.querySelector(".emU").value, adet = +s.querySelector(".emA").value;
      if (!id && !adet) continue;
      if (!id || !(adet > 0)) return bildir("Her satırda malzeme ve adet olmalı.", true);
      const u = V.emanet_urun.find(x => x.id === id), eski = yeni ? null : r.kalemler.find(k => k.urunId === id);
      kalemler.push({ urunId: id, ad: u.ad, giden: adet, gelen: eski ? Math.min(+eski.gelen || 0, adet) : 0, eksik: eski ? +eski.eksik || 0 : 0 });
    }
    if (!kalemler.length) return bildir("En az bir malzeme ekle.", true);
    const kayit = yeni ? { id: yeniId(V.emanet) } : r;
    Object.assign(kayit, { tarih, birim, irtibat: $("#emI").value.trim(), aciklama: $("#emAc").value.trim(), kalemler });
    if (yeni) V.emanet.push(kayit);
    if (await kaydet("emanet")) { pencereKapat(); bildir(yeni ? "Gönderim kaydedildi." : "Düzeltildi."); SAYFALAR.emanet(); }
  };
}

/* ---- geri geldi ---- */
function emGeriPencere(id) {
  const r = V.emanet.find(x => x.id === id); if (!r) return;
  const ac = r.kalemler.map((k, i) => ({ k, i })).filter(o => emKalan(o.k) > 0);
  pencereAc("<h2>↩ Geri geldi — " + esc(r.birim) + '</h2><div class="not">Gönderim ' + (r.tarih ? goster(r.tarih) : "—") + ". Gelen adetleri yaz; eksik kalan sonra gelirse yine buradan girilir.</div>" +
    '<label style="display:block;margin:10px 0">Geliş tarihi <input type="date" id="emGT" value="' + bugun() + '"></label>' +
    '<table class="tablo"><thead><tr><th>Malzeme</th><th>Dışarıda</th><th>Şimdi gelen</th></tr></thead><tbody>' +
    ac.map(o => "<tr><td>" + esc(o.k.ad) + "</td><td>" + emKalan(o.k) + '</td><td><input type="number" min="0" max="' + emKalan(o.k) + '" data-emi="' + o.i + '" value="' + emKalan(o.k) + '" style="width:90px"></td></tr>').join("") +
    '</tbody></table><label style="display:block;margin-top:10px"><input type="checkbox" id="emKayip"> Gelmeyen kalanı <b>kayıp/eksik</b> say ve kaydı kapat (depodan düşer)</label>' +
    '<div class="pencere-alt"><button id="emIptal">Vazgeç</button><button class="ana" id="emGK">Kaydet</button></div>');
  $("#emIptal").onclick = pencereKapat;
  $("#emGK").onclick = async () => {
    const kayip = $("#emKayip").checked;
    for (const inp of $$("[data-emi]")) {
      const k = r.kalemler[+inp.dataset.emi], n = Math.max(0, Math.min(+inp.value || 0, emKalan(k)));
      k.gelen = (+k.gelen || 0) + n;
      if (kayip) k.eksik = (+k.eksik || 0) + emKalan(k);
    }
    r.gelenTarih = $("#emGT").value || bugun();
    if (await kaydet("emanet")) { pencereKapat(); bildir(emAcik(r) ? "Kaydedildi, eksik kalan var." : "Kaydedildi, hepsi geldi."); SAYFALAR.emanet(); }
  };
}

async function emSil(id) {
  const r = V.emanet.find(x => x.id === id); if (!r) return;
  if (!confirm(r.birim + " (" + (r.tarih ? goster(r.tarih) : "tarihsiz") + ") kaydı silinsin mi?")) return;
  V.emanet = V.emanet.filter(x => x.id !== id);
  if (await kaydet("emanet")) { bildir("Silindi."); SAYFALAR.emanet(); }
}

/* ---- malzeme listesi ---- */
function emMalzemePencere() {
  const durum = emUrunDurum();
  const satir = u => { const d = durum[u.id];
    return '<tr data-emu="' + (u.id || "") + '"><td><input class="emMA" value="' + esc(u.ad || "") + '"></td><td><input class="emMT" type="number" min="0" value="' + esc(u.toplam == null ? "" : u.toplam) + '" style="width:100px"></td>' +
      "<td>" + (d ? sayi(d.disarida) : "") + "</td><td" + (d && d.mevcut < 0 ? ' class="eksi"' : "") + ">" + (d && d.mevcut != null ? sayi(d.mevcut) : "—") + "</td></tr>"; };
  pencereAc('<h2>📦 Malzemeler</h2><div class="not">Toplam adet = elimizdeki toplam. Boş bırakılırsa "depoda" hesaplanmaz. Adı silinen satır listeden çıkar (geçmiş kayıtlar kalır).</div>' +
    '<table class="tablo"><thead><tr><th>Malzeme</th><th>Toplam adet</th><th>Dışarıda</th><th>Depoda</th></tr></thead><tbody id="emMG">' + V.emanet_urun.map(satir).join("") + "</tbody></table>" +
    '<button id="emME">+ Malzeme</button><div class="pencere-alt"><button id="emIptal">Vazgeç</button><button class="ana" id="emMK">Kaydet</button></div>');
  $("#emME").onclick = () => $("#emMG").insertAdjacentHTML("beforeend", satir({}));
  $("#emIptal").onclick = pencereKapat;
  $("#emMK").onclick = async () => {
    const yeni = [];
    let sonId = yeniId(V.emanet_urun);
    for (const tr of $$("#emMG tr")) {
      const ad = trBuyuk(tr.querySelector(".emMA").value.trim()), t = tr.querySelector(".emMT").value;
      if (!ad) continue;
      yeni.push({ id: tr.dataset.emu ? +tr.dataset.emu : sonId++, ad, toplam: t === "" ? null : +t });
    }
    V.emanet_urun = yeni;
    if (await kaydet("emanet_urun")) { pencereKapat(); bildir("Malzemeler kaydedildi."); SAYFALAR.emanet(); }
  };
}

/* ---- eski Excel kayıtları (Claude'un hazırladığı JSON: {urunler, kayitlar}) — sadece liste boşken ---- */
async function emEskiYukle(dosya) {
  if (!dosya) return;
  try {
    const j = JSON.parse(await dosya.text());
    if (!Array.isArray(j.urunler) || !Array.isArray(j.kayitlar)) throw new Error("Dosya biçimi tanınmadı.");
    if (V.emanet.length || V.emanet_urun.length) throw new Error("Zaten kayıt var, eski kayıtlar yüklenmedi.");
    if (!confirm(j.urunler.length + " malzeme ve " + j.kayitlar.length + " gönderim kaydı yüklensin mi?")) return;
    V.emanet_urun = j.urunler; V.emanet = j.kayitlar;
    if (await kaydet("emanet_urun") && await kaydet("emanet")) { bildir("Eski kayıtlar yüklendi."); SAYFALAR.emanet(); }
    else { V.emanet_urun = []; V.emanet = []; }   // kaydedilemediyse ekrandaki bellek de boş kalsın, tekrar denenebilsin
  } catch (e) { bildir("Yüklenemedi: " + e.message, true); }
}
