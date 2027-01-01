/* 3 BOYUTLU ÖZET (2027-01-01, Fatih örneği onayladı): bütün ana sayfalar ortak kullanır
   (gorunum.js atölye, sef.html, terzi.js, marangoz.js). Sadece çizer; veri okumaz, kaydetmez. Stil: maket.css.
   mkHtml({bloklar, pano, anahtar, bos}) maketi, mkKart({...}) alttaki kabartma kartı verir.
   Blok iki türlü: kişi sayılı bina ({n, izinde}: her pencere bir kişi) ya da dolan kutu ({n, oran 0-1}). */
"use strict";
const MK = { v: null, sec: "", goruldu: false };
const mkMavi = ["#8fc0ec", "#2f74b8", "#1d568f"];

function mkYap(ox, oy, s) {
  const p = (x, y, z) => [(ox + (x - y) * .866 * s).toFixed(1), (oy + (x + y) * .37 * s - z).toFixed(1)].join(",");
  const yuz = (n, c, e) => '<polygon points="' + n.map(a => p(...a)).join(" ") + '" fill="' + c + '"' + (e || "") + "/>";
  const kutu = (x, y, z, a, b, h, c, e) => yuz([[x, y + b, z], [x + a, y + b, z], [x + a, y + b, z + h], [x, y + b, z + h]], c[1], e) + yuz([[x + a, y, z], [x + a, y + b, z], [x + a, y + b, z + h], [x + a, y, z + h]], c[2], e) + yuz([[x, y, z + h], [x + a, y, z + h], [x + a, y + b, z + h], [x, y + b, z + h]], c[0], e);
  return { p, yuz, kutu };
}
// "MARANGOZHANE" → "Marangozhane"
function mkAd(s) { return String(s || "").toLocaleLowerCase("tr-TR").replace(/(^|[\s(/.-])(\p{L})/gu, (t, a, b) => a + b.toLocaleUpperCase("tr-TR")); }
function mkAdlar(l) { return l.length ? l.slice(0, 3).map(mkAd).join(", ") + (l.length > 3 ? " ve " + (l.length - 3) + " kişi" : "") : "Yok"; }

/* Personel listesinden binalar: [{ad, bina, izinde, mesai}]. En kalabalık 11 bölüm, kalanı "Diğer" */
function mkBinalar(l) {
  const m = new Map();
  l.forEach(k => { const a = (k.bina || "").trim().toLocaleUpperCase("tr-TR"); if (!m.has(a)) m.set(a, []); m.get(a).push(k); });
  const g = [...m].filter(x => x[0]).sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0], "tr")), diger = (m.get("") || []).slice();
  while (g.length > (diger.length ? 11 : 12)) diger.push(...g.pop()[1]);
  if (diger.length) g.push(["Diğer", diger]);
  return g.map(([ad, k]) => { const iz = k.filter(x => x.izinde), ms = k.filter(x => x.mesai).length;
    return { ad: mkAd(ad), n: k.length, izinde: iz.length, pano: { buyuk: k.length, baslik: mkAd(ad), satirlar: [["Bugün izinde", mkAdlar(iz.map(x => x.ad))], ["Hafta sonu mesaisi", ms ? ms + " kişi" : "Yok"]] } }; });
}

