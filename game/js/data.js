// Doc du lieu ban do (cm -> m) va cac ham hinh hoc dung chung.
// W.b: hop bao loi Binh Thanh; W.the: hinh that cua loi (da giac); W.cu: khung phuong cu; W.wb: khung the gioi; W.q2: phan quan 2 (null = khong co du lieu, chay nhu cu); W.kh: khoi dang dung trong worker (null = loi)
export const W = { roads: [], nodes: [], sig: [], tiles: [], bld: [], names: [], meta: {}, q2: null, kh: null };
const goc = new URL('../data/', import.meta.url).href; // duong dan tuyet doi: trang va worker nam khac thu muc
const un = a => { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 100, z / 100]); } return o.slice(); }; // slice: mang lon dan bang push giu cho thua, chep lai cho vua khit
const V2 = L => (L || []).map(p => p.map(un)); // danh sach da giac [vong ngoai, lo...]
// o mat dat: giu so nguyen goc cua tep, giai ra diem khi doc. Luc dung canh thi nho ban da giai; don() bo di, sau do ban do lon va ban do nho doc lai thi giai lai
class OD { constructor(t) { this.i = t.i; this.j = t.j; this.q = t; this.nho = {}; } }
for (const k of 'rsmgalwuc') Object.defineProperty(OD.prototype, k, { get() { if (this.nho?.[k]) return this.nho[k]; const v = V2(this.q[k]); if (this.nho) this.nho[k] = v; return v; }, set(v) { Object.defineProperty(this, k, { value: v }); } }); // set: o giap quan 2 bi cat (napToan) thi giu luon ban da cat
// hinh bao nha: luc dung canh la mang diem that, don() xong thi chi con so nguyen (cm) trong BD, ai can thi giai lai
let BD = null, BO = null; class Nha { constructor({ p, ...o }) { this.q = p; Object.assign(this, o); } get p() { if (this.q) return this.q; const o = []; for (let k = BO[this.i], e = BO[this.i + 1]; k < e; k += 2) o.push([BD[k] / 100, BD[k + 1] / 100]); return o; } }
export function don() { for (const b of W.bld) b.q = null; for (const t of W.tiles) { t.q = { l: t.q.l, g: t.q.g, w: t.q.w }; t.nho = null; } W.meta = W.trees = W.std = null; } // dung canh xong, cac bang lon nay khong con ai doc
// so gieo cua tung nha, tung duong (mau tuong, kieu cua, sap, bat tru, ben dung cot dien): thu tu trong tep cong do lech, de them bot nha o mot khu khong lam ca phuong doi dang. M.lech do tools/build.mjs ghi
const gieo = (n, L = []) => { const g = new Int32Array(n); let j = 0, d = 0; for (let i = 0; i < n; i++) { while (j < L.length && L[j][0] <= i) d = L[j++][1]; g[i] = i + d; } return g; };
// mot ban ghi roads.json -> canh; o.gi: so gieo, khong dua thi bang so thu tu
const canh = (r, i, names, o = {}) => {
  const p = un(r.p), cum = [0]; for (let k = 1; k < p.length; k++) cum.push(cum[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
  return { i, gi: i, a: r.a, b: r.b, cls: r.c, link: r.k, ow: r.o, o1: !r.o && !r.k && names[r.n] === 'Ung Văn Khiêm' ? 1 : 0 /* o to mot chieu ve Nguyen Huu Canh, xe may hai chieu: ba video 02, 09, 12/2026 */, lanes: r.l, w: r.w / 100, name: names[r.n], car: !!(r.v & 1), bike: !!(r.v & 2), elev: r.t || 0, dap: !!r.d, h: r.h ? r.h.map(v => v / 100) : null, cut: [r.s[0] / 100, r.s[1] / 100], p, cum: cum.slice(), len: cum[cum.length - 1], stop: [null, null], ...o };
};
const noiNut = e => { if (e.link && e.ow) { const a = W.nodes[e.a], b = W.nodes[e.b], p = e.p[0], q = e.p.at(-1); e.slip = Math.hypot(q[0] - b.x, q[1] - b.z) > 1.5 ? 2 : Math.hypot(p[0] - a.x, p[1] - a.z) > 1.5 ? 1 : 0; } W.nodes[e.a].e.push(e); if (e.b !== e.a) W.nodes[e.b].e.push(e); };
// duong ven kenh co khung gioi han 2 m: xe buyt, xe tai khong chay
const venKenh = () => { const Q = W.roads.filter(e => e.elev === 6); for (const e of Q) e.thap = 1; while (Q.length) { const e = Q.pop(); for (const n of [e.a, e.b]) for (const f of W.nodes[n].e) if (!f.thap && (W.nodes[n].e.length === 2 || (f.cls === 2 && /^(Đường )?(Trường Sa|Hoàng Sa)$/.test(f.name)))) { f.thap = 1; Q.push(f); } } };
// den giao thong: nhanh vao nga tu qua ngan thi doi vach dung ve doan duong ngay truoc no
const den = (s, i) => {
  const S = { i, x: s.c[0] / 100, z: s.c[1] / 100, extra: s.x, ap: s.a.map(a => ({ e: W.roads[a[0]], end: a[1], ph: a[2] })) }; S.two = S.ap.some(a => a.ph === 1);
  S.ap = S.ap.flatMap(a => { const e = a.e; if (e.len > 12) return [a]; const n = a.end ? e.a : e.b, d = at(e, a.end ? 0 : e.len).slice(2, 4).map(v => a.end ? v : -v), up = W.nodes[n].e.filter(q => q !== e && q.len > 12 && q.cls >= 2 && !q.stop[q.b === n ? 1 : 0] && (q.b === n || !q.ow)).map(q => ({ e: q, end: q.b === n ? 1 : 0, ph: a.ph, sub: e.len })).filter(q => { const t = at(q.e, q.end ? q.e.len : 0), k = q.end ? 1 : -1; return (t[2] * d[0] + t[3] * d[1]) * k > .7; }); return up.length ? up : [a]; });
  for (const a of S.ap) { const c = a.sub ? Math.max(1.5, a.e.cut[a.end] + 11.4 - a.sub) : a.e.cut[a.end] + 4.8; a.dist = Math.min(c, a.e.len * .8); a.e.stop[a.end] = { S, ph: a.ph, dist: a.dist }; } return S;
};
export const docO = t => ({ i: t.i, j: t.j, r: V2(t.r), s: V2(t.s), m: V2(t.m), g: V2(t.g), a: V2(t.a), l: V2(t.l), w: V2(t.w), u: V2(t.u), c: V2(t.c) });
export const docNha = (b, i, gi = i) => ({ i, gi, type: b[0], h: b[1] / 10, seed: b[2], p: un(b[3]), f: Array.isArray(b[4]) ? b[4] : [], name: b[5] || '', sn: b[6] === undefined ? undefined : b[6] >> 1, fd: b[6] === undefined ? 0 : b[6] & 1 });
export const docRao = b => ({ k: b[0], h: b[1] / 100, p: un(b[2]) }), docTuyen = un;
const docPoi = p => ({ x: p[0] / 100, z: p[1] / 100, name: p[2], kind: p[3] }), docCauBo = f => ({ h0: f[0] / 100, h1: f[1] / 100, w: f[2] / 100, k: f[3], p: un(f[4]) });
const docThe = M => M.the ? M.the.map(p => [un(p)]) : null;
export async function loadData(onP) {
  let n = 0; const get = async f => { const r = await fetch(goc + f); if (!r.ok) throw Error('Không tải được ' + f); const j = await r.json(); onP(++n / 4); return j; };
  const [meta, roads, ground, bld] = await Promise.all(['meta.json', 'roads.json', 'ground.json', 'buildings.json'].map(get));
  W.pho = await fetch(goc + 'pho.json').then(r => r.ok ? r.json() : null).catch(() => null);
  const M = Object.assign({}, ...meta); W.meta = M; W.b = M.b; W.tile = M.tile; W.names = M.names; W.trees = M.trees; W.cross = M.cross; W.bus = M.bus; W.poi = M.poi.map(docPoi); W.metro = M.metro.map(un); W.bar = (M.bar || []).map(docRao); W.fb = (M.fb || []).map(docCauBo); W.tr = V2(M.tr); W.chui = V2(M.chui); W.khung = (M.khung || []).map(k => ({ x: k[0] / 100, z: k[1] / 100, ux: k[2] / 1000, uz: k[3] / 1000, w: k[4] / 100, y: k[5] / 100, h: k[6], t: k[7] || 0 })); W.ward = un(M.ward || []); W.quan = un(M.quan || M.ward || []); W.phuong = (M.phuong || []).map(([n, p]) => [n, un(p)]); W.cu = M.cu || M.b; W.the = docThe(M); W.plat = M.plat.map(un); W.isl = (M.isl || []).map(un); W.hx = (M.hx || [0, 0]).map(v => v / 100);
  for (let i = 0; i < M.node.length; i += 2) W.nodes.push({ x: M.node[i] / 100, z: M.node[i + 1] / 100, e: [] });
  const gD = gieo(roads.length, M.lech?.duong), gN = gieo(bld.length, M.lech?.nha); W.roads = roads.map((r, i) => canh(r, i, M.names, { gi: gD[i] }));
  W.roads.forEach(noiNut); venKenh();
  W.sig = M.sig.map(den);
  W.tiles = ground.map(t => new OD(t));
  BO = new Uint32Array(bld.length + 1); for (let i = 0; i < bld.length; i++) BO[i + 1] = BO[i] + bld[i][3].length; BD = new Int32Array(BO[bld.length]); bld.forEach((b, i) => { let x = 0, z = 0, k = BO[i]; for (let j = 0; j < b[3].length; j += 2) { BD[k++] = x += b[3][j]; BD[k++] = z += b[3][j + 1]; } });
  W.bld = bld.map((b, i) => new Nha(docNha(b, i, gN[i]))); W.sn = M.sn || []; W.std = M.std || []; W.pit = (M.pit || []).map(q => [q[0], un(q[1])]);
  { const mk = /^Hẻm (152|176|178|132|96|72) Nguyễn Văn Thương|^Hẻm 121 Tân Cảng/; for (const e of W.roads) { const q = e.p[e.p.length >> 1], d1 = Math.hypot(q[0] - 470, q[1] - 40), d2 = Math.hypot(q[0] + 945, q[1] - 1125); e.mk = e.cls === 1 && !e.elev && ((mk.test(e.name) && d1 < 135) || (/^Phan Văn Hân/.test(e.name) && d2 < 120)) ? 1 : 0; if (e.mk) e.car = false; } }
  // cau bo hanh Pham Van Dong: thang nam doc via he, trong game lan xe rong hon nen doi ca thang va dau cau ra ngoai toi het vuong
  for (const c of W.fb) { if (c.k !== 1 || c.p[0][1] > -2000) continue; for (const k of [0, c.p.length - 1]) { const P = c.p[k], q = c.p[k ? 0 : c.p.length - 1], l = Math.hypot(P[0] - q[0], P[1] - q[1]), u = [(P[0] - q[0]) / l, (P[1] - q[1]) / l], T = W.fb.filter(f => f.k === 3 && f.p.some(a => Math.hypot(a[0] - P[0], a[1] - P[1]) < .8)); for (const f of T) { const g = f.p; if (g.length > 2) f.h0 < f.h1 ? g.shift() : g.pop(); } let s = 0; while (s < 6 && T.some(f => f.p.some(a => trenDuong(a[0] + u[0] * s, a[1] + u[1] * s) > -1.4))) s += .4; for (const f of T) f.p = f.p.map(a => [a[0] + u[0] * s, a[1] + u[1] * s]); c.p[k] = [P[0] + u[0] * s, P[1] + u[1] * s]; } }
  for (const f of W.fb) { if (f.k !== 3 || f.p.length < 3 || Math.abs(f.h0 - f.h1) < 1) continue; const q = f.h0 < f.h1 ? f.p[0] : f.p.at(-1); if (trenDuong(q[0], q[1]) > -.3) f.h0 < f.h1 ? f.p.shift() : f.p.pop(); } // chan thang cau bo hanh ve tren via he, khong tha xuong lan xe
  await napToan(); return W;
}

// ---- quan 2: do thi toan vung noi vao SAU mang cu, phan bo dong cu thi danh dau tat ----
export const ko = (i, j) => (i + 512) * 1024 + j + 512;
async function napToan() { // ?q2=0: choi rieng ban Binh Thanh cu
  W.wb = W.b; if (/[?&]q2=0/.test(location.search)) return; const t = await fetch(goc + 'q2/toan.json').then(r => r.ok ? r.json() : null).catch(() => null); if (!t?.khoi) return;
  if (t.loi) { const d = [W.nodes.length, W.roads.length, W.names.length, W.bld.length || t.loi[3], W.sn?.length || 0, W.roads.reduce((h, e) => (h * 31 + e.a * 7 + e.b) | 0, 0)]; if (d.some((v, i) => v !== t.loi[i])) { console.error('Dữ liệu quận 2 dựng trên lõi khác (' + t.loi + ' / ' + d + '): chạy lại node tools/q2/build.mjs. Tạm chơi riêng phần lõi.'); return; } }
  const x = t.tat || {}, B = W.b, w = t.wb; W.wb = [Math.min(B[0], w[0]), Math.min(B[1], w[1]), Math.max(B[2], w[2]), Math.max(B[3], w[3])];
  W.q2 = { toan: t, b0: B, K: t.k || 480, o: new Set((x.o || []).map(q => ko(...q))), lan: new Set((x.lan || []).map(q => ko(...q))), kh: new Set(t.khoi.map(q => ko(...q))), vanh: new Set((t.vanh || []).map(q => ko(...q))), khoi: t.khoi, vung: V2(t.vung), kd: t.kd || [], kn: t.kn || [], n: { node: W.nodes.length, road: W.roads.length, sig: W.sig.length, sn: W.sn?.length || 0, bld: W.bld.length } };
  if (t.keo) { W.q2.keo = t.keo; // hai ray metro trong meta.json dung o giua ga Suoi Tien: keo thang them t.keo met cho tau do het doan
    const D = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0); for (const l of W.metro.slice().sort((p, q) => D(q) - D(p)).slice(0, 2)) { const dau = l[0][0] > l.at(-1)[0], a = dau ? l[0] : l.at(-1), b = dau ? l[1] : l.at(-2), k = t.keo / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1), q = [a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k]; if (dau) l.unshift(q); else l.push(q); } }
  for (const [i, h] of t.cu || []) { const e = W.roads[i]; if (e && h.length === e.p.length) e.h = h.map(v => v / 100); } // dau cau cu ha doc xuong bo quan 2
  for (const o of W.tiles) if (W.q2.o.has(ko(o.i, o.j))) o.tat = 1; for (const i of x.b || []) if (W.bld[i]) W.bld[i].tat = 1;
  // o giap ranh con dung (o lan, o vat mep hop) co manh ve thoi sang dat quan 2 hon .3 m thi cat bo phan thoi (Sutherland-Hodgman). O lan canh Le Duan, Ton Duc Thang: ranh la mep tay khung phuong cu
  let b; const ngoai = r => r.some(([x, z]) => trongVung(x, z) && trongVung(x - .3, z) && trongVung(x + .3, z) && trongVung(x, z - .3) && trongVung(x, z + .3)), xen = r => { for (const [k, v, d] of [[0, b[0], 1], [0, b[2], -1], [1, b[1], 1], [1, b[3], -1]]) { const o = []; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], A = (p[k] - v) * d >= 0, B = (q[k] - v) * d >= 0; if (A) o.push(p); if (A !== B) { const t = (v - p[k]) / (q[k] - p[k]), s = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; s[k] = v; o.push(s); } } r = o; if (r.length < 3) return []; } return r; };
  for (const o of W.tiles) { const T = W.tile, x = o.i * T, z = o.j * T, l = W.q2.lan.has(ko(o.i, o.j)); if (o.tat || (!l && x >= B[0] && z >= B[1] && x + T <= B[2] && z + T <= B[3])) continue; b = l ? [W.cu[0], W.cu[1], W.cu[2], Math.min(W.cu[3], B[3])] : B; for (const k of ['r', 's', 'm', 'g', 'a', 'l', 'w']) if (o[k].some(p => ngoai(p[0]))) o[k] = o[k].map(p => ngoai(p[0]) ? p.map(xen).filter(r => r.length > 2) : p).filter(p => p.length); }
}
// diem (x, z) do loi cu dung (true) hay do khoi quan 2 dung (false). Ngoai hop bao thi theo khoi; trong hop: o 160 m da tat la cua quan 2, o vua loi vua quan 2 (lan) thi xet theo hinh. Chay duoc trong worker, khong can o dat cua loi
export const cuaLoi = (x, z) => { const q = W.q2; if (!q) return true; const b = q.b0; if (x < b[0] || x >= b[2] || z < b[1] || z >= b[3]) return !q.kh.has(ko(Math.floor(x / q.K), Math.floor(z / q.K))); const k = ko(Math.floor(x / W.tile), Math.floor(z / W.tile)); return !q.o.has(k) && !(q.lan.has(k) && trongVung(x, z)); };
// manh hinh tai (x, z) co thuoc phan dang dung khong (moi manh dung dung mot lan)
export const thuoc = (x, z) => W.kh ? W.kh.cua(x, z) : cuaLoi(x, z);
// ham hoi diem trong danh sach da giac V. Canh xep theo hang 40 m cho nhanh
const xepHang = V => { const H = new Map(); for (const p of V) for (const r of p) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if (a[1] !== b[1]) for (let h = Math.floor(Math.min(a[1], b[1]) / 40); h <= Math.floor(Math.max(a[1], b[1]) / 40); h++) { const l = H.get(h); l ? l.push(a, b) : H.set(h, [a, b]); } } return (x, z) => { const l = H.get(Math.floor(z / 40)); let c = false; if (l) for (let i = 0; i < l.length; i += 2) { const a = l[i], b = l[i + 1]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }; };
let oV = null, oT = null; const trongThe = (x, z) => !W.the || (oT ||= xepHang(W.the))(x, z);
export const trongVung = (x, z) => !!W.q2 && (oV ||= xepHang(W.q2.vung))(x, z); // (x, z) nam trong vung choi quan 2 (da tru loi)
export const coKhoi = (i, j) => !!W.q2 && W.q2.kh.has(ko(i, j));
// (x, z) nam trong mep the gioi (cho nguoi choi toi duoc). Khong co quan 2: ca hop W.b nhu cu. Co quan 2: trong hinh loi, trong vung quan 2, hoac phan nen edge.js lap trong hop (khoi 480 m khong thuoc vanh cua canh xa). Goi lan dau phai sau nhanXa (xa.js) vi can W.q2.vanh
const trongM = (x, z) => { const b = W.q2.b0; return trongThe(x, z) || trongVung(x, z) || (x > b[0] && x < b[2] && z > b[1] && z < b[3] && !W.q2.vanh.has(ko(Math.floor(x / W.q2.K), Math.floor(z / W.q2.K)))); };
// duong xe cua loi ra khoi mep roi vong vao lai (Hoang Sa quay dau o (-2857, 778)): chua loi rong hon duong 10 m moi ben, neu khong thi tuong chan ngang duong
const loiRa = () => { const o = []; for (const e of W.roads) { if (e.i >= W.q2.n.road || !e.car) continue; const p = e.p, L = p.map(q => trongM(q[0], q[1])); if (L[0] && L.at(-1) && L.includes(false)) for (let k = 1; k < p.length; k++) if (!L[k] || !L[k - 1]) o.push([...p[k - 1], ...p[k], e.w / 2 + 10]); } return o; };
let oL = null; export const trongMep = (x, z) => { if (!W.q2) { const b = W.b; return x > b[0] && x < b[2] && z > b[1] && z < b[3]; } return trongM(x, z) || (oL ||= loiRa()).some(([ax, az, bx, bz, r]) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(ax + dx * t - x, az + dz * t - z) < r; }); };
// cat doan thang a-b thanh cac khuc thuoc phan dang dung (vach dai, dam metro vat ranh)
export const catThuoc = (a, b, buoc = 2) => { if (!W.q2) return [[a, b]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / buoc)), o = [], P = t => t === 0 ? a : t === 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; let s = -1; for (let i = 0; i <= n; i++) { const q = i < n && thuoc(...P((i + .5) / n)); if (q && s < 0) s = i; if (!q && s >= 0) { o.push([P(s / n), P(i / n)]); s = -1; } } return o; };
const chiaCau = e => { // chia nho doan cau: 36 m o giua (moi manh nam gon trong mot khoi), 4 m trong 60 m dau cuoi (cho nhanh nhap vao cau khac: lan can xet theo tung manh, manh dai la lan can choc ngang mat cau)
  if (!e.h || e.elev >= 4) return e; const p = [e.p[0]], h = [e.h[0]], cum = [0];
  for (let k = 1; k < e.p.length; k++) { const a = e.p[k - 1], b = e.p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c0 = e.cum[k - 1], T = [0]; while (T.at(-1) < l - .01) { const s = c0 + T.at(-1), d = Math.min(s, e.len - s); T.push(Math.min(l, T.at(-1) + (d < 60 ? 4 : Math.min(36, Math.max(4, e.len - 60 - s))))); if (l - T.at(-1) < 1.5) T[T.length - 1] = l; } const n = T.length - 1; for (let i = 1; i <= n; i++) { const t = T[i] / l; p.push(i === n ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); h.push(e.h[k - 1] + (e.h[k] - e.h[k - 1]) * t); cum.push(c0 + T[i]); } } e.p = p; e.h = h; e.cum = cum; e.len = cum.at(-1); return e; };
