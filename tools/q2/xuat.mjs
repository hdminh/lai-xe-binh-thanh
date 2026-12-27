// Gộp duong.json, nen.json, nha.json (tools/.tam/q2/) thành dữ liệu game đọc: game/data/q2/{toan.json, moc.json, k/<i>_<j>.json}.
// Định dạng: THIET-KE.md mục 3. xa.json, xa.bin do xa.mjs ghi.
//
//   node tools/q2/xuat.mjs [--ra=thư mục]
//
// Mặt sàn (raster) được tô một lần cho cả thế giới rồi mới cắt theo khối, nên lề hai khối kề luôn trùng nhau, kể cả sát lõi cũ.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CO_TD } from './tho.mjs';
import { WB, VUNG, LOI, TAT, KHOI, K, P, chu, docOsm, un } from './vung.mjs';

const TAY = fileURLToPath(import.meta.url), DAY = path.dirname(TAY), GOC = path.resolve(DAY, '../..');
export const TAM = path.join(GOC, 'tools/.tam/q2'), CU = path.join(GOC, 'game/data'), RA = path.join(GOC, 'game/data/q2');
export const CE = .75, LE = 32, NR = K / CE + LE * 2; // ô raster (m), lề (ô), cạnh cả trang (ô)
export const docJ = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export const ring = p => { const o = []; let a = 0, b = 0; for (const [x, z] of p) { const X = Math.round(x * 100), Z = Math.round(z * 100); o.push(X - a, Z - b); a = X; b = Z; } return o; };
export const docMeta = () => Object.assign({}, ...docJ(path.join(CU, 'meta.json')));

// ---------- raster ----------
export class Trang { // tô đa giác theo tâm ô, cùng luật với fill trong buildSurface (game/js/props.js)
  constructor(x0, z0, w, h) { Object.assign(this, { x0, z0, w, h, g: new Uint8Array(w * h).fill(9) }); }
  to(rings, v) {
    const { x0, z0, w, h, g } = this;
    let lo = 1e9, hi = -1e9;
    for (const p of rings[0]) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; }
    const a = Math.max(0, Math.ceil((lo - z0) / CE - .5)), b = Math.min(h - 1, Math.floor((hi - z0) / CE - .5)); if (b < a) return;
    const cat = Array.from({ length: b - a + 1 }, () => []);
    for (const q of rings) for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const A = q[i], B = q[j]; if (A[1] === B[1]) continue;
      const t = Math.min(A[1], B[1]), d = Math.max(A[1], B[1]);
      for (let r = Math.max(a, Math.floor((t - z0) / CE - .5)); r <= Math.min(b, Math.ceil((d - z0) / CE - .5)); r++) {
        const z = z0 + (r + .5) * CE; if ((A[1] > z) !== (B[1] > z)) cat[r - a].push(A[0] + (z - A[1]) / (B[1] - A[1]) * (B[0] - A[0]));
      }
    }
    cat.forEach((X, r) => {
      X.sort((p, q) => p - q);
      for (let k = 0; k + 1 < X.length; k += 2) { const s = Math.max(0, Math.ceil((X[k] - x0) / CE - .5)), e = Math.min(w - 1, Math.floor((X[k + 1] - x0) / CE - .5)); if (e >= s) g.fill(v, (r + a) * w + s, (r + a) * w + e + 1); }
    });
  }
  o(x, z) { const i = Math.floor((x - this.x0) / CE), j = Math.floor((z - this.z0) / CE); return i < 0 || j < 0 || i >= this.w || j >= this.h ? 9 : this.g[j * this.w + i]; }
  sanTruoc(kieu, p, f) { // sân trước nhà phố lùi vào: chỉ ghi lên đất trống
    for (const [c, , d] of f || []) {
      const lui = (d || 0) / 10; if (lui <= .45 || kieu > 3) continue;
      const a = p[c], q = p[(c + 1) % p.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, nx = (q[1] - a[1]) / l, nz = -(q[0] - a[0]) / l;
      if (this.o((a[0] + q[0]) / 2 + nx * (lui + .6), (a[1] + q[1]) / 2 + nz * (lui + .6)) !== 2) continue;
      for (let s = .2; s < l; s += .5) for (let o = .2; o < lui; o += .5) {
        const i = Math.floor((a[0] + (q[0] - a[0]) * s / l + nx * o - this.x0) / CE), j = Math.floor((a[1] + (q[1] - a[1]) * s / l + nz * o - this.z0) / CE), m = j * this.w + i;
        if (i >= 0 && j >= 0 && i < this.w && j < this.h && this.g[m] === 0) this.g[m] = 7;
      }
    }
  }
  cat(i, j) { // trang 704 x 704 của một khối
    const o = new Uint8Array(NR * NR), a = Math.round((i * K - this.x0) / CE) - LE, b = Math.round((j * K - this.z0) / CE) - LE;
    for (let r = 0; r < NR; r++) o.set(this.g.subarray((b + r) * this.w + a, (b + r) * this.w + a + NR), r * NR);
    return o;
  }
}
export const rle = g => { const o = []; for (let i = 0; i < g.length;) { let n = 1; while (n < 255 && i + n < g.length && g[i + n] === g[i]) n++; o.push(g[i], n); i += n; } return Buffer.from(o).toString('base64'); };
// lớp theo thứ tự tô, mã raster
export const LOP = [['g', 4], ['u', 11], ['c', 12], ['w', 5], ['s', 2], ['r', 1], ['m', 3]];

