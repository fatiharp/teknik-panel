/* TEKNİK PANEL — PUANTAJ DOSYASI DOLDURMA (2026-12-26, Fatih: "bana atılan puantaj Excel'ini programa atıp tuttuğum verileri oraya işleyecekti").
   Sadece Atölyeler Şefliği. Dosyanın biçimine dokunulmaz: xlsx içindeki sayfa XML'inde yalnız panelde TC'si olan kişilerin gün ve saat hücreleri değişir.
   Sütunlar her ay kaydığı için (30/31 gün, TC sütunu) yer başlık adından bulunur. Önce ekranda gösterilir, onaydan sonra YENİ dosya olarak yazılır.
   Boğaziçi: cumartesi gelen X + hafta sonu saati; hafta içi mesai = fazla mesai saati. SOS-TES: cumartesinin ilk 5 saati FMS, kalanı FM8; hafta içi mesai FM5. */
"use strict";

const PU_BOG = { "Yİ": "YI", "Öİ": "OI", "Eİ": "EI", "Bİ": "BI", "Mİ": "MZ", "Üİ": "UI", "İİ": "II" };                         // diğerleri aynı yazılır
const PU_SOS = { X: "x", HT: 0, AT: "g.t", RT: "g.t", "Yİ": "y.i", R: "r", "Öİ": "ö.i", "Eİ": "e.i", "Üİ": "düi" };          // yoksa d.i
const puNo = h => { let n = 0; for (const c of h) n = n * 26 + c.charCodeAt(0) - 64; return n; };
const puTc = x => { const s = String(x || "").replace(/\.0+$/, "").replace(/\D/g, ""); return s.length === 11 ? s : ""; };
const puAd = x => trBuyuk(String(x || "")).replace(/\s+/g, " ").trim();
const puCoz = s => s.replace(/<rPh[\s\S]*?<\/rPh>/g, "").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#10;/g, " ").replace(/&amp;/g, "&");

/* TC hane kontrolü (son iki hane öncekilerden hesaplanır) */
function puTcGecerli(t) {
  const d = [...puTc(t)].map(Number); if (d.length !== 11 || !d[0]) return false;
  return ((d[0] + d[2] + d[4] + d[6] + d[8]) * 7 - (d[1] + d[3] + d[5] + d[7]) + 100) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b) % 10 === d[10];
}
/* satır XML'i → { A: {v, f}, … } (sütun harfiyle) */
function puSatir(xml, ss) {
  const o = {};
  for (const m of xml.matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const r = /\br="([A-Z]+)\d+"/.exec(m[1]); if (!r) continue;
    const ic = m[2] || "", t = (/\bt="(\w+)"/.exec(m[1]) || [])[1], v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(ic);
    o[r[1]] = { v: t === "s" ? (v ? ss[+v[1]] || "" : "") : t === "inlineStr" ? puCoz(ic) : v ? puCoz(v[1]) : "", f: /<f[\s>\/]/.test(ic) };
  }
  return o;
}
/* satırda tek hücreyi değiştirir (biçim numarası korunur); formüllü hücreye dokunmaz → false */
function puYaz(xml, sutun, no, deger) {
  const ad = sutun + no, ic = deger === "" ? "" : typeof deger === "number" ? "<v>" + deger + "</v>" : '<is><t>' + esc(deger) + "</t></is>";
  const hucre = s => '<c r="' + ad + '"' + (s ? ' s="' + s + '"' : "") + (deger === "" ? "/>" : (typeof deger === "number" ? "" : ' t="inlineStr"') + ">" + ic + "</c>");
  const m = new RegExp('<c r="' + ad + '"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)').exec(xml);
  if (m) {
    if (/<f[\s>\/]/.test(m[2] || "")) return false;
    return xml.slice(0, m.index) + hucre((/\bs="(\d+)"/.exec(m[1]) || [])[1]) + xml.slice(m.index + m[0].length);
  }
  let yer = xml.lastIndexOf("</row>");                                     // hücre hiç yoksa sütun sırasına koy
  for (const c of xml.matchAll(/<c r="([A-Z]+)\d+"/g)) if (puNo(c[1]) > puNo(sutun)) { yer = c.index; break; }
  return yer < 0 ? false : xml.slice(0, yer) + hucre("") + xml.slice(yer);
}

