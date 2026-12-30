/* TEKNİK PANEL — ÜNİFORMALAR / İŞ TANIMLARI (2026-12-08, Fatih: Terzihane'nin ürettiği branş üniformalarının fotoğrafları + iş tanımı sunumu)
   Veri: uniforma [{id, ad, sira, renk, isTanimi (satır satır), parcalar:[{ad, ozellik}], not, fotolar:[fotoId]}]
         uniforma_foto {fotoId: dataURL} (900px JPEG; ortak veri açıksa 4 bilgisayarda görünür)
   Sunum: tam ekran, her branş bir slayt (← → ile), 🖨 ile A4 yatay PDF. */
"use strict";

const UN_TASLAK = [
  { ad: "GARSON", renk: "#0b4f8a", isTanimi: "Misafiri güler yüzle karşılar, masaya yerleştirir.\nMenüyü sunar, siparişi doğru alır ve mutfağa iletir.\nYiyecek ve içecekleri servis kurallarına uygun servis eder.\nMasayı toplar, yeniden kurar.\nServis alanının düzenini ve temizliğini sağlar.\nHijyen ve kılık-kıyafet kurallarına uyar." },
  { ad: "ŞEF GARSON", renk: "#6b4e9b", isTanimi: "Salon servisini planlar ve yönetir.\nGarson ve komilerin görev dağılımını yapar.\nMisafir istek ve şikâyetlerini karşılar, çözüm üretir.\nServis standartlarını, hijyeni ve personelin kıyafetini denetler.\nMutfak ile salon arasındaki koordinasyonu sağlar." },
  { ad: "KOMİ", renk: "#2e7d32", isTanimi: "Garsona servis hazırlığında yardım eder.\nMasa kurulumu ve toplamasını yapar.\nÇatal-bıçak, bardak, peçete gibi servis malzemelerini hazırlar.\nSalonun düzen ve temizliğine yardımcı olur." },
  { ad: "AŞÇI", renk: "#c62828", isTanimi: "Menüdeki yemekleri tarifine uygun hazırlar ve pişirir.\nMalzeme ön hazırlığını (doğrama, marine, sos) yapar.\nPorsiyon ve sunum standartlarına uyar.\nGıda güvenliği ve hijyen kurallarını uygular.\nÇalışma alanını ve ekipmanı temiz tutar." },
  { ad: "AŞÇIBAŞI", renk: "#b26a00", isTanimi: "Mutfağı yönetir, menüyü planlar.\nMalzeme ihtiyacını belirler, stok ve israfı takip eder.\nMutfak personelinin görev dağılımını yapar ve eğitir.\nYemek kalitesini, hijyeni ve gıda güvenliği kurallarını denetler." },
  { ad: "TEMİZLİK PERSONELİ", renk: "#00838f", isTanimi: "Salon, ofis, ortak alan ve tuvaletlerin temizliğini yapar.\nTemizlik malzemelerini doğru ve güvenli kullanır.\nÇöpleri toplar ve ayrıştırır.\nTemizlik çizelgesine uyar, eksik ve arızaları bildirir." }
];
let unSecili = null;

function unFotoKucult(dosya) {
  return new Promise((ok, hata) => {
    const img = new Image(), url = URL.createObjectURL(dosya);
    img.onload = () => { const s = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.75)); };
    img.onerror = () => { URL.revokeObjectURL(url); hata(new Error("Fotoğraf okunamadı.")); };
    img.src = url;
  });
}
function unFoto(id) { return (V.uniforma_foto && V.uniforma_foto[id]) || ""; }
function unListe() { return V.uniforma.slice().sort((a, b) => (a.sira || 0) - (b.sira || 0) || a.ad.localeCompare(b.ad, "tr")); }
function unMaddeler(t) { return String(t || "").split(/\r?\n/).map(s => s.replace(/^[-•*\d.)\s]+/, "").trim()).filter(Boolean); }

