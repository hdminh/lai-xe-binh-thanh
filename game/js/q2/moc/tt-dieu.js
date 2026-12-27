// Đồng diều Thủ Thiêm: diều bay trên các lô cỏ dọc đường N11, bãi cỏ công viên Sáng tạo, công viên nóc hầm sông Sài Gòn và bãi cỏ công viên cạnh Landmark 81.
// Nguồn: báo 03/2026, 05/2025 và 03/2026 (nơi thả, giờ đông 16-19h, các kiểu diều: cánh sọc bảy màu, mực, bạch tuộc, cá vàng, cá voi, cá đuối, bát xoay, rồng; xe bán diều, ghế nhựa, xe máy dựng dày).
// Ước lượng: số con, chỗ đứng từng người, chỗ đặt xe hàng. Không ghi tên tiệm nào.
//
// Mỗi bãi là một lưới gộp duy nhất, luôn trong cảnh để đứng xa vẫn thấy; mọi chuyển động nằm trong shader (chao theo gió, đuôi uốn, bát xoay), không tốn CPU.
// Trục riêng của con diều: r ngang, u lên, w xuôi gió. Dây và con diều cùng tính từ tay người thả nên luôn dính nhau.
import { nghi, mau, moc, bien, THREE } from './bo.js';
import { patch, U } from '../../materials.js';
import { trenDuong } from '../../data.js';
import { ROW } from '../../human.js';
import { F as PHONG } from './td-chung.js';

const { PI, cos, sin, abs, min, max, hypot, floor, atan2 } = Math, MOC = []; export default MOC;
const h1 = n => { const s = sin(n * 91.7 + 4.3) * 43758.5453; return s - floor(s); }, lerp = (a, b, t) => a + (b - a) * t;
const CAU_VONG = ['#d8322c', '#ee7d22', '#f3c62a', '#3f9f4a', '#2a6fc0', '#6b3fa0'];
bien('tt-dieu', 'BÁN DIỀU', { w: 200, h: 48, font: PHONG(40), m: '#fff4d6', nen: '#c23a2c' });
bien('tt-nuoc', 'NƯỚC MÍA · DỪA TƯƠI', { w: 300, h: 44, font: PHONG(30), m: '#ffffff', nen: '#2f7d52' });

/* ---------- giờ thả: chiều đông nhất, sáng và trưa thưa, tối chỉ còn diều đèn ---------- */
const uDong = { value: .5 }, uDem = { value: 0 }; let gioCu = -9;
const nhipGio = () => { const h = globalThis.sky?.hour ?? 16; if (abs(h - gioCu) < .01) return; gioCu = h; const D = [[0, 0], [5.2, 0], [6.5, .3], [9, .42], [12, .4], [14.5, .55], [16, 1], [19, 1], [20.6, .55], [22.4, .16], [23.2, 0], [24, 0]]; for (let i = 1; i < D.length; i++) if (h <= D[i][0]) { const [a, p] = D[i - 1], [b, q] = D[i]; uDong.value = lerp(p, q, (h - a) / (b - a)); break; } uDem.value = h > 18.6 || h < 5 ? 1 : 0; };
const CHIEU = { get on() { nhipGio(); return uDong.value > .7; } }, NGAY = { get on() { nhipGio(); return uDong.value > .25; } };

/* ---------- vật liệu: vải diều hơi xuyên sáng, tối có đèn; dây là nét mảnh tan dần theo xa ---------- */
const CHUYEN = `attribute vec3 aN;attribute vec4 aP;attribute vec3 aT;attribute vec2 aK;uniform float uDong,uDem;varying float vLed;
vec3 gC,gR,gU,gW;float dieuCo(){return step(aK.x,uDong)*max(1.-uDem,step(.01,aK.y));}
void dieu(){float t=uTime*.5+aP.w*6.283,L=aP.x,az=aP.z+(.11*sin(t*.73)+.045*sin(t*2.1+aP.w*9.))*uWind,el=aP.y+(.07*sin(t*.9+2.)+.03*sin(t*2.6+aP.w*5.))*uWind;gW=vec3(cos(az),0.,sin(az));gC=aN+gW*cos(el)*L+vec3(0.,sin(el)*L,0.);vec3 s=vec3(-gW.z,0.,gW.x);float ro=(.22*sin(t*1.3+aP.w*7.)+.08*sin(t*4.1))*min(1.,L*.05);gR=s*cos(ro)+vec3(0.,sin(ro),0.);gU=vec3(0.,cos(ro),0.)-s*sin(ro);}
`;
const LIEU = patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .82, metalness: 0 }), {
  key: 'ttdieu', uniforms: { uDong, uDem }, vPars: CHUYEN,
  vnorm: 'dieu();objectNormal=normalize(gR*objectNormal.x+gU*objectNormal.y+gW*objectNormal.z);',
  vert: `{vec3 q=position;float k=aT.z*uTime;if(abs(aT.z)>.01){float c=cos(k),s=sin(k);q.xy=vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
float g=aT.x*aT.y,f=uTime*3.6-aT.x*8.5+aP.w*31.;transformed=gC+gR*(q.x+sin(f)*g)+gU*(q.y+cos(f*.83+1.)*g*.55)+gW*q.z;transformed=mix(aN,transformed,dieuCo());vLed=aK.y;}`,
  fPars: 'varying float vLed;', normal: 'if(!gl_FrontFacing)normal=-normal;',
  emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(.20*(1.-uNight)+vLed*uNight*(1.5+.6*sin(uTime*2.+vWP.x*.6+vWP.y*.4)));'
});
const DAY = patch(new THREE.LineBasicMaterial({ color: '#e9e6da', transparent: true, depthWrite: false }), {
  key: 'ttday', uniforms: { uDong, uDem }, vPars: CHUYEN, vert: '{dieu();float s=position.x;transformed=mix(aN,gC,s);transformed.y-=4.*s*(1.-s)*aP.x*.055;transformed=mix(aN,transformed,dieuCo());vLed=aK.y;}',
  fPars: 'varying float vLed;', color: 'diffuseColor.a*=.36*(1.-smoothstep(60.,330.,distance(vWP,cameraPosition)))*(1.-.7*uNight);'
});