/* dosyayı açar, puantaj sayfasını ve sütunları bulur */
async function puAc(dosya) {
  let z; try { z = await JSZip.loadAsync(dosya); } catch (e) { throw new Error("Excel dosyası açılamadı (.xlsx olmalı, şifreli olmamalı)."); }
  const oku = async y => z.file(y) ? await z.file(y).async("string") : "";
  const wb = await oku("xl/workbook.xml"), rel = await oku("xl/_rels/workbook.xml.rels"), hedef = {};
  for (const m of rel.matchAll(/<Relationship [^>]*>/g)) hedef[/\bId="([^"]*)"/.exec(m[0])[1]] = /Target="([^"]*)"/.exec(m[0])[1];
  const ss = [...(await oku("xl/sharedStrings.xml")).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => puCoz(m[1] || ""));
  const sayfalar = [...wb.matchAll(/<sheet [^>]*>/g)].map(m => m[0]).filter(s => !/state="(hidden|veryHidden)"/.test(s));
  for (const s of sayfalar) {
    const t = hedef[/r:id="([^"]*)"/.exec(s)[1]]; if (!t) continue;
    const yol = t[0] === "/" ? t.slice(1) : "xl/" + t, xml = await oku(yol), bas = xml.indexOf("<sheetData>"), ust = [];
    if (bas < 0) continue;
    for (const m of xml.matchAll(/<row [^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
      const no = +/\br="(\d+)"/.exec(m[0])[1]; if (no > 40) break;
      const h = puSatir(m[0], ss), duz = {}; Object.keys(h).forEach(k => { duz[k] = puAd(h[k].v); });
      ust.push(duz);
      const bul = re => Object.keys(duz).find(k => re.test(duz[k])), sos = !!bul(/^SİCİL NO$/) && !!bul(/^FMS/), bog = !!bul(/^HAFTA SONU ÇALIŞMA SAAT/);
      if (!sos && !bog) continue;
      const gun = [], sut = Object.keys(duz).sort((a, b) => puNo(a) - puNo(b));     // yan yana 1,2,3… yazan sütunlar
      for (const k of sut) { if (duz[k] === String(gun.length + 1) && (!gun.length || puNo(k) === puNo(gun[gun.length - 1]) + 1)) gun.push(k); else if (gun.length > 27) break; }
      if (gun.length < 28) throw new Error("Gün sütunları bulunamadı.");
      const S = sos ? { fm: bul(/FM5\)?$/), cmt: bul(/FM8\)?$/), fms: bul(/^FMS/), rt: bul(/FM6\)?$/), pz: bul(/FM7\)?$/), gece: bul(/^FGH/) }
        : { fm: bul(/^FAZLA MESAİ SAAT/), cmt: bul(/^HAFTA SONU ÇALIŞMA SAAT/), rt: bul(/^RESMİ TATİL ÇALIŞMA SAAT/), gece: bul(/^GECE ZAMMI SAAT/), ei: bul(/^EVLİLİK İZİN/), bi: bul(/^BABALIK İZİN/), hd: bul(/^DENKLEŞTİRME/) };
      if (!S.fm || !S.cmt || (sos && !S.fms)) throw new Error("Mesai saati sütunları bulunamadı.");
      return { z, yol, xml, ss, wb, sos, bas: no, ust, gun, S, adS: bul(/^ADI SOYADI/), birimS: bul(/^TESİS ADI/), yilS: bul(/^YIL$/), ayS: bul(/^AY$/) };
    }
  }
  throw new Error("Bu dosya SOS-TES ya da Boğaziçi puantaj şablonuna benzemiyor.");
}

