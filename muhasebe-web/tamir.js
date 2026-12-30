/* TEKNİK PANEL — TAMİR TAKİP (2026-12-12, Fatih: tesislerden tamire gelen bulaşık/kahve makinesi, salep kazanı vb.
   her malzemeye numara verilir, ELLE etikete yazılıp yapıştırılır; tekrar geldiğinde önceki tamirler görünür; fotoğraflı.
   Parçalar sadece yazılır, depodan düşülmez.)
   Veri: tamir [{id, no, cins, marka, model, seriNo, tesis, aciklama, foto, gelisler:[{id, tarih, tesis, getiren, ariza,
                 islem, parcalar, usta, durum, teslimTarih, teslimAlan, fotolar:[]}]}]
         tamir_foto {fotoId: dataURL} (640 px küçültülmüş; ortak veride Supabase'e gitmez, 17-TAMİR TAKİP/FOTOĞRAFLAR içine JPG: DK.FOTO) */
"use strict";

const TM_DURUM = ["GELDİ", "TAMİRDE", "PARÇA BEKLİYOR", "HAZIR", "TESLİM EDİLDİ", "DEPOYA ALINDI", "HURDA"];
const TM_RENK = { "GELDİ": "cz-turuncu", "TAMİRDE": "cz-mavi", "PARÇA BEKLİYOR": "cz-turuncu", "HAZIR": "cz-yesil", "TESLİM EDİLDİ": "cz-gri", "DEPOYA ALINDI": "tm-depo-rozet", "HURDA": "tm-hurda-rozet" };
function tmHurda(m) { const g = tmSon(m); return !!g && g.durum === "HURDA"; }
/* Tamir edilip tesise gönderilmeyen, depoya alınanlar (Fatih 2026-12-12d) */
function tmDepoda(m) { const g = tmSon(m); return !!g && g.durum === "DEPOYA ALINDI"; }
const TM_KAPALI = ["TESLİM EDİLDİ", "DEPOYA ALINDI", "HURDA"];
let tmSekme = "atolye", tmAra = "";

function tmNo(n) { return "T-" + String(n).padStart(4, "0"); }
/* Etiket = cinse göre harf + o harfin sıra no (Fatih 2026-12-12b): BULAŞIK MAKİNESİ → BM-001. Harfsiz eski kayıtlar T-0001 kalır. */
function tmHarfi(cins) {
  const k = trBuyuk(cins).replace(/[^A-ZÇĞİÖŞÜ]+/g, " ").trim().split(" ").filter(Boolean);
  return !k.length ? "" : k.length > 1 ? k[0][0] + k[1][0] : k[0].slice(0, 2);
}
function tmEt(m) { return m.harf ? m.harf + "-" + String(m.no).padStart(3, "0") : tmNo(m.no); }
function tmSiradaki(harf) { return V.tamir.filter(m => (m.harf || "T") === (harf || "T")).reduce((x, m) => Math.max(x, +m.no || 0), 0) + 1; }
/* "bm3", "BM-003", "12" → {h, n} */
function tmKodCoz(s) { const m = trBuyuk(s).replace(/[\s-]/g, "").match(/^([A-ZÇĞİÖŞÜ]{0,3})0*(\d+)$/); return m ? { h: m[1] || null, n: +m[2] } : null; }
function tmKodUyar(m, k) { return !!k && m.no === k.n && (!k.h || (m.harf || "T") === k.h); }
function tmSon(m) { return (m.gelisler || [])[(m.gelisler || []).length - 1] || null; }
function tmAcik(m) { const g = tmSon(m); return !!g && !TM_KAPALI.includes(g.durum); }
function tmFoto(id) { return id && V.tamir_foto && V.tamir_foto[id] || ""; }
function tmBaslik(m) { return [m.cins, m.marka].filter(Boolean).join(" · "); }
function tmGun(t) { if (!t) return 0; return Math.max(0, Math.round((tarihNesne(bugun()) - tarihNesne(t)) / 864e5)); }
/* "12", "t12", "T-0012" → 12 */
function tmTesisler() {
  return [...new Set([...(V.tesisler || []).map(t => t.ad), ...V.tamir.map(m => m.tesis), ...V.tamir.flatMap(m => (m.gelisler || []).map(g => g.tesis))].filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "tr"));
}

