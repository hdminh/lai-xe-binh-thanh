// Kiểm đồ thị đường quận 2 ghép với lõi cũ: liên thông, đường qua sông, giao cắt khác tầng, dốc, khớp cao độ, metro, hầm dưới sông.
//   node tools/q2/kiem-duong.mjs [--day]      (--day: in hết danh sách; mặc định mỗi mục tối đa 25 dòng)
// Mã thoát 1 nếu có mục bắt buộc không đạt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { docDuong } from './duong.mjs';
import { TAT, docOsm, un, vongOsm, laNuoc, P } from './vung.mjs';

const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), docJ = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const DAY = process.argv.includes('--day'), hyp = Math.hypot;
const M0 = Object.assign({}, ...docJ(path.join(GOC, 'game/data/meta.json'))), R0 = docJ(path.join(GOC, 'game/data/roads.json')), D = docDuong();
let hong = 0;
const dat = (ok, s) => { console.log((ok ? 'ĐẠT   ' : 'HỎNG  ') + s); if (!ok) hong++; };
const liet = (a, s) => { console.log(`  ${s}: ${a.length}`); for (const x of DAY ? a : a.slice(0, 25)) console.log('    ' + x); if (!DAY && a.length > 25) console.log('    ... còn ' + (a.length - 25)); };

// ---------- ghép đồ thị ----------
const ten = i => (i < D.ten0 ? M0.names[i] : D.names[i - D.ten0]) || '-', tat = new Set(TAT.e), cu = new Map(D.cu);
const nut = i => i < D.nut0 ? [M0.node[i * 2] / 100, M0.node[i * 2 + 1] / 100] : D.node[i - D.nut0];
const E = [];
R0.forEach((r, i) => { if (!tat.has(i)) E.push({ i, a: r.a, b: r.b, c: r.c, k: r.k, o: r.o, w: r.w / 100, v: r.v, t: r.t || 0, y: 0, h: (cu.get(i) || r.h)?.map(v => v / 100) || null, p: un(r.p), ten: ten(r.n), osm: 0, cu: 1 }); });
D.roads.forEach((r, i) => E.push({ i: D.canh0 + i, a: r.a, b: r.b, c: r.c, k: r.k, o: r.o, w: r.w, v: r.v, t: r.t || 0, y: r.y, d: r.d, h: r.h, p: r.p, ten: ten(r.n), osm: D.osm[i], s: r.s }));
for (const e of E) { e.len = 0; for (let i = 1; i < e.p.length; i++) e.len += hyp(e.p[i][0] - e.p[i - 1][0], e.p[i][1] - e.p[i - 1][1]); }
const moi = E.filter(e => !e.cu), NN = D.nut0 + D.node.length;
console.log(`cạnh: lõi cũ còn ${E.length - moi.length}, quận 2 ${moi.length} (${(moi.reduce((s, e) => s + e.len, 0) / 1000).toFixed(1)} km), nút mới ${D.node.length}`);
{ // toàn vẹn
  const xau = []; for (const e of E) { if (!(e.a < NN && e.b < NN) || !(e.len > 0) || (e.h && e.h.length !== e.p.length)) xau.push(e.i + ' ' + e.ten); if (e.cu) continue; const A = nut(e.a), B = nut(e.b), d = Math.max(hyp(A[0] - e.p[0][0], A[1] - e.p[0][1]), hyp(B[0] - e.p.at(-1)[0], B[1] - e.p.at(-1)[1])); if (d > 8) xau.push(`${e.i} ${e.ten} lệch nút ${d.toFixed(1)} m`); }
  dat(!xau.length, 'chỉ số nút, độ dài, số cao độ'); if (xau.length) liet(xau, 'sai');
  liet(moi.filter(e => e.len < 1).map(e => `${e.ten} ${e.len.toFixed(2)} m tại ${e.p[0].map(v => v | 0)}`), 'cạnh ngắn dưới 1 m');
}

