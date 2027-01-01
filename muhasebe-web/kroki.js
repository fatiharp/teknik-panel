/* ATÖLYE SAHNESİ (2027-01-01, Fatih örneği onayladı): özet kartında gerçek binanın krokisi, çalışan işçiler.
   Atölye (gorunum.js) ve şefin sayfası (sef.html) kullanır: krHtml(kisiler, pano). Kütüphane yok, WebGL2.
   Yerleşim Fatih'in el çiziminden; Marangozhane, Cilahane, Döşemehane, Terzihane'nin yeri tahmin.
   Ekran kartı 3 boyutu açamazsa sahnenin kaydı oynar (formlar/atolye_sahne.mp4, kurKayit; sahne değişirse kayıt yeniden çekilmeli),
   o da açılmazsa maket.js'teki eski maket çizilir. Yavaş bilgisayarda ve 2 dakika dokunulmayınca resim durur.
   İzindekiler sahnede çizilmez; bir odada en çok 4-5 işçi çizilir (asıl sayı etikette). Veri okumaz, kaydetmez.
   MARANGOZ PANELİ (Fatih, 2027-01-01f): krMarangoz(isler, pano) aynı çiziciyle sadece büyük marangozhaneyi çizer; etiket = teslim bekleyen iş.
   EKRAN KORUYUCU (sadece şefin sayfası, televizyon): krKoruyucu(dakika, uygunMu). Fare ve klavye o kadar süre durunca sahne
   bütün pencereyi kaplar, atölyeleri sırayla gezer; kıpırdayınca kapanır. Ad yazmaz, sadece sayı. */
"use strict";
let krKoruyucu, krMarangoz;
const krHtml = (() => {
let kota = Infinity, dolu = true; const od = i => { kota = i < 0 ? Infinity : VAR[i]; dolu = kota > 0; };   // odada çizilecek işçi
let tek = false, URUN = [];   // tek: marangoz paneli (sadece marangozhane), URUN: paletlerdeki işler
let AT = [
  { ad: "Elektrikhane", x: 0, z: 0, e: [2.6, 1.25, .1], k: [4.7, 2.7, .6, 2.8, .74, 0, .13] }, { ad: "Marangozhane", x: 5, z: 0, e: [9.8, 2.5, .1], k: [9.6, 2.7, .6, 2.9, .74, 0, .13] }, { ad: "Döşemehane", x: 4.6, z: 8.2, e: [7.3, 1.6, 8.3], k: [7.3, 11, .6, 2.8, .74, 0, .13] },
  { ad: "Cilahane (Boyahane)", x: 14.6, z: 0, e: [16.9, 2.5, .1], k: [16.6, 2.7, .6, 2.7, .74, 0, .13] }, { ad: "Demirhane", x: 21.9, z: 0, e: [24.4, 2.5, .1], k: [24.6, 3, .6, 2.9, .74, 0, .13] }, { ad: "Terzihane", x: 10, z: 8.2, e: [11.8, 1.6, 8.3], k: [12.2, 11, .6, 2.7, .74, 0, .13] },
  { ad: "Depo", x: 0, z: 8.2, e: [2, 1.6, 8.3], k: [4.3, 11, .6, 2.7, .74, 0, .13] }, { ad: "Ofis", x: 14.6, z: 8.2, e: [16.8, 1.6, 8.3], k: [15.6, 11, .6, 2.7, .74, 0, .13] }, { ad: "Koridor", x: 0, z: 5, e: [5.4, .9, 5.9], k: [8, 6.6, .8, 2.5, .5, -1.25, .36] }, { ad: "Acil Durum ve AFAD Tırları", x: 20, z: 8, e: [26, 3.7, 7.5], k: [26.6, 12.2, .8, 6.4, .84, -.12, .16] }, { ad: "Güvenlik ve Çıkış", x: 6, z: 18, e: [6.7, 2.75, 18.8], k: [7.2, 19.4, 1.9, 3.1, .15, 3.19, .42] }, { ad: "Giriş", x: 19, z: 6, e: [20.2, 2.95, 6.6], k: [20, 7, .8, 3, .74, 0, .13] }, { ad: "Çamaşırhane", x: -4.8, z: 0, e: [-2.6, 2.5, .1], k: [-2.4, 2.7, .6, 2.8, .74, 0, .13] }];
const VAR = AT.map(() => 0);
const ODA = [["Elektrikhane", "ELEKTRİKHANE"], ["Marangozhane", "MARANGOZHANE"], ["Döşemehane", "DÖŞEMEHANE"], ["Cilahane (Boyahane)", "CİLAHANE", "BOYAHANE"], ["Demirhane", "KAYNAKHANE", "DEMİRHANE"], ["Terzihane", "TERZİHANE"], ["Ofis", "OFİS"], ["Çamaşırhane", "ÇAMAŞIRHANE"], ["Depo", "DEPO"]];
const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const rk = {}, renk = h => rk[h] ??= (h.length < 7 ? "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h).match(/\w\w/g).map(x => parseInt(x, 16) / 255);
let tohum = 7; const rs = () => (tohum = tohum * 16807 % 2147483647) / 2147483647;

/* ---------- çizici ---------- */
const V = new Float32Array(4.5e6); let vi = 0, M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; const YIGIN = [];
const it = () => YIGIN.push(M), cek = () => { M = YIGIN.pop(); };
const carp = b => { const a = M, r = Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0); M = r; };
const git = (x, y, z) => carp([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]);
const donY = a => carp([cos(a), 0, sin(a), 0, 0, 1, 0, 0, -sin(a), 0, cos(a), 0]);
const donX = a => carp([1, 0, 0, 0, 0, cos(a), -sin(a), 0, 0, sin(a), cos(a), 0]);
const donZ = a => carp([cos(a), -sin(a), 0, 0, sin(a), cos(a), 0, 0, 0, 0, 1, 0]);
function nk(x, y, z, a, b, c, r, e) {
  const m = M, v = V; let i = vi; v[i++] = m[0] * x + m[1] * y + m[2] * z + m[3]; v[i++] = m[4] * x + m[5] * y + m[6] * z + m[7]; v[i++] = m[8] * x + m[9] * y + m[10] * z + m[11]; v[i++] = m[0] * a + m[1] * b + m[2] * c; v[i++] = m[4] * a + m[5] * b + m[6] * c; v[i++] = m[8] * a + m[9] * b + m[10] * c; v[i++] = r[0]; v[i++] = r[1]; v[i++] = r[2]; v[i++] = e; vi = i;
}
const YUZ = [[1, 0, 0, 0, 1, 0, 0, 0, 1], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 0, 0, 1, 1, 0, 0], [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, 0, 1, 0, 1, 0, 0]];
// x,z orta; y taban
function kutu(x, y, z, w, h, d, c, e = 0) {
  const r = renk(c), W = w / 2, H = h / 2, D = d / 2, Y = y + H;
  for (const f of YUZ) for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) nk(x + (f[0] + f[3] * s + f[6] * t) * W, Y + (f[1] + f[4] * s + f[7] * t) * H, z + (f[2] + f[5] * s + f[8] * t) * D, f[0], f[1], f[2], r, e);
}
function sil(x, y, z, R, h, c, e = 0, R2 = R, n = 16) {
  const r = renk(c);
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, A = [sin(a), cos(a)], B = [sin(b), cos(b)];
    const q = [[A, 0], [B, 0], [B, 1], [A, 0], [B, 1], [A, 1]]; for (const [p, u] of q) { const k = u ? R2 : R; nk(x + p[0] * k, y + u * h, z + p[1] * k, p[0], 0, p[1], r, e); }
    nk(x, y + h, z, 0, 1, 0, r, e); nk(x + A[0] * R2, y + h, z + A[1] * R2, 0, 1, 0, r, e); nk(x + B[0] * R2, y + h, z + B[1] * R2, 0, 1, 0, r, e);
    nk(x, y, z, 0, -1, 0, r, e); nk(x + B[0] * R, y, z + B[1] * R, 0, -1, 0, r, e); nk(x + A[0] * R, y, z + A[1] * R, 0, -1, 0, r, e);
  }
}
function kure(x, y, z, R, c, e = 0, n = 10, mm = 6) {
  const r = renk(c), P = (i, j) => { const a = i / n * 2 * PI, b = j / mm * PI; return [sin(b) * sin(a), cos(b), sin(b) * cos(a)]; };
  for (let j = 0; j < mm; j++) for (let i = 0; i < n; i++) for (const p of [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i + 1, j)]) nk(x + p[0] * R, y + p[1] * R, z + p[2] * R, p[0], p[1], p[2], r, e);
}
const yatik = (x, y, z, R, L, c, yon = "x") => { it(); git(x, y, z); yon === "x" ? donZ(-PI / 2) : donX(PI / 2); sil(0, -L / 2, 0, R, L, c); cek(); };

