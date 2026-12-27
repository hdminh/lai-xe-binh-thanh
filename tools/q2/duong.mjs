// Đồ thị đường, cao độ cầu hầm và mặt đường quận 2, dựng từ OpenStreetMap theo cách của tools/build.mjs.
//
//   node tools/q2/duong.mjs            -> tools/.tam/q2/duong.json (khoảng 1,5 phút, bốn luồng; Q2_LUONG đổi số luồng)
//   node tools/q2/kiem-duong.mjs       -> kiểm liên thông, giao cắt, dốc
//   import { docDuong } from './duong.mjs'   -> dữ liệu đã giải nén ra mét
//
// Sửa tay ở sua-duong.json. Đường tìm theo mã OSM, điểm là mét trong game:
//   bo [mã] bỏ | cat [mã, từ, tới] bỏ một khúc | uon [mã, điểm...] thay hình khúc giữa điểm đầu và cuối | nut [x, z, x mới, z mới] dời nút
//   hep [mã, từ, tới, rộng, làn, 1 = vẫn kẻ vạch] khúc hẹp hoặc rộng hơn, có vuốt | dau [mã, nút, điểm] đầu đường lệch khỏi tâm nút | song các làn chạy song song tim cầu
//   vach [x, z] thêm vạch qua đường (chiếu lên tim đường gần nhất trong 3 m)
//   boVach [x, z, bán kính] bỏ vạch qua đường tự sinh (chỗ mốc dựng tay tự kẻ vạch kiểu khác)
//   dong [mã] đường có thật nhưng đang cấm xe: giữ hình, v = 0 (xe tự lái, chỉ đường không vào)
//   canh {mã: lan, w, cls, ow, sau, tang} | cao, ham, noi luật cao độ (moc: lấy tim, bảng h theo lý trình từ moc-*.json) | canCao ép cao độ tại điểm
// Đọc thêm moc-*.json: boDuong, duong (bỏ), cau (mặt cầu mốc đã dựng: giữ cạnh, không dựng, không tô), cao.
//
// Chỉ số nút, cạnh, tên trong duong.json là TOÀN CỤC (nối tiếp mảng cũ). Xem tools/q2/THIET-KE.md mục 3.1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { Worker, isMainThread, workerData, receiveMessageOnPort, MessageChannel } from 'node:worker_threads';
import ClipperLib from 'clipper-lib';
import { P, VUNG, LOI, NOI, CANH_LO, chu, docOsm, vongOsm, un } from './vung.mjs';
import { docTho, CO_TD } from './tho.mjs';
import { boDau, rong, viaHe, kieuDuong, laHem, BANG_KD } from './kieu-duong.mjs';

const TAY = fileURLToPath(import.meta.url), GOC = path.resolve(path.dirname(TAY), '../..');
const TAM = process.env.Q2_TAM || path.join(GOC, 'tools/.tam/q2'); // Q2_TAM: thư mục ra khi chạy thử
export const RA = path.join(TAM, 'duong.json');
const docJ = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const hyp = Math.hypot, r2 = v => Math.round(v * 100);
export const ring = p => { const o = []; let px = 0, pz = 0; for (const q of p) { const x = r2(q[0]), z = r2(q[1]); o.push(x - px, z - pz); px = x; pz = z; } return o; };

// ---------- đọc lại kết quả ----------
export function docDuong(f = RA) {
  const d = docJ(f), dg = a => a.map(p => p.map(un));
  return {
    ...d, node: d.node.reduce((o, v, i) => { if (i % 2) o.at(-1).push(v / 100); else o.push([v / 100]); return o; }, []),
    roads: d.roads.map(r => ({ ...r, p: un(r.p), w: r.w / 100, h: r.h ? r.h.map(v => v / 100) : null })),
    dat: { r: dg(d.dat.r), s: dg(d.dat.s), m: dg(d.dat.m), t: dg(d.dat.t) }, isl: d.isl.map(un),
  };
}

// ---------- clipper ----------
const C = ClipperLib, S = 1000;
const toC = p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }), fromC = p => [p.X / S, p.Y / S];
const NZ = C.PolyFillType.pftNonZero;
const bool = (op, a, b, fa = NZ, fb = NZ) => { const c = new C.Clipper(), o = new C.Paths(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b && b.length) c.AddPaths(b, C.PolyType.ptClip, true); c.Execute(op, o, fa, fb); return o; };
const union = (...a) => bool(C.ClipType.ctUnion, a.flat()), diff = (a, b) => bool(C.ClipType.ctDifference, a, b), inter = (a, b) => bool(C.ClipType.ctIntersection, a, b);
const buffer = (lines, r, butt) => { const co = new C.ClipperOffset(2, .05 * S), o = new C.Paths(); for (const l of lines) co.AddPath(l.map(toC), C.JoinType.jtRound, butt ? C.EndType.etOpenButt : C.EndType.etOpenRound); co.Execute(o, r * S); return o; };
const offset = (paths, r) => { const co = new C.ClipperOffset(2, .05 * S), o = new C.Paths(); co.AddPaths(paths, C.JoinType.jtRound, C.EndType.etClosedPolygon); co.Execute(o, r * S); return o; };
// Clipper đôi khi quấn sai khi hai hình trùng cạnh (lòng đường và dải phân cách khít nhau): mất cả mảng vỉa hè mà không báo lỗi. Vì vậy hình thứ hai luôn nới vài mm cho hết trùng cạnh,
// rồi soát bằng đẳng thức diện tích; sai thì đổi độ nới, hết cách thì dừng. Hình đưa vào phải gọn (không tự chồng)
const dtC = p => p.reduce((s, r) => s + C.Clipper.Area(r), 0) / S / S, chuViC = p => p.reduce((s, r) => s + r.reduce((t, a, i) => { const b = r[(i + 1) % r.length]; return t + hyp(a.X - b.X, a.Y - b.Y); }, 0), 0) / S;
const chac = (ten, a, b0, lam, dung) => { if (!b0.length) return a; if (!a.length) return ten === 'gộp' ? b0 : a; const A = dtC(a), B0 = dtC(b0), cv = chuViC(b0); for (const t of [.003, .007, .012, .02, .035]) { const b = offset(b0, t), B = dtC(b); if (Math.abs(B - B0) > cv * t * 1.5 + 5) continue; const r = lam(a, b), x = dtC(inter(a, b)); if (dung(A, B, x, dtC(r), r, b)) return r; } throw Error(`phép ${ten} hỏng (${A | 0} và ${B0 | 0} m2)`); };
const gopChac = (...H) => H.reduce((a, b) => chac('gộp', a, b, union, (A, B, x, R) => Math.abs(A + B - x - R) < 8));
const truChac = (a, ...L) => L.reduce((a, b) => chac('trừ', a, b, diff, (A, B, x, R, r, b) => Math.abs(A - x - R) < 8 && Math.abs(dtC(inter(r, b))) < 8), a);
const treeEx = (a, b, op) => { const c = new C.Clipper(), t = new C.PolyTree(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b) c.AddPaths(b, C.PolyType.ptClip, true); c.Execute(op, t, NZ, NZ); return C.JS.PolyTreeToExPolygons(t); };
const areaOf = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const perim = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += hyp(p[j][0] - p[i][0], p[j][1] - p[i][1]); return a; };

// ---------- tiện ích hình ----------
const trongVong = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const daiCua = p => { let s = 0; for (let i = 1; i < p.length; i++) s += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
// tuyến con từ s0 tới s1 (mét dọc tuyến), giữ đỉnh gốc ở giữa
function doanCon(p, s0, s1) {
  const o = []; let s = 0;
  const nem = (a, b, l, t) => [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], l = hyp(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-9) continue;
    if (!o.length && s + l >= s0 - 1e-6) o.push(nem(a, b, l, Math.max(0, s0 - s)));
    if (o.length) { if (s + l < s1 - 1e-6) o.push(b); else { o.push(nem(a, b, l, s1 - s)); break; } }
    s += l;
  }
  return o.filter((q, i) => !i || i === o.length - 1 || hyp(q[0] - o[i - 1][0], q[1] - o[i - 1][1]) > .02);
}
// chiếu điểm q lên tuyến p: [khoảng cách, quãng đường dọc tuyến, x, z]
const chieuTuyen = (p, q) => { let b = [1e9, 0, ...p[0]], s = 0; for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), h = chieu(q[0], q[1], p[i - 1], p[i]); if (h[0] < b[0]) b = [h[0], s + l * h[3], h[1], h[2]]; s += l; } return b; };
const diTuyen = (p, s) => { for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s <= l || i === p.length - 1) { const t = Math.max(0, Math.min(1, s / l)); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; } s -= l; } };
const chiaDeu = (p, b) => { const L = daiCua(p), n = Math.max(2, Math.ceil(L / b)), o = [p[0]]; let i = 1, s = 0; for (let k = 1; k < n; k++) { const t = L * k / n; for (;;) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s + l >= t || i === p.length - 1) { const u = l ? (t - s) / l : 0; o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u]); break; } s += l; i++; } } o.push(p.at(-1)); return o; };
// lưới đoạn thẳng: them(a, b, dữ liệu), gan(x, z, r, f) duyệt mọi đoạn có hộp bao chạm hình vuông bán kính r
class LuoiDoan {
  constructor(c = 24) { this.c = c; this.m = new Map(); this.d = []; this.dau = []; this.lan = 0; }
  them(a, b, v) { const k = this.d.push([a, b, v]) - 1, c = this.c; this.dau.push(0); for (let i = Math.floor(Math.min(a[0], b[0]) / c); i <= Math.floor(Math.max(a[0], b[0]) / c); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / c); j <= Math.floor(Math.max(a[1], b[1]) / c); j++) { const q = i * 65536 + j, l = this.m.get(q); if (l) l.push(k); else this.m.set(q, [k]); } }
  gan(x, z, r, f) { const c = this.c, n = ++this.lan; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) { const l = this.m.get(i * 65536 + j); if (l) for (const k of l) if (this.dau[k] !== n) { this.dau[k] = n; const [a, b, v] = this.d[k]; f(a, b, v); } } }
}
const chieu = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), X = a[0] + dx * t, Z = a[1] + dz * t; return [hyp(X - x, Z - z), X, Z, t]; };
class Dong { // hàng đợi ưu tiên nhỏ nhất
  constructor() { this.a = []; }
  day(k, v) { const a = this.a; let i = a.push([k, v]) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  lay() { const a = this.a, r = a[0], x = a.pop(); if (a.length) { a[0] = x; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[c], a[i]] = [a[i], a[c]]; i = c; } } return r; }
}

const CU = path.join(GOC, 'game/data');
const DRV = { motorway: 5, trunk: 5, primary: 4, secondary: 3, tertiary: 2, residential: 1, living_street: 1, unclassified: 1, service: 0, track: 0 };

