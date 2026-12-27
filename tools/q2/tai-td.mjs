// Dữ liệu thô của quận Thủ Đức cũ (bốn phường Hiệp Bình, Tam Bình, Thủ Đức, Linh Xuân) và vành quanh nó. Ghi bản gọn vào data/td/.
//
//   npm i --prefix data/new/q2/goi @duckdb/node-api geotiff proj4     (một lần)
//   node tools/q2/tai-td.mjs ranh      -> ranh.json                    (Overture, 10 giây)
//   node tools/q2/tai-td.mjs osm       -> osm.json, osm-vanh.json      (Overpass, 5 tới 15 phút, chạy lại chỉ tải phần thiếu)
//   node tools/q2/tai-td.mjs nha       -> data/new/q2/td/nha-tho.json, nha-phan.json (Overture)
//   node tools/q2/tai-td.mjs diadiem   -> data/new/q2/td/dia-diem-tho.json
//   node tools/q2/tai-td.mjs luoi      -> data/new/q2/td/luoi-tho.bin  (Google Open Buildings 2.5D, lưới 2 m)
//   node tools/q2/tai-td.mjs do        -> nha.json (kèm số đo), dia-diem.json, luoi.bin.gz, thap-luoi.json; chạy sau `nha`, `diadiem`, `luoi`; đổi ranh vùng chơi thì chạy lại
// Bốn việc osm, nha, diadiem, luoi không phụ thuộc nhau, chạy cùng lúc được.
//
// Định dạng từng tệp y như data/q2/ (đầu tho.mjs); docTho() nối vào sau phần quận 2, quận 1 nên số thứ tự nhà cũ không đổi.
// Đọc data/q2/ để bỏ phần đã có. Gỡ thẻ liên hệ, điểm nhạy cảm như tai-q1.mjs.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { P, LL, UA, thamSo, log, ngu, docJ, goi, sach, THO, GOC, goThe } from './tai-chung.mjs';
import { goiHinh, goiVong, goiMa, hieu, nguyen, THE, DUNG, doan } from './tho.mjs';

const { viec } = thamSo(), RA = path.join(GOC, 'data/td'), CU = [path.join(GOC, 'data/q2'), path.join(GOC, 'data/q1')], NHAP = path.join(THO, 'td');
fs.mkdirSync(RA, { recursive: true }); fs.mkdirSync(NHAP, { recursive: true });
if (!viec.length) { console.log('Dùng: node tools/q2/tai-td.mjs ranh|osm|nha|diadiem|luoi|do'); process.exit(1); }
const BAN = '2026-12-16.0', PHUONG = ['Phường Hiệp Bình', 'Phường Tam Bình', 'Phường Thủ Đức', 'Phường Linh Xuân'];
export const K_CHOI = [-2600, -10950, 10700, -900], K_VANH = [-3700, -11950, 12000, -900]; // mét trong game; hộp lưới K_VANH phải trùng ô chẵn với khung lưới trong tho.mjs
const ll = ([x0, z0, x1, z1]) => { const [w, n] = LL(x0, z0), [e, s] = LL(x1, z1); return [w, s, e, n]; };
const { NHAY } = await import('./xuat.mjs');
const locNhay = L => L.filter(q => { const t = q.at(-1); if (!t || typeof t !== 'object' || Array.isArray(t)) return typeof q[0] !== 'string' || typeof q[1] !== 'string' || !NHAY(q[0], q[1]); if (!NHAY(t.name || '', t.amenity || t.office || '') && !t.military && t.office !== 'diplomatic') return true; for (const k of ['name', 'amenity', 'office', 'military', 'government']) delete t[k]; return q[0] !== 'n' && Object.keys(t).length > 0; });
const LH = /https?:|www\.|[\w.-]+@[\w-]+\.\w+|"(phone|email|website|contact:[a-z]+)":/gi;
const ghiDong = (f, L, dau = '[', cuoi = ']') => { if (f !== 'thap-luoi.json' && f !== 'nha-phan.json') L = locNhay(L); if (f === 'nha.json') for (const q of L) if (typeof q[3] === 'string' && NHAY(q[3])) q[3] = 0; const s = dau + '\n' + L.map(v => JSON.stringify(v)).join(',\n') + '\n' + cuoi + '\n', m = s.match(LH); if (m) throw Error(f + ' còn thông tin liên hệ: ' + m.slice(0, 5)); fs.writeFileSync(path.join(RA, f), s); log('ghi', f, L.length, 'dòng', (Buffer.byteLength(s) / 1e6).toFixed(2), 'MB'); };
const locThe = t => { const o = {}; for (const k in t || {}) if (THE.test(k)) { const v = sach(t[k]); if (v) o[k] = v; } return o; };