/* ---------- eşyalar ---------- */
const masa = (x, z, w, d, c = "#c98f54", h = .85) => { kutu(x, h - .09, z, w, .09, d, c); for (const a of [-1, 1]) for (const b of [-1, 1]) kutu(x + a * (w / 2 - .08), 0, z + b * (d / 2 - .08), .09, h - .09, .09, "#7d8c9a"); };
const koli = (x, y, z, s = .5) => { kutu(x, y, z, s, s * .8, s, "#cf9a5e"); kutu(x, y + s * .8, z, s * .2, .006, s, "#ecd3ae"); };
function bitki(x, z, s = 1) {
  sil(x, 0, z, .2 * s, .36 * s, "#d9733a", 0, .28 * s);
  for (let i = 0; i < 13; i++) { it(); git(x, .34 * s, z); donY(i * 2.4); donX(.25 + (i % 4) * .24); kutu(0, 0, 0, .15 * s, (.95 - (i % 4) * .1) * s, .025, i % 3 ? "#2f8a4c" : "#46a862"); cek(); }
}
const tup = (x, z, c) => { sil(x, 0, z, .15, 1.25, c); kure(x, 1.25, z, .15, c); sil(x, 1.35, z, .05, .16, "#5b6672"); };
function raf(x, z, w, kat = 3, dolu = true) {
  for (const a of [-1, 1]) for (const b of [-.25, .25]) kutu(x + a * w / 2, 0, z + b, .06, kat * .72 + .1, .06, "#2c6fb0");
  for (let k = 0; k < kat; k++) { kutu(x, .14 + k * .72, z, w, .05, .6, "#dfe6ec"); if (dolu) for (let i = -w / 2 + .32; i < w / 2 - .2; i += .56) if (rs() > .16) koli(x + i, .19 + k * .72, z, .36 + rs() * .14); }
}
function zemin(x, z, w, d, c, c2, tahta) {
  kutu(x + w / 2, -.12, z + d / 2, w, .12, d, c);
  if (tahta) { for (let i = 0; i < d / .5 - .01; i++) for (let k = -1; k < 3; k++) { const a = Math.max(0, k * 2.6 + (i % 2) * 1.3), b = Math.min(w, a === 0 ? k * 2.6 + (i % 2) * 1.3 + 2.58 : a + 2.58); if (b > a) kutu(x + (a + b) / 2, 0, z + i * .5 + .25, b - a, .012, .485, rs() > .5 ? c : c2); } }
  else for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) kutu(x + i + .5, 0, z + k + .5, .975, .012, .975, (i + k) % 2 ? c : c2);
}
const dolap = (x, z, w, h, d, c, k, kat = 1, kol = "#5b6672") => { kutu(x, 0, z, w, h, d, c); const g = w / k, b = h / kat; for (let i = 0; i < k; i++) for (let j = 0; j < kat; j++) { const X = x - w / 2 + g * (i + .5), Y = j * b; kutu(X, Y + .03, z + d / 2, g - .035, b - .05, .02, c); kutu(X + (i % 2 ? -1 : 1) * (g / 2 - .07), Y + b * .5, z + d / 2 + .015, .025, .09, .02, kol); } };
const kirmiziRaf = (x, z, w, kat, tip) => { for (const a of [-1, 0, 1]) for (const b of [-.28, .28]) kutu(x + a * w / 2, 0, z + b, .07, kat * .66 + .12, .07, "#aeb8c0"); for (let k = 0; k < kat; k++) { const Y = .1 + k * .66; for (const b of [-.3, .3]) kutu(x, Y, z + b, w, .1, .04, "#c8202f"); kutu(x, Y + .07, z, w, .03, .56, "#d9d2c4"); for (let i = -w / 2 + .3; i < w / 2 - .15; i += .5) { const q = rs(); if (q < .1) continue; if (tip === "sandalye") { kutu(x + i, Y + .1, z, .4, .42, .42, "#3a4048"); kutu(x + i, Y + .5, z, .42, .03, .44, "#69727b"); } else if (q < .6) koli(x + i, Y + .1, z, .32 + rs() * .12); else if (q < .8) kutu(x + i, Y + .1, z, .36, .3, .36, "#b3202c"); else sil(x + i, Y + .1, z, .17, .32, q < .9 ? "#2f74b8" : "#d7dde2"); } } };
const sandalye = (x, z, yon, c, kat = 0) => { it(); git(x, kat, z); donY(yon); for (const a of [-.19, .19]) { kutu(a, 0, .19, .05, .45, .05, c); kutu(a, 0, -.19, .05, .95, .05, c); } for (const q of [-.19, .19]) { kutu(0, .4, q, .4, .06, .05, c); kutu(q, .4, 0, .05, .06, .4, c); } kutu(0, .66, -.19, .36, .06, .04, c); kutu(0, .86, -.19, .42, .1, .05, c); cek(); };
const masaAyagi = (x, z, c, kat = 0) => { it(); git(x, kat, z); sil(0, .1, 0, .06, .62, c, 0, .05, 10); for (const a of [0, PI / 2]) { it(); donY(a + .78); kutu(0, 0, 0, .62, .1, .08, c); kutu(0, .7, 0, .5, .06, .07, c); cek(); } cek(); };
const kapi = (x, z) => { kutu(x, 0, z, 1.36, 1.5, .09, "#1f2a3a"); for (const a of [-.32, .32]) { kutu(x + a, .03, z, .6, 1.42, .12, "#2b384b"); kutu(x + a, .82, z, .36, .46, .135, "#dff0f4", .45); kutu(x + a * .25, .62, z, .03, .16, .17, "#c6d0d9"); } };
const camasir = (x, z) => { kutu(x, 0, z, .62, .85, .6, "#f4f7f9"); kutu(x, .7, z + .3, .6, .12, .02, "#cfd8e0"); yatik(x, .38, z + .31, .2, .04, "#8d99a5", "z"); yatik(x, .38, z + .32, .15, .05, "#1c2732", "z"); };
function resim(x, y, z, w, h, W, H, c, f) {
  const t = document.createElement("canvas"); t.width = W; t.height = H; const g = t.getContext("2d", { willReadFrequently: true }); g.fillStyle = g.strokeStyle = "#000"; f(g, W, H); const d = g.getImageData(0, 0, W, H).data, r = renk(c), X = i => x + i / W * w, Y = j => y + h - j / H * h;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (d[(j * W + i) * 4 + 3] < 128) continue; const a = i; while (i < W && d[(j * W + i) * 4 + 3] >= 128) i++; for (const [p, q] of [[a, j + 1], [i, j + 1], [i, j], [a, j + 1], [i, j], [a, j]]) nk(X(p), Y(q), z, 0, 0, 1, r, .15); }
}
const yazi = (m, x, y, z, w, h, c) => { const H = 46, W = Math.round(H * w / h); resim(x, y, z, w, h, W, H, c, g => { g.font = "800 40px 'Segoe UI',Arial,sans-serif"; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText(m, W / 2, H / 2 + 1, W); }); };
const bayrak = (x, y, z, h) => { kutu(x + h * .75, y, z, h * 1.5, h, .02, "#e30a17"); resim(x, y, z + .02, h * 1.5, h, 90, 60, "#ffffff", g => { g.beginPath(); g.arc(34, 30, 15, 0, 7); g.fill(); g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(38, 30, 12, 0, 7); g.fill(); g.globalCompositeOperation = "source-over"; g.beginPath(); for (let i = 0; i < 10; i++) { const a = PI + i * PI / 5, r = i % 2 ? 3 : 7.5; g.lineTo(55 + cos(a) * r, 30 + sin(a) * r); } g.fill(); }); };
// İBB dorsesi: bir ucu kırmızı (İstanbul silueti), bir ucu mavi
function tir(x, z, ust, alt, kabin) {
  const L = 7.4, on = z + 1.06; kutu(x, .8, z, L, 2.05, 2.1, "#eef2f5"); kutu(x, 2.85, z, L + .04, .05, 2.14, "#fdfefe"); kutu(x, .66, z, L - .2, .14, 1.5, "#2a3038");
  const kx = x - L / 2 + 2.3, mx = x + L / 2 - 1.4; kutu(kx, .86, on, 4.5, 1.92, .02, "#d3222c"); kutu(mx, .86, on, 2.7, 1.92, .02, "#1d4fa3");
  resim(kx - 2.25, 1.62, on + .03, 4.5, 1.1, 300, 74, "#f6f8fa", (g, W, H) => { g.fillRect(0, H - 9, W, 9); const cami = (X, k) => { g.beginPath(); g.arc(X, H - 9, 15 * k, PI, 0); g.fill(); g.fillRect(X - 1, H - 9 - 24 * k, 2, 12 * k); for (const a of [-23, 23]) { g.fillRect(X + a * k - 1.5, H - 9 - 32 * k, 3, 32 * k); g.beginPath(); g.moveTo(X + a * k - 3, H - 9 - 31 * k); g.lineTo(X + a * k, H - 9 - 43 * k); g.lineTo(X + a * k + 3, H - 9 - 31 * k); g.fill(); } }; cami(52, 1.25); cami(165, .9); g.fillRect(232, H - 44, 13, 40); g.beginPath(); g.moveTo(228, H - 43); g.lineTo(238, H - 64); g.lineTo(249, H - 43); g.fill(); for (const [a, b] of [[95, 15], [108, 22], [122, 13], [200, 18], [214, 12], [256, 16], [272, 24], [286, 14]]) g.fillRect(a, H - 9 - b, 11, b); });
  yazi(ust, kx - 2.12, .98, on + .03, 4.24, .44, "#ffffff"); yazi(alt, mx - 1.2, 1.1, on + .03, 2.4, .36, "#ffffff"); bayrak(mx + .1, 1.85, on + .02, .62);
  resim(mx - 1.1, 1.72, on + .03, .9, .86, 60, 57, "#ffffff", g => { g.lineWidth = 6; g.beginPath(); g.moveTo(30, 50); g.bezierCurveTo(-8, 24, 12, -2, 30, 15); g.bezierCurveTo(48, -2, 68, 24, 30, 50); g.stroke(); });
  for (const a of [-2.9, -2.15, -1.4]) { yatik(x + a, .36, z, .36, 1.9, "#15191e", "z"); yatik(x + a, .36, z + .96, .17, .04, "#aeb8c0", "z"); }
  if (kabin) { const c = x + L / 2 + 1.05; kutu(c - .2, .5, z, 2.0, .22, 1.3, "#2a3038"); kutu(c + .15, .55, z, 1.4, 1.95, 1.95, "#f4f6f8"); kutu(c + .87, 1.5, z, .03, .75, 1.75, "#22303f"); kutu(c + .35, 1.5, z + .985, .75, .62, .02, "#22303f"); kutu(c + .15, 1.15, z + .985, 1.4, .1, .02, "#d3222c"); for (const a of [-.35, .55]) yatik(c + a, .36, z, .36, 2.06, "#15191e", "z"); }
  else { for (const a of [-.7, .7]) kutu(x + 2.5, 0, z + a, .12, .8, .12, "#5b6672"); kutu(x + 2.5, .0, z, .35, .05, 1.7, "#5b6672"); }
}
const forklift = (x, z, yon, yuk) => { it(); git(x, 0, z); donY(yon); kutu(0, .12, -.2, .62, .62, .95, "#c8472a"); kutu(0, .74, -.5, .56, .22, .34, "#3b4652"); for (const a of [-.24, .24]) { kutu(a, .1, .34, .07, 1.75, .08, "#26323e"); kutu(a, .08, .78, .1, .04, .85, "#4c5864"); kutu(a * 1.15, .74, -.1, .045, .95, .045, "#26323e"); kutu(a * 1.15, .74, -.66, .045, .95, .045, "#26323e"); } kutu(0, 1.68, -.38, .62, .05, .75, "#26323e"); for (const a of [-.32, .32]) for (const b of [-.5, .18]) yatik(a, .16, b, .16, .11, "#15191e"); if (yuk) { kutu(0, .13, .85, .75, .1, .7, "#b08a58"); koli(0, .23, .85, .62); } cek(); };
const araba = (x, z, c, yon = 0) => { it(); git(x, 0, z); donY(yon); kutu(0, .28, 0, 3.4, .55, 1.5, c); kutu(-.25, .83, 0, 2.3, .5, 1.36, "#25323f"); kutu(-.25, 1.33, 0, 2.1, .05, 1.3, c); for (const a of [-1.05, 1.05]) yatik(a, .28, 0, .28, 1.56, "#15191e", "z"); cek(); };
const bina = (X0, Z0, w, h, d, c, yan = 0) => { // şehir binası; yan: pencereli yan yüz (1 sağ, -1 sol), 2 = arkası bize dönük, pencere çizilmez. Küçük çizilir ki atölye öne çıksın
  const x = 0, z = 0; it(); git(X0, 0, Z0); carp([.58, 0, 0, 0, 0, .5, 0, 0, 0, 0, .58, 0]);
  kutu(x, -.3, z, w, h + .3, d, c); kutu(x, h, z, w + .12, .14, d + .12, "#d9d4ca"); kutu(x + w * .2, h + .14, z, w * .25, .4, d * .35, "#a9a59c"); const kat = Math.max(1, Math.floor(h / .95)), a = Math.max(2, Math.round(w / .85)), b = Math.max(2, Math.round(d / .85));
  if (yan !== 2) for (let k = 0; k < kat; k++) { const Y = .3 + k * .95; for (let i = 0; i < a; i++) kutu(x - w / 2 + w / a * (i + .5), Y, z + d / 2, w / a * .55, .52, .05, rs() > .8 ? "#ffe3a1" : "#5f7f9a", .25); if (yan) for (let i = 0; i < b; i++) kutu(x + yan * w / 2, Y, z - d / 2 + d / b * (i + .5), .05, .52, d / b * .55, rs() > .8 ? "#ffe3a1" : "#5f7f9a", .25); }
  cek();
};
const minibus = (x, z, yon = 0) => { it(); git(x, 0, z); donY(yon); kutu(-.1, .28, 0, 3.5, 1.35, 1.45, "#f4f5f4"); kutu(-.1, 1.63, 0, 3.3, .1, 1.35, "#ffffff"); kutu(1.85, .28, 0, .5, .65, 1.4, "#f4f5f4"); kutu(-.25, .98, 0, 3.0, .45, 1.48, "#1f2a36"); kutu(1.66, .98, 0, .05, .5, 1.25, "#1f2a36"); for (const a of [-1.15, 1.25]) yatik(a, .3, 0, .3, 1.52, "#15191e", "z"); cek(); };
const parmaklik = (a, b, z) => { for (const Y of [.3, 1.35]) kutu((a + b) / 2, Y, z, b - a, .05, .04, "#4a525a"); for (let x = a; x <= b + .01; x += .22) kutu(x, 0, z, .035, 1.55, .035, "#4a525a"); for (let x = a; x <= b + .01; x += 2.2) kutu(x, 0, z, .1, 1.7, .1, "#39424b"); };
const bariyer = (x, z, yon, ac) => { kutu(x, 0, z, .3, .95, .3, "#f07f1c"); kutu(x, .95, z, .34, .06, .34, "#c9620d"); it(); git(x, .8, z + .2); donZ(yon > 0 ? ac : -ac); for (let i = 0; i < 6; i++) kutu(yon * (.25 + i * .3), -.04, 0, .3, .08, .05, i % 2 ? "#d3222c" : "#f6f8fa", .1); cek(); };
/* ---------- işçi ---------- yon 0 = kameraya doğru (+z) */
const TEN = ["#e8b48c", "#d79f74", "#f0c3a0", "#c98d62"];
function isci(x, z, yon, o) {
  if (kota-- <= 0) return;
  const T = zaman + (o.f || 0), h = o.hiz || 5, otur = o.is === "otur", yuru = o.is === "yuru", s = sin(T * h), ten = TEN[(o.f | 0) % 4];
  it(); git(x, yuru ? Math.abs(s) * .03 : 0, z); donY(yon);
  const pn = o.pn || "#2b4a6b", kap = (r1, r2, L, c) => { sil(0, -L, 0, r2, L, c, 0, r1, 9); kure(0, 0, 0, r1, c, 0, 9, 5); kure(0, -L, 0, r2, c, 0, 9, 5); };
  for (const a of [-1, 1]) {
    const k = yuru ? a * s * .55 : 0, d = otur ? 1.45 : yuru ? Math.max(0, -a * cos(T * h)) * .75 : 0;
    it(); git(a * .115, otur ? .52 : .86, 0); donX(otur ? -1.45 : -k); kap(.1, .082, .4, pn); git(0, -.4, 0); donX(d); kap(.082, .065, .36, pn);
    git(0, -.4, .05); carp([1, 0, 0, 0, 0, .6, 0, 0, 0, 0, 1.7, 0]); kure(0, 0, 0, .088, "#23282f", 0, 9, 5); cek();
  }
  git(0, otur ? -.34 : 0, 0); donX(o.egil ?? (yuru ? .03 : .12)); if (!yuru && !otur) donY(s * .05);
  it(); carp([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, .68, 0]); sil(0, .82, 0, .205, .46, o.g, 0, .25, 14); kure(0, 1.28, 0, .25, o.g, 0, 14, 6); kure(0, .84, 0, .205, o.g, 0, 14, 5); sil(0, .96, 0, .222, .065, "#ffe9a8", .15, .228, 14); cek();
  for (const a of [-.11, .11]) kutu(a, 1.02, .15, .05, .34, .05, "#ffe9a8", .15);
  if (o.onluk) { kutu(0, .5, .165, .34, .72, .03, o.onluk); }
  const A = { cekic: [1.15 + .75 * Math.abs(s), .95], it: [1.25 + .12 * s, 1.25 + .12 * s], kaynak: [1.12, 1.0], el: [1.1 + .12 * s, 1.1 - .12 * s], otur: [1.15 + .05 * sin(T * 11), 1.15 - .05 * sin(T * 11)], sprey: [1.5 + .25 * sin(T * 1.7), .3], yuru: o.yuk || o.araba ? [1.15, 1.15] : [s * .5, -s * .5], bak: [.15, .15] }[o.is];
  [1, -1].forEach((a, i) => {
    it(); git(a * .29, 1.33, 0); if (o.is === "sprey" && !i) donY(sin(T * 1.1) * .3); donX(-A[i] * .5); if (o.is !== "yuru" && !(o.is === "sprey" && !i)) donZ(-a * .16); kap(.082, .066, .29, o.g); git(0, -.29, 0); donX(-A[i] * (o.is === "sprey" && !i ? .55 : .8)); kap(.06, .046, .25, ten); kure(0, -.3, 0, .062, ten, 0, 9, 5); git(0, .33, 0);
    if (!i) { if (o.is === "cekic") { kutu(0, -.66, .2, .04, .04, .42, "#9a6a3b"); kutu(0, -.72, .4, .09, .17, .09, "#4c5864"); } if (o.is === "sprey") { kutu(0, -.78, .0, .08, .18, .14, "#3b4652"); sil(0, -.7, .14, .06, .16, "#d2584d"); } if (o.is === "kaynak") kutu(0, -.86, 0, .04, .28, .04, "#3b4652"); }
    cek();
  });
  if (o.yuk) koli(0, .98, .5, .48);
  sil(0, 1.42, 0, .065, .14, ten, 0, .065, 9); kure(0, 1.62, 0, .165, ten, 0, 14, 9);
  if (o.maske) { it(); git(0, 1.6, .05); carp([1, 0, 0, 0, 0, 1.15, 0, 0, 0, 0, 1, 0]); kure(0, 0, 0, .185, "#23282f", 0, 12, 8); cek(); kutu(0, 1.58, .225, .17, .08, .02, "#8fe0ff", .8); }
  else { kure(.06, 1.63, .15, .022, "#26323e", 0, 6, 4); kure(-.06, 1.63, .15, .022, "#26323e", 0, 6, 4); }
  if (o.sac) { it(); git(0, 1.66, -.035); kure(0, 0, 0, .175, o.sac, 0, 14, 9); cek(); if (o.topuz) kure(0, 1.72, -.17, .08, o.sac, 0, 9, 6); }
  else { it(); git(0, 1.67, 0); carp([1, 0, 0, 0, 0, .95, 0, 0, 0, 0, 1.08, 0]); kure(0, 0, 0, .18, o.s, 0, 14, 9); sil(0, -.02, .05, .205, .025, o.s, 0, .2, 14); it(); carp([.17, 0, 0, 0, 0, 1.07, 0, 0, 0, 0, 1.05, 0]); kure(0, 0, 0, .18, o.s, 0, 10, 8); cek(); cek(); }
  cek();
}
// Durumsuz parçacık: kıvılcım, talaş, boya
function parca(n, x, y, z, hiz, vx, vy, vz, yay, g, c, b, e) { if (!dolu) return; for (let i = 0; i < n; i++) { const r = k => { const a = sin(i * 127.1 + k * 311.7) * 43758.5; return a - Math.floor(a); }, u = (zaman * hiz + r(1)) % 1, p = .7 * u; kutu(x + (vx + (r(2) - .5) * yay) * p, Math.max(.02, y + (vy + (r(3) - .5) * yay) * p - g * p * p), z + (vz + (r(4) - .5) * yay) * p, b * (1 - u * .6), b * (1 - u * .6), b * (1 - u * .6), c, e); } }