function dung() {
  fs.mkdirSync(path.dirname(RA), { recursive: true });
  const T0 = Date.now(), tick = l => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1) + ' s] ' + l);
  const SUA = docJ(path.join(path.dirname(TAY), 'sua-duong.json')), OSM = docOsm();
  const M0 = Object.assign({}, ...docJ(path.join(CU, 'meta.json'))), R0 = docJ(path.join(CU, 'roads.json'));
  const nut0 = M0.node.length / 2, canh0 = R0.length, ten0 = M0.names.length;
  const trongH = (h, x, z) => !h || (x >= h[0] && x <= h[2] && z >= h[1] && z <= h[3]);

  // việc các gói mốc dựng tay giao lại (moc-*.json): boDuong, duong = bỏ hẳn; cau = mặt cầu mốc đã dựng, giữ cạnh nhưng không dựng, không tô mặt đường
  const MOC = fs.readdirSync(path.dirname(TAY)).filter(f => /^moc-.*\.json$/.test(f)).flatMap(f => docJ(path.join(path.dirname(TAY), f))), idMoc = k => MOC.flatMap(m => Array.isArray(m[k]) ? m[k] : []).map(q => +String(q).slice(1)), CAU_MOC = new Set(idMoc('cau'));
  // luật cao có trường "moc": lấy tim (và bảng h nếu luật không ghi) từ trường cao của mốc đó
  SUA.cao = SUA.cao.map(q => { if (!q.moc) return q; const c = MOC.find(m => m.id === q.moc)?.cao; if (!c) { console.log('mốc không có cao', q.moc); return q; } return { ten: c.ten, ...q, tim: c.tim, h: q.h || c.h }; });

  // ---------- 1. đọc đường ----------
  const nodePos = new Map(), signals = new Set(), crossings = new Set(), ways = [], dang = [];
  for (const e of OSM) if (e.type === 'node' && e.tags?.highway) { if (e.tags.highway === 'traffic_signals') signals.add(e.id); if (e.tags.highway === 'crossing') crossings.add(e.id); nodePos.set(e.id, P(e.lon, e.lat)); }
  const BO = new Set([...SUA.bo || [], ...idMoc('boDuong'), ...idMoc('duong')]), MO = new Set(SUA.mo || []), DAT = new Set(SUA.dat || []), CAU = new Set(SUA.cau || []);
  let nv = -1;
  // cắt tuyến theo vùng chơi; cắt ở mép thì thêm nút âm. Đoạn ra ngoài dưới 80 m rồi vào lại thì giữ.
  function catVung(ids) {
    const p = ids.map(i => nodePos.get(i)), kq = [];
    let cur = null, truoc = chu(...p[0]);
    if (truoc === 2) cur = [ids[0]];
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], l = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 3));
      for (let k = 1; k <= n; k++) {
        const c = k === n ? chu(...b) : chu(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
        if ((c === 2) !== (truoc === 2)) {
          let u = (k - 1) / n, v = k / n;
          for (let q = 0; q < 8; q++) { const m = (u + v) / 2; if ((chu(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m) === 2) === (truoc === 2)) u = m; else v = m; }
          const id = nv--, t = (u + v) / 2; nodePos.set(id, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
          if (c === 2) cur = [id]; else { cur.push(id); kq.push(cur); cur = null; }
        }
        truoc = c;
      }
      if (cur && truoc === 2) cur.push(ids[i]);
    }
    if (cur && cur.length > 1) kq.push(cur);
    return kq;
  }
  // mẫu của cạnh cũ thò sang quận 2: đường mới trùng thì bỏ
  const lo = new LuoiDoan(8); for (const c of CANH_LO) for (const d of c.doan) for (let i = 1; i < d.length; i++) lo.them(d[i - 1], d[i], c.e);
  const phuLo = (x, z) => { let ok = false; lo.gan(x, z, 1.4, (a, b) => { if (chieu(x, z, a, b)[0] < 1.4) ok = true; }); return ok; };
  const boLo = [];
  for (const e of OSM) {
    const t = e.tags || {};
    if (e.type !== 'way' || !t.highway || !e.geometry || BO.has(e.id)) continue;
    let hw = t.highway; if (/^(construction|proposed)$/.test(hw)) {
      const g = e.geometry.filter(Boolean).map(p => P(p.lon, p.lat)), loai = t.construction || t.proposed || '';
      if (!MO.has(e.id)) { if (hw === 'construction' && g.some(q => chu(...q) === 2)) dang.push({ id: e.id, ten: t.name || t['bridge:name'] || '', loai, y: +t.layer || 0, cau: t.bridge === 'yes' ? 1 : 0, ham: t.tunnel === 'yes' ? 1 : 0, lan: +t.lanes || 0, p: g }); continue; }
      hw = loai || 'residential';
    }
    const base = hw.replace('_link', ''), link = hw.endsWith('_link');
    if (!(base in DRV) || t.area === 'yes' || (t.access === 'no' && !MO.has(e.id)) || (base === 'service' && (t.service === 'parking_aisle' || t.service === 'drive-through' || (t.tunnel && t.tunnel !== 'no') || t.covered === 'yes' && !MO.has(e.id)))) continue; // lối chui qua nhà: nhà trong game không có lối chui
    if (e.geometry.length !== e.nodes.length || e.geometry.some(p => !p)) continue;
    const ids = e.nodes.slice(); e.geometry.forEach((p, i) => nodePos.set(ids[i], P(p.lon, p.lat)));
    if (!ids.some(i => chu(...nodePos.get(i)) === 2)) continue;
    const ow = t.oneway === 'yes' || t.oneway === '-1' || t.junction === 'roundabout' || (base === 'motorway' && t.oneway !== 'no');
    if (t.oneway === '-1') ids.reverse();
    const mw = base === 'motorway', ten = (t.name || '').replace(/\s+/g, ' ').replace(/Gi[ốồ]ng [ÔỐ]ng Tố/, 'Giồng Ông Tố').trim(), sua = SUA.canh?.[e.id] || {};
    const mv = MO.has(e.id) ? '' : t.motor_vehicle, car = t.motorcar !== 'no' && mv !== 'no', bike = t.motorcycle ? t.motorcycle !== 'no' : t['motorcycle'] === undefined && (mw || t.motorroad === 'yes') ? false : mv !== 'no';
    const o0 = {
      id: e.id, cls: sua.cls ?? (base === 'residential' && /^Trần Bạch Đằng$/.test(ten) ? 2 : DRV[base]), link, mw, ow: sua.ow !== undefined ? !!sua.ow : ow, lanes: sua.lan || +t.lanes || 0, ten, bd: boDau(ten), bdc: boDau(ten + '|' + (t['bridge:name'] || '') + '|' + (t['tunnel:name'] || '')),
      y: CAU_MOC.has(e.id) ? 0 : +t.layer || 0, moc: CAU_MOC.has(e.id) ? 1 : 0, cau: ((t.bridge && t.bridge !== 'no') || CAU.has(e.id)) && !DAT.has(e.id) && !CAU_MOC.has(e.id), ham: t.tunnel === 'yes' && !DAT.has(e.id), hw, sv: t.service || '', car, bike, vx: t.junction === 'roundabout', mh: parseFloat(t.maxheight) || 0, wo: sua.w || 0, sau: sua.sau || 0, tang: sua.tang || 0,
    };
    if (!o0.car && !o0.bike) continue;
    if (o0.moc) { o0.cls = 0; o0.tron = 1; } // xe tự lái không ra phao
    const parts = catVung(ids);
    for (const q of parts) { // bỏ đoạn mà cạnh cũ còn giữ đã phủ
      let cur = [q[0]];
      const day = () => { if (cur.length > 1) ways.push({ ...o0, ids: cur }); };
      for (let i = 1; i < q.length; i++) {
        const a = nodePos.get(q[i - 1]), b = nodePos.get(q[i]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (phuLo(...m) && phuLo((a[0] + m[0]) / 2, (a[1] + m[1]) / 2) && phuLo((b[0] + m[0]) / 2, (b[1] + m[1]) / 2)) { day(); cur = [q[i]]; boLo.push(hyp(b[0] - a[0], b[1] - a[1])); } else cur.push(q[i]);
      }
      day();
    }
  }
  for (const q of SUA.nut || []) { let b = null, bd = 3; for (const [id, p] of nodePos) { const d = hyp(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; b = id; } } if (b !== null) nodePos.set(b, [q[2], q[3]]); else console.log('không thấy nút', q); }
  const KC = new Set(); // nút tự thêm ở chỗ cắt, uốn
  { // cat: bỏ khúc giữa hai điểm của một đường; uon: thay hình khúc đó theo tuyến vẽ tay (nút chung với đường khác được dời lên tuyến mới)
    let nx = 0; const themNut = p => { const id = 'n' + nx++; nodePos.set(id, p); KC.add(id); return id; };
    const timKhuc = (id, a, b) => { let k = null, bd = 16; for (const w of ways) if (w.id === id) { const p = w.ids.map(i => nodePos.get(i)), u = chieuTuyen(p, a), v = chieuTuyen(p, b); if (v[1] > u[1] && u[0] + v[0] < bd) { bd = u[0] + v[0]; let s = 0; k = { w, u, v, L: daiCua(p), cum: p.map((q, i) => s += i ? hyp(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0) }; } } if (!k) console.log('  không thấy khúc của', id, a, b); return k; };
    for (const [id, a, b] of SUA.cat || []) {
      const k = timKhuc(id, a, b); if (!k) continue; const { w, u, v, L, cum } = k, dau = w.ids.filter((_, i) => cum[i] < u[1] - .5), cuoi = w.ids.filter((_, i) => cum[i] > v[1] + .5);
      ways.splice(ways.indexOf(w), 1); if (u[1] > 1) ways.push({ ...w, ids: [...dau, themNut([u[2], u[3]])] }); if (v[1] < L - 1) ways.push({ ...w, ids: [themNut([v[2], v[3]]), ...cuoi] });
    }
    // song: các làn của một cầu chạy song song tim cầu (tim lấy từ trường cao của mốc) ở độ lệch ngang cho sẵn, nắn dần trong 80 m hai đầu
    for (const q of SUA.song || []) {
      const T = MOC.find(m => m.id === q.moc)?.cao?.tim, doi = new Map(); if (!T) { console.log('  không thấy tim cầu', q.moc); continue; }
      for (const w of ways) { const o1 = q.lech[w.id]; if (o1 === undefined) continue; const L = [w.ids[0]]; for (let i = 1; i < w.ids.length; i++) { const a = nodePos.get(w.ids[i - 1]), b = nodePos.get(w.ids[i]), n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 30); for (let k = 1; k < n; k++) L.push(themNut([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n])); L.push(w.ids[i]); } w.ids = L; for (const id of L) doi.set(id, o1); }
      for (const [id, o1] of doi) { const p = nodePos.get(id), h = chieuTuyen(T, p), a = diTuyen(T, h[1] - 6), b = diTuyen(T, h[1] + 6), l = hyp(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, o = (p[0] - h[2]) * nx + (p[1] - h[3]) * nz, f = Math.max(0, Math.min(1, (h[1] - q.tu) / 80, (q.den - h[1]) / 80)), g = o + (o1 - o) * f * f * (3 - 2 * f); if (f) nodePos.set(id, [h[2] + nx * g, h[3] + nz * g]); }
    }
    const dem = new Map(); for (const w of ways) for (const id of new Set(w.ids)) dem.set(id, (dem.get(id) || 0) + 1);
    for (const [id, ...T] of SUA.uon || []) {
      const k = timKhuc(id, T[0], T.at(-1)); if (!k) continue; const { w, u, v, L, cum } = k, n = w.ids.length - 1, trong = w.ids.filter((_, i) => i && i < n && cum[i] >= u[1] - .5 && cum[i] <= v[1] + .5), giua = [];
      for (const q of trong) if (dem.get(q) > 1 || signals.has(q)) { const h = chieuTuyen(T, nodePos.get(q)); nodePos.set(q, [h[2], h[3]]); giua.push([h[1], q]); }
      let s = 0; T.forEach((q, i) => { if (i) s += hyp(q[0] - T[i - 1][0], q[1] - T[i - 1][1]); if ((i || u[1] > 1) && (i < T.length - 1 || v[1] < L - 1) && !giua.some(g => Math.abs(g[0] - s) < 1)) giua.push([s, themNut(q)]); });
      w.ids = [...w.ids.filter((_, i) => !i || (i < n && cum[i] < u[1] - .5)), ...giua.sort((a, b) => a[0] - b[0]).map(g => g[1]), ...w.ids.filter((_, i) => i === n || (i && cum[i] > v[1] + .5))];
    }
  }
  tick(`đường ${ways.length}, bỏ ${boLo.length} đoạn trùng cạnh cũ (${boLo.reduce((a, b) => a + b, 0) | 0} m), đang thi công ${dang.length}`);

  // nút cũ phải nối: tìm nút OSM trùng chỗ
  const noi = new Map(); { const dung = new Set(ways.flatMap(w => w.ids)); for (const n of NOI) { let b = null, bd = 1; for (const id of dung) { const p = nodePos.get(id), d = hyp(p[0] - n.x, p[1] - n.z); if (d < bd) { bd = d; b = id; } } if (b === null) console.log('  CHƯA NỐI được nút cũ', n.nut, n.x, n.z, n.canh.map(c => c.ten).join('/')); else { noi.set(b, n); nodePos.set(b, [n.x, n.z]); } } console.log('  nối vào', noi.size, '/', NOI.length, 'nút cũ'); }

  // ---------- 2. bề rộng ----------
  const tenOto = new Set(ways.filter(w => w.cls >= 4 && !w.bike).map(w => w.bd));
  for (const w of ways) {
    const p = w.pts = w.ids.map(i => nodePos.get(i)), m = p[p.length >> 1]; w.x = m[0]; w.z = m[1];
    w.xmR = w.cls >= 4 && w.ow && !w.link && w.bike && tenOto.has(w.bd); // làn xe máy, hỗn hợp tách riêng bên phải làn ô tô
    [w.lanes, w.w] = rong(w);
  }
  { // hai chiều song song: co bề rộng để giữ đúng dải giữa
    const L = new LuoiDoan(40), corr = ways.filter(w => w.cls >= 3 && w.ow && !w.link);
    for (const w of corr) for (let i = 1; i < w.pts.length; i++) L.them(w.pts[i - 1], w.pts[i], w);
    let n = 0;
    for (const w of corr) {
      const A = [], B = [];
      for (let i = 1; i < w.pts.length; i++) {
        const a = w.pts[i - 1], b = w.pts[i], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 1) continue;
        const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        for (let s = Math.min(5, l / 2); s < l; s += 10) {
          const x = a[0] + ux * s, z = a[1] + uz * s; let dl = 99, dr = 99;
          L.gan(x, z, 26, (c, d, o) => {
            if (o === w || o.cau !== w.cau || o.ham !== w.ham || (o.cau && o.y !== w.y)) return;
            const m = hyp(d[0] - c[0], d[1] - c[1]); if (m < 1) return;
            const vx = (d[0] - c[0]) / m, vz = (d[1] - c[1]) / m; if (Math.abs(ux * vx + uz * vz) < .94) return;
            const q = (x - c[0]) * vx + (z - c[1]) * vz; if (q < -2 || q > m + 2) return;
            const fx = c[0] + vx * q - x, fz = c[1] + vz * q - z, dd = hyp(fx, fz); if (dd < 3.2) return;
            const lim = (dd - 1.1) * w.w / (w.w + o.w); if (-uz * fx + ux * fz > 0) dr = Math.min(dr, lim); else dl = Math.min(dl, lim);
          });
          A.push(dl); B.push(dr);
        }
      }
      const med = a => a.sort((x, y) => x - y)[Math.floor(a.length * .35)] ?? 99, lim = Math.min(med(A), med(B));
      if (lim < 40) w.w1 = Math.max(w.lanes * 2.75, Math.min(w.w, 2 * lim));
    }
    for (const w of corr) if (w.w1 && w.w1 < w.w - .05) { w.w = +w.w1.toFixed(2); n++; }
    console.log('  co bề rộng', n, '/', corr.length, 'đường song song');
  }
  { // đường nhỏ: không rộng hơn khoảng trống giữa hai dãy nhà
    const L = new LuoiDoan(24); let nh = 0, hep = 0;
    for (const b of docTho('overture.json')) { const g = typeof b.g === 'string' ? JSON.parse(b.g) : b.g; for (const pl of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) { const r = pl[0].map(c => P(c[0], c[1])); if (chu(...r[0]) !== 2) continue; nh++; for (let i = 1; i < r.length; i++) L.them(r[i - 1], r[i], 0); } }
    for (const w of ways) {
      if (w.cls > 1 || w.cau || w.ham) continue;
      const D = [];
      for (let i = 1; i < w.pts.length; i++) {
        const a = w.pts[i - 1], b = w.pts[i], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < .5) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        for (let s = Math.min(3, l / 2); s < l; s += 7) { const x = a[0] + ux * s, z = a[1] + uz * s; let dl = 7, dr = 7; L.gan(x, z, 7, (c, d) => { const q = chieu(x, z, c, d); if (q[0] > 7) return; if (-uz * (q[1] - x) + ux * (q[2] - z) > 0) dr = Math.min(dr, q[0]); else dl = Math.min(dl, q[0]); }); D.push(dl + dr); }
      }
      if (!D.length) continue; D.sort((a, b) => a - b);
      const cho = D[Math.floor(D.length * .3)] - .5, min = w.cls ? (laHem(w) ? 2.6 : 3.4) : 2.4;
      if (cho < w.w) { w.w = +Math.max(min, cho).toFixed(2); hep++; }
    }
    console.log('  nhà', nh, ', thu hẹp theo nhà', hep, 'đường');
  }
  { // hep: khúc hẹp hơn phần còn lại (dưới ga, giữa hai tường); hai đầu có đoạn vuốt 12 m, mặt đường của đoạn vuốt là hình thang (matDuong)
    let nx = 0; for (const [id, a, b, rongHep, lan, keVach] of SUA.hep || []) {
      let k = null, bd = 9; for (const w of ways) if (w.id === id) { const u = chieuTuyen(w.pts, a), v = chieuTuyen(w.pts, b); if (v[1] > u[1] && u[0] + v[0] < bd) { bd = u[0] + v[0]; k = [w, u[1], v[1]]; } } if (!k) { console.log('  không thấy khúc hẹp', id); continue; }
      const [w, s0, s1] = k, L = daiCua(w.pts), M = [0, Math.max(0, s0 - 12), s0, s1, Math.min(L, s1 + 12), L], W0 = w.wo || w.w, cum = [0]; for (let i = 1; i < w.pts.length; i++) cum.push(cum[i - 1] + hyp(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]));
      const nut = M.map((s, i) => { if (!i || s < 1) return w.ids[0]; if (i === 5 || s > L - 1) return w.ids.at(-1); const id = 'h' + nx++; nodePos.set(id, doanCon(w.pts, 0, s).at(-1)); return id; }); ways.splice(ways.indexOf(w), 1);
      for (let i = 1; i < 6; i++) { if (nut[i] === nut[i - 1]) continue; const ids = [nut[i - 1], ...w.ids.filter((_, j) => j && j < w.ids.length - 1 && cum[j] > M[i - 1] + .3 && cum[j] < M[i] - .3), nut[i]], tr = i > 1 && i < 5 ? { tron: keVach && i === 3 ? 0 : 1, lanes: lan || w.lanes } : {}; ways.push({ ...w, ids, pts: ids.map(q => nodePos.get(q)), wo: 0, w: i === 3 ? rongHep : i === 2 || i === 4 ? +((W0 + rongHep) / 2).toFixed(2) : W0, ...tr, ...(i === 2 ? { vuot: [W0, rongHep] } : i === 4 ? { vuot: [rongHep, W0] } : {}) }); }
    }
  }
  const CANG = OSM.filter(e => e.id === 410427637).flatMap(e => vongOsm(e).o), trongCang = p => { let n = 0, m = 0; for (let i = 1; i < p.length; i++) for (let k = 0; k < 4; k++) { const f = (k + .5) / 4, l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); m += l; if (CANG.some(v => trongVong(v, p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f))) n += l; } return n > m / 2; };
  for (const w of ways) { if (w.wo) w.w = w.wo; if (w.cls <= 1 && w.w < 3.1) w.car = false; w.cang = trongCang(w.pts); w.q = kieuDuong(w); w.vh = viaHe(w); }
  for (let i = ways.length - 1; i >= 0; i--) if (!ways[i].car && !ways[i].bike) ways.splice(i, 1);
  tick('bề rộng, kiểu đường ' + BANG_KD.length);

  // ---------- 3. đồ thị ----------
  const nodes = new Map(); let E = [];
  const nd = id => { let n = nodes.get(id); if (!n) nodes.set(id, n = { id, p: nodePos.get(id), e: [], noi: noi.get(id) || null }); return n; };
  {
    const use = new Map(); for (const w of ways) w.ids.forEach((id, i) => use.set(id, (use.get(id) || 0) + (i === 0 || i === w.ids.length - 1 ? 1 : 2)));
    for (const w of ways) { let st = 0; for (let i = 1; i < w.ids.length; i++) if (i === w.ids.length - 1 || use.get(w.ids[i]) > 2 || signals.has(w.ids[i]) || noi.has(w.ids[i])) { const ids = w.ids.slice(st, i + 1); st = i; E.push({ w, ids, a: nd(ids[0]), b: nd(ids.at(-1)) }); } }
    for (const e of E) { e.a.e.push(e); e.b.e.push(e); }
    const same = (p, q) => ['cls', 'link', 'mw', 'ow', 'lanes', 'ten', 'cau', 'ham', 'y', 'car', 'bike', 'q', 'mh', 'sau', 'tang'].every(k => p[k] === q[k]) && p.bdc === q.bdc && Math.abs(p.w - q.w) < (p.tron || q.tron ? .01 : .9);
    const dead = new Set();
    for (const n of nodes.values()) {
      if (n.e.length !== 2 || signals.has(n.id) || n.noi) continue;
      let [p, q] = n.e; if (p === q || !same(p.w, q.w)) continue;
      if (p.w.ow) { if (p.a === n) [p, q] = [q, p]; if (p.b !== n || q.a !== n) continue; }
      const pi = p.b === n ? p.ids : p.ids.slice().reverse(), qi = q.a === n ? q.ids : q.ids.slice().reverse(), pa = p.b === n ? p.a : p.b, qb = q.a === n ? q.b : q.a;
      p.ids = pi.concat(qi.slice(1)); p.a = pa; p.b = qb; qb.e[qb.e.indexOf(q)] = p; n.e = []; dead.add(q);
    }
    E = E.filter(e => !dead.has(e));
    for (const e of E) { e.pts = e.ids.map(id => nodePos.get(id)).filter((p, i, a) => !i || hyp(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .01); e.len = daiCua(e.pts); }
    // mẩu cụt dưới 9 m ở mép vùng: bỏ
    let cut = 0; E = E.filter(e => { const c = [e.a, e.b].some(n => n.id < 0 && n.e.length === 1); if (!c || e.len > 9 || e.pts.length < 2) { if (e.pts.length > 1) return true; } cut++; for (const n of [e.a, e.b]) n.e = n.e.filter(o => o !== e); return false; });
    tick(`cạnh ${E.length}, gộp ${dead.size}, bỏ mẩu cụt ${cut}`);
  }
  { // tách đầu đường đôi nhập vào đường hai chiều (như build.mjs), tra theo n.e
    const at0 = (g, r) => { let a = r ? g.at(-1) : g[0], L = 0; const n = g.length; for (let i = 1; i < n; i++) { const b = r ? g[n - 1 - i] : g[i], l = hyp(b[0] - a[0], b[1] - a[1]); if (L + l > 16) { const t = (16 - L) / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } L += l; a = b; } return a; }; let k = 0;
    for (const n of nodes.values()) {
      if (n.noi) continue;
      const big = [...new Set(n.e)].filter(e => e.w.cls >= 2 && !e.w.link), inn = big.filter(e => e.w.ow && e.b === n), out = big.filter(e => e.w.ow && e.a === n), two = big.filter(e => !e.w.ow);
      if (inn.length !== 1 || out.length !== 1 || two.length !== 1 || [inn[0], out[0], two[0]].some(e => e.w.cau || e.w.ham)) continue;
      const [c, d] = n.p, A = at0(inn[0].pts, 1), B = at0(out[0].pts, 0), T = at0(two[0].pts, two[0].b === n), u = p => { const l = hyp(...p) || 1; return [p[0] / l, p[1] / l]; }, a = u([A[0] - c, A[1] - d]), b = u([B[0] - c, B[1] - d]), t = u([c - T[0], d - T[1]]);
      if (a[0] * b[0] + a[1] * b[1] < .5 || (a[0] + b[0]) * t[0] + (a[1] + b[1]) * t[1] < 1) continue;
      const h = w => Math.min(w, two[0].w.w / 2) / 2, R = [-t[1], t[0]], far = p => hyp(p[0] - c, p[1] - d) > 7.5, hi = h(inn[0].w.w), ho = h(out[0].w.w), pi = inn[0].pts.slice(0, -1), po = out[0].pts.slice(1);
      inn[0].pts = [...pi.filter((p, i) => i === 0 || far(p)), [c - R[0] * hi, d - R[1] * hi]]; out[0].pts = [[c + R[0] * ho, d + R[1] * ho], ...po.filter((p, i) => i === po.length - 1 || far(p))]; k++;
    }
    for (const e of E) e.len = daiCua(e.pts); console.log('  tách đầu đường đôi', k);
  }

  for (const [id, n, p] of SUA.dau || []) { let co = 0; for (const e of E) if (e.w.id === id) for (const [m, i] of [[e.a, 0], [e.b, e.pts.length - 1]]) if (hyp(m.p[0] - n[0], m.p[1] - n[1]) < 3) { e.pts[i] = p; e.len = daiCua(e.pts); co = 1; } if (!co) console.log('  không thấy đầu', id, n); } // dau: đầu đường lệch khỏi tâm nút (hai làn nhập song song chứ không chụm)

  for (const e of E) if (!e.w.cang && trongCang(e.pts)) { e.w = { ...e.w, cang: true }; e.w.q = kieuDuong(e.w); } // đường phố nối vào cổng cảng: chỉ khúc trong cảng bỏ cột điện

  { // dong: đường có thật nhưng đang cấm xe (OSM access=no): giữ hình, xe tự lái và chỉ đường không vào. Khúc chỉ dẫn tới đường đóng cũng đóng
    const D = new Set(SUA.dong || []); let n = 0; for (const e of E) if (D.has(e.w.id)) { e.dong = true; n++; }
    for (let doi = n > 0; doi;) { doi = false; for (const e of E) if (!e.dong) for (const q of [e.a, e.b]) if (!e.dong && !q.noi && q.e.length > 1 && q.e.every(o => o === e || o.dong)) { e.dong = doi = true; n++; } }
    if (n) console.log('  đóng với xe', n, 'cạnh');
  }

  // ---------- quay đầu: mép vùng cắt đứt đường đôi, nối các đầu cụt cạnh nhau bằng đường ngang hai chiều ----------
  {
    const cut = [], noiQ = (a, b, cau, y) => { const w = { id: 0, cls: 1, link: true, mw: false, ow: false, lanes: 2, ten: '', bd: '', bdc: '', y: cau ? y : 0, cau, ham: false, hw: 'quay', sv: '', car: true, bike: true, vx: false, mh: 0, sau: 0, w: 7, x: a.p[0], z: a.p[1], vh: .35, quay: 1 }; w.q = kieuDuong(w); const e = { w, ids: [], a, b, pts: [a.p, b.p], len: hyp(a.p[0] - b.p[0], a.p[1] - b.p[1]) }; E.push(e); a.e.push(e); b.e.push(e); };
    for (const n of nodes.values()) { if (n.noi || n.e.length !== 1 || n.e[0].dong) continue; const e = n.e[0], g = e.pts, c = e.b === n, p = c ? g.at(-1) : g[0], q = c ? g.at(-2) : g[1], l = hyp(p[0] - q[0], p[1] - q[1]) || 1; if (e.w.cls < 2 && !(e.w.ow && e.w.cls === 1)) continue; const mep = n.id < 0 && chuKe(n.p); if (!mep && !e.w.ow) continue; cut.push({ n, e, mep, kieu: e.w.ow ? (c ? 'ra' : 'vao') : 'hai', u: [(p[0] - q[0]) / l, (p[1] - q[1]) / l] }); }
    // cụm: hướng ra gần song song, cách nhau dưới 48 m, cùng cầu hoặc cùng mặt đất
    const da = new Set(); let nq = 0, nd2 = 0;
    for (const c of cut) { if (da.has(c)) continue; const cum = [c], q = [c]; da.add(c); while (q.length) { const o = q.pop(); for (const d of cut) if (!da.has(d) && d.mep === o.mep && d.e.w.cau === o.e.w.cau && hyp(d.n.p[0] - o.n.p[0], d.n.p[1] - o.n.p[1]) < (o.mep ? 48 : 34) && d.u[0] * o.u[0] + d.u[1] * o.u[1] > .7) { da.add(d); cum.push(d); q.push(d); } }
      const co = k => cum.some(o => o.kieu === k || o.kieu === 'hai');
      if (cum.length > 1 && co('ra') && co('vao')) { const [ux, uz] = c.u; cum.sort((a, b) => (a.n.p[0] - b.n.p[0]) * -uz + (a.n.p[1] - b.n.p[1]) * ux); for (let i = 1; i < cum.length; i++) { noiQ(cum[i - 1].n, cum[i].n, c.e.w.cau, c.e.w.y); nq++; } }
      else for (const o of cum) if (!o.mep && o.e.w.ow && o.e.w.cls <= 2) { o.e.w = { ...o.e.w, ow: false }; nd2++; } }
    console.log('  quay đầu', nq, ', đường cụt một chiều đổi thành hai chiều', nd2);
    // nhánh lớn thiếu thẻ cấm xe máy: xe máy vào được mà không có lối ra (hoặc ngược lại) thì là đường ô tô
    for (const e of E) { e.bk = e.w.bike && !e.dong; e.cr = e.w.car && !e.dong; } let cam = 0;
    for (const [k, kia] of [['bk', 'cr'], ['cr', 'bk']]) for (let doi = true; doi;) { doi = false; for (const e of E) { if (!e[k] || !e[kia] || !e.w.ow || e.w.cls < 3) continue; const co = (n, ra) => n.noi || (n.id < 0 && n.e.length === 1) || n.e.some(o => o !== e && o[k] && (!o.w.ow || (ra ? o.a === n : o.b === n))); if (!co(e.b, true) || !co(e.a, false)) { e[k] = false; doi = true; cam++; } } }
    console.log('  sửa loại xe theo mạng', cam, 'cạnh');
  }

  // ---------- 4. cao độ ----------
  const kq = giaiCao(E, SUA, { trongH, tick });
  E = kq.E;
  tick('cao độ');

  // Cầu Sài Gòn 1-2 và cầu Thủ Thiêm của lõi cũ đang giữ cao 11 m tới tận nút cuối (bản đồ cũ hết ở đó). Chân cầu thật nằm đúng nút này,
  // nên hạ dần phần cuối cạnh cũ về 0 bằng đúng công thức dốc của build.mjs (~4,5 %, dài 327 m).
  const cu = [];
  for (const n of NOI) if (n.h && !kq.tiep.has(n.nut)) for (const c of n.canh) { // tiep: cầu còn chạy tiếp trên cao qua nút này (Bình Lợi) thì giữ nguyên cạnh cũ
    const o = R0[c.e], p = un(o.p), h = o.h.slice(), q = o.b === n.nut ? 1 : 0; let L = 0;
    for (let k = 0; k < p.length; k++) { const i = q ? p.length - 1 - k : k, j = q ? i + 1 : i - 1; if (k) L += hyp(p[i][0] - p[j][0], p[i][1] - p[j][1]); const t = Math.min(1, L * .042 / 11 / 1.25), m = 4 / 3; h[i] = Math.min(h[i], Math.round(1100 * (t < .25 ? m * t * t / .5 : t > .75 ? 1 - m * (1 - t) * (1 - t) / .5 : m * (t - .125)))); }
    cu.push({ e: c.e, h, p, w: o.w / 100 });
  }

  // ---------- 5. mặt đường ----------
  const dat = process.argv.includes('--nhanh') ? { r: [], s: [], m: [], t: [], isl: [] } : matNho(E, tick, cu); // --nhanh: bỏ mặt đường, để thử cao độ
  tick('mặt đường');

  // ---------- 6. đèn, vạch qua đường, trạm, cầu bộ hành ----------
  const phu = phuKien(E, nodes, { OSM, signals, crossings, nodePos, SUA });

  // ---------- 7. ghi ----------
  const tenCu = new Map(M0.names.map((n, i) => [n, i])), names = [], nT = s => { if (!tenCu.has(s)) { tenCu.set(s, ten0 + names.length); names.push(s); } return tenCu.get(s); };
  const nid = new Map(), node = [];
  const ma = n => { if (n.noi) return n.noi.nut; let i = nid.get(n); if (i === undefined) { nid.set(n, i = nut0 + node.length / 2); node.push(r2(n.p[0]), r2(n.p[1])); } return i; };
  E.forEach((e, i) => e.i = canh0 + i);
  const roads = E.map(e => ({ a: ma(e.a), b: ma(e.b), c: e.w.cls, k: e.w.link ? 1 : 0, ...(e.w.quay ? { u: 1 } : {}), o: e.w.ow ? 1 : 0, l: e.w.lanes, w: r2(e.w.w), n: nT(e.w.ten), v: (e.cr ? 1 : 0) | (e.bk ? 2 : 0), q: e.w.q, y: e.w.y, ...(e.t ? { t: e.t, h: e.h.map(r2) } : {}), ...(e.dan ? { d: 1 } : {}), s: [r2(phu.cut(e, 0)), r2(phu.cut(e, 1))], p: ring(e.pts) }));
  const sig = phu.sigs.map(s => ({ c: s.c.map(r2), x: 0, a: s.ap.map(a => [a.e.i, a.end, a.ph]) }));
  // cửa ra: nút cụt ở mép vùng
  const cua = []; for (const e of E) for (const [n, cuoi] of [[e.a, 0], [e.b, 1]]) if (!e.w.quay && n.id < 0 && n.e.every(o => o === e || o.w.quay) && !n.noi && chuKe(n.p)) { const p = e.pts, a = cuoi ? p.at(-2) : p[1], b = cuoi ? p.at(-1) : p[0], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; cua.push({ n: ma(n), e: e.i, x: r2(n.p[0]), z: r2(n.p[1]), ux: Math.round((b[0] - a[0]) / l * 1000), uz: Math.round((b[1] - a[1]) / l * 1000), mc: e.w.ow ? (cuoi ? 'ra' : 'vao') : 'hai', c: e.w.cls }); }
  const dg = ps => ps.map(p => p.map(ring));
  const ra = { v: 1, nut0, canh0, ten0, names, node, kd: BANG_KD, sig, cross: phu.cross, bus: phu.bus, fb: phu.fb, isl: dat.isl.map(ring), tr: dg(dat.t), cu: cu.map(c => [c.e, c.h]), cuaRa: cua, dang: dang.map(d => ({ ...d, p: ring(d.p) })), osm: E.map(e => e.w.id), roads, dat: { r: dg(dat.r), s: dg(dat.s), m: dg(dat.m), t: dg(dat.t) } };
  fs.mkdirSync(path.dirname(RA), { recursive: true });
  fs.writeFileSync(RA + '.tmp', '{' + Object.entries(ra).map(([k, v]) => JSON.stringify(k) + ':' + (Array.isArray(v) && k !== 'node' && k !== 'osm' ? '[\n' + v.map(x => JSON.stringify(x)).join(',\n') + ']' : JSON.stringify(v))).join(',\n') + '}'); fs.renameSync(RA + '.tmp', RA);
  tick(`ghi ${RA}: nút ${node.length / 2}, cạnh ${roads.length} (cầu ${roads.filter(r => r.t && r.t < 4).length}, hầm ${roads.filter(r => r.t > 3).length}), tên mới ${names.length}, đèn ${sig.length}, vạch ${phu.cross.length}, trạm ${phu.bus.length}, cầu bộ hành ${phu.fb.length}, đảo ${dat.isl.length}, cửa ra ${cua.length}, ${(fs.statSync(RA).size / 1e6).toFixed(1)} MB`);
}
const chuKe = p => { for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (chu(p[0] + a, p[1] + b) === 0) return true; return false; };

