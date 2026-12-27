// Vùng chơi mới: ai sở hữu chỗ nào, cái gì của lõi phải tắt, lưới khối 480 m.
// Module ESM, chỉ có dữ liệu và hàm. Xem tools/q2/THIET-KE.md mục 1, 2, 3.1.
//
//   import { VUNG, TAT, KHOI, chu, cuaLoi, trongVung } from './vung.mjs';
//   node tools/q2/vung.mjs          -> tính lại, in bảng kiểm
//
// Cần: data/q2/{ranh,osm,osm-q1,osm-vanh}.json (bản gọn trong repo, xem tho.mjs) và game/data/*.json cũ.
// Kết quả tính (khoảng 2 giây) được giữ ở tools/.tam/q2/vung.json, tự tính lại khi nguồn hoặc file này đổi.
//
// Đơn vị mét, toạ độ game. "Đa giác" = [vòng ngoài, lỗ...], vòng hở (điểm cuối không lặp điểm đầu).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ClipperLib from 'clipper-lib';
import { docTho, GON, BU, TD, CO_TD } from './tho.mjs';

const TAY = fileURLToPath(import.meta.url), GOC = path.resolve(path.dirname(TAY), '../..');
const CU = path.join(GOC, 'game/data');
const docJ = f => JSON.parse(fs.readFileSync(f, 'utf8'));

// ---------- hệ toạ độ ----------
export const LAT0 = 10.8025, LON0 = 106.7165, KX = 109362, KZ = 110608;
export const P = (lon, lat) => [(lon - LON0) * KX, (LAT0 - lat) * KZ];
export const LL = (x, z) => [LON0 + x / KX, LAT0 - z / KZ];
export const O = 160, K = 480;                        // cạnh ô nền, cạnh khối
const META = Object.assign({}, ...docJ(path.join(CU, 'meta.json')));
export const W_B = META.b;                            // hộp bao của lõi (W.b), KHÔNG phải hình lõi
export const un = a => { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 100, z / 100]); } return o; };
export const THE = (META.the || []).map(r => [un(r)]); // hình lõi thật (W.the, WORLD trong tools/build.mjs)
export const W_CU = META.cu || META.b;                // khung phường cũ (inCu)

