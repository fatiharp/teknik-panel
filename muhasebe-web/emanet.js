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
function emKalemMetin(r, sadeceAcik) {
  return (r.kalemler || []).filter(k => !sadeceAcik || emKalan(k) > 0)
    .map(k => esc(k.ad) + " <b>" + (sadeceAcik ? emKalan(k) : k.giden) + "</b>").join(" · ");
}

SAYFALAR.emanet = function () {
  const ic = $("#icerik"), durum = emUrunDurum();
  const acik = V.emanet.filter(emAcik);
  const a = trKucuk(emAra.trim());
  let liste = (emSekme === "disarida" ? acik : V.emanet.slice())
    .filter(r => !a || trKucuk([r.birim, r.irtibat, r.aciklama, (r.kalemler || []).map(k => k.ad).join(" ")].join(" ")).includes(a))
    .sort((x, y) => String(y.tarih || "").localeCompare(String(x.tarih || "")) || y.id - x.id);
  const kart = Object.values(durum).filter(d => d.disarida).map(d =>
    '<div class="em-kart' + (d.disarida ? " em-disari" : "") + '"><b>' + esc(d.u.ad) + "</b>" +
    "<span>Toplam <b>" + (d.mevcut == null ? "—" : sayi(d.u.toplam)) + "</b></span>" +
    "<span>Dışarıda <b>" + sayi(d.disarida) + "</b></span>" +
    "<span>Depoda <b>" + (d.mevcut == null ? "—" : sayi(d.mevcut)) + "</b></span>" +
    (d.kayip ? '<span class="eksi">Kayıp ' + sayi(d.kayip) + "</span>" : "") + "</div>").join("");
  ic.innerHTML = '<div class="ust"><h1>🎪 Emanet (masa · sandalye · çadır)</h1>' +
    '<button id="emMalz">📦 Malzemeler</button><button class="ana" id="emYeni">+ Malzeme gönder</button></div>' +
    (V.emanet.length || V.emanet_urun.length ? "" :
      '<div class="kutu">Henüz kayıt yok. Eski Excel kayıtları hazırlandıysa yükle: <button id="emYukle">📂 Eski kayıtları yükle</button><input type="file" id="emDosya" accept=".json" hidden></div>') +
    (kart ? '<div class="not" style="margin-bottom:6px">Şu an dışarıda olan malzemeler (tüm liste ve depodaki adetler: <b>📦 Malzemeler</b>)</div><div class="em-kartlar">' + kart + "</div>"
      : '<div class="not">Dışarıda malzeme yok. Tüm liste: <b>📦 Malzemeler</b></div>') +
    '<div class="ust" style="margin-top:14px"><div class="sekmeler">' +
    '<button data-ems="disarida"' + (emSekme === "disarida" ? ' class="secili"' : "") + ">🟠 Dışarıda olanlar (" + acik.length + ")</button>" +
    '<button data-ems="tum"' + (emSekme === "tum" ? ' class="secili"' : "") + ">📜 Tüm kayıtlar (" + V.emanet.length + ")</button></div>" +
    '<input id="emAra" placeholder="Birim, kişi, malzeme ara…" value="' + esc(emAra) + '" style="max-width:260px"></div>' +
    (liste.length ? '<div class="kutu" style="padding:0"><table class="tablo em-tablo"><thead><tr><th style="width:110px">Gönderim</th><th style="width:24%">Birim / irtibat</th><th>Malzemeler <span class="not">(gelen / giden)</span></th><th style="width:130px">Durum</th><th style="width:170px"></th></tr></thead><tbody>' +
      liste.map(r => {
        const ac = emAcik(r), gun = r.tarih ? Math.round((tarihNesne(bugun()) - tarihNesne(r.tarih)) / 864e5) : null;
        const ack = r.aciklama && !/^Excel S\.NO/.test(r.aciklama) ? r.aciklama : "";
        const cip = (r.kalemler || []).map(k => {
          const kal = emKalan(k), eks = +k.eksik || 0;
          return '<span class="em-cip ' + (kal ? "em-cip-acik" : eks ? "em-cip-eksik" : "em-cip-tamam") + '"><span>' + esc(k.ad) + "</span><b>" +
            ((+k.gelen || 0) + " / " + k.giden) + (eks ? " · " + eks + " kayıp" : "") + "</b></span>";
        }).join("");
        return "<tr><td><b>" + (r.tarih ? goster(r.tarih) : "—") + "</b></td>" +
          '<td><div class="em-birim">' + esc(r.birim || "—") + "</div>" + (r.irtibat ? '<div class="not">📞 ' + esc(r.irtibat) + "</div>" : "") + (ack ? '<div class="not">' + esc(ack) + "</div>" : "") + "</td>" +
          '<td><div class="em-cipler">' + cip + "</div></td><td>" +
          (ac ? '<span class="em-rozet em-turuncu">🟠 Dışarıda</span>' + (gun != null ? '<div class="not">' + gun + " gündür</div>" : "")
              : '<span class="em-rozet em-yesil">✔ Geldi</span>' + (r.gelenTarih ? '<div class="not">' + goster(r.gelenTarih) + "</div>" : "")) +
          '</td><td class="sag" style="white-space:nowrap">' + (ac ? '<button class="ana kucuk" data-emg="' + r.id + '">↩ Geri geldi</button> ' : "") +
          '<button class="kucuk" data-emd="' + r.id + '" title="Düzelt">✎</button> <button class="kucuk" data-emsil="' + r.id + '" title="Sil">🗑</button></td></tr>';
      }).join("") + "</tbody></table></div>"
      : '<div class="kutu bos">' + (emSekme === "disarida" ? "Dışarıda malzeme yok." : "Kayıt yok.") + "</div>");
  $("#emYeni").onclick = () => emPencere(null);
  $("#emMalz").onclick = emMalzemePencere;
  $$("[data-ems]").forEach(b => b.onclick = () => { emSekme = b.dataset.ems; SAYFALAR.emanet(); });
  $("#emAra").oninput = e => { emAra = e.target.value; const p = e.target.selectionStart; SAYFALAR.emanet(); const i = $("#emAra"); i.focus(); i.setSelectionRange(p, p); };
  $$("[data-emg]").forEach(b => b.onclick = () => emGeriPencere(+b.dataset.emg));
  $$("[data-emd]").forEach(b => b.onclick = () => emPencere(V.emanet.find(r => r.id === +b.dataset.emd)));
  $$("[data-emsil]").forEach(b => b.onclick = () => emSil(+b.dataset.emsil));
  const y = $("#emYukle"); if (y) { y.onclick = () => $("#emDosya").click(); $("#emDosya").onchange = e => emEskiYukle(e.target.files[0]); }
};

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
