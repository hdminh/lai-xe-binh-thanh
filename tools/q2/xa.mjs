// Cảnh xa của quận 2 và vành ngoài: nền, nước, đường vành, hộp nhà, lưới cây -> game/data/q2/xa.json + xa.bin
//   node tools/q2/xa.mjs [--ra=thu/muc]   (khoảng 10 giây) đọc tools/.tam/q2/{nen,nha}.json và OSM thô
//   import { taoXa } from './xa.mjs'      { json, bin } để bước xuất gọi chung
// Định dạng: THIET-KE.md mục 3.3. Chạy lại sau mỗi lần nen.mjs hoặc nha.mjs đổi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ClipperLib from 'clipper-lib';
import { P, K, W_B, KHOI, VANH, VUNG, LOI, TAT, docOsm, vongOsm, laNuoc, un, chu, phanVung, phanVanh } from './vung.mjs';
import { khuTai } from './khu.mjs';
import { docNha, docMoc } from './nha.mjs';
import { CO_TD } from './tho.mjs';
import { docNen } from './nen.mjs';

const TAY = fileURLToPath(import.meta.url), GOC = path.resolve(path.dirname(TAY), '../..');
const { round, floor, min, max, hypot } = Math;
export const DEM_GOC = 50;      // xa.bin: toạ độ hộp nhà tính từ góc khối lùi 50 m, để hộp thò ra ngoài khối không bị âm
export const O_CAY = 20;        // cạnh ô lưới cây (m), 24 x 24 ô mỗi khối
const NGOAI = [-9600, -17280, 18240, 15360]; // nền ngoài cùng: đất và sông lớn vẽ tới đây

// ---------- clipper (cm) ----------
const C = ClipperLib, S = 100, NZ = C.PolyFillType.pftNonZero;
const toC = p => ({ X: round(p[0] * S), Y: round(p[1] * S) }), fromC = p => [p.X / S, p.Y / S];
const bool = (op, a, b = []) => {
  const c = new C.Clipper(), o = new C.Paths();
  c.AddPaths(a, C.PolyType.ptSubject, true); if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
  c.Execute(op, o, NZ, NZ); return o;
};
const hop = a => bool(C.ClipType.ctUnion, a), tru = (a, b) => b.length ? bool(C.ClipType.ctDifference, a, b) : a, giao = (a, b) => a.length && b.length ? bool(C.ClipType.ctIntersection, a, b) : [];
const no = (a, r) => { const co = new C.ClipperOffset(2, .1 * S), o = new C.Paths(); co.AddPaths(a, C.JoinType.jtMiter, C.EndType.etClosedPolygon); co.Execute(o, r * S); return o; };
const huong = (r, ngoai) => { const c = r.map(toC); if (C.Clipper.Orientation(c) !== ngoai) c.reverse(); return c; };
const veC = ps => ps.flatMap(p => p.map((r, k) => huong(r, k === 0)));
const vuong = (x0, z0, x1, z1) => [huong([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], true)];
const dt = a => a.reduce((s, p) => s + C.Clipper.Area(p), 0) / S / S;
const daGiac = a => { const c = new C.Clipper(), t = new C.PolyTree(); c.AddPaths(a, C.PolyType.ptSubject, true); c.Execute(C.ClipType.ctUnion, t, NZ, NZ); return C.JS.PolyTreeToExPolygons(t).map(e => [e.outer, ...e.holes]); };

