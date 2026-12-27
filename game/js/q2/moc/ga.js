// Metro so 1 phia quan 2: ga Thao Dien, An Phu, Rach Chiec, cau di bo vuot Vo Nguyen Giap va dam can, tru, lan can tu x = 1345 toi het vung.
// Truc ga (s, t): s doc ray, t ngang (t > 0 ve phia Vo Nguyen Giap), y cao. Ray cao 12,6 m, san ke 13,7 m nhu hai ga cu.
import * as THREE from 'three';
import { patch, U } from '../../materials.js';
import { tintMat } from '../../props.js';
import { scooter } from '../../models.js';
import { nghi, lien } from './nghi.js';
import { dangKyNgam } from './ga-ngam.js';

export const RAY = 12.6, SAN = 13.7, SANH = 6.2, METRO_TU = 1345; // METRO_TU: tu x nay ve dong goi nay ve dam, tru, lan can (buildMetro cu nen dung o day)
const DN = .2, LG = 66.5, NH = 12.5, KE = 1.58; // nen tret, nua chieu dai ga, nhip, mep ke cach tim ray
const TAU = Math.PI * 2, sg = Math.sign, lerp = (a, b, k) => a + (b - a) * k, kep = (v, a, b) => v < a ? a : v > b ? b : v;

// ---- bang mau: k kieu be mat (xem shader), a b tham so, l anh den trong ga
const hex = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return Math.round(255 * Math.sqrt(v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; };
const M = (h, k = 0, a = 0, b = 0, l = 0) => ({ c: hex(h), k, a, b, l });
const V = {
  bt: M('#b3aea5', 1, 25), btC: M('#aca89f', 1, 0, 0, 30), la: M('#4f6e30', 11, 0, 0, 70), la2: M('#66863c', 11, 0, 0, 80), la3: M('#3b5626', 11, 0, 0, 60), btD: M('#b0aba2', 1, 29), btT: M('#a6a299', 1, 0, 0, 14), btS: M('#b7b1a6', 1, 25, 0, 90), btN: M('#b0aaa0', 1, 0, 0, 96), xamN: M('#8b9094', 0), ongN: M('#c9cdcc', 0), nen: M('#8d8a83', 3, 12, 0, 50), lat: M('#c9bda4', 3, 16, 0, 190), latS: M('#cdc2ac', 3, 16, 0, 200),
  mai: M('#c6cacb', 2, 40), maiD: M('#a4a8aa', 2, 40, 0, 120), vomC: M('#c9cdce', 2, 25), vomD: M('#9fa4a6', 2, 25, 0, 150), xagoD: M('#5d6164', 0, 0, 0, 40), ong: M('#d3d6d4', 0, 0, 0, 90), lam: M('#ccd0d2', 0, 1, 0, 40), lamT: M('#b9bdbf', 0, 1, 0, 130),
  xam: M('#8b9094', 0, 0, 0, 70), xamD: M('#5a6066', 0, 0, 0, 50), than: M('#39434f', 6, 12, 8, 14), song: M('#8b9195', 7, 20, 0, 24), khung: M('#dfe2e0', 0, 0, 0, 60), khungS: M('#565c61', 0, 0, 0, 20), kinhS: M('#71868c', 9, 0, 1), inox: M('#c2c5c6', 8, 0, 0, 95), den: M('#191d22', 0, 1, 0, 60), denB: M('#101317', 9, 1), vang: M('#bd9436', 4), do: M('#b0282b', 0), xanh: M('#1c4197', 0), trang: M('#e6e6e1', 0), tran: M('#e2e2de', 3, 24, 1, 165), vach: M('#b4ada3', 6, 24, 14, 120), dl: M('#ffffff', 5), sdt: M('#cfd3d4', 10), ta: M('#c8c4ba', 13), tav: M('#b5b0a4', 1, 0, 0, 60), rayS: M('#6e3e30', 0, 1), cap: M('#22262a', 0), ghe: M('#d8dbdb', 8), bacD: M('#b9ad97', 1, 0, 0, 60), oto: M('#26282b', 0), co: M('#6f7a45', 0),
};
const sang = (m, l) => ({ ...m, l });

// ---- bo gom dinh rieng: vi tri, phap tuyen, mau + anh den, kieu, toa do mat (m)
const gan3 = (a, b, c) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = c[0] - a[0], Y = c[1] - a[1], Z = c[2] - a[2]; return Math.abs(y * Z - z * Y) + Math.abs(z * X - x * Z) + Math.abs(x * Y - y * X) > 1e-7; }; // tam giac co dien tich
class Bo {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.U = []; this.I = []; this.n = 0; this.dat(); this.m(V.bt); this.T = []; }
  dat(ox = 0, oz = 0, c = 1, d = 0, oy = 0) { this.ox = ox; this.oz = oz; this.cx = c; this.cz = d; this.oy = oy; return this; }
  m(v) { this.c = v; return this; }
  v(s, y, t, a, b, e, u, w) { const { cx, cz, c } = this; this.P.push(this.ox + s * cx - t * cz, this.oy + y, this.oz + s * cz + t * cx); this.N.push(a * cx - e * cz, b, a * cz + e * cx); this.C.push(c.c[0], c.c[1], c.c[2], c.l); this.K.push(c.k, c.a, c.b, 0); this.U.push(u, w); return this.n++; }
  q(a, b, c, d) { // bon goc nguoc chieu kim dong ho nhin tu ngoai
    const x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2], X = d[0] - b[0], Y = d[1] - b[1], Z = d[2] - b[2]; let e = y * Z - z * Y, f = z * X - x * Z, g = x * Y - y * X; const l = Math.hypot(e, f, g); if (l < 1e-6) return this; e /= l; f /= l; g /= l; // tich hai duong cheo: goc trung nhau van ra phap tuyen dung
    const h = Math.abs(f) > .72 ? 0 : Math.abs(g) >= Math.abs(e) ? 1 : 2, i = this.n; for (const p of [a, b, c, d]) this.v(p[0], p[1], p[2], e, f, g, h === 2 ? p[2] : p[0], h ? p[1] : p[2]); if (gan3(a, b, c)) this.I.push(i, i + 1, i + 2); if (gan3(a, c, d)) this.I.push(i, i + 2, i + 3); return this;
  }
  q2(a, b, c, d) { const n = this.n; this.q(a, b, c, d); if (this.n > n) this.I.push(n, n + 2, n + 1, n, n + 3, n + 2); return this; } // tam manh nhin duoc hai phia (song lan can)
  // hop doc truc; bo: bit 1 tren, 2 duoi, 4 +t, 8 -t, 16 +s, 32 -s
  h(a, b, c, d, e, f, bo = 0) { // s0 s1 y0 y1 t0 t1
    if (!(bo & 1)) this.q([a, d, e], [a, d, f], [b, d, f], [b, d, e]); if (!(bo & 2)) this.q([a, c, e], [b, c, e], [b, c, f], [a, c, f]); if (!(bo & 4)) this.q([a, c, f], [b, c, f], [b, d, f], [a, d, f]);
    if (!(bo & 8)) this.q([b, c, e], [a, c, e], [a, d, e], [b, d, e]); if (!(bo & 16)) this.q([b, c, e], [b, d, e], [b, d, f], [b, c, f]); if (!(bo & 32)) this.q([a, c, f], [a, d, f], [a, d, e], [a, c, e]); return this;
  }
  // thanh noi hai diem, rong w, cao g
  th(a, b, w, g = w, dau = 0) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1, h = Math.hypot(x, z), sx = h > .001 ? -z / h : 1, sz = h > .001 ? x / h : 0, X = x / l, Y = y / l, Z = z / l, ux = -sz * Y, uy = sz * X - sx * Z, uz = sx * Y;
    const p = (o, i, j) => [o[0] + sx * i * w / 2 + ux * j * g / 2, o[1] + uy * j * g / 2, o[2] + sz * i * w / 2 + uz * j * g / 2], G = o => [p(o, -1, -1), p(o, 1, -1), p(o, 1, 1), p(o, -1, 1)], A = G(a), B = G(b);
    this.q(A[1], B[1], B[2], A[2]).q(B[0], A[0], A[3], B[3]).q(A[3], A[2], B[2], B[3]).q(A[0], B[0], B[1], A[1]); if (dau) this.q(A[0], A[1], A[2], A[3]).q(B[1], B[0], B[3], B[2]); return this;
  }
  ong(p, r, k = 6, dau = 0) { // ong tron qua cac diem, phap tuyen tron
    const m = p.length, R = []; let e = null; for (let i = 0; i < m; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(m - 1, i + 1)]; let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; if (!e) e = Math.abs(y) < .9 ? [z, 0, -x] : Math.abs(z) < .5 ? [0, 0, 1] : [1, 0, 0]; // e giu phuong vuong goc mat phang cung
      let E = y * e[2] - z * e[1], F = z * e[0] - x * e[2], G = x * e[1] - y * e[0]; const q = Math.hypot(E, F, G) || 1; E /= q; F /= q; G /= q; e = [F * z - G * y, G * x - E * z, E * y - F * x];
      for (let j = 0; j <= k; j++) { const t = j / k * TAU, c = Math.cos(t), s = Math.sin(t), nx = e[0] * c + E * s, ny = e[1] * c + F * s, nz = e[2] * c + G * s; R.push(this.v(p[i][0] + nx * r, p[i][1] + ny * r, p[i][2] + nz * r, nx, ny, nz, i, j / k)); } }
    for (let i = 1; i < m; i++) for (let j = 0; j < k; j++) { const a = R[(i - 1) * (k + 1) + j], b = R[i * (k + 1) + j]; this.I.push(a, a + 1, b + 1, a, b + 1, b); }
    if (dau) for (const [i, d] of [[0, 1], [m - 1, 0]]) { const o = R[i * (k + 1)]; for (let j = 1; j < k - 1; j++) d ? this.I.push(o, o + j + 1, o + j) : this.I.push(o, o + j, o + j + 1); } return this;
  }
  // quet bien dang [[t, y]...] theo day khung [x, z, nx, nz, dai, y, nghieng]; nghieng = do dai lech theo t o goc cat cheo (van khong bi gay); di len o phia t > 0 thi mat huong ra ngoai
  quet(fr, pr, tron = 0) {
    const fn = typeof pr === 'function' ? pr : () => pr, K = fr.map((f, i) => fn(i, f)), m = K[0].length, nt = K.map(p => { const n = []; for (let j = 1; j < m; j++) { const a = p[j - 1], b = p[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; n.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); } return n; });
    const tb = (a, b) => { if (!a || !b) return a || b; const x = a[0] + b[0], z = a[1] + b[1], q = Math.hypot(x, z) || 1; return [x / q, z / q]; };
    for (let j = 1; j < m; j++) { let A = 0, D = 0; for (let i = 0; i < fr.length; i++) { const f = fr[i], p = K[i][j - 1], r = K[i][j], n = nt[i], l = Math.hypot(f[2], f[3]) || 1, y = f[5] || 0, dung = Math.abs(r[1] - p[1]) > Math.abs(r[0] - p[0]) ? 1 : 0, n0 = tron ? tb(n[j - 2], n[j - 1]) : n[j - 1], n1 = tron ? tb(n[j - 1], n[j]) : n0;
      const a = this.v(f[0] + f[2] * p[0], y + p[1], f[1] + f[3] * p[0], n0[0] * f[2] / l, n0[1], n0[0] * f[3] / l, f[4] + (f[6] || 0) * p[0], p[dung]), d = this.v(f[0] + f[2] * r[0], y + r[1], f[1] + f[3] * r[0], n1[0] * f[2] / l, n1[1], n1[0] * f[3] / l, f[4] + (f[6] || 0) * r[0], r[dung]); if (i) this.I.push(A, a, d, A, d, D); A = a; D = d; } } return this;
  }
  dg(p, s, huong) { // da giac dung trong mat phang (t, y) tai s, huong +1 / -1 theo truc s
    const c = p.map(q => new THREE.Vector2(q[0], q[1])), tr = THREE.ShapeUtils.triangulateShape(c, []), i = this.n; for (const q of p) this.v(s, q[1], q[0], huong, 0, 0, q[0], q[1]);
    for (const [a, b, d] of tr) { const A = c[a], B = c[b], D = c[d], w = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); (w > 0) === (huong < 0) ? this.I.push(i + a, i + b, i + d) : this.I.push(i + a, i + d, i + b); } return this;
  }
  kh(p, s0, s1) { const q = [...p, p[0]]; this.quet([[s0, 0, 0, 1, s0], [s1, 0, 0, 1, s1]], q); this.dg(p, s0, -1); this.dg(p, s1, 1); return this; } // khoi dun doc s, p nguoc chieu kim (di len phia +t)
  goi() { return this.g ??= { n: this.n, P: new Float32Array(this.P), N: Int8Array.from(this.N, v => Math.round(v * 127)), C: Uint8Array.from(this.C), K: Uint8Array.from(this.K), U: new Float32Array(this.U), I: Uint32Array.from(this.I) }; }
  them(t, ox = 0, oz = 0, c = 1, d = 0, ss = 1, st = 1, oy = 0) { this.T.push([t, ox, oz, c, d, ss, st, oy]); return this; } // dan ban mau: xoay, dich, co gian
  luoi(chi) { return lien(this.luoiDan(chi)); }
  *luoiDan(chi) { // dung BufferGeometry tu phan rieng + cac ban mau
    const n0 = this.n, i0 = this.I.length; let n = n0, m = i0; for (const [t] of this.T) { n += t.n; m += t.I.length; }
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), K = new Uint8Array(n * 4), U = new Float32Array(n * 2), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
    yield* nghi(); P.set(this.P); yield* nghi(); C.set(this.C); yield* nghi(); K.set(this.K); yield* nghi(); U.set(this.U); yield* nghi(); I.set(this.I); for (let i = 0; i < n0; i++) { if (!(i & 8191)) yield* nghi(); N[i * 4] = this.N[i * 3] * 127; N[i * 4 + 1] = this.N[i * 3 + 1] * 127; N[i * 4 + 2] = this.N[i * 3 + 2] * 127; }
    let o = n0, w = i0; for (const [t, ox, oz, c, d, ss, st, oy] of this.T) { yield* nghi(); const p = t.P, q = t.N; for (let i = 0, k = o * 3, h = o * 4; i < t.n; i++, k += 3, h += 4) { const s = p[i * 3] * ss, e = p[i * 3 + 2] * st, a = q[i * 3], b = q[i * 3 + 2]; P[k] = ox + s * c - e * d; P[k + 1] = p[i * 3 + 1] + oy; P[k + 2] = oz + s * d + e * c; N[h] = a * c - b * d; N[h + 1] = q[i * 3 + 1]; N[h + 2] = a * d + b * c; }
      C.set(t.C, o * 4); K.set(t.K, o * 4); U.set(t.U, o * 2); const J = t.I; for (let i = 0; i < J.length; i++) I[w + i] = J[i] + o; o += t.n; w += J.length; }
    const g = new THREE.BufferGeometry(), at = (k, a, s, z) => g.setAttribute(k, new THREE.BufferAttribute(a, s, z)); at('position', P, 3); at('normal', N, 4, true); if (!chi) { at('aC', C, 4, true); at('aK', K, 4); at('aU', U, 2); } g.setIndex(new THREE.BufferAttribute(I, 1)); yield* nghi(); g.computeBoundingSphere(); yield* nghi(); g.computeBoundingBox(); return g;
  }
}