// ---------- trung tâm quận 1 và dải bờ quận 4 (vẽ tay theo tim đường, lấy dư một dãy nhà phía ngoài) ----------
// Theo chiều: mép tây khung phường cũ (W_CU) -> phía bắc Nguyễn Thị Minh Khai từ Thảo Cầm Viên tới Cách Mạng Tháng Tám ->
// Cách Mạng Tháng Tám về ngã sáu Phù Đổng -> Nguyễn Trãi -> Cống Quỳnh -> Trần Hưng Đạo -> Nguyễn Thái Học -> Võ Văn Kiệt ->
// qua rạch Bến Nghé ở cầu Ông Lãnh -> dải Bến Vân Đồn quận 4 -> chân cầu Khánh Hội, bến Nhà Rồng -> ra sông -> mép nam hộp lõi.
const DAI_Q1 = [
  [W_CU[0], 1360], [-1345, 1393], [-1399, 1441], [-1455, 1501], [-1530, 1580], [-1661, 1728], [-1777, 1850], [-1873, 1952], [-1937, 2021], [-2043, 2139], [-2169, 2274],
  [-2288, 2402], [-2384, 2506], [-2499, 2629], [-2598, 2736], [-2750, 2901], [-2869, 3029], [-2957, 3123], [-3005, 3170], [-2985, 3225], [-2739, 3368], [-2606, 3444],
  [-2893, 3647], [-2960, 3700], [-3092, 3857], [-3140, 3955], [-3130, 3988], [-3100, 4000], [-2848, 4258], [-2800, 4270], [-2690, 4228], [-2600, 4228], [-2400, 4000], [-2310, 3896],
  [-2240, 4030], [-2175, 4140], [-2110, 4195], [-1995, 4250], [-1880, 4400], [-1765, 4330], [-1655, 4215],
  [-1540, 4310], [-1430, 4350], [-1360, 4290], [-1450, 4190], [-1545, 4115], [-1470, 4040], [-1360, 4030], [-1335, 3930],
  [-1280, 3890], [-1185, 3905], [-1150, 4045],
  [-810, 4045], [-820, 3740], [-820, 3000], [-600, 2500], [-300, W_B[3] - 1], [W_CU[0], W_B[3] - 1],
]; // lấn vào lõi 1 m rồi trừ lõi sau: hộp lõi (W_B) hết trước khung phường cũ 4 m, không lấn thì hở một dải không ai giữ
// Cầu lớn ở ranh: kéo vùng qua hết cầu tới chỗ xe quay đầu được, để không có đường cụt giữa sông.
const DAI_CAU = [
  { ten: 'Rạch Chiếc', p: [[4240, -860], [4270, -1500], [4330, -1680], [4660, -1680], [4590, -1250], [4560, -860]] },
  { ten: 'Nam Lý', p: [[6440, -900], [6440, -1140], [6570, -1140], [6700, -540], [6560, -480]] },
  { ten: 'Xây Dựng (Nguyễn Duy Trinh)', p: [[7560, 1250], [7760, 1210], [7780, 1310], [7560, 1400]] },
  { ten: 'Bà Cua (Võ Chí Công)', p: [[7440, 2440], [7660, 2240], [7790, 2330], [7560, 2560]] },
  { ten: 'Phú Mỹ', p: [[3100, 6180], [2620, 6460], [1730, 6960], [1840, 7150], [2740, 6680], [3220, 6450]] },
];
// Thủ Đức: ranh phường chạy giữa xa lộ, giữa quốc lộ 1, giữa sông. Lấy trọn cả hai bên đường theo tim đường OSM: [thẻ highway, tên, hộp, nửa bề rộng dải]
const DAI_DUONG = [
  { re: /^(trunk|secondary|primary)(_link)?$/, ten: /Xa lộ Hà Nội|Võ Nguyên Giáp/, hop: [4400, -8600, 10960, -1640], r: 95 },
  { re: /^trunk(_link)?$/, ten: /./, hop: [3380, -8200, 5000, -7850], r: 80 },   // quốc lộ 1 qua Bình Đường (Dĩ An), cầu vượt Sóng Thần
  { re: /^trunk(_link)?$/, ten: /./, hop: [8350, -6900, 9000, -6350], r: 60 },   // nút Trạm 2
  { re: /^trunk$/, ten: /./, hop: [-430, -6700, 300, -6300], r: 55 },            // cầu Bình Phước sang quận 12
  { re: /^trunk$/, ten: /./, hop: [-520, -7500, 60, -7200], r: 50 },             // cầu Vĩnh Bình
];
// Làng đại học: phần bên Dĩ An (Đông Hòa). Từ quốc lộ 1 lên hết ký túc xá khu B, cụm Hồ Đá, tới con đường bao phía bắc (kể cả một dãy nhà bên kia đường), xuống xa lộ
const KHUON_THD = [[6900, -7180], [7000, -7700], [7120, -8300], [7000, -8600], [6590, -9050], [6670, -9400], [6672, -9468], [6800, -9468], [6810, -9410], [7360, -9420], [7600, -9190], [7860, -9170], [8050, -9240], [8590, -9430], [8680, -9960], [8900, -10000], [9250, -9930], [9690, -9840], [9810, -9650], [10030, -9390], [10300, -9255], [10520, -9140], [10770, -8900], [10780, -8700], [10150, -7600], [9000, -7180], [7900, -7060]];
// Khu du lịch Suối Tiên và một dãy nhà quanh hàng rào (Tăng Nhơn Phú, quận 9 cũ): từ xa lộ xuống, tây theo đường Nam Cao, đông theo hẻm 82 đường 138
const KHUON_ST = [[8860, -6720], [8880, -6600], [8990, -6420], [9130, -6280], [9190, -6140], [9290, -6010], [9390, -5930], [9480, -5960], [9600, -6040], [9690, -6000], [9780, -6110], [9890, -6230], [9810, -6420], [9710, -6470], [9700, -6700], [9710, -7000], [9600, -7160], [9400, -7100], [9100, -6980]];
// Kênh nhánh phía bờ đối diện: cắt bỏ khỏi mặt sông [x0, z0, x1, z1] (Rạch Chiếc nhánh bắc và nhánh đông, Kênh Tẻ, rạch cảng Tân Thuận)
const CAT_KENH = [[3400, -2400, 4235, -1330], [6770, -1500, 7600, -700], [100, 5075, 700, 5800], [2085, 3300, 2270, 4300]];
const MEP = [-3360, CO_TD ? -11040 : -2400, CO_TD ? 11040 : 10560, 7200]; // mép ngoài cùng của vùng chơi, bội số 480
const LE = 60;          // lề đất quanh ranh ba phường
const SONG = 700;       // lấy mặt nước kề bên trong khoảng này (đủ hết bề rộng sông Sài Gòn; Đồng Nai cắt giữa dòng)
const BO = 20;          // dải bờ đối diện
const RONG_VANH = 1500; // bề rộng vành cảnh xa

// ---------- clipper ----------
const C = ClipperLib, S = 100;
const toC = p => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }), fromC = p => [p.X / S, p.Y / S];
const EO = C.PolyFillType.pftEvenOdd, NZ = C.PolyFillType.pftNonZero;
const bool = (op, a, b = [], fa = NZ, fb = NZ) => { const c = new C.Clipper(), o = new C.Paths(); c.AddPaths(a, C.PolyType.ptSubject, true); if (b.length) c.AddPaths(b, C.PolyType.ptClip, true); c.Execute(op, o, fa, fb); return o; };
const hop = (...a) => bool(C.ClipType.ctUnion, a.flat()), tru = (a, b) => bool(C.ClipType.ctDifference, a, b), giao = (a, b) => bool(C.ClipType.ctIntersection, a, b);
const no = (a, r) => { const co = new C.ClipperOffset(2, .25 * S), o = new C.Paths(); co.AddPaths(a, C.JoinType.jtRound, C.EndType.etClosedPolygon); co.Execute(o, r * S); return o; };
const daGiac = a => { const c = new C.Clipper(), t = new C.PolyTree(); c.AddPaths(a, C.PolyType.ptSubject, true); c.Execute(C.ClipType.ctUnion, t, NZ, NZ); return C.JS.PolyTreeToExPolygons(t).map(e => [e.outer, ...e.holes].map(r => r.map(fromC))); };
const veC = ps => ps.flatMap(p => { // đa giác -> đường clipper, ngoài thuận, lỗ nghịch
  return p.map((r, k) => { const c = r.map(toC); if (C.Clipper.Orientation(c) !== (k === 0)) c.reverse(); return c; });
});
const chuan = r => { const c = r.map(toC); if (!C.Clipper.Orientation(c)) c.reverse(); return c; };
const vuong = (x0, z0, x1, z1) => [chuan([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])];
const dt = a => a.reduce((s, p) => s + C.Clipper.Area(p), 0) / S / S;