// ====================================================================================================
// Bộ giải cao độ. Mọi cạnh được lấy mẫu mỗi ~5,5 m thành một đồ thị; trên đồ thị đó:
//   cần(v)   chỗ bắt buộc cao (giao cắt khác tầng, nút nối cầu cũ ở 11 m, cửa hầm) lan ra với độ dốc cho phép:
//            l(v) = max(cần(t) - dốc x quãng đường). Lan cả sang đường mặt đất nên cầu có thẻ quá ngắn tự được nối dài.
//   muốn(v)  cao độ theo bảng sua-duong.json, chỉ đạt tới mức dốc từ chân cầu cho phép: u(v) = min(muốn, dốc x quãng đường tới chân)
//   h = max(l, u), rồi bo tròn bằng trung bình có trọng số tam giác bán kính R dọc đường.
// Hầm giải y hệt với dấu ngược lại.
// ====================================================================================================
const BUOC = 5.5;
function giaiCao(E, SUA, { trongH, tick }) {
  const KE = [], X = [], Z = [];
  const mau = p => { X.push(p[0]); Z.push(p[1]); return KE.push([]) - 1; };
  const chuan = L => L.map(q => ({ ...q, re: q.ten ? new RegExp(boDau(q.ten)) : null }));
  const LC = chuan(SUA.cao), LH = chuan(SUA.ham), LN = chuan(SUA.noi || []), THOANG = SUA.thoang || {};
  const tim = (L, w, x, z) => L.find(q => (!q.re || q.re.test(w.bdc) || q.re.test(w.bd)) && (q.lop === undefined || q.lop === w.y) && trongH(q.hop, x, z));
  const bang = (q, x, z) => { const s = chieuTuyen(q.tim, [x, z])[1], h = q.h; let i = 1; while (i < h.length - 1 && h[i][0] < s) i++; const t = Math.max(0, Math.min(1, (s - h[i - 1][0]) / (h[i][0] - h[i - 1][0]))); return h[i - 1][1] + (h[i][1] - h[i - 1][1]) * t; }; // cao độ theo lý trình tim cầu: hai chiều cùng lý trình thì bằng nhau
  const dat = w => !w.cau && !w.ham;

  // mẫu
  for (const e of E) for (const n of [e.a, e.b]) n.s ??= mau(n.p);
  for (const e of E) {
    e.mp = chiaDeu(e.pts, BUOC);
    e.sm = e.mp.map((p, i) => i === 0 ? e.a.s : i === e.mp.length - 1 ? e.b.s : mau(p));
  }
  const N = X.length, G = new Float32Array(N), R = new Float32Array(N), NE = new Int32Array(N).fill(-1);
  // cụm cầu liền nhau: chiều dài dùng cho cầu nhỏ không có trong bảng
  for (const e of E) if (!dat(e.w) && !e.cum) {
    const c = { L: 0, e: [] }, q = [e]; e.cum = c;
    while (q.length) { const o = q.pop(); c.e.push(o); c.L += o.len; for (const n of [o.a, o.b]) for (const m of n.e) if (!m.cum && m.w.cau === o.w.cau && m.w.ham === o.w.ham) { m.cum = c; q.push(m); } }
  }
  const doan = [[], []]; // [cầu, hầm]: luật theo mẫu
  const Tg = [new Float32Array(N), new Float32Array(N)], lam = [new Uint8Array(N), new Uint8Array(N)];
  E.forEach((e, ei) => {
    const w = e.w, k = w.cau ? 0 : 1;
    e.sm.forEach((s, i) => {
      NE[s] = ei;
      if (dat(w)) { const [x, z] = e.mp[i], q = LN.find(q => (!q.re || q.re.test(w.bd)) && trongH(q.hop, x, z)); const g = q ? q.g : w.link ? .06 : w.cls >= 2 ? .05 : w.cls === 1 ? .07 : .09; e.g ??= []; e.g[i] = g; e.R ??= []; e.R[i] = q?.R ?? 12; return; }
      const [x, z] = e.mp[i], q = tim(k ? LH : LC, w, x, z);
      e.g ??= []; e.R ??= []; e.luat ??= []; e.luat[i] = q;
      let H, g, r;
      if (q) {
        ({ g, R: r } = q); H = k ? (w.cls <= 1 && !q.re ? (w.mh || 2.5) + 1.4 : q.D) : q.tim ? bang(q, x, z) : q.H;
        if (q.dinh) { const d = hyp(x - q.dinh[0], z - q.dinh[1]), Rv = q.dinh[2] ** 2 / 8, d0 = g * .97 * Rv; H = d <= d0 ? H - d * d / 2 / Rv : H - d0 * d0 / 2 / Rv - g * .97 * (d - d0); }
      } else { H = e.cum.H ??= Math.max(Math.max(.6, Math.min(2.5, .03 * e.cum.L)), ...(e.cum.L > 250 ? e.cum.e.map(o => { const q = tim(LC, o.w, o.w.x, o.w.z); return q?.tim ? bang(q, o.w.x, o.w.z) : q?.H || 0; }) : [0]).map(v => Math.min(8, v))); g = e.cum.L < 45 ? .035 : .05; r = Math.max(5, Math.min(10, e.cum.L / 6)); if (k) H = 5; }
      e.g[i] = g; e.R[i] = r;
      if (i > 0 && i < e.sm.length - 1) { lam[k][s] = 1; Tg[k][s] = H; } else { Tg[k][s] = Math.max(Tg[k][s] || 0, H); }
    });
    const d = e.len / (e.sm.length - 1);
    for (let i = 1; i < e.sm.length; i++) { const a = e.sm[i - 1], b = e.sm[i], c = d * (e.g[i] + e.g[i - 1]) / 2; KE[a].push([b, d, c]); KE[b].push([a, d, c]); }
    for (let i = 0; i < e.sm.length; i++) { const s = e.sm[i]; G[s] = Math.max(G[s], e.g[i]); R[s] = Math.max(R[s], dat(w) ? 0 : e.R[i]); }
  });
  // nút: thuộc phần cầu nếu mọi cạnh vào nút đều là cầu
  const nutM = new Set(E.flatMap(e => [e.a, e.b]));
  for (const n of nutM) { const es = n.e; if (es.length && es.every(e => e.w.cau) && !n.noi) lam[0][n.s] = 1; if (es.length && es.every(e => e.w.ham)) lam[1][n.s] = 1; }

  // ---- giao cắt trên mặt bằng ----
  const tang = w => w.ham ? Math.min(-1, w.y) : w.cau ? Math.max(1, w.y) : w.tang || 0; // tang (sua-duong.json): đường không có thẻ cầu nhưng thật ra chạy trên cao
  const LD = new LuoiDoan(24), cat = [], cung = [];
  E.forEach((e, ei) => { for (let i = 1; i < e.mp.length; i++) LD.them(e.mp[i - 1], e.mp[i], [ei, i]); });
  E.forEach((e, ei) => {
    if (!tang(e.w)) return;
    for (let i = 1; i < e.mp.length; i++) {
      const a = e.mp[i - 1], b = e.mp[i], rx = b[0] - a[0], rz = b[1] - a[1];
      LD.gan((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4, (c, d, [fi, j]) => {
        if (fi === ei || (tang(E[fi].w) && fi < ei)) return;
        const f = E[fi], sx = d[0] - c[0], sz = d[1] - c[1], D = rx * sz - rz * sx; if (Math.abs(D) < 1e-6) return;
        const wx = c[0] - a[0], wz = c[1] - a[1], t = (wx * sz - wz * sx) / D, u = (wx * rz - wz * rx) / D; if (t < 0 || t > 1 || u < 0 || u > 1) return;
        const x = a[0] + rx * t, z = a[1] + rz * t;
        if ([e.a, e.b].some(n => (n === f.a || n === f.b) && hyp(n.p[0] - x, n.p[1] - z) < 6)) return;
        const o = { e, i, t, f, j, u, x, z, te: tang(e.w), tf: tang(f.w) };
        if (o.te === o.tf) cung.push(o); else cat.push(o.te > o.tf ? o : { e: f, i: j, t: u, f: e, j: i, u: t, x, z, te: o.tf, tf: o.te });
      });
    }
  });
  console.log('  giao cắt khác tầng', cat.length, '| cùng tầng không nút', cung.length, cung.slice(0, 12).map(o => `${o.x | 0},${o.z | 0} ${o.e.w.ten}[${o.te}] x ${o.f.w.ten}`).join(' ; '));

  // ---- buộc bản mặt cầu chồng mép nhau (nhánh rẽ chưa tách hẳn, hai chiều cùng cầu) cao bằng nhau;
  //      nhánh cầu còn chồng lên đường mặt đất chung nút thì ghim 0 ----
  const ghim = [new Uint8Array(N), new Uint8Array(N)]; let nBuoc = 0, nGhim = 0;
  E.forEach((e, ei) => {
    if (dat(e.w)) return; const k = e.w.cau ? 0 : 1, d = e.len / (e.sm.length - 1);
    for (let i = 1; i < e.sm.length - 1; i++) {
      const [x, z] = e.mp[i], p = e.mp[i - 1], q = e.mp[i + 1], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, thay = new Map();
      LD.gan(x, z, 16, (c, g, [fi, j]) => {
        if (fi === ei) return; const f = E[fi], m = hyp(g[0] - c[0], g[1] - c[1]) || 1, cs = Math.abs(((g[0] - c[0]) * ux + (g[1] - c[1]) * uz) / m); if (cs < .85) return;
        const h = chieu(x, z, c, g), giua = (e.w.w + f.w.w) / 2 - h[0]; if (h[3] <= 0 || h[3] >= 1) return;
        const chung = [e.a, e.b].find(n => n === f.a || n === f.b), xa = chung ? (chung === e.a ? i : e.sm.length - 1 - i) * d : 1e9;
        if (dat(f.w)) { if (chung && giua > .5 && xa < 90 && !ghim[k][e.sm[i]]) { ghim[k][e.sm[i]] = 1; nGhim++; } return; }
        if (f.w.cau !== e.w.cau || tang(f.w) !== tang(e.w)) return;
        const cungCau = e.w.bd && e.w.bd === f.w.bd && !e.w.link && !f.w.link && giua > -3 && cs > .97;
        if (!(cungCau || (giua > .3 && chung && xa < 110))) return;
        const t = h[3] < .5 ? j - 1 : j, s2 = f.sm[t], o = thay.get(fi), off = Math.abs((f.mp[t][0] - x) * ux + (f.mp[t][1] - z) * uz);
        if (!o || h[0] < o[0]) thay.set(fi, [h[0], s2, off]);
      });
      for (const [, s2, off] of thay.values()) { const c = off * e.g[i] + .005; KE[e.sm[i]].push([s2, -1, c]); KE[s2].push([e.sm[i], -1, c]); nBuoc++; }
    }
  });
  console.log('  buộc cặp', nBuoc, ', ghim mặt đất', nGhim);

  // đường mặt đất chui dưới cầu: không được nâng theo cầu
  const day0 = new Uint8Array(N); for (const c of cat) if (c.te > 0 && dat(c.f.w)) for (let i = Math.max(0, c.j - 2); i <= Math.min(c.f.sm.length - 1, c.j + 1); i++) if (!lam[0][c.f.sm[i]]) day0[c.f.sm[i]] = 1;
  // khoảng cần giữa hai mặt đường: thông xe + bản mặt cầu
  const khoang = w => { const m = THOANG[w.id] || w.mh; return m ? Math.min(4.75, m) + (m < 3 ? .9 : 1.4) : w.cls < 1 ? 5.2 : w.ham && w.cls <= 1 ? 3.9 : 6.15; };

  // ---- giải một dấu ----
  const lan = (nguon, max, duoc, cam) => { // Dijkstra: max -> l, min -> u
    const v = new Float64Array(N).fill(max ? -1e9 : 1e9), q = new Dong();
    for (const [s, h] of nguon) if (max ? h > v[s] : h < v[s]) { v[s] = h; q.day(max ? -h : h, s); }
    while (q.a.length) { const [k, s] = q.lay(), h = max ? -k : k; if (h !== v[s] || (max && h <= 0)) continue; for (const [t, , c] of KE[s]) { if ((duoc && !duoc[t]) || cam?.[t]) continue; const g = max ? h - c : h + c; if (max ? g > v[t] + 1e-6 : g < v[t] - 1e-6) { v[t] = g; q.day(max ? -g : g, t); } } }
    return v;
  };
  const quanh = (s, r, f) => { const m = new Map([[s, 0]]), q = new Dong(); q.day(0, s); while (q.a.length) { const [d, a] = q.lay(); if (d > m.get(a)) continue; f(a, d); for (const [b, l] of KE[a]) if (l > 0 && d + l < r && d + l < (m.get(b) ?? 1e9)) { m.set(b, d + l); q.day(d + l, b); } } };
  const kq = [new Float64Array(N), new Float64Array(N)];
  function giai(k, can0) {
    const L = lam[k], T = Tg[k], can = new Map(), H = kq[k], dt = (s, h) => { if (h > .3 && h > (can.get(s) ?? 0) + .01) { can.set(s, h); return true; } return false; };
    for (const [s, h] of can0) dt(s, h);
    let vong = 0;
    for (; vong < 8; vong++) {
      const l = lan([...can], true, null, k ? null : day0), nguon = [];
      for (let s = 0; s < N; s++) if (KE[s].length && (!L[s] || ghim[k][s])) { const h = Math.max(0, l[s]); if (KE[s].some(q => L[q[0]])) nguon.push([s, h < .05 ? -G[s] * R[s] / 2 : h]); }
      for (let s = 0; s < N; s++) if (L[s] && !ghim[k][s]) nguon.push([s, T[s]]);
      const u = lan(nguon, false, L);
      for (let s = 0; s < N; s++) H[s] = Math.max(0, l[s], L[s] ? u[s] : 0);
      let doi = false;
      for (const c of cat) {
        const h = (q, i, t, A) => A[q.sm[i - 1]] + (A[q.sm[i]] - A[q.sm[i - 1]]) * t, tk = khoang(c.f.w);
        if (k === 0 && c.te > 0) { if (c.tf < 0) continue; const g = h(c.f, c.j, c.u, H) - h(c.f, c.j, c.u, kq[1]) + tk; for (const s of [c.e.sm[c.i - 1], c.e.sm[c.i]]) if (dt(s, g)) doi = true; }
        if (k === 1 && c.tf < 0 && c.te >= 0) for (const s of [c.f.sm[c.j - 1], c.f.sm[c.j]]) if (dt(s, tk)) doi = true;
      }
      if (!doi) break;
    }
    // bo tròn
    const M = Float64Array.from(H), co = new Set();
    for (let s = 0; s < N; s++) if (H[s] > .001) quanh(s, 14, a => co.add(a));
    for (const s of co) {
      if (can0.has(s) && can0.get(s) === H[s]) continue;
      const r = R[s] || 12; let A = 0, B = 0;
      quanh(s, r, (a, d) => { const w = 1 - d / r; let sp = 0, n = 0; for (const [, l] of KE[a]) if (l > 0) { sp += l; n++; } sp /= n || 1; A += w * sp * H[a]; B += w * sp; });
      if (B) M[s] = A / B;
    }
    for (let s = 0; s < N; s++) H[s] = M[s] < .03 ? 0 : M[s];
    return vong;
  }
  // chỗ bắt buộc: nút nối cầu cũ (giữ phẳng một đoạn R để nối êm), cửa hầm
  const c0 = new Map(), c1 = new Map();
  for (const [x, z, h] of SUA.canCao || []) { let b = -1, bd = 9; for (let s = 0; s < N; s++) { const d = hyp(X[s] - x, Z[s] - z); if (d < bd && KE[s].length) { bd = d; b = s; } } if (b < 0) console.log('không thấy mẫu', x, z); else if (h > 0) c0.set(b, h); else c1.set(b, -h); }
  for (const e of E) if (e.w.sau) e.sm.forEach((s, i) => { if (i && i < e.sm.length - 1) c1.set(s, e.w.sau); });
  const tiep = new Set(); for (const n of nutM) if (n.noi?.h && n.e.some(e => e.w.cau)) { c0.set(n.s, n.noi.h); tiep.add(n.noi.nut); }
  const v1 = giai(1, c1), v0 = giai(0, c0); // hầm trước: cầu bắc qua máng hở chỉ cần cao hơn đáy máng
  console.log('  số vòng giải: cầu', v0, 'hầm', v1);

  // ---- mặt cầu còn thấp mà lấn lên lòng đường chạy song song: co bớt bề rộng, đường mặt đất trước, cầu sau ----
  {
    const min = w => Math.max(2.6, w.lanes * 2.85), lan2 = new Map(), W = e => e.wm ?? e.w.w; let nc = 0;
    for (const e of E) for (let i = 1; i < e.sm.length - 1; i++) { const h = kq[0][e.sm[i]]; if (h < .3 || h > 4.6) continue; const [x, z] = e.mp[i], p = e.mp[i - 1], q = e.mp[i + 1], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l; LD.gan(x, z, 16, (c, d, [fi, j]) => { const f = E[fi]; if (f === e || !dat(f.w) || kq[0][f.sm[j]] > .3) return; const m = hyp(d[0] - c[0], d[1] - c[1]) || 1; if (Math.abs(((d[0] - c[0]) * ux + (d[1] - c[1]) * uz) / m) < .93) return; const t = chieu(x, z, c, d); if (t[3] <= 0 || t[3] >= 1 || t[0] < 2.5) return; const g = (e.w.w + f.w.w) / 2 - t[0] + .3; if (g > .1) { const k = lan2.get(e) || lan2.set(e, new Map()).get(e); if (g > (k.get(f)?.[0] || 0)) k.set(f, [g, t[0]]); } }); }
    for (const [e, m] of lan2) for (const [f, [, d]] of m) { const can = 2 * (d - .3); if (W(e) + W(f) <= can) continue; f.wm = +Math.max(Math.min(W(f), min(f.w)), can - W(e)).toFixed(2); if (W(e) + W(f) > can) e.wm = +Math.max(Math.min(W(e), min(e.w)), can - W(f)).toFixed(2); nc++; }
    for (const e of E) if (e.wm && e.wm < e.w.w) e.w = { ...e.w, w: e.wm };
    console.log('  co mép cạnh cầu thấp', nc, 'cặp');
  }

  // ---- cắt cạnh: phần mặt đất, phần dốc nối dài, phần hầm kín, hầm hở ----
  const cao = s => kq[0][s] > 0 ? kq[0][s] : -kq[1][s], KIN = SUA.kin || [], ra = []; let dem = 0;
  const trenHam = new Map(); for (const c of cat) if (c.tf < 0) (trenHam.get(c.f) || trenHam.set(c.f, []).get(c.f)).push((c.j - 1 + c.u) / (c.f.sm.length - 1) * c.f.len);
  for (const e of E) {
    const h = e.sm.map(cao), n = h.length - 1, d = e.len / n, khuc = []; // [i0, i1, t, dan]
    if (e.w.cau) { const q = e.luat.find(Boolean), mx = Math.max(...h), t = q && (q.H ?? mx) >= 10 ? 3 : mx < 2.6 && e.cum.L < 130 ? 1 : 2; let st = 0; // khúc nằm hẳn trên mặt đất từ 8 m trở lên (3,5 m nếu sát ngã rẽ, khúc cua gắt) thành đường thường: để là cầu thì lan can hai bên lấn sang làn bên cạnh
      const re = (x, p, q) => x.e.length > 2 || x.e.some(o => { if (o === e) return false; const [a, b] = o.a === x ? o.pts : o.pts.slice(-2).reverse(), u = [q[0] - p[0], q[1] - p[1]], v = [b[0] - a[0], b[1] - a[1]]; return u[0] * v[0] + u[1] * v[1] > -.7 * hyp(...u) * hyp(...v); }), re0 = re(e.a, e.mp[0], e.mp[1]), re1 = re(e.b, e.mp[n], e.mp[n - 1]);
      const f = i => !h[i] && !h[i + 1], P = []; for (let i = 1; i <= n; i++) if (i === n || f(i) !== f(st)) { P.push([st, i, f(st) && (i - st) * d >= ((!st && re0) || (i === n && re1) ? 3.5 : 8)]); st = i; } const phang = P.every(p => p[2]);
      for (const [a, b, p] of P) { const v = p && !phang ? 0 : t, c = khuc.at(-1); if (c && c[2] === v) c[1] = b; else khuc.push([a, b, v, 0]); } }
    else if (e.w.ham) {
      const kin = h.map((v, i) => { const [x, z] = e.mp[i], q = e.luat[i]; if (!q || q.kin === undefined || q.kin === 1) return true; return KIN.some(([a, b, r]) => chieu(x, z, a, b)[0] < r) || (trenHam.get(e) || []).some(s => Math.abs(s - i * d) < 9); });
      let st = 0; for (let i = 1; i <= n; i++) if (i === n || (kin[i] && kin[i + 1]) !== (kin[st] && kin[st + 1])) { khuc.push([st, i, kin[st] && kin[st + 1] ? 5 : 4, 0]); st = i; }
    } else if (h.some(v => v)) {
      const on = h.map((v, i) => v !== 0 || h[i - 1] || h[i + 1] ? 1 : 0); for (let i = 0, z = -1e9; i <= n; i++) if (on[i]) { if (z > 0 && z * d < 14) for (let k = 1; k <= z; k++) on[i - k] = 1; z = 0; } else z++;
      let st = 0; const f = i => on[i] && on[i + 1]; for (let i = 1; i <= n; i++) if (i === n || !!f(i) !== !!f(st)) { const g = h.slice(st, i + 1), mx = Math.max(...g), mn = Math.min(...g); khuc.push([st, i, !f(st) || (mx === 0 && mn === 0) ? 0 : mn < -.02 ? 4 : mx > 2.6 ? 2 : 1, 1]); st = i; }
    } else khuc.push([0, n, 0, 0]);
    // khúc đất ngắn dưới 3 mẫu ở giữa hai khúc cao thì đã gộp ở trên; tạo cạnh
    let a = e.a; for (const x of [e.a, e.b]) x.e = x.e.filter(o => o !== e);
    khuc.forEach(([i0, i1, t, dan], k) => {
      const cuoi = k === khuc.length - 1, b = cuoi ? e.b : { id: 'c' + dem++, p: e.mp[i1], e: [], noi: null, s: e.sm[i1] };
      const o = { w: e.w, bk: e.bk, cr: e.cr, a, b, pts: t ? e.mp.slice(i0, i1 + 1) : khuc.length === 1 ? e.pts : doanCon(e.pts, i0 * d, i1 * d), t, dan: dan && t && !e.w.tang ? 1 : 0, h: t ? h.slice(i0, i1 + 1) : null, luat: e.luat?.[i0], cum: e.cum };
      if (t && k === 0) o.pts[0] = e.pts[0]; if (t && cuoi) o.pts[o.pts.length - 1] = e.pts.at(-1);
      if (t && !e.w.cau && !e.w.ham) o.w = { ...e.w, y: t === 4 ? -1 : 1 }; if (!t && e.w.cau) o.w = { ...e.w, y: 0, cau: false, vh: .35 };
      o.len = daiCua(o.pts); a.e.push(o); b.e.push(o); a = b; ra.push(o);
    });
  }
  for (const n of nutM) n.h = cao(n.s);
  // bảng tóm tắt
  const nhom = new Map(); for (const e of ra) if (e.t) { const k = (e.dan ? '(nối dài) ' : '') + (e.w.ten || '-') + ' y' + e.w.y, o = nhom.get(k) || nhom.set(k, { L: 0, h: 0, g: 0, x: 0, z: 0 }).get(k); o.L += e.len; for (let i = 0; i < e.h.length; i++) { if (Math.abs(e.h[i]) >= Math.abs(o.h)) { o.h = e.h[i]; [o.x, o.z] = e.pts[i]; } if (i) o.g = Math.max(o.g, Math.abs(e.h[i] - e.h[i - 1]) / Math.max(.5, hyp(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]))); } }
  fs.writeFileSync(path.join(path.dirname(RA), 'cao.txt'), [...nhom].sort((a, b) => a[0].localeCompare(b[0])).map(([k, o]) => `${k.padEnd(48)} dài ${o.L.toFixed(0).padStart(5)}  cao nhất ${o.h.toFixed(2).padStart(7)} tại ${o.x | 0},${o.z | 0}  dốc ${(o.g * 100).toFixed(1)}%`).join('\n'));
  // nút bị nâng/hạ mà có nhánh mặt đất rẽ vào: phải nhìn lại bằng mắt
  const nang = [...nutM].filter(n => Math.abs(n.h) > .3 && n.e.filter(e => e.dan).length >= 3).map(n => `${n.p[0] | 0},${n.p[1] | 0} h=${n.h.toFixed(1)}: ${[...new Set(n.e)].map(e => (e.w.ten || e.w.hw) + (e.dan ? '*' : '')).join(' / ')}`);
  fs.writeFileSync(path.join(path.dirname(RA), 'nut-nang.txt'), nang.join('\n')); console.log('  nút có nhánh bị nâng theo', nang.length, '(xem .tam/q2/nut-nang.txt)');
  void tick;
  return { E: ra, cat, tiep };
}