// ---- vat lieu: than (moi kieu be mat ve bang shader), bang chu, kinh
const THAN = patch(new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0 }), {
  key: 'q2ga', vPars: 'attribute vec4 aC;attribute vec4 aK;attribute vec2 aU;varying vec4 vC;varying vec3 vKd;varying vec2 vU;varying float vNy;', vert: 'vC=aC;vKd=aK.xyz;vU=aU;vNy=normal.y;',
  fPars: `varying vec4 vC;varying vec3 vKd;varying vec2 vU;varying float vNy;float gR=.8,gM=0.,gE=0.,gH=0.;
float vach(float x,float p,float w){float f=fwidth(x)/p,a=abs(fract(x/p+.5)-.5);return(1.-smoothstep(w/p,w/p+f*1.2+.0001,a))*(1.-smoothstep(.18,.5,f));}`,
  color: `vec3 c=vC.rgb*vC.rgb;float kk=floor(vKd.x+.5);vec2 q=vU;float dgv=step(abs(vNy),.6);
if(kk<.5){c*=.93+.12*vn(q*1.3+vWP.y);c*=1.-.10*dgv*smoothstep(.6,.95,vn(vec2(q.x*5.,q.y*.3)));gR=vKd.y>.5?.42:.62;}
else if(kk<1.5){float m=fbm(q*vec2(.45,.6)+vWP.xz*.03),s1=vn(vec2(q.x*2.3+13.,q.y*.13)),s2=vn(vec2(q.x*.7,q.y*.09+7.)),g=vn(q*11.);c*=.80+.32*m;c*=1.-dgv*(.20*smoothstep(.55,.95,s1)+.12*smoothstep(.5,.9,s2));c*=.955+.09*g;c=mix(c,c*vec3(.84,.79,.70),smoothstep(.52,.85,fbm(q*.21+5.))*.55);
 if(vKd.y>.5){float w=vKd.y*.1;c*=1.-.30*vach(q.x,w,.014);c*=1.-.16*dgv*vach(q.y,1.22,.010);vec2 h=abs(fract(q/vec2(w*.5,1.22)+.5)-.5)*vec2(w*.5,1.22)-vec2(w*.12,.3);c*=1.-.35*dgv*(1.-smoothstep(.022,.03+fwidth(q.x),length(h)))*(1.-smoothstep(.01,.05,fwidth(q.x)));}gR=.88;}
else if(kk<2.5){float p=vKd.y*.01,f=fwidth(q.x)/p,a=fract(q.x/p);gH=(1.-smoothstep(.15,.45,f));c*=.95+.10*vn(vec2(q.x*.4,q.y*.12))-.22*gH*smoothstep(.40,.48,abs(a-.5));c*=1.-.10*smoothstep(.5,.9,vn(vec2(q.x*3.,q.y*.25)));gR=.45;gM=.25;gH*=(smoothstep(.78,.86,a)-smoothstep(.92,1.,a)*1.)*0.+cos(a*6.2832)*.32;}
else if(kk<3.5){float p=vKd.y*.05;vec2 i=floor(q/p);c*=.93+.12*h21(i)+.08*vn(q*.35)-.05;c*=1.-.30*max(vach(q.x,p,.006),vach(q.y,p,.006));if(vKd.z<.5)c=mix(c,c*vec3(.80,.76,.70),smoothstep(.5,.85,fbm(q*.6))*.5);gR=vKd.z>.5?.7:.42;}
else if(kk<4.5){float f=fwidth(q.x)+fwidth(q.y);vec2 h=fract(q/.06)-.5;c*=mix(.88,1.12-.45*smoothstep(.18,.30,length(h)),1.-smoothstep(.02,.05,f));c*=.92+.12*vn(q*2.);}
else if(kk<5.5){gE=.75+uNight*2.1;c*=.9;}
else if(kk<6.5){vec2 p=vKd.yz*.1,i=floor(q/p);c*=.88+.26*h21(i+3.);c*=1.-.55*max(vach(q.x,p.x,.010),vach(q.y,p.y,.010));gR=.42;gM=.15;}
else if(kk<7.5){float p=vKd.y*.01,f=fwidth(q.x)/p,a=fract(q.x/p);gH=1.-smoothstep(.15,.45,f);c*=1.-.35*gH*smoothstep(.34,.5,abs(a-.5));c*=.94+.10*vn(q*vec2(1.5,.4));gH*=cos(a*6.2832)*.35;gR=.5;gM=.2;}
else if(kk<8.5){c*=.95+.10*vn(vec2(q.x*60.,q.y*2.));gR=.52;gM=.38;}
else if(kk<9.5){gR=.08;gM=.10;if(vKd.z>.5){float o=h21(floor(vWP.xz/6.2)+5.);c*=.85+.3*o;c=mix(c,vec3(.78,.78,.72),uNight*(.55+.35*o)*(.8+.2*vn(q*1.7)));gE=uNight*(.30+.22*o);}else if(vKd.y<.5){float o=h21(floor(vWP.xz/3.1)+3.);c*=.75+.5*o;c=mix(c,vec3(.80,.78,.70),uNight*step(.35,o));gE=uNight*step(.35,o)*.75;}}
else if(kk<10.5){float a=fract((q.x+q.y)/.9),f=fwidth((q.x+q.y)/.9);c=mix(vec3(.60,.035,.03),vec3(.72),smoothstep(.5-f,.5+f,a)*(1.-smoothstep(1.-f,1.,a)));c*=.85+.2*vn(q*3.);}
else if(kk<11.5){float f=1.-smoothstep(.25,.9,fwidth(q.x)*20.+fwidth(q.y)*20.),d=9.,w=0.;vec2 q0=q+.05*vec2(vn(q*6.),vn(q*6.+9.));for(int j=0;j<2;j++){vec2 p=q0*(j<1?vec2(19.,22.):vec2(23.,17.))+float(j)*vec2(.47,.53),i=floor(p);float h=h21(i+float(j)*17.),a=h*6.2832;vec2 e=fract(p)-.5;e=vec2(e.x*cos(a)-e.y*sin(a),e.x*sin(a)+e.y*cos(a));float g=length(e*vec2(1.,1.9));if(g<d){d=g;w=h;}}c*=.72+.5*vn(q*2.3+vWP.xz*.7);c*=mix(1.,mix(1.15+.45*w,.50,smoothstep(.20,.62,d)),f);c=mix(c,c*vec3(1.35,1.15,.7),step(.8,w)*.5*f);gR=.78;}
else if(kk<13.5){float f=fwidth(q.x)/.7,a=abs(fract(q.x/.7)-.5)*2.,z=smoothstep(.40-f,.40+f,a);c*=mix(1.,mix(.30,1.,.35),z*(1.-smoothstep(.4,1.,f))+.45*smoothstep(.4,1.,f));c*=.8+.3*vn(q*4.);c=mix(c,vec3(.20,.10,.06),.35*smoothstep(.4,.9,vn(q*vec2(2.,.8))));}
diffuseColor.rgb=c;`,
  rough: 'roughnessFactor=mix(gR,gR*.55,uWet*.6*step(.6,vNy));', metal: 'metalnessFactor=gM;',
  normal: 'if(abs(gH)>.001){vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);vec3 g=(dFdx(vU.x)*r1+dFdy(vU.x)*r2)/(abs(d)<1e-9?1e-9:d);normal=normalize(normal-gH*g/max(length(g),.001));}',
  emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(gE+vC.a*(.13+uNight*1.6)*(.58+.42*abs(vNy))*vec3(1.,.975,.92));',
});
const BANG = patch(new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0, alphaTest: .5 }), { key: 'q2gab', vPars: 'attribute float aE;varying float vE;', vert: 'vE=aE;', fPars: 'varying float vE;', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(vE>1.5?.9+uNight*.5:.10+uNight*vE);' });
const KINH = new THREE.MeshStandardMaterial({ color: 0xa9c4c2, roughness: .06, metalness: .1, transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide });

// ---- bang chu tu ve
const OB = {}, CW = 1024, CH = 1728;
{
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d'); const F = (px, b = 700) => { g.font = `${b} ${px}px "Segoe UI", Roboto, Arial, sans-serif`; }, o = (k, x, y, w, h, f) => { OB[k] = [x + 1, y + 1, w - 2, h - 2]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const chu = (t, x, y, px, mau = '#fff', b = 700, can = 'left', max) => { F(px, b); g.fillStyle = mau; g.textAlign = can; g.textBaseline = 'middle'; g.fillText(t, x, y, max); }, nen = (c, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const X = '#1b3f98', T = [['td', 'Thảo Điền', 'Thao Dien'], ['ap', 'An Phú', 'An Phu'], ['rc', 'Rạch Chiếc', 'Rach Chiec'], ['pl', 'Phước Long', 'Phuoc Long'], ['bth', 'Bình Thái', 'Binh Thai'], ['tdc', 'Thủ Đức', 'Thu Duc'], ['cnc', 'Khu Công nghệ cao', 'High Tech Park'], ['dq', 'Đại học Quốc gia', 'National University'], ['st', 'Bến xe Suối Tiên', 'Suoi Tien Terminal']];
  T.forEach(([k, a, b], i) => { const j = i - 3; // sáu ga phía Thủ Đức nằm ở nửa dưới tấm ảnh
    o('ten-' + k, (j < 0 ? i : j) % 2 * 512, j < 0 ? (i >> 1) * 104 : 1024 + (j >> 1) * 104, 512, 104, (w, h) => { nen(X, w, h); g.strokeStyle = '#dfe6f5'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#fff'; g.fillRect(24, 28, 48, 48); g.fillStyle = X; g.fillRect(29, 33, 38, 38); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(48, 37); g.lineTo(58, 49); g.lineTo(38, 49); g.fill(); g.beginPath(); g.moveTo(48, 67); g.lineTo(58, 55); g.lineTo(38, 55); g.fill(); chu(a, w / 2 + 24, 40, 50, '#fff', 700, 'center', 370); chu(b, w / 2 + 24, 80, 25, '#fff', 600, 'center'); });
    o('chu-' + k, (j < 0 ? i : j) % 2 * 512, j < 0 ? 208 + (i >> 1) * 128 : 1336 + (j >> 1) * 128, 512, 128, (w, h) => { g.clearRect(0, 0, w, h); chu('Ga ' + a, w / 2, 46, 74, '#1f4fa3', 700, 'center', 500); chu(b + ' Station', w / 2, 104, 36, '#1f4fa3', 700, 'center'); });
  });
  o('den', 512, 104, 512, 104, (w, h) => { nen('#0c0d0f', w, h); chu('1', 18, 52, 58, '#ffb024'); [['Bến Thành', '10:33'], ['Bến Thành', '10:43']].forEach((q, i) => { chu(q[0], 90, 30 + i * 44, 34, '#ff9d1e', 600); chu(q[1], 480, 30 + i * 44, 34, '#ff9d1e', 600, 'right'); }); });
  o('den2', 512, 336, 512, 104, (w, h) => { nen('#0c0d0f', w, h); chu('2', 18, 52, 58, '#ffb024'); [['Suối Tiên', '10:36'], ['Suối Tiên', '10:46']].forEach((q, i) => { chu(q[0], 90, 30 + i * 44, 34, '#ff9d1e', 600); chu(q[1], 480, 30 + i * 44, 34, '#ff9d1e', 600, 'right'); }); });
  [['ve', 'Máy bán vé', 'Tickets'], ['cong', 'Cổng soát vé', 'Ticket gates'], ['k1', 'Ke 1  Bến Thành', 'Platform 1'], ['k2', 'Ke 2  Suối Tiên', 'Platform 2'], ['ra', 'Lối ra', 'Exit'], ['cau', 'Cầu đi bộ', 'Footbridge'], ['xe', 'Bãi giữ xe', 'Parking'], ['buyt', 'Trạm xe buýt', 'Bus stop']].forEach(([k, a, b], i) => o(k, i % 4 * 256, 464 + (i >> 2) * 72, 256, 72, (w, h) => { nen(k === 'ra' ? '#c79a12' : X, w, h); chu(a, 14, 26, 30, k === 'ra' ? '#111' : '#fff', 700, 'left', 230); chu(b, 14, 55, 19, k === 'ra' ? '#111' : '#fff', 500); }));
  o('may', 0, 610, 160, 256, (w, h) => { nen('#a9adb0', w, h); g.fillStyle = '#1d3a80'; g.fillRect(0, 0, w, 40); chu('MÁY BÁN VÉ', w / 2, 21, 19, '#fff', 700, 'center'); g.fillStyle = '#0a1626'; g.fillRect(14, 54, 86, 62); g.fillStyle = '#2f7fd0'; g.fillRect(19, 59, 76, 52); g.fillStyle = '#e9f2fb'; for (let i = 0; i < 6; i++) g.fillRect(24 + i % 3 * 24, 66 + (i / 3 | 0) * 22, 19, 14); g.fillStyle = '#2a2e33'; g.fillRect(112, 58, 34, 46); g.fillRect(16, 134, 60, 10); g.fillRect(92, 132, 50, 26); g.fillStyle = '#d8b13a'; g.fillRect(96, 136, 42, 4); g.fillStyle = '#7d8286'; g.fillRect(14, 176, 132, 34); g.fillStyle = '#101214'; g.fillRect(24, 184, 112, 18); g.fillStyle = '#8d9296'; g.fillRect(0, 222, w, 3); });
  o('tru', 170, 610, 128, 256, (w, h) => { nen(X, w, h); chu('GA METRO', w / 2, 22, 17, '#fff', 700, 'center'); g.fillStyle = '#e8ecef'; g.fillRect(8, 40, w - 16, 208); g.strokeStyle = '#b9c3ca'; g.lineWidth = 5; for (const [a, b, c, d] of [[10, 90, 118, 60], [10, 160, 118, 140], [40, 42, 64, 246], [92, 42, 78, 246], [10, 210, 118, 226]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.strokeStyle = '#d0343a'; g.lineWidth = 4; g.beginPath(); g.moveTo(10, 128); g.lineTo(118, 104); g.stroke(); g.fillStyle = '#d0343a'; g.beginPath(); g.arc(64, 116, 7, 0, 7); g.fill(); g.fillStyle = '#9ec48c'; g.fillRect(14, 176, 26, 26); });
  o('tuyen', 308, 610, 716, 72, (w, h) => { nen('#f1f3f4', w, h); g.strokeStyle = '#d0343a'; g.lineWidth = 7; g.beginPath(); g.moveTo(24, 26); g.lineTo(w - 24, 26); g.stroke(); ['Bến Thành', 'Nhà hát|Thành phố', 'Ba Son', 'Công viên|Văn Thánh', 'Tân Cảng', 'Thảo Điền', 'An Phú', 'Rạch Chiếc', 'Phước Long', 'Bình Thái', 'Thủ Đức', 'Khu Công|nghệ cao', 'Đại học|Quốc gia', 'Bến xe|Suối Tiên'].forEach((t, i) => { const x = 28 + i * (w - 56) / 13; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, 26, 7, 0, 7); g.fill(); g.strokeStyle = '#d0343a'; g.lineWidth = 3; g.stroke(); t.split('|').forEach((d, k, l) => chu(d, x, l.length > 1 ? 46 + k * 13 : 52, 11, '#222', 600, 'center', 50)); }); });
  o('nuoc', 308, 690, 128, 176, (w, h) => { nen('#23272c', w, h); g.fillStyle = '#dbe4ea'; g.fillRect(8, 10, 84, 118); ['#c8402f', '#e0a020', '#3b8f4a', '#2f6fb8', '#c9c9c9'].forEach((c, i) => { for (let r = 0; r < 3; r++) { g.fillStyle = c; g.fillRect(14 + i * 15, 18 + r * 38, 10, 26); } }); g.fillStyle = '#88919a'; g.fillRect(100, 30, 20, 40); g.fillStyle = '#0a0c0e'; g.fillRect(12, 140, 84, 24); });
  o('P', 446, 690, 88, 88, (w, h) => { nen(X, w, h); chu('P', w / 2, h / 2 + 4, 70, '#fff', 800, 'center'); });
  o('gio', 544, 690, 88, 88, (w, h) => { nen('#0c0d0f', w, h); chu('10:22', w / 2, h / 2, 30, '#ff9d1e', 700, 'center'); });
  o('chi', 642, 690, 382, 88, (w, h) => { nen(X, w, h); chu('Lối lên ga', 22, 30, 36, '#fff', 700); chu('To station', 22, 66, 22, '#fff', 500); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(330, 18); g.lineTo(358, 46); g.lineTo(338, 46); g.lineTo(338, 70); g.lineTo(322, 70); g.lineTo(322, 46); g.lineTo(302, 46); g.fill(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; BANG.map = t;
}
class Bg { // cac tam bang phang, moi tam lay mot o trong anh chu
  constructor() { this.P = []; this.N = []; this.U = []; this.E = []; this.I = []; this.n = 0; }
  // (x, y, z) tam bang; (a, b) huong chu tu trai sang phai; w rong, h cao; e do sang dem (2 = den LED)
  t(x, y, z, a, b, w, h, k, e = .9, nghieng = 0) { const [u, v, W, H] = OB[k], n = this.n, g = nghieng * h / 2; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.P.push(x + a * i * w / 2 - b * g * j, y + j * h / 2, z + b * i * w / 2 + a * g * j); this.N.push(-b, 0, a); this.U.push((u + (i > 0 ? W : 0)) / CW, 1 - (v + (j > 0 ? 0 : H)) / CH); this.E.push(e); } this.I.push(n, n + 1, n + 2, n, n + 2, n + 3); this.n += 4; return this; }
  hai(x, y, z, a, b, w, h, k, d = .07, e) { return this.t(x - b * d, y, z + a * d, a, b, w, h, k, e).t(x + b * d, y, z - a * d, -a, -b, w, h, k, e); } // hai mat
  luoi() { const g = new THREE.BufferGeometry(), at = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); at('position', this.P, 3); at('normal', this.N, 3); at('uv', this.U, 2); at('aE', this.E, 1); g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}

// ---- so lieu cac ga (sau ga cuoi tinh bang tools/q2/tinh-metro.mjs, chi tiet ga la suy ra theo ga Rach Chiec): truc do tren anh ve tinh va OSM; cot tret ne lan duong song hanh chay duoi ga
const TR = [
  { id: 'td', ten: 'Ga Thảo Điền', ngan: 'Thảo Điền', x: 1874.9, z: 222.3, u: [.9820, -.1890], ke: 'canh', F: 10.3, mai: 11.85, thu: 1.1, C: [-8.6, -4.7, 4.7, 8.6], nen: [[-10.2, 10.2]], vat: [44, -8.9], cau: -40, ngoai: [-1, 1], kin: [1, 0, 1, 1, 0, 0, 1, 1, 1], kinB: [1, 0, 1, 0, 0, 1, 1, 1, 1] },
  { id: 'ap', ten: 'Ga An Phú', ngan: 'An Phú', x: 2815.8, z: 39.5, u: [.9836, -.1806], ke: 'giua', F: 11, mai: 12.1, thu: 0, C: [-9.4, -4.4, 4.4, 10.4], nen: [[-10.9, 5.25], [9.6, 12.7]], cau: -54.5, ngoai: [-1, 1], kin: [0, 1, 1, 0, 0, 1, 1, 1, 1], kinB: [0, 1, 0, 0, 1, 1, 1, 1, 1] },
  { id: 'rc', ten: 'Ga Rạch Chiếc', ngan: 'Rạch Chiếc', x: 4236.8, z: -664.4, u: [.4971, -.8677], ke: 'canh', F: 12, mai: 13.4, thu: 0, C: [-10.2, -4.7, 6.9, 11], nen: [[-11.9, .5], [6.3, 11.9]], cau: -42, ngoai: [1], kin: [1, 0, 1, 1, 0, 0, 1, 1, 1], kinB: [1, 0, 1, 0, 0, 1, 1, 1, 1] },
  { id: 'pl', ten: 'Ga Phước Long', ngan: 'Phước Long', x: 4558.5, z: -2094.7, u: [.2572, -.9664], ke: 'canh', F: 12, mai: 13.4, thu: 0, C: [-8.4, -4.7, 4.7, 10.2], nen: [[-8.9, 11.9]], cau: -44, ngoai: [1], kin: [1, 0, 1, 1, 0, 0, 1, 1, 1], kinB: [1, 0, 1, 0, 0, 1, 1, 1, 1] },
  { id: 'bth', ten: 'Ga Bình Thái', ngan: 'Bình Thái', x: 5184.5, z: -3337.7, u: [.4876, -.8731], ke: 'canh', F: 12, mai: 13.4, thu: 0, C: [-8.4, -4.7, 4.7, 10.2], nen: [[-8.9, 11.9]], cau: -46.7, ngoai: [1], kin: [1, 0, 0, 1, 0, 1, 1, 0, 1], kinB: [1, 1, 0, 0, 1, 0, 1, 1, 1] },
  { id: 'tdc', ten: 'Ga Thủ Đức', ngan: 'Thủ Đức', x: 6032.3, z: -4858.3, u: [.4873, -.8732], ke: 'canh', F: 12, mai: 13.4, thu: 0, C: [-9.3, -4.7, 4.7, 10.2], nen: [[-9.9, 11.9]], cau: -41.9, ngoai: [1], kin: [1, 0, 1, 1, 0, 0, 1, 1, 1], kinB: [1, 0, 1, 0, 0, 1, 1, 1, 1] },
  { id: 'cnc', ten: 'Ga Khu Công nghệ cao', ngan: 'Khu Công nghệ cao', x: 7914.6, z: -6251.2, u: [.8620, -.5069], ke: 'canh', F: 12, mai: 13.4, thu: 0, C: [-10.2, -4.7, 4.7, 10.2], nen: [[-10.9, 11.9]], cau: -36, ngoai: [1], kin: [1, 0, 1, 0, 0, 1, 1, 0, 1], kinB: [1, 0, 1, 1, 0, 1, 0, 1, 1] },
  { id: 'dq', ten: 'Ga Đại học Quốc gia', ngan: 'Đại học Quốc gia', x: 9266.5, z: -7059.2, u: [.8575, -.5146], ke: 'canh', F: 12, mai: 13.4, thu: 0, C: [-8.4, -4.7, 4.7, 10.2], nen: [[-8.9, 11.9]], cau: -29.7, ngoai: [-1, 1], kin: [1, 0, 1, 1, 0, 0, 1, 1, 1], kinB: [1, 0, 1, 0, 0, 1, 1, 1, 1] },
  { id: 'st', ten: 'Ga Bến xe Suối Tiên', ngan: 'Bến xe Suối Tiên', x: 10672, z: -8521.5, u: [.5851, -.8110], ke: 'giua', F: 11, mai: 12.1, thu: 0, C: [-9.4, -4.4, 4.4, 9.4], nen: [[-10.9, 10.9]], cau: 0, ngoai: [-1, 1], kin: [0, 1, 1, 0, 0, 1, 1, 1, 1], kinB: [0, 1, 0, 0, 1, 1, 1, 1, 1] },
];
for (const g of TR) { const l = Math.hypot(...g.u); g.u = g.u.map(v => v / l); const [a, b] = g.u; g.Q = (s, t) => [g.x + a * s - b * t, g.z + b * s + a * t]; g.V = (s, t, y) => { const q = g.Q(s, t); return new THREE.Vector3(q[0], y, q[1]); }; g.nguoc = (x, z) => { x -= g.x; z -= g.z; return [x * a + z * b, -x * b + z * a]; }; g.mep = s => g.F - (g.thu ? g.thu * kep((Math.abs(s) - 43.75) / 22.75, 0, 1) : 0); }
let W = null, RT = null; // tuyen ray: RT[k] = duong ray k (0 ve Suoi Tien, 1 ve Ben Thanh) nhu metroPath. Tau chay nguoc chieu ve cua ray; chon theo chieu vi buildMetro xep lai W.metro
function napRay(K) { if (RT) return; W = K.W; const L = l => l.reduce((s, p, i) => i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0); RT = W.metro.slice().sort((p, q) => L(q) - L(p)).slice(0, 2).sort((p, q) => (p[0][0] < p.at(-1)[0]) - (q[0][0] < q.at(-1)[0]));
  for (const g of TR) { g.ray = RT.map((l, k) => { const o = l.map(p => g.nguoc(p[0], p[1])).filter(p => Math.abs(p[0]) < 420 && Math.abs(p[1]) < 260).sort((p, q) => p[0] - q[0]), d = k ? -1 : 1; return s => { for (let i = 1; i < o.length; i++) if (o[i][0] >= s) { const t = (s - o[i - 1][0]) / (o[i][0] - o[i - 1][0] || 1); return lerp(o[i - 1][1], o[i][1], kep(t, 0, 1)); } return g.ke === 'giua' ? 6.5 * d : 2.2 * d; }; }); // k 0: +t, k 1: -t
    const d = g.ke === 'giua' ? -1 : 1; g.kn = s => g.ray[0](s) + KE * d; g.kb = s => g.ray[1](s) - KE * d; } } // mep ke phia nam (ray 0), phia bac (ray 1)
const chuoi = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), khungS = (S, f, h = 1) => S.map(s => { const e = .5, k = (f(s + e) - f(s - e)) / (2 * e), l = Math.hypot(1, k); return [s, f(s), -k / l * h, h / l, s * h, 0]; }); // khung doc s bam ham t(s); h = -1 thi di nguoc de lat mat
const dao = f => f.slice().reverse();
// o san bo lo thang: tra [s0, s1, t0, t1]
const chiaO = (s0, s1, t0, t1, lo) => { const S = [...new Set([s0, s1, ...lo.flatMap(l => [l[0], l[1]])])].filter(s => s >= s0 && s <= s1).sort((a, b) => a - b), o = []; for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], m = (a + b) / 2, L = lo.filter(l => m > l[0] && m < l[1]).sort((p, q) => p[2] - q[2]); let t = t0; for (const l of L) { if (l[2] > t + .01) o.push([a, b, t, l[2]]); t = Math.max(t, l[3]); } if (t < t1 - .01) o.push([a, b, t, t1]); } return o; };
const maiY = (g, t) => { const a = Math.abs(t), e = g.mai; return g.ke === 'giua' ? 20.4 - 3.15 * (a / e) ** 2.1 : 20.15 - 2.95 * (kep(a - 1.25, 0, 99) / (e - 1.25)) ** 1.8; };

// ---- ban mau: khung (cot, vom ong) va nhip (lam, vach, den) cho nua t > 0, dung mot lan roi chep
const MAU = {};
function mauGa(g) {
  if (MAU[g.id]) return MAU[g.id]; const F = g.F, o = MAU[g.id] = {}; let b = new Bo();
  { // khung tai truc cot
    b.m(V.bt).h(-.26, .26, 7.1, 13.0, F - 1.0, F - .45, 3); b.m(V.btT).h(-.32, .32, 12.2, 13.35, g.ke === 'giua' ? 9.3 : 5.1, F - .3, 1); b.m(V.vach).h(-.5, .5, SANH, 9.62, 3.95, 4.95, 3); // cot manh ngoai, dam do san ke, cot sanh op tam
    b.m(V.ong); const Y = t => maiY(g, t) - .52; const cung = []; for (let i = 0; i <= 9; i++) { const t = lerp(g.mai - .75, 0, i / 9); cung.push([0, Y(t) - (i === 9 ? .02 : 0), t]); }
    for (const s of [-.55, .55]) { b.ong(cung.map(p => [s, p[1], p[2]]), .15, 7); b.ong([[s, SAN - .05, F - .75], [s, Y(g.mai - 1.2), g.mai - 1.2]], .135, 6); b.ong([[s, SAN + .25, F - .82], [s, Y(F - 3.4) - .1, F - 3.4]], .1, 5); b.h(s - .2, s + .2, SAN - .02, SAN + .1, F - 1, F - .55, 2); }
    for (const i of [1, 3, 5, 7, 8.6]) { const t = lerp(g.mai - .75, 0, i / 9), y = Y(t); b.ong([[-.55, y, t], [.55, y, t]], .07, 5); } for (const t of [g.mai - 1.6, F - 2.6, F * .55, F * .3, 1.7]) b.th([-.55, Y(t), t], [-.55, Y(t) + .42, t], .09).th([.55, Y(t), t], [.55, Y(t) + .42, t], .09);
    o.khung = b.goi(); }
  o.nhip = (kin, lo) => { b = new Bo(); const H = NH / 2, co = lo == null ? [[-H, H]] : [[-H, lo - 1.75], [lo + 1.75, H]].filter(q => q[1] - q[0] > .06); // lo: tam cua noi cau di bo
    // dam mep san sanh, mep nghieng, goi do
    b.m(V.bt).quet([[-H, 0, 0, 1, -H], [H, 0, 0, 1, H]], [[F - .75, 4.92], [F - .12, 5.12], [F, 5.4], [F, SANH]]); for (const [p, q] of co) b.h(p, q, SANH, 7.1, F - .3, F, 2 + (p > -H ? 0 : 32) + (q < H ? 0 : 16)); if (lo != null) b.m(V.latS).h(lo - 1.75, lo + 1.75, SANH - .2, SANH, F - .32, F + .02, 2 + 48); b.m(V.btT).quet([[-H, 0, 0, 1, -H], [H, 0, 0, 1, H]], [[F - 1.05, 5.55], [F - 1.05, 4.92], [F - .75, 4.92]]);
    for (const s of [-4.7, -1.57, 1.57, 4.7]) b.m(V.btT).h(s - .28, s + .28, 4.72, 5.55, F - 2.3, F - .5, 1);
    if (kin) { // vách tấm kim loại gân đứng, từng cụm 2-6 ô kính phẳng, nẹp mảnh xám đậm
      const w = NH / 12, K = kin > 1 ? [[3, 9]] : [[1, 3], [6, 10]], y0 = 7.62, y1 = 9.28; let a = 0; b.m(V.song);
      for (const [p, q] of [...K, [12, 12]]) { if (p > a) b.h(a * w - H, p * w - H, 7.1, 9.75, F - .22, F - .12, 3 + (a ? 0 : 32) + (p < 12 ? 0 : 16)); if (q > p) b.h(p * w - H, q * w - H, 7.1, y0, F - .22, F - .12, 2 + 48).h(p * w - H, q * w - H, y1, 9.75, F - .22, F - .12, 1 + 48); a = q; }
      for (const [p, q] of K) {
        const s0 = p * w - H, s1 = q * w - H; b.m(V.kinhS).q2([s0, y0, F - .16], [s1, y0, F - .16], [s1, y1, F - .16], [s0, y1, F - .16]); b.m(V.khungS);
        for (let i = p; i <= q; i++) b.h(i * w - H - .022, i * w - H + .022, y0, y1, F - .2, F - .09, 3); for (const y of [y0, y1]) b.h(s0, s1, y - .022, y + .022, F - .2, F - .09, 48);
      }
    } else { b.m(V.xam); for (const [p, q] of co) { for (const y of [7.55, 7.95, 8.3]) b.h(p, q, y - .025, y + .025, F - .19, F - .13); const n = Math.max(1, Math.round((q - p) / 2)); for (let i = 0; i < n; i++) { const s = lerp(p, q, (i + .5) / n); b.h(s - .03, s + .03, 7.1, 8.3, F - .19, F - .13, 3); } } }
    // hai day lam ngang hinh mui ten, thanh do phia sau
    const lam = (y0, y1, n, t0, bung, nga) => { const T = y => { const f = (y - y0) / (y1 - y0); return t0 + nga * f + bung * (1 - Math.abs(2 * f - 1)); }; for (let i = 0; i < n; i++) { const y = lerp(y0, y1, (i + .3) / n), h = (y1 - y0) / n * .62, a = T(y), c = T(Math.min(y1, y + h)); b.m(V.lam).q([-H, y, a], [H, y, a], [H, y + h, c], [-H, y + h, c]); b.m(V.lamT).q([H, y, a - .05], [-H, y, a - .05], [-H, y + h, c - .05], [H, y + h, c - .05]); b.q([-H, y, a - .05], [H, y, a - .05], [H, y, a], [-H, y, a]); b.m(V.lam).q([-H, y + h, c - .05], [-H, y + h, c], [H, y + h, c], [H, y + h, c - .05]); }
      const m = (y0 + y1) / 2; for (let i = 0; i < 5; i++) { const s = -H + (i + .5) * NH / 5; b.m(V.xam).th([s, y0, T(y0) - .12], [s, m, T(m) - .12], .07, .1).th([s, m, T(m) - .12], [s, y1, T(y1) - .12], .07, .1); } };
    lam(9.72, 13.3, 11, F - .1, .72, .1); lam(15.55, 17.1, 6, F + .05, .5, g.mai - F - .75);
    b.m(V.btT).h(-H, H, 9.62, 13.42, F - .5, F - .42, 1 + 2 + 48); b.m(V.bt).h(-H, H, 13.25, SAN - .02, F - .5, F - .05, 1 + 8 + 48); // tuong bit sau lam, mep san ke
    b.m(V.xam); for (const y of [SAN + .12, SAN + .75, SAN + 1.15]) b.h(-H, H, y - .025, y + .025, F - .33, F - .27, 48); for (let i = 0; i < 42; i++) { const s = -H + (i + .5) * NH / 42; b.q2([s - .012, SAN + .12, F - .3], [s + .012, SAN + .12, F - .3], [s + .012, SAN + 1.15, F - .3], [s - .012, SAN + 1.15, F - .3]); } for (let i = 0; i < 5; i++) { const s = -H + (i + .5) * NH / 5; b.h(s - .03, s + .03, SAN, SAN + 1.15, F - .34, F - .26, 3); }
    // xa go duoi mai, mang den huynh quang
    b.m(V.xagoD); for (const t of [g.mai - .5, g.mai - 2.3, F * .68, F * .46, F * .26]) { const y = maiY(g, t) - .12; b.h(-H, H, y - .2, y, t - .05, t + .05, 1 + 48); }
    for (const t of g.ke === 'giua' ? [2.3, 4.3] : [F * .5, F * .8]) { const y = maiY(g, t) - .85; for (const s of [-4.7, -1.57, 1.57, 4.7]) { b.m(V.dl).h(s - 1.2, s + 1.2, y - .06, y, t - .06, t + .06, 1); b.m(V.xam).h(s - 1.3, s + 1.3, y, y + .07, t - .09, t + .09, 2); b.th([s, y + .07, t], [s, maiY(g, t) - .14, t], .025); } }
    return b.goi(); };
  o.kin = o.nhip(1); o.kin2 = o.nhip(2); o.ho = o.nhip(0); o.cua = {}; return o;
}
const mauCua = (g, m, x) => m.cua[x.toFixed(1)] ??= m.nhip(0, x);
// các nhịp mặt đứng hai bên: s tâm nhịp, ben, loai 0 hở / 1, 2 kín / 3 có cửa ra cầu đi bộ, x tâm cửa trong nhịp
const dsNhip = g => { const o = []; for (let i = 0; i < 11; i++) { const dau = i === 0 || i === 10, s = dau ? (i ? 61.375 : -61.375) : (i - 5) * NH; for (const ben of [1, -1]) { const cv = CAU[g.id]?.map(q => q.P[0]).find(q => sg(q[1]) === ben && Math.abs(q[0] - s) < NH / 2), kin = dau ? i > 0 : (ben > 0 ? g.kin : g.kinB)[i - 1]; o.push({ s, ben, loai: cv ? 3 : kin ? 1 + i % 2 : 0, x: cv ? (cv[0] - s) * ben : 0, ss: dau ? .82 : 1 }); } } return o; };
// cua chan ke 2,5 m: tam den duoi, kinh tren, tru inox, hop may; +t la phia san ke
let CUA = null, CUAT = null, CUAK = null, CANH = null, CANHK = null, TAV = null, SUON = null, BUI = null;
const CUATAU = Array.from({ length: 12 }, (_, i) => .05 + 5.1 * (i - 5)), RCUA = .95; // tam 12 cua cua doan tau dung o ga (khop CUA, TOA, TAM trong tau.js), nua be rong o cua
const KIN = [[-65, CUATAU[0] - RCUA], ...CUATAU.slice(1).map((s, i) => [CUATAU[i] + RCUA, s - RCUA]), [CUATAU[11] + RCUA, 65]]; // cac doan vach kin giua hai o cua
function mauChung() {
  if (CUA) return; let b = new Bo(); const Y = SAN; b.m(V.inox).h(-1.29, -1.2, Y, Y + 1.52, -.09, .09, 2); b.h(-.03, .03, Y + .1, Y + 1.42, -.05, .05, 3); b.m(V.den).h(-1.2, 1.21, Y + .08, Y + .74, -.045, .045, 3 + 48); b.m(V.inox).h(-1.2, 1.21, Y + 1.4, Y + 1.5, -.1, .1, 48).h(-1.2, 1.21, Y + .74, Y + .79, -.05, .05, 48); b.m(V.vang).h(-.5, .5, Y + .62, Y + .66, .046, .052, 48 + 8); CUA = b.goi();
  b = new Bo(); b.m(V.inox).h(-.05, .05, Y, Y + 1.52, -.09, .09, 2); CUAT = b.goi();
  b = new Bo(); b.h(-1.2, 1.21, Y + .79, Y + 1.4, -.01, .01, 3 + 48 + 8); CUAK = b.goi();
  b = new Bo(); b.m(V.inox).h(-.475, .475, Y + 1.41, Y + 1.49, -.045, .045).h(-.475, .475, Y + .74, Y + .79, -.035, .035).h(-.475, .475, Y + .02, Y + .1, -.04, .04); for (const e of [-.455, .455]) b.h(e - .02, e + .02, Y + .1, Y + 1.41, -.035, .035, 3); b.m(V.den).h(-.435, .435, Y + .1, Y + .74, -.028, .028, 3 + 48); CANH = b.goi(); // canh cua truot, dai .95
  b = new Bo(); b.h(-.435, .435, Y + .79, Y + 1.41, -.01, .01, 3 + 48 + 8); CANHK = b.goi();
  b = new Bo(); b.m(V.tav).h(-.13, .13, 12.34, 12.61, -1.15, 1.15, 2); TAV = b.goi();
  { // sườn thép cong của cầu đi bộ: chân trên thành bồn cây, uốn qua đầu người
    const N = [[2.15, .4], [2.17, 1.15], [2.14, 1.8], [2.02, 2.3], [1.74, 2.66], [1.25, 2.87], [.65, 2.98]]; b = new Bo(); b.m(V.khung).ong([...N, [0, 3.015], ...N.slice().reverse().map(q => [-q[0], q[1]])].map(q => [0, q[1], q[0]]), .062, 5); SUON = b.goi();
  }
  { // bụi cây dài 2 m trong máng: thân bụi gồ ghề và lá chìa ra ngoài
    b = new Bo(); const r = i => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }, G = [[.17, .1], [.2, .34], [.05, .5], [-.12, .45], [-.19, .1]], n = 5;
    const p = (i, j) => { const k = i % n, e = j && j < 4 ? 1 : .2; return [-1 + 2 * i / n, G[j][1] + (r(k * 7 + j) - .5) * .16 * e, G[j][0] + (r(k * 5 + j + 40) - .5) * .09 * e]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) b.m([V.la, V.la3, V.la2, V.la][(i + j) % 4]).q(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1));
    for (let i = 0; i < 22; i++) { const j = i % 4, s = -.95 + 1.9 * r(i + 90), k = r(i + 130), A = G[j], B = G[j + 1], t = lerp(A[0], B[0], k), y = lerp(A[1], B[1], k), l = .1 + .12 * r(i + 170), nt = j < 2 ? 1 : -1, d = nt * .05, x = (r(i + 210) - .5) * .14; b.m(i % 3 ? V.la2 : V.la).q([s - d, y - .04, t], [s + d, y - .04, t], [s + x + d * .3, y + l, t + nt * l * .6], [s + x - d * .3, y + l, t + nt * l * .6]); }
    BUI = b.goi();
  }
}

// 24 canh cua truot moi ke: veCua(c0, c1) dat lai theo do mo cua cua tau dang dung o ray 0, ray 1 (tau.js goi moi khung hinh)
function canhCua(g) {
  const h = g.ke === 'giua' ? -1 : 1, D = [[s => g.kn(s) + h * .28, h], [s => g.kb(s) - h * .28, -h]].map(([f, p]) => CUATAU.map(s => [s, f(s), f(s + .5) - f(s - .5), p])), L = [new THREE.InstancedMesh(new Bo().them(CANH).luoi(), THAN, 48), new THREE.InstancedMesh(new Bo().them(CANHK).luoi(1), KINH, 48)], M = new THREE.Matrix4(), cu = [-1, -1];
  L[0].castShadow = L[0].receiveShadow = true; L[1].renderOrder = 2; g.veCua = (...C) => C.forEach((c, r) => { if (c === cu[r]) return; cu[r] = c; D[r].forEach(([s, t, d, p], i) => { for (const e of [0, 1]) { const x = (e ? 1 : -1) * (.475 + c * .93); M.makeRotationY(-Math.atan(d)).setPosition(s + x, 0, t + x * d + p * .1 * Math.min(1, c * 8)); for (const m of L) m.setMatrixAt(r * 24 + i * 2 + e, M); } }); for (const m of L) m.instanceMatrix.needsUpdate = true; }); g.veCua(0, 0); return L;
}

// ---- thang, lan can, cau di bo (dung chung). R gom: b than, k kinh, g bang chu, di mat di bo, va va cham; deu theo truc (s, t)
class Ra { constructor() { this.b = new Bo(); this.k = new Bo(); this.g = new Bg(); this.di = []; this.dh = []; this.va = []; this.cot = []; this.xe = []; } } // dh: mat di bo hinh da giac [[[s, t]...], y]; xe: xe may gui [s, t, huong s, huong t, y]
// lan can thep theo chuoi diem chan [s, y, t]; va = 1 thi co va cham
function rao(R, p, o = {}) {
  const { b } = R, h = o.h || 1.1, m = o.m || V.xam, buoc = o.b || .16; b.m(m);
  for (let i = 1; i < p.length; i++) { const A = p[i - 1], B = p[i], L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.round(L / 1.6)), N = Math.max(1, Math.round(L / buoc)), at = (k, y) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k) + y, lerp(A[2], B[2], k)]; b.th(at(0, h), at(1, h), .06, .05).th(at(0, .1), at(1, .1), .035, .035); if (o.giua !== 0) b.th(at(0, h - .16), at(1, h - .16), .03, .03);
    for (let j = i > 1 ? 1 : 0; j <= n; j++) { const q = at(j / n, 0); b.h(q[0] - .025, q[0] + .025, q[1], q[1] + h, q[2] - .025, q[2] + .025, 3); }
    if (o.song !== 0) { const ux = (B[0] - A[0]) / L * .011, uz = (B[2] - A[2]) / L * .011; for (let j = 0; j < N; j++) { const q = at((j + .5) / N, .1), y = q[1] + h - .24; b.q2([q[0] - ux, q[1], q[2] - uz], [q[0] + ux, q[1], q[2] + uz], [q[0] + ux, y, q[2] + uz], [q[0] - ux, y, q[2] - uz]); } }
    if (o.va !== 0) { const k = Math.max(1, Math.ceil(Math.abs(B[1] - A[1]) / 1.2)); for (let j = 0; j < k; j++) { const a = at(j / k, 0), c = at((j + 1) / k, 0); R.va.push([a[0], a[2], c[0], c[2], Math.min(a[1], c[1]) - (o.xuong || .3), Math.max(a[1], c[1]) + h]); } } }
}
// thang bo tu chan a [s, t] cao y0 len dinh c cao y1; dot: so dot; chan: cao nen de xay kin duoi gam (null thi ho)
function thang(R, a, c, y0, y1, w, o = {}) {
  const { b } = R, L = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, W2 = w / 2, dot = o.dot || 2, lc = o.lc || 1.4, n = Math.ceil((y1 - y0) / .168), r = (y1 - y0) / n, tr = (L - (dot - 1) * lc) / n, P = (x, t) => [a[0] + ux * x - uz * t, a[1] + uz * x + ux * t]; let x = 0, y = y0; const S = [], tay = [[0, y0]]; b.dat(a[0], a[1], ux, uz);
  for (let d = 0; d < dot; d++) { const m = Math.floor(n * (d + 1) / dot) - Math.floor(n * d / dot), x0 = x, z0 = y; b.m(o.m || V.bacD); for (let i = 0; i < m; i++) { b.q([x, y, W2], [x, y + r, W2], [x, y + r, -W2], [x, y, -W2]); y += r; b.q([x, y, -W2], [x, y, W2], [x + tr, y, W2], [x + tr, y, -W2]); x += tr; }
    for (const k of [-1, 1]) b.m(o.hong || V.btT).th([x0 - .05, z0 - .06, k * (W2 + .06)], [x, y - .06, k * (W2 + .06)], .12, .46, 1); b.m(V.btT).q([x0, z0 - .27, -W2], [x, y - .27, -W2], [x, y - .27, W2], [x0, z0 - .27, W2]); S.push([x0, z0, x, y]); tay.push([x, y]);
    if (d < dot - 1) { b.m(o.m || V.bacD).h(x, x + lc, y - .27, y, -W2 - .095, W2 + .095); S.push([x, y, x + lc, y]); x += lc; tay.push([x, y]); } }
  if (o.chan != null) { const g = o.chan, f = S[0], hs = (f[3] - f[1]) / (f[2] - f[0]), xe = Math.min(f[2], f[0] + (2.15 + .27) / hs), ye = f[1] + (xe - f[0]) * hs - .3; b.m(V.bt); for (const k of [-1, 1]) { const t = k * (W2 + .03), A = [[f[0], g, t], [xe, g, t], [xe, ye, t], [f[0], Math.max(g, f[1] - .1), t]]; k > 0 ? b.q(...A) : b.q(A[1], A[0], A[3], A[2]); } b.q([xe, g, -W2], [xe, ye, -W2], [xe, ye, W2], [xe, g, W2]); const p = P(xe, -W2), q = P(xe, W2); R.va.push([p[0], p[1], q[0], q[1], g - .5, ye + .1]); o.xe = xe; o.ye = ye; }
  b.dat(); for (const [p, q, e, f] of S) { const A = P(p, 0), B = P(e, 0); R.di.push([A[0], A[1], B[0], B[1], W2 + .05, q, f]); } for (const [p, q, h] of [[-.35, .02, y0], [x - .02, x + .35, y1]]) R.di.push([...P(p, 0), ...P(q, 0), W2 + .05, h, h]);
  if (o.rao !== 0) for (const k of [-1, 1]) if (!(o.bo & (k > 0 ? 2 : 1))) rao(R, tay.map(([e, f]) => { const q = P(e, k * (W2 + .06)); return [q[0], f + .14, q[1]]; }), { xuong: o.chan != null ? 3 : .45, m: o.mr || V.xamD, h: .95 });
  for (let i = 1; i < (o.tayGiua ? tay.length : 0); i++) { const [e, f] = tay[i - 1], [g, h] = tay[i]; const A = P(e, 0), B = P(g, 0); b.m(V.inox).th([A[0], f + .9, A[1]], [B[0], h + .9, B[1]], .05, .05); for (let j = 0; j <= 3; j++) { const q = [lerp(A[0], B[0], j / 3), lerp(f, h, j / 3), lerp(A[1], B[1], j / 3)]; b.h(q[0] - .025, q[0] + .025, q[1], q[1] + .9, q[2] - .025, q[2] + .025, 3); } }
  return { S, P, tay, x, W2 };
}
// thang cuon: long inox, bac ran, tay vin den, thanh kinh
function cuon(R, a, c, y0, y1) {
  const { b, k } = R, L = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, P = (x, t) => [a[0] + ux * x - uz * t, a[1] + uz * x + ux * t], X0 = 1.3, X1 = L - 1.5, n = Math.round((y1 - y0) / .2), r = (y1 - y0) / n, tr = (X1 - X0) / n; b.dat(a[0], a[1], ux, uz); k.dat(a[0], a[1], ux, uz);
  b.m(V.xamD).h(0, X0, y0 + .01, y0 + .035, -.52, .52, 2).h(X1, L, y1 + .01, y1 + .035, -.52, .52, 2); b.m(V.den); for (let i = 0; i < n; i++) { const x = X0 + i * tr, y = y0 + i * r; b.q([x, y, .5], [x, y + r, .5], [x, y + r, -.5], [x, y, -.5]).q([x, y + r, -.5], [x, y + r, .5], [x + tr, y + r, .5], [x + tr, y + r, -.5]); }
  const D = [[.1, y0], [X0, y0], [X1, y1], [L - .1, y1]]; for (const s of [-1, 1]) { const t = s * .62; b.m(V.inox); for (let i = 1; i < 4; i++) b.th([D[i - 1][0], D[i - 1][1] + .08, t], [D[i][0], D[i][1] + .08, t], .22, .3, i !== 2); b.th([X0, y0 - .42, t], [X1, y1 - .42, t], .16, .8); b.m(V.den).ong([[.1, y0 + .5, t], [.02, y0 + .8, t], [.25, y0 + .97, t], [X0, y0 + .98, t], [X1, y1 + .98, t], [L - .25, y1 + .97, t], [L - .02, y1 + .8, t], [L - .1, y1 + .5, t]], .035, 5); for (let i = 1; i < 4; i++) k.q([D[i - 1][0], D[i - 1][1] + .2, t], [D[i][0], D[i][1] + .2, t], [D[i][0], D[i][1] + .95, t], [D[i - 1][0], D[i - 1][1] + .95, t]);
    for (let i = 0; i < 6; i++) { const f = i / 6, g = (i + 1) / 6, A = P(lerp(0, L, f), t), B = P(lerp(0, L, g), t), y = x => y0 + (y1 - y0) * kep((x - X0) / (X1 - X0), 0, 1), h0 = y(f * L), h1 = y(g * L); R.va.push([A[0], A[1], B[0], B[1], h0 - 1.1, h1 + 1]); } }
  b.m(V.lamT).q([X0, y0 - .8, -.7], [X1, y1 - .8, -.7], [X1, y1 - .8, .7], [X0, y0 - .8, .7]).q([X1, y1 - .8, -.7], [L, y1 - .3, -.7], [L, y1 - .3, .7], [X1, y1 - .8, .7]); b.dat(); k.dat();
  const p = [P(-.35, 0), P(X0, 0), P(X1, 0), P(L + .35, 0)], y = [y0 + .03, y0 + .03, y1 + .03, y1 + .03]; for (let i = 1; i < 4; i++) R.di.push([...p[i - 1], ...p[i], .52, y[i - 1], y[i]]);
}
// thang may kinh khung xam: s0 s1 t0 t1, y0 y1
function thangMay(R, s0, s1, t0, t1, y0, y1) { const { b, k } = R; b.m(V.xam); for (const s of [s0, s1]) for (const t of [t0, t1]) b.h(s - .09, s + .09, y0, y1, t - .09, t + .09, 3); for (let y = y0 + .15; y < y1; y += 2.35) { for (const t of [t0, t1]) b.h(s0, s1, y - .06, y + .06, t - .05, t + .05, 48); for (const s of [s0, s1]) b.h(s - .05, s + .05, y - .06, y + .06, t0, t1, 12); } b.h(s0 - .15, s1 + .15, y1 - .1, y1 + .18, t0 - .15, t1 + .15); k.h(s0, s1, y0, y1 - .1, t0, t1, 3); for (const [a, c, d, e] of [[s0, t0, s1, t0], [s1, t0, s1, t1], [s1, t1, s0, t1], [s0, t1, s0, t0]]) R.va.push([a, c, d, e, y0 - .2, y1]); }
// chuoi khung cho duong gap khuc: phap tuyen mitre
function khungP(p, y) { const o = []; let L = 0; for (let i = 0; i < p.length; i++) { const f = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }; const u = i ? f(p[i - 1], p[i]) : f(p[0], p[1]), w = i < p.length - 1 ? f(p[i], p[i + 1]) : u; let x = -(u[1] + w[1]), z = u[0] + w[0]; const q = Math.hypot(x, z) || 1; x /= q; z /= q; const c = Math.max(.5, -u[1] * x + u[0] * z); if (i) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); o.push([p[i][0], p[i][1], x / c, z / c, L, typeof y === 'function' ? y(i, L) : y ?? p[i][2] ?? 0]); } return o; }
const VOM = (w, y, n = 8, cao = .62) => Array.from({ length: n + 1 }, (_, i) => { const t = 1 - 2 * i / n; return [t * w, y + cao * (1 - t * t)]; }), bu = (p, d) => p.map(q => [q[0], q[1] - d]).reverse();
function vom(R, fr, w, y, m = V.vomC) { const { b } = R, P = VOM(w, y), Q = bu(P, .05); b.m(m).quet(fr, P, 1); b.m(V.vomD).quet(fr, Q, 1); b.m(m).quet(fr, [[w + .06, y - .12], [w + .06, y + .05], [w - .05, y + .05], [w - .05, y - .12], [w + .06, y - .12]]).quet(fr, [[-w + .05, y - .12], [-w + .05, y + .05], [-w - .06, y + .05], [-w - .06, y - .12], [-w + .05, y - .12]]); } // mai vom ton, hai mang nuoc mep
// mái vòm cho cầu gấp khúc: từng đoạn riêng, vân tôn đo đúng dọc đoạn
function vomP(R, fr, w, y) { for (let i = 1; i < fr.length; i++) { const A = fr[i - 1].slice(), C = fr[i].slice(), l = Math.hypot(C[0] - A[0], C[1] - A[1]), x = (C[0] - A[0]) / l, z = (C[1] - A[1]) / l; for (const f of [A, C]) f[6] = f[2] * x + f[3] * z; vom(R, [A, C], w, y); } }
// tru tron dau nam
function truTron(R, s, t, y1, r = .5, dx = 1.35, y0 = -3) { const { b } = R, n = 12, rg = [[y0, r, r], [y1 - 1.1, r, r], [y1 - .45, r * 1.35, r * 1.35], [y1, dx, dx * .8]]; const f = b.n; for (const [y, a, c] of rg) for (let i = 0; i <= n; i++) { const q = i / n * TAU; b.v(s + Math.cos(q) * a, y, t + Math.sin(q) * c, Math.cos(q), y > y1 - 1 ? -.45 : 0, Math.sin(q), q * r, y); } for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const a = f + j * (n + 1) + i; b.I.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); } R.cot.push([s, t, r + .1, y1 - 1]); }
// ---- cầu đi bộ: dầm hộp hông bo tròn, bồn cây hai mép, sườn thép cong đỡ mái vòm (ảnh cầu ga Thảo Điền; chín cầu của tuyến cùng một mẫu)
const RAO = 1.67, NTH = 1.21; // từ tim tới lan can: cầu chính, thang
const HONG = [[0, -1.16], [1.1, -1.16], [1.6, -1.06], [1.95, -.85], [2.16, -.55], [2.22, -.25], [2.22, -.05]]; // nửa dầm, y tính từ mặt cầu
const BON = [[2.22, -.05], [2.22, .42], [2.08, .42], [2.08, .1], [1.74, .1], [1.74, .16], [1.6, .16], [1.6, -.05]]; // thành ngoài, máng đất, gờ trong
// bịt một đầu khối quét: f khung [x, z, nx, nz], pr đa giác (t, y), c = 1 nhìn theo chiều đi, -1 nhìn ngược lại
function bit(b, f, pr, c, y0 = 0) {
  const tr = THREE.ShapeUtils.triangulateShape(pr.map(q => new THREE.Vector2(q[0], q[1])), []), i = b.n, l = Math.hypot(f[2], f[3]), ux = f[3] / l * c, uz = -f[2] / l * c;
  for (const q of pr) b.v(f[0] + f[2] * q[0], y0 + q[1], f[1] + f[3] * q[0], ux, 0, uz, q[0], q[1]);
  for (const [x, y, z] of tr) {
    const A = pr[x], B = pr[y], C = pr[z], w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    (w > 0) === (c > 0) ? b.I.push(i + x, i + z, i + y) : b.I.push(i + x, i + y, i + z);
  }
}
// mặt sàn nằm ngang theo đa giác [[s, t]...]; day khác null thì dựng luôn thành bao xuống tới y = day
function sanDa(b, p, y, day = null) {
  const tr = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q[0], q[1])), []), i = b.n;
  let S = 0; for (const q of p) b.v(q[0], y, q[1], 0, 1, 0, q[0], q[1]);
  for (const [x, z, w] of tr) { const A = p[x], B = p[z], C = p[w], k = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); S += k; k > 0 ? b.I.push(i + x, i + w, i + z) : b.I.push(i + x, i + z, i + w); }
  if (day != null) p.forEach((A, j) => { const B = p[(j + 1) % p.length], [c, d] = S > 0 ? [B, A] : [A, B]; b.q([c[0], day, c[1]], [d[0], day, d[1]], [d[0], y, d[1]], [c[0], y, c[1]]); });
}
// nút giao quanh N: mỗi nhánh { x, z, w } hướng ra khỏi N. Ghi vào nhánh dt, dp (mép trái, phải bắt đầu cách N bao xa), d (chỗ hết phần chung)
function nutCau(N, nh) {
  const v = nh.slice().sort((p, q) => Math.atan2(p.z, p.x) - Math.atan2(q.z, q.x)), n = v.length, goc = [], da = [];
  const mep = (a, k, d) => [N[0] - a.z * a.w * k + a.x * d, N[1] + a.x * a.w * k + a.z * d];
  v.forEach((a, i) => {
    const e = v[(i + 1) % n], co = a.x * e.x + a.z * e.z, si = a.x * e.z - a.z * e.x, thang = Math.abs(si) < .01;
    if (Math.abs(si) > .5 || Math.abs(a.w - e.w) < .05) { a.dt = thang ? 0 : (e.w + a.w * co) / si; e.dp = thang ? 0 : (a.w + e.w * co) / si; goc.push([mep(a, 1, a.dt)]); }
    else { a.dt = e.dp = .12; goc.push([mep(a, 1, .12), mep(e, -1, .12)]); } // gần thẳng hàng mà rộng hẹp khác nhau: bậc ngang nối hai mép
    a.ke = e;
  });
  v.forEach((a, i) => { a.d = Math.max(a.dt, a.dp, .02); da.push(mep(a, -1, a.d), mep(a, 1, a.d), ...goc[i]); });
  return { goc, mep, da: da.filter((q, i) => { const p = da[(i + da.length - 1) % da.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .01; }) };
}
// cột lõi tròn loe dần thành xà mũ chữ nhật; rg: [y, nửa ngang, nửa dọc, độ vuông]. Dựng trong hệ trục của b.dat: s dọc tuyến, t ngang
function loe(b, rg, lech = () => 0, n = 20) {
  const f = b.n;
  rg.forEach(([y, a, d, e], j) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n * TAU, C = Math.cos(t), S = Math.sin(t), k = (Math.abs(C) ** e + Math.abs(S) ** e) ** (-1 / e), nx = sg(C) * Math.abs(C) ** (e - 1), nz = sg(S) * Math.abs(S) ** (e - 1), l = Math.hypot(nx, nz) || 1;
      b.v(C * k * d, y, lech(j) + S * k * a, nx / l, j > 1 && j < 4 ? -.6 : 0, nz / l, t * 1.2, y);
    }
  });
  for (let j = 0; j < rg.length - 1; j++) for (let i = 0; i < n; i++) { const a = f + j * (n + 1) + i; b.I.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); }
}
// cầu đi bộ: P đường tim (P[0] ở cửa sảnh), tru [[đoạn, cách đầu]...], nga [{ i nút, e chân thang }]
function cauBo(R, P, tru, nga, F, ten) {
  const { b } = R, Y = SANH, m = P.length - 1, ben = sg(P[0][1]), HU = [null];
  for (let i = 1; i <= m; i++) { const a = P[i - 1], c = P[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]); HU.push([(c[0] - a[0]) / l, (c[1] - a[1]) / l, l]); }
  const vg = (i, d) => { const [x, z] = HU[i]; return [P[i - 1][0] + x * d, P[i - 1][1] + z * d, -z, x, d * 1, 0]; }; // khung vuông góc tại cách d trên đoạn i
  const cua = t => { const [x, z] = HU[1], d = (ben * t - P[0][1]) / z; return [P[0][0] + x * d, ben * t, -1 / z, 0, d, 0]; }; // khung cắt song song tường ga
  const fm = khungP(P, 0), D = [0]; for (let i = 1; i <= m; i++) D.push(D[i - 1] + HU[i][2]);
  // các nút: nhánh lùi, nhánh tới, các thang
  const NUT = P.map((N, i) => {
    if (!i) return null; const [x, z] = HU[i], lui = { x: -x, z: -z, w: RAO }, toi = i < m ? { x: HU[i + 1][0], z: HU[i + 1][1], w: RAO } : null;
    const re = nga.filter(g => g.i === i).map(g => { const l = Math.hypot(g.e[0] - N[0], g.e[1] - N[1]); return { x: (g.e[0] - N[0]) / l, z: (g.e[1] - N[1]) / l, w: NTH, l, g }; });
    return { lui, toi, re, ...nutCau(N, [lui, ...(toi ? [toi] : []), ...re]) };
  });
  const cuoi = NUT[m], thang1 = cuoi.re.some(a => a.x * HU[m][0] + a.z * HU[m][1] > .7), du = thang1 ? .15 : 1.42; // đầu cụt: thang đi tiếp thẳng hàng thì cắt ngay, thang rẽ ngang thì mặt cầu dài thêm
  // dầm hộp liền suốt cầu, nắp kín dưới mặt gạch
  const frD = [cua(F - .3), ...P.slice(1, -1).map((_, i) => [...fm[i + 1].slice(0, 5), Y]), vg(m, HU[m][2] + du)]; frD.forEach((f, i) => { f[4] = i < m ? D[i] : D[m] + du; f[5] = Y; });
  b.m(V.btC).quet(frD, HONG, 1).quet(frD, latP(HONG), 1); b.m(V.bt).quet(frD, [[2.22, -.05], [-2.22, -.05]]); bit(b, frD[m], [...HONG.slice(1), ...latP(HONG.slice(1))], 1, Y);
  // mặt gạch và dải đi bộ từng đoạn, mặt nút
  for (let i = 1; i <= m; i++) {
    const A = i > 1 ? vg(i, NUT[i - 1].toi.d) : cua(F + .02), B = vg(i, HU[i][2] - NUT[i].lui.d), [x, z] = HU[i]; A[5] = B[5] = Y; b.m(V.latS).quet([A, B], [[1.62, 0], [-1.62, 0]]);
    const e = i > 1 ? .3 : 1; R.di.push([A[0] - x * e, A[1] - z * e, B[0] + x * .3, B[1] + z * .3, 1.62, Y, Y]); sanDa(b, NUT[i].da, Y); R.dh.push([NUT[i].da, Y]);
  }
  // bồn cây, lan can hai bên: đứt ở chỗ thang rẽ ra
  for (const k of [1, -1]) {
    const dtoi = a => k > 0 ? a.dt : a.dp, dlui = a => k > 0 ? a.dp : a.dt; let fr = [cua(F + .03)], ch = [cua(F - .15)]; fr[0][5] = Y;
    const xong = () => {
      const pr = k > 0 ? BON : latP(BON); b.m(V.btC).quet(fr, pr); bit(b, fr[0], pr, -1, Y); bit(b, fr.at(-1), pr, 1, Y);
      rao(R, ch.map(f => [f[0] + f[2] * k * RAO, Y + .16, f[1] + f[3] * k * RAO]), { m: V.xamD, h: 1, xuong: .8, b: .2 });
    };
    for (let i = 1; i <= m; i++) {
      const q = NUT[i], lien = q.toi && (k > 0 ? q.toi.ke === q.lui : q.lui.ke === q.toi), a = i > 1 ? dtoi(NUT[i - 1].toi) : (F + .1 - Math.abs(P[0][1])) / Math.abs(HU[i][1]), c = HU[i][2] - dlui(q.lui);
      { const n = Math.max(1, Math.round((c - a - .1) / 2)), L = (c - a - .1) / n; if (L > .3) for (let j = 0; j < n; j++) { const f = vg(i, a + .05 + (j + .5) * L), h = j % 2 ? k : -k; b.them(BUI, f[0] + f[2] * k * 1.91, f[1] + f[3] * k * 1.91, HU[i][0] * h, HU[i][1] * h, L / 2, 1, Y); } }
      if (lien) { const f = fm[i].slice(); f[4] = D[i]; f[5] = Y; fr.push(f); ch.push(f); continue; }
      const f = vg(i, c); f[4] = D[i - 1] + c; f[5] = Y; fr.push(f); ch.push(f); xong();
      if (q.toi) { const e = vg(i + 1, dtoi(q.toi)); e[4] += D[i]; e[5] = Y; fr = [e]; ch = [e]; }
    }
  }
  for (const q of NUT) if (q) for (const g of q.goc) if (g.length > 1 && Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1]) > .1) rao(R, [[g[0][0], Y + .02, g[0][1]], [g[1][0], Y + .02, g[1][1]]], { m: V.xamD, h: 1.1, xuong: .7, b: .2 });
  // mái vòm, xà gồ dọc, sườn cong cách khoảng 3 m, đèn
  const frM = [cua(F - .25), ...fm.slice(1, -1).map(f => f.slice()), vg(m, HU[m][2] + (thang1 ? .4 : 1.85))]; frM.forEach((f, i) => { f[4] = i < m ? D[i] : D[m] + 1.8; f[5] = Y; }); vomP(R, frM, 2.35, 2.55);
  b.m(V.khung); for (const [t, y] of [[2.02, 2.5], [1.05, 2.98], [-1.05, 2.98], [-2.02, 2.5]]) b.quet(frM, [[t + .035, y - .05], [t + .035, y + .08], [t - .035, y + .08], [t - .035, y - .05], [t + .035, y - .05]]);
  for (let i = 1; i <= m; i++) {
    const [x, z, l] = HU[i], a = i > 1 ? Math.max(NUT[i - 1].toi.dt, NUT[i - 1].toi.dp) + .2 : 1, c = l - Math.max(NUT[i].lui.dt, NUT[i].lui.dp) - .2, n = Math.max(1, Math.round((c - a) / 3)); if (c - a < 1) continue;
    for (let j = 0; j <= n; j++) { const f = vg(i, lerp(a, c, j / n)); b.them(SUON, f[0], f[1], x, z, 1, 1, Y); }
    const s = Math.max(1, Math.round(l / 6)); b.m(V.dl); for (let j = 0; j < s; j++) { const f = vg(i, (j + .5) * l / s); b.th([f[0] - x * .7, Y + 2.95, f[1] - z * .7], [f[0] + x * .7, Y + 2.95, f[1] + z * .7], .13, .05, 1); }
  }
  if (!thang1) { const f = vg(m, HU[m][2] + 1.34); b.them(SUON, f[0], f[1], HU[m][0], HU[m][1], 1, 1, Y); b.m(V.khung); for (const k of [-1, 1]) { const x = f[0] + f[2] * k * 2.15, z = f[1] + f[3] * k * 2.15; b.h(x - .05, x + .05, Y - .05, Y + .45, z - .05, z + .05, 3); } }
  // trụ: cột tròn loe thành xà mũ đỡ ngang đáy dầm, hai gối kê
  for (const [i, d] of tru) {
    const f = vg(i, d), y = Y - 1.3; b.dat(f[0], f[1], HU[i][0], HU[i][1]); b.m(V.btC); loe(b, [[-6, .55, .55, 2], [y - 1.45, .55, .55, 2], [y - 1, .75, .62, 2.4], [y - .5, 1.3, .74, 6], [y - .42, 1.5, .8, 12], [y, 1.5, .8, 12]]);
    b.q([-.75, y, -1.45], [-.75, y, 1.45], [.75, y, 1.45], [.75, y, -1.45]); for (const t of [-.8, .8]) b.h(-.3, .3, y, y + .16, t - .25, t + .25, 3); b.dat(); R.cot.push([f[0], f[1], .62, y - 1]);
  }
  // thang xuống đất: chiếu nghỉ, ba đợt, mái vòm theo dốc
  for (const q of NUT) for (const a of q ? q.re : []) {
    const { x, z, l: L, g } = a, N = P[g.i], w = NTH * 2 - .12, lien = g.i === m && thang1, q1 = Math.max(a.d + .25, L - 16.6), at = d => [N[0] + x * d, N[1] + z * d], y0 = g.y ?? .02;
    b.dat(N[0], N[1], x, z); b.m(V.bt).h(a.d, q1, Y - .3, Y, -w / 2 - .12, w / 2 + .12, 1); b.m(V.latS).q([a.d, Y, -w / 2 - .12], [a.d, Y, w / 2 + .12], [q1 - .02, Y, w / 2 + .12], [q1 - .02, Y, -w / 2 - .12]); b.dat(); R.di.push([...at(a.d - .3), ...at(q1), w / 2, Y, Y]);
    const T = thang(R, at(L), at(q1), y0, Y, w, { dot: 3, lc: 1.5, chan: -.3, tayGiua: 0 });
    for (const k of [-1, 1]) { const c = [q.mep(a, k, k > 0 ? a.dt : a.dp), q.mep(a, k, q1)]; if (Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) > .1) rao(R, c.map(v => [v[0], Y + .02, v[1]]), { m: V.xamD, h: 1.1, xuong: .7 }); }
    if (!lien && q1 > 1.9) { const tr = at(q1 + .3); b.m(V.btC); truTron(R, tr[0], tr[1], Y - .3, .32, .62); }
    const doc = (Y - y0) / (L - q1), bac = d => { const e = L - d, v = T.tay; for (let i = 1; i < v.length; i++) if (e <= v[i][0]) return lerp(v[i - 1][1], v[i][1], kep((e - v[i - 1][0]) / (v[i][0] - v[i - 1][0]), 0, 1)); return Y; }, hm = d => d < q1 - .3 ? Y + 2.75 : Y + 2.75 - (d - q1 + .3) * doc; // độ cao bậc, độ cao mép mái tại cách nút d
    { const F = [lien ? -.2 : 1.15, q1 - .3, L + .75].map(d => [...at(d), hm(d)]); vom(R, khungP(F.map(v => [v[0], v[1]]), i => F[i][2]), 1.55, 0); }
    b.m(V.khung);
    for (let j = 0, n = Math.round((L + .5 - a.d - .3) / 2.7); j <= n; j++) {
      const d = lerp(a.d + .3, L + .5, j / n), [X, Z] = at(d), h = bac(d), m = hm(d); // cột đôi và vòm thép ngang đỡ mái
      for (const k of [-1, 1]) b.h(X - z * k * 1.3 - .035, X - z * k * 1.3 + .035, d > L ? y0 - .3 : h - .3, m + .1, Z + x * k * 1.3 - .035, Z + x * k * 1.3 + .035, 3);
      const cung = Array.from({ length: 7 }, (_, i) => { const t = 1 - i / 3; return [X - z * t * 1.3, m + .02 + .5 * (1 - t * t), Z + x * t * 1.3]; }); for (let i = 1; i < 7; i++) b.th(cung[i - 1], cung[i], .06, .06);
      if (j % 2 === 0) b.m(V.dl).th([X + z * .4, m + .42, Z - x * .4], [X - z * .4, m + .42, Z + x * .4], .1, .05, 1).m(V.khung);
    }
    const E = at(L + .75); R.g.hai(E[0], y0 + 2.55, E[1], z, -x, 2.4, .49, 'ten-' + ten, .06); b.m(V.xanh).th([E[0] - z * 1.2, y0 + 2.55, E[1] + x * 1.2], [E[0] + z * 1.2, y0 + 2.55, E[1] - x * 1.2], .1, .5, 1);
  }
}

