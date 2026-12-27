// Cảnh xa quận 2 và vành ngoài: nền, nước, cầu, hộp nhà có cửa sổ, tán cây gộp, đèn đường. Luôn có trong cảnh.
// Dữ liệu: data/q2/xa.json + xa.bin (tools/q2/xa.mjs, định dạng ở THIET-KE.md mục 3.3). Thiếu tệp thì game chạy như chưa có cảnh xa.
// Ẩn hiện theo khối: ảnh uAn 64 x 64, mỗi khối một điểm (0 hiện, 1 ẩn). Lưới nhà và cây tự gom theo ô lớn 960 m, bộ đổ bóng đọc uAn từng đỉnh,
// nên khối chi tiết hiện ra không phải sửa bộ đệm nào.
import * as THREE from 'three';
import { W, ko, cuaLoi, trongMep, hash, at, inPoly, Day } from '../data.js';
import { U, patch } from '../materials.js';
import { fillPoly, waterMaterial } from '../ground.js';
import { surf } from '../props.js';
import { glowTex } from '../textures.js';

const K = 480, KL = 960, N0 = 30, HIEN = 63; // N0: độ lệch để số khối âm vào được ảnh 64 x 64 (nay i -12..27, j -26..19)
const NGOAI = [-9600, -17280, 18240, 15360]; // phải bằng NGOAI trong tools/q2/xa.mjs
// ô (63, 63) của uAn không bao giờ ẩn: phần ngoài vùng chơi
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const un = a => { const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 10, z / 10]); } return o; };
const { floor, min, max, hypot, round, abs } = Math;

// ---------- tải ----------
export async function taiXa() {
  if (/[?&](q2|xa)=0/.test(location.search)) return null;
  try {
    const lay = f => fetch(new URL('../../data/q2/' + f, import.meta.url)), [a, b] = await Promise.all([lay('xa.json'), lay('xa.bin')]);
    return a.ok && b.ok ? { ...await a.json(), bin: new Uint8Array(await b.arrayBuffer()) } : null;
  } catch { return null; }
}
// Gọi ngay sau loadData, trước mọi vật liệu: khối nào cảnh xa đã vẽ thì vành nhà giả của edge.js nhường chỗ
export function nhanXa(d) { if (!d || !W.q2) return null; W.q2.vanh = new Set(d.khoi.filter(k => k.n).map(k => ko(k.i, k.j))); W.q2.xa = d; return d; }

// ---------- màu nước theo vùng: ảnh nhỏ phủ cả thế giới, mỗi điểm một ô 160 m; quanh ô của lõi giữ màu của lõi ----------
export function anhNuoc(d) {
  const [x0, z0, x1, z1] = NGOAI, w = (x1 - x0) / 160, h = (z1 - z0) / 160, i0 = -x0 / 160, j0 = -z0 / 160, a = new Uint8Array(w * h * 4), xaL = new Map(), goc = [0x4f, 0x52, 0x38], NM = d.nuoc.map(([x, z, r, m]) => [x, z, r, parseInt(m.slice(1, 3), 16), parseInt(m.slice(3, 5), 16), parseInt(m.slice(5, 7), 16)]);
  for (const t of W.tiles) if (!t.tat) for (let p = -3; p <= 3; p++) for (let q = -3; q <= 3; q++) { const k = (t.j + j0 + q) * w + t.i + i0 + p, l = 160 * hypot(max(abs(p) - .5, 0), max(abs(q) - .5, 0)); if (!(xaL.get(k) <= l)) xaL.set(k, l); } // cách ô lõi gần nhất bao xa
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + .5) * (x1 - x0) / w, z = z0 + (j + .5) * (z1 - z0) / h; let s = 1e-9, c = [0x55 * s, 0x56 * s, 0x47 * s];
    for (const q of NM) { const e = ((x - q[0]) ** 2 + (z - q[1]) ** 2) / (q[2] * q[2]); if (e > 6) continue; const k = Math.exp(-e * 3) / (q[2] * q[2]) * 1e4; s += k; for (let t = 0; t < 3; t++) c[t] += q[3 + t] * k; }
    const t = min(1, max(0, ((xaL.get(j * w + i) ?? 500) - 160) / 340)); for (let k = 0; k < 3; k++) a[(j * w + i) * 4 + k] = goc[k] + (c[k] / s - goc[k]) * t; a[(j * w + i) * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(a, w, h); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, o: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) };
}

// ---------- bản đồ màu nền ----------
const NEN = { A: '#6c7050', B: '#827c70', C: '#7f7a70', D: '#7d796a', E: '#7f7c70', F: '#7c7b6c', G: '#6a6c48', H: '#8a867c' };
const LOP = [['a', '#76736c'], ['c2', '#92755a'], ['g', '#5c6838'], ['u', '#46532a']];
function anhNen(d, KH, duong, low, kr) {
  const i0 = min(...KH.map(k => k.i)), j0 = min(...KH.map(k => k.j)), i1 = max(...KH.map(k => k.i)) + 1, j1 = max(...KH.map(k => k.j)) + 1, X = i0 * K, Z = j0 * K, w = (i1 - i0) * K, h = (j1 - j0) * K, px = low ? 1536 : kr < 1 ? 2560 : 4096, s = px / w, c = document.createElement('canvas'); c.width = px; c.height = round(h * s);
  const g = c.getContext('2d', { alpha: false }), ve = ps => { for (const p of ps) for (const r of p) { r.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); } }; g.fillStyle = '#7f7a6e'; g.fillRect(0, 0, c.width, c.height); g.setTransform(s, 0, 0, s, -X * s, -Z * s); g.lineJoin = 'round';
  for (const k of KH) if (k.lk && NEN[k.lk]) { g.fillStyle = NEN[k.lk]; g.fillRect(k.i * K, k.j * K, K, K); }
  for (const [t, m] of LOP) { g.fillStyle = m; for (const k of KH) for (const p of k[t] || []) { g.beginPath(); ve([p]); g.fill('evenodd'); } }
  // bóng áp chân nhà: khối nhà đặt lên nền không bị lơ lửng
  g.fillStyle = 'rgba(42,38,32,.34)'; for (const q of d.hop) { g.beginPath(); const r = 1.6 + min(4, q.h * .06), a = q.l / 2 + r, b = q.w / 2 + r, u = Math.cos(q.a), v = Math.sin(q.a); g.moveTo(q.x + u * a - v * b, q.z + v * a + u * b); g.lineTo(q.x - u * a - v * b, q.z - v * a + u * b); g.lineTo(q.x - u * a + v * b, q.z - v * a - u * b); g.lineTo(q.x + u * a + v * b, q.z + v * a - u * b); g.closePath(); g.fill(); } // mỗi hình một lần tô: gộp cả vạn hình vào một nét thì trình duyệt mất hàng chục giây
  for (const [them, mau, cao] of [[5.2, '#8b867b', 1], [0, '#75726a', 0], [0, '#5e5c58', 1]]) for (const D of duong) { if (D.cau || (cao ? D.c < 2 : D.c >= 2)) continue; g.strokeStyle = mau; g.lineWidth = D.w + them; g.beginPath(); D.p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); }
  g.fillStyle = 'rgba(52,66,30,.62)'; for (const q of d.tan) { g.beginPath(); g.arc(q[0], q[1], q[2], 0, 6.3); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { c.width = c.height = 1; t.onUpdate = null; };
  // quầng đèn đường trên mặt đất, ảnh riêng cỡ nhỏ
  const e = document.createElement('canvas'), S2 = 1024 / w; e.width = 1024; e.height = round(h * S2); const f = e.getContext('2d'); f.fillStyle = '#000'; f.fillRect(0, 0, 1024, e.height); f.setTransform(S2, 0, 0, S2, -X * S2, -Z * S2); f.lineCap = 'round'; f.globalCompositeOperation = 'lighter';
  for (const [r, a] of [[64, .1], [34, .22], [10, .42]]) for (const D of duong) { if (!D.den && D.c < 1) continue; const v = round(255 * a * (D.den ? 1 : .32)); f.strokeStyle = `rgb(${v},${v},${v})`; f.lineWidth = D.w + r * (D.den ? 1 : .5); f.beginPath(); D.p.forEach((q, i) => i ? f.lineTo(q[0], q[1]) : f.moveTo(q[0], q[1])); f.stroke(); }
  const t2 = new THREE.CanvasTexture(e); t2.flipY = false; return { t, t2, v: new THREE.Vector4(X, Z, 1 / w, 1 / h) };
}