// tập cạnh, tra điểm trong/ngoài theo hàng 40 m (chẵn lẻ, tính cả lỗ)
function tapVong(ps) {
  const H = 40, m = new Map();
  for (const p of ps) for (const r of p) for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
    const a = r[i], b = r[k];
    if (a[1] === b[1]) continue;
    for (let q = Math.floor(Math.min(a[1], b[1]) / H); q <= Math.floor(Math.max(a[1], b[1]) / H); q++) { let l = m.get(q); if (!l) m.set(q, l = []); l.push(a, b); }
  }
  return (x, z) => {
    const l = m.get(Math.floor(z / H));
    let c = false;
    if (l) for (let i = 0; i < l.length; i += 2) { const a = l[i], b = l[i + 1]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
    return c;
  };
}

// ---------- đọc OSM: ba tệp không trùng nhau ----------
let osm = null;
// phần: 'q2' (quận 2 + lề), 'q1' (dải nối), 'vanh' (chỉ nước, đường lớn, mảng lớn, nhà có chiều cao)
export function docOsm(phan = ['q2', 'q1', 'vanh']) {
  osm ??= {};
  return phan.flatMap(k => osm[k] ??= docTho({ q2: 'osm.json', q1: 'osm-q1.json', vanh: 'osm-vanh.json' }[k]).elements);
}
// vòng kín của way hay relation: { o: vòng ngoài, i: vòng trong }, bỏ vòng không khép
export function vongOsm(e) {
  const gan = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05, L = g => g.filter(Boolean).map(p => P(p.lon, p.lat));
  const noi = ws => {
    ws = ws.filter(w => w.length > 1).map(w => [...w]);
    const kq = [];
    while (ws.length) {
      let r = ws.pop(), tiep = true;
      while (tiep && !gan(r[0], r.at(-1))) {
        tiep = false;
        for (let i = 0; i < ws.length; i++) {
          const w = ws[i];
          if (gan(w[0], r.at(-1))) r = r.concat(w.slice(1)); else if (gan(w.at(-1), r.at(-1))) r = r.concat([...w].reverse().slice(1));
          else if (gan(w.at(-1), r[0])) r = w.concat(r.slice(1)); else if (gan(w[0], r[0])) r = [...w].reverse().concat(r.slice(1)); else continue;
          ws.splice(i, 1); tiep = true; break;
        }
      }
      if (r.length > 3 && gan(r[0], r.at(-1))) kq.push(r.slice(0, -1));
    }
    return kq;
  };
  if (e.type === 'way') return { o: noi([L(e.geometry || [])]), i: [] };
  const f = tr => noi((e.members || []).filter(m => m.type === 'way' && m.geometry && (m.role === 'inner') === tr).map(m => L(m.geometry)));
  return { o: f(false), i: f(true) };
}
const daiDuong = E => [[chuan(KHUON_THD)], [chuan(KHUON_ST)], ...DAI_DUONG.map(d => {
  const co = new C.ClipperOffset(2, .25 * S), o = new C.Paths(), H = d.hop;
  for (const e of E) { const t = e.tags || {}; if (e.type !== 'way' || !d.re.test(t.highway || '') || !d.ten.test(t.name || (d.ten.source === '.' ? 'x' : ''))) continue; let l = []; const them = () => { if (l.length > 1) co.AddPath(l.map(toC), C.JoinType.jtRound, C.EndType.etOpenRound); l = []; }; for (const q of e.geometry || []) { const p = q && P(q.lon, q.lat); if (p && p[0] > H[0] && p[0] < H[2] && p[1] > H[1] && p[1] < H[3]) l.push(p); else them(); } them(); }
  co.Execute(o, d.r * S); return o;
})];
export const laNuoc = t => t.natural === 'water' || t.waterway === 'riverbank' || t.waterway === 'dock';

