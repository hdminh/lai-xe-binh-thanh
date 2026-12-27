// Gói duong-sat: đường sắt Bắc - Nam qua Thủ Đức, từ chân cầu Bình Lợi qua ga Bình Triệu, cầu Gò Dưa tới cầu vượt Sóng Thần. Tim ray theo OSM.
// Khổ 1 m, đá ba lát, tà vẹt bê tông; chỗ cắt đường thì ray chìm trong nhựa, có cần chắn và chòi gác. Chưa có tàu chạy. Vị trí chòi, cần chắn, nhà ga nhỏ là ước lượng.
import { moc, nghi, bien, V } from './bo.js';
import { trenDuong } from '../../data.js';
const MOC = []; export default MOC;
const { hypot, max, min, ceil, round } = Math;
bien('ds-dung', 'DỪNG LẠI', { w: 130, h: 34, font: '800 26px "Be Vietnam Pro",Arial,sans-serif', m: '#ffffff', nen: '#c2262b' });
const R = V('-324.2 -2693.5 -231.9 -2715.2 305.4 -2847.0 341.5 -2856.5 376.0 -2866.4 410.2 -2876.9 439.6 -2886.7 455.0 -2892.4 485.6 -2904.9 502.2 -2912.2 540.2 -2929.8 557.3 -2938.3 590.9 -2956.8 608.7 -2966.9 626.1 -2977.5 644.7 -2989.6 663.0 -3002.0 683.9 -3017.0 707.7 -3034.9 730.4 -3052.7 1623.8 -3789.6 1735.5 -3883.4 1759.0 -3900.5 1811.3 -3935.1 1858.2 -3962.0 1884.8 -3976.2 1913.4 -3990.7 1935.0 -4000.8 1956.9 -4010.4 1984.2 -4021.5 2010.1 -4031.0 2033.8 -4039.3 2055.9 -4046.4 2090.2 -4056.9 2106.6 -4061.3 2414.2 -4141.1 2506.1 -4164.7 2777.2 -4232.2 2801.1 -4239.0 2824.6 -4246.8 2847.9 -4255.5 2864.1 -4262.3 2880.0 -4269.5 2895.8 -4277.2 2909.9 -4284.6 2923.8 -4292.6 2938.7 -4302.1 2953.3 -4312.1 2974.4 -4328.0 2994.6 -4345.2 3023.2 -4372.4 3034.6 -4384.6 3056.3 -4409.9 3067.4 -4424.9 3077.9 -4440.3 3087.7 -4455.8 3220.1 -4685.2 3325.6 -4871.8 3446.6 -5078.5 3786.9 -5666.4 3793.5 -5682.1 3810.3 -5726.1 3816.0 -5743.8 3820.4 -5759.7 3823.7 -5773.7 3826.4 -5787.8 3829.4 -5810.4 3831.8 -5833.1 3834.8 -5876.8 3837.1 -6051.8 3856.0 -6783.1 3857.3 -6802.4 3859.0 -6819.5 3864.1 -6858.1 3866.4 -6880.4 3867.8 -6902.7 3897.0 -8025.4 3895.8 -8033.7');
const NGANG = [[-232, -2715], [626, -2978], [1146, -3395], [1759, -3901], [3130, -4529], [3308, -4840], [3447, -5078], [3789, -5671], [3837, -6052], [3875, -7174]]; // chỗ cắt đường
const cum = [0]; for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
const DAI = cum.at(-1), at = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const a = R[i - 1], b = R[i], l = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const cao = s => .22 + 1.0 * max(0, 1 - s / 60); // nối xuống từ mặt cầu sắt
const CAU = [[2466, -4155, 62], [3503, -5175, 0]].filter(q => q[2]); // cầu Gò Dưa: dầm thép trên rạch
function day(b, s0, s1, gan) {
  const n = ceil((s1 - s0) / (gan ? 6 : 24)), Q = Array.from({ length: n + 1 }, (_, i) => { const s = s0 + (s1 - s0) * i / n; return [...at(s), cao(s), s]; }), P = (q, t, y) => [q[0] - q[3] * t, y, q[1] + q[2] * t];
  for (let i = 1; i <= n; i++) {
    const A = Q[i - 1], B = Q[i], duong = [A, B, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]].some(q => trenDuong(q[0], q[1]) > -.4), cau = CAU.some(c => hypot(A[0] - c[0], A[1] - c[1]) < c[2]), tu = [(A[0] + B[0]) / 2, -9, (A[1] + B[1]) / 2], ya = duong ? .03 : A[4], yb = duong ? .03 : B[4];
    if (cau) { b.tam([P(A, -1.9, ya), P(A, 1.9, ya), P(B, 1.9, yb), P(B, -1.9, yb)], '#77736a', tu, 1); if (gan) for (const e of [-1.9, 1.9]) b.th(P(A, e, ya - .5), P(B, e, yb - .5), .4, 1.1, '#5f7f86'); }
    else if (!duong) { b.tam([P(A, -1.5, ya), P(A, 1.5, ya), P(B, 1.5, yb), P(B, -1.5, yb)], '#8b847a', tu, 1); if (gan) for (const e of [-1, 1]) b.tam([P(A, e * 1.5, ya), P(B, e * 1.5, yb), P(B, e * (2.3 + yb * .8), -.02), P(A, e * (2.3 + ya * .8), -.02)], '#7d766c', tu, 1); }
    for (const e of [-.53, .53]) gan ? b.th(P(A, e, ya + (duong ? -.03 : .19)), P(B, e, yb + (duong ? -.03 : .19)), .07, .12, duong ? '#8f8f8d' : '#6e5b4e') : b.tam([P(A, e - .05, ya + .1), P(A, e + .05, ya + .1), P(B, e + .05, yb + .1), P(B, e - .05, yb + .1)], '#75655a', tu, 1);
    if (gan && !duong) for (let k = 0; k < 9; k++) { const t = (k + .5) / 9, x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t; b.hop(b.F(x, z, A[2], A[3]), 0, ya + (yb - ya) * t - .06, 0, .22, .16, 1.95, '#a19c92'); }
  }
}
function chan(b, x, z) { // cần chắn hai phía, chòi gác
  let s = 0, bd = 1e9; for (let k = 0; k <= DAI; k += 4) { const q = at(k), d = hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; s = k; } } const q = at(s); if (bd > 14) return; const f = b.F(q[0], q[1], q[2], q[3]);
  let a0 = 0, a1 = 0; const trong = a => { const p = f(a, 0, 3.4); return trenDuong(p[0], p[2]) > -.2; }; while (a0 > -16 && trong(a0 - .5)) a0 -= .5; while (a1 < 16 && trong(a1 + .5)) a1 += .5; if (a1 - a0 < 3) return;
  for (const e of [-1, 1]) { const g = e > 0 ? a0 - .7 : a1 + .7, L = min(9, (a1 - a0) + 1), h = e > 0 ? 1 : -1; b.hop(f, g, 0, e * 3.6, .5, 1.1, .5, '#d7d9d6'); const m = 7; for (let i = 0; i < m; i++) b.th(f(g + h * L * i / m * .42, 1 + L * i / m * .9, e * 3.6), f(g + h * L * (i + 1) / m * .42, 1 + L * (i + 1) / m * .9, e * 3.6), .1, .12, i & 1 ? '#c2262b' : '#f3f2ee'); b.hop(f, g - h * .9, 0, e * 4.2, .12, 3, .12, '#8f9294'); const k = f(g - h * .9, 0, e * 4.2), u = b.F(k[0], k[2], e > 0 ? -q[3] : q[3], e > 0 ? q[2] : -q[2]); b.hop(u, 0, 2.5, 0, .1, .5, 1.6, '#c2262b'); b.r.push([...[f(g, 0, e * 3.3), f(g, 0, e * 3.9)].flatMap(p => [p[0], p[2]]), -1, 1.2]); }
  b.hop(f, a1 + 3.2, 0, 3.9, 2.4, 2.6, 2.2, '#e6dfc9'); b.hop(f, a1 + 3.2, 2.6, 3.9, 3, .16, 2.8, '#7d8b92'); b.hop(f, a1 + 3.2, 1.1, 2.78, 1.4, .9, .06, '#33454e'); b.chan(f, a1 + 2, a1 + 4.4, 2.8, 5, -1, 2.6);
}
const n = round(DAI / 257);
for (let i = 0; i < n; i++) {
  const s0 = DAI * i / n, s1 = DAI * (i + 1) / n, m = at((s0 + s1) / 2), ga = i === 1, G = NGANG.filter(q => { let bd = 1e9, bs = 0; for (let s = s0; s < s1; s += 6) { const p = at(s), d = hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bs = s; } } return bd < 9 && bs >= s0 && bs < s1; });
  moc(MOC, 'ray-' + (i + 1), +m[0].toFixed(1), +m[1].toFixed(1), 140, b => { day(b, s0, s1, 0); }, function* (b) {
    for (let s = s0; s < s1 - 1; s += 65) { day(b, s, min(s1, s + 65), 1); yield* nghi(); } for (const q of G) chan(b, ...q);
    void ga; // nhà ga Bình Triệu do td-binhtrieu.js dựng
  });
}
