// Công viên Sáng tạo (Creative Park), bờ sông từ cầu Ba Son về phía cầu Thủ Thiêm.
// Nguồn: tim lối dạo, bãi cỏ OpenStreetMap; vị trí từng sân đọc bằng mắt trên ảnh vệ tinh 15/03/2026 (lệch 1-3 m); sơ đồ tiện ích của UBND TP Thủ Đức;
// dáng, màu theo ảnh báo 01/2025 và ảnh toàn cảnh 12/2026 (nhà pickleball đã có mái pin mặt trời, vách xanh).
// Ước lượng: chiều cao, đồ trong sân, số ghế, cây non, khu The Commons (mê cung cây xén, lều; chỉ có điểm OSM 10/2026 và một ảnh quảng bá), bãi tập kết chân cầu.
// Không dựng sân khấu, sàn đỏ của đêm nhạc 26/12/2026: đồ tạm, dỡ sau sự kiện.
import { moc, nghi, bien, NLAT, KT, V, vongNgoai, noiVong, cung, mau } from './bo.js';
import { F, TRANG } from './td-chung.js';
import { ROW } from '../../human.js';

const { PI, cos, sin, abs, min, max, hypot, floor, round } = Math, MOC = []; export default MOC;
const h1 = n => { const s = sin(n * 127.1 + 11.7) * 43758.5453; return s - floor(s); };
const BT = '#c9c6bb', BT2 = '#d3d0c5', THEP = '#d9dcdb', SAM = '#2b2f33', XANH = '#1f5fa8', NEO = [2.6, 2.7, 2.9];

/* ---------- bảng chữ, tranh ---------- */
bien('tt-st-ten', 'CÔNG VIÊN SÁNG TẠO', { w: 512, h: 56, font: F(42), m: '#12405e' });
bien('tt-st-ten2', 'CREATIVE PARK', { w: 420, h: 60, font: F(48), m: '#ffffff' });
bien('tt-st-gs', 'GS25', { w: 200, h: 60, font: F(56, 900), m: '#ffffff' });
bien('tt-st-cafe', 'CAFE25', { w: 180, h: 40, font: F(34), m: '#ffffff' });
bien('tt-st-ff', 'Friendly, Fresh, Fun', { w: 260, h: 34, font: '600 26px "Be Vietnam Pro",Arial,sans-serif', m: '#ffffff' });
bien('tt-st-pick', 'PICKLEBALL', { w: 320, h: 52, font: F(44), m: '#ffffff' });
bien('tt-st-bai', (g, w, h) => { g.fillStyle = '#1b56a5'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(60, 900); g.fillText('P', w / 2, h * .3); g.font = F(22); g.fillText('LỐI VÀO', w / 2, h * .72); }, { w: 96, h: 128 });
bien('tt-st-com', 'THE COMMONS', { w: 400, h: 52, font: F(40), m: '#f4efe0', nen: '#5b3f2a' });
bien('tt-st-tuong', (g, w, h) => { // bức tường sáng tạo: mảng hình học màu gắt, ô vuông 32 điểm ảnh
  const M = ['#d9412f', '#f0b428', '#2f78b8', '#2f9a6a', '#f3efe4', '#23282d', '#e87a2c', '#7ab8d8']; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 32) { g.fillStyle = M[floor(r() * 8)]; g.fillRect(x, y, 32, 32); g.fillStyle = M[floor(r() * 8)]; const k = floor(r() * 5); g.beginPath(); if (k === 0) { g.moveTo(x, y); g.lineTo(x + 32, y); g.lineTo(x, y + 32); } else if (k === 1) g.arc(x + 16, y + 16, 12, 0, 7); else if (k === 2) { g.moveTo(x, y + 32); g.arc(x, y + 32, 32, -PI / 2, 0); } else if (k === 3) { g.moveTo(x + 32, y); g.lineTo(x + 32, y + 32); g.lineTo(x, y + 32); } else g.rect(x + 6, y + 6, 20, 20); g.fill(); }
}, { w: 512, h: 64 });

/* ---------- mặt bằng (m) ---------- */
// tim lối dạo bê tông rộng 2,6 m
// bo tròn góc tuyến (Chaikin), giữ hai đầu
const tron = P => { for (let k = 0; k < 2; k++) { const o = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]]; if (i) o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25]); if (i < P.length - 2) o.push([a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(P[P.length - 1]); P = o; } return P; };
const LOI = [
  '-323 2365.6 -341.4 2370.8 -366.7 2370.5 -403.7 2364.5 -413.9 2363.9',
  '-323 2365.6 -336.4 2379.1 -347.3 2392.2 -355.3 2408.2 -362.3 2431.7',
  '-413.9 2363.9 -426.6 2359.4 -439.8 2356.9 -450.4 2356.6 -459 2359.5 -465.5 2363.6',
  '-323 2365.6 -299.9 2351.4 -287.9 2345.2 -276 2341.3 -269.3 2342.7 -260.8 2348.4 -251.8 2350.4 -240.5 2350.7 -232.4 2347.1 -228.2 2341.4 -226.6 2330 -229.2 2320.2 -237.6 2301.3 -242.7 2285.1 -244.6 2264.8 -242.6 2251.1 -236.2 2232.2',
  '-236.2 2232.2 -265.4 2230.8 -292.1 2231.4 -309.9 2233.5 -324.7 2237.6 -339.6 2244.6 -354.4 2254.7 -368.5 2268 -383.3 2287.2 -397.3 2301.4 -413.9 2313.2 -434.2 2337.7 -441.9 2340.6 -455.9 2342 -461.6 2348.3 -465.5 2363.6',
  '-366 2521 -366.4 2479.9 -362.3 2431.7',
  '-465.5 2363.6 -462.3 2385.2 -466.5 2403.7 -473.8 2416.4 -486.9 2429.3 -498.9 2452.7 -503 2470 -505 2488.3 -500 2501.2 -494 2515.7 -496.3 2531 -504.3 2546.3 -507.8 2563.7 -503.7 2575.2 -490.6 2587.9 -468.5 2598.8 -434 2611.5',
  '-362.3 2431.7 -365 2413.2 -376.1 2393.4 -394.9 2376 -413.9 2363.9',
  '-236.2 2232.2 -229.4 2225.8 -205.5 2213.6 -180.4 2204.4'].map(q => tron(V(q)));
