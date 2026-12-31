// Nước bắn từ bánh xe khi đường ướt: màn bụi nước kéo theo sau xe và giọt văng hai bên, cho xe đang lái, xe tự lái và xe tuần tra ở gần.
// Mỗi hạt chỉ ghi một lần lúc sinh ra (chỗ, vận tốc, giờ sinh), đường bay tính trong shader theo uTime, nên máy chỉ gửi lên phần hạt mới. Mảng xoay vòng: hết chỗ thì đè lên hạt cũ nhất.
import * as THREE from 'three';
import { U } from './materials.js';
import { surf } from './props.js';
const { random: R, hypot, sin, cos, min, max, abs, floor } = Math, kep = (v, a, b) => min(b, max(a, v));
// a: giờ sinh, sống bao lâu, cỡ đầu, cỡ cuối. b: vận tốc, độ đục (âm là giọt nước: nặng, rơi nhanh; dương là bụi nước: nhẹ, loang ra rồi tan)
const VS = `attribute vec4 a,b;uniform float t,px,mx,n;uniform vec3 troi;uniform sampler2D uLamp,uLampQ;uniform vec4 uLampR,uLampQR;varying vec4 q;varying vec2 g;
void main(){float s=t-a.x,u=s/max(a.y,.001);gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;if(s<0.||u>=1.)return;float gi=step(b.w,0.),c=mix(3.,.7,gi);vec3 p=position+b.xyz*(1.-exp(-c*s))/c;p.y=max(p.y-mix(.35,4.9,gi)*s*s,position.y-.06);
vec4 v=viewMatrix*vec4(p,1.);float co=mix(a.z,a.w,1.-(1.-u)*(1.-u));vec4 w=projectionMatrix*vec4(v.xy,min(v.z+co*.5,-.35),1.);gl_Position=projectionMatrix*v;gl_Position.z=w.z/w.w*gl_Position.w;gl_PointSize=min(px*co/max(.01,-v.z),mx);
vec3 d=texture2D(uLamp,(p.xz-uLampR.xy)*uLampR.zw).rgb*step(max(abs(p.x-cameraPosition.x),abs(p.z-cameraPosition.z)),1000.);if(uLampQR.w>.5)d+=texture2D(uLampQ,p.xz*uLampQR.z).rgb;
q=vec4(troi+d*n*.34,abs(b.w)*min(1.,u*7.+.2)*(1.-u)*smoothstep(mix(.9,.2,gi),mix(3.4,1.,gi),-v.z));g=vec2(gi,a.x*37.);}`;
const FS = `varying vec4 q;varying vec2 g;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;float a=g.x>.5?smoothstep(1.,.2,d):exp(-d*2.4)*smoothstep(1.,.55,d)*(.8+.3*sin(p.x*5.1+g.y)*sin(p.y*4.3+g.y*1.7));gl_FragColor=vec4(q.rgb,q.a*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export default class Toe {
  constructor(ctx) { this.ctx = ctx; const n = this.n = ctx.low ? 320 : ctx.opt.q === 'high' ? 1600 : 1000; this.i = 0; this.moi = 0; this.tc = -9; this.t0 = 0; this.xa = ctx.low ? 28 : 55;
    const g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.P3 = A('position', 3); this.A4 = A('a', 4); this.B4 = A('b', 4); this.A4.array.fill(-99);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.uTime, n: U.uNight, uLamp: U.uLamp, uLampR: U.uLampR, uLampQ: U.uLampQ, uLampQR: U.uLampQR, troi: { value: new THREE.Color() }, px: { value: 800 }, mx: { value: ctx.low ? 160 : 360 } }, vertexShader: VS, fragmentShader: FS }); this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 4; this.am = 3; ctx.scene.add(this.pts); }
  hat(x, y, z, vx, vy, vz, doi, s0, s1, duc) { const i = this.i, p = this.P3.array, a = this.A4.array, b = this.B4.array, t = U.uTime.value; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; a[i * 4] = t; a[i * 4 + 1] = doi; a[i * 4 + 2] = s0; a[i * 4 + 3] = s1; b[i * 4] = vx; b[i * 4 + 1] = vy; b[i * 4 + 2] = vz; b[i * 4 + 3] = duc; this.i = (i + 1) % this.n; this.moi++; this.tc = t; }
  // một bánh: chỗ chạm đường, hướng xe, tốc độ có dấu, cỡ xe (1 xe máy, 1.5 ô tô, 2.2 xe buýt, xe tải), bên (-1, 0, 1), k mức nước, gần thì có thêm giọt
  banh(x, y, z, fx, fz, v, co, ben, k, dt, gan) { const s = abs(v), d = v < 0 ? -1 : 1, m = kep((s - 2) / 9, 0, 1.5) * k, vung = sin(x * .61 + z * .23) + sin(z * .74 - x * .31) > .55 ? 1.7 : 1, bx = x - fx * d * .22 * co, bz = z - fz * d * .22 * co; if (m <= 0) return;
    for (let n = floor(m * vung * (26 + 9 * co) * (gan ? 1 : .55) * dt + R()); n > 0; n--) { const e = (R() - .5) * 1.3 + ben * (.35 + R() * .5), w = s * (.42 + R() * .4) * d, c = co * (.5 + R() * .45) * (.6 + .4 * min(1, m)) * (gan ? 1 : 1.25); this.hat(bx, y + .07, bz, fx * w - fz * e, (.5 + R() * 1.1) * (.55 + s * .05) * co ** .5, fz * w + fx * e, .5 + R() * .45, .1 * co, c, .2 + .16 * R()); }
    if (gan) for (let n = floor(m * vung * 42 * co * dt + R()); n > 0; n--) { const e = ((R() - .5) * 1.6 + ben * (.7 + R() * 1.3)) * (.6 + s * .06), w = s * (.4 + R() * .5) * d; this.hat(bx, y + .05, bz, fx * w - fz * e, .9 + R() * (1 + s * .14), fz * w + fx * e, .3 + R() * .3, .028 + R() * .026, .022, -.5 - R() * .3); } }
  render(cv, dem) { const { ctx } = this, { P, traffic: T, sky } = ctx, t = U.uTime.value, dt = min(.05, t - this.t0), uot = kep((U.uWet.value - .2) / .6, 0, 1); this.t0 = t; this.i0 = this.i; this.moi = 0;
    if (uot > 0 && dt > 0) { const X = this.xa, fx = sin(cv.yaw), fz = cos(cv.yaw), xe = v => { if (!(abs(v.v) > 2) || v.out || v.y < -3) return; const dx = v.x - cv.x, dz = v.z - cv.z, d = hypot(dx, dz, v.y - cv.y); if (d > X || dx * fx + dz * fz < -7) return; const q = v.ty || v, may = q.bike, L = q.L || 1.85, W = q.W || .7, gan = d < (ctx.low ? 9 : 20), k = uot * (d > 30 ? .5 : .8), co = may ? 1 : L > 5 ? 2.2 : 1.5, l = L * (may ? .33 : .3); if (may) { this.banh(v.x - v.fx * l, v.y, v.z - v.fz * l, v.fx, v.fz, v.v, co, 0, k, dt, gan); return; } for (const b of [-1, 1]) { const w = W * .42 * b; this.banh(v.x - v.fx * l - v.fz * w, v.y, v.z - v.fz * l + v.fx * w, v.fx, v.fz, v.v, co, b, k * .7, dt, gan); } };
      if (this.moi < this.n) { for (const v of T.v) xe(v); for (const v of T.extra) xe(v); }
      if (!P.K.foot && !P.inn && !P.air && abs(P.v) > 2 && P.y > -3) { const s = surf(P.x, P.z); if (P.y > .6 || s === 1 || s === 2) { const c = cos(P.yaw), n = sin(P.yaw), co = P.K.bike ? 1 : P.L > 5 ? 2.2 : 1.5; for (const [x, , z] of P.K.wh) this.banh(P.x + c * x + n * z, P.y, P.z - n * x + c * z, n, c, P.v, co, P.K.bike ? 0 : -Math.sign(x), uot * ((z > 0) === (P.v > 0) ? .45 : 1), dt, !ctx.low || R() < .5); } } }
    const n = min(this.moi, this.n); if (n) for (const a of [this.P3, this.A4, this.B4]) { const s = a.itemSize, h = min(n, this.n - this.i0); a.addUpdateRange(this.i0 * s, h * s); if (n > h) a.addUpdateRange(0, (n - h) * s); a.needsUpdate = true; }
    this.pts.visible = t - this.tc < 1.1 || this.am-- > 0; if (!this.pts.visible) return; const u = this.mat.uniforms; u.px.value = T.glow.mat.uniforms.px.value; u.troi.value.copy(sky.u.hor.value).multiplyScalar(.86 - .5 * dem); }
}