export function noiQ2() { // goi SAU khi dung xong loi cu
  const q = W.q2, t = q?.toan; if (!t) return; q.toan = null; const x = t.tat || {}, n = q.n; W.names = W.names.concat(t.names || []);
  for (let i = 0; i < t.node.length; i += 2) W.nodes.push({ x: t.node[i] / 100, z: t.node[i + 1] / 100, e: [] });
  for (const i of x.e || []) { const e = W.roads[i]; e.tat = 1; e.car = e.bike = false; for (const v of [e.a, e.b]) W.nodes[v].e = W.nodes[v].e.filter(o => o !== e); } for (const i of x.sig || []) W.sig[i].tat = 1; for (const k of ['cross', 'bus', 'poi', 'fb', 'isl', 'pit', 'bar']) if (x[k]?.length && W[k]) { const S = new Set(x[k]); W[k] = W[k].filter((_, i) => !S.has(i)); }
  const R = t.roads.map((r, i) => chiaCau(canh(r, n.road + i, W.names, { kd: q.kd[r.q] || null, y: r.y || 0 }))); W.roads = W.roads.concat(R); R.forEach(noiNut);
  t.sig.forEach((s, i) => W.sig.push(den(s, n.sig + i))); W.sn = (W.sn || []).concat(t.sn || []); for (const k of ['cross', 'bus']) W[k] = W[k].concat(t[k] || []);
  W.poi = W.poi.concat((t.poi || []).map(docPoi)); W.fb = W.fb.concat((t.fb || []).map(docCauBo)); W.tr = W.tr.concat(V2(t.tr)); W.isl = W.isl.concat((t.isl || []).map(un)); W.pit = (W.pit || []).concat((t.pit || []).map(p => [p[0], un(p[1])])); if (t.metro) W.metro = W.metro.concat(t.metro.map(un)); if (t.plat) W.plat = W.plat.concat(t.plat.map(un));
  W.khu = (t.khu || []).map(k => ({ ...k, p: un(k.p) })); W.ga = t.ga || []; W.cua = t.cua || [];
}
export async function napDoThi() { // worker: chi can duong, nut, den, ten; khong nap o dat, nha cu. Duong van lay so gieo theo lech nhu loadData de cot dien, day dien hai ben ranh khop nhau
  const [meta, roads] = await Promise.all(['meta.json', 'roads.json'].map(f => fetch(goc + f).then(r => r.json()))), M = Object.assign({}, ...meta); Object.assign(W, { meta: M, b: M.b, the: docThe(M), cu: M.cu || M.b, tile: M.tile, names: M.names, cross: [], bus: [], poi: [], metro: M.metro.map(un), bar: [], fb: [], tr: [], chui: [], khung: [], isl: [], sn: M.sn || [], std: [], pit: [], trees: [], pho: null, hx: [1e9, 1e9], plat: [] });
  for (let i = 0; i < M.node.length; i += 2) W.nodes.push({ x: M.node[i] / 100, z: M.node[i + 1] / 100, e: [] }); const gD = gieo(roads.length, M.lech?.duong); W.roads = roads.map((r, i) => canh(r, i, M.names, { gi: gD[i] })); W.roads.forEach(noiNut); venKenh(); W.sig = M.sig.map(den); await napToan(); noiQ2(); return W;
}
// Dãy số lớn dần bằng mảng kiểu, để gom đỉnh. Mảng thường mỗi lần nới bỏ lại một bản cũ, rác lớn ấy V8 giữ tới lần dọn sau nên đội đỉnh bộ nhớ lúc tải. Chỉ có push, length; het() trả mảng vừa khít, dùng một lần
const noi = ArrayBuffer.prototype.transfer ? (a, n) => new a.constructor(a.buffer.transfer(n * a.BYTES_PER_ELEMENT)) : (a, n) => { const b = new a.constructor(n); b.set(n < a.length ? a.subarray(0, n) : a); return b; };
export class Day {
  constructor(K) { this.a = new K(192); this.length = 0; }
  push() { const k = arguments.length; let n = this.length; if (n + k > this.a.length) this.a = noi(this.a, Math.max(n + k, this.a.length * 2)); const A = this.a; for (let i = 0; i < k; i++) A[n++] = arguments[i]; this.length = n; }
  het() { const a = noi(this.a, this.length); this.a = null; return a; }
}
export const docKhoi = async (i, j) => { const r = await fetch(goc + `q2/k/${i}_${j}.json`, { signal: AbortSignal.timeout?.(30000) }); /* treo thì bỏ, khoi.js tự thử lại */ if (!r.ok) throw Error(`khối ${i}_${j}: ${r.status}`); return r.json(); };

