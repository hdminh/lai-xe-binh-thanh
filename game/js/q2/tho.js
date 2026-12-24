// Thợ dựng khối (Web Worker dạng module). Nhận { k:'dung', i, j }, đọc data/q2/k/<i>_<j>.json, gọi lại đúng các hàm dựng của lõi
// (buildGround, buildStreet, buildBuildings, buildWires) trên bản W riêng ở chế độ W.kh, rồi gửi về mảng số để luồng chính chỉ việc đưa lên GPU.
// three nạp qua ../three.js (địa chỉ đầy đủ) vì worker không có import map.
const cho = []; let mo = null; // tin tới trước khi nạp xong module thì xếp hàng
onmessage = e => { mo ? mo(e.data) : cho.push(e.data); };

const cay = await import('./cay.js'); // nạp trước khi giả document để cay.js không vẽ atlas lá ở đây
const { veNha } = await import('./nha2.js').catch(e => { console.warn('nha2.js', e); return {}; });
self.document = { createElement: () => new OffscreenCanvas(1, 1) }; // chỉ để vẽ ảnh cấp đường
const { W, docO, docNha, docRao, docTuyen, docKhoi, napDoThi, cuaLoi, hash } = await import('../data.js');
const { GB, buildGround, prepElev, bigRoadsKhoi, pillars, rails, onB } = await import('../ground.js');
const { S, surf } = await import('../props.js');
const { buildStreet } = await import('../street.js');
const { buildBuildings } = await import('../buildings.js');
const { buildWires } = await import('../wires.js');
const { elevAt } = await import('../ground.js');
const { trongNhaChe } = await import('./moc/tuyen-ngam.js');
const V = await import('./vat.js');
const { Color } = await import('../three.js');
void cay;

const K = 480, T = 160, TEN = ['ho', 'den', 'den2', 'den3', 'den4', 'xe', 'ghe', 'du', 'quay', 'cot2', 'cot1', 'cotmv', 'bienap', 'cuon0', 'cuon1', 'tu'];
let low = false, atlas = null, snCu = 0, nPoi = null, KD = [], khongDen = [];
const lin = h => { const c = new Color(h); return [c.r, c.g, c.b]; };

// ---- nén một thùng đỉnh thành mảng số ----
let GX = 0, GZ = 0; // góc khối: đỉnh ghi theo góc khối để số thực 32 bit đủ mịn khi xa gốc hàng cây số
const chuyen = []; const gui = a => { chuyen.push(a.buffer); return a; };
function goi(g) {
  const n = g.p.length / 3; if (!n || !g.i.length) return null;
  const p = gui(new Float32Array(g.p.length)), N = gui(new Int8Array(n * 3)), o = { p, n: N, x: {} }; doi(p, g.p); for (let i = 0; i < n * 3; i++) N[i] = Math.round(g.n[i] * 127);
  for (const k in g.ex) {
    const s = g.ex[k], a = g.x[k];
    if (k === 'k') { o.x.k = [gui(new Uint8Array(a)), 1, false]; continue; }
    if (k === 'color' || k === 'col') { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; if (m <= 1) { const c = gui(new Uint8Array(a.length)); for (let i = 0; i < a.length; i++) c[i] = Math.round(a[i] * 255); o.x[k] = [c, s, true]; continue; } }
    o.x[k] = [gui(new Float32Array(a)), s, false];
  }
  o.i = gui(n > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i)); cau(o, p); return o;
}
function doi(p, a) { for (let i = 0; i < p.length; i += 3) { p[i] = a[i] - GX; p[i + 1] = a[i + 1]; p[i + 2] = a[i + 2] - GZ; } }
function cau(o, p) { // hình cầu bao, tính sẵn cho luồng chính
  let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; }
  o.c = [(a + d) / 2, (b + e) / 2, (c + f) / 2, Math.hypot(d - a, e - b, f - c) / 2 + .1];
}
function goiDay(n) { if (!n?.i.length) return null; const p = gui(new Float32Array(n.p.length)); doi(p, n.p); const o = { p, x: { color: [gui(new Uint8Array(n.c)), 3, true] }, i: gui(p.length / 3 > 65535 ? new Uint32Array(n.i) : new Uint16Array(n.i)) }; cau(o, p); return o; }
const SO = 9; // một vật rải: x, z, y, a, s, sy, lx, lz, chỉ số màu
const goiVat = L => { const a = gui(new Float32Array(L.length * SO)); L.forEach((t, i) => a.set([t.x, t.z, t.y || 0, t.a || 0, t.s ?? 1, t.sy ?? 1, t.lx || 0, t.lz || 0, t.m ?? -1], i * SO)); return a; };

