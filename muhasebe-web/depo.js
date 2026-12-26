/* MUHASEBE — DEPO / İMALAT (Access "Depo ve İmalat Takip" bölümünün karşılığı, 2026-11-29)
   Kayıtlar Supabase'de ŞEFLİĞE ÖZEL (RLS: seflik = benim_seflik()); başka şeflik göremez.
   Tablolar: depo_hareket (GİRİŞ/DEVİR/SARF ÇIKIŞ/İMALATA ÇIKIŞ/TRANSFER GİRİŞ/TRANSFER ÇIKIŞ/DÜZELTME, işaretli miktar),
   imalat, urun (kod ÖNEK-0001), teslim (tutanak TT-0001); görünümler depo_stok_v, urun_kalan_v;
   fonksiyonlar imalat_kaydet, teslim_kaydet, imalat_sil; transfer_cevap gönderilince iki deponun stoğuna işler. */
"use strict";
// İmalat sadece Atölyeler Şefliği girişinde (2026-11-29j)
function dpImalatVar() { return seflikAdi() === "Atölyeler Şefliği"; }

let dpSekme = "ozet", dpAra = "";
const DP_TURLER_ELLE = ["GİRİŞ", "DEVİR", "SARF ÇIKIŞ", "DÜZELTME"];
function dpSayi(n) { const x = +n || 0; return Number.isInteger(x) ? String(x) : x.toLocaleString("tr-TR", { maximumFractionDigits: 3 }); }
function dpTurAd(t) { return t === "DEVİR" ? "MEVCUT STOK" : t; }   // veritabanında DEVİR, ekranda MEVCUT STOK (Fatih istedi)
function dpTarih(s) { return s ? goster(String(s).slice(0, 10)) : ""; }
function dpAnahtar(k) { return (k.urun_kodu || "") + "|" + k.ad + "|" + (k.dolap_raf || ""); }
function dpSade(s) { return trKucuk(s).replace(/[çğıöşüâî]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i" }[c])); }   // "ampul" = "AMPÜL"
function dpEtiket(s) { return s.dolap_raf ? s.ad + "  @ " + s.dolap_raf : s.ad; }   // aynı malzeme farklı yerde olabilir
/* Stok YER YER (2026-12-02, Fatih: aynı adlı malzeme iki depoda tek satır olup son girilen yerde görünüyordu).
   depo_stok_v ürün başına tek satır verir; burada hareketlerden kod+ad+raf başına hesaplanır.
   Rafı yazılmamış çıkışlar (eski sarf, imalat, transfer) o malzemenin en çok stoklu yerinden düşülür. */
async function dpStokYerli() {
  const h = await dpHepsi("depo_hareket", "id,urun_kodu,ad,birim,miktar,dolap_raf,tarih", "id", true);
  const m = new Map();
  for (const x of h) {
    const k = (x.urun_kodu || "") + "|" + x.ad;
    let u = m.get(k); if (!u) m.set(k, u = { urun_kodu: x.urun_kodu, ad: x.ad, birim: x.birim, raf: {}, bekleyen: 0, top: 0, tepe: 0 });
    if (x.birim) u.birim = x.birim;
    u.top += +x.miktar || 0; if (u.top > u.tepe) u.tepe = u.top;   // en yüksek toplam stok (varsayılan asgari için)
    const r = (x.dolap_raf || "").trim(), mk = +x.miktar || 0;
    if (!r && mk < 0) { u.bekleyen += -mk; continue; }
    const b = u.raf[r] = u.raf[r] || { stok: 0, son: "" };
    b.stok += mk; if (String(x.tarih || "") > b.son) b.son = String(x.tarih || "");
  }
  const l = [];
  for (const u of m.values()) {
    const rl = Object.entries(u.raf).sort((a, b) => b[1].stok - a[1].stok);
    for (const [, b] of rl) { if (u.bekleyen <= 0) break; const d = Math.min(Math.max(b.stok, 0), u.bekleyen); b.stok -= d; u.bekleyen -= d; }
    if (u.bekleyen > 0 && rl.length) rl[0][1].stok -= u.bekleyen;
    else if (u.bekleyen > 0) rl.push(["", { stok: -u.bekleyen, son: "" }]);
    for (const [r, b] of rl) l.push({ urun_kodu: u.urun_kodu, ad: u.ad, birim: u.birim, stok: Math.round(b.stok * 1000) / 1000, dolap_raf: r || null, son: b.son, tepe: u.tepe });
  }
  return l.sort((a, b) => a.ad.localeCompare(b.ad, "tr") || String(a.dolap_raf || "").localeCompare(String(b.dolap_raf || ""), "tr"));
}
async function dpSorgu(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data || []; }
async function dpHepsi(tablo, kolon, sirala, artan) {
  const sb = sbClient(), l = []; let bas = 0;
  while (true) {
    const d = await dpSorgu(sb.from(tablo).select(kolon).order(sirala, { ascending: !!artan }).range(bas, bas + 999));
    l.push(...d); if (d.length < 1000) break; bas += 1000;
  }
  return l;
}

SAYFALAR.depo = function () { ortakSayfa(depoCiz); };
function depoCiz() {
  const sekmeler = [["ozet", "📊 Özet"], ["stok", "📦 Depo stok"], ["dolap", "🗄 Dolap görünümü"], ["cikis", "📤 Sarf / kullanım çıkışı"]]
    .concat(dpImalatVar() ? [["imalat", "🔨 İmalat"], ["urun", "🏷 Ürünler ve teslim"]] : [])
    .concat([["azalan", "⚠ Azalanlar"], ["hareket", "📜 Hareketler"]]);
  if (!sekmeler.some(s => s[0] === dpSekme)) dpSekme = "ozet";
  $("#icerik").innerHTML = '<div class="ust"><h1>🏭 Depo' + (dpImalatVar() ? " / İmalat" : "") + "</h1>" + ortakRozet() + "</div>" +
    '<div class="not" style="margin:-6px 0 10px">Bu bölümdeki kayıtlar sadece <b>' + esc(seflikAdi()) + "</b> içindir; başka şeflik göremez. İnternet gerekir.</div>" +
    '<div class="sekmeler" style="margin-bottom:10px">' + sekmeler.map(s => '<button data-dps="' + s[0] + '"' + (s[0] === dpSekme ? ' class="secili"' : "") + ">" + s[1] + "</button>").join("") + "</div>" +
    '<div id="dpGovde"><div class="kutu">Yükleniyor…</div></div>';
  ortakRozetBagla();
  $$("[data-dps]").forEach(b => b.onclick = () => { dpSekme = b.dataset.dps; depoCiz(); });
  const f = { ozet: dpOzet, stok: dpStok, dolap: dpDolap, giris: dpGiris, cikis: dpCikis, imalat: dpImalat, urun: dpUrun, azalan: dpAzalan, hareket: dpHareket }[dpSekme];
  f().catch(e => { $("#dpGovde").innerHTML = '<div class="kutu eksi">Yüklenemedi: ' + esc(e.message) + "</div>"; });
}

/* ---------- özet ---------- */
async function dpOzet() {
  const sb = sbClient(), ayBas = bugun().slice(0, 8) + "01";
  const [stok, har, urun, tes] = await Promise.all([
    dpStokYerli().then(dpToplamlar),
    dpSorgu(sb.from("depo_hareket").select("*").order("created_at", { ascending: false }).limit(15)),
    dpImalatVar() ? dpHepsi("urun_kalan_v", "id,kod,ad,adet,kalan,created_at", "kod", true) : Promise.resolve([]),
    dpImalatVar() ? dpSorgu(sb.from("teslim").select("adet,tarih").gte("tarih", ayBas)) : Promise.resolve([])
  ]);
  const ayGiris = await dpSorgu(sb.from("depo_hareket").select("id", { count: "exact" }).in("tur", ["GİRİŞ", "TRANSFER GİRİŞ"]).gte("tarih", ayBas));
  const kart = (renk, baslik, deger, alt) => '<div class="kutu" style="flex:1;min-width:170px;margin:0;border-top:4px solid ' + renk + '"><div class="not">' + baslik + '</div><div style="font-size:26px;font-weight:800;color:' + renk + '">' + deger + "</div>" + (alt ? '<div class="not">' + alt + "</div>" : "") + "</div>";
  const stoklu = stok.filter(s => +s.stok > 0), eksi = stok.filter(s => +s.stok < 0);
  let h = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
    kart("#0a6fbf", "Depoda olan malzeme", stoklu.length + " kalem") + kart("#0097d6", "Bu ay depo girişi", ayGiris.length + " kayıt") +
    (() => { const az = dpAzalanlar(stok).length; return az ? '<div class="kutu tikla" id="dpOzAz" style="flex:1;min-width:170px;margin:0;border-top:4px solid #c62828;cursor:pointer"><div class="not">Azalan malzeme</div><div style="font-size:26px;font-weight:800;color:#c62828">' + az + ' kalem</div><div class="not">asgari stoğun altında · görmek için tıkla</div></div>' : ""; })();
  if (dpImalatVar()) {
    h += kart("#d67800", "Depoda hazır ürün", urun.reduce((t, u) => t + Math.max(0, +u.kalan), 0) + " adet", urun.filter(u => u.kalan > 0).length + " çeşit") +
      kart("#d67800", "Bu ay imal edilen", urun.filter(u => String(u.created_at).slice(0, 10) >= ayBas).reduce((t, u) => t + +u.adet, 0) + " adet") +
      kart("#2e7d32", "Bu ay teslim edilen", tes.reduce((t, x) => t + +x.adet, 0) + " adet");
  }
  h += "</div>" + (eksi.length ? '<div class="kutu eksi">⚠ Stoğu eksiye düşen kalem var: ' + eksi.map(s => esc(s.ad) + " (" + dpSayi(s.stok) + ")").join(", ") + ". Mevcut stok girişi ya da düzeltme yap.</div>" : "") +
    '<div class="kutu"><h2 style="margin-top:0">Son hareketler</h2>' + dpHareketTablo(har, false) + "</div>";
  $("#dpGovde").innerHTML = h;
  const az = $("#dpOzAz"); if (az) az.onclick = () => { dpSekme = "azalan"; depoCiz(); };
}
function dpHareketTablo(l, silinebilir) {
  if (!l.length) return '<div class="not">Henüz hareket yok.</div>';
  const renk = t => /GİRİŞ|DEVİR/.test(t) ? "#2e7d32" : /DÜZELTME/.test(t) ? "#6b4e9b" : "#c0392b";
  return '<table class="ptablo" style="width:100%"><thead><tr><th style="width:90px">Tarih</th><th style="width:130px">İşlem</th><th>Malzeme</th><th style="width:100px">Miktar</th><th>Nereye / nereden · açıklama</th>' + (silinebilir ? '<th style="width:50px"></th>' : "") + "</tr></thead><tbody>" +
    l.map(x => "<tr><td>" + dpTarih(x.tarih) + '</td><td style="font-weight:700;color:' + renk(x.tur) + '">' + esc(dpTurAd(x.tur)) + "</td><td>" + esc(x.ad) + (x.urun_kodu ? ' <span class="not">(' + esc(x.urun_kodu) + ")</span>" : "") + "</td>" +
      '<td style="font-weight:700">' + (+x.miktar > 0 ? "+" : "") + dpSayi(x.miktar) + " " + esc(x.birim || "") + '</td><td class="not">' + esc([x.tesis, x.dolap_raf ? "raf " + x.dolap_raf : "", x.aciklama, x.kisi].filter(Boolean).join(" · ")) + "</td>" +
      (silinebilir ? '<td class="sag">' + (!x.imalat_id && !x.transfer_id ? '<button class="kucuk tehlike" data-dhsil="' + x.id + '">🗑</button>' : "") + "</td>" : "") + "</tr>").join("") + "</tbody></table>";
}

/* ---------- stok ---------- */
// Raf haritası (2026-12-01a): "A-2" → ana "A", alt "2"; ayraçsız değer tek raf sayılır
let dpGorunum = (() => { try { return localStorage.getItem("__tp_dpgor") || "harita"; } catch (e) { return "harita"; } })();
function dpRafBol(r) {
  r = String(r || "").trim().toLocaleUpperCase("tr-TR");
  const m = r.match(/^(.+?)\s*[-/.]\s*(.+)$/);
  return m ? [m[1], m[2]] : [r, ""];
}
// 2026-12-01h (Fatih: 2646 kalemde "karma karışık"): üstte depo seçimi → dolap/göz kutuları → seçilen gözün kalem tablosu.
// Arama yazılınca bulunanlar tek tabloda (depo + göz sütunuyla) gösterilir.
let dpHDepo = null, dpHGoz = null;
let dpAzSayi = 5, dpAzDepo = "";
let dpHGr = {};   // son çizilen harita gruplaması (çıktı düğmeleri için)
function dpEkDepolar() { return (V.ayarlar && Array.isArray(V.ayarlar.depoEk)) ? V.ayarlar.depoEk : []; }
function dpHarita(l, aramaVar) {
  if (!l.length && !dpEkDepolar().length) return '<div class="not">Gösterilecek malzeme yok.</div>';
  const sira = (a, b) => (a === "") - (b === "") || a.localeCompare(b, "tr", { numeric: true });
  const satir = (s, yerli) => '<tr class="tikla" data-dpk="' + esc(dpAnahtar(s)) + '"><td>' + esc(s.ad) + "</td>" + (yerli ? '<td class="not">' + esc(s.dolap_raf || "Rafı yazılmamış") + "</td>" : "") +
    '<td style="font-weight:700;white-space:nowrap;color:' + (+s.stok <= 0 ? "#c0392b" : "#1e7b34") + '">' + dpSayi(s.stok) + " " + esc(s.birim || "") + "</td></tr>";
  const tablo = (liste, yerli) => '<table class="ptablo hr-tablo"><thead><tr><th>Malzeme</th>' + (yerli ? '<th style="width:230px">Depo / göz</th>' : "") + '<th style="width:130px">Stok</th></tr></thead><tbody>' +
    liste.slice().sort((a, b) => a.ad.localeCompare(b.ad, "tr", { numeric: true })).map(s => satir(s, yerli)).join("") + "</tbody></table>";
  if (aramaVar) return '<div class="not" style="margin-bottom:6px">Arama sonucu — hangi depoda, hangi gözde olduğu yazıyor.</div><div class="hr-liste">' + tablo(l, true) + "</div>";
  const gr = {};
  l.forEach(s => { const [ana, alt] = dpRafBol(s.dolap_raf); ((gr[ana] = gr[ana] || {})[alt] = gr[ana][alt] || []).push(s); });
  dpEkDepolar().forEach(d => { if (!gr[d]) gr[d] = {}; });   // elle eklenen (henüz boş) depolar
  dpHGr = gr;
  const depolar = Object.keys(gr).sort(sira);
  if (!depolar.includes(dpHDepo)) { dpHDepo = depolar[0]; dpHGoz = null; }
  const altlar = gr[dpHDepo], gozler = Object.keys(altlar).sort(sira);
  if (!gozler.includes(dpHGoz)) dpHGoz = gozler[0];
  const sayi = o => [].concat(...Object.values(o)).length;
  let h = '<div class="hr-depolar">' + depolar.map(d => '<button data-hdepo="' + esc(d) + '"' + (d === dpHDepo ? ' class="secili"' : "") + ">🗄 " + esc(d || "Rafı yazılmamış") + " <span>" + sayi(gr[d]) + "</span></button>").join("") +
    '<button class="hr-ekle" id="hrDepoEkle">+ Depo ekle</button></div>';
  if (!gozler.length) return h + '<div class="hr-baslik">🗄 ' + esc(dpHDepo) + '<span class="hr-cikti"><button class="kucuk ana" data-hekle="depo">+ Malzeme ekle</button></span></div><div class="kutu bos">Bu depoda henüz malzeme yok. <b>+ Malzeme ekle</b> ile başla.' +
    ' <button class="kucuk tehlike" id="hrDepoSil">Bu boş depoyu kaldır</button></div>';
  if (gozler.length > 1) {
    h += '<div class="not" style="margin:2px 0 6px">' + gozler.length + " göz / dolap — birine tıkla, içindekiler altta açılır.</div>" +
      '<div class="hr-gozler">' + gozler.map(g => {
        const k = altlar[g], bitti = k.filter(s => +s.stok <= 0).length;
        return '<button class="hr-goz' + (g === dpHGoz ? " secili" : "") + '" data-hgoz="' + esc(g) + '"><b>' + esc(g || "Gözü yok") + "</b><span>" + k.length + " çeşit" + (bitti ? " · " + bitti + " bitti" : "") + "</span></button>";
      }).join("") + "</div>";
  }
  h += '<div class="hr-baslik">🗄 ' + esc(dpHDepo || "Rafı yazılmamış") + (dpHGoz && dpHGoz !== "GENEL" ? " › " + esc(dpHGoz) : "") + ' <span class="not">' + altlar[dpHGoz].length + " çeşit</span>" +
    '<span class="hr-cikti"><button class="kucuk ana" data-hekle="goz">+ Malzeme ekle</button>' + (gozler.length > 1 ? '<button class="kucuk" data-hcikti="goz">🖨 Bu gözün listesi</button>' : "") + '<button class="kucuk" data-hcikti="depo">🖨 ' + esc(dpHDepo || "Depo") + " listesi</button>" +
    '<button class="kucuk" data-hcikti="depo-x">📊 Excel</button></span></div>' +
    '<div class="hr-liste">' + tablo(altlar[dpHGoz], false) + "</div>";
  return h;
}
function dpHaritaEski(l) {
  const sira = (a, b) => (a === "") - (b === "") || a.localeCompare(b, "tr", { numeric: true });
  const gr = {};
  l.forEach(s => { const [ana, alt] = dpRafBol(s.dolap_raf); ((gr[ana] = gr[ana] || {})[alt] = gr[ana][alt] || []).push(s); });
  return '<div class="raf-izgara">' + Object.keys(gr).sort(sira).map(ana => {
    const altlar = gr[ana], hepsi = [].concat(...Object.values(altlar)), bitti = hepsi.filter(s => +s.stok <= 0).length;
    return '<div class="raf-kutu' + (ana ? "" : " belirsiz") + '"><div class="raf-bas"><span>' + (ana ? "🗄 " + esc(ana) : "❔ Rafı yazılmamış") + '</span><span class="not">' + hepsi.length + " çeşit" +
      (bitti ? ' <span class="raf-bitti">' + bitti + " bitti</span>" : "") + "</span></div>" +
      Object.keys(altlar).sort(sira).map(alt => (alt ? '<div class="raf-alt">Göz ' + esc(alt) + "</div>" : "") +
        altlar[alt].map(s => '<div class="raf-kalem' + (+s.stok <= 0 ? " bitti" : "") + '" data-dpk="' + esc(dpAnahtar(s)) + '" title="' + esc((s.urun_kodu ? s.urun_kodu + " · " : "") + "son hareket " + dpTarih(s.son)) + '"><span>' + esc(s.ad) + "</span><b>" + dpSayi(s.stok) + " " + esc(s.birim || "") + "</b></div>").join("")).join("") +
      "</div>";
  }).join("") + "</div>";
}
/* 3D DOLAP (2026-12-26, Fatih): depo → beyaz dolaplar, her dolap 2 katlı 4 ayrı kapak. Kapak, yerin sonundaki -1…-4'tür:
   "OFİS DEPO / DOLAP 3-2" = 3. dolabın sağ üst kapağı (1 sol üst, 2 sağ üst, 3 sol alt, 4 sağ alt). Kapak sadece adında DOLAP geçenlerde
   vardır; koli / atölye gibi yerlerde dört kapak birlikte açılır. Kapak değişikliği iki DÜZELTME hareketidir (toplam stok değişmez). */
const DP3_KAPAK = ["", "sol üst", "sağ üst", "sol alt", "sağ alt"];
let dp3Dolap = null, dp3Kapak = 0;   // dp3Kapak 0 = dolabın tamamı
let dp3Gr = {};
function dp3Yer(raf) {
  const [depo, goz] = dpRafBol(raf), m = goz.match(/^(.*DOLAP.*?)\s*[-/.]\s*([1-4])$/);
  return { depo, dolap: m ? m[1] : goz, kapak: m ? +m[2] : 0 };
}
// Gösterilecekler: stoğu olanlar + toplamı biten malzemenin son bulunduğu yer (kapak değişince eski yerde kalan 0 "bitti" sayılmasın)
function dp3Liste(stok) {
  const top = {}, son = {};
  stok.forEach(s => { const k = dpUrunAnahtar(s); top[k] = (top[k] || 0) + (+s.stok || 0); });
  stok.forEach(s => { const k = dpUrunAnahtar(s), o = son[k]; if (!o || s.son > o.son || (s.son === o.son && dp3Yer(s.dolap_raf).kapak && !dp3Yer(o.dolap_raf).kapak)) son[k] = s; });
  return stok.filter(s => +s.stok !== 0 || (top[dpUrunAnahtar(s)] <= 0 && son[dpUrunAnahtar(s)] === s));
}
function dp3d(stok, a) {
  const sira = (x, y) => (x === "") - (y === "") || x.localeCompare(y, "tr", { numeric: true });
  const hepsi = dp3Liste(stok), uyar = s => dpSade([s.ad, s.urun_kodu, s.dolap_raf].join(" ")).includes(a);
  const gr = dp3Gr = {}, bul = {};
  dpHGr = {};
  hepsi.forEach(s => {
    const y = dp3Yer(s.dolap_raf), d = gr[y.depo] = gr[y.depo] || {};
    (d[y.dolap] = d[y.dolap] || []).push({ s, kapak: y.kapak, bul: !!a && uyar(s) });
    if (a && uyar(s)) bul[y.depo] = (bul[y.depo] || 0) + 1;
    if (+s.stok) { const g = dpRafBol(s.dolap_raf)[1]; ((dpHGr[y.depo] = dpHGr[y.depo] || {})[g] = dpHGr[y.depo][g] || []).push(s); }
  });
  dpEkDepolar().forEach(d => { if (!gr[d]) gr[d] = {}; });
  const depolar = Object.keys(gr).sort(sira);
  if (!depolar.length) return '<div class="not">Gösterilecek malzeme yok.</div>';
  if (!depolar.includes(dpHDepo)) dpHDepo = depolar[0];
  if (a && !bul[dpHDepo]) dpHDepo = depolar.find(d => bul[d]) || dpHDepo;
  const dolaplar = Object.keys(gr[dpHDepo]).sort(sira);
  if (!dolaplar.includes(dp3Dolap)) { dp3Dolap = dolaplar.length ? dolaplar[0] : null; dp3Kapak = 0; }
  const say = o => [].concat(...Object.values(o)).length;
  return '<div class="hr-depolar">' + depolar.map(d => '<button data-hdepo="' + esc(d) + '"' + (d === dpHDepo ? ' class="secili"' : "") + ">🗄 " + esc(d || "Rafı yazılmamış") + " <span>" + (a ? (bul[d] || 0) : say(gr[d])) + "</span></button>").join("") +
    '<button class="hr-ekle" id="hrDepoEkle">+ Depo ekle</button></div>' +
    (dolaplar.length ? '<div class="d3-oda">' + dolaplar.map((d, i) => {
      const k = gr[dpHDepo][d], kapakli = /DOLAP/.test(d), belirsiz = k.some(x => !x.kapak && +x.s.stok <= 0);
      return '<div class="d3-yer" data-d3="' + i + '"><div class="d3-dolap"><div class="d3-golge"></div><div class="d3-yan"></div><div class="d3-ust"></div><div class="d3-govde"></div><div class="d3-baza"></div>' +
        [1, 2, 3, 4].map(n => { const ic = k.filter(x => (x.kapak || !kapakli ? x.kapak === n || !kapakli : false)).length;
          return '<div class="d3-ic d3-k' + n + '">' + [14, 20, 11].slice(0, Math.min(3, ic)).map(b => '<i style="height:' + b + 'px"></i>').join("") + "</div>"; }).join("") +
        [1, 2, 3, 4].map(n => '<button class="d3-kapak d3-k' + n + '" data-d3k="' + n + '" title="' + esc(d || "Genel") + (kapakli ? ", " + DP3_KAPAK[n] + " kapak" : "") + '" aria-label="' + esc(d || "Genel") + (kapakli ? ", " + DP3_KAPAK[n] + " kapak" : "") + '">' +
          (k.some(x => x.kapak === n && +x.s.stok <= 0) || (belirsiz && n === 1) ? "<em></em>" : "") + "</button>").join("") +
        '</div><button class="d3-ad">' + esc(d === "GENEL" || !d ? "Genel" : d) + " <span>" + k.length + "</span></button></div>";
    }).join("") + '</div><div class="not" style="margin:6px 0 10px"><span class="d3-nokta"></span>Biten malzeme var · Kapağa tıkla o göz açılır, dolabın adına tıkla hepsi açılır.</div><div id="dp3L"></div>'
      : '<div class="kutu bos">Bu depoda henüz malzeme yok. <button class="kucuk ana" data-hekle="depo">+ Malzeme ekle</button> <button class="kucuk tehlike" id="hrDepoSil">Bu boş depoyu kaldır</button></div>');
}
function dp3Bagla(stok, a, ciz) {
  if (!$("#dp3L")) return;
  const adlar = Object.keys(dp3Gr[dpHDepo] || {}).sort((x, y) => (x === "") - (y === "") || x.localeCompare(y, "tr", { numeric: true }));
  const satir = (x, yerli) => { const s = x.s, kapakli = /DOLAP/.test(dp3Yer(s.dolap_raf).dolap);
    return '<tr class="tikla" data-d3s="' + stok.indexOf(s) + '"><td>' + esc(s.ad) + "</td>" + (yerli ? '<td class="not">' + esc(s.dolap_raf || "Rafı yazılmamış") + "</td>" : "") +
      "<td>" + (kapakli && +s.stok > 0 ? '<select class="d3-sec" data-d3t="' + stok.indexOf(s) + '" aria-label="Kapak">' + DP3_KAPAK.map((k, n) => '<option value="' + n + '"' + (n === x.kapak ? " selected" : "") + ">" + (n ? n + " · " + k : "Kapağı seç…") + "</option>").join("") + "</select>" : "") + "</td>" +
      '<td style="font-weight:700;white-space:nowrap;color:' + (+s.stok <= 0 ? "#c0392b" : "#1e7b34") + '">' + (+s.stok ? dpSayi(s.stok) + " " + esc(s.birim || "") : "Bitti") + "</td></tr>"; };
  const tablo = (l, yerli) => '<table class="ptablo hr-tablo"><thead><tr><th>Malzeme</th>' + (yerli ? '<th style="width:230px">Depo / göz</th>' : "") + '<th style="width:150px">Kapak</th><th style="width:130px">Stok</th></tr></thead><tbody>' + l.map(x => satir(x, yerli)).join("") + "</tbody></table>";
  const liste = () => {
    const k = (dp3Gr[dpHDepo] || {})[dp3Dolap] || [], kapakli = /DOLAP/.test(dp3Dolap || "");
    $$(".d3-yer").forEach(y => {
      const d = adlar[+y.dataset.d3], sec = !a && d === dp3Dolap, bl = a ? dp3Gr[dpHDepo][d].filter(x => x.bul) : [];
      y.classList.toggle("sec", sec || !!bl.length); y.classList.toggle("soluk", !!a && !bl.length);
      $$(".d3-kapak", y).forEach(b => { const n = +b.dataset.d3k, ac = a ? bl.some(x => !x.kapak || x.kapak === n) : sec && (!dp3Kapak || dp3Kapak === n); b.classList.toggle("ac", ac); b.setAttribute("aria-expanded", ac); });
    });
    let h;
    if (a) { const l = [].concat(...Object.values(dp3Gr).map(d => [].concat(...Object.values(d)))).filter(x => x.bul); h = '<div class="hr-baslik">🔍 ' + (l.length ? l.length + " yerde bulundu" : "Bulunamadı") + "</div>" + (l.length ? '<div class="hr-liste d3-liste">' + tablo(l, true) + "</div>" : ""); }
    else {
      const ic = dp3Kapak ? k.filter(x => x.kapak === dp3Kapak) : k, belirsiz = dp3Kapak ? k.filter(x => !x.kapak) : [];
      h = '<div class="hr-baslik">🗄 ' + esc(dpHDepo || "Rafı yazılmamış") + (dp3Dolap && dp3Dolap !== "GENEL" ? " › " + esc(dp3Dolap) : "") + (dp3Kapak ? " › " + DP3_KAPAK[dp3Kapak] + " kapak" : "") + ' <span class="not">' + ic.length + " çeşit</span>" +
        '<span class="hr-cikti"><button class="kucuk ana" id="d3Ekle">+ Malzeme ekle</button><button class="kucuk" id="d3Yaz">🖨 ' + (dp3Kapak ? "Bu kapağın" : kapakli ? "Bu dolabın" : "Bu gözün") + ' listesi</button><button class="kucuk" data-d3c="">🖨 ' + esc(dpHDepo || "Depo") + ' listesi</button><button class="kucuk" data-d3c="x">📊 Excel</button></span></div>' +
        '<div class="hr-liste d3-liste">' + (ic.length ? tablo(ic) : '<div class="not" style="padding:12px">Bu kapağa yazılmış malzeme yok.</div>') +
        (belirsiz.length ? '<div class="d3-belirsiz">❔ Bu dolapta, kapağı belli olmayan ' + belirsiz.length + " çeşit — hangi kapaktaysa seç</div>" + tablo(belirsiz) : "") + "</div>";
    }
    $("#dp3L").innerHTML = h;
    $$("#dp3L [data-d3s]").forEach(r => r.onclick = e => { if (!e.target.closest("select")) dpKalemGecmis(stok[+r.dataset.d3s]); });
    $$("#dp3L [data-d3t]").forEach(t => t.onchange = async () => {
      const s = stok[+t.dataset.d3t]; t.disabled = true;
      try { await dp3Tasi(s, +t.value, stok); ciz(); } catch (e) { bildir("Kapak yazılamadı: " + e.message, true); ciz(); }
    });
    const ek = $("#d3Ekle"); if (ek) ek.onclick = () => dpMalzemeEkle([dpHDepo, dp3Dolap].filter(Boolean).join(" / ") + (dp3Kapak ? "-" + dp3Kapak : ""), stok);
    const yz = $("#d3Yaz"); if (yz) yz.onclick = () => dpListeCikti([dpHDepo || "RAFI YAZILMAMIŞ", dp3Dolap].filter(Boolean).join(" / ") + (dp3Kapak ? "-" + dp3Kapak : ""), k.filter(x => (!dp3Kapak || x.kapak === dp3Kapak) && +x.s.stok > 0).map(x => x.s), false);
    $$("#dp3L [data-d3c]").forEach(b => b.onclick = () => dpListeCikti(dpHDepo || "RAFI YAZILMAMIŞ", [].concat(...Object.values(dpHGr[dpHDepo] || {})).filter(s => +s.stok > 0), !!b.dataset.d3c));
  };
  const ac = (d, n) => {
    if (!/DOLAP/.test(d)) n = 0;
    dp3Dolap = d; dp3Kapak = n;
    if (a) { dpAra = ""; $("#dpAra").value = ""; ciz(); } else liste();
  };
  $$(".d3-yer").forEach(y => { const d = adlar[+y.dataset.d3];
    $$(".d3-kapak", y).forEach(b => b.onclick = () => ac(d, +b.dataset.d3k));
    $(".d3-ad", y).onclick = () => ac(d, 0); });
  liste();
}
async function dp3Tasi(s, kapak, stok) {
  const eski = s.dolap_raf, m = +s.stok, taban = dp3Yer(eski).kapak ? eski.trim().replace(/\s*[-/.]\s*[1-4]$/, "") : eski.trim(), yeni = kapak ? taban + "-" + kapak : taban;
  if (yeni === eski || !(m > 0)) return;
  const k = { tur: "DÜZELTME", ad: s.ad, urun_kodu: s.urun_kodu || null, birim: s.birim || null, tarih: bugun(), kisi: V.ayarlar.depoKisi || null, aciklama: "Kapak değişti: " + eski + " → " + yeni };
  await dpSorgu(sbClient().from("depo_hareket").insert([Object.assign({}, k, { miktar: -m, dolap_raf: eski }), Object.assign({}, k, { miktar: m, dolap_raf: yeni })]).select("id"));
  const var_ = stok.find(x => x !== s && dpUrunAnahtar(x) === dpUrunAnahtar(s) && x.dolap_raf === yeni);
  if (var_) { var_.stok = Math.round((+var_.stok + m) * 1000) / 1000; var_.son = bugun(); s.stok = 0; } else { s.dolap_raf = yeni; s.son = bugun(); }
  bildir(s.ad + " → " + yeni);
}
async function dpDolap() {
  const stok = await dpStokYerli();
  $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 8px"><input class="ara" id="dpAra" placeholder="Ara: malzeme, kod, raf… bulunan kapaklar açılır" value="' + esc(dpAra) + '"></div><div id="dp3K"></div></div>';
  const ciz = () => {
    const a = dpSade(dpAra.trim());
    $("#dp3K").innerHTML = dp3d(stok, a);
    dp3Bagla(stok, a, ciz);
    $$("#dp3K [data-hdepo]").forEach(b => b.onclick = () => { dpHDepo = b.dataset.hdepo; dpHGoz = null; dp3Dolap = null; dp3Kapak = 0; ciz(); });
    $$("#dp3K [data-hekle]").forEach(b => b.onclick = () => dpMalzemeEkle(dpHDepo, stok));
    const de = $("#hrDepoEkle"); if (de) de.onclick = async () => {
      const ad = trBuyuk((prompt("Yeni deponun adı (ör. TUZLA DEPO):") || "").trim()); if (!ad) return;
      if (!dp3Gr[ad] && !dpEkDepolar().includes(ad)) {
        V.ayarlar = Object.assign({}, V.ayarlar, { depoEk: dpEkDepolar().concat(ad) });
        if (!await kaydet("ayarlar")) return;
        bildir(ad + " eklendi.");
      }
      dpHDepo = ad; ciz();
    };
    const ds = $("#hrDepoSil"); if (ds) ds.onclick = async () => {
      V.ayarlar = Object.assign({}, V.ayarlar, { depoEk: dpEkDepolar().filter(d => d !== dpHDepo) });
      if (await kaydet("ayarlar")) { dpHDepo = null; ciz(); }
    };
  };
  $("#dpAra").oninput = e => { dpAra = e.target.value; ciz(); };
  ciz();
}
async function dpStok() {
  const stok = await dpStokYerli();
  $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 8px"><input class="ara" id="dpAra" placeholder="Ara: malzeme, kod, raf…" value="' + esc(dpAra) + '"><label class="not"><input type="checkbox" id="dpSifir"> Stoğu biteni de göster</label><span class="not" id="dpSay"></span>' +
    '<span class="sekmeler" style="margin:0"><button data-dpg="harita">🗺 Raf haritası</button><button data-dpg="liste">☰ Liste</button></span><button id="dpExcel" class="kucuk">📊 Excel</button></div>' +    '<div id="dpHaritaK"></div><div id="dpListeK" style="max-height:calc(100vh - 260px);overflow:auto"><table class="ptablo" style="width:100%"><thead><tr><th style="width:90px">Kod</th><th>Malzeme</th><th style="width:110px">Stok</th><th style="width:110px">Dolap / raf</th><th style="width:100px">Son hareket</th></tr></thead><tbody id="dpStokT"></tbody></table></div></div>';
  const ciz = () => {
    const a = dpSade(dpAra), sifir = $("#dpSifir").checked;
    const l = stok.filter(s => (sifir || +s.stok !== 0) && (!a || dpSade([s.ad, s.urun_kodu, s.dolap_raf].join(" ")).includes(a)));
    $("#dpSay").textContent = l.length + " kalem";
    $$("[data-dpg]").forEach(b => b.classList.toggle("secili", b.dataset.dpg === dpGorunum));
    $("#dpHaritaK").style.display = dpGorunum === "harita" ? "" : "none";
    $("#dpListeK").style.display = dpGorunum === "harita" ? "none" : "";
    $("#dpHaritaK").innerHTML = dpGorunum === "harita" ? dpHarita(l, !!a) : "";
    $$("#dpHaritaK [data-hdepo]").forEach(b => b.onclick = () => { dpHDepo = b.dataset.hdepo; dpHGoz = null; ciz(); });
    $$("#dpHaritaK [data-hgoz]").forEach(b => b.onclick = () => { dpHGoz = b.dataset.hgoz; ciz(); });
    $$("#dpHaritaK [data-hcikti]").forEach(b => b.onclick = () => {
      const t = b.dataset.hcikti, gr = dpHGr[dpHDepo] || {};
      const liste = t === "goz" ? (gr[dpHGoz] || []) : [].concat(...Object.values(gr));
      const baslik = (dpHDepo || "RAFI YAZILMAMIŞ") + (t === "goz" && dpHGoz ? " / " + dpHGoz : "");
      dpListeCikti(baslik, liste.filter(s => +s.stok > 0), t === "depo-x");
    });
    $$("#dpHaritaK [data-hekle]").forEach(b => b.onclick = () => dpMalzemeEkle(dpHDepo + (b.dataset.hekle === "goz" && dpHGoz ? " / " + dpHGoz : ""), stok));
    const de = $("#hrDepoEkle"); if (de) de.onclick = async () => {
      const ad = trBuyuk((prompt("Yeni deponun adı (ör. TUZLA DEPO):") || "").trim()); if (!ad) return;
      if (dpHGr[ad] || dpEkDepolar().includes(ad)) { dpHDepo = ad; ciz(); return; }
      V.ayarlar = Object.assign({}, V.ayarlar, { depoEk: dpEkDepolar().concat(ad) });
      if (await kaydet("ayarlar")) { dpHDepo = ad; dpHGoz = null; bildir(ad + " eklendi."); ciz(); }
    };
    const ds = $("#hrDepoSil"); if (ds) ds.onclick = async () => {
      V.ayarlar = Object.assign({}, V.ayarlar, { depoEk: dpEkDepolar().filter(d => d !== dpHDepo) });
      if (await kaydet("ayarlar")) { dpHDepo = null; ciz(); }
    };
    $$("#dpHaritaK [data-dpk]").forEach(r => r.onclick = () => dpKalemGecmis(stok.find(s => dpAnahtar(s) === r.dataset.dpk)));
    $("#dpStokT").innerHTML = l.map(s => '<tr class="tikla" data-dpk="' + esc(dpAnahtar(s)) + '"><td class="not">' + esc(s.urun_kodu) + "</td><td>" + esc(s.ad) + '</td><td style="font-weight:700;color:' + (+s.stok <= 0 ? "#c0392b" : "#1e7b34") + '">' + dpSayi(s.stok) + " " + esc(s.birim || "") +
      '</td><td class="not">' + esc(s.dolap_raf || "-") + '</td><td class="not">' + dpTarih(s.son) + "</td></tr>").join("") || '<tr><td colspan="5" class="not">Depoda kayıt yok. "Malzeme girişi" sekmesinden başla.</td></tr>';
    $$("#dpStokT [data-dpk]").forEach(r => r.onclick = () => dpKalemGecmis(stok.find(s => dpAnahtar(s) === r.dataset.dpk)));
  };
  $("#dpAra").oninput = e => { dpAra = e.target.value; ciz(); };
  $("#dpSifir").onchange = ciz;
  $$("[data-dpg]").forEach(b => b.onclick = () => { dpGorunum = b.dataset.dpg; try { localStorage.setItem("__tp_dpgor", dpGorunum); } catch (e) {} ciz(); });
  $("#dpExcel").onclick = async () => {
    const r = [[{ v: "DEPO STOK LİSTESİ - " + seflikAdi(), s: 1 }], [{ v: "Tarih: " + goster(bugun()) }], [],
      [{ v: "KOD", s: 2 }, { v: "MALZEME", s: 2 }, { v: "STOK", s: 2 }, { v: "BİRİM", s: 2 }, { v: "DOLAP / RAF", s: 2 }]]
      .concat(stok.filter(s => +s.stok !== 0).map(s => [{ v: s.urun_kodu, s: 3 }, { v: s.ad, s: 3 }, { v: +s.stok, s: 3, sayi: true }, { v: s.birim || "", s: 3 }, { v: s.dolap_raf || "", s: 3 }]));
    dpIndir(await xlsxBlob("Depo stok", r), "DEPO STOK " + goster(bugun()) + ".xlsx", "12-DEPO");
  };
  ciz();
}
async function dpKalemGecmis(s) {
  if (!s) return;
  let q = sbClient().from("depo_hareket").select("*").eq("ad", s.ad).order("created_at", { ascending: false }).limit(200);
  q = s.urun_kodu ? q.eq("urun_kodu", s.urun_kodu) : q.is("urun_kodu", null);
  const l = await dpSorgu(q);
  pencereAc("<h2>" + esc(s.ad) + '</h2><div class="not" style="margin-bottom:8px">' + (s.dolap_raf ? "📍 " + esc(s.dolap_raf) : "Yeri yazılmamış") + "</div>" +
    '<div class="dp-guncelle"><label>Stok miktarı</label><input type="number" min="0" step="any" id="dkYeni" value="' + esc(+s.stok) + '"> <b>' + esc(s.birim || "") + '</b> <button class="ana" id="dkGun">Güncelle</button>' +
    '<span class="not">Malzeme geldiyse yeni toplamı yaz (ör. 3 vardı, 20 geldi → 23).</span></div>' +
    '<h3 style="margin:12px 0 6px">Geçmiş</h3><div style="max-height:45vh;overflow:auto">' + dpHareketTablo(l, false) + "</div>" +
    '<div class="dp-asgari">⚠ Asgari stok (bu miktarın altına düşünce "Azalanlar"da görünür): <input type="number" min="0" step="any" id="dkMin" value="' + esc(dpMinOzel(s) == null ? "" : dpMinOzel(s)) + '" placeholder="' + (dpMin(s) == null ? "yok" : dpMin(s) + " genel") + '"> ' + esc(s.birim || "") + ' <button class="kucuk" id="dkMinK">Kaydet</button></div>' +
    '<div class="pencere-alt"><button id="dkKapat">Kapat</button>' + (+s.stok > 0 ? '<button class="ana" id="dkVer">📤 Bu malzemeyi ver</button>' : "") + "</div>");
  $("#dkKapat").onclick = pencereKapat;
  const v = $("#dkVer"); if (v) v.onclick = () => dpVerPencere([s]);
  $("#dkMinK").onclick = async () => { if (await dpMinKaydet(s, $("#dkMin").value)) bildir("Asgari stok kaydedildi."); };
  // Stok güncelle (2026-12-02, Fatih: "gelen malzemeyi depodan arasın, düzenleyip güncellesin"): artış GİRİŞ, azalış DÜZELTME olarak aynı yere yazılır
  $("#dkGun").onclick = async () => {
    const yeni = +$("#dkYeni").value, fark = Math.round((yeni - (+s.stok || 0)) * 1000) / 1000;
    if ($("#dkYeni").value === "" || yeni < 0) return bildir("Geçerli bir miktar yaz.", true);
    if (!fark) return bildir("Miktar aynı, değişiklik yok.");
    try {
      await dpSorgu(sbClient().from("depo_hareket").insert({ tur: fark > 0 ? "GİRİŞ" : "DÜZELTME", ad: s.ad, urun_kodu: s.urun_kodu || null, birim: s.birim || null, miktar: fark, tarih: bugun(),
        dolap_raf: s.dolap_raf || null, kisi: V.ayarlar.depoKisi || null, aciklama: "Stok güncellendi: " + dpSayi(s.stok) + " → " + dpSayi(yeni) }).select("id"));
      pencereKapat(); bildir(s.ad + ": " + dpSayi(s.stok) + " → " + dpSayi(yeni) + " " + (s.birim || "")); depoCiz();
    } catch (e) { bildir("Güncellenemedi: " + e.message, true); }
  };
}

/* ---------- elle hareket penceresi (giriş / devir / sarf / düzeltme) ---------- */
async function dpHareketPencere(tur, hazir) {
  let stok = [], ihale = [];
  try { stok = await dpStokYerli(); } catch (e) {}
  try { if (!ihaleStok.length) await ihaleStokYukle(); ihale = ihaleStok; } catch (e) {}
  const cikis = tur === "SARF ÇIKIŞ", duz = tur === "DÜZELTME";
  const secenek = cikis ? stok.filter(s => +s.stok > 0) : stok.concat(ihale.filter(i => !stok.some(s => s.urun_kodu === i.urun_kodu)).map(i => ({ urun_kodu: i.urun_kodu, ad: i.ad, birim: i.birim, stok: 0 })));
  const baslik = { "GİRİŞ": "📥 Elle depo girişi", "DEVİR": "📦 Mevcut stok girişi (sayım / devir)", "SARF ÇIKIŞ": "📤 Sarf / kullanım çıkışı", "DÜZELTME": "± Stok düzeltme" }[tur];
  pencereAc("<h2>" + baslik + '</h2><form id="dhf" class="form">' +
    '<div class="tam"><label>Malzeme ' + (cikis ? "(depoda olanlar)" : "(listeden seç ya da yeni yaz)") + '</label><input name="ad" list="dlDh" value="' + esc(hazir ? dpEtiket(hazir) : "") + '" autocomplete="off"></div>' +
    '<datalist id="dlDh">' + secenek.map(s => '<option value="' + esc(dpEtiket(s)) + '">' + esc((s.urun_kodu ? s.urun_kodu + " · " : "") + "stok " + dpSayi(s.stok)) + "</option>").join("") + "</datalist>" +
    '<div><label>' + (duz ? "Miktar (+ ekler, − düşer)" : "Miktar") + '</label><input name="miktar" type="number" step="any" value="' + (duz ? "" : "1") + '"></div><div><label>Birim</label><input name="birim" value="' + esc(hazir ? hazir.birim || "" : "") + '" placeholder="ADET"></div>' +
    '<div><label>Tarih</label><input name="tarih" type="date" value="' + bugun() + '"></div>' +
    (cikis ? '<div><label>Verildiği yer (tesis)</label><input name="tesis" list="dlOrtakTesis" placeholder="ör. FLORYA">' + ortakTesisDatalist() + "</div>" : '<div><label>Dolap / raf</label><input name="raf" value="' + esc(hazir ? hazir.dolap_raf || "" : "") + '"></div>') +
    '<div class="tam"><label>Açıklama</label><input name="aciklama" placeholder="' + (cikis ? "ör. Haliç mutfak dolabı onarımı" : duz ? "ör. sayımda eksik çıktı" : "ör. firma irsaliye no") + '"></div>' +
    '<div class="tam"><label>İşlemi yapan</label><input name="kisi" value="' + esc(V.ayarlar.depoKisi || "") + '"></div><div class="tam not" id="dhBilgi"></div></form>' +
    '<div class="pencere-alt"><button id="dhIptal">Vazgeç</button><button class="ana" id="dhKaydet">Kaydet</button></div>');
  const f = $("#dhf");
  const bul = () => { const v = f.ad.value.trim(); return secenek.find(s => dpEtiket(s) === v) || (cikis ? null : secenek.find(s => s.ad === v)); };
  const bilgi = () => { const s = bul(); $("#dhBilgi").textContent = s ? "Depoda: " + dpSayi(s.stok) + " " + (s.birim || "") + (s.dolap_raf ? " · yer " + s.dolap_raf : "") + (s.urun_kodu ? " · ihale kodu " + s.urun_kodu : "") : (f.ad.value.trim() ? (cikis ? "Listeden seç (malzeme ve yeri birlikte)." : "Yeni malzeme (ihale dışı) olarak kaydedilir.") : ""); if (s && !f.birim.value) f.birim.value = s.birim || ""; if (s && f.raf && !f.raf.value && s.dolap_raf) f.raf.value = s.dolap_raf; };
  f.ad.oninput = bilgi; bilgi();
  $("#dhIptal").onclick = pencereKapat;
  $("#dhKaydet").onclick = async () => {
    const s = bul(), ad = s ? s.ad : f.ad.value.trim().replace(/\s+@ .*$/, ""); let m = +f.miktar.value;
    if (!ad || !m) { bildir("Malzeme ve miktarı yaz.", true); return; }
    if (!duz && m < 0) { bildir("Miktar pozitif olmalı.", true); return; }
    if (cikis) { if (!s) { bildir("Çıkış sadece depoda olan malzemeden yapılır.", true); return; } if (m > +s.stok) { bildir("Depoda " + dpSayi(s.stok) + " var, daha fazlası çıkamaz.", true); return; } m = -m; }
    if (duz && s && +s.stok + m < 0) { bildir("Düzeltme stoğu eksiye düşürür.", true); return; }
    const k = { tur, ad: s ? s.ad : ad, urun_kodu: s && s.urun_kodu ? s.urun_kodu : null, birim: f.birim.value.trim() || (s && s.birim) || null, miktar: m, tarih: f.tarih.value || bugun(),
      tesis: cikis ? f.tesis.value.trim() || null : null, dolap_raf: cikis ? s.dolap_raf || null : f.raf ? f.raf.value.trim() || null : null, aciklama: f.aciklama.value.trim() || null, kisi: f.kisi.value.trim() || null };
    try {
      await dpSorgu(sbClient().from("depo_hareket").insert(k).select("id"));
      if (k.kisi && V.ayarlar.depoKisi !== k.kisi) { V.ayarlar = Object.assign({}, V.ayarlar, { depoKisi: k.kisi }); try { await kaydet("ayarlar"); } catch (e) {} }
      pencereKapat(); bildir(dpTurAd(tur) + " kaydedildi: " + k.ad + " " + dpSayi(m)); depoCiz();
    } catch (e) { bildir("Kaydedilemedi: " + e.message, true); }
  };
}

/* ---------- malzeme girişi: talepten gelen + elle + devir ---------- */
async function dpGiris() {
  const sb = sbClient(), ben = seflikAdi();
  const [talepler, girisler] = await Promise.all([
    dpSorgu(sb.from("talep").select("*").eq("seflik", ben).order("created_at", { ascending: false }).limit(100)),
    dpSorgu(sb.from("depo_hareket").select("talep_id,urun_kodu,miktar").eq("tur", "GİRİŞ").not("talep_id", "is", null))
  ]);
  const gelen = {}; girisler.forEach(g => { const k = g.talep_id + "|" + g.urun_kodu; gelen[k] = (gelen[k] || 0) + +g.miktar; });
  const satirlar = [];
  talepler.forEach(t => (t.kalemler || []).forEach(k => { const gl = gelen[t.id + "|" + k.urun_kodu] || 0; satirlar.push({ t, k, gelen: gl, kalan: +k.miktar - gl }); }));
  const bek = satirlar.filter(x => x.kalan > 0);
  $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 8px"><h2 style="margin:0;flex:1">📥 Talep ettiğin malzemeler — gelince depoya al</h2><button class="kucuk" id="dgElle">+ Elle giriş</button> <button class="kucuk" id="dgDevir">+ Mevcut stok girişi</button> <button class="kucuk" id="dgToplu">📂 Toplu mevcut stok (CSV)</button> <button class="kucuk" id="dgTopluKontrol">🔎 Yüklenen dosyalar</button><input type="file" id="dgTopluDosya" accept=".csv,.txt" hidden></div>' +
    '<div class="not" style="margin-bottom:8px">İhale/Talep sayfasında açtığın talepler burada. Malzeme gelince <b>Depoya al</b>; eksik geldiyse gelen miktarı yaz, kalanı beklemede kalır. Hiç gelmeyecekse <b>Gelmeyecek</b> → kalan miktar ihaleye geri döner.</div>' +
    (bek.length ? '<div style="max-height:60vh;overflow:auto"><table class="ptablo" style="width:100%"><thead><tr><th style="width:80px">Talep</th><th style="width:90px">Tarih</th><th>Malzeme</th><th style="width:90px">İstenen</th><th style="width:80px">Gelen</th><th style="width:80px">Bekleyen</th><th style="width:200px"></th></tr></thead><tbody>' +
      bek.map((x, i) => "<tr><td>No " + x.t.id + "</td><td>" + dpTarih(x.t.tarih || x.t.created_at) + "</td><td>" + esc(x.k.ad) + ' <span class="not">(' + esc(x.k.urun_kodu) + ")" + (x.k.tesis ? " · " + esc(x.k.tesis) : "") + "</span></td><td>" + dpSayi(x.k.miktar) + " " + esc(x.k.birim || "") +
        "</td><td>" + dpSayi(x.gelen) + '</td><td style="font-weight:700;color:#b26a00">' + dpSayi(x.kalan) + '</td><td class="sag"><button class="kucuk ana" data-dga="' + i + '">Depoya al</button> <button class="kucuk tehlike" data-dgy="' + i + '">Gelmeyecek</button></td></tr>').join("") + "</tbody></table></div>"
      : '<div class="not">Bekleyen talep malzemesi yok.</div>') + "</div>";
  $("#dgElle").onclick = () => dpHareketPencere("GİRİŞ");
  $("#dgDevir").onclick = () => dpHareketPencere("DEVİR");
  $("#dgToplu").onclick = () => $("#dgTopluDosya").click();
  $("#dgTopluDosya").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) dpTopluStok(f); };
  $("#dgTopluKontrol").onclick = () => dpTopluKontrol().catch(e => bildir("Okunamadı: " + e.message, true));
  $$("#dpGovde [data-dga]").forEach(b => b.onclick = () => dpTalepDepoyaAl(bek[+b.dataset.dga]));
  $$("#dpGovde [data-dgy]").forEach(b => b.onclick = () => dpTalepGelmeyecek(bek[+b.dataset.dgy]));
}
/* Toplu mevcut stok (2026-12-01, Atölye depo Excel'leri): CSV başlığı AD;BİRİM;MİKTAR;DOLAP/RAF;AÇIKLAMA (; ya da , ile).
   Her satır MEVCUT STOK (DEVİR) hareketi olarak giriş yapılan şefliğe yazılır. Aynı dosya iki kez yüklenmesin diye dosya adı açıklamada saklanır. */
