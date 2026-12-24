// Dựng bản gần của mốc nặng thành nhiều bước: gan(K) là hàm sinh, giữa các phần gọi `yield* nghi()`.
// Bước đang chạy chưa quá BUOC ms thì đi tiếp, quá rồi thì nhường sang khung sau (khoi.js gọi next() mỗi khung một lần), nên máy chậm tự chia nhỏ hơn.
import * as THREE from '../../three.js';
const BUOC = 2.2; let t0 = 0;
export function* nghi() { if (performance.now() - t0 > BUOC) { yield; t0 = performance.now(); } }
// chạy một mạch tới kết quả, cho bản xa dựng lúc tải
export const lien = v => { let r = v.next(); while (!r.done) r = v.next(); return r.value; };
// mảng thường sang mảng kiểu, từng khúc 60.000 số; nhan: phép đổi từng số
function* mang(a, M, nhan) { const o = new M(a.length); for (let i = 0; i < a.length;) { const c = Math.min(a.length, i + 6e4); if (nhan) for (; i < c; i++) o[i] = nhan(a[i]); else for (; i < c; i++) o[i] = a[i]; yield* nghi(); } return o; }
const n8 = v => Math.round(v * 127), nha = function () { this.array = null; }; // hình chỉ của riêng mốc, dựng lại thì tạo mới: lên GPU rồi thì bỏ bản ở RAM
// y như GB.geo() của ground.js, chia từng khúc
export function* geoDan(g) {
  const o = new THREE.BufferGeometry(), dat = (k, a, n, c) => o.setAttribute(k, new THREE.BufferAttribute(a, n, c).onUpload(nha)); dat('position', yield* mang(g.p, Float32Array), 3); dat('normal', yield* mang(g.n, Int8Array, n8), 3, true); for (const k in g.ex) dat(k, yield* mang(g.x[k], Float32Array), g.ex[k]);
  o.setIndex(new THREE.BufferAttribute(yield* mang(g.i, g.p.length / 3 > 65535 ? Uint32Array : Uint16Array), 1).onUpload(nha)); o.computeBoundingSphere(); yield* nghi(); o.computeBoundingBox(); return o;
}
