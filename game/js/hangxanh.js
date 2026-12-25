// Goc tay bac nga tu Hang Xanh (HDBank, Agribank, toa bien cam, showroom Mercedes-Benz), bang quang cao goc Xo Viet Nghe Tinh, tuong doc cau vuot.
// Hinh bao OpenStreetMap, Overture; cao, mau, chia tang doc tren anh flycam bao dang 02/2025 va 01/2026 (giai vi tri may bay tu bon dao tam giac, sai khoang 1,5 m). Lung va hong khuat, noi dung bang quang cao la uoc luong.
import { W, at, trenDuong } from './data.js';
import { D, HT, huong, DA, KIN, QUAN } from './dung.js';
const { max, min, round, hypot } = Math, TRG = '#eef0ee';

// chu tren anh: canvas dang thu 1 don vi = ca chieu cao nen co chu tinh bang phan cua chieu cao; viet o co 100 roi thu lai, chu duoi 1 px trinh duyet ve sai
const viet = (g, t, x, y, h, w = 900, max = 0) => { g.save(); g.translate(x, y); g.font = w + ' 100px "Be Vietnam Pro",Arial,sans-serif'; const L = g.measureText(t).width * h / 100, k = max && L > max ? max / L : 1; g.scale(h / 100 * k, h / 100 * k); g.fillText(t, 0, 0); g.restore(); return L * k; };
const veHD = (g, r) => { g.fillStyle = '#eef0ee'; g.fillRect(0, 0, r, 1); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#c4202e'; const w = viet(g, 'HD', .1, .55, .82); g.fillStyle = '#17181c'; viet(g, 'Bank', .12 + w, .55, .82, 900, r - .85 - w); const x = r - .62; g.fillStyle = '#e9a81f'; g.beginPath(); g.moveTo(x, .2); g.lineTo(x + .22, .3); g.lineTo(x + .27, .62); g.lineTo(x + .34, .3); g.lineTo(x + .54, .2); g.lineTo(x + .42, .74); g.lineTo(x + .26, .92); g.lineTo(x + .1, .7); g.fill(); };
const veAG = (g, r) => { g.fillStyle = '#e9e4d2'; g.fillRect(0, 0, r, 1); g.save(); g.beginPath(); g.rect(.03, .03, r - .06, .94); g.clip(); g.fillStyle = '#0f4a30'; g.fillRect(0, 0, r, 1); g.fillStyle = '#a8202c'; g.beginPath(); g.moveTo(0, .98); g.lineTo(0, .62); g.lineTo(.62, 0); g.lineTo(1, 0); g.lineTo(1, .36); g.lineTo(.38, 1); g.fill(); g.strokeStyle = '#e2b13c'; g.lineWidth = .05; g.beginPath(); g.moveTo(.4, .1); g.lineTo(.56, .42); g.lineTo(.46, .58); g.lineTo(.62, .92); g.stroke(); g.restore(); };
const veQC = (g, r) => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, r, 1); g.fillStyle = '#d3242c'; g.fillRect(r * .62, 0, r * .38, 1); g.fillStyle = '#f2b632'; g.fillRect(r * .58, 0, r * .05, 1); g.fillStyle = '#2f9a4c'; g.beginPath(); g.arc(r * .44, .66, .2, 0, 7); g.fill(); g.fillStyle = '#d3242c'; g.beginPath(); g.arc(r * .27, .68, .22, 0, 7); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c41f2a'; viet(g, 'MỞ THẺ', r * .3, .2, .19, 900, r * .52); g.fillStyle = '#fff'; viet(g, '24/7', r * .815, .4, .3, 900, r * .31); viet(g, 'RÚT TIỀN', r * .815, .68, .13, 700, r * .31); };
const veK = (g, r) => { g.fillStyle = '#ee5320'; g.fillRect(0, 0, r, 1); g.fillStyle = '#1c1514'; g.textAlign = 'center'; g.textBaseline = 'middle'; viet(g, 'K', r / 2, .45, .2); g.fillRect(r * .2, .565, r * .6, .012); g.fillRect(r * .34, .6, r * .32, .01); };
const veTroi = (g, r) => { const s = g.createLinearGradient(0, 0, 0, 1); s.addColorStop(0, '#2f86cf'); s.addColorStop(.45, '#8fc3e6'); s.addColorStop(1, '#e8eef0'); g.fillStyle = s; g.fillRect(0, 0, r, 1); g.fillStyle = '#f4f6f6'; for (const [x, w, h] of [[.08, .16, .5], [.28, .2, .66], [.52, .18, .58], [.74, .18, .7]]) g.fillRect(x * r, 1 - h, w * r, h); g.fillStyle = '#9db4c2'; for (const [x, w, h] of [[.08, .16, .5], [.28, .2, .66], [.52, .18, .58], [.74, .18, .7]]) for (let y = 1 - h + .05; y < .96; y += .06) g.fillRect((x + .02) * r, y, (w - .04) * r, .018); };
const veXe = (g, r) => { const s = g.createLinearGradient(0, 0, r, 1); s.addColorStop(0, '#5fb4e2'); s.addColorStop(1, '#1d6fae'); g.fillStyle = s; g.fillRect(0, 0, r, 1); g.fillStyle = '#12324c'; g.beginPath(); g.moveTo(.25 * r, .7); g.quadraticCurveTo(.3 * r, .5, .45 * r, .46); g.quadraticCurveTo(.56 * r, .3, .68 * r, .46); g.quadraticCurveTo(.82 * r, .5, .82 * r, .7); g.fill(); g.fillStyle = '#0a1620'; for (const x of [.37, .72]) { g.beginPath(); g.arc(x * r, .7, .07, 0, 7); g.fill(); } };
const veThue = (g, r) => { g.fillStyle = '#26221a'; g.fillRect(0, 0, r, 1); g.fillStyle = '#e8c63a'; g.textAlign = 'center'; g.textBaseline = 'middle'; viet(g, 'CHO THUÊ QUẢNG CÁO', r / 2, .54, .66, 800, r * .94); };
const tranh = (K, m, s, y, w, h, ten, ve, o) => m.anh(s, y, w, h, K.chu.ve('hx-' + ten, w / h, ve, h > 6 ? 256 : 160), o);

