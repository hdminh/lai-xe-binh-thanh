// Vẽ nền bản đồ theo ô khi có quận 2, dùng chung cho ra-đa (hud.js) và bản đồ lớn (ban-do-lon.js). Chỉ có Bình Thạnh thì dùng MiniMap trong game.js.
// Mỗi ô là ảnh 480 px, năm mức nét; chỉ vẽ ô đang cần, chia nhỏ theo mili giây mỗi khung, bộ đệm LRU.
// Nguồn: lõi lấy từ W.tiles, W.bld, khu Landmark 81 từ veKhu81(); quận 2 và vành ngoài lấy từ xa.json, xa.bin; đường, metro từ W.
import { W, ko } from '../data.js';
import { veKhu81 } from '../game.js';

const now = () => performance.now();
export const PX = 480; // cạnh ô, px
const LE = 1; // lề mỗi ô, px: hai ô cạnh nhau vẽ chồng lên nhau nên không hở mạch
export const MUC = [.15, .4, 1, 2.5, 6]; // px mỗi mét; ô rộng 3200, 1200, 480, 192, 80 m (chẵn với lưới khối 480 m và ô 160 m)
const CELL = 480; // lưới tra cứu, m

export const MAU = {
  nen: '#d9d4c7', co: '#a9c98a', nuoc: '#7fb4d6', bui: '#b9c696', ct: '#cfc2a4', phu: '#efece4',
  nha: '#c6bfb0', nhaTo: '#a99f8c', vien: '#a89f8c', vienTo: '#8d8370',
  duong: ['#efece4', '#efece4', '#fff', '#fff', '#ffd25e', '#ffd25e'], le: '#9d9482', ray: '#2b62b5',
  mo: 'rgba(92,98,90,.4)', // phủ lên phần ngoài vùng chơi
  cauNgoai: '#b5b6ab', // = phu dưới lớp mo
  ngoaiQ2: '#a7a69a', // = nen dưới lớp mo: chỗ không có dữ liệu gì
};

// ---- dữ liệu cảnh xa. xa.js dùng xong thì xoá bản của nó (W.q2.xa) nên bản đồ giữ bản riêng;
// force-cache: xa.js vừa tải hai tệp này, lấy lại từ bộ đệm trình duyệt chứ không tải lần nữa ----
let xaP = null;
const goc = new URL('../../data/q2/', import.meta.url).href;
export function napXa() {
  const tai = f => fetch(goc + f, { cache: 'force-cache' });
  return xaP ||= Promise.all([
    tai('xa.json').then(r => r.ok ? r.json() : null),
    tai('xa.bin').then(r => r.ok ? r.arrayBuffer() : null),
  ]).then(([j, b]) => j?.khoi && b ? { j, b: new Uint8Array(b), nb: j.khoi.reduce((s, k) => s + k.c, 0) } : null).catch(() => null); // nb: số hộp nhà, cũng là bước nhảy giữa hai cột byte
}

export class BanDo {
  constructor() {
    this.o = new Map(); // khoá -> { b: ảnh | null, L, i, j, d: lượt dùng cuối }
    this.hang = []; this.can = new Set(); this.dang = null; this.luot = 0; this.tran = 18;
    this.tk = { ve: 0, ms: 0, dai: 0, bo: 0 }; // số đo
    this.khung = W.wb; this.mauNgoai = MAU.ngoaiQ2;
    napXa().then(x => { if (x) { this.xaL = new Map(); for (const k of x.j.khoi) { const q = ko(k.i, k.j); (this.xaL.get(q) || this.xaL.set(q, []).get(q)).push(k); } this.xa = x; this.lg = null; this.xoa(); } this.luoi(); this.khiDoi?.(); }); // dựng lưới ngay lúc tải, khỏi khựng khung hình đầu
  }

  // ---- mức nét cho tỉ lệ z (px CSS mỗi mét) trên màn mật độ D ----
  muc(z, D = 1) { const c = z * Math.min(D, 1.5) * .82; let L = 0; while (L < MUC.length - 1 && MUC[L] < c) L++; return L; }

