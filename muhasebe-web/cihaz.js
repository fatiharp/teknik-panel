/* TEKNİK PANEL — CİHAZ LİSTESİ (2026-12-02, Fatih: Atölye'nin Tuzla depo / klima / jeneratör listeleri)
   Veri: cihaz [{id, grup, no, kod, ad, marka, model, guc, seriNo, konum, durum, aciklama, foto}] ve
         cihaz_foto {fotoId: "data:image/jpeg;base64,..."} (küçültülmüş; ortak veride Supabase'e gitmez, 16-CİHAZLAR/FOTOĞRAFLAR içine JPG: DK.FOTO). */
"use strict";

const CZ_DURUM = ["SAĞLAM", "ARIZALI", "SERVİSTE", "HURDA"];
const CZ_RENK = { "SAĞLAM": "cz-yesil", "ARIZALI": "cz-turuncu", "SERVİSTE": "cz-mavi", "HURDA": "cz-gri" };
let czGrup = "", czDurum = "", czKonum = "", czAra = "";

function czFotoKucult(kaynak, boy) {   // File ya da data URL → küçük JPEG data URL
  return new Promise((ok, hata) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, (boy || 640) / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      ok(c.toDataURL("image/jpeg", 0.7));
      if (typeof kaynak !== "string") URL.revokeObjectURL(img.src);
    };
    img.onerror = () => hata(new Error("Fotoğraf okunamadı."));
    img.src = typeof kaynak === "string" ? kaynak : URL.createObjectURL(kaynak);
  });
}
function czFoto(c) { return c.foto && V.cihaz_foto && V.cihaz_foto[c.foto] || ""; }
function czBaslik(c) { return [c.ad, c.marka].filter(Boolean).join(" · "); }