// ---------- 1. liên thông mạnh ----------
function scc(L) { // Tarjan không đệ quy; L: [a, b, 1 chiều]
  const ra = Array.from({ length: NN }, () => []); for (const e of L) { ra[e.a].push(e.b); if (!e.o) ra[e.b].push(e.a); }
  const id = new Int32Array(NN).fill(-1), low = new Int32Array(NN), on = new Uint8Array(NN), c = new Int32Array(NN).fill(-1), st = []; let n = 0, k = 0;
  for (let s = 0; s < NN; s++) { if (id[s] >= 0) continue; const q = [[s, 0]]; id[s] = low[s] = n++; st.push(s); on[s] = 1;
    while (q.length) { const f = q.at(-1), v = f[0]; if (f[1] < ra[v].length) { const w = ra[v][f[1]++]; if (id[w] < 0) { id[w] = low[w] = n++; st.push(w); on[w] = 1; q.push([w, 0]); } else if (on[w]) low[v] = Math.min(low[v], id[w]); } else { q.pop(); if (q.length) low[q.at(-1)[0]] = Math.min(low[q.at(-1)[0]], low[v]); if (low[v] === id[v]) { let w; do { w = st.pop(); on[w] = 0; c[w] = k; } while (w !== v); k++; } } } }
  return c;
}
const LON = {};
for (const [tenXe, bit] of [['ô tô', 1], ['xe máy', 2]]) {
  const L = E.filter(e => e.v & bit), c = scc(L), km = new Map(); let tong = 0; const cap = L.filter(e => e.c >= 1);
  for (const e of cap) { tong += e.len; if (c[e.a] === c[e.b]) km.set(c[e.a], (km.get(c[e.a]) || 0) + e.len); }
  const [to, d] = [...km].sort((a, b) => b[1] - a[1])[0], tl = d / tong; LON[bit] = { c, to };
  const m2 = cap.filter(e => !e.cu), t2 = m2.reduce((s, e) => s + e.len, 0), d2 = m2.filter(e => c[e.a] === to && c[e.b] === to).reduce((s, e) => s + e.len, 0);
  dat(tl >= .97 && d2 / t2 >= .97, `${tenXe}: thành phần liên thông mạnh lớn nhất phủ ${(tl * 100).toFixed(2)}% km đường cấp 1+ (${(tong / 1000).toFixed(0)} km), riêng quận 2 ${(d2 / t2 * 100).toFixed(2)}%`);
  const g = new Map(); for (const e of m2) if (!(c[e.a] === to && c[e.b] === to)) { const k = e.ten + ' cấp ' + e.c, o = g.get(k) || g.set(k, [0, e.p[0]]).get(k); o[0] += e.len; }
  liet([...g].sort((a, b) => b[1][0] - a[1][0]).map(([k, o]) => `${k}: ${o[0] | 0} m, ${o[1].map(v => v | 0)}`), 'nằm ngoài');
}

// ---------- 2. qua sông ----------
{
  const nhom = { 'Sài Gòn': e => /^Cầu Sài Gòn/.test(e.ten), 'Thủ Thiêm': e => /^Cầu Thủ Thiêm/.test(e.ten), 'Ba Son': e => /^Cầu Ba Son/.test(e.ten), 'hầm sông': e => /^Hầm Sông Sài Gòn/i.test(e.ten), 'Phú Mỹ': e => /^Cầu Phú Mỹ/.test(e.ten) };
  const gan = (x, z, bit) => { let b = -1, bd = 1e9; for (const e of E) if ((e.v & bit) && e.c >= 1 && LON[bit].c[e.a] === LON[bit].to) { const p = nut(e.a), d = hyp(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = e.a; } } return b; };
  const di = (tu, den, L) => { const ra = new Map(), T = (a, b, l, e) => (ra.get(a) || ra.set(a, []).get(a)).push([b, l, e]); for (const e of L) { T(e.a, e.b, e.len, e); if (!e.o) T(e.b, e.a, e.len, e); } const d = new Map([[tu, 0]]), tr = new Map(), q = [[0, tu]]; while (q.length) { let m = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i; const [k, v] = q[m]; q[m] = q.at(-1); q.pop(); if (v === den) { const L = []; for (let x = den; x !== tu;) { const [p, e] = tr.get(x); L.push(e); x = p; } return { m: k, e: L.reverse() }; } if (k > d.get(v)) continue; for (const [w, l, e] of ra.get(v) || []) if (k + l < (d.get(w) ?? 1e12)) { d.set(w, k + l); tr.set(w, [v, e]); q.push([k + l, w]); } } return null; };
  for (const [tx, bit] of [['ô tô', 1], ['xe máy', 2]]) {
    const bt = gan(-300, 300, bit), q2 = gan(1300, 1500, bit), L = E.filter(e => e.v & bit);
    for (const n of ['Sài Gòn', 'Thủ Thiêm', 'Ba Son', 'hầm sông']) {
      const X = L.filter(e => !Object.entries(nhom).some(([k, f]) => k !== n && f(e))), a = di(bt, q2, X), b = di(q2, bt, X);
      dat(a && b && a.e.some(nhom[n]) && b.e.some(nhom[n]), `${tx} chỉ qua ${n}: đi ${a ? (a.m / 1000).toFixed(2) + ' km' : 'KHÔNG'}, về ${b ? (b.m / 1000).toFixed(2) + ' km' : 'KHÔNG'}`);
    }
  }
}