// ---- dung mot ga (gan)
const CAU = { // đường tim cầu đi bộ theo trục ga (OSM; nút bờ nam lùi 1,5-3,4 m cho trụ và thang đứng trên vỉa hè, vì đường trong dữ liệu rộng hơn khe thật), trụ [đoạn, cách đầu], thang
  td: [
    { P: [[-39.5, 10], [-24, 75.3], [-37.5, 135.9], [-75.3, 126]], tru: [[1, 9], [1, 31.5], [1, 54], [2, 10], [2, 28], [2, 42.2], [2, 62], [3, 30.6], [3, 38.3]], nga: [{ i: 1, e: [-3.6, 79.1] }, { i: 2, e: [-13.6, 136] }, { i: 3, e: [-92.7, 124.7] }] },
    { P: [[-40.3, -10], [-40.7, -32.6]], tru: [[1, 8.6], [1, 21.4]], nga: [{ i: 1, e: [-59, -37.4] }, { i: 1, e: [-22.6, -27.9] }] },
  ],
  ap: [
    { P: [[-54.5, 10.7], [-53.5, 82.1], [-29.6, 81.9], [-29, 137.9]], tru: [[1, 4.5], [1, 23.4], [1, 35], [1, 50.9], [1, 69.5], [2, 12], [2, 22.6], [3, 18], [3, 36.8], [3, 55.9]], nga: [{ i: 2, e: [-7, 81.7] }, { i: 3, e: [-8.6, 137.9] }] },
    { P: [[-54.6, -10.7], [-54.7, -22.1]], tru: [[1, 11.2]], nga: [{ i: 1, e: [-73, -21.6] }] },
  ],
  pl: [{ P: [[-44, 11.7], [-43.2, 95.5], [-43, 111.6]], tru: [[1, 6], [1, 18], [1, 36], [1, 58], [1, 73]], nga: [{ i: 1, e: [-61, 94] }, { i: 1, e: [-24.1, 97] }, { i: 2, e: [-61.5, 110.4] }, { i: 2, e: [-24.3, 112.8] }] }],
  bth: [{ P: [[-46.7, 11.7], [-46.9, 101.3], [-46.9, 128.3]], tru: [[1, 4.5], [1, 28], [1, 51.5], [1, 66.5], [1, 81.5], [2, 8], [2, 23]], nga: [{ i: 1, e: [-28.6, 101.5] }, { i: 2, e: [-28.6, 128.3] }] }],
  tdc: [{ P: [[-41.9, 11.7], [-41.8, 91.4]], tru: [[1, 6], [1, 29.5], [1, 61]], nga: [{ i: 1, e: [-64.3, 90.7] }, { i: 1, e: [-22, 90.2] }] }],
  cnc: [{ P: [[-36, 11.7], [-35.3, 61.7], [-35, 83.5]], tru: [[1, 6], [1, 24], [1, 39], [2, 8]], nga: [{ i: 1, e: [-12.2, 61.5] }, { i: 2, e: [-11.9, 83.4] }, { i: 2, e: [-57.7, 83.7] }] }],
  dq: [{ P: [[-29.7, 11.7], [-29.6, 59.4], [24.8, 60], [25.2, 81.2]], tru: [[1, 4.5], [1, 40], [2, 8], [2, 23], [2, 38], [3, 3.5]], nga: [{ i: 3, e: [45.6, 81.5] }, { i: 3, e: [4.7, 80.9] }] }, { P: [[-29.7, -11.7], [-29.8, -30.3]], tru: [[1, 10.5]], nga: [{ i: 1, e: [-49.7, -30.2] }, { i: 1, e: [-9.8, -30.3] }] }],
  st: [],
  rc: [{ P: [[-42, 11.7], [-42.5, 108.6], [-42.6, 137.5]], tru: [[1, 4.6], [1, 24.8], [1, 35], [1, 51.5], [1, 65], [1, 82], [1, 95], [2, 9.8], [2, 28.6]], nga: [{ i: 1, e: [-61.2, 108.4] }, { i: 1, e: [-23.6, 108.7] }, { i: 2, e: [-61.3, 137.2] }, { i: 2, e: [-24, 136.4] }] }],
};
const LOKE = g => g.ke === 'giua' ? [[-17.6, -2.4, -1.75, 1.75], [2.4, 17.6, -1.75, 1.75]] : [[-17.6, -2.4, g.F - 4.15, g.F - .95], [10.4, 25.6, g.F - 4.15, g.F - .95], [2.4, 17.6, .95 - g.F, 4.15 - g.F], [-25.6, -10.4, .95 - g.F, 4.15 - g.F]]; // lo thang tren san ke
const LOSANH = g => { const rc = g.id === 'rc', c = rc ? -1 : 0; return [-62, -50.2, c - 3.35, c + (rc ? 1.55 : 3.35), c]; }; // Rạch Chiếc: bên phải là làn Song Hành nên chỉ có một thang cuốn bên trái
function* dungGa(g) {
  mauChung(); const m = mauGa(g), F = g.F, R = new Ra(), { b, g: B, k, va, cot } = R, giua = g.ke === 'giua', LK = LOKE(g), LS = LOSANH(g), S = chuoi(-LG, LG, 28);
  const oNgang = (y, s0, s1, t0, t1, up = 1) => up ? b.q([s0, y, t0], [s0, y, t1], [s1, y, t1], [s1, y, t0]) : b.q([s0, y, t0], [s1, y, t0], [s1, y, t1], [s0, y, t1]);
  const dai = (y, S, A, C, up = 1) => { for (let i = 1; i < S.length; i++) { const a = S[i - 1], c = S[i]; up ? b.q([a, y, A(a)], [a, y, C(a)], [c, y, C(c)], [c, y, A(c)]) : b.q([a, y, A(a)], [c, y, A(c)], [c, y, C(c)], [a, y, C(a)]); } };
  const vach = (a, c, y0, y1) => va.push([a[0], a[1], c[0], c[1], y0, y1]);
  // 1. ban mau: nhip mat dung hai ben, khung vom
  yield* nghi(); const CB = CAU[g.id], cuaB = CB.map(q => q.P[0]), dat = (t, s, ben, ss = 1) => { const e = .4, d = (g.mep(s + e) - g.mep(s - e)) / (2 * e) * (Math.abs(Math.abs(s) - 43.75) < e ? 0 : 1), l = Math.hypot(1, d), D = d / l, C = ben / l; b.them(t, s + F * D, ben * g.mep(s) - F * C, C, D, ss, 1); };
  yield* nghi(); for (const n of dsNhip(g)) dat(n.loai === 3 ? mauCua(g, m, n.x) : [m.ho, m.kin, m.kin2][n.loai], n.s, n.ben, n.ss);
  yield* nghi(); for (let i = 0; i < 10; i++) { const s = (i - 4.5) * NH; b.them(m.khung, s, 0, 1, 0, 1, g.mep(s) / F).them(m.khung, s, 0, -1, 0, 1, g.mep(s) / F); for (const c of [-4.45, 4.45]) { vach([s - .5, c - .5], [s + .5, c + .5], SANH, 9.6); vach([s - .5, c + .5], [s + .5, c - .5], SANH, 9.6); } }
  // 2. mai: hai manh ho giua (ke canh) hoac lien (ke dao)
  yield* nghi(); { const Sm = [-LG, -60, -54, -43.75, 0, 43.75, 54, 60, LG], fr = Sm.map(s => [s, 0, 0, 1, s, 0]), e = s => g.mai - (g.mep(0) - g.mep(s)), n = 10; const mat = (a, c, d) => (i, f) => { const k = e(f[0]) / g.mai; return Array.from({ length: n + 1 }, (_, j) => { const t = lerp(a, c, j / n); const q = Math.abs(t) > 1.3 || giua ? sg(t) * lerp(giua ? 0 : 1.25, e(f[0]), (Math.abs(t) - (giua ? 0 : 1.25)) / (g.mai - (giua ? 0 : 1.25))) : t; void k; return [q, maiY(g, t) - d]; }); }, dao2 = f => (i, r) => f(i, r).reverse();
    for (const [a, c] of giua ? [[g.mai, 0], [0, -g.mai]] : [[g.mai, 1.25], [-1.25, -g.mai]]) { b.m(V.mai).quet(fr, mat(a, c, 0), 1); b.m(V.maiD).quet(fr, dao2(mat(a, c, .09)), 1);
      for (const s of [-LG, LG]) { const p = mat(a, c, .05)(0, [s]); b.m(V.khung); for (let j = 1; j <= n; j++) b.th([s, p[j - 1][1], p[j - 1][0]], [s, p[j][1], p[j][0]], .16, .24); } }
    const nep = (f, w, y0, y1) => { for (const s of [-1, 1]) { const P = (i, r) => { const t = s * f(r[0]); return [[t + w, y0], [t + w, y1], [t - w, y1], [t - w, y0], [t + w, y0]]; }; b.m(V.khung).quet(fr, P); } }; nep(s => e(s) - .02, .09, maiY(g, g.mai) - .2, maiY(g, g.mai) + .03); if (!giua) nep(() => 1.25, .06, 20.0, 20.26);
    b.m(V.xagoD); for (const h of [-1, 1]) for (const v of [g.mai - .5, g.mai - 2.3, F * .68, F * .46, F * .26]) for (const d of [-1, 1]) { const y = maiY(g, v) - .12, t = d * (v + g.mep(h * LG) - F), s = h * (LG + .01); b.h(s - .02, s + .02, y - .2, y, t - .055, t + .055, 15 + (h > 0 ? 32 : 16)); } // bịt đầu xà gồ ở mép mái
    b.m(V.trang); for (let i = 0; i < 9; i++) for (const t of [-1, 1]) { const s = (i - 4) * NH; b.h(s - .3, s + .3, maiY(g, g.mai) - .26, maiY(g, g.mai) - .1, t * (e(s) - .35) - .12, t * (e(s) - .35) + .12, 1); } }
  // 3. duong ray trong ga, mep ke, san ke
  const P1 = [[0, SAN], [0, SAN - .24], [.2, SAN - .24], [.2, 12.35]], P2 = P1.map(q => [-q[0], q[1]]).reverse(), mepKe = (f, p) => { const fr = khungS(S, f); b.m(V.btS).quet(fr, p > 0 ? P1 : P2); const fl = s => f(s) + p * .92, fh = s => f(s) + p * 1.28; b.m(sang(V.vang, 170)); p > 0 ? dai(SAN + .02, S, fl, fh) : dai(SAN + .02, S, fh, fl); b.m(sang(V.do, 150)); const a = s => f(s) + p * 1.32, c = s => f(s) + p * 1.44; for (let i = -12; i < 13; i++) { const q = [CUATAU[5] + i * 5.1 + RCUA, CUATAU[5] + i * 5.1 + 5.1 - RCUA]; p > 0 ? dai(SAN + .02, q, a, c) : dai(SAN + .02, q, c, a); } // vạch vàng nổi, vạch đỏ đứt ở chỗ cửa
    const co = g.id === 'td' ? .80 : .42, A = [[p * (p > 0 ? co : .14), SAN - .02], [p * (p > 0 ? co : .14), SAN + .12], [p * (p > 0 ? .14 : co), SAN + .12], [p * (p > 0 ? .14 : co), SAN - .02]]; b.m(V.inox); for (const [u, v] of [[-LG, KIN[0][1]], ...KIN.slice(1, -1), [KIN.at(-1)[0], LG]]) b.quet(khungS(chuoi(u, v, Math.max(1, Math.round((v - u) / 4.75))), f), A); // be cua (o Thao Dien rong de trum lan can dam cu)
    const dat1 = (m, t, s, ss = 1) => { const d = f(s + .5) - f(s - .5), l = Math.hypot(1, d); m.them(t, s, f(s) + p * .28, p / l, p * d / l, ss); }; for (const [u, v] of KIN) { const n = Math.max(1, Math.round((v - u) / 2.6)), w = (v - u) / n; for (let i = 0; i < n; i++) { const s = u + (i + .5) * w; dat1(b, CUA, s, w / 2.5); dat1(k, CUAK, s, w / 2.5); } } for (const s of CUATAU) for (const e of [-1, 1]) dat1(b, CUAT, s + e * RCUA); for (let i = 1; i < 9; i++) { const a = -LG + (i - 1) * 16.6, c = Math.min(LG, a + 16.7); vach([a, f(a) + p * .28], [c, f(c) + p * .28], SAN - .4, SAN + 1.6); } };
  const nenRay = (r, a, c) => { b.m(V.btT); dai(12.35, S, a, c); for (const x of [-.72, .72]) b.m(V.rayS).quet(khungS(S, s => r(s) + x), [[.06, 12.6], [.06, 12.795], [-.06, 12.795], [-.06, 12.6]]); for (let i = 0; i < 184; i++) { const s = -LG + .4 + i * .723; b.them(TAV, s, r(s)); } };
  yield* nghi(); mepKe(g.kn, giua ? -1 : 1); yield* nghi(); mepKe(g.kb, giua ? 1 : -1); yield* nghi(); const [r0, r1] = g.ray, G0 = s => (r0(s) + r1(s)) / 2; const Skn = [...new Set([...S, ...LK.flat().filter((_, i) => i % 4 < 2)])].sort((a, c) => a - c);
  const sanKe = (A, C) => { for (let i = 1; i < Skn.length; i++) { const a = Skn[i - 1], c = Skn[i], o = (a + c) / 2, lo = LK.find(l => o > l[0] && o < l[1] && (l[2] + l[3]) / 2 > A(o) && (l[2] + l[3]) / 2 < C(o)), v = lo ? [[A, () => lo[2]], [() => lo[3], C]] : [[A, C]]; for (const [f, h] of v) { b.m(V.latS).q([a, SAN, f(a)], [a, SAN, h(a)], [c, SAN, h(c)], [c, SAN, f(c)]); const t0 = Math.min(f(a), f(c)), t1 = Math.max(h(a), h(c)); R.di.push([a, (t0 + t1) / 2, c, (t0 + t1) / 2, (t1 - t0) / 2 + .02, SAN, SAN]); } } }; // dải đi bộ lấy đúng mép vẽ của từng khúc
  yield* nghi(); if (giua) { sanKe(g.kb, g.kn); nenRay(r0, s => g.kn(s) + .2, s => r0(s) + 2.04); nenRay(r1, s => r1(s) - 2.04, s => g.kb(s) - .2); const T = [[2.75, 11.4], [2.75, 12.9], [2.45, 13.1], [2.45, 13.95], [2.04, 13.95], [2.04, 12.35]]; b.m(V.bt).quet(khungS(S, r0), T).quet(khungS(S, r1), T.map(q => [-q[0], q[1]]).reverse()); b.m(V.btS); dai(SAN - .055, S, s => r0(s) + 2.44, () => F - .06); dai(SAN - .055, S, () => .06 - F, s => r1(s) - 2.44); }
  else { sanKe(g.kn, s => g.mep(s) - .06); sanKe(s => .06 - g.mep(s), g.kb); nenRay(r0, G0, s => g.kn(s) + .2); nenRay(r1, s => g.kb(s) - .2, G0); }
  yield* nghi(); for (const t of giua ? [] : [1, -1]) for (let i = 0; i < 8; i++) { const a = -LG + i * LG / 4, c = a + LG / 4; vach([a, t * (g.mep(a) - .32)], [c, t * (g.mep(c) - .32)], SAN - .4, SAN + 1.3); }
  // 4. san sanh, tran, be mat duoi, tuong ngan
  yield* nghi(); const Fi = F - .3; b.m(V.lat); for (const q of chiaO(-LG + 1, LG - 1, -Fi, Fi, [LS])) { oNgang(SANH, ...q); R.di.push([q[0], (q[2] + q[3]) / 2, q[1], (q[2] + q[3]) / 2, (q[3] - q[2]) / 2 + .02, SANH, SANH]); } b.m(V.btN); for (const q of chiaO(-LG + 1, LG - 1, 1 - F, F - 1, [LS])) oNgang(5.55, ...q, 0); b.m(V.dl); for (let i = 0; i < 9; i++) for (const t of [-6.8, 0, 6.8]) { const s = (i - 4) * NH; if (s < LS[1] + 2 && Math.abs(t) < 4) continue; b.h(s - .6, s + .6, 5.47, 5.54, t - .07, t + .07, 1); } { const [a, c, d, e] = LS, y = 5.55; b.m(V.bt).q([a, y, d], [a, SANH, d], [a, SANH, e], [a, y, e]).q([c, y, e], [c, SANH, e], [c, SANH, d], [c, y, d]).q([a, y, d], [c, y, d], [c, SANH, d], [a, SANH, d]).q([c, y, e], [a, y, e], [a, SANH, e], [c, SANH, e]); } // mep lo thang
  yield* nghi(); b.m(V.tran); for (const q of chiaO(-LG + 1.2, LG - 1.2, .5 - F, F - .5, LK)) oNgang(9.6, ...q, 0); for (const l of LK) { b.m(V.vach); const [a, c, d, e] = l, y0 = 9.6, y1 = SAN; b.q([a, y0, d], [a, y1, d], [a, y1, e], [a, y0, e]).q([c, y0, e], [c, y1, e], [c, y1, d], [c, y0, d]).q([a, y0, d], [c, y0, d], [c, y1, d], [a, y1, d]).q([c, y0, e], [a, y0, e], [a, y1, e], [c, y1, e]); } // gieng thang xuyen tran
  yield* nghi(); for (const h of [-1, 1]) b.m(V.btT).h(Math.min(h * (LG - 1.2), h * (LG - 1.5)), Math.max(h * (LG - 1.2), h * (LG - 1.5)), 9.35, 10.1, .5 - F, F - .5); // dam che mep tran
  yield* nghi(); b.m(V.dl); for (let i = 0; i < 20; i++) for (const t of [-F + 2.2, -2.2, 2.2, F - 2.2]) { const s = -60 + i * 6.25; if (LK.some(l => s > l[0] - 1.4 && s < l[1] + 1.4 && t > l[2] - .3 && t < l[3] + .3)) continue; b.q([s - 1.2, 9.575, t - .09], [s + 1.2, 9.575, t - .09], [s + 1.2, 9.575, t + .09], [s - 1.2, 9.575, t + .09]); }
  yield* nghi(); { const s = 30, w = [[s, .5 - F], [s, F - .5]]; b.m(V.vach).h(s, s + .2, SANH, 9.6, .5 - F, F - .5, 19); vach(...w, SANH - .3, 9.6); b.m(V.xamD); for (const t of [-6.4, -2.2, 3.1, 6.6]) b.h(s - .05, s + .02, SANH, SANH + 2.15, t - .5, t + .5, 2 + 16); B.t(s - .07, 8.75, -4.3, 0, 1, 2.2, .62, 'gio', 2); B.t(s - .07, 8.1, 0.45, 0, 1, 7.4, .75, 'tuyen'); } // tuong phong ky thuat phia dong
  // vach song thep chan mep sanh (gian ho) co va cham, chua cua cau
  yield* nghi(); for (const ben of [1, -1]) { const cv = cuaB.filter(q => sg(q[1]) === ben).map(q => q[0]).sort((a, c) => a - c); let a = -LG + 1; for (const c of [...cv, 999]) { const e = Math.min(c - 1.6, LG - 1); if (e > a) for (let x = a; x < e - .1; x += 20) { const y = Math.min(e, x + 20); vach([x, ben * (g.mep(x) - .3)], [y, ben * (g.mep(y) - .3)], SANH - .3, 9.6); } a = c + 1.6; } }
  // 5. cong soat ve, may ban ve, may nuoc, bang treo
  yield* nghi(); { const s = -29, T = [-3.4, -2.3, -1.2, -.1, 1, 2.1, 3.2]; for (const t of T) { b.m(V.inox).h(s - .75, s + .75, SANH, SANH + .98, t - .1, t + .1, 2); b.m(V.denB).h(s - .7, s + .7, SANH + .98, SANH + 1.02, t - .11, t + .11, 2); b.m(t > 0 ? V.xanh : V.do).h(s - .76, s - .7, SANH + .72, SANH + .92, t - .08, t + .08); vach([s - .75, t], [s + .75, t], SANH - .2, SANH + 1); } for (let i = 1; i < T.length; i++) k.h(s - .05, s + .05, SANH + .25, SANH + .9, T[i - 1] + .12, T[i] - .12, 3); rao(R, [[s, SANH, 3.35], [s, SANH, F - .4]], { m: V.inox, song: 0 }); rao(R, [[s, SANH, .4 - F], [s, SANH, -3.5]], { m: V.inox, song: 0 });
    b.m(V.denB).h(s - .1, s + .1, 8.45, 8.95, -3.6, 3.4); B.hai(s, 8.7, -1.9, 0, 1, 2.6, .73, 'cong', .13).hai(s, 8.7, 1.3, 0, 1, 2.6, .73, 'k2', .13); for (const [t, k2] of [[-6.2, 'k1'], [6.2, 'k2']]) { B.hai(s + 8, 8.75, t, 0, 1, 2.5, .7, k2, .09); b.m(V.den).h(s + 7.93, s + 8.07, 8.38, 9.12, t - 1.28, t + 1.28); }
    for (const [x, t, c] of [[-36.2, 3.95, 've'], [-36.2, -3.95, 've'], [LS[0] + 16.5, 0, 'ra']]) { B.hai(x, 8.75, t * .6, 0, 1, 2.4, .68, c, .09); b.m(V.den).h(x - .07, x + .07, 8.38, 9.12, t * .6 - 1.23, t * .6 + 1.23); }
    for (const q of cuaB) { const t = q[1] - sg(q[1]) * 1.4; B.t(q[0], 8.75, t - sg(q[1]) * .09, sg(q[1]), 0, 2.4, .68, 'cau').t(q[0], 8.75, t + sg(q[1]) * .09, -sg(q[1]), 0, 2.4, .68, 'ra'); b.m(V.den).h(q[0] - 1.23, q[0] + 1.23, 8.38, 9.12, t - .07, t + .07); }
    // khoi may ban ve dat giua sanh ngoai cong
    const mx = g.id === 'ap' ? -39 : -46.5, tm = g.id === 'td' ? 5.2 : 5.2; for (const d of [-1, 1]) { b.m(V.vach).h(mx, mx + 8, SANH, 8.6, d * tm - .55, d * tm + .55); for (let i = 0; i < 5; i++) B.t(mx + .95 + i * 1.5, SANH + 1.02, d * (tm - .57), -d, 0, 1.2, 1.94, i === 4 ? 'nuoc' : 'may', .9); vach([mx, d * tm - .55], [mx + 8, d * tm - .55], SANH, 8.6); vach([mx, d * tm + .55], [mx + 8, d * tm + .55], SANH, 8.6); vach([mx, d * tm - .55], [mx, d * tm + .55], SANH, 8.6); vach([mx + 8, d * tm - .55], [mx + 8, d * tm + .55], SANH, 8.6); } }
  // 6. thang tu sanh len ke, thang may
  yield* nghi(); for (const l of LK) { yield* nghi(); const x = (l[2] + l[3]) / 2, w = l[3] - l[2], len = giua ? (l[0] < 0 ? 1 : -1) : (l[0] === -17.6 || l[0] === -25.6) ? 1 : -1, a = len > 0 ? l[0] + .1 : l[1] - .1, c = len > 0 ? l[1] : l[0], n = giua ? 1 : sg(x), tb = giua ? -.72 : x + n * .75, te = giua ? .95 : x - n * .86, wb = giua ? 1.75 : 1.48; thang(R, [a, tb], [c, tb], SANH, SAN, wb, { dot: 3, lc: 1.25, chan: SANH, bo: 0, mr: V.inox, hong: V.vach, m: sang(V.latS, 170) }); cuon(R, [a, te], [c, te], SANH, SAN);
    const day = len > 0 ? l[0] : l[1], mo = len > 0 ? l[1] : l[0]; rao(R, [[mo, SAN, l[2] - .08], [day, SAN, l[2] - .08], [day, SAN, l[3] + .08], [mo, SAN, l[3] + .08]], { m: V.inox, song: 0 }); for (const t of [l[2] - .08, l[3] + .08]) k.q([l[0], SAN + .12, t], [l[1], SAN + .12, t], [l[1], SAN + .9, t], [l[0], SAN + .9, t]); k.q([day, SAN + .12, l[2]], [day, SAN + .12, l[3]], [day, SAN + .9, l[3]], [day, SAN + .9, l[2]]);
    const z = mo + len * .9; B.hai(z, SAN + 3.1, x, 0, 1, 2.2, .62, 'ra', .08); b.m(V.den).h(z - .06, z + .06, SAN + 2.77, SAN + 3.43, x - 1.14, x + 1.14); b.m(V.ong).th([z, SAN + 3.4, x - .9], [z, maiY(g, x) - .2, x - .9], .05).th([z, SAN + 3.4, x + .9], [z, maiY(g, x) - .2, x + .9], .05); }
  yield* nghi(); if (giua) thangMay(R, 21.5, 23.6, -1.1, 1.1, SANH, SAN + 2.9); else for (const d of [1, -1]) { const s0 = d * 4 - 1.05, a = d > 0 ? F - 3.4 : 1.2 - F, c = d > 0 ? F - 1.2 : 3.4 - F; thangMay(R, s0, s0 + 2.1, a, c, SANH, SAN + 2.9); }
  // 7. do dac tren ke: ghe, bang LED, bang ten, ban do
  yield* nghi(); const D = giua ? [1, -1] : [1, -1]; for (const d of D) { const f = d > 0 ? g.kn : g.kb, rn = giua ? 0 : 1; for (const s0 of [-47, -33, 33, 47]) { const s = d * s0, t = rn ? d * (g.mep(s) - 1.55) : d * .42; b.m(V.ghe); b.h(s - 1.2, s + 1.2, SAN + .42, SAN + .47, t - .22, t + .22).h(s - 1.2, s + 1.2, SAN + .5, SAN + .85, t + d * (rn ? .2 : -.2) - .02, t + d * (rn ? .2 : -.2) + .02); for (const e of [-.9, .9]) b.h(s + e - .04, s + e + .04, SAN, SAN + .42, t - .16, t + .16, 2); for (const e of [-.18, .18]) vach([s - 1.2, t + e], [s + 1.2, t + e], SAN - .2, SAN + .85); }
    for (const s0 of [-40, 40]) { const s = d * s0, t = rn ? f(s) + d * 2.1 : d * 2.6, k2 = d > 0 ? 'den2' : 'den'; b.m(V.den).h(s - .11, s + .11, SAN + 2.6, SAN + 3.12, t - 1.3, t + 1.3); B.hai(s, SAN + 2.86, t, 0, 1, 2.5, .5, k2, .13, 2); for (const e of [-1, 1]) b.m(V.ong).th([s, SAN + 3.1, t + e], [s, maiY(g, t + e) - .2, t + e], .06); }
    for (const s of [-54, -20.5, 0, 29, 54]) { const t = rn ? d * (g.mep(s) - .42) : 0; if (rn) { b.m(V.xanh).h(s - 1.35, s + 1.35, SAN + 1.5, SAN + 2.05, t - .03, t + .03); B.t(s, SAN + 1.775, t - d * .05, d, 0, 2.7, .55, 'ten-' + g.id); } }
    if (!rn && d > 0) for (const s of [-54, -27, 27, 54]) { b.m(V.xanh).h(s - 1.35, s + 1.35, SAN + 2.5, SAN + 3.05, -.05, .05); B.hai(s, SAN + 2.775, 0, 1, 0, 2.7, .55, 'ten-' + g.id, .07); b.m(V.ong).th([s - 1, SAN + 3, 0], [s - 1, 20.1, 0], .05).th([s + 1, SAN + 3, 0], [s + 1, 20.1, 0], .05); }
    for (const s of [-60, 28.5]) { const t = rn ? d * (g.mep(s) - 1.0) : d * .12; b.m(V.xamD).h(s - .5, s + .5, SAN, SAN + 2, t - .06, t + .06, 2); vach([s - .5, t], [s + .5, t], SAN - .2, SAN + 2); B.t(s, SAN + 1.1, t - (rn ? d : -d) * .08, rn ? d : -d, 0, .86, 1.6, 'tru'); } }
  // 8. ten ga tren lam ngoai (hai ben), chu xanh
  yield* nghi(); for (const d of g.ngoai) { const s = g.id === 'ap' ? 6 : 3; B.t(s, 11.55, d * (F + .86), d, 0, 6.6, 1.65, 'chu-' + g.id, .35); }
  // 9. tang tret: nen, cot, dam ngang
  yield* nghi(); b.m(V.nen); g.nen.forEach(([a, c], i) => { const p = g.vat && !i ? [[-LG, a], [g.vat[0], a], [LG, g.vat[1]], [LG, c], [-LG, c]] : [[-LG, a], [LG, a], [LG, c], [-LG, c]]; sanDa(b, p, DN, -.4); R.dh.push([p, DN]); });
  yield* nghi(); for (let i = 0; i < 10; i++) { const s = (i - 4.5) * NH; b.m(V.btN).kh([[F - .8, 4.9], [F - .8, 5.55], [.8 - F, 5.55], [.8 - F, 4.9], [2.4 - F, 4.5], [F - 2.4, 4.5]], s - .5, s + .5); for (let j = 0; j < 4; j++) { const t = g.C[j], w = j % 3 ? .62 : .48; b.m(V.btN).h(s - w, s + w, -1, 3.7, t - w, t + w, 3); b.kh([[t + w, 3.7], [t + w + .75, 4.55], [t - w - .75, 4.55], [t - w, 3.7]], s - w, s + w); cot.push([s, t, w * 1.2, 4.6]); } }
  yield* nghi(); for (const [a, c] of [[g.nen[0][0], 1], [g.nen.at(-1)[1], -1]]) { if (g.id === 'ap' && c < 0) continue; b.m(V.sdt).h(-64, -46.6, DN - .02, .92, a + c * .02 - .1, a + c * .02 + .1, 2); vach([-64, a], [-46.6, a], -.3, 1); } b.m(V.vang).q([-LG + .1, DN + .02, LS[4] - .2], [-LG + .1, DN + .02, LS[4] + .2], [-64.6, DN + .02, LS[4] + .2], [-64.6, DN + .02, LS[4] - .2]); // rao soc do trang hai ben loi vao, gach dan loi
  // phong ky thuat tret op tam xam than, cua sat
  yield* nghi(); { const [a, c, d, e] = g.id === 'td' ? [8, 44, -9.6, -4.1] : giua ? [12, 52, -3.6, 3.6] : [10, 48, Math.max(-11.2, g.nen[0][0] + .7), -4.1]; b.m(V.than).h(a, c, DN, 4.5, d, e, 3); b.m(V.xam); for (let i = 0; i < 5; i++) for (const t of [d - .03, e + .03]) b.h(a + 4 + i * 7, a + 5.9 + i * 7, DN, 2.5, t - .02, t + .02, 2); for (let i = 0; i < 4; i++) for (const t of [d - .03, e + .03]) for (let j = 0; j < 6; j++) b.h(a + 7.2 + i * 7, a + 9.4 + i * 7, 2.9 + j * .16, 3.0 + j * .16, t - .03, t + .03); for (const [p, q] of [[[a, d], [c, d]], [[c, d], [c, e]], [[c, e], [a, e]], [[a, e], [a, d]]]) vach(p, q, -.5, 4.6); }
  // 10. hai dau hoi
  yield* nghi(); for (const h of [-1, 1]) { yield* nghi(); const X = d => h * (LG - d), kh = (p, d0, d1) => { const a = X(d0), c = X(d1); b.kh(p, Math.min(a, c), Math.max(a, c)); }, E = F + .15, cl = g.id === 'rc' ? -5.6 : -4.95, cr = g.id === 'rc' ? 7.45 : giua ? 4.2 : 4.95, /* chua lan Song Hanh chui duoi ga */ bx = (d0, d1, ...q) => b.h(Math.min(X(d0), X(d1)), Math.max(X(d0), X(d1)), ...q);
    b.m(V.than); for (const t of [cl, cr]) { bx(.15, 1.85, -.8, 4.8, t - .95, t + .95, 3); cot.push([X(1), t, 1, 4.8]); }
    b.m(V.bt); kh([[E, 5.95], [E, 7.12], [-E, 7.12], [-E, 5.95], [1 - E, 5.12], [cl - 1.15, 4.72], [cl + 1, 4.72], [cl + 2.2, 5.05], [(cl + cr) / 2, 5.3], [cr - 2.2, 5.05], [cr - 1, 4.72], [cr + 1.15, 4.72], [E - 1, 5.12]], -.1, 1.15);
    const w = giua ? 9.4 : 5.5, ci = giua ? 4.4 : 3.95; b.m(V.bt); for (const t of [-ci, ci]) { bx(.2, 1.15, 7.05, 9.2, t - .5, t + .5, 3); vach([X(.7), t - .5], [X(.7), t + .5], SANH, 9.6); } kh(giua ? [[w, 10.1], [w, 11], [-w, 11], [-w, 10.1], [-ci - 1.3, 9.75], [-ci - .5, 9.15], [-ci + .5, 9.15], [-ci + 1.1, 9.75], [ci - 1.1, 9.75], [ci - .5, 9.15], [ci + .5, 9.15], [ci + 1.3, 9.75]] : [[w, 9.95], [w, 11], [-w, 11], [-w, 9.95], [-ci - .5, 9.15], [-ci + .5, 9.15], [-ci + 1.1, 9.75], [ci - 1.1, 9.75], [ci - .5, 9.15], [ci + .5, 9.15]], .15, 1.2);
    for (const d of [1, -1]) { const te = g.mep(h * LG); b.m(V.bt); bx(.15, .75, 7.05, 12.95, d * (te - .95), d * (te - .4), 3); // cot manh ngoai, dam dau san ke
      const a = giua ? 9.15 : Math.abs((d > 0 ? g.kn : g.kb)(h * LG)), t0 = Math.min(d * a, d * (te - .02)), t1 = Math.max(d * a, d * (te - .02)); bx(-1.5, .5, 12.95, SAN - .025, t0, t1); if (!giua) R.di.push([X(.6), (t0 + t1) / 2, X(-1.4), (t0 + t1) / 2, (t1 - t0) / 2, SAN, SAN]); rao(R, [[X(-.2), SAN - .02, d * (te - .12)], [X(-1.42), SAN - .02, d * (te - .12)], [X(-1.42), SAN - .02, d * (a + .1)], [X(-.2), SAN - .02, d * (a + .1)]], { m: V.xam }); if (!giua) { b.m(V.xamD).h(Math.min(X(-1.3), X(.1)), Math.max(X(-1.3), X(.1)), SAN, SAN + 1.5, d * (a + .22) - .04, d * (a + .22) + .04); } }
    if (giua) { const a = g.kb(h * LG), c = g.kn(h * LG); b.m(V.bt); bx(-1.5, .5, 12.5, SAN - .025, a, c); R.di.push([X(.6), (a + c) / 2, X(-1.42), (a + c) / 2, (c - a) / 2, SAN, SAN]); rao(R, [[X(-.1), SAN, a + .1], [X(-1.42), SAN, a + .1], [X(-1.42), SAN, c - .1], [X(-.1), SAN, c - .1]], { m: V.xam }); b.m(V.vach).h(Math.min(X(6), X(2)), Math.max(X(6), X(2)), SAN, SAN + 2.7, -1.5, 1.5, 2); for (const t of [-1.5, 1.5]) vach([X(6), t], [X(2), t], SAN - .2, SAN + 2.7); for (const d of [6, 2]) vach([X(d), -1.5], [X(d), 1.5], SAN - .2, SAN + 2.7); }
    vach([X(1.15), -g.mep(h * LG)], [X(1.15), g.mep(h * LG)], SANH - .2, 8.1); rao(R, [[X(.12), 7.12, -g.mep(h * LG) + .1], [X(.12), 7.12, -ci - .5]], { m: V.xam, h: 1 }); rao(R, [[X(.12), 7.12, ci + .5], [X(.12), 7.12, g.mep(h * LG) - .1]], { m: V.xam, h: 1 }); rao(R, [[X(.12), 7.12, .5 - ci], [X(.12), 7.12, ci - .5]], { m: V.xam, h: 1 }); // ladder long
    { const s = X(-.75), t = g.mep(h * LG) - .55; b.m(V.ong); for (const e of [-.22, .22]) b.th([s, SAN, t + e], [s, 18.6, t + e], .05); for (let y = SAN + .3; y < 18.5; y += .32) b.h(s - .02, s + .02, y - .015, y + .015, t - .22, t + .22, 12); for (let y = SAN + 2.2; y < 18.6; y += .8) b.ong(Array.from({ length: 9 }, (_, i) => [s + h * Math.sin(i / 8 * Math.PI) * .7, y, t - .36 + .72 * i / 8]), .02, 4); for (const i of [2, 4, 6]) b.th([s + h * Math.sin(i / 8 * Math.PI) * .7, SAN + 2.2, t - .36 + .72 * i / 8], [s + h * Math.sin(i / 8 * Math.PI) * .7, 18.6, t - .36 + .72 * i / 8], .03); }
    b.m(V.xanh); { const s = X(-.16); b.h(Math.min(s, X(0)), Math.max(s, X(0)), 5.72, 6.72, -2.35, 2.35); B.t(s + h * .025, 6.22, 0, 0, -h, 4.6, .93, 'ten-' + g.id, .8); } }
  // 11. loi len chinh dau tay: thang bo giua, hai thang cuon, thang may kinh
  yield* nghi(); { const c = LS[4]; thang(R, [-63.2, c], [LS[1], c], DN, SANH, 2.5, { dot: 2, lc: 1.5, chan: -.2, tayGiua: 1, mr: V.inox, hong: V.xamD }); for (const d of g.id === 'rc' ? [-1] : [-1, 1]) cuon(R, [-64.4, c + d * 2.35], [LS[1], c + d * 2.35], DN, SANH);
    for (const [p, q] of [[LS[2], c - 2.97], [c - 1.73, c - 1.31], [c + 1.31, Math.min(c + 1.73, LS[3])], [c + 2.97, LS[3]]]) if (q > p + .05) { const s = LS[1] - .06; b.m(V.inox).h(s - .03, s + .03, SANH - .02, SANH + 1.02, p, q, 2); vach([s, p], [s, q], SANH - .3, SANH + 1.1); } // bịt khe giữa thang bộ, thang cuốn và mép lỗ
    rao(R, [[LS[0], SANH, LS[2]], [LS[1], SANH, LS[2]]], { m: V.inox, song: 0 }); rao(R, [[LS[0], SANH, LS[3]], [LS[1], SANH, LS[3]]], { m: V.inox, song: 0 }); rao(R, [[LS[0], SANH, LS[2]], [LS[0], SANH, LS[3]]], { m: V.inox, song: 0 }); for (const t of [LS[2], LS[3]]) k.q([LS[0], SANH + .1, t], [LS[1], SANH + .1, t], [LS[1], SANH + .9, t], [LS[0], SANH + .9, t]);
    const tm = g.id === 'rc' ? -6.9 : giua ? -7.2 : -7; thangMay(R, -60.5, -58.3, tm, tm + 2.2, DN, 5.5); b.m(V.than).h(-61.5, -57.3, DN, 4.5, tm - 1.6, tm - .3, 3); b.m(V.den).h(-65.1, -64.98, 3.5, 4.3, c - 1.75, c + 1.75); B.hai(-65.04, 3.9, c, 0, -1, 3.4, .78, 'chi', .08); b.m(V.xamD).th([-65.04, 4.3, c - 1.4], [-65.04, 5.2, c - 1.4], .06).th([-65.04, 4.3, c + 1.4], [-65.04, 5.2, c + 1.4], .06);
    const q = [-68.6, g.id === 'rc' ? -9 : -7.6]; b.m(V.xamD).h(q[0] - .32, q[0] + .32, -.2, .5, q[1] - .55, q[1] + .55); b.m(V.xanh).h(q[0] - .13, q[0] + .13, .5, 2.75, q[1] - .5, q[1] + .5); B.hai(q[0], 1.7, q[1], 0, 1, .94, 1.95, 'tru', .15, .6); cot.push([q[0], q[1], .5, 2.7]); }
  // 12. hang rao thep doc mep nen, bai xe may duoi ga
  yield* nghi(); { const a = g.nen[0][0] + .25, c = g.nen.at(-1)[1] - .25; rao(R, g.vat ? [[-46, DN, a], [g.vat[0], DN, a], [LG - 3, DN, lerp(a, g.vat[1] + .25, (LG - 3 - g.vat[0]) / (LG - g.vat[0]))]] : [[-46, DN, a], [LG - 3, DN, a]], { m: V.xam, h: 1, b: .22 }); if (g.id !== 'ap') rao(R, [[-46, DN, c], [LG - 3, DN, c]], { m: V.xam, h: 1, b: .22 }); const t = g.id === 'td' ? 7 : g.id === 'ap' ? -7 : 9.2; for (let i = 0; i < 44; i++) { const s = -38 + i * .72; if (Math.abs(((s / NH + .5) % 1 + 1) % 1 - .0) < .05) continue; R.xe.push([s, t + (i % 5) * .04, .12, i % 9 ? .993 : -.993, DN + .01]); } b.m(V.trang); for (let i = 0; i < 6; i++) b.h(-38.5 + i * 6.4, -38.4 + i * 6.4, DN + .02, DN + .03, t - 1.1, t + 1.1, 2); B.hai(-39.6, 2.6, t, 0, 1, 1.9, .53, 'xe', .05); b.m(V.xamD).h(-39.65, -39.55, DN, 2.9, t - 1.05, t - .97).h(-39.65, -39.55, DN, 2.9, t + .97, t + 1.05).h(-39.63, -39.57, 2.33, 2.87, t - 1, t + 1); }
  // 13. cau di bo, nha xe phia nam duong
  yield* nghi(); for (const q of CB) { yield* nghi(); cauBo(R, q.P, q.tru, q.nga, F, g.id); }
  yield* nghi(); if (g.id === 'td') nhaXe(R, 12, 72, 72.7, 83.5, 78.1, 9); if (g.id === 'rc') nhaXe(R, -104, -62.8, 90, 115, 102.5, 14);
  return R;
}
// nha xe mai ton trang hai doc, cot thep, tuong lung thap
function nhaXe(R, s0, s1, t0, t1, tn, nx) {
  const { b } = R, ye = 2.9, yn = ye + (t1 - t0) * .075, n = Math.round((s1 - s0) / 6); b.m(V.nen).h(s0, s1, -.3, .09, t0, t1, 2); R.di.push([s0, (t0 + t1) / 2, s1, (t0 + t1) / 2, (t1 - t0) / 2, .09, .09]); const fr = [[s0 - .4, 0, 0, 1, s0, 0], [s1 + .4, 0, 0, 1, s1, 0]]; b.m(M2.maiT).quet(fr, [[t1 + .5, ye], [tn, yn], [t0 - .5, ye]]); b.m(V.maiD).quet(fr, [[t0 - .5, ye - .05], [tn, yn - .05], [t1 + .5, ye - .05]]); b.m(V.khung).kh([[t1 + .52, ye - .2], [t1 + .52, ye + .04], [t1 + .46, ye + .04], [t1 + .46, ye - .2]], s0 - .4, s1 + .4).kh([[t0 - .46, ye - .2], [t0 - .46, ye + .04], [t0 - .52, ye + .04], [t0 - .52, ye - .2]], s0 - .4, s1 + .4); // diềm hai mặt
  for (let i = 0; i <= n; i++) { const s = lerp(s0 + .2, s1 - .2, i / n); b.m(V.xam); for (const t of [t0 + .2, tn, t1 - .2]) { b.h(s - .07, s + .07, -.1, t === tn ? yn - .1 : ye - .08, t - .07, t + .07, 3); if (i % 2 === 0) R.cot.push([s, t, .15, 3]); } b.th([s, ye - .16, t0 + .2], [s, yn - .16, tn], .08, .16).th([s, yn - .16, tn], [s, ye - .16, t1 - .2], .08, .16); if (i < n) { b.m(V.dl); const x = s + 3; for (const t of [(t0 + tn) / 2, (t1 + tn) / 2]) b.h(x - .6, x + .6, (ye + yn) / 2 - .22, (ye + yn) / 2 - .16, t - .06, t + .06, 1); } }
  b.m(V.trang).h(s0, s1, -.2, 1.1, t1 - .1, t1 + .05); R.va.push([s0, t1, s1, t1, -.3, 1.2]); b.m(V.xanh); for (const t of nx > 10 ? [t0 + 4, tn - 3, tn + 3, t1 - 3.4] : [t0 + 2.4, t1 - 2.6]) for (let i = 0; i < nx * 2; i++) { const s = s0 + 3 + i * (s1 - s0 - 6) / (nx * 2) + (i % 3) * .2; R.xe.push([s, t, .1, i % 7 ? .995 : -.995, .1]); }
}
const M2 = { maiT: M('#e2e4e3', 2, 25) };