// ====================================================================================================
// Đa giác mặt đường, vỉa hè, dải phân cách, miệng hầm hở, đảo giao thông (mét, [ngoài, lỗ...])
// ====================================================================================================
const NHUA = 1.3;
// các khúc của tuyến p có cao độ h dưới H, cắt đúng chỗ h = H
const khucThap = (p, h, H) => { const o = []; let c = []; p.forEach((q, i) => { if (i && h[i] < H !== h[i - 1] < H) { const t = (H - h[i - 1]) / (h[i] - h[i - 1]), a = p[i - 1]; c.push([a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]); if (h[i] >= H) { o.push(c); c = []; } } if (h[i] < H) c.push(q); }); o.push(c); return o.filter(c => c.length > 1); };
// matDuong tốn hơn một phút: hình đường, dữ liệu nhà và mã tệp này không đổi thì dùng lại kết quả lần trước (.tam/q2/mat-duong.json)
function matNho(E, tick, cu) {
  const tep = path.join(path.dirname(RA), 'mat-duong.json'), G = fileURLToPath(new URL('../../data/', import.meta.url)), co = ['q2/nha.json', 'q1/nha.json', ...(CO_TD ? ['td/nha.json'] : [])].map(f => { try { const t = fs.statSync(G + f); return [f, t.size, t.mtimeMs]; } catch { return [f, 0]; } });
  const khoa = createHash('sha1').update(fs.readFileSync(fileURLToPath(import.meta.url))).update(JSON.stringify([co, VUNG, CANH_LO, cu.map(c => [c.p, c.h, c.w]), E.map(e => [e.t, e.dan, e.len, e.pts, e.h, e.w.w, e.w.vuot, e.w.cls, e.w.ow, e.w.link, e.w.bd, e.w.moc, e.w.vh, e.w.vx])])).digest('hex');
  try { const c = JSON.parse(fs.readFileSync(tep, 'utf8')); if (c.khoa === khoa) { tick('  mặt đường: dùng lại kết quả cũ'); return c.kq; } } catch { /* chưa có */ }
  const kq = matDuong(E, tick, cu); fs.writeFileSync(tep, JSON.stringify({ khoa, kq })); return kq;
}
// Tính theo ô 3.840 m (bội số 480 nên mối cắt trùng ranh khối, game không thấy), mỗi ô lấy dư 320 m quanh mép: gộp cả vùng một lần thì thời gian tăng theo bình phương diện tích
function matDuong(E0, tick, cu0) {
  const O = 3840, DU = 320, kq = { r: [], s: [], m: [], t: [], isl: [] }, hop = pts => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of pts) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return [a, b, c, d]; };
  for (const e of E0) e.hop ??= hop(e.pts); const cu = cu0.map(c => ({ ...c, hop: hop(c.p) })), lo = CANH_LO.filter(c => !c.t).map(c => ({ ...c, hop: hop(c.doan.flat()) })), b = hop(VUNG.flatMap(p => p[0]));
  const viec = [], gon = e => ({ t: e.t, dan: e.dan, len: e.len, pts: e.pts, h: e.h, w: { w: e.w.w, vuot: e.w.vuot, vh: e.w.vh, vx: e.w.vx, moc: e.w.moc, cls: e.w.cls, bd: e.w.bd, ow: e.w.ow, link: e.w.link } });
  for (let j = Math.floor(b[1] / O); j * O < b[3]; j++) for (let i = Math.floor(b[0] / O); i * O < b[2]; i++) {
    const T = [i * O, j * O, i * O + O, j * O + O], R = [T[0] - DU, T[1] - DU, T[2] + DU, T[3] + DU], cham = q => q.hop[0] < R[2] && q.hop[2] > R[0] && q.hop[1] < R[3] && q.hop[3] > R[1], E = E0.filter(cham);
    if (E.length) viec.push([E.map(gon), cu.filter(cham), lo.filter(cham), T, R]);
  }
  // các ô độc lập nên chạy trên vài luồng (Q2_LUONG); luồng chính ngủ chờ, kết quả ghép theo thứ tự ô nên lần nào cũng ra như nhau
  const thu = viec.map((v, i) => i).sort((a, b) => viec[b][0].length - viec[a][0].length), dem = new Int32Array(new SharedArrayBuffer(12)), nha = tamNha(), kenh = Array.from({ length: Math.min(viec.length, +process.env.Q2_LUONG || 4) }, () => { const { port1, port2 } = new MessageChannel(), w = new Worker(TAY, { workerData: { matO: { viec, thu, dem, nha, cong: port2 } }, transferList: [port2] }); w.unref(); return port1; }), ra = [];
  while (dem[1] < viec.length && !dem[2]) Atomics.wait(dem, 1, dem[1], 2000);
  for (const k of kenh) { for (let m; (m = receiveMessageOnPort(k));) { if (m.message.loi) throw Error('ô ' + m.message.i + ': ' + m.message.loi); ra[m.message.i] = m.message.q; } k.close(); }
  for (const q of ra) for (const k in kq) for (const v of q[k]) kq[k].push(v);
  const dt = a => (a.reduce((s, p) => s + p.reduce((t, r, i) => t + (i ? -1 : 1) * Math.abs(areaOf(r)), 0), 0) / 1e4).toFixed(1);
  tick(`  đường ${dt(kq.r)} ha, vỉa hè ${dt(kq.s)} ha, dải ${dt(kq.m)} ha, hầm hở ${dt(kq.t)} ha, đảo ${kq.isl.length}`); return kq;
}
const tamNha = () => docTho('overture.json').map(b => { const g = typeof b.g === 'string' ? JSON.parse(b.g) : b.g, r = (g.type === 'Polygon' ? g.coordinates : g.coordinates[0])[0]; let x = 0, z = 0; for (const c of r) { const p = P(c[0], c[1]); x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; });
function matO(E, cu, LO, T, R, NHA_TAM) {
  const hopC = ([x0, z0, x1, z1]) => [[[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(toC)], tick = () => { };
  const veC = ps => ps.flatMap(p => p.map((r, k) => { const c = r.map(toC); if (C.Clipper.Orientation(c) !== (k === 0)) c.reverse(); return c; }));
  const V = inter(veC(VUNG), hopC(R)), gE = E.filter(e => !e.t && !e.w.moc), lo0 = LO.map(c => ({ pts: c.doan.filter(d => d.length > 1), w: c.w }));
  const nhom = (es, f) => { const m = new Map(); for (const e of es) { const k = +f(e).toFixed(1); if (k > 0) (m.get(k) || m.set(k, []).get(k)).push(e.pts); } return m; };
  const buf = (es, f, butt) => union(...[...nhom(es, f)].map(([r, l]) => buffer(l, r, butt)));
  let U = buf(gE, e => e.w.vuot ? 0 : e.w.w / 2);
  for (const e of gE) if (e.w.vuot) { const [a, b] = e.w.vuot, p = e.pts, n = p.length - 1, L = e.len, T = [], P2 = []; let s = 0; for (let i = 0; i <= n; i++) { if (i) s += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const u = p[Math.max(0, i - 1)], v = p[Math.min(n, i + 1)], l = hyp(v[0] - u[0], v[1] - u[1]) || 1, h = (a + (b - a) * s / L) / 2; T.push([p[i][0] - (v[1] - u[1]) / l * h, p[i][1] + (v[0] - u[0]) / l * h]); P2.push([p[i][0] + (v[1] - u[1]) / l * h, p[i][1] - (v[0] - u[0]) / l * h]); } const r = [...T, ...P2.reverse()].map(toC); if (!C.Clipper.Orientation(r)) r.reverse(); U = union(U, [r]); } for (const c of lo0) U = union(U, buffer(c.pts, c.w / 2));
  tick('  lòng đường');
  const kin = offset(offset(U, 3), -3), med = [], fill = [];
  for (const p of treeEx(kin, U, C.ClipType.ctDifference)) { const o = p.outer.map(fromC), A = Math.abs(areaOf(o)), L = perim(o); if (L > 34 && A / L > .16 && A > 6) med.push(p.outer, ...p.holes); else if (A > .05) fill.push(p.outer); }
  // dải giữa rộng: lấp khoảng giữa hai lòng đường song song cùng tuyến bằng các hình bốn cạnh
  const L = new LuoiDoan(40), corr = gE.filter(e => e.w.cls >= 3 && e.w.ow && !e.w.link), Q = [];
  for (const e of corr) for (let i = 1; i < e.pts.length; i++) L.them(e.pts[i - 1], e.pts[i], e);
  for (const e of corr) {
    let tr = null; const p = chiaDeu(e.pts, 6);
    for (let i = 0; i < p.length; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, lx = uz, lz = -ux, [x, z] = p[i]; let g = null, gd = 60;
      L.gan(x + lx * 27, z + lz * 27, 30, (c, d, o) => {
        if (o === e) return; const m = hyp(d[0] - c[0], d[1] - c[1]) || 1, cs = ((d[0] - c[0]) * ux + (d[1] - c[1]) * uz) / m; if (Math.abs(cs) < .9) return;
        const h = chieu(x, z, c, d); if (h[3] <= 0 || h[3] >= 1 || (h[1] - x) * lx + (h[2] - z) * lz < h[0] * .93) return;
        const ho = h[0] - (e.w.w + o.w.w) / 2; if (ho < .5 || ho > (o.w.bd === e.w.bd ? 48 : 12) || h[0] >= gd) return; gd = h[0]; g = [h[1], h[2], o];
      });
      const q = g ? [[x + lx * e.w.w / 2, z + lz * e.w.w / 2], [g[0] - lx * g[2].w.w / 2, g[1] - lz * g[2].w.w / 2]] : null;
      if (q && tr) { const r = [tr[0], q[0], q[1], tr[1]].map(toC); if (!C.Clipper.Orientation(r)) r.reverse(); Q.push(r); }
      tr = q;
    }
  }
  const giua = Q.length ? offset(offset(diff(union(Q), union(U, fill)), -.35), .35) : [];
  tick('  dải phân cách ' + med.length + ' khe, ' + Q.length + ' ô dải giữa');
  const TR = inter(buf(E.filter(e => e.t === 4), e => e.w.w / 2 + .3, true), V);
  const TRh = buf(E.filter(e => e.t === 4).map(e => ({ ...e, pts: doanCon(e.pts, Math.abs(e.h[0]) < .05 ? .08 : 0, e.len - (Math.abs(e.h.at(-1)) < .05 ? .08 : 0)) })), e => e.w.w / 2 + .3, true); // nhựa gối lên sàn dốc 8 cm ở miệng hố, không thì hở một khe vắt ngang đường
  // chân dốc cầu: trải nhựa trên đất tới chỗ mặt dốc cao NHUA m. Tường dải giữa trong game cao 0,9 m (tho.js), dải chui vào gầm sớm hơn thì tường cắt ngang lòng dốc.
  // Hai nhánh dốc cách nhau dưới 2,8 m được ground.js nối thành một mặt: khe giữa cũng trải nhựa, không thì bó vỉa đâm xuyên mặt dốc
  const low = []; for (const e of E) if (e.t && e.t < 4) for (const pts of khucThap(e.pts, e.h, NHUA)) low.push({ w: e.w, pts });
  for (const c of cu) for (const p of khucThap(c.p, c.h.map(v => v / 100), NHUA)) { const pts = p.filter(q => chu(...q) === 2); if (pts.length > 1) low.push({ w: c, pts }); }
  const LDt = offset(offset(buf(low, e => e.w.w / 2 + .25, true), 1.4), -1.4);
  // bỏ chỗ dải mỏng dưới 40 cm: mũi nhọn chĩa vào chỗ nhập làn, sợi chỉ sót lại ở mép cắt (tường trong game không phụ thuộc bề dày)
  const DAI = union(med, giua); let MED = offset(offset(truChac(DAI, TR, LDt), -.2), .2), ROAD = inter(truChac(gopChac(truChac(gopChac(gopChac(U, fill), DAI), MED), LDt), TRh), V);
  MED = inter(MED, V);
  const SW = union(buf(gE.filter(e => e.w.vh >= .15), e => e.w.w / 2 + e.w.vh), ...lo0.map(c => buffer(c.pts, c.w / 2 + 2.4)));
  tick('  vỉa hè');
  // đảo giao thông: mảnh đất nhỏ bị đường lớn hay vòng xoay vây kín, không có nhà
  const G = new LuoiDoan(24); for (const e of gE) if (e.w.cls >= 1) for (let i = 1; i < e.pts.length; i++) G.them(e.pts[i - 1], e.pts[i], e);
  const nha = NHA_TAM.filter(p => p[0] > R[0] && p[0] < R[2] && p[1] > R[1] && p[1] < R[3]);
  const GN = new Map(); for (const p of nha) { const k = Math.floor(p[0] / 60) * 65536 + Math.floor(p[1] / 60); (GN.get(k) || GN.set(k, []).get(k)).push(p); }
  const isl = [], dao = [];
  for (const t of treeEx(gopChac(ROAD, MED, TR), null, C.ClipType.ctUnion)) for (const lo of t.holes) { // tính cả máng hầm hở, không thì lòng hầm bị coi là đảo và có tường bịt miệng
    const o = C.Clipper.CleanPolygon(lo, .03 * S).map(fromC), ar = o.length < 3 ? 0 : Math.abs(areaOf(o)); if (ar < 5 || ar > 9000) continue;
    const bb = [1e9, 1e9, -1e9, -1e9]; for (const q of o) { bb[0] = Math.min(bb[0], q[0]); bb[1] = Math.min(bb[1], q[1]); bb[2] = Math.max(bb[2], q[0]); bb[3] = Math.max(bb[3], q[1]); }
    let co = false; for (let i = Math.floor(bb[0] / 60); i <= Math.floor(bb[2] / 60) && !co; i++) for (let j = Math.floor(bb[1] / 60); j <= Math.floor(bb[3] / 60) && !co; j++) co = (GN.get(i * 65536 + j) || []).some(p => C.Clipper.PointInPolygon(toC(p), lo) !== 0); if (co) continue;
    let m = 9, n = 0, vx = 0; for (let i = 0; i < o.length; i++) for (const t of [0, .5]) { const a = o[i], b = o[(i + 1) % o.length], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; let bd = 1.2, be = null; G.gan(x, z, 16, (c, d, e) => { const h = Math.abs(chieu(x, z, c, d)[0] - e.w.w / 2); if (h < bd) { bd = h; be = e; } }); if (be) { m = Math.min(m, be.w.cls); n++; if (be.w.vx) vx++; } }
    if (n && ((m >= 3 && ar < 3500) || vx / n > .6)) { const c = lo.slice(); if (!C.Clipper.Orientation(c)) c.reverse(); dao.push(c); isl.push(o); }
  }
  if (dao.length) MED = gopChac(MED, union(dao));
  const mocP = buf(E.filter(e => e.w.moc), e => e.w.w / 2 + .3), SIDE = inter(truChac(SW, ROAD, MED, TR, mocP), V), gon = p => C.JS.Lighten(C.Clipper.CleanPolygons(p, .03 * S), .03 * S), ra = p => treeEx(inter(gon(p), hopC(T)), null, C.ClipType.ctUnion).filter(q => Math.abs(C.JS.AreaOfPolygon(q.outer, S)) > .3).map(q => [q.outer, ...q.holes].map(r => r.map(fromC)));
  const kq = { r: ra(ROAD), s: ra(SIDE), m: ra(MED), t: ra(TR), isl: isl.filter(o => { const c = o.reduce((s, q) => [s[0] + q[0] / o.length, s[1] + q[1] / o.length], [0, 0]); return c[0] >= T[0] && c[0] < T[2] && c[1] >= T[1] && c[1] < T[3]; }) };
  return kq;
}

// ====================================================================================================
// Đèn tín hiệu, khoảng lùi vạch dừng, vạch qua đường, trạm buýt, cầu bộ hành
// ====================================================================================================
function phuKien(E, nodes, { OSM, signals, crossings, nodePos, SUA }) {
  const live = n => [...new Set(n.e)], noiLien = new Set(E.flatMap(e => [e.a, e.b]));
  const isJ = n => live(n).filter(e => e.w.cls >= 1 && !e.t).length >= 3;
  const dirAt = (e, end) => { const p = e.pts, n = p.length; let i = end ? n - 1 : 0, k = end ? -1 : 1, j = i + k; while (j > 0 && j < n - 1 && hyp(p[j][0] - p[i][0], p[j][1] - p[i][1]) < 8) j += k; const l = hyp(p[i][0] - p[j][0], p[i][1] - p[j][1]) || 1; return [(p[i][0] - p[j][0]) / l, (p[i][1] - p[j][1]) / l]; };
  const cut = (e, end) => { const n = end ? e.b : e.a, d = dirAt(e, end), L = live(n); let m = 0, k = 0; for (const o of L) { if (o === e || !!o.t !== !!e.t) continue; for (const oe of [0, 1]) if ((oe ? o.b : o.a) === n) { const q = dirAt(o, oe), s = Math.abs(d[0] * q[1] - d[1] * q[0]); if (s > .42) { k++; if (o.w.cls >= 1) m = Math.max(m, Math.min(16, (o.w.w / 2 + 1.2) / Math.max(.5, s) + (o.w.cls >= 2 ? 1 : 0))); } } } return L.length < 2 ? 0 : k ? Math.max(m, 1) : 0; };
  // đèn: gom nút cách nhau dưới 42 m, hoặc nối nhau dưới 85 m đường (hai nửa của nút giao đường đôi: mỗi nút giao trong game có lệch pha riêng nên không được tách);
  // cụm không rộng quá 125 m; vòng xoay lớn theo SUA.nutLon [x, z, bán kính]
  const sigN = [...signals].map(id => nodes.get(id)).filter(n => n && noiLien.has(n) && n.e.length), J = [], lon = n => (SUA.nutLon || []).findIndex(q => hyp(n.p[0] - q[0], n.p[1] - q[1]) < q[2]);
  for (const n of sigN) n.big = lon(n);
  for (const n of sigN) { const hop = J.filter(j => j.some(m => hyp(m.p[0] - n.p[0], m.p[1] - n.p[1]) < 42 || (n.big >= 0 && m.big === n.big))); if (!hop.length) J.push([n]); else { hop[0].push(n); for (const h of hop.slice(1)) { hop[0].push(...h); J.splice(J.indexOf(h), 1); } } }
  {
    const gan = n => { const d = new Map([[n, 0]]), q = [n]; while (q.length) { const v = q.shift(); for (const e of live(v)) { if (e.w.cls < 1 || e.t) continue; const o = e.a === v ? e.b : e.a, k = d.get(v) + e.len; if (k < 85 && k < (d.get(o) ?? 1e9)) { d.set(o, k); q.push(o); } } } return d; };
    const S = new Set(sigN), cap = []; for (const n of sigN) for (const [o, d] of gan(n)) if (o !== n && S.has(o)) cap.push([d, n, o]);
    for (const [, a, b] of cap.sort((p, q) => p[0] - q[0])) { const A = J.find(j => j.includes(a)), B = J.find(j => j.includes(b)); if (A === B || A.some(p => B.some(q => hyp(p.p[0] - q.p[0], p.p[1] - q.p[1]) > 125))) continue; A.push(...B); J.splice(J.indexOf(B), 1); }
  }
  const sigs = [];
  for (const ns of J) {
    const ap = [];
    for (const n of ns) for (const e of live(n)) {
      if (e.w.cls < 1 || e.t) continue;
      for (const end of [0, 1]) {
        if ((end ? e.b : e.a) !== n || (e.w.ow && end === 0)) continue;
        if (!isJ(n) && !e.w.ow) { const o = live(n).find(q => q !== e); if (!o) continue; const x = o.a === n ? o.b : o.a; if (!isJ(x) || o.len > 60 || (e.len < o.len && isJ(end ? e.a : e.b))) continue; }
        ap.push({ e, end, d: dirAt(e, end) });
      }
    }
    if (!ap.length) continue;
    const big = ap.slice().sort((a, b) => b.e.w.cls * 10 + b.e.w.lanes - a.e.w.cls * 10 - a.e.w.lanes)[0].d;
    for (const a of ap) a.ph = Math.abs(a.d[0] * big[0] + a.d[1] * big[1]) > .72 ? 0 : 1;
    sigs.push({ c: ns.reduce((s, n) => [s[0] + n.p[0] / ns.length, s[1] + n.p[1] / ns.length], [0, 0]), ap, n: ns.length });
  }
  console.log('  đèn: nút OSM', sigN.length, '-> nút giao', sigs.length, ', một pha', sigs.filter(s => !s.ap.some(a => a.ph)).length);
  fs.writeFileSync(path.join(path.dirname(RA), 'den.txt'), sigs.map(s => `${s.c.map(v => v | 0)} ${s.n} nút, ${s.ap.length} hướng, pha ${[0, 1].map(k => s.ap.filter(a => a.ph === k).length).join('/')}: ${[...new Set(s.ap.map(a => a.e.w.ten || a.e.w.hw))].join(' / ')}`).join('\n'));

  // vạch qua đường: nút crossing và chỗ footway=crossing cắt đường
  const L = new LuoiDoan(24); for (const e of E) if (e.w.cls >= 1 && !e.t) for (let i = 1; i < e.pts.length; i++) L.them(e.pts[i - 1], e.pts[i], e);
  const cross = [], them = (x, z, min) => { let b = null, bd = 3; L.gan(x, z, 3, (c, d, e) => { if (e.w.cls < min) return; const h = chieu(x, z, c, d); if (h[0] < bd) { bd = h[0]; const l = hyp(d[0] - c[0], d[1] - c[1]) || 1; b = [h[1], h[2], (d[0] - c[0]) / l, (d[1] - c[1]) / l, e.w.w]; } }); if (b && !cross.some(q => hyp(q[0] - b[0], q[1] - b[1]) < 5)) cross.push(b); };
  for (const q of SUA.vach || []) them(q[0], q[1], 1);
  for (const id of crossings) { const p = nodePos.get(id); if (chu(...p) === 2) them(p[0], p[1], 2); }
  const bo = OSM.filter(e => e.type === 'way' && /^(footway|path|steps|pedestrian|cycleway)$/.test(e.tags?.highway || '') && e.geometry && !e.geometry.some(q => !q)).map(e => ({ t: e.tags, id: e.id, nodes: e.nodes, p: e.geometry.map(q => P(q.lon, q.lat)) }));
  const catDoan = (a, b, c, d) => { const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], D = rx * sz - rz * sx; if (Math.abs(D) < 1e-9) return null; const wx = c[0] - a[0], wz = c[1] - a[1], t = (wx * sz - wz * sx) / D, u = (wx * rz - wz * rx) / D; return t < 0 || t > 1 || u < 0 || u > 1 ? null : [a[0] + rx * t, a[1] + rz * t]; };
  for (const w of bo) if (w.t.footway === 'crossing' || w.t.path === 'crossing' || w.t.cycleway === 'crossing') for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; if (chu(...a) !== 2) continue; const hit = []; L.gan((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hyp(b[0] - a[0], b[1] - a[1]) / 2 + 1, (c, d, e) => { if (e.w.cls >= 2) { const q = catDoan(a, b, c, d); if (q) hit.push(q); } }); for (const q of hit) them(q[0], q[1], 2); }
  const bus = OSM.filter(e => e.type === 'node' && e.tags?.highway === 'bus_stop').map(e => [...P(e.lon, e.lat), (e.tags.name || '').trim()]).filter(b => chu(b[0], b[1]) === 2).map(b => [r2(b[0]), r2(b[1]), b[2]]);

  // cầu bộ hành và bậc thang: h theo cái nằm dưới (đường, cầu, hay nước)
  const LA = new LuoiDoan(24); for (const e of E) if (e.w.cls >= 1) for (let i = 1; i < e.pts.length; i++) LA.them(e.pts[i - 1], e.pts[i], [e, i]);
  const fb = [], NH = new Map(), trongV = p => p.every(q => chu(...q) === 2); let le = 0; const boFb = new Set(SUA.boFb || []);
  const nang = (x, z) => { let h = null, bd = 5; LA.gan(x, z, 5, (c, d, [e, i]) => { if (!e.t || e.t > 3) return; const q = chieu(x, z, c, d); if (q[0] < Math.min(bd, e.w.w / 2 + 2)) { bd = q[0]; h = e.h[i - 1] + (e.h[i] - e.h[i - 1]) * q[3]; } }); return h; };
  for (const w of bo) {
    if (!w.t.bridge || w.t.bridge === 'no' || !trongV(w.p) || boFb.has(w.id) || w.t.highway === 'steps' || w.t.footway === 'crossing') continue;
    { // chạy dọc sát mép cầu đường bộ: chính là lề cầu, không dựng riêng
      let n = 0, k = 0; for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], l = hyp(b[0] - a[0], b[1] - a[1]); for (let t = 2; t < l; t += 4) { n++; const x = a[0] + (b[0] - a[0]) * t / l, z = a[1] + (b[1] - a[1]) * t / l; let co = false; LA.gan(x, z, 14, (c, d, [e]) => { if (co || !e.t || e.t > 3) return; const q = chieu(x, z, c, d), m = hyp(d[0] - c[0], d[1] - c[1]) || 1; if (q[0] < e.w.w / 2 + 5 && Math.abs((d[0] - c[0]) * (b[0] - a[0]) + (d[1] - c[1]) * (b[1] - a[1])) / m / l > .85) co = true; }); if (co) k++; } }
      if (n && k / n > .45) { le++; for (const q of [0, -1]) { const h = nang(...w.p.at(q)); if (h) NH.set(w.nodes.at(q), h); } continue; }
    }
    let duoi = -1, tren = false; for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i]; LA.gan((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hyp(b[0] - a[0], b[1] - a[1]) / 2 + 1, (c, d, [e, j]) => { const q = catDoan(a, b, c, d); if (q && e.w.cls >= 2) { const h = e.t && e.t < 4 ? Math.max(e.h[j - 1], e.h[j]) : 0; if (h < 9) duoi = Math.max(duoi, h); else tren = true; } }); }
    void tren; const h = duoi >= 0 ? duoi + 5.6 : SUA.caoFb?.[w.id] ?? .55, b = +w.t.width || (duoi >= 0 ? 3 : 2.4); fb.push({ h0: h, h1: h, w: b, k: duoi >= 0 ? 1 : 0, p: w.p, id: w.id }); for (const n of [w.nodes[0], w.nodes.at(-1)]) NH.set(n, Math.max(NH.get(n) || 0, h));
  }
  for (const w of bo) {
    if (w.t.highway !== 'steps' || !trongV(w.p) || boFb.has(w.id)) continue;
    const a = NH.get(w.nodes[0]) ?? nang(...w.p[0]), b = NH.get(w.nodes.at(-1)) ?? nang(...w.p.at(-1));
    if (!a && !b) fb.push({ h0: 0, h1: 0, w: +w.t.width || 2.4, k: 2, p: w.p, id: w.id }); else fb.push({ h0: a || 0, h1: b || 0, w: +w.t.width || 2.2, k: 3, p: w.p, id: w.id });
  }
  console.log('  cầu bộ hành', fb.length, ', bỏ', le, 'lối đi là lề cầu đường bộ');
  const boV = SUA.boVach || [], giuV = cross.filter(q => !boV.some(b => hyp(q[0] - b[0], q[1] - b[1]) < b[2])); if (boV.length) console.log('  bỏ', cross.length - giuV.length, 'vạch qua đường theo boVach');
  return { cut, sigs, cross: giuV.map(q => [r2(q[0]), r2(q[1]), Math.round(q[2] * 1000), Math.round(q[3] * 1000), r2(q[4])]), bus, fb: fb.map(f => [r2(f.h0), r2(f.h1), r2(f.w), f.k, ring(f.p)]) };
}

if (!isMainThread && workerData?.matO) { const { viec, thu, dem, nha, cong } = workerData.matO; for (let k; (k = Atomics.add(dem, 0, 1)) < viec.length && !dem[2];) { const i = thu[k]; try { cong.postMessage({ i, q: matO(...viec[i], nha) }); } catch (e) { cong.postMessage({ i, loi: e.message }); Atomics.store(dem, 2, 1); } Atomics.add(dem, 1, 1); Atomics.notify(dem, 1); } }
else if (isMainThread && process.argv[1] === TAY) dung();