function mkSvg(v) {
  const B = v.bloklar, ARA = 1.62, kol = Math.max(3, Math.ceil(B.length / 2)), W = (kol - 1) * ARA + 2.1, D = ARA + 2.9;
  const S = Math.min(64, 726 / ((W + D) * .866)), M = mkYap(50 + D * .866 * S, 452 - (W + D - 1.1) * .37 * S, S);
  const KAT = Math.min(18, 116 / Math.max(1, ...B.map(b => b.oran == null ? Math.ceil(b.n / 2) : 1)));
  let t = M.kutu(-.55, -.55, -16, W, D, 16, ["#17497c", "#0a2c50", "#082442"]);
  const yol = ARA + 1.3, son = W - .55;
  t += M.yuz([[-.55, yol, 0], [son, yol, 0], [son, yol + .75, 0], [-.55, yol + .75, 0]], "#0c3157");
  for (let x = -.3; x < son - .4; x += .73) t += M.yuz([[x, yol + .35, 0], [x + .35, yol + .35, 0], [x + .35, yol + .4, 0], [x, yol + .4, 0]], "#7fa6cc");
  B.map((b, i) => ({ b, i, c: i % kol, r: Math.floor(i / kol) })).sort((x, y) => x.c + x.r - y.c - y.r || x.r - y.r).forEach(({ b, i, c, r }, sira) => {
    const x = c * ARA, y = r * ARA; let g = "", h;
    if (b.oran == null) {
      const kat = Math.max(1, Math.ceil(b.n / 2)); h = kat * KAT + 8;
      g = M.kutu(x, y, 0, 1, 1, h, mkMavi) + M.kutu(x + .12, y + .12, h, .34, .34, 7, ["#cfe4f7", "#5b97d0", "#3a78b4"]);
      for (let k = 0; k < b.n; k++) {
        const z = 6 + (kat - 1 - (k >> 1)) * KAT, u = KAT * .56, iz = k < b.izinde, renk = iz ? "#0b2a4c" : "#ffd98a", e = iz ? ' stroke="#5d8ab5" stroke-width=".8"' : "";
        g += k % 2 ? M.yuz([[x + 1, y + .28, z], [x + 1, y + .72, z], [x + 1, y + .72, z + u], [x + 1, y + .28, z + u]], renk, e) : M.yuz([[x + .28, y + 1, z], [x + .72, y + 1, z], [x + .72, y + 1, z + u], [x + .28, y + 1, z + u]], renk, e);
      }
    } else {
      h = 84; const d = h * Math.max(0, Math.min(1, b.oran));
      if (d > 0) g += M.kutu(x, y, 0, 1, 1, d, mkMavi);
      if (d < h) g += M.kutu(x, y, d, 1, 1, h - d, Array(3).fill("rgba(143,192,236,.13)"), ' stroke="#8fc0ec" stroke-width=".8"');
    }
    const [lx, ly] = M.p(x + .5, y + .5, h).split(",").map(Number), kisa = b.ad.length > 16 ? b.ad.slice(0, 15).trim() + "…" : b.ad;
    t += '<g class="mk-bina" data-mk="' + i + '" tabindex="0" role="button" aria-label="' + esc(b.ad + ", " + b.n) + '"><title>' + esc(b.ad) + "</title>" + M.yuz([[x - .1, y - .1, 0], [x + 1.14, y - .1, 0], [x + 1.14, y + 1.14, 0], [x - .1, y + 1.14, 0]], "#0c3157") +
      '<g class="mk-kalk" style="animation-delay:' + sira * 55 + 'ms"><g class="mk-g">' + g + '<text class="mk-n" x="' + lx + '" y="' + (ly - 30) + '">' + esc(b.n) + '</text><text x="' + lx + '" y="' + (ly - 14) + '">' + esc(kisa) + "</text></g></g></g>";
  });
  const A = mkYap(0, 0, S), a = M.p(-.5, yol + .42, 0).split(",").map(Number), z = M.p(son - .45, yol + .42, 0).split(",").map(Number);
  return t + '<g class="mk-arac" style="--dx:' + (z[0] - a[0]).toFixed(1) + "px;--dy:" + (z[1] - a[1]).toFixed(1) + 'px"><g transform="translate(' + a.join(" ") + ')">' + A.kutu(0, 0, 3, .5, .26, 15, ["#fff", "#dbe6f0", "#b9cadb"]) + A.kutu(.5, 0, 3, .2, .26, 10, ["#ffb84d", "#e89a24", "#c97f12"]) + "</g></g>";
}
function mkPano() {
  const b = MK.v.bloklar.find(x => x.ad === MK.sec), p = b ? b.pano : MK.v.pano;
  return '<div class="mk-buyuk">' + esc(p.buyuk) + "</div><h2>" + esc(p.baslik) + "</h2>" + p.satirlar.filter(Boolean).map(s => '<div class="mk-s"><span>' + esc(s[0]) + "</span><b>" + esc(s[1]) + "</b></div>").join("") + (b ? '<button type="button" class="mk-geri">Geri dön</button>' : p.dugme || "");
}
function mkHtml(v) {
  MK.v = v; if (!v.bloklar.some(b => b.ad === MK.sec)) MK.sec = "";
  const ilk = !MK.goruldu; MK.goruldu = true;
  return '<section class="mk-sahne' + (ilk ? " mk-ilk" : "") + '"><svg class="mk-svg" viewBox="0 0 1100 492" preserveAspectRatio="xMinYMid meet" role="group" aria-label="Maket">' + mkSvg(v) + '</svg><div class="mk-pano" aria-live="polite">' + mkPano() + '</div><div class="mk-anahtar">' + (v.bloklar.length ? v.anahtar : esc(v.bos || "")) + "</div></section>";
}
const MK_KISI = 'Her pencere bir kişi: <i class="mk-sari"></i>personel <i class="mk-koyu"></i>izinde';
function mkSec(ad) {
  MK.sec = ad; const p = document.querySelector(".mk-pano"); if (!p) return; p.innerHTML = mkPano();
  document.querySelectorAll(".mk-bina").forEach(g => g.classList.toggle("mk-secili", MK.v.bloklar[+g.dataset.mk].ad === ad));
}
function mkBas(e) {
  if (!e.target.closest) return;
  const g = e.target.closest(".mk-bina");
  if (g) { const ad = MK.v.bloklar[+g.dataset.mk].ad; mkSec(MK.sec === ad ? "" : ad); return true; }
  if (e.target.closest(".mk-geri")) mkSec("");
}
document.addEventListener("click", mkBas);
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.closest && e.target.closest(".mk-bina")) { e.preventDefault(); mkBas(e); } });
// Fareyle hafif dönme (maket ve kartlar)
let mkEgik = null;
document.addEventListener("pointermove", e => {
  const k = e.pointerType === "mouse" && e.target.closest ? e.target.closest(".mk-sahne:not(.kr-var),.mk-tas") : null;
  if (mkEgik && mkEgik.k !== k) { mkEgik.h.style.transform = ""; mkEgik = null; }
  if (!k || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const r = k.getBoundingClientRect(), s = k.classList.contains("mk-sahne"), h = s ? k.querySelector(".mk-svg") : k, a = s ? 7 : 12;
  h.style.transform = "rotateY(" + (((e.clientX - r.left) / r.width - .5) * a).toFixed(1) + "deg) rotateX(" + (-((e.clientY - r.top) / r.height - .5) * a).toFixed(1) + "deg)"; mkEgik = { k, h };
});

/* ---------- alttaki kabartma kartlar ---------- */
const MK_SIMGE = (() => {
  const K = mkYap(64, 52, 30), kol = ["#f2c48a", "#d99a52", "#b97a35"], gr = ["#dfe8f0", "#a9bccd", "#8299ae"], bz = ["#fff", "#dbe6f0", "#b9cadb"], kr = ["#f6a79f", "#d2584d", "#a93a30"], sr = ["#ffd98a", "#ffb84d", "#d98f22"];
  const on = (x, z, a, h, y, c) => K.yuz([[x, y, z], [x + a, y, z], [x + a, y, z + h], [x, y, z + h]], c);
  return {
    depo: K.kutu(0, 0, 0, 1.7, .9, 5, gr) + K.kutu(.1, .1, 5, .6, .65, 20, kol) + K.kutu(.95, .1, 5, .6, .65, 16, kol) + K.kutu(0, 0, 30, 1.7, .9, 4, gr) + K.kutu(.2, .15, 34, .55, .6, 16, kol),
    tamir: K.kutu(.1, .1, 0, 1.25, 1.15, 48, gr) + on(.3, 8, .85, 23, 1.25, "#123a61") + on(.3, 36, .45, 6, 1.25, "#ffb84d") + on(.95, 36, .2, 6, 1.25, "#d2584d"),
    emanet: [[.05, .05], [1.35, .05], [.05, .95], [1.35, .95]].map(a => K.kutu(a[0], a[1], 0, .1, .1, 24, gr)).join("") + K.kutu(0, 0, 24, 1.5, 1.1, 5, mkMavi) + K.yuz([[0, 1.1, 29], [1.5, 1.1, 29], [.75, .55, 58]], "#2f74b8") + K.yuz([[1.5, 0, 29], [1.5, 1.1, 29], [.75, .55, 58]], "#1d568f"),
    takvim: K.kutu(0, .2, 0, 1.5, .5, 46, ["#fff", "#f7fafd", "#c6d5e3"]) + on(0, 36, 1.5, 10, .7, "#d2584d") + [0, 1, 2, 3, 4, 5, 6, 7].map(i => on(.13 + (i % 4) * .34, 20 - (i >> 2) * 13, .22, 8, .7, i > 5 ? "#ffb84d" : "#b9cadb")).join(""),
    kiyafet: [mkMavi, bz, kr, sr].map((c, i) => K.kutu(.1, .1, i * 12, 1.35, .95, 10, c)).join(""),
    arac: K.kutu(.05, .15, 6, 1.15, .8, 32, bz) + K.kutu(1.2, .15, 6, .5, .8, 21, sr) + on(1.3, 15, .3, 9, .95, "#123a61") + on(.2, 0, .25, 9, .95, "#26384a") + on(1.2, 0, .25, 9, .95, "#26384a"),
    tahta: [0, 1, 2, 3].map(i => K.kutu(0, .1, i * 11, 1.7, .9, 8, kol)).join("")
  };
})();
// Aynı bilginin sahne panosundaki tek satırlık hali (kroki.js)
function mkSatir(o) {
  const e = o.href ? "a" : "button", alt = o.sayi === 0 || o.sayi === "0" ? [] : o.alt.filter(Boolean).slice(0, 2);
  return "<" + e + (o.href ? ' href="' + o.href + '"' : ' type="button"') + ' class="mk-l' + (o.uyar ? " mk-dikkat" : "") + '" ' + (o.ozellik || "") + "><span>" + esc(o.ad) + "</span><b>" + esc(o.sayi) + "</b>" + (alt.length ? "<em>" + alt.map(esc).join(" · ") + "</em>" : "") + (o.ek || "") + "</" + e + ">";
}
function mkKart(o) {   // o: simge, ad, sayi, alt[], uyar, ek (hazır html), ozellik; href varsa bağlantı, yoksa düğme
  const e = o.href ? "a" : "button";
  return "<" + e + (o.href ? ' href="' + o.href + '"' : ' type="button"') + ' class="mk-tas' + (o.uyar ? " mk-dikkat" : "") + '" ' + (o.ozellik || "") + '><svg viewBox="0 0 128 118" aria-hidden="true">' + MK_SIMGE[o.simge] + "</svg><span>" + esc(o.ad) + "</span><b>" + esc(o.sayi) + "</b>" + o.alt.filter(Boolean).slice(0, 2).map(x => "<em>" + esc(x) + "</em>").join("") + (o.ek || "") + "</" + e + ">";
}