// ---------- vật liệu ----------
const AN = `uniform sampler2D uAn;float anO(vec2 c){return texelFetch(uAn,ivec2(c+.5),0).r;}\n`;
const uAn = { value: null }, BO = 'gl_Position=vec4(2.,2.,2.,1.);';
function vlNen(nen) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  return patch(m, { key: 'xanen', uniforms: { uAn, uBd: { value: nen.t }, uBs: { value: nen.t2 }, uBv: { value: nen.v } }, vPars: 'attribute vec3 aK;varying float vK;' + AN, vert: 'vK=aK.z;', vEnd: `if(anO(aK.xy)>0.)${BO}`,
    fPars: 'uniform sampler2D uBd,uBs;uniform vec4 uBv;varying float vK;vec2 bdU(){return (vWP.xz-uBv.xy)*uBv.zw;}',
    color: `vec2 P=vWP.xz;float dX=max(fwidth(P.x),fwidth(P.y)),kG=1.-smoothstep(.25,1.4,dX);vec3 c;
if(vK<.5){c=texture2D(uBd,bdU()).rgb;float gr=smoothstep(.0,.05,c.g-c.r);c*=.82+.36*mix(.5,fbm(P*.06),1.-smoothstep(6.,30.,dX));c*=1.+(vn(P*.9)*.5+vn(P*3.1)*.5-.5)*(.34+.4*gr)*kG;}
else if(vK<1.5){c=vec3(.118,.113,.106)*(.8+.4*fbm(P*.09));c*=1.+(vn(P*2.7)-.5)*.3*kG;}
else if(vK<2.5){c=mix(vec3(.20,.165,.115),vec3(.27,.255,.22),step(.55,vn(P*.013+4.)));c*=.55+.45*smoothstep(-1.9,-.1,vWP.y);}
else if(vK<3.5){c=vec3(.40,.385,.355)*(.82+.3*fbm(vec2(P.x+P.y,vWP.y)*.23));}
else{float n=fbm(P*.0021+5.);c=mix(vec3(.155,.165,.075),vec3(.235,.215,.165),smoothstep(.38,.62,n));c*=.8+.4*fbm(P*.02);}
c*=mix(1.,.6,uWet);diffuseColor.rgb=c;`, rough: 'roughnessFactor=mix(.97,.5,uWet*step(vK,1.5));',
    emis: 'if(uNight>0.&&vK<1.5){float s=texture2D(uBs,bdU()).r;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.38)*s*(1.2+1.4*s)*uNight*.95;}' });
}
const CUA = `float hC(vec2 p){return h21(p*1.37+.5);}`;
// Mặt đứng nhìn từ xa, dùng cho hộp nhà và tháp quận 1. vH: dọc vách, cao từ chân, cao cả vách (-1 = mái, khối trơn);
// vX: hạt, loại (0 nhà, 1 tháp, 2 xưởng), kiểu (nhà: 1 = vách giáp nhà bên; tháp: 0 tự chọn, 2 kính liền, 3 dải ngang, 4 ô cửa), bề ngang vách.
// Ô cửa ở xa bé hơn điểm ảnh thì trộn dần về tỉ lệ kính; đèn đêm gộp ô theo log2 cỡ điểm để không tắt lịm
const MO = `if(vA>0.){vec2 q=floor(mod(gl_FragCoord.xy,4.));if(vA>(mod(q.x*7.+q.y*5.+floor(q.x*.5)*3.,16.)+.5)/16.)discard;}
`, MAT = `gX=vec3(0.);gK=0.;vec3 c=vC;
if(vH.z<0.){c*=.80+.36*fbm(vWP.xz*.21+vX.x*9.);float r=fract(dot(vWP.xz,vec2(.7,.71))*.8);c*=1.-.10*step(.5,r)*(1.-smoothstep(.2,.6,fwidth(vWP.x)+fwidth(vWP.z)));}
else{float th=vX.y>.5&&vX.y<1.5?1.:0.,kh=step(1.5,vX.y);vec2 o=vec2(mix(2.7+vX.x*1.1,3.1+vX.x*1.9,th),mix(3.5,3.35,th));float Lx=abs(vX.w),nC=max(1.,floor(Lx/o.x+.5));o.x=Lx/nC;vec2 g=vec2(vH.x/o.x+nC*.5,vH.y/o.y),w=fwidth(g);float d=max(w.x,w.y),kM=1.-smoothstep(.35,.95,d);vec2 f=fract(g),w1=w*.75+.02;
float sX=fract(vX.x*17.3),tay=th*step(1.5,vX.z),kL=mix(th*step(.62,fract(vX.x*23.7)),1.-step(2.5,vX.z),tay),bN=mix(th*(1.-kL)*step(.6,fract(vX.x*31.1)),step(2.5,vX.z)*(1.-step(3.5,vX.z)),tay),rX=mix(mix(mix(.52,.60+.2*sX,th),.93,kL),1.1,bN),rY=mix(mix(.50,.50+.12*sX,th),.80,kL),a=eB(.5-rX*.5,.5+rX*.5,f.x,w1.x)*eB(.24,.24+rY,f.y,w1.y),cov=rX*rY;gK=mix(cov,a,kM);
float bit=vX.z>.5&&vX.z<1.5?step(.74,hC(vec2(vX.x*91.,vX.w>0.?1.:2.)))*.5:1.;gK*=bit*(1.-kh)*step(.6,vH.y);if(kh>.5)gK=.55*eB(vH.z-2.2,vH.z-.9,vH.y,.1+w.y*3.)*step(4.5,vH.z);
float ho=hC(floor(g)+vX.x*37.);c*=.93+.10*hC(vec2(floor(g.y),vX.x*51.))*kM;float san=mix(0.,(1.-eB(.05,.95,f.y,w1.y))*.24*th,kM);c*=1.-san;
c*=.80+.30*fbm(vec2(vH.x*.13+vX.x*31.,vH.y*.10));c*=mix(.66,1.,smoothstep(0.,5.,vH.y))*mix(1.,.9,smoothstep(3.,0.,vH.z-vH.y)*(1.-th));
vec3 kinh=mix(vec3(.030,.040,.046),vec3(.085,.10,.105),ho*kM+.4*(1.-kM));kinh=mix(kinh,mix(vec3(.040,.075,.095),vec3(.055,.082,.080),sX)*(.8+.4*ho*kM),kL);kinh=mix(kinh,vC*(.62+.5*ho*kM+.25*(1.-kM)),tay*kL);c=mix(c,mix(vC,vec3(.30,.31,.30),.45),tay*kL);c=mix(c,kinh,gK*.92);
if(uLit>0.){float l=log2(max(1.,d*1.7)),k=floor(l),t=smoothstep(0.,1.,l-k),pX=uLit*mix(.44,.40,th)*(1.-.5*step(.8,fract(vX.x*5.1)));vec2 c1=floor(g/exp2(k))+vX.x*41.,c2=floor(g/exp2(k+1.))+vX.x*41.;float A=step(hC(c1+3.1),pX)*(.45+hC(c1*1.7)),B=step(hC(c2+3.1),pX)*(.45+hC(c2*1.7)),am=step(.66,mix(hC(c1*1.9+7.),hC(c2*1.9+7.),step(.5,t)));vec3 mW=mix(vec3(1.,.70,.38),vec3(.80,.92,1.),am);gX=mW*mix(pX,mix(A,B,t),.86)*mix(cov*bit*(1.-kh),gK,kM)*mix((.45+.65*smoothstep(.2,.8,f.y))*(.55+.9*hC(floor(g)+9.)),2.3,smoothstep(.05,.45,d));
float qu=(1.-th)*(1.-kh)*(1.-min(vX.z,1.))*(1.-smoothstep(3.0,3.5,vH.y))*step(.62,hC(vec2(vX.x*77.,3.)));gX+=mix(vec3(1.,.80,.52),vec3(.85,.95,1.),step(.5,fract(vX.x*9.7)))*qu*.55*uLit;}}
c*=mix(1.,.72,uWet);diffuseColor.rgb=c;`, MATr = 'roughnessFactor=mix(vH.z<0.?.8:.92,.16,gK);', MATe = 'totalEmissiveRadiance+=gX*uNight;';
const MATp = 'varying vec3 vH;flat varying vec4 vX;flat varying vec3 vC;flat varying float vA;vec3 gX;float gK;float eB(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}' + CUA;
function vlNha(mau) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 });
  return patch(m, { key: 'xanha', uniforms: { uAn, uMau: { value: mau } },
    vPars: `attribute vec4 a0,a1;attribute vec2 a2;uniform sampler2D uMau;varying vec3 vH;flat varying vec4 vX;flat varying vec3 vC;flat varying float vA;` + AN + `vec3 xaP;`,
    // a0: tâm x, z, dài, rộng (dm); a1: góc, màu tường, mái | kiểu << 5, chân (m); a2: cao dm, ô uAn. position: x, z = góc đơn vị, y = 0 chân tường, 1 mép mái, 2 nóc
    vnorm: `{float ga=a1.x*.0122718463,ca=cos(ga),sa=sin(ga),H=a2.x*.1-.3,H0=a1.w,kr=floor(a1.z/32.),sd=fract(sin(dot(a0.xy,vec2(12.9898,78.233)))*43758.5453);vec2 S=max(a0.zw*.1-.7,vec2(.6));
float ne=kr<.5?0.:kr<1.5?min(S.y*.30,3.4):min(S.y*.13,2.4),tr=kr>.5&&kr<1.5?min(S.y*.5,S.x*.42):0.;vec3 q=vec3(position.x*S.x,H0-.2,position.z*S.y),n=normal;
if(position.y>1.5){q=vec3(sign(position.x)*(S.x*.5-tr),H+ne,0.);}else if(position.y>.5)q.y=H;
if(uv.y>3.5){if(uv.y<4.5){n=normalize(vec3(0.,S.y*.5,ne*sign(n.z)));}else n=tr>.01?normalize(vec3(ne*sign(n.x),tr,0.)):n;}
float mat=uv.y,L=mat<1.5?S.x:S.y,to=H-H0,ki=to>23.5?1.:kr>1.5&&S.x*S.y>260.?2.:0.;bool mai=mat>3.5&&!(mat>4.5&&tr<.01);
vH=vec3((uv.x-.5)*L,q.y-(ki>.5&&ki<1.5?H0:0.),mai?-1.:to);vX=vec4(sd,ki,ki<.5&&S.x*S.y<340.&&mat<1.5&&S.x>S.y*1.25?1.:0.,mat==1.||mat==3.?-L:L);vC=texelFetch(uMau,ivec2(int(mai?mod(a1.z,32.):a1.y),0),0).rgb*(.9+.2*fract(sd*7.3));
xaP=vec3(a0.x*.1+q.x*ca-q.z*sa,q.y,a0.y*.1+q.x*sa+q.z*ca);objectNormal=vec3(n.x*ca-n.z*sa,n.y,n.x*sa+n.z*ca);vA=anO(vec2(floor(a2.y/64.),mod(a2.y,64.)));}`,
    vert: 'transformed=xaP;', vEnd: `if(vA>.995)${BO}`,
    fPars: MATp,
    color: MO + MAT, rough: MATr, emis: MATe });
}
function vlTan() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 });
  return patch(m, { key: 'xatan', uniforms: { uAn }, vPars: 'attribute vec4 a0;attribute vec2 a2;varying float vY;flat varying vec4 vC;' + AN + 'vec3 xaP;',
    // a0: tâm x, z (dm), bán kính tán (dm) , cao (dm); a2: ô uAn, loại + hạt
    // position.y < -.5: thân (-1 gốc, -.9 chỗ chạm tán). Tán cao theo bề rộng: cây nhỏ là một chùm tròn trên thân, mảng dày thì liền thành tán rừng
    vnorm: `{float an=anO(vec2(floor(a2.x/64.),mod(a2.x,64.))),lo=floor(a2.y/256.),sd=mod(a2.y,256.)/256.,ga=sd*6.283,ca=cos(ga),sa=sin(ga),R=a0.z*.1,H=a0.w*.1*(1.-an),Hc=lo<1.5?min(H*.82,R*1.25+2.2):lo<2.5?min(H*.4,R):H*1.05,s=.88+.24*fract(sin(dot(position.xz+sd*7.,vec2(41.3,17.7)))*43758.5);bool th=position.y<-.5;if(lo>2.5)R*=1.12;
vec3 q=th?vec3(position.x,position.y<-.95?-.3:H-Hc*.8,position.z)*vec3(lo>2.5?0.:1.,1.,lo>2.5?0.:1.):vec3(position.x*R*s,H-Hc+Hc*position.y*s,position.z*R*s),n=th?normal:normalize(vec3(normal.x,normal.y*max(1.,R/max(Hc,.1))*.8+.1,normal.z));xaP=vec3(a0.x*.1+q.x*ca-q.z*sa,q.y,a0.y*.1+q.x*sa+q.z*ca);objectNormal=vec3(n.x*ca-n.z*sa,n.y,n.x*sa+n.z*ca);vY=position.y;vC=vec4(lo,sd,an,H);}`,
    vert: 'transformed=xaP;', vEnd: `if(vC.z>.995)${BO}`, fPars: 'varying float vY;flat varying vec4 vC;',
    color: `{vec2 P=vec2(vWP.x+vWP.z*.62,vWP.y*1.15+vWP.z*.55-vWP.x*.3);float d=max(length(fwidth(P)),.001),k1=1.-smoothstep(.5,2.2,d),k2=1.-smoothstep(1.2,6.,d);float n=.5+(vn(P*1.15)-.5)*k1*.9+(vn(P*.42+9.)-.5)*k2*.9;
vec3 c=vC.x<1.5?mix(vec3(.050,.080,.020),vec3(.098,.128,.034),fract(vC.y*7.1)):vC.x<2.5?vec3(.085,.115,.040):vC.x<3.5?mix(vec3(.075,.112,.026),vec3(.115,.142,.042),fract(vC.y*5.3)):mix(vec3(.080,.095,.030),vec3(.130,.128,.050),fract(vC.y*3.7));
c*=(.42+1.15*n)*(.50+.64*smoothstep(-.3,.85,vY));if(vY<-.5)c=vec3(.10,.082,.062);diffuseColor.rgb=c;}`,
    normal: '{vec2 P=vec2(vWP.x+vWP.z*.62,vWP.y*1.15+vWP.z*.55-vWP.x*.3);float k=1.-smoothstep(.6,2.6,length(fwidth(P)));normal=normalize(normal+(viewMatrix*vec4(vn(P*1.3)-.5,(vn(P*1.1+5.)-.5)*.6,vn(P*1.3+17.)-.5,0.)).xyz*1.5*k);}' });
}