function dpCsvOku(t) {
  t = t.replace(/^﻿/, "");
  const ayr = (t.split(/\r?\n/)[0].match(/;/g) || []).length >= (t.split(/\r?\n/)[0].match(/,/g) || []).length ? ";" : ",";
  const satirlar = []; let s = [], h = "", tirnak = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (tirnak) { if (c === '"') { if (t[i + 1] === '"') { h += '"'; i++; } else tirnak = false; } else h += c; }
    else if (c === '"') tirnak = true;
    else if (c === ayr) { s.push(h); h = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; s.push(h); h = ""; if (s.some(x => x.trim())) satirlar.push(s); s = []; }
    else h += c;
  }
  s.push(h); if (s.some(x => x.trim())) satirlar.push(s);
  return satirlar;
}
async function dpTopluStok(dosya) {
  try {
    const sat = dpCsvOku(await dosya.text());
    const bas = sat.shift().map(x => trKucuk(x.trim()));
    const sut = ad => bas.findIndex(b => b.startsWith(ad));
    const iAd = sut("ad"), iB = sut("bir"), iM = sut("mik"), iR = sut("dol"), iA = sut("aç");
    if (iAd < 0 || iM < 0) throw new Error("CSV başlığında AD ve MİKTAR sütunu olmalı.");
    const etiket = "Toplu yükleme: " + dosya.name;
    const kayit = sat.map(r => ({ tur: "DEVİR", ad: (r[iAd] || "").trim(), birim: iB >= 0 ? (r[iB] || "").trim() || null : null, miktar: +String(r[iM] || "").replace(",", "."),
      dolap_raf: iR >= 0 ? (r[iR] || "").trim() || null : null, aciklama: [iA >= 0 ? (r[iA] || "").trim() : "", etiket].filter(Boolean).join(" · "), tarih: bugun() }))
      .filter(k => k.ad && k.miktar > 0);
    if (!kayit.length) throw new Error("Yüklenecek satır bulunamadı.");
    const once = await sbClient().from("depo_hareket").select("id", { count: "exact", head: true }).like("aciklama", "%" + etiket);
    if (once.error) throw new Error(once.error.message);
    if (once.count) { if (!confirm("Bu dosya (" + dosya.name + ") daha önce yüklenmiş görünüyor (" + once.count + " satır). Yine de tekrar yüklensin mi? Stok iki kat olur.")) return; }
    const raflar = new Set(kayit.map(k => k.dolap_raf)).size;
    if (!confirm(seflikAdi() + " deposuna MEVCUT STOK olarak yüklenecek:\n\n• " + kayit.length + " satır\n• " + raflar + " farklı dolap/raf\n\nDevam?")) return;
    let n = 0;
    for (let i = 0; i < kayit.length; i += 400) {
      await dpSorgu(sbClient().from("depo_hareket").insert(kayit.slice(i, i + 400)).select("id"));
      n += Math.min(400, kayit.length - i); bildir("Yükleniyor… " + n + " / " + kayit.length);
    }
    bildir(n + " satır mevcut stok olarak yüklendi."); depoCiz();
  } catch (e) { bildir("Toplu yükleme olmadı: " + e.message, true); }
}
/* Yüklenen dosyalar (2026-12-02, Fatih: iki kez yüklenmiş mi?): her dosyanın kaç kez yüklendiği (aralarında 5 dk'dan fazla olan
   kayıt grupları ayrı yükleme sayılır) ve satır sayısı; istenen yükleme komple silinebilir (KALICI). */
