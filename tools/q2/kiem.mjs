// Kiểm dữ liệu quận 2 đã xuất (game/data/q2/) và dữ liệu thô rút gọn (data/q2/). Có lỗi thì thoát mã 1.
//
//   node tools/q2/kiem.mjs [--ra=thư mục] [--diem=100000]
//
// Không dùng lại kết quả trung gian: đọc đúng các file game sẽ nạp.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TAT, KHOI, VANH, K, O, W_B, WB, chu, phanVung, trongVung, un } from './vung.mjs';
import { CE, LE, NR, docJ, docMeta, dauLoi, NHAY } from './xuat.mjs';
import { GON, CO_TD } from './tho.mjs';

const GOC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), CU = path.join(GOC, 'game/data');
const co = (t, m) => process.argv.find(a => a.startsWith(`--${t}=`))?.slice(t.length + 3) ?? m, RA = path.resolve(co('ra', path.join(CU, 'q2'))), DIEM = +co('diem', 100000);
let hong = 0; const loi = new Map();
const sai = (nhom, s) => { const L = loi.get(nhom) || loi.set(nhom, []).get(nhom); L.push(s); };
const xong = (ten, nhom, them = '') => { const L = loi.get(nhom) || []; if (L.length) hong++; console.log((L.length ? 'HỎNG ' : 'đạt  ') + ten + (them ? ': ' + them : '') + (L.length ? ` | ${L.length} lỗi, ví dụ: ${L.slice(0, 5).join(' ; ')}` : '')); };
const gz = b => zlib.gzipSync(b, { level: 9 }).length, nguyen = v => Number.isInteger(v), dt = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a) / 2; };
const trong = (rings, x, z) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

const T = docJ(path.join(RA, 'toan.json')), M = docMeta(), roadsCu = docJ(path.join(CU, 'roads.json')), bldCu = docJ(path.join(CU, 'buildings.json')), khoi = new Map();
for (const [i, j] of T.khoi) { const f = path.join(RA, 'k', `${i}_${j}.json`); if (!fs.existsSync(f)) { sai('khoi', 'thiếu file ' + i + '_' + j); continue; } const b = fs.readFileSync(f), k = JSON.parse(b); k.gz = gz(b); khoi.set(i + ',' + j, k); if (k.i !== i || k.j !== j) sai('khoi', 'i, j trong file sai ' + i + '_' + j); }
{ // danh sách khối
  const thuc = fs.readdirSync(path.join(RA, 'k')); if (thuc.length !== T.khoi.length) sai('khoi', `có ${thuc.length} file, toan.khoi ghi ${T.khoi.length}`);
  if (JSON.stringify(T.khoi) !== JSON.stringify(KHOI.map(q => [q[0], q[1]]))) sai('khoi', 'khác KHOI của vung.mjs'); if (T.thu) sai('khoi', 'còn cờ dữ liệu thử');
  xong('danh sách khối', 'khoi', T.khoi.length + ' khối');
}