// ---------- Overture ----------
let con = null;
const hoi = async s => { if (!con) { const { DuckDBInstance } = await goi('@duckdb/node-api'); con = await (await DuckDBInstance.create(':memory:')).connect(); for (const q of ['INSTALL httpfs', 'LOAD httpfs', 'INSTALL spatial', 'LOAD spatial', "SET s3_region='us-west-2'", 'SET threads=6', "SET memory_limit='1500MB'"]) await con.run(q); } return (await con.runAndReadAll(s)).getRowObjectsJson(); };
const bang = (c, l) => `read_parquet('s3://overturemaps-us-west-2/release/${BAN}/theme=${c}/type=${l}/*', hive_partitioning=1)`, cham = ([x0, y0, x1, y1]) => `bbox.xmin <= ${x1} AND bbox.xmax >= ${x0} AND bbox.ymin <= ${y1} AND bbox.ymax >= ${y0}`;
async function ranh() {
  const r = (await hoi(`SELECT names.primary AS name, subtype, ST_AsGeoJSON(geometry) AS g FROM ${bang('divisions', 'division_area')} WHERE ${cham(ll(K_CHOI))} AND country='VN'`)).filter(d => PHUONG.includes(d.name) && d.subtype === 'locality');
  if (r.length !== PHUONG.length) throw Error('Phải có đúng bốn phường, được ' + r.length);
  fs.writeFileSync(path.join(RA, 'ranh.json'), '[\n' + r.sort((a, b) => a.name < b.name ? -1 : 1).map(d => JSON.stringify({ g: JSON.parse(d.g) })).join(',\n') + '\n]\n'); log('ranh', r.length);
}
async function nha() {
  const NG = { O: 0, M: 1, G: 2 }, B = ll(K_VANH);
  const co = new Set(CU.flatMap(d => docJ(path.join(d, 'nha.json')).v.map(b => b[0]))), giu = new Set(), L = [];
  const ds = await hoi(`SELECT id, names.primary AS name, height, num_floors, class, subtype, sources[1].dataset AS src, sources[1].record_id AS rec, ST_AsGeoJSON(geometry) AS g FROM ${bang('buildings', 'building')} WHERE ${cham(B)}`); log('Overture', ds.length, 'nhà');
  for (const b of ds.sort((a, c) => a.id < c.id ? -1 : 1)) { const ma = goiMa(b.id); if (co.has(ma) || giu.has(ma)) continue; giu.add(ma); const g = JSON.parse(b.g), ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; L.push([ma, NG[b.src[0]] ?? 1, b.src === 'OpenStreetMap' && b.rec ? b.rec.split('@')[0] : 0, sach(b.name || '') || 0, b.height || 0, b.num_floors || 0, b.class || 0, b.subtype || 0, [0, 0, 0, 0, 0], ...ps.map(p => goiVong(p[0]))]); }
  fs.writeFileSync(path.join(NHAP, 'nha-tho.json'), '[\n' + L.map(v => JSON.stringify(v)).join(',\n') + '\n]\n'); log('nhà mới', L.length);
  const phan = (await hoi(`SELECT building_id, height, num_floors, ST_AsGeoJSON(geometry) AS g FROM ${bang('buildings', 'building_part')} WHERE ${cham(B)}`)).filter(p => p.building_id && giu.has(goiMa(p.building_id)));
  ghiDong('nha-phan.json', phan.map(b => { const g = JSON.parse(b.g); return [goiMa(b.building_id), b.height || 0, b.num_floors || 0, goiVong((g.type === 'Polygon' ? g.coordinates : g.coordinates[0])[0])]; }).sort((a, b) => a[0] < b[0] ? -1 : 1));
}
async function diadiem() {
  const [x0, y0, x1, y1] = ll(K_CHOI), ds = await hoi(`SELECT names.primary AS name, basic_category AS cat, confidence AS conf, addresses[1].freeform AS addr, operating_status AS st, ST_X(geometry) AS lon, ST_Y(geometry) AS lat FROM ${bang('places', 'place')} WHERE bbox.xmin BETWEEN ${x0} AND ${x1} AND bbox.ymin BETWEEN ${y0} AND ${y1}`);
  const co = new Set(CU.flatMap(d => docJ(path.join(d, 'dia-diem.json')).map(p => p[0] + p[4] + p[5])));
  const tat = ds.filter(p => p.conf >= .5 && sach(p.name)).map(p => [sach(p.name), p.cat || '', +(+p.conf).toFixed(6), p.st || 0, nguyen(p.lat), nguyen(p.lon), sach(p.addr || '') || '']).filter(p => !co.has(p[0] + p[4] + p[5])).sort((a, b) => a[4] - b[4] || a[5] - b[5]); // bản thô giữ cả khung, `do` mới cắt theo vùng chơi
  fs.writeFileSync(path.join(NHAP, 'dia-diem-tho.json'), JSON.stringify(tat)); log('địa điểm thô', tat.length);
}

