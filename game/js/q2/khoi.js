// Quản lý khối quận 2 (480 m): nạp và dựng qua worker (tho.js), đưa vào cảnh dần dần, gỡ sạch khi đi xa.
// Đời một khối: 0 chưa có -> 1 xếp hàng -> 2 worker đang dựng -> 3 đang đưa vào cảnh -> 4 có va chạm (sanSang) -> 5 đã hiện.
import * as THREE from '../three.js';
import { W, ko, cuaLoi, hash } from '../data.js';
import { U } from '../materials.js';
import { GBTho as GB, obox, fillPoly, groundMaterial, elevAt, truNgoai } from '../ground.js';
import { datTrang, Scat, surf } from '../props.js';
import { themTuong, goTuong, TK } from '../player.js';
import { signMaterial } from '../buildings.js';
import { buildWires } from '../wires.js';
import { signAtlas, phong, PHONG, rng, SGC, SGR } from '../textures.js';
import { MB, rgb } from '../models.js';
import { Rung } from './cay.js';
import { MAU, anhDen } from './vat.js';
import { napMoc, napMocTD } from './moc/index.js';
import { MAI_CHE, HO_MANG, trongNhaChe } from './moc/tuyen-ngam.js';

const K = 480, PX = 512, SO = 9, KHONG = () => { };
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const bo0 = function () { this.array = null; }; // GPU giữ bản riêng, nhả mảng ở CPU ngay sau khi đẩy lên
// ảnh biển hiệu quận 2: 12 x 48 ô, CHUNG ô đầu là 60 bảng đầu trong GEN bảng chung của signAtlas (tho.js đánh số theo đó), SON là màu biển như ở đó
const CHUNG = 60, BC = 12, BR = 48, SON = [['#c1261d', '#fff'], ['#c1261d', '#ffe25a'], ['#0d5cab', '#fff'], ['#f4c51d', '#b81d17'], ['#f5f5f0', '#c1261d'], ['#0f7a45', '#fff'], ['#1c1c1e', '#f4d58a'], ['#e8641b', '#fff'], ['#f5f5f0', '#0d5cab'], ['#5b2a1b', '#f5e6c8'], ['#ffd9e3', '#b0225a'], ['#12343b', '#fff']];

// bản rỗng cho game không có dữ liệu quận 2: mọi lời gọi vẫn hợp lệ
const TRONG = { co: false, kh: new Map(), cho: async () => { }, sanSang: () => true, ghim: KHONG, boGhim: KHONG, update: KHONG, khung: KHONG, nhip: KHONG, khiNap: KHONG, khiGo: KHONG, daHien: () => false, soLieu: () => ({ khoi: 0, go: 0, loi: 0, ms: [], nhan: [], dai: 0, tt: [0, 0, 0, 0, 0, 0], tho: 0, sit: 0, moc: 0 }) };

// mở thợ ngay sau khi tải bản đồ: worker tự đọc dữ liệu trong lúc luồng chính còn bận dựng lõi
let THO = null;
export function moTho({ low, poi, ten }) {
  if (!W.q2) return; for (const b of W.bld) if (b.type < 7 && b.h < 12 && Math.hypot(b.p[0][0] - MAI_CHE[0], b.p[0][1] - MAI_CHE[1]) < 70 && b.p.length > 12) b.tat = 1; // mái che máng metro Ba Son: moc/ga-ngam.js dựng; mặt nền vẫn tính là nhà nên không mọc cây giữa ray
  { const T = HO_MANG.map(q => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2]); W.trees = W.trees.filter(t => { const x = t[0] / 100, z = t[1] / 100; return x < -620 || x > -430 || z < 1760 || z > 1960 || !T.some(p => Math.hypot(p[0] - x, p[1] - z) < 11); }); } // cây nằm trên nóc hầm, trong máng
  const n = low ? 1 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2)), names = ten.concat(poi), mo = { k: 'mo', low, snCu: W.q2.n.sn, nAll: CHUNG + names.length, poi, poi0: CHUNG + ten.length, khongTru: W.khongTru, khongTuong: W.khongTuong };
  const den = import('./moc/cau.js').then(m => m.KHONG_DEN || [], () => []); // [regex tên đường, x, z, r]: cầu có mốc tự dựng cột đèn
  THO = { names, den, tho: Promise.all(Array.from({ length: n }, () => new Promise((ok, loi) => { const w = new Worker(new URL('./tho.js', import.meta.url), { type: 'module' }), T = { w, viec: null, nhan: null }; w.onmessage = e => { if (T.nhan) T.nhan(e.data); else if (e.data.k === 'mo') ok(T); else if (e.data.k === 'loi') loi(Error(e.data.loi)); }; w.onerror = e => { const m = 'thợ dựng khối: ' + (e.message || 'không chạy được'); if (T.nhan && T.viec) T.nhan({ k: 'loi', i: T.viec.i, j: T.viec.j, loi: m }); else loi(Error(m)); }; den.then(d => w.postMessage({ ...mo, khongDen: d })); }))) }; THO.tho.catch(() => { });
}
export async function moKhoi(o) { if (!W.q2) return TRONG; const k = new Khoi(o); try { await k.mo(o); return k; } catch (e) { console.error('Không mở được quận 2, chơi riêng Bình Thạnh:', e); W.q2.hong = 1; return TRONG; } } // surf() trả 8 ở mọi khối nên xe dừng ở mép lõi, không rơi