  // Vẽ nền phủ [x0, z0, x1, z1] (mét) lên g; g đã đặt phép biến đổi sao cho một đơn vị là một mét.
  // Ô chưa có thì xếp hàng và mượn tạm ô mức khác. o.toi = [dx, dz]: báo trước phần sắp cần. Trả về số ô còn thiếu.
  ve(g, x0, z0, x1, z1, L, o = {}) {
    const T = PX / MUC[L], n = ++this.luot, thieu = [], co = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const quet = (a, b, c, d, f) => { const k = this.khung, i0 = Math.floor(Math.max(a, k[0]) / T), i1 = Math.floor((Math.min(c, k[2]) - .01) / T), j0 = Math.floor(Math.max(b, k[1]) / T), j1 = Math.floor((Math.min(d, k[3]) - .01) / T); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(i, j, khoa(L, i, j)); };
    quet(x0, z0, x1, z1, (i, j, k) => { const q = this.o.get(k); if (q) { q.d = n; co.push(q); } else thieu.push({ k, L, i, j, p: Math.hypot((i + .5) * T - cx, (j + .5) * T - cz) }); });
    const du = co.length + thieu.length;
    if (thieu.length) { // tạm mượn: mức thô trước, rồi mức nét hơn, sau cùng mới tới ô đúng mức
      const M = []; for (const q of this.o.values()) { if (q.L === L || !q.b) continue; const t = PX / MUC[q.L]; if (q.i * t < x1 && (q.i + 1) * t > x0 && q.j * t < z1 && (q.j + 1) * t > z0) M.push(q); }
      M.sort((a, b) => a.L - b.L); for (const q of M) { q.d = n; dan(g, q); }
      thieu.sort((a, b) => a.p - b.p);
    }
    for (const q of co) if (q.b) dan(g, q);
    const them = []; if (o.toi && (o.toi[0] || o.toi[1])) { const [a, b] = o.toi; quet(Math.min(x0, x0 + a), Math.min(z0, z0 + b), Math.max(x1, x1 + a), Math.max(z1, z1 + b), (i, j, k) => { const q = this.o.get(k); if (q) q.d = n; else if (!thieu.some(t => t.k === k)) them.push({ k, L, i, j, p: Math.hypot((i + .5) * T - cx, (j + .5) * T - cz) }); }); them.sort((a, b) => a.p - b.p); }
    this.hang = thieu.concat(them, o.nen || []); this.can = new Set(this.hang.map(q => q.k));
    if (this.dang && !this.can.has(this.dang.k)) this.dang = null; // đã kéo đi chỗ khác, khỏi vẽ nốt
    this.tran = Math.max(18, Math.ceil((du + them.length) * 1.5)); this.gon(); return thieu.length;
  }
  // các ô của mức thô nhất chưa có: bản đồ lớn cho vào o.nen để thu nhỏ lúc nào cũng có hình
  tong() { const T = PX / MUC[0], k = this.khung, o = []; for (let i = Math.floor(k[0] / T); i * T < k[2]; i++) for (let j = Math.floor(k[1] / T); j * T < k[3]; j++) if (!this.o.has(khoa(0, i, j))) o.push({ k: khoa(0, i, j), L: 0, i, j }); return o; }