/* cumartesinin haftasında (pzt–cum) izin ya da rapor var mı */
function puHaftaIzinli(pid, cmt) {
  const d = tarihNesne(cmt);
  for (let i = 1; i <= 5; i++) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i), t = x.getFullYear() + "-" + iki(x.getMonth() + 1) + "-" + iki(x.getDate()), m = mesaiKayit(pid, t); if (mesaiIzinde(pid, t) && !(m && m.durum === "geldi") && !tatilKume.has(t)) return true; }
  return false;
}
/* bir kişinin ayı: günlerin panel kodu + saatler. Kayıt yoksa hafta içi X, cumartesi AT, pazar HT */
function puAylik(p, ay, gunSay) {
  const kod = [], o = { fm: 0, cmt: 0, rt: 0, pz: 0, gece: 0, cmtGun: 0, fms: 0, fm8: 0 }, net = +ay.slice(0, 4) >= MESAI_NET_YIL;
  for (let g = 1; g <= gunSay; g++) {
    const t = ay + "-" + iki(g), hg = tarihNesne(t).getDay(), tatil = tatilKume.has(t), m = mesaiKayit(p.id, t), iz = mesaiIzinde(p.id, t), saat = m ? +m.saat || 0 : 0;
    const geldi = m && m.durum === "geldi", dus = m && m.durum === "gelmedi" && net ? saat : 0;
    let k = hg === 0 ? "HT" : tatil ? "RT" : hg === 6 && !V.ayarlar.cumartesiIsGunu ? "AT" : "X";
    if (iz && !geldi) k = izinGunKodu(iz, t);
    if (geldi) {
      if (hg === 0) o.pz += saat;
      else if (tatil) { o.rt += saat; k = "X"; }
      else if (hg === 6) {
        k = "X"; o.cmtGun++;
        if (puHaftaIzinli(p.id, t)) o.izinliCmt = (o.izinliCmt || []).concat(g);      // Fatih'in Aralık 2026 dosyası: o hafta izin/rapor varsa X yazılır, saat verilmez
        else { o.cmt += saat; o.fms += Math.min(5, saat); o.fm8 += Math.max(0, saat - 5); }
      }
      else { o.fm += saat; k = "X"; }
    }
    if (dus) { if (hg === 6 || hg === 0) { o.cmt -= dus; } else o.fm -= dus; o.dustu = true; }
    if (m && +m.gece) o.gece += +m.gece;
    kod.push(k);
  }
  if (o.dustu && o.cmt < o.fms + o.fm8) { o.fms = Math.max(0, Math.min(o.fms, o.cmt)); o.fm8 = Math.max(0, o.cmt - o.fms); }   // düşen saat önce FM8'den gider
  ["fm", "cmt"].forEach(k => { if (o[k] < 0) { o.eksi = true; o[k] = 0; } });
  return { kod, o };
}