// ---- tường va chạm: 8 số mỗi đoạn, xem themTuong() trong player.js ----
function tuong(cot) {
  const o = [], them = (x0, z0, x1, z1, y0, y1, r = -1, thap = 0) => o.push(x0, z0, x1, z1, y0, y1, r, thap);
  for (const b of W.bld) if (b.type !== 9) b.p.forEach((a, i) => { const q = b.p[(i + 1) % b.p.length]; them(a[0], a[1], q[0], q[1], -1, b.h); });
  for (const t of W.tiles) { const f = (rs, y0, y1) => { for (const r of rs) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; if (!onB(a, b, T)) them(a[0], a[1], b[0], b[1], y0, y1, -1, y0 === -1 ? 1 : 0); } }; t.m.forEach(m => f(m, -1, .9)); t.w.forEach(m => f(m, -3, .9)); }
  for (const r of rails) them(...r); for (const p of pillars) them(p[0], p[1], p[0], p[1], -1, p[3] ?? (p[2] > .6 ? 6 : 2.4), p[2]); for (const c of cot) them(c[0], c[1], c[0], c[1], -1, c[3] ?? (c[2] > .6 ? 6 : 2.4), c[2]);
  return gui(new Float32Array(o));
}

// ---- cột đèn chung: đi từng cạnh để bỏ cột ở chỗ mốc tự dựng đèn (khongDen) và cột mọc sát cột của cạnh khác ----
// cạnh rất ngắn nối nhau thì mỗi cạnh tự đặt cột đầu của nó, dồn lại thành chùm; nhánh rẽ hẹp thì hai lề đứng sát nhau. Cách dưới 9 m, hoặc dưới 18 m mà cùng hướng cần, thì chỉ giữ cột trước
function denDuong(kq) {
  const R = W.roads, giu = [], xa = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ten = ['den', 'den2', 'den3', 'den4'];
  try {
    for (const e of R) {
      const k = { ...kq, den: [], cot: [], quang: [], vat: Object.fromEntries(ten.map(t => [t, []])) }; W.roads = [e]; V.denDuong(k); if (!k.den.length) continue;
      const cam = khongDen.filter(q => q[0].test(e.name)), cot = ten.flatMap(t => k.vat[t].map(c => ({ ...c, t }))), moi = [];
      const bo = c => trongNhaChe(c.x, c.z) || cam.some(q => Math.hypot(c.x - q[1], c.z - q[2]) < q[3]) || giu.some(g => { const d = xa(c, g); return Math.abs((c.y || 0) - (g.y || 0)) < 3 && (d < 9 || d < 18 && c.a !== undefined && g.a !== undefined && Math.cos(c.a - g.a) > .9); });
      const tot = new Set(); for (const c of cot) if (!bo(c) && ![...tot].some(g => xa(c, g) < 9)) tot.add(c); const cua = (x, z) => cot.find(c => Math.hypot(c.x - x, c.z - z) < 3.2), nhan = (x, z) => tot.has(cua(x, z));
      for (const c of tot) { moi.push(c); const { t, ...v } = c; kq.vat[t].push(v); }
      for (const l of k.den) { const c = cua(l.x, l.z); if (c ? tot.has(c) : !bo(l)) { kq.den.push(l); if (!c) moi.push({ x: l.x, z: l.z, y: l.y }); } } // không có cột: đèn của khối bên, chỉ lấy phần sáng hắt sang
      for (const q of k.quang) if (nhan(q[0], q[2])) kq.quang.push(q); for (const q of k.cot) if (nhan(q[0], q[1])) kq.cot.push(q); giu.push(...moi);
    }
  } finally { W.roads = R; }
}

function trongKhung(L, X, Z, f) { return L.filter(t => { const [x, z] = f(t); return x >= X && x < X + K && z >= Z && z < Z + K; }); }