// ---------- chỉ số ----------
{
  const nN = M.node.length / 2 + T.node.length / 2, nE = roadsCu.length + T.roads.length, nT = M.names.length + T.names.length, nS = M.sn.length + T.sn.length, e = s => sai('chiso', s);
  const nut = i => i * 2 < M.node.length ? [M.node[i * 2] / 100, M.node[i * 2 + 1] / 100] : [T.node[i * 2 - M.node.length] / 100, T.node[i * 2 - M.node.length + 1] / 100];
  if (JSON.stringify(T.loi) !== JSON.stringify(dauLoi(M))) e('dấu của lõi khác: ' + T.loi);
  if (T.node.length % 2 || !T.node.every(nguyen)) e('node lẻ hoặc không nguyên');
  // nút gộp (cụm nút OSM sát nhau) có thể lệch vài mét so với đầu tuyến, bản cũ cũng vậy (tới 4,75 m)
  T.roads.forEach((r, i) => {
    const p = un(r.p); if (!(r.a >= 0 && r.a < nN && r.b >= 0 && r.b < nN)) return e('cạnh ' + i + ' nút ' + r.a + ',' + r.b);
    if (!(r.n >= 0 && r.n < nT)) e('cạnh ' + i + ' tên ' + r.n); if (!T.kd[r.q]) e('cạnh ' + i + ' kd ' + r.q); if (p.length < 2 || !r.p.every(nguyen)) e('cạnh ' + i + ' tuyến'); if (r.t && (!r.h || r.h.length !== p.length || !r.h.every(nguyen))) e('cạnh ' + i + ' cao độ'); if (!(r.w > 100 && r.w < 4000)) e('cạnh ' + i + ' rộng ' + r.w);
    for (const [n, q] of [[r.a, p[0]], [r.b, p.at(-1)]]) { const m = nut(n), d = Math.hypot(m[0] - q[0], m[1] - q[1]); if (d > 6) e(`cạnh ${i} đầu cách nút ${n} ${d.toFixed(2)} m`); }
  });
  const tatE = new Set(TAT.e); for (const s of T.sig) for (const [c, dau] of s.a) if (!(c >= 0 && c < nE) || tatE.has(c) || ![0, 1].includes(dau)) e('đèn trỏ cạnh ' + c);
  for (const [c, h] of T.cu) if (!roadsCu[c] || un(roadsCu[c].p).length !== h.length) e('cu ' + c);
  const dai = { o: null, lan: null, e: roadsCu.length, b: bldCu.length, tr: M.trees.length, sig: M.sig.length, bar: M.bar.length, fb: M.fb.length, poi: M.poi.length, bus: M.bus.length, cross: M.cross.length, isl: M.isl.length, pit: M.pit.length };
  for (const k in dai) if (!Array.isArray(T.tat[k])) e('thiếu tat.' + k); else if (dai[k] !== null && T.tat[k].some(v => !(v >= 0 && v < dai[k]))) e('tat.' + k + ' vượt mảng cũ');
  for (const c of T.cua) if (!(c[1] >= M.sn.length && c[1] < nS) || Math.abs(Math.hypot(c[4], c[5]) - 1) > .01 || chu(c[2], c[3]) !== 2) e('cửa ' + JSON.stringify(c));
  if (T.kd.some(k => k.cay)) e('kd.cay khác null: hàng cây sẽ trồng hai lần'); for (const p of T.poi) if (chu(p[0] / 100, p[1] / 100) !== 2) e('địa điểm ngoài vùng ' + p[2]); else if (NHAY(p[2], p[3])) e('điểm nhạy cảm ' + p[2]); for (const s of T.sn) if (NHAY(s)) e('biển nhạy cảm ' + s); for (const k of khoi.values()) for (const b of k.b) if (b[5] && NHAY(b[5])) e('tên nhà nhạy cảm ' + b[5]);
  let nb = 0, nt = 0;
  for (const k of khoi.values()) {
    const ten = k.i + '_' + k.j, X = k.i * K, Z = k.j * K, xa = p => p.some(q => q[0] < X - 400 || q[0] > X + K + 400 || q[1] < Z - 400 || q[1] > Z + K + 400);
    for (const t of k.t) if (Math.floor(t.i / 3) !== k.i || Math.floor(t.j / 3) !== k.j) e(ten + ' ô lạc ' + t.i + ',' + t.j); if (new Set(k.t.map(t => t.i + ',' + t.j)).size !== k.t.length) e(ten + ' ô trùng');
    for (const b of k.b) { nb++; const p = un(b[3]); if (!(b[0] >= 0 && b[0] <= 14) || !(b[1] > 0 && b[1] < 5000) || p.length < 3 || xa(p) || !b[3].every(nguyen)) e(ten + ' nhà ' + JSON.stringify(b).slice(0, 80)); for (const f of b[4] || []) if (!(f[0] >= 0 && f[0] < p.length)) e(ten + ' mặt tiền ' + f); if (b[6] !== -1 && !(b[6] >> 1 >= M.sn.length && b[6] >> 1 < nS)) e(ten + ' sn ' + b[6]); if (b[7] !== -1 && !T.kn[b[7]]) e(ten + ' kn ' + b[7]); }
    for (const t of k.tr) { nt++; if (!(t[3] >= 0 && t[3] <= 9) || Math.floor(t[0] / 100 / K) !== k.i || Math.floor(t[1] / 100 / K) !== k.j) e(ten + ' cây ' + t); }
    for (const v of k.veg) if (!(v[0] >= 0 && v[0] <= 9) || !(v[1] > 0) || xa(un(v[2]))) e(ten + ' mảng cây ' + v[0]); for (const v of k.bar) if (!nguyen(v[0]) || xa(un(v[2]))) e(ten + ' rào'); for (const v of k.bo) if (!(v[0] >= 0 && v[0] <= 3) || xa(un(v[1]))) e(ten + ' bờ');
  }
  const G = docJ(path.join(RA, 'moc.json')); if (new Set(G.map(m => m.id)).size !== G.length) e('moc.json trùng id'); for (const m of G) if (![m.x, m.z, m.r].every(Number.isFinite)) e('mốc ' + m.id);
  xong('chỉ số', 'chiso', `nút ${nN}, cạnh ${nE}, tên ${nT}, biển ${nS}, nhà ${nb}, cây lẻ ${nt}, mốc ${G.length}`);
}

