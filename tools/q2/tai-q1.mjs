// Dữ liệu bù cho trung tâm quận 1: phần data/q2/ chưa có vì bản gói cũ chỉ giữ quanh vùng chơi cũ. Ghi thẳng bản gọn vào data/q1/ (có trong nhánh chính).
//
//   npm i --prefix data/new/q2/goi @duckdb/node-api geotiff proj4     (một lần)
//   node tools/q2/tai-q1.mjs osm       -> osm.json        đường nhỏ, nhà, mảng đất phía tây x = -2850, và vành 1,5 km (Overpass)
//   node tools/q2/tai-q1.mjs nha       -> nha.json, nha-phan.json   nhà Overture chưa có trong data/q2/nha.json (S3, 2 phút)
//   node tools/q2/tai-q1.mjs diadiem   -> dia-diem.json   địa điểm trong khung quận 1
//   node tools/q2/tai-q1.mjs loc       lọc lại các tệp đang có trong data/q1/ (bốn việc trên tự lọc rồi, chỉ cần khi đổi luật lọc)
//   node tools/q2/tai-q1.mjs cao       -> luoi.bin.gz và số đo trong nha.json (Google Open Buildings 2.5D, 1 phút); chạy sau `nha`
//
// Định dạng từng tệp y như data/q2/ (xem đầu tho.mjs); docTho() tự nối thêm vào sau phần cũ nên số thứ tự nhà cũ không đổi.
// Riêng luoi.bin.gz: đầu JSON { x0, y0, w, h } theo ô của lưới lớn, rồi hai lớp cao, hiện diện, không dự đoán.
import fs from 'node:fs';
import { NHAY } from './xuat.mjs';
import path from 'node:path';
import zlib from 'node:zlib';
import { P, LL, UA, KX, KZ, thamSo, log, ngu, docJ, goi, sach, THO, GOC, goThe } from './tai-chung.mjs';
import { goiHinh, goiVong, goiMa, hieu, nguyen, THE, DUNG } from './tho.mjs';
import { AN, HANG, TRUC, tenBien } from './kieu-nha.mjs';
import { boDau } from './kieu-duong.mjs';

const { viec, co } = thamSo(), RA = co.ra ? path.resolve(co.ra) : path.join(GOC, 'data/q1'), CU = path.join(GOC, 'data/q2'), NHAP = path.join(THO, 'q1'); fs.mkdirSync(RA, { recursive: true }); fs.mkdirSync(NHAP, { recursive: true });
if (!viec.length) { console.log('Dùng: node tools/q2/tai-q1.mjs osm|nha|diadiem|cao|loc'); process.exit(1); }
const BAN = '2026-12-16.0';
const K_NHA = [-4560, 900, -1100, 5300], K_CHOI = [-3100, 1000, -1100, 4500], K_TAY = [-3420, 1300, -2600, 4700], K_VANH = [-4560, 300, -3500, 5800]; // mét trong game
const ll = ([x0, z0, x1, z1]) => { const [w, n] = LL(x0, z0), [e, s] = LL(x1, z1); return [w, s, e, n]; };
// repo công khai: bỏ điểm nhạy cảm (trụ sở công an, quân đội, lãnh sự...), cùng luật NHAY với dữ liệu game; hình nhà, tường thì giữ hình, bỏ tên
const locNhay = L => L.filter(q => { const t = q.at(-1); if (!t || typeof t !== 'object' || Array.isArray(t)) return typeof q[0] !== 'string' || typeof q[1] !== 'string' || !NHAY(q[0], q[1]); if (!NHAY(t.name || '', t.amenity || t.office || '') && !t.military && t.office !== 'diplomatic') return true; for (const k of ['name', 'amenity', 'office', 'military', 'government']) delete t[k]; return q[0] !== 'n' && Object.keys(t).length > 0; });
// địa điểm: chỉ giữ cơ sở mà nha.mjs có thể lấy làm biển hiệu; địa chỉ rút còn đúng hai điều nha.mjs hỏi: có nằm trong hẻm không ('0/0'), có thuộc trục chính nào trong TRUC không
const locDiaDiem = L => L.filter(p => p[2] >= .6 && !/closed/.test(p[3] || '') && (AN.test(p[1]) || HANG.test(p[1])) && !/bar$|lounge|dance|karaoke|massage|wellness/.test(p[1]) && tenBien(p[0]) && !NHAY(p[0], p[1])).map(p => { const a = boDau(p[6]), hem = /\d+\/\d+|hem |ngo |kiet /.test(a.slice(0, 26)), tr = TRUC.map(t => t[0]).filter(t => new RegExp(`(^|[^a-z0-9])${boDau(t)}([^a-z0-9]|$)`).test(a)); return [tenBien(tenBien(p[0])) === tenBien(p[0]) ? tenBien(p[0]) : p[0], ...p.slice(1, 6), (hem ? '0/0 ' : '') + tr.join(', ')]; });
const ghiDong = (f, L, dau = '[', cuoi = ']') => { if (f === 'dia-diem.json') L = locDiaDiem(L); L = locNhay(L); for (const q of L) if (f === 'nha.json' && Array.isArray(q) && typeof q[3] === 'string' && NHAY(q[3])) q[3] = 0; const s = dau + '\n' + L.map(v => JSON.stringify(v)).join(',\n') + '\n' + cuoi + '\n', m = s.match(/https?:|www\.|[\w.-]+@[\w-]+\.\w+|"(phone|email|website|contact:[a-z]+)":/gi); if (m) throw Error(f + ' còn thông tin liên hệ: ' + m.slice(0, 5)); fs.writeFileSync(path.join(RA, f), s); log('ghi', f, L.length, 'dòng', (Buffer.byteLength(s) / 1e6).toFixed(2), 'MB'); };
const locThe = t => { const o = {}; for (const k in t || {}) if (THE.test(k)) { const v = sach(t[k]); if (v) o[k] = v; } return o; };