// ---- dam can, tru, lan can, day dien cua tuyen tu x = 1345
// tru: [ly trinh theo RT[0], lech ngang] hoac [ly trinh, cot 1, cot 2] khi hai duong tach xa; da ne long duong OSM
const TRU = [[-156, 0], [-120, 0], [-84, 0], [93, 0], [120, 0], [156, 0], [192, 0], [228, 0], [264, 0], [300, 0], [336, 0], [372, 0], [408, 0], [457, 3], [480, 0], [516, 0], [565, 3], [601, 0], [637, 0], [673, 0], [709, 0], [745, 0], [781, 0], [817, 0], [853, 0], [889, 0], [925, 0], [961, 0], [997, 0], [1033, 0], [1069, 0], [1105, 0], [1141, 0], [1177, 0], [1213, 0], [1249, 0], [1285, 0], [1321, 0], [1357, 0], [1393, 0], [1429, 0], [1465, 0], [1501, 0], [1537, 0], [1573, 0], [1609, 0], [1645, 0], [1681, 0], [1717, 0], [1753, 0], [1789, 0], [1825, 0], [1861, 0], [1897, 0], [1933, 0], [1969, 0], [2151, 0], [2187, 0], [2223, 0], [2259, 0], [2295, 0], [2331, 0], [2367, 0], [2403, 0], [2439, 0], [2488, 0], [2524, 0], [2560, 0], [2596, 0], [2632, 0], [2668, 0], [2704, 0], [2740, 0], [2776, 0], [2812, 0], [2848, 0], [2884, 0], [2920, 0], [2962, 0], [2998, 0], [3034, 0], [3070, 0], [3106, 0], [3142, 0], [3178, 0], [3214, 0], [3250, 0], [3283, 0], [3319, 0], [3355, 0], [3391, 0], [3427, 0], [3463, 0], [3499, 0], [3535, 0], [3571, 0], [3726, 0], [3762, 0], [3801, 0], [3837, 0], [3873, 0], [3909, 0], [3945, 0], [3981, 0], [4017, 0], [4053, 0], [4089, 0], [4125, 0], [4161, 0], [4197, 0], [4233, 0], [4269, 0], [4305, 0], [4341, 0], [4377, 0], [4413, 0], [4449, 0], [4485, 0], [4521, 0], [4557, 0], [4593, 0], [4629, 0], [4665, 0], [4701, 0], [4737, 0], [4773, 0], [4809, 0], [4845, 0], [4881, 0], [4917, 0], [4953, 0], [4989, 0], [5019, 0], [5055, 0], [5091, 0], [5127, 0], [5163, 0], [5199, 0], [5235, 0], [5271, 0], [5307, 0], [5343, 0], [5379, 0], [5415, 0], [5451, 0], [5487, 0], [5523, 0], [5559, 0], [5595, 0], [5631, 0], [5667, 0], [5703, 0], [5739, 0], [5775, 0], [5811, 0], [5847, 0], [5883, 0], [5919, 0], [6101, 0], [6137, 0], [6173, 0], [6209, 0], [6245, 0], [6281, 0], [6317, 0], [6353, 0], [6389, 0], [6425, 0], [6461, 0], [6497, 0], [6533, 0], [6569, 0], [6605, 0], [6641, 0], [6677, 0], [6713, 0], [6749, 0], [6785, 0], [6821, 0], [6857, 0], [6893, 0], [6929, 0], [6965, 0], [7001, 0], [7037, 0], [7073, 0], [7109, 0], [7145, 0], [7181, 0], [7217, 0], [7253, 0], [7289, 0], [7325, 0], [7361, 0], [7397, 0], [7433, 0], [7469, 0], [7505, 0], [7541, 0], [7577, 0], [7613, 0], [7649, 0], [7685, 0], [7842, 0], [7878, 0], [7914, 0], [7950, 0], [7986, 0], [8022, 0], [8058, 0], [8094, 0], [8130, 0], [8166, 0], [8202, 0], [8238, 0], [8274, 0], [8310, 0], [8346, 0], [8382, 0], [8418, 0], [8454, 0], [8490, 0], [8516, 0], [8552, 0], [8588, 0], [8624, 0], [8660, 0], [8696, 0], [8732, 0], [8768, 0], [8804, 0], [8840, 0], [8876, 0], [8912, 0], [8952, 0], [8988, 0], [9024, 0], [9060, 0], [9096, 0], [9132, 0], [9168, 0], [9204, 0], [9240, 0], [9276, 0], [9312, 0], [9348, 0], [9384, 0], [9420, 0], [9456, 0], [9492, 0], [9528, 0], [9564, 0], [9600, 0], [9636, 0], [9672, 0], [9708, 0], [9744, 0], [9780, 0], [9816, 0], [9852, 0], [9888, 0], [9924, 0], [9960, 0], [9996, 0], [10032, 0], [10068, 0], [10104, 0], [10140, 0], [10176, 0], [10212, 0], [10248, 0], [10284, 0], [10320, 0], [10356, 0], [10392, 0], [10428, 0], [10464, 0], [10500, 0], [10535, 1], [10730, 0], [10766, 0], [10802, 0], [10838, 0], [10871, .2], [10904, -.8], [10929, -.8], [10960, -.8], [11004, -.8], [11041, -1.6], [11077, 0], [11113, 0], [11149, 0], [11185, 0], [11221, 0], [11257, 0], [11293, 0], [11329, 0], [11365, 0], [11401, 0], [11437, 0], [11473, 0], [11505, 0], [11541, 0], [11577, 0], [11613, 0], [11649, 0], [11685, 0], [11721, 0], [11757, 0], [11793, 0], [11829, 0], [11865, -3.5, 3.5], [11901, -4.6, 4.6], [11934, -4, 5.2], [11970, -3.7, 5.7], [12006, -3.7, 5.7], [12042, -3.7, 5.7], [12078, -3.6, 5.6], [12114, -3.7, 5.7], [12150, -2.2, 6], [12183, -2.2, 6.2], [12386, -.7, 5.1], [12426, .9, 3.5], [12458, 1], [12494, 0], [12530, 0], [12566, 0], [12602, 0], [12638, 0], [12674, 0], [12710, 0], [12746, 0], [12782, 0], [12818, 0], [12854, 0], [12890, 0], [12926, 0], [12962, 0], [12998, 0], [13034, 0], [13070, 0], [13106, 0], [13142, 0], [13345, 0], [13381, 0], [13417, 0], [13453, 0], [13489, 0], [13525, 0], [13561, 0], [13597, 0], [13633, 0], [13669, 0], [13705, 0], [13741, 0], [13776, 0]];
const GAS = [[8, 'st'], [2066, 'dq'], [3641, 'cnc'], [6016, 'tdc'], [7757, 'bth'], [9152, 'pl'], [10624, 'rc'], [12281, 'ap'], [13239, 'td']], TACH = 5.6; // ly trinh tam ba ga; hai ray cach hon TACH thi moi ray mot mang
const trongGa = s => GAS.some(q => Math.abs(s - q[0]) < LG - 1);
let TU = null;
function napTuyen(K) { // lay mau tim tuyen moi 8 m: [x, z, ux, uz, khoang cach toi ray kia (sang phai)]
  if (TU) return TU; napRay(K); const [l, o] = RT, cum = [-(W.q2?.keo || 0)]; /* ly trinh 0 la dau tuyen trong meta.json, doan keo them qua ga Suoi Tien la so am */ for (let i = 1; i < l.length; i++) cum.push(cum[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); let h = 1; const P = s => { while (h > 1 && cum[h - 1] > s) h--; while (h < cum.length - 1 && cum[h] < s) h++; const t = (s - cum[h - 1]) / (cum[h] - cum[h - 1] || 1), a = l[h - 1], b = l[h]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  const at = s => { const p = P(s), a = P(s - 6), b = P(s + 6), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let m = 1e9, q = 4; for (let j = 1; j < o.length; j++) { // tim ca duong: ket qua khong phu thuoc thu tu goi
 const c = o[j - 1], d = o[j], X = d[0] - c[0], Z = d[1] - c[1], t = kep(((p[0] - c[0]) * X + (p[1] - c[1]) * Z) / (X * X + Z * Z || 1), 0, 1), e = c[0] + X * t - p[0], f = c[1] + Z * t - p[1], D = Math.hypot(e, f); if (D < m) { m = D; q = -e * uz + f * ux; } } return [p[0], p[1], ux, uz, q]; };
  let cuoi = 8480; while (P(cuoi)[0] > METRO_TU) cuoi += 1; return TU = { at, cuoi };
}
const tim = q => [q[0] - q[3] * q[4] / 2, q[1] + q[2] * q[4] / 2]; // tim giua hai ray
const nuaMang = (h, o = 0) => [[h + .9 - o, 10.95 + o], [h + 1.8 - o, 11.12 + o], [h + 2.42 - o, 11.6 + o], [h + 2.68 - o, 12.3], [h + 2.68 - o, 12.95 - o], [h + 2.47 - o, 13.12 - o], [h + 2.47 - o, 13.95 - o], [h + 2.03 + o, 13.95 - o], [h + 2.03 + o, 12.35]];
const latP = p => p.map(q => [-q[0], q[1]]).reverse();
function doanTuyen(T, s0, s1, buoc) { // cac khuc lien tuc trong [s0, s1], bo long ga, tach theo mot mang / hai mang
  const cat = GAS.map(q => [q[0] - LG + .25, q[0] + LG - .25]), o = []; let a = null; const n = Math.max(1, Math.ceil((s1 - s0) / buoc)); const S = new Set(); for (let i = 0; i <= n; i++) S.add(lerp(s0, s1, i / n)); for (const c of cat) for (const v of c) if (v > s0 && v < s1) S.add(v); let cu = null;
  for (const s of [...S].sort((p, q) => p - q)) { const trong = cat.some(c => s > c[0] + .01 && s < c[1] - .01), q = T.at(s), doi = Math.abs(q[4]) > TACH; if (trong) { cu = a = null; continue; } if (!a || a.doi !== doi) { const m = { doi, p: [] }; if (a && cu) m.p.push(cu); o.push(m); a = m; } cu = [s, q]; a.p.push(cu); if (cat.some(c => Math.abs(s - c[0]) < .01)) cu = a = null; } return o.filter(q => q.p.length > 1);
}
function* dungDam(K, s0, s1) {
  const T = napTuyen(K), R = new Ra(), { b } = R, g0 = tim(T.at((s0 + s1) / 2)), wv = (x, z) => [x - g0[0], z - g0[1]];
  const D = doanTuyen(T, s0, s1, 8), nap = (f, p, dau) => bit(b, f, [...p, ...latP(p)], dau); // nap bit dau mang
  for (const { doi, p } of D) { const mang = doi ? [0, 1] : [2]; for (const m of mang) { yield* nghi(); const fr = p.map(([s, q]) => { const o = m === 2 ? q[4] / 2 : m ? q[4] : 0, c = wv(q[0] - q[3] * o, q[1] + q[2] * o); return [c[0], c[1], -q[3], q[2], s, 0]; }), H = p.map(([, q]) => m === 2 ? Math.abs(q[4]) / 2 : 0);
      b.m(V.btD).quet(fr, i => nuaMang(H[i])).quet(fr, i => latP(nuaMang(H[i]))).quet(fr, i => [[-H[i] - .9, 10.95], [H[i] + .9, 10.95]]); b.m(V.btT).quet(fr, i => [[H[i] + 2.03, 12.35], [-H[i] - 2.03, 12.35]]); nap(fr[0], nuaMang(H[0]), -1); nap(fr.at(-1), nuaMang(H.at(-1)), 1);
      for (const e of m === 2 ? [-1, 1] : [0]) { const ry = i => e * H[i]; b.m(V.ta).quet(fr, i => [[ry(i) + 1.2, 12.35], [ry(i) + 1.2, 12.62], [ry(i) - 1.2, 12.62], [ry(i) - 1.2, 12.35]]); for (const x of [-.72, .72]) b.m(V.rayS).quet(fr, i => [[ry(i) + x + .06, 12.62], [ry(i) + x + .06, 12.795], [ry(i) + x - .06, 12.795], [ry(i) + x - .06, 12.62]]); }
      if (m === 2) b.m(V.btT).quet(fr, () => [[.22, 12.35], [.22, 12.75], [-.22, 12.75], [-.22, 12.35]]); // mang cap giua
      b.m(V.xamN); for (const k of [-1, 1]) for (const y of [14.25, 14.6]) b.quet(fr, i => { const t = k * (H[i] + 2.25); return [[t + .03, y - .03], [t + .03, y + .03], [t - .03, y + .03], [t - .03, y - .03], [t + .03, y - .03]]; }); // lan can ong
      for (let i = 1; i < fr.length; i++) { yield* nghi(); const A = fr[i - 1], B = fr[i], L = B[4] - A[4], n = Math.max(1, Math.round(L / 2.7)); for (let j = 0; j < n; j++) for (const k of [-1, 1]) { const e = j / n, t = k * (lerp(H[i - 1], H[i], e) + 2.25), x = lerp(A[0] + A[2] * t, B[0] + B[2] * t, e), z = lerp(A[1] + A[3] * t, B[1] + B[3] * t, e); b.q([x - .03, 13.95, z + .03], [x + .03, 13.95, z + .03], [x + .03, 14.62, z + .03], [x - .03, 14.62, z + .03]).q([x + .03, 13.95, z - .03], [x - .03, 13.95, z - .03], [x - .03, 14.62, z - .03], [x + .03, 14.62, z - .03]).q([x + .03, 13.95, z - .03], [x + .03, 14.62, z - .03], [x + .03, 14.62, z + .03], [x + .03, 13.95, z + .03]).q([x - .03, 13.95, z + .03], [x - .03, 14.62, z + .03], [x - .03, 14.62, z - .03], [x - .03, 13.95, z - .03]); } } } }
  // day tiep xuc lien ca trong ga
  { const n = Math.ceil((s1 - s0) / 16), Q = Array.from({ length: n + 1 }, (_, i) => T.at(lerp(s0, s1, i / n))); b.m(V.cap); for (const e of [0, 1]) for (const [y, r] of [[17.35, .018], [18.25, .022]]) for (let i = 1; i <= n; i++) { const A = Q[i - 1], B = Q[i], a = wv(A[0] - A[3] * A[4] * e, A[1] + A[2] * A[4] * e), c = wv(B[0] - B[3] * B[4] * e, B[1] + B[2] * B[4] * e); b.th([a[0], y, a[1]], [c[0], y, c[1]], r * 2, r * 2); } }
  for (const t of TRU) { yield* nghi(); if (t[0] < s0 || t[0] >= s1 || trongGa(t[0])) continue; const q = T.at(t[0]), c = wv(...tim(q)), h = Math.abs(q[4]) / 2, ux = -q[3], uz = q[2], W2 = (s, y, o) => [c[0] + q[2] * s + ux * o, y, c[1] + q[3] * s + uz * o]; b.dat(c[0], c[1], q[2], q[3]);
    if (t.length < 3) truDam(R, b, c, q, t[1], Math.max(2.9, h + 1.05)); else { b.m(V.bt); const w = h + 1.7; b.kh([[w, 9.9], [w, 10.94], [-w, 10.94], [-w, 9.9], [t[1] - 1.7, 9.3], [t[2] + 1.7, 9.3]], -1, 1); for (const o of [t[1], t[2]]) { const f = b.n, n = 16; for (const y of [-7, 9.4]) for (let i = 0; i <= n; i++) { const a = i / n * TAU; b.v(Math.cos(a) * .95, y, o + Math.sin(a) * .95, Math.cos(a), 0, Math.sin(a), a, y); } for (let i = 0; i < n; i++) b.I.push(f + i, f + i + n + 1, f + i + n + 2, f + i, f + i + n + 2, f + i + 1); const p = W2(0, 0, o); R.cot.push([p[0], p[2], 1.05, 9.3]); } }
    // khung treo day: ong goc tron vat hai ray
    { const o = h + 2.32, y = 18.75, r = 1.1; b.m(V.ongN); const cung = [[0, 13.9, -o]]; for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; cung.push([0, y - r + Math.sin(a) * r, -o + r - Math.cos(a) * r]); } b.ong([...cung, ...cung.slice().reverse().map(v => [0, v[1], -v[2]])], .11, 7); for (const e of [-h, h]) { b.m(V.xamN).th([0, y - .05, e], [0, 18.2, e], .05).th([0, 18.3, e], [0, 17.45, e + .5], .035).th([0, 17.45, e + .5], [0, 17.38, e], .03); b.m(V.do).h(-.05, .05, 18.35, 18.55, e - .05, e + .05, 3); } for (const e of [-1, 1]) b.m(V.xamN).h(-.18, .18, 13.94, 14.02, e * o - .18, e * o + .18, 2); } b.dat(); }
  const m = new THREE.Mesh(yield* b.luoiDan(), THAN); m.castShadow = m.receiveShadow = true; m.position.set(g0[0], 0, g0[1]); return { o: m, rails: [], cot: R.cot.map(c => [c[0] + g0[0], c[1] + g0[1], c[2], c[3]]), den: [] };
}
function truDam(R, b, c, q, lech, w) { // cot tron loe dan thanh xa mu chu nhat
  b.m(V.bt); loe(b, [[-7, 1.08, 1.08, 2], [6.9, 1.08, 1.08, 2], [8, 1.3, 1.1, 2.4], [9.1, w * .72, 1.2, 4], [10.05, w, 1.25, 9], [10.94, w, 1.25, 12]], j => lech * (j < 3 ? 1 : j === 3 ? .5 : 0));
  const x = c[0] - q[3] * lech, z = c[1] + q[2] * lech; R.cot.push([x, z, 1.2, 8.5]);
}

// ---- canh xa: khoi nhe, lui vao trong hinh gan 6-10 cm; tu an khi hinh gan dang co trong canh
// cờ hiện tự tính. Lõi cất rồi trả lại visible quanh lúc biên dịch shader: đang bị che theo luật mà nhận false thì bỏ qua, không thì khối tắt luôn
const tuAn = (x, che) => { let v = true; Object.defineProperty(x, 'visible', { configurable: true, get: () => v && !che(), set: a => { if (a || !che()) v = a; } }); return x; };
const anKhi = (x, giu) => tuAn(x, () => !!(giu.o && giu.o.parent));
const luoiXa = (b, bong) => { const m = new THREE.Mesh(b.luoi(), THAN); m.castShadow = !!bong; m.receiveShadow = true; return m; };
const XA = { lam: M('#b4b8ba', 7, 33, 0, 60), tang: M('#4b4f50', 0, 0, 0, 150), ho: M('#77736a', 0, 0, 0, 175), song: M('#8b9195', 0, 0, 0, 24), bong: M('#7b776e', 1, 0, 0, 96), la: M('#56603f', 0, 0, 0, 30) };
function xaGa(g) {
  const b = new Bo(), F = g.F, L = LG - .1, giua = g.ke === 'giua', fr = [-L, -43.75, 43.75, L].map(s => [s, 0, 0, 1, s, 0]), e = s => g.mai - .08 - (g.F - g.mep(s)), n = 5; for (const [k0, k1] of giua ? [[1, -1]] : [[1, 1.3 / g.mai], [-1.3 / g.mai, -1]]) { const P = (i, f) => Array.from({ length: n + 1 }, (_, j) => { const t = lerp(k0, k1, j / n) * e(f[0]); return [t, maiY(g, lerp(k0, k1, j / n) * g.mai) - .06]; }); b.m(V.mai).quet(fr, P, 1); b.m(V.maiD).quet(fr, (i, f) => P(i, f).map(q => [q[0], q[1] - .02]).reverse(), 1); }
  for (const k of [1, -1]) { const w = (m, p) => { const f = (i, r) => { const q = p.map(v => [v[0] + g.mep(r[0]) - F, v[1]]); return k > 0 ? q : latP(q); }; b.m(m).quet(fr, f); }; w(XA.lam, [[F - .2, 9.7], [F + .5, 11.5], [F - .1, 13.35]]); w(XA.lam, [[F, 15.55], [F + .4, 16.3], [g.mai - .8, 17.1]]); w(V.bt, [[F - .8, 5.0], [F - .08, 5.2], [F - .08, 7.05], [F - .4, 7.05]]); w(XA.tang, [[F - 2.8, SAN], [F - 2.8, 15.4]]); }
  for (const n of dsNhip(g)) { // tầng sảnh: nhịp hở và nhịp kín có ô kính cùng chỗ với bản gần, đêm sáng cùng kiểu
    const w = NH / 2 * n.ss, k = n.ben, q = (a, c, y0, y1, lui) => { const [p, r] = k > 0 ? [a, c] : [c, a], t = v => k * (g.mep(v) - lui); b.q([p, y0, t(p)], [r, y0, t(r)], [r, y1, t(r)], [p, y1, t(p)]); };
    if (n.loai === 0 || n.loai === 3) { b.m(XA.ho); q(n.s - w, n.s + w, 7.05, 9.7, .6); continue; }
    b.m(XA.song); q(n.s - w, n.s + w, 7.05, 9.72, .2); b.m(V.kinhS); for (const [a, c] of n.loai > 1 ? [[3, 9]] : [[1, 3], [6, 10]]) q(n.s + k * (a / 6 - 1) * w, n.s + k * (c / 6 - 1) * w, 7.62, 9.28, .15);
  }
  b.m(XA.bong).q([-L, 5.6, .9 - F], [L, 5.6, .9 - F], [L, 5.6, F - .9], [-L, 5.6, F - .9]); b.m(V.latS).q([-L, SAN - .1, .3 - F], [-L, SAN - .1, F - .3], [L, SAN - .1, F - .3], [L, SAN - .1, .3 - F]); b.m(V.bt); for (const h of [-1, 1]) for (const [y0, y1, w] of [[5.0, 7.05, F], [9.9, 13.5, F - .7]]) { const s = h * (LG - .2); b.h(Math.min(s, s - h * .8), Math.max(s, s - h * .8), y0, y1, -w, w); }
  for (let i = 0; i < 10; i++) for (const t of g.C) b.h((i - 4.5) * NH - .4, (i - 4.5) * NH + .4, -.5, 5.6, t - .4, t + .4, 3);
  for (const q of CAU[g.id] || []) { const c = (P, y0, y1, w, m) => b.m(m).quet(khungP(P, 0), [[w, y0], [w, y1], [-w, y1], [-w, y0], [w, y0]]); const Pd = q.P.slice(); { const n = Pd.length - 1, a = Pd[n - 1], e = Pd[n], l = Math.hypot(e[0] - a[0], e[1] - a[1]); Pd[n] = [e[0] + (e[0] - a[0]) / l * 1.3, e[1] + (e[1] - a[1]) / l * 1.3]; } c(Pd, 5.12, 6.58, 2.1, V.btC); c(Pd, 6.6, 6.8, 1.98, XA.la); c(Pd, 8.85, 9.3, 2.05, V.vomC); q.P.forEach((p, i) => { if (!i) return; const a = q.P[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]); for (const [j, d] of q.tru) if (j === i) { const x = a[0] + (p[0] - a[0]) * d / l, z = a[1] + (p[1] - a[1]) * d / l; b.m(V.bt).h(x - .35, x + .35, -.5, 5.3, z - .35, z + .35, 3); } });
    for (const o of q.nga) { const N = q.P[o.i], l = Math.hypot(o.e[0] - N[0], o.e[1] - N[1]), x = (o.e[0] - N[0]) / l, z = (o.e[1] - N[1]) / l, p = d => [N[0] + x * d, N[1] + z * d], d1 = Math.max(2.2, l - 16.6), A = p(1.8), B = p(d1), C = p(l); b.m(V.btT).th([A[0], 6.0, A[1]], [B[0], 6.0, B[1]], 2.3, .4).th([B[0], 6.0, B[1]], [C[0], -.1, C[1]], 2.2, .4); b.m(V.vomC).th([A[0], 9.0, A[1]], [B[0], 9.0, B[1]], 2.9, .4).th([B[0], 9.0, B[1]], [C[0], 2.8, C[1]], 2.9, .4); } }
  for (const [s0, s1, t0, t1, tn] of g.id === 'td' ? [[12, 72, 72.7, 83.5, 78.1]] : g.id === 'rc' ? [[-104, -62.8, 90, 115, 102.5]] : []) { const y = 2.8, yn = y + (t1 - t0) * .075; b.m(M2.maiT).quet([[s0, 0, 0, 1, s0, 0], [s1, 0, 0, 1, s1, 0]], [[t1, y - .3], [t1, y], [tn, yn], [t0, y], [t0, y - .3]]); }
  return b;
}
function xaDam(K, s0, s1) {
  const T = napTuyen(K), b = new Bo(), g0 = tim(T.at((s0 + s1) / 2)); for (const { doi, p } of doanTuyen(T, s0, s1, 34)) for (const m of doi ? [0, 1] : [2]) { const fr = p.map(([s, q]) => { const o = m === 2 ? q[4] / 2 : m ? q[4] : 0; return [q[0] - q[3] * o - g0[0], q[1] + q[2] * o - g0[1], -q[3], q[2], s, 0]; }), H = p.map(([, q]) => m === 2 ? Math.abs(q[4]) / 2 : 0); b.m(V.btD).quet(fr, i => { const h = H[i]; return [[-h - .9, 11.02], [h + .9, 11.02], [h + 2.55, 11.9], [h + 2.4, 13.9], [h + 2.1, 13.9], [h + 2.1, 12.3], [-h - 2.1, 12.3], [-h - 2.1, 13.9], [-h - 2.4, 13.9], [-h - 2.55, 11.9], [-h - .9, 11.02]]; }); }
  b.m(V.bt); for (const t of TRU) { if (t[0] < s0 || t[0] >= s1 || trongGa(t[0])) continue; const q = T.at(t[0]), c = tim(q), h = Math.abs(q[4]) / 2; b.dat(c[0] - g0[0], c[1] - g0[1], q[2], q[3]); for (const o of t.slice(1)) b.h(-.8, .8, -6, 9.4, o - .8, o + .8, 3); const w = t.length > 2 ? h + 1.6 : Math.max(2.8, h + 1); b.h(-1, 1, 9.4, 11, -w, w, 1); } b.dat(); const m = luoiXa(b, 1); m.position.set(g0[0], 0, g0[1]); return m;
}