// ---------- ai dựng chỗ nào ----------
{ // cuaLoi của game (data.js) chỉ có hộp lõi, tat.o, tat.lan, danh sách khối: phải ra đúng ranh của vung.mjs, lệch là chỗ trống hoặc hai lớp chồng nhau. Lưới 7 m
  const o = new Set(T.tat.o.map(String)), lan = new Set((T.tat.lan || []).map(String)), kh = new Set(T.khoi.map(String)), f = Math.floor; let n = 0;
  const loi = (x, z) => { if (!(x >= W_B[0] && x < W_B[2] && z >= W_B[1] && z < W_B[3])) return !kh.has(f(x / K) + ',' + f(z / K)); const k = f(x / O) + ',' + f(z / O); return o.has(k) ? false : lan.has(k) ? !trongVung(x, z) : true; };
  for (let x = WB[0] + 3; x < WB[2]; x += 7) for (let z = WB[1] + 3; z < WB[3]; z += 7) { const c = chu(x, z); if (!c) continue; n++; if (loi(x, z) !== (c === 1)) sai('chu', (c === 1 ? 'lõi bị bỏ ' : 'quận 2 bị coi là lõi ') + x + ',' + z); }
  xong('chia phần lõi, quận 2 trong game khớp ranh', 'chu', n + ' điểm');
}