SAYFALAR.tamir = function () {
  if (!V.tamir_foto || Array.isArray(V.tamir_foto)) V.tamir_foto = {};
  const ic = $("#icerik"), hepsi = V.tamir;
  const a = trKucuk(tmAra.trim()), kod = tmKodCoz(tmAra);
  const ara = m => !a || tmKodUyar(m, kod) ||
    trKucuk([tmEt(m), m.cins, m.marka, m.model, m.seriNo, m.tesis, m.aciklama, ...(m.gelisler || []).map(g => [g.tesis, g.ariza, g.islem, g.parcalar, g.usta].join(" "))].join(" ")).includes(a);
  const sek = { atolye: hepsi.filter(tmAcik), teslim: hepsi.filter(m => !tmAcik(m) && !tmHurda(m) && !tmDepoda(m)), depo: hepsi.filter(tmDepoda), hurda: hepsi.filter(tmHurda), tum: hepsi };
  const liste = (a ? hepsi : sek[tmSekme]).filter(ara).sort((x, y) => {
    const gx = tmSon(x), gy = tmSon(y);
    return tmSekme === "atolye" && !a ? (gx && gy ? tarihNesne(gx.tarih) - tarihNesne(gy.tarih) : 0) : y.id - x.id;
  });
  ic.innerHTML = '<div class="ust"><h1>🔧 Tamir Takip</h1><button class="ana" id="tmYeni">+ Yeni malzeme geldi</button></div>' +
    '<div class="tm-ara"><input id="tmAra" placeholder="Etiket no yaz (ör. BM-3) ya da cihaz / tesis ara…" value="' + esc(tmAra) + '">' +
    '<span class="not">Etiketteki numarayı yazıp Enter\'a bas: kart açılır.</span></div>' +
    (a ? '<div class="not" style="margin:0 0 8px">Arama sonucu: ' + liste.length + " malzeme</div>" :
      '<div class="sekmeler" style="margin-bottom:12px">' + [["atolye", "🔧 Atölyede"], ["teslim", "✔ Teslim edilen"], ["depo", "📦 Depoda"], ["hurda", "🗑 Hurda"], ["tum", "Tümü"]].map(s =>
        '<button data-tms="' + s[0] + '"' + (s[0] === tmSekme ? ' class="secili"' : "") + ">" + s[1] + " (" + sek[s[0]].length + ")</button>").join("") + "</div>") +
    (liste.length ? '<div class="cz-izgara">' + liste.map(m => {
      const g = tmSon(m), f = tmFoto(m.foto), acik = tmAcik(m), gun = acik && g ? tmGun(g.tarih) : 0;
      return '<div class="cz-kart' + (tmHurda(m) ? " tm-kart-hurda" : "") + '" data-tmid="' + m.id + '">' +
        (f ? '<div class="cz-foto" style="background-image:url(' + f + ')"></div>' : '<div class="cz-foto cz-fotoyok">🔧</div>') +
        '<div class="cz-govde"><div class="cz-ust"><span class="tm-no">' + tmEt(m) + "</span>" +
        (g ? '<span class="cz-rozet ' + (TM_RENK[g.durum] || "cz-gri") + '">' + esc(g.durum) + "</span>" : "") + "</div>" +
        '<b class="cz-ad">' + esc(tmBaslik(m) || "—") + "</b>" +
        (g && g.ariza ? '<div class="cz-ack">' + esc(g.ariza) + "</div>" : "") +
        '<div class="cz-yer">📍 ' + esc((g && g.tesis) || m.tesis || "—") + " · " + (m.gelisler || []).length + ". geliş" +
        (acik ? ' · <span class="' + (gun > 15 ? "tm-gec" : "") + '">' + gun + " gündür burada</span>" : "") + "</div></div></div>";
    }).join("") + "</div>" : '<div class="kutu bos">' + (hepsi.length ? "Bu seçimde malzeme yok." : "Henüz kayıt yok. Tamire bir malzeme gelince <b>+ Yeni malzeme geldi</b> ile başla.") + "</div>");
  $("#tmYeni").onclick = () => tmYeniPencere();
  $$("[data-tms]").forEach(b => b.onclick = () => { tmSekme = b.dataset.tms; SAYFALAR.tamir(); });
  const inp = $("#tmAra");
  inp.oninput = e => { tmAra = e.target.value; const p = e.target.selectionStart; SAYFALAR.tamir(); const i = $("#tmAra"); i.focus(); i.setSelectionRange(p, p); };
  inp.onkeydown = e => {
    if (e.key !== "Enter") return;
    const k = tmKodCoz(inp.value), es = k ? V.tamir.filter(x => tmKodUyar(x, k)) : [];
    if (es.length === 1) tmKart(es[0]); else if (liste.length === 1) tmKart(liste[0]);
    else if (k && !es.length) bildir(inp.value.trim().toLocaleUpperCase("tr-TR") + " numaralı kayıt yok.", true);
    else if (es.length > 1) bildir("Bu numara birden çok harfte var; harfiyle yaz (ör. BM-" + k.n + ").", true);
  };
  $$("[data-tmid]").forEach(k => k.onclick = () => tmKart(V.tamir.find(m => m.id === +k.dataset.tmid)));
};