async function dung(i, j) {
  const t0 = performance.now(), f = await docKhoi(i, j), t1 = performance.now(), X = i * K, Z = j * K, G = W.goc; GX = X; GZ = Z; chuyen.length = 0; pillars.length = rails.length = 0;
  // raster và các mảng con của khối
  const trang = V.giaiRaster(f.s); S.w = S.h = V.RONG; S.g = trang; W.b = [X - V.LE * S.cell, Z - V.LE * S.cell, X + K + V.LE * S.cell, Z + K + V.LE * S.cell];
  const o = new Map(), kh = W.kh = {
    i, j, x: X, z: Z, o, snCu, rails, tha: false, bo: (f.bo || []).map(b => [b[0], docTuyen(b[1])]), veNha: veNha && ((b, t, kit) => { if (kit.nGen > 0) kit.nGen -= snCu; return veNha(b, t, kit); }), // nha2.js đánh số biển bằng nGen + b.sn, mà b.sn tính cả tên cũ
    cua: (x, z) => kh.tha || (x >= X && x < X + K && z >= Z && z < Z + K && !cuaLoi(x, z)), gan: (x, z, m) => x > X - m && x < X + K + m && z > Z - m && z < Z + K + m,
    lay: (x, z) => { const a = Math.min(2, Math.max(0, Math.floor((x - X) / T))), b = Math.min(2, Math.max(0, Math.floor((z - Z) / T))), k = b * 3 + a; let q = o.get(k); if (!q) o.set(k, q = { x: X + (a + .5) * T, z: Z + (b + .5) * T, w: new GB({ fa: 4, col: 3 }), d: new GB({ color: 3 }), s: new GB({ uv: 2 }), r: new GB({ uv: 2 }) }); return q; } };
  W.roads = V.duongQuanh(X - 40, Z - 40, X + K + 40, Z + K + 40); W.tiles = f.t.map(docO); W.bar = (f.bar || []).map(docRao);
  W.bld = (f.b || []).map(b => { const q = docNha(b, 0); if (b[6] < 0) { q.sn = undefined; q.fd = 0; } q.kn = b[7] >= 0 ? W.q2.kn[b[7]] || null : null; return q; });
  W.sig = G.sig.filter(s => !s.tat && kh.gan(s.x, s.z, 60)); W.cross = G.cross.filter(c => kh.gan(c[0] / 100, c[1] / 100, 6)); W.poi = trongKhung(G.poi, X, Z, p => [p.x, p.z]); W.fb = trongKhung(G.fb, X, Z, p => p.p[p.p.length >> 1]);
  const sc = { add() { } }, kq = { vat: Object.fromEntries(TEN.map(k => [k, []])), den: [], cot: [], quang: [], ngoi: [], cay: [], chong: new Map(), viahe: e => W.duoi === null || e.cls >= 3 }, M = {}; const moc = k => { M[k] = performance.now(); };
  buildGround(sc, null, null); const g = kh.g || new GB({ k: 1 }); V.boDat(g, f.bo); moc('dat');
  const { spots } = buildBuildings(sc, null, null, null, atlas); moc('nha');
  buildStreet(sc, null, null); moc('pho');
  V.vatDon(kq, f.vt, lin); denDuong(kq);
  const day = buildWires(sc, { over: (x, z, r) => { let h = null; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const v = elevAt(x + a, z + b, 99); if (v !== null && (h === null || v < h)) h = v; } return h; }, blocked: (x, z) => [[.8, 0], [-.8, 0], [0, .8], [0, -.8]].every(([a, b]) => surf(x + a, z + b) === 1), spots, col: (x, z, r) => { if (kh.cua(x, z)) kq.cot.push([x, z, r]); }, lamps: kq.den, low }); moc('day');
  for (const k in day.vat) kq.vat[k] = day.vat[k]; V.cayCoi(kq, f, day); V.doVia(kq, spots); moc('cay');
  // trang va chạm 640 x 640, ảnh cấp đường, ảnh đèn
  const N = V.CANH, tr = gui(new Uint8Array(N * N)); for (let q = 0; q < N; q++) tr.set(trang.subarray((q + V.LE) * V.RONG + V.LE, (q + V.LE) * V.RONG + V.LE + N), q * N);
  const big = gui(bigRoadsKhoi([X, Z, X + K, Z + K])), den = gui(V.anhDen(kq.den, X, Z)); moc('anh');
  const vat = {}; for (const k of TEN) if (kq.vat[k].length) vat[k] = goiVat(kq.vat[k]); for (const c of kq.cay || []) gui(c.m);
  const ra = { k: 'xong', i, j, tr, big, den, vat, cay: kq.cay || [], tg: tuong(kq.cot), ngoi: gui(new Float32Array(kq.ngoi.flat())), quang: gui(new Float32Array(kq.quang.flat())),
    g: goi(g), n: kh.w ? goi(kh.w) : null, bong: kh.bong ? goi(kh.bong) : null, day: [goiDay(day.far), ...day.gan.map(goiDay)].filter(Boolean), xaDay: !!day.far?.i.length, o: [...o.values()].map(q => ({ x: q.x, z: q.z, w: goi(q.w), d: goi(q.d), s: goi(q.s), r: goi(q.r) })) };
  moc('goi'); let p = t1; ra.ms = { tai: t1 - t0, tong: performance.now() - t1 }; for (const k in M) { ra.ms[k] = M[k] - p; p = M[k]; } ra.so = { nha: W.bld.length, cay: kq.soCay || 0, den: kq.den.length };
  W.kh = null; S.g = null; postMessage(ra, chuyen.slice());
}

let hang = Promise.resolve();
async function nhan(d) {
  if (d.k === 'mo') {
    low = d.low; W.khongTru = d.khongTru; W.khongTuong = d.khongTuong; khongDen = d.khongDen || []; await napDoThi(); prepElev(); V.chiMuc(); W.goc = { sig: W.sig, cross: W.cross, poi: W.poi, fb: W.fb }; snCu = d.snCu; atlas = { userData: { gen: 60, n: d.nAll }, image: { width: 4096 } }; W.signPoi = new Map(d.poi.map((t, i) => [t, d.poi0 + i])); W.pho = null; KD = W.q2.kd; void KD;
    postMessage({ k: 'mo' });
  } else if (d.k === 'dung') await dung(d.i, d.j).catch(e => { W.kh = null; postMessage({ k: 'loi', i: d.i, j: d.j, loi: String(e?.stack || e) }); });
}
mo = d => { hang = hang.then(() => nhan(d)).catch(e => postMessage({ k: 'loi', loi: String(e?.stack || e) })); };
cho.splice(0).forEach(mo); void hash;