// ---------- diện tích ô ----------
{
  let tong = 0, can = 0, lech = 0; const C = 100, tr = T.tr.map(p => p.map(un));
  // máng hầm hở: đếm theo ô 0,5 m trong từng ô nền
  const mang = new Map(); for (const p of tr) { const X = p[0].map(q => q[0]), Z = p[0].map(q => q[1]); for (let x = Math.floor(Math.min(...X)) + .25; x < Math.max(...X); x += .5) for (let z = Math.floor(Math.min(...Z)) + .25; z < Math.max(...Z); z += .5) if (trong(p, x, z)) { const k = Math.floor(x / O) + ',' + Math.floor(z / O); mang.set(k, (mang.get(k) || 0) + .25); } }
  for (const k of khoi.values()) {
    const muc = phanVung(k.i, k.j).reduce((s, p) => s + dt(p[0]) - p.slice(1).reduce((a, r) => a + dt(r), 0), 0); let co = 0;
    for (const t of k.t) { let o = mang.get(t.i + ',' + t.j) || 0; for (const l of ['l', 'u', 'c', 'w']) for (const p of t[l]) o += p.reduce((s, r, i) => s + (i ? -1 : 1) * dt(un(r)), 0); co += o; if (o > O * O * 1.005) sai('dientich', `ô ${t.i},${t.j} thừa ${(o - O * O).toFixed(0)} m2`); }
    tong += co; can += muc; const d = Math.abs(co - muc); lech = Math.max(lech, d / Math.max(muc, C)); if (d > Math.max(60, muc * .005)) sai('dientich', `khối ${k.i}_${k.j}: ${co.toFixed(0)} so với ${muc.toFixed(0)} m2`);
  }
  xong('diện tích ô (đất + bụi + công trường + nước + máng hầm)', 'dientich', `${(tong / 1e6).toFixed(3)} km2, vùng ${(can / 1e6).toFixed(3)} km2, khối lệch nhất ${(lech * 100).toFixed(2)} %`);
}

// ---------- raster ----------
const trang = new Map();
{
  const MA = new Set([0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12]), dem = {};
  for (const [kk, k] of khoi) { const b = Buffer.from(k.s, 'base64'), g = new Uint8Array(NR * NR); let n = 0; for (let i = 0; i + 1 < b.length; i += 2) { if (!MA.has(b[i]) || !b[i + 1]) sai('raster', kk + ' mã ' + b[i] + ' dài ' + b[i + 1]); g.fill(b[i], n, n + b[i + 1]); n += b[i + 1]; dem[b[i]] = (dem[b[i]] || 0) + b[i + 1]; } if (n !== NR * NR) sai('raster', kk + ' có ' + n + ' ô'); trang.set(kk, g); }
  xong('raster đủ ô, đúng mã', 'raster', Object.entries(dem).map(q => q.join(':')).join(' '));
  let cap = 0, o = 0; const N = K / CE; // lề: so mọi ô nằm trong cả hai trang của khối kề (8 hướng, xét một nửa)
  for (const [kk, g] of trang) { const [i, j] = kk.split(',').map(Number); for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const h = trang.get((i + a) + ',' + (j + b)); if (!h) continue; cap++; let s = 0; for (let y = Math.max(0, b * N); y < Math.min(NR, NR + b * N); y++) for (let x = Math.max(0, a * N); x < Math.min(NR, NR + a * N); x++) { o++; if (g[y * NR + x] !== h[(y - b * N) * NR + x - a * N]) s++; } if (s) sai('le', `${kk} với ${i + a},${j + b}: ${s} ô`); } }
  xong('lề hai khối kề trùng nhau', 'le', `${cap} cặp, ${o} ô`);
}
{ // so với đa giác tại điểm ngẫu nhiên, bằng phép thử điểm trong đa giác (không dùng lại hàm tô)
  const OL = 40, luoi = new Map(), them = (hang, rings) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of rings[0]) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } const q = { hang, rings }; for (let i = Math.floor(a / OL); i <= Math.floor(c / OL); i++) for (let j = Math.floor(b / OL); j <= Math.floor(d / OL); j++) { const k = i * 65536 + j; (luoi.get(k) || luoi.set(k, []).get(k)).push(q); } };
  const HANG = ['l', 'g', 'u', 'c', 'w', 's', 'r', 'm'], MA = [0, 4, 11, 12, 5, 2, 1, 3, 10, 6]; // lớp sau đè lớp trước
  for (const k of khoi.values()) { for (const t of k.t) HANG.forEach((l, i) => t[l].forEach(p => them(i, p.map(un)))); for (const b of k.b) if (b[0] !== 9) them(9, [un(b[3])]); } for (const p of T.tr) them(8, p.map(un));
  const ma = (x, z) => { let h = -1; for (const q of luoi.get(Math.floor(x / OL) * 65536 + Math.floor(z / OL)) || []) if (q.hang > h && trong(q.rings, x, z)) h = q.hang; return h < 0 ? 9 : MA[h]; };
  let s = 20260323; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const KS = [...khoi.keys()]; let n = 0, tam = 0, diem = 0; const sai2 = {};
  while (n < DIEM) {
    const kk = KS[r() * KS.length | 0], [i, j] = kk.split(',').map(Number), x = (i + r()) * K, z = (j + r()) * K; if (chu(x, z) !== 2) continue; n++;
    const a = Math.floor((x - i * K) / CE), b = Math.floor((z - j * K) / CE), v = trang.get(kk)[(b + LE) * NR + a + LE], w = v === 7 ? 0 : v, m = ma(i * K + (a + .5) * CE, j * K + (b + .5) * CE);
    if (m === w) tam++; else { const k = w + '>' + m; sai2[k] = (sai2[k] || 0) + 1; } if (ma(x, z) === w) diem++;
  }
  if (tam / n < .995) sai('khop', (tam / n * 100).toFixed(3) + ' %');
  xong(`raster khớp đa giác ở ${n} điểm ngẫu nhiên`, 'khop', `${(tam / n * 100).toFixed(3)} % tại tâm ô chứa điểm; ${(diem / n * 100).toFixed(2)} % tại đúng điểm (khác nhau do ô 0,75 m ở mép)` + (Object.keys(sai2).length ? ' | lệch (raster>đa giác) ' + JSON.stringify(sai2) : ''));
}