// ---------- OSM: phần chi tiết theo ô quanh bốn phường, phần vành chỉ nước, đường lớn, mảng lớn, nhà có chiều cao ----------
const KHU = ['leisure', 'landuse', 'amenity', 'tourism', 'man_made', 'power', 'historic', 'place', 'office', 'shop', 'healthcare', 'embankment', 'attraction', 'barrier'], KHU_R = ['leisure', 'landuse', 'amenity', 'tourism', 'man_made', 'historic', 'place'], DIEM = ['amenity', 'shop', 'tourism', 'office', 'leisure', 'natural', 'man_made', 'power', 'historic', 'place', 'healthcare'];
const DAT = '^(forest|grass|meadow|industrial|commercial|retail|residential|cemetery|farmland|orchard|military|construction|recreation_ground|port|railway|religious|basin|reservoir)$';
const NHOM = {
  duong: b => `way[highway](${b});way['area:highway'](${b});way[railway](${b});way[public_transport](${b});node[highway](${b});node[railway](${b});node[barrier](${b});relation[type=restriction](${b});`,
  nha: b => `way[building](${b});relation[building](${b});way['building:part'](${b});relation['building:part'](${b});`,
  dat: b => KHU.map(k => `way[${k}](${b});`).join('') + KHU_R.map(k => `relation[${k}](${b});`).join('') + `way[bridge][!highway][!railway](${b});way[natural](${b});relation[natural](${b});way[waterway](${b});relation[waterway][type=multipolygon](${b});way[water](${b});` + DIEM.map(k => `node['${k}'](${b});`).join(''),
};
const VANH = {
  duong: b => `way[highway~'^(motorway|trunk|primary|secondary|tertiary)(_link)?$'](${b});way[railway~'^(rail|subway)$'](${b});`,
  dat: b => `way[natural~'^(water|wood|scrub|wetland|grassland)$'](${b});relation[natural~'^(water|wood|scrub|wetland)$'](${b});way[waterway~'^(river|canal|riverbank|dock)$'](${b});relation[waterway=riverbank](${b});way[landuse~'${DAT}'](${b});relation[landuse~'${DAT}'](${b});way[leisure~'^(park|golf_course|nature_reserve|garden|stadium|sports_centre)$'](${b});relation[leisure~'^(park|golf_course|nature_reserve|stadium)$'](${b});`,
  nha: b => ["building']['building:levels", "building']['height"].map(k => `way['${k}'](${b});relation['${k}'](${b});`).join(''),
};
async function osm() {
  const MAY = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'], box = k => { const [w, s, e, n] = ll(k); return [s, w, n, e].map(v => v.toFixed(6)).join(','); };
  const O = 2700, vong = docJ(path.join(RA, 'ranh.json')).flatMap(d => (d.g.type === 'Polygon' ? [d.g.coordinates] : d.g.coordinates).map(p => p[0].map(c => P(...c)))), dinh = vong.flat(), VIEC = [];
  const trong = (x, z) => vong.some(p => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; });
  for (let j = 0, z = K_CHOI[1]; z < K_CHOI[3]; z += O, j++) for (let i = 0, x = K_CHOI[0]; x < K_CHOI[2]; x += O, i++) { const L = 350; if (!dinh.some(q => q[0] > x - L && q[0] < x + O + L && q[1] > z - L && q[1] < z + O + L) && !trong(x + O / 2, z + O / 2)) continue; const b = box([x, z, x + O, z + O]); for (const g in NHOM) VIEC.push([`${g}_${i}${j}`, NHOM[g](b)]); }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const w = (K_VANH[2] - K_VANH[0]) / 2, h = (K_VANH[3] - K_VANH[1]) / 2, b = box([K_VANH[0] + i * w, K_VANH[1] + j * h, K_VANH[0] + (i + 1) * w, K_VANH[1] + (j + 1) * h]); for (const g in VANH) VIEC.push([`vanh_${g}_${i}${j}`, VANH[g](b)]); }
  const hang = VIEC.filter(v => !fs.existsSync(path.join(NHAP, 'osm-' + v[0] + '.json'))); log('việc', VIEC.length, 'còn', hang.length); let thieu = 0;
  await Promise.all([0, 1].map(async () => { // hai luồng cho nhẹ máy chủ
    while (hang.length) {
      const [ten, q] = hang.shift(); let xong = false;
      for (let k = 0; k < 12 && !xong; k++) try { const r = await fetch(MAY[k % MAY.length], { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(`[out:json][timeout:120];(${q});out body geom;`), signal: AbortSignal.timeout(150e3) }), d = r.ok ? JSON.parse(await r.text()) : null; if (!d?.osm3s || d.remark) throw Error('HTTP ' + r.status + ' ' + (d?.remark || '')); fs.writeFileSync(path.join(NHAP, 'osm-' + ten + '.json'), JSON.stringify(d)); xong = true; log('ok', ten, d.elements.length); } catch (e) { log('hỏng', ten, e.message.slice(0, 80)); await ngu(2500 * (k + 1)); }
      if (!xong) thieu++; await ngu(400);
    }
  }));
  if (thieu) throw Error(`còn thiếu ${thieu} việc, chạy lại lệnh này`);
  // phần tử đã có ở osm.json, osm-q1.json của quận 2 thì bỏ; có ở vành cũ thì vẫn giữ (docTho bỏ bản trong vành)
  const co = new Set(['osm.json', 'osm-q1.json'].flatMap(f => docJ(path.join(CU[0], f)).map(e => e[0] + e[1]))), vanhCu = new Set([...docJ(path.join(CU[0], 'osm-vanh.json')), ...docJ(path.join(CU[1], 'osm.json'))].map(e => e[0] + e[1]));
  const gom = (ds, bo) => { const m = new Map(); for (const [ten] of ds) for (const e of docJ(path.join(NHAP, 'osm-' + ten + '.json')).elements) { const k = e.type[0] + e.id; if (bo(k) || m.has(k)) continue; goThe(e); const t = locThe(e.tags); if (!Object.keys(t).some(q => DUNG.test(q))) continue; if (e.type === 'node') m.set(k, ['n', e.id, nguyen(e.lat), nguyen(e.lon), t]); else if (e.type === 'way') { if (e.geometry) m.set(k, ['w', e.id, goiHinh(e.geometry), t.highway && e.nodes ? hieu(e.nodes) : 0, t]); } else { const mm = (e.members || []).filter(q => q.type === 'way' && q.geometry).map(q => [q.role === 'inner' ? 1 : 0, goiHinh(q.geometry)]); if (mm.length) m.set(k, ['r', e.id, mm, t]); } } return m; };
  const xep = m => [...m.values()].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]), A = gom(VIEC.filter(v => !v[0].startsWith('vanh')), k => co.has(k)); ghiDong('osm.json', xep(A));
  ghiDong('osm-vanh.json', xep(gom(VIEC.filter(v => v[0].startsWith('vanh')), k => co.has(k) || vanhCu.has(k) || A.has(k))));
}

