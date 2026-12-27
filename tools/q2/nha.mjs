// Nhà quận 2: từ hình bao Overture + OSM, chiều cao đo 2023, các bảng tháp có nguồn -> tools/.tam/q2/nha.json
//   node tools/q2/nha.mjs              dựng rồi in bảng kiểm
//   node tools/q2/nha.mjs --khong-moc  giữ cả nhà thuộc mốc dựng tay (để kiểm tháp), ghi nha-du.json
//   import { docNha } from './nha.mjs' dữ liệu đã giải nén ra mét
// Nguyên tắc: KHÔNG bịa nhà lấp chỗ trống. Chỉ có hình bao có nguồn, nhà thấy trên lưới vệ tinh 2023, và sửa tay ở sua-nha.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ClipperLib from 'clipper-lib';
import { P, K, KHOI, VANH, CANH_LO, TAT, chu, khoiCua, docOsm, vongOsm, laNuoc, un } from './vung.mjs';
import { docTho, LUOI, CO_TD } from './tho.mjs';
import { docDuong } from './duong.mjs';
import { boDau } from './kieu-duong.mjs';
import { khuTai as khuTai0 } from './khu.mjs';
const khuTai = (x, z) => { const k = khuTai0(x, z); return k === 'Q' ? 'B' : k; }; // nhà ở trung tâm quận 1 theo luật phố kinh doanh
import { hash, KHU_DT, CUM_LK, COMPOUND, KN, BangKn, khuNha, khuDay, mauXa, lin, WALL, TON, tenBien, AN, HANG, loaiCua, TRUC } from './kieu-nha.mjs';

const TAY = fileURLToPath(import.meta.url), GOC = path.resolve(path.dirname(TAY), '../..'), DAY = path.dirname(TAY);
export const RA = path.join(GOC, 'tools/.tam/q2/nha.json');
const docJ = f => JSON.parse(fs.readFileSync(f, 'utf8')), hyp = Math.hypot, { floor, round, min, max, abs, ceil } = Math;
const r2 = v => round(v * 100), ring = p => { const o = []; let px = 0, pz = 0; for (const q of p) { const x = r2(q[0]), z = r2(q[1]); o.push(x - px, z - pz); px = x; pz = z; } return o; };

// ---------- đọc lại kết quả ----------
// b: { i, j, type, h, seed, p, f, name, sn, fd, kn, xa: [[cx, cz, dài, rộng, góc, chân, cao], ...], tuong, mai, kieuMai }
export function docNha(f = RA) {
  const d = docJ(f);
  return {
    ...d, b: d.b.map((r, n) => {
      const [i, j, type, h, seed, p, fr, name, sn, kn] = r, x = d.x[n];
      return { i, j, type, h: h / 10, seed, p: un(p), f: fr, name: name || '', sn: sn < 0 ? -1 : sn >> 1, fd: sn < 0 ? 0 : sn & 1, kn, tuong: d.mau[x[0]], mai: d.mau[x[1]], kieuMai: x[2], xa: x[3].map(q => [q[0] / 100, q[1] / 100, q[2] / 100, q[3] / 100, q[4] / 1000, q[5] / 10, q[6] / 10]) };
    }),
    vanh: d.vanh.map(q => ({ i: q[0], j: q[1], x: q[2] / 10, z: q[3] / 10, l: q[4] / 10, w: q[5] / 10, a: q[6] / 1000, chan: q[7] / 10, h: q[8] / 10, tuong: d.mau[q[9]], mai: d.mau[q[10]], kieuMai: q[11] })),
  };
}

// ---------- hình học ----------
const C = ClipperLib, S = 1000, toC = p => ({ X: round(p[0] * S), Y: round(p[1] * S) }), fromC = p => [p.X / S, p.Y / S], NZ = C.PolyFillType.pftNonZero;
const bool = (op, a, b) => { const c = new C.Clipper(), o = new C.Paths(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b?.length) c.AddPaths(b, C.PolyType.ptClip, true); c.Execute(op, o, NZ, NZ); return o; };
const giao = (a, b) => bool(C.ClipType.ctIntersection, a, b), tru = (a, b) => b.length ? bool(C.ClipType.ctDifference, a, b) : a, hop = a => bool(C.ClipType.ctUnion, a);
const noi = (a, r, tron = 0) => { const c = new C.ClipperOffset(2, .05 * S), o = new C.Paths(); c.AddPaths(a, tron ? C.JoinType.jtRound : C.JoinType.jtMiter, C.EndType.etClosedPolygon); c.Execute(o, r * S); return o; };
const S2 = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const thuan = p => S2(p) < 0 ? p.slice().reverse() : p, vC = p => thuan(p).map(toC), dtC = a => a.reduce((s, p) => s + C.Clipper.Area(p), 0) / S / S; // lỗ có dấu âm
const hopBao = p => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of p) { if (x < b[0]) b[0] = x; if (z < b[1]) b[1] = z; if (x > b[2]) b[2] = x; if (z > b[3]) b[3] = z; } return b; };
const tamDinh = p => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };
const trong = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function sach(p, sai = .07) { // bỏ đỉnh trùng, thẳng hàng (Douglas-Peucker trên vòng kín, lệch tối đa `sai` mét)
  let o = p.map(q => [round(q[0] * 100) / 100, round(q[1] * 100) / 100]); o = o.filter((q, i) => { const a = o[(i + o.length - 1) % o.length]; return hyp(q[0] - a[0], q[1] - a[1]) > .05; }); const n = o.length; if (n < 3) return [];
  let k = 0, m = -1; for (let i = 0; i < n; i++) { const d = hyp(o[i][0] - o[0][0], o[i][1] - o[0][1]); if (d > m) { m = d; k = i; } } let k0 = 0; m = -1; for (let i = 0; i < n; i++) { const d = hyp(o[i][0] - o[k][0], o[i][1] - o[k][1]); if (d > m) { m = d; k0 = i; } } // hai đỉnh xa nhau nhất chắc chắn là góc
  const giu = new Uint8Array(n), st = [[min(k, k0), max(k, k0)], [max(k, k0), min(k, k0) + n]]; giu[k] = giu[k0] = 1;
  while (st.length) { const [a, b] = st.pop(), A = o[a % n], B = o[b % n], l = hyp(B[0] - A[0], B[1] - A[1]) || 1e-9; let bd = sai, bi = -1; for (let i = a + 1; i < b; i++) { const q = o[i % n], d = abs((q[0] - A[0]) * (B[1] - A[1]) - (q[1] - A[1]) * (B[0] - A[0])) / l; if (d > bd) { bd = d; bi = i; } } if (bi >= 0) { giu[bi % n] = 1; st.push([a, bi], [bi, b]); } }
  const v = o.filter((q, i) => giu[i]); if (v.length < 3) return [];
  // gai: đi ra tới B rồi quay ngược theo vết cũ (A-B-A), không có diện tích mà thành tường mỏng
  const g = v.findIndex((q, i) => { const a = v[(i + v.length - 1) % v.length], c = v[(i + 1) % v.length], ux = a[0] - q[0], uz = a[1] - q[1], wx = c[0] - q[0], wz = c[1] - q[1], lu = hyp(ux, uz), lw = hyp(wx, wz); return ux * wx + uz * wz > .998 * lu * lw && abs(ux * wz - uz * wx) < .15 * max(lu, lw); });
  return g < 0 ? thuan(v) : sach(v.filter((q, i) => i !== g), sai);
}
export function hopXoay(p) { // hình chữ nhật nhỏ nhất: { x, z, l, w, a (0..π, theo cạnh dài), dt }
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < .4) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
    for (const q of p) { const s = q[0] * ux + q[1] * uz, t = -q[0] * uz + q[1] * ux; if (s < s0) s0 = s; if (s > s1) s1 = s; if (t < t0) t0 = t; if (t > t1) t1 = t; }
    const dt = (s1 - s0) * (t1 - t0); if (!best || dt < best.dt) best = { dt, s0, s1, t0, t1, ux, uz };
  }
  if (!best) return null; let { s0, s1, t0, t1, ux, uz, dt } = best, s = (s0 + s1) / 2, t = (t0 + t1) / 2, l = s1 - s0, w = t1 - t0, a = Math.atan2(uz, ux); if (w > l) { [l, w] = [w, l]; a += Math.PI / 2; } a = ((a % Math.PI) + Math.PI) % Math.PI;
  return { x: ux * s - uz * t, z: uz * s + ux * t, l, w, a, dt };
}
const gocHop = h => { const c = Math.cos(h.a), s = Math.sin(h.a), l = h.l / 2, w = h.w / 2; return thuan([[-l, -w], [l, -w], [l, w], [-l, w]].map(([a, b]) => [h.x + a * c - b * s, h.z + a * s + b * c])); };
// xấp xỉ hình bằng tối đa n hộp xoay
function chiaHop(p, n = 3) {
  const h = hopXoay(p); if (!h) return []; if (n < 2 || abs(S2(p)) / h.dt > .74 || h.dt < 60) return [h];
  let best = null; const c = Math.cos(h.a), s = Math.sin(h.a), pc = [p.map(toC)], X = 900;
  for (const doc of [1, 0]) for (const k of [.3, .4, .5, .6, .7]) {
    const D = (doc ? h.l : h.w) * (k - .5), nua = e => [[-X, e ? D : -X], [X, e ? D : -X], [X, e ? X : D], [-X, e ? X : D]].map(([u, v]) => doc ? [v, u] : [u, v]).map(([u, v]) => [h.x + u * c - v * s, h.z + u * s + v * c]);
    const A = [], B = []; for (const [e, o] of [[0, A], [1, B]]) for (const q of giao(pc, [vC(nua(e))])) o.push(q.map(fromC)); if (A.length !== 1 || B.length !== 1) continue; const a = hopXoay(A[0]), b = hopXoay(B[0]); if (!a || !b) continue;
    if (!best || a.dt + b.dt < best.t) best = { t: a.dt + b.dt, A: A[0], B: B[0], a, b };
  }
  if (!best || best.t > h.dt * .88) return [h];
  const fa = abs(S2(best.A)) / best.a.dt, fb = abs(S2(best.B)) / best.b.dt; return n > 2 && min(fa, fb) < .7 ? fa < fb ? [...chiaHop(best.A, 2), best.b] : [best.a, ...chiaHop(best.B, 2)] : [best.a, best.b];
}
// nới đa giác có lỗ, trả lại dạng [ngoài, lỗ...]
function noiLo(polys, r) { const c = new C.ClipperOffset(2, .1 * S), t = new C.PolyTree(), v = []; for (const p of polys) p.forEach((q, i) => { const k = q.map(toC); if (C.Clipper.Orientation(k) !== (i === 0)) k.reverse(); v.push(k); }); c.AddPaths(v, C.JoinType.jtRound, C.EndType.etClosedPolygon); c.Execute(t, r * S); return C.JS.PolyTreeToExPolygons(t).map(e => [e.outer.map(fromC), ...e.holes.map(h => h.map(fromC))]); }
// chỉ mục ô vuông theo hộp bao
class Luoi {
  constructor(o = 40) { this.o = o; this.m = new Map(); }
  them(v, b) { const o = this.o; for (let i = floor(b[0] / o); i <= floor(b[2] / o); i++) for (let j = floor(b[1] / o); j <= floor(b[3] / o); j++) { const k = i * 65536 + j, L = this.m.get(k); L ? L.push(v) : this.m.set(k, [v]); } }
  tim(b) { const o = this.o, s = new Set(); for (let i = floor(b[0] / o); i <= floor(b[2] / o); i++) for (let j = floor(b[1] / o); j <= floor(b[3] / o); j++) for (const v of this.m.get(i * 65536 + j) || []) s.add(v); return s; }
  o1(x, z) { return this.m.get(floor(x / this.o) * 65536 + floor(z / this.o)) || []; }
}
const giaoBB = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
// đa giác lớn -> cắt sẵn theo ô 80 m
class TamCat {
  constructor(polys) { this.g = new Luoi(480); this.m = new Map(); this.t = new Map(); for (const p of polys) { const b = hopBao(p[0]); this.g.them({ c: p.map((r, i) => { const q = r.map(toC); if (C.Clipper.Orientation(q) !== (i === 0)) q.reverse(); return q; }), b }, b); } }
  o(i, j) {
    const k = i * 65536 + j; if (this.m.has(k)) return this.m.get(k); const R = (a, b, c, d) => [vC([[a, b], [c, b], [c, d], [a, d]])];
    // cắt dần từ ô 7680 m xuống ô 480 m: mặt đường cả vùng là một đa giác liền, cắt thẳng cho từng ô 480 m thì lần nào cũng phải duyệt hết
    const lop = (L, I, J) => { const kk = L * 4294967296 + I * 65536 + J; if (this.t.has(kk)) return this.t.get(kk); const c = 480 * 2 ** L, b = [I * c - 1, J * c - 1, I * c + c + 1, J * c + c + 1]; let v; if (L > 3) { const q = new Set(); for (let x = I * c; x < I * c + c; x += 480) for (let z = J * c; z < J * c + c; z += 480) for (const p of this.g.o1(x + 1, z + 1)) if (giaoBB(p.b, b)) q.add(p); v = [...q].flatMap(p => p.c); } else v = lop(L + 1, floor(I / 2), floor(J / 2)); v = v.length ? giao(v, R(...b)) : []; this.t.set(kk, v); return v; };
    const g = lop(0, floor(i / 6), floor(j / 6)), v = g.length ? giao(g, R(i * 80 - .02, j * 80 - .02, i * 80 + 80.02, j * 80 + 80.02)) : []; this.m.set(k, v); return v;
  }
  quanh(b) { const o = []; for (let i = floor(b[0] / 80); i <= floor(b[2] / 80); i++) for (let j = floor(b[1] / 80); j <= floor(b[3] / 80); j++) o.push(...this.o(i, j)); return o; }
  co(x, z) { const q = toC([x, z]); let s = 0; for (const p of this.o(floor(x / 80), floor(z / 80))) if (C.Clipper.PointInPolygon(q, p)) s += C.Clipper.Orientation(p) ? 1 : -1; return s > 0; }
  // tia từ (x, z) theo (nx, nz): khoảng cách tới mép tấm gần nhất, -1 nếu không gặp trong D mét
  tia(x, z, nx, nz, D) {
    const x1 = x + nx * D, z1 = z + nz * D; let t = 2;
    for (const p of this.quanh([min(x, x1), min(z, z1), max(x, x1), max(z, z1)])) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ax = p[j].X / S, az = p[j].Y / S, dx = p[i].X / S - ax, dz = p[i].Y / S - az, e = (x1 - x) * dz - (z1 - z) * dx; if (abs(e) < 1e-9) continue; const u = ((ax - x) * dz - (az - z) * dx) / e, v = ((ax - x) * (z1 - z) - (az - z) * (x1 - x)) / e; if (u >= 0 && u <= 1 && v >= -1e-6 && v <= 1 + 1e-6 && u < t) t = u;
    }
    return t <= 1 ? t * D : -1;
  }
}