// ---------- dốc hầm hở ----------
{ // đi dọc tim mọi cạnh t = 4 sâu quá 1,3 m, 3 m một mẫu, thêm hai mép lòng đường: không lớp nền nào (đường, hè, dải, cỏ, đất, bụi...) được nằm đè lên, nếu không nhìn từ mặt đất là bãi cỏ liền
  const L = new Map(); let n = 0; for (const k of khoi.values()) for (const t of k.t) for (const l of ['r', 's', 'm', 'g', 'a', 'l', 'u', 'c', 'w']) for (const p of t[l] || []) { const v = p.map(un), k2 = t.i + ',' + t.j; (L.get(k2) || L.set(k2, []).get(k2)).push([l, v]); }
  T.roads.forEach((e, i) => { if (e.t !== 4) return; const p = un(e.p); let s = 1.5; for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; s < l; s += 3) { if (e.h[k - 1] + (e.h[k] - e.h[k - 1]) * s / l > -130) continue; for (const o of [0, -1, 1]) { const w = o * (e.w / 200 - .2), x = a[0] + ux * s - uz * w, z = a[1] + uz * s + ux * w; n++; const d = (L.get(Math.floor(x / O) + ',' + Math.floor(z / O)) || []).find(q => trong(q[1], x, z)); if (d) sai('doc', `lớp ${d[0]} tại ${x | 0},${z | 0} (${T.names[e.n - M.names.length] || M.names[e.n] || ''})`); } } s -= l; } });
  xong('lòng dốc hầm hở không bị nền phủ', 'doc', n + ' mẫu');
}

