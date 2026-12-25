// Ao mua canh doi: hinh ao cho nguoi lai xe may, nguoi ngoi sau, nguoi di bo; luc mac thi vai bung tu cuc vai tren tay, trum qua dau roi xoa xuong (tinh trong shader).
// AoMua ve ao cho moi nguoi (traffic.js goi). Lop mac dinh la phan cua nhan vat chinh: phim T, muc "Áo mưa" trong menu (opt.ao: 2 tu mac khi mua, 1 luon mac, 0 khong mac).
import * as THREE from 'three';
import { Inst, rgb } from './models.js';
import { patch } from './materials.js';
import { macAo } from './human.js';
const { sin, cos, min, max, abs, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// moi mau: 5 duong tu co xuong vat (0 truoc mat, 45, 90 ben hong, 135, 180 sau lung), moi duong 6 diem [x, y, z]; ben kia doi xung
const DANG = {
  ngoi: [[[0, 1.475, -.105], [0, 1.405, -.07], [0, 1.28, .03], [0, 1.2, .24], [0, 1.13, .5], [0, .8, .66]], [[.06, 1.475, -.125], [.1, 1.4, -.115], [.22, 1.32, .0], [.33, 1.21, .24], [.42, 1.1, .43], [.46, .75, .5]], [[.085, 1.475, -.185], [.15, 1.415, -.2], [.265, 1.35, -.19], [.39, 1.17, -.07], [.47, .93, -.06], [.5, .63, -.08]], [[.06, 1.475, -.25], [.11, 1.4, -.29], [.22, 1.29, -.355], [.3, 1.06, -.41], [.37, .86, -.48], [.4, .66, -.55]], [[0, 1.475, -.275], [0, 1.4, -.325], [0, 1.26, -.39], [0, 1.05, -.43], [0, .9, -.53], [0, .72, -.68]]],
  sau: [[[0, 1.51, -.485], [0, 1.44, -.455], [0, 1.28, -.43], [0, 1.12, -.4], [0, 1, -.36], [0, .92, -.3]], [[.06, 1.51, -.505], [.1, 1.435, -.5], [.22, 1.34, -.44], [.31, 1.14, -.34], [.35, .98, -.24], [.38, .76, -.14]], [[.085, 1.51, -.565], [.15, 1.45, -.58], [.265, 1.385, -.59], [.37, 1.14, -.52], [.42, .9, -.48], [.45, .62, -.46]], [[.06, 1.51, -.63], [.11, 1.435, -.665], [.21, 1.33, -.725], [.28, 1.1, -.79], [.33, .88, -.86], [.37, .68, -.92]], [[0, 1.51, -.655], [0, 1.435, -.7], [0, 1.3, -.765], [0, 1.08, -.82], [0, .9, -.9], [0, .74, -1]]],
  dung: [[[0, 1.475, .08], [0, 1.41, .11], [0, 1.28, .175], [0, 1.02, .22], [0, .78, .245], [0, .5, .28]], [[.055, 1.475, .06], [.1, 1.42, .085], [.21, 1.3, .14], [.29, 1.02, .18], [.31, .78, .2], [.33, .5, .22]], [[.08, 1.48, 0], [.15, 1.455, 0], [.27, 1.39, 0], [.345, 1.08, .01], [.37, .82, .02], [.385, .52, .02]], [[.055, 1.48, -.06], [.1, 1.425, -.09], [.2, 1.3, -.145], [.275, 1.03, -.175], [.3, .8, -.19], [.32, .5, -.21]], [[0, 1.48, -.085], [0, 1.42, -.115], [0, 1.28, -.165], [0, 1.03, -.19], [0, .8, -.215], [0, .5, -.245]]] };
const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function may(ten, N, M) { const A = DANG[ten], V = [...A, ...A.slice(1, 4).reverse().map(l => l.map(p => [-p[0], p[1], p[2]]))], pos = [], g0 = [], tt = [], idx = [], doc = (l, t) => { const f = min(4.9999, t * 5), i = f | 0, u = f - i, q = k => l[clamp(k, 0, 5)]; return [0, 1, 2].map(j => cr(q(i - 1)[j], q(i)[j], q(i + 1)[j], q(i + 2)[j], u)); };
  for (let a = 0; a < N; a++) { const f = a / N * 8, i = f | 0, u = f - i, L = [-1, 0, 1, 2].map(k => V[(i + k + 8) % 8]), g = a / N * 2 * PI; for (let b = 0; b <= M; b++) { const t = b / M, P = L.map(l => doc(l, t)), p = [0, 1, 2].map(j => cr(P[0][j], P[1][j], P[2][j], P[3][j], u)), nh = N > 20 ? (sin(g * 7 + .6) * .6 + sin(g * 12 + 2.1) * .4) * .024 * t * t : 0; p[0] += sin(g) * nh; p[2] += cos(g) * nh; if (b === M) p[1] += sin(g * 5 + 1) * .02; if (!b) g0.push(p.slice()); pos.push(...p); tt.push(t); } }
  const G = []; for (let a = 0; a < N; a++) for (let b = 0; b <= M; b++) G.push(...g0[a]); const w = M + 1; for (let a = 0; a < N; a++) for (let b = 0; b < M; b++) { const p = a * w + b, q = ((a + 1) % N) * w + b; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  if (ten === 'dung') { const h = new THREE.SphereGeometry(1, 18, 12, PI / 2 + .92, 2 * PI - 1.84), m = new THREE.Matrix4().makeRotationX(.62).premultiply(new THREE.Matrix4().makeScale(.118, .152, .14)).setPosition(0, 1.612, -.02), o = tt.length, P = h.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); G.push(v.x, v.y, v.z); tt.push(-1); } for (const i of h.index.array) idx.push(o + i); } // mu trum dau cua nguoi di bo
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); e.setAttribute('g0', new THREE.Float32BufferAttribute(G, 3)); e.setAttribute('tt', new THREE.Float32BufferAttribute(tt, 1)); e.setIndex(idx); e.computeVertexNormals(); return e; }
// iS: x do bung cua vai 0..1, y toc do, z thung hang phia sau, w do nhac len khoi co
const vai = () => patch(new THREE.MeshStandardMaterial({ roughness: .42, metalness: 0, side: THREE.DoubleSide }), { key: 'aomua', vPars: 'attribute vec3 g0,i1,i2,i3;attribute vec4 iS;attribute float tt;varying vec3 vC;varying float vT,vK;',
  vert: `{vC=i1;vT=tt;float u=smoothstep(0.,1.,iS.x),w=1.-u,t=max(tt,0.),v=iS.y;vec3 d=position-g0;float dd=max(length(d.xz),.001);vK=position.x*41.+position.z*23.;
if(tt<0.){transformed=mix(vec3(0.,1.44,-.02),transformed,smoothstep(.7,1.,iS.x));}else{vec3 c=g0+vec3(d.x/dd*.13*t,-.17*t*t,d.z/dd*.13*t);transformed=mix(c,position,smoothstep(t*.35,.65+t*.35,iS.x));
float g=uTime*(7.+v*.8)+position.x*9.+position.z*5.,q=t*t*u;transformed.z-=q*min(v*.012,.13)*step(position.z,g0.z);transformed.y+=q*min(v*.014,.15)*smoothstep(-.1,-.5,position.z-g0.z);transformed.xz*=1.+q*sin(g)*min(.012+v*.0035,.045);transformed.y+=q*cos(g*1.3)*min(.004+v*.0018,.022);}
if(iS.z>.5)transformed.z=max(transformed.z,-.475);if(iS.z<-.5)transformed.z+=sign(transformed.z)*t*t*min(v*.035,.15);
transformed.xz+=(g0.xz-vec2(0.,iS.z<-.5?0.:-.185))*w*1.1*step(0.,tt);transformed.y+=iS.w;transformed.z+=max(-iS.w,0.)*.62;}`,
  fPars: 'varying vec3 vC;varying float vT,vK;', color: 'diffuseColor.rgb=vC*(gl_FrontFacing?1.:.62)*(.93+.07*sin(vK));', rough: 'roughnessFactor=mix(.5,.3,clamp(vT,0.,1.));' });