// HDBank: thap trang 13 tang manh sau, mat truoc kinh den; khoi truoc nam tang co bang quang cao
function hdbank(K) {
  const p = D('HDBank Hàng Xanh'), H = HT('HDBank Hàng Xanh'), M = K.quanh(p), F = huong(M, 0, 1), T = huong(M, -1, 0), G = '#22302f';
  for (const m of M) { m.son(0, m.L, 0, H, DA(TRG, 6, 3.4)); m.hop(0, m.L, H - .05, H + .9, -.45, .03, '#b9cfc6'); }
  F.son(.55, F.L - .55, 17, 36.6, KIN('#3a4444', G, 1.24, { f: 3.27, s: .16, l: .12 }), .04); F.hop(.3, .55, 17, 36.7, -.02, .16, '#d5d9d8'); F.hop(F.L - .55, F.L - .3, 17, 36.7, -.02, .16, '#d5d9d8'); for (let y = 20.3; y < 36; y += 3.27) F.hop(.55, F.L - .55, y - .06, y + .06, .02, .09, '#46524f');
  tranh(K, F, F.L / 2, 40.6, 6.6, 1.95, 'hd', veHD, .08); tranh(K, T, T.L - 7.2, 40.4, 12.5, 3.7, 'hd', veHD, .08);
  for (let y = 19; y < 37; y += 2.75) { T.hop(T.L - 4.3, T.L - 3.3, y, y + 1.05, -.02, .05, '#2b3136'); T.hop(T.L - 4.4, T.L - 3.2, y - .1, y, 0, .09, '#c9cdcb'); }
  K.phang(p, H, { k: 9, c: '#c3ccc0' }); { const N = K.nha(-677.3, 78, 0, 1, 5, 7); K.khoi(N.p, H, H + 2.2, DA('#d7dbd0', 3, 2.2), { par: .15 }); }
  const q = D('HDBank Hàng Xanh khối trước'), h = HT('HDBank Hàng Xanh khối trước'), M2 = K.quanh(q), A = huong(M2, 0, 1); for (const m of M2) { m.son(0, m.L, 0, h - 3.6, DA(TRG, 4, 3.4)); m.hop(0, m.L, h - 3.7, h - 2.9, -.2, .03, '#dfe3e0'); }
  A.son(.3, A.L - .3, 0, 4.2, KIN('#5a6064', '#1b2326', 1.8, { f: 4.2, s: .02, l: .9 }), .03); A.hop(-.1, A.L + .1, 4.2, 5, -.05, .75, '#1f4fa0'); tranh(K, A, A.L / 2, 7.9, A.L - .1, 5.6, 'qc', veQC, .3); A.hop(0, A.L, 5.05, 10.75, 0, .26, '#c9ccca'); A.son(.2, A.L - .2, 10.9, 13.4, { k: 'bang', c: '#d9dcd9', g: '#24292c', b: 1.8, f: 2.5, h: .62, s: .2, l: .3 }, .03);
  K.phang(q, h - 3.6, { k: 12, c: '#c6cbc2', g: '#b6bcb2', b: .6, f: .6 }); { const N = K.nha(-677.3, 95.2, 0, 1, 5.6, 3); K.khoi(N.p, h - 3.6, h - .7, DA('#e3e6df', 3, 2.9), { par: .2, mai: '#cfd8cb' }); } K.den(...A.P(A.L / 2, 3), 13, [225, 215, 190]);
}
// Agribank: thap op da xam, tang tren kin mang bieu tuong, hai vien do, de do bo tron; phia truoc giay kinh va cong do
function agribank(K) {
  const p = D('Agribank Hàng Xanh'), H = HT('Agribank Hàng Xanh'), M = K.quanh(p), F = huong(M, 0, 1), X = '#8d9199', DO = '#a3192b', c = F.L / 2;
  for (const m of M) { const mat = m === F; m.son(0, m.L, 0, H, DA(mat ? X : '#a4a7a8', 1.2, 1.2)); if (!mat && m.L > 12) m.son(2, m.L - 2, 11, 32, { k: 'cua', c: '#a4a7a8', g: '#2a3136', b: 3.6, f: 3.45, w: .34, h: .34, s: .34, l: .1 }, .02); m.hop(0, m.L, H - .05, H + 1, -.25, .04, mat ? X : '#b3b5b5'); }
  F.hop(-.05, F.L + .05, 32.2, H, 0, .5, X); F.son(-.05, F.L + .05, 32.2, H, DA(X, 1.2, 1.15), .51); tranh(K, F, c, 37.6, 4.5, 4.7, 'ag', veAG, .56);
  F.son(1.1, F.L - 1.1, 11, 32, { k: 'bang', c: '#9a9ea6', g: '#1f262c', b: 1.55, f: 3.5, h: .32, s: .42, l: .14 }, .04); for (let y = 11.9; y < 32; y += 3.5) for (const o of [0, 1.42]) F.hop(1.1, F.L - 1.1, y + o + .42, y + o + .5, .02, .1, '#d8dadb'); for (const s of [0, F.L - .75]) F.hop(s, s + .75, 9.5, 32.4, -.05, .42, DO);
  for (let i = 0; i < 10; i++) { const a = F.L * i / 10, b = F.L * (i + 1) / 10, o = .5 + 1.15 * Math.sin(Math.PI * (i + .5) / 10); F.hop(a, b, 7.9, 10.8, -.05, o, DO); } F.chu(c, 9.35, 1.15, 'AGRIBANK', { c: '#f4efe4', dam: 900, dan: 3, max: 6.4 }, 1.72);
  F.chu(c, H + 2, 1.7, 'AGRIBANK', { c: '#c02331', dam: 900, max: 9.6 }, .1); for (const s of [1, c, F.L - 1]) F.hop(s - .05, s + .05, H + .9, H + 2.8, -.05, .04, '#6b2a2e');
  F.son(.8, F.L - .8, 0, 7.6, KIN('#6d7076', '#22282b', 2.1, { f: 3.8, s: .02, l: .85 }), .03); K.phang(p, H, { k: 9, c: '#a7a39b' });
  F.hop(1.6, F.L - 1.6, 6.3, 6.6, 1.2, 6.2, '#3d322e'); for (let i = 0; i <= 5; i++) { const s = 1.6 + (F.L - 3.2) * i / 5; F.hop(s - .06, s + .06, 6.6, 6.72, 1.2, 6.2, '#b9bcbb'); } for (const o of [1.2, 3.7, 6.2]) F.hop(1.6, F.L - 1.6, 6.6, 6.72, o - .06, o + .06, '#b9bcbb'); for (const s of [1.9, F.L - 1.9]) { F.hop(s - .2, s + .2, 0, 6.3, 5.7, 6.1, '#8d9199'); K.can(...F.P(s, 5.9), .3); }
  F.hop(.2, F.L - .2, 3.7, 5.9, 8.2, 8.5, DO); F.chu(c, 4.8, 1.25, 'AGRIBANK', { c: '#f4efe4', dam: 900, dan: 2, max: 7.4 }, 8.54); for (const s of [.4, F.L - .4]) { F.hop(s - .16, s + .16, 0, 5.9, 8.15, 8.55, '#8a1425'); K.can(...F.P(s, 8.35), .25); } F.hop(F.L - .1, F.L + .9, 0, 8.6, 8, 8.4, DO); K.can(...F.P(F.L + .4, 8.2), .5); K.den(...F.P(c, 9), 14, [235, 205, 175]);
}
// toa bien cam: hong tuong tron xam, mat tien kin bang quang cao
function bienCam(K) {
  const p = D('Toà biển cam Hàng Xanh'), H = HT('Toà biển cam Hàng Xanh'), M = K.quanh(p), F = huong(M, 0, 1); for (const m of M) { m.son(0, m.L, 0, H, DA(m === F ? '#cfd0cd' : '#c3c5c4', 5, 3.5)); if (m !== F) m.hop(0, m.L, H - .05, H + .5, -.2, .03, '#d9dad8'); }
  F.hop(0, F.L, 11.4, H + .3, 0, .3, '#d94a1b'); tranh(K, F, F.L / 2, (11.5 + H) / 2 + .1, F.L - .1, H - 11.3, 'k', veK, .34); F.hop(.4, F.L, 3.8, 11.2, 0, .2, '#dfe3e4'); tranh(K, F, F.L / 2 + .2, 7.5, F.L - .5, 7.2, 'troi', veTroi, .24); F.son(.2, F.L - .2, 0, 3.6, QUAN('#c9cccb', '#3c464a', { b: 2.6, f: 3.6, l: .9 }), .03);
  K.phang(p, H, { k: 11, c: '#d5d7d6' }); { const [x, z] = F.P(F.L / 2, -8); const N = K.nha(x, z, 0, 1, 5.4, 11); K.khoi(N.p, H, H + 1.5, { k: 'ton', c: '#a89c92', b: 1, f: 1.5 }, { par: 0, mai: '#cfd1cf' }); }
}
// showroom Mercedes-Benz: hop kinh den mot tang cao, mai xam do ra, hang rao cay thap
function mercedes(K) {
  const p = D('Mercedes-Benz Điện Biên Phủ'), H = HT('Mercedes-Benz Điện Biên Phủ'), M = K.quanh(p), F = huong(M, 0, 1), L = F.L;
  for (const m of M) { if (m === F) continue; m.son(0, m.L, 0, H, DA('#dfe1df', 3.4, 3.4)); m.hop(0, m.L, H, H + .5, -.25, .05, '#d3d9d5'); }
  F.son(0, L, 0, 8.6, KIN('#23272b', '#0d1113', 2.35, { f: 4.3, s: .01, l: .55 }), -.02); F.hop(0, L, 8.5, H + .1, -.4, .35, '#c9d0cb'); F.hop(-.4, L + .4, 8.3, 9, .3, 2, '#e8eae8'); F.hop(-.4, L + .4, H, H + .55, -.3, .4, '#d3d9d5'); for (const s of [L * .3, L * .56, L * .72]) F.hop(s - .22, s + .22, 0, 8.4, -.02, .2, '#14171a');
  F.chu(L * .42, 7.55, .8, 'Mercedes-Benz', { c: '#e9ebec', dam: 500, max: 7.4 }, .1); F.chu(L * .63, 7.6, .55, 'ĐIỆN BIÊN PHỦ', { c: '#d3d6d8', dam: 600, max: 4.4 }, .22); F.hop(L * .34, L * .49, 3.2, 6.6, .02, .16, '#0c0e10'); tranh(K, F, L * .415, 4.9, L * .145, 3.2, 'xe', veXe, .19);
  K.phang(p, H, { k: 9, c: '#aaa59f' }); for (const [a, b] of [[.6, L * .5], [L * .66, L - .6]]) K.bui(F.P(a, .8), F.P(b, .8), .75, .8, '#4f7a34'); K.den(...F.P(L * .3, 3), 13, [215, 220, 230]); K.den(...F.P(L * .75, 3), 13, [215, 220, 230]);
}
// bang quang cao goc re vao Xo Viet Nghe Tinh: anh 01/2026 dang de trong
function bangGoc(K) {
  const tam = (A, B, y0, y1, c, vien = '#cfd3d2', o0 = 0) => { const m = K.mat(A, B); m.hop(0, m.L, y0, y1, o0 - .35, o0, c); for (const [a, b, u, v] of [[-.15, m.L + .15, y0 - .15, y0 + .1], [-.15, m.L + .15, y1 - .1, y1 + .15], [-.15, .1, y0, y1], [m.L - .1, m.L + .15, y0, y1]]) m.hop(a, b, u, v, o0 - .4, o0 + .06, vien); return m; }, N = '#2a3341';
  const m = tam([-597.4, 41], [-583.4, 43.8], 13.4, 23.2, N); tranh(K, m, m.L * .74, 22.5, m.L * .46, 1.15, 'thue', veThue, .08); for (const s of [1, m.L * .5, m.L - 1]) { for (const o of [-.7, -2.8]) m.hop(s - .12, s + .12, 9, 22.6, o - .12, o + .12, '#7f8689'); for (let y = 11; y < 22; y += 3.4) m.hop(s - .06, s + .06, y, y + .12, -2.8, -.6, '#7f8689'); }
  tam([-605, 62.6], [-599.9, 60.2], 8.6, 18.6, N); tam([-599.6, 60.1], [-594.4, 57.6], 8.9, 21, '#b4bfca'); tam([-604.4, 62.5], [-599.7, 60.3], 3.9, 8, '#a5242c');
}
// tuong hai dau doc cau vuot son xanh nhat, chan tuong co bui cay (anh 02/2025, 01/2026 chup phia nam; phia bac lam theo cho dong bo)
function tuongDoc(K) {
  const E = W.roads.filter(e => e.elev && /vượt Hàng Xanh/.test(e.name) && e.len > 200); if (E.length !== 2 || !K.mo) return; const S = { k: 'dac', c: '#b3cbdc', b: 6, f: 4, tho: 1 };
  E.forEach((e, k) => { const o = E[1 - k], M = at(e, e.len / 2).slice(), q = o.p.reduce((b, p) => { const d = hypot(p[0] - M[0], p[1] - M[1]); return d < b[0] ? [d, p] : b; }, [1e9, null])[1], sd = (q[0] - M[0]) * -M[3] + (q[1] - M[1]) * M[2] > 0 ? -1 : 1, off = sd * (e.w / 2 + .3), n = round(e.len / 3);
    for (let i = 0; i < n; i++) { const a = at(e, e.len * i / n).slice(), b = at(e, e.len * (i + 1) / n).slice(); if (max(a[4], b[4]) > 4.6 || min(a[4], b[4]) < .25) continue; const V = (t, y) => [t[0] - t[3] * off, y, t[1] + t[2] * off], s0 = e.len * i / n, s1 = e.len * (i + 1) / n, P = [V(a, -.1), V(b, -.1), V(b, b[4] + .12), V(a, a[4] + .12)], U = [[s0, 0], [s1, 0], [s1, b[4]], [s0, a[4]]]; if (sd > 0) K.tam(P, S, U); else K.tam(P.slice().reverse(), S, U.slice().reverse());
      const g = sd * (e.w / 2 + .62), x = a[0] - a[3] * g, z = a[1] + a[2] * g; if (a[4] > .8 && trenDuong(x, z) < -.35) K.bui([x, z], [b[0] - b[3] * g, b[1] + b[2] * g], .55, .5, i % 3 ? '#55702f' : '#7d8a3a'); } });
}
export default function hangxanh(K) {
  K.dong('HDBank Hàng Xanh', -677.4, 83, 24, hdbank, 1700); K.dong('Agribank Hàng Xanh', -665.4, 80, 22, agribank, 1700); K.dong('Toà biển cam Hàng Xanh', -655.6, 77, 18, bienCam, 1300); K.dong('Mercedes-Benz Điện Biên Phủ', -719, 93, 26, mercedes, 1000);
  K.dong('Bảng quảng cáo Hàng Xanh', -595, 52, 18, bangGoc, 1100); K.dong('Tường dốc cầu vượt Hàng Xanh', -565, 118, 215, tuongDoc, 900);
}
