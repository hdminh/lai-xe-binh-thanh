// Nền quận 2: nước, đất, cỏ, bụi và đầm, công trường, bãi nhựa, bờ nước, cây, mảng cây, rào, sân thể thao, tên khu, màu nước.
//
//   node tools/q2/nen.mjs [--day]     -> tools/.tam/q2/nen.json (khoảng nửa phút, chia khối cho nhiều luồng); --day in bảng từng loại
//   import { docNen, LOAI } from './nen.mjs';   docNen() đọc lại kết quả, không dựng
//
// Cần: data/q2 (dữ liệu thô bản gọn, tho.mjs), tools/.tam/q2/duong.json (duong.mjs), khu.mjs, sua-nen.json, moc-*.json,
//      và hai bảng trong mã game: CUM (moc/thap-bang.js, chân tháp), docHam (moc/cau.js, mép hố hai miệng hầm).
// Q2_TAM=<thư mục> đổi nơi đọc duong.json và nơi ghi nen.json (như duong.mjs).
//
// Kết quả (nén vòng như ground.json cũ, cm):
//   { v:1,
//     k:{ "i_j":{ i, j, t:[{i,j,r,s,m,g,a,l,w,u,c}], tr, veg, bar, bo } },   // đúng trường của k/<i>_<j>.json, thiếu s, b, vt
//     pit:[[môn, vòng]...], khu:[{ten,kieu,p}], nuoc:[[x,z,r,'#mau']...],     // cho toan.json
//     ho:[[vòng ngoài, lỗ...]...] }                                          // phần khoét thêm ngoài máng hầm của duong.json (hố hai miệng hầm, khe giữa các khúc máng): nối vào toan.tr
//
// Các lớp trong một ô 160 m:
//   l + u + c + w + máng hầm hở + hố (ho) = trọn ô (phần trong vùng chơi). l là đất NẰM DƯỚI đường, vỉa hè, dải, cỏ, bãi nhựa như ground.json cũ,
//   nên không bao giờ hở; r, s, m, g, a, u, c, w không chồng nhau.
//
// Khoá của moc-*.json đọc ở đây (docMoc): xoa (coi như nhà; bỏ mảng cây, cây phố, rào trong vòng), khongCay, khoet (vòng khoét nền: miệng cầu thang ga ngầm), hamHo, nen (mặt đi được trên nước), bo.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import ClipperLib from 'clipper-lib';
import { khuTai, PHAN, PHAN_THD, KHU, NUOC } from './khu.mjs';
import { laThuDuc } from './kieu-duong.mjs';

const TAY = fileURLToPath(import.meta.url), GOC = path.resolve(path.dirname(TAY), '../..');
export const RA_NEN = path.join(process.env.Q2_TAM || path.join(GOC, 'tools/.tam/q2'), 'nen.json');
export const docNen = (f = RA_NEN) => JSON.parse(fs.readFileSync(f, 'utf8'));

// ---------- loại nền: lớp xuất, và cây rải [loại cây, mật độ / 100 m2] ----------
// Loại cây: 0 tán tròn, 1 cao thẳng, 2 tán rộng, 3 cau cọ, 4 dừa, 5 dừa nước, 6 bụi, 7 cỏ lau, 8 cây vườn, 9 hoa giấy.
// ven: mật độ dừa nước trong 30 m sát đường, 12 m sát nước (nhìn gần); sâu bên trong thưa hơn cho nhẹ máy.
export const LOAI = {
  dat: { lop: 'l' },                                                   // đất trần, sân xi măng
  san: { lop: 'l', cay: [[0, .22], [1, .1]] },                         // sân trường, nhà thờ, chùa
  a: { lop: 'a' },                                                     // bãi nhựa, sân cảng
  ct: { lop: 'c', cay: [[7, .5]] },                                    // công trường, đất san nền
  co: { lop: 'g', cay: [[0, .06]] },                                   // cỏ cắt
  cv: { lop: 'g', cay: [[0, .5], [1, .18], [3, .14], [6, .5], [9, .05]] }, // công viên, sân vườn chung cư
  cvr: { lop: 'g', cay: [[2, .36], [1, .9], [0, .35], [6, .32], [9, .03]] },  // công viên cổ thụ, tán phủ gần kín
  cvt: { lop: 'g', cay: [[0, .22], [1, .14], [2, .05]] },               // sân trường đại học, công viên lớn ở Thủ Đức: cỏ cắt, cây bóng mát thưa; vẽ dưới cùng nên cỏ, rừng, bãi xe OSM trong khuôn viên đè lên
  cvn: { lop: 'g', cay: [[0, .5], [1, .3], [2, .12], [6, .08]] },         // khuôn viên cây tán dày
  sanxm: { lop: 'a', cay: [[0, .3], [1, .16], [2, .04]] },                       // sân trường tráng xi măng, nhựa
  cvd: { lop: 'g', cay: [[1, 2.3], [0, .12]] },                         // rừng dầu, sao thẳng hàng trong phố (công viên 30/4)
  vuon: { lop: 'g', cay: [[8, 1.1], [0, .42], [3, .3], [6, .6], [9, .1]] }, // vườn biệt thự
  lo: { lop: 'g', cay: [[7, 2.4], [6, .55], [8, .25]] },                   // lô trống trong khu dân cư
  dong: { lop: 'g', cay: [[7, 4.5], [6, .3], [0, .03]] },              // bãi cỏ hoang
  tt: { lop: 'g' },                                                    // sân thể thao
  bui: { lop: 'u', cay: [[6, 2.4], [7, 5], [0, .32], [4, .05]] },      // bụi rậm
  lau: { lop: 'u', cay: [[7, 15], [6, .3]] },                          // đồng lau, trũng
  rung: { lop: 'u', cay: [[5, 3.2], [6, 1.6], [7, 1.5], [0, .55], [2, .1]], ven: 6 }, // rừng tạp ngập nước
  dua: { lop: 'u', cay: [[5, 3.8], [6, .5], [0, .1]], ven: 7.5 },      // đầm dừa nước
};
const THU_TU = ['ct', 'dua', 'rung', 'lau', 'bui', 'a', 'tt', 'cvd', 'cvr', 'cv', 'co', 'dong', 'vuon', 'lo', 'cvn', 'cvt', 'sanxm', 'san']; // cái trước cắt cái sau

const O = 160, K = 480, S = 1000, LE = 40, LR = 12, PR = .5, NR = (K + 2 * LR) / PR; // lề tính, lề raster, cỡ điểm raster
const hyp = Math.hypot, r2 = v => Math.round(v * 100);