// ---------- 3. khớp cao độ tại nút, dốc ----------
const hNut = new Map(); let lech = 0; const xauN = [];
for (const e of E) for (const [n, i] of [[e.a, 0], [e.b, e.p.length - 1]]) { const h = e.h ? e.h[i] : 0, o = hNut.get(n) || hNut.set(n, [h, h, e.ten]).get(n); o[0] = Math.min(o[0], h); o[1] = Math.max(o[1], h); o[3] = e.ten; }
for (const [n, o] of hNut) if (o[1] - o[0] > .02) { lech = Math.max(lech, o[1] - o[0]); xauN.push([o[1] - o[0], `nút ${n} ${nut(n).map(v => v | 0)}: ${o[0].toFixed(2)} .. ${o[1].toFixed(2)} (${o[2]} / ${o[3]})`, n >= D.nut0 || D.roads.some(r => r.a === n || r.b === n)]); }
dat(!xauN.some(q => q[2]), `khớp cao độ tại nút dính quận 2: lệch lớn nhất ${Math.max(0, ...xauN.filter(q => q[2]).map(q => q[0])).toFixed(3)} m`);
liet(xauN.sort((a, b) => b[0] - a[0]).map(q => q[1]), 'nút lệch trên 2 cm (cả lõi cũ)');
{
  const g = []; let gay = 0, gayO = '';
  for (const e of [...moi, ...E.filter(e => cu.has(e.i))]) if (e.h) { let m = 0, o = null, tr = null; for (let i = 1; i < e.p.length; i++) { const l = hyp(e.p[i][0] - e.p[i - 1][0], e.p[i][1] - e.p[i - 1][1]); if (l < .4) continue; const s = (e.h[i] - e.h[i - 1]) / l; if (Math.abs(s) > m) { m = Math.abs(s); o = e.p[i]; } if (tr !== null && Math.abs(s - tr) > gay) { gay = Math.abs(s - tr); gayO = `${e.ten} ${e.p[i].map(v => v | 0)}`; } tr = s; } g.push([m, e, o]); }
  const gh = e => /Phú Mỹ|Cầu Sài Gòn|Thủ Thiêm|Ba Son|Rạch Chiếc|Giồng Ông|Cá Trê Lớn|Kênh 1|Bà Cua|Kỳ Hà 1/.test(e.ten) && !e.k ? .0505 : .0705, vuot = g.filter(([m, e]) => m > gh(e) + .002).sort((a, b) => b[0] - a[0]);
  console.log(`  dốc lớn nhất ${(Math.max(...g.map(q => q[0])) * 100).toFixed(1)}%, gãy dốc lớn nhất giữa hai đoạn liền ${(gay * 100).toFixed(1)}% tại ${gayO}`);
  liet(vuot.map(([m, e, o]) => `${(m * 100).toFixed(1)}% ${e.ten} cấp ${e.c}${e.k ? ' nhánh' : ''}${e.d ? ' (nối dài)' : ''} tại ${o.map(v => v | 0)}`), 'dốc vượt mức (cầu lớn 5%; cầu vượt, nhánh, đường nhỏ 7%)');
}