const SK = V('-404 2367 -384 2369 -347 2371 -331 2370 -340 2382 -349 2397 -360 2405 -366.5 2407 -374 2394 -386 2382'); // sân đa năng 03 và bục sân khấu 08
const NHUA = V('-291 2293.5 -280.7 2290 -270.4 2293.5 -261.6 2300.8 -252.8 2303.7 -240 2299 -238 2306 -250 2312 -251.3 2324.3 -248.4 2336 -255.7 2342.5 -267.5 2341.3 -276.3 2337.5 -277.7 2327.2 -288 2315.5 -293.3 2306.7'); // sân 02 hình hòn sỏi
const TRUOT = V('-298.9 2357 -286 2348.6 -272.2 2368.9 -284.2 2377.7'), RO = V('-311 2364.6 -299.7 2357.8 -286.4 2377 -297.6 2384.6');
const HALL = V('-321.8 2373.8 -305.2 2385 -339 2433.5 -355.3 2422'); // nhà pickleball 59 x 20 m
const GS = V('-340.2 2445.3 -354.4 2439.2 -361.1 2474.8 -351.6 2474.2');
const BAI = V('-306 2403.5 -297 2394.7 -275 2378 -206 2354 -200 2355.5 -244 2386 -304 2432 -328 2452 -341.5 2490 -344.5 2496 -335.5 2465 -326 2437 -318 2424'); // bãi xe 12
const dai = (P, w) => { const A = [], B = []; P.forEach((p, i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; A.push([p[0] + nx, p[1] + nz]); B.push([p[0] - nx, p[1] - nz]); }); return A.concat(B.reverse()); };
// điểm cách đều dọc tuyến: [x, z, ux, uz]
const rai = (P, d, s0 = d / 2) => { const o = []; let s = s0, t = 0; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], l = hypot(b[0] - a[0], b[1] - a[1]); for (; s <= t + l; s += d) { const k = (s - t) / l; o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / l, (b[1] - a[1]) / l]); } t += l; } return o; };
const khung = (b, A, B) => { const l = hypot(B[0] - A[0], B[1] - A[1]); return b.F((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (B[0] - A[0]) / l, (B[1] - A[1]) / l); };

function mat(b) { 
  for (const P of LOI) b.lat(dai(P, 2.6), .07, NLAT.beton, BT); b.lat(SK, .085, NLAT.beton, BT2); b.lat(NHUA, .085, NLAT.beton, '#96989a'); b.lat(BAI, .06, NLAT.beton, '#c6c2b6');
  b.lat(cung(-240.5, 2321.3, 5.6, 0, PI * 2, 24, 8.6), .1, NLAT.beton, '#dedbd0'); b.lat(cung(-240.5, 2341, 8, 0, PI * 2, 24, 7), .1, NLAT.beton, '#dedbd0'); b.lat(TRUOT, .1, NLAT.beton, '#d6d7d3'); b.lat(RO, .1, NLAT.beton, '#2f6da8');
}

function matXa(b) { // bản xa không có lưới lát: tô bằng màu trơn
  const n = (R, y, m) => b.nen(b.d, R, y, m); for (const P of LOI) n(dai(P, 2.6), .07, BT); n(SK, .085, BT2); n(NHUA, .085, '#96989a'); n(BAI, .06, '#c6c2b6'); n(cung(-240.5, 2321.3, 5.6, 0, PI * 2, 16, 8.6), .1, '#dedbd0'); n(cung(-240.5, 2341, 8, 0, PI * 2, 16, 7), .1, '#dedbd0'); n(TRUOT, .1, '#d6d7d3'); n(RO, .1, '#2f6da8');
}

/* ---------- 1. Sân chơi, tường tranh, lối dạo ---------- */
const nguoi = L => { const S = globalThis.props?.sit; if (!S) return; for (const [x, z, a, row, g, y = .1] of L) S.push({ x, y, z, a, row, xa: 90, g }); };
const NGAY = { get on() { const h = globalThis.sky?.hour ?? 12; return h > 5.5 && h < 22.5; } }, CHIEU = { get on() { const h = globalThis.sky?.hour ?? 12; return h > 5.5 && h < 9 || h > 15.5 && h < 21.5; } }; let daDat = 0;
const thung = (b, x, z) => { b.hop(b.F(x, z), 0, .06, 0, .5, .92, .46, '#1f6b3c'); b.hop(b.F(x, z), 0, .98, 0, .54, .1, .5, '#175430'); };
const ghe = (b, x, z, ux, uz) => { const f = b.F(x, z, ux, uz); for (const a of [-.65, .65]) b.hop(f, a, .05, 0, .12, .4, .42, '#8f918d'); for (const e of [-.15, 0, .15]) b.hop(f, 0, .45, e, 1.7, .05, .12, '#8a6242'); };
function denTroi(b, x, z, ux, uz, ph) { // cột đèn pin mặt trời cao 6 m: tấm pin nghiêng trên đỉnh, cần đèn vươn ra lối đi
  const f = b.F(x, z, ux, uz); b.tru(x, z, .05, 6.2, .075, .055, 7, THEP); b.th(f(0, 5.6, 0), f(1.25, 6.05, 0), .06, .06, THEP); b.hop(f, 1.45, 6, 0, .62, .09, .26, '#5b6064'); b.hop(f, 1.45, 5.975, 0, .5, .03, .2, NEO, b.k);
  b.tam([f(-.75, 6.15, -.42), f(-.75, 6.15, .42), f(.05, 6.75, .42), f(.05, 6.75, -.42)], '#1d2a44', f(-.4, 5, 0)); b.tam([f(-.75, 6.1, -.42), f(-.75, 6.1, .42), f(.05, 6.7, .42), f(.05, 6.7, -.42)], '#a9adab', f(-.4, 9, 0)); b.c.push([x, z, .1, 6]); if (ph & 1) b.den.push([f(1.4, 0, 0)[0], f(1.4, 0, 0)[2], 11, [238, 240, 246], 0]);
}
moc(MOC, 'tt-sang-tao', -365, 2390, 175, b => { matXa(b); }, function* (b, K) {
  mat(b); yield* nghi();
  // lối dạo: đèn, ghế, thùng rác, cây non chống cọc
  let n = 0; const C = []; for (const [k, P] of LOI.entries()) { for (const [x, z, ux, uz] of rai(P, 23, 8)) { const s = n++ & 1 ? 1 : -1; denTroi(b, x - uz * 2 * s, z + ux * 2 * s, uz * s, -ux * s, n); if (n % 3 === 0) ghe(b, x + uz * 2.1 * s, z - ux * 2.1 * s, ux, uz); if (n % 4 === 1) thung(b, x + uz * 1.9 * s + ux * 2.4, z - ux * 1.9 * s + uz * 2.4); } yield* nghi();
    if (k !== 1) for (const [x, z, ux, uz] of rai(P, 17, 4)) { const i = C.length, s = i & 1 ? 1 : -1, d = 3.6 + h1(i) * 2.4, X = x + uz * d * s, Z = z - ux * d * s; if ([SK, NHUA, HALL, TRUOT, RO, BAI].some(R => R.some(p => hypot(p[0] - X, p[1] - Z) < 5)) || k === 6 && X > -480 && Z > 2384 && Z < 2600 && s < 0) continue; C.push([X, 0, Z, h1(i * 3) * 6, .42 + h1(i * 5) * .3, i % 7 === 3 ? 3 : i % 3 ? 1 : 0]); } }
  yield* nghi(); b.cay(C); for (const [x, , z] of C) for (let j = 0; j < 3; j++) { const a = j * 2.09 + x; b.th([x + cos(a) * .7, 0, z + sin(a) * .7], [x + cos(a) * .08, 1.5, z + sin(a) * .08], .05, .05, '#9a7a52'); }
  // bục tròn sân khấu, bậc ngồi
  yield* nghi(); b.phao(vongNgoai(cung(-380.7, 2377.6, 5.2, 0, PI * 2, 32)), .08, [[0, 0], [0, .42]], '#bdbab0'); b.lat(cung(-380.7, 2377.6, 5.2, 0, PI * 2, 32), .5, NLAT.go, '#a98a66'); b.vong(cung(-380.7, 2377.6, 5.2, 0, PI * 2, 12), 0, .5); b.san([-385.6, 2377.6], [-375.8, 2377.6], .5, .5, 4.6);
  // bức tường sáng tạo dài 30 m
  yield* nghi(); { const f = b.T([-338, 2364.6], [-367.6, 2366.6]); for (let i = 0; i < 6; i++) { const a = 2.5 + i * 5; b.hop(f, a, 0, -.12, 4.9, 2.9 + (i % 3) * .35, .2, '#d8d5cb'); b.chu(f, a, .08, 0, 4.86, 'tt-st-tuong', { hh: 2.7 + (i % 3) * .3 }); b.chu(b.T([-367.6, 2366.35], [-338, 2364.35]), f.L - a, .08, 0, 4.86, 'tt-st-tuong', { hh: 2.7 + (i % 3) * .3 }); } b.r.push([-338, 2364.5, -367.6, 2366.5, 0, 3]); }
  // sân trượt ván: bục, dốc, thanh ray
  yield* nghi(); { const f = khung(b, [(TRUOT[0][0] + TRUOT[1][0]) / 2, (TRUOT[0][1] + TRUOT[1][1]) / 2], [(TRUOT[2][0] + TRUOT[3][0]) / 2, (TRUOT[2][1] + TRUOT[3][1]) / 2]), M = '#c4c7c3', doc = (a, e, l, w, h) => { b.tam([f(a, .11, e - w / 2), f(a, .11, e + w / 2), f(a + l, h, e + w / 2), f(a + l, h, e - w / 2)], '#d3d5d1', f(a + l / 2, -9, e)); for (const s of [-1, 1]) b.tam([f(a, .1, e + s * w / 2), f(a + l, .1, e + s * w / 2), f(a + l, h, e + s * w / 2)], M, f(a, 0, e)); b.tam([f(a + l, .1, e - w / 2), f(a + l, .1, e + w / 2), f(a + l, h, e + w / 2), f(a + l, h, e - w / 2)], M, f(a, 0, e)); };
    doc(-8, -4.4, 2.6, 4.4, 1.15); doc(8, 4, -2.6, 4.6, 1.15); doc(-1.6, 1, 1.5, 3, .55); b.hop(f, .9, .1, 1, 2, .45, 3, M); doc(3.4, 1, -1.5, 3, .55); b.hop(f, 5, .1, -4.6, 4.6, .4, .8, M); for (const [a, e, l, h] of [[-3, -3.6, 4, .42], [3, 4.4, 3.4, .55], [-6, 4.2, 3, .35]]) { b.th(f(a - l / 2, h, e), f(a + l / 2, h, e), .07, .07, SAM); for (const s of [-1, 1]) b.hop(f, a + s * (l / 2 - .2), .1, e, .06, h - .12, .06, SAM); }
    const P = TRUOT.slice(1).concat([TRUOT[0]]); b.lan(P.slice(1, 3), .1, 1.05, '#9aa0a2', { b: 2.4, ngang: 3 }); b.den.push([f(0, 0, 0)[0], f(0, 0, 0)[2], 13, [236, 240, 248], 0]); }
  // sân bóng rổ mini: nền xanh, vùng cấm cam, hai trụ rổ
  yield* nghi(); { const f = khung(b, [(RO[0][0] + RO[1][0]) / 2, (RO[0][1] + RO[1][1]) / 2], [(RO[2][0] + RO[3][0]) / 2, (RO[2][1] + RO[3][1]) / 2]), L = 11.4, W = 6.3, vz = (a, e, l, w) => b.hop(f, a, .1, e, l, .012, w, '#eef0ee'); for (const s of [-1, 1]) { vz(0, s * W, L * 2, .07); vz(s * L, 0, .07, W * 2); b.lat([[7, -2], [L, -2], [L, 2], [7, 2]].map(([a, e]) => { const p = f(a * s, 0, e * s); return [p[0], p[2]]; }), .108, NLAT.beton, '#b7572f'); vz(s * 7, 0, .07, 4);
      const R = cung(0, 0, 5.4, PI / 2, PI * 1.5, 16).map(([a, e]) => f(s * (L - .9 + a * 1), .115, e)); for (let i = 1; i < R.length; i++) b.th(R[i - 1], R[i], .07, .012, '#eef0ee'); b.hop(f, s * (L + .7), .1, 0, .7, .3, 1, SAM); b.hop(f, s * (L + .7), .1, 0, .16, 3.1, .16, SAM); b.th(f(s * (L + .7), 3.1, 0), f(s * (L - .5), 3.2, 0), .1, .1, SAM); b.hop(f, s * (L - .55), 2.75, 0, .05, 1.05, 1.8, '#f3f4f2'); b.hop(f, s * (L - .59), 2.95, 0, .03, .45, .6, '#c23a2c'); const q = f(s * (L - .85), 0, 0); b.tru(q[0], q[2], 3.02, 3.06, .23, .23, 12, '#d9541f', b.d, 0); b.c.push([f(s * (L + .7), 0, 0)[0], f(s * (L + .7), 0, 0)[2], .5, 3]); }
    vz(0, 0, .07, W * 2); }
  // sân tập ngoài trời: máy tập thép xanh; sân trẻ em: thú nhún, cầu trượt
  yield* nghi(); for (let i = 0; i < 7; i++) { const a = i * .9, f = b.F(-240.5 + cos(a) * 5, 2341 + sin(a) * 4.4, -sin(a), cos(a)), M = i & 1 ? '#1f6f8f' : '#2b8a57'; b.hop(f, 0, .1, 0, .1, 1.5, .1, M); b.th(f(0, 1.5, 0), f(.5, 1.25, 0), .06, .06, M); b.th(f(0, .5, -.3), f(0, .5, .3), .06, .06, M); b.hop(f, .1, .42, .34, .36, .05, .16, SAM); b.hop(f, .1, .42, -.34, .36, .05, .16, SAM); b.hop(f, .5, 1.22, 0, .06, .06, .7, '#d9b23a'); b.c.push([-240.5 + cos(a) * 5, 2341 + sin(a) * 4.4, .3, 1.5]); }
  { b.lat(cung(-239.2, 2323.6, 3.2, 0, PI * 2, 18), .112, NLAT.beton, '#d98a3c'); b.lat(cung(-242, 2318, 2.4, 0, PI * 2, 16), .112, NLAT.beton, '#4f9ab8'); const f = b.F(-240.8, 2323, .3, .95); for (const e of [-.6, .6]) for (const a of [-.6, .6]) b.hop(f, a, .1, e, .1, 2.4, .1, '#d9b23a'); b.hop(f, 0, 1.2, 0, 1.3, .1, 1.3, '#2f78b8'); b.mai2(f, .9, .9, 2.4, .6, { m: '#c23a2c' }); b.tam([f(.6, 1.25, -.35), f(.6, 1.25, .35), f(2.9, .2, .35), f(2.9, .2, -.35)], '#e0b431', f(1, -5, 0), 1); for (const e of [-.38, .38]) b.th(f(.6, 1.4, e), f(2.9, .35, e), .06, .2, '#c98f1f'); b.c.push([-240.8, 2323, .9, 2.4]);
    for (const [x, z, m] of [[-242.6, 2317.2, '#3f9a5a'], [-241, 2316, '#d9412f'], [-243, 2319.4, '#e0b431']]) { b.tru(x, z, .1, .45, .1, .1, 6, '#8f9492'); b.hop(b.F(x, z, .7, .7), 0, .45, 0, .75, .34, .24, m); b.hop(b.F(x, z, .7, .7), .34, .72, 0, .24, .3, .2, m); b.c.push([x, z, .35, .8]); } }
  // sân nhựa hình hòn sỏi: xe đạp trẻ em, vạch vui; cột đèn sân cỏ cao 14 m
  yield* nghi(); for (const [x, z, ux, uz] of [[-371.5, 2446, -1, 0], [-368.5, 2512, -.9, -.4], [-498, 2442, .9, .3], [-500, 2556, .9, -.3]]) { b.tru(x, z, 0, 14, .17, .1, 8, '#b9bdbc'); const f = b.F(x, z, -uz, ux); for (const a of [-1, 0, 1]) { b.hop(f, a * .8, 13.6, -.25, .6, .5, .2, '#3b4043'); b.hop(f, a * .8, 13.65, -.37, .5, .4, .03, NEO, b.k); } b.c.push([x, z, .25, 14]); b.den.push([x + ux * 14, z + uz * 14, 30, [236, 240, 250], 0]); }
  // người: tập, chơi, đi dạo, ngồi cỏ
  if (!daDat) { daDat = 1; const L = []; for (let i = 0; i < 26; i++) { const x = -484 + h1(i) * 108, z = 2396 + h1(i + 40) * 170; if (x < -462 && z < 2440) continue; const k = 1 + floor(h1(i + 9) * 3); for (let j = 0; j < k; j++) L.push([x + cos(j * 2.1) * .8, z + sin(j * 2.1) * .8, -j * 2.1 + PI * .5 + PI, i % 3 ? ROW.dat + (i + j) % 3 : ROW.stand + (j & 1), CHIEU, 0]); }
    for (let i = 0; i < 5; i++) L.push([-240.5 + cos(i * .9) * 4.2, 2341 + sin(i * .9) * 3.7, h1(i) * 6, ROW.stand + (i & 1), CHIEU]); for (const [x, z, a] of [[-292, 2362, 2], [-281, 2367, 4], [-287, 2356, .5], [-303, 2372, 1], [-296, 2368, 4.2], [-377, 2381, 2.2], [-354, 2384, .7], [-352, 2386, 3.6], [-268, 2312, 1.5], [-262, 2325, 4]]) L.push([x, z, a, ROW.stand + (x & 1), CHIEU]); nguoi(L); }
});

/* ---------- 2. Nhà pickleball có mái: 6 sân, mái pin mặt trời, vách xanh ---------- */
const hallXa = b => { const R = vongNgoai(HALL); b.phao(R, 6.1, [[0, 0], [.35, 0], [.35, 1.7], [0, 1.7]], XANH); b.nen(b.d, noiVong(R, .3), 7.75, '#23293a'); };
moc(MOC, 'tt-st-pickleball', -330, 2404, 40, b => { hallXa(b); for (const p of HALL) b.tru(p[0], p[1], 0, 6.1, .15, .15, 6, THEP); b.nen(b.d, HALL, .12, '#2f6da8'); }, function* (b) {
  const R = vongNgoai(HALL), f = khung(b, [(HALL[0][0] + HALL[1][0]) / 2, (HALL[0][1] + HALL[1][1]) / 2], [(HALL[2][0] + HALL[3][0]) / 2, (HALL[2][1] + HALL[3][1]) / 2]), L = 59, W = 20; b.lat(HALL, .1, NLAT.beton, '#4a8a6a'); hallXa(b); yield* nghi();
  // sân: 6 sân xanh lam trên nền xanh lá
  for (let i = 0; i < 6; i++) { const a = -L / 2 + 5 + i * 9.8, g = b.F(f(a, 0, 0)[0], f(a, 0, 0)[2], f.ux, f.uz); b.hop(g, 0, .08, 0, 6.1, .035, 13.4, '#3a6ea6'); for (const s of [-1, 1]) { b.hop(g, s * 3.02, .112, 0, .06, .01, 13.4, '#f1f2ef'); b.hop(g, 0, .112, s * 6.67, 6.1, .01, .06, '#f1f2ef'); b.hop(g, 0, .112, s * 2.13, 6.1, .01, .06, '#f1f2ef'); b.hop(g, 0, .112, s * 4.4, .06, .01, 4.5, '#f1f2ef'); b.hop(g, s * 3.35, .1, 0, .07, .98, .07, SAM); } b.hop(g, 0, .28, 0, 6.6, .68, .025, '#4a5153'); b.hop(g, 0, .94, 0, 6.6, .06, .05, '#f3f3f0'); b.doan(g, [[-3.3, 0], [3.3, 0]], 0, 1, 0); }
  // khung thép, dầm, đèn, lưới bao
  yield* nghi(); for (let i = 0; i <= 6; i++) { const a = -L / 2 + i * L / 6; for (const s of [-1, 1]) { b.hop(f, a, .05, s * W / 2, .28, 6.2, .28, '#e3e5e3'); const p = f(a, 0, s * W / 2); b.c.push([p[0], p[2], .25, 6]); } b.hop(f, a, 5.7, 0, .22, .5, W, '#e3e5e3'); if (i < 6) { b.hop(f, a + L / 12, 5.85, 0, .5, .12, 3, NEO, b.k); for (const s of [-1, 1]) b.hop(f, a + L / 12, 5.85, s * 6, .5, .12, 3, NEO, b.k); const p = f(a + L / 12, 0, 0); b.den.push([p[0], p[2], 12, [236, 242, 252], 0]); } }
  yield* nghi(); b.nen(b.d, noiVong(R, .2), 6.12, '#c9ccca'); { const n = noiVong(R, .1), id = n.map(p => b.d.v(p[0], 6.08, p[1], 0, -1, 0, { color: mau('#b9bcba') })); b.d.i.push(id[0], id[1], id[2], id[0], id[2], id[3], id[0], id[2], id[1], id[0], id[3], id[2]); }
  for (const s of [-1, 1]) { const P = [-L / 2 + .3, -L / 6, L / 6, L / 2 - .3].map(a => { const p = f(a, 0, s * W / 2); return [p[0], p[2]]; }); b.lan(P, .05, 2.4, '#3c4a52', { b: 3.2, ngang: 4 }); } for (const s of [-1, 1]) b.lan([-W / 2 + .3, -1.6].map(e => { const p = f(s * L / 2, 0, e); return [p[0], p[2]]; }), .05, 2.4, '#3c4a52', { b: 3, ngang: 4 });
  // mái: tấm pin mặt trời xếp hàng
  yield* nghi(); for (let i = 0; i < 12; i++) for (const e of [-6.6, -2.2, 2.2, 6.6]) { const a = -L / 2 + 2.6 + i * 4.9, q = [f(a - 2.3, 7.95, e - 2), f(a + 2.3, 7.95, e - 2), f(a + 2.3, 8.25, e + 2), f(a - 2.3, 8.25, e + 2)]; b.tam(q, i + e & 1 ? '#1a2440' : '#1d2947', f(a, 0, e)); }
  yield* nghi(); for (let i = 0; i < R.length; i++) { const g = b.T(R[i], R[(i + 1) % 4], 0); if (g.L > 40) { b.chu(g, g.L * .5, 6.32, .37, 9, 'tt-st-ten2', { s: 1.3 }); b.chu(g, g.L * .17, 6.42, .37, 6.4, 'tt-st-pick', { s: 1.1 }); b.chu(g, g.L * .83, 6.42, .37, 6.4, 'tt-st-pick', { s: 1.1 }); } else b.chu(g, g.L * .5, 6.32, .37, 9, 'tt-st-ten2', { s: 1.3 }); }
  nguoi([[-3, -4, 0], [-1.5, 4, PI], [6.6, -5, 0], [9, 4.6, PI], [17, -4.4, .2], [15.2, 5.2, 3.3], [-14, 4.6, PI], [-16, -4, 0], [-26, 3, PI]].map(([a, e, g], i) => { const p = f(a, 0, e); return [p[0], p[2], g + Math.atan2(-f.uz, f.ux), ROW.stand + (i & 1), CHIEU]; }));
});

/* ---------- 3. GS25, Cafe25: mái bay sẫm, vách kính, bảng xanh trên mái; trước cửa có bàn ghế ---------- */
const gsXa = b => { const R = vongNgoai(noiVong(vongNgoai(GS), 2.2)); b.phao(R, 3.35, [[0, 0], [.1, .42]], '#3b3632'); b.nen(b.d, noiVong(R, .1), 3.77, '#6d9a9a'); const f = b.F(-352, 2457, -.19, .98); b.hop(f, 1, 3.77, 0, 20, 1.5, .5, XANH); b.hop(f, 1, 4.1, 0, 20.1, .28, .56, '#4fc3dc'); };
moc(MOC, 'tt-st-gs25', -351, 2458, 28, b => { gsXa(b); b.vachVong(GS, .1, 3.35, { m: '#5b6d70', khung: '#d8cfbd', o: 2.4, t: 3.3, nep: .12, san: .3, sang: .9 }); }, function* (b) {
  const R = vongNgoai(GS); b.lat(noiVong(R, 3.6), .11, NLAT.beton, '#cfccc1'); b.lat(R, .16, NLAT.terrazzo, '#d9d6cc'); gsXa(b); { const S = noiVong(R, 2.2), id = S.map(p => b.d.v(p[0], 3.34, p[1], 0, -1, 0, { color: mau('#8a6a4c') })); for (let i = 1; i < S.length - 1; i++) b.d.i.push(id[0], id[i], id[i + 1], id[0], id[i + 1], id[i]); } yield* nghi();
  for (let i = 0; i < R.length; i++) { const f = b.T(R[i], R[(i + 1) % R.length]); if (f.L > 20) { b.vach([f(0, 0, 0)[0], f(0, 0, 0)[2]], [f(f.L * .62, 0, 0)[0], f(f.L * .62, 0, 0)[2]], .16, 3.35, { m: '#6d7f80', khung: '#3a3f42', o: 1.6, t: 3.2, nep: .07, san: .12, sang: 1 }); b.tuong(f, f.L * .62, f.L, .1, 3.35, { m: '#d9c9a8', k: KT.voi }); for (const e of [.2, .5]) b.hop(f, f.L * e, .16, .03, 1.9, 2.5, .05, '#8fb0b4', b.k); b.hop(f, f.L * .35, 2.75, .06, f.L * .6, .5, .08, XANH); b.chu(f, f.L * .2, 2.84, .11, 2.4, 'tt-st-ff', { s: 1.4 }); b.chu(f, f.L * .5, 2.81, .11, 1.7, 'tt-st-cafe', { s: 1.4 }); b.chu(f, f.L * .8, 1.55, .03, 2.6, 'tt-st-gs', { s: 1.4, m: '#1f5fa8' }); } else b.vach(R[i], R[(i + 1) % R.length], .16, 3.35, { m: '#6d7f80', khung: '#3a3f42', o: 1.7, t: 3.2, nep: .07, san: .12, sang: 1 }); }
  yield* nghi(); { const f = b.F(-352, 2457, -.19, .98); for (const s of [-1, 1]) { const g = b.F(f(1, 0, s * .27)[0], f(1, 0, s * .27)[2], f.ux * s, f.uz * s); g.n = [-g.uz, g.ux]; g.L = 1; b.chu(g, 0, 3.9, .02, 4.2, 'tt-st-gs', { s: 1.8 }); b.chu(g, -6.6, 4.12, .02, 3.2, 'tt-st-cafe', { s: 1.5 }); } } b.vong(R, 0, 3.4); b.den.push([-357, 2458, 13, [220, 236, 255], 0], [-342, 2458, 13, [220, 236, 255], 0]);
  yield* nghi(); const L = []; for (const [x, z, k] of [[-364, 2448, 0], [-366.5, 2453, 1], [-365.5, 2459, 0], [-368, 2464, 1], [-342, 2453, 1], [-343.6, 2460, 0], [-345.5, 2466, 1]]) { b.tru(x, z, .1, .74, .05, .05, 6, SAM); b.tru(x, z, .74, .78, .42, .42, 12, TRANG); for (let j = 0; j < 3; j++) { const a = j * 2.1 + x, X = x + cos(a) * .72, Z = z + sin(a) * .72, g = b.F(X, Z, cos(a), sin(a)); b.hop(g, 0, .1, 0, .4, .36, .4, '#50565a'); b.hop(g, .18, .46, 0, .05, .42, .4, '#50565a'); if (h1(x + j) < .5) L.push([X, Z, Math.atan2(-cos(a), -sin(a)), ROW.sit + (j & 1), NGAY]); } if (k) { b.tru(x, z, .78, 2.5, .03, .03, 6, '#c9ccca'); b.tru(x, z, 2.2, 2.75, 1.3, .06, 8, '#1f5fa8'); } b.c.push([x, z, .45, .8]); } nguoi(L);
});

/* ---------- 4. Bãi xe: vạch, chốt vào, rào sọc vàng, xe máy ---------- */
moc(MOC, 'tt-st-baixe', -290, 2410, 90, null, function* (b, K) {
  const f = b.T([-206, 2356], [-318, 2426]), N = 22; for (let i = 0; i < N; i++) { const a = 14 + i * 4.6; for (const [h, l] of [[-2, 5], [8.4, 5]]) { const p = f(a, .068, h), q = f(a, .068, h + l); if (a > 84 && h > 0) continue; b.th(p, q, .11, .012, '#eceae2'); } if (i % 4 === 0) yield* nghi(); }
  // chốt vào ra: chòi kính mái trắng, rào sọc vàng đen, biển P
  { const g = b.F(-322.5, 2447, .55, -.83); b.hop(g, 0, .06, 0, 2.2, .15, 1.6, '#b9b6ac'); b.hop(g, 0, .2, 0, 1.6, 1, 1.2, '#8f9492'); b.hop(g, 0, 1.2, 0, 1.56, 1.2, 1.16, '#7f979c', b.k); b.hop(g, 0, 2.4, 0, 3.4, .2, 2.6, '#f0f0eb'); b.chan(g, -1.1, 1.1, -.8, .8, 0, 2.4); for (const s of [-1, 1]) { b.hop(g, 1.6 * s, .06, 0, .22, 1, .22, '#d9a51e'); for (let i = 0; i < 8; i++) b.hop(g, s * (1.8 + i * .42), .98, 0, .42, .09, .06, i & 1 ? '#23262a' : '#e0b02a'); } b.den.push([-322.5, 2447, 10, [255, 240, 214], 0]); const h = b.T([-325.5, 2449.5], [-326.2, 2448.5]); b.chu(h, h.L / 2, 1.2, .04, .75, 'tt-st-bai', { s: .8 }); b.chu(b.T([-326.2, 2448.5], [-325.5, 2449.5]), h.L / 2, 1.2, .04, .75, 'tt-st-bai', { s: .8 }); b.hop(h, h.L / 2, 0, 0, .06, 1.2, .06, SAM); }
  yield* nghi(); { const A = [], g = b.F(-333, 2474, -.35, -.94); for (let i = 0; i < 9; i++) A.push(g(i * 2.1 - 8.4, 0, 0)); for (let i = 0; i < A.length; i++) { const q = b.F(A[i][0], A[i][2], g.ux, g.uz); for (const y of [.25, .95]) b.hop(q, 0, y, 0, 1.9, .06, .06, '#e0b02a'); for (const a of [-.9, -.3, .3, .9]) b.hop(q, a, .05, 0, .06, .95, .06, a > .5 || a < -.5 ? '#23262a' : '#e0b02a'); } b.r.push([A[0][0], A[0][2], A[8][0], A[8][2], 0, 1]); }
  // cổng chữ: khung thấp ghi tên công viên sát đường
  yield* nghi(); { const h = b.T([-343.5, 2499], [-334.8, 2486.6]); b.hop(h, h.L / 2, .05, 0, h.L * .9, .35, .5, '#c3c0b5'); b.chu(h, h.L / 2, .42, .1, h.L * .86, 'tt-st-ten', { s: 1.6, hh: 1.25 }); b.chu(b.T([-334.8, 2486.6], [-343.5, 2499]), h.L / 2, .42, .1, h.L * .86, 'tt-st-ten', { s: 1.6, hh: 1.25 }); b.r.push([-343.5, 2499, -334.8, 2486.6, 0, 1.2]); }
});

/* ---------- 5. The Commons: mê cung cây xén, lều trắng đỏ xanh ven sông, bàn gỗ ---------- */
moc(MOC, 'tt-commons', -352, 2226, 48, b => { for (let i = 0; i < 7; i++) { const x = -372 + i * 7.4, z = 2222 - i * 4.4; b.tru(x, z, 2.2, 3.6, 2.6, .15, 4, ['#e9e7df', '#b9453a', '#3f78a8'][i % 3]); } }, function* (b) {
  const g = b.F(-346, 2234, .86, -.5), D = [ // tường mê cung theo lưới 2,2 m: [a0, b0, a1, b1]
    [-5, -4, 4, -4], [-5, 4, -1, 4], [1, 4, 5, 4], [-5, -4, -5, 4], [5, -3, 5, 4], [-3, -2, 3, -2], [-3, -2, -3, 2], [-3, 2, 1, 2], [3, -2, 3, 1], [-1, 0, 3, 0], [-1, 0, -1, 2], [1, 2, 1, 4], [4, -4, 4, -3], [-4, 0, -3, 0], [3, 3, 5, 3]];
  for (const [i, [a0, b0, a1, b1]] of D.entries()) { const k = 1.7, A = g(a0 * k, 0, b0 * k), B = g(a1 * k, 0, b1 * k), L = hypot(B[0] - A[0], B[2] - A[2]); b.xen(b.F(A[0], A[2], (B[0] - A[0]) / L, (B[2] - A[2]) / L), -.3, L + .3, 0, .7, 1.25); b.r.push([A[0], A[2], B[0], B[2], 0, 1.3]); if (i % 3 === 2) yield* nghi(); }
  b.nen(b.d, [[-10.5, -8.6], [10.5, -8.6], [10.5, 8.6], [-10.5, 8.6]].map(([a, e]) => { const p = g(a, 0, e); return [p[0], p[2]]; }), .055, '#b5a98c');
  for (let i = 0; i < 7; i++) { const x = -372 + i * 7.4, z = 2222 - i * 4.4, m = ['#efede5', '#b9453a', '#3f78a8'][i % 3], q = b.F(x, z, .86, -.5); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.hop(q, s * 1.8, 0, t * 1.8, .07, 2.3, .07, THEP); const p = q(s * 1.8, 0, t * 1.8); b.c.push([p[0], p[2], .1, 2.3]); } b.mai(q, 2, 2, 2.2, 1.4, { rl: 0, lom: .3, m, bo: m, duoi: '#d8d6cd', ns: 1, nt: 2 }); b.hop(q, 0, .05, 0, 1.8, .7, .8, '#8a6242'); if (i % 2) b.den.push([x, z, 8, [255, 214, 150], 0]); if (i % 3 === 2) yield* nghi(); }
  { const h = b.T([-337.5, 2246.5], [-332.6, 2243.8]); for (const a of [.3, h.L - .3]) b.hop(h, a, 0, 0, .14, 2.6, .14, '#5b3f2a'); b.chu(h, h.L / 2, 1.75, .04, h.L - .3, 'tt-st-com', { s: 1.2 }); b.chu(b.T([-332.6, 2243.8], [-337.5, 2246.5]), h.L / 2, 1.75, .04, h.L - .3, 'tt-st-com', { s: 1.2 }); }
  for (const [x, z] of [[-362, 2236], [-366, 2241], [-331, 2222], [-326, 2226]]) { const q = b.F(x, z, .86, -.5); b.hop(q, 0, .7, 0, 1.8, .07, .8, '#8a6242'); for (const e of [-.7, .7]) b.hop(q, 0, .4, e, 1.8, .06, .3, '#8a6242'); for (const a of [-.7, .7]) b.hop(q, a, .05, 0, .08, .68, 1.5, '#6a4a30'); b.c.push([x, z, .8, .8]); }
  nguoi([[-346, 2234, 1, ROW.stand, CHIEU], [-349, 2231, 4, ROW.stand2, CHIEU], [-362, 2234.6, 0, ROW.stand, CHIEU], [-329, 2220, 2, ROW.stand2, CHIEU], [-356, 2227, 5, ROW.dat, CHIEU], [-355, 2226, 2, ROW.dat + 1, CHIEU]]);
});

