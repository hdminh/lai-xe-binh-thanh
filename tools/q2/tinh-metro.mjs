// Tính bảng số cho đoạn metro số 1 trên cao từ Phước Long tới Suối Tiên (game/js/q2/moc/ga.js): tâm và hướng ga, cầu đi bộ, chỗ đặt trụ.
//   node tools/q2/tinh-metro.mjs        in ra các bảng để chép vào ga.js, ghi vòng dọn nhà cây moc-ga-td.json; cần tools/.tam/q2/duong.json có mặt đường
// Trụ cách nhau 36 m; trụ nào rơi vào lòng đường thì dịch dọc tuyến tới 13 m, rồi lệch ngang tới 3 m, hết chỗ thì bỏ. Cầu đi bộ, thang lấy từ OSM.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), docJ = f => JSON.parse(fs.readFileSync(path.join(GOC, f), 'utf8'));
const un = a => { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 100, z / 100]); } return o; }, hyp = Math.hypot, lerp = (a, b, t) => a + (b - a) * t;
export const KEO = 170; // kéo ray quá ga Suối Tiên về phía depot (m), cho tàu có chỗ đỗ hết đoàn; bằng KEO trong game/js/data.js
const M = Object.assign({}, ...docJ('game/data/meta.json')), dai = l => l.reduce((s, p, i) => i ? s + hyp(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
const RT = M.metro.map(un).sort((p, q) => dai(q) - dai(p)).slice(0, 2).sort((p, q) => (p[0][0] < p.at(-1)[0]) - (q[0][0] < q.at(-1)[0]));
const l = RT[0], o = RT[1], cum = [0]; for (let i = 1; i < l.length; i++) cum.push(cum[i - 1] + hyp(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
{ const a = l[0], b = l[1], L = hyp(a[0] - b[0], a[1] - b[1]), e = [a[0] + (a[0] - b[0]) / L * KEO, a[1] + (a[1] - b[1]) / L * KEO]; l.unshift(e); cum.unshift(-KEO); const c = o.at(-1), d = o.at(-2), D = hyp(c[0] - d[0], c[1] - d[1]); o.push([c[0] + (c[0] - d[0]) / D * KEO, c[1] + (c[1] - d[1]) / D * KEO]); }
const P = s => { let h = 1; while (h < cum.length - 1 && cum[h] < s) h++; const t = (s - cum[h - 1]) / (cum[h] - cum[h - 1] || 1); return [lerp(l[h - 1][0], l[h][0], t), lerp(l[h - 1][1], l[h][1], t)]; };
const at = s => { const p = P(s), a = P(s - 6), b = P(s + 6), L = hyp(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let m = 1e9, q = 4; for (let j = 1; j < o.length; j++) { const c = o[j - 1], d = o[j], X = d[0] - c[0], Z = d[1] - c[1], t = Math.max(0, Math.min(1, ((p[0] - c[0]) * X + (p[1] - c[1]) * Z) / (X * X + Z * Z || 1))), e = c[0] + X * t - p[0], f = c[1] + Z * t - p[1], D = hyp(e, f); if (D < m) { m = D; q = -e * uz + f * ux; } } return [p[0], p[1], ux, uz, q]; };
const tim = q => [q[0] - q[3] * q[4] / 2, q[1] + q[2] * q[4] / 2];
// lòng đường
const D = JSON.parse(fs.readFileSync(path.join(GOC, 'tools/.tam/q2/duong.json'), 'utf8')), DG = D.dat.r.map(p => p.map(un)), O = 40, G = new Map();
for (const p of DG) for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; for (let k = Math.floor(Math.min(a[1], b[1]) / O); k <= Math.floor(Math.max(a[1], b[1]) / O); k++) (G.get(k) || G.set(k, []).get(k)).push(a, b); }
const trong = (x, z) => { const L = G.get(Math.floor(z / O)); let c = false; if (L) for (let i = 0; i < L.length; i += 2) { const a = L[i], b = L[i + 1]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const vuong = (x, z, r) => { if (trong(x, z)) return true; for (let k = 0; k < 8; k++) if (trong(x + Math.cos(k * .785) * r, z + Math.sin(k * .785) * r)) return true; return false; };

const GA = [['pl', 'Phước Long', 9152], ['bth', 'Bình Thái', 7757], ['tdc', 'Thủ Đức', 6016], ['cnc', 'Khu Công nghệ cao', 3641], ['dq', 'Đại học Quốc gia', 2066], ['st', 'Bến xe Suối Tiên', 8]];
// cầu đi bộ trong trục ga: [[đỉnh], [thang: đỉnh, chân]], theo way OSM 1275876724, 1275863246, 719482082, 1275863249, 1424925870 và các way steps nối vào
const CAU = {
  pl: [[[[-44, 11.7], [-43.2, 95.5], [-43, 111.6]], [[1, -61, 94], [1, -24.1, 97], [2, -61.5, 110.4], [2, -24.3, 112.8]]]],
  bth: [[[[-46.7, 11.7], [-46.9, 101.3], [-46.9, 128.3]], [[1, -28.6, 101.5], [2, -28.6, 128.3]]]],
  tdc: [[[[-41.9, 11.7], [-41.8, 91.4]], [[1, -64.3, 90.7], [1, -21.5, 92]]]],
  cnc: [[[[-36, 11.7], [-35.3, 61.7], [-35, 83.5]], [[1, -12.2, 61.5], [2, -11.9, 83.4], [2, -57.7, 83.7]]]],
  dq: [[[[-29.7, 11.7], [-29.6, 59.4], [24.8, 60], [25.2, 81.2]], [[3, 45.6, 81.5], [3, 4.7, 80.9]]], [[[-29.7, -11.7], [-29.8, -30.3]], [[1, -49.7, -30.2], [1, -9.8, -30.3]]]],
  st: [],
};
const f1 = v => +v.toFixed(1), S = [];
for (const [id, ten, s] of GA) {
  const q = at(s), c = tim(q), a = at(s - 60), b = at(s + 60), A = tim(a), B = tim(b), L = hyp(A[0] - B[0], A[1] - B[1]), u = [(A[0] - B[0]) / L, (A[1] - B[1]) / L], Q = (S, T) => [c[0] + u[0] * S - u[1] * T, c[1] + u[1] * S + u[0] * T];
  let n = 0, tot = 0; const che = []; for (let S = -66; S <= 66; S += 2) for (let T = -11.5; T <= 11.5; T += 1) { tot++; if (trong(...Q(S, T))) { n++; che.push([S, T]); } }
  const C = CAU[id].map(([P, ng]) => { const tru = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = hyp(b[0] - a[0], b[1] - a[1]); for (let d = i === 1 ? 6 : 8; d < L - 3;) { let ok = null; for (const e of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6]) { const g = d + e; if (g < 3 || g > L - 2) continue; if (!vuong(...Q(lerp(a[0], b[0], g / L), lerp(a[1], b[1], g / L)), .8)) { ok = g; break; } } if (ok) { tru.push([i, f1(ok)]); d = ok + 15; } else d += 4; } } const chan = ng.map(g => [g[1], g[2], vuong(...Q(g[1], g[2]), .5) ? 'TRONG ĐƯỜNG' : '']); return { P, tru, nga: ng.map(g => ({ i: g[0], e: [g[1], g[2]] })), chan }; });
  console.log(`{ id: '${id}', ten: 'Ga ${ten}', ngan: '${ten}', x: ${f1(c[0])}, z: ${f1(c[1])}, u: [${u.map(v => v.toFixed(4)).join(', ')}] } s ${s} cách ray ${q[4].toFixed(2)} đường dưới ga ${(n / tot * 100).toFixed(1)}%`, n ? 't của lòng đường ' + [...new Set(che.map(q => q[1]))].sort((a, b) => a - b).join(' ') + ' | s ' + Math.min(...che.map(q => q[0])) + '..' + Math.max(...che.map(q => q[0])) : '');
  console.log('  ' + id + ': [' + C.map(q => `{ P: ${JSON.stringify(q.P)}, tru: ${JSON.stringify(q.tru)}, nga: [${q.nga.map(g => `{ i: ${g.i}, e: ${JSON.stringify(g.e)} }`).join(', ')}] }`).join(', ') + '],', C.flatMap(q => q.chan.filter(c => c[2])).map(c => c.join(',')).join(' '));
  S.push([s, id]);
}
const LG = 66.5, tru = []; let bo = 0;
for (let s = -KEO + 14; s < 8500;) { // trụ
  if (S.some(q => Math.abs(s - q[0]) < LG + 2)) { s = S.find(q => Math.abs(s - q[0]) < LG + 2)[0] + LG + 18; continue; }
  const thu = (d, e) => { const q = at(s + d), c = tim(q); return !vuong(c[0] - q[3] * e, c[1] + q[2] * e, 1.4); }; let ok = null;
  out: for (const e of [0, 1, -1, 2, -2, 3, -3]) for (const d of [0, 3, -3, 6, -6, 9, -9, 13, -13]) if (!S.some(q => Math.abs(s + d - q[0]) < LG + 2) && thu(d, e)) { ok = [Math.round(s + d), e]; break out; }
  if (ok && (!tru.length || ok[0] - tru.at(-1)[0] > 14)) tru.push(ok); else bo++; s = (ok ? ok[0] : s) + 36;
}
console.log('TRU', tru.length, 'bỏ', bo); console.log(tru.map(q => `[${q[0]}, ${q[1]}]`).join(', '));
const n = 19, M0 = -KEO + 4, M1 = 8480, T = []; for (let i = 0; i < n; i++) { const c = tim(at(M0 + (M1 - M0) * (i + .5) / n)); T.push(c.map(Math.round)); } console.log('DAM', M0, M1, n, JSON.stringify(T));

// vòng dọn nhà, cây: dải dưới cầu cạn, thân ga, cầu đi bộ và thang
const r1 = q => q.map(v => +v.toFixed(1)), Z = [];
for (let i = 0; i < n; i++) { const a = M0 + (M1 - M0) * i / n, b = M0 + (M1 - M0) * (i + 1) / n, A = [], B = []; for (let s = a; ; s = Math.min(b, s + 16)) { const q = at(s), c = tim(q), h = Math.abs(q[4]) / 2 + 3.6; A.push(r1([c[0] - q[3] * h, c[1] + q[2] * h])); B.push(r1([c[0] + q[3] * h, c[1] - q[2] * h])); if (s >= b) break; } Z.push({ id: 'metro-' + (13 + i), x: T[i][0], z: T[i][1], r: 235, xoa: [[...A, ...B.reverse()]] }); }
for (const [id, , s] of GA) { const c = tim(at(s)), A = tim(at(s - 60)), B = tim(at(s + 60)), L = hyp(A[0] - B[0], A[1] - B[1]), u = [(A[0] - B[0]) / L, (A[1] - B[1]) / L], Q = (S, T) => [c[0] + u[0] * S - u[1] * T, c[1] + u[1] * S + u[0] * T], thanh = (a, b, w) => { const L = hyp(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / L, z = (b[1] - a[1]) / L; return [[-1, -w], [L + 1, -w], [L + 1, w], [-1, w]].map(([d, t]) => r1(Q(a[0] + x * d - z * t, a[1] + z * d + x * t))); };
  Z.push({ id: 'ga-' + id + (id === 'pl' ? '-cau' : ''), x: r1(c)[0], z: r1(c)[1], r: 150, xoa: [[[-70, -13.6], [68, -13.6], [68, 13.6], [-70, 13.6]].map(q => r1(Q(...q))), ...CAU[id].flatMap(([P, ng]) => [...P.slice(1).map((b, i) => thanh(P[i], b, 2.6)), ...ng.map(g => thanh(P[g[0]], [g[1], g[2]], 1.8))])] }); }
fs.writeFileSync(path.join(GOC, 'tools/q2/moc-ga-td.json'), '[\n' + Z.map(q => JSON.stringify(q)).join(',\n') + '\n]\n'); console.log('ghi moc-ga-td.json', Z.length);