// Biên dịch sẵn: dịch song song mọi chương trình (compileAsync), rồi vẽ thử mỗi loại lưới một lần với một tam giác.
// Không làm thì lần đầu gặp một vật liệu trong lúc chạy xe là đứng hình 0,3 tới 2 giây.
export async function lamNong(renderer, scene, cam, rt = null, khoi = null) {
  // cờ visible của mốc có thể là khe tự tính (get/set): đọc rồi gán lại là hỏng, nên đè bằng khe thường và xong thì trả đúng khe cũ
  const khe = new Map(), dat = (o, v) => { if (!khe.has(o)) khe.set(o, Object.getOwnPropertyDescriptor(o, 'visible')); if (khe.get(o)?.get) Object.defineProperty(o, 'visible', { value: v, writable: true, enumerable: true, configurable: true }); else o.visible = v; };
  const bo = khoi?.co ? khoi.mauThu() : null, dai = new Map(), cu = [], sang = new Set(); scene.traverseVisible(o => { if (o.isLight) sang.add(o); }); // số đèn đang bật là một phần của khoá chương trình: đèn đang tắt phải giữ tắt
  scene.traverse(o => {
    if (o.isLight) { if (!sang.has(o) && o.visible) dat(o, false); return; }
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) { if (!o.visible) dat(o, true); return; }
    const g = o.geometry, k = [].concat(o.material).map(m => m.uuid).join() + (o.isInstancedMesh ? 'i' + !!o.instanceColor : '') + Object.entries(g?.attributes || {}).map(([n, a]) => n + a.itemSize + a.normalized + (a.gpuType || '') + (a.array || a.data?.array)?.constructor?.name).join() + o.castShadow + o.receiveShadow; dat(o, false); if (!dai.has(k)) dai.set(k, o);
  });
  for (const o of dai.values()) { dat(o, true); cu.push([o, 'frustumCulled', o.frustumCulled]); o.frustumCulled = false; if (o.isInstancedMesh) { cu.push([o, 'count', o.count]); o.count = Math.min(1, o.instanceMatrix.count); } const d = o.geometry?.drawRange; if (d && !o.isSprite) { cu.push([d, 'count', d.count]); d.count = Math.min(3, d.count || 3); } }
  const T = renderer.getRenderTarget(); renderer.setRenderTarget(rt); await renderer.compileAsync(scene, cam); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(T);
  for (let i = cu.length - 1; i >= 0; i--) cu[i][0][cu[i][1]] = cu[i][2]; for (const [o, d] of khe) Object.defineProperty(o, 'visible', d); if (bo) for (const o of bo) { scene.remove(o); o.traverse(q => { q.geometry?.dispose(); if (q.isInstancedMesh) q.dispose(); }); } return dai.size;
}