const TRONG = /^(Mái cây xăng|Chỗ trống)$/; // như TRONG trong game/js/props.js: có trong dữ liệu nhà nhưng đi lại được bên dưới
export function toTrang(k, tr, nha) { // k: các khối { t }, tr: máng hầm hở mới, nha: [[kiểu, vòng (m), mặt tiền]...] của quận 2
  const T = new Trang(WB[0] - LE * CE, WB[1] - LE * CE, (WB[2] - WB[0]) / CE + LE * 2, (WB[3] - WB[1]) / CE + LE * 2), V = L => (L || []).map(p => p.map(un));
  const M = docMeta(), tatO = new Set(TAT.o.map(q => q.join())), tatB = new Set(TAT.b);
  // lõi (chỉ cần cho lề của khối sát lõi): nền theo hình lõi còn giữ, như buildSurface tô theo W.the
  const cu = docJ(path.join(CU, 'ground.json')).filter(t => !tatO.has(t.i + ',' + t.j)); for (const p of LOI) T.to(p, 0);
  const O2 = [...cu, ...k.flatMap(h => h.t)];
  for (const t of O2) for (const p of V(t.l)) if (!cu.includes(t)) T.to(p, 0);
  for (const [ten, ma] of LOP) for (const t of O2) for (const p of V(t[ten])) T.to(p, ma);
  for (const p of [...(M.tr || []), ...tr]) T.to(p.map(un), 10);
  const N = docJ(path.join(CU, 'buildings.json')).filter((_, i) => !tatB.has(i)).map(q => [q[0], un(q[3]), Array.isArray(q[4]) ? q[4] : [], TRONG.test(q[5] || '')]).concat(nha);
  for (const n of N) if (n[0] !== 9 && !n[3]) T.to([n[1]], 6);
  for (const n of N) T.sanTruoc(n[0], n[1], n[2]);
  return T;
}

