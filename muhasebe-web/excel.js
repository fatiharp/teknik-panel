/* TEKNİK PANEL — ORTAK EXCEL ŞABLONU (2026-12-26, Fatih: "bir gün programdan sıkıntı yaşarsak klasörden, eski usul Excel ile devam edeceğiz")
   Her dosya: ÖZET (kartlar + formüllü tablolar) + kayıt sayfaları (gerçek Excel tablosu: süzgeç, formül sütunu, açılır liste, renkli durum) + LİSTELER + KILAVUZ.
   Tabloya elle satır eklenince formül, liste ve renk kendiliğinden gelir. Formül hücresinde hazır sonuç da yazılıdır (Korumalı Görünüm'de boş kalmasın).
   Buradaki xl… fonksiyonları sayfaya ve veritabanına dokunmaz: veri alır, sayfa tanımı döndürür. */
"use strict";
const XL_AY = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];
const XL_DURUM = { iyi: ["C6EFCE", "006100"], uyari: ["FFEB9C", "7F6000"], kotu: ["FFC7CE", "9C0006"], mavi: ["DDEBF7", "1F4E78"], gri: ["E7E6E6", "595959"] };
function xlTarih(s) { return s ? Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5) + 25569 : ""; }
function xlHarf(i) { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function xlKac(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
const XL_YIL = "'ÖZET'!$J$2";
function xlAyKosul(kolon, ay) { return kolon + ',">="&DATE(' + XL_YIL + "," + ay + ',1),' + kolon + ',"<"&DATE(' + XL_YIL + "," + (ay + 1) + ",1)"; }
function xlBuAy(kolon) { return kolon + ',">="&(TODAY()-DAY(TODAY())+1),' + kolon + ',"<"&EDATE(TODAY()-DAY(TODAY())+1,1)'; }

/* kitap = { renk, baslik, alt, yil, sayfalar: [ {tip:"ozet"|"tablo"|"form"|"liste"|"kilavuz", …} ] } */
async function xlKitap(kitap) {
  const B = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', O = "http://schemas.openxmlformats.org/", R = O + "officeDocument/2006/relationships", M = O + "spreadsheetml/2006/main", CT = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const ana = kitap.renk || "1F4E78", acik = xlAc(ana, .88), orta = xlAc(ana, .72);
  // stil deposu: aynı biçim bir kez yazılır
  const D = { font: [], dolgu: [], kenar: [], nf: [], xf: [], dxf: [] };
  const no = (l, x) => { let i = l.indexOf(x); if (i < 0) i = l.push(x) - 1; return i; };
  const yazi = o => "<font>" + (o.b ? "<b/>" : "") + (o.i ? "<i/>" : "") + (o.alt ? "<u/>" : "") + '<sz val="' + (o.sz || 10) + '"/><color rgb="FF' + (o.renk || "222222") + '"/><name val="Calibri"/><family val="2"/></font>';
  const dol = z => z ? '<fill><patternFill patternType="solid"><fgColor rgb="FF' + z + '"/><bgColor indexed="64"/></patternFill></fill>' : '<fill><patternFill patternType="none"/></fill>';
  const ken = k => k ? "<border>" + ["left", "right"].concat(k === "kart" ? [] : ["top", "bottom"]).map(y => "<" + y + ' style="' + (k === "kart" ? "thick" : k === "kalin" ? "medium" : "thin") + '"><color rgb="FF' + (k === "kart" ? "FFFFFF" : k === "form" || k === "kalin" ? "404040" : "D0D7DE") + '"/></' + y + ">").join("") + "<diagonal/></border>" : "<border><left/><right/><top/><bottom/><diagonal/></border>";
  no(D.font, yazi({})); no(D.dolgu, dol("")); no(D.dolgu, '<fill><patternFill patternType="gray125"/></fill>'); no(D.kenar, ken(""));
  const st = (o) => {
    let nf = 0; if (o.nf) nf = o.nf === "tarih" ? 164 + no(D.nf, "dd\\.mm\\.yyyy") : 164 + no(D.nf, o.nf);
    return no(D.xf, '<xf numFmtId="' + nf + '" fontId="' + no(D.font, yazi(o)) + '" fillId="' + no(D.dolgu, dol(o.zemin)) + '" borderId="' + no(D.kenar, ken(o.kenar)) + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="' + (o.hiza || "left") + '" vertical="' + (o.dik || "center") + '"' + (o.sar ? ' wrapText="1"' : "") + (o.ic ? ' indent="' + o.ic + '"' : "") + "/></xf>");
  };
  st({});
  const dxf = (z, y, b) => no(D.dxf, "<dxf><font>" + (b === false ? "" : "<b/>") + '<color rgb="FF' + y + '"/></font><fill><patternFill patternType="solid"><fgColor rgb="FF' + z + '"/><bgColor rgb="FF' + z + '"/></patternFill></fill></dxf>');
  const tsBas = no(D.dxf, '<dxf><font><b/><color rgb="FFFFFFFF"/></font><fill><patternFill patternType="solid"><fgColor rgb="FF' + ana + '"/><bgColor rgb="FF' + ana + '"/></patternFill></fill></dxf>');
  const tsSerit = no(D.dxf, '<dxf><fill><patternFill patternType="solid"><fgColor rgb="FF' + acik + '"/><bgColor rgb="FF' + acik + '"/></patternFill></fill></dxf>');

  const sayfalar = kitap.sayfalar.slice(), listeler = {};
  sayfalar.forEach(p => (p.sutunlar || []).forEach(s => { if (s.liste) listeler[s.listeAd || s.ad] = s.liste; }));
  const lAd = Object.keys(listeler);
  if (lAd.length) sayfalar.push({ tip: "liste", ad: "LİSTELER" });
  if (kitap.kilavuz) sayfalar.push({ tip: "kilavuz", ad: "KILAVUZ" });
  const Z = new JSZip(), tablolar = [];

  const hucre = (ref, s, v, f) => {
    const a = '<c r="' + ref + '" s="' + s + '"';
    const fx = f ? "<f>" + xlKac(f) + "</f>" : "";
    if (v === "" || v == null) return fx ? a + ' t="str">' + fx + "<v></v></c>" : a + "/>";
    if (typeof v === "number") return a + ">" + fx + "<v>" + v + "</v></c>";
    return f ? a + ' t="str">' + fx + "<v>" + xlKac(v) + "</v></c>" : a + ' t="inlineStr"><is><t xml:space="preserve">' + xlKac(v) + "</t></is></c>";
  };
  const kur = p => {   // sayfa yapıcısı: hücreler rastgele sırayla konabilir
    const h = new Map(), yuk = {}, bir = [], ko = [];
    return {
      koy(r, c, v, o, f) { if (!h.has(r)) h.set(r, new Map()); h.get(r).set(c, hucre(xlHarf(c) + r, st(o || {}), v, f)); },
      serit(r, c1, c2, v, o, f) { this.koy(r, c1, v, o, f); for (let c = c1 + 1; c <= c2; c++) this.koy(r, c, "", o); if (c2 > c1) bir.push(xlHarf(c1) + r + ":" + xlHarf(c2) + r); },
      birlestir(a) { bir.push(a); }, yuk, ko, bir,
      satirlar() { return [...h.keys()].sort((a, b) => a - b).map(r => '<row r="' + r + '"' + (yuk[r] ? ' ht="' + yuk[r] + '" customHeight="1"' : "") + ">" + [...h.get(r).keys()].sort((a, b) => a - b).map(c => h.get(r).get(c)).join("") + "</row>").join(""); }
    };
  };
  const cols = g => "<cols>" + g.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join("") + "</cols>";

  sayfalar.forEach((p, si) => {
    const s = kur(p); let gen = [], gorunum = "", ek = "", sonEk = "", tabloParca = "", yatay = true, baslikSatir = 0;
    if (p.tip === "tablo") {
      const K = p.sutunlar, son = K.length - 1, sat = p.satirlar.length ? p.satirlar : [K.map(k => k.f ? k.bos == null ? "" : k.bos : "")], bas = 4, ilk = bas + 1, n = sat.length, T = p.tablo;
      gen = K.map(k => k.g || 14);
      s.yuk[1] = 32; s.serit(1, 0, son, p.baslik || p.ad, { b: 1, sz: 16, renk: "FFFFFF", zemin: ana, ic: 1 });
      s.yuk[2] = 20; s.koy(2, 0, "« ÖZET", { b: 1, renk: ana, zemin: acik, alt: 1 }, 'HYPERLINK("#\'ÖZET\'!A1","« ÖZET")');
      s.serit(2, 1, son, p.alt || "", { i: 1, renk: "595959", zemin: acik });
      s.yuk[3] = 20;
      K.forEach((k, c) => {
        const o = { b: 1, renk: ana, zemin: orta, hiza: k.topla ? k.t === "sayi" ? "right" : "center" : "left", nf: "" };
        if (k.topla) { const ix = c, v = k.topla === "say" ? sat.filter(r => r[ix] !== "" && r[ix] != null).length : sat.reduce((t, r) => t + (+r[ix] || 0), 0); s.koy(3, c, Math.round(v * 1000) / 1000, Object.assign(o, { nf: "#,##0" }), "SUBTOTAL(" + (k.topla === "say" ? 103 : 109) + "," + T + "[" + k.ad + "])"); }
        else s.koy(3, c, c === (p.toplamYeri || 0) ? "TOPLAM" : "", o);
      });
      s.yuk[bas] = 32; K.forEach((k, c) => s.koy(bas, c, k.ad, { b: 1, renk: "FFFFFF", zemin: ana, hiza: "center", sar: 1, kenar: "ince" }));
      sat.forEach((r, i) => K.forEach((k, c) => s.koy(ilk + i, c, r[c], { nf: k.t === "tarih" ? "tarih" : k.t === "tam" ? "0" : "", hiza: k.hiza || (k.t === "sayi" ? "right" : k.t === "tarih" || k.t === "tam" ? "center" : "left"), sar: k.sar, kenar: "ince", b: k.b, renk: k.f ? "1F3864" : "" }, k.f)));
      const uc = ilk + n - 1, tid = tablolar.length + 1;
      tablolar.push(tid);
      Z.file("xl/tables/table" + tid + ".xml", B + '<table xmlns="' + M + '" id="' + tid + '" name="' + T + '" displayName="' + T + '" ref="A' + bas + ":" + xlHarf(son) + uc + '" totalsRowShown="0"><autoFilter ref="A' + bas + ":" + xlHarf(son) + uc + '"/><tableColumns count="' + K.length + '">' +
        K.map((k, c) => '<tableColumn id="' + (c + 1) + '" name="' + xlKac(k.ad) + '"' + (k.f ? "><calculatedColumnFormula>" + xlKac(k.f) + "</calculatedColumnFormula></tableColumn>" : "/>")).join("") + '</tableColumns><tableStyleInfo name="TPSTIL" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>');
      Z.file("xl/worksheets/_rels/sheet" + (si + 1) + ".xml.rels", B + '<Relationships xmlns="' + O + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/table" Target="../tables/table' + tid + '.xml"/></Relationships>');
      tabloParca = '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>';
      let onc = 1;
      K.forEach((k, c) => {
        const ar = xlHarf(c) + ilk + ":" + xlHarf(c) + uc, h1 = xlHarf(c) + ilk;
        if (k.renkler) ek += '<conditionalFormatting sqref="' + ar + '">' + Object.entries(k.renkler).map(([d, r]) => '<cfRule type="cellIs" dxfId="' + dxf(...XL_DURUM[r]) + '" priority="' + onc++ + '" operator="equal"><formula>"' + xlKac(d) + '"</formula></cfRule>').join("") + "</conditionalFormatting>";
        if (k.eksiKirmizi) ek += '<conditionalFormatting sqref="' + ar + '"><cfRule type="expression" dxfId="' + dxf(...XL_DURUM.kotu) + '" priority="' + onc++ + '"><formula>AND(ISNUMBER(' + h1 + ")," + h1 + "&lt;0)</formula></cfRule></conditionalFormatting>";
        if (k.pozKirmizi) ek += '<conditionalFormatting sqref="' + ar + '"><cfRule type="expression" dxfId="' + dxf(...XL_DURUM.kotu) + '" priority="' + onc++ + '"><formula>AND(ISNUMBER(' + h1 + ")," + h1 + "&gt;" + k.pozKirmizi + ")</formula></cfRule></conditionalFormatting>";
      });
      const dv = K.map((k, c) => [k, c]).filter(x => x[0].liste).map(([k, c]) => { const i = lAd.indexOf(k.listeAd || k.ad); return '<dataValidation type="list" allowBlank="1" showErrorMessage="0" sqref="' + xlHarf(c) + ilk + ":" + xlHarf(c) + uc + '"><formula1>\'LİSTELER\'!$' + xlHarf(i) + "$4:$" + xlHarf(i) + "$" + Math.max(60, 13 + listeler[lAd[i]].length) + "</formula1></dataValidation>"; });
      if (dv.length) ek += '<dataValidations count="' + dv.length + '">' + dv.join("") + "</dataValidations>";
      const don = p.dondur || 0;
      gorunum = '<sheetView showGridLines="0" workbookViewId="0"><pane ' + (don ? 'xSplit="' + don + '" ' : "") + 'ySplit="' + bas + '" topLeftCell="' + xlHarf(don) + ilk + '" activePane="' + (don ? "bottomRight" : "bottomLeft") + '" state="frozen"/></sheetView>';
      baslikSatir = bas;
    } else if (p.tip === "ozet") {
      gen = [2, 32, 13, 13, 13, 3, 32, 13, 13, 13, 2];
      s.yuk[1] = 38; s.serit(1, 0, 10, kitap.baslik, { b: 1, sz: 20, renk: "FFFFFF", zemin: ana, ic: 1 });
      s.yuk[2] = 22; s.serit(2, 0, 7, kitap.alt || "", { i: 1, renk: "595959", zemin: acik, ic: 1 }); s.koy(2, 8, "YIL", { b: 1, renk: ana, zemin: acik, hiza: "right" }); s.koy(2, 9, kitap.yil, { b: 1, sz: 13, renk: ana, zemin: "FFFFFF", hiza: "center", kenar: "ince" }); s.koy(2, 10, "", { zemin: acik });
      const git = kitap.sayfalar.filter(x => x.tip === "tablo"), yer = [[1, 1], [2, 4], [6, 6], [7, 9]];
      s.yuk[3] = 8; s.yuk[4] = 22;
      git.slice(0, 4).forEach((x, i) => s.serit(4, yer[i][0], yer[i][1], "» " + x.ad, { b: 1, renk: ana, zemin: orta, hiza: "center", alt: 1, kenar: "kart" }, 'HYPERLINK("#\'' + x.ad + "'!A1\",\"» " + x.ad + '")'));
      let r = 6;
      for (let i = 0; i < p.kartlar.length; i += 4) {
        s.yuk[r] = 20; s.yuk[r + 1] = 36; s.yuk[r + 2] = 10;
        p.kartlar.slice(i, i + 4).forEach((k, j) => {
          const rk = k.renk ? XL_DURUM[k.renk] : [acik, ana], [c1, c2] = yer[j];
          s.serit(r, c1, c2, k.ad, { renk: "595959", zemin: rk[0], hiza: "center", kenar: "kart" }); s.serit(r + 1, c1, c2, k.v, { b: 1, sz: 22, renk: rk[1], zemin: rk[0], hiza: "center", nf: "#,##0", kenar: "kart" }, k.f);
        });
        r += 3;
      }
      let onc = 1;
      const blok = (b, c0, r0) => {
        s.serit(r0, c0, c0 + 3, b.baslik, { b: 1, sz: 12, renk: "FFFFFF", zemin: ana, ic: 1 }); if (r0 === r) s.yuk[r0] = 24;
        const k = b.sutunlar, S = k.length, kay = 4 - S, yaz = (r, c, v, o, f) => c ? s.koy(r, c0 + kay + c, v, o, f) : s.serit(r, c0, c0 + kay, v, o, f); for (let c = 0; c < S; c++) yaz(r0 + 1, c, k[c], { b: 1, renk: ana, zemin: orta, hiza: c ? "center" : "left", ic: c ? 0 : 1 });
        b.satirlar.forEach((x, i) => { for (let c = 0; c < S; c++) { const h = x[c], o = h && typeof h === "object" ? h : { v: h }; yaz(r0 + 2 + i, c, o.v, { zemin: i % 2 ? acik : "FFFFFF", kenar: "ince", hiza: c ? "center" : "left", ic: c ? 0 : 1, nf: c ? "#,##0;-#,##0;–" : "" }, o.f); } });
        const bn = r0 + 1 + b.satirlar.length;
        if (b.toplam && b.satirlar.length) { for (let c = 0; c < S; c++) { const H = xlHarf(c0 + kay + c); yaz(bn + 1, c, c === 0 ? "TOPLAM" : k[c] ? b.satirlar.reduce((t, x) => t + (+(x[c] && x[c].v) || 0), 0) : "", { b: 1, renk: ana, zemin: orta, kenar: "ince", hiza: c ? "center" : "left", ic: c ? 0 : 1, nf: "#,##0" }, c && k[c] ? "SUM(" + H + (r0 + 2) + ":" + H + bn + ")" : ""); } }
        const cb = xlHarf(c0 + kay + b.cubuk); if (b.cubuk && b.satirlar.length) ek += '<conditionalFormatting sqref="' + xlHarf(c0 + kay + b.cubuk) + (r0 + 2) + ":" + xlHarf(c0 + kay + b.cubuk) + bn + '"><cfRule type="dataBar" priority="' + onc++ + '"><dataBar minLength="0"><cfvo type="num" val="0"/><cfvo type="formula" val="MAX(1,$' + cb + "$" + (r0 + 2) + ":$" + cb + "$" + bn + ')"/><color rgb="FF' + xlAc(ana, .45) + '"/></dataBar></cfRule></conditionalFormatting>';
        return bn + (b.toplam ? 3 : 2);
      };
      let a = r, z = r; p.sol.forEach(b => { a = blok(b, 1, a); }); p.sag.forEach(b => { z = blok(b, 6, z); });
      gorunum = '<sheetView showGridLines="0" tabSelected="1" workbookViewId="0"/>'; yatay = false;
    } else if (p.tip === "form") {
      gen = p.gen; p.hucreler.forEach(h => { if (h.c2 != null && h.c2 > h.c) s.serit(h.r, h.c, h.c2, h.v, h.o, h.f); else s.koy(h.r, h.c, h.v, h.o, h.f); }); Object.assign(s.yuk, p.yuk || {});
      gorunum = '<sheetView showGridLines="0" tabSelected="1" workbookViewId="0"/>'; yatay = !!p.yatay;
    } else if (p.tip === "liste") {
      gen = lAd.map(() => 30); s.yuk[1] = 28; s.serit(1, 0, Math.max(lAd.length - 1, 1), "LİSTELER", { b: 1, sz: 14, renk: "FFFFFF", zemin: ana, ic: 1 });
      s.koy(2, 0, "Açılır listelerde çıkan seçenekler. Altına yazdığın yeni seçenek listeye eklenir.", { i: 1, renk: "595959" });
      lAd.forEach((k, c) => { s.koy(3, c, k, { b: 1, renk: "FFFFFF", zemin: ana, hiza: "center" }); listeler[k].forEach((v, i) => s.koy(4 + i, c, v, { kenar: "ince" })); });
      gorunum = '<sheetView showGridLines="0" workbookViewId="0"/>';
    } else {
      gen = [5, 110]; s.yuk[1] = 28; s.serit(1, 0, 1, "BU DOSYA NASIL KULLANILIR", { b: 1, sz: 14, renk: "FFFFFF", zemin: ana, ic: 1 });
      kitap.kilavuz.concat(["Bir sayfanın en altına yeni satır yazınca tablo büyür; formül, açılır liste ve renk kendiliğinden gelir.", "Lacivert yazılı sütunlar formüldür, üzerine yazma.", "Program çalıştığı sürece dosyayı program yazar. Elle değiştirdiysen dosya silinmez, ELLE YAZILANLAR klasörüne kopyası alınır."]).forEach((v, i) => { s.yuk[3 + i] = 24; s.koy(3 + i, 0, i + 1, { b: 1, renk: ana, hiza: "center" }); s.koy(3 + i, 1, v, { sar: 1 }); });
      gorunum = '<sheetView showGridLines="0" workbookViewId="0"/>';
    }
    p._baslikSatir = baslikSatir;
    Z.file("xl/worksheets/sheet" + (si + 1) + ".xml", B + '<worksheet xmlns="' + M + '" xmlns:r="' + R + '"><sheetPr><tabColor rgb="FF' + (p.tip === "ozet" ? ana : p.tip === "tablo" ? xlAc(ana, .45) : "A6A6A6") + '"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews>' + gorunum + '</sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/>' + cols(gen) + "<sheetData>" + s.satirlar() + "</sheetData>" +
      (s.bir.length ? '<mergeCells count="' + s.bir.length + '">' + s.bir.map(x => '<mergeCell ref="' + x + '"/>').join("") + "</mergeCells>" : "") + ek + '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="' + (yatay ? "landscape" : "portrait") + '" fitToWidth="1" fitToHeight="' + (p.tip === "form" || p.tip === "ozet" ? 1 : 0) + '"/>' + (p.tip === "form" ? "" : '<headerFooter><oddFooter>&amp;L' + xlKac(xlKac(p.baslik || p.ad)) + "&amp;RSayfa &amp;P / &amp;N</oddFooter></headerFooter>") + tabloParca + "</worksheet>");
  });

  const bn = sayfalar.map((p, i) => p._baslikSatir ? '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + "\">'" + xlKac(p.ad) + "'!$" + p._baslikSatir + ":$" + p._baslikSatir + "</definedName>" : "").join("");
  Z.file("xl/workbook.xml", B + '<workbook xmlns="' + M + '" xmlns:r="' + R + '"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>' + sayfalar.map((p, i) => '<sheet name="' + xlKac(p.ad) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets>" + (bn ? "<definedNames>" + bn + "</definedNames>" : "") + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
  Z.file("xl/_rels/workbook.xml.rels", B + '<Relationships xmlns="' + O + 'package/2006/relationships">' + sayfalar.map((p, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + R + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") + '<Relationship Id="rId' + (sayfalar.length + 1) + '" Type="' + R + '/styles" Target="styles.xml"/></Relationships>');
  Z.file("xl/styles.xml", B + '<styleSheet xmlns="' + M + '">' + (D.nf.length ? '<numFmts count="' + D.nf.length + '">' + D.nf.map((x, i) => '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + xlKac(x) + '"/>').join("") + "</numFmts>" : "") + '<fonts count="' + D.font.length + '">' + D.font.join("") + '</fonts><fills count="' + D.dolgu.length + '">' + D.dolgu.join("") + '</fills><borders count="' + D.kenar.length + '">' + D.kenar.join("") + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + D.xf.length + '">' + D.xf.join("") + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="' + D.dxf.length + '">' + D.dxf.join("") + '</dxfs><tableStyles count="1" defaultTableStyle="TPSTIL"><tableStyle name="TPSTIL" pivot="0" count="2"><tableStyleElement type="headerRow" dxfId="' + tsBas + '"/><tableStyleElement type="secondRowStripe" dxfId="' + tsSerit + '"/></tableStyle></tableStyles></styleSheet>');
  // Application adı: dosyayı en son programın mı Excel'in mi yazdığını anlamak için (xlElleMi)
  Z.file("docProps/app.xml", B + '<Properties xmlns="' + O + 'officeDocument/2006/extended-properties"><Application>TEKNIK PANEL</Application></Properties>');
  Z.file("_rels/.rels", B + '<Relationships xmlns="' + O + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + '/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="' + R + '/extended-properties" Target="docProps/app.xml"/></Relationships>');
  Z.file("[Content_Types].xml", B + '<Types xmlns="' + O + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + CT + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + CT + 'styles+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' + sayfalar.map((p, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + CT + 'worksheet+xml"/>').join("") + tablolar.map(t => '<Override PartName="/xl/tables/table' + t + '.xml" ContentType="' + CT + 'table+xml"/>').join("") + "</Types>");
  return Z.generateAsync({ type: typeof window === "undefined" ? "nodebuffer" : "blob", mimeType: CT + "sheet", compression: "DEFLATE" });
}
function xlAc(r, o) { return [0, 2, 4].map(i => { const x = parseInt(r.slice(i, i + 2), 16); return Math.round(x + (255 - x) * o).toString(16).padStart(2, "0"); }).join("").toUpperCase(); }

/* ---- ortak yardımcılar ---- */
const xlT = l => l.reduce((t, x) => t + (+x || 0), 0);
function xlAyBlok(baslik, sutunlar, hesap) {   // hesap(ay) → [{v,f}, …]
  return { baslik, sutunlar: ["Ay"].concat(sutunlar), satirlar: XL_AY.map((a, i) => [a].concat(hesap(i + 1))), toplam: 1, cubuk: 1 };
}
function xlEnCok(liste, anahtar, deger, n) { const m = new Map(); liste.forEach(x => { const k = anahtar(x); if (k) m.set(k, (m.get(k) || 0) + (deger ? +deger(x) || 0 : 1)); }); return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(b[0], "tr")).slice(0, n || 10); }
// SUMIF ölçütünde * ? ~ özel işaret sayılır; malzeme adlarında geçiyor (85*85), kaçırılır
function xlOlcut(h) { return '"="&SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(' + h + ',"~","~~"),"*","~*"),"?","~?")'; }
function xlUstBilgi(c) { return c.sef + "  ·  Son güncelleme: " + c.bugun.slice(8, 10) + "." + c.bugun.slice(5, 7) + "." + c.bugun.slice(0, 4); }
const xlAyda = (t, y, a) => String(t || "").startsWith(y + "-" + String(a).padStart(2, "0"));

/* ---- DEPO ---- */
function xlDepo(hareket, minBul, c) {
  const Y = String(c.yil), m = new Map(), urun = new Map();
  for (const x of hareket) { const k = (x.urun_kodu || "") + "|" + x.ad; if (!urun.has(k)) urun.set(k, { top: 0, tepe: 0, yer: [], x }); const u = urun.get(k), r = (x.dolap_raf || "").trim(); u.top += +x.miktar || 0; u.tepe = Math.max(u.tepe, u.top);
    if (r || +x.miktar >= 0) { const a = k + "|" + r; let s = m.get(a); if (!s) { m.set(a, s = { no: x.id, ad: x.ad, birim: x.birim || "", raf: r, k, devir: 0, giris: 0, cikis: 0, kalan: 0 }); u.yer.push(s); } s.kalan += +x.miktar || 0; } }
  const har = [];
  for (const x of hareket) {
    const k = (x.urun_kodu || "") + "|" + x.ad, r = (x.dolap_raf || "").trim(), u = urun.get(k), mk = +x.miktar || 0;
    let s = m.get(k + "|" + r); if (!s) { s = u.yer.slice().sort((a, b) => b.kalan - a.kalan)[0]; if (s) s.kalan += mk; }   // yeri yazılmamış çıkış en çok stoklu yerden düşer
    if (!s) { s = { no: x.id, ad: x.ad, birim: x.birim || "", raf: "", k, devir: 0, giris: 0, cikis: 0, kalan: mk }; m.set(k + "|", s); u.yer.push(s); }
    if (x.tur === "DEVİR" || String(x.tarih).slice(0, 4) < Y) s.devir += mk;
    else { if (mk >= 0) s.giris += mk; else s.cikis -= mk; har.push({ x, s, mk }); }
  }
  const yu = n => Math.round(n * 1000) / 1000, bol = r => { const p = r.split(/\s*\/\s*/); return [p[0] || "YERİ YAZILMAMIŞ", p.slice(1).join(" / ")]; };
  const st = [...m.values()].sort((a, b) => a.raf.localeCompare(b.raf, "tr", { numeric: true }) || a.ad.localeCompare(b.ad, "tr")).map(s => {
    const u = urun.get(s.k), as = minBul({ urun_kodu: u.x.urun_kodu, ad: s.ad, tepe: u.tepe }), kal = yu(s.devir + s.giris - s.cikis), [d, g] = bol(s.raf); s.d = d; s.kal = kal;
    return { s, sat: [s.no, s.ad, s.birim, d, g, yu(s.devir), yu(s.giris), yu(s.cikis), kal, 0, as == null ? "" : as, ""] };
  });
  const adTop = new Map(); st.forEach(x => { const a = x.s.ad.toLocaleUpperCase("tr-TR"); adTop.set(a, (adTop.get(a) || 0) + x.s.kal); });
  st.forEach(x => { const t = x.sat[9] = yu(adTop.get(x.s.ad.toLocaleUpperCase("tr-TR"))); x.sat[11] = t <= 0 ? "BİTTİ" : x.sat[10] !== "" && t <= x.sat[10] ? "AZALDI" : "VAR"; });
  const S = st.map(x => x.sat), W = "[#This Row],", ay = +c.bugun.slice(5, 7), by = +c.bugun.slice(0, 4);
  har.sort((a, b) => a.x.tarih < b.x.tarih ? -1 : a.x.tarih > b.x.tarih ? 1 : a.x.id - b.x.id);
  const bul = kol => 'IF(HAREKET[[#This Row],[Stok No]]="","",IFERROR(INDEX(STOK[' + kol + "],MATCH(HAREKET[[#This Row],[Stok No]],STOK[Stok No],0)),\"NO YANLIŞ\"))";
  const depolar = [...new Set(st.map(x => x.s.d))], say = f => S.filter(f).length, H = (f) => har.filter(f).length;
  return {
    dosya: "12-DEPO\\DEPO TAKİP " + Y + ".xlsx", renk: "1F4E78", yil: c.yil, baslik: "DEPO TAKİP", alt: xlUstBilgi(c),
    kilavuz: ["Gelen ya da verilen her malzemeyi HAREKETLER sayfasına bir satır yaz: tarih, stok no, giriş ya da çıkış miktarı. Kalan stok kendiliğinden değişir.", "Stok numarasını STOK sayfasından bul (süzgeçle ara). Yeni malzemeyi STOK sayfasının altına yeni numarayla ekle.", "Azalan ve biten malzeme için STOK sayfasında Durum sütununu süz. Asgari sütununa yazdığın sayının altına inince AZALDI olur."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [
        { ad: "Kayıtlı kalem", v: S.length, f: "COUNT(STOK[Stok No])" }, { ad: "Stokta olan", v: say(r => r[8] > 0), f: 'COUNTIF(STOK[Kalan],">0")', renk: "iyi" }, { ad: "Azalan", v: say(r => r[11] === "AZALDI"), f: 'COUNTIF(STOK[Durum],"AZALDI")', renk: "uyari" }, { ad: "Biten", v: say(r => r[11] === "BİTTİ"), f: 'COUNTIF(STOK[Durum],"BİTTİ")', renk: "kotu" },
        { ad: "Bu ay depo girişi (kayıt)", v: H(h => h.mk > 0 && xlAyda(h.x.tarih, by, ay)), f: "COUNTIFS(" + xlBuAy("HAREKET[Tarih]") + ',HAREKET[Giriş],">0")' }, { ad: "Bu ay depo çıkışı (kayıt)", v: H(h => h.mk < 0 && xlAyda(h.x.tarih, by, ay)), f: "COUNTIFS(" + xlBuAy("HAREKET[Tarih]") + ',HAREKET[Çıkış],">0")' }, { ad: "Bu yıl giriş (kayıt)", v: H(h => h.mk > 0), f: 'COUNTIF(HAREKET[Giriş],">0")' }, { ad: "Bu yıl çıkış (kayıt)", v: H(h => h.mk < 0), f: 'COUNTIF(HAREKET[Çıkış],">0")' }],
        sol: [{ baslik: "DEPOLARA GÖRE", sutunlar: ["Depo", "Kalem", "Stokta", "Biten"], toplam: 1, cubuk: 1, satirlar: depolar.map((d, i) => { const h = "$B" + (14 + i); return [d, { v: say(r => r[3] === d), f: "COUNTIF(STOK[Depo]," + h + ")" }, { v: say(r => r[3] === d && r[8] > 0), f: "COUNTIFS(STOK[Depo]," + h + ',STOK[Kalan],">0")' }, { v: say(r => r[3] === d && r[8] <= 0), f: "COUNTIFS(STOK[Depo]," + h + ',STOK[Kalan],"<=0")' }]; }) }],
        sag: [xlAyBlok("AYLARA GÖRE HAREKET", ["Giriş", "Çıkış"], a => [{ v: H(h => h.mk > 0 && xlAyda(h.x.tarih, Y, a)), f: "COUNTIFS(" + xlAyKosul("HAREKET[Tarih]", a) + ',HAREKET[Giriş],">0")' }, { v: H(h => h.mk < 0 && xlAyda(h.x.tarih, Y, a)), f: "COUNTIFS(" + xlAyKosul("HAREKET[Tarih]", a) + ',HAREKET[Çıkış],">0")' }])] },
      { tip: "tablo", ad: "STOK", tablo: "STOK", baslik: "DEPO STOK LİSTESİ", alt: "Kalan = Devir + Giriş - Çıkış. Giriş ve çıkış HAREKETLER sayfasından gelir.", dondur: 2, toplamYeri: 1, satirlar: S, sutunlar: [
        { ad: "Stok No", g: 9, t: "tam", topla: "say" }, { ad: "Malzeme", g: 52, b: 1 }, { ad: "Birim", g: 9, hiza: "center", liste: ["ADET", "METRE", "KG", "LİTRE", "PAKET", "KUTU", "TAKIM", "ÇİFT", "TOP", "PLAKA", "RULO", "SET"] }, { ad: "Depo", g: 18, liste: depolar }, { ad: "Göz / dolap", g: 20 }, { ad: "Devir", g: 10, t: "sayi" },
        { ad: "Giriş", g: 10, t: "sayi", f: "SUMIF(HAREKET[Stok No],STOK[" + W + "[Stok No]],HAREKET[Giriş])" }, { ad: "Çıkış", g: 10, t: "sayi", f: "SUMIF(HAREKET[Stok No],STOK[" + W + "[Stok No]],HAREKET[Çıkış])" }, { ad: "Kalan", g: 10, t: "sayi", b: 1, eksiKirmizi: 1, f: "STOK[" + W + "[Devir]]+STOK[" + W + "[Giriş]]-STOK[" + W + "[Çıkış]]" },
        { ad: "Tüm depolarda", g: 11, t: "sayi", f: "SUMIF(STOK[Malzeme]," + xlOlcut("STOK[" + W + "[Malzeme]]") + ",STOK[Kalan])" }, { ad: "Asgari", g: 9, t: "sayi" },
        { ad: "Durum", g: 11, hiza: "center", renkler: { "BİTTİ": "kotu", "AZALDI": "uyari", "VAR": "iyi" }, f: "IF(STOK[" + W + '[Malzeme]]="","",IF(STOK[' + W + '[Tüm depolarda]]<=0,"BİTTİ",IF(AND(STOK[' + W + '[Asgari]]<>"",STOK[' + W + "[Tüm depolarda]]<=STOK[" + W + '[Asgari]]),"AZALDI","VAR")))' }] },
      { tip: "tablo", ad: "HAREKETLER", tablo: "HAREKET", baslik: "DEPO GİRİŞ / ÇIKIŞ HAREKETLERİ", alt: "Stok numarasını yaz; malzeme, birim ve depo kendiliğinden gelir.", dondur: 3, toplamYeri: 2,
        satirlar: har.map(({ x, s, mk }) => [xlTarih(x.tarih), s.no, s.ad, s.birim, s.d, x.tur, mk > 0 ? mk : "", mk < 0 ? -mk : "", x.tesis || "", x.kisi || "", x.aciklama || ""]), sutunlar: [
        { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Stok No", g: 9, t: "tam", topla: "say" }, { ad: "Malzeme", g: 48, b: 1, f: bul("Malzeme") }, { ad: "Birim", g: 9, hiza: "center", f: bul("Birim") }, { ad: "Depo", g: 18, f: bul("Depo") }, { ad: "İşlem", g: 18, liste: ["GİRİŞ", "SARF ÇIKIŞ", "İMALATA ÇIKIŞ", "TRANSFER GİRİŞ", "TRANSFER ÇIKIŞ", "DÜZELTME"] }, { ad: "Giriş", g: 10, t: "sayi" }, { ad: "Çıkış", g: 10, t: "sayi" }, { ad: "Nereye verildi", g: 28 }, { ad: "Kim", g: 24 }, { ad: "Açıklama", g: 44 }] }]
  };
}

/* ---- İMALAT ---- (2026-12-28) imalat, üretilen ürün, teslim, kullanılan malzeme; hepsi baştan bugüne */
function xlImalat(imalat, urun, teslim, girdi, c) {
  const Y = String(c.yil), by = c.bugun.slice(0, 4), ay = +c.bugun.slice(5, 7), ib = new Map(imalat.map(x => [x.id, x])), ub = new Map(urun.map(x => [x.id, x])), t0 = (a, b) => (a.tarih || "") < (b.tarih || "") ? -1 : (a.tarih || "") > (b.tarih || "") ? 1 : a.id - b.id;
  const im = imalat.slice().sort(t0), te = teslim.slice().sort(t0), ur = urun.map(x => Object.assign({}, x, { im: ib.get(x.imalat_id) || {}, tes: xlT(teslim.filter(t => t.urun_id === x.id).map(t => t.adet)) })).sort((a, b) => a.id - b.id);
  const D = x => x.tes <= 0 ? "DEPODA" : x.tes < +x.adet ? "KISMEN TESLİM" : "TESLİM EDİLDİ", no = x => (ib.get(x.imalat_id) || {}).no || "", IM = "IMALAT[[#This Row],[İmalat No]]", U = "URUN[[#This Row],", TK = "TESLIM[[#This Row],[Ürün kodu]]";
  const enc = xlEnCok(ur, x => x.ad, x => x.adet, 10), yer = xlEnCok(te, x => x.tesis, x => x.adet, 12);
  return {
    dosya: "19-İMALAT\\İMALAT TAKİP " + Y + ".xlsx", renk: "9C5700", yil: c.yil, baslik: "İMALAT TAKİP", alt: xlUstBilgi(c),
    kilavuz: ["Yapılan işi İMALATLAR sayfasına, çıkan her ürünü ÜRÜNLER sayfasına aynı imalat numarasıyla yaz. Her ürüne ayrı bir kod ver.", "Birime verince TESLİMLER sayfasına ürün kodunu ve adedi yaz; depoda kalan kendiliğinden düşer.", "Kullanılan malzemeyi KULLANILAN MALZEME sayfasına yaz. Depodan düşmesi için DEPO TAKİP dosyasına da çıkış satırı yaz."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "İmalat kaydı", v: im.length, f: "COUNTA(IMALAT[İmalat No])" }, { ad: "Yapılan ürün (adet)", v: xlT(ur.map(x => x.adet)), f: "SUM(URUN[Adet])" }, { ad: "Depoda hazır (adet)", v: xlT(ur.map(x => x.adet - x.tes)), f: "SUM(URUN[Depoda])", renk: "uyari" }, { ad: "Teslim edilen (adet)", v: xlT(te.map(x => x.adet)), f: "SUM(TESLIM[Adet])", renk: "iyi" }],
        sol: [{ baslik: "EN ÇOK YAPILAN ÜRÜNLER", sutunlar: ["Ürün", "Adet"], cubuk: 1, satirlar: enc.map(([k, v], i) => [k, { v, f: "SUMIF(URUN[Ürün]," + xlOlcut("$B" + (11 + i)) + ",URUN[Adet])" }]) }, { baslik: "NEREYE TESLİM EDİLDİ", sutunlar: ["Birim", "Adet"], cubuk: 1, satirlar: yer.map(([k, v], i) => [k, { v, f: "SUMIF(TESLIM[Teslim edilen birim]," + xlOlcut("$B" + (14 + enc.length + i)) + ",TESLIM[Adet])" }]) }],
        sag: [xlAyBlok("AYLARA GÖRE (ADET)", ["Yapılan", "Teslim"], a => [{ v: xlT(ur.filter(x => xlAyda(x.im.tarih, Y, a)).map(x => x.adet)), f: "SUMIFS(URUN[Adet]," + xlAyKosul("URUN[Tarih]", a) + ")" }, { v: xlT(te.filter(x => xlAyda(x.tarih, Y, a)).map(x => x.adet)), f: "SUMIFS(TESLIM[Adet]," + xlAyKosul("TESLIM[Tarih]", a) + ")" }])] },
      { tip: "tablo", ad: "İMALATLAR", tablo: "IMALAT", baslik: "İMALAT KAYITLARI", alt: "Çeşit ve adet ÜRÜNLER sayfasından gelir.", dondur: 2, toplamYeri: 1, satirlar: im.map(x => { const r = ur.filter(q => q.imalat_id === x.id); return [x.no, xlTarih(x.tarih), x.yapan || "", x.atolye || "", r.length, xlT(r.map(q => q.adet)), x.aciklama || ""]; }), sutunlar: [
        { ad: "İmalat No", g: 13, b: 1, hiza: "center", topla: "say" }, { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Yapan", g: 28 }, { ad: "Atölye", g: 20 }, { ad: "Ürün çeşidi", g: 11, t: "sayi", f: "IF(" + IM + '="","",COUNTIF(URUN[İmalat No],' + IM + "))" }, { ad: "Yapılan adet", g: 12, t: "sayi", topla: "top", f: "IF(" + IM + '="","",SUMIF(URUN[İmalat No],' + IM + ",URUN[Adet]))" }, { ad: "Açıklama", g: 50, sar: 1 }] },
      { tip: "tablo", ad: "ÜRÜNLER", tablo: "URUN", baslik: "YAPILAN ÜRÜNLER", alt: "Depoda = Adet - Teslim edilen. Hazır bekleyenleri görmek için Durum sütununu süz.", dondur: 2, toplamYeri: 1, satirlar: ur.map(x => [x.kod, x.ad, x.ozellik || "", no(x), xlTarih(x.im.tarih), +x.adet || 0, x.tes, x.adet - x.tes, D(x), x.dolap_raf || ""]), sutunlar: [
        { ad: "Ürün kodu", g: 14, b: 1, hiza: "center" }, { ad: "Ürün", g: 34, b: 1, topla: "say" }, { ad: "Ölçü / özellik", g: 30 }, { ad: "İmalat No", g: 13, hiza: "center" }, { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Adet", g: 10, t: "sayi", topla: "top" }, { ad: "Teslim edilen", g: 11, t: "sayi", topla: "top", f: "SUMIF(TESLIM[Ürün kodu]," + U + "[Ürün kodu]],TESLIM[Adet])" }, { ad: "Depoda", g: 10, t: "sayi", b: 1, topla: "top", eksiKirmizi: 1, f: U + "[Adet]]-" + U + "[Teslim edilen]]" },
        { ad: "Durum", g: 17, hiza: "center", renkler: { "DEPODA": "uyari", "KISMEN TESLİM": "mavi", "TESLİM EDİLDİ": "iyi" }, f: "IF(" + U + '[Ürün kodu]]="","",IF(' + U + '[Teslim edilen]]<=0,"DEPODA",IF(' + U + '[Depoda]]>0,"KISMEN TESLİM","TESLİM EDİLDİ")))' }, { ad: "Dolap / raf", g: 20 }] },
      { tip: "tablo", ad: "TESLİMLER", tablo: "TESLIM", baslik: "BİRİMLERE TESLİM", alt: "Ürün adı koddan kendiliğinden gelir.", dondur: 2, toplamYeri: 1, satirlar: te.map(x => { const q = ub.get(x.urun_id) || {}; return [x.tutanak_no || "", xlTarih(x.tarih), q.kod || "", q.ad || "", +x.adet || 0, x.tesis || "", x.teslim_eden || "", x.teslim_alan || "", x.aciklama || ""]; }), sutunlar: [
        { ad: "Tutanak No", g: 13, b: 1, hiza: "center", topla: "say" }, { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Ürün kodu", g: 14, hiza: "center" }, { ad: "Ürün", g: 34, f: "IF(" + TK + '="","",IFERROR(INDEX(URUN[Ürün],MATCH(' + TK + ',URUN[Ürün kodu],0)),"KOD YANLIŞ"))' }, { ad: "Adet", g: 10, t: "sayi", topla: "top" }, { ad: "Teslim edilen birim", g: 34 }, { ad: "Teslim eden", g: 26 }, { ad: "Teslim alan", g: 26 }, { ad: "Açıklama", g: 36, sar: 1 }] },
      { tip: "tablo", ad: "KULLANILAN MALZEME", tablo: "IMALZEME", baslik: "İMALATTA KULLANILAN MALZEME", alt: "Depodan imalata çıkan malzemeler.", dondur: 2, toplamYeri: 1, satirlar: girdi.slice().sort(t0).map(x => [no(x), xlTarih(x.tarih), x.ad, Math.round(-x.miktar * 1000) / 1000, x.birim || ""]), sutunlar: [
        { ad: "İmalat No", g: 13, hiza: "center" }, { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Malzeme", g: 54, b: 1, topla: "say" }, { ad: "Miktar", g: 11, t: "sayi" }, { ad: "Birim", g: 10, hiza: "center" }] }]
  };
}

/* ---- ZİMMET ---- satir: {no,tarih,alan,bolum,malzeme,adet,eden,aciklama} */
function xlZimmet(l, c) {
  l = l.slice().sort((a, b) => (a.tarih || "") < (b.tarih || "") ? -1 : (a.tarih || "") > (b.tarih || "") ? 1 : a.no - b.no);
  const Y = String(c.yil), by = c.bugun.slice(0, 4), ay = +c.bugun.slice(5, 7), T = f => xlT(l.filter(f).map(x => x.adet)), kisi = [...new Set(l.map(x => x.alan))].sort((a, b) => a.localeCompare(b, "tr")), K = "KISI[[#This Row],[Teslim alan]]";
  const kis = kisi.map(k => { const r = l.filter(x => x.alan === k), t = r.map(x => xlTarih(x.tarih)).filter(Boolean); return [k, r[0].bolum || "", r.length, T(x => x.alan === k), t.length ? Math.max(...t) : ""]; });
  return {
    dosya: "10-ZİMMET\\ZİMMET TAKİP " + Y + ".xlsx", renk: "375623", yil: c.yil, baslik: "ZİMMET TAKİP", alt: xlUstBilgi(c),
    kilavuz: ["Verilen her malzemeyi ZİMMET KAYITLARI sayfasına bir satır yaz.", "Yeni kişiyi KİŞİLER sayfasının altına ekle; kaç malzeme aldığı kendiliğinden sayılır."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "Zimmeti olan", v: kisi.length, f: 'COUNTIF(KISI[Kalem],">0")' }, { ad: "Verilen kalem", v: l.length, f: "COUNTA(ZIMMET[Malzeme])" }, { ad: "Toplam adet", v: T(() => 1), f: "SUM(ZIMMET[Adet])" }, { ad: "Bu ay verilen adet", v: T(x => xlAyda(x.tarih, by, ay)), f: "SUMIFS(ZIMMET[Adet]," + xlBuAy("ZIMMET[Tarih]") + ")", renk: "iyi" }],
        sol: [{ baslik: "EN ÇOK VERİLEN MALZEMELER", sutunlar: ["Malzeme", "Adet"], cubuk: 1, satirlar: xlEnCok(l, x => x.malzeme, x => x.adet, 12).map(([k, v], i) => [k, { v, f: "SUMIF(ZIMMET[Malzeme]," + xlOlcut("$B" + (11 + i)) + ",ZIMMET[Adet])" }]) }],
        sag: [xlAyBlok("AYLARA GÖRE", ["Kalem", "Adet"], a => [{ v: l.filter(x => xlAyda(x.tarih, Y, a)).length, f: "COUNTIFS(" + xlAyKosul("ZIMMET[Tarih]", a) + ")" }, { v: T(x => xlAyda(x.tarih, Y, a)), f: "SUMIFS(ZIMMET[Adet]," + xlAyKosul("ZIMMET[Tarih]", a) + ")" }])] },
      { tip: "tablo", ad: "ZİMMET KAYITLARI", tablo: "ZIMMET", baslik: "ZİMMET KAYITLARI", alt: "Her malzeme ayrı satırdır.", dondur: 3, toplamYeri: 1, satirlar: l.map(x => [x.no, xlTarih(x.tarih), x.alan, x.bolum || "", x.malzeme, +x.adet || 0, x.eden || "", x.aciklama || ""]), sutunlar: [
        { ad: "Kayıt No", g: 9, t: "tam" }, { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Teslim alan", g: 30, b: 1 }, { ad: "Atölye / tesis", g: 24 }, { ad: "Malzeme", g: 40, topla: "say" }, { ad: "Adet", g: 9, t: "sayi", topla: "top" }, { ad: "Teslim eden", g: 26 }, { ad: "Açıklama", g: 36 }] },
      { tip: "tablo", ad: "KİŞİLER", tablo: "KISI", baslik: "KİŞİ KİŞİ ZİMMET", alt: "Kalem, adet ve son tarih ZİMMET KAYITLARI sayfasından hesaplanır.", dondur: 1, satirlar: kis, sutunlar: [
        { ad: "Teslim alan", g: 32, b: 1 }, { ad: "Atölye / tesis", g: 26 }, { ad: "Kalem", g: 11, t: "sayi", topla: "top", f: "IF(" + K + '="","",COUNTIF(ZIMMET[Teslim alan],' + K + "))" }, { ad: "Toplam adet", g: 13, t: "sayi", topla: "top", f: "IF(" + K + '="","",SUMIF(ZIMMET[Teslim alan],' + K + ",ZIMMET[Adet]))" }, { ad: "Son teslim", g: 14, t: "tarih", f: "IF(" + K + '="","",IFERROR(_xlfn.AGGREGATE(14,6,ZIMMET[Tarih]/((ZIMMET[Teslim alan]=' + K + ')*(ZIMMET[Tarih]<>"")),1),""))' }] }]
  };
}

/* ---- EMANET ---- */
function xlEmanet(urunler, kayitlar, c) {
  const Y = String(c.yil), b = xlTarih(c.bugun), W = "GONDERIM[[#This Row],", M = "MALZEME[[#This Row],", l = [];
  kayitlar.slice().sort((x, y) => (x.tarih || "") < (y.tarih || "") ? -1 : (x.tarih || "") > (y.tarih || "") ? 1 : x.id - y.id).forEach(r => (r.kalemler || []).forEach(k => {
    const dis = r.kapali ? 0 : Math.max(0, (+k.giden || 0) - (+k.gelen || 0) - (+k.eksik || 0)), gel = r.kapali ? (+k.giden || 0) - (+k.eksik || 0) : +k.gelen || 0;
    l.push({ id: r.id, tarih: r.tarih, birim: r.birim || "", dis, k, sat: [r.id, xlTarih(r.tarih), r.birim || "", k.ad, +k.giden || 0, gel, +k.eksik || 0, dis, r.gelenTarih ? xlTarih(r.gelenTarih) : "", dis && r.tarih ? b - xlTarih(r.tarih) : "", dis ? "DIŞARIDA" : +k.eksik ? "KAYIP VAR" : "GELDİ", r.irtibat || "", /^Excel S\.NO/.test(r.aciklama || "") ? "" : r.aciklama || ""] });
  }));
  const mal = urunler.slice().sort((x, y) => x.ad.localeCompare(y.ad, "tr")).map(u => { const r = l.filter(x => x.k.ad.toLocaleUpperCase("tr-TR") === u.ad.toLocaleUpperCase("tr-TR")), d = xlT(r.map(x => x.sat[7])), y = xlT(r.map(x => x.sat[6])), t = u.toplam == null || u.toplam === "" ? "" : +u.toplam; return [u.ad, t, d, y, t === "" ? "" : t - d - y, t === "" ? "TOPLAMI YAZ" : t - d - y < 0 ? "SAYIM GEREK" : d ? "DIŞARIDA VAR" : "DEPODA"]; });
  const ac = l.filter(x => x.dis), dt = xlEnCok(ac, x => x.birim, x => x.dis, 12), mo = xlOlcut("MALZEME[[#This Row],[Malzeme]]");
  return {
    dosya: "15-EMANET\\EMANET TAKİP " + Y + ".xlsx", renk: "833C0B", yil: c.yil, baslik: "EMANET TAKİP", alt: "Masa, sandalye, çadır  ·  " + xlUstBilgi(c),
    kilavuz: ["Malzeme gönderince GÖNDERİMLER sayfasının altına bir satır yaz: tarih, yer, malzeme, giden adet.", "Geri gelince aynı satırda Gelen adedini ve geldiği günü yaz. Gelmeyecek olanı Kayıp sütununa yaz.", "Depoda kaç tane kaldığını MALZEMELER sayfası gösterir."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "Dışarıdaki adet", v: xlT(ac.map(x => x.dis)), f: "SUM(GONDERIM[Dışarıda])", renk: "uyari" }, { ad: "Geri gelmeyen satır", v: ac.length, f: 'COUNTIF(GONDERIM[Durum],"DIŞARIDA")', renk: "uyari" }, { ad: "Malzeme çeşidi", v: urunler.length, f: "COUNTA(MALZEME[Malzeme])" }, { ad: "Kayıp adet", v: xlT(l.map(x => x.sat[6])), f: "SUM(GONDERIM[Kayıp])", renk: "kotu" }],
        sol: [{ baslik: "DEPODA NE VAR", sutunlar: ["Malzeme", "Toplam", "Dışarıda", "Depoda"], satirlar: mal.map((r, i) => { const bul = k => "IFERROR(INDEX(MALZEME[" + k + "],MATCH(" + xlOlcut("$B" + (11 + i)).slice(4) + ",MALZEME[Malzeme],0)),\"\")", sf = k => 'IF(' + bul(k) + '="","?",' + bul(k) + ")"; return [r[0], { v: r[1] === "" ? "?" : r[1], f: sf("Toplam") }, { v: r[2], f: bul("Dışarıda") }, { v: r[4] === "" ? "?" : r[4], f: sf("Depoda") }]; }) }],
        sag: [{ baslik: "ŞU AN NEREDE", sutunlar: ["Yer", "Adet"], cubuk: 1, satirlar: dt.map(([k, v], i) => [k, { v, f: "SUMIF(GONDERIM[Nereye]," + xlOlcut("$G" + (11 + i)) + ",GONDERIM[Dışarıda])" }]) }, xlAyBlok("AYLARA GÖRE GÖNDERİM", ["Satır", "Adet"], a => [{ v: l.filter(x => xlAyda(x.tarih, Y, a)).length, f: "COUNTIFS(" + xlAyKosul("GONDERIM[Gittiği gün]", a) + ")" }, { v: xlT(l.filter(x => xlAyda(x.tarih, Y, a)).map(x => x.k.giden)), f: "SUMIFS(GONDERIM[Giden]," + xlAyKosul("GONDERIM[Gittiği gün]", a) + ")" }])] },
      { tip: "tablo", ad: "GÖNDERİMLER", tablo: "GONDERIM", baslik: "EMANET GÖNDERİMLERİ", alt: "Her malzeme ayrı satırdır. Hâlâ dışarıda olanları görmek için Durum sütununu süz.", dondur: 3, toplamYeri: 2, satirlar: l.map(x => x.sat), sutunlar: [
        { ad: "Kayıt No", g: 9, t: "tam" }, { ad: "Gittiği gün", g: 12, t: "tarih" }, { ad: "Nereye", g: 36, b: 1 }, { ad: "Malzeme", g: 32, liste: urunler.map(u => u.ad) }, { ad: "Giden", g: 9, t: "sayi", topla: "top" }, { ad: "Gelen", g: 9, t: "sayi", topla: "top" }, { ad: "Kayıp", g: 9, t: "sayi", topla: "top", pozKirmizi: "0" },
        { ad: "Dışarıda", g: 10, t: "sayi", b: 1, topla: "top", f: "MAX(0," + W + "[Giden]]-" + W + "[Gelen]]-" + W + "[Kayıp]])" }, { ad: "Geldiği gün", g: 12, t: "tarih" }, { ad: "Kaç gündür", g: 10, t: "tam", pozKirmizi: "15", f: "IF(OR(" + W + "[Dışarıda]]=0," + W + '[Gittiği gün]]=""),"",TODAY()-' + W + "[Gittiği gün]])" },
        { ad: "Durum", g: 13, hiza: "center", renkler: { "DIŞARIDA": "uyari", "GELDİ": "iyi", "KAYIP VAR": "kotu" }, f: "IF(" + W + '[Malzeme]]="","",IF(' + W + '[Dışarıda]]>0,"DIŞARIDA",IF(' + W + '[Kayıp]]>0,"KAYIP VAR","GELDİ")))' }, { ad: "İrtibat", g: 32 }, { ad: "Açıklama", g: 36 }] },
      { tip: "tablo", ad: "MALZEMELER", tablo: "MALZEME", baslik: "EMANET MALZEMELERİ", alt: "Depoda = Toplam - Dışarıda - Kayıp. Toplam adedi sayımla yazılır.", dondur: 1, satirlar: mal, sutunlar: [
        { ad: "Malzeme", g: 36, b: 1, topla: "say" }, { ad: "Toplam", g: 11, t: "sayi" }, { ad: "Dışarıda", g: 11, t: "sayi", f: "SUMIF(GONDERIM[Malzeme]," + mo + ",GONDERIM[Dışarıda])" }, { ad: "Kayıp", g: 11, t: "sayi", f: "SUMIF(GONDERIM[Malzeme]," + mo + ",GONDERIM[Kayıp])" }, { ad: "Depoda", g: 11, t: "sayi", b: 1, eksiKirmizi: 1, f: "IF(" + M + '[Toplam]]="","",' + M + "[Toplam]]-" + M + "[Dışarıda]]-" + M + "[Kayıp]])" },
        { ad: "Durum", g: 17, hiza: "center", renkler: { "DEPODA": "iyi", "DIŞARIDA VAR": "uyari", "SAYIM GEREK": "kotu", "TOPLAMI YAZ": "gri" }, f: "IF(" + M + '[Malzeme]]="","",IF(' + M + '[Toplam]]="","TOPLAMI YAZ",IF(' + M + '[Depoda]]<0,"SAYIM GEREK",IF(' + M + '[Dışarıda]]>0,"DIŞARIDA VAR","DEPODA"))))' }] }]
  };
}

/* ---- CİHAZLAR ---- */
function xlCihaz(l, c) {
  const say = f => l.filter(f).length, gr = [...new Set(l.map(x => x.grup))], yer = xlEnCok(l, x => x.konum, null, 12), D = ["SAĞLAM", "ARIZALI", "SERVİSTE", "HURDA"];
  return {
    dosya: "16-CİHAZLAR\\CİHAZ LİSTESİ " + c.yil + ".xlsx", renk: "1F6F78", yil: c.yil, baslik: "CİHAZ LİSTESİ", alt: xlUstBilgi(c),
    kilavuz: ["Yeni cihazı CİHAZLAR sayfasının altına yaz.", "Cihaz bozulunca ya da servise gidince Durum sütununu listeden değiştir; özet kendiliğinden güncellenir."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "Toplam cihaz", v: l.length, f: "COUNTA(CIHAZ[Cihaz])" }, { ad: "Sağlam", v: say(x => x.durum === "SAĞLAM"), f: 'COUNTIF(CIHAZ[Durum],"SAĞLAM")', renk: "iyi" }, { ad: "Arızalı", v: say(x => x.durum === "ARIZALI"), f: 'COUNTIF(CIHAZ[Durum],"ARIZALI")', renk: "kotu" }, { ad: "Serviste", v: say(x => x.durum === "SERVİSTE"), f: 'COUNTIF(CIHAZ[Durum],"SERVİSTE")', renk: "uyari" }],
        sol: [{ baslik: "GRUPLARA GÖRE", sutunlar: ["Grup", "Toplam", "Sağlam", "Arızalı"], toplam: 1, satirlar: gr.map((g, i) => { const h = "$B" + (11 + i); return [g, { v: say(x => x.grup === g), f: "COUNTIF(CIHAZ[Grup]," + h + ")" }].concat(["SAĞLAM", "ARIZALI"].map(d => ({ v: say(x => x.grup === g && x.durum === d), f: "COUNTIFS(CIHAZ[Grup]," + h + ',CIHAZ[Durum],"' + d + '")' }))); }) }],
        sag: [{ baslik: "BULUNDUĞU YERE GÖRE", sutunlar: ["Yer", "Cihaz"], cubuk: 1, satirlar: yer.map(([k, v], i) => [k, { v, f: "COUNTIF(CIHAZ[Bulunduğu yer]," + xlOlcut("$G" + (11 + i)) + ")" }]) }] },
      { tip: "tablo", ad: "CİHAZLAR", tablo: "CIHAZ", baslik: "CİHAZ LİSTESİ", alt: "Durumu listeden seç.", dondur: 3, toplamYeri: 1, satirlar: l.map(x => [/^\d+$/.test(x.no) ? +x.no : x.no, x.grup, x.ad, x.marka || "", x.model || "", x.guc || "", x.seriNo || "", x.konum || "", x.durum, x.aciklama || ""]), sutunlar: [
        { ad: "No", g: 8, t: "tam" }, { ad: "Grup", g: 24, liste: gr }, { ad: "Cihaz", g: 34, b: 1, topla: "say" }, { ad: "Marka", g: 18 }, { ad: "Model", g: 20 }, { ad: "Güç / kapasite", g: 16 }, { ad: "Seri no", g: 22 }, { ad: "Bulunduğu yer", g: 28 }, { ad: "Durum", g: 12, hiza: "center", liste: D, renkler: { "SAĞLAM": "iyi", "ARIZALI": "kotu", "SERVİSTE": "uyari", "HURDA": "gri" } }, { ad: "Açıklama", g: 60, sar: 1 }] }]
  };
}

/* ---- TAMİR ---- satir: {etiket,cins,marka,model,seriNo,tesis,tarih,getiren,ariza,islem,parcalar,usta,durum,teslimTarih,teslimAlan} */
const XL_TAMIR_KAPALI = ["TESLİM EDİLDİ", "DEPOYA ALINDI", "HURDA"];
function xlTamir(l, c) {
  l = l.slice().sort((a, b) => (a.tarih || "") < (b.tarih || "") ? -1 : (a.tarih || "") > (b.tarih || "") ? 1 : 0);
  const Y = String(c.yil), by = c.bugun.slice(0, 4), ay = +c.bugun.slice(5, 7), b = xlTarih(c.bugun), W = "TAMIR[[#This Row],", E = "MAKINE[[#This Row],[Etiket]]", D = ["GELDİ", "TAMİRDE", "PARÇA BEKLİYOR", "HAZIR", "TESLİM EDİLDİ", "DEPOYA ALINDI", "HURDA"];
  const RK = { "GELDİ": "uyari", "TAMİRDE": "mavi", "PARÇA BEKLİYOR": "kotu", "HAZIR": "iyi", "TESLİM EDİLDİ": "gri", "DEPOYA ALINDI": "mavi", "HURDA": "gri" }, sayac = {};
  const kap = x => XL_TAMIR_KAPALI.includes(x.durum), gun = x => !x.tarih ? "" : x.teslimTarih ? xlTarih(x.teslimTarih) - xlTarih(x.tarih) : kap(x) ? "" : b - xlTarih(x.tarih);
  const S = l.map(x => { sayac[x.etiket] = (sayac[x.etiket] || 0) + 1; return [x.etiket, sayac[x.etiket], x.cins, [x.marka, x.model].filter(Boolean).join(" "), x.tesis || "", xlTarih(x.tarih), x.getiren || "", x.ariza || "", x.islem || "", x.parcalar || "", x.usta || "", x.durum, xlTarih(x.teslimTarih), x.teslimAlan || "", gun(x)]; });
  const mak = [...new Set(l.map(x => x.etiket))].sort((a, z) => a.localeCompare(z, "tr", { numeric: true })).map(e => { const r = l.filter(x => x.etiket === e), s = r[r.length - 1]; return [e, s.cins, s.marka || "", s.model || "", s.seriNo || "", s.tesis || "", r.length, Math.max(...r.map(x => xlTarih(x.tarih) || 0)) || "", s.durum]; });
  const say = f => l.filter(f).length, ort = l.filter(x => x.teslimTarih && x.tarih).map(gun);
  return {
    dosya: "17-TAMİR TAKİP\\TAMİR TAKİP " + Y + ".xlsx", renk: "7B2C2C", yil: c.yil, baslik: "TAMİR TAKİP", alt: xlUstBilgi(c),
    kilavuz: ["Tamire gelen her malzeme için TAMİR KAYITLARI sayfasına bir satır yaz. Aynı malzeme tekrar gelirse aynı etiketle yeni satır aç; kaçıncı geliş olduğu kendiliğinden sayılır.", "İş ilerledikçe Durum sütununu listeden değiştir. Teslim edince teslim tarihini yaz, kaç günde bittiği hesaplanır.", "Bir makinenin kaç kez geldiğini ve son durumunu MAKİNELER sayfası gösterir. Yeni etiketi oraya da ekle."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "Atölyede olan", v: say(x => !kap(x)), f: 'COUNTA(TAMIR[Etiket])-SUM(COUNTIF(TAMIR[Durum],{"TESLİM EDİLDİ","DEPOYA ALINDI","HURDA"}))', renk: "uyari" }, { ad: "Parça bekleyen", v: say(x => x.durum === "PARÇA BEKLİYOR"), f: 'COUNTIF(TAMIR[Durum],"PARÇA BEKLİYOR")', renk: "kotu" }, { ad: "Teslime hazır", v: say(x => x.durum === "HAZIR"), f: 'COUNTIF(TAMIR[Durum],"HAZIR")', renk: "iyi" }, { ad: "Ortalama tamir süresi (gün)", v: ort.length ? xlT(ort) / ort.length : 0, f: 'IFERROR(AVERAGEIFS(TAMIR[Kaç gün],TAMIR[Teslim tarihi],">0"),0)' },
        { ad: "Bu ay gelen", v: say(x => xlAyda(x.tarih, by, ay)), f: "COUNTIFS(" + xlBuAy("TAMIR[Geliş tarihi]") + ")" }, { ad: "Bu ay teslim edilen", v: say(x => xlAyda(x.teslimTarih, by, ay)), f: "COUNTIFS(" + xlBuAy("TAMIR[Teslim tarihi]") + ")" }, { ad: "15 günü geçen", v: say(x => !kap(x) && gun(x) > 15), f: 'COUNTIFS(TAMIR[Kaç gün],">15",TAMIR[Teslim tarihi],"",TAMIR[Durum],"<>HURDA",TAMIR[Durum],"<>DEPOYA ALINDI",TAMIR[Durum],"<>TESLİM EDİLDİ")', renk: "kotu" }, { ad: "Hurdaya ayrılan", v: say(x => x.durum === "HURDA"), f: 'COUNTIF(TAMIR[Durum],"HURDA")' }],
        sol: [{ baslik: "DURUMA GÖRE", sutunlar: ["Durum", "Sayı"], toplam: 1, cubuk: 1, satirlar: D.map((d, i) => [d, { v: say(x => x.durum === d), f: "COUNTIF(TAMIR[Durum],$B" + (14 + i) + ")" }]) }, { baslik: "TESİSLERE GÖRE", sutunlar: ["Tesis", "Gelen"], cubuk: 1, satirlar: xlEnCok(l, x => x.tesis, null, 10).map(([k, v], i) => [k, { v, f: "COUNTIF(TAMIR[Tesis]," + xlOlcut("$B" + (25 + i)) + ")" }]) }],
        sag: [xlAyBlok("AYLARA GÖRE", ["Gelen", "Teslim"], a => [{ v: say(x => xlAyda(x.tarih, Y, a)), f: "COUNTIFS(" + xlAyKosul("TAMIR[Geliş tarihi]", a) + ")" }, { v: say(x => xlAyda(x.teslimTarih, Y, a)), f: "COUNTIFS(" + xlAyKosul("TAMIR[Teslim tarihi]", a) + ")" }]), { baslik: "USTALARA GÖRE", sutunlar: ["Usta", "Baktığı iş"], cubuk: 1, satirlar: xlEnCok(l, x => x.usta, null, 10).map(([k, v], i) => [k, { v, f: "COUNTIF(TAMIR[Usta]," + xlOlcut("$G" + (30 + i)) + ")" }]) }] },
      { tip: "tablo", ad: "TAMİR KAYITLARI", tablo: "TAMIR", baslik: "TAMİR KAYITLARI", alt: "Her geliş ayrı satırdır. 15 günü geçenler kırmızı görünür.", dondur: 3, toplamYeri: 2, satirlar: S, sutunlar: [
        { ad: "Etiket", g: 10, b: 1, hiza: "center", topla: "say" }, { ad: "Kaçıncı geliş", g: 9, t: "tam", f: "IF(" + W + '[Etiket]]="","",COUNTIF(INDEX(TAMIR[Etiket],1):' + W + "[Etiket]]," + W + "[Etiket]]))" }, { ad: "Malzeme cinsi", g: 26, b: 1 }, { ad: "Marka / model", g: 22 }, { ad: "Tesis", g: 28 }, { ad: "Geliş tarihi", g: 12, t: "tarih" }, { ad: "Getiren", g: 20 }, { ad: "Arıza", g: 36, sar: 1 }, { ad: "Yapılan işlem", g: 40, sar: 1 }, { ad: "Değişen parça", g: 28, sar: 1 }, { ad: "Usta", g: 22 },
        { ad: "Durum", g: 17, hiza: "center", liste: D, renkler: RK }, { ad: "Teslim tarihi", g: 12, t: "tarih" }, { ad: "Teslim alan", g: 22 },
        { ad: "Kaç gün", g: 9, t: "tam", pozKirmizi: "15", f: "IF(" + W + '[Geliş tarihi]]="","",IF(' + W + '[Teslim tarihi]]<>"",' + W + "[Teslim tarihi]]-" + W + "[Geliş tarihi]],IF(OR(" + XL_TAMIR_KAPALI.map(d => W + '[Durum]]="' + d + '"').join(",") + '),"",TODAY()-' + W + "[Geliş tarihi]])))" }] },
      { tip: "tablo", ad: "MAKİNELER", tablo: "MAKINE", baslik: "MAKİNE KARTLARI", alt: "Aynı makine kaç kez gelmiş, son durumu ne.", dondur: 2, toplamYeri: 1, satirlar: mak, sutunlar: [
        { ad: "Etiket", g: 10, b: 1, hiza: "center" }, { ad: "Malzeme cinsi", g: 28, b: 1 }, { ad: "Marka", g: 18 }, { ad: "Model", g: 20 }, { ad: "Seri no", g: 22 }, { ad: "Tesis", g: 30 }, { ad: "Geliş sayısı", g: 11, t: "tam", pozKirmizi: "2", f: "IF(" + E + '="","",COUNTIF(TAMIR[Etiket],' + E + "))" },
        { ad: "Son geliş", g: 12, t: "tarih", f: "IF(" + E + '="","",IFERROR(_xlfn.AGGREGATE(14,6,TAMIR[Geliş tarihi]/(TAMIR[Etiket]=' + E + '),1),""))' }, { ad: "Son durum", g: 17, hiza: "center", renkler: RK, f: "IF(" + E + '="","",IFERROR(LOOKUP(2,1/(TAMIR[Etiket]=' + E + '),TAMIR[Durum]),""))' }] }]
  };
}

/* ---- MALZEME TESLİM TUTANAĞI ---- (2026-12-28) Malzeme ver fişi: yazdırılan formun aynısı PDF + Excel, ay klasöründe */
function xlFisler(hareket) {   // depo hareketlerinden fişler (açıklamadaki "FİŞ Ç-…" etiketiyle)
  const m = new Map();
  hareket.forEach(x => {
    const e = /FİŞ (Ç-\d{8}-\d{4,6})/.exec(x.aciklama || ""); if (!e || x.tur !== "SARF ÇIKIŞ") return;
    if (!m.has(e[1])) { const p = x.aciklama.split(" · ").filter(s => !s.includes("FİŞ " + e[1])), a = p.findIndex(s => s.startsWith("Teslim alan: ")), alan = a < 0 ? "" : p.splice(a, 1)[0].slice(13).trim(); m.set(e[1], { no: e[1], tarih: String(x.tarih).slice(0, 10), yer: x.tesis || "", alan, veren: x.kisi || "", aciklama: p.join(" · "), kalemler: [] }); }
    m.get(e[1]).kalemler.push({ ad: x.ad, miktar: -x.miktar, birim: x.birim });
  });
  return [...m.values()];
}
function xlFisYol(f) { return "12-DEPO\\TESLİM TUTANAKLARI\\" + f.tarih.slice(0, 4) + "\\" + f.tarih.slice(5, 7) + "-" + XL_AY[+f.tarih.slice(5, 7) - 1] + "\\" + f.tarih.replace(/-/g, ".") + " - " + (f.yer || "YERSİZ").replace(/[\\\/:*?"<>|]+/g, "-").trim() + " - " + f.no; }
function xlFisForm(f, birim) {
  const h = [], O = { kenar: "form", sar: 1, sz: 11 }, B = Object.assign({ b: 1, hiza: "center" }, O), ust = { b: 1, sz: 12, hiza: "center" }, n = Math.max(10, f.kalemler.length), yuk = { 1: 18, 2: 18, 3: 18, 4: 8, 5: 26, 6: 20, 7: 24 };
  ["İSTANBUL BÜYÜKŞEHİR BELEDİYESİ BAŞKANLIĞI", "DESTEK HİZMETLERİ DAİRE BAŞKANLIĞI", "İŞLETMELER MÜDÜRLÜĞÜ"].forEach((v, i) => h.push({ r: 1 + i, c: 0, c2: 4, v, o: ust }));
  h.push({ r: 5, c: 0, c2: 4, v: "MALZEME TESLİM TUTANAĞI", o: { b: 1, sz: 14, hiza: "center" } }, { r: 6, c: 0, c2: 2, v: "Fiş: " + f.no, o: { sz: 11 } }, { r: 6, c: 3, v: "TARİH:", o: { b: 1, sz: 11, hiza: "right" } }, { r: 6, c: 4, v: xlTarih(f.tarih), o: { b: 1, sz: 11, nf: "tarih" } });
  ["NO", "ÜRÜN ADI", "ADET / BİRİM", "GÖNDEREN", "ALICI"].forEach((v, c) => h.push({ r: 7, c, v, o: B }));
  for (let i = 0; i < n; i++) { const k = f.kalemler[i]; yuk[8 + i] = k ? Math.max(24, 16 * Math.max(Math.ceil(k.ad.length / 34), Math.ceil(f.yer.length / 18))) : 24; [i + 1, k ? k.ad : "", k ? dpSayi(k.miktar) + " " + (k.birim || "ADET") : "", k ? birim : "", k ? f.yer : ""].forEach((v, c) => h.push({ r: 8 + i, c, v, o: c ? O : B })); }
  const r = 9 + n, im = Object.assign({ dik: "top" }, O); yuk[r] = 90; yuk[r + 1] = 60;
  h.push({ r, c: 0, c2: 1, v: "TESLİM EDEN\nADI SOYADI: " + f.veren + "\nTELEFON:\nİMZA:", o: im }, { r, c: 2, c2: 4, v: "TESLİM ALAN\nADI SOYADI: " + f.alan + "\nTELEFON:\nİMZA:", o: im }, { r: r + 1, c: 0, c2: 4, v: "AÇIKLAMALAR\n" + f.aciklama, o: im });
  return { dosya: xlFisYol(f) + ".xlsx", renk: "1F4E78", sayfalar: [{ tip: "form", ad: "TUTANAK", gen: [6, 38, 16, 20, 22], hucreler: h, yuk }] };
}

/* ---- BİRİM İÇİ TALEP ---- form (talep başına bir dosya) + yıllık takip */
function xlTalepForm(t, birim, imza1, imza2) {
  const h = [], O = { kenar: "form", sar: 1, sz: 11 }, ust = { b: 1, sz: 12, hiza: "center" }, n = Math.max(8, t.kalemler.length), yuk = { 1: 18, 2: 18, 3: 18, 4: 18, 5: 14, 6: 28, 7: 10, 8: 24, 9: 24, 10: 10, 11: 26 };
  ["T.C.", "İSTANBUL BÜYÜKŞEHİR BELEDİYESİ", "DESTEK HİZMETLERİ DAİRE BAŞKANLIĞI", "İŞLETMELER ŞUBE MÜDÜRLÜĞÜ"].forEach((v, i) => h.push({ r: 1 + i, c: 0, c2: 3, v, o: ust }));
  h.push({ r: 6, c: 0, c2: 3, v: "Lojistik Destek Merkezi ( Birim İçi Talep )", o: { b: 1, sz: 14, hiza: "center", renk: "FFFFFF", zemin: "1F4E78" } });
  const et = Object.assign({ b: 1, zemin: "DDEBF7" }, O);
  h.push({ r: 8, c: 0, c2: 1, v: "Talep Eden Birim", o: et }, { r: 8, c: 2, c2: 3, v: birim + (t.bolum ? " – " + t.bolum : ""), o: O }, { r: 9, c: 0, c2: 1, v: "Talep Tarihi", o: et }, { r: 9, c: 2, c2: 3, v: xlTarih(t.tarih), o: Object.assign({ nf: "tarih" }, O) });
  ["Sıra No", "Ürün Adı", "Miktar / Birim", "Açıklama"].forEach((v, c) => h.push({ r: 11, c, v, o: Object.assign({ b: 1, zemin: "DDEBF7", hiza: "center" }, O) }));
  for (let i = 0; i < n; i++) { const k = t.kalemler[i] || {}; yuk[12 + i] = Math.max(24, 16 * Math.max(Math.ceil(String(k.ad || "").length / 38), Math.ceil(String(k.aciklama || "").length / 30))); h.push({ r: 12 + i, c: 0, v: i + 1, o: Object.assign({}, O, { hiza: "center" }) }, { r: 12 + i, c: 1, v: k.ad || "", o: O }, { r: 12 + i, c: 2, v: k.miktar || "", o: Object.assign({}, O, { hiza: "center" }) }, { r: 12 + i, c: 3, v: k.aciklama || "", o: O }); }
  const r = 14 + n; yuk[r + 1] = 60;
  h.push({ r, c: 0, c2: 1, v: "Teslim Eden Ad/Soyad / İmza", o: { b: 1, sz: 11, hiza: "center" } }, { r, c: 2, c2: 3, v: "Teslim Alan Ad/Soyad / İmza", o: { b: 1, sz: 11, hiza: "center" } }, { r: r + 1, c: 0, c2: 1, v: t.imza1 || imza1 || "", o: { sz: 11, hiza: "center", dik: "top", sar: 1 } }, { r: r + 1, c: 2, c2: 3, v: t.imza2 || imza2 || "", o: { sz: 11, hiza: "center", dik: "top", sar: 1 } });
  return { dosya: xlTalepYol(t), renk: "1F4E78", sayfalar: [{ tip: "form", ad: "TALEP", gen: [9, 40, 20, 34], hucreler: h, yuk }] };
}
function xlTalepYol(t) { const T = t.tarih || ""; return "18-BİRİM İÇİ TALEP\\" + (T ? T.slice(0, 4) + "\\" + T.slice(5, 7) + "-" + XL_AY[+T.slice(5, 7) - 1] : "TARİHSİZ") + "\\" + (T ? T.replace(/-/g, ".") + " - " : "") + String(t.bolum || "BİRİM İÇİ TALEP").replace(/[\\\/:*?"<>|]+/g, "-").trim() + " - No " + t.id + ".xlsx"; }
function xlTalep(l, c) {
  const Y = String(c.yil), by = c.bugun.slice(0, 4), ay = +c.bugun.slice(5, 7); l = l.filter(x => String(x.tarih || "").startsWith(Y)).sort((a, b) => a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : a.id - b.id);
  const k = []; l.forEach(t => (t.kalemler || []).forEach((x, i) => k.push({ t, i, x }))); const bol = t => t.bolum || "BÖLÜM YAZILMAMIŞ", tek = f => k.filter(x => x.i === 0 && f(x.t)).length;
  const W = "TALEP[[#This Row],";
  return {
    dosya: "18-BİRİM İÇİ TALEP\\" + Y + "\\BİRİM İÇİ TALEP TAKİP " + Y + ".xlsx", renk: "4B3B7C", yil: c.yil, baslik: "BİRİM İÇİ TALEP TAKİP", alt: xlUstBilgi(c),
    kilavuz: ["Her talebin formu aynı klasörde, ay ay ayrı dosyadadır.", "Elle devam ederken istenen her ürünü ayrı satır yaz, aynı talebin satırlarına aynı talep numarasını ver."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "Bu yıl talep", v: tek(() => 1), f: "SUM(TALEP[İlk satır])" }, { ad: "İstenen kalem", v: k.length, f: "COUNTA(TALEP[Ürün])" }, { ad: "Bu ay talep", v: tek(t => xlAyda(t.tarih, by, ay)), f: "SUMIFS(TALEP[İlk satır]," + xlBuAy("TALEP[Tarih]") + ")", renk: "iyi" }, { ad: "Talep eden bölüm", v: new Set(l.map(bol)).size, f: 'SUMPRODUCT((TALEP[Bölüm]<>"")/COUNTIF(TALEP[Bölüm],TALEP[Bölüm]&""))' }],
        sol: [{ baslik: "BÖLÜMLERE GÖRE", sutunlar: ["Bölüm", "Talep", "Kalem"], toplam: 1, cubuk: 1, satirlar: xlEnCok(l, bol, null, 40).map(([b, v], i) => { const h = xlOlcut("$B" + (11 + i)); return [b, { v, f: "SUMIF(TALEP[Bölüm]," + h + ",TALEP[İlk satır])" }, { v: k.filter(x => bol(x.t) === b).length, f: "COUNTIF(TALEP[Bölüm]," + h + ")" }]; }) }],
        sag: [xlAyBlok("AYLARA GÖRE", ["Talep", "Kalem"], a => [{ v: tek(t => xlAyda(t.tarih, Y, a)), f: "SUMIFS(TALEP[İlk satır]," + xlAyKosul("TALEP[Tarih]", a) + ")" }, { v: k.filter(x => xlAyda(x.t.tarih, Y, a)).length, f: "COUNTIFS(" + xlAyKosul("TALEP[Tarih]", a) + ")" }])] },
      { tip: "tablo", ad: "TALEPLER", tablo: "TALEP", baslik: "BİRİM İÇİ TALEPLER", alt: "İstenen her ürün ayrı satırdır.", dondur: 3, toplamYeri: 2, satirlar: k.map(({ t, i, x }) => [t.id, xlTarih(t.tarih), bol(t), x.ad || "", x.miktar || "", x.aciklama || "", i ? 0 : 1]), sutunlar: [
        { ad: "Talep No", g: 9, t: "tam" }, { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Bölüm", g: 28, b: 1 }, { ad: "Ürün", g: 46, topla: "say" }, { ad: "Miktar", g: 18, hiza: "center" }, { ad: "Açıklama", g: 50, sar: 1 }, { ad: "İlk satır", g: 9, t: "tam", topla: "top", f: "IF(" + W + '[Ürün]]="",0,IF(COUNTIF(INDEX(TALEP[Talep No],1):' + W + "[Talep No]]," + W + "[Talep No]])=1,1,0))" }] }]
  };
}

/* ---- TERZİHANE ---- */
function xlTerzi(urunler, stok, cikis, c) {
  const Y = String(c.yil), by = c.bugun.slice(0, 4), ay = +c.bugun.slice(5, 7), W = "TSTOK[[#This Row],", I = "IHTIYAC[[#This Row],", ub = new Map(urunler.map(u => [u.id, u])); cikis = cikis.filter(x => String(x.tarih || "").startsWith(Y)).sort((a, b) => a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : a.id - b.id);
  const sira = b => { const i = ["STD", "3XS", "2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL", "7XL", "8XL"].indexOf(b); return i < 0 ? 100 + (+b || 0) : i; }, bd = b => b === "STD" ? "STD" : String(b);
  const st = stok.slice().sort((a, b) => (ub.get(a.urun_id) || {}).sira - (ub.get(b.urun_id) || {}).sira || a.yer.localeCompare(b.yer, "tr") || (a.model || "").localeCompare(b.model || "", "tr") || sira(a.beden) - sira(b.beden)).map((s, i) => [i + 1, s.urun_id, (ub.get(s.urun_id) || {}).ad || "", s.yer, s.model || "", bd(s.beden), +s.adet || 0, "", 0, +s.adet || 0]);
  const iht = []; urunler.forEach(u => u.bedenler.forEach(b => { const e = xlT(stok.filter(s => s.urun_id === u.id && s.beden === b).map(s => s.adet)), k = +(u.kisi || {})[b] || 0, n = Math.ceil(k * (+u.katsayi || 0) - 1e-9); if (e || k) iht.push([u.id, u.ad, u.grup || "", bd(b), k || "", +u.katsayi || "", n, e, e - n, n > e ? n - e : 0]); }));
  const A = f => xlT(cikis.filter(f).map(x => x.adet)), urunAd = x => x.urun_ad || "";
  return {
    dosya: "14-TERZİHANE\\TERZİHANE TAKİP " + Y + ".xlsx", renk: "6B2C5E", yil: c.yil, baslik: "TERZİHANE TAKİP", alt: xlUstBilgi(c),
    kilavuz: ["Program çalışmazsa verilen kıyafeti VERİLENLER sayfasına yaz ve Stok No sütununa STOK sayfasındaki numarayı gir; stoktan kendiliğinden düşer.", "Yeni gelen kıyafeti STOK sayfasında Elle giriş sütununa yaz.", "Eksik beden için İHTİYAÇ sayfasında Eksik sütununu süz. İhtiyaç = kişi sayısı × katsayı."],
    sayfalar: [
      { tip: "ozet", ad: "ÖZET", kartlar: [{ ad: "Elde olan adet", v: xlT(st.map(r => r[9])), f: "SUM(TSTOK[Kalan])" }, { ad: "Bu yıl verilen adet", v: A(() => 1), f: "SUM(VERILEN[Adet])", renk: "iyi" }, { ad: "Bu ay verilen adet", v: A(x => xlAyda(x.tarih, by, ay)), f: "SUMIFS(VERILEN[Adet]," + xlBuAy("VERILEN[Tarih]") + ")" }, { ad: "Eksik adet", v: xlT(iht.map(r => r[9])), f: "SUM(IHTIYAC[Eksik])", renk: "kotu" }],
        sol: [{ baslik: "BU YIL EN ÇOK VERİLENLER", sutunlar: ["Ürün", "Adet"], cubuk: 1, satirlar: xlEnCok(cikis, urunAd, x => x.adet, 12).map(([k, v], i) => [k, { v, f: "SUMIF(VERILEN[Ürün]," + xlOlcut("$B" + (11 + i)) + ",VERILEN[Adet])" }]) }],
        sag: [xlAyBlok("AYLARA GÖRE VERİLEN", ["Kayıt", "Adet"], a => [{ v: cikis.filter(x => xlAyda(x.tarih, Y, a)).length, f: "COUNTIFS(" + xlAyKosul("VERILEN[Tarih]", a) + ")" }, { v: A(x => xlAyda(x.tarih, Y, a)), f: "SUMIFS(VERILEN[Adet]," + xlAyKosul("VERILEN[Tarih]", a) + ")" }])] },
      { tip: "tablo", ad: "STOK", tablo: "TSTOK", baslik: "TERZİHANE STOK", alt: "Kalan = Adet + Elle giriş - Elle çıkış.", dondur: 3, toplamYeri: 2, satirlar: st, sutunlar: [
        { ad: "Stok No", g: 9, t: "tam" }, { ad: "Ürün No", g: 9, t: "tam" }, { ad: "Ürün", g: 54, b: 1 }, { ad: "Yer", g: 16, liste: ["TERZİHANE", "TUZLA DEPO"] }, { ad: "Model / renk", g: 20 }, { ad: "Beden", g: 9, hiza: "center" }, { ad: "Adet", g: 10, t: "sayi", topla: "top" }, { ad: "Elle giriş", g: 10, t: "sayi", topla: "top" }, { ad: "Elle çıkış", g: 10, t: "sayi", topla: "top", f: "SUMIF(VERILEN[Stok No]," + W + "[Stok No]],VERILEN[Adet])" }, { ad: "Kalan", g: 10, t: "sayi", b: 1, topla: "top", eksiKirmizi: 1, f: W + "[Adet]]+" + W + "[Elle giriş]]-" + W + "[Elle çıkış]]" }] },
      { tip: "tablo", ad: "İHTİYAÇ", tablo: "IHTIYAC", baslik: "BEDEN BEDEN İHTİYAÇ VE EKSİK", alt: "Eksik olanları görmek için Eksik sütununu süz.", dondur: 2, toplamYeri: 1, satirlar: iht, sutunlar: [
        { ad: "Ürün No", g: 9, t: "tam" }, { ad: "Ürün", g: 54, b: 1 }, { ad: "Grup", g: 30 }, { ad: "Beden", g: 9, hiza: "center" }, { ad: "Kişi", g: 9, t: "sayi", topla: "top" }, { ad: "Katsayı", g: 9, t: "sayi" }, { ad: "İhtiyaç", g: 10, t: "sayi", topla: "top", f: "ROUNDUP(ROUND(" + I + "[Kişi]]*" + I + "[Katsayı]],6),0)" }, { ad: "Elde", g: 10, t: "sayi", topla: "top", f: "SUMIFS(TSTOK[Kalan],TSTOK[Ürün No]," + I + "[Ürün No]],TSTOK[Beden]," + I + "[Beden]])" }, { ad: "Kalan", g: 10, t: "sayi", eksiKirmizi: 1, f: I + "[Elde]]-" + I + "[İhtiyaç]]" }, { ad: "Eksik", g: 10, t: "sayi", b: 1, topla: "top", pozKirmizi: "0", f: "MAX(0," + I + "[İhtiyaç]]-" + I + "[Elde]])" }] },
      { tip: "tablo", ad: "VERİLENLER", tablo: "VERILEN", baslik: Y + " YILINDA VERİLENLER", alt: "Stok No sadece elle devam ederken yazılır; programdan gelen kayıtlar stoktan zaten düşmüştür.", dondur: 3, toplamYeri: 2, satirlar: cikis.map(x => [xlTarih(x.tarih), x.birim || "", x.kisi || "", urunAd(x), x.model || "", x.beden === "STD" ? "" : x.beden || "", x.adet == null ? "" : +x.adet, x.neden || "", x.talep_eden || "", x.aciklama || "", ""]), sutunlar: [
        { ad: "Tarih", g: 12, t: "tarih" }, { ad: "Birim / tesis", g: 30 }, { ad: "Kişi", g: 28, b: 1 }, { ad: "Ürün", g: 44, topla: "say" }, { ad: "Model / renk", g: 14 }, { ad: "Beden", g: 9, hiza: "center" }, { ad: "Adet", g: 9, t: "sayi", topla: "top" }, { ad: "Neden", g: 28 }, { ad: "Talep eden", g: 26 }, { ad: "Açıklama", g: 30 }, { ad: "Stok No", g: 9, t: "tam" }] }]
  };
}

/* ---------------- PROGRAM BAĞLANTISI (2026-12-26o) ----------------
   Kayıt kaydedilince (kaydet → xlPlan) ve program açılınca (kayitYedekle → xlHepsi) ilgili Excel klasöre yazılır.
   Sadece Atölyeler Şefliği ve kayıt klasörü seçiliyken. Değişmeyen dosya yeniden yazılmaz; Excel'de elle değiştirilmişse önce kopyası alınır. */
const XL_KOL = { zimmet: "zimmet", emanet: "emanet", emanet_urun: "emanet", cihaz: "cihaz", tamir: "tamir", ic_talep: "ic_talep", is_kaza: "is_kaza", depo_min: "depo", depo: "depo", imalat: "imalat", tutanak: "tutanak", marangoz: "marangoz" };
const xlZaman = {}; let xlSira = Promise.resolve();
function xlAcik() { return !!DK.handle && atolyeMi(); }
function xlCtx() { const b = bugun(); return { yil: +b.slice(0, 4), bugun: b, sef: window.mrPanel ? DP_ATOLYE : sef("sefAdi") }; }   // iki bilgisayar da aynı dosyayı aynı başlıkla yazsın
function xlPlan(kol) {
  if (window.mrPanel) { if (DK.handle) { clearTimeout(xlZaman.mr); xlZaman.mr = setTimeout(mrExcel, 3000); } return; }   // marangoz sadece kendi dosyalarını yazar
  const ad = XL_KOL[kol]; if (!ad || !xlAcik()) return;
  clearTimeout(xlZaman[ad]); xlZaman[ad] = setTimeout(() => xlSiraya(ad).catch(e => bildir("Excel: " + e.message, true)), 3000);
}
function xlSiraya(ad) { const p = xlSira.then(() => XL_YAZ[ad]()); xlSira = p.catch(() => {}); return p; }   // aynı anda tek dosya yazılır
function xlIz(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h + "-" + s.length; }
async function xlEski(yol) { try { return await DK.dosyaBlob(yol); } catch (e) { return null; } }
async function xlElleMi(blob) { try { const z = await JSZip.loadAsync(blob), a = z.file("docProps/app.xml"); return !a || !(await a.async("string")).includes("TEKNIK PANEL"); } catch (e) { return true; } }
async function xlDosyaYaz(yol, blob) {
  const r = await DK.dosyaYazResp(yol, blob, true);
  if (!r.ok) throw new Error(yol.split("\\").pop() + " yazılamadı, açıksa kapat (" + ((await r.json()).hata || "") + ")");
}
async function xlKaydet(kitap) {
  const an = "__tp_xl_" + kitap.dosya, iz = xlIz(JSON.stringify(kitap)), eski = await xlEski(kitap.dosya);
  if (eski && localStorage.getItem(an) === iz) return 0;
  const yeni = await xlKitap(kitap);
  if (eski && await xlElleMi(eski)) {
    const p = kitap.dosya.split("\\"), ad = p.pop(), z = new Date();
    const r = await DK.dosyaYazResp(p.concat(["ELLE YAZILANLAR", ad.replace(/\.xlsx$/, "") + " - " + bugun().replace(/-/g, ".") + " " + iki(z.getHours()) + "." + iki(z.getMinutes()) + ".xlsx"]).join("\\"), new Blob([await eski.arrayBuffer()]), false);
    if (!r.ok) throw new Error(ad + ": elle yazılan kopyalanamadı, dosyaya dokunulmadı");
    bildir(ad + " Excel’de elle değiştirilmiş; kopyası ELLE YAZILANLAR klasörüne alındı.");
  }
  await xlDosyaYaz(kitap.dosya, yeni);
  try { localStorage.setItem(an, iz); } catch (e) {}
  return 1;
}
function xlZimmetSatir() {
  const l = [];
  (V.zimmet || []).forEach(z => (z.kalemler || []).forEach(k => l.push({ no: z.id, tarih: z.tarih, alan: zimmetTeslimAlan(z), bolum: z.teslimAlanTip === "dis" ? z.disTesis || "" : z.teslimAlanTip === "atolye" ? "Atölye" : zimmetBolum(z) || "", malzeme: k.malzeme, adet: k.adet, eden: z.teslimEden, aciklama: z.aciklama })));
  return l;
}
function xlTamirSatir() {
  const l = [];
  (V.tamir || []).forEach(m => (m.gelisler || []).forEach(g => l.push(Object.assign({}, g, { etiket: tmEt(m), cins: m.cins || "", marka: m.marka, model: m.model, seriNo: m.seriNo, tesis: g.tesis || m.tesis }))));
  return l;
}
const XL_YAZ = {
  zimmet: () => xlKaydet(xlZimmet(xlZimmetSatir(), xlCtx())),
  emanet: () => xlKaydet(xlEmanet(V.emanet_urun || [], V.emanet || [], xlCtx())),
  cihaz: () => xlKaydet(xlCihaz(V.cihaz || [], xlCtx())),
  tamir: () => xlKaydet(xlTamir(xlTamirSatir(), xlCtx())),
  depo: async () => xlKaydet(xlDepo(await dpHepsi("depo_hareket", "id,urun_kodu,ad,birim,miktar,dolap_raf,tarih,tur,tesis,kisi,aciklama", "id", true), dpMin, xlCtx())),
  tutanak: async () => {   // her fişin PDF'i ve Excel'i; eksik ya da değişmiş olan yazılır
    let say = 0;
    for (const f of xlFisler(await dpHepsi("depo_hareket", "id,tur,ad,birim,miktar,tarih,tesis,kisi,aciklama", "id", true))) {
      say += await xlKaydet(xlFisForm(f, seflikAdi()));
      const yol = xlFisYol(f) + ".pdf", govde = dpTutanakGovde(f), an = "__tp_xl_" + yol, iz = xlIz(govde);
      if (await xlEski(yol) && localStorage.getItem(an) === iz) continue;
      await xlDosyaYaz(yol, await xlPdf(govde)); try { localStorage.setItem(an, iz); } catch (e) {}
      say++;
    }
    return say;
  },
  imalat: async () => {
    const [im, ur, te, h] = [await dpHepsi("imalat", "*", "id", true), await dpHepsi("urun", "*", "id", true), await dpHepsi("teslim", "*", "id", true), await dpRpcHepsi("imalat_malzeme")];
    return xlKaydet(xlImalat(im, ur, te, h, xlCtx()));
  },
  is_tutanak: async () => {   // birime teslim tutanağı (YAPILAN İŞ TUTANAĞI): marangozun kestikleri de klasöre; eksik ya da değişmiş olan yazılır
    const te = await dpHepsi("teslim", "*", "id", true); if (!te.length) return 0;
    const [ur, im, mal] = [await dpHepsi("urun", "*", "id", true), await dpHepsi("imalat", "*", "id", true), await dpRpcHepsi("imalat_malzeme")]; let say = 0;
    for (const t of te) {
      const u = ur.find(x => x.id === t.urun_id); if (!u) continue;
      const yol = "12-DEPO\\TESLİM TUTANAKLARI\\" + dpTutanakAd(t, u) + ".pdf", an = "__tp_xl_" + yol, iz = xlIz(JSON.stringify([t, u, im.find(m => m.id === u.imalat_id), mal.filter(m => m.imalat_id === u.imalat_id)]));
      if (localStorage.getItem(an) === iz && await xlEski(yol)) continue;
      await xlDosyaYaz(yol, await xlPdf(await dpTutanakIs(t, u))); try { localStorage.setItem(an, iz); } catch (e) {}
      say++;
    }
    return say;
  },
  marangoz: async () => {   // Marangozhane kendi deposunu kendi girer; bizim klasöre de Excel'i yazılır
    const h = window.mrPanel ? await dpHepsi("depo_hareket", "id,urun_kodu,ad,birim,miktar,dolap_raf,tarih,tur,tesis,kisi,aciklama", "id", true) : await dpRpcHepsi("marangoz_hareket"); if (!h.length) return 0;
    const c = xlCtx(); return xlKaydet(Object.assign(xlDepo(h, () => null, c), { dosya: "12-DEPO\\MARANGOZ DEPO TAKİP " + c.yil + ".xlsx", baslik: "MARANGOZ DEPO TAKİP" }));
  },
  ic_talep: async () => {   // takip dosyası + bu yılın ve son 60 günün formları (talep başına bir dosya, ay klasöründe)
    const c = xlCtx(), sinir = gunEkle(c.bugun, -60); let say = await xlKaydet(xlTalep(V.ic_talep || [], c));
    for (const t of V.ic_talep || []) if (t.tarih && (t.tarih >= c.yil + "-01-01" || t.tarih >= sinir)) say += await xlKaydet(xlTalepForm(t, itBirim(), itImza(1), itImza(2)));
    return say;
  },
  is_kaza: async () => {
    let say = 0;
    for (const k of V.is_kaza || []) {
      const yol = await xlKazaYol(k), govde = kzGovde(k), an = "__tp_xl_" + yol, iz = "2-" + xlIz(govde);
      if (await xlEski(yol) && localStorage.getItem(an) === iz) continue;
      await xlDosyaYaz(yol, await xlPdf(govde)); try { localStorage.setItem(an, iz); } catch (e) {}
      say++;
    }
    return say;
  }
};
async function xlHepsi() {
  if (!xlAcik()) return 0;
  let say = 0; const hata = [];
  for (const ad of Object.keys(XL_YAZ)) { try { say += await xlSiraya(ad); } catch (e) { hata.push(e.message); } }
  if (hata.length) bildir("Excel: " + hata.join(" · "), true);
  return say;
}
/* Marangozhane paneli klasöre bağlıysa kendi kayıtlarını kendisi yazar: deposu, imalat ve teslim tutanakları (12-DEPO ve 19-İMALAT) */
async function mrExcel() {
  const hata = []; let say = 0;
  for (const ad of ["marangoz", "imalat", "is_tutanak"]) { try { say += await xlSiraya(ad); } catch (e) { hata.push(e.message); } }
  if (hata.length) bildir("Kayıt duruyor ama Excel’e yazılamadı: " + hata.join(" · "), true);
  return say;
}
/* MARANGOZHANE KAYITLARI KLASÖRE (2026-12-30, Fatih): marangozun bilgisayarı klasöre bağlı olmasa da açık olan atölye paneli
   3 dakikada bir bakar, değişiklik varsa Excel, tutanak ve json yedeğini yazar. Panel kapalıyken girilenler açılışta yazılır. */
let mrSonIz = "", mrZaman = 0, mrHataSon = "";
function mrTakip() { if (!mrZaman) mrZaman = setInterval(mrKlasoreYaz, 180000); }
async function mrKlasoreYaz() {
  if (!DK.bulut || !xlAcik()) return 0;
  let say = 0;
  try {
    const { data, error } = await sbClient().rpc("marangoz_iz"); if (error) throw new Error(error.message);
    if (!data || data === mrSonIz) return 0;
    for (const ad of ["marangoz", "imalat", "is_tutanak", "depo"]) say += await xlSiraya(ad);
    if ((await imalatYedek())[1]) throw new Error("imalat yedeği yazılamadı");
    mrSonIz = data; mrHataSon = "";
  } catch (e) { if (e.message !== mrHataSon) { mrHataSon = e.message; bildir("Marangozhane kayıtları klasöre yazılamadı, yeniden denenecek: " + e.message, true); } }   // aynı hatayı 3 dakikada bir söyleme
  return say;
}
// Kaydın adı/tarihi değişince ya da kayıt silinince eski dosya kaldırılır ("… No 12.xlsx" / "… No 12.pdf")
async function xlEskiSil(yol) {
  if (!xlAcik()) return;
  const b = await xlEski(yol); if (!b || (/\.xlsx$/.test(yol) && await xlElleMi(b))) return;   // elle değiştirilmiş dosyaya dokunma
  await DK.dosyaSil(yol); localStorage.removeItem("__tp_xl_" + yol);
}
/* İş kazası: 4-PERSONEL\<ŞİRKET>\<AD>\İŞ KAZASI (ayrılan personelin klasörü AYRILANLAR altındaysa oraya) */
async function xlKazaYol(k) {
  const p = k.personelId && personelBul(k.personelId), ad = dosyaAdi(p ? p.ad : k.kisi.ad || "ADSIZ"); let kl = "4-PERSONEL\\GENEL BELGELER";
  if (p) { kl = "4-PERSONEL\\" + sirketKlasoru(p) + "\\" + ad; if (!p.aktif && (await DK.altKlasorler("4-PERSONEL\\AYRILANLAR")).includes(ad)) kl = "4-PERSONEL\\AYRILANLAR\\" + ad; }
  return kl + "\\İŞ KAZASI\\" + (k.kaza.tarih ? k.kaza.tarih.replace(/-/g, ".") + " - " : "") + ad + " - İŞ KAZASI TUTANAĞI No " + k.id + ".pdf";
}
/* Yazdırılan formun aynısı, tek sayfa dik A4 PDF; sığmazsa küçültülür */
async function xlPdf(govde) {
  const G = 794, Y = 1123, P = 38, O = 2, ic = '<div xmlns="http://www.w3.org/1999/xhtml" class="xlp" style="width:' + (G - 2 * P) + 'px;font-family:Arial,sans-serif;color:#111"><style>.xlp th,.xlp td{font-size:9pt!important}.xlp table{border-spacing:0}</style>' + govde + "</div>";
  const kap = document.createElement("iframe"); kap.style.cssText = "position:absolute;left:-9999px;top:0;border:0;width:" + G + "px;height:" + Y + "px"; document.body.appendChild(kap);   // programın stili ölçüyü bozmasın diye ayrı çerçevede ölçülür
  const kd = kap.contentDocument; kd.open(); kd.write("<!DOCTYPE html><body style=\"margin:0\">" + ic); kd.close();
  const oran = Math.min(1, (Y - 2 * P) / (kd.body.firstElementChild.offsetHeight + 4)), xhtml = new XMLSerializer().serializeToString(kd.body.firstElementChild); kap.remove();
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + G * O + '" height="' + Y * O + '" viewBox="0 0 ' + G + " " + Y + '"><g transform="translate(' + (P + (G - 2 * P) * (1 - oran) / 2) + " " + P + ") scale(" + oran + ')"><foreignObject x="0" y="0" width="' + (G - 2 * P) + '" height="' + Math.ceil((Y - 2 * P) / oran) + '">' + xhtml + "</foreignObject></g></svg>");
  await img.decode();
  const cv = document.createElement("canvas"); cv.width = G * O; cv.height = Y * O;
  const c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
  const jb = await new Promise(ok => cv.toBlob(ok, "image/jpeg", 0.9));
  return sahaPdfYaz([{ bayt: new Uint8Array(await jb.arrayBuffer()), g: cv.width, y: cv.height }], true);
}