/* ---------- khuôn diều: gom tam giác trong trục (r, u, w) ---------- */
class Khuon {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.led = []; this.i = []; }
  v(a, n, c, t = 0, bien = 0, xoay = 0, led = 0) { this.p.push(...a); this.n.push(...n); this.c.push(...c); this.t.push(t, bien, xoay); this.led.push(led); return this.p.length / 3 - 1; }
  mat(P, c, o = {}) { const [a, b, d] = P, x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = hypot(...n) || 1, C = typeof c === 'string' ? mau(c) : c, T = o.t || [], id = P.map((p, i) => this.v(p, n.map(q => q / l), C, T[i] ?? 0, o.b || 0, o.x || 0, o.led || 0)); for (let i = 1; i < P.length - 1; i++) this.i.push(id[0], id[i], id[i + 1]); }
  // dải vải: từ A theo hướng D dài L, rộng w thon dần, màu xoay vòng; biên là độ uốn ở chót (m)
  dai(A, D, L, w, M, { n = 9, b = L * .16, thon = .75, led = 0, ngang = [1, 0, 0] } = {}) { const l = hypot(...D), d = D.map(q => q / l); let tr = null; for (let i = 0; i <= n; i++) { const t = i / n, k = w / 2 * (1 - thon * t), q = [0, 1, 2].map(j => A[j] + d[j] * L * t), a = q.map((v, j) => v - ngang[j] * k), e = q.map((v, j) => v + ngang[j] * k); if (tr) this.mat([tr[0], tr[1], e, a], M[(i - 1) % M.length], { t: [tr[2], tr[2], t, t], b, led }); tr = [a, e, t]; } }
  // thân bơm hơi: các vòng [tâm r, u, w, bán kính ngang, bán kính đứng, màu, t, biên]
  than(V, m = 9, led = 0) { const R = V.map(([r, u, w, a, e, c, t = 0, b = 0], j) => { const C = mau(c), q = V[min(V.length - 1, j + 1)], o = V[max(0, j - 1)], dw = q[2] - o[2] || 1, da = (q[3] - o[3]) / dw; return Array.from({ length: m + 1 }, (_, i) => { const g = i / m * PI * 2, x = cos(g), y = sin(g), l = hypot(x, y, da); return this.v([r + x * a, u + y * e, w], [x / l, y / l, -da / l], C, t, b, 0, led); }); }); for (let j = 1; j < R.length; j++) for (let i = 0; i < m; i++) this.i.push(R[j - 1][i], R[j][i], R[j][i + 1], R[j - 1][i], R[j][i + 1], R[j - 1][i + 1]); }
  mat2(r, u, w, R, c, c2 = '#17181a') { this.cau(r, u, w, R, c); this.cau(r * 1.12, u, w - R * .42, R * .55, c2); } // mắt
  cau(r, u, w, R, c) { const C = mau(c), P = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], id = P.map(q => this.v([r + q[0] * R, u + q[1] * R, w + q[2] * R], q, C)); for (const [a, b, d] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) this.i.push(id[a], id[b], id[d]); }
}
const KHO = {}, khuon = (k, f) => KHO[k] ??= (() => { const g = new Khuon(); f(g); return g; })();
const MAU_CANH = [CAU_VONG, ['#1f2428', '#d8322c', '#f3c62a', '#d8322c', '#1f2428'], ['#2a6fc0', '#5fb7d8', '#f1efe6', '#5fb7d8', '#2a6fc0'], ['#d43f7c', '#f08a3c', '#f3c62a', '#4fae6a', '#7a4fb0'], ['#3f9f4a', '#a8c83a', '#f3e04a', '#ee7d22', '#d8322c']];
const DANG = {
  canh: k => khuon('canh' + k, g => { // diều cánh tam giác sọc màu, ba đuôi dài
    const M = MAU_CANH[k % 5], N = [0, .95, -.3], G = [0, -.35, .18]; for (const s of [-1, 1]) { const T = [s * 1.75, -.32, .3], q = (A, t) => A.map((v, i) => lerp(v, G[i], t)); for (let i = 0; i < 5; i++) { const a = i / 5, b = (i + 1) / 5; g.mat(i < 4 ? [q(N, a), q(T, a), q(T, b), q(N, b)] : [q(N, a), q(T, a), G], M[i % M.length], { led: k === 0 ? .6 : 0 }); } }
    g.mat([[0, .75, -.28], [0, -.3, .16], [0, -.05, -.55]], M[2]); const Z = [M[0], M[2], M[4 % M.length]]; g.dai([0, -.3, .2], [0, -.5, 1], 7.5, .34, Z, { n: 13, b: 1.1, led: k === 0 ? .5 : 0 }); for (const s of [-1, 1]) g.dai([s * .85, -.33, .24], [s * .06, -.52, 1], 5.2, .2, [M[1], M[3]], { n: 9, b: .8 }); }),
  muc: () => khuon('muc', g => { // con mực trắng tím bơm hơi
    const T = '#eceaf0', P = '#5b3fa0'; g.than([[0, .5, -2.6, .05, .05, T], [0, .5, -2.1, .75, .7, T], [0, .45, -1, 1.25, 1.1, T], [0, .4, .4, 1.3, 1.15, T], [0, .3, 1.8, 1, .95, '#d9d4e6'], [0, .25, 2.5, 1.12, 1, P], [0, .2, 3.1, .8, .7, P]], 12); for (const s of [-1, 1]) { g.mat([[s * .7, .5, -2], [s * 2, .55, -1.2], [s * 1.1, .5, -.3]], '#d9d4e6'); g.mat2(s * 1.05, .35, 2.1, .38, '#f4f3ee'); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; g.dai([cos(a) * .6, .2 + sin(a) * .5, 3], [cos(a) * .1, -.16 + sin(a) * .06, 1], i % 4 === 0 ? 10.5 : 7.5, .42, i & 1 ? [P, '#7a5cc0'] : [T, '#c9c2de'], { n: 11, b: 1.4, thon: .7, ngang: [-sin(a), cos(a), 0] }); } }),
  bachtuoc: () => khuon('bachtuoc', g => { // bạch tuộc đầu tím, tám tua bảy màu
    g.than([[0, .6, -1.7, .05, .05, '#4a2f9a'], [0, .6, -1.3, 1.1, 1, '#4a2f9a'], [0, .5, -.2, 1.6, 1.45, '#5b3fb0'], [0, .35, .9, 1.35, 1.2, '#3b5fc0'], [0, .25, 1.5, 1.2, 1.05, '#2f8f9a']], 12, .5); for (const s of [-1, 1]) g.mat2(s * .95, .95, -.95, .42, '#f4f3ee');
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .2; g.dai([cos(a) * 1, .25 + sin(a) * .85, 1.4], [cos(a) * .12, -.2 + sin(a) * .08, 1], 9.5, .62, ['#2f8f9a', '#3f9f4a', '#a8c83a', '#f3c62a', '#ee7d22', '#d8322c'], { n: 12, b: 1.5, thon: .6, led: .7, ngang: [-sin(a), cos(a), 0] }); } }),
  ca: k => khuon('ca' + k, g => { // cá vàng, cá chép bơm hơi
    const A = ['#d8322c', '#ee8a22', '#2a6fc0'][k % 3], B = '#f3f1ea', C = ['#f3c62a', '#f3f1ea', '#5fb7d8'][k % 3]; g.than([[0, .3, -2.2, .1, .1, C], [0, .35, -1.8, .7, .75, C], [0, .4, -.8, 1.25, 1.5, A], [0, .4, .4, 1.15, 1.45, B], [0, .3, 1.5, .8, 1, A], [0, .2, 2.5, .4, .5, B, .1, .3], [0, .15, 3, .3, .55, A, .2, .4]], 11);
    for (const s of [-1, 1]) { g.mat2(s * .85, .75, -1.35, .4, '#f4f3ee'); g.mat([[s * 1.05, .1, -.7], [s * 2.5, -.5, .4], [s * 1.9, -.7, 1.1], [s * 1, -.2, .3]], C, { t: [0, .5, .6, .1], b: .5 }); g.mat([[0, .15, 2.9], [s * .25, 1.5, 4.6], [0, .4, 4.2]], A, { t: [.2, .8, .6], b: .9 }); g.mat([[0, .1, 2.9], [s * .25, -1.3, 4.8], [0, -.1, 4.2]], A, { t: [.2, .8, .6], b: .9 }); } g.mat([[0, 1.75, -1], [0, 2.9, .2], [0, 2.3, 1.2], [0, 1.6, .9]], C, { t: [0, .3, .4, .1], b: .4 }); }),
  voi: k => khuon('voi' + k, g => { // cá voi, cá mập dài 9 m
    const A = k & 1 ? '#7f8b93' : '#2f5f9e', B = '#eceae2'; g.than([[0, 0, -3.8, .08, .08, A], [0, .05, -3.2, .8, .7, A], [0, .1, -1.8, 1.45, 1.3, A], [0, .1, 0, 1.5, 1.35, A], [0, .1, 1.9, 1, .95, A], [0, .15, 3.6, .45, .5, A, .15, .4], [0, .2, 4.6, .2, .25, A, .3, .7]], 11); g.than([[0, -.42, -3.1, .6, .4, B], [0, -.62, -1.8, 1.1, .82, B], [0, -.62, 0, 1.12, .84, B], [0, -.4, 1.8, .7, .6, B]], 9);
    for (const s of [-1, 1]) { g.mat2(s * 1.12, .35, -2.5, .24, '#f4f3ee'); g.mat([[s * 1.2, -.3, -1.2], [s * 3.1, -.9, .5], [s * 2.6, -.95, .8], [s * 1.2, -.4, .2]], A, { t: [0, .5, .5, 0], b: .7 }); g.mat([[0, .2, 4.3], [s * 1.9, .35, 5.7], [s * .4, .25, 5.2]], A, { t: [.3, .7, .6], b: 1.1 }); } g.mat([[0, 1.35, -.3], [0, 2.4, .9], [0, 1.2, 1.1]], A); }),
  duoi: () => khuon('duoi', g => { // cá đuối cánh bảy màu, đuôi đốt dài
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, q = (t, e) => [s * (.25 + t * 2.4), .15 - t * .35 + (e ? 0 : .02), e ? .9 - t * .2 : -1.2 + t * 1.5]; g.mat([q(a, 0), q(b, 0), q(b, 1), q(a, 1)], CAU_VONG[i], { t: [a * .4, b * .4, b * .4, a * .4], b: .6, led: .6 }); } g.than([[0, .15, -1.5, .1, .1, '#23262a'], [0, .18, -.9, .42, .32, '#c23a2c'], [0, .15, .6, .34, .26, '#23262a'], [0, .1, 1.1, .2, .18, '#c23a2c']], 8); for (const s of [-1, 1]) g.mat2(s * .3, .5, -1, .16, '#8fd05a');
    g.dai([0, .1, 1], [0, -.34, 1], 12, .5, ['#d8322c', '#f3c62a', '#d8322c', '#3f9f4a', '#2a6fc0'], { n: 18, b: 1.6, thon: .55, led: .6 }); }),
  bat: () => khuon('bat', g => { // bát xoay bảy màu
    const n = 18; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2, V = (t, R, w) => [cos(t) * R, sin(t) * R, w], c = CAU_VONG[i % 6]; g.mat([V(a, 1.9, -.4), V(b, 1.9, -.4), V(b, 1.15, 1.1), V(a, 1.15, 1.1)], c, { x: 2.1, led: .5 }); g.mat([V(a, 1.15, 1.1), V(b, 1.15, 1.1), V(b, .25, 1.35), V(a, .25, 1.35)], CAU_VONG[(i + 3) % 6], { x: 2.1, led: .5 }); } }),
  thoi: k => khuon('thoi' + k, g => { // diều quả trám nhỏ hai đuôi
    const M = MAU_CANH[k % 5]; g.mat([[0, .7, -.2], [.5, .1, .1], [0, .1, -.02]], M[0]); g.mat([[0, .7, -.2], [0, .1, -.02], [-.5, .1, .1]], M[1]); g.mat([[0, .1, -.02], [.5, .1, .1], [0, -.7, .2]], M[2]); g.mat([[0, .1, -.02], [0, -.7, .2], [-.5, .1, .1]], M[3]); for (const s of [-1, 1]) g.dai([s * .06, -.65, .2], [s * .05, -.5, 1], 3.6, .13, [M[0], M[2]], { n: 8, b: .55 }); }),
  chim: k => khuon('chim' + k, g => { // chim, bướm vỗ cánh
    const A = ['#23262a', '#d43f7c', '#3f8fb8'][k % 3], B = ['#f3c62a', '#f3e04a', '#f1efe6'][k % 3]; for (const s of [-1, 1]) { g.mat([[0, .12, -.5], [s * .95, .35, -.25], [s * .9, .2, .25], [0, .05, .3]], A, { t: [0, .7, .7, 0], b: .42 }); g.mat([[s * .95, .35, -.25], [s * 1.75, .1, .2], [s * .9, .2, .25]], B, { t: [.7, 1, .7], b: .5 }); } g.mat([[-.12, .08, -.7], [.12, .08, -.7], [.1, .02, .5], [-.1, .02, .5]], B); g.dai([0, 0, .45], [0, -.4, 1], 2.6, .3, [B, A], { n: 6, b: .5 }); }),
  rong: () => khuon('rong', g => { // rồng: đầu to, thân dải dài 22 m
    g.than([[0, .3, -1.3, .15, .15, '#f3c62a'], [0, .35, -.9, .6, .5, '#d8322c'], [0, .4, -.1, .85, .8, '#d8322c'], [0, .3, .7, .6, .6, '#ee8a22']], 9, .5); for (const s of [-1, 1]) { g.mat2(s * .5, .85, -.6, .24, '#f4f3ee'); g.mat([[s * .3, 1, -.1], [s * .8, 1.8, .7], [s * .5, .9, .3]], '#f3c62a'); g.dai([s * .5, .1, -1], [s * .5, -.1, 1], 3, .08, ['#f3c62a'], { n: 7, b: .6 }); }
    g.dai([0, .25, .5], [0, -.16, 1], 22, 1.1, ['#d8322c', '#f3c62a', '#3f9f4a', '#f3c62a'], { n: 30, b: 2.6, thon: .6, led: .7 }); })
};
const KIEU = ['canh', 'thoi', 'chim', 'canh', 'ca', 'thoi', 'duoi', 'canh', 'voi', 'chim', 'canh', 'bachtuoc', 'thoi', 'canh', 'bat', 'chim', 'canh', 'muc', 'thoi', 'canh', 'rong', 'chim'], TO = { ca: 1, voi: 1, muc: 1, bachtuoc: 1, rong: 1, bat: 1 };
const GIO = 2.42; // hướng gió chung (rad, x đông z nam): gió mùa đông bắc, diều dạt về tây nam