// ---------- clipper ----------
const C = ClipperLib, NZ = C.PolyFillType.pftNonZero, HOP = C.ClipType.ctUnion, TRU = C.ClipType.ctDifference, GIAO = C.ClipType.ctIntersection;
const toC = p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }), fromC = p => [p.X / S, p.Y / S];
const bool = (op, a, b) => { if (!a.length) return op === HOP && b?.length ? bool(HOP, b) : []; const c = new C.Clipper(), o = new C.Paths(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b?.length) c.AddPaths(b, C.PolyType.ptClip, true); else if (op === GIAO) return []; c.Execute(op, o, NZ, NZ); return o; };
const hop = (...a) => bool(HOP, a.flat()), tru = (a, b) => b.length ? bool(TRU, a, b) : a, giao = (a, b) => bool(GIAO, a, b);
const no = (a, r, nhon) => { if (!a.length) return []; const co = new C.ClipperOffset(2, .06 * S), o = new C.Paths(); co.AddPaths(a, nhon ? C.JoinType.jtMiter : C.JoinType.jtRound, C.EndType.etClosedPolygon); co.Execute(o, r * S); return o; };
const mo = (a, r, nhon) => no(no(a, -r, nhon), r, nhon);           // co rồi nở: rụng mảnh hẹp hơn 2r
const sach = (a, d) => hop(C.Clipper.CleanPolygons(a, d * S).filter(p => p.length > 2));
const dem = (ls, r) => { const co = new C.ClipperOffset(2, .06 * S), o = new C.Paths(); for (const l of ls) co.AddPath(l.map(toC), C.JoinType.jtRound, C.EndType.etOpenRound); co.Execute(o, r * S); return o; };
const chuan = (r, lo = false) => { const c = r.map(toC); if (C.Clipper.Orientation(c) === lo) c.reverse(); return c; };
const veC = ps => ps.flatMap(p => p.map((r, k) => chuan(r, k > 0)));
const hcn = (x0, z0, x1, z1) => [chuan([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])];
const dt = a => a.reduce((s, p) => s + C.Clipper.Area(p), 0) / S / S;
const daGiac = a => { const c = new C.Clipper(), t = new C.PolyTree(); c.AddPaths(a, C.PolyType.ptSubject, true); c.Execute(HOP, t, NZ, NZ); return C.JS.PolyTreeToExPolygons(t).map(e => [e.outer, ...e.holes].map(r => r.map(fromC))); };
const hash = (a, b = 0) => { let h = Math.imul((a * 73856093) ^ (b * 19349663), 0x5bd1e995); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
const trongV = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

// vòng -> số nguyên cm, bỏ điểm trùng và điểm thẳng hàng tuyệt đối; vòng quá bé trả null
function nen(r) {
  let q = r.map(p => [r2(p[0]), r2(p[1])]).filter((p, i, a) => { const b = a[(i + a.length - 1) % a.length]; return p[0] !== b[0] || p[1] !== b[1]; });
  q = q.filter((p, i, a) => { const b = a[(i + a.length - 1) % a.length], c = a[(i + 1) % a.length]; return (p[0] - b[0]) * (c[1] - p[1]) !== (p[1] - b[1]) * (c[0] - p[0]); });
  // gai: viền đi ra rồi quay ngược gần đúng vết cũ (dưới 2 cm), sinh ra khi hai mép cắt gần trùng nhau, ví dụ máng hầm và hố miệng hầm. Diện tích gần bằng 0 nhưng game chia tam giác sai, thành dải cỏ treo lơ lửng dài mấy chục mét
  for (let i = 0; i < q.length && q.length > 2;) { const n = q.length, b = q[(i + n - 1) % n], p = q[i], c = q[(i + 1) % n], ux = b[0] - p[0], uz = b[1] - p[1], vx = c[0] - p[0], vz = c[1] - p[1]; if (ux * vx + uz * vz > 0 && Math.abs(ux * vz - uz * vx) < 2 * Math.max(hyp(ux, uz), hyp(vx, vz))) { q.splice(i, 1); i = Math.max(0, i - 2); } else i++; }
  return q.length > 2 ? q : null;
}
const hieu = q => { const o = []; let x = 0, z = 0; for (const p of q) { o.push(p[0] - x, p[1] - z); x = p[0]; z = p[1]; } return o; };
const nenTuyen = l => hieu(l.map(p => [r2(p[0]), r2(p[1])]).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]));
const dtCm = q => { let a = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) a += q[j][0] * q[i][1] - q[i][0] * q[j][1]; return Math.abs(a) / 2e4; };
const ket = a => daGiac(a).map(p => { const n = nen(p[0]); return n && [n, ...p.slice(1).map(nen).filter(Boolean)]; }).filter(Boolean);
const gonTuyen = (p, e) => { // Douglas-Peucker cho tuyến hở
  if (p.length < 3) return p; const g = new Uint8Array(p.length), st = [[0, p.length - 1]]; g[0] = g[p.length - 1] = 1;
  while (st.length) { const [a, b] = st.pop(), A = p[a], B = p[b], l = hyp(B[0] - A[0], B[1] - A[1]); let m = -1, d = e; for (let i = a + 1; i < b; i++) { const q = l < 1e-6 ? hyp(p[i][0] - A[0], p[i][1] - A[1]) : Math.abs((B[0] - A[0]) * (p[i][1] - A[1]) - (B[1] - A[1]) * (p[i][0] - A[0])) / l; if (q > d) { d = q; m = i; } } if (m > 0) { g[m] = 1; st.push([a, m], [m, b]); } }
  return p.filter((_, i) => g[i]);
};

// ---------- raster trong khối: 0 đất, 1 đường, 2 hè, 3 dải, 5 sông rạch, 15 ao hồ, 6 nhà, 9 ngoài, 10 hầm hở, 20.. loại nền; +128 dưới cầu ----------
const MA = Object.fromEntries(THU_TU.map((k, i) => [k, 20 + i])), TEN_MA = Object.fromEntries(THU_TU.map((k, i) => [20 + i, k]));
function to(R, x0, z0, ps, f) { // tô đa giác theo hàng, chẵn lẻ
  const H = Array.from({ length: NR }, () => []);
  for (const p of ps) for (let i = 0, k = p.length - 1; i < p.length; k = i++) {
    let ax = (p[k].X / S - x0) / PR, az = (p[k].Y / S - z0) / PR, bx = (p[i].X / S - x0) / PR, bz = (p[i].Y / S - z0) / PR;
    if (az === bz) continue; if (az > bz) [ax, az, bx, bz] = [bx, bz, ax, az];
    for (let q = Math.max(0, Math.ceil(az - .5)); q < NR && q + .5 < bz; q++) H[q].push(ax + (bx - ax) * (q + .5 - az) / (bz - az));
  }
  H.forEach((h, q) => { h.sort((a, b) => a - b); for (let i = 0; i + 1 < h.length; i += 2) for (let x = Math.max(0, Math.ceil(h[i] - .5)); x < NR && x + .5 < h[i + 1]; x++) R[q * NR + x] = f(R[q * NR + x]); });
}

// ====================================================================================================
// Mốc dựng tay: chỗ nền phải nhường
// ====================================================================================================
const CAY_KHOI = /^(truong-quoc-te-|chua-vinh-duc|chua-thien-ton-1)/;  // mốc có sân mà không tự trồng cây: giữ cây của khối, chỉ chừa chân nhà
const HANH_LANG = /^(dien|cau|metro)-/;                                  // vòng xoa là hành lang (dây điện, cầu, cầu cạn): bên dưới vẫn có cây, rào thật
const TREN_NAM = new Set([0, 1, 2, 3, 4]);                               // cây cao quá 7 m, không trồng dưới cầu cạn metro
const doiPhang = p => p.reduce((o, v, i) => { if (i & 1) o.at(-1).push(v); else o.push([v]); return o; }, []);

// mép hố miệng hầm: chạy đúng hàm docHam của mốc trên đường hiện tại, nên đất luôn khít chân tường dù đường đổi. Không nạp được thì dùng vòng hamHo ghi sẵn.
async function hoHam(MOC, DU) {
  const ds = MOC.filter(m => m.hamHo); if (!ds.length) return [];
  try {
    const gia = 'const gia = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : gia, apply: (_, t, a) => a[0] ?? gia });\n';
    const ma = fs.readFileSync(path.join(GOC, 'game/js/q2/moc/cau.js'), 'utf8').replace(/^import \* as THREE from .*$/m, () => `import * as THREE from ${JSON.stringify(import.meta.resolve('three'))};`).replace(/^import \{([^}]*)\} from .*$/gm, (_, n) => n.split(',').map(v => `const ${v.trim()} = gia;`).join(' '));
    const { HAM, docHam } = await import('data:text/javascript;base64,' + Buffer.from(gia + ma + '\nexport { docHam };').toString('base64'));
    const ten = [...Object.assign({}, ...JSON.parse(fs.readFileSync(path.join(GOC, 'game/data/meta.json'), 'utf8'))).names, ...DU.names], W = { roads: DU.roads.filter(r => r.t).map(r => ({ p: r.p, h: r.h, w: r.w, elev: r.t, name: ten[r.n] })) };
    return ds.map(m => {
      const H = Object.values(HAM).find(h => h.id === m.id), D = docHam(W, H), n = Math.ceil(D.dai / 4), T = [], P = []; if (!D.ho || !(D.dai > 20)) throw Error('docHam không thấy dốc ' + m.id);
      const rong = (sd, a) => sd > 0 && H.id === 'ham-thu-thiem' ? H.bo[1] + (1.15 - H.bo[1]) * Math.min(1, Math.max(0, (a - 90) / 30)) : H.bo[sd > 0 ? 1 : 0]; // như rongB trong docHo của cau.js
      for (let i = 0; i <= n; i++) { const a = .15 + (D.dai - .15) * i / n, e = D.mep(a), V = o => [H.goc[0] + H.ra[0] * a - H.ra[1] * o, H.goc[1] + H.ra[1] * a + H.ra[0] * o]; T.push(V(e[0] - .34 - rong(-1, a) - .12)); P.push(V(e[3] + .34 + rong(1, a) + .12)); } // +0,12: giữa bề dày tường đỉnh dốc
      return [...gonTuyen(T, .04), ...gonTuyen(P, .04).reverse()];
    });
  } catch (e) { console.log('  CHÚ Ý: không tính được mép hố hầm từ moc/cau.js, dùng hamHo ghi sẵn:', e.message); return ds.map(m => m.hamHo); }
}