// ---- di bo: mat san, bac, cau theo toa do that; cung luat voi deck() cua dilai.js: tra cao do cao nhat khong qua y + 0,6, ngoai thi null
const DIBO = {}; // id ga -> { x, z, r, o: dải [[x0, z0, ux, uz, dài, nửa rộng, y0, y1]...], d: đa giác [[x0, z0, x1, z1, y, [[x, z]...]]...] }
const trongDa = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
export function sanGa(x, z, y) {
  let b = null;
  for (const k in DIBO) {
    const g = DIBO[k]; if (Math.abs(x - g.x) > g.r || Math.abs(z - g.z) > g.r) continue;
    for (const q of g.o) {
      const X = x - q[0], Z = z - q[1], s = X * q[2] + Z * q[3]; if (s < -.02 || s > q[4] + .02) continue; // dung sai 2 cm o mach noi hai dai
      const t = Z * q[2] - X * q[3]; if (t > q[5] || t < -q[5]) continue;
      const h = q[6] + (q[7] - q[6]) * s / q[4]; if (h <= y + .6 && (b === null || h > b)) b = h;
    }
    for (const q of g.d) if (x > q[0] && z > q[1] && x < q[2] && z < q[3] && q[4] <= y + .6 && (b === null || q[4] > b) && trongDa(q[5], x, z)) b = q[4];
  }
  return b;
}
const napDi = (g, R) => {
  const o = R.di.map(d => { const a = g.Q(d[0], d[1]), c = g.Q(d[2], d[3]), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || .01; return [a[0], a[1], (c[0] - a[0]) / l, (c[1] - a[1]) / l, l, d[4], d[5], d[6]]; });
  const d = R.dh.map(([p, y]) => { const v = p.map(q => g.Q(q[0], q[1])), X = v.map(q => q[0]), Z = v.map(q => q[1]); return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z), y, v]; });
  DIBO[g.id] = { x: g.x, z: g.z, r: 175, o, d };
};