/* ---------- gộp một bãi: diều [khuôn, cỡ, neo xyz, dài dây, góc ngẩng, hướng, ngưỡng hiện] ---------- */
function luoiDieu(L) {
  let nv = 0, ni = 0; for (const d of L) { nv += d.k.p.length / 3; ni += d.k.i.length; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 3), C = new Float32Array(nv * 3), A = new Float32Array(nv * 3), Q = new Float32Array(nv * 4), T = new Float32Array(nv * 3), E = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, t = 0;
  for (const [j, d] of L.entries()) { const { k, s, a } = d, n = k.p.length / 3, ph = h1(j * 5.3 + a[0]); for (const i of k.i) I[t++] = i + v; for (let i = 0; i < n; i++, v++) { for (let q = 0; q < 3; q++) { P[v * 3 + q] = k.p[i * 3 + q] * s; N[v * 3 + q] = k.n[i * 3 + q] * 127; C[v * 3 + q] = k.c[i * 3 + q]; A[v * 3 + q] = a[q]; } Q[v * 4] = d.L; Q[v * 4 + 1] = d.el; Q[v * 4 + 2] = d.az; Q[v * 4 + 3] = ph; T[v * 3] = k.t[i * 3]; T[v * 3 + 1] = k.t[i * 3 + 1] * s; T[v * 3 + 2] = k.t[i * 3 + 2]; E[v * 2] = d.th; E[v * 2 + 1] = k.led[i]; } }
  const g = new THREE.BufferGeometry(), dat = (n, a, k, m) => g.setAttribute(n, new THREE.BufferAttribute(a, k, m)); dat('position', P, 3); dat('normal', N, 3, true); dat('color', C, 3); dat('aN', A, 3); dat('aP', Q, 4); dat('aT', T, 3); dat('aK', E, 2); g.setIndex(new THREE.BufferAttribute(I, 1)); bao(g, L); return g;
}
const bao = (g, L) => { const b = new THREE.Box3(), q = new THREE.Vector3(); for (const d of L) for (const y of [0, 1]) { q.set(d.a[0] + y * cos(d.az) * cos(d.el) * d.L, d.a[1] + y * sin(d.el) * d.L, d.a[2] + y * sin(d.az) * cos(d.el) * d.L); b.expandByPoint(q); } b.expandByScalar(24); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); };
function luoiDay(L) { // dây: 14 đoạn mỗi con
  const n = 14, m = L.length * n * 2, P = new Float32Array(m * 3), A = new Float32Array(m * 3), Q = new Float32Array(m * 4), T = new Float32Array(m * 3), E = new Float32Array(m * 2); let v = 0;
  for (const [j, d] of L.entries()) { const ph = h1(j * 5.3 + d.a[0]); for (let i = 0; i < n; i++) for (const e of [0, 1]) { P[v * 3] = (i + e) / n; A.set(d.a, v * 3); Q.set([d.L, d.el, d.az, ph], v * 4); E[v * 2] = d.th; E[v * 2 + 1] = d.k.led.some(q => q > 0) ? 1 : 0; v++; } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['aN', A, 3], ['aP', Q, 4], ['aT', T, 3], ['aK', E, 2]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); bao(g, L); return g;
}
const vatDieu = (L, ten) => { const o = new THREE.Mesh(luoiDieu(L), LIEU), d = new THREE.LineSegments(luoiDay(L.filter(q => q.L > 6)), DAY), G = new THREE.Group(); o.onBeforeRender = nhipGio; o.frustumCulled = d.frustumCulled = true; d.renderOrder = 2; G.add(o, d); G.name = 'dieu-' + ten; G.traverse(q => { q.matrixAutoUpdate = false; }); return G; };
// người thả đứng ở (x, z): con diều thứ i
const tha = (x, z, i, { L0 = 26, L1 = 105, y = 0, lech = 1.15, to = 1 } = {}) => { let k = KIEU[i % KIEU.length]; if (!to && TO[k]) k = 'canh'; const az = GIO + (h1(i * 3.1 + x) - .5) * lech, s = k === 'canh' ? 1.2 + h1(i) * 1.2 : k === 'thoi' || k === 'chim' ? 1.2 + h1(i) * .8 : .95 + h1(i * 7) * .55; return { k: DANG[k](i), s, a: [x + cos(az) * .34, y + 1.3, z + sin(az) * .34], L: lerp(L0, L1, h1(i * 1.7 + z)) * (TO[k] ? .72 : 1), el: .56 + h1(i * 2.3) * .6, az, th: i % 3 ? .2 + h1(i * 9.1) * .75 : .02 + h1(i) * .2, x, z, y }; };

