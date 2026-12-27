// Dữ liệu thô rút gọn của quận 2 ở data/q2/ (nằm ở nhánh riêng, xem THIET-KE.md mục 3): đọc và gói lại.
//
//   import { docTho } from './tho.mjs'   docTho('osm.json') ... trả đúng dạng của tệp gốc trong data/new/q2/
//   node tools/q2/tho.mjs                gói lại từ data/new/q2/ (chỉ cần khi tải lại dữ liệu, khoảng 1 phút)
//
// Gói lại là: cắt theo vùng chơi và vành, bỏ mọi thẻ, trường không dùng (gồm hết thẻ liên hệ), toạ độ ghi bằng số nguyên
// 1e-7 độ dạng hiệu số (không mất chữ số nào), mỗi đối tượng một dòng. Kết quả dựng từ bản gọn giống hệt dựng từ bản gốc.
//
// Tệp trong data/q2/:
//   ranh.json          ranh hành chính các phường
//   osm.json, osm-q1.json, osm-vanh.json
//       ["n", id, lat, lon, thẻ] | ["w", id, hình, nút | 0, thẻ] | ["r", id, [[vai, hình]...], thẻ]
//       hình: [lat, lon, dlat, dlon...], null = điểm nằm ngoài khung tải; vai 0 = ngoài, 1 = trong; nút: hiệu số id, chỉ có ở đường
//   nha.json           hình bao Overture kèm số đo: { n0, v:[[mã, nguồn 0 OSM 1 Microsoft 2 Google, osm, tên, cao, tầng, loại, nhóm, số đo, vòng ngoài...]...] }
//       số đo: [m2, cao đo 2023, hiện diện, phường, tỉ lệ bị đè] (do-nha-rong.json); n0 = số nhà thuộc overture.json (bản khung hẹp, đứng đầu)
//   nha-phan.json      khối con (building part)
//   cao-that.json      tháp có chiều cao tra nguồn (nguồn ghi trong tai-thap.mjs)
//   thap-luoi.json     cụm cao từ 35 m trên lưới 2023
//   dia-diem.json      địa điểm Overture trong vùng chơi: [tên, loại, tin cậy, trạng thái, lat, lon, địa chỉ]
//   luoi2023.bin.gz    lưới 2 m chiều cao và hiện diện nhà năm 2023 (Google Open Buildings 2.5D), chỉ giữ vùng chơi
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const TAY = fileURLToPath(import.meta.url), GOC = path.resolve(path.dirname(TAY), '../..');
export const GON = path.join(GOC, 'data/q2');       // bản gọn
export const BU = path.join(GOC, 'data/q1');        // phần bù cho trung tâm quận 1 (tai-q1.mjs), nối vào sau phần cũ
export const TD = path.join(GOC, 'data/td');        // quận Thủ Đức cũ (tai-td.mjs), nối sau cùng; thiếu thư mục này thì dựng như khi chưa có Thủ Đức
export const CO_TD = fs.existsSync(path.join(TD, 'ranh.json')) && fs.existsSync(path.join(TD, 'osm.json'));
const GOC_THO = path.join(GOC, 'data/new/q2');      // bản tải về
const docJ = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export const D7 = 1e7, nguyen = v => Math.round(v * D7);

// ---------- hình ----------
export const goiHinh = g => { const o = []; let a = 0, b = 0; for (const p of g) { if (!p) { o.push(null); continue; } const x = nguyen(p.lat), y = nguyen(p.lon); o.push(x - a, y - b); a = x; b = y; } return o; };
const moHinh = h => { const o = []; let a = 0, b = 0; for (let i = 0; i < h.length; i++) { if (h[i] === null) { o.push(null); continue; } a += h[i]; b += h[++i]; o.push({ lat: a / D7, lon: b / D7 }); } return o; };
export const goiVong = r => { const o = []; let a = 0, b = 0; for (const p of r.slice(0, -1)) { const x = nguyen(p[0]), y = nguyen(p[1]); o.push(x - a, y - b); a = x; b = y; } return o; }; // vòng GeoJSON khép kín -> hở
const moVong = h => { const o = []; let a = 0, b = 0; for (let i = 0; i < h.length; i += 2) { a += h[i]; b += h[i + 1]; o.push([a / D7, b / D7]); } o.push(o[0].slice()); return o; };
export const hieu = L => L.map((v, i) => i ? v - L[i - 1] : v), tong = L => { let s = 0; return L.map(v => s += v); };
export const goiMa = s => Buffer.from(s.replace(/-/g, ''), 'hex').toString('base64url'), moMa = s => { const h = Buffer.from(s, 'base64url').toString('hex'); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };

// ---------- lưới 2023: khung và thông số của bản gốc ----------
const LW = 7850, LH = 6050, BAC = 4000; // BAC: số hàng thêm phía bắc cho Thủ Đức
export const LUOI = { x0: -3700, z0: -3950 - BAC * 2, w: LW, h: LH + BAC, o: 2 }; // khung lưới docTho trả về
const NG_LUOI = 'Google Open Buildings 2.5D Temporal v1, 2023-06-30, CC BY 4.0';
// dự đoán theo ba ô trước (trái, trên, chéo) rồi ghi phần lệch: nén nhỏ hơn 20%
export const doan = (b, k, i, j, w) => { const a = i ? b[k - 1] : 0, c = j ? b[k - w] : 0, d = i && j ? b[k - w - 1] : 0, mx = a > c ? a : c, mn = a > c ? c : a; return d >= mx ? mn : d <= mn ? mx : a + c - d; };
let luoi = null;
function docLuoi() {
  if (luoi) return luoi;
  const b = zlib.gunzipSync(fs.readFileSync(path.join(GON, 'luoi2023.bin.gz'))), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()), { x0, y0, w, h: cao } = h; let o = 4 + n; luoi = {};
  for (const t of ['height', 'presence']) {
    const c = b.subarray(o, o += w * cao), v = Buffer.alloc(w * cao), ra = Buffer.alloc(LUOI.w * LUOI.h);
    for (let j = 0, k = 0; j < cao; j++) for (let i = 0; i < w; i++, k++) v[k] = c[k] + doan(v, k, i, j, w) & 255;
    for (let j = 0; j < cao; j++) v.copy(ra, (BAC + y0 + j) * LW + x0, j * w, j * w + w);
    luoi[t] = ra;
  }
  const g = path.join(BU, 'luoi.bin.gz'); if (fs.existsSync(g)) { const b = zlib.gunzipSync(fs.readFileSync(g)), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()); ['height', 'presence'].forEach((t, k) => { for (let j = 0; j < h.h; j++) b.copy(luoi[t], (BAC + h.y0 + j) * LW + h.x0, 4 + n + (k * h.h + j) * h.w, 4 + n + (k * h.h + j + 1) * h.w); }); }
  const f = path.join(TD, 'luoi.bin.gz'); if (CO_TD && fs.existsSync(f)) { // chỉ lấp ô còn trống, ô quận 2, quận 1 đã có thì giữ
    const b = zlib.gunzipSync(fs.readFileSync(f)), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n).toString()), i0 = (h.x0 - LUOI.x0) / 2, j0 = (h.z0 - LUOI.z0) / 2, S = h.w * h.h, [ca, pr] = [0, 1].map(k => { const c = b.subarray(4 + n + k * S, 4 + n + (k + 1) * S), v = Buffer.alloc(S); for (let j = 0, q = 0; j < h.h; j++) for (let i = 0; i < h.w; i++, q++) v[q] = c[q] + doan(v, q, i, j, h.w) & 255; return v; });
    for (let j = 0, q = 0; j < h.h; j++) for (let i = 0; i < h.w; i++, q++) { const k = (j0 + j) * LW + i0 + i; if (!luoi.height[k] && !luoi.presence[k]) { luoi.height[k] = ca[q]; luoi.presence[k] = pr[q]; } }
  }
  return luoi;
}