/* dosyayı bellekte doldurur; hiçbir yere yazmaz */
async function puDoldur(dosya) {
  const d = await puAc(dosya), uyari = [], oneri = [], kisiler = [], bulunan = new Set(), panel = {}, tcsiz = {};
  V.personel.filter(p => p.aktif).forEach(p => { tcsiz[puAd(p.ad)] = p; if (puTc(p.tc)) panel[puTc(p.tc)] = p; });
  let yil = 0, ayNo = 0;
  if (d.sos) {                                                             // "AİT OLDUĞU AY : ARALIK 2026" satırı
    const r = d.ust.find(x => Object.values(x).some(v => /^AİT OLDUĞU AY/.test(v)));
    if (r) { const l = Object.keys(r).sort((a, b) => puNo(a) - puNo(b)).map(k => r[k]), i = l.findIndex(v => AYLAR.includes(v)); ayNo = AYLAR.indexOf(l[i]) + 1; yil = +(l.slice(i + 1).find(v => /^20\d\d$/.test(v)) || 0); }
  }
  const parca = [];
  let son = 0;
  for (const m of d.xml.matchAll(/<row [^>]*?(?:\/>|>[\s\S]*?<\/row>)/g)) {
    const no = +/\br="(\d+)"/.exec(m[0])[1]; if (no <= d.bas) continue;
    const h = puSatir(m[0], d.ss), degerler = Object.keys(h).filter(k => puNo(k) < puNo(d.gun[0])), tcK = degerler.find(k => puTc(h[k].v));
    const adK = degerler.find(k => k !== tcK && d.sos ? k === d.adS : k !== tcK && /[A-ZÇĞİÖŞÜ]{2}/.test(puAd(h[k].v))), ad = adK ? puAd(h[adK].v) : "";
    if (!ad && !tcK) continue;
    if (!ayNo && d.yilS && /^20\d\d$/.test((h[d.yilS] || {}).v)) { yil = +h[d.yilS].v; ayNo = +(h[d.ayS] || {}).v || 0; }
    let p = tcK && panel[puTc(h[tcK].v)];
    if (!p && tcsiz[ad]) {
      // paneldeki TC boş ya da hatalıysa dosyadakini öner (geçerliyse dokunma: aynı adlı başka kişi olabilir)
      if (tcK && puTcGecerli(h[tcK].v) && !puTcGecerli(tcsiz[ad].tc) && (!d.sos || (d.birimS && /TEKNİK-LOJİSTİK/.test(puAd((h[d.birimS] || {}).v))))) oneri.push({ id: tcsiz[ad].id, ad, eski: tcsiz[ad].tc || "", tc: puTc(h[tcK].v) });
      if (d.sos && d.birimS && /TEKNİK-LOJİSTİK/.test(puAd((h[d.birimS] || {}).v))) { p = tcsiz[ad]; if (tcK) uyari.push(ad + ": TC panelde farklı ya da boş; adından bulundu, dolduruldu."); }
      else if (!d.sos) uyari.push(ad + ": panelde TC'si " + (puTc(tcsiz[ad].tc) ? "farklı" : "yok") + ", DOLDURULMADI. Doğru TC'yi Personel sayfasına yaz.");
    }
    if (!p) continue;
    if (!ayNo || !yil) throw new Error("Dosyanın hangi aya ait olduğu okunamadı.");
    if (bulunan.has(p.id)) { uyari.push(ad + ": dosyada iki kez var, ikincisi doldurulmadı."); continue; }
    const gunSay = new Date(yil, ayNo, 0).getDate(), a = puAylik(p, yil + "-" + iki(ayNo), gunSay), o = a.o, S = d.S;
    if (d.gun.length < gunSay) throw new Error(AYLAR[ayNo - 1] + " " + gunSay + " gün, dosyada " + d.gun.length + " gün sütunu var.");
    bulunan.add(p.id);
    let x = m[0];
    const yaz = (sutun, v) => { if (!sutun) { if (v) uyari.push(ad + ": bir saat sütunu dosyada yok, elle bak."); return; } const y = puYaz(x, sutun, no, v); if (y === false) uyari.push(ad + ": " + sutun + no + " formüllü, dokunulmadı."); else x = y; };
    const kod = a.kod.map(k => d.sos ? (k in PU_SOS ? PU_SOS[k] : "d.i") : PU_BOG[k] || k);
    kod.forEach((k, i) => yaz(d.gun[i], k));
    const say = k => a.kod.filter(q => q === k).length, sifir = v => d.sos && !v ? "" : Math.round(v * 100) / 100;
    yaz(S.fm, sifir(o.fm)); yaz(S.cmt, sifir(d.sos ? o.fm8 : d.S.pz ? o.cmt : o.cmt + o.pz)); yaz(S.rt, sifir(o.rt)); yaz(S.gece, sifir(o.gece));
    if (d.sos) { yaz(S.fms, sifir(o.fms)); yaz(S.pz, sifir(o.pz)); } else { yaz(S.ei, say("Eİ")); yaz(S.bi, say("Bİ")); yaz(S.hd, say("HD")); }
    if (o.izinliCmt) uyari.push(ad + ": ayın " + o.izinliCmt.join(", ") + ". günü (cumartesi) gelmiş ama o hafta izinli/raporlu; X yazıldı, saat verilmedi.");
    if (o.eksi) uyari.push(ad + ": gelmediği saat geldiğinden fazla, 0 yazıldı.");
    const ig = String(p.iseGiris || ""); if (ig.slice(0, 7) === yil + "-" + iki(ayNo) && +ig.slice(8, 10) > 1) uyari.push(ad + ": bu ay işe girmiş, girişten önceki günleri elle düzelt.");
    parca.push(d.xml.slice(son, m.index), x); son = m.index + m[0].length;
    kisiler.push({ ad: p.ad, kod: a.kod, yazilan: kod, o });
  }
  if (!kisiler.length) throw new Error("Dosyada paneldeki personelden kimse bulunamadı.");
  if (!kisiler.some(k => k.o.cmtGun)) uyari.unshift("Bu ay hiç cumartesi işaretlenmemiş: herkes cumartesi gelmemiş (AT) yazılır. Geldilerse önce tabloda cumartesileri ✔ yap.");
  parca.push(d.xml.slice(son));
  d.z.file(d.yol, parca.join(""));
  d.z.file("xl/workbook.xml", /<calcPr[^>]*>/.test(d.wb) ? d.wb.replace(/<calcPr([^>]*?)(\/?)>/, (q, a, b) => "<calcPr" + a.replace(/ fullCalcOnLoad="\d"/, "") + ' fullCalcOnLoad="1"' + b + ">") : d.wb.replace("</workbook>", '<calcPr fullCalcOnLoad="1"/></workbook>'));
  return { ad: dosya.name, tur: d.sos ? "SOS-TES" : "Boğaziçi", sos: d.sos, yil, ayNo, z: d.z, kisiler, uyari, oneri, dosya };
}