/* ---- ortak form parçaları ---- */
function tmFotoAlani(id, baslik) {
  return '<div class="cz-pfoto"><div id="' + id + 'G"></div><div><button class="kucuk" id="' + id + 'S">📷 ' + baslik + '</button> <button class="kucuk tehlike" id="' + id + 'X" hidden>✕</button></div>' +
    '<input type="file" accept="image/*" id="' + id + 'D" hidden></div>';
}
function tmFotoBagla(id, ilk, degisti) {
  let deger = ilk || "";
  const ciz = () => { $("#" + id + "G").innerHTML = deger ? '<img src="' + deger + '" class="cz-buyuk">' : '<div class="cz-buyuk cz-fotoyok">📷</div>'; $("#" + id + "X").hidden = !deger; };
  ciz();
  $("#" + id + "S").onclick = () => $("#" + id + "D").click();
  $("#" + id + "D").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { deger = await czFotoKucult(f, 640); degisti(deger); ciz(); } catch (er) { bildir(er.message, true); } };
  $("#" + id + "X").onclick = () => { deger = ""; degisti(""); ciz(); };
}
function tmGelisAlanlari(g) {
  const v = g || { tarih: bugun(), durum: "GELDİ" };
  const al = (ad, et, ek) => "<label" + (ek || "") + ">" + et + '<input name="' + ad + '" value="' + esc(v[ad] || "") + '"' + (ad === "tesis" ? ' list="tmTL"' : ad === "usta" ? ' list="tmUL"' : "") + "></label>";
  return '<label>Geliş tarihi<input name="tarih" type="date" value="' + esc(v.tarih || "") + '"></label>' + al("tesis", "Gönderen tesis") + al("getiren", "Getiren kişi") +
    '<label>Durum<select name="durum">' + TM_DURUM.map(d => "<option" + (d === v.durum ? " selected" : "") + ">" + d + "</option>").join("") + "</select></label>" +
    '<label class="tam">Arıza (ne şikâyetle geldi)<textarea name="ariza" rows="2">' + esc(v.ariza || "") + "</textarea></label>" +
    '<label class="tam">Yapılan işlem<textarea name="islem" rows="2">' + esc(v.islem || "") + "</textarea></label>" +
    al("parcalar", "Değişen parçalar", ' class="tam"') + al("usta", "Tamiri yapan usta") +
    '<label>Teslim tarihi<input name="teslimTarih" type="date" value="' + esc(v.teslimTarih || "") + '"></label>' + al("teslimAlan", "Teslim alan") +
    '<datalist id="tmTL">' + tmTesisler().map(t => '<option value="' + esc(t) + '">').join("") + "</datalist>" +
    '<datalist id="tmUL">' + [...new Set([...V.personel.filter(p => p.aktif !== false).map(p => p.ad), ...V.tamir.flatMap(m => (m.gelisler || []).map(g => g.usta))].filter(Boolean))].map(u => '<option value="' + esc(u) + '">').join("") + "</datalist>";
}
function tmGelisOku(sec, g) {
  for (const el of $$(sec + " [name]")) {
    const n = el.name, val = el.value.trim();
    g[n] = n === "tarih" || n === "teslimTarih" ? val : ["ariza", "islem", "parcalar"].includes(n) ? val : trBuyuk(val);
  }
  if (g.teslimTarih && !TM_KAPALI.includes(g.durum)) g.durum = "TESLİM EDİLDİ";
  return g;
}
async function tmFotoKaydet(fotolar) {   // {id: dataURL | ""}
  const ids = Object.keys(fotolar); if (!ids.length) return true;
  ids.forEach(id => { if (fotolar[id]) V.tamir_foto[id] = fotolar[id]; else delete V.tamir_foto[id]; });
  return await kaydet("tamir_foto");
}

