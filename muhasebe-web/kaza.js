/* TEKNİK PANEL — İŞ KAZASI TUTANAĞI (2026-12-02, Fatih: Atölye'nin "Boğaziçi İş Kazası Tutanağı_R1.xlsx" (BF.69) ve
   "İSPER FR.İİM.07 İŞ KAZASI BİLDİRİM FORMU.xlsx"). Personel seçilince kimlik bilgileri dolar; şirketi İSPER ise İsper formu, değilse Boğaziçi BF.69 yazdırılır.
   Veri: is_kaza [{id, tarih, personelId, kisi{…}, kaza{…}, tedavi{…}, sahit1{ad,tc,tel,adres}, sahit2, amir, isper{…}}]; son birim amiri ayarlar.kazaAmir. */
"use strict";

const KZ_NEDEN = ["Giderilmeyen Tehlikeli Durum", "Dikkatsizlik, Tedbirsizlik, Tecrübesizlik", "Eğitim Eksikliği", "Kişisel Koruyucu Donanım Kullanmama", "Mesleki Yetersizlik", "Görevi Dışında İş Yapma", "Diğer"];
let kzAra = "";

SAYFALAR.kaza = function () {
  const a = trKucuk(kzAra.trim());
  const l = V.is_kaza.filter(k => !a || trKucuk([k.kisi.ad, k.kaza.sekil, k.tedavi.hastane].join(" ")).includes(a))
    .sort((x, y) => String(y.kaza.tarih || "").localeCompare(String(x.kaza.tarih || "")) || y.id - x.id);
  $("#icerik").innerHTML = '<div class="ust"><h1>🩹 İş Kazası</h1><input class="ara" id="kzAra" placeholder="Ara: ad, olay, hastane…" value="' + esc(kzAra) + '"><button class="ana" id="kzYeni">+ Yeni tutanak</button></div>' +
    (V.is_kaza.length ? "" : '<div class="kutu">Henüz kayıt yok. Eski Excel tutanakları hazırlandıysa yükle: <button id="kzYukle">📂 Eski tutanakları yükle</button><input type="file" id="kzDosya" accept=".json" hidden></div>') +
    (l.length ? '<div class="kutu" style="padding:0"><table class="tablo"><thead><tr><th style="width:105px">Kaza tarihi</th><th style="width:200px">Kazazede</th><th>Nasıl oldu</th><th style="width:120px">Rapor</th><th style="width:230px"></th></tr></thead><tbody>' +
      l.map(k => "<tr><td><b>" + (k.kaza.tarih ? goster(k.kaza.tarih) : "—") + "</b>" + (k.kaza.saat ? '<div class="not">' + esc(k.kaza.saat) + "</div>" : "") + "</td><td>" + esc(k.kisi.ad) + '<div class="not">' + esc([k.kisi.gorev, kzSirket(k)].filter(Boolean).join(" · ")) + "</div></td>" +
        '<td class="not" style="color:var(--yazi)">' + esc(k.kaza.sekil || "") + "</td><td>" + esc(k.tedavi.rapor || "—") + '</td><td class="sag" style="white-space:nowrap"><button class="kucuk ana" data-kzp="' + k.id + '">🖨 Yazdır</button> <button class="kucuk" data-kzd="' + k.id + '">✎ Düzelt</button> <button class="kucuk tehlike" data-kzs="' + k.id + '">🗑</button></td></tr>').join("") +
      "</tbody></table></div>" : (V.is_kaza.length ? '<div class="kutu bos">Aramaya uyan kayıt yok.</div>' : ""));
  $("#kzYeni").onclick = () => kzPencere(null);
  $("#kzAra").oninput = e => { kzAra = e.target.value; const p = e.target.selectionStart; SAYFALAR.kaza(); const i = $("#kzAra"); i.focus(); i.setSelectionRange(p, p); };
  $$("[data-kzp]").forEach(b => b.onclick = () => kzYazdir(V.is_kaza.find(k => k.id === +b.dataset.kzp)));
  $$("[data-kzd]").forEach(b => b.onclick = () => kzPencere(V.is_kaza.find(k => k.id === +b.dataset.kzd)));
  $$("[data-kzs]").forEach(b => b.onclick = async () => {
    const k = V.is_kaza.find(x => x.id === +b.dataset.kzs); if (!k || !confirm(k.kisi.ad + " (" + goster(k.kaza.tarih) + ") iş kazası kaydı silinsin mi?" + (xlAcik() ? "\n\n⚠ Personelin klasöründeki tutanak PDF’i de KALICI silinir." : ""))) return;
    const yol = await xlKazaYol(k);
    V.is_kaza = V.is_kaza.filter(x => x !== k); if (await kaydet("is_kaza")) { await xlEskiSil(yol); bildir("Silindi."); SAYFALAR.kaza(); }
  });
  const y = $("#kzYukle"); if (y) { y.onclick = () => $("#kzDosya").click(); $("#kzDosya").onchange = e => kzEskiYukle(e.target.files[0]); }
};
function kzSirket(k) { const p = k.personelId && personelBul(k.personelId); return (p && p.sirket) || k.kisi.sirket || ""; }
function kzIsper(k) { return /İSPER/i.test(kzSirket(k)); }