/* ---------- đồ trên bãi ---------- */
const dat = (L, xa = 120) => { const S = globalThis.props?.sit; if (S) for (const [x, y, z, a, row, g] of L) S.push({ x, y, z, a, row, g, xa }); };
const SON = ['#a3262b', '#1f2326', '#d9d9d4', '#2b5b8f', '#5b5f63', '#7a1f28', '#2f6a55'].map(q => mau(q));
const NHUA = ['#c9332a', '#2a68b5', '#2f8f52', '#e0b431'];
const don = (b, x, z, a, i, y = .16) => { const f = b.F(x, z, cos(a), sin(a)), m = NHUA[i & 3]; b.hop(f, 0, y + .26, 0, .3, .05, .3, m); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.hop(f, s * .12, y, t * .12, .04, .27, .04, m); };
const ban = (b, x, z, i, y = .16) => { b.hop(b.F(x, z, .8, .6), 0, y + .4, 0, .5, .04, .5, NHUA[(i + 1) & 3]); b.hop(b.F(x, z, .8, .6), 0, y, 0, .3, .4, .3, NHUA[(i + 1) & 3]); };
const du = (b, x, z, m, y = .16) => { b.tru(x, z, y, y + 2.35, .03, .03, 6, '#c9ccca'); b.tru(x, z, y + 2, y + 2.6, 1.35, .06, 10, m); };
function xeHang(b, x, z, a, k, y = .16) { // xe đẩy: 0 bán diều (sào cắm diều do lưới diều vẽ), 1 nước mía, 2 bánh tráng
  const f = b.F(x, z, cos(a), sin(a)); b.hop(f, 0, y + .32, 0, 1.6, .75, .8, k === 1 ? '#c9ccca' : '#b8bbb9'); b.hop(f, 0, y + 1.07, 0, 1.7, .05, .9, '#e4e6e4'); for (const e of [-.42, .42]) for (const s of [-.5, .5]) { const p = f(s, 0, e); b.hop(b.F(p[0], p[2], f.ux, f.uz), 0, y, 0, .5, .5, .06, '#22252a'); } if (k === 1) { b.hop(f, -.3, y + 1.1, 0, .5, .55, .5, '#8d9294'); for (let i = 0; i < 6; i++) b.hop(f, .3 + (i % 3) * .2, y + 1.1, -.2 + (i > 2) * .3, .16, .2, .16, '#4f8f3a'); } else for (let i = 0; i < 5; i++) b.hop(f, -.6 + i * .3, y + 1.1, .1, .22, .16 + (i & 1) * .1, .5, NHUA[i & 3]);
  if (k) { du(b, f(0, 0, -.5)[0], f(0, 0, -.5)[2], ['#c9332a', '#e0b431', '#2a68b5'][k % 3], y); } const g = b.F(f(0, 0, .43)[0], f(0, 0, .43)[2], f.ux, f.uz); g.n = [-g.uz, g.ux]; b.chu(g, 0, y + .45, .02, 1.45, k === 1 ? 'tt-nuoc' : 'tt-dieu', { s: .5 }); b.chan(f, -.8, .8, -.45, .45, 0, 1.2); }