  // vẽ tiếp hàng đợi trong khoảng ms mili giây; trả về số ô vừa xong
  nhip(ms) {
    if (!this.dang && !this.hang.length) return 0; const t0 = now(); let xong = 0;
    while (true) {
      if (!this.dang) { const q = this.hang.shift(); if (!q) break; if (this.o.has(q.k)) continue; this.dang = { ...q, b: this.veO(q), ms: 0 }; }
      const d = this.dang, t = now(), r = d.b.next(); d.ms += now() - t;
      if (r.done) { this.o.set(d.k, { k: d.k, L: d.L, i: d.i, j: d.j, b: r.value, d: this.luot }); this.tk.ve++; this.tk.ms += d.ms; if (d.ms > this.tk.dai) this.tk.dai = d.ms; this.dang = null; xong++; }
      if (now() - t0 > ms) break;
    }
    return xong;
  }
  // bỏ ô lâu không dùng. Mức thô nhất giữ luôn (nhiều nhất 20 ô)
  gon(tran = this.tran) { let n = 0; for (const q of this.o.values()) if (q.L) n++; if (n <= tran) return; const L = [...this.o.values()].filter(q => q.L && q.d < this.luot).sort((a, b) => a.d - b.d); for (const q of L) { if (n-- <= tran) break; this.bo(q); } }
  bo(q) { q.b?.close?.(); if (q.b && !q.b.close) q.b.width = q.b.height = 0; this.o.delete(q.k); this.tk.bo++; }
  xoa() { for (const q of [...this.o.values()]) this.bo(q); this.dang = null; this.hang = []; }
  get byte() { let n = 0; for (const q of this.o.values()) if (q.b) n += (PX + 2 * LE) ** 2 * 4; return n; }