/* düğme → dosya seç → ekranda göster → kaydet */
function puSec() {
  const i = document.createElement("input"); i.type = "file"; i.accept = ".xlsx"; i.multiple = true;
  i.onchange = async () => {
    const l = [...i.files]; if (!l.length) return;
    puBasla(l);
  };
  i.click();
}
async function puBasla(l) {
  pencereAc("<h2>📥 Puantaj dosyası</h2><p>Dolduruluyor… (SOS-TES dosyası büyük, biraz sürebilir)</p>");
  const sonuc = [];
  for (const f of l) { await new Promise(r => setTimeout(r, 30)); try { sonuc.push(await puDoldur(f)); } catch (e) { sonuc.push({ ad: f.name, hata: e.message, dosya: f }); } }
  puGoster(sonuc);
}
function puGoster(sonuc) {
  const iyi = sonuc.filter(s => !s.hata), td = "border:1px solid #d5dde6;padding:3px 4px;text-align:center;font-size:12px";
  const renk = k => k === "Yİ" || k === "R" ? "background:" + MESAI_IZIN_RENK[k][0] + ";color:" + MESAI_IZIN_RENK[k][1] : k === "X" ? "" : k === "HT" || k === "AT" || k === "RT" ? "background:#eef2f6;color:#66727e" : "background:#f1ebfa;color:#6b4e9b";
  const sayiY = v => v ? sayi(Math.round(v * 100) / 100) : "";
  const oneri = [].concat(...iyi.map(s => s.oneri)).filter((o, i, l) => l.findIndex(x => x.id === o.id) === i);
  pencereAc("<h2>📥 Doldurulan puantaj — kaydetmeden önce kontrol et</h2>" + oneri.map((o, i) => '<div style="background:#e8f5ea;border:1px solid #9ccfa6;border-radius:8px;padding:8px 12px;margin:6px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span><b>' + esc(o.ad) + "</b> · panelde TC " + (o.eski ? "hatalı: " + esc(o.eski) : "yok") + " · dosyada: <b>" + o.tc + '</b></span><button class="kucuk ana" data-putc="' + i + '">Bu TC’yi panele yaz</button></div>').join("") + sonuc.map(s => {
    if (s.hata) return '<div class="kutu" style="border-left:4px solid #c0392b"><b>' + esc(s.ad) + "</b><br>" + esc(s.hata) + "</div>";
    const sut = s.sos ? [["fm", "FM5"], ["fms", "FMS"], ["fm8", "FM8"], ["pz", "FM7"], ["rt", "FM6"], ["gece", "Gece"]] : [["cmt", "Hafta sonu"], ["fm", "Fazla mesai"], ["rt", "Resmi tatil"], ["gece", "Gece"]];
    const deger = (k, a) => !s.sos && a === "cmt" ? k.o.cmt + k.o.pz : k.o[a];
    return '<h3 style="margin:14px 0 4px">' + s.tur + " · " + AYLAR[s.ayNo - 1] + " " + s.yil + " · " + s.kisiler.length + ' kişi</h3><div class="not">' + esc(s.ad) + "</div>" +
      (s.uyari.length ? '<div style="background:#fff4d6;border:1px solid #f0cf7a;border-radius:8px;padding:8px 12px;margin:6px 0">' + s.uyari.map(u => "⚠ " + esc(u)).join("<br>") + "</div>" : "") +
      '<div style="overflow:auto;max-height:52vh;margin-top:6px"><table style="border-collapse:collapse"><thead><tr><th style="' + td + ';text-align:left">Personel</th>' +
      s.kisiler[0].kod.map((k, i) => { const g = new Date(s.yil, s.ayNo - 1, i + 1).getDay(); return '<th style="' + td + (g === 0 || g === 6 ? ";background:#e3effb" : "") + '">' + (i + 1) + "</th>"; }).join("") + sut.map(x => '<th style="' + td + ';background:#e8f5ea">' + x[1] + "</th>").join("") + "</tr></thead><tbody>" +
      s.kisiler.map(k => '<tr><td style="' + td + ';text-align:left;white-space:nowrap"><b>' + esc(k.ad) + "</b></td>" + k.yazilan.map((y, i) => '<td style="' + td + ";" + renk(k.kod[i]) + '">' + esc(y) + "</td>").join("") +
        sut.map(x => '<td style="' + td + ';font-weight:700">' + sayiY(deger(k, x[0])) + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>";
  }).join("") + '<div class="pencere-alt"><button id="puIptal">Vazgeç</button>' + (iyi.length ? '<button class="ana" id="puKaydet">💾 Klasöre kaydet</button>' : "") + "</div>");
  $("#pencereKutu").classList.add("pk-genis");
  $("#puIptal").onclick = pencereKapat;
  $$("[data-putc]").forEach(b => b.onclick = async () => {
    const o = oneri[+b.dataset.putc], p = personelBul(o.id); if (!p) return;
    b.disabled = true; p.tc = o.tc;
    if (await kaydet("personel")) { bildir(o.ad + ": TC panele yazıldı."); puBasla(sonuc.map(s => s.dosya)); }
    else { p.tc = o.eski; b.disabled = false; }
  });
  if (iyi.length) $("#puKaydet").onclick = async () => {
    const b = $("#puKaydet"); b.disabled = true; b.textContent = "Kaydediliyor…";
    const yazilan = [];
    try {
      for (const s of iyi) {
        const blob = await s.z.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const r = await DK.dosyaYazResp("6-PUANTAJ VE BORDRO\\PUANTAJ(" + s.yil + ")\\" + AYLAR[s.ayNo - 1] + " AYI PUANTAJ\\" + dosyaAdi(s.ad.replace(/\.xlsx$/i, "") + " - DOLU") + ".xlsx", blob), c = await r.json();
        if (!r.ok) throw new Error(c.hata || "yazılamadı");
        yazilan.push(c.dosya);
      }
    } catch (e) { b.disabled = false; b.textContent = "💾 Klasöre kaydet"; return bildir("Kaydedilemedi: " + e.message, true); }
    pencereAc("<h2>✔ Puantaj kaydedildi</h2><p>" + yazilan.map(y => "📄 " + esc(y)).join("<br>") + '</p><p class="not">Senin attığın boş dosya değişmedi. Excel üstte “Düzenlemeyi Etkinleştir” derse bas, toplamlar o zaman yenilenir.</p><div class="pencere-alt"><button class="ana" id="puTamam">Tamam</button></div>');
    $("#puTamam").onclick = pencereKapat;
  };
}