async function dpTopluKontrol() {
  const sb = sbClient(), l = []; let bas = 0;
  while (true) {
    const d = await dpSorgu(sb.from("depo_hareket").select("id,aciklama,created_at").like("aciklama", "%Toplu yükleme: %").order("id", { ascending: true }).range(bas, bas + 999));
    l.push(...d); if (d.length < 1000) break; bas += 1000;
  }
  const dosyalar = {};
  for (const x of l) {
    const ad = String(x.aciklama).split("Toplu yükleme: ").pop(), t = Date.parse(x.created_at) || 0;
    const y = dosyalar[ad] = dosyalar[ad] || [];
    const son = y[y.length - 1];
    if (son && t - son.bitis < 5 * 60000) { son.ids.push(x.id); son.bitis = t; } else y.push({ ids: [x.id], bas: x.created_at, bitis: t });
  }
  const adlar = Object.keys(dosyalar);
  pencereAc('<h2>🔎 Yüklenen dosyalar</h2><div class="not" style="margin-bottom:8px">Aynı dosya <b>2 kez</b> görünüyorsa fazla olanı sil. Silme <b>kalıcıdır</b>.</div>' +
    (adlar.length ? '<table class="tablo"><thead><tr><th>Dosya</th><th>Yükleme zamanı</th><th>Satır</th><th></th></tr></thead><tbody>' +
      adlar.map(ad => dosyalar[ad].map((y, i) => "<tr><td>" + esc(ad) + (dosyalar[ad].length > 1 ? ' <span class="eksi">(' + (i + 1) + ". yükleme)</span>" : "") + "</td><td>" + esc(new Date(y.bas).toLocaleString("tr-TR")) +
        "</td><td><b>" + y.ids.length + '</b></td><td><button class="kucuk tehlike" data-tks="' + esc(ad) + "|" + i + '">🗑 Bu yüklemeyi sil</button></td></tr>').join("")).join("") + "</tbody></table>"
      : '<div class="kutu bos">Toplu yüklenmiş dosya yok.</div>') +
    '<div class="pencere-alt"><button id="tkKapat">Kapat</button></div>');
  $("#tkKapat").onclick = pencereKapat;
  $$("[data-tks]").forEach(b => b.onclick = async () => {
    const [ad, i] = [b.dataset.tks.slice(0, b.dataset.tks.lastIndexOf("|")), +b.dataset.tks.split("|").pop()], y = dosyalar[ad][i];
    if (!confirm(ad + " — " + new Date(y.bas).toLocaleString("tr-TR") + " yüklemesinin " + y.ids.length + " satırı KALICI silinsin mi?\nStoktan bu kadar kayıt düşer, geri alınamaz.")) return;
    try {
      for (let k = 0; k < y.ids.length; k += 200) { await dpSorgu(sb.from("depo_hareket").delete().in("id", y.ids.slice(k, k + 200)).select("id")); bildir("Siliniyor… " + Math.min(k + 200, y.ids.length) + " / " + y.ids.length); }
      bildir(y.ids.length + " satır silindi."); pencereKapat(); depoCiz();
    } catch (e) { bildir("Silinemedi: " + e.message, true); }
  });
}
function dpTalepDepoyaAl(x) {
  pencereAc("<h2>Depoya al</h2><div class=\"not\" style=\"margin-bottom:8px\">Talep No " + x.t.id + ": <b>" + esc(x.k.ad) + "</b> — bekleyen " + dpSayi(x.kalan) + " " + esc(x.k.birim || "") + "</div>" +
    '<form id="dyf" class="form"><div><label>Gelen miktar</label><input name="m" type="number" step="any" min="0" value="' + x.kalan + '"></div><div><label>Tarih</label><input name="tarih" type="date" value="' + bugun() + '"></div>' +
    '<div><label>Dolap / raf</label><input name="raf"></div><div><label>Teslim alan</label><input name="kisi" value="' + esc(V.ayarlar.depoKisi || "") + '"></div>' +
    '<div class="tam"><label>Açıklama</label><input name="ack" placeholder="ör. irsaliye no"></div></form><div class="pencere-alt"><button id="dyIptal">Vazgeç</button><button class="ana" id="dyTamam">Depoya al</button></div>');
  $("#dyIptal").onclick = pencereKapat;
  $("#dyTamam").onclick = async () => {
    const f = $("#dyf"), m = +f.m.value;
    if (!(m > 0)) { bildir("Gelen miktarı yaz.", true); return; }
    if (m > x.kalan && !confirm("Bekleyenden fazla (" + dpSayi(m) + " > " + dpSayi(x.kalan) + ") geldi. Yine de depoya alınsın mı?")) return;
    try {
      await dpSorgu(sbClient().from("depo_hareket").insert({ tur: "GİRİŞ", talep_id: x.t.id, urun_kodu: x.k.urun_kodu, ad: x.k.ad, birim: x.k.birim || null, miktar: m, tarih: f.tarih.value || bugun(),
        dolap_raf: f.raf.value.trim() || null, kisi: f.kisi.value.trim() || null, aciklama: (f.ack.value.trim() ? f.ack.value.trim() + " · " : "") + "Talep No " + x.t.id + " ile geldi" }).select("id"));
      pencereKapat(); bildir(dpSayi(m) + " " + (x.k.birim || "") + " depoya alındı." + (m < x.kalan ? " Kalan " + dpSayi(x.kalan - m) + " beklemede." : "")); depoCiz();
    } catch (e) { bildir("Kaydedilemedi: " + e.message, true); }
  };
}
async function dpTalepGelmeyecek(x) {
  if (!confirm(x.k.ad + "\n\nBekleyen " + dpSayi(x.kalan) + " " + (x.k.birim || "") + " gelmeyecek olarak işaretlensin mi?\nTalep miktarı gelen miktara (" + dpSayi(x.gelen) + ") indirilir, fark ortak ihale stoğuna GERİ döner.")) return;
  const yeni = (x.t.kalemler || []).map(k => k.urun_kodu === x.k.urun_kodu ? Object.assign({}, k, { miktar: x.gelen }) : k).filter(k => +k.miktar > 0);
  try {
    const sb = sbClient();
    const { error } = yeni.length ? await sb.rpc("talep_guncelle", { p_id: x.t.id, p_kalemler: yeni }) : await sb.rpc("talep_sil", { p_id: x.t.id });
    if (error) throw new Error(error.message);
    bildir("Kalan miktar ihaleye iade edildi."); depoCiz();
  } catch (e) { bildir("Yapılamadı: " + e.message, true); }
}

