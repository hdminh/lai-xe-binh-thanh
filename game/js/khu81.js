// Khu Landmark 81 va Vinhomes Central Park: nap hinh hoc data/l81.json (trich tu OpenStreetMap bang tools/l81.mjs) roi goi bon mang. Mang nao loi thi khuthay.js dung khoi don gian thay vao, game van chay.
import * as THREE from 'three';
import { W, hash } from './data.js';
import { surf } from './props.js';
import { pillars, rails } from './ground.js';
import { patch, U } from './materials.js';
import { thaHinh, xepHang } from './bonho.js';
import thap from './l81.js';
import san from './l81san.js';
import vien from './cpark.js';
import vin from './vinhomes.js';
import { thayThe } from './khuthay.js';
export const TAM = [579.4, 834.8]; // truc thap Landmark 81 (dung voi C trong l81.js)
const mo = a => { const p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i] / 10, a[i + 1] / 10]); return p; };
// tai ngay tu luc nap trang, song song voi roads.json, buildings.json; hong thi thu lai mot lan; ban do da xong ma cho them 12 giay van chua ve thi thoi
const tai = async () => { const r = await fetch('data/l81.json'); if (!r.ok) throw Error('HTTP ' + r.status); const o = await r.json(); if (!o.nha?.length) throw Error('tệp rỗng'); return o; }, TAI = tai().catch(tai); TAI.catch(() => { });
const thay = (k, hong) => { try { thayThe(k, hong, TAM); } catch (e) { console.error('khuthay', e?.stack || e); } };
export async function dungKhu(k) {
  let D = null; try { const o = await Promise.race([TAI, new Promise((_, x) => setTimeout(() => x(Error('tải quá lâu')), 12000))]); D = { di: o.di.map(q => ({ loai: q[0], kin: q[1], w: q[2] / 10, ghi: q[3], p: mo(q[4]) })), co: o.co.map(mo), ho: o.ho.map(q => ({ loai: q[0], p: mo(q[1]) })), tuong: o.tuong.map(q => ({ loai: q[0], kin: q[1], p: mo(q[2]) })), cau: o.cau.map(q => ({ loai: q[0], kin: q[1], p: mo(q[2]) })), san: o.san.map(q => ({ loai: q[0], p: mo(q[1]) })), nha: o.nha.map(q => ({ loai: q[0], ten: q[1], h: q[2], p: mo(q[3]) })), diem: o.diem.map(q => ({ loai: q[0], x: q[1] / 10, z: q[2] / 10 })) }; } catch (e) { console.error('Không tải được khu Landmark 81', e); thay(k, ['thap', 'san', 'vin']); return { update() { }, M: {}, kit: {} }; }
  W.l81 = D; const t0 = performance.now(), sc0 = k.scene.children.length, M = {}, kit = { ...k, D, W, surf, TAM, M }, n0 = pillars.length, hong = []; for (const [t, f] of [['thap', thap], ['san', san], ['vien', vien], ['vin', vin]]) { const so = k.scene.children.length, np = pillars.length, nr = rails.length; try { const t1 = performance.now(); M[t] = f(kit); if (M[t]) M[t].msDung = Math.round(performance.now() - t1); } catch (e) { console.error('khu81.' + t, e?.stack || e); hong.push(t); for (const o of k.scene.children.slice(so)) k.scene.remove(o); if (pillars.length > np) pillars.length = np; if (rails.length > nr) rails.length = nr; } }
  if (hong.length) thay(k, hong);
  // props.js da chep pillars cu sang colliders truoc do, nen tru moi cua khu nay phai them tay; rails thi buildColliders doc sau
  const co = new Set(k.props.colliders.map(c => c[0].toFixed(2) + ',' + c[1].toFixed(2))); for (const p of pillars.slice(n0)) if (!co.has(p[0].toFixed(2) + ',' + p[1].toFixed(2))) k.props.colliders.push([p[0], p[1], p[2], null, p[3]]);
  const xa = cayXa(k), dx = denXa(k, M);
  // muc Nhe: do vat nho cua khu khong do bong (bot mot luot ve); nha, cao oc, thap, cay van do
  if (k.low) for (const o of k.scene.children.slice(sc0)) if (o.castShadow && /^(san81|vcp|l81la|l81gian)/.test(o.material?.customProgramCacheKey?.() || '')) o.castShadow = false;
  // gio xanh: quanh khu nay troi sau khi mat troi lan nga xanh xam roi xanh den nhu anh 02, 07, 10, 13; ra khoi khu thi tra dan ve mau chung cua sky.js
  const X = ['#46699c', '#9caac4', '#7f8dab', '#08183a', '#1a2847', '#13203f'].map(h => new THREE.Color(h)), ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  if (k.sky) k.sky.nhuom = (u, deg, cam) => { if (deg > 3.5) return; const p = cam.position, d = Math.hypot(Math.max(0, Math.abs(p.x - 720) - 330), Math.max(0, Math.abs(p.z - 900) - 420)) - Math.max(0, p.y - 60) * 1.5, g = 1 - ss(150, 650, d); if (g <= 0) return; const a = g * .84 * ss(3.5, -1.2, deg), n = ss(-4.5, -12, deg); [[u.top, 0, 3], [u.hor, 1, 4], [u.clo, 2, 5]].forEach(([c, i, j]) => { mau.copy(X[i]).lerp(X[j], n); c.value.lerp(mau, a); }); u.glo.value.multiplyScalar(1 - .45 * a); }; const mau = new THREE.Color();
  // moi mang tra ve { update(dt, cv, night, gio) } hoac null. kit.ppl: main.js gan bo ve nguoi sau khi tao xe.
  // Nhin tu tren cao (tu 45 m) thi bot suong: ngoai doi bui khoi nam sat dat, anh chup tu tren cao thay ro toi chan troi. cv: { x, z, yaw } may quay; night 0..1
  return { M, kit, xa, vat: k.scene.children.slice(sc0), ms: Math.round(performance.now() - t0), update(dt, cv, night, gio) { if (xa) k.props.scat.slice(0, 3).forEach((s, i) => { xa.r.setComponent(i, Math.max(20, (s.rx ?? s.rad * k.q.scat) - 5)); }); const f = k.scene.fog; if (f && cv.y > 45) f.density *= 1 - .62 * Math.min(1, (cv.y - 45) / 180); if (dx) dx.visible = night > .03 && Math.hypot(cv.x - 800, cv.z - 950) < 1700; for (const t in M) { const m = M[t]; if (m?.update && !m.hong) try { m.update(dt, cv, night, gio); } catch (e) { m.hong = 1; console.error('khu81.' + t + '.update', e?.stack || e); } } } };
}
// Cham den nhin tu xa: den cong vien, den pho biet thu o xa chi con vai diem anh nen quang sang thuong bi tat; lop nay ve bang diem co co toi thieu, hien dan tu 100 m, de thay chuoi den doc loi di (anh 01, 02, 13)
function denXa(k, M) {
  const D = (M.vien?.dien?.den || []).map(l => [l.x, l.y + 3.05 * l.s, l.z]).concat(M.vin?.glow || []); if (!D.length) return null; const p = [], w = [], o = new Map(), C = 24, key = (x, z) => Math.floor(x / C) * 4096 + Math.floor(z / C); D.forEach((d, i) => { const q = key(d[0], d[2]); (o.get(q) || o.set(q, []).get(q)).push(i); });
  D.forEach((d, i) => { p.push(...d); w.push(1); if (k.low) return; const g = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of o.get(key(d[0] + a * C, d[2] + b * C)) || []) if (j > i) { const e = Math.hypot(D[j][0] - d[0], D[j][2] - d[2]); if (e > 6 && e < 21) g.push([e, j]); } g.sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(([, j]) => { p.push((d[0] + D[j][0]) / 2, (d[1] + D[j][1]) / 2, (d[2] + D[j][2]) / 2); w.push(.42); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(w, 1)); g.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { n: U.uNight, px: k.props.glow.uniforms.px }, vertexShader: 'attribute float w;uniform float px;varying float a;void main(){vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;float d=-q.z;gl_PointSize=clamp(px*5./d,6.5,16.);a=w*(w<.9?smoothstep(230.,420.,d):smoothstep(100.,220.,d))*exp(-d*.00075);}', fragmentShader: 'uniform float n;varying float a;void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);gl_FragColor=vec4(vec3(1.,.60,.20)*(exp(-d*13.)*3.4+exp(-d*2.6)*.42)*(1.-smoothstep(.7,1.,d))*smoothstep(0.,.45,n)*a,1.);}' });
  const t = new THREE.Points(g, m); t.matrixAutoUpdate = false; t.renderOrder = 3; k.scene.add(t); return t;
}
// Tan cay nhin tu xa cho ca khu: props.scat chi ve cay trong tam nhin gan, xa hon thi hien khoi tan gop chung mot luoi (mot lenh ve). Ba dang tan ung voi ba bo cay cua props.js.
function cayXa(k) {
  // tan gian don cho cay nho va muc Nhe: chop nam canh hai dau, 10 tam giac
  function chop() { const p = []; for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = a + 1.2566, A = [Math.cos(a), -.1, Math.sin(a)], B = [Math.cos(b), -.1, Math.sin(b)]; p.push(0, .92, 0, ...B, ...A, 0, -.85, 0, ...A, ...B); } return new THREE.Float32BufferAttribute(p, 3); }
  const HC = [[6.7, 4.5, 3.0], [4.8, 4.1, 2.5], [3.3, 2.7, 1.7]], /* tan xa rong gap ruoi tan gan: nhin tu tren cao phai khep thanh rang (anh 01, 13) */ p = [], n = [], c = [], t = [], ix = [], G = [new THREE.IcosahedronGeometry(1, 0).attributes.position, chop()], v = new THREE.Vector3(); let dem = 0;
  k.props.scat.slice(0, 3).forEach((s, i) => { const [y, r, h] = HC[i]; for (const q of s.items || []) { if (q.x < 285 || q.x > 1062 || q.z < 536 || q.z > 1400 || (k.low && hash(Math.round(q.x * 7), Math.round(q.z * 7)) < .45)) continue; dem++; const sh = .8 + .4 * hash(Math.round(q.z * 9), Math.round(q.x * 9)), g = G[k.low || q.s < .8 ? 1 : 0]; for (let j = 0; j < g.count; j++) { v.fromBufferAttribute(g, j); const w = .86 + .3 * hash(Math.round(v.x * 9 + v.y * 5), Math.round(q.x) + Math.round(v.z * 9)), b = (.62 + .38 * v.y) * sh; p.push(q.x + v.x * r * q.s * w, (q.y || 0) + (y + v.y * h * w) * q.s, q.z + v.z * r * q.s * w); n.push(v.x, v.y * .8 + .3, v.z); c.push(.085 * b, .155 * b, .036 * b); t.push(q.x, q.z, i); ix.push(ix.length); } } });
  if (!ix.length) return null; const g = new THREE.BufferGeometry(); for (const [a, b, m] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['tam', t, 3]]) g.setAttribute(a, new THREE.Float32BufferAttribute(b, m)); g.computeBoundingSphere(); xepHang(thaHinh(g));
  const r = new THREE.Vector3(320, 320, 320), m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { key: 'vcpxa', uniforms: { uXa: { value: r } }, vPars: 'attribute vec3 tam;uniform vec3 uXa;', vert: 'transformed=mix(vec3(tam.x,0.,tam.y),transformed,step(tam.z<.5?uXa.x:tam.z<1.5?uXa.y:uXa.z,distance(tam.xy,cameraPosition.xz)));', color: 'diffuseColor.rgb*=.7+.6*vn(vWP.xz*.9+vWP.y*1.3);' }), o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.userData.xuyen = 1; /* flycam bay xuyên tán cây */ k.scene.add(o); return { o, dem, r, tam: ix.length / 3 };
}