// Douglas-Peucker trên vòng kín (đơn vị clipper), lệch tối đa d mét
function gianLuoc(r, d) {
  const n = r.length; if (n < 5) return r;
  let k = 0, m = -1; for (let i = 0; i < n; i++) { const q = hypot(r[i].X - r[0].X, r[i].Y - r[0].Y); if (q > m) { m = q; k = i; } }
  const giu = new Uint8Array(n), st = [[0, k], [k, n]], D = d * S; giu[0] = giu[k] = 1;
  while (st.length) {
    const [a, b] = st.pop(), A = r[a], B = r[b % n], l = hypot(B.X - A.X, B.Y - A.Y) || 1e-9; let bd = D, bi = -1;
    for (let i = a + 1; i < b; i++) { const q = r[i], u = ((q.X - A.X) * (B.X - A.X) + (q.Y - A.Y) * (B.Y - A.Y)) / l / l, t = max(0, min(1, u)), e = hypot(q.X - A.X - (B.X - A.X) * t, q.Y - A.Y - (B.Y - A.Y) * t); if (e > bd) { bd = e; bi = i; } }
    if (bi >= 0) { giu[bi] = 1; st.push([a, bi], [bi, b]); }
  }
  const o = r.filter((_, i) => giu[i]); return o.length > 2 ? o : r;
}
const gon = (a, d, nho = 0) => a.map(r => gianLuoc(r, d)).filter(r => r.length > 2 && Math.abs(C.Clipper.Area(r)) / S / S >= nho);
const dm = v => round(v / 10), ringC = r => { const o = []; let x = 0, z = 0; for (const q of r) { const a = dm(q.X), b = dm(q.Y); o.push(a - x, b - z); x = a; z = b; } return o; }; // vòng clipper -> số nguyên dm, sai phân
const ps = a => daGiac(a).map(p => p.map(ringC).filter(r => r.length > 4)).filter(p => p.length);
const tuyen = l => { const o = []; let x = 0, z = 0; for (const q of l) { const a = round(q[0] * 10), b = round(q[1] * 10); o.push(a - x, b - z); x = a; z = b; } return o; };

// ---------- phân loại nền OSM ở vành ----------
const CO = /^(grass|village_green|meadow|farmland|orchard|greenfield|recreation_ground|cemetery|plant_nursery|flowerbed)$/, BUI = /^(wetland|scrub|wood|heath|mangrove)$/;
function lopVanh(t) { // [lớp nền, loại cây lưới, độ phủ tán 0..1]
  if (laNuoc(t) || t.building) return null;
  if (t.landuse === 'forest' || t.natural === 'wood') return ['u', 1, .7];
  if (BUI.test(t.natural || '')) return ['u', t.natural === 'wetland' ? 3 : 4, .5];
  if (t.leisure === 'park' || t.leisure === 'garden') return ['g', 1, .42];
  if (CO.test(t.landuse || '') || t.natural === 'grassland' || t.leisure === 'golf_course' || t.leisure === 'pitch') return ['g', 1, t.landuse === 'cemetery' ? .2 : .06];
  if (/^(construction|brownfield)$/.test(t.landuse || '')) return ['c2', 0, 0];
  if (/^(industrial|port)$/.test(t.landuse || '') || t.amenity === 'parking') return ['a', 0, 0];
  return null;
}
const DUONG = { motorway: [15, 1], trunk: [14, 1], primary: [13, 1], secondary: [11, 1], tertiary: [9, 1], residential: [6, 0], unclassified: [6, 0], living_street: [5, 0], busway: [7, 1] };
const beRong = t => { const m = /^(\w+?)(_link)?$/.exec(t.highway || ''), d = m && DUONG[m[1]]; if (!d) return null; const lan = +t.lanes || 0; let w = d[0]; if (lan) w = max(w * .6, lan * 3.4 + 1); if (m[2]) w = min(w, 8); return [w, d[1]]; };