// ---------- địa điểm OSM: cùng luật với build.mjs cũ, chỉ phần quận 2 ----------
const MA_TOA = /^(?:(?:(?:block|khối|lô|nhà|tháp|toà|tòa|khu)\s*)?[a-z]{0,2}[\s.]?\d{0,3}[a-z]?(?:\s*[-,]\s*|$))+$/i;
// điểm nhạy cảm (cơ quan công lực, ngoại giao, massage, phòng khám...): không hiện tên trên bản đồ
export const NHAY = (n, k = '') => /^(police|police_station|embassy|military_site|love_hotel|massage|tobacco|childcare|social_facility|nursing_home|doctors|viewpoint)$/.test(k) || /nhà riêng|công an|cảnh vệ|cảnh sát|an ninh nhân dân|quốc phòng|quân sự|canh sat|\bcong an\b|bộ tư lệnh|quân đội|quân sự|biên phòng|lãnh sự|lanh su quan|consulat|đại sứ quán|embassy of|xuất nhập cảnh|tiểu đoàn|massage|vape|dưỡng lão|mồ côi|\bweed\b|\bkush\b|cannabis|marijuana|cần sa/i.test((n || '').normalize('NFC'));
// chữ lấy nguyên từ nguồn có chỗ gõ sai: chỉ sửa chữ, không đổi số thứ tự tên
const suaDuong = s => s.normalize('NFC').replace(/^(Đương|Dường|Đướng|đường)(?= )/, 'Đường').replace(/^(Hèm|Hem|Hém)(?= )/, 'Hẻm').replace('Nguyễn Địa Lộ', 'Nguyễn Địa Lô').replace(/^hẻm (?=\d)/, 'Hẻm ').replace(/^Quốc Lộ 1A, KP\.Bình Đường$/, 'Quốc lộ 1').replace(/, KP\.\d+$/, '').replace(/^Đường (?=(Quốc lộ 13 cũ|Đỗ Mười|Phạm Văn Đồng|Kha Vạn Cân|Võ Văn Ngân)$)/, '').replace(/^Tạm Nhánh (\d)$/, 'Nhánh $1 nút Thủ Đức').replace(/^(N\d) Nút Giao Thông Thủ Đức$/, 'Nhánh $1 nút Thủ Đức').replace(/(Hẻm [\d\/A-Z]+) đường (?=\S)/, '$1 Đường ');
const suaDiem = s => s.normalize('NFC').replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/Qúa/g, 'Quá').replace(/Qùy/g, 'Quỳ').replace('Keò', 'Kèo').replace('Măt', 'Mặt').replace(/^office_\s*/i, '').replace(/\s*st(?:ories|roies)\s*\d+$/i, '').replace(/\s+/g, ' ').trim();
function diaDiem() {
  const L = [];
  for (const e of docOsm()) {
    const t = e.tags || {}, k = t.amenity || t.shop || t.tourism || t.leisure || (t.building && t.name ? 'building' : ''), ten = suaDiem(t.name || '');
    if (!ten || !k || t.highway || k === 'yes' || /^shade \d/i.test(ten) || NHAY(ten, k)) continue;
    if (MA_TOA.test(ten) || /^(CH lẻ\s*:\s*)?\d+[A-Z]?\s.*(Q\.?\s?2|Quận 2)/i.test(ten)) continue; // mã toà ("Block A", "Nhà E - Lô J"), địa chỉ ghi vào ô tên
    if (t.building === 'construction' || t.construction || t.proposed) continue; // chưa xây xong
    let x, z;
    if (e.type === 'node') [x, z] = P(e.lon, e.lat);
    else { const g = (e.geometry || e.members.flatMap(m => m.geometry)).filter(Boolean).map(q => P(q.lon, q.lat)), X = g.map(q => q[0]), Z = g.map(q => q[1]); x = (Math.min(...X) + Math.max(...X)) / 2; z = (Math.min(...Z) + Math.max(...Z)) / 2; }
    if (chu(x, z) !== 2 || L.some(q => q[2] === ten && Math.hypot(q[0] - x, q[1] - z) < 150)) continue;
    L.push([x, z, ten, k]);
  }
  return L.map(q => [Math.round(q[0] * 100), Math.round(q[1] * 100), q[2], q[3]]);
}