/* ---------- 6. Bãi tập kết dưới chân cầu Ba Son: rào tôn, bạt xanh, ống ---------- */
moc(MOC, 'tt-st-taket', -550, 2534, 40, null, function* (b, K) {
  const R = V('-566 2516 -560 2512 -534 2538 -546 2554 -568 2540'); for (let i = 0; i < R.length - 1; i++) { const f = b.T(R[i], R[i + 1]); b.hop(f, f.L / 2, 0, 0, f.L, 2, .06, i & 1 ? '#8fa3a8' : '#a9b4b2'); b.r.push([...R[i], ...R[i + 1], 0, 2]); }
  for (const [x, z, l, w, m] of [[-556, 2528, 9, 5, '#2f5fa8'], [-548, 2538, 8, 4.6, '#3a6fb4'], [-560, 2536, 6, 4, '#8f8a7c']]) { const f = b.F(x, z, .7, .71); b.mai2(f, l / 2, w / 2, 1.1, .7, { m, bo: m, duoi: '#6d7074' }); b.hop(f, 0, 0, 0, l * .8, 1.1, w * .7, '#7d7a70'); b.chan(f, -l / 2, l / 2, -w / 2, w / 2, 0, 1.6); }
  yield* nghi(); for (let i = 0; i < 6; i++) { const f = b.F(-541, 2528 + i * .9, .7, .71); b.th(f(-3, .35 + (i % 2) * .3, 0), f(3, .35 + (i % 2) * .3, 0), .5, .5, i % 3 ? '#7a6a58' : '#d1a63a'); } b.chan(b.F(-541, 2530.4, .7, .71), -3.2, 3.2, -2.4, 2.8, 0, 1);
});