// ---------- mốc dựng tay ----------
export function docMoc() { // { ma: Set, vong: [{ p, b, id }] }
  const ma = new Map(), vong = [];
  for (const f of fs.readdirSync(DAY).filter(f => /^moc-.*\.json$/.test(f))) {
    let L; try { L = docJ(path.join(DAY, f)); } catch { console.log('mốc hỏng, bỏ qua:', f); continue; }
    for (const m of L) for (const q of m.xoa || []) if (typeof q === 'string') ma.set(q, m.id); else if (Array.isArray(q) && q.length > 2) { let p = q.map(v => v.slice(0, 2)); if (hyp(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < .01) p.pop(); p = thuan(p); vong.push({ p, b: hopBao(p), id: m.id }); }
  }
  return { ma, vong };
}

// ================= dựng =================
export function dung({ khongMoc = false } = {}) {
  const T0 = Date.now(), dem = {}, tang = (k, n = 1) => { dem[k] = (dem[k] || 0) + n; }, bao = s => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(6) + ' s', s);
  const sua = docJ(path.join(DAY, 'sua-nha.json')), osm = docOsm(), D = docDuong(), moc = docMoc();
  const ov = docTho('overture-rong.json'), doN = docTho('do-nha-rong.json').v, cao = docTho('cao-that.json').v, ct = docJ(path.join(DAY, 'cong-trinh.json')).v, thap = docTho('thap-tu-luoi-rong.json').v;
  bao(`đọc xong: ${ov.length} hình bao, ${moc.ma.size} mã và ${moc.vong.length} vòng thuộc mốc`);

  // ---------- lưới 2023 ----------
  const HJ = docTho('height2023-rong.json'), PJ = docTho('presence2023-rong.json'), HB0 = docTho('height2023-rong.bin'), PB0 = docTho('presence2023-rong.bin'); let HB = HB0, PB = PB0;
  const GO = [LUOI.x0, LUOI.z0], G = LUOI.o, GW = LUOI.w, GH = LUOI.h, hs = HJ.step || .4, ps = PJ.step || .005, oi = (x, z) => { const i = floor((x - GO[0]) / G), j = floor((z - GO[1]) / G); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
  const quet = (p, f) => { // gọi f(chỉ số ô) cho mọi ô có tâm trong vòng p
    const b = hopBao(p); for (let j = max(0, ceil((b[1] - GO[1]) / G - .5)); j < min(GH, (b[3] - GO[1]) / G - .5); j++) { const z = GO[1] + (j + .5) * G, X = []; for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const a = p[i], c = p[k]; if ((a[1] > z) !== (c[1] > z)) X.push((c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]); } X.sort((a, c) => a - c); for (let k = 0; k + 1 < X.length; k += 2) for (let i = max(0, ceil((X[k] - GO[0]) / G - .5)); i < min(GW, (X[k + 1] - GO[0]) / G - .5); i++) f(j * GW + i); }
  };
  const doCao = p => { const v = []; let s = 0; quet(p, k => { v.push(HB[k] * hs); s += PB[k] * ps; }); if (v.length < 3) return [0, v.length ? s / v.length : 0]; v.sort((a, b) => a - b); const m = v[floor(v.length * .85)]; return [m < 1.6 ? 0 : m + .8, s / v.length]; };

  // ---------- vùng nước, công trường, khu đất ----------
  const nuoc = [], congTruong = [], congNghiep = [], khuDt = [], khuTruong = [], doOsm = new Map();
  for (const e of osm) {
    if (e.type === 'node') continue; const t = e.tags || {}, id = e.type[0] + e.id;
    if (laNuoc(t) && !/pool|fountain/.test(t.water || '')) { const v = vongOsm(e); for (const o of v.o) nuoc.push([o, ...v.i.filter(q => trong(o, q[0][0], q[0][1]))]); }
    if (/^(construction|brownfield|greenfield)$/.test(t.landuse || '')) for (const p of vongOsm(e).o) congTruong.push({ p, b: hopBao(p) });
    if (/^(industrial|harbour)$/.test(t.landuse || '')) for (const p of vongOsm(e).o) congNghiep.push({ p, b: hopBao(p) });
    if (/^(university|college|school|hospital|place_of_worship|monastery)$/.test(t.amenity || '') || t.landuse === 'religious') for (const p of vongOsm(e).o) khuTruong.push({ p, b: hopBao(p) });
    if (KHU_DT[id]) for (const p of vongOsm(e).o) khuDt.push({ p, b: hopBao(p), ...KHU_DT[id] });
    if (t.building || t['building:part']) doOsm.set(id, e);
  }
  for (const c of CUM_LK) khuDt.push({ ...c, b: hopBao(c.p) });
  const oDau = (L, x, z) => L.find(q => x > q.b[0] && x < q.b[2] && z > q.b[1] && z < q.b[3] && trong(q.p, x, z)), Nuoc = new TamCat(nuoc.filter(p => p[0].length > 2));

  // ---------- gom hình bao ----------
  const vk = new Set(VANH.map(k => k[0] * 65536 + k[1])), hk = new Set(KHOI.map(k => k[0] * 65536 + k[1])), N = [], V = [], coOsm = new Set(ov.map(b => b.osm).filter(Boolean));
  const theoOv = new Map(), theoOsm = new Map(); for (const c of cao) { if (c.ov >= 0) theoOv.set(c.ov, c); if (c.osm) theoOsm.set(c.osm, c); } const ctOsm = new Map(); for (const c of ct) if (c.osm) ctOsm.set(c.osm, ctOsm.has(c.osm) ? null : c); // hai toà chung một hình bao: để sua-nha.json lo
  const nhan = (g, o) => { for (const [n, c] of (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).entries()) themVong(c[0].slice(0, -1).map(q => P(q[0], q[1])), { ...o, phu: n }); };
  const themVong = (v, o) => { const p = sach(thuan(v)); if (p.length < 3) return; const A = S2(p); if (A < 12) return; const [x, z] = tamDinh(p), h = chu(x, z), k = khoiCua(x, z), kk = k[0] * 65536 + k[1]; if (h === 1 || (h === 2 ? !hk.has(kk) : !vk.has(kk))) return; (h === 2 ? N : V).push({ p, A, x, z, b: hopBao(p), ...o }); };
  ov.forEach((b, i) => { const t = b.osm ? doOsm.get(b.osm)?.tags : null, d = doN[i]; nhan(b.g, { id: b.id, ovi: i, osm: b.osm || null, may: b.src[0] !== 'O', ten: (b.name || t?.name || '').normalize('NFC'), cls: b.class || (t?.building && t.building !== 'yes' ? t.building : '') || '', sub: b.subtype || '', hOsm: b.height || parseFloat(t?.height) || 0, nf: b.num_floors || parseInt(t?.['building:levels']) || 0, me: d[1], pr: d[2], de: d[4] }); });
  for (const [id, e] of doOsm) { if (coOsm.has(id) || !e.tags.building || /^(no|roof)$/.test(e.tags.building)) continue; const t = e.tags; for (const p of vongOsm(e).o) { const m = doCao(p); themVong(p, { id, ovi: -1, osm: id, may: false, ten: (t.name || '').normalize('NFC'), cls: t.building === 'yes' ? '' : t.building, sub: '', hOsm: parseFloat(t.height) || 0, nf: parseInt(t['building:levels']) || 0, me: m[0], pr: m[1], de: 0, moi: 1 }); } }
  bao(`trong vùng ${N.length}, vành ${V.length}`);

  // ---------- bù lệch lưới 2023: ảnh chụp nghiêng nên mái nhà lệch 2-6 m về tây bắc so với hình bao, mỗi nơi một khác ----------
  { // mỗi khối 480 m: thử mọi độ dịch, lấy chỗ hình bao trùng lưới hiện diện nhất; gộp 3x3 khối cho chắc
    const D9 = [-8, 7], n1 = D9[1] - D9[0] + 1, O = new Map(), kh = b => khoiCua(b.x, b.z), diem = new Map();
    for (const b of N) { if (b.A < 30 || b.A > 700 || b.de > .5 || b.pr < .25 || b.me > 20) continue; const [i, j] = kh(b), k = i * 65536 + j, L = diem.get(k) || diem.set(k, { i, j, v: [] }).get(k), h = b.b; for (let z = h[1] + .6; z < h[3]; z += 1.7) for (let x = h[0] + .6; x < h[2]; x += 1.7) if (trong(b.p, x, z)) L.v.push(x, z); }
    for (const [k, L] of diem) { const T = new Float64Array(n1 * n1), n = L.v.length / 2, buoc = max(1, floor(n / 12000)); for (let c = 0; c < n; c += buoc) { const x = L.v[c * 2], z = L.v[c * 2 + 1]; for (let b = 0; b < n1; b++) for (let a = 0; a < n1; a++) { const q = oi(x + D9[0] + a, z + D9[0] + b); if (q >= 0) T[b * n1 + a] += PB0[q] * buoc; } } O.set(k, { i: L.i, j: L.j, n, T }); }
    const lech = (i, j) => { const T = new Float64Array(n1 * n1); let n = 0; for (const r of [1, 2, 4]) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (r > 1 && max(abs(a), abs(b)) <= (r === 2 ? 1 : 2)) continue; const o = O.get((i + a) * 65536 + j + b); if (!o) continue; const w = 1 / (1 + a * a + b * b); n += o.n * w; for (let c = 0; c < T.length; c++) T[c] += o.T[c] * w; } if (n > 3000) break; } if (n < 800) return [-2, -3]; let m = 0; for (let c = 0; c < T.length; c++) if (T[c] > T[m]) m = c;
      const a = m % n1, b = floor(m / n1), dinh = (l, c, r) => { const d = l - 2 * c + r; return d < 0 ? max(-.5, min(.5, (l - r) / (2 * d))) : 0; }; return [D9[0] + a + (a && a < n1 - 1 ? dinh(T[m - 1], T[m], T[m + 1]) : 0), D9[0] + b + (b && b < n1 - 1 ? dinh(T[m - n1], T[m], T[m + n1]) : 0)]; };
    const I0 = floor((GO[0] + 0) / 480) - 1, J0 = floor(GO[1] / 480) - 1, NI = ceil(GW * G / 480) + 3, NJ = ceil(GH * G / 480) + 3, F = new Float32Array(NI * NJ * 2); const [ki, kj] = khoiCua(240, 240); for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) { const [a, b] = lech(I0 + i + ki, J0 + j + kj); F[(j * NI + i) * 2] = a; F[(j * NI + i) * 2 + 1] = b; }
    HB = Buffer.alloc(HB0.length); PB = Buffer.alloc(PB0.length); // lưới đã nắn: ô (x, z) lấy từ (x + dx, z + dz), nội suy giữa tâm các khối
    for (let j = 0; j < GH; j++) { const z = GO[1] + (j + .5) * G, v = z / 480 - .5 - J0, b = floor(v), t = v - b; for (let i = 0; i < GW; i++) { const x = GO[0] + (i + .5) * G, u = x / 480 - .5 - I0, a = floor(u), s = u - a, o = (b * NI + a) * 2, q = o + NI * 2, dx = (F[o] * (1 - s) + F[o + 2] * s) * (1 - t) + (F[q] * (1 - s) + F[q + 2] * s) * t, dz = (F[o + 1] * (1 - s) + F[o + 3] * s) * (1 - t) + (F[q + 1] * (1 - s) + F[q + 3] * s) * t, k = oi(x + dx, z + dz); if (k >= 0) { HB[j * GW + i] = HB0[k]; PB[j * GW + i] = PB0[k]; } } }
    // đo lại; nhà cao còn lệch thêm vì nghiêng: thử thêm một bước dịch, chỗ nào trùng hơn thì lấy
    let truoc = 0, sau = 0, doi = 0; for (const b of N) { truoc += b.pr; let [m, p] = doCao(b.p); if (m > 22) for (const [a, c] of [[-1.5, -1], [-3, -1]]) { const [m2, p2] = doCao(b.p.map(q => [q[0] + a, q[1] + c])); if (p2 > p) { m = m2; p = p2; } } if (p >= b.pr || b.me > 0 && m > 0 && p > b.pr - .1) { if (abs(m - b.me) > 2) doi++; b.me = m; b.pr = p; } sau += b.pr; }
    const tb = [0, 1].map(c => { const L = [...O.values()].map(o => lech(o.i, o.j)[c]).sort((a, b) => a - b); return L.length ? [L[floor(L.length * .1)], L[L.length >> 1], L[floor(L.length * .9)]].map(v => v.toFixed(1)).join('/') : ''; }); bao(`bù lệch lưới: dx ${tb[0]} dz ${tb[1]} (p10/50/90), hiện diện TB ${(truoc / N.length).toFixed(3)} -> ${(sau / N.length).toFixed(3)}, ${doi} nhà đổi số đo quá 2 m`);
  }

  // hình trùng nhau: OSM mới không có trong Overture mà đè lên hình máy thì giữ OSM; hình bị đè quá nửa thì bỏ
  { const L = new Luoi(40); N.forEach(b => L.them(b, b.b)); for (const b of N) if (b.moi) for (const c of L.tim(b.b)) if (c !== b && !c.bo && giaoBB(b.b, c.b)) { const s = dtC(giao([vC(b.p)], [vC(c.p)])); if (s > c.A * .5) { if (c.may || s > b.A * .5 && !c.osm) c.bo = 'trùng OSM mới'; else if (s > b.A * .5) b.bo = 'trùng OSM cũ'; } } for (const b of N) if (!b.bo && b.de > .5) { if (b.osm) b.nghiDe = 1; else b.bo = 'bị đè'; } }
  const bon = (sua.bon || []).map(([x, z, r, h]) => ({ x, z, r, h, p: thuan(Array.from({ length: ceil(r * 1.15) + 3 }, (_, i, n = ceil(r * 1.15) + 3) => [x + r * Math.cos(i / n * 2 * Math.PI), z + r * Math.sin(i / n * 2 * Math.PI)])) }));
  const boMa = new Set((sua.bo || []).filter(q => typeof q === 'string')), boVong = (sua.bo || []).filter(q => typeof q !== 'string').map(q => ({ p: thuan(q), b: hopBao(q) })).concat(bon.map(q => ({ p: q.p, b: hopBao(q.p) }))), suaMa = sua.sua || {};
  for (const b of N) if (boMa.has(b.osm) || boMa.has(b.id) || oDau(boVong, b.x, b.z)) b.bo = 'sửa tay';
  for (const q of (sua.cat || []).map(thuan)) { const h = hopBao(q); for (const b of N) if (!b.bo && giaoBB(h, b.b)) (b.cat ??= []).push(q); } // giải toả một phần: nhà còn tâm ngoài vòng thì mất phần nằm trong vòng
  // sửa theo điểm đã xem ảnh vệ tinh: [x, z, 'bo' | 'giu' | kiểu], lấy hình bao lớn nhất chứa điểm
  let taiCon = sua.tai || []; const daSua = new Set(), suaTai = cuoi => { taiCon = taiCon.filter(([x, z, k]) => {
    let c = null; for (const b of N) if (!b.bo && x > b.b[0] && x < b.b[2] && z > b.b[1] && z < b.b[3] && (!c || b.A > c.A) && trong(b.p, x, z)) c = b;
    if (!c) { if (cuoi && !daSua.has(x + '_' + z) && !oDau(moc.vong, x, z)) console.log(`<< sua-nha.json tai: không còn nhà nào ở (${x}, ${z})`); return true; }
    daSua.add(x + '_' + z); if (k === 'bo') { c.bo = 'sửa tay'; return true; } // giữ lại cho lượt sau: lưới có thể dựng lại nhà ngay chỗ đó
    if (k === 'giu') c.giu = 1; else c.suaT = k; return false;
  }); }; suaTai(false);
  // hình bao do máy vẽ mà năm 2023 lưới không thấy gì: soi 80 mẫu trên ảnh vệ tinh thì dưới .08 gần như toàn bãi xe, container, sân trống, bụi cây; .08-.15 còn chừng nửa là nhà thật
  for (const b of N) if (!b.bo && b.may && !b.giu && b.me <= 3 && b.pr < (oDau(congNghiep, b.x, b.z) || khuTai(b.x, b.z) === 'H' || /^(cl|cang)$/.test(khuNha(b.x, b.z)) ? .15 : .08) && !oDau(khuDt, b.x, b.z)) b.bo = 'máy vẽ, không có trên lưới 2023';
  // máy nhận nhầm: lưới không thấy nhà, hình nhỏ
  for (const b of N) if (!b.bo && b.may && b.me === 0 && b.A < 60 && !oDau(khuDt, b.x, b.z)) { const h = hopXoay(b.p); if (b.pr < .03 || (h && h.w < 3.3 && h.l > 5 && h.l < 15 && b.pr < .25 && (oDau(congNghiep, b.x, b.z) || /^(cl|cang)$/.test(khuNha(b.x, b.z))))) b.bo = b.pr < .03 ? 'máy nhận nhầm' : 'thùng container, xe'; }

  // ---------- chiều cao theo nguồn ----------
  const anNguon = b => {
    const c = theoOv.get(b.ovi) || (b.osm && theoOsm.get(b.osm)), t = b.osm && ctOsm.get(b.osm), s = suaMa[b.osm] || suaMa[b.id];
    if (t && (t.tuong || t.ten)) { b.ct = t; b.ten ||= t.ten; }
    if (s?.h) return [s.h, 'sửa tay']; if (c) { b.ch = c; return [c.h, 'cao-that']; } if (t?.h) return [t.h, 'cong-trinh'];
    if (b.hOsm > 0 && b.hOsm < 400) return [b.hOsm, 'osm cao']; if (b.nf > 0 && b.nf < 90) return [b.nf >= 8 ? 4 + 3.35 * b.nf : 4 + 3.4 * (b.nf - 1), 'osm tầng'];
    return b.me > 0 ? [b.me, 'đo'] : [0, ''];
  };
  for (const b of N.concat(V)) [b.h, b.ngh] = anNguon(b);
  const phanOv = new Map(); for (const q of docTho('building_part-rong.json')) { const h = q.height || (q.num_floors ? (q.num_floors >= 8 ? 4 + 3.35 * q.num_floors : 4 + 3.4 * (q.num_floors - 1)) : 0); if (h && q.building_id) (phanOv.get(q.building_id) || phanOv.set(q.building_id, []).get(q.building_id)).push({ h, r: (q.g.type === 'Polygon' ? q.g.coordinates : q.g.coordinates[0])[0].slice(0, -1).map(c => P(c[0], c[1])) }); }
  // khối con (building:part) cao hơn hẳn số tầng ghi ở nhà mẹ: nhà mẹ chỉ ghi tầng đế
  for (const b of N) if (!b.bo && !/^(cao-that|cong-trinh|sửa tay)$/.test(b.ngh) && phanOv.has(b.id)) { const m = max(...phanOv.get(b.id).map(q => q.h)); if (m > b.h + 6) { b.h = m; b.ngh = 'osm khối con'; tang('cao theo khối con'); } }
  // số tầng OSM sai rõ so với số đo (nhà thấp): tin số đo
  for (const b of N) if (/^osm/.test(b.ngh) && b.me > 0 && b.me < 60 && b.h < 40 && b.h > b.me * 2 + 6) { b.h = b.me; b.ngh = 'đo'; tang('osm cao sai, lấy số đo'); }
  // khu đô thị đồng bộ: thẻ height tròn chục (30, 40) cho dãy 5 tầng, hoặc máy đo nhầm cây, cẩu
  for (const b of N) { if (b.bo) continue; const d = oDau(khuDt, b.x, b.z); if (!d?.tang || suaMa[b.osm]?.h) continue; if (b.ngh === 'osm cao' && !b.nf && b.me > 0 && b.h > b.me * 1.25 && b.me < 26) { b.h = b.me; b.ngh = 'đo'; tang('osm cao sai, lấy số đo'); } if (b.ngh === 'đo' && b.A < 700 && b.h > 7.5 + 3.3 * d.tang) { b.h = 4 + 3.3 * (d.tang - 1); b.ngh = 'thiết kế khu'; tang('đo nhầm trong khu đồng bộ'); } }
  { // OSM vẽ tháp thành một nhà riêng chồng lên đế (Cantavil, SOFIC, Sofitel...): giữ cả hai, tháp là thân
    const L = new Luoi(60); N.forEach(b => { if (!b.bo) L.them(b, b.b); });
    for (const b of N) {
      if (b.bo || !b.osm || b.h < 20 && !b.nghiDe) continue; let c = null;
      for (const q of L.tim(b.b)) if (q !== b && !q.bo && q.A > b.A * 1.05 && (!c || q.A > c.A) && dtC(giao([vC(b.p)], [vC(q.p)])) > b.A * .55) c = q;
      if (c && b.h >= 20 && /^(đo|hàng xóm|)$/.test(c.ngh)) { const v = []; quet(c.p, k => { const x = GO[0] + (k % GW + .5) * G, z = GO[1] + (floor(k / GW) + .5) * G; if (!trong(b.p, x, z)) v.push(HB[k] * hs); }); v.sort((x, y) => x - y); if (v.length > 5) c.h = max(5, min(c.h || 99, v[floor(v.length * .4)] + .8)); }
      if (c && b.h >= 20 && b.h > c.h + 6) { b.tren = c; c.coThan = 1; tang('tháp vẽ rời trên đế'); } else if (b.nghiDe) b.bo = 'bị đè';
    }
  }
  // tháp cao nghiêng trên lưới, đổ lên nhà thấp sát bên: nhà đó không cao như số đo
  const cachVong = (p, x, z) => { if (trong(p, x, z)) return 0; let d = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], q = p[(i + 1) % p.length], ux = q[0] - a[0], uz = q[1] - a[1], t = max(0, min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); d = min(d, hyp(a[0] + ux * t - x, a[1] + uz * t - z)); } return d; };
  const Lt = new Luoi(60); for (const b of N) if (!b.bo && max(b.h, b.osm ? b.me || 0 : 0) >= 42 && (b.osm || b.ch || b.ct || b.A >= 300)) Lt.them({ p: b.p, b: b.b, h: max(b.h, b.me || 0), A: b.A, goc: b }, b.b); // số đo, vì nguồn tính theo tầng có khi thấp hơn thật
  for (const v of moc.vong) Lt.them({ p: v.p, b: v.b, h: 60, A: S2(v.p), vong: 1 }, v.b);
  const canhThap = (b, h) => { for (const t of Lt.tim([b.x - 22, b.z - 22, b.x + 22, b.z + 22])) if (t.goc !== b && t.A > b.A * 1.3 && t.h > h * .72 && (!t.vong || h > 42) && cachVong(t.p, b.x, b.z) < 8 + .12 * t.h) return t; return null; };
  for (const b of N) if (!b.bo && b.may && b.ngh === 'đo' && b.h >= 24 && !oDau(congNghiep, b.x, b.z)) { const w = hopXoay(b.p)?.w || 5; if (b.h > 30 && b.A < 900 && canhThap(b, b.h)) { b.h = 0; b.ngh = ''; tang('bị tháp che, lấy theo hàng xóm'); } else if (b.h > w * 5.5) { b.h = w * 5.5; tang('quá mảnh, hạ cao'); } }
  { // không có gì: trung vị 7 nhà gần nhất có số đo, cùng cỡ
    const L = new Luoi(60), coCao = N.concat(V).filter(b => b.h && !b.bo && b.h < 30); coCao.forEach(b => L.them(b, [b.x, b.z, b.x, b.z]));
    for (const b of N.concat(V)) if (!b.h) { const g = [...L.tim([b.x - 90, b.z - 90, b.x + 90, b.z + 90])].map(q => [hyp(q.x - b.x, q.z - b.z) * (1 + abs(Math.log(q.A / b.A))), q.h]).sort((u, v) => u[0] - v[0]).slice(0, 7).map(q => q[1]).sort((u, v) => u - v); b.h = g.length ? min(g[g.length >> 1], b.A < 40 ? 7.5 : 15) : 4; b.ngh = 'hàng xóm'; }
  }
  if (!khongMoc) { // nhà thuộc mốc
    const L = new Luoi(60); moc.vong.forEach(v => L.them(v, v.b));
    const loc = (B, v) => { for (const b of B) { if (b.bo) continue; let m = moc.ma.get(b.osm) || moc.ma.get(b.id); if (!m) for (const q of L.tim(b.b)) { if (!giaoBB(q.b, b.b)) continue; if (trong(q.p, b.x, b.z)) { m = q.id; break; } const s = dtC(giao([vC(b.p)], [vC(q.p)])); if (s > b.A * .4) { m = q.id; break; } if (s > 1) (b.cat ??= []).push(q.p); } if (m) { b.bo = 'mốc'; b.moc = m; } } };
    loc(N); loc(V);
    for (const b of N) if (!b.bo && b.tren?.bo === 'mốc') { b.bo = 'mốc'; b.moc = b.tren.moc; console.log(`  tháp ${b.osm} ${b.ten} (${round(b.x)}, ${round(b.z)}, cao ${round(b.h)} m) nằm trên đế ${b.tren.osm} của mốc ${b.moc}: bỏ theo mốc`); }
  }
  for (const b of N) if (b.bo) tang('bỏ: ' + b.bo);
  bao('bỏ: ' + Object.entries(dem).map(q => q.join(' ')).join(', '));

  // ---------- tấm cắt: lòng đường, vỉa hè, mặt cầu, đường cũ ở mép lõi ----------
  const Rd = new TamCat(D.dat.r), Sd = new TamCat(D.dat.s), Rv = new TamCat(noiLo(D.dat.r, 1.5)), Vh = new TamCat([]), Mg = new TamCat(D.dat.t), cau = [];
  Vh.o = (i, j) => { const k = i * 65536 + j; if (!Vh.m.has(k)) { const a = Sd.o(i, j); Vh.m.set(k, a.length ? giao(a, Rv.o(i, j)) : []); } return Vh.m.get(k); }; // phần vỉa hè sát lòng đường
  const dai = (p, w) => { const o = []; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; const nx = (b[1] - a[1]) / l * w / 2, nz = -(b[0] - a[0]) / l * w / 2; o.push(thuan([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]])); } return o; };
  for (const r of D.roads) if (r.t && r.t <= 3 || r.h?.some(v => v > 2)) for (const q of dai(r.p, r.w + 1)) cau.push([q]);
  const duongLo = CANH_LO.flatMap(c => c.doan.flatMap(d => dai(d, c.w + (c.t ? 1 : 3)))); for (const q of duongLo) cau.push([q]); const Cau = new TamCat(cau);
  // nhà cũ của lõi còn giữ: không đè lên
  const cu = docJ(path.join(GOC, 'game/data/buildings.json')), tatB = new Set(TAT.b), Lcu = new Luoi(40); cu.forEach((b, i) => { if (tatB.has(i)) return; const p = thuan(un(b[3])); Lcu.them({ p, b: hopBao(p) }, hopBao(p)); });

  // đoạn đường để biết hạng và tên phố trước nhà
  const tenD = n => n < D.ten0 ? '' : D.names[n - D.ten0] || '', Ld = new Luoi(40); let tenCu = null; const tenDuong = n => { if (n >= D.ten0) return tenD(n); tenCu ??= docJ(path.join(GOC, 'game/data/meta.json')).reduce((s, q) => q.names || s, []); return tenCu[n] || ''; };
  for (const r of D.roads) { if (r.t === 5 || r.t === 4 || r.k) continue; const ten = tenDuong(r.n); for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i]; if (r.h && min(r.h[i - 1] ?? 0, r.h[i] ?? 0) > 2.5) continue; const l = hyp(b[0] - a[0], b[1] - a[1]); if (l < .05) continue; Ld.them({ a, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, l, c: r.c, w: r.w, ten }, hopBao([a, b])); } }
  const duongGan = (x, z, R, nx, nz) => { let best = null, bd = R; for (const s of Ld.tim([x - R, z - R, x + R, z + R])) { const t = max(0, min(s.l, (x - s.a[0]) * s.ux + (z - s.a[1]) * s.uz)), dx = s.a[0] + s.ux * t - x, dz = s.a[1] + s.uz * t - z, d = hyp(dx, dz); if (nx !== undefined && d > .5 && (dx * nx + dz * nz) / d < .6) continue; const e = d - s.w / 2; if (e < bd) { bd = e; best = s; } } return best && { ...best, d: bd }; };

  // ---------- nhà có trên lưới vệ tinh mà thiếu hình bao ----------
  const them = []; {
    const M = new Uint8Array(GW * GH), phu = (p, v) => quet(p, k => { M[k] = v; }); // 1 = đã có nhà, đường, nước...
    const cs = (b, r) => noi([vC(b.p)], r).map(q => q.map(fromC));
    // đường trước: vòng ngoài của lòng đường bao cả ô phố, lỗ phải xoá về 0 trước khi tô nhà
    for (const r of D.dat.r) { const n = r.length; phu(r[0], 2); for (let i = 1; i < n; i++) quet(r[i], k => { if (M[k] === 2) M[k] = 0; }); }
    for (const b of N.concat(V)) if (!b.bo || b.bo === 'mốc' || b.bo === 'bị đè') for (const q of cs(b, b.h > 24 ? 7 : 3.2)) phu(q, 1);
    for (const v of moc.vong) phu(v.p, 1); for (const v of boVong) phu(v.p, 1); for (const v of congTruong) phu(v.p, 1); for (const v of nuoc) phu(v[0], 1);
    for (const q of cau) phu(q[0], 1);
    const u = new Uint8Array(GW * GH), X0 = max(2, floor((-2100 - GO[0]) / G)), X1 = min(GW - 3, ceil(((CO_TD ? 11100 : 9900) - GO[0]) / G)), Y0 = 2, Y1 = GH - 3;
    for (let j = Y0; j < Y1; j++) for (let i = X0; i < X1; i++) { const k = j * GW + i; if (!M[k] && PB[k] * ps > .5 && HB[k] * hs > 2.6) u[k] = 1; }
    const e = new Uint8Array(GW * GH); for (let j = Y0; j < Y1; j++) for (let i = X0; i < X1; i++) { const k = j * GW + i; if (u[k] && u[k - 1] && u[k + 1] && u[k - GW] && u[k + GW]) e[k] = 1; } // co
    const o = new Uint8Array(GW * GH); for (let j = Y0; j < Y1; j++) for (let i = X0; i < X1; i++) { const k = j * GW + i; if (e[k]) o[k] = o[k - 1] = o[k + 1] = o[k - GW] = o[k + GW] = 1; } // nở
    const dieu = (cs0) => { // cụm ô -> hộp xoay, cụm khuyết thì chia đôi
      const chia = (L, sau) => { if (L.length < 9) return; let mx = 0, mz = 0; for (const [x, z] of L) { mx += x; mz += z; } mx /= L.length; mz /= L.length; let best = null; for (let g = 0; g < 45; g++) { const c = Math.cos(g * Math.PI / 90), s = Math.sin(g * Math.PI / 90); let a = 1e9, b = -1e9, d = 1e9, f = -1e9; for (const [x, z] of L) { const p = (x - mx) * c + (z - mz) * s, q = -(x - mx) * s + (z - mz) * c; if (p < a) a = p; if (p > b) b = p; if (q < d) d = q; if (q > f) f = q; } const dt = (b - a + G) * (f - d + G); if (!best || dt < best.dt) best = { dt, a, b, d, f, c, s }; } const l = best.b - best.a + G, w = best.f - best.d + G, day = L.length * G * G / best.dt;
        if (day < .7 && sau < 4 && L.length > 24) { const doc = l > w, m = doc ? (best.a + best.b) / 2 : (best.d + best.f) / 2, A = [], B = []; for (const q of L) { const v = doc ? (q[0] - mx) * best.c + (q[1] - mz) * best.s : -(q[0] - mx) * best.s + (q[1] - mz) * best.c; (v < m ? A : B).push(q); } chia(A, sau + 1); chia(B, sau + 1); return; }
        if (min(l, w) < 4 || day < .55 || L.length * G * G < 40) return; const pc = (best.a + best.b) / 2, qc = (best.d + best.f) / 2; them.push(gocHop({ x: mx + pc * best.c - qc * best.s, z: mz + pc * best.s + qc * best.c, l, w, a: Math.atan2(best.s, best.c) })); }; chia(cs0, 0); };
    const st = []; for (let j = Y0; j < Y1; j++) for (let i = X0; i < X1; i++) { let k = j * GW + i; if (!o[k]) continue; const L = []; o[k] = 0; st.push(k); while (st.length) { k = st.pop(); L.push([GO[0] + (k % GW + .5) * G, GO[1] + (floor(k / GW) + .5) * G]); for (const d of [1, -1, GW, -GW]) if (o[k + d]) { o[k + d] = 0; st.push(k + d); } } if (L.length * G * G < 60) continue; const c = L[L.length >> 1]; if (chu(c[0], c[1]) !== 2) continue; dieu(L); }
    for (const p of them) { const [m, pr] = doCao(p), n0 = N.length, [tx, tz] = tamDinh(p), hw = hopXoay(p); if (m > 26 && (m > hw.w * 5 || canhThap({ x: tx, z: tz, A: S2(p) }, m))) { tang('bỏ: bóng nghiêng của tháp'); continue; } themVong(p, { id: 'luoi' + n0, ovi: -1, osm: null, may: true, ten: '', cls: '', sub: '', hOsm: 0, nf: 0, me: m, pr, de: 0, h: m || 4, ngh: 'lưới', luoi: 1 }); if (N.length > n0 && N.at(-1).h < 2.6) N.pop(); }
    tang('thêm theo lưới', N.filter(b => b.luoi).length);
  }
  for (const c of thap) { // tháp thấy trên lưới mà không hình bao nào che và không thuộc mốc
    if (c.phu >= .3 || chu(c.x, c.z) !== 2 || oDau(moc.vong, c.x, c.z) || N.some(b => !b.bo && b.h > 30 && trong(b.p, c.x, c.z)) || N.some(b => b.bo === 'mốc' && hyp(b.x - c.x, b.z - c.z) < 45)) continue;
    if (c.dt / (c.l * c.w) < .5 || oDau(congTruong, c.x, c.z)) continue; for (const b of N) if (b.luoi && hyp(b.x - c.x, b.z - c.z) < max(c.l, c.w) / 2) b.bo = 'thuộc tháp'; const k = Math.sqrt(c.dt / (c.l * c.w)), p = gocHop({ x: c.x, z: c.z, l: c.l * k, w: c.w * k, a: c.a * Math.PI / 180 }); themVong(p, { id: 'thap' + round(c.x) + '_' + round(c.z), ovi: -1, osm: null, may: true, ten: '', cls: '', sub: '', hOsm: 0, nf: 0, me: c.hmax, pr: 1, de: 0, h: c.hmax, ngh: 'lưới', luoi: 1 }); tang('tháp theo lưới');
  }
  for (const q of [...(sua.them || []), ...bon.map(q => ({ p: q.p, h: q.h || 11, t: 13, kn: 'bon', id: 'bon' + q.x + '_' + q.z }))]) if (khongMoc || !oDau(moc.vong, ...tamDinh(q.p))) themVong(q.p, { id: q.id || 'tay', ovi: -1, osm: null, may: false, ten: q.ten || '', cls: q.cls || '', sub: '', hOsm: 0, nf: 0, me: 0, pr: 1, de: 0, h: q.h, ngh: 'sửa tay', suaT: q.t, suaKn: q.kn });
  suaTai(true);
  bao(`thêm theo lưới ${dem['thêm theo lưới']}, tháp theo lưới ${dem['tháp theo lưới'] || 0}`);

  // ---------- tách đế và thân ----------
  const tach = b => { // -> [{ p, h, loai: 'de' | 'than' | '' }]
    const nguyen = [{ p: b.p, h: b.h, loai: '' }]; if (b.h < 36 || b.A < 700) return nguyen; const day = noi([vC(b.p)], -.8), than = []; let hd = 0;
    let ph = b.ch?.phan?.map(q => ({ h: q.h, r: q.r })) || phanOv.get(b.id) || []; ph = ph.map(q => ({ h: q.h, r: sach(thuan(q.r)) })).filter(q => q.r.length > 2);
    if (!b.ch && ph.length) { const m = max(...ph.map(q => q.h)); for (const q of ph) if (q.h > m * .5) q.h = m - q.h < 8 ? b.h : q.h * b.h / m; } const cao1 = ph.filter(q => q.h > b.h * .5); if (cao1.length && cao1.reduce((s, q) => s + S2(q.r), 0) < b.A * .88) { for (const q of cao1) for (const r of giao([vC(q.r)], day)) { const p = sach(r.map(fromC)); if (p.length > 2 && S2(p) > 90) than.push({ p, h: q.h, loai: 'than' }); } hd = max(0, ...ph.filter(q => q.h <= b.h * .5).map(q => q.h)); }
    else { // theo lưới: phần cao hơn nửa chiều cao đo được
      const L = []; quet(b.p, k => L.push([k, HB[k] * hs])); if (L.length < 60) return nguyen; const s = L.map(q => q[1]).sort((u, v) => u - v), t95 = s[floor(s.length * .95)], ng = max(24, t95 * .55), cao2 = new Set(L.filter(q => q[1] > ng).map(q => q[0])), thapO = L.filter(q => q[1] <= ng).map(q => q[1]).sort((u, v) => u - v); if (t95 < 30 || cao2.size > L.length * .72 || cao2.size < 30) return nguyen;
      hd = thapO.length ? thapO[floor(thapO.length * .5)] : 0; const xong = new Set(); for (const k0 of cao2) { if (xong.has(k0)) continue; const st = [k0], O = []; xong.add(k0); while (st.length) { const k = st.pop(); O.push([GO[0] + (k % GW + .5) * G, GO[1] + (floor(k / GW) + .5) * G]); for (const d of [1, -1, GW, -GW]) if (cao2.has(k + d) && !xong.has(k + d)) { xong.add(k + d); st.push(k + d); } } if (O.length < 40) continue; const h = hopXoay(baoLoi(O)); if (!h) continue; const kk = Math.sqrt(min(1, O.length * G * G / h.dt)); for (const r of giao([vC(gocHop({ ...h, l: (h.l + 1) * kk, w: (h.w + 1) * kk }))], day)) { const p = sach(r.map(fromC)); if (p.length > 2 && S2(p) > 120) than.push({ p, h: b.h, loai: 'than' }); } }
    }
    if (!than.length) return nguyen; const nT = b.ct?.deTang; hd = nT ? 5 + 3.6 * (nT - 1) : max(8.6, min(hd || 15.8, 30, b.h * .4)); tang('tháp tách đế'); return [{ p: b.p, h: hd, loai: 'de' }, ...than];
  };
  function baoLoi(L) { const p = L.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = q => { const o = []; for (const v of q) { while (o.length > 1 && x(o.at(-2), o.at(-1), v) <= 0) o.pop(); o.push(v); } o.pop(); return o; }; return h(p).concat(h(p.slice().reverse())); }

  // ---------- cắt khỏi lòng đường, vỉa hè, nhà cũ, nhà trước ----------
  const Q = []; { // miếng nhà sau khi cắt
    const Lx = new Luoi(40), xep = N.filter(b => !b.bo).sort((a, b) => (a.may - b.may) || (!!a.luoi - !!b.luoi) || b.A - a.A);
    for (const b of xep) {
      let c = [vC(b.p)]; const A0 = b.A, cat = (L, k) => { if (!L.length) return; const m = tru(c, L), s = dtC(m); if (s < dtC(c) - .5) tang('cắt: ' + k); c = m; };
      if (b.cat) cat(b.cat.map(vC), 'mốc'); const Lc = [...Lcu.tim(b.b)].filter(q => giaoBB(q.b, b.b)); if (Lc.length) { const s = dtC(giao(c, Lc.map(q => q.p.map(toC)))); if (s > A0 * .3) { b.bo = 'trùng nhà lõi cũ'; tang('bỏ: trùng nhà lõi cũ'); continue; } if (s > .5) cat(Lc.map(q => q.p.map(toC)), 'nhà lõi cũ'); }
      const tr = [...Lx.tim(b.b)].filter(q => q.goc !== b.tren && giaoBB(q.b, b.b)); if (tr.length) { const s = dtC(giao(c, tr.map(q => q.c))); if (s > 1.5) { if (s > A0 * .6) { b.bo = 'chồng nhà khác'; tang('bỏ: chồng nhà khác'); continue; } cat(tr.map(q => q.c), 'nhà khác'); } }
      cat(Rd.quanh(b.b), 'lòng đường'); cat(Cau.quanh(b.b), 'gầm cầu'); cat(Mg.quanh(b.b), 'máng hầm'); const s1 = dtC(c); if (s1 < A0 * .35 || s1 < 12) { b.bo = 'nằm giữa đường'; tang('bỏ: nằm giữa đường'); continue; }
      // bề rộng vỉa hè chỉ là ước nên nhà thật được lấn, chừa tối thiểu 1,5 m sát lòng đường
      const Sq = Vh.quanh(b.b), c2 = Sq.length ? tru(c, Sq) : c, s2 = dtC(c2); if (s2 > max(12, s1 * .6)) { if (s2 < s1 - .5) tang('cắt: vỉa hè'); c = c2; } else if (s2 < s1 - .5) tang('đè vỉa hè giữ nguyên');
      if (dtC(giao(c, Nuoc.quanh(b.b))) > s1 * .75 && !b.osm) { b.bo = 'giữa nước'; tang('bỏ: giữa nước'); continue; }
      const m = c.filter(q => C.Clipper.Orientation(q)).map(q => sach(q.map(fromC))).filter(q => q.length > 2 && S2(q) >= max(12, min(40, A0 * .12))).sort((u, v) => S2(v) - S2(u)); if (!m.length) { b.bo = 'còn quá nhỏ'; tang('bỏ: còn quá nhỏ'); continue; }
      m.forEach((p, i) => { const [x, z] = tamDinh(p); Lx.them({ c: p.map(toC), b: hopBao(p), goc: b }, hopBao(p)); if (chu(x, z) === 2) Q.push({ goc: b, p, A: S2(p), x, z, b: hopBao(p), le: i }); });
    }
  }
  bao(`còn ${Q.length} miếng nhà`);
  const Ln = new Luoi(24); Q.forEach(q => Ln.them(q, q.b)); const coNha = (x, z, tru) => Ln.o1(x, z).some(q => q !== tru && !q.xoa && x > q.b[0] && x < q.b[2] && z > q.b[1] && z < q.b[3] && trong(q.p, x, z));

  // ---------- mặt tiền: [cạnh, hạng, lùi], thêm tên phố để gắn biển ----------
  const matTien = (q, D0 = 11) => {
    const f = [], p = q.p, n = p.length; let L = 0; for (let i = 0; i < n; i++) L = max(L, hyp(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]));
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 2.2 && l < L * .6) continue; const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, x = (a[0] + b[0]) / 2 + nx * .04, z = (a[1] + b[1]) / 2 + nz * .04;
      let d = Sd.tia(x, z, nx, nz, D0); const d2 = Rd.tia(x, z, nx, nz, D0); if (Sd.co(x, z)) d = 0; if (d < 0 || (d2 >= 0 && d2 < d)) d = d2; if (d < 0) continue;
      let chan = false; for (let t = .35; t < d - .2 && !chan; t += .7) chan = coNha(x + nx * t, z + nz * t, q); if (chan) continue;
      const r = duongGan(x + nx * d, z + nz * d, 9, nx, nz); if (!r) continue; f.push({ i, l, cls: r.c, sb: d, ten: r.ten });
    }
    return f.sort((u, v) => v.cls - u.cls || u.sb - v.sb || v.l - u.l);
  };

  // ---------- chia dãy nhà liền khối thành nhà ống: chỉ ở khu dân cư cũ, hình bao dài dọc phố ----------
  { const moi = []; for (const q of Q) {
      const b = q.goc; if (b.ten || b.osm && b.cls && !/house|residential|terrace/.test(b.cls) || b.h > 17 || q.A < 80 || q.A > 1500 || !khuDay(q.x, q.z) || oDau(congNghiep, q.x, q.z) || b.suaT !== undefined) continue;
      const f = matTien(q).find(f => f.cls >= 1 && f.l > 9.5); if (!f) continue; const p = q.p, a = p[f.i], b2 = p[(f.i + 1) % p.length], ux = (b2[0] - a[0]) / f.l, uz = (b2[1] - a[1]) / f.l; let s0 = 1e9, s1 = -1e9, t1 = 0; for (const v of p) { const s = (v[0] - a[0]) * ux + (v[1] - a[1]) * uz, t = -(v[0] - a[0]) * uz + (v[1] - a[1]) * ux; s0 = min(s0, s); s1 = max(s1, s); t1 = max(t1, t); }
      const W = s1 - s0; if (W < 9.5 || t1 > 30 || W / t1 < 1.15 || q.A / (W * t1) < .7) continue; const n = max(2, round(W / (4 + hash(round(a[0]), round(a[1])) * 1.1))), st = W / n, con = [];
      for (let k = 0; k < n; k++) { const o = [[s0 + st * k, -200], [s0 + st * (k + 1), -200], [s0 + st * (k + 1), 200], [s0 + st * k, 200]].map(([s, t]) => [a[0] + ux * s - uz * t, a[1] + uz * s + ux * t]); for (const r of giao([p.map(toC)], [vC(o)])) { const v = sach(r.map(fromC)); if (v.length > 2 && S2(v) > 12) con.push(v); } }
      if (con.length < 2) continue; tang('dãy chia nhà ống'); tang('nhà ống từ dãy', con.length); q.xoa = 1; con.forEach((v, k) => { const [x, z] = tamDinh(v); moi.push({ goc: b, p: v, A: S2(v), x, z, b: hopBao(v), le: k, chia: 1 }); });
    }
    for (const q of moi) { Q.push(q); Ln.them(q, q.b); } }

  // ---------- kiểu nhà ----------
  const bang = new BangKn(), khung = (sua.khung || []).map(q => ({ p: thuan(q.p), b: hopBao(q.p) })), dtich = b => abs(S2(b));
  const roiRa = q => { let co = 0, n = 0; const p = q.p; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = hyp(b[0] - a[0], b[1] - a[1]), m = max(1, round(l / 1.6)), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; for (let k = 0; k < m; k++) { const t = (k + .5) / m; n++; if (coNha(a[0] + (b[0] - a[0]) * t + nx * 1.2, a[1] + (b[1] - a[1]) * t + nz * 1.2, q)) co++; } } return co / n < .2; };
  const T34 = (m, g, f) => g + f * max(0, round((m - g) / f)), KT = ['thap1', 'thap2', 'thap3', 'thap4', 'thap5', 'thap6'];
  const compound = q => { let bd = 34, k = null; for (const s of Ld.tim([q.x - 34, q.z - 34, q.x + 34, q.z + 34])) { const n = boDau(s.ten); if (!COMPOUND.test(n)) continue; const t = max(0, min(s.l, (q.x - s.a[0]) * s.ux + (q.z - s.a[1]) * s.uz)), d = hyp(s.a[0] + s.ux * t - q.x, s.a[1] + s.uz * t - q.z); if (d < bd) { bd = d; k = n; } } return k && k.split(' ')[0]; };
  const chonKieu = (q, h, f, seed) => { // -> { type, h, kn }
    const b = q.goc, A = q.A, R = k => hash(seed, k), khu = khuNha(q.x, q.z), ten = boDau(b.ten), hx = q.hx = hopXoay(q.p), day = A / hx.dt, ti = hx.l / max(1, hx.w), chinh = f[0]?.cls >= 2, kt = khuTai(q.x, q.z), cn = oDau(congNghiep, q.x, q.z) || khu === 'cang' || kt === 'H', dt = oDau(khuDt, q.x, q.z), cls = b.cls + ' ' + b.sub, mau = b.ct?.tuong && b.ct.mauNguon !== '-' ? { c: b.ct.tuong, ...(b.ct.nhan ? { mc: b.ct.nhan } : {}) } : null;
    const s = suaMa[b.osm] || suaMa[b.id] || {}; if (b.suaT !== undefined || s.t !== undefined) {
      const t = b.suaT ?? s.t, kn = b.suaKn || s.kn; if (kn) return { type: t, h, kn };
      if (t === 13) return { type: t, h: max(5, min(16, h)), kn: 'xuong' + (1 + floor(R(52) * R(53) * 6)) }; if (t === 5) return { type: t, h: 3.7 * max(1, round(h / 3.7)), kn: 'truong' };
      if (t === 11) return { type: t, h: 4 + 3.3 * max(1, round((h - 4) / 3.3)) }; return { type: t, h, kn: mau };
    }
    if (oDau(khung, q.x, q.z)) return { type: 14, h: max(7, h) };
    if (/construction/.test(b.cls) && !b.ct) return { type: 14, h: max(7, h) };
    if (/church|chapel|cathedral|temple|pagoda|shrine|mosque|religious|monastery/.test(cls) || /^(chua|dinh|nha tho|tinh xa|thien vien|tu vien|mieu|den|thanh that|giao xu|tinh that)\b/.test(ten)) return A < 45 ? { type: 4, h: min(h, 6) } : { type: 6, h: max(4.5, min(24, h)), kn: /church|chapel|cathedral/.test(cls) || /nha tho|giao xu/.test(ten) ? 'nhatho' : 'chua' };
    if (cn && h >= 24 && A >= 60 && !b.ten) return { type: 12, h, kn: 'silo' };
    if (h >= 24) {
      if (A < 110) return { type: 1, h: h > 50 ? h : T34(h, 4, 3.5) }; const vp = /office|commercial|hotel|retail/.test(cls) || /tower|office|building|toa nha|plaza|hotel|khach san/.test(ten);
      if (/^(q1|q4|q7)$/.test(khu) && (vp || !/apartment|residential/.test(cls)) && !mau) return A < 330 ? { type: 1, h: h > 50 ? h : T34(h, 4, 3.5) } : { type: 3, h };
      return vp && !mau ? { type: 3, h } : { type: 12, h, kn: mau || KT[floor(R(51) * 6)] };
    }
    if (/school|university|college|kindergarten|education/.test(cls) || /^(truong|dai hoc|mam non|mau giao|hoc vien)\b|school|campus|university/.test(ten)) return A < 70 ? { type: 0, h: T34(h, 4, 3.4) } : { type: 5, h: 3.7 * max(1, round(h / 3.7)), kn: /international|quoc te|school|campus/.test(ten) || khu === 'thd' && R(54) < .75 && oDau(khuTruong, q.x, q.z) ? 'truongqt' : 'truong' };
    if (/hospital|medical|clinic/.test(cls) || /^benh vien|^tram y te/.test(ten)) return A > 200 ? { type: 5, h: 3.7 * max(1, round(h / 3.7)), kn: 'benhvien' } : { type: 1, h: T34(h, 4, 3.5), kn: 'benhvien' };
    if (/apartment|dormitory/.test(cls) || /^chung cu|^cao oc/.test(ten)) return A > 330 && h > 12 ? { type: 2, h, kn: mau } : { type: 1, h: T34(h, 4, 3.5), kn: mau };
    if (/office|commercial/.test(cls) && A > 400 && h > 11) return { type: 3, h, kn: mau };
    if (/roof/.test(cls)) return { type: 4, h: max(3.4, min(12, h)) };
    if (/industrial|warehouse/.test(cls) || cn) { if (A < 60 && h > 6.5) return { type: 0, h: T34(h, 4, 3.4) }; return A >= 240 && (day > .86 || A > 700 && day > .5) && h < 24 ? { type: 13, h: max(5, min(16, h)), kn: 'xuong' + (1 + floor(R(52) * R(53) * 6)) } : A > 200 && h > 9 ? { type: 1, h: T34(h, 4, 3.5) } : { type: 4, h: max(3.4, min(12, h)) }; }
    if (khu === 'thd' && !cls.replace(/[0 ]/g, '') && oDau(khuTruong, q.x, q.z)) return A >= 90 && h >= 6.4 ? { type: 5, h: 3.7 * max(1, round(h / 3.7)), kn: R(54) < .75 ? 'truongqt' : 'truong' } : { type: 4, h: max(3.4, min(6, h)) }; // Thủ Đức, trong khuôn viên trường, bệnh viện, tu viện: dãy lớp hoặc nhà mái tôn, không phải nhà phố có bảng hiệu
    const roi = q.roi ??= roiRa(q);
    if (dt?.pho && A >= 45 && h > 4.6) {
      if (dt?.villa && roi && A > 80 && A < 620 && ti < 1.75 && h < 21) return { type: 10, h: max(6.8, min(12.7, h)), kn: dt.villa };
      if (hx.w <= 30 && hx.w >= 5 && day > .6) return { type: 11, h: 4 + 3.3 * max(1, (dt?.tang || 0) - 1, round((min(h, 22) - 4) / 3.3)), kn: dt.pho };
    }
    // dãy nhà phố dựng cùng lúc ở khu quy hoạch: một hình bao dài, không tên
    if (!dt && /[ABDEF]/.test(kt) && !cn && !ten && !q.chia && /^\s*(house|residential|terrace)?\s*(residential)?$/.test(cls) && A >= 240 && hx.l >= 28 && hx.w >= 9 && hx.w <= 26 && ti >= 2.1 && day > .8 && h >= 7 && h <= 20) return { type: 11, h: 4 + 3.3 * max(1, round((h - 4) / 3.3)) };
    if (dt && !dt.pho && A > 70 && h < 12.8) return { type: 10, h: max(6.8, h), kn: dt.villa };
    const cp = khu === 'td' && A > 55 && A < 700 && h < 12.8 && compound(q); if (cp && KN[cp]) return { type: 10, h: max(5, h), kn: cp };
    const quan = chinh && f[0].sb < 5.5; // sát phố kinh doanh thì là nhà mặt tiền, không phải biệt thự
    const vuon = kt === 'A' || kt === 'D' && /^(td|ap|tml|kc|tt)$/.test(khu); // khu biệt thự vườn: nới; phố kinh doanh, dân cư dày: chặt
    if (vuon && roi && !quan && A >= 80 && A <= 620 && h >= 4.6 && h < 12.8 && day > .55 && hx.w > 7) return { type: 10, h };
    if (kt !== 'H' && roi && !quan && A >= 110 && A <= 460 && h >= 6 && h < 12.8 && day > .6 && hx.w > 7.5) return { type: 10, h };
    if (A > 1500 && h > 8.4 && /^(q1|q4|q7)$/.test(khu)) return { type: 3, h };
    if (A > 900) return h > 17 ? { type: chinh ? 3 : 1, h: T34(h, 4, 3.5) } : h > 8.4 ? { type: 1, h: T34(h, 4, 3.5) } : day > .86 && /^(cl|cang|bt|ad)$/.test(khu) ? { type: 13, h: max(5, h), kn: 'xuong' + (1 + floor(R(52) * R(53) * 6)) } : { type: 4, h: max(4.2, h) };
    if (A > 330) return h < 7.4 ? chinh ? { type: 1, h: h < 5.9 ? 4 : 7.5 } : day > .88 && /^(cl|cang|bt)$/.test(khu) ? { type: 13, h: max(5, h), kn: 'xuong' + (1 + floor(R(52) * R(53) * 6)) } : { type: 4, h: max(4, h) } : { type: chinh && h > 14 && R(4) < .5 ? 3 : 1, h: T34(h, 4, 3.5) };
    const jt = q.chia ? R(5) < .16 ? -1 : R(5) > .84 ? 1 : 0 : 0, tran = max(2, floor(Math.sqrt(A) * .85) + 1), fl = max(1, min(tran, round((h - 4) / 3.4) + 1 + jt));
    if (fl === 1 && !chinh && (h < 3.6 || R(7) < .6)) return { type: 4, h: max(2.8, min(5.2, h)) }; if (A > 150 && R(6) < .35 || fl >= 7) return { type: 1, h: 4 + 3.5 * (fl - 1) }; return { type: 0, h: 4 + 3.4 * (fl - 1) };
  };
  const B = []; for (const q of Q) {
    if (q.xoa) continue; const b = q.goc, ph = b.tren ? [{ p: q.p, h: b.h, loai: 'than' }] : q.chia || q.le || b.coThan ? [{ p: q.p, h: b.h, loai: '' }] : tach({ ...b, p: q.p, A: q.A }), nhom = [];
    for (const m of ph) {
      const o = m.p === q.p ? q : { goc: b, p: m.p, A: S2(m.p), ...(([x, z]) => ({ x, z }))(tamDinh(m.p)), b: hopBao(m.p) }, bb = hopBao(o.p), seed = floor(hash(round((bb[0] + bb[2]) * 5), round((bb[1] + bb[3]) * 5)) * 65535);
      let f = matTien(o, 11), k = m.loai && (suaMa[b.osm] || {}).t === 14 ? { type: 14, h: m.h, kn: null } : m.loai === 'than' ? { type: 12, h: m.h, kn: null } : m.loai === 'de' ? { type: 3, h: m.h, kn: null } : chonKieu(o, m.h, f, seed);
      if (m.loai) { const c = b.ct?.tuong && b.ct.mauNguon !== '-' ? { c: b.ct.tuong, ...(b.ct.nhan ? { mc: b.ct.nhan } : {}) } : KN[KT[floor(hash(round(b.x), round(b.z)) * 6)]]; k.kn = c; if (m.loai === 'than') f = []; }
      if ((k.type === 10 || k.type === 11) && !f.length) f = matTien(o, 26);
      if (k.type === 10 && k.h > 12.7) k.h = 12.7; f = f.slice(0, 3);
      const kb = khoiCua(o.x, o.z), r = { i: kb[0], j: kb[1], type: k.type, h: round(k.h * 10) / 10, seed, p: o.p, area: S2(o.p), n: o.p.length, x: o.x, z: o.z, f, ten: '', kn: bang.lay(k.kn), goc: b, loai: m.loai, chia: q.chia, sn: -1, fd: 0, hx: hopXoay(o.p), hNguon: m.h };
      if (!r.hx || chu(o.x, o.z) !== 2) continue; B.push(r); nhom.push(r);
    }
    for (const r of nhom) if (r.loai === 'than') { const d = nhom.find(v => v.loai === 'de'); if (d) r.chan = d.h; else if (r.goc.tren && !r.goc.tren.bo) r.chan = r.goc.tren.h; } // khối ghi vẫn theo tâm của chính thân tháp: buildings.js bỏ nhà có tâm ngoài khối
  }
  for (const r of B) { const t = r.goc.ten; if (t && t.length > 3 && t.length <= 40 && [2, 3, 5, 6, 12].includes(r.type) && !/ubnd|ủy ban|parkson|\d{6}|@|http/i.test(t)) r.ten = t; }
  { const s = {}, kq = {}; for (const r of B) if (r.type === 10) { const k = khuNha(r.x, r.z); kq[k] = (kq[k] || 0) + 1; } console.log('  biệt thự theo khu', JSON.stringify(kq)); for (const r of B) s[r.type] = (s[r.type] || 0) + 1; bao(`${B.length} nhà, theo kiểu ${JSON.stringify(s)}`); }

  // ---------- tên thật cho biển hiệu ----------
  const sn = [], snCu = docJ(path.join(GOC, 'game/data/meta.json')).reduce((s, q) => q.sn?.length || s, 0), MAX = sua.soTen || 900, cua = []; {
    const PL = docTho('places-rong.json'), Lb = new Luoi(30), truc = new Map(TRUC.map(([t, n]) => [boDau(t).replace(/^duong /, ''), { n, c: 0 }])), tenTruc = [...truc.keys()].sort((a, b) => b.length - a.length);
    const duoc = r => { const f = r.f[0]; if (!f || f.cls < 1 || r.h < 3.9 || f.l < 2.6) return false; if (r.type === 0) return f.cls >= 2 || hash(r.seed, 5) < .28; return r.type === 1 || r.type === 11; }; // chỉ nơi buildings.js, nha2.js có vẽ biển
    for (const r of B) if (duoc(r)) { const f = r.f[0], a = r.p[f.i], b = r.p[(f.i + 1) % r.p.length]; r.mx = (a[0] + b[0]) / 2; r.mz = (a[1] + b[1]) / 2; r.pho = boDau(f.ten).replace(/^duong /, ''); Lb.them(r, [r.mx, r.mz, r.mx, r.mz]); }
    const L = []; for (const p of PL) {
      if (!(p.conf >= .6) || /closed/.test(p.st || '')) continue; const [x, z] = P(p.lon, p.lat); if (chu(x, z) !== 2) continue; const cat = p.cat || '', an = AN.test(cat), hang = HANG.test(cat); if (!an && !hang || /bar$|lounge|dance|karaoke|massage|wellness/.test(cat)) continue; const t = tenBien(p.name); if (!t) continue; const ad = boDau(p.addr || '');
      let tr = tenTruc.find(n => new RegExp(`(^|[^a-z0-9])${n}([^a-z0-9]|$)`).test(ad)) || ''; const hem = /\d+\/\d+|hem |ngo |kiet /.test(ad.slice(0, 26)); L.push({ x, z, t, an, cat, tr, d: p.conf + (tr ? .5 : 0) + (an ? .15 : 0) - (hem ? .35 : 0) + (/hotel|convenience|supermarket|gym/.test(cat) ? .1 : 0) });
    }
    L.sort((a, b) => b.d - a.d || a.x - b.x); const da = new Set(), chonR = [];
    for (const p of L) {
      let best = null, bd = 1e9; const R = p.tr ? 70 : 18; for (const r of Lb.tim([p.x - R, p.z - R, p.x + R, p.z + R])) { if (r.pl) continue; const d = hyp(r.mx - p.x, r.mz - p.z), cung = p.tr && r.pho === p.tr; if (d > (cung ? 70 : 18)) continue; const s = d * (cung ? .5 : 1) - (r.f[0].cls >= 2 ? 3 : 0); if (s < bd) { bd = s; best = r; } }
      if (!best) continue; const k = p.t + '|' + best.pho; if (da.has(k)) continue; da.add(k); best.pl = p; chonR.push(best);
    }
    // xếp theo vòng: mỗi lượt mỗi trục một tên, để phần đầu bảng (vừa atlas) đã trải đều
    const nhom = new Map(); for (const r of chonR) { const k = truc.has(r.pho) ? r.pho : '~' + khuNha(r.x, r.z); (nhom.get(k) || nhom.set(k, []).get(k)).push(r); } const hang = []; for (const [k, v] of nhom) { const q = truc.get(k)?.n || 40; v.slice(0, q * (k[0] === '~' ? 1 : 1)).forEach((r, i) => hang.push([(i + .5) / q, r])); v.slice(q).forEach((r, i) => hang.push([1 + i / 200, r])); }
    hang.sort((a, b) => a[0] - b[0]); const chi = new Map(); let nN = 0; for (const [, r] of hang) { if (nN >= MAX) { r.pl = null; continue; } const t = r.pl.t; if (!chi.has(t)) { chi.set(t, sn.length); sn.push(t); } r.sn = snCu + chi.get(t); r.fd = r.pl.an ? 1 : 0; nN++; const c = truc.get(r.pho); if (c) c.c++; }
    tang('biển tên thật', nN); console.log('  biển theo trục:', [...truc].map(([k, v]) => `${k} ${v.c}`).join(', '));
    // ---- cửa vào: điểm đứng trước mặt tiền, ngoài mọi nhà, không ở lòng đường, không ở nước ----
    const trongDat = (x, z, r0) => { for (const [dx, dz] of [[0, 0], [.32, 0], [-.32, 0], [0, .32], [0, -.32]]) if (coNha(x + dx, z + dz, null) || Rd.co(x + dx, z + dz) || Nuoc.co(x + dx, z + dz)) return false; return true; };
    for (const r of B) { if (r.sn < 0) continue; const k = loaiCua(r.pl.t, r.pl.cat); if (!k) continue; const f = r.f[0], a = r.p[f.i], b = r.p[(f.i + 1) % r.p.length], ux = (b[0] - a[0]) / f.l, uz = (b[1] - a[1]) / f.l, nx = uz, nz = -ux; let v = null; for (let o = .9; o < 4.1 && !v; o += .25) for (const s of [0, .5, -.5, 1, -1, 1.5, -1.5]) { if (abs(s) > f.l / 2 - .3) continue; const x = r.mx + ux * s + nx * o, z = r.mz + uz * s + nz * o; if (chu(x, z) === 2 && trongDat(x, z)) { v = [x, z]; break; } } if (!v) { tang('cửa không có chỗ đứng'); continue; } cua.push([k, r.sn, round(v[0] * 100) / 100, round(v[1] * 100) / 100, round(nx * 1000) / 1000, round(nz * 1000) / 1000, round(f.l * 10) / 10]); }
    for (const q of sua.cua || []) cua.push(q); tang('cửa vào', cua.length);
  }
  bao(`tên ${sn.length}, cửa ${cua.length}`);

  // ---------- khối cảnh xa, màu ----------
  const mau = [], mm = new Map(), cm = h => { if (!mm.has(h)) { mm.set(h, mau.length); mau.push(h); } return mm.get(h); }, gon = h => { const v = parseInt(h.slice(1), 16), f = c => min(255, round(c / 8) * 8).toString(16).padStart(2, '0'); return '#' + f(v >> 16) + f(v >> 8 & 255) + f(v & 255); };
  for (const r of B) { const m = mauXa(r, r.kn >= 0 ? bang.v[r.kn] : null); r.mau = m; const them = r.type <= 1 ? m.kieu ? .4 : .75 : r.type === 2 || r.type === 3 || r.type === 12 ? 1.2 : 0; r.xa = chiaHop(r.p, r.area > 90 ? 3 : 1).map(h => [h.x, h.z, h.l, h.w, h.a, r.chan || 0, r.h + them]); }

  // ---------- vành ngoài: chỉ hộp ----------
  const vanh = []; {
    // khoảng cách tới vùng chơi, lưới 40 m
    const g = 40, x0 = -4400, z0 = CO_TD ? -12000 : -4400, w = 400, h = (9200 - z0) / g, dv = new Float32Array(w * h).fill(1e9); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (chu(x0 + (i + .5) * g, z0 + (j + .5) * g) === 2) dv[j * w + i] = 0; const H2 = g * 1.4142; for (let j = 1; j < h; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; dv[k] = min(dv[k], dv[k - 1] + g, dv[k - w] + g, dv[k - w - 1] + H2, dv[k - w + 1] + H2); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2; i > 0; i--) { const k = j * w + i; dv[k] = min(dv[k], dv[k + 1] + g, dv[k + w] + g, dv[k + w + 1] + H2, dv[k + w - 1] + H2); }
    const cach = (x, z) => dv[max(0, min(h - 1, floor((z - z0) / g))) * w + max(0, min(w - 1, floor((x - x0) / g)))]; let L = []; for (const b of V) { if (b.bo || b.de > .5) continue; b.cachV = cach(b.x, b.z); if (b.A < (b.cachV < 250 ? 24 : 34) && b.h < 12) continue; if (b.may && b.me === 0 && b.pr < .15) continue; b.hop = hopXoay(b.p); if (b.hop) L.push(b); }
    tang('vành trước khi gộp', L.length);
    // gộp nhà nhỏ liền kề thành một khối: nhìn từ xa không phân biệt được
    const Lg = new Luoi(24); L.forEach(b => Lg.them(b, b.b)); L.sort((a, b) => b.A - a.A); const xong = new Set(); for (const b of L) {
      if (xong.has(b)) continue; xong.add(b); let ds = [b]; if (b.A < 260 && b.h < 24 && !b.osm?.startsWith('r')) { const gmax = b.cachV < 200 ? 26 : b.cachV < 700 ? 38 : 55, dh = b.cachV < 200 ? 3 : 4.5; let tp = b.p.slice(), s = b.A, hh = b.hop, doi = true; while (doi && ds.length < 24) { doi = false; const bb = [hh.x - hh.l / 2 - 2, hh.z - hh.l / 2 - 2, hh.x + hh.l / 2 + 2, hh.z + hh.l / 2 + 2]; for (const c of Lg.tim(bb)) { if (xong.has(c) || c.A > 260 || abs(c.h - b.h) > dh) continue; const tp2 = tp.concat(c.p), h2 = hopXoay(baoLoi(tp2)); if (!h2 || h2.l > gmax || (s + c.A) / h2.dt < (b.cachV < 200 ? .84 : .76)) continue; tp = tp2; s += c.A; hh = h2; ds.push(c); xong.add(c); doi = true; break; } } if (ds.length > 1) b.hop = hh; }
      const A = ds.reduce((s, q) => s + q.A, 0), hg = ds.reduce((s, q) => s + q.h * q.A, 0) / A; if (A < 60 && b.cachV > 900 && hg < 12) { tang('vành: nhà lẻ nhỏ bỏ'); continue; } const seed = floor(hash(round(b.x * 10), round(b.z * 10)) * 65535), cn = oDau(congNghiep, b.x, b.z), type = hg >= 24 ? /office|commercial|hotel/.test(b.cls) ? 3 : 12 : /religious|church|temple/.test(b.cls + b.sub) ? 6 : /school|education/.test(b.cls + b.sub) ? 5 : cn && b.A > 240 ? 13 : A > 330 ? hg < 7.4 ? 4 : 1 : 0;
      const kn = type === 12 ? b.ct?.tuong ? { c: b.ct.tuong, mc: b.ct.nhan || '#9a9a98' } : KN[KT[floor(hash(seed, 51) * 6)]] : type === 13 ? KN['xuong' + (1 + floor(hash(seed, 52) * hash(seed, 53) * 6))] : null, m = mauXa({ type, h: hg, seed, p: b.p, area: b.A, n: 4 }, kn), kb = khoiCua(b.x, b.z), ghi = (q, chan, cao) => vanh.push([kb[0], kb[1], round(q.x * 10), round(q.z * 10), round(q.l * 10), round(q.w * 10), round(q.a * 1000), round(chan * 10), round(cao * 10), cm(gon(m.tuong)), cm(gon(m.mai)), m.kieu]);
      const ph = ds.length === 1 && b.h > 36 && b.A > 700 ? tach({ ...b }) : null; if (ph?.length > 1) for (const q of ph) for (const o of chiaHop(q.p, q.loai === 'than' ? 2 : 1)) ghi(o, q.loai === 'than' ? ph[0].h : 0, q.h); else if (ds.length === 1) for (const o of chiaHop(b.p, b.A > 400 ? 3 : 1)) ghi(o, 0, hg); else ghi(b.hop, 0, hg);
    }
    for (const c of cao) if (c.ov < 0 && chu(c.x, c.z) === 0 && vk.has(khoiCua(c.x, c.z)[0] * 65536 + khoiCua(c.x, c.z)[1])) { const r = c.cum || { x: c.x, z: c.z, l: 30, w: 30, a: 0 }, kb = khoiCua(c.x, c.z); vanh.push([kb[0], kb[1], round(r.x * 10), round(r.z * 10), round(max(r.l, r.w) * 10), round(min(r.l, r.w) * 10), round((((r.a + (r.w > r.l ? 90 : 0)) * Math.PI / 180) % Math.PI) * 1000), 0, round(c.h * 10), cm('#c8c8c0'), cm('#989898'), 0]); tang('vành: tháp không hình bao'); }
  }
  bao(`vành ${vanh.length} hộp`);

  B.sort((a, b) => a.i - b.i || a.j - b.j || a.type - b.type || a.x - b.x || a.z - b.z);
  const ra = {
    v: 1, ghichu: 'tools/q2/nha.mjs. b: [i, j, kiểu, cao dm, seed, vòng, [[cạnh, hạng, lùi dm]], tên|0, sn*2+fd|-1, kn|-1]. x cùng thứ tự b: [tường, mái (chỉ số mau), kiểu mái 0 bằng 1 ngói 2 tôn, [[cx cm, cz cm, dài cm, rộng cm, góc mrad 0..π theo cạnh dài, chân dm, đỉnh dm]]]. vanh: [i, j, cx dm, cz dm, dài dm, rộng dm, góc mrad, chân dm, đỉnh dm, tường, mái, kiểu mái]. cua: [loại, sn, x, z, nx, nz, rộng mặt tiền m]. soMai màu đầu của mau là màu mái (tối đa 32, vừa 5 bit của xa.bin); sn là chỉ số toàn cục (đã cộng snCu)',
    snCu, kn: bang.v, sn, cua, mau, vanh,
    b: B.map(r => [r.i, r.j, r.type, round(r.h * 10), r.seed, ring(r.p), r.f.map(f => [f.i, f.cls || (r.type >= 10 ? 1 : 0), min(99, round(f.sb * 10))]), r.ten || 0, r.sn < 0 ? -1 : r.sn * 2 + r.fd, r.kn]),
    x: B.map(r => [cm(gon(r.mau.tuong)), cm(gon(r.mau.mai)), r.mau.kieu, r.xa.map(q => [r2(q[0]), r2(q[1]), r2(q[2]), r2(q[3]), round(q[4] * 1000), round(q[5] * 10), round(q[6] * 10)])]),
  };
  gonMai(ra);
  return { ra, B, N, V, dem, D, Rd, Sd, Nuoc, moc, ct, cao, ov, doN, coNha };
}