// ---------- lưới cây: byte 0 = loại << 4 | độ phủ (0..15), byte 1 = lệch tâm x << 4 | z ----------
// loại: 1 cây tán, 2 cau dừa, 3 dừa nước, 4 bụi
const NHOM = [1, 1, 1, 2, 2, 3, 4, 0, 1, 0], TAN = [3.1, 3, 6.6, 3.2, 4.3, 2.7, 1.35, 0, 2.7, 0], NG = K / O_CAY;
class LuoiCay {
  constructor(i, j) { this.x = i * K; this.z = j * K; this.s = Array.from({ length: 5 }, () => new Float32Array(NG * NG)); this.t = new Float32Array(NG * NG * 3); }
  them(x, z, dtTan, nhom) { const a = floor((x - this.x) / O_CAY), b = floor((z - this.z) / O_CAY); if (a < 0 || b < 0 || a >= NG || b >= NG || !nhom) return; const k = b * NG + a; this.s[nhom][k] += dtTan; const w = dtTan; this.t[k * 3] += w; this.t[k * 3 + 1] += w * ((x - this.x) / O_CAY - a); this.t[k * 3 + 2] += w * ((z - this.z) / O_CAY - b); }
  mang(polys, mat, nhom) { // rải đều theo vùng, bước 4 m: mat = m2 tán trên m2 đất
    for (const p of polys) {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of p[0]) { x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); }
      const B = 4; x0 = max(x0, this.x); x1 = min(x1, this.x + K); z0 = max(z0, this.z); z1 = min(z1, this.z + K);
      for (let z = (floor(z0 / B) + .5) * B; z < z1; z += B) { // quét từng hàng, chẵn lẻ
        const c = []; for (const r of p) for (let a = 0, b = r.length - 1; a < r.length; b = a++) if ((r[a][1] > z) !== (r[b][1] > z)) c.push((r[b][0] - r[a][0]) * (z - r[a][1]) / (r[b][1] - r[a][1]) + r[a][0]);
        c.sort((a, b) => a - b); for (let q = 0; q + 1 < c.length; q += 2) for (let x = (floor(max(c[q], x0) / B + .5) + .5) * B; x < min(c[q + 1], x1); x += B) this.them(x, z, mat * B * B, nhom);
      }
    }
  }
  xuat() {
    const o = new Uint8Array(NG * NG * 2); let n = 0;
    for (let k = 0; k < NG * NG; k++) { let tot = 0, nh = 0, bn = 0; for (let g = 1; g < 5; g++) { const v = this.s[g][k]; tot += v; if (v > bn) { bn = v; nh = g; } } const f = min(1, tot / (O_CAY * O_CAY)), c = round(f * 15); if (!c) continue; const w = this.t[k * 3]; o[k * 2] = nh << 4 | c; o[k * 2 + 1] = min(15, floor(this.t[k * 3 + 1] / w * 16)) << 4 | min(15, floor(this.t[k * 3 + 2] / w * 16)); n++; }
    return n ? o : null;
  }
}

