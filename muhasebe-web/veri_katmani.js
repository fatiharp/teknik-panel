/* MUHASEBE – Chrome sürümü veri katmanı (DK)
   Eski sürüm verileri bir PowerShell sunucusundan okuyordu; bu sürüm hiçbir sunucu kullanmaz.
   Chrome'un "File System Access" özelliğiyle doğrudan TEKNİK PANEL klasöründen okur/yazar.
   Hiçbir kişisel veri internete gitmez; her şey seçtiğin klasörde kalır.

   DK.handle : seçilen TEKNİK PANEL kök klasörünün tutamacı (index.html doldurur)
   DK.demo   : sadece geliştirme/deneme için; true ise verileri yerel bir test sunucusundan çeker. */
"use strict";
const DK = {
  handle: null,
  demo: false,
  KOKLER: { personel: [], izinler: [], bakiye: [], tatiller: [], saha: [], giris: [], tesisler: [], mesai: [], zimmet: [], emanet: [], emanet_urun: [], cihaz: [], cihaz_foto: {}, ic_talep: [], depo_min: {}, is_kaza: [], ayarlar: {} },

  /* ---- klasör gezinme yardımcıları (yol: "4-PERSONEL\\BOĞAZİÇİ\\AD\\İZİN\\2026") ---- */
  // Eski program belge yollarını TAM yol yazıyordu (C:\...\TEKNİK PANEL\4-PERSONEL\...).
  // Seçilen TEKNİK PANEL klasörüne göre göreli hale getir; zaten göreliyse dokunma.
  kokRel(yol) {
    const y = String(yol || "").replace(/\//g, "\\");
    const isaret = "TEKNİK PANEL\\";
    const i = y.indexOf(isaret);
    if (i >= 0) return y.slice(i + isaret.length);
    const m = /(?:^|\\)(\d-[^\\]*(?:\\.*)?)$/.exec(y);
    return m ? m[1] : y;
  },
  parcala(yol) { return DK.kokRel(yol).split(/[\\/]+/).filter(Boolean); },
  async dizin(yol, olustur) {
    let h = DK.handle;
    for (const p of DK.parcala(yol)) h = await h.getDirectoryHandle(p, { create: !!olustur });
    return h;
  },
  async dosyaTutamac(yol, olustur) {
    const parts = DK.parcala(yol), ad = parts.pop();
    let h = DK.handle;
    for (const p of parts) h = await h.getDirectoryHandle(p, { create: !!olustur });
    return { dizin: h, tutamac: await h.getFileHandle(ad, { create: !!olustur }), ad };
  },

  /* ---- JSON koleksiyonları ---- */
  async jsonOku(ad) {
    const bos = Array.isArray(DK.KOKLER[ad]) ? [] : {};
    try {
      const d = await DK.dizin("2-KAYITLAR"); const fh = await d.getFileHandle(ad + ".json");
      const f = await fh.getFile(); const t = (await f.text()).trim();
      return { veri: t ? JSON.parse(t) : bos, surum: String(f.lastModified) };
    } catch (e) { return { veri: bos, surum: "0" }; }
  },
  async tumVeri() {
    if (DK.bulut) return DK.bulutTumVeri();
    const sonuc = {}, surum = {};
    for (const ad of Object.keys(DK.KOKLER)) { const r = await DK.jsonOku(ad); sonuc[ad] = r.veri; surum[ad] = r.surum; }
    sonuc._surum = surum;
    return sonuc;
  },

  /* ---- ORTAK VERİ (2026-12-01, Atölye 4 bilgisayar): koleksiyonlar Supabase panel_veri tablosunda (şeflik başına bir satır/koleksiyon).
     Klasördeki ayarlar.json'da bulutVeri=true ise açılır. Her kayıt ayrıca klasördeki json'a YEDEK olarak yazılır.
     Belgeler/dosyalar (formlar, PDF'ler) yine her bilgisayarın kendi klasöründe kalır. ---- */
  bulut: false,
  sb() { const c = window.sbClient && window.sbClient(); if (!c) throw new Error("Ortak alana bağlanılamadı (internet gerekli)."); return c; },
  async bulutTumVeri() {
    const { data, error } = await DK.sb().from("panel_veri").select("koleksiyon,veri,surum");
    if (error) throw new Error("Ortak veriler alınamadı: " + error.message);
    const sonuc = {}, surum = {}, yerelAyar = (await DK.jsonOku("ayarlar")).veri || {};
    for (const ad of Object.keys(DK.KOKLER)) { sonuc[ad] = Array.isArray(DK.KOKLER[ad]) ? [] : {}; surum[ad] = "0"; }
    for (const r of data || []) { sonuc[r.koleksiyon] = r.veri; surum[r.koleksiyon] = "b" + r.surum; }
    // Bu bilgisayarı ortak veriye bağlayan işaret klasörde kalır
    sonuc.ayarlar = Object.assign({}, sonuc.ayarlar && !Array.isArray(sonuc.ayarlar) ? sonuc.ayarlar : {}, { bulutVeri: true });
    if (!sonuc.ayarlar.sefAdi && yerelAyar.sefAdi) sonuc.ayarlar.sefAdi = yerelAyar.sefAdi;
    sonuc._surum = surum;
    return sonuc;
  },
  async bulutYaz(ad, metin, surum) {
    const s = String(surum || "");
    const p = /^b\d+$/.test(s) ? +s.slice(1) : 0;
    const { data, error } = await DK.sb().rpc("panel_veri_yaz", { p_koleksiyon: ad, p_veri: JSON.parse(metin), p_surum: p });
    if (error) {
      if (/SURUM_CAKISMA/.test(error.message)) throw new Error("Kayıtlar bu arada başka bilgisayardan değişmiş. Değişikliğin karışmasın diye kaydetmedim; sayfayı yenile (Ctrl+Shift+R) ve tekrar dene.");
      throw new Error("Ortak alana kaydedilemedi: " + error.message);
    }
    try { if (DK.handle) await DK.jsonYazYerel(ad, metin, null); } catch (e) {}   // klasöre yedek
    return { surum: "b" + data };
  },
  // Bu bilgisayarı ortak veriye bağla: ortak alanda olmayan koleksiyonları klasörden yükler, olanlara dokunmaz.
  async bulutaGec() {
    const { data, error } = await DK.sb().from("panel_veri").select("koleksiyon");
    if (error) throw new Error(error.message);
    const var_ = new Set((data || []).map(r => r.koleksiyon)), yuklenen = [];
    for (const ad of Object.keys(DK.KOKLER)) {
      if (var_.has(ad)) continue;
      const r = await DK.jsonOku(ad); let v = r.veri;
      if (ad === "ayarlar") { v = Object.assign({}, v); delete v.bulutVeri; }
      if (Array.isArray(v) ? !v.length : !Object.keys(v).length) continue;
      const e2 = (await DK.sb().rpc("panel_veri_yaz", { p_koleksiyon: ad, p_veri: v, p_surum: 0 })).error;
      if (e2) throw new Error(ad + ": " + e2.message);
      yuklenen.push(ad);
    }
    const ay = (await DK.jsonOku("ayarlar")).veri || {}; ay.bulutVeri = true;
    await DK.jsonYazYerel("ayarlar", JSON.stringify(ay, null, 1), null);
    return yuklenen;
  },
  async buluttanCik() {
    const ay = (await DK.jsonOku("ayarlar")).veri || {}; delete ay.bulutVeri;
    await DK.jsonYazYerel("ayarlar", JSON.stringify(ay, null, 1), null);
  },
  async jsonYaz(ad, metin, surum) {
    if (DK.bulut) return DK.bulutYaz(ad, metin, surum);
    return DK.jsonYazYerel(ad, metin, surum);
  },
  async jsonYazYerel(ad, metin, surum) {
    const d = await DK.dizin("2-KAYITLAR", true);
    const fh = await d.getFileHandle(ad + ".json", { create: true });
    // Ekrandaki bilgi eskiyse (dosya bu arada başka yerden değiştiyse) üstüne yazma
    if (surum && surum !== "yok" && surum !== "0") {
      const simdiki = String((await fh.getFile()).lastModified);
      if (simdiki !== String(surum)) throw new Error("Kayıtlar bu arada başka yerden değişmiş. Değişikliğin karışmasın diye kaydetmedim; sayfayı yenile (Ctrl+Shift+R) ve tekrar dene.");
    }
    const w = await fh.createWritable(); await w.write(new Blob([metin], { type: "application/json" })); await w.close();
    const f = await fh.getFile();
    return { surum: String(f.lastModified) };
  },

  /* ---- dosya aç (yeni sekmede) ---- */
  async ac(yol) {
    try {
      const { tutamac } = await DK.dosyaTutamac(yol, false);
      const f = await tutamac.getFile();
      const url = URL.createObjectURL(f);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      // Klasör ya da bulunamayan dosya
      throw new Error("Bu öğe tarayıcıda açılamadı (klasörler Dosya Gezgini'nden açılır).");
    }
  },

  /* ---- bir kişinin belgelerini listele ---- */
  async kisiBelgeler(ad, sirket) {
    const kokRel = "4-PERSONEL\\" + sirket + "\\" + ad;
    let kokH;
    try { kokH = await DK.dizin(kokRel); } catch (e) { return { klasor: null, belgeler: [] }; }
    const belgeler = [];
    async function tara(dirH, rel, grup, alt) {
      for await (const [isim, girdi] of dirH.entries()) {
        if (girdi.kind === "directory") {
          await tara(girdi, rel + "\\" + isim, grup || isim, alt ? alt + "\\" + isim : isim);
        } else {
          let tarih = "";
          try { const f = await girdi.getFile(); tarih = new Date(f.lastModified).toISOString().slice(0, 10); } catch (e) {}
          belgeler.push({ ad: isim, yol: rel + "\\" + isim, grup: grup || "", alt: alt || "", tarih });
        }
      }
    }
    await tara(kokH, kokRel, "", "");
    return { klasor: kokRel, belgeler };
  },

  /* ---- bir klasördeki dosyaları listele (tesis envanterleri gibi) ---- */
  async klasorListe(rel) {
    let h; try { h = await DK.dizin(DK.kokRel(rel)); } catch (e) { return []; }
    const out = [];
    for await (const [isim, girdi] of h.entries()) {
      if (girdi.kind === "file") { let tarih = ""; try { const f = await girdi.getFile(); tarih = new Date(f.lastModified).toISOString().slice(0, 10); } catch (e) {} out.push({ ad: isim, yol: DK.kokRel(rel) + "\\" + isim, tarih }); }
    }
    return out;
  },

  /* ---- dosya yaz (belge yükleme) — eski fetch(...) yerine ---- */
  // Var olan dosyanın üstüne asla yazma: aynı ad varsa "ad (2).uzantı", "ad (3).uzantı"…
  async bosAd(hedef) {
    const parts = DK.parcala(hedef), ad = parts.pop();
    let h = DK.handle;
    for (const p of parts) h = await h.getDirectoryHandle(p, { create: true });
    const m = /^(.*?)(\.[^.]*)?$/.exec(ad), kok = m[1], uz = m[2] || "";
    let aday = ad;
    for (let i = 2; i < 500; i++) {
      try { await h.getFileHandle(aday); aday = kok + " (" + i + ")" + uz; } catch (e) { break; }
    }
    return { dizin: h, ad: aday, yol: parts.concat([aday]).join("\\") };
  },
  async dosyaYazResp(hedef, blob, ustuneYaz) {
    try {
      let dizin, ad, yol;
      if (ustuneYaz) { const t = await DK.dosyaTutamac(hedef, true); dizin = t.dizin; ad = t.ad; yol = DK.kokRel(hedef); }
      else { const b = await DK.bosAd(hedef); dizin = b.dizin; ad = b.ad; yol = b.yol; }
      const fh = await dizin.getFileHandle(ad, { create: true });
      const w = await fh.createWritable(); await w.write(blob); await w.close();
      return { ok: true, json: async () => ({ dosya: yol }) };
    } catch (e) {
      return { ok: false, json: async () => ({ hata: e.message }) };
    }
  },

  /* ---- dosyayı kalıcı sil (Fatih böyle istedi; tarayıcı Windows Çöp Kutusu'na atamaz, geri alınamaz).
     Sadece seçilen TEKNİK PANEL klasörünün içindeki DOSYALARI siler, klasör silmez. Dosya zaten yoksa false. */
  async dosyaSil(yol) {
    let t;
    try { t = await DK.dosyaTutamac(DK.kokRel(yol), false); } catch (e) { return false; }
    await t.dizin.removeEntry(t.ad);
    return true;
  },
  ayniYol(a, b) { return DK.kokRel(a).toLocaleUpperCase("tr-TR") === DK.kokRel(b).toLocaleUpperCase("tr-TR"); },

  /* ---- eski api() çağrılarını buraya yönlendiriyoruz ---- */
  async api(yol, govde, ekBaslik) {
    if (DK.demo) return DK.demoApi(yol, govde, ekBaslik);
    if (yol === "/api/veri") return DK.tumVeri();
    if (yol === "/api/bilgi") return {
      veriKlasuru: DK.handle ? DK.handle.name : "TEKNİK PANEL",
      veriKlasoru: DK.handle ? DK.handle.name : "TEKNİK PANEL",
      personelKlasoru: "4-PERSONEL", varsayilanIzinKlasoru: "4-PERSONEL"
    };
    if (yol === "/api/ping") return {};
    if (yol.indexOf("/api/kaydet/") === 0) { const ad = yol.slice("/api/kaydet/".length); return DK.jsonYaz(ad, typeof govde === "string" ? govde : JSON.stringify(govde), (ekBaslik || {})["X-Surum"]); }
    if (yol === "/api/ac") return DK.ac((govde || {}).yol).then(() => ({}));
    if (yol === "/api/kisi-belgeler") { const g = govde || {}; return DK.kisiBelgeler(g.ad, g.sirket); }
    if (yol === "/api/klasor-belgeler") { return DK.klasorListe((govde || {}).klasor); }
    if (yol === "/api/excel") throw new Error("İzin formu (Excel) çıktısı Chrome sürümüne yakında eklenecek. Şimdilik İsper formları ve program çalışıyor.");
    if (yol === "/api/word") throw new Error("Çırak izin kâğıdı (Word) çıktısı Chrome sürümüne yakında eklenecek.");
    throw new Error("Bilinmeyen istek: " + yol);
  },

  /* ---- sadece deneme modu: yerel test sunucusundan çek ---- */
  async demoApi(yol, govde, ekBaslik) {
    const r = await fetch(yol, {
      method: govde === undefined ? "GET" : "POST",
      headers: Object.assign({ "X-Teknik-Panel": "1", "Content-Type": "application/json; charset=utf-8" }, ekBaslik || {}),
      body: govde === undefined ? undefined : (typeof govde === "string" ? govde : JSON.stringify(govde))
    });
    let c = null; try { c = await r.json(); } catch (e) { throw new Error("Deneme sunucusu cevap vermedi."); }
    if (!r.ok || (c && c.hata)) throw new Error((c && c.hata) || ("Hata " + r.status));
    return c;
  }
};
window.DK = DK;