// ---------- hình mẫu ----------
function hinhNha() { // 4 vách, 2 mái dốc, 2 đầu hồi. uv.x dọc vách, uv.y: 0, 1 vách dài, 2, 3 vách ngắn, 4 mái, 5 đầu hồi
  const p = [], n = [], u = [], I = [], v = (x, y, z, a, b, c, s, t) => { p.push(x, y, z); n.push(a, b, c); u.push(s, t); return p.length / 3 - 1; }, tu = (A, B, a, c, t) => { const q = [v(A[0], 0, A[1], a, 0, c, 0, t), v(A[0], 1, A[1], a, 0, c, 0, t), v(B[0], 1, B[1], a, 0, c, 1, t), v(B[0], 0, B[1], a, 0, c, 1, t)]; I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  tu([.5, .5], [-.5, .5], 0, 1, 0); tu([-.5, -.5], [.5, -.5], 0, -1, 1); tu([.5, -.5], [.5, .5], 1, 0, 2); tu([-.5, .5], [-.5, -.5], -1, 0, 3);
  for (const s of [1, -1]) { const a = v(-.5 * s, 1, .5 * s, 0, 1, s, 0, 4), b = v(.5 * s, 1, .5 * s, 0, 1, s, 1, 4), c = v(.5 * s, 2, 0, 0, 1, s, 1, 4), d = v(-.5 * s, 2, 0, 0, 1, s, 0, 4); I.push(a, b, c, a, c, d); const e = v(.5 * s, 1, .5 * s, s, 0, 0, 0, 5), f = v(.5 * s, 1, -.5 * s, s, 0, 0, 1, 5), g = v(.5 * s, 2, 0, s, 0, 0, .5, 5); I.push(e, f, g); }
  return { p, n, u, I };
}
function hinhTan(dom, M, than, V = [[.74, .02, -.35], [1, .42, .36], [.66, .84, .82]]) { // vài vòm thấp chồng nhau; dom: [x, z, bán kính, cao]; V: các vành [bán kính, cao, pháp tuyến đứng]
  const p = [], n = [], I = []; for (const [cx, cz, r, h] of dom) { const b = p.length / 3, nV = V.length; V.forEach(([a, y, ny], k) => { for (let i = 0; i < M; i++) { const t = (i + k * .5) / M * 6.2832, c = Math.cos(t), s = Math.sin(t); p.push(cx + c * r * a, y * h, cz + s * r * a); n.push(c * a, ny, s * a); } }); p.push(cx, h, cz); n.push(0, 1, 0); for (let k = 0; k < nV - 1; k++) for (let i = 0; i < M; i++) { const i1 = (i + 1) % M, a = b + k * M + i, c = b + k * M + i1, d = b + (k + 1) * M + i, e = b + (k + 1) * M + i1; I.push(a, d, c, c, d, e); } const t = b + nV * M, u = t - M; for (let i = 0; i < M; i++) I.push(u + i, t, u + (i + 1) % M); }
  if (than) { const b = p.length / 3; for (const y of [-1, -.9]) for (let i = 0; i < 3; i++) { const t = i * 2.0944, c = Math.cos(t), s = Math.sin(t); p.push(c * .2, y, s * .2); n.push(c, 0, s); } for (let i = 0; i < 3; i++) { const a = b + i, c = b + (i + 1) % 3; I.push(a, a + 3, c + 3, a, c + 3, c); } }
  return { p, n, I };
}
const nhanBan = (H, buf, cau) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(H.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(H.n, 3)); if (H.u) g.setAttribute('uv', new THREE.Float32BufferAttribute(H.u, 2)); g.setIndex(H.I); for (const [k, s] of cau) g.setAttribute(k, buf[k].isBufferAttribute ? buf[k] : new THREE.InstancedBufferAttribute(buf[k], s)); return g; };

