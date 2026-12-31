// Ảnh chất liệu thật (CC0: polyhaven.com, ambientcg.com), gói bằng tools/chat.py. Tải một lần lúc mở game, trước khi tạo vật liệu; tải hỏng thì mọi thứ vẫn chạy với tấm trung tính.
//   U.uCt  mảng ảnh vân nổi: R, G pháp tuyến, B độ sáng so với vùng quanh. Vật liệu khai chat: 1 trong patch() thì có hàm ct(), nTb(), v2()
//   U.uCm  ảnh màu của vỏ cây và tường ố (CMU)
//   anhMau(tên) ảnh màu để vẽ vào canvas (mặt đất); laAnh() vẽ một chiếc lá thật
import * as THREE from './three.js';
import { U } from './materials.js';
import { thaAnh } from './bonho.js';
export const CT = { jean: 0, thun: 1, polo: 2, somi: 3, da: 4, ton: 5, vo1: 6, vo2: 7, nhua: 8, betong: 9, gachxam: 10, gachdo: 11, co: 12, tuongo: 13, tuongson: 14 };
const CM = ['vo1', 'vo2', 'nhua', 'betong', 'gachxam', 'gachdo', 'co', 'tuongo'], CMU = ['vo1', 'vo2', 'tuongo'], NN = 15;
const MAU = {}; let LA = null;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const mang = (d, s, n, srgb) => { const t = new THREE.DataArrayTexture(d, s, s, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = s > 1; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return s > 1 ? thaAnh(t) : t; };
// hàng 0 của mảng là đáy ảnh (v = 0)
const xep = (g, s, k, d, o) => { const A = new Uint32Array(g.getImageData(0, 0, s, s).data.buffer), D = new Uint32Array(d.buffer, o * s * s * 4, s * s); for (let y = 0; y < s; y++) D.set(A.subarray(y * s, y * s + s), (s - 1 - y) * s); };
U.uCt.value = mang(new Uint8Array(NN * 4).fill(128), 1, NN); U.uCm.value = mang(new Uint8Array(CMU.length * 4).fill(128), 1, CMU.length, true);
async function taiChat(low) {
  const lay = async f => { const r = await fetch('data/chat/' + f); if (!r.ok) throw Error(f + ' ' + r.status); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  try {
    const [noi, mau, la] = await Promise.race([Promise.all([lay(low ? 'noi-nho.jpg' : 'noi.jpg'), lay(low ? 'mau-nho.jpg' : 'mau.jpg'), lay('la.webp')]), new Promise((_, h) => setTimeout(() => h(Error('quá lâu')), 25000))]), s = noi.width, [c, g] = cv(s, s), d = new Uint8Array(s * s * 4 * NN), e = new Uint8Array(s * s * 4 * CMU.length);
    for (let i = 0; i < NN; i++) { g.drawImage(noi, 0, s * i, s, s, 0, 0, s, s); xep(g, s, i, d, i); }
    CM.forEach((k, i) => { const [a, b] = cv(s, s); b.drawImage(mau, 0, s * i, s, s, 0, 0, s, s); MAU[k] = a; const j = CMU.indexOf(k); if (j >= 0) xep(b, s, i, e, j); });
    U.uCt.value = mang(d, s, NN); U.uCm.value = mang(e, s, CMU.length, true); LA = la; noi.close(); mau.close(); c.width = c.height = 0; return true;
  } catch (e) { console.warn('Không tải được ảnh chất liệu, dùng bản vẽ: ' + e.message); return false; }
}
const muc = () => { let q; try { q = JSON.parse(localStorage.getItem('tmt:opt'))?.q; } catch { } q = new URLSearchParams(location.search).get('q') || q || (matchMedia('(pointer:coarse)').matches ? 'low' : 'high'); return q === 'low'; }; // như main.js
export const sanSang = typeof matchMedia === 'undefined' ? Promise.resolve(false) : taiChat(muc()); /* trong worker thì không cần */ // cay.js vẽ tán ngay lúc nạp nên phải có ảnh trước đó
export const anhMau = k => MAU[k];
// ---- lá: 0-5 lá bầu dài, 6-14 lá bản tròn. Nhuộm sẵn theo màu và độ sáng rồi giữ lại, vì mỗi tán vẽ hàng nghìn chiếc
const KHO = new Map(), TB = [[126, 158, 62], [112, 146, 60]];
export function laAnh(g, x, y, a, dai, rong, c, k, r) {
  if (!LA) return false; const tron = rong / dai > .40 ? 1 : 0, i = tron ? 6 + Math.floor(r * 9) % 9 : [1, 2, 4, 5, 1, 2, 4, 0][Math.floor(r * 8) % 8], q = Math.round(Math.min(1.5, k) * 7), id = i + ',' + q + ',' + c.map(v => v >> 3); let t = KHO.get(id);
  if (!t) { const [o, b] = cv(40, 80), m = c.map((v, j) => Math.min(255, v / TB[tron][j] * q / 7 * 255 * 1.2) | 0), h = () => b.drawImage(LA, i % 8 * 128, (i >> 3) * 256, 128, 256, 0, 0, 40, 80); h(); b.globalCompositeOperation = 'multiply'; b.fillStyle = `rgb(${m})`; b.fillRect(0, 0, 40, 80); if (k > 1) { b.globalCompositeOperation = 'lighter'; b.fillStyle = `rgba(${c},${Math.min(.35, (k - 1) * .5)})`; b.fillRect(0, 0, 40, 80); } b.globalCompositeOperation = 'destination-in'; h(); t = o; KHO.set(id, t); }
  const h = dai / (tron ? .64 : .93), w = rong * 2 / (tron ? .92 : .80); g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.drawImage(t, -w / 2, -h, w, h); g.restore(); return true; }
export const xongLa = () => { KHO.clear(); LA?.close(); LA = null; for (const k in MAU) { MAU[k].width = MAU[k].height = 0; delete MAU[k]; } }; // vẽ xong hết tán thì trả bộ nhớ