/* ---- form penceresi ---- */
function kzPencere(k) {
  const yeni = !k, amir = V.ayarlar.kazaAmir || {};
  k = k || { tarih: bugun(), personelId: null, kisi: {}, kaza: { tarih: bugun(), mesaiBas: "07:00", mesaiBit: "15:00", adres: V.ayarlar.kazaAdres || "", ilce: V.ayarlar.kazaIlce || "", il: "İSTANBUL" },
    tedavi: { il: "İSTANBUL" }, sahit1: {}, sahit2: {}, amir: Object.assign({}, amir), isper: { nedenler: [] } };
  const pers = V.personel.filter(p => p.aktif !== false).sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  const g = (grp, ad, et, ek) => '<div' + (ek && ek.tam ? ' class="tam"' : "") + "><label>" + et + '</label><input data-kz="' + grp + "." + ad + '"' + (ek && ek.tip ? ' type="' + ek.tip + '"' : "") + ' value="' + esc((k[grp] || {})[ad] || "") + '"></div>';
  const kisiSec = (grp, et) => '<div class="tam"><label>' + et + ' <span class="not">(listeden seçince bilgileri dolar)</span></label><select data-kzsec="' + grp + '"><option value="">— personelden seç ya da aşağıya elle yaz —</option>' +
    pers.map(p => '<option value="' + p.id + '">' + esc(p.ad) + "</option>").join("") + "</select></div>";
  const kisiAlan = grp => g(grp, "ad", "Adı soyadı") + g(grp, "tc", "T.C. kimlik no") + g(grp, "tel", "Cep telefonu") + g(grp, "adres", "Adres", { tam: true });
  pencereAc("<h2>" + (yeni ? "🩹 Yeni iş kazası tutanağı" : "✎ İş kazası tutanağı") + '</h2><div class="kz-form">' +
    '<h3>Kaza geçirenin bilgileri</h3><div class="form">' +
    '<div class="tam"><label>Kazazede (personel)</label><select id="kzPers"><option value="">— seç —</option>' + pers.map(p => '<option value="' + p.id + '"' + (+k.personelId === p.id ? " selected" : "") + ">" + esc(p.ad) + (p.sirket ? " · " + esc(p.sirket) : "") + "</option>").join("") + "</select></div>" +
    g("kisi", "ad", "Adı soyadı") + g("kisi", "tc", "T.C. kimlik no") + g("kisi", "babaAdi", "Baba adı") + g("kisi", "dogumYeri", "Doğum yeri") + g("kisi", "dogumTarihi", "Doğum tarihi", { tip: "date" }) +
    g("kisi", "iseGiris", "İşe giriş tarihi", { tip: "date" }) + g("kisi", "gorev", "Görevi") + g("kisi", "ogrenim", "Eğitim durumu") + g("kisi", "tel", "Cep telefonu") + g("kisi", "izinGun", "Son 1 yılda kullandığı ücretli izin günü") + g("kisi", "adres", "Adres", { tam: true }) + "</div>" +
    '<h3>Kaza bilgileri</h3><div class="form">' + '<div><label>Tutanak tarihi</label><input data-kz="_.tarih" type="date" value="' + esc(k.tarih || "") + '"></div>' +
    g("kaza", "tarih", "Kaza tarihi", { tip: "date" }) + g("kaza", "saat", "Kaza saati", { tip: "time" }) + g("kaza", "mesaiBas", "Mesai başlangıç", { tip: "time" }) + g("kaza", "mesaiBit", "Mesai bitiş", { tip: "time" }) +
    g("kaza", "adres", "Kazanın gerçekleştiği adres", { tam: true }) + g("kaza", "ilce", "İlçe") + g("kaza", "il", "İl") +
    '<div class="tam"><label>Kazanın meydana geliş şekli <span class="not" id="kzSay"></span></label><textarea data-kz="kaza.sekil" rows="3" maxlength="345">' + esc(k.kaza.sekil || "") + "</textarea></div>" +
    g("kaza", "uzuv", "Uzuv kaybı var mı") + g("kaza", "ilkMudahale", "İlk müdahaleyi yapan") + "</div>" +
    '<h3>Tedavi bilgileri</h3><div class="form">' + g("tedavi", "hastane", "Götürülen hastane", { tam: true }) + g("tedavi", "il", "Hastane ili") + g("tedavi", "ilce", "Hastane ilçesi") +
    g("tedavi", "doktor", "Muayene/tedavi eden doktor") + g("tedavi", "tarih", "Muayene tarihi", { tip: "date" }) + g("tedavi", "saat", "Muayene saati", { tip: "time" }) + g("tedavi", "rapor", "İş göremezlik raporu (kaç gün)") + "</div>" +
    "<h3>Şahitler ve birim amiri</h3>" +
    '<div class="form">' + kisiSec("sahit1", "1. şahit") + kisiAlan("sahit1") + "</div>" +
    '<div class="form" style="margin-top:10px">' + kisiSec("sahit2", "2. şahit") + kisiAlan("sahit2") + "</div>" +
    '<div class="form" style="margin-top:10px">' + kisiSec("amir", "Birim amiri") + kisiAlan("amir") + "</div>" +
    '<h3>İsper formu için <span class="not">(sadece İsper personeli)</span></h3><div class="form">' +
    '<div class="tam"><label>Kaza nedeni</label><div class="kz-neden">' + KZ_NEDEN.map((n, i) => '<label><input type="checkbox" data-kzn="' + i + '"' + ((k.isper.nedenler || []).includes(n) ? " checked" : "") + "> " + esc(n) + "</label>").join("") + "</div></div>" +
    '<div class="tam"><label>Kaza sonrası yapılanlar</label><textarea data-kz="isper.sonrasi" rows="2">' + esc(k.isper.sonrasi || "") + "</textarea></div>" +
    '<div class="tam"><label>Sizce kaza neden oldu</label><textarea data-kz="isper.neden" rows="2">' + esc(k.isper.neden || "") + "</textarea></div></div></div>" +
    '<div class="pencere-alt"><button id="kzIptal">Vazgeç</button>' + (atolyeMi() ? '<button class="ana" id="kzBak">👁 Formu gör</button>' : '<button id="kzKaydet">Kaydet</button><button class="ana" id="kzKaydetYaz">Kaydet ve yazdır</button>') + "</div>");
  $("#pencereKutu").classList.add("pk-genis");
  const kut = (grp, ad) => $('[data-kz="' + grp + "." + ad + '"]');
  const doldur = (grp, ad, v) => { const i = kut(grp, ad); if (i && v != null && v !== "") i.value = v; };
  $("#kzPers").onchange = e => {
    const p = personelBul(e.target.value); if (!p) return;
    doldur("kisi", "ad", p.ad); doldur("kisi", "tc", p.tc); doldur("kisi", "babaAdi", p.babaAdi); doldur("kisi", "gorev", p.gorev || p.kadro); doldur("kisi", "ogrenim", p.ogrenim);
    doldur("kisi", "tel", p.telefon); doldur("kisi", "adres", p.adres); doldur("kisi", "iseGiris", p.iseGiris); doldur("kisi", "dogumTarihi", p.dogumTarihi);
    doldur("kisi", "dogumYeri", String(p.dogumYeriYili || "").split("/")[0].trim());
  };
  $$("[data-kzsec]").forEach(s => s.onchange = () => { const p = personelBul(s.value), grp = s.dataset.kzsec; if (!p) return; doldur(grp, "ad", p.ad); doldur(grp, "tc", p.tc); doldur(grp, "tel", p.telefon); doldur(grp, "adres", p.adres); });
  const say = () => { const t = kut("kaza", "sekil"); $("#kzSay").textContent = "(" + t.value.length + " / 345)"; };
  kut("kaza", "sekil").oninput = say; say();
  $("#kzIptal").onclick = pencereKapat;
  const kaydetF = async (yaz, bak) => {
    const r = yeni ? { id: yeniId(V.is_kaza) } : k, eskiYol = yeni ? "" : await xlKazaYol(k);
    const yeniK = { kisi: {}, kaza: {}, tedavi: {}, sahit1: {}, sahit2: {}, amir: {}, isper: {} };
    $$("[data-kz]").forEach(i => { const [grp, ad] = i.dataset.kz.split("."); const v = i.value.trim(); if (grp === "_") yeniK.tarih = v; else yeniK[grp][ad] = /^(ad|gorev|babaAdi|dogumYeri|ogrenim|adres|ilce|il|hastane|doktor|uzuv|ilkMudahale)$/.test(ad) ? trBuyuk(v) : v; });
    yeniK.isper.nedenler = $$("[data-kzn]").filter(c => c.checked).map(c => KZ_NEDEN[+c.dataset.kzn]);
    if (!yeniK.kisi.ad) return bildir("Kazazedenin adını yaz.", true);
    if (!yeniK.kaza.tarih) return bildir("Kaza tarihini yaz.", true);
    if (bak) return formOnizle(kzGovde(Object.assign({}, r, yeniK, { personelId: +$("#kzPers").value || null })), kaydetF);
    Object.assign(r, yeniK, { personelId: +$("#kzPers").value || null });
    if (yeni) V.is_kaza.push(r);
    // son amir ve kaza adresi bir dahaki tutanakta hazır gelsin
    V.ayarlar = Object.assign({}, V.ayarlar, { kazaAmir: r.amir, kazaAdres: r.kaza.adres, kazaIlce: r.kaza.ilce });
    if (await kaydet("is_kaza")) { try { await kaydet("ayarlar"); } catch (e) {} if (eskiYol && eskiYol !== await xlKazaYol(r)) await xlEskiSil(eskiYol); pencereKapat(); bildir("İş kazası tutanağı kaydedildi."); SAYFALAR.kaza(); if (yaz) kzYazdir(r); }
    else if (yeni) V.is_kaza = V.is_kaza.filter(x => x !== r);
  };
  if ($("#kzBak")) { $("#kzBak").onclick = () => kaydetF(false, true); return; }
  $("#kzKaydet").onclick = () => kaydetF(false);
  $("#kzKaydetYaz").onclick = () => kaydetF(true);
}