// ---------- dựng ----------
export async function dungXa({ scene, low, kr = 1, nuoc, nghi = async () => { } }) {
  const d = W.q2?.xa; if (!d) return null; const ms = {}; let tm = performance.now(); const moc = t => { const n = performance.now(); ms[t] = round(n - tm); tm = n; }; const o = new THREE.Group(); o.name = 'xa'; o.matrixAutoUpdate = false; scene.add(o);
  const A = new Uint8Array(64 * 64), tA = new THREE.DataTexture(A, 64, 64, THREE.RedFormat); tA.needsUpdate = true; uAn.value = tA;
  const KH = d.khoi; for (const k of KH) { for (const t of ['l', 'w', 'g', 'u', 'c2', 'a']) if (k[t]) k[t] = k[t].map(p => p.map(un)); k.a0 = k.n ? HIEN : k.i + N0; k.a1 = k.n ? HIEN : k.j + N0; }
  // hộp nhà, lưới cây
  const nb = KH.reduce((s, k) => s + k.c, 0), B = d.bin, b2 = (c, i) => B[c * nb + i] | B[(c + 1) * nb + i] << 8, hop = d.hop = new Array(nb); for (const k of KH) { const X = k.i * K - d.dem, Z = k.j * K - d.dem; for (let i = k.o; i < k.o + k.c; i++) hop[i] = { x: X + b2(0, i) / 100, z: Z + b2(2, i) / 100, l: b2(4, i) / 100, w: b2(6, i) / 100, a: B[8 * nb + i] * Math.PI / 256, h: b2(9, i) / 10, i, k }; }
  const tan = d.tan = []; for (const k of KH) if (k.cay !== undefined) for (let c = 0; c < 576; c++) { const v = B[k.cay + c * 2]; if (!v) continue; const e = B[k.cay + c * 2 + 1], r = Math.sqrt((v & 15) / 15 * 400 / Math.PI), sd = hash(k.i * 24 + c % 24, k.j * 24 + floor(c / 24)); const lx = (hash(c * 7 + k.i, k.j) - .5) * 13, lz = (hash(k.j * 5 + k.i, c) - .5) * 13; tan.push([k.i * K + (c % 24 + ((e >> 4) + .5) / 16) * 20 + lx, k.j * K + (floor(c / 24) + ((e & 15) + .5) / 16) * 20 + lz, r * (.8 + sd * .45), v >> 4, sd, k]); }
  const duong = lietDuong(d); moc('doc'); await nghi();
  const nen = anhNen(d, KH, duong, low, kr); moc('anh'); await nghi();
  const mNen = vlNen(nen), gN = hinhNen(d, KH, duong), dat = new THREE.Mesh(gN.dat, mNen), nc = new THREE.Mesh(gN.nuoc, waterMaterial(nuoc, { uAn }, AN + 'attribute vec2 aK;', `if(anO(aK)>0.)${BO}`)); for (const m of [dat, nc]) { m.frustumCulled = false; m.receiveShadow = false; m.matrixAutoUpdate = false; o.add(m); } moc('nen'); await nghi();

  // ô lớn 960 m: nhà cao trước thấp sau, cây gom riêng
  const oL = new Map(), lay = (x, z) => { const i = floor(x / KL), j = floor(z / KL), k = i * 256 + j; let q = oL.get(k); if (!q) oL.set(k, q = { i, j, X: i * KL - 100, Z: j * KL - 100, nha: [], tan: [] }); return q; }; for (const h of hop) lay(h.k.i * K + 1, h.k.j * K + 1).nha.push(h); for (const t of tan) lay(t[5].i * K + 1, t[5].j * K + 1).tan.push(t);
  const tM = new Uint8Array(256 * 4); d.mau.forEach((m, i) => { const c = parseInt(m.slice(1), 16); tM.set([c >> 16, c >> 8 & 255, c & 255, 255], i * 4); }); const mau = new THREE.DataTexture(tM, 256, 1); mau.colorSpace = THREE.SRGBColorSpace; mau.needsUpdate = true;
  const mNha = vlNha(mau), mTan = vlTan(), HN = hinhNha(), T1 = hinhTan([[0, 0, .95, .97]], 6, 1), T2 = hinhTan([[0, 0, .92, .95]], 5), T3 = hinhTan([[0, 0, .96, .95]], 4, 0, [[1, .1, .1], [.68, .78, .78]]), oX = [...oL.values()];
  const kN = new Map(KH.map(k => [ko(k.i, k.j), k]));
  for (const q of oX) {
    let H = 40; const hc = [q.X + 100 + KL / 2, q.Z + 100 + KL / 2], cau = (g, h) => { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(KL / 2 + 100, h / 2, KL / 2 + 100), hypot(KL * .75, h / 2)); }, them = (g, m) => { const v = new THREE.Mesh(g, m); v.position.set(q.X, 0, q.Z); v.updateMatrix(); v.matrixAutoUpdate = false; o.add(v); return v; };
    if (q.nha.length) {
      q.nha.sort((a, b) => b.h - a.h); const n = q.nha.length, a0 = new Uint16Array(n * 4), a1 = new Uint8Array(n * 4), a2 = new Uint16Array(n * 2); H = max(H, q.nha[0].h);
      q.nha.forEach((h, i) => { a0.set([round((h.x - q.X) * 10), round((h.z - q.Z) * 10), round(h.l * 10), round(h.w * 10)], i * 4); a1.set([B[8 * nb + h.i], B[12 * nb + h.i], B[13 * nb + h.i], B[11 * nb + h.i]], i * 4); a2.set([round(h.h * 10), h.k.a0 * 64 + h.k.a1], i * 2); });
      const g = nhanBan(HN, { a0, a1, a2 }, [['a0', 4], ['a1', 4], ['a2', 2]]); g.instanceCount = n; cau(g, H); q.mN = them(g, mNha); q.hc = Float32Array.from(q.nha, h => h.h);
    }
    if (q.tan.length) {
      const n = q.tan.length, a0 = new Uint16Array(n * 4), a2 = new Uint16Array(n * 2); q.tan.sort((a, b) => b[2] - a[2]); q.tan.forEach((t, i) => { const lo = t[3], s = t[4], cao = lo === 1 ? 7.5 + s * 5 + min(2.5, t[2] * .25) : lo === 2 ? 8 + s * 4 : lo === 3 ? 4.6 + s * 1.8 : 1.8 + s * 1.6; a0.set([round((t[0] - q.X) * 10), round((t[1] - q.Z) * 10), round(max(lo === 4 ? 1.6 : 2.4, t[2]) * 10.5), round(cao * 10)], i * 4); a2.set([t[5].a0 * 64 + t[5].a1, lo * 256 + floor(s * 255)], i * 2); });
      const b0 = new THREE.InstancedBufferAttribute(a0, 4), b1 = new THREE.InstancedBufferAttribute(a2, 2); q.mT = [T1, T2, T3].map(H => { const g = nhanBan(H, { a0: b0, a2: b1 }, [['a0', 4], ['a2', 2]]); g.instanceCount = n; cau(g, 16); return them(g, mTan); }); q.nT = n;
    }
    q.cx = hc[0]; q.cz = hc[1]; q.nha = q.tan = null; q.an = [0, 1, 2, 3].map(t => kN.get(ko(q.i * 2 + (t & 1), q.j * 2 + (t >> 1)))).filter(k => k); q.an = q.an.every(k => k.a0 !== HIEN) && q.an.map(k => k.a1 * 64 + k.a0); // ô của uAn: cả bốn khối đã có bản gần thì khỏi vẽ
  }
  moc('nha'); await nghi();
  const den = hinhDen(duong), mDen = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: glowTex() }, n: U.uNight, w: U.uWarm }, vertexShader: 'varying float a;void main(){vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;float d=-q.z;gl_PointSize=clamp(2600./d,2.2,9.);a=smoothstep(260.,760.,d)*exp(-d*.00042)*.8;}', fragmentShader: 'uniform sampler2D t;uniform float n;uniform vec3 w;varying float a;void main(){if(n<.01)discard;gl_FragColor=vec4(vec3(1.,.74,.42)*texture2D(t,gl_PointCoord).r*n*a*w,1.);}' }), pD = new THREE.Points(den, mDen); pD.frustumCulled = false; pD.matrixAutoUpdate = false; o.add(pD);
  d.hop = d.tan = d.bin = null; for (const k of KH) k.l = k.w = k.g = k.u = k.c2 = k.a = null; W.q2.xa = null;

  // ---------- ẩn hiện, mức chi tiết ----------
  const mo = new Map(); let nt = 0; moc('den'); const so = { ms, o: oX.length, nha: nb, tan: tan.length, den: den.attributes.position.count, tam: (gN.dat.index.count + gN.nuoc.index.count) / 3 };
  const dat1 = (i, j, v) => { A[(j + N0) * 64 + i + N0] = v; tA.needsUpdate = true; };
  return {
    o, so, dat, nuoc: nc, den: pD, oX, mat: { mNen, mNha, mTan, mDen },
    noi(khoi) { khoi.khiNap((i, j) => { dat1(i, j, 1); mo.set(ko(i, j), [i, j, 0]); }); khoi.khiGo((i, j) => { mo.delete(ko(i, j)); dat1(i, j, 0); }); },
    update(dt, cx, cz, cy = 2) {
      for (const [k, q] of mo) { q[2] += dt / .45; dat1(q[0], q[1], max(1, min(255, round(q[2] * 255)))); if (q[2] >= 1) mo.delete(k); } if ((nt -= dt) > 0) return; nt = .25; pD.visible = U.uNight.value > .01;
      for (const q of oX) { // nhà thấp và bụi ở rất xa bé hơn một điểm ảnh, lại chìm trong sương
        const e = max(0, hypot(q.cx - cx, q.cz - cz) - KL * .7), L = e / (low ? .55 : kr < 1 ? .8 : 1), thap = L < 1500 ? 0 : L < 2400 ? 6 : L < 3600 ? 9 : L < 5000 ? 16 : L < 6800 ? 30 : 60, an = q.an && q.an.every(v => A[v] === 255); if (q.mN) { let n = q.hc.length; if (thap) { let a = 0, b = n; while (a < b) { const m = a + b >> 1; if (q.hc[m] >= thap) a = m + 1; else b = m; } n = a; } q.mN.geometry.instanceCount = n; q.mN.visible = n > 0 && !an; }
        if (q.mT) { const g = L > 1500 ? 2 : L < 320 && !low ? 0 : 1; q.mT.forEach((m, i) => { m.visible = i === g && L < 5200 && !an; }); q.mT[2].geometry.instanceCount = L < 2000 ? q.nT : L < 3000 ? round(q.nT * .72) : round(q.nT * .45); }
      }
    }
  };
}

