/* TEKNİK PANEL — FİRMA EVRAKLARI (2026-11-29j, Fatih istedi)
   Firmalardan gelen evraklar kayıt klasöründe 13-FİRMA EVRAKLARI\<FİRMA>\ altına "YYYY.MM.DD - <ad>" diye kaydedilir.
   Firma listesi = klasördeki alt klasörler. Programdan silinen dosya klasörden de KALICI silinir. Veri yerelde kalır, buluta gitmez. */
"use strict";

const EVRAK_KOK = "13-FİRMA EVRAKLARI";
let evFirma = "", evAra = "";

async function evFirmalar() {
  let h; try { h = await DK.dizin(EVRAK_KOK, true); } catch (e) { return []; }
  const l = [];
  for await (const [ad, g] of h.entries()) if (g.kind === "directory") l.push(ad);
  return l.sort((a, b) => a.localeCompare(b, "tr"));
}
async function evDosyalar(firma) {
  const l = await DK.klasorListe(EVRAK_KOK + "\\" + firma);
  return l.sort((a, b) => b.ad.localeCompare(a.ad, "tr"));   // ad tarihle başlar → yeni üstte
}

SAYFALAR.evrak = async function () {
  const ic = $("#icerik");
  if (DK.demo || !DK.handle) { ic.innerHTML = '<div class="ust"><h1>📂 Firma Evrakları</h1></div><div class="kutu">Bu bölüm için kayıt klasörü seçilmiş olmalı.</div>'; return; }
  ic.innerHTML = '<div class="ust"><h1>📂 Firma Evrakları</h1></div><div class="kutu">Yükleniyor…</div>';
  const firmalar = await evFirmalar();
  if (evFirma && !firmalar.includes(evFirma)) evFirma = "";
  if (!evFirma && firmalar.length) evFirma = firmalar[0];
  ic.innerHTML = '<div class="ust"><h1>📂 Firma Evrakları</h1><input id="evAra" placeholder="Dosya ara…" value="' + esc(evAra) + '" style="max-width:240px"><button class="ana" id="evYeniFirma">+ Yeni firma</button></div>' +
    '<div class="not" style="margin:-6px 0 10px">Dosyalar kayıt klasöründe <b>' + EVRAK_KOK + "\\&lt;FİRMA&gt;</b> altına tarihli adla kaydedilir. Programdan silinen dosya klasörden de silinir.</div>" +
    (firmalar.length ? '<div class="sekmeler" style="margin-bottom:10px">' + firmalar.map(f => '<button data-evf="' + esc(f) + '"' + (f === evFirma ? ' class="secili"' : "") + ">" + esc(f) + "</button>").join("") + "</div>" : "") +
    '<div id="evGovde">' + (firmalar.length ? '<div class="kutu">Yükleniyor…</div>' : '<div class="kutu bos">Henüz firma yok. <b>+ Yeni firma</b> ile ekle.</div>') + "</div>";
  $("#evYeniFirma").onclick = evYeniFirma;
  $$("[data-evf]").forEach(b => b.onclick = () => { evFirma = b.dataset.evf; SAYFALAR.evrak(); });
  $("#evAra").oninput = e => { evAra = e.target.value; evListeCiz(); };
  if (evFirma) evListeCiz();
};