/* ---------- çıkış ---------- */
async function dpCikis() {
  const l = await dpSorgu(sbClient().from("depo_hareket").select("*").in("tur", ["SARF ÇIKIŞ", "İMALATA ÇIKIŞ", "TRANSFER ÇIKIŞ"]).order("created_at", { ascending: false }).limit(150));
  // çıkış fişleri (Malzeme ver ile yapılanlar; açıklamada "FİŞ Ç-…" etiketi)
  const fisler = []; const fm = {};
  l.forEach(x => { const m = /FİŞ (Ç-\d{8}-\d{4,6})/.exec(x.aciklama || ""); if (!m) return; let f = fm[m[1]]; if (!f) { f = fm[m[1]] = { no: m[1], tarih: x.tarih, yer: x.tesis, alan: (/Teslim alan: ([^·]+)/.exec(x.aciklama) || [])[1] || "", kalem: [] }; fisler.push(f); } f.kalem.push(x); });
  $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 8px"><h2 style="margin:0;flex:1">📤 Depodan çıkanlar</h2><button id="dcYeni">+ Tek kalem sarf çıkışı</button><button class="ana" id="dcVer">📤 Malzeme ver</button></div>' +
    '<div class="not" style="margin-bottom:8px">Bir yere malzeme verirken <b>📤 Malzeme ver</b>: birden çok malzemeyi seç, nereye/kime verildiğini yaz, kaydedince teslim tutanağı çıkar. İmalatta kullanılanlar ve transferle gidenler burada kendiliğinden görünür.</div>' +
    (fisler.length ? '<h3 style="margin:6px 0">Son teslim tutanakları</h3><table class="ptablo" style="width:100%;margin-bottom:14px"><thead><tr><th style="width:150px">Fiş</th><th style="width:90px">Tarih</th><th>Verilen yer</th><th>Teslim alan</th><th style="width:70px">Kalem</th><th style="width:110px"></th></tr></thead><tbody>' +
      fisler.slice(0, 15).map(f => "<tr><td>" + esc(f.no) + "</td><td>" + dpTarih(f.tarih) + "</td><td>" + esc(f.yer || "") + "</td><td>" + esc(f.alan.trim()) + "</td><td>" + f.kalem.length + '</td><td class="sag"><button class="kucuk" data-dcf="' + esc(f.no) + '">🖨 Tutanak</button></td></tr>').join("") + "</tbody></table>" : "") +
    '<h3 style="margin:6px 0">Tüm çıkışlar</h3>' + dpHareketTablo(l, false) + "</div>";
  $("#dcYeni").onclick = () => dpHareketPencere("SARF ÇIKIŞ");
  $("#dcVer").onclick = () => dpVerPencere([]);
  $$("[data-dcf]").forEach(b => b.onclick = () => { const f = fm[b.dataset.dcf];
    dpTutanakYazdir({ no: f.no, tarih: f.tarih, yer: f.yer, alan: f.alan.trim(), veren: f.kalem[0].kisi || "", aciklama: "", kalemler: f.kalem.map(x => ({ ad: x.ad, miktar: -x.miktar, birim: x.birim })) }); });
}