// ---------- 4. giao cắt trên mặt bằng ----------
class Luoi { constructor(c) { this.c = c; this.m = new Map(); } them(a, b, v) { const c = this.c; for (let i = Math.floor(Math.min(a[0], b[0]) / c); i <= Math.floor(Math.max(a[0], b[0]) / c); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / c); j <= Math.floor(Math.max(a[1], b[1]) / c); j++) { const k = i * 65536 + j; (this.m.get(k) || this.m.set(k, []).get(k)).push([a, b, v]); } } o(x, z) { return this.m.get(Math.floor(x / this.c) * 65536 + Math.floor(z / this.c)) || []; } }
const cat = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], K = rx * sz - rz * sx; if (Math.abs(K) < 1e-9) return null; const wx = c[0] - a[0], wz = c[1] - a[1], t = (wx * sz - wz * sx) / K, u = (wx * rz - wz * rx) / K; return t < 0 || t > 1 || u < 0 || u > 1 ? null : [t, u]; };
const L = new Luoi(24); E.forEach((e, k) => { for (let i = 1; i < e.p.length; i++) L.them(e.p[i - 1], e.p[i], [k, i]); });
{
  const mh = new Map(); for (const w of docOsm()) if (w.type === 'way' && w.tags?.highway && w.tags.maxheight) mh.set(w.id, w.tags.maxheight);
  for (const [k, v] of Object.entries(docJ(path.join(GOC, 'tools/q2/sua-duong.json')).thoang || {})) mh.set(+k, v + ' (đặt tay)');
  const seen = new Set(), xau = []; let n = 0, nho = 1e9;
  for (const o of L.m.values()) for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) {
    const [a, b, [ka, ia]] = o[i], [c, d, [kb, ib]] = o[j]; if (ka === kb) continue; const e = E[ka], f = E[kb]; if (e.cu && f.cu) continue; const q = cat(a, b, c, d); if (!q) continue;
    const x = a[0] + (b[0] - a[0]) * q[0], z = a[1] + (b[1] - a[1]) * q[0], k = Math.min(ka, kb) + ',' + Math.max(ka, kb) + ',' + Math.round(x / 4) + ',' + Math.round(z / 4); if (seen.has(k)) continue; seen.add(k);
    if ([e.a, e.b].some(n => (n === f.a || n === f.b) && hyp(nut(n)[0] - x, nut(n)[1] - z) < 12)) continue;
    const H = (e, i, t) => e.h ? e.h[i - 1] + (e.h[i] - e.h[i - 1]) * t : 0, he = H(e, ia, q[0]), hf = H(f, ib, q[1]), ch = Math.abs(he - hf), [tr, du] = he > hf ? [e, f] : [f, e]; n++; nho = Math.min(nho, ch);
    if (ch < 5) xau.push([ch, `${ch.toFixed(2)} m tại ${x | 0},${z | 0}: ${tr.ten} (${Math.max(he, hf).toFixed(1)}) trên ${du.ten} cấp ${du.c} (${Math.min(he, hf).toFixed(1)})${mh.has(du.osm) ? ' [biển hạn chế cao ' + mh.get(du.osm) + ' m]' : ''}`, mh.has(du.osm) || du.c <= 1 || tr.c <= 1]);
  }
  dat(!xau.some(q => !q[2]), `giao cắt không chung nút ${n}, chênh nhỏ nhất ${nho.toFixed(2)} m, dưới 5 m: ${xau.length}`);
  liet(xau.sort((a, b) => a[0] - b[0]).map(q => (q[2] ? '' : '(!) ') + q[1]), 'chênh dưới 5 m');
}