// ---------- tường cắt ngang lòng đường ----------
{ // dựng lại tường va chạm như q2/tho.js (nhà, dải giữa, mép nước; hàng rào thì street.js tự chừa chỗ có mặt đường) rồi đi dọc mọi cạnh 1 m một mẫu: cả bề ngang lòng đường đều chạm tường là bịt. Mốc và lan can cầu không có ở đây, xem kiem-duong.mjs mục 10
  const C = 8, G = new Map(), them = (a, b, y0, y1) => { for (let i = Math.floor(Math.min(a[0], b[0]) / C); i <= Math.floor(Math.max(a[0], b[0]) / C); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / C); j <= Math.floor(Math.max(a[1], b[1]) / C); j++) { const k = i * 65536 + j; (G.get(k) || G.set(k, []).get(k)).push([a, b, y0, y1]); } };
  const vong = (r, y0, y1) => r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (const k of [0, 1]) if (a[k] === b[k] && Math.abs(a[k] / O - Math.round(a[k] / O)) < 1e-4) return; them(a, b, y0, y1); }); // bỏ mép cắt ô 160 m như onB
  for (const k of khoi.values()) { for (const b of k.b) if (b[0] !== 9) vong(un(b[3]), -1, b[1] / 10); for (const t of k.t) { for (const p of t.m) for (const r of p) vong(un(r), -1, .9); for (const p of t.w) for (const r of p) vong(un(r), -3, .2); } }
  const cham = (x, z, y, r) => [[-r, -r], [-r, r], [r, -r], [r, r]].some(([i, j]) => (G.get(Math.floor((x + i) / C) * 65536 + Math.floor((z + j) / C)) || []).some(([a, b, y0, y1]) => { if (y + .3 < y0 || y > y1) return false; const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < r; })); let n = 0;
  T.roads.forEach((e, i) => { if (e.c < 1) return; const p = un(e.p), w = e.w / 100, r = e.v & 1 && !(e.c === 1 && w < 5) ? .95 : .42; let s = 1, truoc = false; for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (; s < l; s++) { const x = a[0] + ux * s, z = a[1] + uz * s, y = e.h ? (e.h[k - 1] + (e.h[k] - e.h[k - 1]) * s / l) / 100 : 0; if (chu(x, z) !== 2) continue; n++; let ho = false; for (let o = 0; o <= w / 2 - r * .6 && !ho; o += .3) ho = !cham(x - uz * o, z + ux * o, y, r) || !cham(x + uz * o, z - ux * o, y, r); if (!ho && !truoc) sai('ngang', `cạnh ${i} ${T.names[e.n - M.names.length] || ''} cấp ${e.c} tại ${x | 0},${z | 0} cao ${y.toFixed(1)}`); truoc = !ho; } s -= l; } });
  xong('không có tường cắt ngang lòng đường', 'ngang', n + ' mẫu, cấp 1 trở lên');
}

// ---------- cảnh xa ----------
{
  const x = docJ(path.join(RA, 'xa.json')), b = fs.readFileSync(path.join(RA, 'xa.bin')), N = x.khoi.reduce((s, k) => s + k.c, 0), cay = x.khoi.filter(k => k.cay !== undefined), het = cay.length ? Math.max(...cay.map(k => k.cay + 24 * 24 * 2)) : N * 14;
  if (b.length !== Math.max(N * 14, het)) sai('xa', `xa.bin ${b.length} byte, cần ${Math.max(N * 14, het)}`); for (const k of cay) if (k.cay < N * 14) sai('xa', 'lưới cây đè hộp nhà');
  for (let i = 0; i < N; i++) { const t = b[12 * N + i], m = b[13 * N + i] & 31; if (!x.mau[t] || !x.mau[m]) { sai('xa', 'hộp ' + i + ' màu ' + t + ',' + m); break; } }
  const n0 = new Set(x.khoi.filter(k => !k.n).map(k => k.i + ',' + k.j)), n1 = new Set(x.khoi.filter(k => k.n).map(k => k.i + ',' + k.j)); for (const q of KHOI) if (!n0.has(q[0] + ',' + q[1])) sai('xa', 'thiếu khối xa ' + q[0] + ',' + q[1]); for (const q of VANH) if (!n1.has(q[0] + ',' + q[1])) sai('xa', 'thiếu vành ' + q[0] + ',' + q[1]);
  xong('cảnh xa', 'xa', `${N} hộp nhà, ${n0.size} khối trong, ${n1.size} khối vành, đường vành ${x.duong.length}`);
}