/* ---------- MALZEME VER: çoklu çıkış + teslim tutanağı (2026-12-02, Fatih) ---------- */
async function dpVerPencere(hazir) {
  let stok = [];
  try { stok = (await dpStokYerli()).filter(s => +s.stok > 0); } catch (e) { bildir("Stok okunamadı: " + e.message, true); return; }
  const sepet = [];
  (hazir || []).forEach(h => { const s = stok.find(x => dpAnahtar(x) === dpAnahtar(h)); if (s) sepet.push({ s, m: 1 }); });
  pencereAc('<h2>📤 Malzeme ver</h2><div class="form">' +
    '<div><label>Tarih</label><input id="dvT" type="date" value="' + bugun() + '"></div>' +
    '<div><label>Verilen yer (tesis / birim)</label><input id="dvY" list="dlOrtakTesis" placeholder="ör. HALİÇ SOSYAL TESİSİ">' + ortakTesisDatalist() + "</div>" +
    '<div><label>Teslim alan (ad soyad, telefon)</label><input id="dvA"></div>' +
    '<div><label>Teslim eden</label><input id="dvE" value="' + esc(V.ayarlar.depoKisi || "") + '"></div>' +
    '<div class="tam"><label>Açıklama</label><input id="dvC" placeholder="ör. mutfak dolabı onarımında kullanılacak"></div></div>' +
    '<h3 style="margin:14px 0 6px">Verilecek malzemeler</h3><div id="dvSepet"></div>' +
    '<div class="dv-ara"><input id="dvAra" placeholder="🔍 Malzeme ara ve ekle (ör. ampul, vida, silikon)…" autocomplete="off"><div id="dvSonuc"></div></div>' +
    '<div class="pencere-alt"><button id="dvIptal">Vazgeç</button><button class="ana" id="dvKaydet">Kaydet ve tutanak yazdır</button></div>');
  $("#pencereKutu").classList.add("pk-genis");
  const sepetCiz = () => {
    $("#dvSepet").innerHTML = sepet.length ? '<table class="ptablo" style="width:100%"><thead><tr><th>Malzeme</th><th style="width:220px">Yer</th><th style="width:90px">Depoda</th><th style="width:120px">Verilen</th><th style="width:40px"></th></tr></thead><tbody>' +
      sepet.map((x, i) => "<tr><td>" + esc(x.s.ad) + '</td><td class="not">' + esc(x.s.dolap_raf || "—") + "</td><td>" + dpSayi(x.s.stok) + " " + esc(x.s.birim || "") +
        '</td><td><input type="number" min="0" step="any" data-dvm="' + i + '" value="' + x.m + '" style="width:90px"></td><td><button class="kucuk tehlike" data-dvx="' + i + '">✕</button></td></tr>').join("") + "</tbody></table>"
      : '<div class="not" style="padding:8px 0">Henüz malzeme eklenmedi. Aşağıdan ara ve tıkla.</div>';
    $$("[data-dvm]").forEach(inp => inp.oninput = () => { sepet[+inp.dataset.dvm].m = +inp.value || 0; });
    $$("[data-dvx]").forEach(b => b.onclick = () => { sepet.splice(+b.dataset.dvx, 1); sepetCiz(); });
  };
  const ara = () => {
    const a = dpSade($("#dvAra").value.trim());
    if (a.length < 2) { $("#dvSonuc").innerHTML = ""; return; }
    const l = stok.filter(s => dpSade(s.ad + " " + (s.dolap_raf || "") + " " + (s.urun_kodu || "")).includes(a)).slice(0, 40);
    $("#dvSonuc").innerHTML = l.length ? l.map(s => '<div class="dv-sonuc" data-dvs="' + esc(dpAnahtar(s)) + '"><span>' + esc(s.ad) + '</span><span class="not">' + esc(s.dolap_raf || "") + "</span><b>" + dpSayi(s.stok) + " " + esc(s.birim || "") + "</b></div>").join("") : '<div class="not">Depoda bulunamadı.</div>';
    $$("[data-dvs]").forEach(d => d.onclick = () => {
      const s = stok.find(x => dpAnahtar(x) === d.dataset.dvs); if (!s) return;
      const var_ = sepet.find(x => x.s === s); if (var_) var_.m += 1; else sepet.push({ s, m: 1 });
      $("#dvAra").value = ""; $("#dvSonuc").innerHTML = ""; sepetCiz(); $("#dvAra").focus();
    });
  };
  $("#dvAra").oninput = ara;
  sepetCiz();
  $("#dvIptal").onclick = pencereKapat;
  $("#dvKaydet").onclick = async () => {
    const yer = trBuyuk($("#dvY").value.trim()), alan = $("#dvA").value.trim(), veren = $("#dvE").value.trim(), ack = $("#dvC").value.trim(), tarih = $("#dvT").value || bugun();
    const k = sepet.filter(x => x.m > 0);
    if (!k.length) return bildir("En az bir malzeme ekle.", true);
    if (!yer) return bildir("Malzemenin verildiği yeri yaz.", true);
    const fazla = k.find(x => x.m > +x.s.stok); if (fazla) return bildir(fazla.s.ad + ": depoda " + dpSayi(fazla.s.stok) + " var, daha fazlası verilemez.", true);
    const z = new Date(), no = "Ç-" + tarih.replace(/-/g, "") + "-" + iki(z.getHours()) + iki(z.getMinutes()) + iki(z.getSeconds());
    const etiket = ["FİŞ " + no, alan ? "Teslim alan: " + alan : "", ack].filter(Boolean).join(" · ");
    const satir = k.map(x => ({ tur: "SARF ÇIKIŞ", ad: x.s.ad, urun_kodu: x.s.urun_kodu || null, birim: x.s.birim || null, miktar: -x.m, tarih, tesis: yer, dolap_raf: x.s.dolap_raf || null, aciklama: etiket, kisi: veren || null }));
    try {
      await dpSorgu(sbClient().from("depo_hareket").insert(satir).select("id"));
      if (veren && V.ayarlar.depoKisi !== veren) { V.ayarlar = Object.assign({}, V.ayarlar, { depoKisi: veren }); try { await kaydet("ayarlar"); } catch (e) {} }
      pencereKapat(); bildir(k.length + " kalem verildi, stoktan düşüldü."); depoCiz();
      dpTutanakYazdir({ no, tarih, yer, alan, veren, aciklama: ack, kalemler: k.map(x => ({ ad: x.s.ad, miktar: x.m, birim: x.s.birim })) });
    } catch (e) { bildir("Kaydedilemedi: " + e.message, true); }
  };
}
/* Depoya malzeme ekle (2026-12-02, Fatih: "malzeme girişini komple kaldıralım; o depoya yeni malzeme eklenir").
   Yer = açık depo/göz (değiştirilebilir). Aynı yerde aynı adlı malzeme varsa stoğuna eklenir. */