// ---------- tính ----------
function tinh() {
  const [bx0, bz0, bx1, bz1] = W_B, ground = docJ(path.join(CU, 'ground.json')), roads = docJ(path.join(CU, 'roads.json')), bld = docJ(path.join(CU, 'buildings.json')), M = Object.assign({}, ...docJ(path.join(CU, 'meta.json')));
  const trongB = (x, z) => x >= bx0 && x < bx1 && z >= bz0 && z < bz1;
  const theC = giao(hop(veC(THE)), vuong(bx0, bz0, bx1, bz1)), trongThe = tapVong(daGiac(theC)); // cắt theo hộp: raster của lõi (buildSurface) hết đúng ở mép hộp

  // 1. Mặt nước của lõi, raster 5 m trong hình lõi, và khoảng cách tới bờ
  const nuocCu = tapVong(ground.flatMap(t => t.w.map(p => p.map(un)))), R = 5, rw = Math.ceil((bx1 - bx0) / R), rh = Math.ceil((bz1 - bz0) / R), D = new Float32Array(rw * rh);
  for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) D[j * rw + i] = nuocCu(bx0 + (i + .5) * R, bz0 + (j + .5) * R) && trongThe(bx0 + (i + .5) * R, bz0 + (j + .5) * R) ? 1e6 : 0;
  const lan = (q, k, d) => { if (k >= 0 && k < D.length && D[k] + d < D[q]) D[q] = D[k] + d; };
  for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) { const q = j * rw + i; if (i) lan(q, q - 1, R); if (j) { lan(q, q - rw, R); if (i) lan(q, q - rw - 1, R * 1.414); if (i < rw - 1) lan(q, q - rw + 1, R * 1.414); } }
  for (let j = rh - 1; j >= 0; j--) for (let i = rw - 1; i >= 0; i--) { const q = j * rw + i; if (i < rw - 1) lan(q, q + 1, R); if (j < rh - 1) { lan(q, q + rw, R); if (i) lan(q, q + rw - 1, R * 1.414); if (i < rw - 1) lan(q, q + rw + 1, R * 1.414); } }
  const toiBo = (x, z) => trongB(x, z) ? D[Math.floor((z - bz0) / R) * rw + Math.floor((x - bx0) / R)] : -1;

  // 2. Ranh bậc thang: đường ngắn nhất theo cạnh ô 160 m từ cửa Rạch Chiếc (mép đông hình lõi) vòng theo sông Sài Gòn tới mép nam hộp lõi, chỉ đi trên nước, xa bờ
  const gia = (a, b) => { // phạt nặng mỗi mét chạm đất, phạt nhẹ khi gần bờ
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); let s = 0;
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = Math.min(bz1 - .5, Math.max(bz0 + .5, a[1] + (b[1] - a[1]) * k / n)), d = toiBo(x, z); s += d < 0 ? 1e4 : d === 0 ? (CO_TD && !trongThe(x, z) ? 25 : 500) : 1 + Math.max(0, 70 - d) * .15; }
    return s * 2;
  };
  const i0 = Math.ceil(bx0 / O), i1 = Math.floor(bx1 / O), j0 = Math.ceil(bz0 / O), j1 = Math.floor(bz1 / O), kh = (i, j) => i + ',' + j, dst = new Map(), tr = new Map(), cho = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (CO_TD ? j * O < -3700 && i * O < -1000 && toiBo(i * O, j * O) > 0 && !trongThe(i * O, (j - 1) * O) : i * O > 3500 && j * O > -1700 && j * O < -1000 && toiBo(i * O, j * O) > 0 && !trongThe((i + 1) * O, j * O)) { dst.set(kh(i, j), 0); cho.push([i, j]); } // chỗ bắt đầu: hai bên gặp nhau ở mép đông hình lõi
  for (; cho.length;) {
    cho.sort((a, b) => dst.get(kh(...b)) - dst.get(kh(...a)));
    const [i, j] = cho.pop(), d0 = dst.get(kh(i, j));
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = i + a, v = j + b;
      if (u < i0 || u > i1 || v < j0 || v > j1) continue;
      const d = d0 + gia([i * O, j * O], [u * O, v * O]);
      if (d < (dst.get(kh(u, v)) ?? 1e12)) { dst.set(kh(u, v), d); tr.set(kh(u, v), [i, j]); cho.push([u, v]); }
    }
  }
  let cuoi = null, tot = 1e12;
  for (let i = i0; i <= i1; i++) { const d = (dst.get(kh(i, j1)) ?? 1e12) + gia([i * O, j1 * O], [i * O, bz1]); if (d < tot) { tot = d; cuoi = [i, j1]; } }
  const bac = [[cuoi[0] * O, bz1]];
  for (let q = cuoi; q; q = tr.get(kh(...q))) bac.push([q[0] * O, q[1] * O]);
  if (CO_TD) while (bac.at(-1)[1] > (j0 - 2) * O) bac.push([bac.at(-1)[0], bac.at(-1)[1] - O]); else bac.push([Math.ceil(bx1 / O) * O + O, bac.at(-1)[1]]); bac.reverse(); // kéo thẳng ra khỏi hộp bao (có Thủ Đức: ranh vào từ mép bắc, theo giữa sông vòng hết Thanh Đa)
  const ranh = bac.filter((p, k) => !k || k === bac.length - 1 || (bac[k - 1][0] === p[0]) !== (bac[k + 1][0] === p[0])); // bỏ điểm thẳng hàng

  // 3. Ô lõi giữ = loang từ ô (0, 0), không qua ranh, chỉ ô có đất nước của hình lõi. Còn lại trong hộp là tắt
  const chan = new Set();
  for (let k = 1; k < bac.length; k++) { const a = bac[k - 1], b = bac[k]; if (a[0] === b[0]) { const j = Math.floor((a[1] + b[1]) / 2 / O), i = a[0] / O; chan.add(`${i - 1},${j}|${i},${j}`); } else { const i = Math.min(a[0], b[0]) / O, j = a[1] / O; chan.add(`${i},${j - 1}|${i},${j}`); } }
  const oI = [Math.floor(bx0 / O), Math.floor(bx1 / O)], oJ = [Math.floor(bz0 / O), Math.floor(bz1 / O)], tat = new Set(), giuO = new Set([kh(0, 0)]), ngan = [[0, 0]], oV = (i, j) => vuong(i * O, j * O, i * O + O, j * O + O), coThe = (i, j) => dt(giao(theC, oV(i, j))) > 1;
  while (ngan.length) {
    const [i, j] = ngan.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = i + a, v = j + b, x = kh(u, v);
      if (u < oI[0] || u > oI[1] || v < oJ[0] || v > oJ[1] || giuO.has(x) || chan.has(`${kh(i, j)}|${x}`) || chan.has(`${x}|${kh(i, j)}`)) continue;
      if (coThe(u, v)) { giuO.add(x); ngan.push([u, v]); }
    }
  }
  for (let j = oJ[0]; j <= oJ[1]; j++) for (let i = oI[0]; i <= oI[1]; i++) if (!giuO.has(kh(i, j))) tat.add(kh(i, j));
  const oTat = [...tat].map(s => s.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const laLoi = (x, z) => trongThe(x, z) && !tat.has(kh(Math.floor(x / O), Math.floor(z / O)));
  // vùng lõi còn giữ, dạng đa giác
  const loi = tru(theC, oTat.flatMap(o => oV(...o)));

  // 4. Vùng chơi = ba phường + lề + mặt sông kề bên + dải quận 1 + dải cầu, trừ phần lõi giữ
  const phuong = hop(...docTho('ranh.json').map(d => (d.g.type === 'Polygon' ? [d.g.coordinates] : d.g.coordinates).map(p => chuan(p[0].slice(0, -1).map(c => P(c[0], c[1]))))));
  const E = docOsm(), khungN = vuong(-3000, CO_TD ? -11500 : -3200, 11500, 8200);
  const nuoc = hop(...E.filter(e => e.type !== 'node' && laNuoc(e.tags || {})).map(e => { const v = vongOsm(e); return giao(tru(hop(v.o.map(chuan)), v.i.map(chuan)), khungN); }));
  // chỉ lấy sông rộng từ 50 m: co rồi nở để rụng kênh nhỏ ăn sâu vào quận khác
  const song = tru(giao(no(no(giao(nuoc, no(phuong, SONG)), -25), 25.5), nuoc), CAT_KENH.flatMap(q => vuong(...q)));
  let v = hop(no(phuong, LE), no(song, BO), [chuan(DAI_Q1)], DAI_CAU.map(d => chuan(d.p)), ...(CO_TD ? daiDuong(E) : []));
  v = v.filter(p => { const a = C.Clipper.Area(p) / S / S; return a > 0 ? dt(giao([p], phuong)) > 0 : a < -5e4; }); // bỏ mảnh không dính quận 2 (ao, nhánh sông khác), lấp lỗ dưới 5 ha
  v = tru(giao(v, vuong(...MEP)), loi);
  v = tru(C.Clipper.CleanPolygons(v, .6 * S), loi);
  v = v.filter(p => Math.abs(C.Clipper.Area(p)) / S / S > 400);

  const doc = (p, buoc = 4) => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.ceil(l / buoc)); for (let k = 1; k <= n; k++) o.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n]); } return o; };

  // 5. Khối: bỏ khối chỉ dính một mảnh dưới 1.500 m2, cắt luôn mảnh đó khỏi vùng
  const hopBao = ps => { const o = [1e9, 1e9, -1e9, -1e9]; for (const p of ps) for (const q of p) { o[0] = Math.min(o[0], q.X / S); o[1] = Math.min(o[1], q.Y / S); o[2] = Math.max(o[2], q.X / S); o[3] = Math.max(o[3], q.Y / S); } return o; };
  const hb = hopBao(v), khoi = [], bo = [];
  for (let j = Math.floor(hb[1] / K); j <= Math.floor(hb[3] / K); j++) for (let i = Math.floor(hb[0] / K); i <= Math.floor(hb[2] / K); i++) {
    const a = dt(giao(v, vuong(i * K, j * K, i * K + K, j * K + K)));
    if (a > 1500) khoi.push([i, j, Math.round(a)]); else if (a > 0) bo.push(...vuong(i * K, j * K, i * K + K, j * K + K));
  }
  if (bo.length) v = tru(v, bo);
  const vung = daGiac(v).map(p => p.map(r => r.map(q => [+q[0].toFixed(2), +q[1].toFixed(2)]))), laVung = tapVong(vung), chuO = (x, z) => laLoi(x, z) ? 1 : laVung(x, z) ? 2 : 0;
  // vành: khối trong 1,5 km quanh vùng chơi (và quanh lõi), kể cả khối vắt ranh; phần tính = khối trừ vùng trừ lõi
  const co = new Set(khoi.map(k => kh(k[0], k[1]))), quanh = no(v, RONG_VANH), quanhLoi = no(loi, RONG_VANH), vanh = [], vanhLoi = [], qb = hopBao(hop(quanh, quanhLoi));
  for (let j = Math.floor(qb[1] / K); j <= Math.floor(qb[3] / K); j++) for (let i = Math.floor(qb[0] / K); i <= Math.floor(qb[2] / K); i++) {
    const q = vuong(i * K, j * K, i * K + K, j * K + K), ngoai = tru(tru(q, v), loi);
    // khối có dữ liệu mà còn mảnh nhỏ thừa ở mép ngoài thế giới: cũng phải lót nền, không thì thủng một miếng sát mép chơi (trong hộp lõi thì edge.js lót)
    const manh = co.has(kh(i, j)) && !trongB((i + .5) * K, (j + .5) * K); if (dt(ngoai) < (manh ? 20 : 1500)) continue;
    if (dt(giao(ngoai, quanh)) > (manh ? 10 : 2000)) vanh.push([i, j, co.has(kh(i, j)) ? 1 : 0]); else if (dt(giao(ngoai, quanhLoi)) > 2000) vanhLoi.push([i, j, 0]);
  }
  // đường xe của lõi ra khỏi hình lõi rồi quay lại (Hoàng Sa) mà gặp vành thì mép chơi cắt ngang đường: khối đó trả cho lõi tự lo nền như khi không có quận 2
  const maV = new Set(vanh.map(q => kh(q[0], q[1]))), duocDi = (x, z) => chuO(x, z) || (trongB(x, z) && !maV.has(kh(Math.floor(x / K), Math.floor(z / K))));
  for (const r of roads) { if (!(r.v & 1)) continue; const p = doc(un(r.p)), I = p.map(q => duocDi(...q)); if (I[0] && I.at(-1)) p.forEach((q, k) => { if (!I[k] && trongB(...q)) maV.delete(kh(Math.floor(q[0] / K), Math.floor(q[1] / K))); }); }
  for (let k = vanh.length; k--;) if (!vanh[k][2] && !maV.has(kh(vanh[k][0], vanh[k][1]))) vanhLoi.push(vanh.splice(k, 1)[0]);

  // 6. Đồ của lõi cũ phải tắt. Quy tắc chung: chỉ tắt cái nằm TRỌN ngoài lõi giữ và có phần trong vùng mới.
  //    Cạnh có bất kỳ điểm nào trong lõi giữ thì giữ nguyên tới nút cuối (cầu Sài Gòn 1-2, cầu Thủ Thiêm, đầu Nguyễn Hữu Cảnh, Lê Duẩn).
  //    Cạnh thò ra ngoài hình lõi mà vùng mới không phủ tới thì cũng giữ (không ai dựng thay).
  const boDuong = p => { let co = false; for (const q of doc(p)) { const c = chuO(q[0], q[1]); if (c === 1) return false; if (c === 2) co = true; } return co; };
  const boDiem = (x, z) => chuO(x, z) === 2, loc = (a, f) => a.flatMap((o, i) => f(o) ? [i] : []);
  const tam = r => { let a = 0, x = 0, z = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const c = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += c; x += (r[i][0] + r[j][0]) * c; z += (r[i][1] + r[j][1]) * c; } return Math.abs(a) < 1e-6 ? r[0] : [x / a / 3, z / a / 3]; };
  const e = loc(roads, r => boDuong(un(r.p))), eT = new Set(e), cm = (o, k = 0) => boDiem(o[k] / 100, o[k + 1] / 100);
  // ô quận 2 dựng lại trọn, và ô vừa của lõi vừa của quận 2 (chỉ kể phần trong hộp lõi). Ô tắt mà quận 2 không có phần thì KHÔNG ghi:
  // ở đó lõi vẫn tự lo (cầu, đường, nhà nền kéo ra ngoài hình lõi)
  const vH = giao(v, vuong(bx0, bz0, bx1, bz1)), coV = o => dt(giao(vH, oV(...o))) > .5;
  const T = {
    o: oTat.filter(coV), lan: [...giuO].map(s => s.split(',').map(Number)).filter(coV).sort((a, b) => a[1] - b[1] || a[0] - b[0]), e,
    b: loc(bld, b => boDiem(...tam(un(b[3])))),
    tr: loc(M.trees, t => cm(t)),
    sig: loc(M.sig, s => s.a.every(a => eT.has(a[0])) || cm(s.c)),
    // ngoài hợp đồng gốc: các bảng khác của meta.json cũng có phần nằm bên quận 2
    bar: loc(M.bar || [], b => boDuong(un(b[2]))), fb: loc(M.fb || [], f => boDuong(un(f[4]))),
    poi: loc(M.poi, p => cm(p)), bus: loc(M.bus, p => cm(p)), cross: loc(M.cross, p => cm(p)),
    isl: loc(M.isl || [], p => boDiem(...tam(un(p)))), pit: loc(M.pit || [], p => boDiem(...tam(un(p[1])))),
  };

  // 7. Nút nối: cạnh cũ còn giữ mà đầu mút nằm ngoài lõi giữ, trong vùng mới -> cạnh mới phải bắt đầu từ đúng nút này
  const nut = i => [M.node[i * 2] / 100, M.node[i * 2 + 1] / 100], noi = new Map();
  roads.forEach((r, i) => {
    if (eT.has(i)) return;
    for (const [n, cuoiDg] of [[r.a, 0], [r.b, 1]]) {
      const [x, z] = nut(n);
      if (chuO(x, z) !== 2) continue;
      const p = un(r.p), q = cuoiDg ? p.at(-1) : p[0], o = noi.get(n) || { nut: n, x, z, h: 0, canh: [] };
      o.h = r.h ? (cuoiDg ? r.h.at(-1) : r.h[0]) / 100 : 0;
      o.canh.push({ e: i, ten: M.names[r.n], cls: r.c, w: r.w / 100, lan: r.l, chieu: r.o ? (cuoiDg ? 'ra' : 'vao') : 'hai', x: q[0], z: q[1] });
      noi.set(n, o);
    }
  });

  // cạnh cũ còn giữ nhưng thò sang vùng mới: lõi không có nền cho đoạn này (ground.json cắt ở khung), quận 2 phải tô mặt đường
  const canhLo = [];
  roads.forEach((r, i) => {
    if (eT.has(i)) return;
    let d = null;
    const o = { e: i, ten: M.names[r.n], t: r.t || 0, w: r.w / 100, doan: [] };
    const p = doc(un(r.p), 2), co = p.map(q => chuO(q[0], q[1]) === 2), du = Math.ceil(r.w / 400) + 1; // lấy dư nửa bề rộng đường mỗi đầu: ranh cắt chéo đường thì mặt nhựa vẫn kín tới ranh (nơi dùng tự cắt theo vùng)
    p.forEach((q, k) => { if (co.slice(Math.max(0, k - du), k + du + 1).includes(true)) { if (!d) o.doan.push(d = []); d.push([+q[0].toFixed(2), +q[1].toFixed(2)]); } else d = null; });
    if (o.doan.length) canhLo.push(o);
  });

  // 8. Cửa ra: chỗ đường xe cắt mép ngoài của vùng (để đặt rào, biển hết đường, chỗ quay đầu)
  const cuaRa = [];
  for (const w of E) {
    const t = w.tags || {};
    if (w.type !== 'way' || !/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)(_link)?$/.test(t.highway || '') || !w.geometry) continue;
    const p = doc(w.geometry.filter(Boolean).map(q => P(q.lon, q.lat)), 3);
    for (let i = 1; i < p.length; i++) {
      const a = chuO(...p[i - 1]), b = chuO(...p[i]);
      if (!((a === 2 && b === 0) || (a === 0 && b === 2))) continue;
      const ra = a === 2, [q, s] = ra ? [p[i - 1], p[i]] : [p[i], p[i - 1]], l = Math.hypot(s[0] - q[0], s[1] - q[1]) || 1;
      cuaRa.push({ id: w.id, hw: t.highway, ten: t.name || '', x: +q[0].toFixed(1), z: +q[1].toFixed(1), ux: +((s[0] - q[0]) / l).toFixed(3), uz: +((s[1] - q[1]) / l).toFixed(3), mc: t.oneway === 'yes' ? (ra ? 'ra' : 'vao') : 'hai', cau: t.bridge ? 1 : 0 });
    }
  }
  const tong = [Math.min(hb[0], bx0), Math.min(hb[1], bz0), Math.max(hb[2], bx1), Math.max(hb[3], bz1)];
  return { wb: [Math.floor(tong[0] / K) * K, Math.floor(tong[1] / K) * K, Math.ceil(tong[2] / K) * K, Math.ceil(tong[3] / K) * K], vung, loi: daGiac(loi), phuong: daGiac(phuong), ranh, tat: T, khoi, vanh, vanhLoi, noi: [...noi.values()], canhLo, cuaRa };
}