  // ---- lưới tra cứu: đường, nhà cũ, ô đất cũ theo ô 480 m ----
  luoi() {
    if (this.lg) return this.lg; const G = this.lg = new Map(), lay = (i, j) => { const k = ko(i, j); let q = G.get(k); if (!q) G.set(k, q = { r: [], b: [], t: [], v: [] }); return q; };
    const roi = (a, b, c, d, f) => { for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) f(lay(i, j)); };
    const bao = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of P) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
    W.roads.map((e, n) => [e, n]).filter(q => !q[0].tat).sort((a, b) => a[0].cls - b[0].cls || a[1] - b[1]).forEach(([e, n]) => { const b = bao(e.p), w = Math.max(5, e.w) / 2 + 2, q = { e, n, b: [b[0] - w, b[1] - w, b[2] + w, b[3] + w] }; roi(...q.b, c => c.r.push(q)); });
    for (const b of W.bld) { if (b.tat) continue; const h = bao(b.p), q = { p: b.p, b: h, to: b.type === 2 || b.type === 3 || b.type === 7 }; roi(...h, c => c.b.push(q)); }
    for (const t of W.tiles) if (!t.tat && (t.g.length || t.w.length)) { let h = null; for (const L of [t.g, t.w]) for (const p of L) { const b = bao(p[0]); h = h ? [Math.min(h[0], b[0]), Math.min(h[1], b[1]), Math.max(h[2], b[2]), Math.max(h[3], b[3])] : b; } roi(...h, c => c.t.push({ t, b: h })); }
    // đường ở vành ngoài: [rộng dm, cờ, tuyến dm ghi hiệu số]
    (this.xa?.j.duong || []).forEach(([w, co, p], n) => { const P = new Float32Array(p.length); let x = 0, z = 0; for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; P[i] = x / 10; P[i + 1] = z / 10; } let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < P.length; i += 2) { a = Math.min(a, P[i]); c = Math.max(c, P[i]); b = Math.min(b, P[i + 1]); d = Math.max(d, P[i + 1]); } const q = { n: W.roads.length + n, w: w / 10, co, p: P, b: [a - 9, b - 9, c + 9, d + 9] }; roi(...q.b, o => o.v.push(q)); });
    this.dau = new Int32Array(W.roads.length + (this.xa?.j.duong?.length || 0)); this.dn = 0; return G;
  }

  // ---- vẽ một ô; nhả sau từng mẻ nhỏ để chia ra nhiều khung ----
  * veO({ L, i, j }) {
    const s = MUC[L], T = PX / s, G = this.luoi(), le = LE / s, x0 = i * T - le, z0 = j * T - le, x1 = x0 + T + 2 * le, z1 = z0 + T + 2 * le, n = PX + 2 * LE;
    const c = this.cv ||= globalThis.OffscreenCanvas ? new OffscreenCanvas(n, n) : null, cv = c || Object.assign(document.createElement('canvas'), { width: n, height: n }), g = cv.getContext('2d');
    g.setTransform(s, 0, 0, s, -x0 * s, -z0 * s); g.lineCap = g.lineJoin = 'round'; g.setLineDash([]); g.globalAlpha = 1;
    const ngoai = b => b[2] < x0 || b[0] > x1 || b[3] < z0 || b[1] > z1, o = [], xa = [];
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) { const q = G.get(ko(a, b)); if (q) o.push(q); }
    if (this.xaL) for (let a = Math.floor(x0 / CELL) - 1; a <= Math.floor(x1 / CELL) + 1; a++) for (let b = Math.floor(z0 / CELL) - 1; b <= Math.floor(z1 / CELL) + 1; b++) for (const k of this.xaL.get(ko(a, b)) || []) xa.push(k); // nhà to thò sang khối bên
    const vet = r => { g.moveTo(r[0][0], r[0][1]); for (let k = 1; k < r.length; k++) g.lineTo(r[k][0], r[k][1]); g.closePath(); };
    const vetXa = r => { let x = r[0], z = r[1]; g.moveTo(x / 10, z / 10); for (let k = 2; k < r.length; k += 2) { x += r[k]; z += r[k + 1]; g.lineTo(x / 10, z / 10); } g.closePath(); };
    const trong = k => k.i * CELL < x1 && (k.i + 1) * CELL > x0 && k.j * CELL < z1 && (k.j + 1) * CELL > z0;
    const lop = function* (K, ten, col, vien) { g.fillStyle = col; let m = 0; for (const k of K) { if (!trong(k) || !k[ten]) continue; for (const p of k[ten]) { if (!p.length) continue; g.beginPath(); const R = typeof p[0] === 'number' ? [p] : p; for (const r of R) { vetXa(r); m += r.length; } g.fill('evenodd'); if (vien) { g.strokeStyle = col; g.lineWidth = .8 / s; g.stroke(); } if (m > 1600) { m = 0; yield; } } } };

    g.fillStyle = MAU.nen; g.fillRect(x0, z0, x1 - x0, z1 - z0); {
      const V = xa.filter(k => k.n), N = this.xa?.j.ngoai; yield* lop(V, 'g', MAU.co); yield* lop(V, 'u', MAU.bui); yield* lop(V, 'c2', MAU.ct); yield* lop(V, 'a', MAU.phu); yield* this.duongVanh(g, o, s, ngoai, MAU.phu); yield* this.nhaXa(g, V, s, x0, z0, x1, z1);
      this.phuMo(g, x0, z0, x1, z1); yield; // nước vẽ sau lớp mờ: sông chảy liền qua ranh vùng chơi
      if (N?.w) { g.fillStyle = MAU.nuoc; for (const p of N.w) { g.beginPath(); p.forEach(vetXa); g.fill('evenodd'); } } yield* lop(V, 'w', MAU.nuoc, 1); yield* this.duongVanh(g, o, s, ngoai, MAU.cauNgoai, 2);
      const K = xa.filter(k => !k.n); yield* lop(K, 'g', MAU.co); yield* lop(K, 'u', MAU.bui); yield* lop(K, 'c2', MAU.ct); yield* lop(K, 'a', MAU.phu); yield* lop(K, 'w', MAU.nuoc, 1);
      yield* this.nhaXa(g, K, s, x0, z0, x1, z1);
    }
    // lõi cũ: cỏ, nước, nhà
    const T0 = new Set(); for (const q of o) for (const t of q.t) if (!T0.has(t) && !ngoai(t.b)) T0.add(t);
    for (const [k, col] of [['g', MAU.co], ['w', MAU.nuoc]]) { g.fillStyle = col; for (const t of T0) for (const p of t.t[k]) { g.beginPath(); p.forEach(vet); g.fill('evenodd'); } yield; }
    if (x1 > 285 && x0 < 1062 && z1 > 536 && z0 < 1400) { veKhu81(g, s < .3 ? 0 : .9 / s); yield; }
    for (const to of [false, true]) { g.fillStyle = to ? MAU.nhaTo : MAU.nha; g.strokeStyle = to ? MAU.vienTo : MAU.vien; g.lineWidth = .28; for (const q of o) { let m = 0; g.beginPath(); for (const b of q.b) { if (b.to !== to || ngoai(b.b)) continue; vet(b.p); if (++m % 250 === 0) { g.fill(); if (s > 2) g.stroke(); yield; g.beginPath(); } } g.fill(); if (s > 2) g.stroke(); } yield; }
    yield* this.duong(g, o, s, ngoai);
    // metro
    g.strokeStyle = MAU.ray; g.lineWidth = Math.max(4, 1.7 / s); const v = Math.max(1, .5 / s); g.setLineDash([12 * v, 6 * v]); g.lineCap = 'butt'; for (const l of W.metro) { g.beginPath(); l.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } g.setLineDash([]);
    return c ? c.transferToImageBitmap() : cv;
  }

  // khối nhà cảnh xa: 14 cột byte, mỗi cột nb phần tử (THIET-KE 3.3)
  * nhaXa(g, K, s, x0, z0, x1, z1) {
    if (!this.xa) return; const B = this.xa.b, N = this.xa.nb, dem = this.xa.j.dem || 0, nho = s < .3 ? 45e4 : 0; // cm2: thu nhỏ hết cỡ thì bỏ nhà lẻ
    for (const to of [0, 1]) {
      g.fillStyle = to ? MAU.nhaTo : MAU.nha; g.strokeStyle = to ? MAU.vienTo : MAU.vien; g.lineWidth = .28; let m = 0; g.beginPath();
      for (const k of K) for (let a = k.o, e = k.o + k.c; a < e; a++) {
        const l = B[a + 4 * N] | B[a + 5 * N] << 8, w = B[a + 6 * N] | B[a + 7 * N] << 8, S = l * w, cao = B[a + 9 * N] | B[a + 10 * N] << 8; if (S < nho || (cao >= 240 || S > 9e6 ? 1 : 0) !== to) continue;
        const x = k.i * CELL - dem + (B[a] | B[a + N] << 8) / 100, z = k.j * CELL - dem + (B[a + 2 * N] | B[a + 3 * N] << 8) / 100, r = (l + w) / 200; if (x + r < x0 || x - r > x1 || z + r < z0 || z - r > z1) continue;
        const q = B[a + 8 * N] * Math.PI / 256, ux = Math.cos(q) * l / 200, uz = Math.sin(q) * l / 200, vx = -Math.sin(q) * w / 200, vz = Math.cos(q) * w / 200;
        g.moveTo(x - ux - vx, z - uz - vz); g.lineTo(x + ux - vx, z + uz - vz); g.lineTo(x + ux + vx, z + uz + vz); g.lineTo(x - ux + vx, z - uz + vz); g.closePath();
        if (++m % 300 === 0) { g.fill(); if (s > 2) g.stroke(); yield; g.beginPath(); }
      }
      g.fill(); if (s > 2) g.stroke(); yield;
    }
  }

  // phủ mờ phần ngoài vùng chơi: ngoài cả vung lẫn hình lõi (hai hình có chỗ chồng nhau trên sông nên cắt hai lần)
  phuMo(g, x0, z0, x1, z1) {
    const b = W.b, the = W.the || [[[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]]], tru = V => { g.beginPath(); g.rect(x0 - 9, z0 - 9, x1 - x0 + 18, z1 - z0 + 18); for (const p of V) for (const r of p) { g.moveTo(r[0][0], r[0][1]); for (let k = 1; k < r.length; k++) g.lineTo(r[k][0], r[k][1]); g.closePath(); } };
    g.save(); tru(W.q2.vung); g.clip('evenodd'); tru(the); g.fillStyle = MAU.mo; g.fill('evenodd'); g.restore();
  }

  // co: 2 thì chỉ vẽ cầu
  * duongVanh(g, o, s, ngoai, mau, co = 0) {
    const D = this.dau, n = ++this.dn, L = [[], []]; g.strokeStyle = mau;
    for (const q of o) for (const r of q.v) { if (D[r.n] === n || (co && !(r.co & co)) || ngoai(r.b)) continue; D[r.n] = n; const to = r.w > 11 ? 1 : 0; if (to || s > .3) L[to].push(r); }
    for (const to of [0, 1]) { g.lineWidth = Math.max(to ? 14 : 6, (to ? 1.6 : 1) / s); for (let k = 0; k < L[to].length; k += 120) { g.beginPath(); for (const r of L[to].slice(k, k + 120)) { g.moveTo(r.p[0], r.p[1]); for (let i = 2; i < r.p.length; i += 2) g.lineTo(r.p[i], r.p[i + 1]); } g.stroke(); yield; } }
  }

  // đường: gom theo cấp và bề rộng rồi tô từng mẻ. Mức nét có viền; hầm kín vẽ mờ, viền đứt
  * duong(g, o, s, ngoai) {
    const D = this.dau, n = ++this.dn, N = new Map(), H = [], toi = [2.4 / s, .7 / s, 1.1 / s, 1.5 / s, 2 / s, 2.4 / s], net = L => { g.beginPath(); for (const e of L) { const p = e.p; g.moveTo(p[0][0], p[0][1]); for (let k = 1; k < p.length; k++) g.lineTo(p[k][0], p[k][1]); } g.stroke(); };
    for (const q of o) for (const r of q.r) { if (D[r.n] === n || ngoai(r.b)) continue; D[r.n] = n; const e = r.e; if (s < .3 && e.cls === 0) continue; if (e.elev === 5) { H.push(e); continue; } const w = Math.round(Math.max(e.cls ? 5 : 3, e.w, e.cls ? toi[e.cls] : 0) * 4) / 4, k = e.cls * 1000 + w; (N.get(k) || N.set(k, { c: e.cls, w, L: [] }).get(k)).L.push(e); }
    const M = [...N.values()].sort((a, b) => a.c - b.c || a.w - b.w), me = function* (L, f) { for (let k = 0; k < L.length; k += 90) { f(L.slice(k, k + 90)); yield; } };
    for (const e of H) { const w = Math.max(e.w, 2 / s); if (s > .3) { g.setLineDash([5, 4]); g.lineCap = 'butt'; g.strokeStyle = MAU.le; g.lineWidth = w + 2.4 / s; net([e]); g.setLineDash([]); } g.globalAlpha = .5; g.strokeStyle = MAU.duong[e.cls]; g.lineWidth = w; net([e]); g.globalAlpha = 1; g.lineCap = 'round'; } if (H.length) yield;
    if (s > 2) for (const q of M) { g.strokeStyle = MAU.le; g.lineWidth = q.w + 1.6 / s; yield* me(q.L, net); }
    for (const q of M) { g.strokeStyle = MAU.duong[q.c]; g.lineWidth = q.w; yield* me(q.L, net); }
  }
}