const saoDieu = (x, z, i, y = .16) => Array.from({ length: 8 }, (_, j) => ({ k: DANG[['thoi', 'canh', 'chim', 'canh'][j & 3]](i + j), s: .42 + (j & 1) * .1, a: [x, y + 1.5 + j * .52, z], L: .35, el: .12, az: GIO + (j - 4) * .09, th: .2 }));

/* ---------- bãi 1: dọc đường N11, giữa các lô cỏ 1-1 tới 1-9 ---------- */
let N11 = null; const tuyen = K => N11 ??= (() => { // điểm cách đều hai bên đường: [x, z, hướng ra khỏi đường nx, nz, bên]
  const o = []; for (const e of K.W.roads) { if (e.name !== 'Đường N11' && e.name !== 'Đường D1' && e.name !== 'Đường D10' || e.elev) continue; const p = e.p; for (let i = 1; i < p.length; i++) { const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), ux = (p[i][0] - p[i - 1][0]) / l, uz = (p[i][1] - p[i - 1][1]) / l; for (let s = 3; s < l - 2; s += 3.2) { const x = p[i - 1][0] + ux * s, z = p[i - 1][1] + uz * s; if (x < -165 || x > 125 || z < 2600 || z > 2885) continue; for (const b of [-1, 1]) { const nx = -uz * b, nz = ux * b, d = e.w / 2, X = x + nx * (d + 2.4), Z = z + nz * (d + 2.4); if (trenDuong(X, Z) > -1) continue; o.push([x + nx * d, z + nz * d, nx, nz, b, e.name === 'Đường N11']); } } } } return o; })();