/* ---- yazdır ---- */
function kzYazdir(k) { if (k) tgYazdir("İŞ KAZASI TUTANAĞI " + (k.kaza.tarih ? goster(k.kaza.tarih) : "") + " - " + (k.kisi.ad || ""), kzGovde(k), true); }
function kzGovde(k) {
  const B = "border:1px solid #000;padding:4px 6px;font-size:9.5pt;vertical-align:top", H = B + ";font-weight:bold;background:#e8e8e8", T = B + ";font-weight:bold;text-align:center;background:#d9d9d9";
  const t = s => esc(s || ""), d = s => s ? goster(s) : "";
  const kisiler = [["KAZAZEDE", { ad: k.kisi.ad, tc: k.kisi.tc, tel: k.kisi.tel, adres: k.kisi.adres }], ["1. ŞAHİT", k.sahit1 || {}], ["2. ŞAHİT", k.sahit2 || {}], ["BİRİM AMİRİ", k.amir || {}]];
  let govde;
  if (!kzIsper(k)) {
    govde = '<table style="border-collapse:collapse;width:100%"><tr><td style="' + B + ';width:68%;font-size:15pt;font-weight:bold;text-align:center;vertical-align:middle" rowspan="5">İŞ KAZASI TUTANAĞI</td><td style="' + H + '">Doküman No</td><td style="' + B + '">BF.69</td></tr>' +
      '<tr><td style="' + H + '">Yayın Tarihi</td><td style="' + B + '">03.07.2020</td></tr><tr><td style="' + H + '">Revizyon No</td><td style="' + B + '">1</td></tr><tr><td style="' + H + '">Revizyon Tarihi</td><td style="' + B + '">-</td></tr><tr><td style="' + H + '">Sayfa No</td><td style="' + B + '">1 / 1</td></tr></table>' +
      '<div style="font-size:10pt;font-weight:bold;margin:6px 0">TARİH: ' + d(k.tarih) + "</div>" +
      '<table style="border-collapse:collapse;width:100%"><tr><td colspan="4" style="' + T + '">KAZA GEÇİRENİN BİLGİLERİ</td></tr>' +
      [["ADI SOYADI", k.kisi.ad, "İŞE GİRİŞ TARİHİ", d(k.kisi.iseGiris)], ["TC KİMLİK NO", k.kisi.tc, "GÖREVİ", k.kisi.gorev], ["BABA ADI", k.kisi.babaAdi, "EĞİTİM DURUMU", k.kisi.ogrenim],
        ["DOĞUM YERİ", k.kisi.dogumYeri, "CEP TELEFONU", k.kisi.tel], ["DOĞUM TARİHİ", d(k.kisi.dogumTarihi), "SON 1 YIL İÇİNDE KULLANDIĞI ÜCRETLİ İZİN GÜNÜ", k.kisi.izinGun]]
        .map(r => '<tr><td style="' + H + ';width:18%">' + r[0] + '</td><td style="' + B + ';width:32%">' + t(r[1]) + '</td><td style="' + H + ';width:22%">' + r[2] + '</td><td style="' + B + '">' + t(r[3]) + "</td></tr>").join("") +
      '<tr><td style="' + H + '">ADRES</td><td colspan="3" style="' + B + '">' + t(k.kisi.adres) + "</td></tr>" +
      '<tr><td colspan="4" style="' + T + '">KAZA BİLGİLERİ</td></tr>' +
      '<tr><td style="' + H + '">KAZA TARİHİ</td><td style="' + B + '">' + d(k.kaza.tarih) + '</td><td style="' + H + '">KAZA GÜNÜ MESAİ BAŞLANGIÇ SAATİ</td><td style="' + B + '">' + t(k.kaza.mesaiBas) + "</td></tr>" +
      '<tr><td style="' + H + '">KAZA SAATİ</td><td style="' + B + '">' + t(k.kaza.saat) + '</td><td style="' + H + '">KAZA GÜNÜ MESAİ BİTİŞ SAATİ</td><td style="' + B + '">' + t(k.kaza.mesaiBit) + "</td></tr>" +
      '<tr><td style="' + H + '">KAZANIN GERÇEKLEŞTİĞİ ADRES</td><td colspan="3" style="' + B + '">' + t(k.kaza.adres) + " &nbsp; <b>İLÇE:</b> " + t(k.kaza.ilce) + " &nbsp; <b>İL:</b> " + t(k.kaza.il) + "</td></tr>" +
      '<tr><td colspan="4" style="' + H + '">KAZANIN MEYDANA GELİŞ ŞEKLİ (Kısa Özeti [En Fazla 345 Karakter])</td></tr><tr><td colspan="4" style="' + B + ';height:16mm">' + t(k.kaza.sekil) + "</td></tr>" +
      '<tr><td colspan="2" style="' + H + '">UZUV KAYBI VAR MI</td><td colspan="2" style="' + B + '">' + t(k.kaza.uzuv) + "</td></tr>" +
      '<tr><td colspan="2" style="' + H + '">İLK MÜDAHALEYİ YAPAN KİŞİNİN ADI SOYADI</td><td colspan="2" style="' + B + '">' + t(k.kaza.ilkMudahale) + "</td></tr>" +
      '<tr><td colspan="4" style="' + T + '">TEDAVİ BİLGİLERİ</td></tr>' +
      [["TEDAVİ İÇİN GÖTÜRÜLEN HASTANE", k.tedavi.hastane], ["HASTANENİN BULUNDUĞU İL / İLÇE", [k.tedavi.il, k.tedavi.ilce].filter(Boolean).join(" / ")], ["MUAYENE/TEDAVİ EDEN DOKTOR", k.tedavi.doktor],
        ["MUAYENE/TEDAVİ TARİHİ", d(k.tedavi.tarih)], ["MUAYENE/TEDAVİ SAATİ", k.tedavi.saat], ["İŞ GÖREMEZLİK RAPORU VARSA KAÇ GÜN", k.tedavi.rapor]]
        .map(r => '<tr><td colspan="2" style="' + H + '">' + r[0] + '</td><td colspan="2" style="' + B + '">' + t(r[1]) + "</td></tr>").join("") + "</table>" +
      '<table style="border-collapse:collapse;width:100%;margin-top:6px"><tr><td colspan="5" style="' + T + '">ŞAHİT BİLGİLERİ</td></tr><tr><td style="' + H + ';width:14%"></td>' + kisiler.map(x => '<td style="' + T + ';width:21.5%">' + x[0] + "</td>").join("") + "</tr>" +
      [["Adı-Soyadı", "ad"], ["TC Kimlik No", "tc"], ["Cep Telefonu", "tel"], ["Adresi", "adres"]].map(r => '<tr><td style="' + H + '">' + r[0] + "</td>" + kisiler.map(x => '<td style="' + B + '">' + t(x[1][r[1]]) + "</td>").join("") + "</tr>").join("") +
      '<tr><td style="' + H + ';height:16mm">İmza</td>' + kisiler.map(() => '<td style="' + B + '"></td>').join("") + "</tr></table>";
  } else {
    const n = k.isper.nedenler || [];
    const iki = (a, b, c, e) => '<tr><td style="' + H + ';width:22%">' + a + '</td><td style="' + B + ';width:28%">' + t(b) + '</td><td style="' + H + ';width:22%">' + c + '</td><td style="' + B + '">' + t(e) + "</td></tr>";
    govde = '<table style="border-collapse:collapse;width:100%"><tr><td style="' + B + ';font-size:13pt;font-weight:bold;text-align:center;vertical-align:middle;width:72%">İSPER İstanbul Personel Yönetim AŞ<br>İŞ KAZASI TAKİP FORMU</td><td style="' + B + '"><b>Düzenleme Tarihi</b><br>' + d(k.tarih) + "</td></tr></table>" +
      '<table style="border-collapse:collapse;width:100%;margin-top:6px"><tr><td colspan="2" style="' + T + '">PROJE BİLGİLERİ</td><td colspan="2" style="' + T + '">PERSONEL BİLGİLERİ</td></tr>' +
      iki("PROJE ADI", "", "ADI - SOYADI", k.kisi.ad) + iki("BİRİMİ", sef("sefAdi"), "T.C. KİMLİK NO", k.kisi.tc) + iki("KAZA TARİHİ / SAATİ", d(k.kaza.tarih) + " " + (k.kaza.saat || ""), "SİCİL NO", (personelBul(k.personelId) || {}).sicil) +
      iki("KAZA GÜNÜ VARDİYA BAŞLANGIÇ", k.kaza.mesaiBas, "GÖREVİ", k.kisi.gorev) + iki("KAZA GÜNÜ VARDİYA BİTİŞ", k.kaza.mesaiBit, "PERSONEL TELEFON", k.kisi.tel) +
      iki("KAZA AÇIK ADRES", [k.kaza.adres, k.kaza.ilce, k.kaza.il].filter(Boolean).join(" "), "İŞ GÖREMEZLİK (RAPOR)", k.tedavi.rapor) +
      iki("TIBBİ MÜDAHALE YERİ", [k.tedavi.hastane, k.tedavi.ilce].filter(Boolean).join(" / "), "KAZAZEDE YAKINI İLETİŞİM", "") + "</table>" +
      '<table style="border-collapse:collapse;width:100%;margin-top:6px"><tr><td style="' + T + '">KAZANIN TARİFİ</td></tr><tr><td style="' + B + ';height:20mm">' + t(k.kaza.sekil) + "</td></tr>" +
      '<tr><td style="' + T + '">KAZA SONRASI YAPILANLAR</td></tr><tr><td style="' + B + ';height:14mm">' + t(k.isper.sonrasi) + "</td></tr>" +
      '<tr><td style="' + T + '">SİZCE KAZA NEDEN OLDU, AÇIKLAYINIZ.</td></tr><tr><td style="' + B + ';height:14mm">' + t(k.isper.neden) + "</td></tr></table>" +
      '<table style="border-collapse:collapse;width:100%;margin-top:6px"><tr><td style="' + T + '">KAZA NEDENİ</td><td style="' + T + ';width:8%">√</td></tr>' +
      KZ_NEDEN.map(x => '<tr><td style="' + B + '">' + esc(x) + '</td><td style="' + B + ';text-align:center;font-weight:bold">' + (n.includes(x) ? "√" : "") + "</td></tr>").join("") + "</table>" +
      '<table style="border-collapse:collapse;width:100%;margin-top:8px"><tr>' + [["BİRİM SORUMLUSU", k.amir.ad], ["KAZA GEÇİREN PERSONEL", k.kisi.ad], ["ŞAHİT (Varsa)", k.sahit1.ad], ["ŞAHİT (Varsa)", k.sahit2.ad]]
        .map(x => '<td style="' + B + ';text-align:center;width:25%;height:22mm"><b>' + x[0] + "</b><br>AD/SOYAD/İMZA<br><br>" + t(x[1]) + "</td>").join("") + "</tr></table>";
  }
  return govde;
}