/* ---- yeni malzeme: cihaz bilgisi + ilk geliş ---- */
function tmYeniPencere() {
  let foto = null, harf = "", elle = false;
  const etiket = () => harf ? harf + "-" + String(tmSiradaki(harf)).padStart(3, "0") : "—";
  pencereAc('<h2>+ Yeni malzeme geldi</h2><div class="tm-etiket">Etikete yaz: <b id="tmEtk">—</b>' +
    '<label class="tm-harf">Harf <input id="tmHarf" maxlength="3" placeholder="BM"></label><span class="not">Harf cinsten kendiliğinden gelir, istersen değiştir.</span></div>' +
    '<div class="cz-pencere">' + tmFotoAlani("tmF", "Fotoğraf ekle") + '<div><div class="form" id="tmCihaz">' +
    '<label>Cins<input name="cins" list="tmCL" placeholder="Bulaşık makinesi, salep kazanı…"></label><label>Marka<input name="marka"></label>' +
    '<label>Model<input name="model"></label><label>Seri no<input name="seriNo"></label>' +
    '<label class="tam">Not (ayırt edici özellik)<input name="aciklama" placeholder="Ör. sol yanı ezik, 3 gözlü"></label></div>' +
    '<h3 class="tm-h3">Bu gelişin bilgileri</h3><div class="form" id="tmGelis">' + tmGelisAlanlari(null) + "</div></div></div>" +
    '<datalist id="tmCL">' + [...new Set(["BULAŞIK MAKİNESİ", "KAHVE MAKİNESİ", "SALEP KAZANI", "ÇAY KAZANI", "TOST MAKİNESİ", "BENMARİ", "FRİTÖZ", "MİKSER", "SEMAVER", ...V.tamir.map(m => m.cins)].filter(Boolean))].map(c => '<option value="' + esc(c) + '">').join("") + "</datalist>" +
    '<div class="pencere-alt"><button id="tmIptal">Vazgeç</button><button class="ana" id="tmKaydet">Kaydet</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  tmFotoBagla("tmF", "", d => foto = d);
  const yenile = () => { $("#tmEtk").textContent = etiket(); };
  $('#tmCihaz [name="cins"]').oninput = e => { if (!elle) { harf = tmHarfi(e.target.value); $("#tmHarf").value = harf; } yenile(); };
  $("#tmHarf").oninput = e => { harf = trBuyuk(e.target.value).replace(/[^A-ZÇĞİÖŞÜ]/g, "").slice(0, 3); e.target.value = harf; elle = !!harf; yenile(); };
  $("#tmIptal").onclick = pencereKapat;
  $("#tmKaydet").onclick = async () => {
    const m = { id: yeniId(V.tamir), foto: "", gelisler: [] };
    for (const el of $$("#tmCihaz [name]")) m[el.name] = el.name === "aciklama" ? el.value.trim() : trBuyuk(el.value.trim());
    if (!m.cins) return bildir("Cinsini yaz (ör. bulaşık makinesi).", true);
    if (!harf) return bildir("Etiket harfini yaz.", true);
    m.harf = harf; m.no = tmSiradaki(harf);
    const g = tmGelisOku("#tmGelis", { id: 1, fotolar: [] });
    if (!g.tarih) return bildir("Geliş tarihini seç.", true);
    m.tesis = g.tesis;
    const fk = {};
    if (foto) { m.foto = "t" + m.id + "_" + Date.now().toString(36); fk[m.foto] = foto; }
    m.gelisler.push(g); V.tamir.push(m);
    if (!(await tmFotoKaydet(fk))) { V.tamir.pop(); return; }
    if (await kaydet("tamir")) { pencereKapat(); SAYFALAR.tamir(); tmKart(m); bildir(tmEt(m) + " kaydedildi. Etikete " + tmEt(m) + " yaz."); }
    else V.tamir.pop();
  };
  tmKoru("#tmKaydet");
}

/* Kaydet'e üst üste basılınca aynı kayıt iki kez girmesin (Fatih 2026-12-12c): iş bitene kadar düğme kilitli. */
function tmKoru(sec) {
  const b = $(sec); if (!b || !b.onclick) return;
  const f = b.onclick;
  b.onclick = async e => {
    if (b.disabled) return;
    const y = b.textContent; b.disabled = true; b.textContent = "Kaydediliyor…";
    try { await f(e); } finally { if (document.body.contains(b)) { b.disabled = false; b.textContent = y; } }
  };
}

/* ---- malzeme kartı: bilgi + tüm gelişler ---- */
function tmKart(m) {
  if (!m) return;
  const gl = (m.gelisler || []).slice().reverse();
  pencereAc('<h2>🔧 ' + esc(tmBaslik(m)) + '</h2><div class="tm-etiket">Etiket no: <b>' + tmEt(m) + "</b>" + (tmHurda(m) ? ' <span class="tm-hurda-et">HURDA</span>' : "") + ((m.gelisler || []).length > 1 ? ' <span class="tm-kez">' + m.gelisler.length + ". kez geldi</span>" : "") + "</div>" +
    '<div class="cz-pencere"><div class="cz-pfoto">' + (tmFoto(m.foto) ? '<img src="' + tmFoto(m.foto) + '" class="cz-buyuk">' : '<div class="cz-buyuk cz-fotoyok">🔧</div>') +
    '<table class="tm-bilgi">' + [["Cins", m.cins], ["Marka", m.marka], ["Model", m.model], ["Seri no", m.seriNo], ["Tesis", m.tesis], ["Not", m.aciklama]].filter(x => x[1]).map(x => "<tr><td>" + x[0] + "</td><td>" + esc(x[1]) + "</td></tr>").join("") + "</table>" +
    '<button class="kucuk" id="tmBilgi">✎ Bilgileri düzelt</button></div>' +
    '<div><div class="ust" style="margin:0 0 8px"><h3 class="tm-h3" style="margin:0">Tamir geçmişi</h3>' +
    (tmAcik(m) ? "" : '<button class="ana" id="tmTekrar">↩ Tekrar geldi</button>') + "</div>" +
    gl.map(g => {
      const i = m.gelisler.indexOf(g) + 1;
      return '<div class="tm-gelis' + (TM_KAPALI.includes(g.durum) ? "" : " tm-gelis-acik") + '"><div class="tm-gust"><b>' + i + ". geliş · " + esc(goster(g.tarih) || "—") + "</b>" +
        '<select class="cz-rozet tm-durum-sec ' + (TM_RENK[g.durum] || "cz-gri") + '" data-tmd="' + g.id + '" title="Durumu değiştir">' +
        TM_DURUM.map(d => "<option" + (d === g.durum ? " selected" : "") + ">" + d + "</option>").join("") + "</select>" +
        '<button class="kucuk" data-tmg="' + g.id + '">✎ Düzenle</button></div>' +
        '<div class="tm-satir">' + [["Tesis", g.tesis], ["Getiren", g.getiren], ["Arıza", g.ariza], ["Yapılan işlem", g.islem], ["Değişen parçalar", g.parcalar], ["Usta", g.usta],
          ["Teslim", [goster(g.teslimTarih), g.teslimAlan].filter(Boolean).join(" · ")]].filter(x => x[1]).map(x => "<div><span>" + x[0] + "</span>" + esc(x[1]) + "</div>").join("") + "</div>" +
        ((g.fotolar || []).filter(tmFoto).length ? '<div class="tm-fotolar">' + g.fotolar.filter(tmFoto).map(f => '<img src="' + tmFoto(f) + '">').join("") + "</div>" : "") + "</div>";
    }).join("") + "</div></div>" +
    '<div class="pencere-alt"><button class="tehlike sol" id="tmSil">🗑 Kaydı sil</button><button id="tmKapat">Kapat</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  $("#tmKapat").onclick = pencereKapat;
  $("#tmBilgi").onclick = () => tmBilgiPencere(m);
  const t = $("#tmTekrar"); if (t) t.onclick = () => tmGelisPencere(m, null);
  $$("[data-tmg]").forEach(b => b.onclick = () => tmGelisPencere(m, m.gelisler.find(g => g.id === +b.dataset.tmg)));
  /* Durum rozetinden doğrudan güncelle (Fatih 2026-12-12e); teslimde tarih boşsa bugün yazılır */
  $$("[data-tmd]").forEach(s => s.onchange = async () => {
    const g = m.gelisler.find(x => x.id === +s.dataset.tmd); if (!g) return;
    const eski = { durum: g.durum, teslimTarih: g.teslimTarih };
    g.durum = s.value; if (g.durum === "TESLİM EDİLDİ" && !g.teslimTarih) g.teslimTarih = bugun();
    s.disabled = true;
    if (await kaydet("tamir")) { bildir(tmEt(m) + ": " + g.durum); SAYFALAR.tamir(); tmKart(m); }
    else { Object.assign(g, eski); s.value = eski.durum; s.disabled = false; }
  });
  $$(".tm-fotolar img").forEach(im => im.onclick = () => window.open().document.write('<img src="' + im.src + '" style="max-width:100%">'));
  $("#tmSil").onclick = async () => {
    if (!confirm(tmEt(m) + " " + tmBaslik(m) + " ve bütün tamir geçmişi KALICI silinsin mi?")) return;
    const yedek = V.tamir; V.tamir = V.tamir.filter(x => x.id !== m.id);
    if (!(await kaydet("tamir"))) { V.tamir = yedek; return; }
    const fk = {}; [m.foto, ...(m.gelisler || []).flatMap(g => g.fotolar || [])].filter(Boolean).forEach(f => fk[f] = "");
    await tmFotoKaydet(fk); pencereKapat(); bildir("Silindi."); SAYFALAR.tamir();
  };
  tmKoru("#tmSil");
}

function tmBilgiPencere(m) {
  let foto, degisti = false;
  const al = (ad, et, ek) => "<label" + (ek || "") + ">" + et + '<input name="' + ad + '" value="' + esc(m[ad] || "") + '"></label>';
  pencereAc("<h2>✎ " + tmEt(m) + ' bilgileri</h2><div class="cz-pencere">' + tmFotoAlani("tmF", "Fotoğrafı değiştir") + '<div class="form" id="tmCihaz">' +
    al("cins", "Cins") + al("marka", "Marka") + al("model", "Model") + al("seriNo", "Seri no") + al("tesis", "Tesisi") + al("aciklama", "Not", ' class="tam"') + "</div></div>" +
    '<div class="pencere-alt"><button id="tmIptal">Vazgeç</button><button class="ana" id="tmKaydet">Kaydet</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  tmFotoBagla("tmF", tmFoto(m.foto), d => { foto = d; degisti = true; });
  $("#tmIptal").onclick = () => tmKart(m);
  $("#tmKaydet").onclick = async () => {
    for (const el of $$("#tmCihaz [name]")) m[el.name] = el.name === "aciklama" ? el.value.trim() : trBuyuk(el.value.trim());
    if (degisti) {
      const fk = {}; if (m.foto) fk[m.foto] = "";
      m.foto = foto ? "t" + m.id + "_" + Date.now().toString(36) : ""; if (foto) fk[m.foto] = foto;
      if (!(await tmFotoKaydet(fk))) return;
    }
    if (await kaydet("tamir")) { bildir("Kaydedildi."); SAYFALAR.tamir(); tmKart(m); }
  };
  tmKoru("#tmKaydet");
}

/* ---- geliş ekle / düzenle (en çok 3 fotoğraf) ---- */
function tmGelisPencere(m, g) {
  const yeni = !g, son = tmSon(m);
  const v = g || { tarih: bugun(), durum: "GELDİ", tesis: (son && son.tesis) || m.tesis };
  let fotolar = (v.fotolar || []).slice(); const fk = {};
  pencereAc("<h2>" + (yeni ? "↩ " + tmEt(m) + " tekrar geldi" : "✎ " + tmEt(m) + " · " + (m.gelisler.indexOf(g) + 1) + ". geliş") + "</h2>" +
    (yeni && son ? '<div class="tm-onceki">Son tamir (' + esc(goster(son.tarih)) + "): " + esc(son.islem || son.ariza || "—") + (son.parcalar ? " · Parça: " + esc(son.parcalar) : "") + "</div>" : "") +
    '<div class="form" id="tmGelis">' + tmGelisAlanlari(v) + '</div><div class="tm-fotolar" id="tmGF"></div>' +
    '<button class="kucuk" id="tmGFS">📷 Fotoğraf ekle (en çok 3)</button><input type="file" accept="image/*" multiple id="tmGFD" hidden>' +
    '<div class="pencere-alt">' + (yeni ? "" : '<button class="tehlike sol" id="tmGSil">🗑 Bu gelişi sil</button>') + '<button id="tmIptal">Vazgeç</button><button class="ana" id="tmKaydet">Kaydet</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  const ciz = () => { $("#tmGF").innerHTML = fotolar.map((f, i) => '<span class="tm-fk"><img src="' + (fk[f] || tmFoto(f)) + '"><button class="kucuk tehlike" data-fx="' + i + '">✕</button></span>').join("");
    $$("[data-fx]").forEach(b => b.onclick = () => { const f = fotolar.splice(+b.dataset.fx, 1)[0]; fk[f] = ""; ciz(); }); $("#tmGFS").hidden = fotolar.length >= 3; };
  ciz();
  $("#tmGFS").onclick = () => $("#tmGFD").click();
  $("#tmGFD").onchange = async e => {
    for (const f of [...e.target.files].slice(0, 3 - fotolar.length)) {
      try { const id = "g" + m.id + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); fk[id] = await czFotoKucult(f, 640); fotolar.push(id); } catch (er) { bildir(er.message, true); }
    }
    e.target.value = ""; ciz();
  };
  $("#tmIptal").onclick = () => tmKart(m);
  if (!yeni) $("#tmGSil").onclick = async () => {
    if (m.gelisler.length === 1) return bildir("Tek geliş var; kaydı silmek için kartta 'Kaydı sil'i kullan.", true);
    if (!confirm("Bu geliş kaydı silinsin mi?")) return;
    m.gelisler = m.gelisler.filter(x => x !== g); (g.fotolar || []).forEach(f => fk[f] = "");
    if (await kaydet("tamir")) { await tmFotoKaydet(fk); SAYFALAR.tamir(); tmKart(m); }
  };
  $("#tmKaydet").onclick = async () => {
    const h = tmGelisOku("#tmGelis", yeni ? { id: (m.gelisler || []).reduce((x, y) => Math.max(x, y.id), 0) + 1 } : g);
    if (!h.tarih) return bildir("Geliş tarihini seç.", true);
    h.fotolar = fotolar;
    const yaz = {}; Object.keys(fk).forEach(id => { if (!fk[id] || fotolar.includes(id)) yaz[id] = fk[id]; });
    if (!(await tmFotoKaydet(yaz))) return;
    if (yeni) m.gelisler.push(h);
    if (await kaydet("tamir")) { bildir("Kaydedildi."); SAYFALAR.tamir(); tmKart(m); }
    else if (yeni) m.gelisler.pop();
  };
  tmKoru("#tmKaydet"); tmKoru("#tmGSil");
}