// ---- so lieu cho phan choi: cung khuon STA.vt / STA.tc (f, L, W2) va GA cua dilai.js (cua, di, den)
// cua: cho dung mua ve o tang tret va mieng thang ngoai duong; di / den: [ray, t giua, |s| lon nhat, t nho, t lon] cua ke di Suoi Tien (ray 0) va ke ve Ben Thanh (ray 1)
export const GA = TR.map(g => { const c = g.ke === 'giua' ? { di: [0, 3.4, 60, 1.95, 4.35], den: [1, -3.4, 60, -4.35, -1.95] } : { di: [0, 5.6, 60, 4.45, +(g.F - 4.35).toFixed(2)], den: [1, -5.6, 60, +(4.35 - g.F).toFixed(2), -4.45] }, o = LOSANH(g)[4], ng = CAU[g.id].flatMap(q => q.nga.map(n => { const N = q.P[n.i], l = Math.hypot(n.e[0] - N[0], n.e[1] - N[1]); return [+(n.e[0] + (n.e[0] - N[0]) / l * 1.4).toFixed(1), +(n.e[1] + (n.e[1] - N[1]) / l * 1.4).toFixed(1)]; }));
  return { id: g.id, ten: g.ten, ngan: g.ngan, x: g.x, z: g.z, u: g.u, ke: g.ke, f: { o: [g.x, g.z], u: g.u, v: [-g.u[1], g.u[0]], Q: g.Q, V: g.V }, L: LG * 2, W2: g.F, san: { y: SAN, sanh: SANH, ray: RAY, ...c }, cua: [[-66, o], ...ng], ve: [[(g.id === 'ap' ? -39 : -46.5) + 4, 4.2], [(g.id === 'ap' ? -39 : -46.5) + 4, -4.2]] }; });