SAYFALAR.cihaz = function () {
  if (!V.cihaz_foto || Array.isArray(V.cihaz_foto)) V.cihaz_foto = {};
  const ic = $("#icerik"), hepsi = V.cihaz;
  const gruplar = [...new Set(hepsi.map(c => c.grup).filter(Boolean))];
  if (czGrup && !gruplar.includes(czGrup)) czGrup = "";
  const g1 = hepsi.filter(c => !czGrup || c.grup === czGrup);
  const konumlar = [...new Set(g1.map(c => c.konum).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  if (czKonum && !konumlar.includes(czKonum)) czKonum = "";
  const g2 = g1.filter(c => !czKonum || c.konum === czKonum);
  const a = trKucuk(czAra.trim());
  const liste = g2.filter(c => (!czDurum || c.durum === czDurum) &&
    (!a || trKucuk([c.no, c.kod, c.ad, c.marka, c.model, c.guc, c.seriNo, c.konum, c.aciklama].join(" ")).includes(a)));
  const say = d => g2.filter(c => !d || c.durum === d).length;
  ic.innerHTML = '<div class="ust"><h1>🔌 Cihazlar</h1><button class="ana" id="czYeni">+ Cihaz ekle</button></div>' +
    (hepsi.length ? "" : '<div class="kutu">Henüz cihaz yok. Hazırlanan liste varsa yükle: <button id="czYukle">📂 Cihaz listesini yükle</button><input type="file" id="czDosya" accept=".json" hidden></div>') +
    '<div class="sekmeler" style="margin-bottom:10px"><button data-czg=""' + (!czGrup ? ' class="secili"' : "") + ">Tümü (" + hepsi.length + ")</button>" +
    gruplar.map(g => '<button data-czg="' + esc(g) + '"' + (g === czGrup ? ' class="secili"' : "") + ">" + esc(g) + " (" + hepsi.filter(c => c.grup === g).length + ")</button>").join("") + "</div>" +
    '<div class="ust cz-filtre"><div class="cz-durumlar">' + ["", ...CZ_DURUM].map(d =>
      '<button class="kucuk ' + (d ? CZ_RENK[d] : "") + (d === czDurum ? " secili" : "") + '" data-czd="' + d + '">' + (d || "Hepsi") + " <b>" + say(d) + "</b></button>").join("") + "</div>" +
    '<select id="czKonum" style="max-width:240px"><option value="">Tüm yerler</option>' + konumlar.map(k => '<option' + (k === czKonum ? " selected" : "") + ">" + esc(k) + "</option>").join("") + "</select>" +
    '<input id="czAra" placeholder="No, marka, model, seri no ara…" value="' + esc(czAra) + '" style="max-width:260px"></div>' +
    (liste.length ? '<div class="cz-izgara">' + liste.map(c => {
      const f = czFoto(c);
      return '<div class="cz-kart" data-czid="' + c.id + '">' +
        (f ? '<div class="cz-foto" style="background-image:url(' + f + ')"></div>' : '<div class="cz-foto cz-fotoyok">' + (c.grup === "JENERATÖR" ? "⚡" : "📷") + "</div>") +
        '<div class="cz-govde"><div class="cz-ust">' + (c.no ? '<span class="cz-no">No ' + esc(c.no) + "</span>" : "") + (c.kod ? '<span class="cz-no">' + esc(c.kod) + "</span>" : "") +
        '<span class="cz-rozet ' + (CZ_RENK[c.durum] || "cz-gri") + '">' + esc(c.durum || "—") + "</span></div>" +
        '<b class="cz-ad">' + esc(czBaslik(c)) + "</b>" +
        ((c.model || c.guc) ? '<div class="not">' + esc([c.guc, c.model].filter(x => x && x !== "-").join(" · ")) + "</div>" : "") +
        (c.aciklama ? '<div class="cz-ack">' + esc(c.aciklama) + "</div>" : "") +
        '<div class="cz-yer">📍 ' + esc(c.konum || "—") + "</div></div></div>";
    }).join("") + "</div>" : '<div class="kutu bos">Bu seçimde cihaz yok.</div>');
  $("#czYeni").onclick = () => czPencere(null);
  $$("[data-czg]").forEach(b => b.onclick = () => { czGrup = b.dataset.czg; czKonum = ""; SAYFALAR.cihaz(); });
  $$("[data-czd]").forEach(b => b.onclick = () => { czDurum = b.dataset.czd; SAYFALAR.cihaz(); });
  $("#czKonum").onchange = e => { czKonum = e.target.value; SAYFALAR.cihaz(); };
  $("#czAra").oninput = e => { czAra = e.target.value; const p = e.target.selectionStart; SAYFALAR.cihaz(); const i = $("#czAra"); i.focus(); i.setSelectionRange(p, p); };
  $$("[data-czid]").forEach(k => k.onclick = () => czPencere(V.cihaz.find(c => c.id === +k.dataset.czid)));
  const y = $("#czYukle"); if (y) { y.onclick = () => $("#czDosya").click(); $("#czDosya").onchange = e => czListeYukle(e.target.files[0]); }
};

/* ---- cihaz penceresi (ekle / düzelt / fotoğraf / sil) ---- */
function czPencere(c) {
  const yeni = !c, v = c || { grup: czGrup || "", konum: czKonum || "", durum: "SAĞLAM" };
  let yeniFoto = null, fotoSil = false;
  const dl = (id, alan) => '<datalist id="' + id + '">' + [...new Set(V.cihaz.map(x => x[alan]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr")).map(x => '<option value="' + esc(x) + '">').join("") + "</datalist>";
  const alan = (ad, et, ek) => "<label" + (ek || "") + ">" + et + '<input name="' + ad + '" value="' + esc(v[ad] || "") + '"' + (ad === "grup" ? ' list="czGL"' : ad === "konum" ? ' list="czKL"' : ad === "ad" ? ' list="czAL"' : "") + "></label>";
  pencereAc("<h2>" + (yeni ? "+ Cihaz ekle" : "🔌 " + esc(czBaslik(c))) + '</h2><div class="cz-pencere"><div class="cz-pfoto"><div id="czPF"></div>' +
    '<div><button id="czFotoSec" class="kucuk">📷 Fotoğraf ' + (czFoto(v) ? "değiştir" : "ekle") + '</button> <button id="czFotoSil" class="kucuk tehlike" title="Fotoğrafı kaldır"' + (czFoto(v) ? "" : " hidden") + ">✕</button></div>" +
    '<input type="file" id="czFotoDosya" accept="image/*" hidden></div><div class="form" id="czForm">' +
    alan("grup", "Grup") + alan("ad", "Cihaz adı") + alan("no", "No") + alan("kod", "Kod / mahal") + alan("marka", "Marka") + alan("model", "Model") +
    alan("guc", "Güç (BTU / KW / litre)") + alan("seriNo", "Seri no") + alan("konum", "Bulunduğu yer") +
    '<label>Durum<select name="durum">' + CZ_DURUM.map(d => "<option" + (d === v.durum ? " selected" : "") + ">" + d + "</option>").join("") + "</select></label>" +
    '<label class="tam">Açıklama / arıza<textarea name="aciklama" rows="3">' + esc(v.aciklama || "") + "</textarea></label></div></div>" +
    dl("czGL", "grup") + dl("czKL", "konum") + dl("czAL", "ad") +
    '<div class="pencere-alt">' + (yeni ? "" : '<button class="tehlike sol" id="czSil">🗑 Sil</button>') + '<button id="czIptal">Vazgeç</button><button class="ana" id="czKaydet">Kaydet</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  const fotoCiz = () => { const f = fotoSil ? "" : (yeniFoto || czFoto(v)); $("#czPF").innerHTML = f ? '<img src="' + f + '" class="cz-buyuk">' : '<div class="cz-buyuk cz-fotoyok">📷</div>'; $("#czFotoSil").hidden = !f; };
  fotoCiz();
  $("#czFotoSec").onclick = () => $("#czFotoDosya").click();
  $("#czFotoDosya").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { yeniFoto = await czFotoKucult(f); fotoSil = false; fotoCiz(); } catch (er) { bildir(er.message, true); } };
  $("#czFotoSil").onclick = () => { yeniFoto = null; fotoSil = true; fotoCiz(); };
  $("#czIptal").onclick = pencereKapat;
  if (!yeni) $("#czSil").onclick = async () => {
    if (!confirm(czBaslik(c) + (c.no ? " (No " + c.no + ")" : "") + " listeden silinsin mi?")) return;
    V.cihaz = V.cihaz.filter(x => x.id !== c.id);
    const fotoBaskasinda = c.foto && V.cihaz.some(x => x.foto === c.foto);
    if (await kaydet("cihaz")) {
      if (c.foto && !fotoBaskasinda && V.cihaz_foto[c.foto]) { delete V.cihaz_foto[c.foto]; await kaydet("cihaz_foto"); }
      pencereKapat(); bildir("Silindi."); SAYFALAR.cihaz();
    }
  };
  $("#czKaydet").onclick = async () => {
    const k = yeni ? { id: yeniId(V.cihaz), foto: "" } : c;
    for (const el of $$("#czForm [name]")) k[el.name] = el.name === "aciklama" ? el.value.trim() : trBuyuk(el.value.trim());
    if (!k.ad) return bildir("Cihaz adını yaz.", true);
    let fotoDegisti = false;
    if (yeniFoto) {
      if (!k.foto || V.cihaz.some(x => x !== k && x.foto === k.foto)) k.foto = "c" + k.id + "_" + Date.now().toString(36);   // ortak fotoğrafı ezme
      V.cihaz_foto[k.foto] = yeniFoto; fotoDegisti = true;
    } else if (fotoSil && k.foto) {
      if (!V.cihaz.some(x => x !== k && x.foto === k.foto)) delete V.cihaz_foto[k.foto];
      k.foto = ""; fotoDegisti = true;
    }
    if (yeni) V.cihaz.push(k);
    if (fotoDegisti && !(await kaydet("cihaz_foto"))) return;
    if (await kaydet("cihaz")) { pencereKapat(); bildir(yeni ? "Cihaz eklendi." : "Kaydedildi."); SAYFALAR.cihaz(); }
  };
}

/* ---- hazırlanan liste (Claude: {cihaz, foto}) — sadece liste boşken; fotoğraflar küçültülerek kaydedilir ---- */
async function czListeYukle(dosya) {
  if (!dosya) return;
  try {
    const j = JSON.parse(await dosya.text());
    if (!Array.isArray(j.cihaz)) throw new Error("Dosya biçimi tanınmadı.");
    if (V.cihaz.length) throw new Error("Zaten cihaz var, liste yüklenmedi.");
    const fotolar = Object.entries(j.foto || {});
    if (!confirm(j.cihaz.length + " cihaz ve " + fotolar.length + " fotoğraf yüklensin mi?")) return;
    const f = {};
    for (let i = 0; i < fotolar.length; i++) { bildir("Fotoğraflar hazırlanıyor… " + (i + 1) + "/" + fotolar.length); f[fotolar[i][0]] = await czFotoKucult(fotolar[i][1]); }
    V.cihaz_foto = f; V.cihaz = j.cihaz;
    if (await kaydet("cihaz_foto") && await kaydet("cihaz")) { bildir("Cihaz listesi yüklendi."); SAYFALAR.cihaz(); }
    else { V.cihaz = []; V.cihaz_foto = {}; }
  } catch (e) { bildir("Yüklenemedi: " + e.message, true); }
}