// ---------- lưới cao 2023, 2 m, thẳng trục toạ độ game ----------
const G = 2, [LX, LZ, LX1, LZ1] = K_VANH, W = (LX1 - LX) / G, H = (LZ1 - LZ) / G;
async function luoi() {
  const proj4 = (await goi('proj4')).default, { fromUrl } = await goi('geotiff'), NEN = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/'; proj4.defs('U', '+proj=utm +zone=48 +datum=WGS84 +units=m'); const toU = proj4('WGS84', 'U'), g2u = (x, z) => toU.forward(LL(x, z));
  const goc = [[LX, LZ], [LX1, LZ], [LX, LZ1], [LX1, LZ1]].map(p => g2u(...p)), e0 = Math.floor(Math.min(...goc.map(p => p[0]))) - 6, e1 = Math.ceil(Math.max(...goc.map(p => p[0]))) + 6, n0 = Math.floor(Math.min(...goc.map(p => p[1]))) - 6, n1 = Math.ceil(Math.max(...goc.map(p => p[1]))) + 6, uw = e1 - e0, uh = n1 - n0;
  const m = await (await fetch(NEN + 'manifests/31_EPSG_32648_2023_06_30.json', { headers: { 'User-Agent': UA } })).json(), o = []; for (const t of m.tilesets) for (const s of t.sources) { const a = s.affineTransform, d = s.dimensions, x0 = a.translateX, y1 = a.translateY, x1 = x0 + d.width * a.scaleX, y0 = y1 + d.height * a.scaleY; if (x0 < e1 && x1 > e0 && y0 < n1 && y1 > n0) o.push([s.uris[0], x0, y0, x1, y1]); }
  log('lưới', W, 'x', H, 'ô ảnh', o.length);
  const ca = new Uint16Array(uw * uh), co = new Uint8Array(uw * uh), viec = []; // cao cm, hiện diện 1/200
  for (const [uri, x0, y0, x1, y1] of o) { const a = Math.max(e0, x0), b = Math.min(e1, x1), c = Math.max(n0, y0), d = Math.min(n1, y1); if (a >= b || c >= d) continue; const im = await (await fromUrl(NEN + 'geotiffs/31' + uri)).getImage(14); for (let y = 0; y < d - c; y += 1024) viec.push([im, a, b, x0, y1, d, y, Math.min(1024, d - c - y)]); }
  let xong = 0; const n = viec.length;
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (viec.length) { const [im, a, b, x0, y1, d, y, hh] = viec.shift(), rong = b - a; let r = null; for (let k = 0; !r; k++) try { r = await im.readRasters({ window: [a - x0, y1 - d + y, b - x0, y1 - d + y + hh], samples: [1, 2] }); } catch (e) { if (k > 5) throw e; await ngu(1500 * (k + 1)); } for (let j = 0; j < hh; j++) for (let i = 0; i < rong; i++) { const q = (n1 - d + y + j) * uw + (a - e0) + i, k = j * rong + i; ca[q] = Math.max(0, Math.min(65000, Math.round(r[0][k] * 100))) || 0; co[q] = Math.max(0, Math.min(200, Math.round(r[1][k] * 200))) || 0; } if (++xong % 5 === 0 || xong === n) log('đọc', xong + '/' + n); } }));
  const B = 100 / G, nx = Math.ceil(W / B) + 1, nz = Math.ceil(H / B) + 1, K = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) K.push(g2u(LX + i * 100, LZ + j * 100));
  const oh = Buffer.alloc(W * H), op = Buffer.alloc(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, p = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const fx = (i + (a + .5) / 4) / B, fz = (j + (b + .5) / 4) / B, c = fx | 0, d = fz | 0, u = fx - c, v = fz - d, A = K[d * nx + c], Q = K[d * nx + c + 1], R = K[(d + 1) * nx + c], S = K[(d + 1) * nx + c + 1], k = Math.floor(n1 - ((A[1] * (1 - u) + Q[1] * u) * (1 - v) + (R[1] * (1 - u) + S[1] * u) * v)) * uw + Math.floor((A[0] * (1 - u) + Q[0] * u) * (1 - v) + (R[0] * (1 - u) + S[0] * u) * v - e0); s += ca[k]; p += co[k]; } oh[j * W + i] = Math.min(255, Math.round(s / 1600 / .4)); op[j * W + i] = Math.min(200, Math.round(p / 16)); }
  fs.writeFileSync(path.join(NHAP, 'luoi-tho.bin'), Buffer.concat([oh, op])); log('luoi-tho.bin', ((oh.length * 2) / 1e6).toFixed(0), 'MB');
}
async function locDd() { const f = path.join(NHAP, 'dia-diem-tho.json'); if (!fs.existsSync(f)) return log('chưa có địa điểm thô, bỏ qua; tải xong thì chạy `locdd`'); const { chu } = await import('./vung.mjs'), D = docJ(f), D2 = D.filter(p => chu(...P(p[5] / 1e7, p[4] / 1e7)) === 2); log('địa điểm', D.length, 'giữ', D2.length); ghiDong('dia-diem.json', D2); }
async function doNha() {
  const b0 = fs.readFileSync(path.join(NHAP, 'luoi-tho.bin')), oh = b0.subarray(0, W * H), op = b0.subarray(W * H), N = docJ(path.join(NHAP, 'nha-tho.json'));
  const S = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); }, mo = h => { const o = []; let a = 0, b = 0; for (let i = 0; i < h.length; i += 2) { a += h[i]; b += h[i + 1]; o.push(P(a / 1e7, b / 1e7)); } return o; }, trong = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const chan = new Uint8Array(W * H);
  const toMau = (r, f) => { let z0 = 1e9, z1 = -1e9; for (const q of r) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); } for (let j = Math.max(0, Math.ceil((z0 - LZ) / G - .5)); j < H && LZ + (j + .5) * G < z1; j++) { const z = LZ + (j + .5) * G, X = []; for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], c = r[k]; if ((a[1] > z) !== (c[1] > z)) X.push((c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]); } X.sort((a, c) => a - c); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - LX) / G - .5)); i < W && LX + (i + .5) * G < X[k + 1]; i++) chan[j * W + i] = f(chan[j * W + i]); } };
  for (const d of CU) for (const b of docJ(path.join(d, 'nha.json')).v) for (const h of b.slice(9)) { const r = mo(h); if (r[0][1] < LZ1 && r[0][1] > LZ && r[0][0] > LX && r[0][0] < LX1) toMau(r, () => 1); } // nhà cũ đứng trước
  const mau = (r, dx, dz) => { const st = Math.max(.9, Math.min(3, Math.sqrt(S(r)) / 9)), xs = r.map(q => q[0]), zs = r.map(q => q[1]), v = [], z1 = Math.max(...zs), x1 = Math.max(...xs); let pr = 0; for (let z = Math.min(...zs) + st / 2; z < z1; z += st) for (let x = Math.min(...xs) + st / 2; x < x1; x += st) if (trong(r, x, z)) { const i = Math.floor((x + dx - LX) / G), j = Math.floor((z + dz - LZ) / G); if (i < 0 || j < 0 || i >= W || j >= H) continue; v.push(oh[j * W + i] * .4); pr += op[j * W + i] * .005; } v.sort((a, b) => a - b); return { h: v.length < 3 ? 0 : v[Math.floor(v.length * .85)], pr: v.length ? pr / v.length : 0 }; };
  for (const b of N) { const ps = b.slice(9).map(mo).sort((a, c) => S(c) - S(a)); let q = mau(ps[0], 0, 0); if (q.h > 30) { const q2 = mau(ps[0], q.h > 60 ? -4.7 : -3.7, q.h > 60 ? -2.2 : -3); if (q2.h > q.h) q = q2; } let n = 0, c = 0; for (const p of ps) toMau(p, o => { n++; if (o) c++; return 1; }); b[8] = [Math.round(ps.reduce((s, p) => s + S(p), 0)), +(q.h < 1.6 ? 0 : q.h + .8).toFixed(1), +q.pr.toFixed(2), 0, +(n ? c / n : 0).toFixed(2)]; }
  // chỉ giữ nhà chạm khối chơi hoặc vành, địa điểm trong vùng chơi (cần ranh.json, osm.json đã có)
  const { KHOI, VANH, khoiCua } = await import('./vung.mjs'), coK = new Set([...KHOI, ...VANH].map(k => k[0] + ',' + k[1])), giu = N.filter(b => b.slice(9).some(h => mo(h).some(p => coK.has(khoiCua(...p).join(',')))));
  log('nhà', N.length, 'giữ', giu.length); ghiDong('nha.json', giu, '{"v":[', ']}'); await locDd();
  // cụm cao từ 35 m, hộp bao xoay (như tai-cao.mjs): bù cho tháp thiếu hình bao. Chỉ lấy phần bắc ranh quận 2 cũ, phía nam đã có trong data/q2/thap-luoi.json
  const hopXoay = pts => { let b = null; for (let a = 0; a < 90; a++) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const [x, z] of pts) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0 + G) * (v1 - v0 + G), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; if (!b || A < b.A) b = { A, a, l: u1 - u0 + G, w: v1 - v0 + G, x: cu * c - cv * s, z: cu * s + cv * c }; } return b; };
  const qua = new Uint8Array(W * H), kq = [], NG = 35 / .4, daCo = docJ(path.join(CU[0], 'thap-luoi.json')).v;
  for (let k = 0; k < W * H; k++) { if (qua[k] || oh[k] < NG) continue; const st = [k], m = []; let mx = 0, co = 0; qua[k] = 1; while (st.length) { const c = st.pop(), i = c % W; m.push(c); mx = Math.max(mx, oh[c] * .4); if (chan[c]) co++; for (const q of [i + 1 < W ? c + 1 : -1, i ? c - 1 : -1, c + W, c - W]) if (q >= 0 && q < W * H && !qua[q] && oh[q] >= NG) { qua[q] = 1; st.push(q); } } if (m.length < 38) continue;
    const pts = m.map(c => [LX + (c % W + .5) * G, LZ + (Math.floor(c / W) + .5) * G]), r = hopXoay(pts), n = pts.length, x = r.x + 4.7, z = r.z + 2.2; if (daCo.some(c => Math.hypot(c.x - x, c.z - z) < 25)) continue; kq.push({ x: +x.toFixed(1), z: +z.toFixed(1), l: +r.l.toFixed(1), w: +r.w.toFixed(1), a: r.a, dt: n * G * G, day: +(n * G * G / r.A).toFixed(2), hmax: +mx.toFixed(1), phu: +(co / n).toFixed(2), ph: 0 }); }
  kq.sort((a, b) => a.phu - b.phu || b.dt - a.dt); ghiDong('thap-luoi.json', kq, '{"v":[', ']}');
  // lưới gọn: ghi phần lệch so với dự đoán như luoi2023.bin.gz
  const dau = Buffer.from(JSON.stringify({ x0: LX, z0: LZ, w: W, h: H, o: 2, doan: 1, nguon: 'Google Open Buildings 2.5D Temporal v1, 2023-06-30, CC BY 4.0' })), so = Buffer.alloc(4); so.writeUInt32LE(dau.length); const L = [so, dau];
  for (const g of [oh, op]) { const v = Buffer.from(g), o = Buffer.alloc(W * H); for (let k = 0; k < v.length; k++) if (op[k] < 20) v[k] = 0; for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) o[k] = v[k] - doan(v, k, i, j, W) & 255; L.push(o); }
  const z = zlib.gzipSync(Buffer.concat(L), { level: 9 }); z[9] = 255; fs.writeFileSync(path.join(RA, 'luoi.bin.gz'), z); log('luoi.bin.gz', (z.length / 1e6).toFixed(2), 'MB');
}
for (const v of viec) await { ranh, osm, nha, diadiem, luoi, do: doNha, locdd: locDd }[v]();
process.exit(0);