let evListe = [];
async function evListeCiz() {
  const g = $("#evGovde"); if (!g || !evFirma) return;
  evListe = await evDosyalar(evFirma);
  const q = evAra.trim().toLocaleLowerCase("tr-TR");
  const l = evListe.filter(d => !q || d.ad.toLocaleLowerCase("tr-TR").includes(q));
  g.innerHTML = '<div class="kutu"><div class="ust" style="margin-bottom:8px"><h2 style="flex:1;margin:0">' + esc(evFirma) + " (" + evListe.length + " dosya)</h2>" +
    '<button class="kucuk tehlike" id="evFirmaSil" title="Sadece boş firma klasörü silinir">Firmayı kaldır</button></div>' +
    (l.length ? '<table><thead><tr><th style="width:28px"></th><th>Dosya</th><th style="width:110px">Eklenme</th><th style="width:44px"></th></tr></thead><tbody>' + l.map(d =>
      '<tr><td class="tikla" data-eva="' + esc(d.ad) + '">' + belgeSimge(d.ad) + '</td><td class="tikla" data-eva="' + esc(d.ad) + '">' + esc(d.ad) + '</td><td class="not">' + goster(d.tarih) +
      '</td><td class="sag"><button class="kucuk tehlike" data-evs="' + esc(d.ad) + '" title="Sil (dosya kalıcı silinir)">🗑</button></td></tr>').join("") + "</tbody></table>"
      : '<div class="not">' + (q ? "Aramaya uyan dosya yok." : "Bu firmaya ait dosya yok.") + "</div>") +
    '<div id="evBirak" style="margin-top:10px;padding:16px;border:2px dashed #9cb3cc;border-radius:10px;text-align:center;background:#f7fafd" class="not">📎 Evrakı buraya sürükle ya da <label style="color:var(--mavi);text-decoration:underline;cursor:pointer">dosya seç<input type="file" id="evDosya" multiple hidden></label>' +
    '<div style="margin-top:6px">Tarih: <input type="date" id="evTarih" value="' + bugun() + '" style="width:auto"></div></div></div>';
  const bul = ad => evListe.find(d => d.ad === ad);
  $$("[data-eva]").forEach(x => x.onclick = () => belgeAc(bul(x.dataset.eva).yol));
  $$("[data-evs]").forEach(x => x.onclick = async () => {
    const d = bul(x.dataset.evs);
    if (!confirm("Bu evrak silinsin mi?\n\n" + evFirma + " / " + d.ad + "\n\n⚠ Dosya klasörden KALICI olarak silinir, geri alınamaz.")) return;
    try { await DK.dosyaSil(d.yol); bildir("Evrak silindi."); } catch (e) { bildir("Silinemedi: " + e.message, true); }
    evListeCiz();
  });
  $("#evFirmaSil").onclick = async () => {
    if (evListe.length) { bildir("Firmada dosya var; önce dosyaları sil.", true); return; }
    if (!confirm(evFirma + " klasörü kaldırılsın mı? (boş klasör)")) return;
    try { const h = await DK.dizin(EVRAK_KOK); await h.removeEntry(evFirma); evFirma = ""; bildir("Firma kaldırıldı."); SAYFALAR.evrak(); } catch (e) { bildir("Kaldırılamadı: " + e.message, true); }
  };
  const yukle = async dosyalar => {
    const t = ($("#evTarih").value || bugun()).replace(/-/g, ".");
    let n = 0;
    for (const d of Array.from(dosyalar || [])) {
      try {
        const r = await DK.dosyaYazResp(EVRAK_KOK + "\\" + evFirma + "\\" + dosyaAdi(t + " - " + d.name), d);
        const j = await r.json(); if (!r.ok || j.hata) throw new Error(j.hata || "yazılamadı"); n++;
      } catch (e) { bildir(d.name + " eklenemedi: " + e.message, true); }
    }
    if (n) { bildir(n + " evrak eklendi."); evListeCiz(); }
  };
  $("#evDosya").onchange = e => { yukle(e.target.files); e.target.value = ""; };
  const z = $("#evBirak");
  z.ondragover = e => { e.preventDefault(); z.style.background = "#e3effb"; };
  z.ondragleave = () => { z.style.background = "#f7fafd"; };
  z.ondrop = e => { e.preventDefault(); z.style.background = "#f7fafd"; yukle(e.dataTransfer.files); };
}

function evYeniFirma() {
  pencereAc('<h2>Yeni firma</h2><form id="evf" class="form" autocomplete="off"><div class="tam"><label>Firma adı</label><input name="ad" placeholder="ör. BOĞAZİÇİ"></div>' +
    '<div class="tam"><button class="ana" type="submit">Ekle</button> <button type="button" onclick="pencereKapat()">Vazgeç</button></div></form>');
  $("#evf").onsubmit = async e => {
    e.preventDefault();
    const ad = dosyaAdi(e.target.ad.value).toLocaleUpperCase("tr-TR").replace(/^\.+|\.+$/g, "");
    if (!ad) return;
    try { await DK.dizin(EVRAK_KOK + "\\" + ad, true); evFirma = ad; pencereKapat(); bildir("Firma eklendi: " + ad); SAYFALAR.evrak(); }
    catch (x) { bildir("Eklenemedi: " + x.message, true); }
  };
}