// ---------- đọc, theo tên tệp gốc ----------
const NHO = new Map();
export function docTho(ten) {
  if (/^(height|presence)2023-rong\.bin$/.test(ten)) return docLuoi()[ten.split('2023')[0]];
  if (/^(height|presence)2023-rong\.json$/.test(ten)) return { w: LUOI.w, h: LUOI.h, step: ten[0] === 'h' ? .4 : .005 };
  const bu = f => { const g = path.join(BU, f); return fs.existsSync(g) ? docJ(g) : null; }, j = f => { if (!NHO.has(f)) { let d = docJ(path.join(GON, f)); const b = { 'osm-vanh.json': 'osm.json', 'nha.json': 'nha.json', 'nha-phan.json': 'nha-phan.json', 'dia-diem.json': 'dia-diem.json' }[f], q = b && bu(b); if (q) d = Array.isArray(d) ? d.concat(q) : { ...d, v: d.v.concat(q.v) }; const g = path.join(TD, f); if (CO_TD && fs.existsSync(g)) { const t = docJ(g); if (f === 'osm-vanh.json') { const co = new Set(docJ(path.join(TD, 'osm.json')).map(e => e[0] + e[1])); d = d.filter(e => !co.has(e[0] + e[1])); } if (f === 'nha.json') d = { ...d, nTd: d.v.length }; d = Array.isArray(d) ? d.concat(t) : { ...d, v: d.v.concat(t.v) }; } NHO.set(f, d); } return NHO.get(f); }, G = ['OpenStreetMap', 'Microsoft ML Buildings', 'Google Open Buildings'];
  if (/^osm/.test(ten)) return { elements: j(ten).map(e => {
    if (e[0] === 'n') return { type: 'node', id: e[1], lat: e[2] / D7, lon: e[3] / D7, tags: e[4] };
    if (e[0] === 'w') { const o = { type: 'way', id: e[1], geometry: moHinh(e[2]), tags: e[4] }; if (e[3]) o.nodes = tong(e[3]); return o; }
    return { type: 'relation', id: e[1], members: e[2].map(m => ({ type: 'way', role: m[0] ? 'inner' : 'outer', geometry: moHinh(m[1]) })), tags: e[3] };
  }) };
  if (ten === 'overture-rong.json' || ten === 'overture.json') { const d = j('nha.json'); return (ten === 'overture.json' ? d.v.slice(0, d.n0).concat(d.nTd ? d.v.slice(d.nTd) : []) : d.v).map(b => { const v = b.slice(9).map(moVong); return { id: moMa(b[0]), name: b[3] || null, height: b[4] || null, num_floors: b[5] || null, class: b[6] || null, subtype: b[7] || null, src: G[b[1]], osm: b[2] || undefined, g: v.length > 1 ? { type: 'MultiPolygon', coordinates: v.map(r => [r]) } : { type: 'Polygon', coordinates: v } }; }); }
  if (ten === 'do-nha-rong.json') return { v: j('nha.json').v.map(b => b[8]) };
  if (ten === 'building_part-rong.json') return j('nha-phan.json').map(b => ({ building_id: moMa(b[0]), height: b[1] || null, num_floors: b[2] || null, g: { type: 'Polygon', coordinates: [moVong(b[3])] } }));
  if (ten === 'thap-tu-luoi-rong.json') return j('thap-luoi.json');
  if (ten === 'places-rong.json') return j('dia-diem.json').map(p => ({ name: p[0], cat: p[1], conf: p[2], st: p[3] || null, lat: p[4] / D7, lon: p[5] / D7, addr: p[6] || '' }));
  return j(ten); // ranh.json, cao-that.json
}

// ---------- gói ----------
export const THE = /^(name|highway|bridge(:name)?|tunnel(:name)?|layer|lanes(:.*)?|turn:lanes.*|width|oneway(:.*)?|junction|access|vehicle|motorcar(:lanes)?|motor_vehicle(:lanes)?|motorcycle(:lanes)?|moped|maxheight|maxspeed|surface|footway|crossing(:markings)?|traffic_signals(:direction)?|construction|proposed|service|area|covered|level|sidewalk|lit|motorroad|cycleway|building(:part|:levels|:material|:colour)?|height|min_height|roof:(shape|levels|height|colour)|natural|water|waterway|wetland|landuse|leisure|sport|genus|species|leaf_type|barrier|amenity|shop|tourism|office|industrial|railway|man_made|power|place|public_transport|residential|religion|historic|military|type|ref)$/;
export const DUNG = /^(highway|building|building:part|natural|water|waterway|wetland|landuse|leisure|amenity|shop|tourism|office|barrier|railway|man_made|power|bridge|construction|historic|place|sport|area)$/; // đối tượng phải có ít nhất một thẻ này
const LIEN_HE = /(?:\+84|\b0)[\s.-]?\d{2,4}[\s.-]?\d{3}[\s.-]?\d{3,4}\b|\b1[89]00[\s.-]?\d{2,4}|@|https?:|www\.|\b[\w-]+\.(com|vn|net|org)\b/i;
const ghiDong = (f, L, dau = '[', cuoi = ']') => { const s = dau + '\n' + L.map(v => JSON.stringify(v)).join(',\n') + '\n' + cuoi + '\n'; fs.writeFileSync(path.join(GON, f), s); console.log(f.padEnd(18), String(L.length).padStart(7), 'dòng', (Buffer.byteLength(s) / 1e6).toFixed(2), 'MB'); };