const bai1 = K => { const T = tuyen(K), L = [], P = []; for (let i = 0, k = 0; i < T.length && k < (K.low ? 34 : 72); i += K.low ? 4 : 2) { const [x, z, nx, nz, , c] = T[i]; if (!c && i % 5) continue; const d = 2 + h1(i) * 2.6 + (i % 5 === 0 ? 5 : 0), X = x + nx * d, Z = z + nz * d; if (trenDuong(X, Z) > -.6) continue; const q = tha(X, Z, k++, { y: d < 4.6 ? .16 : 0 }); L.push(q); P.push(q); } const B = []; T.forEach((q, i) => { if (q[5] && i % 37 === 9) B.push(q); }); for (const [i, q] of B.slice(0, 6).entries()) { const x = q[0] + q[2] * 3.4, z = q[1] + q[3] * 3.4; L.push(...saoDieu(x, z, i)); } return { L, P, B: B.slice(0, 6), T }; };
let B1 = null; const b1 = K => B1 ??= bai1(K);
const dayNguoi = P => dat(P.map(q => [q.x, q.y, q.z, atan2(cos(q.az), sin(q.az)), ROW.sell, q.th < .25 ? NGAY : CHIEU]), 100);
let xong1 = 0;
MOC.push({ id: 'tt-dong-dieu', x: -30, z: 2745, r: 190, xa: K => vatDieu(b1(K).L, 'n11') });
moc(MOC, 'tt-dieu-n11', -30, 2745, 170, null, function* (b, K) {
  const { P, B, T } = b1(K), N = [], XE = [], cham = (x, z, r) => B.some(q => hypot(q[0] + q[2] * 3 - x, q[1] + q[3] * 3 - z) < r); let n = 0;
  // sào cắm diều, xe hàng, dù
  for (const [i, q] of B.entries()) { const x = q[0] + q[2] * 3.4, z = q[1] + q[3] * 3.4; b.tru(x, z, .1, 5.9, .035, .025, 6, '#a98a5a'); xeHang(b, q[0] + q[2] * 2.2, q[1] + q[3] * 2.2, atan2(-q[2], q[3]) , 0); const X = q[0] + q[2] * 2.4 + q[3] * 4, Z = q[1] + q[3] * 2.4 - q[2] * 4; if (trenDuong(X, Z) < -1) xeHang(b, X, Z, atan2(-q[2], q[3]), 1 + (i & 1)); N.push([q[0] + q[2] * 3.2 + q[3], .16, q[1] + q[3] * 3.2 - q[2], atan2(-q[2], -q[3]), ROW.stand, NGAY]); yield* nghi(); }
  // xe máy dựng dày trên vỉa hè, ghế nhựa, bàn thấp, người ngồi xem
  for (const [i, [x, z, nx, nz, , c]] of T.entries()) { if (!c && i % 4) continue; const g = atan2(nx, nz), ux = -nz, uz = nx; if (cham(x + nx * 2.4, z + nz * 2.4, 6.5)) continue; const k = i % 9; if (k < 3) for (const s of [-1.05, 0, 1.05]) { const X = x + nx * 1.35 + ux * s, Z = z + nz * 1.35 + uz * s; if (h1(i * 3 + s) < (K.low ? .65 : .3) || trenDuong(X, Z) > -.7) continue; XE.push({ x: X, z: Z, y: .16, a: g + PI + (h1(i + s) - .5) * .25, c: SON[n % 7], st: n++ & 1 }); b.c.push([X, Z, .42, 1.1]); }
    else if (k > 5 && k < 8) { const X = x + nx * 3, Z = z + nz * 3; if (trenDuong(X, Z) > -1.2) continue; ban(b, X, Z, i); for (let j = 0; j < 4; j++) { const a = j * PI / 2 + h1(i) * 1.2, sx = X + cos(a) * .66, sz = Z + sin(a) * .66; don(b, sx, sz, a, i + j); if (h1(i * 5 + j) < .55) N.push([sx, .02, sz, atan2(-cos(a), -sin(a)) + (h1(j + i) - .5) * .8, j & 1 ? ROW.sit : ROW.sit2, h1(i + j * 7) < .35 ? NGAY : CHIEU]); } if (k === 6) du(b, X + .5, Z + .5, ['#c9332a', '#2a68b5', '#e0b431', '#2f8f52'][i >> 2 & 3]); } }
  yield* nghi(); if (!xong1) { xong1 = 1; globalThis.props?.scat?.find(q => q.ten === 'xe')?.add('tt-dieu', XE); /* xe máy dựng: chung mẫu và cách ẩn hiện của game */ dayNguoi(P); for (let i = 0; i < 26; i++) { const q = P[i % P.length], a = h1(i * 3) * 6.28; const X = q.x + cos(a) * 1.7, Z = q.z + sin(a) * 1.7; if (trenDuong(X, Z) < -.6) N.push([X, q.y, Z, atan2(cos(q.az), sin(q.az)) + (h1(i) - .5), i % 4 ? ROW.stand + (i & 1) : ROW.stand, CHIEU]); } dat(N, 78); }
});

