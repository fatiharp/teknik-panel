/* TEKNİK PANEL — BİRİM İÇ TALEP (2026-12-02, Fatih: Atölye'nin "Birim İç Talep.xlsx" formları)
   Lojistik Destek Merkezi'ne (Birim İçi Talep) giden sarf/temizlik/çay ocağı talepleri. Form A4 yazdırılır (PDF), geçmiş tutulur.
   Veri: ic_talep [{id, tarih, bolum, kalemler:[{ad, miktar, aciklama}], imza1, imza2, kaynak}]
   İmzalar ayarlarda: icTalepImza1 (teslim eden), icTalepImza2 (teslim alan), icTalepBirim (talep eden birim). */
"use strict";

let itAra = "", itBas = "", itBit = "";
function itBirim() { return (V.ayarlar && V.ayarlar.icTalepBirim) || "Atölyeler Birim Şefliği"; }
function itImza(n) { return (V.ayarlar && V.ayarlar["icTalepImza" + n]) || ""; }

const IT_AYLAR = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];
let itBolum = "", itAcik = new Set();
SAYFALAR.ictalep = function () {
  const ic = $("#icerik"), a = trKucuk(itAra.trim());
  const tarihli = V.ic_talep.filter(t => (!itBas || (t.tarih || "") >= itBas) && (!itBit || (t.tarih || "") <= itBit) &&
    (!a || trKucuk([t.bolum, t.kalemler.map(k => k.ad + " " + k.aciklama).join(" ")].join(" ")).includes(a)));
  const bolSay = {}; tarihli.forEach(t => { const b = t.bolum || "DİĞER"; bolSay[b] = (bolSay[b] || 0) + 1; });
  const bolumler = Object.keys(bolSay).sort((x, y) => bolSay[y] - bolSay[x]);
  if (itBolum && !bolSay[itBolum]) itBolum = "";
  const liste = tarihli.filter(t => !itBolum || (t.bolum || "DİĞER") === itBolum)
    .sort((x, y) => String(y.tarih || "").localeCompare(String(x.tarih || "")) || y.id - x.id);
  const kalemSay = liste.reduce((s, t) => s + t.kalemler.length, 0);
  const aylar = []; liste.forEach(t => { const k = (t.tarih || "").slice(0, 7); let g = aylar[aylar.length - 1]; if (!g || g.k !== k) aylar.push(g = { k, l: [] }); g.l.push(t); });
  const ayAd = k => k ? IT_AYLAR[+k.slice(5, 7) - 1] + " " + k.slice(0, 4) : "TARİHSİZ";
  const ozet = t => { const l = t.kalemler.map(k => k.ad); return esc(l.slice(0, 3).join(", ")) + (l.length > 3 ? ' <span class="not">+' + (l.length - 3) + " daha</span>" : ""); };
  const detay = t => '<tr class="it-detay"><td></td><td colspan="4"><table class="it-ic"><thead><tr><th style="width:44px">Sıra</th><th>Ürün adı</th><th style="width:160px">Miktar / birim</th><th>Açıklama</th></tr></thead><tbody>' +
    t.kalemler.map((k, i) => "<tr><td>" + (i + 1) + "</td><td>" + esc(k.ad) + "</td><td><b>" + esc(k.miktar || "—") + "</b></td><td class=\"not\">" + esc(k.aciklama || "") + "</td></tr>").join("") +
    '</tbody></table><div class="it-dugmeler">' + (t.geldi ? '<span class="it-geldi">✔ Depoya alındı ' + goster(t.geldi) + "</span>" : '<button class="kucuk ana" data-itg="' + t.id + '">📥 Geldi, depoya al</button>') + ' <button class="kucuk" data-itp="' + t.id + '">🖨 Yazdır</button> <button class="kucuk" data-itc="' + t.id + '">⧉ Kopyala, yeni talep aç</button> <button class="kucuk" data-itd="' + t.id + '">✎ Düzelt</button> <button class="kucuk tehlike" data-its="' + t.id + '">🗑 Sil</button></div></td></tr>';
  ic.innerHTML = '<div class="ust"><h1>📝 Birim İç Talep</h1><button id="itImzalar">✎ Form bilgileri</button><button class="ana" id="itYeni">+ Yeni talep</button></div>' +
    (V.ic_talep.length ? "" : '<div class="kutu">Henüz talep yok. Eski Excel formları hazırlandıysa yükle: <button id="itYukle">📂 Eski talepleri yükle</button><input type="file" id="itDosya" accept=".json" hidden></div>') +
    '<div class="ust it-filtre"><input id="itAra" placeholder="Malzeme ya da bölüm ara (ör. çay, deterjan)…" value="' + esc(itAra) + '" style="max-width:300px">' +
    '<label class="not">Başlangıç <input type="date" id="itBas" value="' + esc(itBas) + '"></label><label class="not">Bitiş <input type="date" id="itBit" value="' + esc(itBit) + '"></label>' +
    '<button class="kucuk" data-itk="ay">Bu ay</button><button class="kucuk" data-itk="yil">Bu yıl</button><button class="kucuk" data-itk="">Tümü</button>' +
    '<span class="not">' + liste.length + " talep · " + kalemSay + " kalem</span></div>" +
    '<div class="sekmeler" style="margin-bottom:12px"><button data-itb=""' + (!itBolum ? ' class="secili"' : "") + ">Tüm bölümler (" + tarihli.length + ")</button>" +
    bolumler.map(b => '<button data-itb="' + esc(b) + '"' + (b === itBolum ? ' class="secili"' : "") + ">" + esc(b) + " (" + bolSay[b] + ")</button>").join("") + "</div>" +
    (liste.length ? '<div class="kutu" style="padding:0"><table class="tablo it-tablo"><thead><tr><th style="width:28px"></th><th style="width:110px">Tarih</th><th style="width:170px">Bölüm</th><th>Malzemeler</th><th style="width:80px" class="sag">Kalem</th></tr></thead><tbody>' +
      aylar.map(g => '<tr class="it-ay"><td colspan="5">📅 ' + ayAd(g.k) + ' <span class="not">· ' + g.l.length + " talep</span></td></tr>" +
        g.l.map(t => { const ac = itAcik.has(t.id);
          return '<tr class="tikla it-satir-ana' + (ac ? " acik" : "") + '" data-ita="' + t.id + '"><td class="it-ok">' + (ac ? "▾" : "▸") + "</td><td><b>" + (t.tarih ? goster(t.tarih) : "—") + '</b></td><td><span class="it-bolum">' + esc(t.bolum || "DİĞER") + "</span></td><td>" + ozet(t) +
            '</td><td class="sag">' + (t.geldi ? '<span class="it-geldi" title="Depoya alındı">✔</span> ' : "") + "<b>" + t.kalemler.length + "</b></td></tr>" + (ac ? detay(t) : ""); }).join("")).join("") +
      "</tbody></table></div>" : '<div class="kutu bos">Bu seçimde talep yok.</div>');
  $$("[data-itb]").forEach(b => b.onclick = () => { itBolum = b.dataset.itb; SAYFALAR.ictalep(); });
  $$("[data-ita]").forEach(r => r.onclick = () => { const id = +r.dataset.ita; itAcik.has(id) ? itAcik.delete(id) : itAcik.add(id); SAYFALAR.ictalep(); });
  $("#itYeni").onclick = () => itPencere(null);
  $("#itImzalar").onclick = itImzaPencere;
  $("#itAra").oninput = e => { itAra = e.target.value; const p = e.target.selectionStart; SAYFALAR.ictalep(); const i = $("#itAra"); i.focus(); i.setSelectionRange(p, p); };
  $("#itBas").onchange = e => { itBas = e.target.value; SAYFALAR.ictalep(); };
  $("#itBit").onchange = e => { itBit = e.target.value; SAYFALAR.ictalep(); };
  $$("[data-itk]").forEach(b => b.onclick = () => { const k = b.dataset.itk, bg = bugun(); itBas = k === "ay" ? bg.slice(0, 8) + "01" : k === "yil" ? bg.slice(0, 5) + "01-01" : ""; itBit = ""; SAYFALAR.ictalep(); });
  $$("[data-itp]").forEach(b => b.onclick = () => itYazdir(V.ic_talep.find(t => t.id === +b.dataset.itp)));
  $$("[data-itg]").forEach(b => b.onclick = async () => {
    const t = V.ic_talep.find(x => x.id === +b.dataset.itg); if (!t) return;
    if (typeof dpGelenPencere !== "function") return bildir("Depo bölümü yüklenmemiş.", true);
    if (window.sbGiris && !(await sbGiris())) return bildir("Depoya almak için önce ortak alana (Depo) giriş yap.", true);
    dpGelenPencere(t.kalemler.map(k => ({ ad: k.ad, miktar: k.miktar })), { kaynak: "Birim iç talep " + (t.tarih ? goster(t.tarih) : "") + (t.bolum ? " " + t.bolum : ""),
      bitince: async tarih => { t.geldi = tarih; if (await kaydet("ic_talep")) SAYFALAR.ictalep(); } });
  });
  $$("[data-itc]").forEach(b => b.onclick = () => { const t = V.ic_talep.find(x => x.id === +b.dataset.itc); itPencere(null, t); });
  $$("[data-itd]").forEach(b => b.onclick = () => itPencere(V.ic_talep.find(t => t.id === +b.dataset.itd)));
  $$("[data-its]").forEach(b => b.onclick = () => itSil(+b.dataset.its));
  const y = $("#itYukle"); if (y) { y.onclick = () => $("#itDosya").click(); $("#itDosya").onchange = e => itEskiYukle(e.target.files[0]); }
};