SAYFALAR.uniforma = function () {
  if (!V.uniforma_foto || Array.isArray(V.uniforma_foto)) V.uniforma_foto = {};
  const l = unListe();
  $("#icerik").innerHTML = '<div class="ust"><h1>👔 Üniformalar ve iş tanımları</h1>' +
    (l.length ? '<button id="unSunumB" class="ana">🎞 Sunumu başlat</button><button id="unPdf">🖨 PDF</button>' : "") + '<button id="unYeni">+ Branş ekle</button></div>' +
    (l.length ? "" : '<div class="kutu">Henüz branş yok. <button class="ana" id="unTaslak">Garson, Şef Garson, Komi, Aşçı, Aşçıbaşı, Temizlik ile başla</button><div class="not" style="margin-top:6px">İş tanımları taslak olarak gelir, her branşta düzeltebilirsin. Fotoğrafları sen eklersin.</div></div>') +
    '<div class="un-izgara">' + l.map(b => { const f = unFoto((b.fotolar || [])[0]);
      return '<div class="un-kart" data-unk="' + b.id + '" style="--un-renk:' + esc(b.renk || "#0b4f8a") + '">' +
        (f ? '<div class="un-foto" style="background-image:url(' + f + ')"></div>' : '<div class="un-foto un-fotoyok">👔<span>Fotoğraf ekle</span></div>') +
        '<div class="un-govde"><b>' + esc(b.ad) + '</b><span class="not">' + (b.fotolar || []).length + " fotoğraf · " + (b.parcalar || []).filter(p => p.ad).length + " parça · " + unMaddeler(b.isTanimi).length + " görev</span></div></div>";
    }).join("") + "</div>";
  const s = $("#unSunumB"); if (s) s.onclick = () => unSunum(0);
  const p = $("#unPdf"); if (p) p.onclick = unPdf;
  $("#unYeni").onclick = () => unPencere(null);
  const t = $("#unTaslak"); if (t) t.onclick = async () => {
    V.uniforma = UN_TASLAK.map((x, i) => Object.assign({ id: i + 1, sira: i + 1, parcalar: [], not: "", fotolar: [] }, x));
    if (await kaydet("uniforma")) { bildir("Branşlar eklendi. Kartlara tıklayıp fotoğraf ve üniforma parçalarını gir."); SAYFALAR.uniforma(); } else V.uniforma = [];
  };
  $$("[data-unk]").forEach(k => k.onclick = () => unPencere(V.uniforma.find(b => b.id === +k.dataset.unk)));
};