// ---------- đường: trong vùng lấy từ đồ thị, ngoài vùng lấy từ xa.json ----------
function lietDuong(d) {
  const o = []; for (const e of W.roads) { if (e.tat || e.len < 3) continue; const m = at(e, e.len / 2); if (cuaLoi(m[0], m[1])) continue; o.push({ w: e.w, c: e.cls, p: e.p, h: e.h, den: !!e.kd?.den && e.cls >= 1, ten: e.name, cau: e.elev >= 1 && e.elev <= 3 && e.h, an: e.elev > 3, v: 0 }); }
  for (const [w, c, p, h] of d.duong) o.push({ w: w / 10, c: c & 1 ? 3 : 1, p: un(p), h: h ? h.map(v => v / 10) : null, den: !!(c & 1), cau: !!(c & 2), an: false, v: 1 });
  return o.filter(q => !q.an);
}
function hinhDen(L) {
  const P = new Day(Float32Array); for (const D of L) { if (!D.den) continue; let s = 12, l0 = 0; for (let i = 1; i < D.p.length; i++) { const a = D.p[i - 1], b = D.p[i], l = hypot(b[0] - a[0], b[1] - a[1]); while (s < l0 + l) { const t = (s - l0) / l, o = (D.w / 2 + .5) * (floor(s / 34) & 1 ? 1 : -1), y = D.h ? D.h[i - 1] + (D.h[i] - D.h[i - 1]) * t : 0; P.push(a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * o, y + 8.3, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * o); s += 34; } l0 += l; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.het(), 3)); return g;
}