// tên biển nguồn ghi thiếu dấu hoặc gõ sai
const BIEN = {
  'NHA CA PHE': 'NHÀ CÀ PHÊ', '3T CA PHE TRUNG': '3T CÀ PHÊ TRỨNG', 'QUAN MON HUE 777': 'QUÁN MÓN HUẾ 777', 'QUAN AN DE NUI': 'QUÁN ĂN DÊ NÚI', 'QUAN TAM CAM': 'QUÁN TẤM CÁM', 'BANH MI 362': 'BÁNH MÌ 362',
  'LAU BO 777': 'LẨU BÒ 777', 'LANG NUONG NAM BO': 'LÀNG NƯỚNG NAM BỘ', 'NHA HANG HOANG LONG': 'NHÀ HÀNG HOÀNG LONG', 'PHO ONG TAY': 'PHỞ ÔNG TÂY', 'PHO BUI GIA 2': 'PHỞ BÙI GIA 2', 'CUA HANG RAU CU QUA 903': 'CỬA HÀNG RAU CỦ QUẢ 903',
  'NOI THAT XUAT KHAU 268': 'NỘI THẤT XUẤT KHẨU 268', 'SHOWROOM KIM QUOC TIEN': 'SHOWROOM KIM QUỐC TIẾN', 'MAT KINH BV DIEN BIEN PHU': 'MẮT KÍNH BV ĐIỆN BIÊN PHỦ', 'SHOP PHUOT': 'SHOP PHƯỢT', 'GUITAR TOT': 'GUITAR TỐT', 'LAPTOP DAI LOI': 'LAPTOP ĐẠI LỢI',
  'ELISE QUAN 2': 'ELISE QUẬN 2', 'TRUNG NGUYÊN E-COFFFEE': 'TRUNG NGUYÊN E-COFFEE',
};

// ---------- ga metro quận 2: lấy đúng bảng dùng để dựng mốc (game/js/q2/moc/ga.js) ----------
function ga() {
  const s = fs.readFileSync(path.join(GOC, 'game/js/q2/moc/ga.js'), 'utf8'), so = '(-?[\\d.]+)';
  const L = [...s.matchAll(new RegExp(`\\{ id: '(\\w+)', ten: '([^']+)', ngan: '[^']+', x: ${so}, z: ${so}, u: \\[${so}, ${so}\\], ke: '(canh|giua)'`, 'g'))].map(m => ({ id: 'ga-' + m[1], ten: m[2], x: +m[3], z: +m[4], ux: +m[5], uz: +m[6], ke: m[7] }));
  const can = CO_TD ? 9 : 3; if (L.length < can) throw Error('không đọc được bảng ga trong moc/ga.js: thấy ' + L.length + ', cần ' + can);
  return L;
}

// dấu của lõi: số nút, cạnh, tên, nhà, biển và mã nối các cạnh. data.js so lại, lệch (lõi đổi mà quên dựng lại quận 2) thì chỉ chạy lõi
export const dauLoi = M => { const R = docJ(path.join(CU, 'roads.json')); return [M.node.length / 2, R.length, M.names.length, docJ(path.join(CU, 'buildings.json')).length, M.sn.length, R.reduce((h, r) => (h * 31 + r.a * 7 + r.b) | 0, 0)]; };

export const docMoc = () => fs.readdirSync(DAY).filter(f => /^moc-.*\.json$/.test(f)).sort().flatMap(f => docJ(path.join(DAY, f)));
const dong = L => '[' + (L.length ? '\n' + L.map(v => JSON.stringify(v)).join(',\n') : '') + ']';