// goi sau buildMetro, truoc new Traffic: tau.js doc STA[id] = { f, L, W2, ben (cua tau mo ben nao: -1 phai, 1 trai), veCua(c0, c1) };
// GA[].tim = tim hai ray theo s cho dilai.js; W.q2.hetRay = cho dam can het, tau chi chay toi do
export function dangKyGa(STA, W) {
  napRay({ W }); GA.forEach((g, i) => { const q = TR[i]; g.tim = q.ray; STA[g.id] = { f: g.f, L: g.L, W2: g.W2, ben: q.ke === 'giua' ? 1 : -1, veCua: (a, b) => q.veCua?.(a, b) }; });
  W.q2.hetRay = napTuyen({ W }).at(DAM[0][0]).slice(0, 2); dangKyNgam(STA, W); // ba ga ngầm Bến Thành, Nhà hát, Ba Son
}

// ---- danh sach moc
const diem = (g, l) => l.map(d => [...g.Q(d[0], d[1]), ...d.slice(2)]);
// xe may gui: dung lai mau xe tay ga cua loi, chi hien khi tam nhin gan bai
let XEG = null, XEM = null; const MAUX = ['#c22a22', '#1e2023', '#e9e9e6', '#2a4f8f', '#7d8388', '#1d5b4a', '#b8b2a4', '#5b1f26'].map(h => new THREE.Color(h));
function xeGui(g, xe) { XEG ||= scooter(0, 0).geo(); XEM ||= tintMat(); const m = new THREE.InstancedMesh(XEG, XEM, xe.length), a = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), k = new THREE.Vector3(1, 1, 1); let S = 0, T = 0;
  xe.forEach(([s, t, c, d, y], i) => { S += s; T += t; m.setMatrixAt(i, a.compose(p.set(s, y, t), q.setFromEuler(e.set(0, Math.atan2(c, d), .06)), k)); m.setColorAt(i, MAUX[(i * 7 + (i >> 2)) % 8]); }); m.receiveShadow = true; const [x, z] = g.Q(S / xe.length, T / xe.length), F = U.uLampQR?.value ?? { w: 0 };
  return tuAn(m, () => F.w >= .5 && Math.hypot(F.x - x, F.y - z) >= 150); }