function dpMalzemeEkle(yer, stok) {
  const gozler = [...new Set((stok || []).map(s => s.dolap_raf).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr", { numeric: true }));
  const adlar = [...new Set((stok || []).map(s => s.ad))].sort((a, b) => a.localeCompare(b, "tr"));
  pencereAc('<h2>+ Malzeme ekle</h2><div class="form">' +
    '<div class="tam"><label>Malzeme adı</label><input id="meAd" list="dlMeAd" autocomplete="off" placeholder="ör. SİLİKON ŞEFFAF"></div>' +
    '<datalist id="dlMeAd">' + adlar.map(a => '<option value="' + esc(a) + '">').join("") + "</datalist>" +
    '<div><label>Miktar</label><input id="meM" type="number" min="0" step="any" value="1"></div><div><label>Birim</label><input id="meB" value="ADET"></div>' +
    '<div class="tam"><label>Yeri (depo / göz)</label><input id="meY" list="dlMeY" value="' + esc(yer || "") + '"></div>' +
    '<datalist id="dlMeY">' + gozler.map(g => '<option value="' + esc(g) + '">').join("") + "</datalist>" +
    '<div class="tam not" id="meBilgi"></div></div><div class="pencere-alt"><button id="meIptal">Vazgeç</button><button class="ana" id="meKaydet">Ekle</button></div>');
  const bul = () => (stok || []).find(s => dpSade(s.ad) === dpSade($("#meAd").value.trim()) && dpSade(s.dolap_raf || "") === dpSade($("#meY").value.trim()));
  const bilgi = () => { const s = bul(); $("#meBilgi").textContent = s ? "Bu yerde zaten var: " + dpSayi(s.stok) + " " + (s.birim || "") + " — miktar üstüne eklenir." : ""; if (s) $("#meB").value = s.birim || $("#meB").value; };
  $("#meAd").oninput = bilgi; $("#meY").oninput = bilgi;
  $("#meIptal").onclick = pencereKapat;
  $("#meKaydet").onclick = async () => {
    const s = bul(), ad = s ? s.ad : trBuyuk($("#meAd").value.trim()), m = +$("#meM").value, yerY = s ? s.dolap_raf : trBuyuk($("#meY").value.trim());
    if (!ad || !(m > 0)) return bildir("Malzeme adı ve miktarı yaz.", true);
    try {
      await dpSorgu(sbClient().from("depo_hareket").insert({ tur: "GİRİŞ", ad, urun_kodu: s && s.urun_kodu ? s.urun_kodu : null, birim: trBuyuk($("#meB").value.trim()) || null, miktar: m, tarih: bugun(),
        dolap_raf: yerY || null, kisi: V.ayarlar.depoKisi || null, aciklama: s ? "Stoğa eklendi" : "Yeni malzeme eklendi" }).select("id"));
      pencereKapat(); bildir(ad + " +" + dpSayi(m) + (yerY ? " → " + yerY : "")); depoCiz();
    } catch (e) { bildir("Eklenemedi: " + e.message, true); }
  };
}
/* Depo / göz / az kalan listesi çıktısı (2026-12-02, Fatih: "her başlığa özel çıktı, toplu stok olmasın").
   liste: yer yer stok satırları; göze göre gruplanır. excel=true ise xlsx indirir (12-DEPO'ya da yazar), değilse A4 yazdırır. */
async function dpListeCikti(baslik, liste, excel, altBaslik) {
  if (!liste.length) return bildir("Listede malzeme yok.", true);
  const goz = s => dpRafBol(s.dolap_raf)[1] || "—";
  const l = liste.slice().sort((a, b) => goz(a).localeCompare(goz(b), "tr", { numeric: true }) || a.ad.localeCompare(b.ad, "tr", { numeric: true }));
  const ad = dosyaAdi(baslik + " " + goster(bugun()));
  if (excel) {
    const r = [[{ v: baslik + " - " + seflikAdi(), s: 1 }], [{ v: (altBaslik ? altBaslik + " · " : "") + "Tarih: " + goster(bugun()) + " · " + l.length + " kalem" }], [],
      [{ v: "SIRA", s: 2 }, { v: "DEPO / GÖZ", s: 2 }, { v: "MALZEME", s: 2 }, { v: "STOK", s: 2 }, { v: "BİRİM", s: 2 }]]
      .concat(l.map((s, i) => [{ v: i + 1, s: 3, sayi: true }, { v: s.dolap_raf || "", s: 3 }, { v: s.ad, s: 3 }, { v: +s.stok, s: 3, sayi: true }, { v: s.birim || "", s: 3 }]));
    return dpIndir(await xlsxBlob("Liste", r), ad + ".xlsx", "12-DEPO");
  }
  const td = "border:1px solid #999;padding:3px 6px;font-size:9pt";
  let onceki = null;
  const govde = '<div style="font-size:14pt;font-weight:bold;color:#1F4E78">' + esc(baslik) + "</div>" +
    '<div style="font-size:9pt;color:#555;margin:2px 0 8px">' + esc(seflikAdi()) + (altBaslik ? " · " + esc(altBaslik) : "") + " · " + goster(bugun()) + " · " + l.length + " kalem</div>" +
    '<table style="border-collapse:collapse;width:100%"><thead><tr><th style="' + td + ';width:6%">Sıra</th><th style="' + td + '">Malzeme</th><th style="' + td + ';width:16%">Stok</th><th style="' + td + ';width:14%">Sayım</th></tr></thead><tbody>' +
    l.map((s, i) => { const g = s.dolap_raf || "Yeri yazılmamış", ust = g !== onceki ? '<tr><td colspan="4" style="' + td + ';background:#e8eef5;font-weight:bold">' + esc(g) + "</td></tr>" : ""; onceki = g;
      return ust + '<tr><td style="' + td + ';text-align:center">' + (i + 1) + '</td><td style="' + td + '">' + esc(s.ad) + '</td><td style="' + td + ';font-weight:bold">' + dpSayi(s.stok) + " " + esc(s.birim || "") + '</td><td style="' + td + '"></td></tr>'; }).join("") +
    "</tbody></table>";
  tgYazdir(ad, govde, true);
}
// Atölye'nin "MALZEME TESLİM TUTANAĞI.xlsx" düzeni
function dpTutanakYazdir(f) {
  const td = "border:1px solid #000;padding:6px 8px;font-size:10.5pt";
  const satirSay = Math.max(10, f.kalemler.length);
  const govde = '<div style="text-align:center;font-weight:bold;font-size:12pt;line-height:1.5;margin-top:4mm">İSTANBUL BÜYÜKŞEHİR BELEDİYESİ BAŞKANLIĞI<br>DESTEK HİZMETLERİ DAİRE BAŞKANLIĞI<br>İŞLETMELER MÜDÜRLÜĞÜ</div>' +
    '<div style="text-align:center;font-weight:bold;font-size:13pt;margin:5mm 0 2mm">MALZEME TESLİM TUTANAĞI</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:10.5pt;margin-bottom:3mm"><span>Fiş: ' + esc(f.no || "") + "</span><b>TARİH: " + goster(f.tarih) + "</b></div>" +
    '<table style="border-collapse:collapse;width:100%"><thead><tr><th style="' + td + ';width:7%">NO</th><th style="' + td + '">ÜRÜN ADI</th><th style="' + td + ';width:15%">ADET / BİRİM</th><th style="' + td + ';width:19%">GÖNDEREN</th><th style="' + td + ';width:19%">ALICI</th></tr></thead><tbody>' +
    Array.from({ length: satirSay }, (_, i) => { const k = f.kalemler[i];
      return '<tr><td style="' + td + ';text-align:center">' + (i + 1) + '.</td><td style="' + td + '">' + (k ? esc(k.ad) : "") + '</td><td style="' + td + '">' + (k ? dpSayi(k.miktar) + " " + esc(k.birim || "ADET") : "") +
        '</td><td style="' + td + '">' + (k ? esc(seflikAdi()) : "") + '</td><td style="' + td + '">' + (k ? esc(f.yer || "") : "") + "</td></tr>"; }).join("") +
    '</tbody></table><table style="border-collapse:collapse;width:100%;margin-top:6mm"><tr><td style="' + td + ';width:50%;height:30mm;vertical-align:top"><b>TESLİM EDEN</b><br>ADI SOYADI: ' + esc(f.veren || "") + "<br>TELEFON:<br>İMZA:</td>" +
    '<td style="' + td + ';vertical-align:top"><b>TESLİM ALAN</b><br>ADI SOYADI: ' + esc(f.alan || "") + "<br>TELEFON:<br>İMZA:</td></tr>" +
    '<tr><td colspan="2" style="' + td + ';height:18mm;vertical-align:top"><b>AÇIKLAMALAR</b><br>' + esc(f.aciklama || "") + "</td></tr></table>";
  tgYazdir("MALZEME TESLİM TUTANAĞI " + goster(f.tarih) + (f.yer ? " - " + f.yer : ""), govde, true);
}

/* ---------- AZALANLAR: asgari stok (2026-12-02, Fatih) ----------
   Asgari miktar malzeme başına (tüm depoların toplamı) depo_min koleksiyonunda {"kod|ad": sayı}. */
function dpUrunAnahtar(s) { return (s.urun_kodu || "") + "|" + s.ad; }
// Varsayılan asgari (Fatih 2026-12-02: "5 ve altına düşenler"): stoğu en az bir kez bu sayıdan FAZLA olmuş her malzemeye uygulanır;
// hiç fazla olmamış tekil malzemeler (1-2 adetlik yedek parça vb.) listeyi doldurmasın. Malzemeye özel asgari girilirse o geçerli.
function dpVarsayilanAsgari() { const v = V.ayarlar && V.ayarlar.depoAsgari; return v == null || v === "" ? 5 : +v; }
function dpMin(s) {
  const m = (V.depo_min || {})[dpUrunAnahtar(s)];
  if (m != null) return +m;
  const d = dpVarsayilanAsgari();
  return d > 0 && s.tepe != null && +s.tepe > d ? d : null;
}
function dpMinOzel(s) { const m = (V.depo_min || {})[dpUrunAnahtar(s)]; return m == null ? null : +m; }
async function dpMinKaydet(s, deger) {
  if (!V.depo_min || Array.isArray(V.depo_min)) V.depo_min = {};
  const k = dpUrunAnahtar(s), v = String(deger).trim();
  if (v === "") delete V.depo_min[k]; else V.depo_min[k] = +v;
  return kaydet("depo_min");
}
function dpToplamlar(stok) {   // yer yer stoktan malzeme başına toplam
  const m = new Map();
  stok.forEach(s => { const k = dpUrunAnahtar(s); const u = m.get(k) || { urun_kodu: s.urun_kodu, ad: s.ad, birim: s.birim, stok: 0, yerler: [], tepe: s.tepe }; u.stok += +s.stok || 0; if (+s.stok > 0 && s.dolap_raf) u.yerler.push(s.dolap_raf); m.set(k, u); });
  return [...m.values()];
}
function dpAzalanlar(stok) { return dpToplamlar(stok).filter(u => { const m = dpMin(u); return m != null && u.stok <= m; }); }
async function dpAzalan() {
  const stok = await dpStokYerli(), top = dpToplamlar(stok);
  let ara = "";
  // "Stoğu N ve altında olanlar" (2026-12-02, Fatih): yer yer, en azdan çoğa, depo seçilebilir, çıktı alınır
  const depolar = [...new Set(stok.map(s => dpRafBol(s.dolap_raf)[0]))].sort((a, b) => a.localeCompare(b, "tr"));
  const azListe = () => stok.filter(s => +s.stok <= dpAzSayi && (dpAzDepo === "" || dpRafBol(s.dolap_raf)[0] === dpAzDepo)).sort((a, b) => (+a.stok) - (+b.stok) || a.ad.localeCompare(b.ad, "tr"));
  const azBaslik = () => "STOĞU " + dpSayi(dpAzSayi) + " VE ALTINDA OLANLAR" + (dpAzDepo ? " - " + dpAzDepo : "");
  const azCiz = () => {
    const l = azListe();
    $("#azSonuc").innerHTML = '<div class="not">' + l.length + " kalem · en azdan çoğa</div>" + (l.length ? '<div class="dp-az-liste"><table class="ptablo" style="width:100%"><thead><tr><th>Malzeme</th><th style="width:260px">Depo / göz</th><th style="width:120px">Stok</th></tr></thead><tbody>' +
      l.slice(0, 1000).map(s => "<tr><td>" + esc(s.ad) + '</td><td class="not">' + esc(s.dolap_raf || "—") + '</td><td style="font-weight:700;color:' + (+s.stok <= 0 ? "#c62828" : "#b26a00") + '">' + dpSayi(s.stok) + " " + esc(s.birim || "") + "</td></tr>").join("") + "</tbody></table></div>" : "");
  };
  const ciz = () => {
    const az = top.filter(u => { const m = dpMin(u); return m != null && u.stok <= m; }).sort((a, b) => (a.stok - dpMin(a)) - (b.stok - dpMin(b)));
    const tanimli = top.filter(u => dpMin(u) != null).length;
    const a = dpSade(ara.trim());
    const bul = a.length >= 2 ? top.filter(u => dpSade(u.ad + " " + (u.urun_kodu || "")).includes(a)).slice(0, 50) : [];
    $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 6px"><h2 style="margin:0;flex:1">📋 Az kalan listesi</h2><button class="kucuk ana" id="azYaz">🖨 Yazdır</button><button class="kucuk" id="azExcel">📊 Excel</button></div>' +
      '<div class="ust" style="margin:0 0 4px">Stoğu <input type="number" min="0" step="any" id="azSayi" value="' + esc(dpAzSayi) + '" style="width:90px"> ve altında olanlar · Depo <select id="azDepo" style="max-width:220px"><option value="">Tüm depolar</option>' +
      depolar.map(d => "<option" + (d === dpAzDepo ? " selected" : "") + ' value="' + esc(d) + '">' + esc(d || "Rafı yazılmamış") + "</option>").join("") + '</select></div><div id="azSonuc"></div></div>' +
      '<div class="kutu"><div class="ust" style="margin:0 0 8px"><h2 style="margin:0;flex:1">⚠ Azalan malzemeler <span class="not">(' + az.length + ")</span></h2>" +
      (az.length ? '<button class="ana" id="azTalep">📝 Seçilenlerden birim iç talep</button>' : "") + "</div>" +
      (az.length ? '<table class="ptablo" style="width:100%"><thead><tr><th style="width:34px"><input type="checkbox" id="azHepsi" checked></th><th>Malzeme</th><th style="width:110px">Depoda</th><th style="width:110px">Asgari</th><th style="width:110px">Eksik</th><th>Bulunduğu yer</th></tr></thead><tbody>' +
        az.map((u, i) => '<tr><td><input type="checkbox" data-azs="' + i + '" checked></td><td>' + esc(u.ad) + '</td><td style="font-weight:700;color:' + (u.stok <= 0 ? "#c62828" : "#b26a00") + '">' + dpSayi(u.stok) + " " + esc(u.birim || "") +
          "</td><td>" + dpSayi(dpMin(u)) + '</td><td class="eksi">' + dpSayi(Math.max(0, dpMin(u) - u.stok)) + '</td><td class="not">' + esc(u.yerler.join(", ") || "—") + "</td></tr>").join("") + "</tbody></table>"
        : '<div class="not">' + (tanimli ? "Asgari stoğun altına düşen malzeme yok. 👍" : "Henüz takip edilen malzeme yok.") + "</div>") +
      '</div><div class="kutu"><h2 style="margin-top:0">⚙ Asgari stok <span class="not">(' + tanimli + " malzeme takipte)</span></h2>" +
      '<div class="dp-asgari" style="margin:0 0 10px"><b>Genel asgari:</b> <input type="number" min="0" step="any" id="azGenel" value="' + dpVarsayilanAsgari() + '"> — depoda <b>bu sayıdan fazla bulunmuş</b> her malzeme bu sayıya ya da altına inince listeye düşer. Hiç bu kadar olmamış tekil malzemeler (1–2 adetlik) sayılmaz. 0 yazarsan genel kural kapanır.</div>' +
      '<div class="not" style="margin-bottom:8px">Bir malzemeye farklı sayı istersen ara ve yaz (genel kuralın yerine geçer). Kutu boşsa genel kural geçerli.</div>' +
      '<input id="azAra" placeholder="🔍 Malzeme ara (ör. ampul)…" value="' + esc(ara) + '" style="max-width:360px">' +
      (bul.length ? '<table class="ptablo" style="width:100%;margin-top:8px"><thead><tr><th>Malzeme</th><th style="width:120px">Depoda</th><th style="width:160px">Asgari stok</th></tr></thead><tbody>' +
        bul.map((u, i) => "<tr><td>" + esc(u.ad) + "</td><td>" + dpSayi(u.stok) + " " + esc(u.birim || "") + '</td><td><input type="number" min="0" step="any" data-azm="' + i + '" value="' + esc(dpMinOzel(u) == null ? "" : dpMinOzel(u)) + '" placeholder="' + (dpMin(u) == null ? "yok" : dpMin(u) + " (genel)") + '" style="width:110px"></td></tr>').join("") + "</tbody></table>" : "") + "</div>";
    $("#azGenel").onchange = async e => { V.ayarlar = Object.assign({}, V.ayarlar, { depoAsgari: e.target.value === "" ? 0 : +e.target.value }); if (await kaydet("ayarlar")) { bildir("Genel asgari kaydedildi."); ciz(); } };
    azCiz();
    $("#azSayi").oninput = e => { dpAzSayi = +e.target.value || 0; azCiz(); };
    $("#azDepo").onchange = e => { dpAzDepo = e.target.value; azCiz(); };
    $("#azYaz").onclick = () => dpListeCikti(azBaslik(), azListe(), false);
    $("#azExcel").onclick = () => dpListeCikti(azBaslik(), azListe(), true);
    const ai = $("#azAra"); ai.oninput = () => { ara = ai.value; const p = ai.selectionStart; ciz(); const y = $("#azAra"); y.focus(); y.setSelectionRange(p, p); };
    $$("[data-azm]").forEach(inp => inp.onchange = async () => { if (await dpMinKaydet(bul[+inp.dataset.azm], inp.value)) { bildir("Asgari stok kaydedildi."); ciz(); } });
    const h = $("#azHepsi"); if (h) h.onchange = () => $$("[data-azs]").forEach(c => c.checked = h.checked);
    const t = $("#azTalep"); if (t) t.onclick = () => {
      const sec = $$("[data-azs]").filter(c => c.checked).map(c => az[+c.dataset.azs]);
      if (!sec.length) return bildir("En az bir malzeme seç.", true);
      if (typeof itPencere !== "function") return bildir("Birim iç talep bölümü yüklenmemiş.", true);
      itPencere(null, { bolum: "DEPO", kalemler: sec.map(u => ({ ad: u.ad, miktar: (dpSayi(Math.max(1, dpMin(u) - u.stok)) + " " + (u.birim || "ADET")).trim(), aciklama: "DEPO STOĞU AZALDI" })) });
    };
  };
  ciz();
}

/* ---------- hareketler ---------- */
async function dpHareket() {
  const l = await dpSorgu(sbClient().from("depo_hareket").select("*").order("created_at", { ascending: false }).limit(300));
  $("#dpGovde").innerHTML = '<div class="kutu"><h2 style="margin-top:0">📜 Son 300 hareket</h2><div class="not" style="margin-bottom:8px">Yanlış girdiğin elle kaydı 🗑 ile silebilirsin (stok kendiliğinden düzelir). İmalat ve transfer kayıtları kendi ekranlarından geri alınır.</div>' + dpHareketTablo(l, true) + "</div>";
  $$("#dpGovde [data-dhsil]").forEach(b => b.onclick = async () => {
    const x = l.find(h => h.id === +b.dataset.dhsil);
    if (!x || !confirm(dpTurAd(x.tur) + ": " + x.ad + " " + dpSayi(x.miktar) + "\n\nBu kayıt silinsin mi? Stok buna göre düzelir.")) return;
    try { await dpSorgu(sbClient().from("depo_hareket").delete().eq("id", x.id).select("id")); bildir("Kayıt silindi."); depoCiz(); } catch (e) { bildir("Silinemedi: " + e.message, true); }
  });
}

/* ---------- imalat ---------- */
async function dpImalat() {
  const sb = sbClient();
  const [imalatlar, urunler] = await Promise.all([
    dpSorgu(sb.from("imalat").select("*").order("created_at", { ascending: false }).limit(100)),
    dpSorgu(sb.from("urun").select("imalat_id,kod,ad,adet"))
  ]);
  $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 8px"><h2 style="margin:0;flex:1">🔨 İmalatlar</h2><button class="ana" id="diYeni">+ İmalat kaydı</button></div>' +
    (imalatlar.length ? '<table class="ptablo" style="width:100%"><thead><tr><th style="width:90px">No</th><th style="width:90px">Tarih</th><th>Üretilenler</th><th style="width:160px">Yapan / atölye</th><th style="width:60px"></th></tr></thead><tbody>' +
      imalatlar.map(m => "<tr><td><b>" + esc(m.no) + "</b></td><td>" + dpTarih(m.tarih) + "</td><td>" + urunler.filter(u => u.imalat_id === m.id).map(u => esc(u.kod) + " " + esc(u.ad) + " ×" + u.adet).join(", ") +
        '</td><td class="not">' + esc([m.yapan, m.atolye].filter(Boolean).join(" · ")) + '</td><td class="sag"><button class="kucuk tehlike" data-disil="' + m.id + '">🗑</button></td></tr>').join("") + "</tbody></table>"
      : '<div class="not">Henüz imalat yok.</div>') + "</div>";
  $("#diYeni").onclick = dpImalatPencere;
  $$("#dpGovde [data-disil]").forEach(b => b.onclick = async () => {
    const m = imalatlar.find(x => x.id === +b.dataset.disil);
    if (!m || !confirm(m.no + " silinsin mi?\n\nKullanılan malzemeler depoya geri döner, üretilen ürünler ve teslim kayıtları da silinir. Geri alınamaz.")) return;
    const { error } = await sbClient().rpc("imalat_sil", { p_id: m.id });
    if (error) bildir("Silinemedi: " + error.message, true); else { bildir(m.no + " silindi."); depoCiz(); }
  });
}
async function dpImalatPencere() {
  const stok = (await dpHepsi("depo_stok_v", "*", "ad", true)).filter(s => +s.stok > 0);
  const girdi = n => '<div class="form" style="grid-template-columns:3fr 1fr;gap:6px;margin-bottom:4px" data-gr="' + n + '"><input data-g="ad" list="dlImG" placeholder="Malzeme (depodan)"><input data-g="m" type="number" step="any" min="0" placeholder="Miktar"></div>';
  const urun = n => '<div class="form" style="grid-template-columns:2.2fr .7fr .8fr 1.6fr 1.8fr .8fr;gap:6px;margin-bottom:4px" data-ur="' + n + '"><input data-u="ad" placeholder="Ürün adı (ör. Çekmece)"><input data-u="adet" type="number" min="1" placeholder="Adet"><input data-u="onek" placeholder="Kısa kod" title="Ürünlere kod verilir: ÇKM → ÇKM-0001"><input data-u="ozellik" placeholder="Ölçü / özellik"><input data-u="tesis" list="dlOrtakTesis" placeholder="Teslim birimi (boşsa depo)"><input data-u="tadet" type="number" min="0" placeholder="Teslim adet"></div>';
  pencereAc('<h2>🔨 İmalat kaydı</h2><div style="max-height:70vh;overflow:auto">' +
    '<h3 style="margin:6px 0">1) Kullanılan malzemeler <span class="not">(depodan düşer)</span></h3><datalist id="dlImG">' + stok.map(s => '<option value="' + esc(s.ad) + '">stok ' + dpSayi(s.stok) + " " + esc(s.birim || "") + "</option>").join("") + "</datalist>" +
    '<div id="imG">' + girdi(0) + '</div><button class="kucuk" id="imGEkle">+ malzeme ekle</button>' +
    '<h3 style="margin:12px 0 6px">2) Üretilen ürünler <span class="not">(her satır bir çeşit; birime yazılan adet teslim edilir, kalanı depoya)</span></h3>' + ortakTesisDatalist() +
    '<div id="imU">' + urun(0) + '</div><button class="kucuk" id="imUEkle">+ ürün ekle</button>' +
    '<h3 style="margin:12px 0 6px">3) Üretimi yapan ve depo</h3><form id="imf" class="form" style="grid-template-columns:repeat(3,1fr)">' +
    '<div><label>Yapan</label><input name="yapan" value="' + esc(V.ayarlar.depoKisi || "") + '"></div><div><label>Atölye</label><input name="atolye" list="dlAtolye" placeholder="Marangoz / Kaynak / Boya"><datalist id="dlAtolye"><option value="Marangoz"><option value="Kaynak"><option value="Boya"><option value="Döşeme"></datalist></div>' +
    '<div><label>Tarih</label><input name="tarih" type="date" value="' + bugun() + '"></div><div><label>Depoda dolap / raf</label><input name="raf"></div>' +
    '<div><label>Teslim alan (birime teslimde)</label><input name="alan"></div><div><label>Not</label><input name="ack"></div></form></div>' +
    '<div class="pencere-alt"><button id="imIptal">Vazgeç</button><button class="ana" id="imKaydet">Kaydet</button></div>');
  $("#pencereKutu").style.maxWidth = "1100px";
  let gn = 1, un = 1;
  $("#imGEkle").onclick = () => $("#imG").insertAdjacentHTML("beforeend", girdi(gn++));
  $("#imUEkle").onclick = () => $("#imU").insertAdjacentHTML("beforeend", urun(un++));
  $("#imIptal").onclick = () => { $("#pencereKutu").style.maxWidth = ""; pencereKapat(); };
  $("#imKaydet").onclick = async () => {
    const girdiler = [], urunler = [];
    for (const r of $$("#imG [data-gr]")) {
      const ad = $('[data-g="ad"]', r).value.trim(), m = +$('[data-g="m"]', r).value; if (!ad) continue;
      const s = stok.find(x => x.ad === ad); if (!s) { bildir(ad + ": depoda yok. Listeden seç.", true); return; }
      if (!(m > 0)) { bildir(ad + ": miktar gir.", true); return; }
      if (m > +s.stok) { bildir(ad + ": depoda " + dpSayi(s.stok) + " var.", true); return; }
      girdiler.push({ urun_kodu: s.urun_kodu || "", ad: s.ad, birim: s.birim || "", miktar: m });
    }
    for (const r of $$("#imU [data-ur]")) {
      const g = k => $('[data-u="' + k + '"]', r).value.trim(); if (!g("ad")) continue;
      if (!(+g("adet") >= 1)) { bildir(g("ad") + ": adet gir.", true); return; }
      if (!g("onek") || /[\s']/.test(g("onek"))) { bildir(g("ad") + ": kısa kod gir (boşluksuz, ör. ÇKM).", true); return; }
      if (+g("tadet") && !g("tesis")) { bildir(g("ad") + ": teslim adedi var ama birim yazılmamış.", true); return; }
      if (+g("tadet") > +g("adet")) { bildir(g("ad") + ": teslim adedi yapılandan fazla.", true); return; }
      urunler.push({ ad: g("ad"), adet: +g("adet"), onek: g("onek").toLocaleUpperCase("tr-TR"), ozellik: g("ozellik"), tesis: g("tesis"), teslim_adet: +g("tadet") || 0 });
    }
    if (!urunler.length) { bildir("En az bir ürün yaz (ad, adet, kısa kod).", true); return; }
    if (!girdiler.length && !confirm("Kullanılan malzeme girmedin. Depodan hiçbir şey düşmeden kaydedilsin mi?")) return;
    const f = $("#imf");
    $("#imKaydet").disabled = true;
    const { data, error } = await sbClient().rpc("imalat_kaydet", { p_tarih: f.tarih.value || bugun(), p_yapan: f.yapan.value.trim(), p_atolye: f.atolye.value.trim(), p_aciklama: f.ack.value.trim(), p_dolap: f.raf.value.trim(), p_teslim_alan: f.alan.value.trim(), p_girdiler: girdiler, p_urunler: urunler });
    if (error) { bildir("Kaydedilemedi: " + error.message, true); $("#imKaydet").disabled = false; return; }
    if (f.yapan.value.trim() && V.ayarlar.depoKisi !== f.yapan.value.trim()) { V.ayarlar = Object.assign({}, V.ayarlar, { depoKisi: f.yapan.value.trim() }); try { await kaydet("ayarlar"); } catch (e) {} }
    $("#pencereKutu").style.maxWidth = "";
    pencereAc("<h2>✔ İmalat kaydedildi: " + esc(data.no) + '</h2><table class="ptablo" style="width:100%"><thead><tr><th>Kod</th><th>Ürün</th><th>Adet</th><th>Teslim</th></tr></thead><tbody>' +
      (data.urunler || []).map(u => "<tr><td><b>" + esc(u.kod) + "</b></td><td>" + esc(u.ad) + "</td><td>" + u.adet + "</td><td>" + (u.teslim ? u.teslim + " → " + esc(u.tesis) + " (" + esc(u.tutanak) + ")" + (u.adet > u.teslim ? ", " + (u.adet - u.teslim) + " depoya" : "") : "depoya") + "</td></tr>").join("") +
      '</tbody></table><div class="pencere-alt"><button class="ana" id="imTamam">Tamam</button></div>');
    $("#imTamam").onclick = () => { pencereKapat(); depoCiz(); };
  };
}

/* ---------- ürünler ve teslim ---------- */
let dpUrunAra = "";
async function dpUrun() {
  const sb = sbClient();
  const [urunler, teslimler] = await Promise.all([
    dpHepsi("urun_kalan_v", "*", "kod", true),
    dpSorgu(sb.from("teslim").select("*").order("created_at", { ascending: false }).limit(300))
  ]);
  $("#dpGovde").innerHTML = '<div class="kutu"><div class="ust" style="margin:0 0 8px"><h2 style="margin:0;flex:1">🏷 Üretilen ürünler</h2><input class="ara" id="duAra" placeholder="Ara: kod, ürün, özellik" value="' + esc(dpUrunAra) + '"><label class="not"><input type="checkbox" id="duHepsi"> Teslim bitenleri de göster</label></div>' +
    '<div style="max-height:45vh;overflow:auto"><table class="ptablo" style="width:100%"><thead><tr><th style="width:100px">Kod</th><th>Ürün</th><th style="width:90px">Yapılan</th><th style="width:90px">Depoda</th><th style="width:90px">Raf</th><th style="width:110px">İmalat</th><th style="width:180px"></th></tr></thead><tbody id="duT"></tbody></table></div></div>' +
    '<div class="kutu"><h2 style="margin-top:0">📋 Son teslimler</h2>' + (teslimler.length ? '<div style="max-height:40vh;overflow:auto"><table class="ptablo" style="width:100%"><thead><tr><th style="width:90px">Tutanak</th><th style="width:90px">Tarih</th><th>Ürün</th><th style="width:70px">Adet</th><th>Birim</th><th>Teslim eden / alan</th><th style="width:60px"></th></tr></thead><tbody>' +
      teslimler.map(t => { const u = urunler.find(x => x.id === t.urun_id) || {}; return "<tr><td><b>" + esc(t.tutanak_no) + "</b></td><td>" + dpTarih(t.tarih) + "</td><td>" + esc(u.kod || "") + " " + esc(u.ad || "") + "</td><td>" + t.adet + "</td><td>" + esc(t.tesis) + '</td><td class="not">' + esc([t.teslim_eden, t.teslim_alan].filter(Boolean).join(" → ")) + '</td><td class="sag"><button class="kucuk" data-dtx="' + t.id + '">📄</button></td></tr>'; }).join("") + "</tbody></table></div>"
      : '<div class="not">Henüz teslim yok.</div>') + "</div>";
  const ciz = () => {
    const a = trKucuk(dpUrunAra), hepsi = $("#duHepsi").checked;
    const l = urunler.filter(u => (hepsi || u.kalan > 0) && (!a || trKucuk([u.kod, u.ad, u.ozellik].join(" ")).includes(a)));
    $("#duT").innerHTML = l.map(u => "<tr><td><b>" + esc(u.kod) + "</b></td><td>" + esc(u.ad) + (u.ozellik ? ' <span class="not">' + esc(u.ozellik) + "</span>" : "") + "</td><td>" + u.adet + '</td><td style="font-weight:700;color:' + (u.kalan > 0 ? "#1e7b34" : "#888") + '">' + u.kalan + '</td><td class="not">' + esc(u.dolap_raf || "-") +
      '</td><td class="not">' + esc(u.imalat_no || "") + " " + dpTarih(u.imalat_tarihi) + '</td><td class="sag">' + (u.kalan > 0 ? '<button class="kucuk ana" data-dut="' + u.id + '">Birime teslim</button> ' : "") + '<button class="kucuk" data-dug="' + u.id + '">Geçmiş</button></td></tr>').join("") ||
      '<tr><td colspan="7" class="not">Depoda ürün yok.</td></tr>';
    $$("#duT [data-dut]").forEach(b => b.onclick = () => dpTeslimPencere(urunler.find(u => u.id === +b.dataset.dut)));
    $$("#duT [data-dug]").forEach(b => b.onclick = () => { const u = urunler.find(x => x.id === +b.dataset.dug), tl = teslimler.filter(t => t.urun_id === u.id);
      pencereAc("<h2>" + esc(u.kod) + " · " + esc(u.ad) + '</h2><div class="not" style="margin-bottom:8px">' + esc(u.imalat_no || "") + " (" + dpTarih(u.imalat_tarihi) + ") · yapan " + esc(u.yapan || "-") + " · " + u.adet + " adet yapıldı, depoda " + u.kalan + "</div>" +
        (tl.length ? '<table class="ptablo" style="width:100%"><thead><tr><th>Tutanak</th><th>Tarih</th><th>Adet</th><th>Birim</th><th>Alan</th></tr></thead><tbody>' + tl.map(t => "<tr><td>" + esc(t.tutanak_no) + "</td><td>" + dpTarih(t.tarih) + "</td><td>" + t.adet + "</td><td>" + esc(t.tesis) + "</td><td>" + esc(t.teslim_alan || "") + "</td></tr>").join("") + "</tbody></table>" : '<div class="not">Teslim yok, hepsi depoda.</div>') +
        '<div class="pencere-alt"><button id="dugK">Kapat</button></div>'); $("#dugK").onclick = pencereKapat; });
  };
  $("#duAra").oninput = e => { dpUrunAra = e.target.value; ciz(); };
  $("#duHepsi").onchange = ciz;
  $$("#dpGovde [data-dtx]").forEach(b => b.onclick = () => { const t = teslimler.find(x => x.id === +b.dataset.dtx); dpTutanakExcel(t, urunler.find(u => u.id === t.urun_id) || {}); });
  ciz();
}
function dpTeslimPencere(u) {
  pencereAc("<h2>Birime teslim</h2><div class=\"not\" style=\"margin-bottom:8px\"><b>" + esc(u.kod) + " " + esc(u.ad) + "</b> — depoda " + u.kalan + " adet</div>" + ortakTesisDatalist() +
    '<form id="dtf" class="form"><div class="tam"><label>Teslim edilen birim</label><input name="tesis" list="dlOrtakTesis" placeholder="ör. FLORYA"></div>' +
    '<div><label>Adet</label><input name="adet" type="number" min="1" max="' + u.kalan + '" value="' + u.kalan + '"></div><div><label>Tarih</label><input name="tarih" type="date" value="' + bugun() + '"></div>' +
    '<div><label>Teslim eden</label><input name="eden" value="' + esc(V.ayarlar.depoKisi || "") + '"></div><div><label>Teslim alan</label><input name="alan"></div><div class="tam"><label>Not</label><input name="ack"></div></form>' +
    '<div class="pencere-alt"><button id="dtIptal">Vazgeç</button><button class="ana" id="dtTamam">Teslim et + tutanak</button></div>');
  $("#dtIptal").onclick = pencereKapat;
  $("#dtTamam").onclick = async () => {
    const f = $("#dtf"), adet = +f.adet.value;
    if (!f.tesis.value.trim()) { bildir("Birimi yaz.", true); return; }
    if (!(adet >= 1) || adet > u.kalan) { bildir("Adet 1 ile " + u.kalan + " arasında olmalı.", true); return; }
    const { data, error } = await sbClient().rpc("teslim_kaydet", { p_urun_id: u.id, p_tesis: f.tesis.value.trim(), p_adet: adet, p_tarih: f.tarih.value || bugun(), p_eden: f.eden.value.trim(), p_alan: f.alan.value.trim(), p_aciklama: f.ack.value.trim() });
    if (error) { bildir("Kaydedilemedi: " + error.message, true); return; }
    pencereKapat(); bildir("Teslim kaydedildi: " + data);
    await dpTutanakExcel({ tutanak_no: data, tarih: f.tarih.value || bugun(), tesis: f.tesis.value.trim(), adet, teslim_eden: f.eden.value.trim(), teslim_alan: f.alan.value.trim(), aciklama: f.ack.value.trim() }, u);
    depoCiz();
  };
}
async function dpTutanakExcel(t, u) {
  const r = [[{ v: "T.C.", s: 1 }], [{ v: "İSTANBUL BÜYÜKŞEHİR BELEDİYESİ", s: 1 }], [{ v: "İşletmeler Şube Müdürlüğü - " + seflikAdi(), s: 1 }], [],
    [{ v: "TESLİM TUTANAĞI", s: 1 }], [{ v: "Tutanak No: " + (t.tutanak_no || "") }], [{ v: "Tarih: " + dpTarih(t.tarih) }], [{ v: "Teslim edilen birim: " + (t.tesis || "") }], [],
    [{ v: "ÜRÜN KODU", s: 2 }, { v: "ÜRÜN", s: 2 }, { v: "ÖZELLİK", s: 2 }, { v: "ADET", s: 2 }],
    [{ v: u.kod || "", s: 3 }, { v: u.ad || "", s: 3 }, { v: u.ozellik || "", s: 3 }, { v: +t.adet, s: 3, sayi: true }], [],
    [{ v: t.aciklama ? "Not: " + t.aciklama : "" }], [],
    [{ v: "TESLİM EDEN", s: 2 }, { v: "" }, { v: "TESLİM ALAN", s: 2 }], [{ v: t.teslim_eden || "" }, { v: "" }, { v: t.teslim_alan || "" }], [{ v: "İmza:" }, { v: "" }, { v: "İmza:" }]];
  dpIndir(await xlsxBlob("Tutanak", r), dosyaAdi((t.tutanak_no || "TUTANAK") + " - " + (u.kod || "") + " - " + (t.tesis || "")) + ".xlsx", "12-DEPO\\TESLİM TUTANAKLARI");
}
async function dpIndir(blob, ad, klasor) {
  try { if (!DK.demo && DK.handle) await DK.dosyaYazResp(klasor + "\\" + ad, blob, true); } catch (e) {}
  const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = ad; a.style.display = "none"; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