// -> { nha: vòng coi như nhà, cam: không trồng cây nào, thap: chỉ không trồng cây cao, rao: không dựng rào, nen: mặt đi được trên nước, bo: ép loại bờ, ho: hố miệng hầm } (đường clipper; bo như sua-nen.json)
async function docMoc(o0, SUA, DU, nhaOv) {
  const doc = f => JSON.parse(fs.readFileSync(path.join(o0, f), 'utf8')), F = fs.readdirSync(o0).filter(f => /^moc-.*\.json$/.test(f)).sort(), MOC = F.flatMap(doc), thap = new Set(F.includes('moc-thap.json') ? doc('moc-thap.json').map(m => m.id) : []), Q = { MOC, nha: [], cam: [], thap: [], rao: [], nen: [], bo: [], ho: (await hoHam(MOC, DU)).map(p => chuan(p)) };
  const { CUM } = await import('../../game/js/q2/moc/thap-bang.js'), chan = CUM.flatMap(c => [...c.thap || [], ...c.de || [], ...c.xay || []].map(t => chuan(doiPhang(t.p))));
  for (const m of MOC) {
    const V = (m.xoa || []).filter(r => Array.isArray(r) && r.length > 2).map(r => chuan(r)); Q.nha.push(...V); if (!HANH_LANG.test(m.id)) Q.rao.push(...V);
    if (CAY_KHOI.test(m.id)) { for (const r of nhaOv) { const c = r.reduce((s, p) => ({ X: s.X + p.X / r.length, Y: s.Y + p.Y / r.length }), { X: 0, Y: 0 }); if (V.some(v => C.Clipper.PointInPolygon(new C.IntPoint(c.X, c.Y), v) !== 0)) Q.cam.push(...no([r], 1.6, true)); } } else if (!HANH_LANG.test(m.id) && !thap.has(m.id)) Q.cam.push(...V); // tháp: sân vườn quanh chân vẫn trông vào cây của khối, chỉ chừa chân tháp (chan)
    for (const p of m.khongCay || []) Q.cam.push(chuan(p)); for (const p of m.khoet || []) Q.ho.push(chuan(p)); /* miệng cầu thang xuống ga ngầm */ if (m.nen) Q.nen.push(...no(hop(m.nen.map(p => chuan(p))), -.35, true)); /* lùi vào trong thân phao để vách bờ của mặt nước không trùng vách phao */ Q.bo.push(...m.bo || []);
  }
  Q.rao.push(...chan); Q.cam.push(...no(chan, 1.4, true)); for (const q of SUA.khongCay) Q.cam.push(...q.rong ? dem([q.p], q.rong / 2) : [chuan(q.p)]);
  const ray = Object.assign({}, ...JSON.parse(fs.readFileSync(path.join(GOC, 'game/data/meta.json'), 'utf8'))).metro.map(a => { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 100, z / 100]); } return o; }).filter(l => l.length > 50);
  Q.thap = dem(ray, 6.2); return Q;
}

// ====================================================================================================
// Một khối 480 m (chạy trong luồng phụ)
// ====================================================================================================
const TU_DONG = { // chỗ hở giữa nhà: [bán kính mở, diện tích ít nhất, loại nền]
  B: [3, 70, 'vuon'], Q: [3, 70, 'san'], C: [7, 420, 'lo'], D: [3.2, 90, 'lo'], E: [2.2, 40, 'cv'], F: [1.8, 40, 'cv'],
};
const NEN_KHU = { A: 'vuon', G: 'bui', H: 'a' };                    // cả khu một nền, nhà đè lên trên
const conHo = (x, z, g) => g > 0 && (x % g === 0 || z % g === 0);

function tinhKhoi(D) {
  const { i, j } = D, X0 = i * K, Z0 = j * K;
  if (D.ho.length) { D.r = tru(D.r, D.ho); D.t = hop(D.t, D.ho); }
  D.s = tru(D.s, hop(D.r, D.cang, D.t));                          // duong.json còn vài mảnh chồng nhau cỡ m2: lòng đường thắng; bãi cảng không có vỉa hè
  if (D.chan.length) { D.r = tru(D.r, D.chan); D.m = tru(D.m, D.chan); }
  D.m = tru(D.m, hop(D.r, D.s, no(D.t, .15), D.doc, D.boDai));             // dải phân cách là tấm cao 28 cm có va chạm: không được phủ lên máng hầm hay chắn ngang chân dốc cầu
  const cung = hop(D.r, D.s, D.m, D.t);
  // nước: chừa đường mặt đất (kể cả vỉa hè, dải), bỏ mảnh hẹp, rồi mới cắt theo ranh vùng để mép vùng không bị bo tròn
  let w = mo(tru(hop(D.wS, D.wA), no(cung, .5)), 1.1);
  w = giao(tru(tru(sach(w, .08), cung), D.nen), D.vung).filter(p => Math.abs(C.Clipper.Area(p)) / S / S > 12);
  let chan = hop(cung, w); const L = {};
  const son = (k, p) => { if (!p.length) return; for (const q in L) if (q !== k && L[q].length) L[q] = tru(L[q], p); L[k] = hop(L[k] || [], p); };
  // 1. nền tự động theo kiểu khu
  let tho = null; const theoR = {};
  for (const k in D.khu) {
    if (NEN_KHU[k]) { son(NEN_KHU[k], D.khu[k]); continue; }
    const [r, a, loai] = TU_DONG[k];
    tho ??= tru(tru(D.vung, no(cung, .35)), hop(w, no(D.nha, 1, true)));
    son(loai, giao(theoR[r] ??= sach(mo(tho, r, true), .3).filter(p => Math.abs(C.Clipper.Area(p)) / S / S > a), D.khu[k]));
  }
  // 2. sửa tay lớp dưới, OSM, sửa tay lớp trên: vẽ đè theo thứ tự
  for (const [k, p] of D.son) son(k, hop(p));
  if (D.nen.length) son('a', D.nen);                              // phao, cầu dẫn của mốc: mặt đi được thay cho mặt nước
  if (L.r?.length) { D.r = hop(D.r, tru(giao(sach(mo(L.r, .35, true), .06), D.vung), chan)); chan = hop(chan, D.r); delete L.r; }
  if (L.rr?.length) { const p = tru(giao(hop(L.rr), D.vung), hop(D.t, w)); D.s = tru(D.s, p); D.m = tru(D.m, p); D.r = hop(D.r, p); chan = hop(D.r, D.s, D.m, D.t, w); delete L.rr; } // nhựa phẳng liền một mặt: bỏ cả vỉa hè, đảo, dải phân cách nằm trong vòng
  if (L.s?.length) { const p = tru(giao(sach(mo(L.s, .35, true), .06), D.vung), hop(D.r, D.t, w)); D.m = tru(D.m, p); D.s = hop(D.s, p); chan = hop(chan, D.s); delete L.s; } // quảng trường, phố đi bộ: nền lát ngang vỉa hè, thay cả dải phân cách nằm trong đó
  // nhựa giữa các làn (nút giao đang thi công): nhập vào lòng đường cho cùng một mặt
  // 3. chốt: bỏ mảnh vụn, cắt theo đường, nước và lớp đứng trước
  let xong = chan; const F = {};
  for (const k of THU_TU) {
    if (!L[k]?.length) continue;
    const p = tru(giao(sach(mo(L[k], .35, true), .06), D.vung), xong).filter(q => Math.abs(C.Clipper.Area(q)) / S / S > .5);
    if (p.length) { F[k] = hop(p); xong = hop(xong, F[k]); }
  }
  const gop = lop => THU_TU.filter(k => LOAI[k].lop === lop && F[k]).flatMap(k => F[k]);
  const g = hop(gop('g')), u = hop(gop('u')), c = hop(gop('c')), a = hop(gop('a')), l = tru(D.vung, hop(w, D.t, u, c)), lop = { r: D.r, s: D.s, m: D.m, g, a, l, w, u, c };

  // 4. cắt ô 160 m, kiểm diện tích
  const t = [], kiem = [];
  for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) {
    const ti = i * 3 + p, tj = j * 3 + q, o = hcn(ti * O, tj * O, ti * O + O, tj * O + O), vo = giao(D.vung, o), S0 = dt(vo);
    if (S0 < .5) continue;
    const T = { i: ti, j: tj }, A = {}, phu = [];
    for (const k in lop) { const v = giao(giao(lop[k], o), vo), n = ket(v); T[k] = n.map(d => d.map(hieu)); A[k] = n.reduce((s, d) => s + dtCm(d[0]) - d.slice(1).reduce((y, h) => y + dtCm(h), 0), 0); if (k !== 'l') phu.push(...n.flatMap(d => d.map((h, z) => chuan(h.map(e => [e[0] / 100, e[1] / 100]), z > 0)))); }
    A.tr = dt(giao(giao(D.t, o), vo)); t.push(T);
    const rieng = A.r + A.s + A.m + A.g + A.a + A.u + A.c + A.w;
    kiem.push([ti, tj, S0, A.l + A.u + A.c + A.w + A.tr, rieng - dt(hop(phu)), A]);
  }

  // 5. raster 0,5 m cho cây, rào, bờ
  const x0 = X0 - LR, z0 = Z0 - LR, R = new Uint8Array(NR * NR).fill(9);
  to(R, x0, z0, D.vung, () => 0);
  for (const k of THU_TU) if (F[k]) to(R, x0, z0, F[k], v => v === 9 ? 9 : MA[k]);
  to(R, x0, z0, w, () => 5); to(R, x0, z0, giao(w, D.wA), () => 15); to(R, x0, z0, hop(D.nha), v => v === 9 ? 9 : 6);
  to(R, x0, z0, D.r, () => 1); to(R, x0, z0, D.s, () => 2); to(R, x0, z0, D.m, () => 3); to(R, x0, z0, D.t, () => 10); to(R, x0, z0, hop(D.cau), v => v | 128);
  const ma = (x, z) => { const p = Math.floor((x - x0) / PR), q = Math.floor((z - z0) / PR); return p < 0 || q < 0 || p >= NR || q >= NR ? 9 : R[q * NR + p] & 127; };

  // 6. mảng cây
  const O1 = hcn(X0, Z0, X0 + K, Z0 + K), veg = [];
  const rai = (loai, md, p) => { for (const d of daGiac(sach(giao(p, O1), .5))) { if (Math.abs(C.Clipper.Area(d[0].map(toC))) / S / S < 14) continue; const n = nen(d[0]); if (n) veg.push([loai, md, [n, ...d.slice(1).map(nen).filter(h => h && dtCm(h) > 6)].map(hieu)]); } };
  const cam = D.cam.length ? hop(D.cam) : []; let ven = null;
  for (const k of THU_TU) {
    const q = LOAI[k]; if (!q.cay || !F[k]) continue; const P = mo(tru(F[k], cam), .8, true); if (!P.length) continue; const PT = D.thap.length ? mo(tru(P, D.thap), .8, true) : P;
    for (const [loai, md] of q.cay) if (loai === 5 && q.ven) { ven ??= hop(no(hop(D.r, D.s), 30), no(w, 12)); rai(5, q.ven, giao(P, ven)); rai(5, md, tru(P, ven)); } else rai(loai, md, TREN_NAM.has(loai) ? PT : P);
  }

  // 7. bờ nước theo từng đoạn
  const bo = [], nenV = D.nen.map(p => p.map(fromC)), vien = (a, b) => (a[0] === b[0] && (a[0] === X0 || a[0] === X0 + K)) || (a[1] === b[1] && (a[1] === Z0 || a[1] === Z0 + K));
  const loaiBo = (x, z, nx, nz) => { // n chỉ vào bờ
    const n = [1.1, 2.4, 4.2].map(d => ma(x + nx * d, z + nz * d)), nuoc = ma(x - nx * 1.1, z - nz * 1.1), ao = nuoc === 15 || (nuoc !== 5 && ma(x - nx * 2, z - nz * 2) === 15);
    if (n[0] === 9 || n[0] === 5 || n[0] === 15 || nenV.some(p => trongV(p, x + nx * .4, z + nz * .4))) return -1; // mép phao, cầu dẫn: mốc tự vẽ
    for (const q of D.bo) if (trongV(q.p, x, z)) return q.k;
    if (n.includes(2)) return ao ? 2 : 1; if (n.includes(1) || n.includes(6)) return 2;
    const k = TEN_MA[n.find(v => v >= 20)] || 'dat', kh = khuTai(x, z);
    if (k === 'dua' || k === 'rung') return ao ? 0 : 3;
    if (k === 'bui' || k === 'lau') return ao ? 0 : 3; if (k === 'dong') return !ao && (kh === 'G' || kh === 'H') ? 3 : 0;
    if (k === 'cv') return ao || kh === 'E' || kh === 'F' ? 2 : 1;
    if (k === 'a' || k === 'ct' || k === 'vuon' || k === 'tt') return ao && k === 'ct' ? 0 : 2;
    return 0;
  };
  for (const r0 of giao(w, O1)) {
    const r = r0.map(fromC), n = r.length, M = [], tr = C.Clipper.Orientation(r0) ? 1 : -1; // vòng ngoài thuận: đất ở bên phải theo chiều đi
    for (let q = 0; q < n; q++) {
      const a = r[q], b = r[(q + 1) % n], L0 = hyp(b[0] - a[0], b[1] - a[1]); if (L0 < 1e-6) continue;
      if (vien(a, b)) { M.push([a, b, -1, L0]); continue; }
      const N = Math.max(1, Math.round(L0 / 9)), ux = (b[0] - a[0]) / L0, uz = (b[1] - a[1]) / L0; let nx = uz, nz = -ux;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, la = v => v === 5 || v === 15; if (la(ma(mx + nx * 1, mz + nz * 1)) && !la(ma(mx - nx * 1, mz - nz * 1))) { nx = -nx; nz = -nz; }
      const at = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      for (let e = 0; e < N; e++) { const p = at(e / N), s = at((e + 1) / N); M.push([e ? p : a, e < N - 1 ? s : b, loaiBo((p[0] + s[0]) / 2, (p[1] + s[1]) / 2, nx, nz), L0 / N]); }
    }
    // gộp đoạn cùng loại, đoạn ngắn dưới 9 m theo loại đứng trước
    if (!M.length) continue; let bd = M.findIndex((v, q) => v[2] !== M[(q + M.length - 1) % M.length][2]); if (bd < 0) bd = 0; const Q = [...M.slice(bd), ...M.slice(0, bd)], nhom = [];
    for (const v of Q) { const e = nhom.at(-1); if (e && e.k === v[2]) { e.d.push(v); e.l += v[3]; } else nhom.push({ k: v[2], d: [v], l: v[3] }); }
    for (let q = 1; q < nhom.length; q++) if (nhom[q].k >= 0 && nhom[q].l < 9 && nhom[q - 1].k >= 0) nhom[q].k = nhom[q - 1].k;
    for (let q = 0; q < nhom.length; q++) { const e = nhom[q]; if (e.k < 0) continue; const p = [e.d[0][0]]; for (;;) { for (const v of nhom[q].d) p.push(v[1]); if (nhom[q + 1]?.k === e.k) q++; else break; } const n = nenTuyen(gonTuyen(p, .004)); if (n.length > 3) bo.push([e.k, n]); }
  }
  const dtLoai = Object.fromEntries(THU_TU.filter(k => F[k]).map(k => [k, dt(giao(giao(F[k], O1), D.vung))]));
  return { i, j, t, veg, bo, kiem, R, dtLoai };
}

