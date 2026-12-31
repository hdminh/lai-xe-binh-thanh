// Xe soi phố thật: chụp quanh người chơi sáu hướng (nhà, đường, bảng hiệu, tán cây, trời; bỏ xe, người, dây điện) vào ảnh khối nhỏ rồi cho sơn và kính xe phản chiếu ảnh đó.
// Mỗi khung chỉ chụp tối đa một hướng, đứng yên và trời không đổi thì thôi chụp. Chỉ chạy ở mức Vừa, Đẹp; mức Nhẹ dùng đường chân trời giả trong soiPho() (models.js).
import * as THREE from 'three';
import { uSoi } from './models.js';
const LOP = 3, CO = 128, KEY = /^(sign|facade|ground2?|water2?|leaf|q1tuong|q1vach|q1lat|nl\w*|cay\w*)$/; // vật liệu của nhà, đường, bảng hiệu, tán cây
export class SoiXe {
  constructor(renderer, scene, mat, vl) { Object.assign(this, { r: renderer, scene, mat, vl: new Set(vl.filter(Boolean)) }); this.rt = new THREE.WebGLCubeRenderTarget(CO, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }); this.cc = new THREE.CubeCamera(.6, 420, this.rt); this.cc.layers.set(LOP); for (const c of this.cc.children) c.layers.set(LOP); this.i = 0; this.nhip = 0; this.quet = 0; this.x = 1e9; this.z = this.y = 0; this.h = -9; this.m = 0; this.co = 0; }
  them(...m) { for (const v of m) if (v) this.vl.add(v); this.quet = 0; }
  // đánh dấu vật được soi; khối quận 2 nạp thêm dần nên lâu lâu rà lại
  danh() { const V = this.vl, hop = m => { if (Array.isArray(m)) return false; const u = m.userData; return u.soi ??= V.has(m) || KEY.test(m.customProgramCacheKey?.() || ''); }, L1 = 1 << LOP, di = o => { if (!(o.layers.mask & L1) && (o.isLight || (o.isMesh && o.material && hop(o.material)))) { o.layers.enable(LOP); moi++; } /* den cung phai co lop nay, khong thi canh chup ra toi om */ for (const c of o.children) di(c); }; let moi = 0; di(this.scene); if (moi) this.lai = 1; /* khối mới nạp xong: chụp lại */ }
  update(dt, x, y, z, gio, uot) { if ((this.quet -= dt) <= 0) { this.quet = 1.5; this.danh(); }
    if (!this.i) { const d = Math.hypot(x - this.x, z - this.z, y - this.y); if (!this.lai && d < 4 && Math.abs(gio - this.h) < .05 && Math.abs(uot - this.m) < .08) return; this.lai = 0; if (d > 150) this.co = 0; this.x = x; this.y = y; this.z = z; this.h = gio; this.m = uot; }
    const n = this.co ? (++this.nhip % 2 ? 0 : 1) : 6; for (let k = 0; k < n; k++) this.mat1(); }
  mat1() { const { r, cc, rt } = this, sh = r.shadowMap.autoUpdate, cu = r.getRenderTarget(), F = this.scene.fog; if (cc.coordinateSystem !== r.coordinateSystem) { cc.coordinateSystem = r.coordinateSystem; cc.updateCoordinateSystem(); } cc.position.set(this.x, this.y + 1.5, this.z); cc.updateMatrixWorld(); r.shadowMap.autoUpdate = false; r.setRenderTarget(rt, this.i); r.clear(); r.render(this.scene, cc.children[this.i]); r.setRenderTarget(cu); r.shadowMap.autoUpdate = sh; this.scene.fog = F;
    if (++this.i > 5) { this.i = 0; rt.texture.needsPMREMUpdate = true; if (this.mat.envMap !== rt.texture) { this.mat.envMap = rt.texture; this.mat.envMapIntensity = 1; this.mat.needsUpdate = true; } this.co = 1; uSoi.value = 1; } }
}