// diem tren duong tai quang duong s; tra ve [x, z, ux, uz, h]
const T = [0, 0, 1, 0, 0];
export function at(e, s, o = T) { const c = e.cum, n = c.length; s = Math.max(0, Math.min(e.len, s)); let lo = 1, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < s) lo = m + 1; else hi = m; } const a = e.p[lo - 1], b = e.p[lo], l = c[lo] - c[lo - 1] || 1e-6, t = (s - c[lo - 1]) / l; o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = (b[0] - a[0]) / l; o[3] = (b[1] - a[1]) / l; o[4] = e.h ? e.h[lo - 1] + (e.h[lo] - e.h[lo - 1]) * t : 0; return o; }
// diem (x, z) nam sau bao nhieu met trong long duong (so am: con cach mep duong). Xet moi con duong sat mat dat phu len diem do, khong rieng duong co tim gan nhat
const LD = new Map(), LC = 20; let LR = null; // LR: mang duong da xep; noi quan 2 hay sang khoi khac (worker) thi W.roads la mang moi, xep lai
export function trenDuong(x, z) { if (LR !== W.roads) { LD.clear(); LR = W.roads; for (const e of LR) { if (e.tat || (e.elev && e.elev !== 6)) continue; const r = e.w / 2 + 3; for (let i = 1; i < e.p.length; i++) { const a = e.p[i - 1], b = e.p[i]; for (let X = Math.floor((Math.min(a[0], b[0]) - r) / LC); X <= Math.floor((Math.max(a[0], b[0]) + r) / LC); X++) for (let Z = Math.floor((Math.min(a[1], b[1]) - r) / LC); Z <= Math.floor((Math.max(a[1], b[1]) + r) / LC); Z++) { const k = X * 8192 + Z; (LD.get(k) || LD.set(k, []).get(k)).push([a, b, e.w / 2]); } } } }
  let m = -9; for (const [a, b, r] of LD.get(Math.floor(x / LC) * 8192 + Math.floor(z / LC)) || []) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), s = r - Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (s > m) m = s; } return m; }
// cot, tru, bien bao khong dung giua duong: di theo huong (nx, nz) toi cho con cach mep duong it nhat `cach` ma ok(x, z) chiu; het xa thi tra null
export function raLe(x, z, nx, nz, ok, xa = 4, cach = .3) { for (let d = 0; d <= xa; d += .2) { const X = x + nx * d, Z = z + nz * d; if (trenDuong(X, Z) <= -cach && ok(X, Z)) return [X, Z, d]; } return null; }
export function ganLe(x, z, ok, xa = 8, cach = .3) { for (let r = 0; r <= xa; r += .5) for (let i = 0, n = r ? 12 : 1; i < n; i++) { const a = i / n * 6.2832, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (trenDuong(X, Z) <= -cach && ok(X, Z)) return [X, Z, r]; } return null; }
export const hash = (a, b = 0) => { let h = Math.imul((a * 73856093) ^ (b * 19349663), 0x5bd1e995); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