const khoa = (L, i, j) => (L * 4096 + i + 1024) * 4096 + j + 1024;
const dan = (g, q) => { const s = MUC[q.L], T = PX / s, le = LE / s; g.drawImage(q.b, q.i * T - le, q.j * T - le, T + 2 * le, T + 2 * le); };

// ---- tuyến chỉ đường dài: bỏ bớt điểm theo mức thu phóng, nhớ lại cho lần vẽ sau ----
const TU = new WeakMap();
export function tuyenGon(path, tol) {
  if (path.length < 80 || tol < .4) return null; let M = TU.get(path); if (!M) TU.set(path, M = new Map());
  const b = Math.min(6, Math.max(0, Math.round(Math.log2(tol)) + 1)); if (M.has(b)) return M.get(b); const e = 2 ** (b - 1), o = [0], st = [[0, path.length - 1]], giu = new Uint8Array(path.length); giu[0] = giu[path.length - 1] = 1;
  while (st.length) { const [i, j] = st.pop(), A = path[i], B = path[j], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz); let m = 0, k = -1; for (let q = i + 1; q < j; q++) { const P = path[q], d = l > .01 ? Math.abs((P[0] - A[0]) * dz - (P[1] - A[1]) * dx) / l : Math.hypot(P[0] - A[0], P[1] - A[1]); if (d > m) { m = d; k = q; } } if (m > e || (k > 0 && j - i > 400)) { giu[k] = 1; st.push([i, k], [k, j]); } }
  for (let i = 1; i < path.length; i++) if (giu[i]) o.push(i); const r = Int32Array.from(o); M.set(b, r); return r; // chỉ số các điểm giữ lại
}