// xa.bin chỉ dành 5 bit cho màu mái: gộp các màu ít dùng vào màu gần nhất, xếp 32 màu mái lên đầu bảng mau
function gonMai(ra, toiDa = 32) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), dem = new Map(), them = i => dem.set(i, (dem.get(i) || 0) + 1);
  for (const x of ra.x) them(x[1]);
  for (const v of ra.vanh) them(v[10]);
  const ve = new Map(), cach = (a, b) => { const p = rgb(ra.mau[a]), q = rgb(ra.mau[b]); return hyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  let lech = 0, doi = 0;
  while (dem.size > toiDa) { // mỗi lần bỏ màu mà (số nhà x độ lệch) nhỏ nhất
    let tot = null;
    for (const [a, n] of dem) for (const b of dem.keys()) if (a !== b) { const d = cach(a, b), g = n * d; if (!tot || g < tot.g) tot = { a, b, g, d, n }; }
    for (const [k, v] of ve) if (v === tot.a) ve.set(k, tot.b);
    ve.set(tot.a, tot.b); dem.set(tot.b, dem.get(tot.b) + tot.n); dem.delete(tot.a); doi += tot.n;
  }
  for (const [a, b] of ve) lech = max(lech, cach(a, b));
  const mai = [...dem].sort((a, b) => b[1] - a[1]).map(q => q[0]), tuong = new Set();
  for (const x of ra.x) tuong.add(x[0]);
  for (const v of ra.vanh) tuong.add(v[9]);
  const xep = mai.concat([...tuong].filter(i => !dem.has(i))), moi = new Map(xep.map((c, i) => [c, i]));
  ra.mau = xep.map(i => ra.mau[i]);
  for (const x of ra.x) { x[1] = moi.get(ve.get(x[1]) ?? x[1]); x[0] = moi.get(x[0]); }
  for (const v of ra.vanh) { v[10] = moi.get(ve.get(v[10]) ?? v[10]); v[9] = moi.get(v[9]); }
  ra.soMai = mai.length;
  console.log(`  màu mái ${mai.length} (gộp ${doi} mái, lệch nhiều nhất ${lech.toFixed(0)}/441), cả bảng ${ra.mau.length} màu`);
}