if (!isMainThread) parentPort.on('message', D => { try { const q = tinhKhoi(D); parentPort.postMessage(q, [q.R.buffer]); } catch (e) { parentPort.postMessage({ i: D.i, j: D.j, loi: e.stack }); } });

// ====================================================================================================
// Luồng chính: gom nguồn, chia khối, rồi làm những thứ cần nhìn qua ranh khối (cây, rào)
// ====================================================================================================
async function chay() {
  const DAY = process.argv.includes('--day'), t0 = Date.now(), nhip = s => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's', s);
  const { VUNG, KHOI, P, docOsm, vongOsm, laNuoc, un } = await import('./vung.mjs'), { docTho, CO_TD } = await import('./tho.mjs'), { docDuong } = await import('./duong.mjs');
  const docJ = f => JSON.parse(fs.readFileSync(f, 'utf8')), o0 = path.dirname(TAY), SUA = docJ(path.join(o0, 'sua-nen.json')), DU = docDuong(), E = docOsm(['q2', 'q1']);
  nhip(`đọc xong: ${KHOI.length} khối, ${E.length} mục OSM, ${DU.roads.length} cạnh đường`);

  // ---------- nguồn dạng vùng ----------
  const son = { truoc: [], co: [], rung: [], dat: [], cv: [], bai: [], sau: [] }, wS = [], wA = [], ruongOsm = new Map(), khongRao = [], raoCt = [], pit = [];
  const cheDo = new Set(SUA.boOsm), dgOsm = e => { const v = vongOsm(e); return hop(v.o.map(r => chuan(r)), v.i.map(r => chuan(r, true))); };
  const vongTay = p => [chuan(p)];
  // vòng vẽ tay có cạnh thẳng dài: ngoài đồng thì cho mép lượn nhẹ cỡ 5 m, gần đường thì giữ nguyên
  const oDuong = new Set(), k20 = (x, z) => Math.floor(x / 20) * 65536 + Math.floor(z / 20);
  for (const r of DU.roads) if (r.t < 2) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 10)); for (let k = 0; k <= n; k++) oDuong.add(k20(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); }
  const ganDuong = (x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (oDuong.has(k20(x + a * 20, z + b * 20))) return true; return false; };
  const luon = p => vongTay(p.flatMap((a, i) => { const b = p[(i + 1) % p.length], l = hyp(b[0] - a[0], b[1] - a[1]), n = l > 40 ? Math.round(l / 13) : 1; return Array.from({ length: n }, (_, k) => { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; return n < 2 || ganDuong(x, z) ? [x, z] : [x + 3.4 * Math.sin(x * .071 + z * .043) + 2.4 * Math.sin(z * .19 - x * .05), z + 3.4 * Math.sin(z * .067 - x * .049 + 2) + 2.4 * Math.sin(x * .17 + z * .06)]; }); }));
  const CO = /^(grass|meadow|village_green|greenfield|flowerbed|farmland|farmyard|orchard|plant_nursery)$/, RUNG = { forest: 'rung', scrub: 'rung', wood: 'rung', mangrove: 'dua', heath: 'lo' };
  for (const e of E) {
    if (e.type === 'node') continue; const t = e.tags || {}; const diBo = t.highway === 'pedestrian' && e.type === 'way' && (t.area === 'yes' || !t.oneway) && e.geometry?.length > 3 && hyp(e.geometry[0]?.lat - e.geometry.at(-1)?.lat, e.geometry[0]?.lon - e.geometry.at(-1)?.lon) < 1e-7; if (cheDo.has(e.id) || t.building || t.highway && !diBo) continue;
    const ep = SUA.osm[e.id]; let nhom = null, k = null;
    if (laNuoc(t) && !ep || ep === 'nuoc') { const p = dgOsm(e); if (!p.length) continue; const song = /river|canal|stream/.test(t.water || '') || t.waterway || /^(Rạch|Sông|Kênh)/.test(t.name || ''); (song || dt(p) > 6e4 && !/pond|lake|reservoir|basin/.test(t.water || '') ? wS : wA).push(...p); continue; }
    if (t.waterway && !ep) continue;
    if (SUA.ruong.some(q => q.osm === e.id)) { ruongOsm.set(e.id, dgOsm(e)); continue; }
    if (diBo) [nhom, k] = ['dat', 's'];
    else if (t.landuse === 'industrial' || t.landuse === 'port' || t.industrial === 'port') [nhom, k] = ['bai', 'a'];
    else if (/^(school|kindergarten|university|college|place_of_worship|hospital|marketplace|community_centre|townhall)$/.test(t.amenity || '') || t.landuse === 'religious' || t.landuse === 'military') [nhom, k] = ['dat', 'san'];
    else if (/^(parking|fuel|bus_station|car_wash)$/.test(t.amenity || '')) [nhom, k] = ['dat', 'a'];
    else if (CO.test(t.landuse || '') || t.natural === 'grassland') [nhom, k] = ['co', 'co'];
    else if (RUNG[t.natural] || RUNG[t.landuse]) [nhom, k] = ['rung', RUNG[t.natural] || RUNG[t.landuse]];
    else if (t.natural === 'wetland') [nhom, k] = ['rung', RUNG[t.wetland] || 'lau'];
    else if (/^(construction|brownfield|landfill)$/.test(t.landuse || '')) [nhom, k] = ['dat', 'ct'];
    else if (/^(park|garden|playground|dog_park|nature_reserve)$/.test(t.leisure || '')) [nhom, k] = ['cv', 'cv'];
    else if (/^(cemetery|recreation_ground)$/.test(t.landuse || '') || t.leisure === 'golf_course') [nhom, k] = ['cv', 'co'];
    else if (t.leisure === 'pitch') [nhom, k] = ['cv', 'tt'];
    if (ep) { k = ep; nhom = /^(cvt|cvn|sanxm)$/.test(ep) ? 'truoc' : nhom ?? 'dat'; } if (!k) continue;
    const p = dgOsm(e), S1 = dt(p); if (!p.length || S1 < 8) continue;
    if (k === 'san' && !ep) { const m = p[0].reduce((s, q) => [s[0] + q.X / S / p[0].length, s[1] + q.Y / S / p[0].length], [0, 0]); if (laThuDuc(...m)) { son.truoc.push(['sanxm', p]); continue; } } // Thủ Đức: sân trường, bệnh viện, chùa, nhà thờ tráng xi măng; cỏ, vườn, bãi xe OSM vẽ đè lên
    if (k === 'rung' && !ep) { const m = p[0].reduce((s, q) => [s[0] + q.X / S / p[0].length, s[1] + q.Y / S / p[0].length], [0, 0]); if (laThuDuc(...m) && m[0] > 3500) k = t.natural === 'scrub' ? 'bui' : 'cvr'; } // đồi đất cao Thủ Đức: rừng cây bóng mát, không phải dừa nước ven sông
    if (k === 'co' && nhom === 'co' && !ep && S1 > 2500) { const m = p[0].reduce((s, q) => [s[0] + q.X / S / p[0].length, s[1] + q.Y / S / p[0].length], [0, 0]); if (khuTai(...m) === 'G') k = 'dong'; } // cỏ hoang ngoài khu ở
    son[nhom].push([k, p]);
    if (k === 'ct' && S1 > 1500) raoCt.push(p);
    if (t.leisure === 'pitch' && !ep) for (const r of p) pit.push([(t.sport || 'multi').split(';')[0], r.map(fromC)]);
  }
  // rạch chỉ có đường tâm
  for (const e of E) { const b = SUA.tuyen[e.id]; if (b && e.geometry) wS.push(...dem([e.geometry.filter(Boolean).map(q => P(q.lon, q.lat))], b / 2)); }
  for (const p of SUA.ao) wA.push(...vongTay(p));
  // ruộng, đầm tôm: chia ô theo trục, bờ ruộng 2,4 m; mỗi ô là nước, lau hoặc đất
  for (const [n, q] of SUA.ruong.entries()) {
    const p = q.p ? vongTay(q.p) : ruongOsm.get(q.osm); if (!p?.length) { console.log('  không thấy ruộng', q.osm); continue; }
    const co = Math.cos(q.goc * Math.PI / 180), si = Math.sin(q.goc * Math.PI / 180), Q = p.flat().map(v => [v.X / S * co + v.Y / S * si, -v.X / S * si + v.Y / S * co]), a0 = Math.min(...Q.map(v => v[0])), b0 = Math.min(...Q.map(v => v[1])), a1 = Math.max(...Q.map(v => v[0])), b1 = Math.max(...Q.map(v => v[1])), ra = { w: [], lau: [], dat: [] };
    son.bai.push(['dong', p]);
    for (let A = a0, i = 0; A < a1; A += q.a, i++) for (let B = b0 - (i & 1) * q.b * .4, j = 0; B < b1; B += q.b, j++) {
      const o = giao(p, vongTay([[A, B], [A + q.a, B], [A + q.a, B + q.b], [A, B + q.b]].map(([u, v]) => [u * co - v * si, u * si + v * co]))), trong = no(o, -1.2, true).filter(r => C.Clipper.Area(r) / S / S > 120), h = hash(n * 97 + i, j * 13 + 5);
      ra[h < q.ti[0] ? 'w' : h < q.ti[0] + q.ti[1] ? 'lau' : 'dat'].push(...trong);
    }
    wA.push(...ra.w); son.bai.push(['lau', ra.lau], ['dat', ra.dat]);
  }
  for (const q of SUA.truoc) son.truoc.push([q.k, luon(q.p)]);
  for (const q of SUA.sau) { son.sau.push([q.k, q.rao || q.k === 'a' || q.k === 'san' || q.k === 'tt' || q.k === 'r' || q.k === 'rr' || q.k === 's' ? vongTay(q.p) : luon(q.p)]); if (q.k === 'ct' && q.rao) raoCt.push(vongTay(q.p)); }
  const chanP = (SUA.chan || []).flatMap(q => dem([q.p], .6)); if (chanP.length) son.sau.push(['a', chanP]); // rào chắn ngang đường đóng: lòng đường dưới chân rào thành bãi nhựa, vì game chừa lối ở chỗ rào cắt lòng đường
  // đường đang thi công: dải đất đỏ
  const dangP = DU.dang.map(q => ({ ...q, p: un(q.p) })).filter(q => q.p.length > 1 && !q.ham); son.dat.push(['ct', dem(dangP.filter(q => !q.cau).map(q => q.p), 6)], ['ct', dem(dangP.filter(q => q.cau).map(q => q.p), 5)]);

  // nhà: Overture cộng vòng của mốc dựng tay
  const nha = [], bbV = [-2600, CO_TD ? -11200 : -2600, CO_TD ? 11200 : 10700, 7400];
  for (const b of docTho('overture-rong.json')) { const g = typeof b.g === 'string' ? JSON.parse(b.g) : b.g; for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) { const a = P(...p[0][0]); if (a[0] > bbV[0] && a[1] > bbV[1] && a[0] < bbV[2] && a[1] < bbV[3]) nha.push(chuan(p[0].slice(0, -1).map(c => P(c[0], c[1])))); } }
  const VM = await docMoc(o0, SUA, DU, nha), MOC = VM.MOC; nha.push(...VM.nha);
  { // hố ngoài lòng dốc, cộng khe hẹp dưới 0,7 m giữa các khúc máng (chỗ gập giữa hai cạnh nối nhau): để sót thì thành mảnh vỉa hè lơ lửng ngang mặt đường. Dải nhựa hẹp hơn 0,7 m lọt trong hố cũng là mảnh sót, cắt luôn
    const mang = veC(DU.dat.t), lon = hop(mang, VM.ho), duong = mo(giao(veC(DU.dat.r), no(lon, 3)), .35, true); VM.ho = tru(no(no(lon, .36), -.36), hop(mang, duong)).filter(p => Math.abs(C.Clipper.Area(p)) / S / S > .01);
  }
  // chân dốc cầu: phần mặt dốc còn thấp dưới 1,25 m
  const docL = []; for (const r of DU.roads) if (r.t >= 1 && r.t <= 3 && r.h) { let cur = []; const xa = () => { if (cur.length > 1) docL.push(...dem([cur], r.w / 2 + .15)); cur = []; }; r.p.forEach((p, i) => { const h = r.h[i]; if (i) { const q = r.p[i - 1], g = r.h[i - 1]; if ((g < 1.25) !== (h < 1.25)) { const f = (1.25 - g) / (h - g), c = [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f]; cur.push(c); if (g < 1.25) xa(); } } if (h < 1.25) cur.push(p); }); xa(); }
  const traV = ps => { const L = ps.map(p => { const r = p.map(fromC); return [r, Math.min(...r.map(q => q[0])), Math.min(...r.map(q => q[1])), Math.max(...r.map(q => q[0])), Math.max(...r.map(q => q[1]))]; }); return (x, z) => L.some(([r, a, b, c, d]) => x > a && x < c && z > b && z < d && trongV(r, x, z)); }, camCay = traV(VM.cam), camCao = traV(VM.thap), trongRao = traV(VM.rao);
  // mặt cầu (để cây, rào không đâm vào)
  const cau = DU.roads.filter(r => r.t >= 1 && r.t <= 3); const theoW = new Map(); for (const r of cau) { const w = Math.round(r.w); (theoW.get(w) || theoW.set(w, []).get(w)).push(r.p); }
  const cauP = [...theoW].flatMap(([w, l]) => dem(l, w / 2 + 1.6));
  // khu: mảng đứng trước cắt mảng đứng sau, phần còn lại hỏi khuTai (chỉ là khe hẹp và vành ngoài)
  const cV = veC(VUNG), khu = { H: [], D: [], B: [], F: [] }; let daCo = []; // thứ tự khoá là thứ tự vẽ: G (bụi, đầm) phải sau H, không thì bờ sông dưới cầu Phú Mỹ mất dải dừa nước
  for (const q of CO_TD ? [...PHAN_THD, ...PHAN] : PHAN) { const v = luon(q.p), p = giao(tru(v, daCo), cV); (khu[q.k] ||= []).push(...p); daCo = hop(daCo, v); }
  khu.D = (khu.D || []).concat(tru(cV, daCo)); for (const k in khu) khu[k] = hop(khu[k]);
  nhip(`nguồn: nhà ${nha.length}, nước ${wS.length} + ao ${wA.length}, ${Object.entries(son).map(([k, v]) => k + ' ' + v.length).join(', ')}`);

  // ---------- chia khối ----------
  const cang = E.filter(e => e.id === 410427637).flatMap(e => vongOsm(e).o); // cảng Cát Lái: đường nội bộ không có cây, không có vỉa hè (ảnh vệ tinh)
  const viec = new Map(KHOI.map(([i, j]) => [i + '_' + j, { i, j, vung: [], r: [], s: [], m: [], t: [], wS: [], wA: [], nha: [], cau: [], doc: [], boDai: [], chan: [], ho: [], nen: [], cam: [], thap: [], cang: [], khu: {}, son: [], bo: [] }])), I = KHOI.map(k => k[0]), J = KHOI.map(k => k[1]), khung = [Math.min(...I), Math.min(...J), Math.max(...I) + 1, Math.max(...J) + 1];
  const chia = (p, f, [i0, j0, i1, j1] = khung) => {
    if (!p.length) return; const doc = i1 - i0 >= j1 - j0;
    if (i1 - i0 === 1 && j1 - j0 === 1) { const v = viec.get(i0 + '_' + j0); if (v) f(v, giao(p, hcn(i0 * K - LE, j0 * K - LE, i1 * K + LE, j1 * K + LE))); return; }
    for (const h of doc ? [[i0, j0, (i0 + i1) >> 1, j1], [(i0 + i1) >> 1, j0, i1, j1]] : [[i0, j0, i1, (j0 + j1) >> 1], [i0, (j0 + j1) >> 1, i1, j1]]) chia(giao(p, hcn(h[0] * K - LE, h[1] * K - LE, h[2] * K + LE, h[3] * K + LE)), f, h);
  };
  // đa giác nhỏ: bỏ thẳng vào các khối mà hộp bao chạm tới
  const rai = (ps, f) => { for (const p of ps) { let a = 1e12, b = 1e12, c = -1e12, d = -1e12; for (const q of p) { a = Math.min(a, q.X); b = Math.min(b, q.Y); c = Math.max(c, q.X); d = Math.max(d, q.Y); } for (let i = Math.floor((a / S - LE) / K); i <= Math.floor((c / S + LE) / K); i++) for (let j = Math.floor((b / S - LE) / K); j <= Math.floor((d / S + LE) / K); j++) { const v = viec.get(i + '_' + j); if (v) f(v, p); } } };
  chia(cV, (v, p) => { v.vung = p; }); for (const k of ['r', 's', 'm', 't']) chia(veC(DU.dat[k]), (v, p) => { v[k] = p; });
  chia(hop(wS), (v, p) => { v.wS = p; }); chia(hop(wA), (v, p) => { v.wA = p; }); for (const k in khu) chia(khu[k], (v, p) => { if (p.length) v.khu[k] = p; });
  rai(nha, (v, p) => v.nha.push(p)); rai(cauP, (v, p) => v.cau.push(p)); rai(docL, (v, p) => v.doc.push(p)); rai((SUA.boDai || []).map(q => chuan(q.p)), (v, p) => v.boDai.push(p)); rai(chanP, (v, p) => v.chan.push(p)); for (const k of ['ho', 'nen', 'cam', 'thap']) rai(VM[k], (v, p) => v[k].push(p)); rai(no(cang.map(r => chuan(r)), -6, true), (v, p) => v.cang.push(p));
  for (const nh of ['truoc', 'co', 'rung', 'bai', 'dat', 'cv', 'sau']) { // cùng nhóm, cùng loại thì gộp một lượt vẽ (nhóm truoc, sau, bai giữ đúng thứ tự)
    const L = []; if (nh === 'truoc' || nh === 'sau' || nh === 'bai') L.push(...son[nh]); else for (const [k, p] of son[nh].sort((a, b) => THU_TU.indexOf(b[0]) - THU_TU.indexOf(a[0]))) { if (L.at(-1)?.[0] === k) L.at(-1)[1].push(...p); else L.push([k, [...p]]); }
    for (const [k, p] of L) { const theo = new Map(); if (p.length > 40 || p.some(q => q.length > 400)) chia(hop(p), (v, q) => q.length && theo.set(v, q)); else rai(p, (v, q) => (theo.get(v) || theo.set(v, []).get(v)).push(q)); for (const [v, q] of theo) v.son.push([k, q]); }
  }
  for (const q of [...VM.bo, ...SUA.bo]) rai(vongTay(q.p), v => v.bo.push(q));
  nhip('chia khối xong');

  const KQ = new Map(), hang = [...viec.values()].sort((a, b) => b.nha.length - a.nha.length), loi = [];
  await Promise.all(Array.from({ length: Math.max(1, Math.min(+process.env.Q2_LUONG || 12, os.cpus().length - 2)) }, () => new Promise(ok => {
    const w = new Worker(TAY), tiep = () => { const v = hang.shift(); if (v) w.postMessage(v); else { w.terminate(); ok(); } };
    w.on('message', q => { if (q.loi) loi.push(q); else KQ.set(q.i + '_' + q.j, q); tiep(); }); w.on('error', e => { loi.push({ loi: e.stack }); ok(); }); tiep();
  })));
  for (const q of loi) console.log('LỖI KHỐI', q.i, q.j, q.loi); if (loi.length) process.exit(1);
  nhip(`dựng ${KQ.size} khối`);

  // ---------- tra raster chung ----------
  const ma0 = (x, z) => { const q = KQ.get(Math.floor(x / K) + '_' + Math.floor(z / K)); return q ? q.R[Math.floor((z - q.j * K + LR) / PR) * NR + Math.floor((x - q.i * K + LR) / PR)] : 9; }, ma = (x, z) => ma0(x, z) & 127, duoiCau = (x, z) => ma0(x, z) > 127 && ma0(x, z) !== 9;
  const quanh = (x, z, r, f) => { for (let k = 0; k < 8; k++) if (f(ma(x + Math.cos(k * .7854) * r, z + Math.sin(k * .7854) * r))) return true; return f(ma(x, z)); };
  const RA = new Map([...KQ].map(([k, q]) => [k, { i: q.i, j: q.j, t: q.t, tr: [], veg: q.veg, bar: [], bo: q.bo }])), cuaKhoi = (x, z) => RA.get(Math.floor(x / K) + '_' + Math.floor(z / K));

  // ---------- cây đơn lẻ và hàng cây đường phố ----------
  const { LOAI: CAY } = await import('../../game/js/q2/cay.js').catch(() => ({ LOAI: null })), TAN = CAY ? CAY.map(c => c.tan) : [3.1, 3, 6.6, 3.2, 4.3, 2.7, 1.35, 1.1, 2.7, 1.4];
  const luoi = new Map(), kh = (x, z) => Math.floor(x / 8) * 65536 + Math.floor(z / 8), coCay = (x, z, r) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of luoi.get(kh(x + a * 8, z + b * 8)) || []) if (hyp(q[0] - x, q[1] - z) < r) return true; return false; };
  const trong1 = (x, z, loai, tan, pho) => { const v = cuaKhoi(r2(x) / 100, r2(z) / 100); if (!v || camCay(x, z) || TREN_NAM.has(loai) && camCao(x, z)) return false; v.tr.push(pho ? [r2(x), r2(z), Math.round(tan * 20), loai, 1] : [r2(x), r2(z), Math.round(tan * 20), loai]); (luoi.get(kh(x, z)) || luoi.set(kh(x, z), []).get(kh(x, z))).push([x, z]); return true; };
  let nLe = 0, nHang = 0, nPho = 0; const boCay = v => v === 1 || v === 6 || v === 9 || v === 10 || v === 5 || v === 15;
  for (const e of E) { const t = e.tags || {}; if (e.type !== 'node' || t.natural !== 'tree') continue; const [x, z] = P(e.lon, e.lat); if (ma(x, z) === 9 || quanh(x, z, .7, boCay) || duoiCau(x, z) || coCay(x, z, 1.6)) continue; const h = hash(e.id % 1e9, 3), loai = /palm/i.test((t.leaf_type || '') + (t.genus || '') + (t.species || '')) || /^(Areca|Roystonea|Cocos)/.test(t.genus || '') ? 3 : h < .6 ? 0 : h < .8 ? 1 : h < .9 ? 2 : 8; if (trong1(x, z, loai, TAN[loai] * (.75 + hash(e.id % 1e9, 7) * .45))) nLe++; }
  for (const e of E) { if (e.tags?.natural !== 'tree_row' || !e.geometry) continue; const p = e.geometry.filter(Boolean).map(q => P(q.lon, q.lat)); for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.round(l / 7)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n; if (ma(x, z) === 9 || quanh(x, z, .7, boCay) || duoiCau(x, z) || coCay(x, z, 3)) continue; if (trong1(x, z, 1, TAN[1] * (.8 + hash(r2(x), r2(z)) * .3))) nHang++; } } }
  // hàng cây theo kd.cay: vỉa hè cách mép đường 0,85 m, dải giữa thì trồng giữa dải; né ngã tư, vạch sang đường, trạm xe buýt, nhà, gầm cầu
  const nut = new Map(); DU.roads.forEach((r, i) => { if (r.t >= 2) return; for (const n of [r.a, r.b]) (nut.get(n) || nut.set(n, []).get(n)).push(i); });
  const tranh = new Map(), themTranh = (x, z, r) => { const k = kh(x, z); (tranh.get(k) || tranh.set(k, []).get(k)).push([x, z, r]); }, biTranh = (x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of tranh.get(kh(x + a * 8, z + b * 8)) || []) if (hyp(q[0] - x, q[1] - z) < q[2]) return true; return false; };
  for (const q of DU.cross) for (const s of [-1, 0, 1]) themTranh(q[0] / 100 - q[3] / 1000 * s * q[4] / 200, q[1] / 100 + q[2] / 1000 * s * q[4] / 200, 4); for (const q of DU.bus) themTranh(q[0] / 100, q[1] / 100, 6);
  const cot = r => { const p = r.p, L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return L; };
  const catNut = (r, i, n) => { const o = (nut.get(n) || []).filter(q => q !== i); if (o.length < 2) return 0; return Math.max(6, ...o.map(q => DU.roads[q].w / 2 + 5)); };
  DU.roads.forEach((r, i) => {
    const c = DU.kd[r.q]?.cay, mr = r.p[r.p.length >> 1]; if (!c || r.t || cang.some(v => trongV(v, ...mr))) return; const L = cot(r), len = L.at(-1); if (len < 14 || r.k && len < 40) return;
    const [loai, buoc, ti] = c, s0 = catNut(r, i, r.a) + 2, s1 = len - catNut(r, i, r.b) - 2; let q = 1;
    const at = s => { while (q < L.length - 1 && L[q] < s) q++; while (q > 1 && L[q - 1] > s) q--; const l = L[q] - L[q - 1] || 1, f = (s - L[q - 1]) / l, a = r.p[q - 1], b = r.p[q]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    for (const sd of [-1, 1]) for (let s = s0 + hash(i, sd + 2) * Math.min(5, buoc / 2), k = 0; s < s1; s += buoc, k++) {
      const h = n => hash(i * 7 + k * 131 + sd, n), [x, z, ux, uz] = at(Math.min(len, Math.max(0, s + (h(1) - .5) * buoc * .25))), Q = o => [x - uz * o * sd, z + ux * o * sd]; if (h(3) > ti) continue;
      let o = r.w / 2 + .85, v = ma(...Q(o)), hai = 1.05; const laDai = w => w === 3 || w >= 20 && w < 128 && LOAI[TEN_MA[w]].lop === 'g';
      if (laDai(v) || laDai(ma(...Q(o + .5)))) { let a = r.w / 2, b; while (!laDai(ma(...Q(a))) && a < r.w / 2 + 1.6) a += .25; b = a; while (b - a < 14 && laDai(ma(...Q(b + .25)))) b += .25; if (b - a < .9) continue; o = Math.min((a + b) / 2, a + 3); hai = .35; }
      else if (v !== 2) continue;
      const [X, Z] = Q(o); if (quanh(X, Z, hai, w => w === 6 || w === 9 || w === 10 || w === 5) || quanh(X, Z, .3, w => w === 1) || duoiCau(X, Z) || duoiCau(X + 2, Z) || duoiCau(X - 2, Z) || duoiCau(X, Z + 2) || duoiCau(X, Z - 2) || biTranh(X, Z) || coCay(X, Z, Math.min(5, buoc * .6))) continue;
      if (quanh(X, Z, 1.7, w => w === 6)) continue;
      if (trong1(X, Z, loai, TAN[loai] * ((v === 2 ? .7 : .8) + h(5) * .3), true)) nPho++;
    }
  });
  nhip(`cây OSM ${nLe}, hàng cây OSM ${nHang}, hàng cây phố ${nPho}`);

  // ---------- hàng rào, tường ----------
  let demBar = {}; const catKhoi = p => { // cắt tuyến ở ranh khối
    const o = []; let cur = [p[0]];
    for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], f = []; for (const d of [0, 1]) { const [u, v] = [a[d], b[d]]; for (let q = Math.ceil(Math.min(u, v) / K); q * K < Math.max(u, v); q++) if (q * K > Math.min(u, v)) f.push((q * K - u) / (v - u)); } f.sort((x, y) => x - y); for (const e of f) { const c = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; cur.push(c); o.push(cur); cur = [c]; } cur.push(b); }
    o.push(cur); return o;
  };
  const luoiRao = new Set(), kR = (x, z) => Math.floor(x / 3) * 65536 + Math.floor(z / 3), coRao = (x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (luoiRao.has(kR(x + a * 3, z + b * 3))) return true; return false; };
  const themRao = (k, cao, p, ten) => { p = gonTuyen(p, .08); for (const c of catKhoi(p)) { const m = c[c.length >> 1], n = c[(c.length >> 1) - 1] || m, v = cuaKhoi((m[0] + n[0]) / 2, (m[1] + n[1]) / 2), t = nenTuyen(c); if (v && t.length > 3) { v.bar.push([k, cao, t]); demBar[ten] = (demBar[ten] || 0) + 1; } } };
  const doc = (p, b) => { const o = []; for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.round(l / b)); for (let k = 0; k < n; k++) o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n]); } o.push(p.at(-1)); return o; };
  const LR0 = { wall: 0, retaining_wall: 0, fence: 1, hedge: 2, guard_rail: 3, jersey_barrier: 3, bollard: 4, chain: 5, gate: 6, lift_gate: 6 }, CAO = [2, 1.7, .9, .8, .75, .7, 2.1], xau = v => v === 1 || v === 2 || v === 3 || v === 5 || v === 15 || v === 6 || v === 9 || v === 10;
  const daDung = new Set(); for (const e of E) { const t = e.tags || {}; if (e.type !== 'way' || !(t.barrier in LR0) || !e.geometry || t.building || daDung.has(e.id) || SUA.boRao?.includes(e.id)) continue; daDung.add(e.id); const k = LR0[t.barrier], h = Math.min(6, parseFloat(t.height) || CAO[k]), p = e.geometry.filter(Boolean).map(q => P(q.lon, q.lat)); let cur = []; const xa = () => { if (cur.length > 1) themRao(k, r2(h), cur, 'OSM'); cur = []; }; for (const q of doc(p, 2)) { const v = ma(...q); luoiRao.add(kR(...q)); if (v === 9 || v === 1 || v === 5 || v === 10 || v === 6 && k !== 0 || trongRao(...q)) xa(); else cur.push(q); } xa(); }
  // tường quanh một lô: đứt ở đường, nhà, nước; cổng ở điểm gần đường nhất
  const quanhLo = (r, k, cao, ten, { cong = true, cach = 0, hoNuoc = 0 } = {}) => { // hoNuoc: bỏ đoạn cách sông dưới chừng ấy mét (mép cầu tàu không có tường)
    const q = doc([...r, r[0]], 2.5); let g = -1, gd = 16;
    if (cong) q.forEach(([x, z], i) => { if (!i || i > q.length - 2 || [-1, 0, 1].some(k => xau(ma(...q[i + k])) || coRao(...q[i + k]) || duoiCau(...q[i + k]))) return; for (let d = 1; d < gd; d += 1) if (quanh(x, z, d, v => v === 1)) { gd = d; g = i; break; } });
    let cur = [], tu = 0; const xa = () => { if (cur.length > 2) themRao(k, cao, cur, ten); cur = []; };
    q.forEach((p, i) => { tu += 2.5; if (cach && tu > cach) { xa(); if (tu > cach + 9) tu = 0; return; } if (xau(ma(...p)) || duoiCau(...p) || coRao(...p) || hoNuoc && [4, hoNuoc / 2, hoNuoc].some(d => quanh(...p, d, v => v === 5))) { xa(); return; } if (g >= 0 && Math.abs(i - g) <= 1) { if (i === g - 1) { cur.push(p); xa(); } if (i === g + 1) { themRao(6, 230, [q[Math.max(0, g - 1)], p], 'cổng'); cur = [p]; } return; } cur.push(p); }); xa(); for (const p of q) luoiRao.add(kR(...p));
  };
  const coMoc = (x, z) => MOC.some(m => /^(phap|chua|tru-so|truong|benh|nha-tho|tt-)/.test(m.id) && hyp(m.x - x, m.z - z) < m.r * .8);
  for (const e of E) { const t = e.tags || {}; if (e.type !== 'way' || !e.geometry || t.building || t.barrier || !/^(school|kindergarten|university|college|place_of_worship|bus_station|military|hospital|townhall|government|police)$/.test(t.amenity || t.landuse || t.office || '')) continue; const v = vongOsm(e).o[0]; if (!v || ma(...v[0]) === 9) continue; const p = no([chuan(v)], -.4, true)[0]; if (!p || C.Clipper.Area(p) / S / S < 200) continue; const r = p.map(fromC), m = r.reduce((s, q) => [s[0] + q[0] / r.length, s[1] + q[1] / r.length], [0, 0]); if (!coMoc(...m)) quanhLo(r, 7, 210, 'trường, cơ quan'); }
  for (const p of raoCt) for (const r of no(p, -.8, true)) { const q = r.map(fromC), m = q.reduce((s, v) => [s[0] + v[0] / q.length, s[1] + v[1] / q.length], [0, 0]); if (C.Clipper.Area(r) / S / S > 1200 && !coMoc(...m)) quanhLo(q, 0, 220, 'công trường', { cach: 130 }); }
  for (const q of SUA.chan || []) themRao(0, r2(q.cao), q.p, 'chắn đường');
  for (const e of E) if (e.id === 410427637) quanhLo(no([chuan(vongOsm(e).o[0])], -1, true)[0].map(fromC), 0, 260, 'cảng', { hoNuoc: 26 });
  // Thảo Điền: tường dọc đường ở những đoạn không có mặt tiền nhà (chỗ có nhà thì nha2.js tự dựng tường theo khoảng lùi)
  DU.roads.forEach((r, i) => {
    if (r.t || r.w < 3) return; const L = cot(r), len = L.at(-1), m = r.p[r.p.length >> 1]; if (len < 12 || khuTai(...m) !== 'A') return;
    const q = doc(r.p, 2.5);
    for (const sd of [-1, 1]) { let cur = []; const xa = () => { if (cur.length > 3) { const n = cur.length; if (n > 7) { const g = 2 + Math.floor(hash(i, sd + 9 + n) * (n - 5)); themRao(0, 220, cur.slice(0, g + 1), 'biệt thự'); themRao(6, 220, cur.slice(g, g + 2), 'cổng'); themRao(0, 220, cur.slice(g + 1), 'biệt thự'); } else themRao(0, 220, cur, 'biệt thự'); for (const p of cur) luoiRao.add(kR(...p)); } cur = []; };
      for (let k = 0; k < q.length; k++) { const a = q[Math.max(0, k - 1)], b = q[Math.min(q.length - 1, k + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * sd, nz = (b[0] - a[0]) / l * sd; let d = r.w / 2; while (d < r.w / 2 + 6 && [1, 2, 3].includes(ma(q[k][0] + nx * d, q[k][1] + nz * d))) d += .25; d += .3;
        const p = [q[k][0] + nx * d, q[k][1] + nz * d]; let ok = d < r.w / 2 + 6 && TEN_MA[ma(...p)] === 'vuon' && !coRao(...p) && !duoiCau(...p); for (let e = 1; ok && e < 13; e += 1) { const v = ma(p[0] + nx * e, p[1] + nz * e); if (v === 6 || v === 1 || v === 2) ok = false; } if (cur.length && hyp(cur.at(-1)[0] - p[0], cur.at(-1)[1] - p[1]) > 4) xa(); if (ok) cur.push(p); else xa(); } xa(); }
  });
  nhip('rào: ' + Object.entries(demBar).map(([k, v]) => k + ' ' + v).join(', '));

  // ---------- kiểm ----------
  let xau1 = 0, max = 0, chong = 0, tamCh = 0, nO = 0; const tong = {}, dtL = {};
  for (const q of KQ.values()) { for (const [i, j, S0, S1, ch, A] of q.kiem) { nO++; const d = Math.abs(S1 - S0) / S0; if (d > .005 && Math.abs(S1 - S0) > .5) { xau1++; console.log('  LỆCH ô', i, j, S0.toFixed(1), S1.toFixed(1)); } if (S0 > 100) max = Math.max(max, d); if (ch > tamCh) { tamCh = ch; } chong += ch; for (const k in A) tong[k] = (tong[k] || 0) + A[k]; } for (const k in q.dtLoai) dtL[k] = (dtL[k] || 0) + q.dtLoai[k]; }
  console.log(`KIỂM ${nO} ô: lệch diện tích lớn nhất ${(max * 100).toFixed(4)} %, ô lệch quá 0,5 %: ${xau1}; chồng lấn giữa các lớp tổng ${chong.toFixed(1)} m2, nhiều nhất một ô ${tamCh.toFixed(2)} m2`);
  console.log('diện tích lớp (ha):', Object.entries(tong).map(([k, v]) => k + ' ' + (v / 1e4).toFixed(1)).join(', ')); console.log('loại nền (ha):', Object.entries(dtL).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / 1e4).toFixed(1)).join(', '));
  const boL = [0, 0, 0, 0]; for (const q of KQ.values()) for (const [k, t] of q.bo) { const p = un(t); for (let i = 1; i < p.length; i++) boL[k] += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); } console.log('bờ (km): dốc', ...boL.flatMap((v, k) => [['', 'kè lan can', 'kè trơn', 'dừa nước'][k], (v / 1000).toFixed(1)]));
  if (DAY) for (const q of [...RA.values()].sort((a, b) => JSON.stringify(b).length - JSON.stringify(a).length).slice(0, 12)) console.log('  khối nặng', q.i, q.j, (JSON.stringify(q).length / 1024).toFixed(0) + ' KB', 'cây', q.tr.length, 'mảng', q.veg.length, 'rào', q.bar.length, 'bờ', q.bo.length);

  for (const q of RA.values()) for (const [k, L, max] of [['veg', q.veg.map(v => v[0]), 9], ['tr', q.tr.map(v => v[3]), 9], ['bar', q.bar.map(v => v[0]), 7], ['bo', q.bo.map(v => v[0]), 3]]) if (L.some(v => !Number.isInteger(v) || v < 0 || v > max)) { console.log('MÃ SAI', k, q.i, q.j); process.exitCode = 1; }

  // ---------- ghi ----------
  const pitR = pit.filter(([, r]) => { const m = r.reduce((s, q) => [s[0] + q[0] / r.length, s[1] + q[1] / r.length], [0, 0]); return ma(...m) !== 9; }).map(([m, r]) => [m, hieu(nen(r))]);
  const out = { v: 1, k: Object.fromEntries([...RA].sort()), pit: pitR, khu: KHU.map(({ ten, kieu, p }) => ({ ten, kieu, p: hieu(nen(p)) })), nuoc: NUOC, ho: ket(VM.ho).map(p => p.map(hieu)) };
  fs.mkdirSync(path.dirname(RA_NEN), { recursive: true }); const s = JSON.stringify(out), tm = RA_NEN + '.' + process.pid; fs.writeFileSync(tm, s); fs.renameSync(tm, RA_NEN); nhip(`ghi nen.json ${(s.length / 1048576).toFixed(1)} MB, sân thể thao ${pitR.length}`);
}
if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === TAY) await chay();
