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
  KOKLER: { personel: [], izinler: [], bakiye: [], tatiller: [], saha: [], giris: [], tesisler: [], mesai: [], mesai_devir: [], zimmet: [], emanet: [], emanet_urun: [], cihaz: [], cihaz_foto: {}, ic_talep: [], depo_min: {}, is_kaza: [], uniforma: [], uniforma_foto: {}, tamir: [], tamir_foto: {}, ayarlar: {} },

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
    delete sonuc.ayarlar.anaBilgisayar;
    if (!sonuc.ayarlar.sefAdi && yerelAyar.sefAdi) sonuc.ayarlar.sefAdi = yerelAyar.sefAdi;
    sonuc._surum = surum;
    return sonuc;
  },
  /* ---- FOTOĞRAFLAR SADECE KLASÖRDE (2026-12-30, Fatih: Supabase dolmasın). Ortak veride cihaz ve tamir fotoğrafları
     panel_veri'ye gitmez; her fotoğraf kayıt klasörüne ayrı JPG yazılır. Üniforma ayrı: şefin sayfası Supabase'den okur. ---- */
  FOTO: { cihaz_foto: "16-CİHAZLAR\\FOTOĞRAFLAR", tamir_foto: "17-TAMİR TAKİP\\FOTOĞRAFLAR" },
  fotoBilinen: {},   // {koleksiyon: Map(fotoId → ekrandaki adres)}: neyin yeni, neyin silinmiş olduğunu bilmek için
  async fotoYaz(ad, veri) {
    if (!DK.handle) throw new Error("Fotoğraf klasöre yazılır; önce kayıt klasörünü seç.");
    const b = DK.fotoBilinen[ad] = DK.fotoBilinen[ad] || new Map(), kl = DK.FOTO[ad];
    for (const id of Object.keys(veri)) {
      if (!/^data:/.test(veri[id]) || b.get(id) === veri[id]) continue;
      const r = await DK.dosyaYazResp(kl + "\\" + id + ".jpg", await (await fetch(veri[id])).blob(), true);
      if (!r.ok) throw new Error("Fotoğraf klasöre yazılamadı: " + (await r.json()).hata);
      b.set(id, veri[id]);
    }
    for (const id of [...b.keys()]) if (!(id in veri)) { await DK.dosyaSil(kl + "\\" + id + ".jpg"); b.delete(id); }
  },
  async fotoYukle(V) {   // açılışta arkadan: klasördeki fotoğrafları ekrana hazırlar, kaç tane bulduğunu döner
    let say = 0;
    for (const ad of Object.keys(DK.FOTO)) {
      let h; try { h = await DK.dizin(DK.FOTO[ad]); } catch (e) { continue; }
      if (!V[ad] || Array.isArray(V[ad])) V[ad] = {};
      const b = DK.fotoBilinen[ad] = DK.fotoBilinen[ad] || new Map();
      for await (const [isim, g] of h.entries()) {
        const id = isim.replace(/\.jpg$/i, ""); if (g.kind !== "file" || id === isim || b.has(id)) continue;
        try { const u = URL.createObjectURL(await g.getFile()); if (b.has(id)) continue; V[ad][id] = u; b.set(id, u); say++; } catch (e) {}
      }
    }
    return say;
  },
  async bulutYaz(ad, metin, surum) {
    if (DK.FOTO[ad]) { await DK.fotoYaz(ad, JSON.parse(metin)); return { surum: String(surum || "") }; }
    const s = String(surum || "");
    const p = /^b\d+$/.test(s) ? +s.slice(1) : 0;
    let veri = JSON.parse(metin);
    if (ad === "ayarlar" && veri && !Array.isArray(veri)) { veri = Object.assign({}, veri); delete veri.anaBilgisayar; }   // "ana bilgisayar" işareti sadece o bilgisayarda kalır
    const { data, error } = await DK.sb().rpc("panel_veri_yaz", { p_koleksiyon: ad, p_veri: veri, p_surum: p });
    if (error) {
      if (/SURUM_CAKISMA/.test(error.message)) throw new Error("Kayıtlar bu arada başka bilgisayardan değişmiş. Değişikliğin karışmasın diye kaydetmedim; sayfayı yenile (Ctrl+Shift+R) ve tekrar dene.");
      throw new Error("Ortak alana kaydedilemedi: " + error.message);
    }
    // klasöre yedek (her bilgisayarda, eskisi gibi). Ayarlarda bu bilgisayarın kendi işaretleri korunur.
    try {
      if (DK.handle) {
        if (ad === "ayarlar") { const y = (await DK.jsonOku("ayarlar")).veri || {}; veri = Object.assign({}, veri, { bulutVeri: true }, y.anaBilgisayar ? { anaBilgisayar: true } : {}); }
        await DK.jsonYazYerel(ad, JSON.stringify(veri, null, 1), null);
      }
    } catch (e) {}
    return { surum: "b" + data };
  },
  // Bu bilgisayarı ortak veriye bağla: ortak alanda olmayan koleksiyonları klasörden yükler, olanlara dokunmaz.
  async bulutaGec() {
    const { data, error } = await DK.sb().from("panel_veri").select("koleksiyon");
    if (error) throw new Error(error.message);
    const var_ = new Set((data || []).map(r => r.koleksiyon)), yuklenen = [];
    for (const ad of Object.keys(DK.KOKLER)) {
      if (var_.has(ad) || DK.FOTO[ad]) continue;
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
  async anaAyarla(acik) {   // bu bilgisayar ana bilgisayar mı (sadece klasördeki ayarlar.json)
    const ay = (await DK.jsonOku("ayarlar")).veri || {};
    if (acik) ay.anaBilgisayar = true; else delete ay.anaBilgisayar;
    await DK.jsonYazYerel("ayarlar", JSON.stringify(ay, null, 1), null);
    DK.ana = !!acik;
  },
  async klasorHazir(rel) { if (!DK.bdAcik() || DK.ana) await DK.dizin(rel, true); },   // ortak veride sadece ana bilgisayar klasör açar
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

  /* ---- ORTAK DOSYALAR (2026-12-02, Fatih: "sadece 1 bilgisayarda klasörlesin, klasörlenenler Supabase'e de kaydetsin, 4 bilgisayarda görülsün").
     Ortak veri açıkken her yüklenen/üretilen dosya Supabase Storage "dosyalar" alanına da gider: anahtar = <kullanıcı>/<base64url(klasör)>/…/<base64url(dosya)>
     (Türkçe harfler anahtarda geçersiz olduğundan her parça kodlanır). DK.ana = bu bilgisayar ana bilgisayar (klasördeki ayarlar.json anaBilgisayar):
     sadece ana bilgisayar dosyaları klasörüne yazar ve açılışta diğerlerinin yüklediklerini klasörüne indirir. Diğerleri dosyaları buluttan okur. ---- */
  ana: false, bdKull: null,
  // 2026-12-02 (aynı gün): Fatih vazgeçti ("Supabase'de alan kalmaz") → dosyalar Supabase'e GİTMEZ, eskisi gibi sadece klasöre.
  // Aşağıdaki bd* kodu kapalı duruyor; açmak için burayı DK.bulut && !DK.demo yap (storage bucket 'dosyalar' Supabase'de boş duruyor).
  bdAcik() { return false; },
  b64(s) { const b = new TextEncoder().encode(s); let t = ""; b.forEach(x => t += String.fromCharCode(x)); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
  b64c(s) { const t = atob(s.replace(/-/g, "+").replace(/_/g, "/")); return new TextDecoder().decode(Uint8Array.from(t, c => c.charCodeAt(0))); },
  async bdOn() { if (!DK.bdKull) { const r = await DK.sb().rpc("benim_kullanici"); if (r.error || !r.data) throw new Error("Ortak dosya alanına bağlanılamadı."); DK.bdKull = r.data; } return DK.bdKull; },
  async bdAnahtar(rel) { return [await DK.bdOn()].concat(DK.parcala(rel).map(DK.b64)).join("/"); },
  bdDepo() { return DK.sb().storage.from("dosyalar"); },
  async bdYukle(rel, blob) {
    const { error } = await DK.bdDepo().upload(await DK.bdAnahtar(rel), blob, { upsert: true, contentType: blob.type || "application/octet-stream" });
    if (error) throw new Error("Ortak alana yüklenemedi: " + error.message);
  },
  async bdIndir(rel) { const { data, error } = await DK.bdDepo().download(await DK.bdAnahtar(rel)); return error ? null : data; },
  async bdSil(rel) { try { await DK.bdDepo().remove([await DK.bdAnahtar(rel)]); } catch (e) {} },
  // bir klasörün içi: [{ad, dizin:true|false, tarih}]
  async bdListe(rel) {
    const on = DK.parcala(rel).length ? await DK.bdAnahtar(rel) : await DK.bdOn(), out = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await DK.bdDepo().list(on, { limit: 1000, offset: i });
      if (error || !data) break;
      data.forEach(x => { let ad; try { ad = DK.b64c(x.name); } catch (e) { return; } if (ad === ".klasor") return; out.push({ ad, dizin: !x.id, tarih: x.updated_at ? String(x.updated_at).slice(0, 10) : "" }); });
      if (data.length < 1000) break;
    }
    return out;
  },
  async bdKlasorOlustur(rel) { try { await DK.bdYukle(rel + "\\.klasor", new Blob(["."])); } catch (e) {} },
  async bdKlasorSil(rel) {
    const on = await DK.bdAnahtar(rel), sil = [];
    const tara = async on2 => { const { data } = await DK.bdDepo().list(on2, { limit: 1000 }); for (const x of data || []) { if (x.id) sil.push(on2 + "/" + x.name); else await tara(on2 + "/" + x.name); } };
    await tara(on);
    for (let i = 0; i < sil.length; i += 100) await DK.bdDepo().remove(sil.slice(i, i + 100));
  },
  // silinen dosyalar listesi: ana bilgisayar eşitlemede klasöründen de siler, geri yüklemez
  async bdMezar(rel) {
    for (let deneme = 0; deneme < 3; deneme++) {
      const { data } = await DK.sb().from("panel_veri").select("veri,surum").eq("koleksiyon", "dosya_silinen").maybeSingle();
      const l = (data && Array.isArray(data.veri) ? data.veri : []).filter(x => !DK.ayniYol(x.yol, rel)).concat([{ yol: DK.kokRel(rel), t: new Date().toISOString().slice(0, 10) }]).slice(-3000);
      const r = await DK.sb().rpc("panel_veri_yaz", { p_koleksiyon: "dosya_silinen", p_veri: l, p_surum: data ? data.surum : 0 });
      if (!r.error) return;
    }
  },
  // dosyanın içeriği: önce klasör, yoksa ortak alan
  async dosyaBlob(yol) {
    try { const { tutamac } = await DK.dosyaTutamac(DK.kokRel(yol), false); return await tutamac.getFile(); } catch (e) {}
    if (DK.bdAcik()) { const b = await DK.bdIndir(DK.kokRel(yol)); if (b) return new File([b], DK.parcala(yol).pop(), { type: b.type }); }
    throw new Error("Dosya bulunamadı.");
  },

  /* ---- dosya aç (yeni sekmede) ---- */
  async ac(yol) {
    try {
      const f = await DK.dosyaBlob(yol);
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
    let kokH = null;
    try { kokH = await DK.dizin(kokRel); } catch (e) { if (!DK.bdAcik()) return { klasor: null, belgeler: [] }; }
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
    if (kokH) await tara(kokH, kokRel, "", "");
    if (DK.bdAcik()) {   // ortak alandakiler (başka bilgisayardan yüklenenler)
      const bdTara = async (rel, grup, alt) => {
        for (const x of await DK.bdListe(rel)) {
          if (x.dizin) await bdTara(rel + "\\" + x.ad, grup || x.ad, alt ? alt + "\\" + x.ad : x.ad);
          else if (!belgeler.some(b => DK.ayniYol(b.yol, rel + "\\" + x.ad))) belgeler.push({ ad: x.ad, yol: rel + "\\" + x.ad, grup: grup || "", alt: alt || "", tarih: x.tarih });
        }
      };
      try { await bdTara(kokRel, "", ""); } catch (e) {}
    }
    return { klasor: kokH || belgeler.length ? kokRel : null, belgeler };
  },

  /* ---- bir klasördeki dosyaları listele (tesis envanterleri gibi) ---- */
  async klasorListe(rel) {
    const out = [];
    let h = null; try { h = await DK.dizin(DK.kokRel(rel)); } catch (e) {}
    if (h) for await (const [isim, girdi] of h.entries()) {
      if (girdi.kind === "file") { let tarih = ""; try { const f = await girdi.getFile(); tarih = new Date(f.lastModified).toISOString().slice(0, 10); } catch (e) {} out.push({ ad: isim, yol: DK.kokRel(rel) + "\\" + isim, tarih }); }
    }
    if (DK.bdAcik()) { try { for (const x of await DK.bdListe(rel)) if (!x.dizin && !out.some(o => o.ad.toLocaleUpperCase("tr-TR") === x.ad.toLocaleUpperCase("tr-TR"))) out.push({ ad: x.ad, yol: DK.kokRel(rel) + "\\" + x.ad, tarih: x.tarih }); } catch (e) {} }
    return out;
  },
  // bir klasörün alt klasörleri (yerel + ortak)
  async altKlasorler(rel, olustur) {
    const s = new Set();
    try { const h = await DK.dizin(rel, olustur && (!DK.bdAcik() || DK.ana)); for await (const [ad, g] of h.entries()) if (g.kind === "directory") s.add(ad); } catch (e) {}
    if (DK.bdAcik()) { try { (await DK.bdListe(rel)).filter(x => x.dizin).forEach(x => s.add(x.ad)); } catch (e) {} }
    return Array.from(s);
  },
  async klasorOlustur(rel) {
    if (!DK.bdAcik() || DK.ana) await DK.dizin(rel, true);
    if (DK.bdAcik()) await DK.bdKlasorOlustur(rel);
  },
  async klasorSil(rel) {   // klasörü içindekilerle kalıcı sil (yerel + ortak)
    const p = DK.parcala(rel), ad = p.pop();
    try { const ust = await DK.dizin(p.join("\\"), false); await ust.removeEntry(ad, { recursive: true }); } catch (e) { if (e && e.name !== "NotFoundError" && e.name !== "TypeError") throw e; }
    if (DK.bdAcik()) { await DK.bdKlasorSil(rel); DK.bdMezar(rel).catch(() => {}); }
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
      if (DK.bdAcik()) return await DK.dosyaYazBulut(hedef, blob, ustuneYaz);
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
  // ortak veri açıkken: ad çakışması hem klasörde hem ortak alanda aranır; ortak alana yüklenir, ana bilgisayarsa klasöre de yazılır
  async dosyaYazBulut(hedef, blob, ustuneYaz) {
    const parts = DK.parcala(hedef), ad0 = parts.pop(), klasor = parts.join("\\");
    let ad = ad0;
    if (!ustuneYaz) {
      const var_ = new Set((await DK.klasorListe(klasor)).map(x => x.ad.toLocaleUpperCase("tr-TR")));
      const m = /^(.*?)(\.[^.]*)?$/.exec(ad0), kok = m[1], uz = m[2] || "";
      for (let i = 2; var_.has(ad.toLocaleUpperCase("tr-TR")) && i < 500; i++) ad = kok + " (" + i + ")" + uz;
    }
    const yol = parts.concat([ad]).join("\\");
    await DK.bdYukle(yol, blob);
    if (DK.ana) {
      const t = await DK.dosyaTutamac(yol, true);
      const w = await (await t.dizin.getFileHandle(t.ad, { create: true })).createWritable(); await w.write(blob); await w.close();
    }
    return { ok: true, json: async () => ({ dosya: yol }) };
  },

  /* ---- dosyayı kalıcı sil (Fatih böyle istedi; tarayıcı Windows Çöp Kutusu'na atamaz, geri alınamaz).
     Sadece seçilen TEKNİK PANEL klasörünün içindeki DOSYALARI siler, klasör silmez. Dosya zaten yoksa false. */
  async dosyaSil(yol) {
    let yerel = false;
    try { const t = await DK.dosyaTutamac(DK.kokRel(yol), false); await t.dizin.removeEntry(t.ad); yerel = true; } catch (e) { if (!DK.bdAcik()) return false; }
    if (DK.bdAcik()) { await DK.bdSil(DK.kokRel(yol)); DK.bdMezar(yol).catch(() => {}); return true; }
    return yerel;
  },

  /* ---- ANA BİLGİSAYAR EŞİTLEME: kayıt yedeği + ortak alan ↔ klasör ----
     1) tüm ortak kayıtlar 2-KAYITLAR'a json  2) başka bilgisayarda silinenler klasörden de silinir
     3) ortak alanda olup klasörde olmayanlar indirilir  4) klasörde olup ortak alanda olmayanlar yüklenir (1-PROGRAM, 2-KAYITLAR hariç) */
  async anaEsitle(veri, durum) {
    if (!DK.bdAcik() || !DK.ana || !DK.handle) return null;
    const say = { yedek: 0, indirilen: 0, yuklenen: 0, silinen: 0, hata: 0 };
    const yaz = m => { try { durum && durum(m); } catch (e) {} };
    for (const ad of Object.keys(DK.KOKLER)) {
      if (ad === "ayarlar" || veri[ad] == null) continue;
      try { await DK.jsonYazYerel(ad, JSON.stringify(veri[ad], null, 1), null); say.yedek++; } catch (e) { say.hata++; }
    }
    const { data: mz } = await DK.sb().from("panel_veri").select("veri").eq("koleksiyon", "dosya_silinen").maybeSingle();
    const mezar = new Set(((mz && mz.veri) || []).map(x => DK.kokRel(x.yol).toLocaleUpperCase("tr-TR")));
    const mezarda = y => { const u = DK.kokRel(y).toLocaleUpperCase("tr-TR"); for (const m of mezar) if (u === m || u.startsWith(m + "\\")) return true; return false; };
    // yerel ağaç
    const yerel = new Map();
    const yTara = async (h, rel) => { for await (const [ad, g] of h.entries()) { const y = rel ? rel + "\\" + ad : ad; if (!rel && /^(1-PROGRAM|2-KAYITLAR)$/i.test(ad)) continue; if (g.kind === "directory") await yTara(g, y); else yerel.set(y.toLocaleUpperCase("tr-TR"), { y, g }); } };
    await yTara(DK.handle, "");
    // ortak ağaç
    const bulut = new Map();
    const bTara = async rel => { for (const x of await DK.bdListe(rel)) { const y = rel ? rel + "\\" + x.ad : x.ad; if (x.dizin) await bTara(y); else bulut.set(y.toLocaleUpperCase("tr-TR"), y); } };
    await bTara("");
    for (const [k, v] of yerel) if (mezarda(v.y) && !bulut.has(k)) { try { const t = await DK.dosyaTutamac(v.y, false); await t.dizin.removeEntry(t.ad); say.silinen++; } catch (e) { say.hata++; } yerel.delete(k); }
    let n = 0;
    for (const [k, y] of bulut) if (!yerel.has(k)) {
      yaz("Ortak dosyalar indiriliyor… " + (++n));
      try { const b = await DK.bdIndir(y); if (b) { const t = await DK.dosyaTutamac(y, true); const w = await (await t.dizin.getFileHandle(t.ad, { create: true })).createWritable(); await w.write(b); await w.close(); say.indirilen++; } } catch (e) { say.hata++; }
    }
    n = 0;
    for (const [k, v] of yerel) if (!bulut.has(k) && !mezarda(v.y)) {
      yaz("Klasördeki dosyalar ortak alana yükleniyor… " + (++n));
      try { await DK.bdYukle(v.y, await v.g.getFile()); say.yuklenen++; } catch (e) { say.hata++; }
    }
    return say;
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