// ---------- kiểm ----------
const KHU_MAU = { 'Thảo Điền biệt thự': [1800, -900, 450], 'Xuân Thủy - Quốc Hương': [1500, -250, 300], 'An Phú - An Khánh': [2550, 900, 350], 'Giang Văn Minh': [3500, 700, 300], 'Bình Trưng Tây': [5000, 2000, 400], 'Bình Trưng Đông': [6600, 1900, 400], 'Cát Lái NTĐ': [6400, 3500, 450], 'KCN Cát Lái 2': [6130, 4650, 600], 'TML Huy Hoàng': [4700, 3700, 450], 'TML phía đông': [5500, 3300, 350], 'Sala': [1000, 3300, 350], 'Lakeview': [6484, 986, 300], 'Global City': [6700, 0, 250], 'Thủ Thiêm lõi': [-60, 2820, 250], 'Thủ Thiêm nam': [900, 4300, 500], 'Palm Residence': [4800, 1000, 250] };
export function kiem({ B, N, V, ov, doN, Rd, dem, ra, Nuoc, coNha }) {
  { // bảng màu chép tay phải còn khớp bản gần
    const g = fs.readFileSync(path.join(GOC, 'game/js/buildings.js'), 'utf8'), bang = t => (g.match(new RegExp('const ' + t + ' = \\[([^\\]]*)\\]'))?.[1].match(/#[0-9a-f]{6}/g) || []).join(); for (const [t, L] of [['WALL', WALL], ['TON', TON]]) if (bang(t) !== L.join()) console.log(`<< bảng màu ${t} trong buildings.js đã đổi, sửa lại kieu-nha.mjs`);
  }
  const md = a => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0 }; let xau = 0;
  const C0 = ov.map((b, i) => { const r = b.g.type === 'Polygon' ? b.g.coordinates[0] : b.g.coordinates[0][0]; let x = 0, z = 0; for (const p of r) { const q = P(p[0], p[1]); x += q[0]; z += q[1]; } return [x / r.length, z / r.length]; }), MO = N.filter(b => b.bo === 'mốc');
  console.log('\nkhu mẫu | nguồn: nhà, nhà/ha, phủ (trong vùng chơi, từ 12 m2) | dựng (gộp dãy, cả nhà mốc): nhà, nhà/ha, phủ | lệch nhà, phủ | nguồn là máy vẽ không có trên lưới 2023, lệch nhà nếu trừ ra | sau chia dãy | thêm theo lưới');
  for (const k in KHU_MAU) {
    const [X, Z, R] = KHU_MAU[k], ha = Math.PI * R * R / 1e4; let n0 = 0, s0 = 0; C0.forEach((c, i) => { if (hyp(c[0] - X, c[1] - Z) > R || doN[i][4] > .5 || doN[i][0] < 12 || chu(c[0], c[1]) !== 2) return; n0++; s0 += doN[i][0]; });
    const g = new Set(), T = new Set(); let s = 0, con = 0; for (const b of B) { if (b.loai === 'than' || hyp(b.goc.x - X, b.goc.z - Z) > R) continue; if (b.goc.luoi) T.add(b.goc); else { g.add(b.goc); s += b.area; } con++; } for (const b of MO) if (hyp(b.x - X, b.z - Z) <= R) { g.add(b); s += b.A; }
    const p0 = s0 / ha / 100, p1 = s / ha / 100, l1 = g.size / n0 * 100 - 100, l2 = p1 / p0 * 100 - 100, sai = abs(l1) > 10 || abs(l2) > 10; if (sai) xau++; let st = 0; for (const b of T) st += b.A; const ma = N.filter(b => /^máy vẽ/.test(b.bo || '') && b.A >= 12 && chu(b.x, b.z) === 2 && hyp(b.x - X, b.z - Z) <= R).length;
    console.log(`${k.padEnd(24)} | ${n0} ${(n0 / ha).toFixed(1)} ${p0.toFixed(1)}% | ${g.size} ${(g.size / ha).toFixed(1)} ${p1.toFixed(1)}% | ${l1.toFixed(1)}% ${l2.toFixed(1)}% ${sai ? '<<' : ''} | ${ma}, ${(g.size / (n0 - ma) * 100 - 100).toFixed(1)}% | ${con} (${(con / ha).toFixed(1)}/ha) | +${T.size} (${(st / ha / 100).toFixed(1)}%)`);
  }
  // đè lòng đường
  let de = 0, sau = 0; const L = []; for (const b of B) { const g = giao([b.p.map(toC)], Rd.quanh(hopBao(b.p))); if (dtC(g) < .05) continue; sau++; if (noi(g, -.15).length) { de++; L.push([round(b.x), round(b.z), b.type, dtC(g).toFixed(1)].join(',')); } }
  console.log(`\nđè lòng đường quá 0,3 m: ${de} nhà (chạm dưới 0,3 m: ${sau - de})`, L.slice(0, 10).join(' | '));
  let ds = 0; for (const [, , x, z] of ra.cua) if (Rd.co(x, z) || Nuoc.co(x, z) || coNha(x, z, null)) ds++; console.log(`cửa vào ${ra.cua.length}, điểm đứng hỏng ${ds}`);
  let hx = 0; for (const b of ra.b) { const p = un(b[5]), c = tamDinh(p); if (floor(c[0] / K) !== b[0] || floor(c[1] / K) !== b[1]) hx++; if (S2(p) <= 0) console.log('vòng ngược', b[0], b[1]); } console.log(`nhà có tâm lệch khối ghi: ${hx} (chỉ được là thân tháp theo đế)`);
  console.log('đếm:', Object.entries(dem).map(q => q.join(' ')).join(' | ')); return { xau, de };
}

if (process.argv[1] && path.resolve(process.argv[1]) === TAY) {
  const khongMoc = process.argv.includes('--khong-moc'), q = dung({ khongMoc }), f = khongMoc ? RA.replace('nha.json', 'nha-du.json') : RA;
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(q.ra)); console.log(`\nghi ${path.relative(GOC, f)} ${(fs.statSync(f).size / 1e6).toFixed(2)} MB: ${q.ra.b.length} nhà, ${q.ra.vanh.length} hộp vành, ${q.ra.sn.length} tên, ${q.ra.cua.length} cửa, ${q.ra.kn.length} kn, ${q.ra.mau.length} màu`);
  kiem(q);
  if (khongMoc) { // 80 tháp cao nhất: chiều cao dựng so với nguồn
    const T = q.B.filter(b => b.loai !== 'de').sort((a, b) => b.h - a.h).slice(0, 80); let sai = 0; for (const b of T) { const n = b.hNguon, l = b.h - n; if (!(abs(l) < .6)) sai++; if (!(abs(l) < .6)) console.log('  lệch nguồn:', b.goc.ten || b.goc.id, b.h, 'nguồn', n, b.goc.ngh, round(b.x), round(b.z)); } { const c = {}; for (const b of T) c[b.goc.ngh] = (c[b.goc.ngh] || 0) + 1; let hut = 0; for (const b of q.N) if (!b.bo && b.h > 60 && !q.B.some(r => r.goc === b && abs(r.h - b.h) < .6)) { hut++; console.log('  không thân nào đạt chiều cao nguồn:', b.ten || b.id, b.h, b.ngh); } console.log(`80 tháp cao nhất: ${80 - sai} đúng nguồn`, c, 'nhà trên 60 m hụt cao:', hut); }
  }
}