// ---------- cỡ ----------
{
  const L = [...khoi.entries()].map(([k, v]) => [v.gz, k]).sort((a, b) => b[0] - a[0]); for (const q of L) if (q[0] > 150e3) sai('co', `khối ${q[1]} ${(q[0] / 1e3).toFixed(0)} KB`);
  const dau = ['toan.json', 'xa.json', 'xa.bin'].map(f => [f, gz(fs.readFileSync(path.join(RA, f)))]), t = dau.reduce((s, q) => s + q[1], 0); if (t > (CO_TD ? 4.4e6 : 2.5e6)) sai('co', 'nạp đầu ' + (t / 1e6).toFixed(2) + ' MB');
  let th = 0; for (const f of fs.readdirSync(GON)) { const n = fs.statSync(path.join(GON, f)).size; th += n; if (n > 45e6) sai('co', f + ' ' + (n / 1e6).toFixed(1) + ' MB'); } if (th > 60e6) sai('co', 'data/q2 ' + (th / 1e6).toFixed(1) + ' MB');
  xong('cỡ (gzip)', 'co', `khối lớn nhất ${(L[0][0] / 1e3).toFixed(0)} KB (${L[0][1]}), trung vị ${(L[L.length >> 1][0] / 1e3).toFixed(0)} KB, cả thảy ${(L.reduce((s, q) => s + q[0], 0) / 1e6).toFixed(1)} MB; nạp đầu ${(t / 1e6).toFixed(2)} MB (${dau.map(q => q[0] + ' ' + (q[1] / 1e3).toFixed(0) + ' KB').join(', ')}); data/q2 ${(th / 1e6).toFixed(1)} MB`);
}

// ---------- chuỗi liên hệ ----------
{
  const MAU = [/https?:|www\./i, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, /(?:\+84|\b0)[\s.-]?\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/, /\b1[89]00[\s.-]?\d{2,4}(?:[\s.-]?\d{2,4})?\b/, /\b[\w-]+\.(?:com|net|org|vn)\b/i, /[A-Z]:[\\/]/]; let n = 0;
  const xem = (f, v) => { if (typeof v === 'string') { n++; if (v.length < 2000) for (const m of MAU) if (m.test(v)) sai('lienhe', f + ' "' + v.slice(0, 60) + '"'); } else if (v && typeof v === 'object') for (const k in v) { if (/^(phone|email|website|contact|fax|url)\b/i.test(k)) sai('lienhe', f + ' khoá ' + k); xem(f, v[k]); } };
  for (const f of ['toan.json', 'moc.json', 'xa.json']) xem(f, docJ(path.join(RA, f))); for (const k of khoi.values()) xem('k/' + k.i + '_' + k.j, { ...k, s: '' }); for (const f of fs.readdirSync(GON)) if (/json$/.test(f)) xem('data/q2/' + f, docJ(path.join(GON, f)));
  xong('không có số điện thoại, email, đường dẫn', 'lienhe', n + ' chuỗi');
}

// ---------- bản cũ không đổi ----------
{
  const F = ['tools/build.mjs', ...['meta', 'roads', 'ground', 'buildings'].map(f => `game/data/${f}.json`)]; let ghi = F.length + ' file';
  // đang ghép dở (chưa commit merge) thì lõi phải giống nhánh được ghép vào
  const git = (...a) => execFileSync('git', ['-C', GOC, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); let so = 'HEAD'; try { so = git('rev-parse', '-q', '--verify', 'MERGE_HEAD'); } catch { /* không ghép */ }
  try { const s = git('diff', '--name-only', so, '--', ...F); if (s) sai('cu', s.replace(/\n/g, ', ')); } catch { ghi = 'bỏ qua: không gọi được git'; }
  xong('build.mjs và bốn file dữ liệu lõi không đổi so với git', 'cu', ghi);
}
console.log(hong ? `\n${hong} mục HỎNG` : '\nmọi mục đạt'); process.exit(hong ? 1 : 0);