const MAU = ['#1f4f9c', '#1f4f9c', '#2f7a46', '#a52a35', '#6b3f8c', '#d9b534', '#c65b86', '#4d565e', '#23415f', '#c9d2d6', '#3c8f9b', '#d06a2a'].map(rgb), VANG = rgb('#e2ad1e');
export const XAM = rgb('#5a6068'); // ao cua doi tuan tra
export const mauAo = id => MAU[(id * 7) % MAU.length];
// p 0..1 cua dong tac mac: [do bung, do nhac, co thay vai chua]
export const bung = p => [ss(.52, .86, p), p < .5 ? -.42 + .84 * ss(.24, .5, p) : .42 * (1 - ss(.55, .84, p)), p > .17];
export class AoMua {
  constructor(scene, gan, xa) { const m = this.mat = vai(), I = (g, n) => { const i = new Inst(scene, g, m, n); i.m.receiveShadow = true; return i; }; this.I = { ngoi: [I(may('ngoi', 40, 12), gan), I(may('ngoi', 16, 5), xa)], sau: [I(may('sau', 40, 12), Math.ceil(gan / 4)), I(may('sau', 16, 5), Math.ceil(xa / 4))], dung: [I(may('dung', 40, 12), 2)] }; }
  begin() { for (const k in this.I) for (const i of this.I[k]) i.begin(); }
  end() { for (const k in this.I) for (const i of this.I[k]) i.end(); }
  // o: {p: dang mac do, hop: co thung hang, v: toc do}
  add(k, far, x, y, z, yaw, pitch, roll, c, o) { const [u, w, hien] = o.p === undefined ? [1, 0, true] : bung(o.p); if (!hien) return; const a = this.I[k]; let i = a[far && a[1] ? 1 : 0]; if (i.n >= i.max && a[1]) i = a[1]; i.add(x, y, z, yaw, pitch, roll, 1, c, c, c, u, o.v || 0, k === 'dung' ? -1 : o.hop ? 1 : 0, w); }
}
// ---- nhan vat chinh
const TG = 2.1; // giay cho mot lan mac
export default class Ao {
  constructor(ctx) { Object.assign(this, { ctx, P: ctx.P, on: 0, p: -1, dich: 0, yen: 0, kho: 0, bao: 0, moi: 1 }); ctx.opt.ao ??= 2; this.fn = R => { macAo(R, this.dich ? this.p : 1 - this.p, !!ctx.P.K.foot); }; }
  save() { return { on: this.on }; } load(d) { this.on = d.on ? 1 : 0; this.moi = 1; }
  get mua() { return this.ctx.sky.rain > .3; }
  chon(v) { const { ctx } = this; ctx.opt.ao = v; ctx.store.set('opt', ctx.opt); const b = ctx.$('ma'); if (b) [...b.children].forEach((e, i) => e.setAttribute('aria-pressed', [2, 1, 0][i] === v)); this.bao = 1; }
  // ly do chua mac duoc ngay luc nay, '' la duoc
  vuong() { const { P, ctx } = this; return P.inn || P.swim || P.kd > 0 || P.air || P.dang || ctx.gta.lock > 0 || ctx.busy() ? 'ban' : !P.K.foot && !P.K.bike ? 'xe' : !P.K.foot && abs(P.v) > 1 ? 'chay' : ''; }
  // phim T
  bam() { const { P, ctx } = this, t = s => ctx.ui.toast(s, 'info'); if (ctx.state !== 'play' || this.p >= 0) return; const w = this.vuong(); if (w === 'xe') { t('Đang ngồi trong xe, không cần áo mưa'); return; } if (w === 'chay') { t('Dừng xe lại rồi mới mặc áo mưa được'); return; } if (w) return; const m = this.mua; if (this.on) this.chon(m ? 0 : 2); else this.chon(m ? 2 : 1); this.lam(this.on ? 0 : 1); }
  lam(d) { const { P, ctx } = this; this.dich = d; this.p = 0; ctx.hold = max(ctx.hold, TG); P.v = 0; P.dang = this.dg = { fn: this.fn, pitch: P.K.foot ? 0 : -P.pitch }; }
  xong() { this.on = this.dich; this.p = -1; if (this.P.dang === this.dg) this.P.dang = null; this.dg = null; }
  onEnd() { if (this.p >= 0) this.xong(); }
  update(dt) { const { P, ctx } = this, { opt } = ctx, m = this.mua; if (this.moi) { this.moi = 0; if (opt.ao === 1 || (opt.ao === 2 && ctx.sky.rain > .9)) this.on = 1; else if (opt.ao === 0) this.on = 0; }
    if (this.p >= 0) { if ((this.p += dt / TG) >= 1 || P.dang !== this.dg || P.kd > 0) this.xong(); return; }
    this.kho = m ? 0 : this.kho + dt; if (!m && this.kho > 3) this.bao = 0; const can = opt.ao === 1 ? 1 : opt.ao === 0 ? 0 : m ? 1 : this.kho > 8 ? 0 : this.on; if (can === this.on) { this.yen = 0; return; }
    if (!P.K.foot && !P.K.bike) return; this.yen = abs(P.v) < .3 && !this.vuong() && !(ctx.gta.st > 0) && !ctx.hud?.modal?.() ? this.yen + dt : 0; if (this.yen > .7) { this.yen = 0; this.lam(can); return; } if (can && m && !this.bao && !P.inn && abs(P.v) > .8) { this.bao = 1; ctx.ui.toast(P.K.foot ? 'Mưa rồi, đứng lại một chút để mặc áo mưa' : 'Mưa rồi, dừng xe lại để mặc áo mưa', 'info'); } }
  nhac() { const { ctx, P } = this; if (this.mua && !this.bao && ctx.opt.ao === 0 && !this.on && !P.inn && (P.K.foot || P.K.bike)) { this.bao = 1; ctx.ui.toast(ctx.mob ? 'Mưa rồi. Bấm ••• rồi Áo mưa để mặc' : 'Mưa rồi. Nhấn T để mặc áo mưa', 'info'); } }
  render() { const { P, ctx } = this; if (ctx.state === 'play') this.nhac(); const dang = this.p >= 0; if ((!this.on && !dang) || P.inn || P.swim || P.kd > 0 || !(P.hero.i.n > 0)) return; const ft = !!P.K.foot, A = P.dang, o = { v: ft ? abs(P.v) : max(0, P.v) }; if (dang) o.p = this.dich ? this.p : 1 - this.p; ctx.traffic.ao.add(ft ? 'dung' : 'ngoi', false, P.x, P.y + (A?.dy || 0), P.z, P.yaw, A ? A.pitch || 0 : ft ? 0 : -P.pitch, ft ? A?.roll || 0 : P.roll, VANG, o); }
}