export function xuat(ra = RA) {
  const t0 = Date.now(), bao = s => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s', s);
  const d = docJ(path.join(TAM, 'duong.json')), n = docJ(path.join(TAM, 'nen.json')), h = docJ(path.join(TAM, 'nha.json')), M = docMeta();
  if (h.snCu !== M.sn.length) throw Error('nha.json: snCu ' + h.snCu + ' khác số tên cũ ' + M.sn.length);
  if (d.nut0 !== M.node.length / 2 || d.ten0 !== M.names.length) throw Error('duong.json: chỉ số nút, tên không nối đúng mảng cũ');
  const tr = d.tr.concat(n.ho || []); // máng hầm hở của duong.mjs cộng hố hai miệng hầm mà nen.mjs đã khoét cho mốc
  const nhaK = new Map(); for (const [i, j, ...b] of h.b) { if (b[5] && NHAY(b[5])) b[5] = 0; const k = i + '_' + j; if (!nhaK.has(k)) nhaK.set(k, []); nhaK.get(k).push(b); }
  const khoi = KHOI.map(([i, j]) => { const k = i + '_' + j, q = n.k[k]; if (!q) throw Error('nen.json thiếu khối ' + k); const b = nhaK.get(k) || []; nhaK.delete(k); return { i, j, t: q.t, b, tr: q.tr, veg: q.veg, bar: q.bar, bo: q.bo, vt: [] }; });
  if (nhaK.size) throw Error('nha.json có nhà ở khối ngoài vùng: ' + [...nhaK.keys()].slice(0, 5));
  bao('đọc xong');
  const T = toTrang(khoi, tr, h.b.map(b => [b[2], un(b[5]), b[6]])); bao('tô mặt sàn ' + T.w + ' x ' + T.h);

  const kd = path.join(ra, 'k'); fs.mkdirSync(kd, { recursive: true });
  const co = new Set(khoi.map(k => `${k.i}_${k.j}.json`)); let tong = 0;
  for (const f of fs.readdirSync(kd)) if (/^-?\d+_-?\d+\.json$/.test(f) && !co.has(f)) fs.rmSync(path.join(kd, f)); // khối của bản trước, nay không còn
  for (const { i, j, t, ...k } of khoi) {
    const s = `{"i":${i},"j":${j},\n"t":${dong(t)},\n"s":"${rle(T.cat(i, j))}",\n` + Object.entries(k).map(([a, b]) => `"${a}":${dong(b)}`).join(',\n') + '}\n';
    fs.writeFileSync(path.join(kd, `${i}_${j}.json`), s); tong += s.length;
  }
  bao(`${khoi.length} khối, ${(tong / 1e6).toFixed(1)} MB`);

  const toan = {
    v: 1, loi: dauLoi(M), wb: WB, k: K, ...(CO_TD ? { keo: 170 } : {}), vung: VUNG.map(p => p.map(ring)), tat: TAT, khoi: KHOI.map(q => [q[0], q[1]]),
    names: d.names.map(suaDuong), node: d.node, roads: d.roads, sig: d.sig,
    kd: d.kd.map(q => ({ ...q, cay: null })), // cây phố đã có trong tr của từng khối
    kn: h.kn, cross: d.cross, bus: d.bus.map(b => NHAY(b[2]) ? [b[0], b[1], ''] : b), poi: diaDiem(), sn: h.sn.map(s => BIEN[s] || s.replace(/\s*-+$/, '')), fb: d.fb, tr, isl: d.isl, pit: n.pit, khu: n.khu, nuoc: n.nuoc, ga: ga(), cu: d.cu, cua: h.cua,
  };
  const gop = new Set(['v', 'loi', 'wb', 'k', 'keo', 'tat', 'khoi', 'node', 'nuoc', 'names', 'sn']); // mảng ngắn hoặc toàn số: để một dòng
  fs.writeFileSync(path.join(ra, 'toan.json'), '{' + Object.entries(toan).map(([k, v]) => `"${k}":` + (gop.has(k) ? JSON.stringify(v) : dong(v))).join(',\n') + '}\n');
  const moc = docMoc().map(({ id, x, z, r, xoa }) => ({ id, x, z, r, xoa: xoa || [] }));
  fs.writeFileSync(path.join(ra, 'moc.json'), dong(moc) + '\n');
  bao(`toan.json: đường ${toan.roads.length}, nút ${toan.node.length / 2}, địa điểm ${toan.poi.length}, biển ${toan.sn.length}, cửa ${toan.cua.length}, khu ${toan.khu.length}; moc.json ${moc.length} mốc`);
}

if (process.argv[1] === TAY) { const r = process.argv.find(a => a.startsWith('--ra=')); xuat(r ? path.resolve(r.slice(5)) : RA); }