/* ---------- sabit sahne ---------- */
function marangozEsya() {
    for (let i = 0; i < 9; i++) { it(); git(.3 + i * .085, 0, .45 + (i % 3) * .05); donZ(-.05); kutu(0, 0, 0, .05, 1.75 + (i % 4) * .1, 1.0 - (i % 2) * .15, ["#6b3326", "#d8c3a0", "#8e979e", "#b9743a", "#e9e4d8"][i % 5]); cek(); }
    dolap(3.9, .32, 4.8, 1.75, .55, "#b6c0cb", 10); for (let i = 0; i < 10; i++) kutu(1.74 + i * .48, 1.45, .62, .2, .07, .01, "#c8202f"); kutu(3.9, 1.75, .3, 4.9, .05, .6, "#9aa5b0");
    const tezgah = (x, z) => { kutu(x, .74, z, 1.75, .1, .85, "#f1f1ec"); for (let i = -1; i < 2; i++) { kutu(x + i * .55, .56, z + .41, .5, .16, .02, "#e2e2da"); kutu(x + i * .55, .62, z + .425, .14, .03, .02, "#7d8c9a"); } kutu(x, .2, z, 1.6, .04, .7, "#b9a07a"); for (const a of [-.8, .8]) for (const b of [-.35, .35]) kutu(x + a, 0, z + b, .08, .74, .08, "#8d99a5"); for (let i = 0; i < 5; i++) kutu(x - .6 + i * .3, .24, z, .2, .1 + (i % 3) * .05, .5, i % 2 ? "#cf9a5e" : "#8a5a32"); };
    tezgah(1.6, 2.1); kutu(1.55, .84, 2.1, 1.3, .05, .5, "#b97a35");
    const X = 3.75, Z = 2.0, B = "#fbfcfd"; for (const a of [-.75, 0, .75]) kutu(X + a, .06, Z, .05, 1.75, .5, B); for (const h of [.02, .62, 1.78]) kutu(X, h, Z, 1.55, .05, .5, B); kutu(X - .375, 1.1, Z, .7, .04, .48, B); kutu(X - .375, .06, Z - .24, .72, 1.72, .02, "#e7ebee"); // beyaz dolap imalatı
    // yeşil şerit testere
    const t = "#5d7f5c", T = "#47654a"; kutu(6.6, 0, 1.75, .75, .6, .55, t); kutu(6.92, .6, 1.72, .2, 1.1, .3, t); yatik(6.68, 1.68, 1.8, .42, .16, T, "z"); yatik(6.68, 1.68, 1.9, .32, .03, t, "z"); yatik(6.68, .4, 2.05, .3, .06, T, "z"); kutu(6.45, .86, 1.95, .8, .05, .7, "#8d99a5"); kutu(6.42, .9, 1.9, .02, .5, .03, "#e9eef2");
    // yeşil daire testere + sarı araba
    kutu(1.75, 0, 3.75, 1.5, .78, .85, "#2f6f55"); kutu(1.75, .78, 3.75, 2.1, .05, .95, "#cfd6dc"); kutu(1.15, .3, 4.18, .28, .22, .02, "#c8202f");
    kutu(5.4, .14, 3.2, 1.2, .46, .62, "#c9963f"); kutu(5.4, .56, 3.2, 1.1, .05, .52, "#7a5526"); for (const a of [-.5, .5]) for (const b of [-.24, .24]) kure(5.4 + a, .07, 3.2 + b, .07, "#26323e"); for (let i = 0; i < 4; i++) kutu(5.0 + i * .25, .5, 3.2, .1, .35, .4, "#e0b98a");
    kirmiziRaf(6.45, 4.35, 1.9, 2); kirmiziRaf(8.45, .5, 1.9, 3); kutu(8.6, 0, 3.2, 1.3, .14, 1.9, "#8a5a32"); for (let i = 0; i < 8; i++) kutu(8.6 + (i % 2) * .03, .14 + i * .07, 3.2, 1.25, .062, 1.85, ["#e0b98a", "#d8c3a0", "#f1ece0"][i % 3]);
}
const DH = 2.7;
function sabit() {
  kutu(15, -.6, 0, 240, .3, 240, "#999c9b"); kutu(16, -.34, 7.5, 50, .27, 34, "#666d73"); 
  const agac = (x, z, k) => { sil(x, -.3, z, .14 * k, 1.1 * k, "#7a5a3c", 0, .1 * k, 8); kure(x, 1.5 * k, z, .95 * k, "#5d7f55", 0, 12, 8); kure(x + .5 * k, 1.15 * k, z + .3 * k, .62 * k, "#6a8c60", 0, 12, 8); }; agac(20.5, -1.2, .55); for (let i = 0; i < 27; i++) bina(-8 + i * 1.95, -3.9, 2.8, 1.6 + rs() * 1.6, 2.6, ["#e3d3bb", "#c9cdd0", "#d9b79a", "#e9e2d2", "#c98f72"][(rs() * 5) | 0]); parmaklik(-6, 42, -2.2);
  // demir parmaklık, güvenlik kulübesi
  it(); git(35.3, 0, 17); donY(PI); kutu(15, -.3, -3.5, 200, .245, 2.3, "#5a6167"); for (let i = -30; i < 50; i++) kutu(i * 1.8, -.05, -3.5, .8, .008, .07, "#e9edf0");
  it(); git(28.6, 0, -1.8); donY(PI); yazi("GÜVENLİK", -.7, .3, .69, 1.4, .34, "#8a6a2f"); cek();
  parmaklik(-6, 25.1, -2.05); parmaklik(32, 42, -2.05); kutu(28.6, -.07, -1.8, 2.5, .13, 1.9, "#b9bcb9"); kutu(28.6, .06, -1.8, 1.9, .8, 1.35, "#f1efe8"); kutu(28.6, .86, -1.8, 1.84, .72, 1.3, "#1b232c"); for (const x of [27.67, 28.6, 29.53]) kutu(x, .86, -1.12, .05, .72, .04, "#d8d3c6"); kutu(28.6, 1.58, -1.8, 2.5, .13, 1.9, "#dcc79c"); kutu(28.5, 1.71, -1.8, .9, .32, .7, "#d8b98a"); yazi("GÜVENLİK", 27.9, .3, -1.11, 1.4, .34, "#8a6a2f");
  for (const x of [26, 27, 30.4, 31.3]) kutu(x, -.065, -.2, .5, .008, .1, "#e9edf0"); minibus(19.6, -3.3); minibus(23.4, -3.3);
  // viyadük
  it(); git(0, 0, -1.6);
  kutu(15, 3.05, -6, 150, .5, 3, "#d9cdb2"); kutu(15, 3.55, -6, 150, .06, 2.9, "#5a6167"); for (const z of [-4.55, -7.45]) { kutu(15, 3.55, z, 150, .22, .1, "#e6dcc4"); for (let i = -28; i < 44; i++) kutu(i * 1.6, 3.77, z, .04, .28, .04, "#8d99a5"); kutu(15, 4.02, z, 120, .04, .04, "#8d99a5"); } for (let i = -20; i < 36; i++) kutu(i * 2.4, 3.61, -6, 1, .008, .07, "#eef2f5");
  for (let i = -6; i < 11; i++) { const x = 4.5 + i * 6.4; kutu(x, -.3, -6, .75, 3.4, 1.5, "#cfc0a0"); kutu(x, 2.75, -6, 1.1, .32, 2.6, "#c7b897"); } for (let i = -4; i < 9; i++) { sil(7.5 + i * 7, 3.6, -7.35, .04, 1.9, "#8d99a5", 0, .03, 6); kutu(7.5 + i * 7, 5.48, -7.1, .08, .05, .6, "#c6d0d9"); }
  // şehir: çıkışın karşısı alçak, kalanı apartman
  const R = ["#e3d3bb", "#d9b79a", "#c9cdd0", "#e9e2d2", "#c98f72", "#b9c6cf", "#dccaa6"]; for (let i = 0; i < 46; i++) { const x = -26 + i * 1.98, on = x > 20 && x < 42; bina(x, -11 - rs(), 2.6 + rs() * .6, on ? 1.5 + rs() * 1.3 : 3.6 + rs() * 3.2, 2.6, R[(rs() * 7) | 0], 2); bina(x + .9, -13.6 - rs(), 2.8, on ? 2.2 + rs() * 1.4 : 4.5 + rs() * 4.5, 2.8, R[(rs() * 7) | 0], 2); }
  for (const [x, w, h, c] of [[-10, 34, 5, "#8f9a78"], [24, 38, 4.2, "#a3a07a"], [58, 40, 6, "#8b9673"]]) { it(); git(x, -1, -52); carp([w / 2, 0, 0, 0, 0, h, 0, 0, 0, 0, 8, 0]); kure(0, 0, 0, 1, c, .25, 28, 14); cek(); }
  cek(); cek();
  for (let i = 0; i < 10; i++) { bina(-7 - rs() * .5, -1.6 + i * 2.05, 3.2, 2.6 + rs() * 2.4, 2.8, R[(rs() * 7) | 0], 1); bina(38.6 + rs() * .5, -1.6 + i * 2.05, 3.2, 2.6 + rs() * 2.4, 2.8, R[(rs() * 7) | 0], -1); }
  // avlu çizgileri, otopark
  for (let i = 0; i < 6; i++) kutu(20.9 + i * 1.7, -.07, 6.75, .95, .008, .11, "#f2b51d"); for (let i = 0; i < 5; i++) kutu(.1 + i * 4.3, -.07, 14.75, .08, .008, 1.7, "#e9edf0"); for (let i = 0; i < 3; i++) kutu(29 + i * .5, -.07, 4.6, .3, .008, 1.5, "#f2b51d"); for (let i = 0; i < 9; i++) kutu(.5 + i * 2.3, -.07, 15.75, 1.1, .008, .07, "#e9edf0");
  kutu(9.6, -.1, 6.8, 19.2, .1, 13.6, "#a4b1b8"); kutu(24.4, -.1, 2.5, 5, .1, 5, "#a4b1b8"); kutu(-2.5, -.1, 2.5, 4.8, .1, 5, "#a4b1b8"); zemin(14.6, 8.2, 4.6, 5.4, "#c9b79c", "#bfac90", 1);
  // koridorun çift sarı yol çizgisi ve yeşil oklar
  const sari = (x, z, w, d) => kutu(x, 0, z, w, .006, d, "#f2b51d"); sari(9.6, 7.2, 19, .085); sari(9.6, 6.3, 19, .085);
  const ok = (x, z, a) => { it(); git(x, .004, z); donY(a); kutu(0, 0, 0, .34, .005, .09, "#2f9d63"); for (const q of [-.7, .7]) { it(); git(.17, 0, 0); donY(q); kutu(-.09, 0, 0, .2, .005, .07, "#2f9d63"); cek(); } cek(); }; for (const x of [2, 5.5, 12.5, 16]) ok(x, 6.75, 0);
  // dış duvarlar: üstü krem, altı koyu gri; kırmızı borular
  for (const [x, z, w, d] of [[9.6, -.12, 19.44, .24], [-.12, 6.8, .24, 13.84], [19.2, 2.5, .2, 5], [21.8, 2.4, .2, 5.04], [27, 2.4, .2, 5.04], [24.4, -.12, 5.4, .24], [19.2, 10.9, .2, 5.4], [-2.6, -.12, 4.8, .24], [-4.9, 2.4, .2, 5.04]]) { kutu(x, 0, z, w, .95, d, "#6d757c"); kutu(x, .95, z, w, DH - .95, d, "#f0e8d6"); kutu(x, DH, z, w + .06, .07, d + .06, "#fbf8f0"); }
  yatik(9.6, 2.45, .1, .05, 19.2, "#b8323a"); yatik(9.6, 2.28, .08, .035, 19.2, "#8d99a5"); for (const x of [5, 14.6]) yatik(x, 2.3, .6, .05, 1.1, "#b8323a", "z");
  const bol = (x, z, w, d) => { kutu(x, 0, z, w, .5, d, "#737c84"); kutu(x, .5, z, w, .42, d, "#f0e8d6"); kutu(x, .92, z, w + .04, .05, d + .04, "#2b384b"); };
  for (const x of [5, 14.6]) bol(x, 2.5, .12, 4.9); for (const x of [4.6, 10, 14.6]) bol(x, 10.9, .12, 5.3);
  const on = (x0, x1, z, k) => { bol((x0 + k - .68) / 2, z, k - .68 - x0, .12); bol((k + .68 + x1) / 2, z, x1 - k - .68, .12); kapi(k, z); };
  on(-4.8, -.24, 5, -1.3); on(0, 5, 5, 3.9); on(14.6, 19.2, 5, 17.05); bol(6.1, 5, 2.2, .12); bol(12.5, 5, 4.2, .12); on(0, 4.6, 8.2, 3); on(4.6, 10, 8.2, 9.3); on(10, 14.6, 8.2, 13.6); on(14.6, 19.2, 8.2, 18.4);
  bol(2.3, 13.6, 4.6, .12); bol(7.3, 13.6, 5.4, .12); bol(12.3, 13.6, 4.6, .12);
  it(); git(14.6, 0, 0); kutu(2.3, 0, 13.6, 4.6, .3, .1, "#eef2f4"); kutu(2.3, .3, 13.6, 4.5, .6, .03, "#bfe0ea", .35); for (let i = 0; i < 5; i++) kutu(.05 + i * 1.125, 0, 13.6, .08, .97, .12, "#26323e"); kutu(2.3, .92, 13.6, 4.6, .07, .12, "#26323e"); cek(); // ofisin camı
  // koridorun avluya açılan büyük kapısı
  for (const z of [5.1, 8.1]) kutu(19.2, 0, z, .24, 2.7, .2, "#4a5661"); kutu(19.2, 2.35, 6.6, .3, .42, 3.1, "#c6d0d9"); kutu(20, 2.35, 6.6, 1.5, .1, 3.2, "#39424b"); kutu(20, 2.3, 8.2, 1.5, .4, .06, "#1d4fa3"); yazi("GİRİŞ", 19.35, 2.34, 8.24, 1.3, .32, "#ffffff"); for (const z of [5.5, 7.7]) { sil(19.8, 0, z, .06, .8, "#f2b51d"); }
  // demirhane kapısı
  bol(22.6, 5, 1.4, .12); bol(26.2, 5, 1.4, .12); for (const x of [23.45, 25.35]) { sil(x, 0, 4.85, .05, .7, "#f2b51d"); sil(x, 0, 5.35, .05, .7, "#f2b51d"); yatik(x, .7, 5.1, .05, .55, "#f2b51d", "z"); }
  // KORİDORUN İÇİ
  const palet = (x, z, w = 1, d = .6) => kutu(x, 0, z, w, .12, d, "#4a535c");
  palet(1.1, 5.45, 1.3); for (let i = 0; i < 4; i++) { const c = ["#b9743a", "#c6d0d9", "#b9743a", "#b9743a"][i]; sil(.65 + i * .3, .12, 5.45, .13, .3, c, 0, .1, 12); kure(.65 + i * .3, .45, 5.45, .07, c); } kutu(2.5, 0, 5.3, .5, .95, .25, "#2f6fb5"); // semaverler, su panosu
  palet(5.75, 5.5, 1.4); it(); git(0, .12, 0); camasir(5.45, 5.45); camasir(6.12, 5.45); cek();
  for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) kutu(11.15 + i * .62, k * .5, 5.45, .6, .48, .6, "#c08a55"); yatik(12.1, .42, 5.5, .2, .7, "#eef2f5"); kutu(12.1, .62, 5.5, .34, .26, .28, "#c6d0d9"); // koliler, kompresör
  kirmiziRaf(13.5, 5.42, 1.9, 2);
  for (let i = 0; i < 4; i++) { masaAyagi(.7 + i * .55, 7.75, "#f6f6f2"); } kutu(1.5, .78, 7.75, 2.2, .05, .62, "#ece5d6");
  kutu(5.3, 0, 7.75, 1.0, .75, .6, "#c79a68"); kutu(5.3, .75, 7.75, .7, .32, .5, "#d9b384"); kutu(6.2, 0, 7.8, .45, .5, .45, "#2f74b8");
  for (let i = 0; i < 5; i++) sandalye(10.5 + i * .5, 7.72, .35, "#f6f6f2"); for (let i = 0; i < 3; i++) masaAyagi(15.5 + i * .42, 7.75, i ? "#8f4f26" : "#f6f6f2");
  // giriş holü: dış mekân ısıtıcıları
  for (let i = 0; i < 3; i++) { const x = 7 + i * .62; sil(x, 0, 7.75, .17, .55, "#aeb8c0", 0, .15, 12); sil(x, .55, 7.75, .03, 1.15, "#c6d0d9", 0, .03, 8); sil(x, 1.68, 7.75, .3, .12, "#dfe6ec", 0, .06, 14); }
  // AVLU
  tir(26, 8.2, "LOJİSTİK DESTEK MERKEZİ", "İSTANBUL", 0); tir(26, 12.4, "LOJİSTİK DESTEK MERKEZİ", "İSTANBUL", 0); tir(26, 16.6, "ACİL DURUM TIRI", "AFAD", 1);
  kutu(34.1, -.07, 1.3, 4.4, 2.1, 2.2, "#39424b"); kutu(34.1, 2.03, 1.35, 4.7, .1, 2.5, "#566069"); kutu(34.1, 1.45, 2.43, 4.2, .42, .05, "#f0f2f4"); yazi("ATIK DEPOLAMA ALANI", 32.1, 1.48, 2.47, 4, .36, "#26323e"); for (const x of [33, 34.6]) { kutu(x, .12, 3.2, 1.3, .8, .8, "#2f6b45"); kutu(x, .92, 3.2, 1.36, .08, .86, "#3b8257"); for (const a of [-.5, .5]) kure(x + a, .07, 3.55, .08, "#15191e"); }
  araba(34.3, 9.5, "#a9afb2", PI / 2); araba(2.2, 14.75, "#c6ccd0"); araba(6.5, 14.75, "#f4f6f8"); araba(10.8, 14.75, "#8f1f28");
  const oda = (i, f) => { it(); git(AT[i].x, 0, AT[i].z); f(); cek(); };
  oda(0, () => { // elektrikhane
    kirmiziRaf(1.25, .45, 2.1, 3); dolap(3.7, .4, 2.3, .9, .65, "#e6dcc4", 5); kutu(3.7, .9, .4, 2.36, .05, .7, "#cfc3a6");
    kutu(3.7, 1.15, .03, 2.3, .95, .05, "#e6dcc4"); for (let i = 0; i < 11; i++) { const X = 2.72 + i * .2; kutu(X, 1.5 - (i % 3) * .06, .08, .035, .3 + (i % 3) * .06, .03, i % 2 ? "#4c5864" : "#8d99a5"); kutu(X, 1.3, .08, .05, .18, .04, ["#c8202f", "#2f74b8", "#1c2732"][i % 3]); }
    kutu(3.7, 2.1, .16, 2.3, .04, .3, "#e6dcc4"); for (let i = 0; i < 5; i++) { kure(2.9 + i * .4, 2.16, .18, .13, "#ffc83d"); sil(2.9 + i * .4, 2.14, .2, .16, .02, "#ffc83d"); }
    kutu(3.2, .95, .45, .5, .2, .35, "#3b4652"); kutu(4.3, .95, .4, .42, .3, .3, "#c6d0d9");
    masa(1.5, 2.9, 2.3, .95, "#eceff1"); kutu(1.15, .85, 2.92, .95, .06, .62, "#1c2732"); kutu(1.15, .91, 2.92, .8, .02, .5, "#2c8a57"); for (let i = 0; i < 6; i++) kutu(.85 + (i % 3) * .3, .93, 2.78 + (i > 2 ? .26 : 0), .12, .05, .1, ["#1c2732", "#ffb84d", "#cfd6dc"][i % 3]); kutu(2.25, .85, 2.8, .4, .3, .3, "#e7d7c0"); kutu(2.2, .92, 2.955, .24, .16, .01, "#123a61");
    masa(3.9, 2.7, 1.3, .8, "#eceff1"); kutu(3.8, .85, 2.7, .75, .42, .5, "#f4f7f9"); kutu(3.72, .91, 2.96, .46, .3, .01, "#26323e"); kutu(4.08, .91, 2.96, .12, .3, .01, "#a9b5c0");
    camasir(.55, 4.3); camasir(1.3, 4.3); kutu(2.1, .0, 4.4, .6, .12, .6, "#4a535c"); kutu(2.1, .12, 4.4, .5, .36, .46, "#c6d0d9");
  });
  oda(1, marangozEsya);
  oda(2, () => { // döşemehane
    for (const x of [.25, 1.75]) kutu(x, 0, .42, .07, 1.9, .5, "#8d99a5"); ["#3a3f47", "#4b515a", "#8d99a5", "#c6c9cc", "#2a2f36", "#f4f1ea"].forEach((c, i) => yatik(1.0, .4 + (i >> 1) * .6, .3 + (i % 2) * .3, .16, 1.75, c));
    dolap(3.3, .45, 2.7, .84, .75, "#8a2f22", 4); kutu(3.3, .84, .45, 2.8, .05, .8, "#6f2419"); ["#f4f1ea", "#7a2c3a", "#2a2f36", "#c9b28a", "#f4f1ea"].forEach((c, i) => yatik(3.3, 1.02 + (i > 2 ? .24 : 0), .2 + (i % 3) * .24, .12, 1.5, c)); kutu(4.3, .89, .5, .4, .2, .3, "#1c2732");
    it(); git(5.05, 0, 2.3); donY(-PI / 2); dolap(0, 0, 2.6, 1.75, .6, "#cf6a22", 4, 1, "#3b4652"); cek();
    masa(1.5, 2.3, 1.9, .9, "#f1ece0"); for (let i = 0; i < 5; i++) kutu(1.0, .85 + i * .08, 2.3, .62, .07, .6, i < 2 ? "#e6dc6c" : "#c3a077"); for (let i = 0; i < 7; i++) kutu(1.95, .85 + i * .075, 2.3, .62, .065, .62, "#b99468");
    const k = (x, z, c, c2) => { kutu(x, .12, z, .85, .3, .8, c); kutu(x, .42, z + .05, .58, .12, .62, c2); kutu(x, .3, z - .36, .85, .72, .18, c); for (const a of [-.4, .4]) kutu(x + a, .2, z, .16, .46, .8, c); for (const a of [-.34, .34]) for (const b of [-.3, .3]) kutu(x + a, 0, z + b, .06, .12, .06, "#5a3b28"); }; k(3.6, 2.6, "#efece4", "#fbf9f4"); k(3.1, 4.25, "#9b3f2c", "#b5533c"); k(4.2, 4.25, "#9b3f2c", "#b5533c");
  });
  oda(7, () => { // ofis
    dolap(1.0, .35, 1.7, 1.75, .45, "#8a2f22", 4); dolap(2.5, .3, 1.15, .9, .4, "#8a2f22", 2); for (let i = 0; i < 7; i++) kutu(2.15 + i * .1, .9, .3, .07, .22 + (i % 3) * .04, .18, ["#c8202f", "#f4f1ea", "#26395a", "#c8202f", "#e6dcc4", "#46a862", "#26395a"][i]);
    const masasi = x => { kutu(x, .7, 2.0, 1.6, .06, .8, "#9b3a28"); kutu(x, .1, 2.3, 1.45, .6, .04, "#8a2f22"); for (const a of [-.74, .74]) kutu(x + a, 0, 2, .05, .7, .7, "#aeb8c0"); kutu(x + .5, .76, 2.05, .05, .16, .05, "#15191e"); it(); git(x + .5, .88, 2.05); donY(-.45); kutu(0, 0, 0, .5, .32, .04, "#15191e"); kutu(0, .02, -.03, .46, .28, .01, "#58a6e8", .7); cek(); kutu(x - .05, .76, 1.9, .42, .02, .15, "#26323e"); kutu(x - .55, .76, 2.0, .3, .08, .36, "#f4f6f8"); kutu(x, .44, 1.2, .5, .07, .48, "#1d2126"); kutu(x, .5, .98, .5, .62, .07, "#1d2126"); sil(x, 0, 1.2, .05, .44, "#5b6672"); };
    masasi(1.15); masasi(3.3); kutu(4.3, 0, 3.25, .5, .55, .5, "#e9e4d8"); kutu(4.3, .55, 3.25, .46, .3, .44, "#2a2f36");
    sil(4.25, 0, .4, .13, .3, "#c2477f", 0, .16); for (let i = 0; i < 5; i++) { kutu(4.25, .3, .4, .02, .85, .02, "#4f8f58"); kure(4.2 + (i % 2) * .1, .72 + i * .11, .42, .07, "#f2cf3a", 0, 8, 5); }
    sil(1.9, 0, 4.15, .3, .04, "#26323e"); sil(1.9, 0, 4.15, .05, .7, "#26323e"); sil(1.9, .7, 4.15, .55, .05, "#2a2f36", 0, .55, 24); sil(1.9, .75, 4.15, .12, .06, "#8a5230");
    for (const [x, z, a] of [[1.0, 4.2, PI / 2], [2.8, 4.2, -PI / 2], [1.9, 3.3, 0]]) { it(); git(x, 0, z); donY(a); kutu(0, .15, 0, .56, .28, .52, "#a5402c"); kutu(0, .15, -.27, .56, .72, .1, "#9b3823"); for (const q of [-.28, .28]) kutu(q, .15, 0, .09, .46, .52, "#9b3823"); cek(); }
  });
  oda(3, () => { // cilahane
    kutu(4.47, 0, 2.9, .06, 2.4, 3.2, "#cfd6db"); for (let i = 0; i < 4; i++) kutu(4.43, .55 + i * .5, 2.9, .02, .03, 3.2, "#9aa5b0"); for (let i = 0; i < 3; i++) kutu(4.43, 1.68, 1.9 + i, .02, .22, .55, "#e9f6fb", .7); // garaj kapısı
    dolap(.8, .45, 1.1, 1.0, .5, "#b98f5d", 2); for (let i = 0; i < 5; i++) { const c = ["#f4f1ea", "#7a4a2a", "#c9b28a", "#3b4652", "#a2692b"][i]; sil(.4 + i * .22, 1.0, .45, .09, .2, "#c6d0d9", 0, .09, 10); sil(.4 + i * .22, 1.2, .45, .08, .01, c, 0, .08, 10); }
    for (let i = 0; i < 5; i++) masaAyagi(3.0 + (i % 3) * .42, .55 + (i > 2 ? .5 : 0), i < 3 ? "#f6f6f2" : "#8f4f26"); for (let i = 0; i < 2; i++) masaAyagi(3.1 + i * .42, .55, "#f6f6f2", .78);
    for (let i = 0; i < 3; i++) sandalye(.55 + i * .55, 4.2, .25, "#8a5230"); sandalye(.75, 3.3, .5, "#8a5230"); sandalye(3.9, 3.9, -.4, "#f6f6f2"); sandalye(3.3, 4.3, -.2, "#f6f6f2");
    masa(3.5, 2.0, 1.5, .75, "#dfe3e5"); kutu(3.3, .85, 2.0, .9, .05, .5, "#8f4f26"); sil(1.9, 0, 2.55, .42, .28, "#5b6672", 0, .42, 20);
    yatik(.55, .42, 2.0, .2, .7, "#26323e"); kutu(.5, .62, 2.0, .3, .22, .24, "#c8202f"); for (const a of [-.22, .22]) yatik(.55 + a, .1, 2.15, .1, .06, "#111");
  });
  oda(4, () => { // demirhane
    for (const z of [.6, 2.9]) for (let k = 0; k < 4; k++) kutu(4.65, .3 + k * .42, z, .6, .06, .07, "#5b6672"); for (const z of [.6, 2.9]) kutu(4.9, 0, z, .08, 1.8, .1, "#5b6672"); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) yatik(4.45 + i * .12, .4 + k * .42, 1.75, .045, 2.8, [["#8d99a5", "#a9b5c0"], ["#a3553a", "#8a4630"], ["#8d99a5", "#c6d0d9"], ["#5b6672", "#a9b5c0"]][k][i % 2], "z");
    masa(1.9, 2.5, 1.9, 1.0, "#f4f6f7"); for (const a of [-.85, .85]) for (const b of [-.4, .4]) kure(1.9 + a, .06, 2.5 + b, .08, "#c8202f"); kutu(1.9, .85, 2.5, 1.1, .08, .1, "#4c5864"); kutu(1.9, .85, 2.5, .1, .5, .1, "#4c5864");
    kutu(.7, 0, 1.0, .7, .7, .6, "#2f8fd0"); yatik(.75, 1.02, 1.05, .33, .12, "#2f8fd0", "z"); kutu(.75, .7, 1.05, .8, .06, .6, "#8d99a5"); // mavi kesme makinesi
    kutu(.75, .12, 3.6, 1.1, .5, .75, "#b08a58"); for (let i = 0; i < 5; i++) yatik(.75, .66, 3.35 + i * .12, .04, 1.0, i % 2 ? "#8d99a5" : "#a3553a"); for (const a of [-.45, .45]) for (const b of [-.3, .3]) kure(.75 + a, .06, 3.6 + b, .07, "#c8202f");
    masa(3.5, 3.5, 1.1, .8, "#2f8fd0"); kutu(3.5, .85, 3.5, .3, .18, .25, "#4c5864"); tup(3.95, .45, "#2456a6"); tup(3.6, .45, "#2456a6");
  });
  oda(5, () => { // terzihane (videoda yok)
    for (const x of [1.1, 3.2]) { masa(x, 3.0, 1.4, .8, "#e7d7c0", .74); kutu(x + .25, .74, 3.0, .16, .36, .18, "#f4f7f9"); kutu(x, 1.04, 3.0, .64, .12, .18, "#f4f7f9"); kutu(x - .28, .86, 3.0, .08, .2, .12, "#f4f7f9"); kutu(x - .3, .745, 3.08, .65, .03, .5, x < 2 ? "#fff" : "#c0473c"); sil(x, 0, 2.2, .2, .44, "#3b4652"); }
    for (const x of [.25, 2.6]) kutu(x, 0, .55, .05, 1.5, .05, "#7d8c9a"); yatik(1.42, 1.5, .55, .03, 2.4, "#7d8c9a"); for (let i = 0; i < 9; i++) kutu(.45 + i * .24, .6, .55, .12, .87, .42, ["#fff", "#c0473c", "#1c2732", "#2f74b8"][i % 4]);
    sil(4.0, 0, 1.55, .2, .05, "#5b6672"); sil(4.0, 0, 1.55, .03, .8, "#5b6672"); sil(4.0, .8, 1.55, .19, .33, "#fff", 0, .15); sil(4.0, 1.13, 1.55, .15, .33, "#fff", 0, .22); kure(4.0, 1.52, 1.55, .08, "#e7d7c0");
  });
  oda(12, () => { // çamaşırhane (videoda yok; yeri Fatih'in isteğiyle solda)
    for (let i = 0; i < 3; i++) { const x = .65 + i * 1.02; kutu(x, 0, .55, .94, 1.3, .85, i < 2 ? "#eef2f5" : "#c9d2da"); kutu(x, 1.08, .985, .9, .17, .02, "#2f74b8"); kutu(x + .28, 1.13, 1.0, .2, .07, .01, "#5bf0a5", .8); yatik(x, .58, .98, .36, .06, "#8d99a5", "z"); yatik(x, .58, 1.0, .29, .06, "#1c2732", "z"); }
    kutu(3.95, .1, .5, 1.05, .05, .6, "#dfe6ec"); for (let k = 0; k < 3; k++) { kutu(3.95, .62 + k * .5, .5, 1.05, .05, .6, "#dfe6ec"); } for (const a of [-.52, .52]) for (const b of [-.27, .27]) kutu(3.95 + a, 0, .5 + b, .05, 1.75, .05, "#7d8c9a");
    for (let k = 0; k < 4; k++) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) kutu(3.7 + i * .5, [.15, .67, 1.17, 1.67][k] + j * .1, .5, .42, .09, .46, ["#ffffff", "#9cc4e8", "#f4f1ea", "#c0473c"][(k + i + (j > 1)) % 4]);   // katlı örtüler
    masa(3.25, 2.95, 1.75, .85, "#eceff1"); for (let j = 0; j < 4; j++) kutu(2.7, .85 + j * .08, 2.95, .5, .07, .55, j % 2 ? "#9cc4e8" : "#ffffff"); for (let j = 0; j < 2; j++) kutu(3.85, .85 + j * .08, 2.95, .45, .07, .5, "#c0473c");
    kutu(1.15, .8, 3.05, 1.5, .07, .5, "#9cc4e8"); kutu(1.3, .87, 3.05, .8, .015, .5, "#ffffff"); for (const a of [-.45, .45]) { it(); git(1.15 + a, 0, 3.05); donZ(a > 0 ? .25 : -.25); kutu(0, 0, 0, .05, .82, .05, "#7d8c9a"); cek(); }   // ütü masası
    kutu(.6, .16, 4.3, .95, .5, .6, "#2f74b8"); kutu(.6, .6, 4.3, .85, .1, .5, "#f4f7f9"); kure(.45, .7, 4.3, .2, "#ffffff"); kure(.78, .68, 4.25, .17, "#dfe9f2"); for (const a of [-.38, .38]) for (const b of [-.22, .22]) kure(.6 + a, .07, 4.3 + b, .07, "#26323e");   // çamaşır arabası
    for (let i = 0; i < 2; i++) { sil(1.55 + i * .42, 0, 4.5, .17, .42, i ? "#f4f7f9" : "#2456a6", 0, .17, 14); sil(1.55 + i * .42, .42, 4.5, .08, .06, "#1c2732", 0, .08, 10); }   // deterjan bidonları
  });
  oda(6, () => { // ofis depo: baştan başa numaralı krem dolaplar
    const K = "#e3d6b4"; dolap(1.1, .4, 2.0, 1.5, .5, K, 5, 3); it(); git(.3, 0, 2.95); donY(PI / 2); dolap(0, 0, 3.9, 1.5, .5, K, 9, 3); cek(); it(); git(1.95, 0, 3.55); donY(PI / 2); dolap(0, 0, 2.2, 1.5, .45, K, 5, 3); cek();
    masa(3.05, 3.1, 1.1, .7, "#8a2f22", .74); kutu(3.1, .76, 2.95, .06, .14, .06, "#26323e"); kutu(3.1, .88, 2.95, .52, .32, .04, "#1c2732"); kutu(3.1, .9, 2.975, .47, .27, .01, "#2f8fd0", .8); kutu(3.05, 0, 4.2, .42, .45, .42, "#2456a6"); kutu(3.05, .45, 4.4, .42, .45, .06, "#2456a6");
  });
}