// ---------- nền, bờ, nước, cầu ----------
class Gop { // gom đỉnh: vị trí, pháp tuyến, ô ẩn hiện + loại
  constructor() { this.p = new Day(Float32Array); this.n = new Day(Int8Array); this.k = new Day(Uint8Array); this.i = new Day(Uint32Array); }
  v(x, y, z, nx, ny, nz, k) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.k.push(k[0], k[1], k[2], 0); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() { const g = new THREE.BufferGeometry(), I = this.i.length ? this.i.het() : new Uint32Array(3), A = (a, n, c) => new THREE.BufferAttribute(a, n, c); g.setIndex(A(this.p.length / 3 > 65535 ? I : new Uint16Array(I), 1)); g.setAttribute('position', A(this.p.het(), 3)); g.setAttribute('normal', A(this.n.het(), 4, true)); g.setAttribute('aK', A(this.k.het(), 4)); return g; }
}
// cạnh p-q nằm dọc mép hình lõi (W.the) không: 0 không, 1 có, 2 có và bên kia mép là mặt nước của lõi
function mepLoi() {
  const H = new Map(), C = 40, o = (x, z) => floor(x / C) * 4096 + floor(z / C); for (const p of W.the || []) for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], c = r[i]; for (let x = floor(min(a[0], c[0]) / C - .01); x <= floor(max(a[0], c[0]) / C + .01); x++) for (let z = floor(min(a[1], c[1]) / C - .01); z <= floor(max(a[1], c[1]) / C + .01); z++) { const k = x * 4096 + z; (H.get(k) || H.set(k, []).get(k)).push(a, c); } }
  const cach = (p, a, c) => { const dx = c[0] - a[0], dz = c[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
  return (p, q) => { const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, L = H.get(o(x, z)) || [], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, u = (q[1] - p[1]) / l * 1.5, v = -(q[0] - p[0]) / l * 1.5; for (let i = 0; i < L.length; i += 2) if (cach(p, L[i], L[i + 1]) < .25 && cach(q, L[i], L[i + 1]) < .25) return surf(x + u, z + v) === 5 || surf(x - u, z - v) === 5 ? 2 : 1; return 0; };
}
function hinhNen(d, KH, duong) {
  const g = new Gop(), n = new Gop(), Y = -.06, b = W.q2.b0, trenMep = mepLoi(), khoa = (p, q) => { const a = round(p[0] * 10) * 1e6 + round(p[1] * 10), c = round(q[0] * 10) * 1e6 + round(q[1] * 10); return a < c ? a + '|' + c : c + '|' + a; }, dem = new Map(), bien = (p, q) => { if (dem.get(khoa(p, q)) > 1 || trenMep(p, q) > 1) return true; for (const k of [0, 1]) { if (Math.abs(p[k] - q[k]) > .15) continue; const t = p[k] / K; if (Math.abs(t - round(t)) * K < .15) return true; if (p[0] > b[0] && p[0] < b[2] + 1 && p[1] > b[1] && p[1] < b[3] + 1 && Math.abs(p[k] / 160 - round(p[k] / 160)) < .001) return true; if (Math.abs(p[k] - b[k]) < .2 || Math.abs(p[k] - b[k + 2]) < .2) return true; } return false; };
  for (const k of KH) for (const p of k.w || []) for (const r of p) r.forEach((a, i) => { const q = khoa(a, r[(i + 1) % r.length]); dem.set(q, (dem.get(q) || 0) + 1); }); // cạnh chung của hai mảnh nước (ranh vùng chơi giữa sông) không phải bờ
  // chỗ vành giáp thứ do nơi khác vẽ thì lót một dải thấp hơn 3 cm cho khỏi hở: mép hình lõi (đường chéo, lõi ghi cm, vành ghi dm) .4 m; cạnh khối giáp nền của edge.js (ô 12 m không khớp lưới 480 m, hở tới 6 m) 6,2 m, là nước thì thêm mặt bờ
  const coK = new Set(KH.map(k => ko(k.i, k.j))), giapNen = (k, a, c) => { if (!(a[0] > b[0] - 720 && a[0] < b[2] + 720 && a[1] > b[1] - 720 && a[1] < b[3] + 720)) return null; for (const t of [0, 1]) { const v = a[t] - (t ? k.j : k.i) * K, h = abs(v) < .15 ? -1 : abs(v - K) < .15 ? 1 : 0; if (h && abs(a[t] - c[t]) < .15 && !coK.has(t ? ko(k.i, k.j + h) : ko(k.i + h, k.j))) return t ? [0, h] : [h, 0]; } return null; };
  const lot = (g2, k, ps, y, e, nuoc, chiMep) => { for (const p of ps || []) for (const r of p) r.forEach((a, i) => {
    const c = r[(i + 1) % r.length]; if (trenMep(a, c)) return dai(g2, a, c, .4, y, y, e); const h = !chiMep && giapNen(k, a, c); if (!h) return;
    const l = hypot(c[0] - a[0], c[1] - a[1]) || 1, u = (c[0] - a[0]) / l * 6, v = (c[1] - a[1]) / l * 6, A = [a[0] - u, a[1] - v], C = [c[0] + u, c[1] + v]; dai(g2, A, C, 6.2, y, y, e); if (!nuoc) return;
    const s = v * h[0] - u * h[1] > 0 ? -1 : 1, B = (q, y) => g.v(q[0] + h[0] * 6.1, y, q[1] + h[1] * 6.1, -h[0], .2, -h[1], [k.a0, k.a1, 2]), q = [B(A, Y), B(A, -2.1), B(C, -2.1), B(C, Y)]; s > 0 ? g.quad(q[0], q[3], q[2], q[1]) : g.quad(...q);
  }); };
  for (const k of KH) {
    const e = [k.a0, k.a1, 0], bo = [k.a0, k.a1, 2]; if (k.n) { lot(g, k, k.l, Y - .03, e); lot(n, k, k.w, -1.73, e, 1); } else lot(n, k, k.w, -1.73, [HIEN, HIEN, 0], 0, 1); /* khối trong vùng: khe sợi tóc giữa mặt sông của lõi và của khối, dọc đường ranh chéo ở cửa Rạch Chiếc, luôn hiện */ for (const p of k.l || []) fillPoly(g, p, Y, e); for (const p of k.w || []) { fillPoly(n, p, -1.7, e);
      for (const r of p) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length]; if (bien(a, c)) continue; const l = hypot(c[0] - a[0], c[1] - a[1]) || 1, x = (c[1] - a[1]) / l, z = -(c[0] - a[0]) / l, s = trongNuoc(p, (a[0] + c[0]) / 2 + x * .4, (a[1] + c[1]) / 2 + z * .4) ? 1 : -1, A = g.v(a[0], Y, a[1], x * s, .2, z * s, bo), A1 = g.v(a[0], -2.1, a[1], x * s, .2, z * s, bo), C1 = g.v(c[0], -2.1, c[1], x * s, .2, z * s, bo), C = g.v(c[0], Y, c[1], x * s, .2, z * s, bo); s > 0 ? g.quad(A, C, C1, A1) : g.quad(A, A1, C1, C); } }
  }
  const NG = [HIEN, HIEN, 4]; for (const p of d.ngoai.l) fillPoly(g, p.map(un), Y, NG); for (const p of d.ngoai.w) fillPoly(n, p.map(un), -1.7, NG);
  const trongMoc = (e, x, z) => !!W.khongTru?.some(q => q[0].test(e.ten || '') && hypot(q[1] - x, q[2] - z) < q[3]); let cot = 0; // cầu có mốc dựng tay: chỉ rải mặt nhựa
  for (const D of duong) {
    if (!D.cau) { // đường ngoài vùng sát ranh: dải nhựa thật, ảnh nền 4 m một điểm quá mờ khi đứng gần
      if (!D.v) continue; for (let i = 1; i < D.p.length; i++) { const a = D.p[i - 1], c = D.p[i]; if (![[0, 0], [260, 0], [-260, 0], [0, 260], [0, -260]].some(([x, z]) => { const X = (a[0] + c[0]) / 2 + x, Z = (a[1] + c[1]) / 2 + z; return trongMep(X, Z); })) continue; dai(g, a, c, D.w / 2, -.03, -.03, [HIEN, HIEN, 1]); } continue;
    }
    let s = 0; for (let i = 1; i < D.p.length; i++) {
      const a = D.p[i - 1], c = D.p[i], l = hypot(c[0] - a[0], c[1] - a[1]); if (l < .05) continue; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, O = D.v ? [HIEN, HIEN] : [floor(mx / K) + N0, floor(mz / K) + N0], y0 = D.h[i - 1], y1 = D.h[i], moc = !D.v && trongMoc(D, mx, mz), w = D.w / 2;
      dai(g, a, c, w, y0 + (moc ? .06 : -.04), y1 + (moc ? .06 : -.04), [...O, 1]); if (moc) { s += l; continue; } const x = -(c[1] - a[1]) / l, z = (c[0] - a[0]) / l, day = max(y0, y1) > 2.2 ? 1.3 : max(.3, min(y0, y1) + .1);
      for (const t of [1, -1]) { const w1 = w + .32, P = (p, y) => [p[0] + x * w1 * t, y, p[1] + z * w1 * t], k3 = [...O, 3], q = [P(a, y0 + .75), P(a, y0 - day), P(c, y1 - day), P(c, y1 + .75)].map(p => g.v(...p, x * t, 0, z * t, k3)); t > 0 ? g.quad(q[0], q[1], q[2], q[3]) : g.quad(q[0], q[3], q[2], q[1]); const w2 = w - .02, R = (p, y) => [p[0] + x * w2 * t, y, p[1] + z * w2 * t], r = [R(a, y0 - .04), R(a, y0 + .75), R(c, y1 + .75), R(c, y1 - .04)].map(p => g.v(...p, -x * t, 0, -z * t, k3)); t > 0 ? g.quad(r[0], r[1], r[2], r[3]) : g.quad(r[0], r[3], r[2], r[1]); const n1 = [P(a, y0 + .75), P(c, y1 + .75), R(c, y1 + .75), R(a, y0 + .75)].map(p => g.v(...p, 0, 1, 0, k3)); t > 0 ? g.quad(...n1) : g.quad(n1[0], n1[3], n1[2], n1[1]); }
      { const k3 = [...O, 3], q = [[a, 1, y0], [c, 1, y1], [c, -1, y1], [a, -1, y0]].map(([p, t, y]) => g.v(p[0] + x * (w + .32) * t, y - day, p[1] + z * (w + .32) * t, 0, -1, 0, k3)); g.quad(...q); }
      for (; s < l; s += 32) { const t = s / l, y = y0 + (y1 - y0) * t - day; if (y < 1.4) continue; const cx = a[0] + (c[0] - a[0]) * t, cz = a[1] + (c[1] - a[1]) * t; cot++; tru(g, cx, cz, (c[0] - a[0]) / l, (c[1] - a[1]) / l, min(w * .55, 3.2), .8, -2.4, y, [...O, 3]); } s -= l;
    }
  }
  return { dat: g.geo(), nuoc: n.geo(), cot };
}
const trongNuoc = (p, x, z) => { let c = false; for (const r of p) if (inPoly(r, x, z)) c = !c; return c; };
function dai(g, a, c, w, y0, y1, k) { const l = hypot(c[0] - a[0], c[1] - a[1]) || 1, x = -(c[1] - a[1]) / l * w, z = (c[0] - a[0]) / l * w; g.quad(g.v(a[0] - x, y0, a[1] - z, 0, 1, 0, k), g.v(a[0] + x, y0, a[1] + z, 0, 1, 0, k), g.v(c[0] + x, y1, c[1] + z, 0, 1, 0, k), g.v(c[0] - x, y1, c[1] - z, 0, 1, 0, k)); }
function tru(g, x, z, ux, uz, r, d, y0, y1, k) { const P = [[-d, -r], [d, -r], [d, r], [-d, r]].map(([s, t]) => [x + ux * s - uz * t, z + uz * s + ux * t]); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], l = hypot(b[0] - a[0], b[1] - a[1]), X = (b[1] - a[1]) / l, Z = -(b[0] - a[0]) / l; g.quad(g.v(a[0], y0, a[1], X, 0, Z, k), g.v(a[0], y1, a[1], X, 0, Z, k), g.v(b[0], y1, b[1], X, 0, Z, k), g.v(b[0], y0, b[1], X, 0, Z, k)); } }