const NGUON = [TAY, ...['ranh.json', 'osm.json', 'osm-q1.json', 'osm-vanh.json'].map(f => path.join(GON, f)), path.join(BU, 'osm.json'), ...(CO_TD ? ['ranh.json', 'osm.json', 'osm-vanh.json'].map(f => path.join(TD, f)) : []), ...['ground.json', 'roads.json', 'buildings.json', 'meta.json'].map(f => path.join(CU, f))];
const DEM = path.join(GOC, 'tools/.tam/q2/vung.json'), dau = NGUON.map(f => { const s = fs.statSync(f); return path.basename(f) + ':' + s.size + ':' + Math.round(s.mtimeMs); }).join('|');
let V = null;
try { const d = docJ(DEM); if (d.dau === dau) V = d; } catch { /* chưa có */ }
if (!V || process.argv[1] === TAY) { V = { dau, ...tinh() }; fs.mkdirSync(path.dirname(DEM), { recursive: true }); fs.writeFileSync(DEM + '.' + process.pid, JSON.stringify(V)); fs.renameSync(DEM + '.' + process.pid, DEM); }

// ---------- xuất ----------
export const WB = V.wb;            // khung thế giới mới, bội số 480: [x0, z0, x1, z1]
export const VUNG = V.vung;        // phần của quận 2 (ĐÃ trừ lõi giữ): [[ngoài, lỗ...], ...]
export const LOI = V.loi;          // phần lõi cũ còn giữ, cùng dạng
export const PHUONG = V.phuong;    // hợp ba phường, đúng ranh hành chính
export const RANH = V.ranh;        // đường bậc thang giữa sông, từ cửa Rạch Chiếc tới mép nam hộp lõi
export const TAT = V.tat;          // { o:[[i,j]], lan:[[i,j]], e, b, tr, sig, bar, fb, poi, bus, cross, isl, pit }: ô quận 2 dựng trọn, ô lẫn hai bên, chỉ số trong mảng của lõi phải tắt
export const KHOI = V.khoi;        // [[i, j, m2 vùng trong khối]]: khối có dữ liệu chi tiết (n:0)
export const VANH = V.vanh;        // [[i, j, 1 nếu khối này cũng có trong KHOI]]: cảnh xa n:1, chỉ phần ngoài vùng (xem phanVanh)
export const VANH_LOI = V.vanhLoi; // [[i, j, 0]]: vành quanh lõi cũ, xa vùng mới hơn 1,5 km (tuỳ chọn)
export const NOI = V.noi;          // nút cũ mà cạnh mới phải nối vào: { nut, x, z, h, canh:[{ e, ten, cls, w, lan, chieu, x, z }] }
export const CANH_LO = V.canhLo;   // cạnh cũ còn giữ có đoạn nằm trên đất quận 2: { e, ten, t (kiểu cầu cũ, 0 = mặt đất), w, doan:[[x, z]...][] }
export const CUA_RA = V.cuaRa;     // đường xe cắt mép ngoài vùng: { id, hw, ten, x, z, ux, uz, mc:'ra'|'vao'|'hai', cau }