/* ---------- hareketli sahne ---------- */
let zaman = 0; const isik = [0, 0, 0, 0];
const LC = "#26395a", SC = ["#2c2320", "#4a3324", "#6b6b6b", "#1d1a18"], a = (x, z, yon, is, g, f, e = {}) => isci(x, z, yon, { is, g, f, sac: SC[(f * 3 | 0) % 4], hiz: 3, pn: "#2f3b4a", ...e });
function marangozCalis() {
  const t = zaman;
  const u = (t * .22) % 1, ix = u < .75 ? u / .75 : 1 - (u - .75) / .25; kutu(1.1 + ix * .8, .84, 3.75, 1.5, .05, .4, "#e9c08c"); it(); git(1.75, .86, 3.75); donZ(t * 14); for (let i = 0; i < 6; i++) { it(); donZ(i * PI / 6); kutu(0, -.24, 0, .08, .48, .025, "#dfe6ec"); cek(); } cek(); parca(24, 1.8, .95, 3.75, 1.4, .8, 1.5, .4, 1.6, 5, "#e9c08c", .05, .1);
  a(.3 + ix * .1, 3.75, PI / 2, "it", LC, 1); a(1.5, 1.45, 0, "cekic", LC, 2.3, { hiz: 4 }); a(3.95, 2.75, PI, "el", "#3f6fa8", 5.5); a(6.3, 2.75, PI, "it", LC, 9); parca(10, 6.42, .95, 1.95, 1.2, 0, .3, .6, .7, 3, "#e9c08c", .04, .1);
}
function hareketli() {
  const t = zaman;
  it(); od(0); // elektrikhane
  a(1.2, 2.25, 0, "el", "#b8242f", 3.1, { egil: .2 }); kure(1.2, .98, 2.9, .025 + .015 * Math.abs(sin(t * 9)), "#ffd36a", 1, 6); parca(9, 1.2, 1, 2.9, .5, .1, 1.1, 0, .25, 0, "#eef3f7", .06, .4); for (let i = 0; i < 9; i++) kutu(2.11 + i * .022, .99 + sin(t * 6 + i * .8) * .045, 2.965, .02, .02, .008, "#5bf0a5", 1);
  a(3.85, 2.05, 0, "el", LC, 7, { hiz: 4 }); a(3.5, 1.15, PI, "el", LC, 4.6); a(1.3, 3.65, 0, "el", LC, 8.2); cek();
  it(); git(5, 0, 0); od(1); marangozCalis(); cek();
  it(); git(4.6, 0, 8.2); od(2); // döşemehane
  a(3.6, 1.85, 0, "cekic", LC, 2, { egil: .22 }); a(3.1, 1.3, PI, "el", "#b8242f", 7.8); a(1.5, 1.55, 0, "el", LC, 10); cek();
  it(); git(14.6, 0, 0); od(3); // cilahane: dönen tablada sandalye boyanır
  const b = (t * .1) % 1; sandalye(1.9, 2.55, t * .5, b < .5 ? "#a2643a" : "#f6f6f2", .28); a(3.0, 2.95, -PI / 2 - .35, "sprey", "#f4f7f9", 2, { pn: "#f4f7f9" }); parca(26, 2.5, 1.15, 2.75, 1.6, -.9, .1, -.2, .9, .4, "#f6f6f2", .045, .3);
  const ci = sin(t * 2.2) * .3; kutu(3.35 + ci, .9, 2.0, .18, .06, .12, "#ffe08a"); a(3.4 + ci * .5, 1.35, 0, "el", LC, 5); a(.75, 2.75, .4, "el", LC, 6.4); cek();
  it(); git(21.9, 0, 0); od(4); // demirhane
  const ark = dolu && (t % 5) < 3.4 ? .55 + .45 * Math.abs(sin(t * 47) * sin(t * 31)) : 0; isik[0] = 23.8; isik[1] = 1.25; isik[2] = 2.55; isik[3] = ark;
  isci(1.9, 1.75, 0, { is: "kaynak", g: LC, sac: SC[0], f: 5, maske: ark > 0, onluk: "#8a5a32" }); if (ark) { kure(1.9, 1.02, 2.57, .07 + ark * .05, "#eafaff", 1); parca(22, 1.9, 1, 2.6, 1.9, 0, 1.7, .9, 3, 6, "#ffd36a", .045, 1); }
  a(3.5, 2.85, 0, "el", LC, 6.2, { hiz: 9 }); parca(26, 3.5, 1.08, 3.5, 2.1, -2.2, 1.3, .8, 1.5, 5, "#ffb03a", .04, 1); a(1.35, 1.1, -PI / 2, "el", LC, 3.3); cek();
  it(); git(10, 0, 8.2); od(5); // terzihane
  for (const [x, f] of [[1.1, 1], [3.2, 4]]) { isci(x, 2.25, 0, { is: "otur", g: "#c2477f", sac: f > 1 ? "#2c2320" : "#6b4630", topuz: 1, f, egil: .12 }); kutu(x - .28, .8 + Math.abs(sin(t * 17 + f)) * .05, 3.06, .025, .14, .025, "#5b6672"); } isci(3.4, 1.55, PI / 2, { is: "el", g: "#c2477f", sac: "#8a5a32", topuz: 1, f: 6, hiz: 2 }); cek();
  it(); git(-4.8, 0, 0); od(12); // çamaşırhane: dönen kazan, ütü, katlama
  for (let i = 0; i < 3; i++) { it(); git(.65 + i * 1.02, .58, 1.03); donZ(dolu ? t * (3 + i * .6) : i); for (let j = 0; j < 3; j++) { it(); donZ(j * 2.1); kutu(.12, -.07, 0, .15, .13, .02, ["#ffffff", "#9cc4e8", "#c0473c"][(i + j) % 3]); cek(); } cek(); }
  const ut = sin(t * 1.8) * .3; kutu(1.3 + ut, .885, 3.08, .26, .09, .15, "#c0473c"); kutu(1.3 + ut, .975, 3.08, .17, .05, .05, "#1c2732"); parca(8, 1.3 + ut, 1, 3.05, .7, 0, 1, 0, .3, 0, "#f4f9fc", .07, .5);
  a(1.25 + ut * .4, 2.4, 0, "it", "#3f6fa8", 3.2, { egil: .18 }); a(3.2, 2.25, 0, "el", LC, 6.7, { egil: .15 }); a(1.7, 1.65, PI, "el", "#3f6fa8", 9.4, { egil: .2 }); a(1.35, 4.15, -PI / 2, "it", LC, 1.5); cek();
  od(6); isci(1.15, 10.1, PI, { is: "el", g: LC, sac: SC[1], f: 12, hiz: 2 }); // ofis depo
  od(7); isci(15.75, 9.4, 0, { is: "otur", g: "#eef2f5", pn: "#26323e", sac: SC[2], f: 2, egil: .08 }); isci(17.9, 9.4, 0, { is: "otur", g: "#6f93b8", pn: "#26323e", sac: SC[0], f: 7, egil: .1 }); isci(15.6, 12.4, PI / 2, { is: "otur", g: LC, pn: "#26323e", sac: SC[1], f: 5, egil: .05 }); isci(18.25, 11.5, PI / 2, { is: "el", g: "#eef2f5", pn: "#26323e", sac: SC[0], f: 9, hiz: 2 }); isci(17.4, 12.4, -PI / 2, { is: "otur", g: "#3f6fa8", pn: "#26323e", sac: SC[3], f: 3, egil: .05 }); // ofis
  od(-1); const gez = (yol, hiz, f, o) => { const boy = yol.slice(1).map((p, i) => Math.hypot(p[0] - yol[i][0], p[1] - yol[i][1])), top_ = boy.reduce((p, c) => p + c); let q = (t * hiz / top_ + f) % 2; const geri = q > 1; if (geri) q = 2 - q; let m = q * top_, i = 0; while (i < boy.length - 1 && m > boy[i]) m -= boy[i++]; const p = yol[i], c = yol[i + 1], k = m / boy[i]; isci(p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k, Math.atan2((c[0] - p[0]) * (geri ? -1 : 1), (c[1] - p[1]) * (geri ? -1 : 1)), { is: "yuru", hiz: 6.5, ...o, yuk: o.yuk && !geri }); };
  gez([[8.9, 3.6], [8.9, 6.55], [21, 6.55], [21.3, 10.5]], .8, .1, { g: LC, sac: SC[0], f: 1, yuk: 1 }); gez([[3.8, 5.7], [3.8, 6.9], [20.7, 6.9], [20.7, 14.6]], .75, .5, { g: "#b8242f", sac: SC[1], f: 4 }); gez([[17.4, 6.9], [11.5, 6.9], [7.5, 6.9]], .7, 1.3, { g: LC, sac: SC[2], f: 2, yuk: 1 });
  a(1.75, 6.05, PI, "el", LC, 3.7); a(14.75, 5.75, -PI / 2, "el", "#3f6fa8", 8.1); // koridorda çalışanlar
  it(); git(35.3, 0, 17); donY(PI);
  ["#c8202f", "#eef2f5", "#2f74b8", "#39424b", "#d8dcdf", "#8f1f28", "#f2b51d"].slice(9).forEach((c, i) => { const X = (t * (2.6 + (i % 2) * .25) + i * 14) % 98 - 34; it(); git(0, 3.61, -1.6); for (const [x, z, yon, b] of [[X, -5.3, 0, i % 3 === 1], [30 - X, -6.7, PI, i % 3 === 2]]) { it(); git(x, 0, z); carp([.78, 0, 0, 0, 0, .78, 0, 0, 0, 0, .78, 0]); b ? minibus(0, 0, yon) : araba(0, 0, c, yon); cek(); } cek(); });
  const ck = t % 44, cu = ck < 22 ? ck : 44 - ck, cg = ck >= 22, yu = (v, d = .9) => Math.max(0, Math.min(1, (cu - v) / d)), cz = cu < 7 ? .6 : cu < 10 ? .6 - (cu - 7) * 1.35 : -3.45, cx = cu < 5 ? 15.6 + cu * 2.2 : 26.6 + Math.max(0, cu - 10) * 3.4; araba(cx, cz, "#eef2f5", (yu(5) - yu(9.6)) * PI / 2 + (cg ? PI : 0)); // çıkan ve dönen araç
  const ac = Math.max(0, Math.min(1, cu - 5.5, 11.5 - cu)) * 1.35; bariyer(25.45, -1.6, 1, ac); bariyer(31.75, -1.6, -1, 0); isci(30.05, -.75, .25, { is: "bak", g: "#26395a", s: "#1d2a44", f: 3, pn: "#1d2a44" }); cek();
  const fq = (t * .07) % 2, fg = fq > 1, fx2 = 21 + (fg ? 2 - fq : fq) * 5.6; forklift(fx2, 5.95, fg ? -PI / 2 : PI / 2, !fg); it(); git(0, .22, 0); isci(fx2 + (fg ? .2 : -.2), 5.95, fg ? -PI / 2 : PI / 2, { is: "otur", g: LC, s: "#ffc83d", f: 5 }); cek();
  a(21.9, 12.4, PI / 2, "el", LC, 6.6); a(31, 9.2, .4, "bak", "#3f6fa8", 9.3); a(31.3, 13, -.5, "bak", LC, 11);
}