async function goi() {
  fs.mkdirSync(GON, { recursive: true });
  const T = f => docJ(path.join(GOC_THO, f)), sach = s => LIEN_HE.test(s) ? s.replace(new RegExp(LIEN_HE.source, 'gi'), ' ').replace(/\s+/g, ' ').trim() : s; let boTen = 0;
  const loc = t => { const o = {}; for (const k in t || {}) if (THE.test(k)) { const v = sach(t[k]); if (v !== t[k]) boTen++; if (v) o[k] = v; } return o; };
  for (const f of ['osm.json', 'osm-q1.json', 'osm-vanh.json']) ghiDong(f, T(f).elements.flatMap(e => {
    const t = loc(e.tags); if (!Object.keys(t).some(k => DUNG.test(k))) return [];
    if (e.type === 'node') return [['n', e.id, nguyen(e.lat), nguyen(e.lon), t]];
    if (e.type === 'way') return e.geometry ? [['w', e.id, goiHinh(e.geometry), t.highway && e.nodes ? hieu(e.nodes) : 0, t]] : [];
    const m = (e.members || []).filter(q => q.type === 'way' && q.geometry).map(q => [q.role === 'inner' ? 1 : 0, goiHinh(q.geometry)]); return m.length ? [['r', e.id, m, t]] : [];
  }));
  ghiDong('ranh.json', T('ranh.json').map(d => ({ g: d.g })));

  // từ đây cần khối, vành: vung.mjs đọc các tệp vừa ghi
  const V = await import('./vung.mjs'), { P, KHOI, VANH, chu, trongVung, khoiCua, vongOsm } = V, co = new Set([...KHOI, ...VANH].map(k => k[0] + ',' + k[1])), trong = p => { const k = khoiCua(...P(p[0], p[1])); return co.has(k[0] + ',' + k[1]); };
  const ov = T('overture-rong.json'), dv = T('do-nha-rong.json').v, nHep = T('overture.json').length, moi = new Map(), giu = new Set(), NG = { O: 0, M: 1, G: 2 }, L = []; let n0 = 0;
  ov.forEach((b, i) => { const ps = b.g.type === 'Polygon' ? [b.g.coordinates] : b.g.coordinates; if (!ps.some(p => p[0].some(trong))) return; if (i < nHep) n0++; moi.set(i, L.length); giu.add(b.id); L.push([goiMa(b.id), NG[b.src[0]], b.osm || 0, sach(b.name || '') || 0, b.height || 0, b.num_floors || 0, b.class || 0, b.subtype || 0, dv[i], ...ps.map(p => goiVong(p[0]))]); });
  ghiDong('nha.json', L, `{"n0":${n0},"v":[`, ']}');
  ghiDong('nha-phan.json', T('building_part-rong.json').filter(b => giu.has(b.building_id)).map(b => [goiMa(b.building_id), b.height || 0, b.num_floors || 0, goiVong((b.g.type === 'Polygon' ? b.g.coordinates : b.g.coordinates[0])[0])]));
  ghiDong('cao-that.json', T('cao-that.json').v.map(({ nguon, ...c }) => ({ ...c, ov: c.ov < 0 ? -1 : moi.get(c.ov) ?? -2 })), '{"v":[', ']}'); // ov -2: có hình bao nhưng ngoài phần giữ lại
  ghiDong('thap-luoi.json', T('thap-tu-luoi-rong.json').v, '{"v":[', ']}');
  ghiDong('dia-diem.json', T('places-rong.json').filter(p => p.conf >= .5 && trongVung(...P(p.lon, p.lat))).map(p => [sach(p.name || ''), p.cat || '', +p.conf.toFixed(6), p.st || 0, nguyen(p.lat), nguyen(p.lon), sach(p.addr || '')]));

  // lưới: giữ ô trong vùng chơi nới 160 m, quanh nhà OSM ở vành không có trong Overture (nha.mjs đo lại các nhà này) và quanh toà lớn ở vành (nha.mjs tách đế, thân theo lưới)
  const X0 = -3700, Z0 = -3950, mat = new Uint8Array(LW * LH), hk = new Set(), O = 40, NO = 160 / O;
  const oi = (x, z) => [Math.floor((x - X0) / 2), Math.floor((z - Z0) / 2)], to = (x0, z0, x1, z1) => { const [a, b] = oi(x0, z0), [c, d] = oi(x1, z1); for (let j = Math.max(0, b); j <= Math.min(LH - 1, d); j++) mat.fill(1, j * LW + Math.max(0, a), j * LW + Math.min(LW, c + 1)); };
  for (let z = Math.floor(Z0 / O); z * O < Z0 + LH * 2; z++) for (let x = Math.floor(X0 / O); x * O < X0 + LW * 2; x++) { let t = false; for (const [a, b] of [[.05, .05], [.95, .05], [.5, .5], [.05, .95], [.95, .95]]) if (chu((x + a) * O, (z + b) * O) === 2) { t = true; break; } if (t) hk.add(x * 65536 + z); }
  for (const k of hk) { const x = Math.floor((k + 32768) / 65536), z = k - x * 65536; to((x - NO) * O, (z - NO) * O, (x + NO + 1) * O - .1, (z + NO + 1) * O - .1); }
  const coOsm = new Set(ov.map(b => b.osm).filter(Boolean)), quanhVong = r => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } if (b[2] - b[0] < 600 && b[3] - b[1] < 600) to(b[0] - 12, b[1] - 12, b[2] + 12, b[3] + 12); };
  for (const e of V.docOsm()) if (e.type !== 'node' && e.tags?.building && !coOsm.has(e.type[0] + e.id)) for (const r of vongOsm(e).o) quanhVong(r);
  ov.forEach((b, i) => { if (moi.has(i) && dv[i][0] > 600) for (const p of b.g.type === 'Polygon' ? [b.g.coordinates] : b.g.coordinates) quanhVong(p[0].map(q => P(q[0], q[1]))); });
  let x0 = LW, y0 = LH, x1 = 0, y1 = 0; for (let j = 0, k = 0; j < LH; j++) for (let i = 0; i < LW; i++, k++) if (mat[k]) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; y1 = j; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, dau = Buffer.from(JSON.stringify({ x0, y0, w, h, goc: [X0, Z0], o: 2, nguon: NG_LUOI, ghichu: 'hai lớp: cao (x 0,4 m), hiện diện (x 0,005); mỗi ô là phần lệch so với dự đoán' })), so = Buffer.alloc(4); so.writeUInt32LE(dau.length); const ra = [so, dau];
  for (const t of ['height', 'presence']) { const g = fs.readFileSync(path.join(GOC_THO, t + '2023-rong.bin')), v = Buffer.alloc(w * h), o = Buffer.alloc(w * h); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const q = (y0 + j) * LW + x0 + i; v[k] = mat[q] ? g[q] : 0; } for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) o[k] = v[k] - doan(v, k, i, j, w) & 255; ra.push(o); }
  const z = zlib.gzipSync(Buffer.concat(ra), { level: 9 }); z[9] = 255; fs.writeFileSync(path.join(GON, 'luoi2023.bin.gz'), z); console.log('luoi2023.bin.gz', w, 'x', h, (z.length / 1e6).toFixed(2), 'MB');
  let tongB = 0; for (const f of fs.readdirSync(GON)) { const s = fs.readFileSync(path.join(GON, f)); tongB += s.length; if (/json$/.test(f)) { const m = s.toString().match(/https?:|www\.|[\w.-]+@[\w-]+\.\w+|"(phone|email|website|contact:[a-z]+)":/gi); if (m) throw Error(f + ' còn thông tin liên hệ: ' + m.slice(0, 5)); } }
  console.log('đã gỡ chuỗi giống liên hệ ở', boTen, 'thẻ; tổng', (tongB / 1e6).toFixed(1), 'MB');
}
if (process.argv[1] === TAY) goi().catch(e => { console.error(e); process.exit(1); }); // không await: vung.mjs nạp lại chính tệp này