const trongTheN = tapVong(LOI), TAT_O = new Set(TAT.o.map(o => o[0] * 4096 + o[1])), trongV = tapVong(VUNG);
// thuộc lõi: trong hình lõi còn giữ và ô 160 m không bị tắt
export const cuaLoi = (x, z) => trongTheN(x, z) && !TAT_O.has(Math.floor(x / O) * 4096 + Math.floor(z / O));
// thuộc quận 2 (gồm mặt sông và dải nối quận 1)
export const trongVung = (x, z) => trongV(x, z) && !cuaLoi(x, z);
// 1 = lõi, 2 = quận 2, 0 = ngoài hai phần này (vành, hoặc nền edge.js lót trong hộp lõi)
export const chu = (x, z) => cuaLoi(x, z) ? 1 : trongV(x, z) ? 2 : 0;
export const khoiCua = (x, z) => [Math.floor(x / K), Math.floor(z / K)];
export const hopKhoi = (i, j) => [i * K, j * K, i * K + K, j * K + K];
const hinh = (i, j) => vuong(...hopKhoi(i, j));
let cV = null, cL = null;
// phần vùng chơi trong khối; phần vành trong khối (khối trừ vùng trừ lõi): danh sách đa giác, mét
export const phanVung = (i, j) => daGiac(giao(cV ??= veC(VUNG), hinh(i, j)));
export const phanVanh = (i, j) => daGiac(tru(tru(hinh(i, j), cV ??= veC(VUNG)), cL ??= veC(LOI)));