/* ---- eski Excel tutanakları (Claude'un hazırladığı JSON dizisi) — sadece liste boşken ---- */
async function kzEskiYukle(dosya) {
  if (!dosya) return;
  try {
    const j = JSON.parse(await dosya.text());
    if (!Array.isArray(j) || !j.every(x => x.kisi && x.kaza)) throw new Error("Dosya biçimi tanınmadı.");
    if (V.is_kaza.length) throw new Error("Zaten kayıt var, eski tutanaklar yüklenmedi.");
    if (!confirm(j.length + " eski iş kazası tutanağı yüklensin mi?")) return;
    j.forEach(k => { const p = V.personel.find(x => trBuyuk(x.ad) === trBuyuk(k.kisi.ad)); k.personelId = p ? p.id : null; });
    V.is_kaza = j;
    if (await kaydet("is_kaza")) {
      const son = j.slice().sort((a, b) => String(b.kaza.tarih).localeCompare(String(a.kaza.tarih)))[0];
      if (son && !V.ayarlar.kazaAdres) { V.ayarlar = Object.assign({}, V.ayarlar, { kazaAdres: son.kaza.adres, kazaIlce: son.kaza.ilce, kazaAmir: son.amir }); try { await kaydet("ayarlar"); } catch (e) {} }
      bildir("Eski tutanaklar yüklendi."); SAYFALAR.kaza();
    } else V.is_kaza = [];
  } catch (e) { bildir("Yüklenemedi: " + e.message, true); }
}