/* ---------- bãi 2, 3, 4: bãi cỏ công viên Sáng tạo, công viên nóc hầm, bãi cỏ cạnh Landmark 81 ---------- */
const BAI = [
  ['sangtao', -425, 2455, 110, [[-446, 2392], [-420, 2404], [-398, 2424], [-436, 2432], [-462, 2438], [-410, 2456], [-448, 2468], [-480, 2470], [-392, 2486], [-428, 2496], [-466, 2506], [-404, 2526], [-440, 2540], [-478, 2548], [-456, 2572]], { L0: 32, L1: 62, lech: .7 }],
  ['nocham', -565, 3600, 60, [[-592, 3598], [-580, 3606], [-566, 3596], [-556, 3610], [-545, 3600]], { L0: 34, L1: 70, lech: .6 }],
  ['landmark', 890, 1005, 60, [[872, 990], [884, 1004], [900, 992], [908, 1010], [880, 1022], [896, 1030], [866, 1010]], { L0: 24, L1: 44, lech: .9, to: 0 }]
];
const THAM = ['#b9453a', '#3f78a8', '#d8b24a', '#5a8f6d'];
for (const [ten, x, z, r, D, o] of BAI) { let P = null, da = 0; const ds = () => P ??= D.map(([a, e], i) => tha(a, e, i * 3 + (ten.length % 5), o));
  MOC.push({ id: 'tt-dieu-' + ten, x, z, r, xa: () => vatDieu(ds(), ten) });
  moc(MOC, 'tt-dieu-' + ten + '-nguoi', x, z, r, null, function* (b) { const N = []; for (const [i, q] of ds().entries()) if (i % 2 === 0) { const X = q.x + 4 + h1(i) * 2, Z = q.z + 3; b.hop(b.F(X, Z, cos(i), sin(i)), 0, .05, 0, 2.2, .02, 1.6, THAM[(i >> 1) & 3]); for (let j = 0; j < 3; j++) { const a = j * 2.1 + i; N.push([X + cos(a) * .6, .07, Z + sin(a) * .5, atan2(-cos(a), -sin(a)), ROW.dat + j % 3, j ? CHIEU : NGAY]); } } yield* nghi(); if (!da) { da = 1; dayNguoi(ds()); dat(N, 100); } }); }
void U;