// ---------- 5. mặt cầu lấn lên lòng đường mặt đất (chênh 0,3 .. 4,5 m) ----------
{
  const g = new Map();
  for (const e of moi) if (e.h && e.t < 4) for (let i = 1; i < e.p.length - 1; i++) {
    const h = e.h[i]; if (h < .35 || h > 4.4) continue; const [x, z] = e.p[i], l = hyp(e.p[i + 1][0] - e.p[i - 1][0], e.p[i + 1][1] - e.p[i - 1][1]) || 1, nx = -(e.p[i + 1][1] - e.p[i - 1][1]) / l, nz = (e.p[i + 1][0] - e.p[i - 1][0]) / l; let max = 0, ai = null;
    const da = new Set();
    for (const s of [-1, -.5, 0, .5, 1]) { const X = x + nx * e.w / 2 * s, Z = z + nz * e.w / 2 * s; for (const [a, b, [k]] of L.o(X, Z)) { const f = E[k]; if (f === e || f.t || da.has(k)) continue; const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = hyp(a[0] + dx * t - x, a[1] + dz * t - z), lan = (e.w + f.w) / 2 - d; if (lan > max && t > 0 && t < 1) { max = lan; ai = f; } } }
    if (max > .5) { const k = e.ten + ' / ' + ai.ten, o = g.get(k) || g.set(k, { n: 0, m: 0, p: e.p[i], h }).get(k); o.n++; if (max > o.m) { o.m = max; o.p = e.p[i]; o.h = h; } }
  }
  liet([...g].sort((a, b) => b[1].n - a[1].n).map(([k, o]) => `${k}: ${o.n} mẫu (~${o.n * 5} m), lấn tối đa ${o.m.toFixed(1)} m tại ${o.p.map(v => v | 0)} cao ${o.h.toFixed(1)}`), 'mặt cầu thấp lấn lòng đường bên cạnh');
}

// ---------- 6. metro, cầu bộ hành ----------
{
  const ray = docOsm().filter(e => e.type === 'way' && e.tags?.railway === 'subway' && e.tags.bridge === 'yes' && e.geometry).map(e => e.geometry.filter(Boolean).map(q => P(q.lon, q.lat))), LR = new Luoi(24); for (const p of ray) for (let i = 1; i < p.length; i++) LR.them(p[i - 1], p[i], 0);
  const Y = 12.6, day = Y - 1.9, g = new Map();
  for (const e of moi) if (e.h && e.t < 4) e.p.forEach((q, i) => { if (e.h[i] < 1) return; let d0 = 99; for (const dx of [-12, 0, 12]) for (const dz of [-12, 0, 12]) for (const [a, b] of LR.o(q[0] + dx, q[1] + dz)) { const ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * ux + (q[1] - a[1]) * uz) / (ux * ux + uz * uz || 1))); d0 = Math.min(d0, hyp(a[0] + ux * t - q[0], a[1] + uz * t - q[1])); } if (d0 < e.w / 2 + 3) { const o = g.get(e.ten); if (!o || e.h[i] > o.h) g.set(e.ten, { h: e.h[i], d: d0, p: q }); } });
  dat(![...g.values()].some(o => day - o.h < 4), `metro (ray ${Y} m, đáy dầm ~${day.toFixed(1)} m) với mặt cầu đường bộ`);
  liet([...g].map(([k, o]) => `${k}: cao ${o.h.toFixed(1)}, cách tim ray ${o.d.toFixed(1)} m tại ${o.p.map(v => v | 0)}, còn hở ${(day - o.h).toFixed(1)} m`), 'cầu đường bộ nằm dưới dầm metro');
  const fx = []; for (const f of D.fb) { const p = un(f[4]), hh = Math.max(f[0], f[1]) / 100; if (hh < 2) continue; for (let i = 1; i < p.length; i++) { const m = [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2]; for (const [a, b] of LR.o(...m)) if (cat(p[i - 1], p[i], a, b) && day - hh < 2.6) fx.push(`cầu bộ hành cao ${hh} m chạm dầm metro tại ${m.map(v => v | 0)}`); } }
  liet([...new Set(fx)], 'cầu bộ hành vướng metro');
}