// ---------- biên vô hình: đường bao của chỗ đi được (trongMep: hình lõi, vùng quận 2, phần hộp lõi không có vành) ----------
export function bienVung() {
  const q = W.q2, b = q.b0, o = [], trong = trongMep, S = [];
  // cạnh a-c chỗ nào một bên đi được, một bên không thì dựng tường: thử mỗi 6 m, đầu mút dò tiếp tới 20 cm
  const xet = (a, c) => {
    const l = hypot(c[0] - a[0], c[1] - a[1]), n = max(1, Math.ceil(l / 6)), x = -(c[1] - a[1]) / l * .8, z = (c[0] - a[0]) / l * .8, P = t => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], la = t => { const [u, v] = P(t); return trong(u + x, v + z) !== trong(u - x, v - z); };
    const mut = (k, m) => { for (let i = 0; i < 5; i++) { const t = (k + m) / 2; if (la(t)) m = t; else k = t; } return m; }; let d = -1; // k: chỗ không, m: chỗ có tường
    for (let i = 0; i <= n; i++) { const co = i < n && la((i + .5) / n); if (co && d < 0) d = i ? mut((i - .5) / n, (i + .5) / n) : 0; if (!co && d >= 0) { S.push([...P(d), ...P(i < n ? mut((i + .5) / n, (i - .5) / n) : 1)]); d = -1; } }
  };
  for (const p of [...q.vung, ...W.the || []]) for (const r of p) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length]; if (hypot(c[0] - a[0], c[1] - a[1]) > .05) xet(a, c); }
  for (const k of q.vanh) { const x = ((k >> 10) - 512) * K, z = ((k & 1023) - 512) * K; if (x + K < b[0] || x > b[2] || z + K < b[1] || z > b[3]) continue; const P = [[x, z], [x + K, z], [x + K, z + K], [x, z + K]]; P.forEach((a, i) => xet(a, P[(i + 1) % 4])); } // vành trong hộp lõi: hết chỗ đi ở cạnh khối
  xet([b[0], b[1]], [b[2], b[1]]); xet([b[2], b[1]], [b[2], b[3]]); xet([b[2], b[3]], [b[0], b[3]]); xet([b[0], b[3]], [b[0], b[1]]);
  for (const q of S) o.push(...q, -60, 260, -1, 0);
  return o;
}