/* ---- branş penceresi ---- */
function unPencere(b) {
  const yeni = !b;
  b = b ? JSON.parse(JSON.stringify(b)) : { ad: "", renk: "#0b4f8a", isTanimi: "", parcalar: [], not: "", fotolar: [], sira: (V.uniforma.length + 1) };
  if (!b.parcalar.length) b.parcalar = [{ ad: "", ozellik: "" }];
  const yeniFoto = {};   // bu pencerede eklenen fotoğraflar (kaydedilene kadar)
  const ciz = () => {
    pencereAc("<h2>" + (yeni ? "+ Yeni branş" : "👔 " + esc(b.ad)) + '</h2><div class="un-pencere"><div>' +
      '<div class="un-fotolar">' + b.fotolar.map((id, i) => '<div class="un-kucuk"><img src="' + (yeniFoto[id] || unFoto(id)) + '">' +
        '<div><button class="kucuk" data-unsol="' + i + '" title="Öne al">◀</button><button class="kucuk tehlike" data-unsil="' + i + '" title="Kaldır">✕</button></div></div>').join("") +
      '<label class="un-ekle">📷 Fotoğraf ekle<input type="file" id="unDosya" accept="image/*" multiple hidden></label></div>' +
      '<div class="not">İlk fotoğraf kapak olur. Ön, arka, detay fotoğrafı ekleyebilirsin.</div></div>' +
      '<div class="form" style="grid-template-columns:2fr 1fr"><div><label>Branş adı</label><input id="unAd" value="' + esc(b.ad) + '" placeholder="ör. GARSON"></div>' +
      '<div><label>Renk (sunumda)</label><input id="unRenk" type="color" value="' + esc(b.renk || "#0b4f8a") + '" style="height:38px"></div>' +
      '<div class="tam"><label>Üniforma parçaları</label><div id="unParcalar">' + b.parcalar.map((p, i) => '<div class="un-parca"><input data-upa="' + i + '" value="' + esc(p.ad) + '" placeholder="Parça (ör. Gömlek)">' +
        '<input data-upo="' + i + '" value="' + esc(p.ozellik) + '" placeholder="Renk / kumaş / özellik (ör. Beyaz, uzun kollu, pamuk)"><button class="kucuk tehlike" data-upx="' + i + '">✕</button></div>').join("") +
      '</div><button class="kucuk" id="unParcaEkle">+ Parça</button></div>' +
      '<div class="tam"><label>İş tanımı (her satır bir görev)</label><textarea id="unIs" rows="7">' + esc(b.isTanimi) + "</textarea></div>" +
      '<div class="tam"><label>Not (beden, adet, tedarik vb.)</label><input id="unNot" value="' + esc(b.not || "") + '"></div></div></div>' +
      '<div class="pencere-alt">' + (yeni ? "" : '<button class="tehlike sol" id="unSil">🗑 Branşı sil</button>') + '<button id="unIptal">Vazgeç</button><button class="ana" id="unKaydet">Kaydet</button></div>');
    $("#pencereKutu").classList.add("pk-genis");
    const oku = () => { b.ad = $("#unAd").value; b.renk = $("#unRenk").value; b.isTanimi = $("#unIs").value; b.not = $("#unNot").value;
      b.parcalar = $$("[data-upa]").map(x => ({ ad: x.value, ozellik: $('[data-upo="' + x.dataset.upa + '"]').value })); };
    $("#unDosya").onchange = async e => { oku(); for (const f of Array.from(e.target.files || [])) { try { const id = "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); yeniFoto[id] = await unFotoKucult(f); b.fotolar.push(id); } catch (x) { bildir(x.message, true); } } ciz(); };
    $$("[data-unsol]").forEach(x => x.onclick = () => { oku(); const i = +x.dataset.unsol; if (i > 0) { const [f] = b.fotolar.splice(i, 1); b.fotolar.unshift(f); } ciz(); });
    $$("[data-unsil]").forEach(x => x.onclick = () => { oku(); b.fotolar.splice(+x.dataset.unsil, 1); ciz(); });
    $("#unParcaEkle").onclick = () => { oku(); b.parcalar.push({ ad: "", ozellik: "" }); ciz(); };
    $$("[data-upx]").forEach(x => x.onclick = () => { oku(); b.parcalar.splice(+x.dataset.upx, 1); if (!b.parcalar.length) b.parcalar.push({ ad: "", ozellik: "" }); ciz(); });
    $("#unIptal").onclick = pencereKapat;
    if (!yeni) $("#unSil").onclick = async () => {
      if (!confirm(b.ad + " branşı ve fotoğrafları silinsin mi?")) return;
      const eski = V.uniforma.find(x => x.id === b.id);
      V.uniforma = V.uniforma.filter(x => x.id !== b.id);
      (eski.fotolar || []).forEach(id => delete V.uniforma_foto[id]);
      if (await kaydet("uniforma")) { await kaydet("uniforma_foto"); pencereKapat(); bildir("Silindi."); SAYFALAR.uniforma(); }
    };
    $("#unKaydet").onclick = async () => {
      oku();
      b.ad = trBuyuk(b.ad.trim()); if (!b.ad) return bildir("Branş adını yaz.", true);
      b.parcalar = b.parcalar.map(p => ({ ad: p.ad.trim(), ozellik: p.ozellik.trim() })).filter(p => p.ad);
      const eski = yeni ? null : V.uniforma.find(x => x.id === b.id);
      const atilan = eski ? (eski.fotolar || []).filter(id => !b.fotolar.includes(id)) : [];
      const fotoDegisti = Object.keys(yeniFoto).length || atilan.length;
      Object.keys(yeniFoto).forEach(id => { if (b.fotolar.includes(id)) V.uniforma_foto[id] = yeniFoto[id]; });
      atilan.forEach(id => delete V.uniforma_foto[id]);
      if (fotoDegisti && !(await kaydet("uniforma_foto"))) return;
      if (yeni) { b.id = yeniId(V.uniforma); V.uniforma.push(b); } else Object.assign(eski, b);
      if (await kaydet("uniforma")) { pencereKapat(); bildir("Kaydedildi."); SAYFALAR.uniforma(); }
      else if (yeni) V.uniforma = V.uniforma.filter(x => x !== b);
    };
  };
  ciz();
}

/* ---- sunum ---- */
function unSlayt(b, no, top) {
  const f = b.fotolar || [], kapak = unFoto(f[0]), digerleri = f.slice(1, 5).map(unFoto).filter(Boolean);
  const is = unMaddeler(b.isTanimi), parca = (b.parcalar || []).filter(p => p.ad);
  return '<div class="un-slayt" style="--un-renk:' + esc(b.renk || "#0b4f8a") + '">' +
    '<div class="un-s-foto">' + (kapak ? '<img src="' + kapak + '">' : '<div class="un-s-bos">👔</div>') +
    (digerleri.length ? '<div class="un-s-kucukler">' + digerleri.map(u => '<img src="' + u + '">').join("") + "</div>" : "") + "</div>" +
    '<div class="un-s-metin"><div class="un-s-ust">' + esc(sef("sefAdi")) + " · TERZİHANE</div><h1>" + esc(b.ad) + "</h1>" +
    (parca.length ? '<h3>Üniforma</h3><ul class="un-s-parca">' + parca.map(p => "<li><b>" + esc(p.ad) + "</b>" + (p.ozellik ? "<span>" + esc(p.ozellik) + "</span>" : "") + "</li>").join("") + "</ul>" : "") +
    (is.length ? "<h3>İş tanımı</h3><ul>" + is.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul>" : "") +
    (b.not ? '<div class="un-s-not">' + esc(b.not) + "</div>" : "") +
    (no != null ? '<div class="un-s-no">' + no + " / " + top + "</div>" : "") + "</div></div>";
}
function unKapak() {
  return '<div class="un-slayt un-kapak"><div><div class="un-s-ust">' + esc(sef("sefAdi")) + '</div><h1>BRANŞ ÜNİFORMALARI<br>VE İŞ TANIMLARI</h1><p>Terzihane · ' + goster(bugun()) + "</p>" +
    '<div class="un-k-liste">' + unListe().map(b => '<span style="border-color:' + esc(b.renk || "#0b4f8a") + '">' + esc(b.ad) + "</span>").join("") + "</div></div></div>";
}
function unSunum(i) {
  const l = unListe(); if (!l.length) return;
  let d = document.getElementById("unSunum");
  if (!d) { d = document.createElement("div"); d.id = "unSunum"; document.body.appendChild(d); }
  const top = l.length;
  const goster_ = k => {
    i = Math.max(0, Math.min(top, k));
    d.innerHTML = (i === 0 ? unKapak() : unSlayt(l[i - 1], i, top)) +
      '<div class="un-s-dugme"><button data-us="-1">◀</button><span>' + (i === 0 ? "Kapak" : i + " / " + top) + '</span><button data-us="1">▶</button><button data-us="x" title="Kapat (Esc)">✕</button></div>';
    d.querySelectorAll("[data-us]").forEach(x => x.onclick = e => { e.stopPropagation(); x.dataset.us === "x" ? kapat() : goster_(i + +x.dataset.us); });
  };
  const tus = e => { if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") goster_(i + 1); else if (e.key === "ArrowLeft" || e.key === "PageUp") goster_(i - 1); else if (e.key === "Escape") kapat(); };
  const kapat = () => { document.removeEventListener("keydown", tus, true); d.remove(); try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} };
  document.addEventListener("keydown", tus, true);
  try { d.requestFullscreen && d.requestFullscreen().catch(() => {}); } catch (e) {}
  goster_(i);
}
function unPdfStil() {
  return ".un-slayt{width:277mm;height:190mm;display:flex;gap:8mm;page-break-after:always;font-family:Arial,sans-serif;color:#1d2733;overflow:hidden;box-sizing:border-box;padding:4mm;border-top:3mm solid var(--un-renk,#0b4f8a)}" +
    ".un-s-foto{flex:0 0 46%;display:flex;flex-direction:column;gap:3mm}.un-s-foto>img{width:100%;height:140mm;object-fit:contain;background:#f3f5f8;border-radius:3mm}.un-s-kucukler{display:flex;gap:3mm}.un-s-kucukler img{flex:1;min-width:0;height:38mm;object-fit:contain;border-radius:2mm}" +
    ".un-s-bos{height:140mm;display:flex;align-items:center;justify-content:center;font-size:60pt;background:#f3f5f8}.un-s-metin{flex:1;font-size:11pt}.un-s-ust{font-size:9pt;color:#66727f;letter-spacing:1px}" +
    ".un-s-metin h1{font-size:26pt;margin:2mm 0 5mm;color:var(--un-renk,#0b4f8a)}.un-s-metin h3{font-size:12pt;margin:4mm 0 2mm;border-bottom:1px solid #ddd;padding-bottom:1mm}.un-s-metin li{margin:1.2mm 0}.un-s-parca span{color:#555;margin-left:2mm}.un-s-parca span:before{content:'– '}" +
    ".un-s-not{margin-top:4mm;font-size:9.5pt;color:#555;font-style:italic}.un-s-no{display:none}.un-kapak{align-items:center;justify-content:center;text-align:center}.un-kapak h1{font-size:30pt;color:#0b4f8a}.un-k-liste span{display:inline-block;margin:1.5mm;padding:1.5mm 4mm;border:1.5pt solid;border-radius:10mm;font-weight:bold}";
}
function unPdf() {
  tgYazdir("ÜNİFORMA VE İŞ TANIMLARI " + goster(bugun()), "<style>" + unPdfStil() + "</style>" + unKapak() + unListe().map(b => unSlayt(b)).join(""), false);
}
/* Yazdırma penceresi açmadan PDF dosyası indirir (şef sayfası); çizim saha.js sahaPdfUret */
async function unPdfIndir(ilerleme) {
  const blob = await sahaPdfUret([unKapak()].concat(unListe().map(b => unSlayt(b))).map(s => '<div style="padding:38px">' + s + "</div>"), unPdfStil(), ilerleme);
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ÜNİFORMALAR VE İŞ TANIMLARI " + goster(bugun()) + ".pdf";
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