// ---------- 7. hầm sông nằm dưới đáy ----------
{
  const nuoc = docOsm(['q2', 'q1']).filter(e => e.type !== 'node' && laNuoc(e.tags || {})).flatMap(e => vongOsm(e).o).filter(r => r.length > 30), trong = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  let nong = -99, o = null, x0 = 1e9, x1 = -1e9; for (const e of moi) if (/^Hầm Sông Sài Gòn/i.test(e.ten) && e.h) e.p.forEach((q, i) => { if (q[0] > -1150 && q[0] < -600 && nuoc.some(r => trong(r, ...q))) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); if (e.h[i] > nong) { nong = e.h[i]; o = q; } } });
  dat(nong < -14, `hầm dưới lòng sông (x ${x0 | 0} .. ${x1 | 0}): chỗ nông nhất ${nong.toFixed(1)} m tại ${o?.map(v => v | 0)}`);
}

// ---------- 8. cụt một chiều không phải ở mép vùng ----------
{
  const vao = new Map(), ra = new Map(), cua = new Set(D.cuaRa.map(c => c.n)); for (const e of E) { const T = (m, n) => m.set(n, (m.get(n) || 0) + 1); T(ra, e.a); T(vao, e.b); if (!e.o) { T(ra, e.b); T(vao, e.a); } }
  liet(moi.filter(e => e.o && e.c >= 1).flatMap(e => [[e.b, ra, 'hết lối ra'], [e.a, vao, 'không lối vào']].filter(q => !q[1].get(q[0]) && !cua.has(q[0])).map(q => `${e.ten} cấp ${e.c}: ${q[2]} tại ${nut(q[0]).map(v => v | 0)}`)), 'đường một chiều cụt giữa vùng');
  console.log('  cửa ra ở mép vùng', D.cuaRa.length, ', một chiều', D.cuaRa.filter(c => c.mc !== 'hai').length);
}
// ---------- 9. việc các gói mốc giao lại: đường phải bỏ, mặt cầu mốc đã dựng; các làn một cầu ngang nhau; dốc miệng hầm đều một chiều ----------
{
  const MOC = fs.readdirSync(path.join(GOC, 'tools/q2')).filter(f => /^moc-.*\.json$/.test(f)).flatMap(f => docJ(path.join(GOC, 'tools/q2', f))), id = k => new Set(MOC.flatMap(m => Array.isArray(m[k]) ? m[k] : []).map(q => +String(q).slice(1))), bo = new Set([...id('boDuong'), ...id('duong')]), cau = id('cau');
  dat(!moi.some(e => bo.has(e.osm)) && !moi.some(e => cau.has(e.osm) && e.t), `bỏ ${bo.size} đường theo mốc, ${moi.filter(e => cau.has(e.osm)).length} cạnh nằm trên mặt cầu mốc đã dựng không thành cầu`);
  let lon = 0, o = ''; for (const e of moi) if (e.h && e.t < 4 && !e.k && /^Cầu (Phú Mỹ|Ba Son|Rạch Chiếc)/.test(e.ten)) for (let i = 1; i < e.p.length - 1; i++) { const [x, z] = e.p[i], l = hyp(e.p[i + 1][0] - e.p[i - 1][0], e.p[i + 1][1] - e.p[i - 1][1]) || 1, ux = (e.p[i + 1][0] - e.p[i - 1][0]) / l, uz = (e.p[i + 1][1] - e.p[i - 1][1]) / l; for (const f of moi) { if (f === e || !f.h || f.ten !== e.ten || f.k) continue; for (let j = 1; j < f.p.length; j++) { const a = f.p[j - 1], b = f.p[j], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; if (t < 0 || t > 1 || Math.abs(dx * ux + dz * uz) < .985 * Math.sqrt(L2) || hyp(a[0] + dx * t - x, a[1] + dz * t - z) > 34) continue; const c = Math.abs(f.h[j - 1] + (f.h[j] - f.h[j - 1]) * t - e.h[i]); if (c > lon) { lon = c; o = `${e.ten} ${e.p[i].map(v => v | 0)}`; } } } }
  dat(lon < .3, `các làn cùng một cầu lớn chênh cao ngang nhiều nhất ${lon.toFixed(2)} m tại ${o}`);
  let nguoc = 0, oN = ''; for (const e of moi) if (e.t === 4 && /^(Mai Chí Thọ|Hầm Sông Sài Gòn)$/i.test(e.ten) && e.p[0][0] < -150) { const d = Math.sign(e.h.at(-1) - e.h[0]); let m = e.h[0]; for (let i = 0; i < e.h.length; i++) { const q = (m - e.h[i]) * d; if (q > nguoc) { nguoc = q; oN = e.p[i].map(v => v | 0).join(); } if ((e.h[i] - m) * d > 0) m = e.h[i]; } }
  dat(nguoc < .05, `dốc hở hầm sông Sài Gòn đi một chiều, chỗ ngược dốc lớn nhất ${nguoc.toFixed(2)} m ${oN}`);
}
// ---------- 10. tường cắt ngang lòng đường ----------
// Dải giữa có tường y -1..0,9 (q2/tho.js). Mặt đường thấp hơn mức đó mà cả bề ngang đều chạm tường (cùng luật với collide trong player.js) thì xe không qua được.
// Rào, đế, tháp của bảng thap-bang.js không được cắt tim đường.
{
  const LT = new Luoi(8), bit = [], boDai = docJ(path.join(GOC, 'tools/q2/sua-nen.json')).boDai.map(q => q.p), trongBo = (x, z) => boDai.some(r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }), { CUM } = await import('../../game/js/q2/moc/thap-bang.js'); for (const p of D.dat.m) for (const r of p) r.forEach((a, i) => LT.them(a, r[(i + 1) % r.length], 0));
  const cham = (x, z, r) => [[-r, -r], [-r, r], [r, -r], [r, r]].some(([i, j]) => LT.o(x + i, z + j).some(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hyp(a[0] + dx * t - x, a[1] + dz * t - z) < r; }));
  for (const e of E) { const r = e.v & 1 && !(e.c <= 1 && e.w < 5) ? .95 : .42; let truoc = false, s0 = 1; for (let i = 1; i < e.p.length; i++) { const a = e.p[i - 1], b = e.p[i], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; s0 < l; s0++) {
    const x = a[0] + ux * s0, z = a[1] + uz * s0, y = e.h ? e.h[i - 1] + (e.h[i] - e.h[i - 1]) * s0 / l : 0; let ho = y > .9 || y < -1.3 || trongBo(x, z); /* nen.mjs đã khoét dải ở đó, kiem.mjs soát lại trên bản xuất */ for (let o = 0; o <= e.w / 2 - r * .6 && !ho; o += .3) ho = !cham(x - uz * o, z + ux * o, r) || !cham(x + uz * o, z - ux * o, r);
    if (!ho && !truoc) bit.push(`${e.ten} cấp ${e.c} tại ${x | 0},${z | 0} mặt đường cao ${y.toFixed(1)}`); truoc = !ho; } s0 -= l; } }
  dat(!bit.length, `dải giữa cắt ngang lòng đường: ${bit.length} chỗ`); if (bit.length) liet(bit, 'bị bịt');
  const ngang = []; for (const C of CUM) for (const [loai, ds] of [['rào', (C.rao || []).map(r => [[r[0], r[1]], [r[2], r[3]]])], ['đế', C.de || []], ['tháp', C.thap]]) for (const q of ds) { const p = q.p ? q.p.reduce((o, v, i) => { if (i % 2) o.at(-1).push(v); else o.push([v]); return o; }, []) : q; for (let i = q.p ? 0 : 1; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 12), da = new Set(); for (let k = 0; k <= n; k++) for (const [c, d, [ei]] of L.o(a[0] + (b[0] - a[0]) * k / (n || 1), a[1] + (b[1] - a[1]) * k / (n || 1))) { const e = E[ei]; if (da.has(ei) || e.t || !cat(a, b, c, d)) continue; da.add(ei); ngang.push(`${loai} ${C.id} cắt w${e.osm} ${e.ten} cấp ${e.c} gần ${a.map(v => v | 0)}`); } } }
  dat(!ngang.length, `rào, đế, tháp của mốc cắt tim đường: ${ngang.length} chỗ`); if (ngang.length) liet(ngang, 'cắt');
}
console.log(hong ? `\n${hong} mục HỎNG` : '\nmọi mục bắt buộc ĐẠT');
process.exitCode = hong ? 1 : 0;