// q: [tâm x, z (cm), dài, rộng (cm), góc (pi/256), cao (dm), chân (m), màu tường, mái]
function gopDay(N) {
  const O = 1200, G = new Map(), kh = (x, z) => floor(x / O) * 4096 + floor(z / O), lon = q => q[2] * q[3], ra = [], tat = new Set(); N = [...N].sort((a, b) => lon(b) - lon(a)); N.forEach((q, i) => { const k = kh(q[0], q[1]); (G.get(k) || G.set(k, []).get(k)).push(i); });
  for (let i = 0; i < N.length; i++) { if (tat.has(i)) continue; let q = N[i], dt = lon(q); tat.add(i);
    if (dt < 1.6e6 && q[5] < 160) for (let doi = true; doi;) { doi = false; const X = floor(q[0] / O), Z = floor(q[1] / O);
      tim: for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of G.get((X + a) * 4096 + Z + b) || []) { if (tat.has(j)) continue; const p = N[j]; if (Math.abs(p[5] - q[5]) > 45 || p[6] !== q[6] || lon(p) > 1.6e6) continue;
        const g = q[4] * Math.PI / 256, c = Math.cos(g), s = Math.sin(g), d = (p[4] - q[4]) * Math.PI / 256, dg = Math.abs(Math.sin(2 * d)); if (dg > .4) continue; const x = p[0] - q[0], z = p[1] - q[1], u = x * c + z * s, v = -x * s + z * c, xoay = Math.abs(Math.sin(d)) > .7, l = xoay ? p[3] : p[2], w = xoay ? p[2] : p[3];
        const u0 = min(-q[2] / 2, u - l / 2), u1 = max(q[2] / 2, u + l / 2), v0 = min(-q[3] / 2, v - w / 2), v1 = max(q[3] / 2, v + w / 2), A = (u1 - u0) * (v1 - v0); if (max(u1 - u0, v1 - v0) > 2400 || A > (dt + lon(p)) * 1.7) continue;
        const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, h = round((q[5] * dt + p[5] * lon(p)) / (dt + lon(p))); q = [round((q[0] + cu * c - cv * s) / 10) * 10, round((q[1] + cu * s + cv * c) / 10) * 10, round((u1 - u0) / 10) * 10, round((v1 - v0) / 10) * 10, q[4], h, ...q.slice(6)]; dt += lon(p); tat.add(j); doi = true; break tim; } }
    ra.push(q); }
  return ra;
}
export function taoXa({ nen = docNen(), nha = docNha(), bao = () => { } } = {}) {
  const E = docOsm(), cV = veC(VUNG), cL = veC(LOI), vungLoi = hop([...cV, ...cL]);

  // 1. một khối nước liền cho cả vùng, vành và lõi (giản lược chung rồi mới cắt: hai bên ranh khớp nhau)
  const wN = []; for (const k in nen.k) for (const t of nen.k[k].t) wN.push(...veC(t.w.map(p => p.map(un))));
  const wL = JSON.parse(fs.readFileSync(path.join(GOC, 'game/data/ground.json'), 'utf8')).flatMap(t => veC(t.w.map(p => p.map(un))));
  const khungN = vuong(...NGOAI), wV = []; for (const e of E) if (e.type !== 'node' && laNuoc(e.tags || {})) { const v = vongOsm(e); if (v.o.length) wV.push(...giao(tru(hop(v.o.map(r => huong(r, true))), v.i.map(r => huong(r, true))), khungN)); }
  let W = hop([...hop(wN), ...giao(hop(wL), cL), ...tru(hop(wV), vungLoi)]); W = no(no(W, .7), -.7); W = hop(gon(W, 1.1, 120)); bao(`nước ${(dt(W) / 1e6).toFixed(2)} km2, ${W.reduce((s, r) => s + r.length, 0)} đỉnh`);

  // 2. nền từng khối
  const L = new Map(), lay = (i, j, n) => { const k = `${i}_${j}_${n}`; if (!L.has(k)) L.set(k, { i, j, n, nha: [] }); return L.get(k); };
  const nenVanh = []; for (const e of E) { if (e.type === 'node') continue; const q = lopVanh(e.tags || {}); if (!q) continue; const v = vongOsm(e); if (!v.o.length) continue; const c = tru(hop(v.o.map(r => huong(r, true))), v.i.map(r => huong(r, true))), b = C.Clipper.GetBounds(c); nenVanh.push({ q, c, b: [b.left / S, b.top / S, b.right / S, b.bottom / S] }); }
  const CAT = [['g', 1.6, 60], ['u', 1.6, 60], ['c', 2, 80], ['a', 2, 80]], nheN = j => CO_TD && j * K < -1400 ? 1 : 0; // Thủ Đức: mảng cỏ nhỏ, mép răng cưa giản lược mạnh hơn
  for (const [i, j] of KHOI) {
    const r = lay(i, j, 0), ph = veC(phanVung(i, j)), w = giao(ph, W), N = nen.k[`${i}_${j}`], x = i * K, z = j * K; r.w = ps(w); r.l = ps(tru(ph, w)); r.lk = khuTai(x + K / 2, z + K / 2);
    if (!N) continue; for (const [t, d, nho] of CAT) { const a = N.t.flatMap(o => veC((o[t] || []).map(p => p.map(un)))); r[t === 'c' ? 'c2' : t] = a.length ? ps(gon(no(no(hop(a), 1.2), -1.2), nheN(j) ? d * 1.6 : d, nheN(j) ? nho * 4 : nho)) : []; }
    const g = new LuoiCay(i, j); for (const t of N.tr) g.them(t[0] / 100, t[1] / 100, Math.PI * (t[2] / 20) ** 2, NHOM[t[3]]);
    for (const [loai, mat, v] of N.veg) { const nh = NHOM[loai]; if (!nh) continue; const p = (Array.isArray(v[0]) ? v : [v]).map(un); g.mang([p], mat / 100 * Math.PI * TAN[loai] ** 2 * .8, nh); }
    r.cay = g.xuat();
  }
  for (const [i, j] of VANH) {
    const r = lay(i, j, 1), ph = veC(phanVanh(i, j)), w = giao(ph, W), x = i * K, z = j * K; r.w = ps(w); r.l = ps(tru(ph, w)); const m = { g: [], u: [], c2: [], a: [] }, g = new LuoiCay(i, j), dat = tru(ph, w);
    for (const n of nenVanh) { if (n.b[0] > x + K || n.b[2] < x || n.b[1] > z + K || n.b[3] < z) continue; const c = giao(n.c, dat); if (!c.length) continue; m[n.q[0]].push(...c); if (n.q[1]) g.mang(daGiac(c).map(p => p.map(q => q.map(fromC))), n.q[2], n.q[1]); }
    for (const t in m) r[t] = m[t].length ? ps(gon(hop(m[t]), 2.5, 150)) : []; r.cay = g.xuat();
  }
  // nền ngoài cùng: phần không thuộc khối nào, trừ dải nhà nền của edge.js quanh lõi (hộp lõi nới 720 m)
  const phu = hop([...KHOI, ...VANH].flatMap(([i, j]) => vuong(i * K, j * K, i * K + K, j * K + K))), ria = tru(tru(khungN, phu), vuong(W_B[0] - 720, W_B[1] - 720, W_B[2] + 720, W_B[3] + 720)), wR = giao(ria, W), ngoai = { w: ps(gon(wR, 6, 2000)), l: ps(tru(ria, gon(wR, 6, 2000))) };
  bao(`nền ${L.size} khối`);

  // 3. đường ở vành: [rộng dm, cấp | 2 nếu là cầu, tuyến]. Đường trong vùng chơi thì game lấy từ W.roads. Bỏ chỗ edge.js lo (có nhà nền), bỏ khúc cầu của lõi thò ra ngoài hình lõi (ground.js dựng trọn cầu)
  const coK = new Set([...KHOI, ...VANH].map(q => q[0] + ',' + q[1])), cauL = new Map(), o10 = v => floor(v / 10);
  for (const p of cauLoi()) for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], n = max(1, Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let u = 0; u <= n; u++) { const x = a[0] + (b[0] - a[0]) * u / n, z = a[1] + (b[1] - a[1]) * u / n, q = o10(x) + ',' + o10(z); if (chu(x, z) === 0) (cauL.get(q) || cauL.set(q, []).get(q)).push([x, z]); } }
  const veO = (v, cau) => {
    const [x, z] = v; if (chu(x, z) !== 0) return false;
    if (x > W_B[0] - 720 && x < W_B[2] + 720 && z > W_B[1] - 720 && z < W_B[3] + 720 && !coK.has(floor(x / K) + ',' + floor(z / K))) return false;
    if (cau) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if ((cauL.get(o10(x) + i + ',' + (o10(z) + j)) || []).some(q => hypot(q[0] - x, q[1] - z) < 4)) return false;
    return true;
  };
  const duong = []; for (const e of E) {
    const t = e.tags || {}; if (e.type !== 'way' || !e.geometry || t.tunnel === 'yes' || t.area === 'yes') continue; const b = beRong(t); if (!b) continue;
    const p = e.geometry.filter(Boolean).map(q => P(q.lon, q.lat)), xuat = l => { if (l.length < 2) return; const c = l.map(toC); let g = c.length > 3 ? moGian(c, 1.2) : c; if (t.bridge && t.bridge !== 'no') g = g.flatMap((q, i) => { if (!i) return [q]; const a = g[i - 1], n = max(1, round(hypot(q.X - a.X, q.Y - a.Y) / S / 25)); return Array.from({ length: n }, (_, k) => ({ X: a.X + (q.X - a.X) * (k + 1) / n, Y: a.Y + (q.Y - a.Y) * (k + 1) / n })); }); duong.push([round(b[0] * 10), b[1] | (t.bridge && t.bridge !== 'no' ? 2 : 0), g.map(fromC)]); };
    const cau = t.bridge && t.bridge !== 'no'; let l = []; for (let k = 0; k < p.length; k++) { // cắt phần nằm ngoài vùng chơi, chia nhỏ 4 m quanh ranh
      if (k) { const a = p[k - 1], q = p[k], d = hypot(q[0] - a[0], q[1] - a[1]), n = max(1, Math.ceil(d / 4)), ng = veO(a, cau), nq = veO(q, cau); if (ng && nq && d < 60) { l.push(q); continue; } for (let u = 1; u <= n; u++) { const v = [a[0] + (q[0] - a[0]) * u / n, a[1] + (q[1] - a[1]) * u / n]; if (veO(v, cau) && v[0] > NGOAI[0] && v[0] < NGOAI[2] && v[1] > NGOAI[1] && v[1] < NGOAI[3]) l.push(v); else { xuat(l); l = []; } } } else if (veO(p[0], cau)) l.push(p[0]);
    } xuat(l);
  }
  caoCau(duong); bao(`đường vành ${duong.length}`);

  // 4. hộp nhà: gom theo khối, cao trước thấp sau (game bớt dần nhà thấp khi ra xa)
  const mau = nha.mau, mi = new Map(mau.map((m, k) => [m, k])); if (mau.length > 256) throw Error('bảng màu quá 256');
  const them = (r, x, z, l, w, a, chan, h, t, m, km) => { const g = -DEM_GOC, cx = x - r.i * K - g, cz = z - r.j * K - g; if (cx < 0 || cz < 0 || cx > 650 || cz > 650 || l < .5 || h < 1 || chu(x, z) === 1) return; r.nha.push([round(cx * 10) * 10, round(cz * 10) * 10, min(65535, max(1, round(l * 5)) * 20), min(65535, max(1, round(w * 5)) * 20), round(a / Math.PI * 256) & 255, round(h * 10), min(255, round(chan)), mi.get(t), mi.get(m) & 31 | km << 5]); };
  // chỗ có mốc dựng tay (moc-*.json) thì không dựng hộp; nha.mjs đã bỏ sẵn, lọc lại phòng khi nha.json cũ hơn file mốc
  const VM = docMoc().vong.map(v => v.p).map(p => ({ p, a: min(...p.map(q => q[0])), b: max(...p.map(q => q[0])), c: min(...p.map(q => q[1])), d: max(...p.map(q => q[1])) }));
  const trongMoc = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const thapTay = (x, z) => VM.some(v => x > v.a && x < v.b && z > v.c && z < v.d && trongMoc(v.p, x, z));
  for (const b of nha.b) { const r = lay(b.i, b.j, 0); for (const q of b.xa) if (!thapTay(q[0], q[1])) them(r, ...q, b.tuong, b.mai, b.kieuMai); }
  for (const v of nha.vanh) if (!thapTay(v.x, v.z)) them(lay(v.i, v.j, 1), v.x, v.z, v.l, v.w, v.a, v.chan, v.h, v.tuong, v.mai, v.kieuMai);

  // Thủ Đức dày nhà ống: gộp các hộp liền vách, cùng hướng, cao gần bằng nhau (dãy dài tới 24 m) cho nhẹ tệp tải lúc mở. Chỉ cảnh xa, bản gần không đổi
  if (CO_TD) { let truoc = 0, sau = 0; for (const r of L.values()) if (!r.n && r.j * K < -1400) { truoc += r.nha.length; r.nha = gopDay(r.nha); sau += r.nha.length; } bao(`gộp dãy cảnh xa ${truoc} -> ${sau}`); }

  // 5. xuất
  const R = [...L.values()].sort((a, b) => a.n - b.n || a.i - b.i || a.j - b.j), nb = R.reduce((s, r) => s + r.nha.length, 0), nc = R.filter(r => r.cay).length, bin = new Uint8Array(nb * 14 + nc * NG * NG * 2), dv = new DataView(new ArrayBuffer(14)); let o = 0, oc = nb * 14; // hộp nhà xếp theo cột byte (byte 0 của mọi hộp, rồi byte 1...): gzip nhỏ hơn hẳn
  const khoi = R.map(r => {
    r.nha.sort((a, b) => b[5] - a[5]); const dau = o; for (const q of r.nha) { for (let k = 0; k < 4; k++) dv.setUint16(k * 2, q[k], true); dv.setUint8(8, q[4]); dv.setUint16(9, q[5], true); dv.setUint8(11, q[6]); dv.setUint8(12, q[7]); dv.setUint8(13, q[8]); for (let k = 0; k < 14; k++) bin[k * nb + o] = dv.getUint8(k); o++; }
    const k = { i: r.i, j: r.j, n: r.n, o: dau, c: r.nha.length }; if (r.cay) { bin.set(r.cay, oc); k.cay = oc; oc += r.cay.length; } if (r.lk) k.lk = r.lk; for (const t of ['l', 'w', 'g', 'u', 'c2', 'a']) if (r[t]?.length) k[t] = r[t]; return k;
  });
  bao(`${nb} hộp nhà, ${nc} lưới cây`); return { json: { v: 1, dem: DEM_GOC, mau, nuoc: nen.nuoc, khoi, duong, ngoai }, bin };
}
const duongLoi = () => { const tat = new Set(TAT.e); return JSON.parse(fs.readFileSync(path.join(GOC, 'game/data/roads.json'), 'utf8')).filter((r, i) => r.h && !tat.has(i)); }, cauLoi = () => duongLoi().map(r => un(r.p));
// Cầu ở vành không có cao độ trong OSM: leo dốc 3,5% từ chỗ chạm đất, cầu ngắn thì thấp, cầu nối từ vùng chơi hay từ cầu của lõi ra thì lấy đúng cao độ ở chỗ nối.
// Bỏ đoạn đã có mốc dựng tay (moc-cau.json). Kết quả ghi vào phần tử thứ tư của mỗi cầu: cao độ (dm) từng đỉnh.
function caoCau(L) {
  const q2 = JSON.parse(fs.readFileSync(path.join(GOC, 'tools/.tam/q2/duong.json'), 'utf8')).roads.filter(r => r.h).concat(duongLoi()), gan = []; for (const r of q2) { const p = un(r.p); for (const k of [0, p.length - 1]) gan.push([...p[k], r.h[k] / 100]); }
  const moc = JSON.parse(fs.readFileSync(path.join(GOC, 'tools/q2/moc-cau.json'), 'utf8')).flatMap(m => m.xoa || []), trong = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const N = new Map(), kh = p => round(p[0] * 2) + ',' + round(p[1] * 2), nut = p => { const k = kh(p); if (!N.has(k)) N.set(k, { p, e: [], dat: 1e9, cao: 1e9, h: 0 }); return N.get(k); }, C2 = [], datN = new Set();
  for (const l of L) { const p = l[2]; if (!(l[1] & 2)) { for (const q of p) datN.add(kh(q)); continue; } let d = 0; for (let i = 1; i < p.length; i++) d += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const a = nut(p[0]), b = nut(p.at(-1)); a.e.push([b, d]); b.e.push([a, d]); C2.push([l, a, b, d]); }
  for (const [k, n] of N) { const g = gan.filter(q => hypot(q[0] - n.p[0], q[1] - n.p[1]) < 14).sort((a, b) => hypot(a[0] - n.p[0], a[1] - n.p[1]) - hypot(b[0] - n.p[0], b[1] - n.p[1]))[0]; if (g && g[2] > 1) { n.cao = 0; n.h = g[2]; } else if (datN.has(k) || n.e.length < 2) n.dat = 0; }
  for (const [t, mang] of [['dat'], ['cao', 'h']]) for (let doi = true; doi;) { doi = false; for (const n of N.values()) for (const [m, d] of n.e) if (n[t] + d < m[t] - .01) { m[t] = n[t] + d; if (mang) m[mang] = n[mang]; doi = true; } }
  const cao = (dat, c, h, dai) => c < 1e8 && dat < 1e8 ? h * (t => t * t * (3 - 2 * t))(dat / (dat + c || 1)) : c < 1e8 ? h : min(dai > 260 ? 8 : dai > 90 ? 3.5 : .8, .25 + dat * .035);
  for (const [l, a, b, d] of C2) { const p = l[2], h = []; let s = 0; const dai = min(a.dat, 1e6) + min(b.dat, 1e6) + d; for (let i = 0; i < p.length; i++) { if (i) s += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const g = a.cao + s < b.cao + d - s ? a : b; h.push(round(10 * cao(min(a.dat + s, b.dat + d - s), min(a.cao + s, b.cao + d - s), g.h, dai))); } l[3] = h; }
  for (let i = L.length - 1; i >= 0; i--) { const p = L[i][2], m = p.length >> 1, x = (p[m - 1][0] + p[m][0]) / 2, z = (p[m - 1][1] + p[m][1]) / 2; if (L[i][3] && moc.some(r => trong(r, x, z))) L.splice(i, 1); else L[i][2] = tuyen(p); }
}
function moGian(c, d) { // Douglas-Peucker trên tuyến hở
  const giu = new Uint8Array(c.length), st = [[0, c.length - 1]], D = d * S; giu[0] = giu[c.length - 1] = 1;
  while (st.length) { const [a, b] = st.pop(), A = c[a], B = c[b], l = hypot(B.X - A.X, B.Y - A.Y) || 1e-9; let bd = D, bi = -1; for (let i = a + 1; i < b; i++) { const e = Math.abs((c[i].X - A.X) * (B.Y - A.Y) - (c[i].Y - A.Y) * (B.X - A.X)) / l; if (e > bd) { bd = e; bi = i; } } if (bi > 0) { giu[bi] = 1; st.push([a, bi], [bi, b]); } }
  return c.filter((_, i) => giu[i]);
}
export function ghiXa(ra = path.join(GOC, 'game/data/q2'), o = {}) { const { json, bin } = taoXa(o), s = JSON.stringify(json); fs.mkdirSync(ra, { recursive: true }); fs.writeFileSync(path.join(ra, 'xa.json'), s); fs.writeFileSync(path.join(ra, 'xa.bin'), bin); return { json: s, bin }; }

if (process.argv[1] === TAY) {
  const { gzipSync } = await import('node:zlib'), T = Date.now(), ra = process.argv.find(a => a.startsWith('--ra='))?.slice(5), q = ghiXa(ra && path.resolve(ra), { bao: s => console.log(((Date.now() - T) / 1000).toFixed(1).padStart(6) + ' s', s) });
  for (const [t, d] of [['xa.json', q.json], ['xa.bin', q.bin]]) console.log(t, (d.length / 1e6).toFixed(2), 'MB, gzip', (gzipSync(d).length / 1e3).toFixed(0), 'KB');
  const J = JSON.parse(q.json), d = {}; for (const k of J.khoi) for (const t of ['l', 'w', 'g', 'u', 'c2', 'a']) if (k[t]) d[t] = (d[t] || 0) + JSON.stringify(k[t]).length; console.log('ký tự từng lớp', d, 'đường', JSON.stringify(J.duong).length, 'ngoài', JSON.stringify(J.ngoai).length);
}
