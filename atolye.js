/* TEKNİK PANEL — Aşama 2
   Bu dosya derle.ps1 tarafından yayin/panel.js'e dönüştürülür. Elle panel.js'i düzenleme.
   İçerik:
   - Kişisel ayarlar (personel adları, firma kimlikleri) depoda DEĞİL; tarayıcıda ve kullanıcının E-Tablo'sunda saklanır.
   - mevcut/ betikleri birebir aynen çalışır; sadece kişisel listeler ayarlardan okunur.
   - BULUT EŞİTLEME: eski betikler verilerini yine localStorage'a yazar (çalışma kopyası).
     Panel açılırken E-Tablo'daki güncel hâli alınır; her yazmadan hemen sonra değişen kayıt E-Tablo'ya gönderilir.
     İnternet/erişim yoksa panel yerel kopyayla çalışmaya devam eder, gönderilemeyen kayıt bir sonraki açılışta gönderilir. */
(function () {
  /* "use strict" bilerek yok: eski betikler onsuz yazılmış, davranış değişmesin. */
  var AYAR_ANAHTAR = "__atolyePanelAyarlar";
  var BULUT_ANAHTAR = "__atolyePanelBulut";   // { url, token } — sadece bu tarayıcıda, buluta gönderilmez
  var SENK_ANAHTAR = "__atolyePanelSenk";     // { anahtar: { zaman, kirli } }
  var ESIT = ["__atolyeMinervaGunlukArsiv", "__atolyeMinervaKodsuzIsler", "__atolyeMinervaKodsuzGorulen",
    "__atolyeMinervaTesisKod", "__atolyeMinervaBirlesik", AYAR_ANAHTAR];

  /* localStorage'a yazmanın asıl hâli (yamadan önceki). Panel iki kez açılırsa iki kez yamalanmasın. */
  var asilSet = window.__tpAsilSetItem || Storage.prototype.setItem;
  window.__tpAsilSetItem = asilSet;
  function lsOku(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsYaz(k, v) { asilSet.call(localStorage, k, v); }
  function jsonOku(k, bos) { try { return JSON.parse(lsOku(k) || "null") || bos; } catch (e) { return bos; } }

  function ayarOku() { return jsonOku(AYAR_ANAHTAR, null); }
  function bulutOku() { var b = jsonOku(BULUT_ANAHTAR, null); return b && b.url && b.token ? b : null; }

  function ayarGecerli(a) {
    return a && typeof a === "object" && a.paylasan && typeof a.paylasan === "object" &&
      Array.isArray(a.personel) && Array.isArray(a.firmalar);
  }

  function kacir(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  /* ===================== BULUT ===================== */
  var bulutDurum = { metin: "", renk: "#555" };
  function durumYaz(metin, renk) {
    bulutDurum = { metin: metin, renk: renk || "#555" };
    var d = document.getElementById("__tpBulutDurum");
    if (d) { d.textContent = metin; d.style.color = bulutDurum.renk; }
  }

  function bulutIstek(govde, b) {
    b = b || bulutOku();
    govde.token = b.token;
    var zamanAsimi = new Promise(function (_, red) { setTimeout(function () { red(new Error("Cevap gelmedi (zaman aşımı)")); }, 25000); });
    var istek = fetch(b.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(govde) })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var c = null;
        try { c = JSON.parse(t); } catch (e) { throw new Error("Apps Script beklenmeyen cevap verdi. Adres doğru mu, 'Herkes' erişimi açık mı?"); }
        if (!c.tamam) throw new Error(c.hata || "Bilinmeyen hata");
        return c;
      });
    return Promise.race([istek, zamanAsimi]);
  }

  function senkOku() { return jsonOku(SENK_ANAHTAR, {}); }
  function senkYaz(s) { lsYaz(SENK_ANAHTAR, JSON.stringify(s)); }

  /* Açılışta: buluttaki daha yeni kayıtları al, gönderilmemiş yerel kayıtları gönder. */
  function baslangicEsitle() {
    return bulutIstek({ islem: "oku", anahtarlar: ESIT }).then(function (c) {
      var bulut = c.veri || {}, senk = senkOku(), gonder = [];
      ESIT.forEach(function (k) {
        var yerel = lsOku(k), m = senk[k], b = bulut[k];
        if (m && m.kirli) { if (yerel != null) gonder.push(k); return; }       // yerelde gönderilmemiş değişiklik var: yerel kazanır
        if (b && (!m || b.zaman > (m.zaman || 0))) {                            // bulut daha yeni
          if (yerel != null && yerel !== b.deger && !m) lsYaz("__atolyeYerelYedek_" + k, yerel); // ilk kez: yereli silmeden yedekle
          if (yerel !== b.deger) lsYaz(k, b.deger);
          senk[k] = { zaman: b.zaman };
          return;
        }
        if (!b && yerel != null) { senk[k] = { zaman: Date.now(), kirli: true }; gonder.push(k); } // bulutta yok: ilk taşıma
      });
      senkYaz(senk);
      return gonder.length ? kayitGonder(gonder) : null;
    });
  }

  var gonderiliyor = false, bekleyen = {};
  function kayitGonder(anahtarlar) {
    var senk = senkOku();
    var kayitlar = anahtarlar.map(function (k) {
      return { anahtar: k, deger: lsOku(k) || "", zaman: (senk[k] && senk[k].zaman) || Date.now() };
    });
    durumYaz("☁ Kaydediliyor…", "#555");
    return bulutIstek({ islem: "yaz", kayitlar: kayitlar }).then(function () {
      var s2 = senkOku();
      kayitlar.forEach(function (r) {
        if (s2[r.anahtar] && s2[r.anahtar].zaman === r.zaman) s2[r.anahtar].kirli = false;   // arada yeniden değişmediyse
      });
      senkYaz(s2);
      var z = new Date();
      durumYaz("☁ Buluta kaydedildi " + ("0" + z.getHours()).slice(-2) + ":" + ("0" + z.getMinutes()).slice(-2), "#2E7D32");
    });
  }

  var zamanlayici = null;
  function sonraGonder(k) {
    bekleyen[k] = 1;
    clearTimeout(zamanlayici);
    zamanlayici = setTimeout(function calis() {
      if (gonderiliyor) { zamanlayici = setTimeout(calis, 500); return; }
      var liste = Object.keys(bekleyen);
      bekleyen = {};
      if (!liste.length) return;
      gonderiliyor = true;
      kayitGonder(liste).catch(function (e) {
        durumYaz("⚠ Buluta yazılamadı (" + e.message + "). Kayıt bu bilgisayarda duruyor, sonraki açılışta tekrar denenecek.", "#C00000");
      }).then(function () { gonderiliyor = false; });
    }, 600);
  }

  /* Eski betikler localStorage.setItem ile yazar; bizim kayıtlarımızdan biri değişirse buluta da gönder. */
  function yamaKur() {
    Storage.prototype.setItem = function (k, v) {
      asilSet.call(this, k, v);
      try {
        if (this === window.localStorage && ESIT.indexOf(k) >= 0 && bulutOku()) {
          var s = senkOku();
          s[k] = { zaman: Date.now(), kirli: true };
          senkYaz(s);
          sonraGonder(k);
        }
      } catch (e) {}
    };
  }

  function yedekIndir() {
    var o = { tarih: new Date().toISOString(), kayitlar: {} };
    ESIT.forEach(function (k) { var v = lsOku(k); if (v != null) o.kayitlar[k] = v; });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 1)], { type: "application/json" }));
    var z = new Date();
    a.download = "TEKNIK_PANEL_YEDEK_" + ("0" + z.getDate()).slice(-2) + "_" + ("0" + (z.getMonth() + 1)).slice(-2) + "_" + z.getFullYear() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ===================== AYARLAR KUTUSU ===================== */
  function ayarKutusu(mesaj) {
    var eski = document.getElementById("__tpAyar");
    if (eski) eski.remove();
    var mevcut = ayarOku(), b = bulutOku() || { url: "", token: "" };
    var k = document.createElement("div");
    k.id = "__tpAyar";
    k.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;background:#fff;border:2px solid #1F4E78;" +
      "border-radius:8px;padding:14px 18px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25);" +
      "width:min(540px, calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;line-height:1.45";
    var giris = "width:100%;box-sizing:border-box;padding:7px;font:13px monospace;border:1px solid #999;border-radius:5px";
    k.innerHTML =
      '<div style="font-weight:bold;color:#1F4E78;font-size:16px;margin-bottom:6px">ATÖLYE PANEL – Ayarlar</div>' +
      '<div style="margin-bottom:10px">' + (mesaj || "") + "</div>" +
      '<div style="font-weight:bold;margin-top:4px">☁ Bulut (Google E-Tablo)</div>' +
      '<div style="font-size:12.5px;color:#555">Apps Script adresi (…/exec ile biter)</div>' +
      '<input id="__tpUrl" style="' + giris + '" value="' + kacir(b.url) + '">' +
      '<div style="font-size:12.5px;color:#555;margin-top:6px">Anahtar (Apps Script\'te anahtarUret ile oluşturduğun)</div>' +
      '<input id="__tpToken" style="' + giris + '" value="' + kacir(b.token) + '">' +
      '<button id="__tpDene" style="margin-top:6px;padding:7px 12px;border:1px solid #1F4E78;border-radius:5px;background:#fff;color:#1F4E78;cursor:pointer">Bağlantıyı dene</button> ' +
      '<span id="__tpDeneSonuc" style="font-size:13px"></span>' +
      '<div style="font-weight:bold;margin-top:14px">👥 Ayar kodu (personel, firmalar)</div>' +
      '<div style="font-size:12.5px;color:#555">Bulut bağlıysa ve daha önce kaydettiysen boş bırakabilirsin, buluttan gelir.</div>' +
      '<textarea id="__tpAyarMetin" style="' + giris + ';height:110px;font-size:12px" placeholder="AYAR_KODU.txt içeriği"></textarea>' +
      '<button id="__tpAyarKaydet" style="display:block;width:100%;margin-top:10px;padding:10px;border:0;border-radius:6px;background:#2E7D32;color:#fff;font:bold 15px Calibri,Arial,sans-serif;cursor:pointer">Kaydet</button>' +
      '<div style="margin-top:8px"><a href="#" id="__tpYedek" style="color:#1F4E78">💾 Bu bilgisayardaki kayıtların yedeğini indir</a>' +
      '<a href="#" id="__tpAyarKapat" style="color:#1F4E78;float:right">Kapat</a></div>';
    document.body.appendChild(k);
    if (mevcut) document.getElementById("__tpAyarMetin").value = JSON.stringify(mevcut, null, 1);
    function alanlar() {
      return { url: document.getElementById("__tpUrl").value.trim(), token: document.getElementById("__tpToken").value.trim() };
    }
    document.getElementById("__tpAyarKapat").onclick = function () { k.remove(); return false; };
    document.getElementById("__tpYedek").onclick = function () { yedekIndir(); return false; };
    document.getElementById("__tpDene").onclick = function () {
      var s = document.getElementById("__tpDeneSonuc"), a = alanlar();
      if (!a.url || !a.token) { s.textContent = "Adres ve anahtarı doldur."; s.style.color = "#C00000"; return; }
      s.textContent = "Deneniyor…"; s.style.color = "#555";
      bulutIstek({ islem: "deneme" }, a).then(function (c) { s.textContent = "✅ " + c.mesaj; s.style.color = "#2E7D32"; },
        function (e) { s.textContent = "❌ " + e.message; s.style.color = "#C00000"; });
    };
    document.getElementById("__tpAyarKaydet").onclick = function () {
      var a = alanlar(), metin = document.getElementById("__tpAyarMetin").value.trim(), ayar = null;
      if ((a.url && !a.token) || (!a.url && a.token)) { alert("Bulut için hem adres hem anahtar gerekli (ya da ikisini de boş bırak)."); return; }
      if (a.url && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(a.url)) { alert("Apps Script adresi https://script.google.com/macros/s/ ile başlayıp /exec ile bitmeli."); return; }
      if (metin) {
        try { ayar = JSON.parse(metin); } catch (e) {}
        if (!ayarGecerli(ayar)) { alert("Ayar kodu okunamadı. AYAR_KODU.txt dosyasının tamamını kopyalayıp yapıştırdığından emin ol."); return; }
      } else if (!a.url) { alert("Ayar kodunu yapıştır (ya da bulut bilgilerini doldur)."); return; }
      try {
        if (a.url) lsYaz(BULUT_ANAHTAR, JSON.stringify(a)); else localStorage.removeItem(BULUT_ANAHTAR);
        if (ayar && JSON.stringify(ayar) !== JSON.stringify(mevcut)) localStorage.setItem(AYAR_ANAHTAR, JSON.stringify(ayar));
      } catch (e) { alert("Kaydedilemedi: " + e.message); return; }
      k.remove();
      alert("Ayarlar kaydedildi. ATÖLYE PANEL yer imine tekrar tıkla.");
    };
  }

  /* ===================== ARAÇLAR ===================== */
  /* SATINALMA EXCEL (mevcut/satinalma_excel.js, birebir) */
  window.__tpSatinalma = function () {
(function(){
/* ===== AYARLAR ===== */
var PERSONEL=(window.__TP_AYAR&&window.__TP_AYAR.personel)||[];
var FIRMALAR=(window.__TP_AYAR&&window.__TP_AYAR.firmalar)||[];
var BASLANGIC="01/01/2026";
var RENK=["FF4472C4","FFA5A5A5","FF264478","FF5B9BD5","FF70AD47","FFED7D31","FFFFC000","FF7F7F7F","FF9E480E","FF43682B","FF997300","FF636363"];
var AYLAR=["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];

function pad(n){return(n<10?"0":"")+n}
function tr(s){return String(s||"").toLocaleUpperCase("tr-TR")}
function temiz(s){return String(s||"").replace(/\u00a0/g," ").replace(/\s+/g," ").trim()}
function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"")}
function sayi(s){s=temiz(s);if(!s)return 0;if(s.indexOf(",")>=0)s=s.replace(/\./g,"").replace(",",".");var n=parseFloat(s);return isNaN(n)?0:n}
function tarihParca(s){var m=/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/.exec(s||"");return m?{g:+m[1],a:+m[2],y:+m[3]}:null}

/* ===== EXCEL ÜRETİCİ ===== */
function kolon(n){var s="";n++;while(n>0){var m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s}
var CRC=(function(){for(var e=[],t=0;t<256;t++){for(var n=t,a=0;a<8;a++)n=1&n?3988292384^n>>>1:n>>>1;e[t]=n>>>0}return e})();
function zip(files){var enc=new TextEncoder,parts=[],cent=[],off=0;
 function u16(e){return[255&e,e>>>8&255]}function u32(e){return[255&e,e>>>8&255,e>>>16&255,e>>>24&255]}
 files.forEach(function(f){var nm=enc.encode(f[0]),da=enc.encode(f[1]),c=4294967295;for(var i=0;i<da.length;i++)c=CRC[255&(c^da[i])]^c>>>8;c=(4294967295^c)>>>0;
  var h=[].concat(u32(67324752),u16(20),u16(2048),u16(0),u16(0),u16(33),u32(c),u32(da.length),u32(da.length),u16(nm.length),u16(0));
  parts.push(new Uint8Array(h),nm,da);
  cent.push(new Uint8Array([].concat(u32(33639248),u16(20),u16(20),u16(2048),u16(0),u16(0),u16(33),u32(c),u32(da.length),u32(da.length),u16(nm.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off))),nm);
  off+=h.length+nm.length+da.length});
 var cs=0;cent.forEach(function(x){parts.push(x);cs+=x.length});
 parts.push(new Uint8Array([].concat(u32(101010256),u16(0),u16(0),u16(files.length),u16(files.length),u32(cs),u32(off),u16(0))));
 return new Blob(parts,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})}

/* stil indeksleri */
var S={baslik:1,blok:2,kolon:3,orta:4,kod:5,sol:6,ortaZ:7,kodZ:8,solZ:9,ay:10,ayZ:11,top:12};
var STYLES='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
'<numFmts count="1"><numFmt numFmtId="164" formatCode="General;\\-General;\\-"/></numFmts>'+
'<fonts count="6"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font>'+
'<font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>'+
'<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>'+
'<font><b/><sz val="10"/><color rgb="FF1F3864"/><name val="Arial"/><family val="2"/></font>'+
'<font><sz val="10"/><name val="Arial"/><family val="2"/></font>'+
'<font><b/><sz val="10"/><name val="Arial"/><family val="2"/></font></fonts>'+
'<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
['FF1F3864','FF2E75B6','FFDDEBF7','FFF5F9FD','FFE2EFDA'].map(function(c){return'<fill><patternFill patternType="solid"><fgColor rgb="'+c+'"/><bgColor indexed="64"/></patternFill></fill>'}).join('')+'</fills>'+
'<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB4C6E7"/></left><right style="thin"><color rgb="FFB4C6E7"/></right><top style="thin"><color rgb="FFB4C6E7"/></top><bottom style="thin"><color rgb="FFB4C6E7"/></bottom><diagonal/></border></borders>'+
'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13">'+
'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
'<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'+
'<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="1" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'+
'<xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="1" fontId="4" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>'+
'<xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="164" fontId="4" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'<xf numFmtId="164" fontId="5" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'+
'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

function hucre(ref,st,v,f){
 if(f!=null)return'<c r="'+ref+'" s="'+st+'"><f>'+esc(f)+'</f>'+(v!=null?'<v>'+v+'</v>':'')+'</c>';
 if(v==null||v==="")return'<c r="'+ref+'" s="'+st+'"/>';
 if(typeof v==="number")return'<c r="'+ref+'" s="'+st+'"><v>'+v+'</v></c>';
 return'<c r="'+ref+'" s="'+st+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>'}

/* sayfa: {ad, genislik[], satirlar: {r:{h,cells:[...]}}, merge[], donma, filtre} */
function sayfaXml(sf){
 var rows=Object.keys(sf.satir).map(Number).sort(function(a,b){return a-b}).map(function(r){var x=sf.satir[r];return'<row r="'+r+'"'+(x.h?' ht="'+x.h+'" customHeight="1"':'')+'>'+x.c.join('')+'</row>'}).join('');
 var fr=sf.donma;
 return'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'+
 '<sheetPr>'+(sf.renk?'<tabColor rgb="'+sf.renk+'"/>':'')+'<pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" zoomScaleNormal="100" workbookViewId="0"'+(sf.secili?' tabSelected="1"':'')+'>'+
 (fr?'<pane'+(fr.x?' xSplit="'+fr.x+'"':'')+' ySplit="'+fr.y+'" topLeftCell="'+kolon(fr.x||0)+(fr.y+1)+'" activePane="'+(fr.x?'bottomRight':'bottomLeft')+'" state="frozen"/>':'')+
 '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>'+
 sf.genislik.map(function(w,i){return'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>'}).join('')+'</cols><sheetData>'+rows+'</sheetData>'+
 (sf.filtre?'<autoFilter ref="'+sf.filtre+'"/>':'')+
 (sf.merge.length?'<mergeCells count="'+sf.merge.length+'">'+sf.merge.map(function(m){return'<mergeCell ref="'+m+'"/>'}).join('')+'</mergeCells>':'')+
 '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>'+
 '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>'}

function kitap(sayfalar){
 var n=sayfalar.length,ct='',wr='',sh='',dn='';
 sayfalar.forEach(function(sf,i){
  ct+='<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
  wr+='<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>';
  sh+='<sheet name="'+esc(sf.ad)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>';
  var q="'"+sf.ad.replace(/'/g,"''")+"'";
  if(sf.filtre)dn+='<definedName name="_xlnm._FilterDatabase" localSheetId="'+i+'" hidden="1">'+esc(q+'!'+sf.filtre.replace(/([A-Z]+)(\d+)/g,'$$$1$$$2'))+'</definedName>';
  dn+='<definedName name="_xlnm.Print_Titles" localSheetId="'+i+'">'+esc(q+'!$1:$4')+'</definedName>'});
 var f=[
 ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+ct+'</Types>'],
 ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="'+(n-1)+'"/></bookViews><sheets>'+sh+'</sheets>'+(dn?'<definedNames>'+dn+'</definedNames>':'')+'<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'],
 ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+wr+'<Relationship Id="rId'+(n+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
 ['xl/styles.xml',STYLES]];
 sayfalar.forEach(function(sf,i){f.push(['xl/worksheets/sheet'+(i+1)+'.xml',sayfaXml(sf)])});
 return zip(f)}

/* talepler: [{id, tarih:"dd/mm/yyyy", kalemler:[{kod,ad,birim,mik}]}] -> sayfa listesi */
function firmaKitabi(talepler,firma){var on=firma?firma+"  ·  ":"";
 talepler=talepler.slice().sort(function(a,b){var x=tarihParca(a.tarih),y=tarihParca(b.tarih);return(x.y-y.y)||(x.a-y.a)||(x.g-y.g)||(a.id-b.id)});
 var aylar=[],ayMap={},yillar={};
 talepler.forEach(function(t){var p=tarihParca(t.tarih);yillar[p.y]=1;var k=p.y*100+p.a;if(!ayMap[k]){ayMap[k]={y:p.y,a:p.a,t:[]};aylar.push(ayMap[k])}ayMap[k].t.push(t)});
 var cokYil=Object.keys(yillar).length>1;
 var sayfalar=[],urun={},ozetSut=[];
 aylar.forEach(function(ay){
  var ad=AYLAR[ay.a-1]+(cokYil?" "+ay.y:"");ay.ad=ad;
  var maxK=0;ay.t.forEach(function(t){if(t.kalemler.length>maxK)maxK=t.kalemler.length});
  var son=4+Math.max(maxK,1),nb=ay.t.length,genis=[],merge=[],satir={};
  function S_(r,h){if(!satir[r])satir[r]={h:h,c:[]};return satir[r]}
  var gW=nb*6-1;
  S_(1,33.75).c.push(hucre("A1",S.baslik,on+tr(AYLAR[ay.a-1])+" "+ay.y+"  |  ÜRÜN KODLU KALEMLER"));
  for(var c=1;c<gW;c++)satir[1].c.push(hucre(kolon(c)+"1",S.baslik));
  merge.push("A1:"+kolon(gW-1)+"1");
  S_(2,7.5);S_(3,24);S_(4,21.75);
  var bloklar=[];
  ay.t.forEach(function(t,bi){
   var c0=bi*6;genis.push(6,13,56,10,11);if(bi<nb-1)genis.push(4);
   satir[3].c.push(hucre(kolon(c0)+"3",S.blok,"Belge Tarihi: "+t.tarih.replace(/\//g,".")+"     |     Plantum ID: "+t.id+"     |     "+t.kalemler.length+" kalem"));
   for(var c=1;c<5;c++)satir[3].c.push(hucre(kolon(c0+c)+"3",S.blok));
   merge.push(kolon(c0)+"3:"+kolon(c0+4)+"3");
   ["No","Ürün Kodu","Ürün Adı","Birim","Miktar"].forEach(function(h,i){satir[4].c.push(hucre(kolon(c0+i)+"4",S.kolon,h))});
   t.kalemler.forEach(function(k,i){var r=5+i,z=i%2==1;
    var row=S_(r);
    row.c.push(hucre(kolon(c0)+r,z?S.ortaZ:S.orta,i+1),hucre(kolon(c0+1)+r,z?S.kodZ:S.kod,k.kod),hucre(kolon(c0+2)+r,z?S.solZ:S.sol,k.ad),hucre(kolon(c0+3)+r,z?S.ortaZ:S.orta,k.birim),hucre(kolon(c0+4)+r,z?S.ortaZ:S.orta,k.mik));
    var key=String(k.kod);if(!urun[key])urun[key]={kod:k.kod,ad:k.ad,birim:k.birim,ay:{}};else{urun[key].ad=k.ad;urun[key].birim=k.birim}
    urun[key].ay[ad]=(urun[key].ay[ad]||0)+k.mik});
   bloklar.push({kod:kolon(c0+1),mik:kolon(c0+4)})});
  /* satırlardaki hücreleri sütun sırasına diz */
  Object.keys(satir).forEach(function(r){satir[r].c.sort(function(a,b){return sut(a)-sut(b)})});
  sayfalar.push({ad:ad,genislik:genis,satir:satir,merge:merge,donma:{y:4},renk:RENK[ay.a-1]});
  ozetSut.push({ad:ad,son:son,bloklar:bloklar})});
 /* TOPLAM */
 var kodlar=Object.keys(urun).sort(function(a,b){var x=+a,y=+b;return(isNaN(x)||isNaN(y))?a.localeCompare(b):x-y});
 var nAy=ozetSut.length,cTop=4+nAy,cNot=cTop+1,satir={},son=4+kodlar.length;
 satir[1]={h:33.75,c:[]};satir[2]={h:7.5,c:[]};satir[3]={h:24,c:[]};satir[4]={h:21.75,c:[]};
 var ilk=aylar[0],sonA=aylar[aylar.length-1],aralik=ilk?(ilk.y===sonA.y?(ilk.a===sonA.a?tr(AYLAR[ilk.a-1]):tr(AYLAR[ilk.a-1])+" – "+tr(AYLAR[sonA.a-1]))+" "+sonA.y:tr(AYLAR[ilk.a-1])+" "+ilk.y+" – "+tr(AYLAR[sonA.a-1])+" "+sonA.y):"";
 satir[1].c.push(hucre("A1",S.baslik,on+aralik+"  |  KALEM BAZLI GENEL TOPLAM"));
 for(var c=1;c<=cNot;c++)satir[1].c.push(hucre(kolon(c)+"1",S.baslik));
 satir[3].c.push(hucre("A3",S.blok,"|  "+kodlar.length+" farklı ürün kodu  |  "+talepler.length+" talep  |"));
 for(c=1;c<=cNot;c++)satir[3].c.push(hucre(kolon(c)+"3",S.blok));
 ["Sıra","Ürün Kodu","Ürün Adı","Birim"].concat(ozetSut.map(function(o){return o.ad}),["TOPLAM","Not"]).forEach(function(h,i){satir[4].c.push(hucre(kolon(i)+"4",S.kolon,h))});
 kodlar.forEach(function(k,i){var r=5+i,z=i%2==1,u=urun[k],cs=[],top=0;
  cs.push(hucre("A"+r,z?S.ortaZ:S.orta,i+1),hucre("B"+r,z?S.kodZ:S.kod,u.kod),hucre("C"+r,z?S.solZ:S.sol,u.ad),hucre("D"+r,z?S.ortaZ:S.orta,u.birim));
  ozetSut.forEach(function(o,j){var q="'"+o.ad.replace(/'/g,"''")+"'!";var f=o.bloklar.map(function(b){return"SUMIF("+q+"$"+b.kod+"$5:$"+b.kod+"$"+o.son+",$B"+r+","+q+"$"+b.mik+"$5:$"+b.mik+"$"+o.son+")"}).join("+");var v=u.ay[o.ad]||0;top+=v;
   cs.push(hucre(kolon(4+j)+r,z?S.ayZ:S.ay,v,f))});
  cs.push(hucre(kolon(cTop)+r,S.top,top,"SUM(E"+r+":"+kolon(cTop-1)+r+")"),hucre(kolon(cNot)+r,z?S.solZ:S.sol,""));
  satir[r]={c:cs}});
 var gen=[6,13,60,10];for(c=0;c<nAy;c++)gen.push(9);gen.push(11,42);
 sayfalar.push({ad:"TOPLAM",genislik:gen,satir:satir,merge:["A1:"+kolon(cNot)+"1","A3:"+kolon(cNot)+"3"],donma:{x:3,y:4},renk:"FFC00000",filtre:"A4:"+kolon(cNot)+Math.max(son,5),secili:true});
 return sayfalar}
function sut(h){var m=/r="([A-Z]+)/.exec(h)[1],n=0;for(var i=0;i<m.length;i++)n=n*26+(m.charCodeAt(i)-64);return n}

/* test için dışa aç */
if(typeof window!=="undefined"&&window.__TALEP_TEST){window.__TALEP={firmaKitabi:firmaKitabi,kitap:kitap,sayi:sayi};return}

/* ===== MİNERVA OKUMA ===== */
function psidBul(w){try{var t=/PSID=([A-Z0-9]{10,})/i.exec(w.location.href)||/PSID=([A-Z0-9]{10,})/i.exec(w.document.documentElement.innerHTML);if(t)return t[1]}catch(e){}for(var i=0;i<w.frames.length;i++){var a=psidBul(w.frames[i]);if(a)return a}return null}
function coz(buf,ct){var cs=(/charset=([\w-]+)/i.exec(ct||"")||[])[1]||"windows-1254";try{return new TextDecoder(cs).decode(buf)}catch(e){return new TextDecoder("windows-1254").decode(buf)}}
async function getir(url){var r=await fetch(url,{credentials:"same-origin"});return new DOMParser().parseFromString(coz(await r.arrayBuffer(),r.headers.get("content-type")),"text/html")}
async function havuz(liste,n,fn){var i=0;async function w(){while(i<liste.length){var j=i++;await fn(liste[j],j)}}var ws=[];for(var k=0;k<n;k++)ws.push(w());await Promise.all(ws)}

function panel(){var e=document.getElementById("__stPanel");e&&e.remove();e=document.createElement("div");e.id="__stPanel";
 e.style.cssText="position:fixed;top:16px;right:16px;z-index:2147483647;background:#fff;border:2px solid #1F3864;border-radius:8px;padding:14px 18px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25);width:min(460px,calc(100vw - 32px));box-sizing:border-box;line-height:1.45;max-height:90vh;overflow:auto";
 document.body.appendChild(e);
 return function(h){e.innerHTML='<div style="font-weight:bold;color:#1F3864;font-size:16px;margin-bottom:6px">SATINALMA TALEPLERİ → EXCEL</div>'+h+'<div style="text-align:right;margin-top:8px"><a href="#" id="__stKapat" style="color:#1F3864">Kapat</a></div>';document.getElementById("__stKapat").onclick=function(){e.remove();return false}}}

async function calistir(){
 var yaz=panel();
 var psid=psidBul(window.top)||psidBul(window);
 if(!psid){yaz("Minerva oturumu bulunamadı.<br>Önce Minerva'ya giriş yapın, sonra yer imine tekrar tıklayın.");return}
 var bugun=new Date(),son=pad(bugun.getDate())+"/"+pad(bugun.getMonth()+1)+"/"+bugun.getFullYear();
 var kok=location.origin+"/pls/ple/PCA00_V5_BRW?PSID="+psid+"&PMODUL=SDLJ&PMODULKEY=A031010&PSCR_ID=&CALLFROM=&WINUPD_FYIL=&WINUPD_FSERI=&WINUPD_FNO=&WINUPD_FID=&WINUPD_FDESC=&WINUPD_TIP=&PSCRMODE=MASTER_FRM&PKEY_A=&PKEY_B=&PKEY_C=&PKEY_D=&PKEY_E=&PKEY_F=&PWINPRM1=&PWINPRM2=&PWINPRM3=";
 function U(o,pg){var p=Object.assign({PSRCTIP:"D",PSRCKEY:"",PORDERBY:"",PSATIR:"500",PSTATU:"*",PQTYSTATU:"*",PLIST_TIP:"H",PLINESTATU:"*",PCLOSESTATU:"*",PG3:"*",PSLSMGR:"",PBUSLOCA:"*",P_DATE_PER:"E",P_DATE_BEG:BASLANGIC,P_DATE_END:son,PSELECTEDS:"",PSELAYRAC:""},o);
  return kok+Object.keys(p).map(function(k){return"&"+k+"="+(k==="PSRCKEY"?escape(p[k]):p[k])}).join("")+"&PGBEG="+(pg||1)}
 async function liste(o){var hepsi=[];for(var pg=1;pg<60;pg++){var d=await getir(U(o,pg));
   var hata=/Sistem Hata/.test(d.body?d.body.textContent:"");if(hata)throw new Error("Minerva liste hatası");
   var rows=Array.prototype.map.call(d.querySelectorAll("tr[onclick*='codeedit']"),function(r){return{id:(/codeedit\('?(\d+)/.exec(r.getAttribute("onclick"))||[])[1],c:Array.prototype.map.call(r.cells,function(c){return temiz(c.textContent)})}});
   if(!rows.length)break;hepsi=hepsi.concat(rows);
   var tp=/Toplam Kay\S* Say\S*\s*:\s*([\d.,]+)/.exec(d.body.textContent);if(tp&&hepsi.length>=+tp[1].replace(/[.,]/g,""))break;if(rows.length<500)break}
  return hepsi}
 try{
  /* 1) personelin talepleri */
  var talep={},iyler={},gorulen={},okunan=0;
  /* İşyeri (şeflik) ile arama (2026-12-01): ISYERI doluysa kişi adına bakılmaz, o işyerinin tüm talepleri alınır */
  var ISYERI=(window.__TP_AYAR&&window.__TP_AYAR.isyeri)||"A10";
  if(ISYERI){yaz("Talepler okunuyor… işyeri <b>"+esc(ISYERI)+"</b>");
   (await liste({PSRCTIP:"D",PSRCKEY:"",PBUSLOCA:ISYERI})).forEach(function(r){if(!r.id)return;okunan++;
    if(tr(r.c[5]).indexOf(tr(ISYERI))!==0){gorulen[r.c[5]||"(boş)"]=1;return}
    talep[r.id]={id:+r.id,tarih:r.c[2],iy:r.c[5],sayac:{},kalemler:[]};iyler[r.c[5]]=1});
   if(!Object.keys(talep).length){var gi=Object.keys(gorulen);yaz("İşyeri <b>"+esc(ISYERI)+"</b> için satınalma talebi bulunamadı.<div style='font-size:12.5px;margin-top:6px'>"+BASLANGIC+" sonrası Minerva'dan gelen satır: <b>"+okunan+"</b>"+(gi.length?"<br>Listede geçen işyerleri: <b>"+gi.slice(0,15).map(esc).join(", ")+"</b>":"")+"</div>");return}}
  else if(!PERSONEL.length){yaz("Ayarlarda kişi listesi boş.<br>Panel → ⚙ Ayarlar → ayar kodunda <b>personel</b> listesine talebi açan kişilerin adını yaz (Minerva'daki gibi).");return}
  if(!ISYERI)for(var i=0;i<PERSONEL.length;i++){yaz("Talepler okunuyor… <b>"+PERSONEL[i]+"</b>");
   (await liste({PSRCTIP:"D",PSRCKEY:PERSONEL[i]})).forEach(function(r){if(!r.id)return;okunan++;
    /* sütunlar: 0 İşlem |1 ID |2 Tarih |3 Tip |4 No |5 İY |6 Personel |7 Ad */
    if(tr(r.c[7])!==tr(PERSONEL[i])){gorulen[r.c[7]||"(boş)"]=1;return}
    talep[r.id]={id:+r.id,tarih:r.c[2],iy:r.c[5],sayac:{},kalemler:[]};iyler[r.c[5]]=1})}
  var ids=Object.keys(talep);
  /* Teşhis (2026-12-01): aranan adlar ve Minerva'nın döndürdüğü adlar gösterilir */
  if(!ids.length){var gl=Object.keys(gorulen);yaz("Bu kişilere ait satınalma talebi bulunamadı.<div style='font-size:12.5px;margin-top:6px'>Aranan: <b>"+PERSONEL.map(esc).join(", ")+"</b><br>"+BASLANGIC+" sonrası Minerva'dan gelen satır: <b>"+okunan+"</b>"+(gl.length?"<br>Listede geçen adlar: <b>"+gl.slice(0,15).map(esc).join(", ")+"</b><br>Ayarlardaki adı bunlardan biriyle birebir aynı yap.":"<br>Minerva bu adla hiç kayıt döndürmedi: ad yanlış yazılmış olabilir ya da talepleri başka biri açıyor.")+"</div>");return}
  /* 2) firma eşleştirme (kalem bazında tedarikçi) */
  /* Ayarlarda firma yoksa (2026-12-01, Atölye): firmaya ayırmadan tüm talepler tek Excel */
  var hepsiTek=!FIRMALAR.length;if(hepsiTek)FIRMALAR=[{ad:"TÜM TALEPLER",dosya:"TUM_TALEPLER"}];
  var firmaSay={};
  for(var f=0;f<(hepsiTek?0:FIRMALAR.length);f++){var F=FIRMALAR[f];firmaSay[F.ad]=[0,0];
   for(var iy in iyler){yaz("Firma kalemleri okunuyor… <b>"+F.ad+"</b>");
    (await liste({PLIST_TIP:"L",PSRCTIP:"F",PSRCKEY:F.id,PBUSLOCA:iy})).forEach(function(r){firmaSay[F.ad][0]++;var t=talep[r.id];if(t){firmaSay[F.ad][1]++;t.sayac[F.ad]=(t.sayac[F.ad]||0)+1}})}}
  var atanmamis=[];
  ids.forEach(function(id){var t=talep[id],en=null,m=0;Object.keys(t.sayac).forEach(function(k){if(t.sayac[k]>m){m=t.sayac[k];en=k}});t.firma=hepsiTek?"TÜM TALEPLER":en;if(!t.firma)atanmamis.push(t)});
  /* Firması bulunamayanlar atılmaz, ayrı Excel'e (2026-12-01, Atölye) */
  if(atanmamis.length){FIRMALAR=FIRMALAR.concat([{ad:"FİRMASI BELİRSİZ",dosya:"FIRMASI_BELIRSIZ"}]);atanmamis.forEach(function(t){t.firma="FİRMASI BELİRSİZ"})}
  /* 3) kalemler */
  var al=ids.filter(function(id){return talep[id].firma}),say=0;
  await havuz(al,4,async function(id){var t=talep[id];
   var rs=await liste({PLIST_TIP:"L",PSRCTIP:"D",PSRCKEY:id});
   /* 0 Tarih|1 Seri No|2 İşy|3 Stok Kodu|4 Stok Adı|5 Birim|6 Talep Mik */
   t.kalemler=rs.filter(function(r){return r.id===id}).map(function(r){var k=r.c[3];return{kod:/^\d+$/.test(k)?+k:k,ad:r.c[4],birim:r.c[5],mik:sayi(r.c[6])}});
   say++;yaz("Kalemler okunuyor… <b>"+say+" / "+al.length+"</b>")});
  /* 4) dosyalar */
  var tarihStr=pad(bugun.getDate())+"."+pad(bugun.getMonth()+1)+"."+bugun.getFullYear(),html="",tumu=[];
  FIRMALAR.forEach(function(F){var tl=al.map(function(id){return talep[id]}).filter(function(t){return t.firma===F.ad&&t.kalemler.length});
   if(!tl.length){html+='<div style="margin-top:8px;color:#888">'+F.ad+': talep yok</div>';return}
   var blob=kitap(firmaKitabi(tl,F.ad)),ad=F.dosya+"_AYLIK_PLANTUM_KAYITLARI_"+tarihStr+".xlsx",url=URL.createObjectURL(blob);tumu.push({url:url,ad:ad});
   var kal=tl.reduce(function(s,t){return s+t.kalemler.length},0);
   html+='<a href="'+url+'" download="'+ad+'" style="display:block;margin-top:8px;padding:10px 12px;border-radius:6px;background:#1F3864;color:#fff;text-decoration:none;font-weight:bold">⬇ '+F.ad+'<div style="font-weight:normal;font-size:12.5px;opacity:.9">'+tl.length+' talep · '+kal+' kalem</div></a>'});
  if(tumu.length>1)html+='<button id="__stHepsi" style="display:block;width:100%;margin-top:10px;padding:10px;border:0;border-radius:6px;background:#2E7D32;color:#fff;font:bold 15px Calibri,Arial,sans-serif;cursor:pointer">⬇ Hepsini indir</button>';
  if(atanmamis.length)html+='<div style="color:#B26A00;font-size:12.5px;margin-top:10px"><b>'+atanmamis.length+'</b> talebin firması ayarlardaki firmalarla eşleşmedi, "FİRMASI BELİRSİZ" dosyasına kondu.'+(Object.keys(firmaSay).length?'<br>Firma kontrolü (Minerva satırı / bu taleplerle eşleşen): '+Object.keys(firmaSay).map(function(k){return esc(k)+" "+firmaSay[k][0]+"/"+firmaSay[k][1]}).join(", "):"")+'</div>';
  yaz("Tamamlandı. <b>"+al.length+"</b> talep okundu."+html);
  var hb=document.getElementById("__stHepsi");hb&&(hb.onclick=function(){tumu.forEach(function(x,i){setTimeout(function(){var a=document.createElement("a");a.href=x.url;a.download=x.ad;document.body.appendChild(a);a.click();a.remove()},i*600)})});
 }catch(e){yaz('<span style="color:#C00000">Hata: '+esc(e.message)+'</span><br>Minerva\'ya yeniden girip tekrar deneyin.')}
}
calistir();
})();

  };

  /* TOPLU KALEM EKLE (mevcut/toplu_kalem.js, birebir) */
  window.__tpTopluKalem = function () {
(function(){
if(top.__TK){alert('Toplu Kalem paneli zaten açık.');return;}
function findWin(w,key){
  try{ if(w.location.href.indexOf(key)>-1) return w; }catch(e){ return null; }
  for(var i=0;i<w.frames.length;i++){ var r=findWin(w.frames[i],key); if(r) return r; }
  return null;
}
var M=findWin(top,'PCA00_V5_SCR');
if(!M){ alert('Önce Minerva\'da Satınalma Talebi belgesini açın.'); return; }
top.__TK=1;
var D=top.document;
function sleep(ms){ return new Promise(function(r){ setTimeout(r,ms); }); }
async function waitFor(fn,ms){
  var t=Date.now();
  while(Date.now()-t<ms){ try{ var v=fn(); if(v) return v; }catch(e){} await sleep(250); }
  return null;
}
function P(){ return findWin(top,'PCA03_V5_SCR'); }
function el(w,n){ return w.document.getElementsByName(n)[0]; }

var box=D.createElement('div');
box.style.cssText='position:fixed;top:60px;right:20px;width:380px;z-index:999999;background:#fff;border:2px solid #072a5c;border-radius:8px;padding:12px;font:13px Arial;box-shadow:0 4px 16px rgba(0,0,0,.3);color:#222;';
box.innerHTML='<div style="font-weight:bold;font-size:15px;color:#072a5c;margin-bottom:6px;">TOPLU KALEM EKLE</div>'+
 '<div style="margin-bottom:4px;">Excel\'den <b>Ürün Kodu</b> ve <b>Miktar</b> sütunlarını kopyalayıp buraya yapıştırın:</div>'+
 '<textarea id="tk_ta" style="width:100%;height:150px;font:12px monospace;box-sizing:border-box;" placeholder="0501009&#9;4\n0505023&#9;4,8"></textarea>'+
 '<label style="display:block;margin:6px 0;"><input type="checkbox" id="tk_chk" checked> Her kalemi kaydetmeden önce bana sor</label>'+
 '<button id="tk_go" style="background:#2e7d32;color:#fff;border:0;padding:6px 14px;border-radius:4px;cursor:pointer;">Başlat</button> '+
 '<button id="tk_x" style="padding:6px 14px;border-radius:4px;cursor:pointer;">Kapat</button>'+
 '<div id="tk_log" style="margin-top:8px;max-height:200px;overflow:auto;font:12px monospace;background:#f4f7fb;padding:6px;"></div>';
D.body.appendChild(box);
var ta=D.getElementById('tk_ta'), chk=D.getElementById('tk_chk'), lg=D.getElementById('tk_log');
function log(s){ var d=D.createElement('div'); d.textContent=s; lg.appendChild(d); lg.scrollTop=99999; }
D.getElementById('tk_x').onclick=function(){ box.remove(); top.__TK=0; };

D.getElementById('tk_go').onclick=async function(){
  var btn=this; btn.disabled=true;
  var items=[];
  ta.value.split(/\r?\n/).forEach(function(l){
    l=l.trim(); if(!l) return;
    var p=l.split(/\t|;|\s{2,}/).map(function(s){return s.trim();}).filter(Boolean);
    if(p.length<2) p=l.split(/\s+/);
    var kod=p[0], mik=(p[p.length-1]||'').replace(',','.');
    if(p.length<2 || !/^[0-9]+(\.[0-9]+)?$/.test(mik)){ log('ATLANDI (miktar okunamadı): '+l); return; }
    items.push({kod:kod,mik:mik});
  });
  if(!items.length){ log('Liste boş.'); btn.disabled=false; return; }
  var w0=P();
  if(w0 && el(w0,'p_ITEM_CODE') && el(w0,'p_ITEM_CODE').value!==''){
    alert('Açık bir "Yeni Madde" penceresi var ve içi dolu. Lütfen önce onu kaydedin ya da kapatın.');
    btn.disabled=false; return;
  }
  log(items.length+' kalem okundu. Başlıyor...');
  var ok=0, hata=[];
  for(var i=0;i<items.length;i++){
    var it=items[i];
    if(!P()){ try{ M.yenimadde(); }catch(e){ log('Yeni Madde açılamadı: '+e.message); break; } }
    var w=await waitFor(function(){ var x=P(); var c=x&&el(x,'p_ITEM_CODE'); return x&&x.document.readyState==='complete'&&c&&c.value===''&&x; },20000);
    if(!w){ log('Yeni Madde penceresi hazır olmadı. Durduruldu.'); break; }
    el(w,'p_ITEM_CODE').value=it.kod;
    w.BulFunc=0;
    try{ w.item_chg('KODU','\x25'); }catch(e){ log('Kod sorgulanamadı: '+e.message); break; }
    var nm=await waitFor(function(){ var x=P(); var n=x&&el(x,'p_ITEM_NAME'); return n&&n.value.trim(); },10000);
    w=P();
    if(!nm){
      hata.push(it.kod);
      log('✗ '+it.kod+' BULUNAMADI, atlandı');
      if(w){ el(w,'p_ITEM_CODE').value=''; var n2=el(w,'p_ITEM_NAME'); if(n2) n2.value=''; }
      continue;
    }
    var q=el(w,'p_QTY'); q.value=it.mik;
    try{ w.calcul('QTY'); }catch(e){}
    var qa=el(w,'p_QTY_APP'); if(qa && (!qa.value || parseFloat(qa.value)==0)) qa.value=it.mik;
    if(chk.checked && !confirm((i+1)+' / '+items.length+'\n\n'+it.kod+'  -  '+nm+'\nMiktar: '+it.mik+'\n\nBu kalem kaydedilsin mi?')){
      log('Siz durdurdunuz. '+it.kod+' kaydedilmedi, pencerede bekliyor.');
      break;
    }
    var son=(i===items.length-1);
    w.saverec(son?'S+C':'S+N');
    var kaydedildi=await waitFor(function(){ var x=P(); if(!x) return true; var c=el(x,'p_ITEM_CODE'); return c&&c.value===''; },30000);
    if(!kaydedildi){ log('✗ '+it.kod+' kaydı doğrulanamadı. Durduruldu, ekranı kontrol edin.'); break; }
    ok++;
    log('✓ '+it.kod+'  '+nm+'  : '+it.mik);
    await sleep(800);
  }
  log('BİTTİ — '+ok+' kalem eklendi.'+(hata.length?' Bulunamayan kodlar: '+hata.join(', '):''));
  btn.disabled=false;
};
})();

  };

  /* ===================== ATÖLYE İŞLERİ (WhatsApp → iş listesi → talep eşleştir/kapat → PDF rapor) =====================
     Sadece atolye.js'e girer (derle.ps1). Atölyede Sonuçlandır kullanılmaz (Fatih, 2026-12-07); her şey bu sayfada:
     "Atölyeler Şefliği" WhatsApp dışa aktarımından işler çıkarılır ve kalıcı listeye eklenir (aynı zip tekrar
     yüklenirse aynı iş ikinci kez eklenmez: ham anahtar gün|tesis|metin). Açık işler Minerva'daki açık atölye
     talepleriyle eşleştirilir (öneri sarı ön seçili; kullanıcı kontrol edip kapatır). Kapatma Sonuçlandır'ın kendi
     kapatma işleviyle yapılır (window.__snApi, derle.ps1 'api' ekleri). Rapor bu listeden alınır.
     Usta eşleşmesi ayar kodundaki "atolyeUstalar" (telefonun son 10 hanesi → {ad, atolye}); GitHub'a gitmez. */
  var AW_ISLER = "__atolyeIsler", AW_ESKI_ARSIV = "__atolyeIsArsiv";
  var AW_ATOLYELER = ["ELEKTRİK/MEKANİK", "MARANGOZHANE", "DÖŞEMEHANE", "BOYAHANE", "KAYNAKHANE"];

  function awTr(s) { return String(s || "").toLocaleUpperCase("tr-TR"); }
  function awPad(n) { return (n < 10 ? "0" : "") + n; }
  function awGun(d) { return awPad(d.getDate()) + "." + awPad(d.getMonth() + 1) + "." + d.getFullYear(); }
  function awGunNo(s) { var m = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s || ""); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) / 864e5 : null; }
  function awNoGun(n) { var d = new Date(n * 864e5); return awPad(d.getUTCDate()) + "." + awPad(d.getUTCMonth() + 1) + "." + d.getUTCFullYear(); }
  function awJson(k, bos) { try { return JSON.parse(localStorage.getItem(k) || "null") || bos; } catch (e) { return bos; } }

  /* ---------- zip (tarayıcının kendi açıcısı: DecompressionStream) ---------- */
  async function awZipMetin(buf) {
    var v = new DataView(buf), u8 = new Uint8Array(buf), son = -1;
    for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (v.getUint32(i, true) === 0x06054b50) { son = i; break; }
    if (son < 0) throw new Error("Zip dosyası okunamadı");
    var adet = v.getUint16(son + 10, true), p = v.getUint32(son + 16, true), secilen = null;
    for (var k = 0; k < adet; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      var yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true), adBoy = v.getUint16(p + 28, true),
        ekBoy = v.getUint16(p + 30, true), notBoy = v.getUint16(p + 32, true), yer = v.getUint32(p + 42, true);
      var ad = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + adBoy));
      if (/\.txt$/i.test(ad) && (!secilen || /chat/i.test(ad))) secilen = { ad: ad, yontem: yontem, boy: boy, yer: yer };
      p += 46 + adBoy + ekBoy + notBoy;
    }
    if (!secilen) throw new Error("Zip içinde sohbet (.txt) dosyası yok");
    var bas = secilen.yer + 30 + v.getUint16(secilen.yer + 26, true) + v.getUint16(secilen.yer + 28, true);
    var veri = u8.subarray(bas, bas + secilen.boy);
    if (secilen.yontem === 0) return new TextDecoder().decode(veri);
    if (secilen.yontem !== 8) throw new Error("Zip sıkıştırma türü desteklenmiyor");
    var akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(akis).text();
  }

  /* ---------- sohbet satırları → mesajlar ---------- */
  function awMesajlar(metin) {
    var ms = [], son = null;
    String(metin).replace(/\r/g, "").split("\n").forEach(function (sat) {
      var s = sat.replace(/[‎‏‪-‮﻿]/g, "").replace(/[  ]/g, " "), m, t = null, kim, yazi;
      if ((m = /^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}),\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?\]\s*(.*)$/i.exec(s))) {
        var y = +m[3]; if (y < 100) y += 2000; var h = +m[4];
        if (m[6]) { h = h % 12; if (/P/i.test(m[6])) h += 12; }
        t = new Date(y, +m[1] - 1, +m[2], h, +m[5]); s = m[7];
      } else if ((m = /^\[(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?\]\s*(.*)$/.exec(s))) {
        t = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]); s = m[6];
      } else if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s+(\d{1,2}):(\d{2})\s+-\s+(.*)$/.exec(s))) {
        t = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]); s = m[6];
      }
      if (t) {
        var k = /^([^:]{1,60}?):\s?([\s\S]*)$/.exec(s);
        if (!k) { son = null; return; } // sistem mesajı (kişi eklendi vb.)
        kim = k[1].trim(); yazi = k[2];
        son = { t: t, kim: kim, satirlar: [yazi] };
        ms.push(son);
      } else if (son) son.satirlar.push(s);
    });
    return ms;
  }

  /* ---------- kelimeler ---------- */
  var AW_BITTI = /(yap[ıi]ld[ıi]|edildi|ettirildi|de[ğg]i[şs]tirildi|de[ğg]i[şs]ti|giderildi|boyand[ıi]|kaynat[ıi]ld[ıi]|kaynatıldi|g[öo]nderildi|s[öo]k[üu]ld[üu]|s[öo]k[üu]m[üu] yap|sabitlendi|geni[şs]letildi|k[üu][çc][üu]lt[üu]ld[üu]|tak[ıi]ld[ıi]|monte edildi|bitti|tamamland[ıi]|kesildi|b[üu]k[üu]ld[üu]|onar[ıi]ld[ıi]|temizlendi|[çc]ekildi|yenilendi|d[üu]zeltildi|ayarland[ıi]|cilaland[ıi]|d[öo][şs]endi|dikildi|kolilendi|tamir edildi|teslim edildi|yerle[şs]tirildi|bak[ıi]m[ıi] yap|imal edildi|boyand)/i;
  var AW_BITMEDI = /(yap[ıi]l[ıi]yor|ba[şs]land[ıi]|ba[şs]lan[ıi]ld[ıi]|i[şs]leme al[ıi]n|devam ed|yap[ıi]lacak|edilecek|beklen|bekliyor|gerekiyor|gerekli|laz[ıi]m|yar[ıi]n|sonra yap)/i;
  var AW_DEVAM = /^(tamir|bak[ıi]m|test|de[ğg]i[şs]en|ve |ayr[ıi]ca|par[çc]a|kuru|buhar|yenisi|idareten|not )/i; // önceki işin devamı olan satır
  var AW_BOS = /^(<[^>]*>|bu mesaj silindi|this message was deleted|null|‎?görüntü dahil edilmedi)$/i;

  function awSatirTemiz(s) {
    return String(s || "").replace(/\[[İI]letildi\]/gi, "").replace(/<[^>]{1,40}>/g, "").replace(/\s+/g, " ").trim();
  }

  /* ---------- tesis ---------- */
  var AW_TESIS = [
    ["G[ÜU]NE[ŞS]\\s*(?:OTEL|MOTEL)", "GÜNEŞ OTEL"], ["ZEYT[İI]NBURNU\\s*OTEL", "ZEYTİNBURNU OTEL"],
    ["B[ÜU]Y[ÜU]K\\s*[ÇC]AMLICA", "ÇAMLICA"], ["K[ÜU][ÇC][ÜU]K\\s*[ÇC]AMLICA", "KÜÇÜK ÇAMLICA"], ["[ÇC]AMLICA", "ÇAMLICA"],
    ["DRA?GOS|DROGOS", "DRAGOS"], ["BEYKOZ", "BEYKOZ SAHİL"], ["[SŞ][AE]FA\\s*TEPE", "SAFA TEPESİ"], ["G[ÖO]ZDA[ĞG]I", "GÖZDAĞI"],
    ["SULTANBEYL[İI]", "SULTANBEYLİ"], ["FET[İI]H?\\s*PA[ŞS]A", "FETHİPAŞA"], ["[İI]PA(?![A-ZÇĞİÖŞÜ])", "İPA"],
    ["KASIMPA[ŞS]A", "KASIMPAŞA"], ["ALTIN\\s*BOYNUZ", "ALTINBOYNUZ"], ["HAL[İI][ÇC]", "HALİÇ"], ["[İI]ST[İI]NY[AE]", "İSTİNYE"],
    ["CİHANG[İI]R|CIHANGIR", "CİHANGİR"], ["G[ÜU]NG[ÖO]REN", "GÜNGÖREN"], ["BEYAZ\\s*K[ÖO][ŞS]K", "BEYAZKÖŞK"],
    ["PEMBE\\s*K[ÖO][ŞS]K", "PEMBEKÖŞK"], ["YAKUPLU", "YAKUPLU"], ["S[ÜU]LEYMAN[İI]YE", "SÜLEYMANİYE"], ["FLORYA", "FLORYA"],
    ["KARTAL", "KARTAL DEPO"], ["TUZLA", "TUZLA DEPO"], ["LEVAZIM", "LEVAZIM DEPO"], ["YOL\\s*BAKIM", "YOL BAKIM"]
  ];
  var AW_KENT = [ // "kent" geçerse kent lokantası, geçmezse sosyal tesis
    ["K[ÜU][ÇC][ÜU]K\\s*[ÇC]EKMECE", "KÜÇÜKÇEKMECE KENT", "KÜÇÜKÇEKMECE KENT"], ["ARNAVUTK[ÖO]Y", "ARNAVUTKÖY KENT", "ARNAVUTKÖY"],
    ["AVCILAR", "AVCILAR KENT", "AVCILAR"], ["GAZ[İI](?![A-ZÇĞİÖŞÜ])", "GAZİ", "GAZİ"], ["[ÇC]IRPICI|ZEYT[İI]NBURNU", "ÇIRPICI KENT", "ÇIRPICI KENT"],
    ["ESENYURT", "ESENYURT KENT", "ESENYURT KENT"], ["ESENLER", "ESENLER KENT", "ESENLER KENT"], ["BA[ĞG]CILAR", "BAĞCILAR KENT", "BAĞCILAR KENT"],
    ["SULTAN\\s*GAZ[İI]", "SULTANGAZİ KENT", "SULTANGAZİ KENT"], ["SULTAN\\s*AHMET", "SULTANAHMET KENT", "SULTANAHMET KENT"],
    ["[ÇC]APA", "ÇAPA KENT", "ÇAPA KENT"], ["[ÇC]ATALCA", "ÇATALCA KENT", "ÇATALCA KENT"], ["EY[ÜU]P", "EYÜP KENT", "EYÜP KENT"],
    ["[ŞS][İI]R[İI]NEVLER", "ŞİRİNEVLER KENT", "ŞİRİNEVLER KENT"]
  ];
  var AW_LOJ = /(L[OÖ]J[İI]ST[İI]K|M[ÜU]D[ÜU]R|MUTFAK|KANT[İI]N|YEMEKHANE|GARAJ|[ÇC]AMA[ŞS]IRHANE|KOR[İI]DOR|WC|SARK[ÜU]TER[İI]|SARKUTER|TERAS|SOYUNMA|SOYULMA|SOYMA)/;

  function awSinir(p) { return new RegExp("(^|[^A-ZÇĞİÖŞÜ0-9])(" + p + ")"); }
  /* {ad, tahmin, bas, son}: bas/son = metinde tesis adının geçtiği yer (başta geçiyorsa metinden atılır) */
  function awTesis(metin) {
    var T = awTr(metin), kent = /KENT\s*LOKANTA|KENT(?![A-ZÇĞİÖŞÜ])/.test(T), m, i;
    var adaylar = [];
    AW_KENT.forEach(function (k) { if ((m = awSinir(k[0]).exec(T))) adaylar.push({ ad: kent ? k[1] : k[2], i: m.index + m[1].length, l: m[2].length }); });
    AW_TESIS.forEach(function (k) { if ((m = awSinir(k[0]).exec(T))) adaylar.push({ ad: k[1], i: m.index + m[1].length, l: m[2].length }); });
    if (adaylar.length) {
      adaylar.sort(function (a, b) { return a.i - b.i || b.l - a.l; });
      var tekil = []; // iç içe eşleşmeler (ZEYTİNBURNU OTEL / ZEYTİNBURNU, BÜYÜK ÇAMLICA / ÇAMLICA) tek sayılır
      adaylar.forEach(function (a) { if (!tekil.some(function (b) { return a.i < b.i + b.l && b.i < a.i + a.l; })) tekil.push(a); });
      if (tekil.length > 1) tekil = tekil.filter(function (a) { return a.ad !== "FLORYA"; }); // "Florya Güneş otel" → GÜNEŞ OTEL
      var farkli = {}; tekil.forEach(function (a) { farkli[a.ad] = 1; });
      return { ad: tekil[0].ad, i: tekil[0].i, l: tekil[0].l, coklu: Object.keys(farkli).length > 1 ? Object.keys(farkli) : null };
    }
    if (/KENT\s*LOKANTA/.test(T)) return { ad: "KENT LOKANTALARI", genel: true };
    if (/SOSYAL\s*TES[İI]S/.test(T)) return { ad: "SOSYAL TESİSLER", genel: true };
    if (AW_LOJ.test(T)) return { ad: "LOJİSTİK", genel: true };
    if (/DEPO/.test(T)) return { ad: "DEPO", genel: true };
    return { ad: "LOJİSTİK", genel: true, tahmin: true };
  }

  /* ---------- sonuç metni ---------- */
  var AW_DUZELT = [
    [/makinas[ıi]n[ıi][nm]/gi, "makinesinin"], [/makinas[ıi]/gi, "makinesi"], [/makina(?![a-zçğıöşü])/gi, "makine"],
    [/rez[iı]dans/gi, "rezistans"], [/res[iı]stans/gi, "rezistans"], [/degi[şs]/gi, "değiş"], [/mentese/gi, "menteşe"],
    [/sokulup/gi, "sökülüp"], [/apat[ıi]/gi, "aparatı"], [/ruduş|rutuş/gi, "rötuş"], [/soyulma dolab|soyma dolab/gi, "soyunma dolab"],
    [/bervaz/gi, "pervaz"], [/yapildi/gi, "yapıldı"], [/alindi/gi, "alındı"], [/(\d)adet/gi, "$1 adet"], [/ısı termi[ğg]i/gi, "termiği"],
    [/(\d) Li /g, "$1'li "], [/Switch/g, "switch"]
  ];
  function awSonuc(metin, tes) {
    var s = metin;
    if (tes && !tes.genel && tes.i != null && tes.i < 4) {
      // "Dragos sosyal tesisinden gelen ...", "Altınboynuz sosyal tesis 7 adet ...", "Gözdağı'ndan gelen ..."
      var kalan = s.slice(0, tes.i) === "" || /^\s*$/.test(s.slice(0, tes.i)) ? s.slice(tes.i + tes.l) : null;
      if (kalan != null) {
        kalan = kalan.replace(/^\S*/, "")
          .replace(/^\s*(?:sosyal\s*tesis\S*|sosyaltesi\S*|sosyete\S*|kent\s*lokanta\S*|kent(?=\s)|otel\S*|motel\S*|sahil\S*|g[öo]let\S*|depo\S*|ek hizmet binas\S*)(?:\s*(?:sosyal\s*tesis\S*|kent\s*lokanta\S*))?/i, "")
          .replace(/^\s*(?:['’]?\S{0,5}?(?:d[ae]n|t[ae]n))?\s*gelen\s+/i, " ");
        if (kalan.trim().length >= 8) s = kalan;
      }
    }
    AW_DUZELT.forEach(function (d) { s = s.replace(d[0], d[1]); });
    s = s.replace(/\s+([,.])/g, "$1").replace(/\s+/g, " ").trim().replace(/[.,;:\s]+$/, "");
    if (!s) return s;
    return s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1) + ".";
  }
  function awAnahtar(s) { return awTr(s).replace(/[^A-ZÇĞİÖŞÜ0-9]/g, ""); }
  function awKelimeler(s) { var o = {}; awTr(s).split(/[^A-ZÇĞİÖŞÜ0-9]+/).forEach(function (w) { if (w.length > 2) o[w.slice(0, 4)] = 1; }); return o; }
  function awBenzer(a, b) {
    var A = awKelimeler(a), B = awKelimeler(b), ka = Object.keys(A), kb = Object.keys(B), ort = 0;
    ka.forEach(function (w) { if (B[w]) ort++; });
    return ort / Math.max(1, Math.min(ka.length, kb.length));
  }

  /* ---------- usta ---------- */
  function awUstalar() { return (window.__TP_AYAR && window.__TP_AYAR.atolyeUstalar) || {}; }
  function awKimAnahtar(kim) { var d = String(kim).replace(/\D/g, ""); return d.length >= 10 ? d.slice(-10) : awTr(kim).trim(); }
  function awUsta(kim) { var u = awUstalar()[awKimAnahtar(kim)]; return u && u.ad ? u : null; }

  /* Satırları tek işe çevir. "Altınboynuz 2 adet / Arnavutköy 1 adet / Haliç 1 adet mama sandalyesinin tamiri yapıldı"
     gibi tesis tesis adet yazılmış mesajı her tesis için ayrı işe böler. */
  function awBol(satirlar) {
    var birlesik = satirlar[0];
    for (var i = 1; i < satirlar.length; i++) {
      var s = satirlar[i];
      birlesik = AW_DEVAM.test(s) ? birlesik.replace(/[.\s]+$/, "") + ", " + s.charAt(0).toLocaleLowerCase("tr-TR") + s.slice(1) : birlesik + " " + s;
    }
    var parca = [], kalan = birlesik, m;
    while ((m = /^\s*([^\d]{3,60}?\s\d+\s*adet)\s+/i.exec(kalan)) && !awTesis(m[1]).genel) { parca.push(m[1]); kalan = kalan.slice(m[0].length); }
    if (parca.length > 1 && kalan.trim().length >= 6) return parca.map(function (p) { return p + " " + kalan; });
    return [birlesik];
  }

  /* ---------- çıkarma ---------- */
  function awCikar(metin, basNo, sonNo) {
    var sonuc = { gunler: {}, bitmedi: [], atlanan: [], kontrol: [], tekrar: [], bilinmeyen: {}, sayi: 0 };
    awMesajlar(metin).forEach(function (msg) {
      var t = new Date(msg.t.getTime()); if (t.getHours() < 6) t.setDate(t.getDate() - 1); // 06:00 kuralı
      var gun = Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5);
      if (gun < basNo || gun > sonNo) return;
      var satirlar = msg.satirlar.map(awSatirTemiz).filter(function (s) { return s && !AW_BOS.test(s); });
      if (!satirlar.length) return;
      var usta = awUsta(msg.kim), isler = [], biriken = [];
      satirlar.forEach(function (s) {
        if (!biriken.length && isler.length && AW_DEVAM.test(s)) { isler[isler.length - 1].push(s); return; }
        biriken.push(s);
        if (AW_BITTI.test(s) || AW_BITMEDI.test(s)) { isler.push(biriken); biriken = []; }
      });
      if (biriken.length) { if (isler.length) isler[isler.length - 1] = isler[isler.length - 1].concat(biriken); else isler.push(biriken); }
      isler = [].concat.apply([], isler.map(awBol));
      isler.forEach(function (is) {
        var kayit = { gun: gun, kim: msg.kim, kimA: awKimAnahtar(msg.kim), usta: usta, ham: is };
        if (AW_BITMEDI.test(is)) { sonuc.bitmedi.push(kayit); return; }
        if (!AW_BITTI.test(is)) { sonuc.atlanan.push(kayit); return; }
        if (!usta) sonuc.bilinmeyen[awKimAnahtar(msg.kim)] = msg.kim;
        var tes = awTesis(is);
        kayit.tesis = tes.ad; kayit.sonuc = awSonuc(is, tes); kayit.yapan = usta ? usta.ad : msg.kim; kayit.atolye = usta ? usta.atolye : "";
        kayit.anahtar = awAnahtar(kayit.sonuc);
        var liste = sonuc.gunler[gun] = sonuc.gunler[gun] || [];
        for (var i = 0; i < liste.length; i++) {
          if (liste[i].anahtar === kayit.anahtar && liste[i].tesis === kayit.tesis) { sonuc.tekrar.push({ gun: gun, metin: kayit.sonuc, tur: "aynı mesaj tekrar gelmiş, tek yazıldı" }); return; }
        }
        liste.some(function (e) {
          var ayniYer = e.tesis.indexOf(kayit.tesis) >= 0 || kayit.tesis.indexOf(e.tesis) >= 0; // ÇAMLICA / BÜYÜK ÇAMLICA
          var sayiA = (e.sonuc.match(/\d+/g) || []).join(","), sayiB = (kayit.sonuc.match(/\d+/g) || []).join(",");
          if (e.yapan === kayit.yapan && ayniYer && sayiA === sayiB && awBenzer(e.sonuc, kayit.sonuc) >= 0.75)
            return sonuc.tekrar.push({ gun: gun, metin: kayit.tesis + ": " + kayit.sonuc, tur: "tekrar olabilir (" + e.sonuc + ")" });
        });
        if (tes.tahmin) sonuc.kontrol.push({ gun: gun, metin: kayit.sonuc, not: "tesis yazılmamış, LOJİSTİK yazdım" });
        if (tes.coklu) sonuc.kontrol.push({ gun: gun, metin: kayit.sonuc, not: "birden çok tesis geçiyor (" + tes.coklu.join(", ") + "), satırı bölmen gerekebilir" });
        liste.push(kayit); sonuc.sayi++;
      });
    });
    return sonuc;
  }

  /* ---------- kalıcı iş listesi ---------- */
  function awIsler() {
    var l = awJson(AW_ISLER, null);
    if (!l) { // eski arşivi bir kez taşı
      l = awJson(AW_ESKI_ARSIV, []).map(function (e, i) { return { id: "e" + i + "_" + e.gun, gun: e.gun, tesis: e.tesis, is: e.is, yapan: e.yapan, atolye: e.atolye || "", durum: "acik", hk: e.gun + "|" + e.tesis + "|" + awAnahtar(e.is) }; });
      try { localStorage.setItem(AW_ISLER, JSON.stringify(l)); } catch (x) {}
    }
    return l;
  }
  function awIslerYaz(l) {
    var sinir = Math.floor(Date.now() / 864e5) - 800; // ~2 yıl
    l = l.filter(function (e) { return e.gun >= sinir; }).sort(function (x, y) { return x.gun - y.gun; });
    localStorage.setItem(AW_ISLER, JSON.stringify(l));
    return l;
  }
  /* Çıkarılan işleri listeye ekle; aynı iş (ham anahtar) varsa — kapatılmış/silinmiş olsa bile — tekrar eklenmez. */
  function awIslerEkle(r) {
    var l = awIsler(), var_ = {}, ek = 0, ayni = 0, no = Date.now();
    l.forEach(function (e) { var_[e.hk] = 1; });
    Object.keys(r.gunler).forEach(function (g) {
      r.gunler[g].forEach(function (k) {
        var hk = k.gun + "|" + k.tesis + "|" + k.anahtar;
        if (var_[hk]) { ayni++; return; }
        var_[hk] = 1; ek++;
        l.push({ id: "w" + (no++).toString(36), gun: k.gun, tesis: k.tesis, is: k.sonuc, yapan: k.yapan, atolye: k.atolye, kimA: k.kimA, durum: "acik", hk: hk });
      });
    });
    awIslerYaz(l);
    return { ek: ek, ayni: ayni };
  }
  function awIsGuncelle(id, degis) {
    var l = awIsler(); l.forEach(function (e) { if (e.id === id) Object.keys(degis).forEach(function (k) { e[k] = degis[k]; }); });
    awIslerYaz(l);
  }

  /* ---------- Minerva bağlantısı (Sonuçlandır'ın işlevleri; derle.ps1 'api' ekleri) ---------- */
  function awMinerva() {
    if (window.__awApi) return Promise.resolve(window.__awApi);
    return new Promise(function (ok, red) {
      if (typeof window.__mnvSnAc !== "function") { red(new Error("Minerva menüsü bulunamadı. Yer imine tekrar tıkla.")); return; }
      var sure = setTimeout(function () { window.__snApi = null; var p = document.getElementById("__snPanel"); red(new Error(p ? p.textContent.replace(/Kapat$/, "").replace(/^SONUÇLANDIR/, "").trim() : "Minerva cevap vermedi")); p && p.remove(); }, 15000);
      window.__snApi = function (api) { clearTimeout(sure); window.__snApi = null; window.__awApi = api; ok(api); };
      try { window.__mnvSnAc(); } catch (x) { clearTimeout(sure); red(x); }
    });
  }
  async function awTalepler(api, ilerleme) {
    if (window.__awTalep) return window.__awTalep;
    var l = await api.liste();
    for (var i = 0; i < l.length; i++) {
      ilerleme && ilerleme(i + 1, l.length);
      var f = await api.form(l[i].id);
      l[i].talep = f.aciklama || f.talimat || "";
      l[i].tesis = api.tesis({ musteri: l[i].musteri, aciklama: f.aciklama, talimat: f.talimat, isyeri: f.isyeri });
      if (/AT[ÖO]LYE/.test(awTr(l[i].tesis))) l[i].tesis = api.tesis({ musteri: l[i].musteri, aciklama: f.aciklama, talimat: f.talimat, isyeri: "" }); // iş yeri şefliğin kendisiyse müşteriden bul
      l[i].gunNo = api.tarih(l[i].tarih);
    }
    l.sort(function (a, b) { return (b.gunNo || 0) - (a.gunNo || 0) || b.fis - a.fis; });
    window.__awTalep = l;
    return l;
  }
  /* Öneri: aynı tesis + ortak kelime kökü; talep işten en çok 15 gün sonra açılmış olabilir; eşitlikte tarihi en yakın; bir talep tek işe. */
  var AW_GENEL = /^(ADET|YAPIL|EDİLD|GEREK|TAMİR|BAKIM|GELEN|SOSYA|TESİS|GİDER|DEĞİŞ|DEGİŞ|OLAN|İÇİN|BULUN|TALEP|EDİYO|EDİLM|ARIZA|ELEKT|KONTR|NOLU|OLARA|BİRİM|GÖNDE)/;
  function awKok(s) { var o = {}; awTr(s).split(/[^A-ZÇĞİÖŞÜ]+/).forEach(function (w) { if (w.length < 4) return; var k = w.slice(0, 5); AW_GENEL.test(k) || (o[k] = 1); }); return o; }
  function awOneri(isler, talepler, est) {
    var ad = [];
    isler.forEach(function (k, ix) {
      var kk = awKok(k.is);
      talepler.forEach(function (c) {
        var t = est(k.tesis, c.tesis); if (!t) return;
        if (c.gunNo != null && c.gunNo > k.gun + 15) return;
        var ck = awKok(c.talep), o = 0; Object.keys(kk).forEach(function (w) { ck[w] && o++; });
        o && ad.push({ ix: ix, id: c.id, p: 2 * o + t, g: c.gunNo == null ? 999 : Math.abs(c.gunNo - k.gun) });
      });
    });
    ad.sort(function (a, b) { return b.p - a.p || a.g - b.g; });
    var r = [], kul = {}; ad.forEach(function (a) { r[a.ix] || kul[a.id] || (r[a.ix] = a.id, kul[a.id] = 1); });
    return r;
  }
  /* ---------- PDF rapor (gizli çerçeve + yazdır, Minerva betiğindeki gibi) ---------- */
  function awRaporHtml(bas, son) {
    var isler = awIsler().filter(function (e) { return e.durum !== "silindi" && e.gun >= bas && e.gun <= son; });
    var us = awUstalar(), ters = {}; Object.keys(us).forEach(function (k) { if (us[k] && us[k].ad) ters[awTr(us[k].ad)] = us[k].atolye || ""; });
    isler.forEach(function (e) { e.at = e.atolye || ters[awTr(e.yapan)] || "DİĞER"; });
    var grup = {}; isler.forEach(function (e) { (grup[e.at] = grup[e.at] || []).push(e); });
    var sira = Object.keys(grup).sort(function (a, b) {
      var x = AW_ATOLYELER.indexOf(a), y = AW_ATOLYELER.indexOf(b); if (x < 0) x = 99; if (y < 0) y = 99;
      return x - y || grup[b].length - grup[a].length || a.localeCompare(b, "tr");
    });
    var tesisSay = {}; isler.forEach(function (e) { tesisSay[e.tesis] = (tesisSay[e.tesis] || 0) + 1; });
    var k = kacir, donem = awNoGun(bas) + (son !== bas ? " – " + awNoGun(son) : "");
    var h = '<!doctype html><html><head><meta charset="utf-8"><title>ATOLYE_ISLERI_' + awNoGun(bas).replace(/\./g, "_") + (son !== bas ? "-" + awNoGun(son).replace(/\./g, "_") : "") + '</title><style>' +
      '@page{size:A4 portrait;margin:12mm}body{font:10.5pt Calibri,Arial,sans-serif;color:#111;margin:0}' +
      'h1{font-size:15pt;color:#1F3864;margin:0 0 2px}h2{font-size:12pt;color:#fff;background:#1F4E78;padding:4px 8px;margin:14px 0 0;break-after:avoid}' +
      '.alt{color:#555;margin-bottom:8px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:3px 5px;vertical-align:top}' +
      'th{background:#D9E2F3;text-align:left}tr{break-inside:avoid}.say{text-align:center;width:42px}.tar{width:62px;white-space:nowrap}.tes{width:120px}.us{width:95px}' +
      '.ozet{display:flex;gap:10px}.ozet>div{flex:1}.top td{font-weight:bold;background:#F2F2F2}</style></head><body>' +
      '<h1>ATÖLYELER ŞEFLİĞİ – YAPILAN İŞLER RAPORU</h1><div class="alt">Dönem: <b>' + donem + '</b> · Toplam <b>' + isler.length + '</b> iş</div>';
    if (!isler.length) return h + "<p>Bu tarih aralığında arşivde iş yok.</p></body></html>";
    h += '<div class="ozet"><div><table><tr><th>Atölye</th><th>Usta</th><th class="say">İş</th></tr>';
    sira.forEach(function (a) {
      var u = {}; grup[a].forEach(function (e) { u[e.yapan] = (u[e.yapan] || 0) + 1; });
      var ad = Object.keys(u).sort(function (x, y) { return u[y] - u[x]; });
      ad.forEach(function (x, i) { h += "<tr>" + (i ? "" : '<td rowspan="' + ad.length + '"><b>' + k(a) + "</b> (" + grup[a].length + ")</td>") + "<td>" + k(x) + '</td><td class="say">' + u[x] + "</td></tr>"; });
    });
    h += '<tr class="top"><td colspan="2">TOPLAM</td><td class="say">' + isler.length + '</td></tr></table></div><div><table><tr><th>Tesis</th><th class="say">İş</th></tr>';
    Object.keys(tesisSay).sort(function (a, b) { return tesisSay[b] - tesisSay[a] || a.localeCompare(b, "tr"); }).forEach(function (t) { h += "<tr><td>" + k(t) + '</td><td class="say">' + tesisSay[t] + "</td></tr>"; });
    h += "</table></div></div>";
    sira.forEach(function (a) {
      h += "<h2>" + k(a) + " – " + grup[a].length + ' iş</h2><table><tr><th class="tar">Tarih</th><th class="tes">Tesis</th><th>Yapılan iş</th><th class="us">Usta</th></tr>';
      grup[a].sort(function (x, y) { return x.gun - y.gun; }).forEach(function (e) {
        h += '<tr><td class="tar">' + awNoGun(e.gun) + '</td><td class="tes">' + k(e.tesis) + "</td><td>" + k(e.is) + '</td><td class="us">' + k(e.yapan) + "</td></tr>";
      });
      h += "</table>";
    });
    return h + "</body></html>";
  }
  function awYazdir(html) {
    var f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    var d = f.contentWindow.document; d.open(); d.write(html); d.close();
    setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 60000); }, 300);
  }


  /* ---------- ekran ---------- */
  var AW_GIRIS = "padding:6px;font:14px Calibri,Arial,sans-serif;border:1px solid #999;border-radius:5px";
  function awDugme(id, renk, yazi) { return '<button id="' + id + '" style="margin:8px 6px 0 0;padding:9px 14px;border:0;border-radius:6px;background:' + renk + ';color:#fff;font:bold 14px Calibri,Arial,sans-serif;cursor:pointer">' + yazi + "</button>"; }
  function awTarihKutu(id, n) { var d = new Date(n * 864e5); return '<input type="date" id="' + id + '" style="' + AW_GIRIS + '" value="' + d.getUTCFullYear() + "-" + awPad(d.getUTCMonth() + 1) + "-" + awPad(d.getUTCDate()) + '">'; }
  function awTarihOku(id) { var v = document.getElementById(id).value, m = /(\d{4})-(\d{2})-(\d{2})/.exec(v); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null; }
  function awBugun() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function awKutu() {
    var e = document.getElementById("__awPanel");
    if (!e) {
      e = document.createElement("div"); e.id = "__awPanel";
      e.style.cssText = "position:fixed;top:12px;right:12px;z-index:2147483647;background:#fff;border:2px solid #00695C;border-radius:8px;padding:14px 18px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25);width:min(1180px, calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;line-height:1.45";
      document.body.appendChild(e);
    }
    return e;
  }
  var AW_ST = "padding:5px 6px;border-bottom:1px solid #E3E6EA;vertical-align:top;font-size:12.5px", AW_SH = "padding:5px 6px;border-bottom:2px solid #00695C;text-align:left;font-size:12px;color:#00695C;position:sticky;top:0;background:#fff";
  var awDurum = { mesaj: "", ozet: "" };

  function awAna() {
    var e = awKutu(), k = kacir, l = awIsler(), acik = l.filter(function (x) { return x.durum === "acik"; }), bugun = awBugun();
    var sonGun = l.length ? l[l.length - 1].gun : null, ilk = sonGun != null ? Math.min(sonGun, bugun) : bugun - 7;
    var talepler = window.__awTalep;
    var oneri = talepler && window.__awApi ? awOneri(acik, talepler, window.__awApi.est) : [];
    var opt = function (c, etiket) { var t = c.talep.length > 70 ? c.talep.slice(0, 70) + "…" : c.talep; return '<option value="' + c.id + '">' + c.fis + " · " + k(String(c.tarih).slice(0, 10)) + " · " + (etiket ? "[" + k(c.tesis) + "] · " : "") + k(t) + "</option>"; };
    var satir = acik.map(function (x, ix) {
      var sec = '<select data-aw="' + x.id + '" style="width:100%;max-width:360px;font:12.5px Calibri,Arial,sans-serif;padding:3px"><option value="">— talep seç —</option>';
      if (talepler && window.__awApi) {
        var ay = talepler.filter(function (c) { return window.__awApi.est(x.tesis, c.tesis); }), dg = talepler.filter(function (c) { return ay.indexOf(c) < 0; });
        sec += (ay.length ? '<optgroup label="' + k(x.tesis) + ' talepleri">' + ay.map(function (c) { return opt(c); }).join("") + "</optgroup>" : '<option value="" disabled>(bu tesiste açık talep yok)</option>') +
          (dg.length ? '<optgroup label="Diğer tesisler">' + dg.map(function (c) { return opt(c, 1); }).join("") + "</optgroup>" : "");
      }
      sec += '<option value="TALEPSIZ">✖ Talep açılmayacak (listeden çıkar, rapora girer)</option><option value="SIL">🗑 Yanlış kayıt (sil)</option></select>';
      return '<tr><td style="' + AW_ST + ';white-space:nowrap">' + awNoGun(x.gun) + '</td><td style="' + AW_ST + '"><input data-awt="' + x.id + '" value="' + k(x.tesis) + '" style="width:120px;font:bold 12.5px Calibri,Arial,sans-serif;border:1px solid #ddd;padding:2px"></td>' +
        '<td style="' + AW_ST + '"><textarea data-awi="' + x.id + '" rows="2" style="width:100%;min-width:260px;font:12.5px Calibri,Arial,sans-serif;border:1px solid #ddd;padding:2px;resize:vertical">' + k(x.is) + '</textarea></td><td style="' + AW_ST + ';white-space:nowrap">' + k(x.yapan) + '</td><td style="' + AW_ST + '">' + sec + "</td></tr>";
    }).join("");
    e.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><div style="font-weight:bold;color:#00695C;font-size:17px">💬 ATÖLYE İŞLERİ</div><a href="#" id="__awKapat" style="color:#1F4E78">Kapat</a></div>' +
      (awDurum.mesaj ? '<div style="margin:6px 0;padding:6px 8px;background:#E8F5E9;border-radius:5px">' + awDurum.mesaj + "</div>" : "") + awDurum.ozet +
      '<div style="display:flex;gap:18px;flex-wrap:wrap;align-items:flex-end;margin-top:6px;padding:8px;background:#F4F8F7;border-radius:6px"><div><b>1) WhatsApp\'tan ekle</b><div style="font-size:12px;color:#555">"Atölyeler Şefliği" → Dışa aktar → Medya olmadan. Aynı zip tekrar yüklenebilir, aynı iş iki kez eklenmez.</div>' +
      '<input type="file" id="__awDosya" accept=".zip,.txt" style="margin-top:4px"> ' + awTarihKutu("__awBas", ilk) + " – " + awTarihKutu("__awSon", bugun) + " " + awDugme("__awCikar", "#00695C", "İşleri ekle") + "</div>" +
      '<div><b>3) Rapor (PDF)</b><div style="margin-top:4px">' + awTarihKutu("__awRBas", bugun - 6) + " – " + awTarihKutu("__awRSon", bugun) + "</div>" + awDugme("__awRapor", "#1F4E78", "📄 PDF") + awDugme("__awBuAy", "#6B7280", "Bu ay") + awDugme("__awGecenAy", "#6B7280", "Geçen ay") + "</div></div>" +
      '<div style="margin-top:12px"><b>2) Açık işler: ' + acik.length + "</b> " +
      (talepler ? '<span style="color:#555;font-size:12.5px">· Minerva\'da açık atölye talebi: <b>' + talepler.length + "</b>. Sarı olanlar öneri: kontrol et, yanlışsa değiştir ya da boşalt.</span> " + awDugme("__awYenile", "#6B7280", "↻ Talepleri yenile")
        : awDugme("__awGetir", "#B26A00", "🔗 Minerva'dan açık talepleri getir")) + "</div>" +
      (acik.length ? '<div style="max-height:52vh;overflow:auto;margin-top:6px;border:1px solid #E3E6EA;border-radius:6px"><table style="border-collapse:collapse;width:100%"><tr><th style="' + AW_SH + '">Tarih</th><th style="' + AW_SH + '">Tesis</th><th style="' + AW_SH + '">Yapılan iş</th><th style="' + AW_SH + '">Usta</th><th style="' + AW_SH + '">Talep</th></tr>' + satir + "</table></div>" + awDugme("__awKapatSec", "#2E7D32", "✔ Seçilenleri kapat")
        : '<div style="color:#555;margin-top:6px">Açık iş yok.</div>') +
      '<div style="font-size:12px;color:#777;margin-top:8px">Listede toplam ' + l.length + " iş (kapanan " + l.filter(function (x) { return x.durum === "kapali"; }).length + ", talepsiz " + l.filter(function (x) { return x.durum === "talepsiz"; }).length + ").</div>";
    oneri.forEach(function (id, ix) { if (!id) return; var s = e.querySelector('[data-aw="' + acik[ix].id + '"]'); s && (s.value = id, s.style.background = "#FFF4CC", s.title = "Öneri – kontrol et"); });
    document.getElementById("__awKapat").onclick = function () { e.remove(); return false; };
    Array.prototype.forEach.call(e.querySelectorAll("[data-awt]"), function (t) { t.onchange = function () { awIsGuncelle(t.getAttribute("data-awt"), { tesis: awTr(t.value).trim() }); }; });
    Array.prototype.forEach.call(e.querySelectorAll("[data-awi]"), function (t) { t.onchange = function () { awIsGuncelle(t.getAttribute("data-awi"), { is: t.value.trim() }); }; });
    Array.prototype.forEach.call(e.querySelectorAll("[data-aw]"), function (s) { s.onchange = function () { s.style.background = ""; s.title = ""; }; });
    function ay(fark) {
      var d = new Date(); d = new Date(d.getFullYear(), d.getMonth() + fark, 1);
      document.getElementById("__awRBas").outerHTML = awTarihKutu("__awRBas", Date.UTC(d.getFullYear(), d.getMonth(), 1) / 864e5);
      document.getElementById("__awRSon").outerHTML = awTarihKutu("__awRSon", Date.UTC(d.getFullYear(), d.getMonth() + 1, 0) / 864e5);
    }
    document.getElementById("__awBuAy").onclick = function () { ay(0); };
    document.getElementById("__awGecenAy").onclick = function () { ay(-1); };
    document.getElementById("__awRapor").onclick = function () {
      var b = awTarihOku("__awRBas"), s = awTarihOku("__awRSon"); if (b == null || s == null || s < b) { alert("Tarih aralığını kontrol et."); return; }
      awYazdir(awRaporHtml(b, s));
    };
    document.getElementById("__awCikar").onclick = async function () {
      var f = document.getElementById("__awDosya").files[0], b = awTarihOku("__awBas"), s = awTarihOku("__awSon");
      if (!f) { alert("Önce zip dosyasını seç."); return; }
      if (b == null || s == null || s < b) { alert("Tarih aralığını kontrol et."); return; }
      try {
        var buf = await f.arrayBuffer(), metin = /\.zip$/i.test(f.name) ? await awZipMetin(buf) : new TextDecoder().decode(buf);
        var r = awCikar(metin, b, s), x = awIslerEkle(r);
        awDurum.mesaj = awNoGun(b) + (s !== b ? " – " + awNoGun(s) : "") + ": <b>" + x.ek + "</b> yeni iş eklendi" + (x.ayni ? ", <b>" + x.ayni + "</b> iş zaten listedeydi" : "") + ".";
        awDurum.ozet = awOzet(r);
        awAna();
      } catch (x) { alert("Dosya okunamadı: " + x.message); }
    };
    var getir = async function () {
      var b = this; b.disabled = true; window.__awTalep = null;
      try {
        var api = await awMinerva();
        await awTalepler(api, function (i, n) { b.textContent = "Talepler okunuyor… " + i + " / " + n; });
        awAna();
      } catch (x) { b.disabled = false; b.textContent = "🔗 Minerva'dan açık talepleri getir"; alert("Talepler alınamadı: " + x.message); }
    };
    var g1 = document.getElementById("__awGetir"); g1 && (g1.onclick = getir);
    var g2 = document.getElementById("__awYenile"); g2 && (g2.onclick = getir);
    var ks = document.getElementById("__awKapatSec"); ks && (ks.onclick = function () { awKapat(e, acik); });
    var uk = document.getElementById("__awUKaydet"); uk && (uk.onclick = awUstaKaydet);
    var oz = document.getElementById("__awOzetKapat"); oz && (oz.onclick = function () { awDurum.ozet = ""; awAna(); return false; });
  }

  async function awKapat(e, acik) {
    var sec = [], kul = {}, hata = "";
    Array.prototype.forEach.call(e.querySelectorAll("[data-aw]"), function (s) {
      if (!s.value) return;
      var x = acik.filter(function (z) { return z.id === s.getAttribute("data-aw"); })[0]; if (!x) return;
      if (s.value === "TALEPSIZ" || s.value === "SIL") { sec.push({ x: x, d: s.value }); return; }
      if (kul[s.value]) hata = "Aynı talep iki farklı işe seçilmiş, kontrol et."; kul[s.value] = 1;
      sec.push({ x: x, c: (window.__awTalep || []).filter(function (c) { return c.id === s.value; })[0] });
    });
    if (hata) { alert(hata); return; }
    if (!sec.length) { alert("Hiç seçim yapılmadı."); return; }
    var kapanacak = sec.filter(function (z) { return z.c; }).length;
    if (kapanacak && !confirm(kapanacak + " talep Minerva'da sonuçlandırılacak. Devam edilsin mi?")) return;
    var api = kapanacak ? await awMinerva() : null, sonuc = [];
    for (var i = 0; i < sec.length; i++) {
      var z = sec[i];
      if (!z.c) { awIsGuncelle(z.x.id, { durum: z.d === "SIL" ? "silindi" : "talepsiz" }); sonuc.push({ z: z, d: z.d === "SIL" ? "Silindi" : "Talepsiz kapatıldı", renk: "#555" }); continue; }
      e.innerHTML = '<div style="font-weight:bold;color:#00695C">Kapatılıyor… ' + (i + 1) + " / " + sec.length + "</div><div>" + z.c.fis + " – " + kacir(z.x.is) + '</div><div style="color:#555;font-size:12.5px;margin-top:6px">Bitene kadar bu sayfayı kapatma.</div>';
      var rs;
      try { rs = await api.kapat(z.c.id, z.x.is + " (" + z.x.yapan + ")"); } catch (x) { rs = { durum: "hata", not: x.message }; }
      if (rs.durum !== "tamam" && rs.durum !== "zaten" && (await api.statu(z.c.id)) === "T") rs = { durum: "tamam" };
      if (rs.durum === "tamam" || rs.durum === "zaten") {
        awIsGuncelle(z.x.id, { durum: "kapali", fis: z.c.fis, tid: z.c.id, kapanis: awBugun() });
        (window.__snKapali = window.__snKapali || {})[z.c.id] = 1;
        window.__awTalep = (window.__awTalep || []).filter(function (c) { return c.id !== z.c.id; });
      }
      sonuc.push({ z: z, d: rs.durum === "tamam" ? "✔ Sonuçlandırıldı" : rs.durum === "zaten" ? "Zaten kapalıydı" : "✖ " + (rs.not || "Hata"), renk: rs.durum === "tamam" ? "#2E7D32" : rs.durum === "zaten" ? "#B26A00" : "#C00000" });
    }
    awDurum.mesaj = '<table style="border-collapse:collapse;width:100%">' + sonuc.map(function (s) {
      return '<tr><td style="' + AW_ST + '">' + kacir(s.z.x.tesis) + " – " + kacir(s.z.x.is) + '</td><td style="' + AW_ST + ';font-weight:bold">' + (s.z.c ? s.z.c.fis : "–") + '</td><td style="' + AW_ST + ";color:" + s.renk + ';font-weight:bold">' + s.d + "</td></tr>";
    }).join("") + "</table>";
    awAna();
  }

  function awOzet(r) {
    var k = kacir, bil = Object.keys(r.bilinmeyen);
    function blok(baslik, renk, liste, f) {
      if (!liste.length) return "";
      return '<div style="margin-top:6px;font-weight:bold;color:' + renk + '">' + baslik + " (" + liste.length + ')</div><ul style="margin:2px 0;padding-left:20px;font-size:12.5px">' + liste.map(function (x) { return "<li>" + f(x) + "</li>"; }).join("") + "</ul>";
    }
    var kim = function (x) { return k(x.usta ? x.usta.ad : x.kim); };
    var h = (bil.length ? '<div style="margin:6px 0;padding:8px;border:1px solid #C00000;border-radius:6px;background:#FFF4F4"><b style="color:#C00000">Tanınmayan gönderen (' + bil.length + ")</b> – ustayı ve atölyesini yaz, kaydet:" +
        bil.map(function (n, i) { return '<div style="margin-top:6px" data-awk="' + k(n) + '">' + k(r.bilinmeyen[n]) + ' → <input id="__awUA' + i + '" placeholder="Usta (ör. B.BAYIR)" style="' + AW_GIRIS + ';width:150px"> <input id="__awUT' + i + '" list="__awAtList" placeholder="Atölye" style="' + AW_GIRIS + ';width:170px"></div>'; }).join("") +
        '<datalist id="__awAtList">' + AW_ATOLYELER.map(function (a) { return '<option value="' + a + '">'; }).join("") + "</datalist>" + awDugme("__awUKaydet", "#C00000", "Ustaları kaydet") + "</div>" : "") +
      blok("Kontrol et", "#B26A00", r.kontrol, function (x) { return awNoGun(x.gun) + " – " + k(x.metin) + " <i>(" + k(x.not) + ")</i>"; }) +
      blok("Tekrar olabilir", "#B26A00", r.tekrar, function (x) { return awNoGun(x.gun) + " – " + k(x.metin) + " <i>(" + k(x.tur) + ")</i>"; }) +
      blok("Eklenmeyen işler (bitmemiş)", "#555", r.bitmedi, function (x) { return awNoGun(x.gun) + " – " + kim(x) + ": " + k(x.ham); }) +
      blok("İş olmayan mesajlar", "#888", r.atlanan, function (x) { return awNoGun(x.gun) + " – " + kim(x) + ": " + k(x.ham); });
    return h ? '<details open style="margin:6px 0;padding:6px 8px;border:1px solid #E3E6EA;border-radius:6px"><summary style="cursor:pointer;font-weight:bold">Son eklemenin notları</summary>' + h + '<div style="text-align:right"><a href="#" id="__awOzetKapat" style="color:#1F4E78;font-size:12px">Notları gizle</a></div></details>' : "";
  }
  function awUstaKaydet() {
    var ayar = window.__TP_AYAR || {}, us = ayar.atolyeUstalar = ayar.atolyeUstalar || {}, yeni = {}, n = 0;
    Array.prototype.forEach.call(document.querySelectorAll("[data-awk]"), function (d, i) {
      var key = d.getAttribute("data-awk"), ad = awTr(document.getElementById("__awUA" + i).value).trim(), at = awTr(document.getElementById("__awUT" + i).value).trim();
      if (ad) { us[key] = { ad: ad, atolye: at }; yeni[key] = us[key]; n++; }
    });
    if (!n) { alert("En az bir usta adı yaz."); return; }
    window.__TP_AYAR = ayar; localStorage.setItem(AYAR_ANAHTAR, JSON.stringify(ayar));
    var l = awIsler(); l.forEach(function (x) { if (x.kimA && yeni[x.kimA]) { x.yapan = yeni[x.kimA].ad; x.atolye = yeni[x.kimA].atolye; } }); awIslerYaz(l);
    awDurum.ozet = ""; awDurum.mesaj = n + " usta kaydedildi, listedeki işleri güncellendi."; awAna();
  }

  window.__tpAtolyeWA = function () { awDurum = { mesaj: "", ozet: "" }; awAna(); };
  window.__tpAtolyeWA_test = { cikar: awCikar, ekle: awIslerEkle, isler: awIsler, zip: awZipMetin, rapor: awRaporHtml, oneri: awOneri };

  /* MİNERVA (mevcut/minerva_yer_imi.js, birebir) */
  function minervaCalistir() {
!function(){var e=function(){!function(){var e=new Date,t=["KASIMPAŞA","ALTINBOYNUZ","AVCILAR","GAZİ SOSYAL TESİSLERİ","ESENYURT KENT LOKANTASI","AVCILAR KENT LOKANTASI","PEMBEKÖŞK","BOĞAZKÖY","SULTANGAZİ KENT LOKANTASI","KÜÇÜKÇEKMECE KENT LOKANTASI","ARNAVUTKÖY KENT LOKANTASI","ARNAVUTKÖY","BAĞCILAR KENT LOKANTASI","HİSARÜSTÜ","SULTANAHMET KENT LOKANTASI","ÇAPA KENT LOKANTASI","CİHANGİR","GÜNGÖREN","ESENLER KENT LOKANTASI","ZEYTİNBURNU ÇIRPICI KENT LOKANTASI","ŞİRİNEVLER KENT LOKANTASI"],n=[["HİSAR\\s*ÜSTÜ","HİSARÜSTÜ"],["ÇAPA","ÇAPA KENT LOKANTASI"],["BAĞCILAR","BAĞCILAR KENT LOKANTASI"],["AVCILAR","AVCILAR KENT LOKANTASI"],["KÜÇÜK\\s*ÇEKMECE|K\\.\\s*ÇEKMECE","KÜÇÜKÇEKMECE KENT LOKANTASI"],["SULTAN\\s*AHMET","SULTANAHMET KENT LOKANTASI"],["SULTAN\\s*GAZİ","SULTANGAZİ KENT LOKANTASI"],["ARNAVUTKÖY","ARNAVUTKÖY KENT LOKANTASI"],["ESENYURT","ESENYURT KENT LOKANTASI"],["SİLİVRİ","SİLİVRİ KENT LOKANTASI"],["EYÜP","EYÜP KENT LOKANTASI"],["ÇATALCA","ÇATALCA KENT LOKANTASI"],["ZEYTİNBURNU|ÇIRPICI","ZEYTİNBURNU ÇIRPICI KENT LOKANTASI"],["ESENLER","ESENLER KENT LOKANTASI"],["ŞİRİNEVLER","ŞİRİNEVLER KENT LOKANTASI"]],a=[["HİSAR\\s*ÜSTÜ","HİSARÜSTÜ"],["ESENYURT","ESENYURT KENT LOKANTASI"],["SULTAN\\s*GAZİ","SULTANGAZİ KENT LOKANTASI"],["KASIMPAŞA","KASIMPAŞA"],["ALTIN\\s*BOYNUZ","ALTINBOYNUZ"],["PEMBE\\s*K[ÖO][ŞS]K","PEMBEKÖŞK"],["BOĞAZKÖY","BOĞAZKÖY"],["CİHANGİR","CİHANGİR"],["GÜNGÖREN","GÜNGÖREN"],["GAZİ","GAZİ SOSYAL TESİSLERİ"],["FLORYA","FLORYA"],["İSTİNYE","İSTİNYE"],["HALİÇ","HALİÇ"],["KIR\\s*KAHVESİ","KIR KAHVESİ"],["BEYAZ\\s*KÖŞK","BEYAZKÖŞK"],["TOPKAPI","TOPKAPI"],["YAKUPLU","YAKUPLU"],["SAFA\\s*TEPESİ","SAFA TEPESİ"],["DENİZ\\s*KÖŞK","AVCILAR DENİZKÖŞK"],["ŞİRİNEVLER","ŞİRİNEVLER KENT LOKANTASI"],["ZEYTİNBURNU","ZEYTİNBURNU OTEL"],["GÜNEŞ\\s*(OTEL|MOTEL)","GÜNEŞ OTEL"]],r=[[/ALA\s*KART/,"Alakart"],[/İDEAL/,"İDEAL"],[/ŞAHİN\s*TEPE|Ş\.\s*TEPE/,"ŞAHİN TEPESİ"],[/KIR\s*BAHÇE/,"KIR BAHÇESİ"],[/İDARİ/,"İDARİ BİNA"],[/PASTANE|PASTA\s*(ODASI|İMALAT|ATÖLYE)/,"PASTANE"],[/SAHİL/,"SAHİL CAFE"],[/PLAJ/,"PLAJ"],[/OTOPARK/,"OTOPARK"],[/ÇOCUK\s*PARK|OYUN\s*PARK/,"ÇOCUK PARKI"],[/KAFETERYA/,"KAFETERYA"],[/ÇAY\s*BAHÇE/,"ÇAY BAHÇESİ"],[/DÜĞÜN\s*SALON/,"DÜĞÜN SALONU"],[/HAVUZLU\s*BAHÇE/,"HAVUZLU BAHÇE"],[/HAVUZ\s*MUTFA/,"HAVUZ MUTFAK"],[/HAVUZ/,"HAVUZ"]],i=["Alakart","İDEAL","ŞAHİN TEPESİ","KIR BAHÇESİ","SAHİL CAFE","PASTANE","HAVUZLU BAHÇE","İDARİ BİNA","HAVUZ MUTFAK","HAVUZ","PLAJ","KAFETERYA","ÇAY BAHÇESİ","DÜĞÜN SALONU","ÇOCUK PARKI","OTOPARK"];function l(e){return String(e||"").toLocaleUpperCase("tr-TR").replace(/\s+/g," ").trim()}function o(e){return String(e||"").replace(/ /g," ").replace(/\s+/g," ").trim()}function s(e){return(e<10?"0":"")+e}function c(e){return s(e.getDate())+"."+s(e.getMonth()+1)+"."+e.getFullYear()}function u(e){var t=/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/.exec(e||"");return t?Date.UTC(+t[3],+t[2]-1,+t[1])/864e5+25569:null}function d(e,t){var n="windows-1254",a=/charset=([\w-]+)/i.exec(t||""),r=new TextDecoder("latin1").decode(e.slice(0,3e3)),i=/charset=["']?([\w-]+)/i.exec(r);a?n=a[1]:i&&(n=i[1]);try{return new TextDecoder(n).decode(e)}catch(t){return new TextDecoder("windows-1254").decode(e)}}function f(e){var t=(new DOMParser).parseFromString(e,"text/html"),n=t.querySelector("tr.th1"),a={};function r(e,t){return void 0!==a[e]?a[e]:t}n&&Array.prototype.forEach.call(n.cells,function(e,t){a[l(e.textContent)]=t});var i=r("TARİH",1),s=(r("ID",3),r("FİŞ NO",4)),c=r("MÜŞTERİ ADI",12),u=r("STATÜ",13),d=[];Array.prototype.forEach.call(t.querySelectorAll("tr[onclick*='codeedit']"),function(e){var t=/codeedit\('?(\d+)/.exec(e.getAttribute("onclick")),n=e.cells;if(t&&!(n.length<5)){var a=o(n[s]&&n[s].textContent),r=/(\d+)\s*$/.exec(a);d.push({id:t[1],tarih:o(n[i]&&n[i].textContent),fis:r?+r[1]:a,musteri:o(n[c]&&n[c].textContent),statu:o(n[u]&&n[u].textContent)})}});var f=/Toplam Kay\S* Say\S*\s*:\s*([\d.,]+)/.exec(t.body?t.body.textContent:"");return{satirlar:d,toplam:f?+f[1].replace(/[.,]/g,""):d.length}}function m(e,t){if("SELECT"!==e.tagName)return o(e.getAttribute("value")||e.value);var n=e.querySelector("option[selected]");if(!n&&e.name){var a=e.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),r=new RegExp("\\."+a+"\\.value\\s*=\\s*[\"']([^\"']*)[\"']").exec(t);r&&(n=Array.prototype.find.call(e.options,function(e){return e.value===r[1]}))}return n||1!==e.options.length||(n=e.options[0]),n?o(n.textContent):""}function p(e){for(var t="",n=e.firstChild;n;n=n.nextSibling)3===n.nodeType&&(t+=n.nodeValue);return t}function g(e){for(var t=(new DOMParser).parseFromString(e,"text/html").querySelectorAll("*"),n="",a={aciklama:"",talimat:"",isyeri:""},r=0;r<t.length;r++){var i=t[r],s=i.tagName;if("TEXTAREA"===s)"A"!==n||a.aciklama?"T"!==n||a.talimat||(a.talimat=o(i.value||i.textContent),n=""):(a.aciklama=o(i.value||i.textContent),n="");else if("SELECT"===s||"INPUT"===s){var c=(i.getAttribute("type")||"text").toLowerCase();"Y"!==n||a.isyeri||"SELECT"!==s&&"text"!==c||(a.isyeri=m(i,e),n="")}else{var u=l(0===i.children.length||/^(TD|TH|LEGEND|LABEL)$/.test(s)?i.textContent:p(i)).replace(/\s*:$/,"");"AÇIKLAMA"===u?n="A":"SERVİS TALİMATI"===u?n="T":"İŞ YERİ"===u&&(n="Y")}}var d=function(e){return!e||e.replace(/[\s.\-_,]/g,"").length<3};return a.formAciklama=a.aciklama,d(a.aciklama)&&(a.aciklama=d(a.talimat)?"":a.talimat),a}var A=[[/makinas[ıi]n[ıi]n/g,"makinesinin"],[/makinas[ıi]n/g,"makinesin"],[/makinas[ıi]/g,"makinesi"],[/makinalar/g,"makineler"],[/makinaya/g,"makineye"],[/makinada/g,"makinede"],[/makina(?![a-zçğıöşü])/g,"makine"],[/şart[ae][lr]/g,"şalter"],[/fayas/g,"fayans"],[/lokants/g,"lokantas"],[/musfak/g,"mutfak"],[/teeas/g,"teras"],[/sağlamtır/g,"sağlamlaştır"],[/sırısında/g,"sırasında"],[/(\d)bir(?![a-zçğıöşü])/g,"$1"],[/ızgaranında/g,"ızgarasında"],[/birtanesi/g,"biri"],[/bir tanesi/g,"biri"],[/kapaklarınının/g,"kapaklarının"],[/musluğun etrafı/g,"musluğunun etrafı"],[/([a-zçğıöşü]{3,}(?:ması|mesi))gerek/g,"$1 gerek"],[/kentde/g,"kentte"],[/wc ?de ?ki/g,"WC'deki"],[/wc ?de(?![a-zçğıöşü])/g,"WC'de"],[/(?:^|\s)wc(?![a-zçğıöşü'])/g," WC"],[/(?:^|\s)led(?![a-zçğıöşü])/g," LED"],[/(?:^|\s)ups(?![a-zçğıöşü])/g," UPS"],[/([a-zçğıöşü]+(?:d[ae]|t[ae])) ki(?![a-zçğıöşü])/g,"$1ki"],[/ş\. ?tepesi/g,"şahin tepesi"],[/hal[eı] getiril/g,"hale getiril"],[/tekrardan/g,"tekrar"],[/sütün/g,"sütun"],[/değişmesi gerek/g,"değiştirilmesi gerek"],[/değişimini talep ediyoruz/g,"değiştirilmesi gerekiyor"],[/değişimi gerek/g,"değiştirilmesi gerek"],[/(\d+) tane(?![a-zçğıöşü])/g,"$1 adet"],[/b[ıi]rast ?ch[iı]l+er/g,"blast chiller"]],E=[[/(bakıl|kontrol edil)ıp gerekli (müdahalenin|işlemin|işlemlerin|onarımın) yapılması/g,"$1ması"],[/gerekli (müdahalenin|işlemin|işlemlerin|onarımın) yapılması/g,"müdahale edilmesi"],[/(acil|ivedi) ?(olarak|şekilde)/g,"acil"],[/ivedilikle/g,"acil"],[/en kısa (sürede|zamanda)/g,"acil"],[/(?:^|\s)(lütfen|bilgilerinize|bilginize|arz ederim|arz ederiz|saygılarımla|tarafımızca)(?![a-zçğıöşü])/g,""],[/mevcut olan /g,""],[/ (yaşanmaktadır|bulunmaktadır|mevcuttur)/g," var"],[/ olmaktadır/g," oluyor"],[/ (ile ilgili|konusunda) /g," "],[/ durumdadır/g,""],[/ (görülmektedir|tespit edilmiştir)/g,""],[/ (yapmaktadır|etmektedir)/g,function(e,t){return"yapmaktadır"===t?" yapıyor":" ediyor"}],[/ ([a-zçğıöşü]+?)(ma|me)(ktadır|ktedir)(?![a-zçğıöşü])/g,function(e,t){return" "+function(e){/(m[ae])$/.test(e)&&e.length;var t=e;/[aeıioöuü]$/.test(t)&&(t=t.slice(0,-1));var n=(t.match(/[aeıioöuü](?=[^aeıioöuü]*$)/)||["e"])[0];return t+{a:"ı","ı":"ı",e:"i",i:"i",o:"u",u:"u","ö":"ü","ü":"ü"}[n]+"yor"}(t)}]],h={"ını":"ı",ini:"i",unu:"u","ünü":"ü"},y={"boyanması":"Boyanacak yerler","yapılması":"Yapılacaklar","değiştirilmesi":"Değiştirilecekler","onarılması":"Onarılacaklar",tamiri:"Onarılacaklar","takılması":"Takılacaklar",temizlenmesi:"Temizlenecekler","sökülmesi":"Sökülecekler","kontrol edilmesi":"Kontrol edilecekler","bakılması":"Bakılacaklar","montajı":"Montajı yapılacaklar"};function T(e){var t=o(e);if(!t||"(AÇIKLAMA OKUNAMADI)"===t)return t;t=(t=t.toLocaleLowerCase("tr-TR").replace(/[’`´]/g,"'")).replace(/\s+([,.;:!?])/g,"$1").replace(/([,;])(?=[^\s\d])/g,"$1 ").replace(/\.(?=[a-zçğıöşü]{2})/g,". "),A.forEach(function(e){t=t.replace(e[0],e[1])}),t=t.replace(/\s+/g," ").trim(),E.forEach(function(e){t=t.replace(e[0],e[1])}),t=t.replace(/\s+/g," ").trim();var n=new RegExp("^(gazi|çapa|sultan ?ahmet|hisar ?üstü|arnavutköy|kasımpaşa|altın ?boynuz|pembe ?köşk|boğazköy|cihangir|güngören|avcılar|bağcılar|küçük ?çekmece|esenyurt|sultan ?gazi|florya|istinye|haliç|yakuplu|zeytinburnu)\\s+(kent\\s+lokant\\S*|kent\\S*|sosyal\\s+tesis\\S*|tesis\\S*)(\\s+ki)?[\\s,]+"),a=t.replace(n,"");a.length>=10&&(t=a);var r=function(e){var t=e.replace(/[.\s]+$/,"").replace(/\s+(gerekiyor|gerekli|gerek|lazım|gerekmektedir|rica olunur)$/,""),n=t.split(/\s*(?:-|–|;|\s\/\s)\s*(?=[a-zA-Zçğıöşü0-9+])/).map(function(e){return e.trim()}).filter(Boolean);if(n.length<3){var a=t.split(/\s*,\s*/);if(!(a.length>=3))return null;n=a}var r={};n.forEach(function(e){Object.keys(y).forEach(function(t){e!==t&&e.slice(-t.length-1)!==" "+t||(r[t]=(r[t]||0)+1)})});var i=Object.keys(r).sort(function(e,t){return r[t]-r[e]})[0];if(!i||r[i]<Math.ceil(.6*n.length))return null;var l=n.map(function(e){var t=e.slice(-i.length-1)===" "+i?e.slice(0,-i.length-1):e;return(t=(t=(t=t.replace(/^(tesis|tesisin|tesisteki)\s+/,"")).replace(/(s[ıiuü])n[ıiuü]n$/,"$1").replace(/(lar|ler)([ıi])n[ıi]n$/,"$1$2")).replace(/([^aeıioöuü])([ıiuü])n[ıiuü]n$/,"$1$2")).trim()}).filter(Boolean);return y[i]+": "+l.join(", ")+"."}(t);return r?r.charAt(0).toLocaleUpperCase("tr-TR")+r.slice(1):(t=(t=(t=(t=(t=(t=t.replace(/([a-zçğıöşü]+)(ını|ini|unu|ünü) talep ed\S*/g,function(e,t,n){return t+h[n]+" gerekiyor"})).replace(/((?:ması|mesi|ılması|ilmesi)\s+)(rica olunur|talep ed\S*|lazım|gerekmektedir|gereklidir|gerekli|gerek)(?![a-zçğıöşü])/g,"$1gerekiyor")).replace(/(?:^|\s)(rica olunur|talep ediyoruz|talep edilmektedir)(?=[.,]?\s*$)/g,"")).replace(/(bakılması|kontrol edilmesi|onarılması|boyanması|yapılması|değiştirilmesi)\s*\.?$/,"$1 gerekiyor")).replace(/([a-zçğıöşü]*(?:yor|mış|miş|muş|müş|ıyor|iyor|ık|ik|uk|ük|lı|li|lu|lü|mevcut|yok|var|üzere))\s+(acil\s+)?(bakılması|kontrol edilmesi|onarılması|izole edilmesi|değiştirilmesi|yapılması|boyanması)/g,"$1, $2$3")).replace(/\s+([,.])/g,"$1").replace(/,\s*,/g,",").replace(/[,\s]+$/,"").replace(/\.{2,}/g,".").trim(),/[.!?]$/.test(t)||(t+="."),t=t.replace(/(^|[.!?]\s+)([a-zçğıöşü])/g,function(e,t,n){return t+n.toLocaleUpperCase("tr-TR")}))}function S(e){return new RegExp("(^|[^A-ZÇĞİÖŞÜÂÎÛ0-9])("+e+")")}function v(e,t){var r=l(e);if(!r)return null;var i=/KENT LOKANTALARI\s*\(([^)]+)\)/.exec(r);if(i&&(r=i[1]+" KENT LOKANTASI"),S("KENT(?!SEL)").test(r))for(var o=0;o<n.length;o++)if(S(n[o][0]).test(r))return n[o][1];for(var s=0;s<a.length;s++)if(S(a[s][0]).test(r))return a[s][1];return t?/BAKIM ŞEFL|TESİSLER ŞEFL|TESİSLER MÜD|BAKIM ONARIM/.test(r)?null:r.replace(/^[A-ZÇĞİÖŞÜ0-9]{1,4}\s*-\s*/,"").replace(/\s*SOSYAL\s*TES[İI]S\S*\s*$/,"").trim()||null:null}function k(e){var t=v(e.aciklama,!1)||v(e.talimat,!1);return t?(e.kaynak="açıklama",t):(t=v(e.isyeri,!0))?(e.kaynak="iş yeri",t):(e.kaynak="müşteri",(/TES[İI]S|LOKANTA|SALON|OTEL|K[ÖO][ŞS]K|FLORYA/.test(l(e.musteri))||v(e.musteri,!1))&&v(e.musteri,!0)||"TESİSİ BELİRLENEMEDİ")}function x(e){for(var t=l(e),n=0;n<r.length;n++)if(r[n][0].test(t))return r[n][1];return"GENEL"}var b=["TESİS","TESİSİN","TESİSTE","TESİSTEKİ","GENEL","GENELİNDE","TÜM","BÜTÜN","BİR","İKİ","ÜÇ","YENİ","ESKİ","DIŞ","İÇ","ÜST","ALT","ACİL","LÜTFEN","MEVCUT","KIRIK","ARIZALI","BOZUK","SU","ELEKTRİK","KAPI","CAM","LAMBA","MUSLUK"];function I(e){var t={};return e.forEach(function(e){if(e.fGrup=x(e.aciklama),"GENEL"===e.fGrup){var n=function(e){var t=(l(e).match(/^[A-ZÇĞİÖŞÜÂÎÛ]+/)||[""])[0];if(t.length<4||b.indexOf(t)>=0)return null;var n=t.replace(/(NDAKİ|NDEKİ|DAKİ|DEKİ|TAKİ|TEKİ|NDA|NDE|NIN|NİN|NUN|NÜN|DA|DE|TA|TE|IN|İN|UN|ÜN|I|İ|U|Ü)$/,"");return n.length>=4?n:t}(e.aciklama);e.fKok=n,n&&(t[n]=(t[n]||0)+1)}}),e.forEach(function(e){"GENEL"===e.fGrup&&e.fKok&&t[e.fKok]>=2&&(e.fGrup=e.fKok)}),L(e,function(e){return e.fGrup},i)}function L(e,t,n){var a={};return e.forEach(function(e){var n=t(e);(a[n]=a[n]||[]).push(e)}),Object.keys(a).sort(function(e,t){var a=n.indexOf(e),r=n.indexOf(t);return a<0&&(a=999),r<0&&(r=999),"GENEL"===e&&(a=9999),"GENEL"===t&&(r=9999),"TESİSİ BELİRLENEMEDİ"===e&&(a=99999),"TESİSİ BELİRLENEMEDİ"===t&&(r=99999),a-r||e.localeCompare(t,"tr")}).map(function(e){return{ad:e,isler:a[e].sort(function(e,t){return(u(e.tarih)||0)-(u(t.tarih)||0)||parseInt(e.fis)-parseInt(t.fis)})}})}function N(e,t,n){return null==n||""===n?'<c r="'+e+'" s="'+t+'"/>':"number"==typeof n?'<c r="'+e+'" s="'+t+'"><v>'+n+"</v></c>":'<c r="'+e+'" s="'+t+'" t="inlineStr"><is><t xml:space="preserve">'+String(n).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"")+"</t></is></c>"}function F(e,t,n){return'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="'+n[0]+'" customWidth="1"/><col min="2" max="2" width="'+n[1]+'" customWidth="1"/><col min="3" max="3" width="'+n[2]+'" customWidth="1"/></cols><sheetData>'+e+'</sheetData><mergeCells count="'+t.length+'">'+t.map(function(e){return'<mergeCell ref="'+e+'"/>'}).join("")+'</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>'}function K(e,t,n,a,r){var i=String(t||"").length,l=6,o="";return i>1.3*n&&(l=a,o=' ht="'+(Math.ceil(i/n)*r).toFixed(2)+'" customHeight="1"'),{stil:l,ek:o}}function R(e){var t="",n=2,a=["A1:C1"];return t+='<row r="1" ht="26.25" customHeight="1">'+N("A1",1,"İŞLETMELER İŞ TALEP ÇİZELGESİ")+N("B1",1)+N("C1",1)+"</row>",t+='<row r="2" ht="18.75" customHeight="1">'+N("A2",7)+N("B2",7)+N("C2",2,"FLORYA SOSYAL TESİSLERİ")+"</row>",e.forEach(function(e){n++,a.push("A"+n+":C"+n),t+='<row r="'+n+'">'+N("A"+n,3,e.ad)+N("B"+n,3)+N("C"+n,3)+"</row>",e.isler.forEach(function(e){n++;var a=K(0,e.yazi||e.aciklama,120,8,14);t+='<row r="'+n+'"'+a.ek+">"+N("A"+n,4,u(e.tarih)||e.tarih)+N("B"+n,5,"number"==typeof e.fis?e.fis:String(e.fis))+N("C"+n,a.stil,e.yazi||e.aciklama)+"</row>"})}),F(t,a,[12.71,13,101.57])}var w=function(){for(var e=[],t=0;t<256;t++){for(var n=t,a=0;a<8;a++)n=1&n?3988292384^n>>>1:n>>>1;e[t]=n>>>0}return e}();function C(e,t){return function(e){var t=new TextEncoder,n=[],a=[],r=0;function i(e){return[255&e,e>>>8&255]}function l(e){return[255&e,e>>>8&255,e>>>16&255,e>>>24&255]}e.forEach(function(e){var o=t.encode(e[0]),s=t.encode(e[1]),c=function(e){for(var t=4294967295,n=0;n<e.length;n++)t=w[255&(t^e[n])]^t>>>8;return(4294967295^t)>>>0}(s),u=[].concat(l(67324752),i(20),i(2048),i(0),i(0),i(33),l(c),l(s.length),l(s.length),i(o.length),i(0));n.push(new Uint8Array(u),o,s),a.push([].concat(l(33639248),i(20),i(20),i(2048),i(0),i(0),i(33),l(c),l(s.length),l(s.length),i(o.length),i(0),i(0),i(0),i(0),l(0),l(r)),o),r+=u.length+o.length+s.length});var o=0;return a.forEach(function(e,t){t%2==0?(n.push(new Uint8Array(e)),o+=e.length):(n.push(e),o+=e.length)}),n.push(new Uint8Array([].concat(l(101010256),i(0),i(0),i(e.length),i(e.length),l(o),l(r),i(0)))),new Blob(n,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})}([["[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],["_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],["xl/workbook.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sayfa1" sheetId="1" r:id="rId1"/></sheets></workbook>'],["xl/_rels/workbook.xml.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],["xl/styles.xml",t],["xl/worksheets/sheet1.xml",e]])}function P(e,t,n,a){var r="dis"===t?{baslikZemin:"#0D0D0D",grupZemin:"#595959",kod:"#C00000",tarihRenk:"#1F2937",ust:null}:{baslikZemin:"#7F6000",grupZemin:"#2F75B5",kod:"#FF0000",tarihRenk:"#111111",ust:"FLORYA SOSYAL TESİSLERİ"},i=24,l="Calibri, Carlito, Arial, sans-serif",o=(a||document).createElement("canvas").getContext("2d"),s="bold 19px "+l,c=[{t:"baslik",h:64}];r.ust&&c.push({t:"ust",h:42}),e.forEach(function(e){c.push({t:"grup",h:e.u?46:38,ad:e.ad,u:e.u}),e.isler.forEach(function(e){var t=function(e,t){o.font=t;var n=String(e||"").split(" "),a=[],r="";return n.forEach(function(e){var t=r?r+" "+e:e;o.measureText(t).width>1088&&r?(a.push(r),r=e):r=t}),r&&a.push(r),a.length?a:[""]}(e.yazi||e.aciklama,s);c.push({t:"is",h:Math.max(36,25*Math.max(t.length,String(e.fis).split("/").length)+11),is:e,sat:t})})});var u=i+c.reduce(function(e,t){return e+t.h},0)+40+i,d=(a||document).createElement("canvas");d.width=1400,d.height=u;var f=d.getContext("2d");f.fillStyle="#FFFFFF",f.fillRect(0,0,1400,u),f.textBaseline="middle";var m=i,p=!1;c.forEach(function(e){if("baslik"===e.t)f.fillStyle=r.baslikZemin,f.fillRect(i,m,1352,e.h),f.fillStyle="#FFFFFF",f.font="bold 32px "+l,f.textAlign="center",f.fillText("İŞLETMELER İŞ TALEP ÇİZELGESİ",700,m+e.h/2+1),f.font="17px "+l,f.textAlign="right",f.fillText(n,1362,m+e.h/2+1);else if("ust"===e.t)f.fillStyle=r.grupZemin,f.fillRect(i,m,1352,e.h),f.fillStyle="#FFFFFF",f.font="bold 23px "+l,f.textAlign="left",f.fillText(r.ust,288,m+e.h/2+1);else if("grup"===e.t)f.fillStyle=e.u?"#1F4E78":r.grupZemin,f.fillRect(i,m,1352,e.h),f.fillStyle="#FFFFFF",f.font=(e.u?"bold 25px ":"bold 21px ")+l,f.textAlign="left",f.fillText(e.ad,"dis"===t?288:34,m+e.h/2+1),"dis"!==t&&(f.fillStyle="#000000",f.fillRect(i,m+e.h-2,1352,2)),p=!1;else{p&&(f.fillStyle="#F4F6F8",f.fillRect(i,m,1352,e.h)),p=!p;var a=m+18+1;f.fillStyle=r.tarihRenk,f.font="19px "+l,f.textAlign="right";var o=/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/.exec(e.is.tarih||"");f.fillText(o?(o[1].length<2?"0":"")+o[1]+"."+(o[2].length<2?"0":"")+o[2]+"."+o[3]:String(e.is.tarih||""),158,a),f.fillStyle=r.kod,f.font="bold 20px "+l,f.textAlign="center",String(e.is.fis).split("/").forEach(function(q,j){f.fillText(q,219,a+25*j)}),f.fillStyle="#000000",f.font=s,f.textAlign="left",e.sat.forEach(function(e,t){f.fillText(e,288,a+25*t)}),f.fillStyle="#E3E6EA",f.fillRect(i,m+e.h-1,1352,1)}m+=e.h});var g=e.reduce(function(e,t){return e+t.isler.length},0);return f.fillStyle="#555555",f.font="italic 17px "+l,f.textAlign="right",f.fillText("Toplam "+g+" iş",1370,m+22),d}function O(e){return new Promise(function(t){e.toBlob(function(e){t(e)},"image/png")})}var BS=0,ONR=[],BK="__atolyeMinervaBirlesik";
function BOK(){try{return JSON.parse(localStorage.getItem(BK)||"[]")}catch(x){return[]}}
function BYZ(a){try{localStorage.setItem(BK,JSON.stringify(a))}catch(x){}}
function BKK(s){var dur=["gerekiyor","gerekli","gerek","yapılması","edilmesi","olması","tesis","tesisi","sosyal","lütfen","acil","için","olan","var","yok","bir","ile","ve","de","da","bakılması","kontrol","talep","ediyoruz","rica"];var o={};
 String(s||"").toLocaleLowerCase("tr-TR").split(/[^a-zçğıöşü0-9]+/).forEach(function(w){w.length<3||dur.indexOf(w)>=0||/^\d+$/.test(w)||(o[w.slice(0,5)]=1)});return Object.keys(o)}
function BIR(L){var anah=function(s){return String(s||"").toLocaleLowerCase("tr-TR").replace(/[^a-zçğıöşü0-9]+/g," ").trim().split(" ").filter(Boolean).sort().join(" ")},m={},out=[],gun=Math.floor(Date.now()/864e5);BS=0;ONR=[];
 var ekle=function(f0,e){String(e.fis).split("/").forEach(function(q){String(f0.fis).split("/").indexOf(q)<0&&(f0.fis=String(f0.fis)+"/"+q,BS++)})};
 L.map(function(e){return Object.assign({},e)}).sort(function(a,b){return(u(a.tarih)||0)-(u(b.tarih)||0)||parseInt(a.fis)-parseInt(b.fis)}).forEach(function(e){var k2=e.tesis+"|"+anah(e.yazi);if(k2.length<e.tesis.length+4){out.push(e);return}
  m[k2]?ekle(m[k2],e):(m[k2]=e,out.push(e))});
 var gr=BOK().filter(function(g2){return gun-(g2.gun||gun)<=90});BYZ(gr);
 gr.forEach(function(g2){var ilk=null;out=out.filter(function(e){var var1=String(e.fis).split("/").some(function(q){return g2.fis.indexOf(+q)>=0});if(!var1)return!0;if(!ilk){ilk=e;return!0}ekle(ilk,e);return!1})});
 for(var a=0;a<out.length&&ONR.length<30;a++)for(var b=a+1;b<out.length&&ONR.length<30;b++){var x1=out[a],x2=out[b];if(x1.tesis!==x2.tesis)continue;var A=BKK(x1.yazi),B=BKK(x2.yazi);if(Math.min(A.length,B.length)<2)continue;
  var ort=A.filter(function(w){return B.indexOf(w)>=0}).length/Math.min(A.length,B.length);ort>=.5&&ONR.push({a:x1,b:x2,p:ort})}
 return out}
function BPAN(){var gr=BOK();var h2="";
 if(ONR.length)h2+='<div style="margin-top:10px;padding:8px 10px;border:1px solid #F0C36D;background:#FFF8E6;border-radius:6px"><b>Mükerrer olabilecek işler</b> – aynıysa işaretle:<div style="max-height:30vh;overflow:auto;margin-top:4px">'+ONR.map(function(o,i){return'<label style="display:block;margin:6px 0;font-size:12.5px;cursor:pointer"><input type="checkbox" data-bo="'+i+'"> <b>'+o.a.fis+" ↔ "+o.b.fis+"</b> <span style=\"color:#555\">("+o.a.tesis+")</span><br><span style=\"color:#333\">"+String(o.a.yazi).replace(/</g,"&lt;")+'</span><br><span style="color:#333">'+String(o.b.yazi).replace(/</g,"&lt;")+"</span></label>"}).join("")+"</div></div>";
 h2+='<div style="margin-top:8px;font-size:12.5px">Elle birleştir (ör. <b>11500-11620</b>, birden fazlası için virgül):<input id="__boElle" style="width:100%;box-sizing:border-box;margin-top:4px;padding:6px;border:1px solid #9AA9B8;border-radius:5px;font:13px Consolas,monospace"></div>'+
 '<button id="__boBtn" style="display:block;width:100%;margin-top:8px;padding:9px;border:0;border-radius:6px;background:#B26A00;color:#fff;font:bold 14px Calibri,Arial,sans-serif;cursor:pointer">🔗 Birleştir ve listeyi yeniden oluştur</button>'+
 (gr.length?'<div style="font-size:12px;color:#555;margin-top:6px">Kayıtlı birleştirme: '+gr.map(function(g2){return g2.fis.join("/")}).join(", ")+' · <a href="#" id="__boSil" style="color:#C00000">temizle</a></div>':"");return h2}
function BBAG(){var b=document.getElementById("__boBtn");if(!b)return;b.onclick=function(){var gr=BOK(),gun=Math.floor(Date.now()/864e5),yeni=[];
  Array.prototype.forEach.call(document.querySelectorAll("[data-bo]"),function(c){if(!c.checked)return;var o=ONR[+c.getAttribute("data-bo")];yeni.push(String(o.a.fis).split("/").concat(String(o.b.fis).split("/")).map(Number))});
  String((document.getElementById("__boElle")||{}).value||"").split(/[,;\n]+/).forEach(function(s){var k=(s.match(/\d{4,7}/g)||[]).map(Number);k.length>1&&yeni.push(k)});
  if(!yeni.length){alert("Birleştirilecek iş seçilmedi.");return}
  yeni.forEach(function(k){var hedef=gr.filter(function(g2){return g2.fis.some(function(q){return k.indexOf(q)>=0})})[0];if(hedef){k.forEach(function(q){hedef.fis.indexOf(q)<0&&hedef.fis.push(q)});hedef.gun=gun}else gr.push({fis:k,gun:gun})});
  BYZ(gr);window.__mnvAktar&&window.__mnvAktar()};
 var s=document.getElementById("__boSil");s&&(s.onclick=function(){confirm("Kayıtlı tüm birleştirmeler silinsin mi?")&&(BYZ([]),window.__mnvAktar&&window.__mnvAktar());return!1})}
/* ATÖLYE iş listesi atölyelere bölünür (Fatih, 2026-12-11): Marangozhane, Cilahane/Boyahane, Elektrikhane, Demirhane, Döşemehane.
   Sadece atolye.js'e girer (derle.ps1 'bolum-*'). İşin açıklaması + talimatındaki anahtar kelimelere bakar; sıra önemli (özel → genel).
   Hiçbiri tutmazsa "DİĞER (ATÖLYESİ BELİRSİZ)" bölümüne gider; kullanıcı orada görür.
   Kelimeler Türkçe ses değişimine göre yazıldı (DOLAP/DOLABI, KAPAK/KAPAĞI); "_" = kelime başı (Türkçe harfler dahil). */
var ATS=["MARANGOZHANE","CİLAHANE / BOYAHANE","ELEKTRİKHANE","DEMİRHANE","DÖŞEMEHANE","DİĞER (ATÖLYESİ BELİRSİZ)"];
function ATR(s){return new RegExp(s.replace(/_/g,"(?:^|[^A-ZÇĞİÖŞÜ0-9])"))}
var ATK=[
 ["DÖŞEMEHANE",ATR("DÖŞEME|KUMAŞ|SÜNGER|M[İI]NDER|KOLTU[KĞ]|KANEPE|_PUF|_DER[İI]_|YASTI[KĞ]|PERDE|TENTE|BRANDA")],
 ["CİLAHANE / BOYAHANE",ATR("BOYA|C[İI]LA|VERN[İI]K|_LAKE|BADANA|ASTAR|RÖTUŞ")],
 ["ELEKTRİKHANE",ATR("ELEKTR[İI]K|LAMBA|AYDINLATMA|PR[İI]Z|KABLO|S[İI]GORTA|ARMATÜR|_LED|_PANO|ŞALTER|AMP[UÜ]L|AV[İI]ZE|PROJEKTÖR|_SPOT|KL[İI]MA|BUZDOLA[BP]|SOĞUT|MOTOR|KOMPRESÖR|_FAN|REZ[İI]STANS|REZ[İI]DANS|TERMOSTAT|TERAZ[İI]|KAZAN(?! ?DA[İI]RE)|M[İI]KSER|HAVLU MAK|ŞOFBEN|SEMAVER|ÇAY MAK|KAHVE MAK|_ARIZALI MAK|BENMAR[İI]|JENERATÖR|BULAŞIK MAK|ÇAMAŞIR MAK|TOST MAK|FIRIN|_OCA[KĞ]|DAVLUMBAZ|ASP[İI]RATÖR|HAVALANDIRMA|SES S[İI]STEM|HOPARLÖR|KAMERA|_TV|TELEV[İI]ZYON")],
 ["DEMİRHANE",ATR("DEM[İI]R|KAYNA[KĞ]|METAL|KORKULU[KĞ]|FERFORJE|ÇEL[İI][KĞ]|PASLANMAZ|_SAC|PROF[İI]L|KEPENK|MANGAL|TEKER|_Ç[İI]T|PANJUR|ÇARDA[KĞ]|PERGOLA|MERD[İI]VEN")],
 ["MARANGOZHANE",ATR("MARANGOZ|AHŞA[PB]|KAPI|DOLA[PB]|_MASA|SANDALYE|ÇEKMECE|MENTEŞE|K[İI]L[İI][TD]|_RAF|KAPA[KĞ]|SEHPA|PARKE|LAMBR[İI]|KONTRA|_MDF|SUNTA|TEZGAH|PERVAZ|_BANK|KÜRSÜ|TABURE|PARAVAN|ÇERÇEVE|SÜPÜRGEL[İI]K|S[İI]NEKL[İI]K|PENCERE|KOLLUK|BONEL[İI]K|VEST[İI]YER|_DOLAB")]
];
// "çay ocağı" bir oda, ocak cihazı değil: elektriğe düşmesin
function ATB(e){var s=(" "+String((e.yazi||e.aciklama||"")+" "+(e.talimat||"")).toLocaleUpperCase("tr-TR")).replace(/ÇAY OCA[KĞ]\S*/g," ");for(var i=0;i<ATK.length;i++)if(ATK[i][1].test(s))return ATK[i][0];return ATS[ATS.length-1]}
// her atölye için tesis tesis gruplar: [{ad: atölye, say, gruplar:[{ad: tesis, isler}]}]
function ATG(l,L,t){var m={};l.forEach(function(e){var a=e.atolye=ATB(e);(m[a]=m[a]||[]).push(e)});return ATS.filter(function(a){return m[a]}).map(function(a){var g=L(m[a],function(e){return e.tesis},t);g.forEach(function(q){q.isler&&q.isler.sort(function(x,y){return ATSK(x.tarih)<ATSK(y.tarih)?-1:ATSK(x.tarih)>ATSK(y.tarih)?1:0})});return{ad:a,say:m[a].length,gruplar:g}})}
/* tarihe göre sıra (Fatih 2026-12-21): tesis içinde eskiden yeniye; tarihsiz en sonda */
function ATSK(s){s=String(s||"");var m=/(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})(?:\D+(\d{1,2}):(\d{2}))?/.exec(s),z=function(v){return("0"+(v||0)).slice(-2)};if(m)return(m[3].length===2?"20"+m[3]:m[3])+z(m[2])+z(m[1])+z(m[4])+z(m[5]);m=/(\d{4})-(\d{2})-(\d{2})(?:\D+(\d{1,2}):(\d{2}))?/.exec(s);return m?m[1]+m[2]+m[3]+z(m[4])+z(m[5]):"99999999"}

/* WhatsApp görseli (Fatih, 2026-12-12): renkli atölye kartları YATAY, sade. Fatih: 4 sütun + "(devam)" + her satırda tesis etiketi + tarih karmaşık.
   Kural: en çok 3 sütun, atölye kartı BÖLÜNMEZ (kartlar sırayla sütunlara, en uzun sütun en kısa olacak şekilde dağıtılır);
   kartın içinde tesis adı bir kez ara başlık, altında işler madde madde, sağda sadece fiş no. Tek PNG. */
var ATRENK={"MARANGOZHANE":["#854F0B","#FAEEDA","#633806"],"CİLAHANE / BOYAHANE":["#993556","#FBEAF0","#72243E"],"ELEKTRİKHANE":["#185FA5","#E6F1FB","#0C447C"],"DEMİRHANE":["#444441","#F1EFE8","#2C2C2A"],"DÖŞEMEHANE":["#534AB7","#EEEDFE","#3C3489"]};
/* iş tarihi (Fatih 2026-12-21: görselde tarih de olsun) → gg.aa.yyyy; fiş no altında gri */
function ATTAR(s){s=String(s||"");var m=/(\d{1,2})[.\/](\d{1,2})[.\/](\d{2,4})/.exec(s);if(m)return("0"+m[1]).slice(-2)+"."+("0"+m[2]).slice(-2)+"."+(m[3].length===2?"20"+m[3]:m[3]);m=/(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?m[3]+"."+m[2]+"."+m[1]:""}
function ATCIZ(AG,N,doc){
 doc=doc||document;var M=32,G=30,CW=900,HB=64,GAP=26,TH=44,F="Calibri, Carlito, Arial, sans-serif",cv=doc.createElement("canvas"),x=cv.getContext("2d");
 var fI="26px "+F,LH=33,FIS=150,TX=48,YW=CW-TX-FIS-20;
 function sar(s,w){x.font=fI;var k=String(s||"").replace(/\s+/g," ").trim().split(" "),a=[],r="";k.forEach(function(e){var t=r?r+" "+e:e;x.measureText(t).width>w&&r?(a.push(r),r=e):r=t});r&&a.push(r);return a.length?a:[""]}
 var K=AG.map(function(a){var s=[],h=HB+8;a.gruplar.forEach(function(g){s.push({ts:1,ad:g.ad,h:TH});h+=TH;g.isler.forEach(function(e){var t=sar(e.yazi||e.aciklama,YW),f=String(e.fis||"").split("/"),d=ATTAR(e.tarih),y=Math.max(t.length*LH,f.length*38+(d?32:0))+16;s.push({e:e,t:t,f:f,d:d,h:y});h+=y})});return{a:a,s:s,h:h+10}});
 /* sırayı bozmadan k sütuna böl: tüm bölme noktaları denenir (en çok 6 kart) */
 function bol(k){var n=K.length,en=null;function dene(i,kal,parca){if(kal===1){var p=parca.concat([K.slice(i)]);if(!p[p.length-1].length)return;var H=Math.max.apply(null,p.map(function(c){return c.reduce(function(z,q){return z+q.h+GAP},0)-GAP}));if(!en||H<en.H)en={k:k,c:p,H:H};return}for(var j=i+1;j<=n-kal+1;j++)dene(j,kal-1,parca.concat([K.slice(i,j)]))}dene(0,k,[]);return en}
 var en=null;for(var k=1;k<=Math.min(3,K.length);k++){var d=bol(k);if(!d)continue;d.W=2*M+k*CW+(k-1)*G;d.o=Math.abs((M+80+24+d.H+44+M)/d.W-0.6);if(!en||d.o<en.o)en=d}
 var W=en.W,H=M+80+24+en.H+44+M;cv.width=W;cv.height=H;
 function kutu(X,Y,w,h,r,c,cz){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath();if(c){x.fillStyle=c;x.fill()}if(cz){x.strokeStyle=cz;x.lineWidth=2;x.stroke()}}
 x.fillStyle="#FFFFFF";x.fillRect(0,0,W,H);x.textBaseline="middle";
 var tp=AG.reduce(function(z,a){return z+a.say},0);
 kutu(M,M,W-2*M,80,12,"#111827");x.fillStyle="#FFFFFF";x.font="bold 38px "+F;x.textAlign="left";x.fillText("ATÖLYE İŞ LİSTESİ",M+28,M+41);
 x.font="26px "+F;x.fillStyle="#D1D5DB";x.textAlign="right";x.fillText(N+"   ·   "+tp+" iş",W-M-28,M+41);
 en.c.forEach(function(sut,ci){var X=M+ci*(CW+G),y=M+80+24;sut.forEach(function(q){var R=ATRENK[q.a.ad]||["#5F5E5A","#F1EFE8","#444441"];
  kutu(X,y,CW,q.h,12,"#FFFFFF","#D9DCE1");
  x.save();x.beginPath();x.rect(X,y,CW,HB);x.clip();kutu(X,y,CW,HB+14,12,R[0]);x.restore();
  x.fillStyle="#FFFFFF";x.font="bold 31px "+F;x.textAlign="left";x.fillText(q.a.ad,X+22,y+33);x.textAlign="right";x.font="bold 27px "+F;x.fillText(q.a.say+" iş",X+CW-22,y+33);
  var yy=y+HB+8;q.s.forEach(function(r){
   if(r.ts){x.fillStyle=R[1];x.fillRect(X+2,yy+4,CW-4,TH-8);x.fillStyle=R[2];x.font="bold 22px "+F;x.textAlign="left";x.fillText(r.ad||"",X+20,yy+TH/2);yy+=r.h;return}
   x.fillStyle=R[0];x.beginPath();x.arc(X+30,yy+8+LH/2,5,0,7);x.fill();
   x.font=fI;x.fillStyle="#111827";x.textAlign="left";r.t.forEach(function(s,j){x.fillText(s,X+TX,yy+8+LH/2+j*LH)});
   x.textAlign="right";x.font="bold 32px "+F;x.fillStyle="#B91C1C";r.f.forEach(function(s,j){x.fillText(s.trim(),X+CW-20,yy+8+LH/2+j*38)});
   if(r.d){x.font="bold 25px "+F;x.fillStyle="#1F2937";x.fillText(r.d,X+CW-20,yy+8+LH/2+r.f.length*38-4)}
   yy+=r.h;x.fillStyle="#EEF0F3";x.fillRect(X+TX,yy-1,CW-TX-16,1)});
  y+=q.h+GAP})});
 x.font="italic 21px "+F;x.fillStyle="#6B7280";x.textAlign="right";x.fillText("Toplam "+tp+" iş",W-M-8,H-M-14);
 return cv}

function _(e){e.forEach(function(e){e.tesis||(e.tesis=k(e)),e.yazi=T(e.aciklama)}),e=BIR(e);var n,a,r,AG,i=[],l=e,AG=ATG(l,L,t),o=[].concat.apply([],AG.map(function(a){return[{ad:a.ad+"  ·  "+a.say+" iş",isler:[],u:1}].concat(a.gruplar)})),s=I(i);return{dis:C((n=o,a="",r=1,a+='<row r="1" ht="20.1" customHeight="1">'+N("A1",1,"İŞLETMELER İŞ TALEP ÇİZELGESİ")+N("B1",1)+N("C1",1)+"</row>",n.forEach(function(e){r++,a+='<row r="'+r+'" ht="17.25" customHeight="1">'+N("A"+r,2)+N("B"+r,2)+N("C"+r,3,e.ad)+"</row>",e.isler.forEach(function(e){r++;var t=K(0,e.yazi||e.aciklama,110,7,15.75);a+='<row r="'+r+'"'+t.ek+">"+N("A"+r,4,u(e.tarih)||e.tarih)+N("B"+r,5,"number"==typeof e.fis?e.fis:String(e.fis))+N("C"+r,t.stil,e.yazi||e.aciklama)+"</row>"})}),F(a,["A1:C1"],[12.14,13,101.43])),'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="7"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><sz val="12"/><color rgb="FF1F2937"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="12"/><color rgb="FFC00000"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0D0D0D"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF595959"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="6" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="164" fontId="3" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf><xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" shrinkToFit="1"/></xf><xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'),flo:C(R(s),'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="7"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="20"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><sz val="12"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="12"/><color rgb="FFFF0000"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="10"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7F6000"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2F75B5"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="164" fontId="4" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf><xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf><xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" shrinkToFit="1"/></xf><xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'),disG:o,atG:AG,floG:s,disSayi:l.length,floSayi:i.length}}function D(e){try{var t=e.document.forms.FRM_FILT;if(t&&/SVA00_V5_BRW/i.test(t.action))return e}catch(e){}for(var n=0;n<e.frames.length;n++){var a=D(e.frames[n]);if(a)return a}return null}function B(e){try{var t=/PSID=([A-Z0-9]{10,})/.exec(e.location.href)||/PSID=([A-Z0-9]{10,})/.exec(e.document.documentElement.innerHTML);if(t)return t[1]}catch(e){}for(var n=0;n<e.frames.length;n++){var a=B(e.frames[n]);if(a)return a}return null}"undefined"!=typeof window&&window.__IS_AKTAR_TEST?window.__IS_AKTAR={floryaGrupla:I,gorselCiz:P,duzelt:T,listeyiAyristir:f,aciklamaBul:function(e){return g(e).aciklama},formuOku:g,addanBul:v,tesisBelirle:k,disBaslik:function(e){return v(e,!0)},floryaGrup:x,dosyalariOlustur:_}:async function(){var t,n=function(){var e=document.getElementById("__isAktarPanel");return e&&e.remove(),(e=document.createElement("div")).id="__isAktarPanel",e.style.cssText="position:fixed;top:20px;right:20px;z-index:2147483647;background:#fff;border:2px solid #1F4E78;border-radius:8px;padding:14px 18px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25);max-width:min(420px, calc(100vw - 40px));box-sizing:border-box;line-height:1.45",document.body.appendChild(e),function(t){e.innerHTML='<div style="font-weight:bold;color:#1F4E78;margin-bottom:6px">İŞLERİ AKTAR</div>'+t+'<div style="text-align:right;margin-top:8px"><a href="#" onclick="this.closest(\'div#__isAktarPanel\').remove();return false" style="color:#1F4E78">Kapat</a></div>'}}(),a=D(window.top)||D(window),r=new URLSearchParams;if(a){var i=a.document.forms.FRM_FILT;t=i.action,Array.prototype.forEach.call(i.elements,function(e){e.name&&r.set(e.name,e.value)})}else{if(!(k=B(window.top)||B(window)))return void n("Minerva oturumu bulunamadı.<br>Önce Minerva'ya giriş yapın (ana sayfa yeterli), sonra yer imine tekrar tıklayın.");t=location.origin+"/pls/ple/SVA00_V5_BRW";var o=new Date(e.getTime());o.setFullYear(o.getFullYear()-1);var s={PSID:k,PMODUL:"CRAS",PMODULKEY:"A0420",CALLFROM:"",PSCRMODE:"WIN_NOTRA",POBJ_ARG:"OWN",PSPECIAL:"",PDAY:"",WINUPD_FID:"",WINUPD_FUNC:"",WINUPD_TIP:"",PTECH_TITLE:"",PDATE_PER:"E",PDATE_B:c(o).replace(/\./g,"/"),PDATE_S:c(e).replace(/\./g,"/")};Object.keys(s).forEach(function(e){r.set(e,s[e])})}var u={PDATE_PER:"E",PDATE_B:function(){var y=new Date(e.getTime());y.setFullYear(y.getFullYear()-1);return c(y).replace(/\./g,"/")}(),PDATE_S:c(e).replace(/\./g,"/"),PTYPE:"A",PSERVICE_TYPE:"*",PM_YAA07:"*",PSTATU:"A",PM_SVT10:"13",PSDB00_TYPE:"*",PSVT03:"*",PSVT01:"*",PM_OWNER:"",PM_SORUMLU:"",PTESLIM_PER:"E",PTESLIM_B:"",PTESLIM_S:"",PSRCTIP:"B",PSRCKEY:"",PORDERBY:"AU",PSATIR:"500"};Object.keys(u).forEach(function(e){r.set(e,u[e])});var m=[],p=0,A=1;try{do{n("Liste okunuyor… (sayfa "+A+")"),r.set("PGBEG",String(A));var E=await fetch(t,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:r.toString()}),h=f(d(await E.arrayBuffer(),E.headers.get("content-type")));if(p=h.toplam,!h.satirlar.length)break;m=m.concat(h.satirlar),A++}while(m.length<p&&A<30)}catch(e){return void n("Liste okunamadı: "+e.message+"<br>Oturum kapanmış olabilir, Minerva'ya yeniden girip tekrar deneyin.")}var y={},T=m.filter(function(e){return!y[e.id]&&(y[e.id]=1,/^YEN/.test(l(e.statu)))&&!(window.__snKapali&&window.__snKapali[e.id])});if(T.length){var S=null;try{var v=a&&/zsrc\s*=\s*"([^"]*V_ID=)"/.exec(String(a.codeedit));v&&(S=v[1])}catch(e){}if(!S){var k=r.get("PSID")||"";S=t.replace(/SVA00_V5_BRW.*$/i,"")+"SVA00_01_SCR?PSID="+k+"&PMODUL=CRAS&PMODULKEY=A042030&PSCRMODE=MASTER_WIN&V_ID="}var x=0,b=0,I=[];await Promise.all([R(),R(),R(),R()]);var KP=T.filter(function(e){return e.kapali}).length;T=T.filter(function(e){return!e.kapali});var L=_(T);try{var tko=JSON.parse(localStorage.getItem("__atolyeMinervaTesisKod")||"{}"),tgn=Math.floor(Date.now()/864e5);T.forEach(function(z){z.tesis&&"TESİSİ BELİRLENEMEDİ"!==z.tesis&&(tko[z.fis]=[z.tesis,tgn])});localStorage.setItem("__atolyeMinervaTesisKod",JSON.stringify(tko))}catch(x){}var N=c(e),F=null;try{(F=await Promise.all([O(ATCIZ(L.atG,N))]))[0]||(F=null)}catch(e){F=null}var K=T.filter(function(e){return"TESİSİ BELİRLENEMEDİ"===e.tesis}).map(function(e){return e.fis+" ("+e.musteri+")"});n("Tamamlandı. <b>"+T.length+"</b> iş okundu."+(L.atG?"<br>"+L.atG.map(function(g){return g.ad+": <b>"+g.say+"</b>"}).join(" · "):"")+(KP?'<br><span style="color:#B26A00">'+KP+" iş listede görünüyordu ama kapalı olduğu için alınmadı.</span>":"")+(BS?'<br><span style="color:#1F4E78">'+BS+" mükerrer iş aynı satırda birleştirildi.</span>":"")+""+(I.length?'<br><span style="color:#C00000">Açıklaması okunamayan işler: '+I.join(", ")+"</span>":"")+(K.length?'<br><span style="color:#C00000">Tesis adı açıklamada ve İş Yeri\'nde bulunamadı, &quot;TESİSİ BELİRLENEMEDİ&quot; başlığına yazıldı: '+K.join(", ")+"</span>":"")+BPAN()+'<div style="margin-top:6px">Dosyaları indirmek için tıklayın:</div>'+w(L.dis,"ATOLYE_IS_LISTESI_"+N+".xlsx","#404040","⬇ İş listesini indir (Excel)")+(F?'<div style="margin-top:10px">Görsel olarak (WhatsApp için):</div><div style="display:flex;gap:8px">'+w(F[0],"ATOLYE_IS_LISTESI_"+N+".png","#6B7280","🖼 İş listesi görseli").replace("display:block","display:block;flex:1")+"</div>":""));BBAG()}else n("Listede <b>Yeni [Randevu]</b> durumunda iş bulunamadı.");async function R(){for(;b<T.length;){var e=T[b++];try{var t=await fetch(S+e.id,{credentials:"same-origin",cache:"no-store"}),hx=d(await t.arrayBuffer(),t.headers.get("content-type")),a=g(hx),st=/FRM_CODE\.p_STATU\.value\s*=\s*["']([A-Z])["']/.exec(hx);st&&"T"===st[1]&&(e.kapali=1);e.aciklama=a.aciklama,e.talimat=a.talimat,e.isyeri=a.isyeri}catch(t){e.aciklama=""}e.aciklama||(e.aciklama="(AÇIKLAMA OKUNAMADI)",I.push(e.fis)),x++,n("İş açıklamaları alınıyor… <b>"+x+" / "+T.length+"</b>")}}function w(e,t,n,a){return'<a href="'+URL.createObjectURL(e)+'" download="'+t+'" style="display:block;margin:8px 0 0;padding:9px 12px;border-radius:6px;color:#fff;text-decoration:none;font-weight:bold;text-align:center;background:'+n+'">'+a+"</a>"}}()}()};window.__mnvAktar=e;var t=document.getElementById("__mnvMenu");t&&t.remove(),["__isAktarPanel","__snPanel"].forEach(function(e){var t=document.getElementById(e);t&&t.remove()});var n=0;try{n=JSON.parse(localStorage.getItem("__atolyeMinervaBekleyenIsler")||"[]").length}catch(e){}var a=document.createElement("div");a.id="__mnvMenu",a.style.cssText="position:fixed;top:16px;right:16px;z-index:2147483647;background:#fff;border:2px solid #1F4E78;border-radius:8px;padding:14px 18px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25);width:min(380px, calc(100vw - 32px));box-sizing:border-box;line-height:1.45";var r=function(e,t,n,a){return'<button id="'+e+'" style="display:block;width:100%;margin-top:10px;padding:11px 12px;border:0;border-radius:6px;background:'+t+';color:#fff;font:bold 16px Calibri,Arial,sans-serif;cursor:pointer;text-align:left">'+n+'<div style="font-weight:normal;font-size:12.5px;opacity:.9">'+a+"</div></button>"};a.innerHTML='<div style="font-weight:bold;color:#1F4E78;font-size:16px">MİNERVA – Atölyeler Şefliği</div>'+r("__mnvAk","#1F4E78","📋 İşleri Aktar","Açık işleri tek liste olarak Excel ve görsel indir")+r("__mnvSn","#2E7D32","✔ Sonuçlandır","Yapılan işleri kapat, günlük işler listesini al")+r("__mnvGa","#6B4E9B","📁 Günlük İşler Arşivi","Son 30 günün günlük işler listesini istediğin zaman tekrar indir")+r("__mnvSl","#8B5E00","📚 Sonuçlanan İşler","Kapatılmış işleri yıl ya da tarih aralığına göre Excel olarak indir")+'<div style="text-align:right;margin-top:8px"><a href="#" id="__mnvKapat" style="color:#1F4E78">Kapat</a></div>',document.body.appendChild(a),document.getElementById("__mnvKapat").onclick=function(){return a.remove(),!1},document.getElementById("__mnvAk").onclick=function(){a.remove(),e()},document.getElementById("__mnvGa").onclick=function(){window.__snAc="arsiv",document.getElementById("__mnvSn").onclick()},document.getElementById("__mnvSl").onclick=function(){window.__snAc="sonuc",document.getElementById("__mnvSn").onclick()},document.getElementById("__mnvSn").onclick=function(){a.remove(),function(){var e=[["HİSAR\\s*ÜSTÜ","HİSARÜSTÜ"],["ÇAPA","ÇAPA KENT LOKANTASI"],["BAĞCILAR","BAĞCILAR KENT LOKANTASI"],["AVCILAR","AVCILAR KENT LOKANTASI"],["KÜÇÜK\\s*ÇEKMECE|K\\.\\s*ÇEKMECE","KÜÇÜKÇEKMECE KENT LOKANTASI"],["SULTAN\\s*AHMET","SULTANAHMET KENT LOKANTASI"],["SULTAN\\s*GAZİ","SULTANGAZİ KENT LOKANTASI"],["ARNAVUTKÖY","ARNAVUTKÖY KENT LOKANTASI"],["ESENYURT","ESENYURT KENT LOKANTASI"],["SİLİVRİ","SİLİVRİ KENT LOKANTASI"],["EYÜP","EYÜP KENT LOKANTASI"],["ÇATALCA","ÇATALCA KENT LOKANTASI"],["ZEYTİNBURNU|ÇIRPICI","ZEYTİNBURNU ÇIRPICI KENT LOKANTASI"],["ESENLER","ESENLER KENT LOKANTASI"],["ŞİRİNEVLER","ŞİRİNEVLER KENT LOKANTASI"]],t=[["HİSAR\\s*ÜSTÜ","HİSARÜSTÜ"],["ESENYURT","ESENYURT KENT LOKANTASI"],["SULTAN\\s*GAZİ","SULTANGAZİ KENT LOKANTASI"],["KASIMPAŞA","KASIMPAŞA"],["ALTIN\\s*BOYNUZ","ALTINBOYNUZ"],["PEMBE\\s*K[ÖO][ŞS]K","PEMBEKÖŞK"],["BOĞAZKÖY","BOĞAZKÖY"],["CİHANGİR","CİHANGİR"],["GÜNGÖREN","GÜNGÖREN"],["GAZİ","GAZİ SOSYAL TESİSLERİ"],["FLORYA","FLORYA"],["İSTİNYE","İSTİNYE"],["HALİÇ","HALİÇ"],["KIR\\s*KAHVESİ","KIR KAHVESİ"],["BEYAZ\\s*KÖŞK","BEYAZKÖŞK"],["TOPKAPI","TOPKAPI"],["YAKUPLU","YAKUPLU"],["SAFA\\s*TEPESİ","SAFA TEPESİ"],["DENİZ\\s*KÖŞK","AVCILAR DENİZKÖŞK"],["ŞİRİNEVLER","ŞİRİNEVLER KENT LOKANTASI"],["ZEYTİNBURNU","ZEYTİNBURNU OTEL"],["GÜNEŞ\\s*(OTEL|MOTEL)","GÜNEŞ OTEL"],["SULTAN\\s*AHMET","SULTANAHMET KENT LOKANTASI"],["ÇAPA","ÇAPA KENT LOKANTASI"],["BAĞCILAR","BAĞCILAR KENT LOKANTASI"],["KÜÇÜK\\s*ÇEKMECE|K\\.\\s*ÇEKMECE","KÜÇÜKÇEKMECE KENT LOKANTASI"],["SİLİVRİ","SİLİVRİ KENT LOKANTASI"],["EYÜP","EYÜP KENT LOKANTASI"],["ÇATALCA","ÇATALCA KENT LOKANTASI"]];function n(e){return String(e||"").toLocaleUpperCase("tr-TR").replace(/\s+/g," ").trim()}function a(e){return String(e||"").replace(/ /g," ").replace(/\s+/g," ").trim()}function r(e,t){var n="windows-1254",a=/charset=([\w-]+)/i.exec(t||""),r=new TextDecoder("latin1").decode(e.slice(0,3e3)),i=/charset=["']?([\w-]+)/i.exec(r);a?n=a[1]:i&&(n=i[1]);try{return new TextDecoder(n).decode(e)}catch(t){return new TextDecoder("windows-1254").decode(e)}}function i(e){var t=(new DOMParser).parseFromString(e,"text/html"),r=t.querySelector("tr.th1"),i={};function l(e,t){return void 0!==i[e]?i[e]:t}r&&Array.prototype.forEach.call(r.cells,function(e,t){i[n(e.textContent)]=t});var o=l("TARİH",1),s=(l("ID",3),l("FİŞ NO",4)),c=l("MÜŞTERİ ADI",12),u=l("STATÜ",13),d=[];Array.prototype.forEach.call(t.querySelectorAll("tr[onclick*='codeedit']"),function(e){var t=/codeedit\('?(\d+)/.exec(e.getAttribute("onclick")),n=e.cells;if(t&&!(n.length<5)){var r=a(n[s]&&n[s].textContent),i=/(\d+)\s*$/.exec(r);d.push({id:t[1],tarih:a(n[o]&&n[o].textContent),fis:i?+i[1]:r,musteri:a(n[c]&&n[c].textContent),statu:a(n[u]&&n[u].textContent),x:a(e.textContent)})}});var f=/Toplam Kay\S* Say\S*\s*:\s*([\d.,]+)/.exec(t.body?t.body.textContent:"");return{satirlar:d,toplam:f?+f[1].replace(/[.,]/g,""):d.length}}function l(e,t){if("SELECT"!==e.tagName)return a(e.getAttribute("value")||e.value);var n=e.querySelector("option[selected]");if(!n&&e.name){var r=e.name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),i=new RegExp("\\."+r+"\\.value\\s*=\\s*[\"']([^\"']*)[\"']").exec(t);i&&(n=Array.prototype.find.call(e.options,function(e){return e.value===i[1]}))}return n||1!==e.options.length||(n=e.options[0]),n?a(n.textContent):""}function o(e){for(var t="",n=e.firstChild;n;n=n.nextSibling)3===n.nodeType&&(t+=n.nodeValue);return t}function s(e){try{var t=e.document.forms.FRM_FILT;if(t&&/SVA00_V5_BRW/i.test(t.action))return e}catch(e){}for(var n=0;n<e.frames.length;n++){var a=s(e.frames[n]);if(a)return a}return null}function c(e){try{var t=/PSID=([A-Z0-9]{10,})/.exec(e.location.href)||/PSID=([A-Z0-9]{10,})/.exec(e.document.documentElement.innerHTML);if(t)return t[1]}catch(e){}for(var n=0;n<e.frames.length;n++){var a=c(e.frames[n]);if(a)return a}return null}function u(e){return new RegExp("(^|[^A-ZÇĞİÖŞÜÂÎÛ0-9])("+e+")")}function d(a,r){var i=n(a);if(!i)return null;var l=/KENT LOKANTALARI\s*\(([^)]+)\)/.exec(i);if(l&&(i=l[1]+" KENT LOKANTASI"),u("KENT(?!SEL)").test(i))for(var o=0;o<e.length;o++)if(u(e[o][0]).test(i))return e[o][1];for(var s=0;s<t.length;s++)if(u(t[s][0]).test(i))return t[s][1];return r?/BAKIM ŞEFL|TESİSLER ŞEFL|TESİSLER MÜD|BAKIM ONARIM/.test(i)?null:i.replace(/^[A-ZÇĞİÖŞÜ0-9]{1,4}\s*-\s*/,"").replace(/\s*SOSYAL\s*TES[İI]S\S*\s*$/,"").trim()||null:null}function f(e){var t=d(e.aciklama,!1)||d(e.talimat,!1);return t?(e.kaynak="açıklama",t):(t=d(e.isyeri,!0))?(e.kaynak="iş yeri",t):(e.kaynak="müşteri",(/TES[İI]S|LOKANTA|SALON|OTEL|K[ÖO][ŞS]K|FLORYA/.test(n(e.musteri))||d(e.musteri,!1))&&d(e.musteri,!0)||"TESİSİ BELİRLENEMEDİ")}function m(e){return(e<10?"0":"")+e}function p(e){return new Promise(function(t){setTimeout(t,e)})}function g(e){return String(null==e?"":e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function A(e){var t={},n=[],r=[];return String(e||"").split(/\r?\n/).forEach(function(e){var i=a(e);if(i){var l=/^((?:A\s*)?\d{3,7}(?:(?:\s*(?:[-–,\/&+]|ve|VE)\s*|\s+)(?:A\s*)?\d{4,7}(?!\d))*)\s*[-–:.)\t]*\s*(.*)$/.exec(i);if(l){var s=a(l[2]);l[1].match(/\d{3,7}/g).forEach(function(x){var o=+x;t[o]||(t[o]=[],n.push(o)),s&&t[o].push(s)})}else r.push(i)}}),{liste:n.map(function(e){return{fis:e,sonuc:t[e].join(" ")}}),kodsuz:r}}function E(e,t){return new Promise(function(n){var a=!1,r=setTimeout(function(){a||(a=!0,n(!1))},t);e.addEventListener("load",function(){a||(a=!0,clearTimeout(r),n(!0))},{once:!0})})}async function h(e,t){var i=document.createElement("iframe");i.style.cssText="position:fixed;left:-3000px;top:0;width:1400px;height:900px;visibility:hidden",document.body.appendChild(i);var l,o=[];try{await function(e,t){return new Promise(function(n,a){var r=!1,i=setTimeout(function(){r||(r=!0,a(new Error("Form açılamadı (zaman aşımı)")))},3e4);e.onload=function(){r||(r=!0,clearTimeout(i),n())},e.src=t})}(i,e+t.id);var s=i.contentWindow,c=s.FRM_CODE||s.document.forms.FRM_CODE;if(!c||!c.p_STATU||!c.p_SONUCDESC)throw new Error("Form alanları bulunamadı");if(s.alert=function(e){o.push(String(e))},s.confirm=function(e){return o.push(String(e)),!0},"T"===c.p_STATU.value)return{durum:"zaten",not:"Zaten sonuçlandırılmış"};c.p_STATU.value="T";var u=s.document.getElementById("D2RUN"),d=u?E(u,12e3):p(1500);"function"==typeof s.statu_chg&&s.statu_chg(),await d,await p(400);var f=c.p_CLOSE_TIP,g=null;if(f){for(var A=0;A<20&&!g;A++)(g=Array.prototype.find.call(f.options,function(e){return/AT[ÖO]LYE/.test(n(e.text))}))||await p(300);if(!g)throw new Error("Statü detayında 'Atölyeler Şefliği' bulunamadı. Listedekiler: "+Array.prototype.map.call(f.options,function(e){return e.text}).join(" | "));f.value=g.value}c.p_CLOSE_TRH&&!a(c.p_CLOSE_TRH.value)&&(c.p_CLOSE_TRH.value=m((l=new Date).getDate())+"/"+m(l.getMonth()+1)+"/"+l.getFullYear()+" "+m(l.getHours())+":"+m(l.getMinutes())),c.p_SONUCDESC.value=t.sonuc;var h=s.document.getElementById("D3RUN"),y=Promise.race([h?E(h,3e4):p(4e3),E(i,3e4)]);if("function"!=typeof s.saverec)throw new Error("Kaydet fonksiyonu bulunamadı");s.saverec("S"),await y,await p(800);var T="";try{T=a(h.contentDocument.body.innerText).slice(0,200)}catch(e){}var S=await fetch(e+t.id+"&_="+Date.now(),{credentials:"same-origin"}),v=r(await S.arrayBuffer(),S.headers.get("content-type")),k=/FRM_CODE\.p_STATU\.value\s*=\s*["']([A-Z])["']/.exec(v);return k&&"T"===k[1]?{durum:"tamam",not:o.join(" | ")}:{durum:"hata",not:"Kayıt doğrulanamadı"+(k?" (statü: "+k[1]+")":"")+(o.length?" — "+o.join(" | "):"")+(T?" — "+T:"")}}catch(e){return{durum:"hata",not:e.message+(o.length?" — "+o.join(" | "):"")}}finally{setTimeout(function(){i.remove()},500)}}var y="__atolyeMinervaKodsuzIsler";function T(){try{return JSON.parse(localStorage.getItem(y)||"[]")}catch(e){return[]}}function S(e){try{return localStorage.setItem(y,JSON.stringify(e)),!0}catch(e){return!1}}function v(e){var t=/(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})/.exec(e||"");if(!t)return null;var y=+t[3];y<100&&(y+=2e3);return Math.floor(Date.UTC(y,+t[2]-1,+t[1])/864e5)}function TS(t,e){if(t.tesis===e.tesis)return 1;var w=function(s){return(n(s).match(/^[A-ZÇĞİÖŞÜ]+/)||[""])[0]},b=w(e.tesis);if(b.length>=4&&(w(t.tesis)===b||n([t.talep,t.isyeri,t.musteri].join(" ")).replace(/\s+/g,"").indexOf(b)>=0))return 1;return"TESİSİ BELİRLENEMEDİ"===t.tesis?2:0}function k(){var e=new Date;return Math.floor(Date.UTC(e.getFullYear(),e.getMonth(),e.getDate())/864e5)}function x(e){var t=new Date(864e5*e);return m(t.getUTCDate())+"."+m(t.getUTCMonth()+1)+"."+t.getUTCFullYear()}function b(){var e=T(),t=k(),n=[],a=[];return e.forEach(function(e){(t-(e.ek||e.gun)>30?a:n).push(e)}),a.length&&S(n),a}function I(e){S(T().filter(function(t){return e.indexOf(t.id)<0}))}var L=["tami","yapı","edil","edild","değiş","gere","geré","arız","bakı","kont","mevc","olun","lütf","sosy","tesi","tale","rica","lazı","adet","için","olan","bulu","yeri","kısm","duru","çalı","verd","sağl","yeni","kull"];function N(e){var t={};return String(e||"").toLocaleLowerCase("tr-TR").replace(/\([^)]*\)/g," ").split(/[^a-zçğıöşü0-9]+/).forEach(function(e){if(!(e.length<3||/^\d+$/.test(e))){var n=e.slice(0,4);L.indexOf(n)>=0||(t[n]=1)}}),Object.keys(t)}function F(e,t){var n=N(e),a=N(t);return n.length&&a.length?n.filter(function(e){return a.indexOf(e)>=0}).length/Math.min(n.length,a.length):0}function K(e){var t=[],r=[];String(e||"").split(/\r?\n/).forEach(function(e){var i=a(e);if(i&&!/^\d{1,2}[.\/]\d{1,2}[.\/]\d{4}$/.test(i)){var l=/^(?:BEKLEYEN|\?)\s*[:\-–]?\s*(?:(\d{1,2}[.\/]\d{1,2}[.\/]\d{4})\s+)?([^|]+?)\s*\|\s*(.+)$/i.exec(i);if(l){var o=l[1]?v(l[1]):k(),s=d(l[2],!0)||n(l[2]);r.push({id:"b"+Date.now().toString(36)+Math.random().toString(36).slice(2,7),gun:o,tesisHam:a(l[2]),tesis:s,metin:a(l[3])})}else t.push(i)}});var i=A(t.join("\n"));return{liste:i.liste,kodsuz:i.kodsuz,bekleyen:r}}function R(e,t){var n=T().sort(function(e,t){return e.gun-t.gun}),a=k(),r="padding:5px 6px;border-bottom:1px solid #E3E6EA;vertical-align:top;font-size:12.5px",i="padding:5px 6px;border-bottom:2px solid #1F4E78;text-align:left;font-size:12px;color:#1F4E78",l=n.map(function(e){return"BEKLEYEN "+x(e.gun)+" "+e.tesisHam+" | "+e.metin}).join("\n");e((n.length?"<b>"+n.length+'</b> bekleyen kodsuz iş var. Talebi açılınca otomatik eşleştirilir; 30 günü geçen listeden düşer.<div style="max-height:45vh;overflow:auto;margin-top:6px"><table style="border-collapse:collapse;width:100%"><tr><th style="'+i+'">Tarih</th><th style="'+i+'">Tesis</th><th style="'+i+'">Yapılan iş</th><th style="'+i+'">Kalan</th><th style="'+i+'"></th></tr>'+n.map(function(e){return'<tr><td style="'+r+'">'+x(e.gun)+'</td><td style="'+r+'">'+g(e.tesis)+'</td><td style="'+r+'">'+g(e.metin)+'</td><td style="'+r+'">'+Math.max(0,30-(a-e.gun))+' gün</td><td style="'+r+'"><a href="#" data-sil="'+e.id+'" style="display:inline-block;padding:3px 10px;border-radius:5px;background:#C00000;color:#fff;text-decoration:none;font-weight:bold;font-size:12px;white-space:nowrap" title="Elle kapatıldıysa listeden sil">🗑 Sil</a></td></tr>'}).join("")+'</table></div><div style="font-size:12.5px;color:#555;margin-top:8px">Başka bilgisayara/telefona taşımak için bu metni kopyalayıp oradaki SONUÇLANDIR kutusuna yapıştırın:</div><textarea readonly style="width:100%;height:70px;box-sizing:border-box;font:11.5px Consolas,monospace">'+g(l)+"</textarea>":"Bekleyen kodsuz iş yok.")+(n.length>1?C("__snTumSil","🗑 Tümünü sil","#C00000"):"")+C("__snGeri","← Geri","#555")),Array.prototype.forEach.call(document.querySelectorAll("[data-sil]"),function(a){a.onclick=function(){var s=a.getAttribute("data-sil"),b=n.filter(function(e){return e.id===s})[0];return b&&confirm(b.tesis+" – "+b.metin+"\n\nBu bekleyen iş listeden silinsin mi?")&&(I([s]),R(e,t)),!1}});var TS2=document.getElementById("__snTumSil");TS2&&(TS2.onclick=function(){n.length&&confirm(n.length+" bekleyen işin TAMAMI silinsin mi?")&&(S([]),R(e,t))}),document.getElementById("__snGeri").onclick=t}var PAYLASAN=(window.__TP_AYAR&&window.__TP_AYAR.paylasan)||{};
function GV(B,G){
 var X=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")},
 UP=function(s){return String(s||"").toLocaleUpperCase("tr-TR").replace(/\s+/g," ").trim()},
 P2=function(e){return(e<10?"0":"")+e};
 var kod={};(G||[]).forEach(function(e){kod[e.fis]=e});
 var gr={},sira=[],tarih=null;
 function ekle(t,k,metin){var ini="",m=/\(\s*([A-Za-zÇĞİÖŞÜçğıöşü.\s]+?)\s*\)\s*\.?\s*$/.exec(metin);
  if(m){ini=UP(m[1]).replace(/\s+/g,"");metin=metin.slice(0,m.index).trim()}
  metin=metin.replace(/\s+/g," ").trim();if(metin&&!/[.!?]$/.test(metin))metin+=".";
  metin=metin.charAt(0).toLocaleUpperCase("tr-TR")+metin.slice(1);
  var key=ini.replace(/\.$/,""),p=PAYLASAN[key]||key;
  t=t||"TESİSİ BELİRLENEMEDİ";if(!gr[t]){gr[t]=[];sira.push(t)}gr[t].push({k:k,m:metin,p:p})}
 String(B||"").split(/\r?\n/).forEach(function(s){s=s.replace(/\u00a0/g," ").trim();if(!s)return;
  var b=/^(?:BEKLEYEN|\?)\s*[:\-–]?\s*(?:(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})\s+)?([^|]+?)\s*\|\s*(.+)$/i.exec(s);
  if(b){if(b[1]&&!tarih)tarih=P2(+b[1])+"_"+P2(+b[2])+"_"+b[3];ekle(d(b[4],!0)||UP(b[4]),"ÇAĞRI YOK",b[5]);return}
  var c=/^((?:A\s*)?\d{3,7}(?:(?:\s*(?:[-–,\/&+]|ve|VE)\s*|\s+)(?:A\s*)?\d{4,7}(?!\d))*)\s*[-–:.)\t]*\s*(.*)$/.exec(s);
  if(c){c[1].match(/\d{3,7}/g).forEach(function(x){var e=kod[+x];ekle(e?e.tesis:"TESİSİ BELİRLENEMEDİ",+x,c[2])})}});
 if(!sira.length)return null;
 sira.sort(function(a,b){return(a==="FLORYA"?-1:b==="FLORYA"?1:0)||(a==="TESİSİ BELİRLENEMEDİ"?1:b==="TESİSİ BELİRLENEMEDİ"?-1:0)});
 if(!tarih){var n=new Date;tarih=P2(n.getDate())+"_"+P2(n.getMonth()+1)+"_"+n.getFullYear()}
 return{tarih:tarih,sira:sira,gr:gr}}
function GD(o){var tarih=o.tarih,sira=o.sira,gr=o.gr,X=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")};
 /* stiller: 1 başlık,2 tesis,3 kolon başlığı,4 sıra,5 kod,6 metin,7 kişi, 8-11 zebra */
 var BD='<border><left style="thin"><color rgb="FFB9C6DE"/></left><right style="thin"><color rgb="FFB9C6DE"/></right><top style="thin"><color rgb="FFB9C6DE"/></top><bottom style="thin"><color rgb="FFB9C6DE"/></bottom><diagonal/></border>';
 var xf=function(f,fi,b,h,w){return'<xf numFmtId="0" fontId="'+f+'" fillId="'+fi+'" borderId="'+b+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="'+h+'" vertical="center"'+(w?' wrapText="1"':'')+'/></xf>'};
 var ST='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="5"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="18"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FF1F3864"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/><family val="2"/></font></fonts>'+
 '<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+["FF1F3864","FF2E5395","FFD9E2F3","FFFFFFFF","FFF2F5FB"].map(function(c){return'<fill><patternFill patternType="solid"><fgColor rgb="'+c+'"/><bgColor indexed="64"/></patternFill></fill>'}).join("")+'</fills>'+
 '<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border>'+BD+'<border><left style="medium"><color rgb="FF1F3864"/></left><right style="medium"><color rgb="FF1F3864"/></right><top style="medium"><color rgb="FF1F3864"/></top><bottom style="medium"><color rgb="FF1F3864"/></bottom><diagonal/></border></borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
 xf(1,2,0,"center")+xf(2,3,2,"left")+xf(3,4,1,"center")+xf(0,5,1,"center")+xf(4,5,1,"center")+xf(4,5,1,"left",1)+xf(4,5,1,"center")+xf(0,6,1,"center")+xf(4,6,1,"center")+xf(4,6,1,"left",1)+xf(4,6,1,"center")+
 '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 var H=function(r,s,v){return v==null||v===""?'<c r="'+r+'" s="'+s+'"/>':typeof v=="number"?'<c r="'+r+'" s="'+s+'"><v>'+v+'</v></c>':'<c r="'+r+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+X(v)+'</t></is></c>'};
 var rows=[],mg=[],r=1;
 rows.push('<row r="1" ht="33.75" customHeight="1">'+H("A1",1,"GÜNLÜK YAPILAN TEKNİK İŞLER LİSTESİ")+H("B1",1)+H("C1",1)+H("D1",1)+'</row>');mg.push("A1:D1");
 sira.forEach(function(t){r++;rows.push('<row r="'+r+'" ht="24" customHeight="1">'+H("A"+r,2,t)+H("B"+r,2)+H("C"+r,2)+H("D"+r,2)+'</row>');mg.push("A"+r+":D"+r);
  r++;rows.push('<row r="'+r+'" ht="19.5" customHeight="1">'+H("A"+r,3,"SIRA NO")+H("B"+r,3,"İŞ KODU")+H("C"+r,3,"YAPILAN İŞ")+H("D"+r,3,"PAYLAŞIM YAPAN")+'</row>');
  gr[t].forEach(function(e,i){r++;var z=i%2?4:0;rows.push('<row r="'+r+'" ht="30" customHeight="1">'+H("A"+r,4+z,i+1)+H("B"+r,5+z,e.k)+H("C"+r,6+z,e.m)+H("D"+r,7+z,e.p)+'</row>')})});
 var SH='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" tabSelected="1" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="9" customWidth="1"/><col min="2" max="2" width="14" customWidth="1"/><col min="3" max="3" width="95" customWidth="1"/><col min="4" max="4" width="22" customWidth="1"/></cols><sheetData>'+rows.join("")+'</sheetData><mergeCells count="'+mg.length+'">'+mg.map(function(m){return'<mergeCell ref="'+m+'"/>'}).join("")+'</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
 var WB='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Günlük İşler" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">\'Günlük İşler\'!$A$1:$D$'+r+'</definedName></definedNames></workbook>';
 var F=[["[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
 ["_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ["xl/workbook.xml",WB],
 ["xl/_rels/workbook.xml.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
 ["xl/styles.xml",ST],["xl/worksheets/sheet1.xml",SH]];
 var cr=[];for(var q=0;q<256;q++){for(var o=q,j=0;j<8;j++)o=1&o?3988292384^o>>>1:o>>>1;cr[q]=o>>>0}
 var en=new TextEncoder,pa=[],ce=[],of=0,u2=function(e){return[255&e,e>>>8&255]},u4=function(e){return[255&e,e>>>8&255,e>>>16&255,e>>>24&255]};
 F.forEach(function(f){var nm=en.encode(f[0]),da=en.encode(f[1]),c=4294967295;for(var i=0;i<da.length;i++)c=cr[255&(c^da[i])]^c>>>8;c=(4294967295^c)>>>0;
  var h=[].concat(u4(67324752),u2(20),u2(2048),u2(0),u2(0),u2(33),u4(c),u4(da.length),u4(da.length),u2(nm.length),u2(0));pa.push(new Uint8Array(h),nm,da);
  ce.push(new Uint8Array([].concat(u4(33639248),u2(20),u2(20),u2(2048),u2(0),u2(0),u2(33),u4(c),u4(da.length),u4(da.length),u2(nm.length),u2(0),u2(0),u2(0),u2(0),u4(0),u4(of))),nm);of+=h.length+nm.length+da.length});
 var cs=0;ce.forEach(function(x){pa.push(x);cs+=x.length});pa.push(new Uint8Array([].concat(u4(101010256),u2(0),u2(0),u2(F.length),u2(F.length),u4(cs),u4(of),u2(0))));
 return{blob:new Blob(pa,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),ad:"GUNLUK_TEKNIK_ISLER_"+tarih+".xlsx"}}
function TKO(){try{return JSON.parse(localStorage.getItem("__atolyeMinervaTesisKod")||"{}")}catch(x){return{}}}
function TKY(L){try{var o=TKO(),gn=Math.floor(Date.now()/864e5);(L||[]).forEach(function(z){z&&z.fis&&z.tesis&&"TESİSİ BELİRLENEMEDİ"!==z.tesis&&(o[z.fis]=[z.tesis,gn])});Object.keys(o).forEach(function(q){gn-o[q][1]>150&&delete o[q]});localStorage.setItem("__atolyeMinervaTesisKod",JSON.stringify(o))}catch(x){}}
var GAK="__atolyeMinervaGunlukArsiv";
function GAO(){try{return JSON.parse(localStorage.getItem(GAK)||"{}")}catch(e){return{}}}
function GAY(o){try{localStorage.setItem(GAK,JSON.stringify(o))}catch(e){}}
function GTS(t){var m=/(\d+)_(\d+)_(\d+)/.exec(t);return m?Date.UTC(+m[3],+m[2]-1,+m[1]):0}
function GTR(B){var m=/^(?:BEKLEYEN|\?)\s*[:\-–]?\s*(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/im.exec(String(B||""));var p=function(e){return(e<10?"0":"")+e};if(m)return p(+m[1])+"_"+p(+m[2])+"_"+m[3];var n=new Date;return p(n.getDate())+"_"+p(n.getMonth()+1)+"_"+n.getFullYear()}
function GBG(){var n=new Date;n.getHours()<6&&n.setDate(n.getDate()-1);var p=function(e){return(e<10?"0":"")+e};return p(n.getDate())+"_"+p(n.getMonth()+1)+"_"+n.getFullYear()}
function GK(B,G){var p=function(e){return(e<10?"0":"")+e},fm=function(m){return p(+m[1])+"_"+p(+m[2])+"_"+m[3]};
 var sat=String(B||"").split(/\r?\n/).map(function(s){return s.replace(/\u00a0/g," ").replace(/\s+/g," ").trim()}).filter(Boolean);if(!sat.length)return null;
 var ilkB=null;sat.some(function(s){var m=/^(?:BEKLEYEN|\?)\s*[:\-–]?\s*(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/i.exec(s);return m&&(ilkB=fm(m))});
 var cur=null,kova={},sira=[];
 sat.forEach(function(s){var d=/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(s);if(d){cur=fm(d);return}
  var m=/^(?:BEKLEYEN|\?)\s*[:\-–]?\s*(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/i.exec(s),t=m?fm(m):cur||ilkB||GBG();kova[t]||(kova[t]=[],sira.push(t));kova[t].push(s)});
 var a=GAO(),list=[];
 sira.forEach(function(t){var e=a[t];if(!e||!e.satir)e=a[t]={tarih:t,satir:[],tesis:{}};kova[t].forEach(function(s){e.satir.indexOf(s)<0&&e.satir.push(s)});
  (G||[]).forEach(function(x){x.tesis&&x.tesis!=="TESİSİ BELİRLENEMEDİ"&&(e.tesis[x.fis]=x.tesis)});list.push(e)});
 var ks=Object.keys(a).sort(function(x,y){return GTS(y)-GTS(x)});ks.slice(30).forEach(function(k){delete a[k]});GAY(a);
 return list.length?{tarih:sira.join(", "),list:list}:null}
function GO(o){if(!o.satir)return o;var tk=TKO(),hm={};Object.keys(tk).forEach(function(q){hm[q]=tk[q][0]});Object.keys(o.tesis).forEach(function(q){hm[q]=o.tesis[q]});var v=GV(o.satir.join("\n"),Object.keys(hm).map(function(k){return{fis:+k,tesis:hm[k]}}));v&&(v.tarih=o.tarih);return v}
function GDP(L){L=(L||[]).filter(Boolean);if(!L.length){alert("Bu günde iş bulunamadı.");return}L.forEach(function(v,vi){setTimeout(function(){GDG(v)},900*vi)})}
function GDG(v){var W=1400,M=20,CW=[110,170,820,260],FN="Calibri,Arial,sans-serif",LH=26,cv=document.createElement("canvas"),x=cv.getContext("2d");
 var sar=function(s,w){x.font="bold 20px "+FN;var k=String(s==null?"":s).split(" "),a=[],r="";k.forEach(function(e){var t=r?r+" "+e:e;x.measureText(t).width>w&&r?(a.push(r),r=e):r=t});r&&a.push(r);return a.length?a:[""]};
 var P=[],n=0;P.push({t:"bas",h:64},{t:"tar",h:40});v.sira.forEach(function(t){P.push({t:"grp",h:46,ad:t},{t:"kol",h:38});v.gr[t].forEach(function(e,i){n++;var s=sar(e.m,CW[2]-24),p=sar(e.p,CW[3]-20),k=sar(e.k,CW[1]-16),m=Math.max(s.length,p.length,k.length);P.push({t:"is",h:Math.max(46,m*LH+20),e:e,i:i,s:s,p:p,k:k})});P.push({t:"bos",h:12})});
 var H=P.reduce(function(a,b){return a+b.h},0)+M*2+30;cv.width=W;cv.height=H;x.fillStyle="#fff";x.fillRect(0,0,W,H);x.textBaseline="middle";var y=M,X0=M,WW=W-2*M;
 var cizgi=function(yy,h){x.strokeStyle="#B9C6DE";x.lineWidth=1;var xx=X0;x.strokeRect(X0+.5,yy+.5,WW-1,h-1);CW.forEach(function(c,i){if(i<3){xx+=c;x.beginPath();x.moveTo(xx+.5,yy);x.lineTo(xx+.5,yy+h);x.stroke()}})};
 var orta=function(sat,cx,yy,h){var b=yy+h/2-(sat.length-1)*LH/2;sat.forEach(function(s,j){x.fillText(s,cx,b+j*LH)})};
 P.forEach(function(r){if(r.t==="bas"){x.fillStyle="#1F3864";x.fillRect(X0,y,WW,r.h);x.fillStyle="#fff";x.font="bold 30px "+FN;x.textAlign="center";x.fillText("GÜNLÜK YAPILAN TEKNİK İŞLER LİSTESİ",W/2,y+r.h/2)}
  else if(r.t==="tar"){x.fillStyle="#555";x.font="18px "+FN;x.textAlign="center";var s=0;v.sira.forEach(function(t){s+=v.gr[t].length});x.fillText("Tarih: "+String(v.tarih).replace(/_/g,".")+"  ·  "+v.sira.length+" tesis  ·  "+s+" iş",W/2,y+r.h/2)}
  else if(r.t==="grp"){x.fillStyle="#2E5395";x.fillRect(X0,y,WW,r.h);x.fillStyle="#fff";x.font="bold 22px "+FN;x.textAlign="left";x.fillText(r.ad,X0+14,y+r.h/2)}
  else if(r.t==="kol"){x.fillStyle="#D9E2F3";x.fillRect(X0,y,WW,r.h);cizgi(y,r.h);x.fillStyle="#1F3864";x.font="bold 17px "+FN;x.textAlign="center";var xx=X0;["SIRA NO","İŞ KODU","YAPILAN İŞ","PAYLAŞIM YAPAN"].forEach(function(h,i){x.fillText(h,xx+CW[i]/2,y+r.h/2);xx+=CW[i]})}
  else if(r.t==="is"){x.fillStyle=r.i%2?"#F2F5FB":"#fff";x.fillRect(X0,y,WW,r.h);cizgi(y,r.h);x.fillStyle="#000";x.font="bold 20px "+FN;x.textAlign="center";orta([String(r.i+1)],X0+CW[0]/2,y,r.h);x.fillStyle="#C00000";orta(r.k,X0+CW[0]+CW[1]/2,y,r.h);x.fillStyle="#000";x.textAlign="left";orta(r.s,X0+CW[0]+CW[1]+12,y,r.h);x.textAlign="center";orta(r.p,X0+CW[0]+CW[1]+CW[2]+CW[3]/2,y,r.h)}
  y+=r.h});
 x.fillStyle="#555";x.font="italic 17px "+FN;x.textAlign="right";x.fillText("Toplam "+n+" iş",W-M,y+14);
 cv.toBlob(function(b){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="GUNLUK_TEKNIK_ISLER_"+v.tarih+".png";a.style.display="none";document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},4000)},"image/png")}
function GI(o){var v=GO(o);if(!v){alert("Bu günde iş bulunamadı.");return}GDP([v])}
function GB(B,G,V){var o=null;try{o=GK(B,G)}catch(e){console.error(e)}var b=document.getElementById("__snGunluk");b&&(b.onclick=function(){o&&o.list?GDP(o.list.map(GO)):alert("Listede iş bulunamadı.")})}
function GA(u,geri){var a=GAO(),ks=Object.keys(a).sort(function(x,y){return GTS(y)-GTS(x)}),s="padding:5px 6px;border-bottom:1px solid #E3E6EA;font-size:13px";
 u(ks.length?'Son 30 günün günlük işler listeleri. İstediğin günü tekrar görsel (PNG) olarak indirebilirsin.<div style="max-height:50vh;overflow:auto;margin-top:6px"><table style="border-collapse:collapse;width:100%">'+ks.map(function(k){var o=GO(a[k])||{sira:[],gr:{}},n=0;o.sira.forEach(function(t){n+=o.gr[t].length});
  return'<tr><td style="'+s+';font-weight:bold">'+k.replace(/_/g,".")+'</td><td style="'+s+'">'+o.sira.length+' tesis · '+n+' iş</td><td style="'+s+';text-align:right;white-space:nowrap"><a href="#" data-gi="'+k+'" style="display:inline-block;padding:3px 10px;border-radius:5px;background:#6B4E9B;color:#fff;text-decoration:none;font-weight:bold;font-size:12px">🖼 İndir</a> <a href="#" data-gs="'+k+'" style="display:inline-block;padding:3px 10px;border-radius:5px;background:#C00000;color:#fff;text-decoration:none;font-weight:bold;font-size:12px">🗑</a></td></tr>'}).join("")+'</table></div>':"Henüz kayıtlı günlük liste yok. Sonuçlandır'da Kontrol Et'e bastığın her liste buraya otomatik kaydedilir.");
 var p=document.getElementById("__snPanel");p&&p.insertAdjacentHTML("beforeend",C("__snGaGeri","← Geri","#555"));
 Array.prototype.forEach.call(document.querySelectorAll("[data-gi]"),function(x){x.onclick=function(){GI(a[x.getAttribute("data-gi")]);return!1}});
 Array.prototype.forEach.call(document.querySelectorAll("[data-gs]"),function(x){x.onclick=function(){var k=x.getAttribute("data-gs");confirm(k.replace(/_/g,".")+" tarihli günlük liste silinsin mi?")&&(delete a[k],GAY(a),GA(u,geri));return!1}});
 var g=document.getElementById("__snGaGeri");g&&(g.onclick=geri)}
async function w(){var e,t,u=function(){var e=document.getElementById("__snPanel");return e&&e.remove(),(e=document.createElement("div")).id="__snPanel",e.style.cssText="position:fixed;top:16px;right:16px;z-index:2147483647;background:#fff;border:2px solid #2E7D32;border-radius:8px;padding:14px 18px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25);width:min(820px, calc(100vw - 32px));box-sizing:border-box;line-height:1.45",document.body.appendChild(e),function(t){e.innerHTML='<div style="font-weight:bold;color:#2E7D32;margin-bottom:6px">SONUÇLANDIR</div>'+t+'<div style="text-align:right;margin-top:8px"><a href="#" id="__snKapat" style="color:#2E7D32">Kapat</a></div>',document.getElementById("__snKapat").onclick=function(){return e.remove(),!1}}}(),d=s(window.top)||s(window),p=new URLSearchParams;if(d){var A=d.document.forms.FRM_FILT;e=A.action,Array.prototype.forEach.call(A.elements,function(e){e.name&&p.set(e.name,e.value)})}else{var E=c(window.top)||c(window);if(!E)return void u("Minerva oturumu bulunamadı.<br>Önce Minerva'ya giriş yapın, sonra yer imine tekrar tıklayın.");e=location.origin+"/pls/ple/SVA00_V5_BRW";var y=new Date;y.setFullYear(y.getFullYear()-1);var k={PSID:E,PMODUL:"CRAS",PMODULKEY:"A0420",CALLFROM:"",PSCRMODE:"WIN_NOTRA",POBJ_ARG:"OWN",PSPECIAL:"",PDAY:"",WINUPD_FID:"",WINUPD_FUNC:"",WINUPD_TIP:"",PTECH_TITLE:"",PDATE_PER:"E",PDATE_B:m(y.getDate())+"/"+m(y.getMonth()+1)+"/"+y.getFullYear(),PDATE_S:(t=new Date,m(t.getDate())+"/"+m(t.getMonth()+1)+"/"+t.getFullYear())};Object.keys(k).forEach(function(e){p.set(e,k[e])})}var L={PDATE_PER:"E",PDATE_B:function(){var y=new Date;y.setFullYear(y.getFullYear()-1);return m(y.getDate())+"/"+m(y.getMonth()+1)+"/"+y.getFullYear()}(),PDATE_S:function(){var y=new Date;return m(y.getDate())+"/"+m(y.getMonth()+1)+"/"+y.getFullYear()}(),PTYPE:"A",PSERVICE_TYPE:"*",PM_YAA07:"*",PM_SVT10:"13",PSDB00_TYPE:"*",PSVT03:"*",PSVT01:"*",PM_OWNER:"",PM_SORUMLU:"",PTESLIM_PER:"E",PTESLIM_B:"",PTESLIM_S:"",PSRCTIP:"B",PSRCKEY:"",PORDERBY:"AU"};Object.keys(L).forEach(function(e){p.set(e,L[e])});var N=p.get("PSID")||"",w=e.replace(/SVA00_V5_BRW.*$/i,"")+"SVA00_01_SCR?PSID="+N+"&PMODUL=CRAS&PMODULKEY=A042030&PSCRMODE=MASTER_WIN&V_ID=";try{var P=d&&/zsrc\s*=\s*"([^"]*V_ID=)"/.exec(String(d.codeedit));P&&(w=P[1])}catch(e){}var O={};if(window.__snApi){var __p=document.getElementById("__snPanel");__p&&__p.remove();window.__snApi({liste:ESL,form:_,tesis:f,kapat:function(id,s){return h(w,{id:id,sonuc:s})},statu:ESD,tarih:v,est:EST});return}async function _(e){if(O[e])return O[e];try{var t=await fetch(w+e,{credentials:"same-origin"});O[e]=function(e){for(var t=(new DOMParser).parseFromString(e,"text/html").querySelectorAll("*"),r="",i={aciklama:"",talimat:"",isyeri:""},s=0;s<t.length;s++){var c=t[s],u=c.tagName,nm9=c.getAttribute("name");"p_SONUCDESC"===nm9&&(i.sonuc=a(c.value||c.textContent||c.getAttribute("value")));"p_CLOSE_TRH"===nm9&&(i.kapanis=a(c.getAttribute("value")||c.value||""));if("TEXTAREA"===u)"A"!==r||i.aciklama?"T"!==r||i.talimat||(i.talimat=a(c.value||c.textContent),r=""):(i.aciklama=a(c.value||c.textContent),r="");else if("SELECT"===u||"INPUT"===u){var d=(c.getAttribute("type")||"text").toLowerCase();"Y"!==r||i.isyeri||"SELECT"!==u&&"text"!==d||(i.isyeri=l(c,e),r="")}else{var f=n(0===c.children.length||/^(TD|TH|LEGEND|LABEL)$/.test(u)?c.textContent:o(c)).replace(/\s*:$/,"");"AÇIKLAMA"===f?r="A":"SERVİS TALİMATI"===f?r="T":"İŞ YERİ"===f&&(r="Y")}}var m=function(e){return!e||e.replace(/[\s.\-_,]/g,"").length<3};return i.formAciklama=i.aciklama,m(i.aciklama)&&(i.aciklama=m(i.talimat)?"":i.talimat),i}(r(await t.arrayBuffer(),t.headers.get("content-type")))}catch(t){O[e]={aciklama:"",talimat:"",isyeri:""}}return O[e]}async function ESL(){var ar=[];for(var a=0;a<3;a++){var o=new URLSearchParams(p.toString());o.set("PSTATU",["A","B","C"][a]);o.set("PSATIR","500");for(var s=1;s<20;s++){o.set("PGBEG",String(s));var c=await fetch(e,{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:o.toString()}),q=i(r(await c.arrayBuffer(),c.headers.get("content-type")));if(!q.satirlar.length)break;if((ar=ar.concat(q.satirlar)).filter(function(z){return z.statu===q.satirlar[0].statu}).length>=q.toplam)break}}
 var tek={};return ar.filter(function(z){return!tek[z.id]&&(tek[z.id]=1)&&!(window.__snKapali&&window.__snKapali[z.id])})}
function ESG(geri){var b=document.getElementById("__esGeri");b&&(b.onclick=geri)}
function EST(a,b){if(a===b)return 2;var w1=function(s){return(n(s).match(/^[A-ZÇĞİÖŞÜ]+/)||[""])[0]},x1=w1(a);return x1.length>=4&&x1===w1(b)?1:0}
async function ESD(id){try{var t=await fetch(w+id,{credentials:"same-origin",cache:"no-store"}),x2=r(await t.arrayBuffer(),t.headers.get("content-type")),m2=/FRM_CODE\.p_STATU\.value\s*=\s*["']([A-Z])["']/.exec(x2);return m2?m2[1]:""}catch(x){return""}}
function ESB(kid,cid){S(T().map(function(z){return z.id===kid?Object.assign({},z,{bagli:cid}):z}))}
/* Sonuçlanan işler (Fatih 2026-12-21): kapalı (T) işleri tarih aralığıyla çeker, sonuç yazısıyla Excel verir */
function SNX(bas,bsl,sat){var X=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")},H="ABCDEFGHIJ",W=[6,13,17,10,30,55,55],
 hc=function(r,c,v,s){return'<c r="'+H[c]+r+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+X(v)+"</t></is></c>"},
 sd='<row r="1">'+hc(1,0,bas,1)+"</row>"+'<row r="2">'+bsl.map(function(v,c){return hc(2,c,v,2)}).join("")+"</row>"+sat.map(function(rw,k){return'<row r="'+(k+3)+'">'+rw.map(function(v,c){return hc(k+3,c,v,3)}).join("")+"</row>"}).join(""),
 F=[["[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ["_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ["xl/workbook.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="SONUCLANAN ISLER" sheetId="1" r:id="rId1"/></sheets></workbook>'],
  ["xl/_rels/workbook.xml.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ["xl/styles.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E78"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB9C6DE"/></left><right style="thin"><color rgb="FFB9C6DE"/></right><top style="thin"><color rgb="FFB9C6DE"/></top><bottom style="thin"><color rgb="FFB9C6DE"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
  ["xl/worksheets/sheet1.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+W.map(function(w,c){return'<col min="'+(c+1)+'" max="'+(c+1)+'" width="'+w+'" customWidth="1"/>'}).join("")+"</cols><sheetData>"+sd+'</sheetData><autoFilter ref="A2:'+H[bsl.length-1]+(sat.length+2)+'"/><pageSetup orientation="landscape"/></worksheet>']];
 var en=new TextEncoder,cr=[],pa=[],ce=[],of=0,u2=function(e){return[255&e,e>>>8&255]},u4=function(e){return[255&e,e>>>8&255,e>>>16&255,e>>>24&255]};
 for(var q=0;q<256;q++){var c0=q;for(var j=0;j<8;j++)c0=1&c0?3988292384^c0>>>1:c0>>>1;cr[q]=c0>>>0}
 F.forEach(function(f){var nm=en.encode(f[0]),da=en.encode(f[1]),c=4294967295;for(var i=0;i<da.length;i++)c=cr[255&(c^da[i])]^c>>>8;c=(4294967295^c)>>>0;
  var h=[].concat(u4(67324752),u2(20),u2(2048),u2(0),u2(0),u2(33),u4(c),u4(da.length),u4(da.length),u2(nm.length),u2(0));pa.push(new Uint8Array(h),nm,da);
  ce.push(new Uint8Array([].concat(u4(33639248),u2(20),u2(20),u2(2048),u2(0),u2(0),u2(33),u4(c),u4(da.length),u4(da.length),u2(nm.length),u2(0),u2(0),u2(0),u2(0),u4(0),u4(of))),nm);of+=h.length+nm.length+da.length});
 var cs=0;ce.forEach(function(x){pa.push(x);cs+=x.length});pa.push(new Uint8Array([].concat(u4(101010256),u2(0),u2(0),u2(F.length),u2(F.length),u4(cs),u4(of),u2(0))));
 return new Blob(pa,{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})}
function SNL(u,U,A){
 var P=function(q){return(q<10?"0":"")+q},bu=new Date,Y=bu.getFullYear(),iso=function(d){return d.getFullYear()+"-"+P(d.getMonth()+1)+"-"+P(d.getDate())},
  mn=function(s){var m=/(\d{4})-(\d\d)-(\d\d)/.exec(s||"");return m?m[3]+"/"+m[2]+"/"+m[1]:""},tr=function(s){var m=/(\d{4})-(\d\d)-(\d\d)/.exec(s||"");return m?m[3]+"."+m[2]+"."+m[1]:""},
  X=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")},
  bt=function(id,c,t){return'<button id="'+id+'" style="margin:6px 6px 0 0;padding:8px 12px;border:0;border-radius:6px;background:'+c+';color:#fff;font-weight:bold;cursor:pointer">'+t+"</button>"},
  $=function(id){return document.getElementById(id)},gB=iso(new Date(Y,0,1)),gS=iso(bu);
 function ilk(){var yb="";for(var y=Y;y>=Y-4;y--)yb+=bt("__snlY"+y,"#6B4E9B",String(y));
  u('<div style="font-weight:bold;color:#8B5E00;font-size:15px">📚 SONUÇLANAN İŞLER</div><div style="font-size:13px;color:#555;margin:4px 0">Kapatılmış işleri tarih aralığına göre getirir, Excel olarak indirir. (Tarih = işin açılış tarihi)</div>'+
   '<div style="margin-top:6px"><b>Yıl seç:</b><br>'+yb+'</div><div style="margin-top:10px"><b>ya da tarih aralığı:</b><br>Başlangıç <input type="date" id="__snlB" value="'+gB+'" style="padding:4px"> Bitiş <input type="date" id="__snlS" value="'+gS+'" style="padding:4px"></div>'+
   bt("__snlGetir","#2E7D32","⬇ İşleri getir")+bt("__snlGeri","#777","← Geri"));
  for(var y=Y;y>=Y-4;y--)(function(y){$("__snlY"+y).onclick=function(){$("__snlB").value=y+"-01-01";$("__snlS").value=y===Y?iso(bu):y+"-12-31"}})(y);
  $("__snlGeri").onclick=function(){U()};
  $("__snlGetir").onclick=function(){var b=$("__snlB").value,s=$("__snlS").value;if(!b||!s||b>s){alert("Başlangıç ve bitiş tarihini doğru seçin.");return}gB=b;gS=s;getir(b,s)}}
 async function getir(B,S){var dur=0,L=[],gor={};
  u('<div style="font-weight:bold;color:#8B5E00">📚 SONUÇLANAN İŞLER · '+tr(B)+" – "+tr(S)+'</div><div id="__snlD" style="margin:10px 0">Kapalı işler listesi okunuyor…</div>'+bt("__snlDur","#C00000","■ Durdur (okunanlarla devam)"));
  var yaz=function(h){var d=$("__snlD");d&&(d.innerHTML=h)};$("__snlDur").onclick=function(){dur=1;this.disabled=!0;this.textContent="Durduruluyor…"};
  /* kapanan işin statü detayı açık işinkinden farklı (Avrupa açık 02) → filtre "*", satırlar şeflik adıyla süzülür (Fatih 2026-12-21: 'bulunamadı' dedi) */
  var SK="13"===A.p.get("PM_SVT10")?/AT[ÖO]LYE/:/AVRUPA/,okunan=0;
  try{var q=new URLSearchParams(A.p.toString());q.set("PSTATU","T");q.set("PM_SVT10","*");q.set("PSATIR","500");q.set("PDATE_PER","E");q.set("PDATE_B",mn(B));q.set("PDATE_S",mn(S));
   for(var s=1;s<400&&!dur;s++){q.set("PGBEG",String(s));var c=await fetch(A.e,{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:q.toString()}),R=A.i(A.r(await c.arrayBuffer(),c.headers.get("content-type"))),yeni=0;
    R.satirlar.forEach(function(z){gor[z.id]||(gor[z.id]=1,yeni++,okunan++,window.__snlOrnek=window.__snlOrnek||z.x,SK.test(String(z.x||"").toLocaleUpperCase("tr-TR"))&&L.push(z))});yaz("Kapalı işler listesi okunuyor… sayfa "+s+" · "+okunan+" satır, şefliğe ait <b>"+L.length+"</b> iş");
    if(!yeni||R.satirlar.length<500||okunan>=R.toplam)break}}catch(x){u("Liste okunamadı: "+X(x.message)+"<br>Minerva'ya yeniden girip tekrar deneyin."+bt("__snlGeri","#777","← Geri"));$("__snlGeri").onclick=ilk;return}
  if(!L.length){u("Bu tarih aralığında sonuçlanmış iş bulunamadı ("+tr(B)+" – "+tr(S)+").<br><span style=\"font-size:12px;color:#777\">Minerva'dan okunan kapalı satır: "+okunan+(okunan?" · şeflik adı ("+SK.source+") hiçbirinde geçmedi. Örnek satır: "+X(String((window.__snlOrnek||"")).slice(0,200)):"")+"</span><br>"+bt("__snlGeri","#777","← Geri"));$("__snlGeri").onclick=ilk;return}
  var sira=0,bit=0,ok=[];async function isci(){for(;!dur&&sira<L.length;){var z=L[sira++],d=await A._(z.id);z.talep=d.aciklama||"";z.sonuc=d.sonuc||"";z.kapanis=d.kapanis||"";z.tesis=A.f({musteri:z.musteri,aciklama:d.aciklama,talimat:d.talimat,isyeri:d.isyeri});ok.push(z);bit++;bit%5||yaz("İş ayrıntıları okunuyor… <b>"+bit+" / "+L.length+"</b>")}}
  await Promise.all([isci(),isci(),isci(),isci()]);
  ok.sort(function(a,b){return(A.v(a.tarih)||0)-(A.v(b.tarih)||0)||(+a.fis||0)-(+b.fis||0)});sonuc(ok,L.length,B,S)}
 function sonuc(ok,top,B,S){var ay={},ts={},ad=["","OCAK","ŞUBAT","MART","NİSAN","MAYIS","HAZİRAN","TEMMUZ","AĞUSTOS","EYLÜL","EKİM","KASIM","ARALIK"];
  ok.forEach(function(z){var m=/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/.exec(z.tarih),k=m?m[3]+"-"+P(+m[2]):"?";ay[k]=(ay[k]||0)+1;ts[z.tesis]=(ts[z.tesis]||0)+1});
  var sat=ok.map(function(z,i){return[String(i+1),z.tarih,z.kapanis,String(z.fis),z.tesis,z.talep,z.sonuc]}),
   bl=SNX("SONUÇLANAN İŞLER  "+tr(B)+" – "+tr(S)+"  ("+ok.length+" iş)",["SIRA","AÇILIŞ TARİHİ","KAPANIŞ TARİHİ","FİŞ NO","TESİS","TALEP","YAPILAN İŞ (SONUÇ)"],sat),
   dn="SONUCLANAN_ISLER_"+tr(B).replace(/\./g,"_")+"-"+tr(S).replace(/\./g,"_")+".xlsx",td='style="padding:3px 8px;border-bottom:1px solid #eee"',
   ayH=Object.keys(ay).sort().map(function(k){var m=/(\d{4})-(\d\d)/.exec(k);return"<tr><td "+td+">"+(m?ad[+m[2]]+" "+m[1]:"Tarihsiz")+"</td><td "+td+' align="right"><b>'+ay[k]+"</b></td></tr>"}).join(""),
   tsH=Object.keys(ts).sort(function(a,b){return ts[b]-ts[a]}).slice(0,10).map(function(k){return"<tr><td "+td+">"+X(k)+"</td><td "+td+' align="right"><b>'+ts[k]+"</b></td></tr>"}).join("");
  u('<div style="font-weight:bold;color:#8B5E00;font-size:15px">📚 SONUÇLANAN İŞLER · '+tr(B)+" – "+tr(S)+'</div><div style="margin:6px 0;font-size:15px">Toplam <b>'+ok.length+"</b> iş"+(ok.length<top?' <span style="color:#C00000">(durduruldu: '+top+" işin "+ok.length+" tanesi okundu)</span>":"")+"</div>"+
   '<a href="'+URL.createObjectURL(bl)+'" download="'+dn+'" style="display:block;margin:8px 0;padding:10px 12px;border-radius:6px;color:#fff;text-decoration:none;font-weight:bold;text-align:center;background:#1E7B34">⬇ Excel indir ('+ok.length+" iş)</a>"+
   '<div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13px"><div><b>Aylara göre</b><table style="border-collapse:collapse">'+ayH+'</table></div><div><b>En çok iş yapılan 10 tesis</b><table style="border-collapse:collapse">'+tsH+"</table></div></div>"+
   bt("__snlYeni","#8B5E00","🔎 Başka tarih")+bt("__snlGeri","#777","← Geri"));
  $("__snlYeni").onclick=ilk;$("__snlGeri").onclick=function(){U()}}
 ilk()}
function BPDF(n){var e0=new Date,a=Math.floor(Date.UTC(e0.getFullYear(),e0.getMonth(),e0.getDate())/864e5),z=new Date(),p=function(q){return(q<10?"0":"")+q},gt=p(z.getDate())+"."+p(z.getMonth()+1)+"."+z.getFullYear(),ad="BEKLEYEN_ISLER_"+gt.replace(/\./g,"_"),c="padding:5px 7px;border:1px solid #B7C3D0;vertical-align:top;font-size:10.5pt",h="padding:6px 7px;border:1px solid #1F4E78;background:#1F4E78;color:#fff;text-align:left;font-size:10.5pt;-webkit-print-color-adjust:exact;print-color-adjust:exact",d='<!doctype html><html><head><meta charset="utf-8"><title>'+ad+'</title><style>@page{size:A4;margin:12mm}body{font-family:Calibri,Arial,sans-serif;color:#111;margin:0}table{border-collapse:collapse;width:100%}tr{page-break-inside:avoid}thead{display:table-header-group}</style></head><body><div style="font-size:16pt;font-weight:bold;color:#1F4E78">BEKLEYEN KODSUZ İŞLER</div><div style="font-size:10pt;color:#555;margin:3px 0 10px">Liste tarihi: '+gt+" "+p(z.getHours())+":"+p(z.getMinutes())+" · Toplam "+n.length+' iş</div><table><thead><tr><th style="'+h+'">#</th><th style="'+h+'">Tarih</th><th style="'+h+'">Tesis</th><th style="'+h+'">Yapılan iş</th><th style="'+h+'">Kalan</th></tr></thead><tbody>'+n.map(function(e,i){return'<tr><td style="'+c+'">'+(i+1)+'</td><td style="'+c+';white-space:nowrap">'+x(e.gun)+'</td><td style="'+c+'">'+g(e.tesis)+'</td><td style="'+c+'">'+g(e.metin)+'</td><td style="'+c+';white-space:nowrap">'+Math.max(0,30-(a-e.gun))+" gün</td></tr>"}).join("")+"</tbody></table></body></html>",f=document.createElement("iframe");f.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";document.body.appendChild(f);var w=f.contentWindow,eb=document.title,bitti=!1,temizle=function(){bitti||(bitti=!0,document.title=eb,setTimeout(function(){f.remove()},500))};w.document.open();w.document.write(d);w.document.close();document.title=ad;w.onafterprint=temizle;setTimeout(function(){w.focus();w.print();setTimeout(temizle,60000)},300)}
async function ES(){var DUS=0,bg=T().filter(function(z){return z.bagli});
 for(var q0=0;q0<bg.length;q0++){u("Bağlı talepler kontrol ediliyor… <b>"+(q0+1)+" / "+bg.length+"</b>");"T"===await ESD(bg[q0].bagli)&&(I([bg[q0].id]),DUS++)}
 var L0=T().sort(function(a,b){return a.gun-b.gun});
 if(!L0.length&&DUS){u(DUS+" kodsuz iş, bağlı talebi kapalı olduğu için listeden düşürüldü. Eşleştirilecek başka iş yok."+C("__esGeri","← Geri","#555"));ESG(U);return}
 if(!L0.length){u("Eşleştirilecek kodsuz iş yok."+C("__esGeri","← Geri","#555"));ESG(U);return}
 u("Minerva'daki açık işler okunuyor…");var H2;
 try{H2=await ESL()}catch(x){u("Liste okunamadı: "+g(x.message)+C("__esGeri","← Geri","#555"));ESG(U);return}
 var X0=Math.min.apply(null,L0.map(function(z){return z.gun})),J2=H2.filter(function(z){var t=v(z.tarih);return null===t||t>=X0-1});
 for(var q=0;q<J2.length;q++){u("Yeni talepler okunuyor… <b>"+(q+1)+" / "+J2.length+"</b>");var ee=await _(J2[q].id);J2[q].talep=ee.aciklama||ee.talimat||"";J2[q].tesis=f({musteri:J2[q].musteri,aciklama:ee.aciklama,talimat:ee.talimat,isyeri:ee.isyeri})}TKY(J2);
 J2.sort(function(a,b){return(v(b.tarih)||0)-(v(a.tarih)||0)||b.fis-a.fis});
 var st="padding:6px;border-bottom:1px solid #E3E6EA;vertical-align:top;font-size:12.5px",sh="padding:5px 6px;border-bottom:2px solid #1F4E78;text-align:left;font-size:12px;color:#1F4E78";
 var opt=function(c){var t=c.talep.length>70?c.talep.slice(0,70)+"…":c.talep;return'<option value="'+c.id+'">'+c.fis+" · "+g(String(c.tarih).slice(0,10))+" · "+g(t)+"</option>"};
 var satir=L0.map(function(k,ix){var ay=J2.filter(function(c){return EST(k.tesis,c.tesis)&&!((v(c.tarih)||1e9)<k.gun-1)}),dg=J2.filter(function(c){return ay.indexOf(c)<0});
  return'<tr><td style="'+st+';white-space:nowrap">'+x(k.gun)+'</td><td style="'+st+';font-weight:bold">'+g(k.tesis)+'</td><td style="'+st+'">'+g(k.metin)+'</td><td style="'+st+'"><select data-es="'+ix+'" style="width:100%;max-width:340px;font:12.5px Calibri,Arial,sans-serif;padding:3px"><option value="">— talep seç —</option>'+
  (ay.length?'<optgroup label="'+g(k.tesis)+' talepleri">'+ay.map(opt).join("")+"</optgroup>":'<option value="" disabled>(bu tesiste yeni talep yok)</option>')+
  (dg.length?'<optgroup label="Diğer tesisler">'+dg.map(function(c){return opt(c).replace(" · "," · ["+g(c.tesis)+"] · ")}).join("")+"</optgroup>":"")+
  '<option value="SIL">🗑 Elle kapatıldı / listeden sil</option></select></td><td style="'+st+'"><button data-esil="'+ix+'" title="Bu işi listeden sil" style="border:1px solid #E0A0A0;background:#FDEEEE;color:#C00000;border-radius:5px;padding:3px 8px;font:bold 12.5px Calibri,Arial,sans-serif;cursor:pointer;white-space:nowrap">🗑 Sil</button></td></tr>'}).join("");
 u((DUS?'<div style="color:#2E7D32;margin-bottom:6px">'+DUS+" kodsuz iş, bağlı talebi kapalı olduğu için listeden düşürüldü.</div>":"")+"<b>"+L0.length+"</b> kodsuz iş var. Her birinin karşısından muhasebecinin açtığı talebi seç; talep açılmamışsa boş bırak.<div style=\"max-height:55vh;overflow:auto;margin-top:6px\"><table style=\"border-collapse:collapse;width:100%\"><tr><th style=\""+sh+"\">Tarih</th><th style=\""+sh+"\">Tesis</th><th style=\""+sh+"\">Yapılan iş</th><th style=\""+sh+"\">Açılan talep</th><th style=\""+sh+"\"></th></tr>"+satir+"</table></div>"+C("__esKapat","✔ Seçilenleri kapat","#2E7D32")+C("__esPdf","📄 Listeyi PDF olarak indir","#1F4E78")+C("__esTumSil","🗑 Tümünü sil","#C00000")+C("__esGeri","← Geri","#555"));
 ESG(U);document.getElementById("__esPdf").onclick=function(){BPDF(L0)};
 /* Kodsuz işi talep aramadan doğrudan sil / hepsini sil (Fatih 2026-12-21) */
 Array.prototype.forEach.call(document.querySelectorAll("[data-esil]"),function(b){b.onclick=function(){var k=L0[+b.getAttribute("data-esil")];if(!confirm(k.tesis+" – "+k.metin+"\n\nBu kodsuz iş listeden silinsin mi? Geri alınamaz."))return;I([k.id]);var tr=b.closest("tr");tr&&tr.parentNode.removeChild(tr)}});
 document.getElementById("__esTumSil").onclick=function(){var n=T().length;if(!n){alert("Listede kodsuz iş yok.");return}if(!confirm("Listedeki "+n+" kodsuz işin HEPSİ silinsin mi? Geri alınamaz."))return;I(T().map(function(z){return z.id}));u("Kodsuz işlerin hepsi silindi ("+n+" iş)."+C("__esGeri","← Geri","#555"));ESG(U)};
 document.getElementById("__esKapat").onclick=async function(){
  var sec=[],kul={},hata="";Array.prototype.forEach.call(document.querySelectorAll("[data-es]"),function(s){if(!s.value)return;var k=L0[+s.getAttribute("data-es")];if(s.value==="SIL"){sec.push({k:k,sil:1});return}
   if(kul[s.value])hata="Aynı talep iki farklı işe seçilmiş, kontrol edin.";kul[s.value]=1;sec.push({k:k,c:J2.filter(function(c){return c.id===s.value})[0]})});
  if(hata){alert(hata);return}if(!sec.length){alert("Hiç seçim yapılmadı.");return}
  var sonuc=[];for(var q=0;q<sec.length;q++){var y2=sec[q];
   if(y2.sil){I([y2.k.id]);sonuc.push({k:y2.k,d:"silindi"});continue}
   u("Kapatılıyor… <b>"+(q+1)+" / "+sec.length+"</b><br>"+y2.c.fis+" – "+g(y2.k.metin)+'<div style="color:#555;font-size:12.5px;margin-top:6px">Bitene kadar bu sayfayı kapatmayın.</div>');
   ESB(y2.k.id,y2.c.id);var rs=await h(w,{id:y2.c.id,sonuc:y2.k.metin});"tamam"!==rs.durum&&"zaten"!==rs.durum&&"T"===await ESD(y2.c.id)&&(rs={durum:"tamam",not:""});("tamam"===rs.durum||"zaten"===rs.durum)&&(I([y2.k.id]),(window.__snKapali=window.__snKapali||{})[y2.c.id]=1);sonuc.push({k:y2.k,c:y2.c,d:rs.durum,not:rs.not})}
  u('<table style="border-collapse:collapse;width:100%"><tr><th style="'+sh+'">Yapılan iş</th><th style="'+sh+'">Talep</th><th style="'+sh+'">Durum</th></tr>'+sonuc.map(function(z){var renk=z.d==="tamam"?"#2E7D32":z.d==="hata"?"#C00000":"#B26A00",yz=z.d==="tamam"?"✔ Sonuçlandırıldı":z.d==="zaten"?"Zaten kapalıydı":z.d==="silindi"?"Listeden silindi":"✖ "+g(z.not||"");
   return'<tr><td style="'+st+'">'+g(z.k.tesis)+" – "+g(z.k.metin)+'</td><td style="'+st+';font-weight:bold">'+(z.c?z.c.fis:"–")+'</td><td style="'+st+";color:"+renk+';font-weight:bold">'+yz+"</td></tr>"}).join("")+"</table>"+'<div style="color:#555;font-size:12.5px;margin-top:6px">Listede kalan kodsuz iş: <b>'+T().length+"</b></div>"+C("__esGeri","← Geri","#555"));ESG(U)}}
var D=b();try{localStorage.removeItem("__atolyeMinervaBekleyenIsler")}catch(e){}var B="",U=function(){var e=T().length;u('Kapatılacak işleri yapıştırın:<br><span style="color:#555;font-size:13px"><b>Kodlu iş:</b> 11105&nbsp;&nbsp;Musluk tamir edildi. (S.P)<br><b>Kodsuz iş:</b> BEKLEYEN 28.10.2026 FLORYA | Sahil duylu lambalar değiştirildi. (Ö.F.Ş)</span><textarea id="__snGiris" style="width:100%;height:220px;box-sizing:border-box;font:13px Consolas,monospace;border:1px solid #9AA9B8;border-radius:6px;padding:8px;margin-top:8px"></textarea>'+(D.length?'<div style="color:#B26A00;font-size:12.5px;margin-top:6px">30 günü geçtiği için bekleyenlerden çıkarıldı: '+g(D.map(function(e){return e.tesis+" – "+e.metin}).join(" / "))+"</div>":"")+C("__snKontrol","Kontrol Et","#1F4E78")+C("__snEs","🔗 Kodsuz işler ("+T().length+") – talep seç / kapat","#B26A00")+(T().length?C("__snPdf2","📄 Kodsuz işler listesini PDF indir","#1F4E78"):"")+C("__snGa","📁 Günlük işler arşivi ("+Object.keys(GAO()).length+" gün)","#6B4E9B"));var t=document.getElementById("__snGiris");t.value=B,t.focus(),t.oninput=function(){B=t.value},document.getElementById("__snGa").onclick=function(){GA(u,U)},document.getElementById("__snEs").onclick=function(){ES()};var PB=document.getElementById("__snPdf2");PB&&(PB.onclick=function(){BPDF(T().sort(function(a,b){return a.gun-b.gun}))})};U(),"arsiv"===window.__snAc&&(window.__snAc=0,GA(u,U)),"sonuc"===window.__snAc&&(window.__snAc=0,SNL(u,U,{e:e,p:p,i:i,r:r,_:_,f:f,v:v})),await new Promise(function(e){document.addEventListener("click",function t(n){n.target&&"__snKontrol"===n.target.id&&(document.removeEventListener("click",t,!0),e())},!0)});try{GK(B,[])}catch(e){console.error("Günlük arşiv:",e)}var M=K(B),z=function(L){var t=T(),gr={},ek=0,ay=0,atl=[];try{gr=JSON.parse(localStorage.getItem("__atolyeMinervaKodsuzGorulen")||"{}")}catch(x){}var bg=Math.floor(Date.now()/864e5);Object.keys(gr).forEach(function(q){bg-gr[q]>60&&delete gr[q]});L.forEach(function(e){var key=e.gun+"|"+e.tesis+"|"+n(e.metin).replace(/[^A-ZÇĞİÖŞÜ0-9]/g,"");if(gr[key]){ay++;atl.push(e);return}gr[key]=e.gun;e.ek=bg;t.push(e);ek++});var hz=ek&&!S(t);if(hz){ek=0;alert("Kodsuz işler KAYDEDİLEMEDİ: tarayıcı hafızası dolu.\nGünlük İşler Arşivi'nden eski günleri silip tekrar deneyin.")}try{hz||localStorage.setItem("__atolyeMinervaKodsuzGorulen",JSON.stringify(gr))}catch(x){}/* daha önce görülüp listede olmayanları elle yine ekle (Fatih 2026-12-21: 'eklendi diyor ama eklemiyor') */
if(atl.length){var anah=function(e){return e.gun+"|"+e.tesis+"|"+n(e.metin).replace(/[^A-ZÇĞİÖŞÜ0-9]/g,"")},var0={};T().forEach(function(e){var0[anah(e)]=1});atl=atl.filter(function(e){return!var0[anah(e)]});ay=atl.length;
 atl.length&&document.addEventListener("click",function yy(ev){if(!ev.target||"__snYine"!==ev.target.id)return;document.removeEventListener("click",yy,!0);var t2=T();atl.forEach(function(e){e.ek=bg;t2.push(e)});S(t2)?(ev.target.textContent="✔ "+atl.length+" iş kodsuz işlere eklendi (şu an listede "+T().length+" iş)",ev.target.disabled=!0,ev.target.style.background="#2E7D32"):alert("Kaydedilemedi: tarayıcı hafızası dolu.")},!0)}
return{ek:ek,ay:ay}}(M.bekleyen),Y=[];if(M.liste.length||M.bekleyen.length){var H;u("Minerva'daki açık işler okunuyor…");try{H=await async function(e,t){for(var n=[],a=0;a<3;a++){var l=["A","B","C"][a],o=new URLSearchParams(t.toString());o.set("PSTATU",l),o.set("PSATIR","500");for(var s=1;s<20;s++){o.set("PGBEG",String(s));var c=await fetch(e,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:o.toString()}),u=i(r(await c.arrayBuffer(),c.headers.get("content-type")));if(!u.satirlar.length)break;if((n=n.concat(u.satirlar)).filter(function(e){return e.statu===u.satirlar[0].statu}).length>=u.toplam)break}}return n}(e,p)}catch(e){return void u("Liste okunamadı: "+g(e.message)+"<br>Minerva'ya yeniden girip tekrar deneyin.")}var Z={};H.forEach(function(e){Z[e.fis]||(Z[e.fis]=e)});var G=[],V=[];M.liste.forEach(function(e){var t=Z[e.fis];t?e.sonuc?G.push(Object.assign({},t,e)):V.push(Object.assign({neden:"Sonuç yazılmamış"},e)):V.push(e)});for(var $=0;$<G.length;$++){u("Kodlu işler kontrol ediliyor… <b>"+($+1)+" / "+G.length+"</b>");var j=await _(G[$].id);G[$].talep=j.aciklama||j.talimat||"",G[$].tesis=f({musteri:G[$].musteri,aciklama:j.aciklama,talimat:j.talimat,isyeri:j.isyeri})}TKY(G);if(V.length){try{var VA={},tk0=TKO();V.forEach(function(z){tk0[z.fis]||(VA[z.fis]=z)});var VK=Object.keys(VA);
 if(VK.length){var o9=new URLSearchParams(p.toString()),d9=new Date;o9.set("PSTATU","T");o9.set("PSATIR","500");o9.set("PDATE_PER","E");d9.setDate(d9.getDate()-90);o9.set("PDATE_B",(d9.getDate()<10?"0":"")+d9.getDate()+"/"+(d9.getMonth()<9?"0":"")+(d9.getMonth()+1)+"/"+d9.getFullYear());
  var bul=[];for(var s9=1;s9<25&&bul.length<VK.length;s9++){u("Kapalı işler aranıyor… sayfa "+s9);o9.set("PGBEG",String(s9));var c9=await fetch(e,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:o9.toString()}),q9=i(r(await c9.arrayBuffer(),c9.headers.get("content-type")));if(!q9.satirlar.length)break;q9.satirlar.forEach(function(z){VA[z.fis]&&bul.indexOf(z)<0&&bul.push(z)});if(q9.satirlar.length<500)break}
  for(var b9=0;b9<bul.length;b9++){var j9=await _(bul[b9].id);bul[b9].tesis=f({musteri:bul[b9].musteri,aciklama:j9.aciklama,talimat:j9.talimat,isyeri:j9.isyeri});VA[bul[b9].fis].neden="Zaten kapalı ("+bul[b9].tesis+")"}
  TKY(bul)}
 var tk1=TKO();V.forEach(function(z){!z.neden&&tk1[z.fis]&&(z.neden="Zaten kapalı ya da açık listede yok ("+tk1[z.fis][0]+")")})}catch(x){console.error(x)}}var GKS=null;try{GKS=GK(B,G)}catch(e){console.error("Günlük arşiv:",e)}var W=[],DG="";if(Y.length){var q={};G.forEach(function(e){q[e.id]=1});for(var X=Math.min.apply(null,Y.map(function(e){return e.gun})),J=H.filter(function(e){var t=v(e.tarih);return!q[e.id]&&(null===t||t>=X-1)}),Q=0;Q<J.length;Q++){u("Bekleyen işler için yeni talepler taranıyor… <b>"+(Q+1)+" / "+J.length+"</b>");var ee=await _(J[Q].id);J[Q].aciklama=ee.aciklama,J[Q].talimat=ee.talimat,J[Q].isyeri=ee.isyeri,J[Q].talep=ee.aciklama||ee.talimat||"",J[Q].tesis=f({musteri:J[Q].musteri,aciklama:ee.aciklama,talimat:ee.talimat,isyeri:ee.isyeri})}var te=[];Y.forEach(function(e){J.forEach(function(t){var tm=TS(t,e);if(tm&&!(v(t.tarih)<e.gun-1)){var n=F(e.metin,t.talep);n>=(tm>1?.5:.34)&&te.push({bk:e,is:t,puan:n})}})}),te.sort(function(e,t){return t.puan-e.puan});var ne={},ae={},re=[];Y.forEach(function(e){G.forEach(function(t){if(t.tesis===e.tesis){var n=Math.max(F(e.metin,t.talep),F(e.metin,t.sonuc));n>=.5&&re.push({bk:e,is:t,puan:n})}})}),re.sort(function(e,t){return t.puan-e.puan}).forEach(function(e){ne[e.bk.id]||e.is.bekleyenId||(ne[e.bk.id]=1,e.is.bekleyenId=e.bk.id,e.is.bkTarih=e.bk.gun,e.is.bkMetin=e.bk.metin)}),te.forEach(function(e){ne[e.bk.id]||ae[e.is.id]||(ne[e.bk.id]=1,ae[e.is.id]=1,W.push(Object.assign({},e.is,{sonuc:e.bk.metin,bekleyenId:e.bk.id,puan:e.puan,bkTarih:e.bk.gun})))});var KY=Y.filter(function(e){return!ne[e.id]});KY.length&&(DG='<div style="color:#B26A00;font-size:12.5px;margin-top:6px"><b>Talebi bulunamayan bekleyen:</b> '+g(KY.map(function(e){return e.tesis+" – "+e.metin}).join(" / "))+"<br><b>Taranan yeni talepler ("+J.length+"):</b> "+(J.length?g(J.slice(0,25).map(function(e){return e.fis+" ["+e.tesis+"] "+e.talep}).join(" / ")):"Bekleyen tarihinden sonra açılmış talep yok")+"</div>")}var ie="padding:5px 6px;border-bottom:2px solid #1F4E78;text-align:left;font-size:12px;color:#1F4E78",le="padding:5px 6px;border-bottom:1px solid #E3E6EA;vertical-align:top;font-size:12.5px",oe=G.concat(W),se=function(e,t,n){var a=!n||e.puan>=.5;return"<tr"+(n?' style="background:#F1F8F1"':"")+'><td style="'+le+'"><input type="checkbox" '+(a?"checked ":"")+'data-n="'+t+'" class="__snSec"></td><td style="'+le+';color:#C00000;font-weight:bold">'+e.fis+'</td><td style="'+le+'">'+g(e.musteri)+'</td><td style="'+le+';color:#555">'+g(e.talep)+'</td><td style="'+le+';font-weight:bold">'+g(e.sonuc)+(n?'<div style="font-weight:normal;color:#2E7D32;font-size:11.5px">↳ '+x(e.bkTarih)+" tarihli bekleyen iş · eşleşme "+(e.puan>=.5?"güçlü":"zayıf, kontrol edin")+"</div>":e.bekleyenId?'<div style="font-weight:normal;color:#2E7D32;font-size:11.5px">↳ '+x(e.bkTarih)+" tarihli bekleyen işle aynı; kapanınca bekleyenlerden silinecek: "+g(e.bkMetin)+"</div>":"")+"</td></tr>"},ce='<div style="max-height:50vh;overflow:auto;margin-top:6px"><table style="border-collapse:collapse;width:100%"><tr><th style="'+ie+'"></th><th style="'+ie+'">Kod</th><th style="'+ie+'">Tesis</th><th style="'+ie+'">Talep</th><th style="'+ie+'">Yazılacak sonuç</th></tr>'+G.map(function(e,t){return se(e,t,!1)}).join("")+(W.length?'<tr><td colspan="5" style="padding:8px 6px 4px;font-weight:bold;color:#2E7D32;font-size:12.5px">Bekleyen kodsuz işlerle eşleşen yeni talepler</td></tr>'+W.map(function(e,t){return se(e,G.length+t,!0)}).join(""):"")+V.map(function(e){return'<tr style="background:#FDECEC"><td style="'+le+'">✖</td><td style="'+le+';font-weight:bold">'+e.fis+'</td><td colspan="3" style="'+le+';color:#C00000">'+g(e.neden||"Minerva'da açık iş olarak bulunamadı (kapanmış ya da kod hatalı olabilir)")+"</td></tr>"}).join("")+"</table></div>",ue=DG+(GKS?'<div style="color:#6B4E9B;font-size:12.5px;margin-top:6px">✓ Günlük işler arşivine kaydedildi ('+GKS.tarih.replace(/_/g,".")+')</div>':'<div style="color:#C00000;font-size:12.5px;margin-top:6px">Günlük işler arşivine kaydedilemedi.</div>');M.kodsuz.length&&(ue+='<div style="color:#C00000;font-size:12.5px;margin-top:6px">Kodu olmayan satırlar atlandı (bekleyen eklemek için başına BEKLEYEN ve "TESİS |" yazın): '+g(M.kodsuz.join(" / "))+"</div>"),M.bekleyen.length&&(ue+='<div style="color:#2E7D32;font-size:12.5px;margin-top:6px">'+M.bekleyen.length+" kodsuz iş günlük işler listesine yazıldı; "+z.ek+" tanesi talep eşleştirme listesine eklendi"+(z.ay?" ("+z.ay+" tanesi daha önce eklenmişti)":"")+".</div>"+(z.ay?C("__snYine","↺ Daha önce eklenip listede olmayan "+z.ay+" işi yine de ekle","#B26A00"):""));if(oe.length){u("<b>"+oe.length+"</b> iş sonuçlandırılmaya hazır. Kontrol edin; kapatmak istemediğiniz işin işaretini kaldırın."+ce+ue+C("__snGunluk","🖼 Günlük işler listesi (görsel)","#6B4E9B")+C("__snOnay","✔ Seçilenleri Sonuçlandır","#2E7D32")),GB(B,G,V),await new Promise(function(e){document.getElementById("__snOnay").addEventListener("click",function(){e()},{once:!0})});var fe=Array.prototype.filter.call(document.querySelectorAll(".__snSec"),function(e){return e.checked}).map(function(e){return oe[+e.getAttribute("data-n")]});if(fe.length){for(var me=[],pe=0;pe<fe.length;pe++){u("Sonuçlandırılıyor… <b>"+(pe+1)+" / "+fe.length+"</b><br>"+fe[pe].fis+" – "+g(fe[pe].musteri)+'<div style="color:#555;font-size:12.5px;margin-top:6px">Bitene kadar bu sayfayı kapatmayın.</div>');var ge=Object.assign({is:fe[pe]},await h(w,fe[pe]));"tamam"!==ge.durum&&"zaten"!==ge.durum||((window.__snKapali=window.__snKapali||{})[fe[pe].id]=1);!fe[pe].bekleyenId||"tamam"!==ge.durum&&"zaten"!==ge.durum||I([fe[pe].bekleyenId]),me.push(ge)}var Ae=me.filter(function(e){return"tamam"===e.durum}).length,Ee='<div style="max-height:55vh;overflow:auto;margin-top:6px"><table style="border-collapse:collapse;width:100%"><tr><th style="'+ie+'">Kod</th><th style="'+ie+'">Tesis</th><th style="'+ie+'">Durum</th></tr>'+me.map(function(e){var t="tamam"===e.durum?"#2E7D32":"zaten"===e.durum?"#B26A00":"#C00000",n="tamam"===e.durum?"✔ Sonuçlandırıldı"+(e.is.bekleyenId?" (bekleyen iş)":""):"zaten"===e.durum?"Zaten kapalıydı":"✖ "+g(e.not);return'<tr><td style="'+le+';font-weight:bold">'+e.is.fis+'</td><td style="'+le+'">'+g(e.is.musteri)+'</td><td style="'+le+";color:"+t+';font-weight:bold">'+n+"</td></tr>"}).join("")+"</table></div>";u("Tamamlandı: <b>"+Ae+" / "+fe.length+"</b> iş sonuçlandırıldı."+Ee+(Ae<fe.length?'<div style="color:#C00000;margin-top:6px">Kırmızı olanları Minerva\'da elle kontrol edin.</div>':"")+C("__snGunluk","🖼 Günlük işler listesi (görsel)","#6B4E9B")+(window.__mnvAktar?C("__snAktar","📋 Güncel iş listesini çıkar (Excel + görsel)","#1F4E78"):""));GB(B,G,V);var he=document.getElementById("__snAktar");he&&(he.onclick=function(){var e=document.getElementById("__snPanel");e&&e.remove(),window.__mnvAktar()})}else u("Hiç iş seçilmedi, işlem yapılmadı.")}else u((V.length?"Şu an sonuçlandırılacak iş yok."+ce:"Kapatılacak kodlu iş yok.")+ue+C("__snGunluk","🖼 Günlük işler listesi (görsel)","#6B4E9B")),GB(B,G,V)}else u("Listede iş kodu ya da bekleyen iş bulunamadı. Her satır bir iş kodu veya BEKLEYEN ile başlamalı.")}function C(e,t,n){return'<button id="'+e+'" style="display:block;width:100%;margin-top:10px;padding:10px;border:0;border-radius:6px;background:'+n+';color:#fff;font:bold 15px Calibri,Arial,sans-serif;cursor:pointer">'+t+"</button>"}"undefined"!=typeof window&&window.__SN_TEST?window.__SN={listeOku:A,girisOku:K,benzerlik:F,bkOku:T,bkYaz:S,bkTemizle:b,tesisBelirle:f,addanBul:d,isiKapat:h,calistir:w}:w()}()}}();
  }

  /* Minerva menüsü her açıldığında (ilk açılış ve "Geri" dönüşleri) ek düğmeleri koy. */
  function dugme(id, renk, baslik, aciklama, calis, m) {
    var b = document.createElement("button");
    b.id = id;
    b.style.cssText = "display:block;width:100%;margin-top:10px;padding:11px 12px;border:0;border-radius:6px;background:" + renk + ";color:#fff;font:bold 16px Calibri,Arial,sans-serif;cursor:pointer;text-align:left";
    b.innerHTML = baslik + '<div style="font-weight:normal;font-size:12.5px;opacity:.9">' + aciklama + "</div>";
    b.onclick = function () { m.remove(); calis(); };
    return b;
  }
  function menuyeEkle() {
    var m = document.getElementById("__mnvMenu");
    if (!m || document.getElementById("__tpSatBtn")) return;
    var kapat = document.getElementById("__mnvKapat");
    var yer = kapat ? kapat.parentNode : null;
    var b = dugme("__tpSatBtn", "#B26A00", "🧾 Satınalma Excel", "Firma bazlı aylık satınalma talebi Excel'leri", function () { window.__tpSatinalma(); }, m);
    var tk = dugme("__tpTkBtn", "#072A5C", "📦 Toplu Kalem Ekle", "Açık satınalma talebine Excel'den kalemleri toplu gir", function () { window.__tpTopluKalem(); }, m);
    var wa = dugme("__tpWaBtn", "#00695C", "💬 Atölye İşleri", "WhatsApp'tan iş listesi, arşiv ve PDF rapor", function () { window.__tpAtolyeWA(); }, m);
    window.__mnvSnAc = (document.getElementById("__mnvSn") || {}).onclick;
    var ay = document.createElement("a");
    ay.href = "#";
    ay.id = "__tpAyarLink";
    ay.textContent = "⚙ Ayarlar";
    ay.style.cssText = "color:#1F4E78;float:left";
    ay.onclick = function () { m.remove(); ayarKutusu("Ayarları buradan değiştirebilirsin. Değiştirdikten sonra Kaydet'e bas."); return false; };
    var d = document.createElement("div");
    d.id = "__tpBulutDurum";
    d.style.cssText = "clear:both;font-size:12px;margin-top:8px;color:" + bulutDurum.renk;
    d.textContent = bulutDurum.metin;
    if (yer) { m.insertBefore(wa, yer); m.insertBefore(b, yer); m.insertBefore(tk, yer); yer.insertBefore(ay, yer.firstChild); m.appendChild(d); }
    else { m.appendChild(wa); m.appendChild(b); m.appendChild(tk); m.appendChild(d); }
  }

  /* ===================== BAŞLAT ===================== */
  function bekleKutusu(goster) {
    var k = document.getElementById("__tpBekle");
    if (!goster) { if (k) k.remove(); return; }
    if (k) return;
    k = document.createElement("div");
    k.id = "__tpBekle";
    k.style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;background:#fff;border:2px solid #1F4E78;border-radius:8px;padding:12px 16px;font:14px Calibri,Arial,sans-serif;color:#111;box-shadow:0 4px 18px rgba(0,0,0,.25)";
    k.textContent = "☁ Kayıtlar buluttan alınıyor…";
    document.body.appendChild(k);
  }

  function devam() {
    var ayar = ayarOku();
    if (!ayarGecerli(ayar)) {
      ayarKutusu(bulutOku()
        ? "Bulutta ayar kodu bulunamadı. <b>AYAR_KODU.txt</b> içeriğini aşağıya yapıştırıp Kaydet'e bas."
        : "İlk kurulum: Bilgisayarındaki <b>AYAR_KODU.txt</b> dosyasının içindekinin tamamını kopyalayıp aşağıya yapıştır, sonra Kaydet'e bas.");
      return;
    }
    window.__TP_AYAR = ayar;
    try { new MutationObserver(menuyeEkle).observe(document.body, { childList: true }); } catch (e) {}
    minervaCalistir();
    menuyeEkle();
  }

  if (!bulutOku()) {
    devam(); /* Bulut isteğe bağlı; kullanıcı istemedi (2026-11-08), uyarı gösterme. */
  } else {
    yamaKur();
    bekleKutusu(true);
    baslangicEsitle().then(function () {
      if (!bulutDurum.metin || bulutDurum.metin.indexOf("Kaydediliyor") >= 0) durumYaz("☁ Bulut bağlı, kayıtlar güncel", "#2E7D32");
    }, function (e) {
      durumYaz("⚠ Buluta ulaşılamadı (" + e.message + "). Bu bilgisayardaki kayıtlarla çalışıyorsun.", "#C00000");
    }).then(function () { bekleKutusu(false); devam(); });
  }
})();