let am = 0;
const mocGa = TR.map(g => { const giu = {}; return { id: 'ga-' + g.id, x: g.x, z: g.z, r: 150,
  xa(K) { napRay(K); mauChung(); mauGa(g); if (!am) { am = 1; lien(dungGa(g)).b.luoi(); } /* dung thu mot lan luc tai cho may ao kip toi uu, luc choi khong giat */ const m = luoiXa(xaGa(g), 1); m.position.set(g.x, 0, g.z); m.rotation.y = Math.atan2(-g.u[1], g.u[0]); return anKhi(m, giu); },
  *gan(K) { napRay(K); const R = yield* dungGa(g), o = new THREE.Group(); o.position.set(g.x, 0, g.z); o.rotation.y = Math.atan2(-g.u[1], g.u[0]); const m = new THREE.Mesh(yield* R.b.luoiDan(), THAN), k = new THREE.Mesh(yield* R.k.luoiDan(1), KINH), b = new THREE.Mesh(R.g.luoi(), BANG); m.castShadow = m.receiveShadow = b.receiveShadow = true; k.renderOrder = 2; o.add(m, b, k, xeGui(g, R.xe), ...canhCua(g)); giu.o = o; napDi(g, R);
    const den = []; for (const s of [-60, -36, -12, 12, 36, 60]) for (const t of [-g.F * .6, g.F * .6]) den.push([...g.Q(s, t), 13, [255, 236, 205], 4.6]); for (const q of CAU[g.id]) for (const n of q.nga) den.push([...g.Q(...n.e), 9, [255, 240, 215], 2.6]);
    return { o, rails: R.va.map(v => [...g.Q(v[0], v[1]), ...g.Q(v[2], v[3]), v[4], v[5]]), cot: diem(g, R.cot), den }; } }; });
const DAM = []; { const M0 = -166, M1 = 8480, n = 19; for (let i = 0; i < n; i++) DAM.push([M0 + (M1 - M0) * i / n, M0 + (M1 - M0) * (i + 1) / n]); } /* tu ga Suoi Tien ve Phuoc Long */ { const M0 = 8480, M1 = 13780, n = 12; for (let i = 0; i < n; i++) DAM.push([M0 + (M1 - M0) * i / n, M0 + (M1 - M0) * (i + 1) / n]); }
const TAMDAM = [[10641, -8478], [10333, -8159], [10040, -7816], [9765, -7453], [9423, -7156], [9034, -6920], [8644, -6685], [8254, -6452], [7862, -6220], [7471, -5988], [7080, -5755], [6690, -5521], [6319, -5258], [6051, -4892], [5830, -4495], [5608, -4097], [5387, -3700], [5165, -3302], [4943, -2905], [4733, -2510], [4571, -2102], [4473, -1671], [4396, -1236], [4282, -814], [4054, -448], [3709, -193], [3295, -52], [2862, 31], [2428, 117], [1995, 200], [1561, 283]]; // tam tung doan, doi lai theo tuyen that khi nap
const mocDam = DAM.map(([a, c], i) => { const giu = {}, cu = DAM.length - 1, o = { id: 'metro-' + (i < 19 ? 13 + i : i - 18), x: TAMDAM[i][0], z: TAMDAM[i][1], r: 235, xa(K) { const T = napTuyen(K), m = xaDam(K, a, i === cu ? T.cuoi : c); return anKhi(m, giu); }, *gan(K) { const T = napTuyen(K), R = yield* dungDam(K, a, i === cu ? T.cuoi : c); giu.o = R.o; return R; } }; return o; });
export default [...mocGa, ...mocDam];
export const _thu = { TR, TRU, LOKE, LOSANH, CAU, DAM, napTuyen, dungGa, Ra, cauBo, rao, thang, cuon, nhaXe, Bo };