/* ---------- sadece marangozhane (marangoz paneli): 16 x 12 salon ---------- */
const MR_YER = [[2.4, 8.1], [6.5, 8.1], [10.6, 8.1], [2.4, 10.7], [6.5, 10.7], [10.6, 10.7]];
function sabitMr() {
  kutu(8, -.6, 0, 240, .3, 240, "#999c9b"); kutu(8, -.34, 6, 44, .27, 30, "#666d73");
  const R = ["#e3d3bb", "#d9b79a", "#c9cdd0", "#e9e2d2", "#c98f72", "#b9c6cf", "#dccaa6"], b = (x, z, h, yan) => bina(x, z, 2.8 + rs() * .5, h + rs() * 2, 2.8, R[(rs() * 7) | 0], yan);
  for (let i = 0; i < 24; i++) b(-15 + i * 1.98, -4.4, 2); for (let i = 0; i < 11; i++) { b(-9.5 - rs() * .5, -2.2 + i * 2.05, 2.6, 1); b(27 + rs() * .5, -2.2 + i * 2.05, 2.6, -1); }
  parmaklik(-7, 24, -2.4); parmaklik(-7, 24, 17.2);
  kutu(8, -.3, 20, 200, .245, 3.4, "#5a6167"); for (let i = -20; i < 30; i++) kutu(i * 1.8, -.05, 20, .8, .008, .07, "#e9edf0");   // öndeki yol
  for (let i = 0; i < 34; i++) { bina(-25 + i * 1.98, 24.5 + rs(), 2.7, 2.6 + rs() * 2, 2.6, R[(rs() * 7) | 0], 2); bina(-24 + i * 1.98, 27 + rs(), 2.8, 3.5 + rs() * 3, 2.8, R[(rs() * 7) | 0], 2); }
  for (let i = 0; i < 5; i++) kutu(.3 + i * 4.3, -.07, 14.2, .08, .008, 1.9, "#e9edf0"); araba(2.4, 14.2, "#c6ccd0"); araba(6.7, 14.2, "#8f1f28"); araba(11, 14.2, "#f4f6f8");
  minibus(19.6, 6.9, PI); for (const z of [5.5, 8.3]) kutu(19.4, -.07, z, 4.4, .008, .09, "#f2b51d");   // yükleme yeri
  // zemin, duvarlar
  kutu(8, -.1, 6, 16, .1, 12, "#a4b1b8");
  for (const [x, z, w, d] of [[8, -.12, 16.48, .24], [-.12, 6, .24, 12.24], [16.12, 2.55, .24, 5.1], [16.12, 10.4, .24, 3.44]]) { kutu(x, 0, z, w, .95, d, "#6d757c"); kutu(x, .95, z, w, DH - .95, d, "#f0e8d6"); kutu(x, DH, z, w + .06, .07, d + .06, "#fbf8f0"); }
  kutu(8, 0, 12.06, 16.2, .5, .12, "#737c84"); kutu(8, .5, 12.06, 16.2, .28, .12, "#f0e8d6"); kutu(8, .78, 12.06, 16.24, .05, .16, "#2b384b");
  kutu(5.2, 2.0, .03, 4.6, .58, .06, "#1F4E78"); yazi("MARANGOZHANE", 3.1, 2.08, .07, 4.2, .42, "#ffffff"); yatik(12, 2.45, .1, .05, 8, "#b8323a"); yatik(12, 2.28, .08, .035, 8, "#8d99a5");
  for (const z of [5.2, 8.6]) kutu(16.12, 0, z, .3, 2.7, .2, "#4a5661"); kutu(16.12, 2.35, 6.9, .34, .42, 3.5, "#c6d0d9");
  for (const z of [5.6, 6.55]) kutu(8, 0, z, 15.8, .006, .085, "#f2b51d");   // yürüyüş yolu
  marangozEsya();
  // CNC: tabla, raylar, kumanda dolabı (köprüsü hareketli)
  kutu(12.9, 0, 2.5, 3.9, .62, 2.1, "#39424b"); kutu(12.9, .62, 2.5, 3.8, .1, 2.0, "#cfd6dc"); for (let i = 0; i < 9; i++) kutu(11.2 + i * .42, .72, 2.5, .05, .012, 1.9, "#7d8c9a"); for (const z of [1.42, 3.58]) kutu(12.9, .62, z, 4, .16, .1, "#1F4E78");
  kutu(12.8, .73, 2.5, 2.9, .07, 1.5, "#e0b98a"); kutu(15.4, 0, 1.0, .55, 1.25, .5, "#eef2f5"); it(); git(15.4, 1.3, 1.1); donX(-.35); kutu(0, 0, 0, .6, .42, .06, "#1c2732"); kutu(0, .04, .035, .52, .34, .01, "#58a6e8", .8); cek();
  // dik duran levhalar, kenar bantlama makinesi
  for (let i = 0; i < 12; i++) { it(); git(10.3 + i * .085, 0, .5 + (i % 3) * .05); donZ(-.05); kutu(0, 0, 0, .055, 1.85 + (i % 3) * .1, 1.0, ["#f1ece0", "#b9743a", "#d8c3a0", "#8e979e", "#6b3326"][i % 5]); cek(); }
  kirmiziRaf(13.1, .45, 2.3, 3);
  kutu(13.1, 0, 4.75, 3, .8, .62, "#2f6f55"); kutu(13.1, .8, 4.75, 3.2, .05, .7, "#cfd6dc"); kutu(13.3, .85, 4.55, 1.6, .5, .32, "#eef2f5"); for (let i = 0; i < 3; i++) yatik(12.75 + i * .5, 1.1, 4.73, .15, .06, "#1F4E78", "z"); sil(11.9, .85, 4.55, .3, .1, "#f6f6f2", 0, .3, 18);
  // teslim alanı: sarı çerçeveli paletler
  for (const [x, z] of MR_YER) { for (const q of [-.95, .95]) { kutu(x, 0, z + q, 3.3, .006, .07, "#f2b51d"); } for (const q of [-1.62, 1.62]) kutu(x + q, 0, z, .07, .006, 1.95, "#f2b51d"); kutu(x, .03, z, 2.7, .1, 1.35, "#b08a58"); for (let i = 0; i < 5; i++) kutu(x - 1.1 + i * .55, .13, z, .42, .03, 1.35, "#cfa873"); }
  // marangozun kendi deposu: sağ önde raflar ve levha yığınları
  for (const z of [10.3]) { it(); git(15.55, 0, z); donY(-PI / 2); kirmiziRaf(0, 0, 2.9, 3); cek(); }
  for (const [x, z, n, c] of [[13.6, 9.4, 9, 0], [13.6, 11.1, 6, 1]]) { kutu(x, 0, z, 1.9, .12, 1.25, "#8a5a32"); for (let i = 0; i < n; i++) kutu(x + (i % 2) * .03, .12 + i * .065, z, 1.85, .058, 1.2, [["#e0b98a", "#d8c3a0", "#f1ece0"], ["#fbfcfd", "#e7ebee", "#c9d2da"]][c][i % 3]); }
}
// İşin adına göre palete konan ürün; tanınmayan iş koli olarak durur
function urunCiz(ad, n) {
  const K = ad.toLocaleUpperCase("tr-TR"), A = "#b97a35", k = Math.min(3, Math.max(1, n));
  for (let i = 0; i < k; i++) { it(); git((i - (k - 1) / 2) * .85, .16, 0);
    if (/MASA|TEZGAH|SEHPA|BANKO/.test(K)) { masa(0, 0, .78, .9, A, .74); }
    else if (/SANDALYE|TABURE|BANK/.test(K)) sandalye(0, .1, .25, "#8a5230");
    else if (/KAPI/.test(K)) { it(); donX(-.08); kutu(0, 0, 0, .7, 1.5, .07, "#a2692b"); kutu(0, .15, .04, .5, .5, .02, "#8a5230"); kutu(0, .8, .04, .5, .55, .02, "#8a5230"); kure(.27, .75, .08, .04, "#ffd36a"); cek(); }
    else if (/KİTAPLIK|RAF|ÜNİTE/.test(K)) { for (const q of [-.33, .33]) kutu(q, 0, 0, .05, 1.45, .45, A); for (let j = 0; j < 4; j++) kutu(0, .02 + j * .46, 0, .66, .05, .45, A); kutu(0, 0, -.21, .66, 1.45, .02, "#8a5230"); }
    else if (/ÇEKMECE|KOMODİN|KESON/.test(K)) { kutu(0, 0, 0, .7, .85, .6, "#f1ece0"); for (let j = 0; j < 3; j++) { kutu(0, .03 + j * .275, .31, .64, .25, .02, A); kutu(0, .14 + j * .275, .33, .18, .03, .02, "#3b4652"); } }
    else if (/DOLA[PB]|VESTİYER|BÜFE|GARDIROP/.test(K)) dolap(0, 0, .78, 1.3, .55, "#f4f6f7", 2);
    else { koli(-.12, 0, .1, .55); koli(.1, .44, .05, .42); }
    cek(); }
}
function hareketliMr() {
  const t = zaman; kota = Infinity; dolu = true; marangozCalis();
  // CNC köprüsü levhayı keser
  const X = 12.8 + sin(t * .35) * 1.25, Z = 2.5 + sin(t * 1.3) * .6; for (const z of [1.42, 3.58]) kutu(X, .78, z, .34, .75, .14, "#1F4E78"); kutu(X, 1.45, 2.5, .36, .28, 2.3, "#2f74b8"); kutu(X + .2, 1.02, Z, .24, .62, .26, "#eef2f5"); sil(X + .2, .8, Z, .03, .24, "#8d99a5", 0, .05, 8); parca(16, X + .2, .86, Z, 1.5, .2, 1, .2, 1.5, 4, "#e9c08c", .045, .1);
  a(15.0, 1.75, .9, "el", LC, 4.2); a(11.5, 5.3, PI, "it", "#3f6fa8", 6.1); const u = (t * .16) % 1; kutu(11.9 + u * 2.4, .87, 4.95, .9, .05, .35, "#f1ece0");
  a(14.9, 9.2, PI / 2, "el", LC, 8.4); if (URUN[0]) a(MR_YER[0][0] + 1.95, MR_YER[0][1], -PI / 2, "cekic", "#b8242f", 2.6, { hiz: 4 });
  const q = (t * .09) % 2, g = q > 1, k = g ? 2 - q : q; isci(9.6 + k * 8, 6.9, g ? -PI / 2 : PI / 2, { is: "yuru", hiz: 6.5, g: LC, sac: SC[1], f: 2, yuk: !g });   // minibüse taşır
  URUN.forEach((w, i) => { it(); git(MR_YER[i][0], 0, MR_YER[i][1]); urunCiz(w.ad, w.n); cek(); });
}