export class Khoi {
  constructor({ scene, renderer, q, low, gT, wmat, dmat, blds, props, sky }) {
    Object.assign(this, { co: true, scene, renderer, q, low, props, sky }); this.R = low ? 380 : q.scat < 1 ? 520 : 620; this.RG = this.R + 160;
    this.kh = new Map(); this.hang = []; this.tho = []; this.viec = null; this.dangCho = []; this.gn = []; this.gg = []; this.diem = []; // diem: chỗ ghim
    this.x = this.z = 1e9; this.vx = this.vz = 0; this.t = 0; this.td = 0; this.o = new Map(); this.dl = { khoi: 0, go: 0, loi: 0, ms: [], nhan: [], dai: 0 };
    this.viecMoc = null; this.hangDen = new Set(); this.luotDen = 0; this.bongMoi = []; this.tb = 0; this.sNap = new THREE.Scene(); this.cNap = new THREE.Camera(); this.mNap = new THREE.MeshBasicMaterial({ toneMapped: false }); this.rtNap = new THREE.WebGLRenderTarget(4, 4);
    const pm = props.pm, rm = blds.rmat; this.mat = { g: groundMaterial(gT, true), n: wmat, w: blds.fmat, d: dmat, s: null, r: rm, day: buildWires.mat, bong: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }) }; // bong: tấm đổ bóng của mặt cầu, không thấy được
    this.scat = {}; for (const s of props.scat) if (s.ten) this.scat[s.ten] = s; this.themDen(pm);
    this.rung = new Rung(scene, { bong: !low }); this.nSit = props.sit.length;
    // cửa sổ trượt 1920 m lặp lại: cấp đường và đèn đêm, mỗi khối một ô 512 x 512
    const anh = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.image = { data: null, width: PX * 4, height: PX * 4 }; t.source.dataReady = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    U.uBigQ.value = anh(); U.uLampQ.value = anh(); U.uLampQR.value.w = 1; this.tam = new THREE.DataTexture(new Uint8Array(PX * PX * 4), PX, PX); this.den0 = new Uint8Array(PX * PX * 4); this.vt = new THREE.Vector2();
  }
  themDen(pm) { // cột đèn riêng của quận 2: cần đôi, cột xanh cần đơn, cột xanh cần đôi
    const cot = (mau, hai) => { const L = new MB(); L.tube([0, 0, 0], [0, 7.6, 0], .1, .06, mau, 0, 8); L.box(0, .25, 0, .34, .5, .34, '#a5a49e', 0); for (const s of hai ? [1, -1] : [1]) { L.tube([0, 7.5, 0], [0, 8.35, 2.1 * s], .045, .035, mau, 0, 6); L.box(0, 8.36, 2.4 * s, .26, .1, .72, '#7b8287', 0); L.box(0, 8.3, 2.42 * s, .2, .03, .6, '#fff6e0', 4); } return L.geo(); };
    for (const [ten, mau, hai] of [['den2', '#8d9498', 1], ['den3', '#2c5a49', 0], ['den4', '#2c5a49', 1]]) { const s = new Scat(this.scene, [[cot(mau, hai), pm, true, 200]], [], 420, ten); this.scat[ten] = s; this.props.scat.push(s); }
  }
  xaMoc(m) { try { m.xo = m.xa ? [].concat(m.xa(this.KM) || []).filter(Boolean) : []; for (const v of m.xo) this.scene.add(v); } catch (e) { console.error('mốc ' + m.id, e); m.xo = []; } }
  // Gói mốc Thủ Đức nạp sau lúc mở: tới gần, có ai chờ chỗ đó (cho, ghim), hoặc máy khoẻ thì sau 12 giây chơi. Bản xa dựng rải ra nhiều nhịp cho khỏi khựng
  ganTD(x, z) { return !this.xongTD && z < -1600 && x > -3600; }
  napTD(voi = 0) { this.voiTD ||= voi; return this.tdNap ??= napMocTD().then(async L => { let t = performance.now(); for (const m of L.map(m => ({ ...m, on: null, xo: null }))) { this.xaMoc(m); this.moc.push(m); if (performance.now() - t > (this.voiTD ? 24 : 4)) { await new Promise(ok => setTimeout(ok, this.voiTD ? 0 : 30)); t = performance.now(); } } this.xongTD = 1; }); }
  async mo() {
    // bảng hiệu thật của quận 2 nằm ở atlas thứ hai. Cả vùng có hơn một nghìn tên mà ảnh chỉ đủ 516, nên ô cấp theo khối đang nạp (bienKhoi)
    const A = 4096 * this.q.sign, t = this.atlas = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.image = { data: null, width: A, height: A }; t.source.dataReady = false; t.flipY = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; this.renderer.initTexture(t); this.mat.s = signMaterial(t);
    this.bien = new Map(); this.oBien = Array.from({ length: BC * BR - CHUNG }, (_, i) => BC * BR - 1 - i); this.anhBien = new THREE.DataTexture(null, 1, 1); const c = document.createElement('canvas'); c.width = 512; c.height = 128; this.giay = c.getContext('2d', { willReadFrequently: true });
    { const g = signAtlas(this.q.sign, [], CHUNG / SGC), s = g.image.width / SGC; for (let i = 0; i < CHUNG; i++) this.veBien(i, i === CHUNG - 1, q => q.drawImage(g.image, i % SGC * s, Math.floor(i / SGC) * s / 4, s, s / 4, 0, 0, 512, 128)); g.image.width = 1; }
    this.tho = await THO.tho; for (const T of this.tho) T.nhan = d => this.nhan(T, d);
    this.moc = (await napMoc()).map(m => ({ ...m, on: null, xo: null })); const N = this.KM = { low: this.low, THREE, GB, obox, fillPoly, lin, hash, W, U, elevAt, surf, mat: { dmat: this.mat.d, fmat: this.mat.w, gmat: this.mat.g, wmat: this.mat.n, rmat: this.mat.r, smat: this.mat.s, kinh: this.mat.d } };
    for (const m of this.moc) this.xaMoc(m);
    this.boDenLoi(await THO.den);
    if (truNgoai.length) themTuong('metro', truNgoai.flatMap(p => [p[0], p[1], p[0], p[1], -1, 6, p[2], 0]), 0, truNgoai.length); // trụ metro lõi vẽ trên đất quận 2: main.js chỉ giữ va chạm của lõi
  }

  // số biển trong uv worker ghi theo lưới của signAtlas là số thứ tự trong cả danh sách tên (hàng vượt quá ảnh): cấp ô, vẽ tên mới, dời uv về ô đó. Khối gỡ thì trả ô, tên còn nằm đó tới khi tên khác cần chỗ
  *bienKhoi(b, L) {
    const can = new Map(), moi = []; b.bien = []; for (const s of L) if (s) { const u = s.x.uv[0]; for (let q = 0; q < u.length; q += 8) { const id = Math.floor((1 - (u[q + 1] + u[q + 5]) / 2) * SGR) * SGC + Math.floor((u[q] + u[q + 4]) / 2 * SGC); (can.get(id) || can.set(id, []).get(id)).push(u, q); } }
    for (const [id, V] of can) {
      let o = id; if (id >= CHUNG) { let r = this.bien.get(id); if (!r) { o = this.oBien.pop(); if (o === undefined) for (const [k, c] of this.bien) if (!c.n) { o = c.o; this.bien.delete(k); break; } if (o !== undefined) this.bien.set(id, r = { o, n: 0 }); } if (r && !r.ve) moi.push([r.o, id, r]); /* khối bị gỡ giữa chừng thì tên chưa vẽ sẽ được vẽ lại */ if (r) { r.n++; b.bien.push(r); o = r.o; } else { o = Math.floor(hash(id, 5) * CHUNG); this.dl.hetBien = (this.dl.hetBien || 0) + 1; } } // hết ô: tạm dùng bảng chung
      const c = id % SGC, h = Math.floor(id / SGC); for (let i = 0; i < V.length; i += 2) for (let k = 0, u = V[i], q = V[i + 1]; k < 8; k += 2) { u[q + k] = (o % BC + u[q + k] * SGC - c) / BC; u[q + k + 1] = 1 - (Math.floor(o / BC) + (1 - u[q + k + 1]) * SGR - h) / BR; }
    }
    for (let i = 0; i < moi.length; i++) { this.veBien(moi[i][0], i === moi.length - 1, g => this.veTen(g, moi[i][1])); moi[i][2].ve = 1; yield 1.2e5; }
  }
  veBien(o, cuoi, ve) { // vẽ vào ô o rồi chép lên GPU; ảnh thu nhỏ chỉ tính lại một lần, sau ô cuối
    const g = this.giay, A = this.atlas.image.width, X = i => Math.round(i * A / BC), Y = i => Math.round(i * A / BR), c = o % BC, h = Math.floor(o / BC), w = X(c + 1) - X(c), l = Y(h + 1) - Y(h), m = this.anhBien.image; g.setTransform(w / 512, 0, 0, l / 128, 0, 0); ve(g);
    m.data = new Uint8Array(g.getImageData(0, 0, w, l).data.buffer); m.width = w; m.height = l; this.atlas.generateMipmaps = cuoi; this.renderer.copyTextureToTexture(this.anhBien, this.atlas, null, this.vt.set(X(c), A - Y(h + 1))); this.atlas.generateMipmaps = true;
  }
  veTen(g, id) { // cùng lối vẽ với signAtlas
    const s = THO.names[id - CHUNG].normalize('NFC').slice(0, 25), r = rng(id + 11), [nen, chu] = SON[Math.floor(r() * SON.length)], q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(0,0,0,.14)');
    g.fillStyle = nen; g.fillRect(0, 0, 512, 128); g.fillStyle = q; g.fillRect(0, 0, 512, 128); if (r() < .5) { g.strokeStyle = chu; g.globalAlpha = .5; g.lineWidth = 4; g.strokeRect(8, 8, 496, 112); g.globalAlpha = 1; }
    const f = phong(PHONG[Math.floor(r() * 4)]), co = k => { g.font = `700 ${k}px ${f}`; return g.measureText(s).width; }, d = co(70); if (d > 470) co(Math.max(18, Math.floor(70 * 470 / d))); g.fillStyle = chu; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 256, 66);
  }

  boDenLoi(D) { // cột đèn chung lõi đã rải trên cầu thuộc vùng KHONG_DEN: gỡ cột và quầng, vệt sáng dưới đường giữ lại cho đèn của mốc
    const s = this.scat.den, E = D.length && s ? W.roads.filter(e => e.elev && e.h && !e.tat && D.some(q => q[0].test(e.name))) : []; if (!E.length) return; const P = [];
    const trung = t => D.some(q => Math.hypot(t.x - q[1], t.z - q[2]) < q[3] && E.some(e => q[0].test(e.name) && e.p.some((b, k) => { if (!k) return false; const a = e.p[k - 1], X = b[0] - a[0], Z = b[1] - a[1], u = Math.max(0, Math.min(1, ((t.x - a[0]) * X + (t.z - a[1]) * Z) / (X * X + Z * Z || 1))); return Math.abs(e.h[k - 1] + (e.h[k] - e.h[k - 1]) * u - (t.y || 0)) < .6 && Math.hypot(a[0] + X * u - t.x, a[1] + Z * u - t.z) < e.w / 2 + .6; })));
    for (const [k, a] of s.grid) { const b = a.filter(t => { const r = trung(t); if (r) P.push([t.x + Math.sin(t.a) * 2.4 * t.s, t.z + Math.cos(t.a) * 2.4 * t.s]); return !r; }); if (b.length < a.length) b.length ? s.grid.set(k, b) : s.grid.delete(k); }
    for (const o of this.scene.children) if (o.isPoints && o.material === this.props.glow) { const v = o.geometry.attributes.position; for (let i = 0; i < v.count; i++) if (P.some(q => Math.abs(q[0] - v.getX(i)) + Math.abs(q[1] - v.getZ(i)) < .1)) v.setY(i, -1e3); v.needsUpdate = true; }
  }

  mauThu() { // mỗi vật liệu của khối một tam giác, đúng kiểu mảng như worker gửi, chỉ để biên dịch sẵn
    const p = () => new Float32Array([0, -90, 0, .01, -90, 0, 0, -90, .01]), n = () => new Int8Array([0, 127, 0, 0, 127, 0, 0, 127, 0]), i = () => new Uint16Array([0, 1, 2]), c = [0, -90, 0, 1], B = s => [new Uint8Array(3 * s), s, true], F = s => [new Float32Array(3 * s), s, false], ra = [];
    for (const [m, x, cast] of [['g', { k: [new Uint8Array(3), 1, false] }], ['n', {}], ['d', { color: B(3) }, 1], ['d', { color: F(3) }, 1], ['w', { fa: F(4), col: B(3) }, 1], ['w', { fa: F(4), col: F(3) }, 1], ['s', { uv: F(2) }], ['r', { uv: F(2) }], ['bong', {}, 1]]) { const o = this.luoi({ p: p(), n: n(), i: i(), x, c }, this.mat[m], !!cast, true); ra.push(o); } ra.push(this.luoi({ p: p(), i: i(), x: { color: B(3) }, c }, this.mat.day, false, false));
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(p(), 3)); ra.push(new THREE.Points(e, this.props.glow)); for (const o of ra) { o.geometry.setDrawRange(0, Infinity); this.scene.add(o); }
    this.rung.luoi.forEach((a, l) => a.forEach((_, b) => { for (const xa of [0, 1]) try { this.rung._luoi(l, b, xa, 1); } catch { } }));
    // mốc: vật liệu chỉ lộ ra khi dựng bản gần, nên dựng thử vài mốc mỗi họ (chữ đầu của id) tới khi không thấy vật liệu mới
    const biet = new Set(), het = new Map(); for (const m of this.moc) { const h = m.id.split('-')[0]; if (!m.gan || m.hong || m.on && !m.on.hien || (het.get(h) || 0) > 1) continue; let moi = 0; const co = !!m.on; try { let g = co ? m.on : m.gan(this.KM); while (g?.next) { const r = g.next(); if (r.done) g = r.value; } for (const o of [].concat(g?.o || [])) { o.traverse(q => { for (const v of [].concat(q.material || [])) { const k = v.uuid + !!q.isInstancedMesh; if (!biet.has(k)) { biet.add(k); moi = 1; } } }); if (co) continue; if (moi) { this.scene.add(o); ra.push(o); } else o.traverse(q => q.geometry?.dispose()); } } catch (e) { console.error('mốc ' + m.id, e); m.hong = 1; } het.set(h, moi ? 0 : (het.get(h) || 0) + 1); }
    this.napGPU([ra[0]]); return ra;
  }

  // ---- công khai ----
  khiNap(f) { this.gn.push(f); for (const b of this.kh.values()) if (b.tt === 5) f(b.i, b.j); } // gọi fn(i, j) khi khối đã hiện đủ
  khiGo(f) { this.gg.push(f); }
  daHien(i, j) { return this.kh.get(ko(i, j))?.tt === 5; }
  lay(x, z) { return this.kh.get(ko(Math.floor(x / K), Math.floor(z / K))); }
  sanSang(x, z) { if (cuaLoi(x, z) || !W.q2.kh.has(ko(Math.floor(x / K), Math.floor(z / K)))) return true; const b = this.lay(x, z); return !!b && b.tt >= 4; }
  ghim(x, z, r = 250) { if (this.ganTD(x, z)) this.napTD(1); this.diem = [{ x, z, r }]; this.t = 0; } // giữ một vùng khác nạp sẵn (cắt cảnh, chỗ sắp dịch chuyển tới)
  boGhim() { this.diem = []; this.t = 0; }
  // Promise xong khi mọi khối cách (x, z) dưới r mét đã có va chạm và raster (hien = true: đã vẽ được luôn, kể cả mốc)
  cho(x, z, r = 250, hien = false) {
    if (hien && this.ganTD(x, z)) return this.napTD(1).then(() => this.cho(x, z, r, hien));
    const can = this.quanh(x, z, r).map(q => q[0]), xong = () => can.every(k => { const b = this.kh.get(k); return b && (b.tt >= (hien ? 5 : 4) || b.hong); }) && !(hien && this.moc.some(m => m.gan && !m.hong && !m.on?.hien && this.tamMoc(m, x, z) < 0)); if (xong()) return Promise.resolve();
    return new Promise(ok => { const v = { x, z, r, xong, ok }; this.dangCho.push(v); this.xep(); const bom = () => { if (!this.dangCho.includes(v)) return; this.khung(24); this.nhipMoc(); if (this.dangCho.includes(v)) setTimeout(bom, 4); }; setTimeout(bom); });
  }
  soLieu() { const tt = [0, 0, 0, 0, 0, 0]; for (const b of this.kh.values()) tt[b.tt]++; return { ...this.dl, tt, tho: this.tho.length, sit: this.props.sit.length, moc: this.moc.filter(m => m.on?.hien).length }; }

  // ---- mỗi khung ----
  // px, pz: chỗ xe / người; tính vận tốc để nạp trước theo hướng chạy
  update(dt, px, pz, cx = px, cz = pz) {
    U.uLampQR.value.x = cx; U.uLampQR.value.y = cz; const dx = px - this.x, dz = pz - this.z; if (dt > 0 && Math.abs(dx) + Math.abs(dz) < 12) { const k = Math.min(1, dt * 3); this.vx += (dx / dt - this.vx) * k; this.vz += (dz / dt - this.vz) * k; } else if (Math.abs(dx) + Math.abs(dz) >= 12) { this.vx = this.vz = 0; this.t = 0; }
    this.x = px; this.z = pz; this.cx = cx; this.cz = cz; if ((this.t -= dt) <= 0) { this.t = .25; this.xep(); if (!this.tdNap && (this.ganTD(px, pz) || !this.low && (this.ranhTD = (this.ranhTD || 0) + .25) > 12)) this.napTD(); }
    // mỗi khung một việc nặng: có bước của mốc thì khối nhường, bóng xa vẽ lại sau cùng
    const d = this.nhipMoc(), gap = this.dangCho.length > 0; if (d < 2 || gap) this.khung(gap ? 12 : 3.5); if ((this.tb -= dt || .016) <= 0 && d < 2 && this.bongMoi.length) { this.tb = .4; this.sky.themCasters(this.bongMoi.splice(0)); }
  }
  quanh(x, z, r) { const o = []; for (let i = Math.floor((x - r) / K); i <= Math.floor((x + r) / K); i++) for (let j = Math.floor((z - r) / K); j <= Math.floor((z + r) / K); j++) { const k = ko(i, j); if (!W.q2.kh.has(k)) continue; const d = this.cach(i, j, x, z); if (d <= r) o.push([k, i, j, d]); } return o; }
  cach(i, j, x, z) { return Math.hypot(Math.max(i * K - x, 0, x - (i + 1) * K), Math.max(j * K - z, 0, z - (j + 1) * K)); }
  xep() { // xếp lại hàng đợi: gần trước, phía đang chạy tới trước; bỏ việc không cần nữa
    const { x, z } = this, v = Math.hypot(this.vx, this.vz), t = Math.min(4, 260 / (v + 1)), X = x + this.vx * t, Z = z + this.vz * t, can = new Map(), them = (L, uu) => { for (const [k, i, j, d] of L) { const cu = can.get(k), p = d + uu; if (!cu || p < cu.p) can.set(k, { k, i, j, p }); } };
    if (x < 1e8) { them(this.quanh(x, z, this.R), 0); if (v > 3) for (const c of can.values()) { const a = (c.i + .5) * K - x, b = (c.j + .5) * K - z; c.p -= (a * this.vx + b * this.vz) / (v * Math.hypot(a, b) + 1) * 120; c.p = Math.min(c.p, this.cach(c.i, c.j, X, Z)); } if (v > 3) them(this.quanh(X, Z, Math.min(this.R, 420)), 60); }
    if (this.cx !== undefined && Math.hypot(this.cx - x, this.cz - z) > 120) them(this.quanh(this.cx, this.cz, this.R * .8), 30); // ống kính rời xa người chơi (cắt cảnh, máy bay)
    for (const c of this.diem) them(this.quanh(c.x, c.z, c.r), 200); for (const c of this.dangCho) them(this.quanh(c.x, c.z, c.r), -1e4);
    for (const b of this.kh.values()) if (b.tt === 1 && !can.has(b.k)) this.kh.delete(b.k);
    this.hang = []; for (const c of can.values()) { let b = this.kh.get(c.k); if (!b) this.kh.set(c.k, b = { k: c.k, i: c.i, j: c.j, tt: 1, khoa: 'k' + c.k }); b.p = c.p; if (b.tt === 1 && !(b.hong > performance.now())) this.hang.push(b); }
    this.hang.sort((a, b) => a.p - b.p);
    for (const b of this.kh.values()) if (b.tt >= 4 && b.anh) this.anhKhoi(b);
    // gỡ khối đã xa: một khối mỗi lượt, xa nhất trước
    let xa = null, xd = 0; for (const b of this.kh.values()) { if (b.tt < 3 || can.has(b.k)) continue; const d = Math.min(this.cach(b.i, b.j, x, z), this.cx === undefined ? 1e9 : this.cach(b.i, b.j, this.cx, this.cz)); if (d > this.RG && d > xd) { xd = d; xa = b; } } if (xa) this.go(xa);
    this.giao();
  }
  giao() { for (const T of this.tho) if (!T.viec && this.hang.length) { const b = this.hang.shift(); if (this.kh.get(b.k) !== b || b.tt !== 1) { this.giao(); return; } T.viec = b; b.tt = 2; T.w.postMessage({ k: 'dung', i: b.i, j: b.j }); } }
  nhan(T, d) {
    const b = T.viec; T.viec = null; if (b) { if (d.k === 'loi') { console.error('khối', d.i, d.j, d.loi); this.dl.loi++; b.tt = 1; b.hong = performance.now() + 2e4; } else if (b.tt === 2) { b.d = d; b.tt = 3; this.dl.ms.push(d.ms.tong); if (this.dl.ms.length > 400) this.dl.ms.shift(); b.ms = d.ms; this.o.set(b.k, b); } } this.giao();
  }
  khung(ms) { // đưa khối vào cảnh, mỗi khung không quá ms mili giây và ~1,6 MB dữ liệu GPU
    const t0 = performance.now(), gap = this.dangCho.length > 0; let bytes = 0, n = 0;
    while (true) {
      if (!this.viec) { let b = null; for (const c of this.o.values()) if (!b || c.p < b.p) b = c; if (!b) break; this.o.delete(b.k); this.dang = b; this.viec = this.dua(b); }
      const r = this.viec.next(); n++; if (r.done) { this.viec = this.dang = null; } else bytes += r.value || 0;
      const t = performance.now() - t0; if (t > ms || (!gap && bytes > 1.6e6)) break; if (r.value === -1 && !gap) break;
    }
    const t = performance.now() - t0; if (n && !gap) { this.dl.nhan.push(t); if (this.dl.nhan.length > 2000) this.dl.nhan.shift(); if (t > this.dl.dai) this.dl.dai = t; }
    if (gap) for (let i = this.dangCho.length - 1; i >= 0; i--) { const v = this.dangCho[i]; if (v.xong()) { this.dangCho.splice(i, 1); v.ok(); } }
  }

  // ---- đưa một khối vào cảnh (generator: yield số byte vừa đẩy; -1 là nghỉ sang khung sau) ----
  *dua(b) {
    const d = b.d, { i, j, khoa } = b; b.d = null; b.vat = []; b.lod = []; b.bong = [];
    // 1. mặt đất để đứng và tường: có trước hình
    datTrang(i, j, d.tr); const nT = d.tg.length / TK; for (let a = 0; a < nT; a += 400) { themTuong(khoa, d.tg, a, Math.min(nT, a + 400)); yield 0; } b.tt = 4;
    // 2. ảnh cấp đường, đèn đêm
    b.den = this.moc.some(m => m.x + m.r > i * K - 60 && m.x - m.r < (i + 1) * K + 60 && m.z + m.r > j * K - 60 && m.z - m.r < (j + 1) * K + 60) ? d.den.slice() : null; if (b.den && this.denMoc(b).length) this.hangDen.add(b.k); // đèn của mốc vẽ thêm sau (veDen)
    b.big = d.big; b.anh = d.den; b.o = -1; b.sang = 0; this.anhKhoi(b); yield 2e6;
    yield* this.bienKhoi(b, d.o.map(t => t.s));
    // 3. lưới: thêm vào cảnh nhưng vẽ 0 tam giác để lên GPU dần, đủ rồi mới hiện một lượt
    const g = []; const them = (o, m, cast, nhan) => { if (!o) return null; const q = this.luoi(o, m, cast, nhan); q.position.set(i * K, 0, j * K); q.updateMatrix(); q.updateMatrixWorld(true); q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; g.push(q); this.scene.add(q); b.vat.push(q); return q; };
    const nang = o => { if (!o) return 0; let s = o.p.byteLength + o.i.byteLength + (o.n?.byteLength || 0); for (const k in o.x) s += o.x[k][0].byteLength; return s; };
    them(d.g, this.mat.g, false, true); yield nang(d.g); them(d.n, this.mat.n, false, true); yield nang(d.n); { const m = them(d.bong, this.mat.bong, true, false); if (m) b.bong.push(m); }
    for (const t of d.o) { const w = them(t.w, this.mat.w, true, true); if (w) b.bong.push(w); yield nang(t.w); const c = { x: t.x, z: t.z, d: them(t.d, this.mat.d, true, true) }; yield nang(t.d); c.s = them(t.s, this.mat.s, false, true); c.r = them(t.r, this.mat.r, false, true); b.lod.push(c); yield nang(t.s) + nang(t.r); }
    b.day = d.day.map((o, n) => { const q = them(o, this.mat.day, false, false), c = q.geometry.boundingSphere.center; return [q, c.x + i * K, c.z + j * K, d.xaDay && !n ? (this.low ? 380 : 620) : (this.low ? 90 : 170) + 112]; }); yield -1;
    // 4. vật rải, cây, người ngồi, quầng đèn
    for (const ten in d.vat) { const s = this.scat[ten]; if (!s) continue; const a = d.vat[ten], n = a.length / SO, L = new Array(n), cay = ten.startsWith('cay'); void cay; for (let q = 0, p = 0; q < n; q++, p += SO) { const m = a[p + 8]; L[q] = { x: a[p], z: a[p + 1], y: a[p + 2], a: a[p + 3], s: a[p + 4], sy: a[p + 5], lx: a[p + 6], lz: a[p + 7] }; if (m >= 0) L[q].c = MAUL[m] || MAUL[12]; } s.add(khoa, b.i < -1 && b.j > 3 ? L.filter(t => !trongNhaChe(t.x, t.z)) : L); /* khối có lối ga ngầm: xe máy, ghế tự sinh không nằm trong lòng thang */ if (n > 100) yield 0; }
    if (d.cay.length) this.rung.kh.set(khoa, d.cay); const S = this.props.sit; for (let q = 0; q < d.ngoi.length; q += 4) S.push({ x: d.ngoi[q], y: d.ngoi[q + 1], z: d.ngoi[q + 2], a: d.ngoi[q + 3], kh: khoa });
    if (d.quang.length) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(d.quang, 3)); e.boundingSphere = new THREE.Sphere(new THREE.Vector3((i + .5) * K, 8, (j + .5) * K), 420); const p = new THREE.Points(e, this.props.glow); this.scene.add(p); b.vat.push(p); } yield -1;
    // 5. hiện: mọi lưới cùng một khung, để không thấy nhà mọc từng căn
    for (const q of g) { q.geometry.setDrawRange(0, Infinity); q.frustumCulled = true; } b.tt = 5; b.so = d.so; this.nhip(1, b); this.themBong(b.bong); this.dl.khoi++; for (const f of this.gn) try { f(i, j); } catch (e) { console.error(e); } yield -1;
  }
  luoi(o, m, cast, nhan) {
    const g = new THREE.BufferGeometry(), A = (t, a, n, nm) => { const v = new THREE.BufferAttribute(a, n, nm); v.onUpload(bo0); g.setAttribute(t, v); }; A('position', o.p, 3, false); if (o.n) A('normal', o.n, 3, true); for (const k in o.x) A(k, ...o.x[k]); const ix = new THREE.BufferAttribute(o.i, 1); ix.onUpload(bo0); g.setIndex(ix);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(o.c[0], o.c[1], o.c[2]), o.c[3]); g.setDrawRange(0, 0); const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = nhan; q.frustumCulled = false; return q;
  }
  oAnh(i, j) { return (i & 3) + (j & 3) * 4; }
  dan(t, i, j, a) { this.tam.image.data = a; this.renderer.copyTextureToTexture(this.tam, t, null, this.vt.set((i & 3) * PX, (j & 3) * PX)); }
  // hai ảnh cửa sổ (cấp đường, đèn đêm) lặp lại mỗi 1920 m: chỉ khối cách ống kính dưới 700 m được ghi, quá 760 m thì tắt đèn, nếu không đèn của khối còn sót sẽ hắt sang chỗ cách đó 1920 m
  anhKhoi(b) {
    const d = this.x > 1e8 ? 0 : this.cach(b.i, b.j, this.cx ?? this.x, this.cz ?? this.z);
    if (d < 700) { if (b.big) { b.o = this.oAnh(b.i, b.j); this.chiem(b); this.dan(U.uBigQ.value, b.i, b.j, b.big); b.big = null; } if (!b.sang && b.o >= 0) { this.dan(U.uLampQ.value, b.i, b.j, b.anh); b.sang = 1; } }
    else if (d > 760 && b.sang) { this.dan(U.uLampQ.value, b.i, b.j, this.den0); b.sang = 0; }
  }
  chiem(b) { for (const c of this.kh.values()) if (c !== b && c.o === b.o && c.tt >= 4) { c.o = -1; c.sang = 0; if (this.cach(c.i, c.j, this.x, this.z) > this.R) this.go(c, true); } } // khối cách đúng 1920 m dùng chung ô ảnh: bỏ khối cũ
  // thêm vật đổ bóng là vẽ lại cả ảnh bóng xa, nên gom lại vài phần mười giây mới báo một lần
  themBong(a) { for (const o of a) this.bongMoi.push(o); }
  boBong(a) { if (this.bongMoi.length) { const S = new Set(a); this.bongMoi = this.bongMoi.filter(o => !S.has(o)); } this.sky.boCasters(a); }
  denMoc(b) { const L = [], X = b.i * K, Z = b.j * K; for (const m of this.moc) if (m.den?.length) for (const [x, z, r, c, y = 0] of m.den) if (x + r > X && x - r < X + K && z + r > Z && z - r < Z + K) L.push({ x, z, r, c, y }); return L; }

  go(b, giuAnh) { // gỡ một khối: trả hết bộ nhớ GPU, tường, raster, vật rải
    if (this.dang === b) { this.viec.return(); this.viec = this.dang = null; } this.o.delete(b.k); const hien = b.tt === 5; if (hien) for (const f of this.gg) try { f(b.i, b.j); } catch (e) { console.error(e); }
    if (b.bong?.length) this.boBong(b.bong); for (const r of b.bien || []) r.n--; for (const q of b.vat || []) { this.scene.remove(q); q.geometry.dispose(); } b.vat = b.lod = b.day = b.bong = b.bien = b.d = b.den = b.big = b.anh = null;
    for (const k in this.scat) this.scat[k].drop(b.khoa); this.rung.go(b.khoa); datTrang(b.i, b.j, null); goTuong(b.khoa); const S = this.props.sit; let n = 0; for (const s of S) if (s.kh !== b.khoa) S[n++] = s; S.length = n;
    if (b.sang && !giuAnh) this.dan(U.uLampQ.value, b.i, b.j, this.den0); b.sang = 0; b.tt = 0; this.kh.delete(b.k); this.dl.go++;
  }

  // ---- nhịp .22 giây: ẩn hiện theo khoảng cách ----
  nhip(kr = 1, mot = null) {
    const cx = this.cx ?? this.x, cz = this.cz ?? this.z; kr = this.q.scat; for (const b of mot ? [mot] : this.kh.values()) { if (b.tt !== 5) continue;
      for (const t of b.lod) { const d = Math.max(0, Math.hypot(t.x - cx, t.z - cz) - 100); if (t.d) t.d.visible = d < 255 * kr; if (t.s) t.s.visible = d < 420 * kr; if (t.r) t.r.visible = d < 150 * kr; } for (const [q, x, z, r] of b.day) q.visible = (x - cx) ** 2 + (z - cz) ** 2 < (r * kr) ** 2; }
  }
  cayVe(cx, cz, fx, fz, kr) { this.rung.update(cx, cz, fx, fz, kr); }

  // ---- mốc dựng tay: bản xa luôn có, bản gần dựng khi lại gần. Mỗi lúc một mốc, mỗi khung một bước ----
  // m.on = null chưa có | { o, bong, den, hien }; hien = false: đã dựng và nằm sẵn trên GPU, chưa thay bản xa. Tầm d = khoảng cách trừ max(r, 300) + 260: (mức thấp: max(r, 150) + 130)
  // d < 0 hiện, d > 200 cất khỏi cảnh, d > 450 gỡ hẳn; rảnh thì dựng sớm cái đang chạy tới khi d < 160
  tamMoc(m, x, z) { const l = Math.hypot(m.x - x, m.z - z); return this.low ? (l - Math.max(m.r || 0, 150) - 130) * 1.8 : l - Math.max(m.r || 0, 300) - 260; } // máy yếu: tầm bằng nửa, vùng đệm cất và gỡ cũng ngắn lại
  chonMoc() {
    const c = this.dangCho[0] || this.diem[0], v = Math.hypot(this.vx, this.vz), ranh = !this.viec && !this.o.size; let g = null, gp = 1e9, gan = false, xa = null, xp = 200;
    for (const m of this.moc) {
      if (!m.gan || m.hong) continue; const dx = m.x - this.x, dz = m.z - this.z, l = Math.hypot(dx, dz), d = Math.min(this.tamMoc(m, this.x, this.z), c ? this.tamMoc(m, c.x, c.z) : 1e9);
      if (m.on) { if (d < 0 && !m.on.hien) return [m, this.hienMoc(m)]; if (d > (m.on.hien ? 200 : 450) && d > xp) { xp = d; xa = m; } continue; }
      const h = v > 3 ? (dx * this.vx + dz * this.vz) / (v * l + 1) : .1; if (d < 0 || ranh && d < 160 && h > 0) { const p = d - (d < 0 ? 1e4 : 0) - h * 80; if (p < gp) { gp = p; g = m; gan = d < 0; } }
    }
    return g && (gan || !xa) ? [g, this.dungMoc(g)] : xa ? [xa, xa.on.hien ? this.catMoc(xa) : this.goMoc(xa)] : null;
  }
  khoiDen(gan) { let g = null, gd = gan ? K * .9 : 1e9; for (const k of this.hangDen) { const b = this.kh.get(k); if (!b) { this.hangDen.delete(k); continue; } const d = Math.hypot((b.i + .5) * K - this.x, (b.j + .5) * K - this.z); if (d < gd) { gd = d; g = k; } } return g; } // khối chờ vẽ đèn gần nhất
  nhipMoc() { // một bước; đang chờ dịch chuyển thì làm tới 8 ms. Trả về số ms đã dùng
    const t0 = performance.now(), ms = this.dangCho.length ? 8 : 0; let t = 0;
    do {
      if (!this.viecMoc) { // cứ ba mốc thì chen một lượt đèn cho khối sát người chơi, khỏi phải đợi dựng xong hết mới sáng
        const k = this.hangDen.size && ++this.luotDen % 4 === 0 ? this.khoiDen(true) : null; if (!k) this.viecMoc = this.chonMoc();
        if (!this.viecMoc) { const q = k || this.khoiDen(); if (!q) break; this.hangDen.delete(q); this.viecMoc = [null, this.veDen(this.kh.get(q))]; }
      }
      const [m, v] = this.viecMoc, t1 = performance.now(); try { if (v.next().done) this.viecMoc = null; } catch (e) { console.error('mốc ' + m?.id, e); this.viecMoc = null; if (m) { m.hong = 1; if (m.on) for (const _ of this.goMoc(m)); } }
      t = performance.now() - t0; if (m) m.ms = Math.max(m.ms || 0, performance.now() - t1); // bước lâu nhất
    } while (t < ms);
    return t;
  }
  *dungMoc(m) {
    let g = m.gan(this.KM) || {}; while (g.next) { yield; const r = g.next(); if (r.done) g = r.value || {}; } // gan(K) có thể là hàm sinh: mỗi yield là nghỉ sang khung sau
    const n = m.on = { o: [].concat(g.o || []).filter(Boolean), bong: [], den: g.den || [], hien: false }, L = [], S = []; yield;
    for (const v of n.o) { v.updateMatrixWorld(true); v.traverse(q => { if (!q.geometry) return; L.push(q); if (q.isMesh && q.castShadow && !q.isInstancedMesh) n.bong.push(q); if (q.isInstancedMesh && q.frustumCulled && !q.boundingSphere) q.computeBoundingSphere(); }); }
    for (const r of g.rails || []) S.push(r[0], r[1], r[2], r[3], r[4] ?? -1, r[5] ?? 1, -1, 0); for (const c of g.cot || []) S.push(c[0], c[1], c[0], c[1], c[4] ?? -1, c[3] ?? 6, c[2], 0);
    const N = S.length / TK; for (let a = 0; a < N; a += 300) { themTuong('moc:' + m.id, S, a, Math.min(N, a + 300)); yield; }
    let b = 0, H = []; for (const q of L) { let s = q.geometry.index?.array.byteLength || 0; for (const k in q.geometry.attributes) s += q.geometry.attributes[k].array?.byteLength || 0; if (H.length && b + s > 2e6) { this.napGPU(H); H = []; b = 0; yield; } H.push(q); b += s; } if (H.length) this.napGPU(H);
  }
  *hienMoc(m) { const n = m.on; for (const v of n.o) this.scene.add(v); n.hien = true; m.den = n.den; this.canDen(n.den); yield; for (const o of n.bong || []) o.trongMoc = 1; this.themBong(n.bong); }
  *catMoc(m) { const n = m.on; for (const v of n.o) this.scene.remove(v); n.hien = false; m.den = null; this.canDen(n.den); this.boBong(n.bong); yield; } // còn nguyên trên GPU, quay lại thì chỉ việc hiện
  *goMoc(m) {
    const n = m.on; if (n.hien) yield* this.catMoc(m); m.on = null; goTuong('moc:' + m.id); yield;
    const L = []; for (const v of n.o) v.traverse(q => { if (q.geometry) L.push(q); }); for (let i = 0; i < L.length; i++) { L[i].geometry.dispose(); if (L[i].isInstancedMesh) L[i].dispose(); if (i % 4 === 3) yield; }
  }
  // đẩy hình lên GPU mà không hiện: bản thế thân (lưới thường, dùng chung hình) vẽ 0 tam giác trong cảnh phụ. Thế thân kiểu InstancedMesh thì three giữ lại mãi, nên ma trận từng cây để lần vẽ đầu tự nạp, chỉ vài chục KB
  napGPU(L) {
    const r = this.renderer, T = r.getRenderTarget(), D = new Map(); for (const q of L) { const g = q.geometry; if (D.has(g)) continue; D.set(g, g.drawRange.count); g.drawRange.count = 0; const v = new THREE.Mesh(g, this.mNap); v.frustumCulled = false; this.sNap.add(v); }
    r.setRenderTarget(this.rtNap); r.render(this.sNap, this.cNap); r.setRenderTarget(T); for (const [g, n] of D) g.drawRange.count = n; this.sNap.clear();
  }
  // đèn của mốc hoà vào ảnh đèn đêm: chỉ ghi tên khối cần vẽ lại, mỗi khung vẽ 40 đèn
  canDen(D) { if (D.length) for (const b of this.kh.values()) if (b.tt >= 4 && b.den && D.some(l => l[0] + l[2] > b.i * K && l[0] - l[2] < (b.i + 1) * K && l[1] + l[2] > b.j * K && l[1] - l[2] < (b.j + 1) * K)) this.hangDen.add(b.k); }
  *veDen(b) { if (!b?.den || b.tt < 4) return; const L = this.denMoc(b), o = b.den.slice(); for (let a = 0; a < L.length; a += 40) { anhDen(L.slice(a, a + 40), b.i * K, b.j * K, o); yield; } if (!b.den || b.tt < 4) return; b.anh = o; if (b.sang) this.dan(U.uLampQ.value, b.i, b.j, o); }
}
const MAUL = MAU.map(rgb);