// ==== lớp nhãn ====
// Sông, rạch: [tên, x, z, góc rad, zoom nhỏ nhất, cỡ chữ]. Điểm lấy trên tim dòng OSM
export const SONG = [
  ['Sông Sài Gòn', 759, 1554, -.57, .07, 15], ['Sông Sài Gòn', 1996, 3700, -1.48, .2, 14], ['Sông Sài Gòn', 3180, 5640, -1.15, .12, 15], ['Sông Sài Gòn', 57, 4545, .45, .2, 14], ['Sông Sài Gòn', 3815, -1950, 1.56, .12, 14], ['Sông Sài Gòn', 720, -430, 1.15, .3, 14], ['Sông Sài Gòn', 1330, -2300, -.7, .3, 14], ['Sông Sài Gòn', -840, 2700, -1.3, .3, 14], ['Sông Sài Gòn', 2700, 2790, .3, .3, 14],
  ['Sông Đồng Nai', 8245, 5190, -.4, .07, 15], ['Sông Đồng Nai', 6397, 5953, -.45, .3, 14], ['Sông Đồng Nai', 9960, 3420, -.95, .3, 14],
  ['Rạch Chiếc', 4743, -1287, -.35, .16, 13], ['Rạch Chiếc', 7527, -1400, .1, .3, 12], ['Rạch Giồng Ông Tố', 4900, 1390, .6, .32, 12], ['Rạch Giồng Ông Tố', 6250, 1150, -.12, .32, 12],
  ['Rạch Kỳ Hà', 6420, 4000, -.6, .4, 12], ['Rạch Bà Cua', 8217, 2663, 0, .4, 12], ['Rạch Mương Kinh', 5297, 500, 1.5, .55, 11], ['Rạch Thị Nghè', -800, 1640, -.1, .4, 12], ['Rạch Thị Nghè', -1543, 1052, .21, .4, 12], ['Rạch Văn Thánh', -318, 820, 1.4, .8, 11], ['Kinh Thanh Đa', -88, -1575, .95, .4, 12], ['Rạch Bến Nghé', -1367, 3798, -.4, .4, 12], ['Kênh Tẻ', -796, 5538, 0, .3, 12],
];
// Tên vùng ngoài khu chơi, chỉ để định hướng khi thu nhỏ
const NGOAI = [['Quận 1', -1750, 2800], ['Quận 4', -500, 4900], ['Quận 7', 700, 6250], ['Phước Long', 6900, -1900], ['Tăng Nhơn Phú', 8300, -4600], ['Dĩ An', 6300, -11000], ['Thuận An', 1300, -11200], ['An Phú Đông', -2700, -6000], ['Nhơn Trạch', 8400, 6350], ['Phú Hữu', 9250, 1500], ['Gò Vấp', -3150, -2350], ['Phú Nhuận', -3330, 640]];
const DAT = { 'Thạnh Mỹ Tây': [-120, -230], 'Thảo Điền': [2150, -1000], 'Thủ Thiêm': [500, 2250], 'An Khánh': [2150, 1250], 'An Phú': [3650, 760], 'Thạnh Mỹ Lợi': [4500, 4300], 'Cát Lái': [7500, 3560], 'Bình Trưng Đông': [6650, 2350], 'Bình Trưng Tây': [4950, 2350], 'Rạch Chiếc': [4900, -700], 'Khu công nghiệp Cát Lái': [6300, 4950], 'Cảng Cát Lái': [8750, 4080], 'Bến phà Cát Lái': [7850, 4930], 'Ba Son': [-1150, 2100], 'Bến Bạch Đằng': [-1160, 3050] }; // chỗ đặt chữ cho thoáng
const BO = new Set(['Công viên bờ sông Thủ Thiêm', 'Bến Vân Đồn', 'Đại lộ Võ Văn Kiệt', 'Cầu Phú Mỹ']); // đã có nhãn đường, nhãn cầu, địa danh
// Danh sách tên khu: { n, x, z, h: hạng 0 lớn .. 2 nhỏ, 3 vùng ngoài }
export function tenKhu(ZONES) {
  const tam = p => { let A = 0, x = 0, z = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const c = p[j][0] * p[i][1] - p[i][0] * p[j][1]; A += c; x += (p[i][0] + p[j][0]) * c; z += (p[i][1] + p[j][1]) * c; } return [x / 3 / A, z / 3 / A, Math.abs(A) / 2e4]; }; // trọng tâm, ha
  const o = [['Thạnh Mỹ Tây', W.ward], ...W.phuong || []].map(([n, p]) => { const t = DAT[n] || tam(p); return { n, x: t[0], z: t[1], h: 0, tren: .3 }; }); for (const [n, x, z] of ZONES) o.push({ n, x, z, h: /^(Hàng Xanh|Thị Nghè|Văn Thánh|Bà Chiểu|Thanh Đa)$/.test(n) ? 1 : 2 });
  for (const k of W.khu || []) {
    if (BO.has(k.ten) || o.some(q => q.n === k.ten)) continue; const m = tam(k.p), t = DAT[k.ten] || m, ha = m[2]; if (Number.isFinite(t[0])) o.push({ n: k.ten, x: t[0], z: t[1], h: ha > 250 && !/^(Khu |Cảng |Rạch )/.test(k.ten) ? 0 : ha > 90 ? 1 : 2 });
  }
  for (const [n, x, z] of NGOAI) o.push({ n, x, z, h: 3, tren: .4 }); return o.sort((a, b) => a.h - b.h);
}
// Cầu, hầm: gom các mảnh cùng tên ở gần nhau. { n, x, z, l: dài m, z0: zoom nhỏ nhất }
export function tenCau() {
  const M = []; for (const e of W.roads) { if (e.tat || !/^(Cầu|Hầm) /i.test(e.name || '') || e.cls < 1) continue; const n = e.name.replace('Giống', 'Giồng').replace('Ống Tố', 'Ông Tố').replace('Hầm Sông', 'Hầm sông').replace('Hầm Chui', 'Hầm chui'), p = e.p; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of [p[0], p[p.length >> 1], p.at(-1)]) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } let q = M.find(q => q.n === n && a < q.b[2] + 150 && c > q.b[0] - 150 && b < q.b[3] + 150 && d > q.b[1] - 150); if (!q) M.push(q = { n, b: [a, b, c, d], E: [] }); q.E.push(e); q.b = [Math.min(a, q.b[0]), Math.min(b, q.b[1]), Math.max(c, q.b[2]), Math.max(d, q.b[3])]; }
  return M.map(q => { const l = Math.hypot(q.b[2] - q.b[0], q.b[3] - q.b[1]), x = (q.b[0] + q.b[2]) / 2, z = (q.b[1] + q.b[3]) / 2; let t = [x, z], bd = 1e9; for (const e of q.E) for (const p of e.p) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; t = p; } } return { n: q.n, x: t[0], z: t[1], l, z0: /HC1-|N2$|^Cầu số/.test(q.n) ? 1.1 : /Nút giao/.test(q.n) ? .6 : /^Cầu vượt/.test(q.n) ? .4 : l > 700 ? .1 : l > 380 ? .24 : l > 170 ? .5 : l > 60 ? .9 : 1.6 }; }).sort((a, b) => b.l - a.l);
}