// ---------- OSM ----------
async function osm() {
  const box = k => { const [w, s, e, n] = ll(k); return [s, w, n, e].map(v => v.toFixed(6)).join(','); }, a = box(K_TAY), v = box(K_VANH), may = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  const VIEC = {
    duong: `way[highway](${a});node[highway~'^(traffic_signals|crossing|bus_stop|stop)$'](${a});way[railway](${a});node[railway](${a});relation[type=restriction](${a});`,
    nha: `way[building](${a});relation[building](${a});way['building:part'](${a});`,
    dat: ['leisure', 'landuse', 'amenity', 'tourism', 'man_made', 'historic', 'place', 'natural', 'waterway', 'barrier'].map(k => `way[${k}](${a});`).join('') + ['leisure', 'landuse', 'amenity', 'natural'].map(k => `relation[${k}](${a});`).join('') + ['amenity', 'shop', 'tourism', 'leisure', 'natural', 'historic', 'office'].map(k => `node[${k}](${a});`).join(''),
    vanh: `way[highway~'^(motorway|trunk|primary|secondary|tertiary)(_link)?$'](${v});way[natural=water](${v});relation[natural=water](${v});way[waterway~'^(river|canal|riverbank)$'](${v});way[landuse~'^(forest|grass|cemetery|recreation_ground|religious|military)$'](${v});way[leisure~'^(park|garden|stadium|pitch)$'](${v});way[building]['building:levels'](${v});way[building][height](${v});`,
  };
  const kho = [];
  for (const [ten, q] of Object.entries(VIEC)) {
    const f = path.join(NHAP, 'osm-' + ten + '.json');
    for (let k = 0; !fs.existsSync(f); k++) {
      if (k > 11) throw Error('không tải được ' + ten);
      try { const r = await fetch(may[k % may.length], { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(`[out:json][timeout:120];(${q});out body geom;`), signal: AbortSignal.timeout(150e3) }), d = r.ok ? JSON.parse(await r.text()) : null; if (!d?.osm3s || d.remark) throw Error('HTTP ' + r.status + ' ' + (d?.remark || '')); fs.writeFileSync(f, JSON.stringify(d)); log(ten, d.elements.length, 'phần tử', d.osm3s.timestamp_osm_base); } catch (e) { log('hỏng', ten, e.message.slice(0, 90)); await ngu(4000 * (k + 1)); }
    }
    kho.push(...docJ(f).elements);
  }
  const co = new Set(); for (const f of ['osm.json', 'osm-q1.json', 'osm-vanh.json']) for (const e of docJ(path.join(CU, f))) co.add(e[0] + e[1]);
  const m = new Map(); for (const e of kho) { const k = e.type[0] + e.id; if (co.has(k) || m.has(k)) continue; goThe(e); const t = locThe(e.tags); if (!Object.keys(t).some(q => DUNG.test(q))) continue; if (e.type === 'node') m.set(k, ['n', e.id, nguyen(e.lat), nguyen(e.lon), t]); else if (e.type === 'way') { if (e.geometry) m.set(k, ['w', e.id, goiHinh(e.geometry), t.highway && e.nodes ? hieu(e.nodes) : 0, t]); } else { const mm = (e.members || []).filter(q => q.type === 'way' && q.geometry).map(q => [q.role === 'inner' ? 1 : 0, goiHinh(q.geometry)]); if (mm.length) m.set(k, ['r', e.id, mm, t]); } }
  ghiDong('osm.json', [...m.values()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
}

// ---------- Overture ----------
let con = null; const hoi = async s => { if (!con) { const { DuckDBInstance } = await goi('@duckdb/node-api'); con = await (await DuckDBInstance.create(':memory:')).connect(); for (const q of ['INSTALL httpfs', 'LOAD httpfs', 'INSTALL spatial', 'LOAD spatial', "SET s3_region='us-west-2'", 'SET threads=8']) await con.run(q); } return (await con.runAndReadAll(s)).getRowObjectsJson(); };
const bang = (c, l) => `read_parquet('s3://overturemaps-us-west-2/release/${BAN}/theme=${c}/type=${l}/*', hive_partitioning=1)`, cham = ([x0, y0, x1, y1]) => `bbox.xmin <= ${x1} AND bbox.xmax >= ${x0} AND bbox.ymin <= ${y1} AND bbox.ymax >= ${y0}`;
async function nha() {
  const NG = { O: 0, M: 1, G: 2 }, ds = await hoi(`SELECT id, names.primary AS name, height, num_floors, class, subtype, sources[1].dataset AS src, sources[1].record_id AS rec, ST_AsGeoJSON(geometry) AS g FROM ${bang('buildings', 'building')} WHERE ${cham(ll(K_NHA))}`);
  const co = new Set(docJ(path.join(CU, 'nha.json')).v.map(b => b[0])), giu = new Set(), L = [];
  for (const b of ds.sort((a, c) => a.id < c.id ? -1 : 1)) { const ma = goiMa(b.id); if (co.has(ma) || giu.has(ma)) continue; giu.add(ma); const g = JSON.parse(b.g), ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; L.push([ma, NG[b.src[0]] ?? 1, b.src === 'OpenStreetMap' && b.rec ? b.rec.split('@')[0] : 0, sach(b.name || '') || 0, b.height || 0, b.num_floors || 0, b.class || 0, b.subtype || 0, [0, 0, 0, 0, 0], ...ps.map(p => goiVong(p[0]))]); }
  log('Overture', ds.length, 'nhà, mới', L.length); ghiDong('nha.json', L, '{"v":[', ']}');
  const phan = (await hoi(`SELECT building_id, height, num_floors, ST_AsGeoJSON(geometry) AS g FROM ${bang('buildings', 'building_part')} WHERE ${cham(ll(K_NHA))}`)).filter(p => p.building_id && giu.has(goiMa(p.building_id)));
  ghiDong('nha-phan.json', phan.map(b => { const g = JSON.parse(b.g); return [goiMa(b.building_id), b.height || 0, b.num_floors || 0, goiVong((g.type === 'Polygon' ? g.coordinates : g.coordinates[0])[0])]; }).sort((a, b) => a[0] < b[0] ? -1 : 1));
}
async function diadiem() {
  const [x0, y0, x1, y1] = ll(K_CHOI), ds = await hoi(`SELECT names.primary AS name, basic_category AS cat, confidence AS conf, addresses[1].freeform AS addr, operating_status AS st, ST_X(geometry) AS lon, ST_Y(geometry) AS lat FROM ${bang('places', 'place')} WHERE bbox.xmin BETWEEN ${x0} AND ${x1} AND bbox.ymin BETWEEN ${y0} AND ${y1}`);
  const co = new Set(docJ(path.join(CU, 'dia-diem.json')).map(p => p[0] + p[4] + p[5]));
  ghiDong('dia-diem.json', ds.filter(p => p.conf >= .5 && sach(p.name)).map(p => [sach(p.name), p.cat || '', +(+p.conf).toFixed(6), p.st || 0, nguyen(p.lat), nguyen(p.lon), sach(p.addr || '') || '']).filter(p => !co.has(p[0] + p[4] + p[5])).sort((a, b) => a[4] - b[4] || a[5] - b[5]));
}

// ---------- lưới cao 2023 ----------
async function cao() {
  const proj4 = (await goi('proj4')).default, { fromUrl } = await goi('geotiff'), NEN = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/', G = 2; proj4.defs('U', '+proj=utm +zone=48 +datum=WGS84 +units=m'); const toU = proj4('WGS84', 'U'), g2u = (x, z) => toU.forward(LL(x, z));
  const X0 = -4600, Z0 = 850, X1 = -1060, Z1 = 5350, W = (X1 - X0) / G, H = (Z1 - Z0) / G, goc = [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]].map(p => g2u(...p)), e0 = Math.floor(Math.min(...goc.map(p => p[0]))) - 6, e1 = Math.ceil(Math.max(...goc.map(p => p[0]))) + 6, n0 = Math.floor(Math.min(...goc.map(p => p[1]))) - 6, n1 = Math.ceil(Math.max(...goc.map(p => p[1]))) + 6, uw = e1 - e0, uh = n1 - n0;
  const m = await (await fetch(NEN + 'manifests/31_EPSG_32648_2023_06_30.json', { headers: { 'User-Agent': UA } })).json(), o = []; for (const t of m.tilesets) for (const s of t.sources) { const a = s.affineTransform, d = s.dimensions, x0 = a.translateX, y1 = a.translateY, x1 = x0 + d.width * a.scaleX, y0 = y1 + d.height * a.scaleY; if (x0 < e1 && x1 > e0 && y0 < n1 && y1 > n0) o.push([s.uris[0], x0, y0, x1, y1]); }
  const ca = new Float32Array(uw * uh), co = new Float32Array(uw * uh);
  for (const [uri, x0, y0, x1, y1] of o) { const a = Math.max(e0, x0), b = Math.min(e1, x1), c = Math.max(n0, y0), d = Math.min(n1, y1), im = await (await fromUrl(NEN + 'geotiffs/31' + uri)).getImage(14), rong = b - a, dai = d - c, r = await im.readRasters({ window: [a - x0, y1 - d, b - x0, y1 - d + dai], samples: [1, 2] }); for (let j = 0; j < dai; j++) for (let i = 0; i < rong; i++) { const q = (n1 - d + j) * uw + (a - e0) + i; ca[q] = Math.max(0, r[0][j * rong + i]) || 0; co[q] = Math.max(0, r[1][j * rong + i]) || 0; } log('đọc', uri, rong, 'x', dai); }
  const nx = Math.ceil(W * G / 100) + 1, nz = Math.ceil(H * G / 100) + 1, K = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) K.push(g2u(X0 + i * 100, Z0 + j * 100));
  const oh = Buffer.alloc(W * H), op = Buffer.alloc(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, p = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const fx = (i + (a + .5) / 4) * G / 100, fz = (j + (b + .5) / 4) * G / 100, c = Math.min(nx - 2, Math.floor(fx)), d = Math.min(nz - 2, Math.floor(fz)), u = fx - c, v = fz - d, q = [K[d * nx + c], K[d * nx + c + 1], K[(d + 1) * nx + c], K[(d + 1) * nx + c + 1]], E = (q[0][0] * (1 - u) + q[1][0] * u) * (1 - v) + (q[2][0] * (1 - u) + q[3][0] * u) * v, N = (q[0][1] * (1 - u) + q[1][1] * u) * (1 - v) + (q[2][1] * (1 - u) + q[3][1] * u) * v, k = Math.floor(n1 - N) * uw + Math.floor(E - e0); s += ca[k]; p += co[k]; } oh[j * W + i] = Math.min(255, Math.round(s / 16 / .4)); op[j * W + i] = Math.min(255, Math.round(p / 16 / .005)); }
  // số đo từng nhà, cách tính như tai-cao.mjs
  const N = docJ(path.join(RA, 'nha.json')).v, trong = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }, S = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); }, mo = h => { const o = []; let a = 0, b = 0; for (let i = 0; i < h.length; i += 2) { a += h[i]; b += h[i + 1]; o.push(P(a / 1e7, b / 1e7)); } return o; };
  const chan = new Uint8Array(W * H); // hình trước đè lên: chỉ xét trong phần bù, phần cũ đã tô ở data/q2
  { const cu = docJ(path.join(CU, 'nha.json')).v; for (const b of cu) for (const h of b.slice(9)) { const r = mo(h); if (r[0][0] < X0 || r[0][0] > X1 || r[0][1] < Z0 || r[0][1] > Z1) continue; toMau(r, () => 1); } }
  function toMau(r, f) { let z0 = 1e9, z1 = -1e9; for (const q of r) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } for (let j = Math.max(0, Math.ceil((z0 - Z0) / G - .5)); j < H && Z0 + (j + .5) * G < z1; j++) { const z = Z0 + (j + .5) * G, X = []; for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], c = r[k]; if ((a[1] > z) !== (c[1] > z)) X.push((c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]); } X.sort((a, c) => a - c); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - X0) / G - .5)); i < W && X0 + (i + .5) * G < X[k + 1]; i++) chan[j * W + i] = f(chan[j * W + i]); } }
  const mau = (r, dx, dz) => { const st = Math.max(.9, Math.min(3, Math.sqrt(S(r)) / 9)), xs = r.map(q => q[0]), zs = r.map(q => q[1]), v = []; let pr = 0; for (let z = Math.min(...zs) + st / 2; z < Math.max(...zs); z += st) for (let x = Math.min(...xs) + st / 2; x < Math.max(...xs); x += st) if (trong(r, x, z)) { const i = Math.floor((x + dx - X0) / G), j = Math.floor((z + dz - Z0) / G); if (i < 0 || j < 0 || i >= W || j >= H) continue; v.push(oh[j * W + i] * .4); pr += op[j * W + i] * .005; } v.sort((a, b) => a - b); return { h: v.length < 3 ? 0 : v[Math.floor(v.length * .85)], pr: v.length ? pr / v.length : 0 }; };
  for (const b of N) { const ps = b.slice(9).map(mo).sort((a, c) => S(c) - S(a)); let q = mau(ps[0], 0, 0); if (q.h > 30) { const q2 = mau(ps[0], q.h > 60 ? -4.7 : -3.7, q.h > 60 ? -2.2 : -3); if (q2.h > q.h) q = q2; } let n = 0, c = 0; for (const p of ps) toMau(p, o => { n++; if (o) c++; return 1; }); b[8] = [Math.round(ps.reduce((s, p) => s + S(p), 0)), +(q.h < 1.6 ? 0 : q.h + .8).toFixed(1), +q.pr.toFixed(2), 0, +(n ? c / n : 0).toFixed(2)]; }
  ghiDong('nha.json', N, '{"v":[', ']}');
  // lưới: phần nằm trong khung lưới lớn (gốc -3700, -3950) và trong khung chơi
  const xa = Math.max(-3700, K_CHOI[0]), i0 = (xa - X0) / G, j0 = (K_CHOI[1] - Z0) / G, w = (K_CHOI[2] - xa) / G, h = (K_CHOI[3] - K_CHOI[1]) / G, L = [oh, op].map(s => { const d = Buffer.alloc(w * h); for (let j = 0; j < h; j++) s.copy(d, j * w, (j0 + j) * W + i0, (j0 + j) * W + i0 + w); return d; }), dau = Buffer.from(JSON.stringify({ x0: (xa + 3700) / 2, y0: (K_CHOI[1] + 3950) / 2, w, h, goc: [-3700, -3950], o: 2, nguon: 'Google Open Buildings 2.5D Temporal v1, 2023-06-30, CC BY 4.0' })), so = Buffer.alloc(4); so.writeUInt32LE(dau.length); const z = zlib.gzipSync(Buffer.concat([so, dau, ...L]), { level: 9 }); z[9] = 255; fs.writeFileSync(path.join(RA, 'luoi.bin.gz'), z); log('luoi.bin.gz', w, 'x', h, (z.length / 1e6).toFixed(2), 'MB');
}
function loc() { const d = f => docJ(path.join(RA, f)); ghiDong('osm.json', d('osm.json')); ghiDong('dia-diem.json', d('dia-diem.json')); ghiDong('nha.json', d('nha.json').v, '{"v":[', ']}'); }
for (const v of viec) await { osm, nha, diadiem, cao, loc }[v]();
process.exit(0);