/* ---------- kart ---------- */
let kutuEl = null, tak = null, etiketle = null, bozuk = null, kayit = false, kayitsiz = false, kor = null, sonIc = [], hareket = performance.now();   // bozuk: null denenmedi, true 3 boyut yok
const AZ = matchMedia("(prefers-reduced-motion: reduce)");
// 3 boyut açılamazsa sayfa eski kuleler ve alttaki kartlarla yeniden çizilir
function yedek(k) { const p = MK.v.pano; if (p.yenile) p.yenile(); else k.outerHTML = mkHtml(Object.assign({ anahtar: MK_KISI }, MK.v)); }
// Tam sayfada sahnenin üstüne binen pano (sağ) ve başlık (üst): kamera kalan boşluğu ortalar
let binen = [0, 0], kose = [0, 0];   // kose: koruyucudaki logo kutusunun sağ alt köşesi, etiket altına girmesin
function binenOlc() {
  const l = kor && kor.el.querySelector(".kr-ust").getBoundingClientRect(); kose = l ? [l.right, l.bottom] : [0, 0];
  const s = kutuEl.closest(".kr-var"), p = s && s.querySelector(".kr-sag"), u = s && document.querySelector(".gr-serit,.sayfa>header");
  binen = p && innerWidth > 1000 ? [p.offsetWidth, u ? u.offsetTop + u.offsetHeight : 0] : [0, 0];
}
function etKur() {
  const et = AT.map(a => { const e = document.createElement("button"); e.type = "button"; e.className = "kr-et"; e.dataset.kr = a.ad; kutuEl.append(e); return e; });
  etiketle = bloklar => AT.forEach((a, i) => { const b = bloklar.find(x => x.ad === a.ad); VAR[i] = b ? b.n - b.izinde : 0; et[i].hidden = !b; et[i].dataset.kr = a.ad; if (b) et[i].innerHTML = esc(a.ad) + " <b>" + b.n + "</b>"; });
  return et;
}
// 3 boyut açmayan bilgisayar: aynı sahnenin 24 saniyelik, eksiz dönen kaydı (1664x1280, atölye soldaki %72'de). KE: etiketlerin kayıttaki yeri
const KE = { "Elektrikhane": [.1585, .1956], "Marangozhane": [.2964, .1755], "Döşemehane": [.2448, .3533], "Cilahane (Boyahane)": [.4336, .1755], "Demirhane": [.5785, .1755], "Terzihane": [.3343, .3533], "Depo": [.1395, .3533], "Ofis": [.4336, .3533], "Çamaşırhane": [.0567, .1755] };
function kurKayit() {
  kayit = true; kutuEl = document.createElement("div"); kutuEl.className = "kr kr-kayit"; kutuEl.innerHTML = '<div class="kr-gok"><video muted loop playsinline preload="auto" width="1664" height="1280" src="formlar/atolye_sahne.mp4"></video></div>';
  const v = kutuEl.querySelector("video"), et = etKur(); let etkin = performance.now(), sayac = 0; v.muted = true;
  v.addEventListener("error", () => { korKapat(); kayitsiz = true; kayit = false; const k = kutuEl.closest(".mk-sahne"); kutuEl = null; if (k) yedek(k); });
  for (const a of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(a, () => { etkin = performance.now(); }, { passive: true });
  const yer = () => {
    if (!kutuEl || !kutuEl.isConnected) { clearInterval(sayac); sayac = 0; return; }
    const dur = document.hidden || AZ.matches || (!kor && performance.now() - etkin > 120000); if (dur !== v.paused) { if (dur) v.pause(); else v.play().catch(() => {}); }
    binenOlc(); const cw = kutuEl.clientWidth, ch = kutuEl.clientHeight, [bw, bh] = binen, sec = kor ? "" : MK.sec, p = KE[sec], sinir = (x, en) => Math.min(0, Math.max(en, x));
    const w = Math.max(cw, (cw - bw) / .724) * (p ? 2.1 : 1), h = w / 1.3, x = p ? sinir((cw - bw) / 2 - p[0] * w, cw - w) : 0, y = sinir(p ? bh + (ch - bh) * .3 - p[1] * h : kor ? ch / 2 - .38 * h : bh - .115 * h, Math.min(0, ch - h));
    v.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + (w / 1664).toFixed(4) + ")";
    AT.forEach((a, i) => { const q = KE[a.ad]; if (!q) { et[i].hidden = true; return; } const X = x + q[0] * w, Y = Math.max(bh + ch * .03, X < kose[0] + cw * .055 ? kose[1] + ch * .03 : 0, y + q[1] * h); et[i].style.transform = "translate(" + X.toFixed(1) + "px," + Y.toFixed(1) + "px) translate(-50%,-50%)"; et[i].style.visibility = !p || a.ad === sec ? "" : "hidden"; });
  };
  tak = bloklar => { etiketle(bloklar); etkin = performance.now(); yer(); if (!sayac) sayac = setInterval(yer, 200); };
}
function kur() {
  kutuEl = document.createElement("div"); kutuEl.className = "kr"; kutuEl.innerHTML = '<div class="kr-gok"><canvas></canvas></div>';
  const cv = kutuEl.querySelector("canvas"), gl = cv.getContext("webgl2", { antialias: true, alpha: true, failIfMajorPerformanceCaveat: true });
  if (!gl) throw new Error("WebGL2 yok");
  cv.addEventListener("webglcontextlost", () => {
    korKapat(); bozuk = true; const e = kutuEl, k = e.closest(".mk-sahne"); if (tek) { if (k) yedek(k); return; }
    kurKayit(); if (k) { e.replaceWith(kutuEl); tak(sonIc); }
  });
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, "#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n" + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const GP = prog("layout(location=0) in vec3 p;uniform mat4 L;void main(){gl_Position=L*vec4(p,1.);}", "void main(){}");
  const AP = prog("layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;uniform mat4 K,L;out vec3 P,N;out vec4 C,S;out float W;void main(){P=p;N=n;C=c;S=L*vec4(p+n*.035,1.);gl_Position=K*vec4(p,1.);W=gl_Position.w;}",
    `in vec3 P,N;in vec4 C,S;in float W;uniform sampler2DShadow G;uniform sampler2D Z;uniform vec3 I,B;uniform vec2 Q;uniform vec4 A;uniform vec3 E;out vec4 o;
    float uz(vec2 p){return Q.y/(Q.x-(textureLod(Z,p*B.xy,0.).r*2.-1.));}
    void main(){vec3 n=normalize(N);vec3 s=S.xyz*.5+.5;float g=0.,q0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;
    for(int i=0;i<12;i++){float a=q0+float(i)*2.4,r=sqrt((float(i)+.5)/12.)*2.4/3072.;g+=texture(G,vec3(s.xy+vec2(cos(a),sin(a))*r,s.z-.003));}g/=12.;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)g=1.;
    vec2 e=vec2(dFdx(W),dFdy(W));float k=0.;for(int i=0;i<14;i++){float a=q0+float(i)*2.4,r=sqrt((float(i)+.5)/14.)*.55*B.z;vec2 f=vec2(cos(a),sin(a))*r;float h=W+dot(e,f)-uz(gl_FragCoord.xy+f);k+=smoothstep(.07,.3,h)*(1.-smoothstep(.7,1.6,h));}k=1.-.85*k/14.;
    float d=max(dot(n,I),0.);vec3 r=C.rgb*((vec3(.50,.54,.62)+.13*n.y)*k+vec3(.60,.54,.43)*d*g*mix(1.,k,.35));
    vec3 w=A.xyz-P;float q=dot(w,w);r+=C.rgb*vec3(.5,.75,1.)*A.w*2.2*max(dot(n,normalize(w)),.25)/(1.+q*1.6);if(n.y>.9&&P.y<.012&&P.y>-.05){vec3 v=normalize(P-E);vec2 h=P.xz-v.xz/v.y*4.4;vec2 c=vec2(3.,2.4),m=abs(fract(h/c)-.5)*c;r+=vec3(.95,1.,1.05)*.34*k*(1.-smoothstep(.45,1.05,m.x))*(1.-smoothstep(.03,.42,m.y));}r=mix(r,C.rgb,C.a);r=mix(vec3(dot(r,vec3(.3,.59,.11))),r,1.08);r=r/(1.+max(vec3(0.),r-.82)*.55);o=vec4(r,1.);}`);
  const tampon = () => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }); return { a, b, n: 0 }; };
  const S = tampon(), H = tampon(), doldur = (t, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, t.b); gl.bufferData(gl.ARRAY_BUFFER, V.subarray(0, vi), k); t.n = vi / 10; };
  vi = 0; (tek ? sabitMr : sabit)(); window.__dolu = vi / V.length; doldur(S, gl.STATIC_DRAW);
  const GB = 3072, gt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, gt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, GB, GB, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, gt, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  // yon: bakış yönü (hedeften kameraya), yarı genişlik/yükseklik
  const orto = (yaw, pit, h, W, Hh, D) => { const d = [sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit)], r = [cos(yaw), 0, -sin(yaw)], u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]], n = (a, k) => -(a[0] * h[0] + a[1] * h[1] + a[2] * h[2]) / k; return { d, m: [r[0] / W, u[0] / Hh, -d[0] / D, 0, r[1] / W, u[1] / Hh, -d[1] / D, 0, r[2] / W, u[2] / Hh, -d[2] / D, 0, n(r, W), n(u, Hh), -n(d, D), 1] }; };
  // kamera derinliği (köşe karartması için)
  const zt = gl.createTexture(), zf = gl.createFramebuffer(); let zb = ""; const zHazir = (w, h) => { if (zb === w + "x" + h) return; zb = w + "x" + h; gl.bindTexture(gl.TEXTURE_2D, zt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, zf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, zt, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); };
  const pers = (yaw, pit, h, hd, or, t) => { const uz = h / t, d = [sin(yaw) * cos(pit), sin(pit), cos(yaw) * cos(pit)], r = [cos(yaw), 0, -sin(yaw)], u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]], e = hd.map((x, i) => x + d[i] * uz), n = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], Y = Math.max(1, Math.min(uz - 16, uz * .5)), F = uz + 110, a = (F + Y) / (F - Y), b = 2 * F * Y / (F - Y), m = []; for (let i = 0; i < 3; i++) m.push(r[i] / (t * or), u[i] / t, -a * d[i], -d[i]); m.push(-n(r, e) / (t * or), -n(u, e) / t, a * n(d, e) - b, n(d, e)); return { m, a, b, e }; };
  const ISIK = tek ? orto(.62, .98, [9, 0, 8], 21, 17, 50) : orto(.62, .98, [15.5, 0, 11], 27, 21, 50), al = (p, a) => gl.getUniformLocation(p, a), U = { gl: al(GP, "L"), K: al(AP, "K"), L: al(AP, "L"), I: al(AP, "I"), A: al(AP, "A"), G: al(AP, "G"), Z: al(AP, "Z"), B: al(AP, "B"), Q: al(AP, "Q"), E: al(AP, "E") };

  const et = etKur();
  const kam = { x: 0, z: 0, y: 0, h: 1, p: 0, w: 0, t: .13 }; let son = 0, ort = .033, kal = 1, kalT = 0, agir = false, anahtar = "", doner = false, etkin = performance.now(), oturdu = false, olcum = 0;
  for (const a of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(a, () => { etkin = performance.now(); }, { passive: true });
  function kare(ms) {
    if (!kutuEl.isConnected || bozuk) { doner = false; return; }
    requestAnimationFrame(kare); if (ms - son < 30) return;   // saniyede en çok 30 kare
    const r = cv.getBoundingClientRect(), cw = cv.clientWidth, ch = cv.clientHeight; if (ms - olcum > 400) { olcum = ms; binenOlc(); } if (document.hidden || !cw || r.bottom < 0 || r.top > innerHeight) { son = ms; return; }
    const sec = kor ? "" : MK.sec, duz = agir || AZ.matches || (!kor && ms - etkin > 120000), an = sec + "|" + cw + "x" + ch + "|" + VAR; if (duz && an === anahtar) { son = ms; return; } anahtar = an;
    const dt = Math.min(.1, (ms - son) / 1000); son = ms; zaman += dt; window.__krKare = (window.__krKare || 0) + 1;
    const oda = AT.findIndex(a => a.ad === sec), or = cw / ch, bw = binen[0] / cw, bh = binen[1] / ch, ob = or * (1 - bw) / (1 - bh), kk = oda < 0 && tek ? [8, 6.4, .3, 7, .93, 0, .13] : oda < 0 ? [kor ? 12.4 : 13.2, kor ? 10.9 : 9, .3, kor ? 12.9 : 11.6, .93, 0, .13]   /* önden üst geçit yolu, arkadan binalar sığar */ : AT[oda].k, hd = { x: kk[0], z: kk[1], y: kk[2], h: (oda < 0 ? Math.max(kk[3], (tek ? 9 : kor ? 20 : 18.3) / ob) : Math.max(kk[3], kk[3] * 1.5 / ob)) / (1 - bh), p: kk[4], w: kk[5], t: kk[6] }, yum = duz || !oturdu ? 1 : 1 - Math.exp(-dt * (kor ? 1.6 : 3.5)); oturdu = true;
    for (const k in hd) kam[k] += (hd[k] - kam[k]) * yum;
    ort += (dt - ort) * .05; if (ort > .05 && zaman - kalT > 3) { if (kal > .6) kal -= .15; else if (ort > .08) agir = true; kalT = zaman; }
    const px = Math.min(devicePixelRatio || 1, 1.5) * kal, gw = Math.round(cw * px), gh = Math.round(ch * px); if (cv.width !== gw || cv.height !== gh) { cv.width = gw; cv.height = gh; }
    vi = 0; (tek ? hareketliMr : hareketli)(); doldur(H, gl.DYNAMIC_DRAW);
    const K = pers(kam.w + sin(zaman * .11) * (oda < 0 ? .03 : .1), kam.p + sin(zaman * .083) * .02, kam.h, [kam.x, kam.y, kam.z], or, kam.t);
    const by = oda < 0 && binen[0] ? bh - (1 - bh) * Math.max(0, 1 - 11.6 / (kam.h * (1 - bh))) * .85 : bh;   // dar ekranda üstte gök boşluğu kalmasın
    for (let i = 0; i < 16; i += 4) { K.m[i] -= bw * K.m[i + 3]; K.m[i + 1] -= by * K.m[i + 3]; }   // görüntüyü boş alanın ortasına kaydır
    const ciz = () => { for (const t of [S, H]) { gl.bindVertexArray(t.a); gl.drawArrays(gl.TRIANGLES, 0, t.n); } };
    gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, GB, GB); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(GP); gl.uniformMatrix4fv(U.gl, false, ISIK.m); ciz();
    zHazir(gw, gh); gl.bindFramebuffer(gl.FRAMEBUFFER, zf); gl.viewport(0, 0, gw, gh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(U.gl, false, K.m); ciz();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, zt); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gt); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gw, gh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(AP); gl.uniform1i(U.G, 0); gl.uniform1i(U.Z, 1); gl.uniform3f(U.B, 1 / gw, 1 / gh, gh / 2 / kam.h); gl.uniform2f(U.Q, K.a, K.b); gl.uniform3fv(U.E, K.e); gl.uniformMatrix4fv(U.K, false, K.m); gl.uniformMatrix4fv(U.L, false, ISIK.m); gl.uniform3fv(U.I, ISIK.d); gl.uniform4fv(U.A, isik); ciz();
    AT.forEach((a, i) => { const m = K.m, [x, y, z] = a.e, w = m[3] * x + m[7] * y + m[11] * z + m[15], X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w; et[i].style.transform = "translate(" + ((X + 1) / 2 * cw).toFixed(1) + "px," + Math.max(binen[1] + ch * .03, (X + 1) / 2 * cw < kose[0] + cw * .055 ? kose[1] + ch * .03 : 0, (1 - Y) / 2 * ch).toFixed(1) + "px) translate(-50%,-50%)"; et[i].style.visibility = oda < 0 || oda === i ? "" : "hidden"; });
  }
  // Tam ekran yavaş gelirse çözünürlük düşer; karta dönünce eski ayar geri gelir
  let eski = null; tak = bloklar => {
    if (kor) { eski = [kal, agir]; } else if (eski) { [kal, agir] = eski; eski = null; }
    etiketle(bloklar); binenOlc(); oturdu = false; anahtar = ""; son = performance.now() - 40; etkin = performance.now(); ort = .033; if (!doner) { doner = true; kare(performance.now()); }
  };
}
// Sahne her çizimde yeniden kurulmaz: aynı tuval yeni sayfanın yerine takılır
function yerlestir(bloklar) {
  sonIc = bloklar; if (kor) { etiketle(bloklar); korYaz(); return; }   // koruyucu açıkken bilgi yenilendi
  const y = document.querySelector(".kr-yer"); if (!y) return;
  const tk = () => { (y.isConnected ? y : document.querySelector(".kr")).replaceWith(kutuEl); tak(bloklar); };
  try { if (!kutuEl) kur(); tk(); if (!kayit) bozuk = false; }
  catch (e) { console.warn(e); bozuk = true; if (!tek) { kurKayit(); tk(); return; } kutuEl = null; const k = document.querySelector(".mk-sahne"); if (k) yedek(k); }
}
/* ---------- ekran koruyucu ---------- */
// Atölyeleri gezmez, hep geniş açı durur (Fatih, 2027-01-01)
function korYaz() {
  const d = new Date(), p = MK.v && MK.v.pano; kor.el.querySelector(".kr-saat").innerHTML = "<b>" + d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + "</b>" + d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
  kor.el.querySelector(".kr-sayi").innerHTML = p ? "<b>" + esc(p.buyuk) + "</b> " + esc(p.baslik) : "";
}
function korAc() {
  if (kor || kayitsiz || !kutuEl || !sonIc.length) return;
  const el = document.createElement("div"); el.className = "kr-tam"; el.innerHTML = '<div class="kr-ust"><img src="formlar/logo_ibb.png" alt=""><span>Atölyeler Şefliği</span></div><div class="kr-saat"></div><div class="kr-sayi"></div>';
  if (kutuEl.isConnected) { const y = document.createElement("div"); y.className = "kr kr-yer"; kutuEl.replaceWith(y); }
  kor = { el, bas: performance.now(), kilit: null }; el.prepend(kutuEl); document.body.append(el); korYaz(); kor.saat = setInterval(korYaz, 5000); tak(sonIc);
  const k = kor; if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { if (kor === k) k.kilit = w; else w.release(); }).catch(() => {});   // televizyon uykuya geçmesin
}
function korKapat() {
  if (!kor) return; const k = kor; kor = null; clearInterval(k.saat); if (k.kilit) k.kilit.release().catch(() => {});
  const y = document.querySelector(".kr-yer"); if (y) { y.replaceWith(kutuEl); tak(sonIc); } k.el.remove();
}
krKoruyucu = (dakika, uygun) => {
  let fx = null, fy = null; const kipir = e => {
    if (e.type === "pointermove") { const ilk = fx === null, d = Math.abs(e.screenX - fx) + Math.abs(e.screenY - fy); if (!ilk && d < 4) return; fx = e.screenX; fy = e.screenY; if (ilk) return; }   // ekran değişince tarayıcı sahte fare olayı yollar
    hareket = performance.now(); if (kor) { if (e.type === "keydown") { e.preventDefault(); e.stopPropagation(); } korKapat(); }
  };
  for (const a of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(a, kipir, { capture: true, passive: a !== "keydown" });
  setInterval(() => { if (!kor && !document.hidden && performance.now() - hareket > dakika * 60000 && !document.querySelector("#unSunum") && uygun()) korAc(); }, 1000);
};
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-kr]"); if (b) mkSec(MK.sec === b.dataset.kr ? "" : b.dataset.kr); });
const SAG = (pano, yan, ad) => '<section class="mk-sahne kr-var"><div class="kr kr-yer"></div><div class="kr-sag"><div class="mk-pano" aria-live="polite">' + mkPano() + '</div><div class="kr-veri">' + pano.kartlar.map(mkSatir).join("") + (pano.ek || "") + "</div>" + (yan.length ? '<div class="kr-dis">' + ad + "<div>" + yan.map(b => '<button type="button" data-kr="' + esc(b.ad) + '">' + esc(b.ad) + " <b>" + b.n + "</b></button>").join("") + "</div></div>" : "") + "</div></section>";
// isler: [{ad, n (bekleyen adet), pano}]; hepsi panoda satır, ilk 6'sı paletlerde. 3 boyut yoksa "" döner
krMarangoz = (isler, pano) => {
  if (bozuk) return "";
  tek = true; const ic = isler.slice(0, 6); URUN = ic;
  AT = MR_YER.map(([x, z], i) => ({ ad: ic[i] ? ic[i].ad : "boş yer " + i, e: [x, 2.05, z], k: [x, z, .7, 2.3, .74, 0, .13] }));
  MK.v = { bloklar: isler, pano }; if (!isler.some(b => b.ad === MK.sec)) MK.sec = "";
  setTimeout(() => yerlestir(ic), 0); pano.ek = isler.length ? "<h3>Teslim bekleyen işler</h3>" + isler.map(b => mkSatir({ ozellik: 'data-kr="' + esc(b.ad) + '"', ad: b.ad, sayi: b.n, alt: [b.tarih] })).join("") : ""; return SAG(pano, [], "");
};
return function (kisiler, pano) {
  if (kayitsiz || !kisiler.length) return mkHtml({ bloklar: mkBinalar(kisiler), anahtar: MK_KISI, bos: "Personel kaydı yok.", pano }) + '<div class="mk-taslar">' + pano.kartlar.map(mkKart).join("") + "</div>";
  const g = new Map(), ekle = (ad, k) => { if (!g.has(ad)) g.set(ad, []); g.get(ad).push(k); };
  kisiler.forEach(k => { const a = (k.bina || "").trim().toLocaleUpperCase("tr-TR"), o = ODA.find(x => x.indexOf(a, 1) > 0); ekle(o ? o[0] : a, k); });
  // Çizimde odası olmayanlar: tek kişilik bölümler "Diğer"de toplanır
  const oda = new Set(ODA.map(x => x[0])), dis = [...g].filter(x => !oda.has(x[0])), diger = dis.filter(x => !x[0] || x[1].length < 2).flatMap(x => x[1]);
  const blok = (ad, l) => { const b = mkBinalar(l.map(k => Object.assign({}, k, { bina: "x" })))[0]; b.ad = b.pano.baslik = ad; b.pano.satirlar.push(["Personel", l.map(k => mkAd(k.ad)).join(", ")]); return b; };
  const ic = [...g].filter(x => oda.has(x[0])).map(x => blok(x[0], x[1])), yan = dis.filter(x => x[0] && x[1].length > 1).sort((x, y) => y[1].length - x[1].length).map(x => blok(mkAd(x[0]), x[1]));
  if (diger.length) yan.push(blok("Diğer", diger));
  MK.v = { bloklar: ic.concat(yan), pano }; if (!MK.v.bloklar.some(b => b.ad === MK.sec)) MK.sec = "";
  setTimeout(() => yerlestir(ic), 0);
  return SAG(pano, yan, "Çizimde yeri olmayanlar");
};
})();