/* ---- yeni / düzelt / kopyala ---- */
function itPencere(t, kopya) {
  const yeni = !t, kaynak = t || kopya;
  const k0 = kaynak ? kaynak.kalemler.map(k => Object.assign({}, k)) : [{ ad: "", miktar: "", aciklama: "" }];
  const adlar = [...new Set(V.ic_talep.flatMap(x => x.kalemler.map(k => k.ad)))].sort((a, b) => a.localeCompare(b, "tr"));
  const bolumler = [...new Set(V.ic_talep.map(x => x.bolum).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const satir = k => '<div class="it-satir"><input class="itA" list="itAL" placeholder="Ürün adı" value="' + esc(k.ad) + '"><input class="itM" placeholder="Miktar / birim (ör. 10 PAKET)" value="' + esc(k.miktar) + '">' +
    '<input class="itC" placeholder="Açıklama" value="' + esc(k.aciklama) + '"><button class="itX kucuk" title="Satırı sil">✕</button></div>';
  pencereAc("<h2>" + (yeni ? "+ Yeni birim iç talep" : "✎ Talebi düzelt") + '</h2><div class="form">' +
    '<label>Talep tarihi<input type="date" id="itT" value="' + esc(yeni ? bugun() : t.tarih || "") + '"></label>' +
    '<label>Bölüm (nerede kullanılacak)<input id="itB" list="itBL" value="' + esc(kaynak ? kaynak.bolum || "" : "") + '" placeholder="ör. ÇAMAŞIRHANE"></label></div>' +
    '<datalist id="itBL">' + bolumler.map(b => '<option value="' + esc(b) + '">').join("") + '</datalist><datalist id="itAL">' + adlar.map(b => '<option value="' + esc(b) + '">').join("") + "</datalist>" +
    '<h3 style="margin:12px 0 6px">Malzemeler</h3><div id="itSatirlar">' + k0.map(satir).join("") + '</div><button id="itEkle" class="kucuk">+ Satır</button>' +
    '<div class="pencere-alt"><button id="itIptal">Vazgeç</button><button id="itKaydet">Kaydet</button><button class="ana" id="itKaydetYaz">Kaydet ve yazdır</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  const bagla = () => $$(".itX").forEach(b => b.onclick = () => b.parentNode.remove());
  bagla();
  $("#itEkle").onclick = () => { $("#itSatirlar").insertAdjacentHTML("beforeend", satir({ ad: "", miktar: "", aciklama: "" })); bagla(); };
  $("#itIptal").onclick = pencereKapat;
  const kaydetF = async yaz => {
    const kalemler = $$(".it-satir").map(s => ({ ad: trBuyuk(s.querySelector(".itA").value.trim()), miktar: trBuyuk(s.querySelector(".itM").value.trim()), aciklama: trBuyuk(s.querySelector(".itC").value.trim()) })).filter(k => k.ad);
    if (!kalemler.length) return bildir("En az bir ürün yaz.", true);
    if (kalemler.some(k => !k.miktar)) return bildir("Her ürünün miktarını yaz.", true);
    const kayit = yeni ? { id: yeniId(V.ic_talep), imza1: itImza(1), imza2: itImza(2) } : t;
    Object.assign(kayit, { tarih: $("#itT").value || bugun(), bolum: trBuyuk($("#itB").value.trim()), kalemler });
    if (yeni) V.ic_talep.push(kayit);
    if (await kaydet("ic_talep")) { pencereKapat(); bildir(yeni ? "Talep kaydedildi." : "Düzeltildi."); SAYFALAR.ictalep(); if (yaz) itYazdir(kayit); }
    else if (yeni) V.ic_talep = V.ic_talep.filter(x => x !== kayit);
  };
  $("#itKaydet").onclick = () => kaydetF(false);
  $("#itKaydetYaz").onclick = () => kaydetF(true);
}

async function itSil(id) {
  const t = V.ic_talep.find(x => x.id === id); if (!t) return;
  if (!confirm((t.tarih ? goster(t.tarih) : "Tarihsiz") + " " + (t.bolum || "") + " talebi silinsin mi?")) return;
  V.ic_talep = V.ic_talep.filter(x => x.id !== id);
  if (await kaydet("ic_talep")) { bildir("Silindi."); SAYFALAR.ictalep(); }
}

/* ---- form bilgileri (imzalar) ---- */
function itImzaPencere() {
  pencereAc('<h2>✎ Form bilgileri</h2><div class="not" style="margin-bottom:10px">Yeni taleplerin altına yazılır. Eski taleplerdeki imzalar değişmez.</div><div class="form">' +
    '<label class="tam">Talep eden birim<input id="iiB" value="' + esc(itBirim()) + '"></label>' +
    '<label class="tam">Teslim eden (sol imza)<input id="ii1" value="' + esc(itImza(1)) + '" placeholder="ör. Atölyeler Birim Sorumlusu Mert Mustafa GÜLEÇ"></label>' +
    '<label class="tam">Teslim alan (sağ imza)<input id="ii2" value="' + esc(itImza(2)) + '" placeholder="ör. İşletmeler Şube Müdür Yardımcısı Sabri TUNCAY"></label></div>' +
    '<div class="pencere-alt"><button id="iiIptal">Vazgeç</button><button class="ana" id="iiKaydet">Kaydet</button></div>');
  $("#iiIptal").onclick = pencereKapat;
  $("#iiKaydet").onclick = async () => {
    V.ayarlar = Object.assign({}, V.ayarlar, { icTalepBirim: $("#iiB").value.trim(), icTalepImza1: $("#ii1").value.trim(), icTalepImza2: $("#ii2").value.trim() });
    if (await kaydet("ayarlar")) { pencereKapat(); bildir("Form bilgileri kaydedildi."); }
  };
}

/* ---- A4 form (Excel'deki "Lojistik Destek Merkezi ( Birim İçi Talep )" düzeni) ---- */
function itYazdir(t) {
  if (!t) return;
  const satirSay = Math.max(8, t.kalemler.length);
  const td = "border:1px solid #000;padding:7px 8px;font-size:11pt";
  const imzaAyir = s => esc(s || "");
  const govde = '<div style="text-align:center;font-weight:bold;font-size:12pt;line-height:1.5;margin-top:6mm">T.C.<br>İSTANBUL BÜYÜKŞEHİR BELEDİYESİ<br>DESTEK HİZMETLERİ DAİRE BAŞKANLIĞI<br>İŞLETMELER ŞUBE MÜDÜRLÜĞÜ</div>' +
    '<div style="text-align:center;font-weight:bold;font-size:13pt;margin:8mm 0 6mm">Lojistik Destek Merkezi ( Birim İçi Talep )</div>' +
    '<table style="border-collapse:collapse;width:100%;margin-bottom:5mm"><tr><td style="' + td + ';width:35%;font-weight:bold">Talep Eden Birim</td><td style="' + td + '">' + esc(itBirim()) + (t.bolum ? " – " + esc(t.bolum) : "") + "</td></tr>" +
    '<tr><td style="' + td + ';font-weight:bold">Talep Tarihi</td><td style="' + td + '">' + (t.tarih ? goster(t.tarih) : "") + "</td></tr></table>" +
    '<table style="border-collapse:collapse;width:100%"><thead><tr><th style="' + td + ';width:9%">Sıra No</th><th style="' + td + ';width:41%">Ürün Adı</th><th style="' + td + ';width:20%">Miktar / Birim</th><th style="' + td + '">Açıklama</th></tr></thead><tbody>' +
    Array.from({ length: satirSay }, (_, i) => { const k = t.kalemler[i] || {}; return '<tr><td style="' + td + ';text-align:center">' + (i + 1) + '</td><td style="' + td + '">' + esc(k.ad || "") + '</td><td style="' + td + '">' + esc(k.miktar || "") + '</td><td style="' + td + '">' + esc(k.aciklama || "") + "</td></tr>"; }).join("") +
    '</tbody></table><table style="border-collapse:collapse;width:100%;margin-top:10mm"><tr><td style="width:50%;text-align:center;font-weight:bold;font-size:11pt">Teslim Eden Ad/Soyad / İmza</td><td style="text-align:center;font-weight:bold;font-size:11pt">Teslim Alan Ad/Soyad / İmza</td></tr>' +
    '<tr><td style="text-align:center;font-size:11pt;padding-top:4mm;vertical-align:top">' + imzaAyir(t.imza1 || itImza(1)) + '</td><td style="text-align:center;font-size:11pt;padding-top:4mm;vertical-align:top">' + imzaAyir(t.imza2 || itImza(2)) + "</td></tr></table>";
  tgYazdir("BİRİM İÇ TALEP " + (t.tarih ? goster(t.tarih) : "") + (t.bolum ? " - " + t.bolum : ""), govde, true);
}

/* ---- eski Excel formları (Claude'un hazırladığı JSON dizisi) — sadece liste boşken ---- */
async function itEskiYukle(dosya) {
  if (!dosya) return;
  try {
    const j = JSON.parse(await dosya.text());
    if (!Array.isArray(j) || !j.every(x => Array.isArray(x.kalemler))) throw new Error("Dosya biçimi tanınmadı.");
    if (V.ic_talep.length) throw new Error("Zaten talep var, eski talepler yüklenmedi.");
    if (!confirm(j.length + " eski talep formu yüklensin mi?")) return;
    V.ic_talep = j;
    // son formdaki imzalar ayarlarda yoksa oradan al
    const son = j.slice().sort((a, b) => String(b.tarih || "").localeCompare(String(a.tarih || ""))).find(x => x.imza1 || x.imza2);
    let ayarDegisti = false;
    if (son && !itImza(1) && !itImza(2)) { V.ayarlar = Object.assign({}, V.ayarlar, { icTalepImza1: son.imza1 || "", icTalepImza2: son.imza2 || "" }); ayarDegisti = true; }
    if (await kaydet("ic_talep")) { if (ayarDegisti) await kaydet("ayarlar"); bildir("Eski talepler yüklendi."); SAYFALAR.ictalep(); }
    else V.ic_talep = [];
  } catch (e) { bildir("Yüklenemedi: " + e.message, true); }
}