// ---------- chạy trực tiếp: in bảng kiểm ----------
if (process.argv[1] === TAY) {
  const km2 = ps => (ps.reduce((s, p) => s + dt(veC([p])), 0) / 1e6).toFixed(2);
  console.log('khung mới', WB, '| vùng', km2(VUNG), 'km2,', VUNG.length, 'mảnh,', VUNG.flat(2).length, 'đỉnh | lõi giữ', km2(LOI), 'km2');
  console.log('khối', KHOI.length, '| vành', VANH.length, '(vắt ranh', VANH.filter(k => k[2]).length + ') | vành quanh lõi', VANH_LOI.length);
  console.log('tắt:', Object.entries(TAT).map(([k, v]) => k + ' ' + v.length).join(', '));
  console.log('ranh bậc thang', RANH.map(p => p.map(v => +v.toFixed(1)).join(',')).join(' > '));
  // ranh phải nằm trên nước: đo từng mét theo ground.json, chỉ xét chỗ một bên là đất lõi giữ (ra ngoài hình lõi thì ground.json không có gì)
  const g = docJ(path.join(CU, 'ground.json')), nuoc = tapVong(g.flatMap(t => t.w.map(p => p.map(un))));
  let tong = 0, dat = 0;
  for (let k = 1; k < RANH.length; k++) { const a = RANH[k - 1], b = RANH[k], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n; for (let i = 0; i < n; i++) { const x = a[0] + dx * (i + .5), z = a[1] + dz * (i + .5); const A = [x - dz * .7, z + dx * .7], B = [x + dz * .7, z - dx * .7]; if (!cuaLoi(...A) && !cuaLoi(...B)) continue; tong++; if ([A, B].some(q => cuaLoi(...q) && !nuoc(...q))) { dat++; if (dat < 6) console.log('  chạm đất', x.toFixed(1), z.toFixed(1)); } } }
  console.log('ranh dài', tong, 'm, chạm đất', dat, 'm');
  console.log('nút nối', NOI.length); for (const n of NOI) console.log('  ', n.nut, n.x, n.z, 'cao', n.h, n.canh.map(c => `${c.e} ${c.ten} ${c.chieu}`).join(' | '));
  console.log('cạnh cũ thò sang', CANH_LO.map(c => `${c.e} ${c.ten} t${c.t}`).join(' | '));
  const lon = CUA_RA.filter(c => /^(motor|trunk|prim|second|tert)/.test(c.hw)); console.log('cửa ra', CUA_RA.length, 'đường lớn', lon.length); for (const c of lon) console.log('  ', c.hw, c.ten, c.x, c.z, c.mc, c.cau ? 'TRÊN CẦU' : '');
}
