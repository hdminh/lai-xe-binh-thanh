// Cây cỏ nhiệt đới cho quận 2: 10 loại (THIET-KE 3.2), có bản gần và bản xa.
//   0 tán tròn, 1 cây cao thân thẳng, 2 tán rộng, 3 cau vua, 4 dừa, 5 dừa nước, 6 bụi, 7 cỏ lau, 8 cây vườn (xoài), 9 hoa giấy
// Biến thể b = 0, 1 luôn CÙNG LOÀI (khác dáng), chọn thế nào cũng được. b = 2 là LOÀI KHÁC, chỉ dùng khi biết chắc chỗ đó có:
//   3.2 chà là cảnh, 8.2 bụi chuối (raiVeg có rải trong mảng vườn), 9.2 dây leo tường (chỉ đặt tay, lưng tường ở z = 0).
// Dùng:
//   MO_HINH[loai] = { gan:[{geo,mat}], xa:[{geo,mat}], tan, cao, than, bt:[biến thể 0, 1, (2)] }   (gan, xa ở gốc = biến thể 0)
//   bienThe(loai, h, pho) -> b.  pho = true: cây hàng phố, h lấy theo TUYẾN ĐƯỜNG để cả tuyến một dáng; pho = false: cây vườn, h theo từng cây
//   raiVeg(veg, hash, surf) -> [{ x, z, y, a, s, loai, b }]   tất định theo vị trí, không phụ thuộc khối; bỏ qua mã loại lạ
//   raiBo(tuyến, hash, surf) -> như trên, hàng dừa nước bám bờ
//   new Rung(scene) quản lý LOD bằng InstancedMesh: them(khoá, danh sách) hoặc nhan(khoá, ô xếp sẵn), go(khoá), update(cx, cz, fx, fz, hệ số)
// Mọi cây chung một atlas và hai vật liệu (gần, xa), mỗi biến thể một mesh. Trong worker (không có document) chỉ dùng được LOAI, bienThe, raiVeg, raiBo.
import * as THREE from '../three.js';
import { patch, xuyenLa } from '../materials.js';
const CH = typeof document === 'undefined' ? null : await import('../chat.js').then(async m => { await m.sanSang; return m; }).catch(() => null);

// tan (bán kính), cao, than (bán kính thân để va chạm, 0 = đi xuyên được): của biến thể 0; đổi bản gần/xa ở d m, hết vẽ ở x m
// bt: [tán, cao, thân] đo trên từng biến thể. pho: biến thể trồng hàng phố; vuon: biến thể cây lẻ, cây vườn (lặp lại = hay gặp hơn)
export const LOAI = [
  { ten: 'tán tròn', tan: 3.1, cao: 8, than: .2, d: 95, x: 700, pho: [0, 1], vuon: [0, 1], bt: [[3, 8, .2], [3.2, 7.7, .22]] },
  { ten: 'cây cao', tan: 3, cao: 15, than: .26, d: 115, x: 760, pho: [0, 1], vuon: [0, 1], bt: [[2.8, 15, .26], [3.1, 15.9, .25]] },
  { ten: 'tán rộng', tan: 6.6, cao: 10.1, than: .42, d: 125, x: 760, pho: [0, 1], vuon: [0, 1], bt: [[6.6, 10.1, .42], [6.6, 10, .42]] },
  { ten: 'cau vua', tan: 3.2, cao: 11.7, than: .25, d: 95, x: 700, pho: [0], vuon: [0, 1], bt: [[3.2, 11.7, .25], [3, 9.5, .26], [3.1, 7.3, .32]] },
  { ten: 'dừa', tan: 4.3, cao: 11.6, than: .18, d: 95, x: 700, pho: [0], vuon: [0, 1], bt: [[4.3, 11.6, .18], [4, 6.2, .2]] },
  { ten: 'dừa nước', tan: 2.7, cao: 6.4, than: 0, d: 36, x: 680, pho: [0], vuon: [0, 1], bt: [[2.7, 6.4, 0], [2.5, 5.3, 0]] },
  { ten: 'bụi', tan: 1.35, cao: 1.6, than: 0, d: 48, x: 330, pho: [0], vuon: [0, 1], bt: [[1.35, 1.6, 0], [1.3, 2.1, 0]] },
  { ten: 'cỏ lau', tan: 1.1, cao: 2.6, than: 0, d: 36, x: 250, pho: [1], vuon: [0, 1], bt: [[1.3, 2.6, 0], [1.3, 1.9, 0]] },
  { ten: 'cây vườn', tan: 2.7, cao: 5.6, than: .16, d: 80, x: 620, pho: [0], vuon: [0, 0, 1, 1, 0, 1, 2, 2, 0, 1], bt: [[2.7, 5.6, .16], [2.6, 6.6, .16], [2.2, 3.9, .3]] },
  { ten: 'hoa giấy', tan: 1.4, cao: 2.5, than: 0, d: 55, x: 360, pho: [0], vuon: [0, 1], bt: [[1.4, 2.5, 0], [1.4, 2.4, 0], [1.5, 2.6, 0]] }];
export const bienThe = (loai, h, pho = false) => { const A = LOAI[loai]?.[pho ? 'pho' : 'vuon'] || [0]; return A[Math.floor(Math.abs(h) % 1 * A.length)]; };

/* ---------- ngẫu nhiên có hạt giống ---------- */
const rng = s => {
  let a = (s * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const PI = Math.PI, sin = Math.sin, cos = Math.cos, mix = (a, b, t) => a + (b - a) * t;

/* ---------- atlas lá, hoa, cỏ, vỏ cây ---------- */
const AW = 2048, AH = 1536;
const O = { // ô trong atlas: x, y, rộng, cao
  la: [0, 0, 512, 512], long: [512, 0, 512, 512], xoai: [1024, 0, 512, 512], lau: [1536, 0, 512, 512],
  dnuoc: [0, 512, 1024, 256], dua: [0, 768, 1024, 256], co: [1024, 512, 512, 512],
  giay: [1536, 512, 256, 256], giay2: [1792, 512, 256, 256], leo: [1536, 768, 256, 256], bui: [1792, 768, 256, 256],
  chuoi: [0, 1024, 1024, 224], voXam: [1024, 1024, 128, 512], voNau: [1152, 1024, 128, 512], voDua: [1280, 1024, 128, 512], voCau: [1408, 1024, 128, 512],
  beXanh: [1536, 1024, 128, 512], voChuoi: [1664, 1024, 128, 512], quaXanh: [1792, 1024, 128, 128], quaVang: [1920, 1024, 128, 128], quaNau: [1792, 1152, 128, 128], cui: [1920, 1152, 128, 128], voThoi: [0, 1248, 256, 288]
};
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const css = (c, k = 1) => `rgb(${c[0] * k | 0},${c[1] * k | 0},${c[2] * k | 0})`;

// một chiếc lá: hai nửa sáng tối, gân giữa
function chiecLa(g, x, y, a, dai, rong, c, k, cong = 0) {
  if (CH?.laAnh(g, x, y, a, dai, rong / 2, c, k, (x * 7.3 + y * 3.1) % 1)) return; // có ảnh lá thật thì dùng
  g.save(); g.translate(x, y); g.rotate(a);
  const b = dai * .42, w = rong / 2;
  g.fillStyle = css(c, k); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(b * .5, -w * 1.25, b * 1.5, -w * 1.15, dai, cong); g.bezierCurveTo(b * 1.5, w * 1.15, b * .5, w * 1.25, 0, 0); g.fill();
  g.fillStyle = css(c, k * 1.17); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(b * .5, -w * 1.2, b * 1.5, -w * 1.1, dai, cong); g.quadraticCurveTo(b, cong * .2, 0, 0); g.fill();
  g.strokeStyle = `rgba(214,224,160,${.2 + .16 * k})`; g.lineWidth = Math.max(1, rong * .07); g.beginPath(); g.moveTo(1, 0); g.quadraticCurveTo(b, cong * .2, dai * .92, cong * .9); g.stroke();
  g.restore();
}
// cụm cành mang lá, ba lớp từ tối tới sáng: viền răng cưa theo chùm chứ không tròn đều
function cumLa(g, r, P, R, { canh = 9, dai = 46, rong = 19, buoc = 14, goc = .85 }) {
  for (let lop = 0; lop < 3; lop++) {
    const k0 = [.5, .78, 1.02][lop], n = canh + (lop === 1 ? 2 : 0), le = r() * 6.28;
    for (let i = 0; i < n; i++) {
      let a = le + (i + (r() - .5) * .7) / n * 6.283, x = R + (r() - .5) * R * .5, y = R + (r() - .5) * R * .5; const L = R * ([.96, .9, .74][lop] - r() * .2) - Math.hypot(x - R, y - R) * .45, be = (r() - .5) * .012, m = Math.floor(L / buoc);
      g.strokeStyle = css([92, 78, 52], k0 * .8); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); const D = [];
      for (let s = 0; s < m; s++) { x += cos(a) * buoc; y += sin(a) * buoc; a += be * buoc + (r() - .5) * .12; g.lineTo(x, y); D.push([x, y, a]); }
      g.stroke();
      D.forEach(([X, Y, A], s) => { const t = s / m, q = 1 - t * .28; for (const p of [-1, 1]) if (r() < .93) chiecLa(g, X, Y, A + p * (goc + (r() - .5) * .5), dai * q * (.8 + r() * .4), rong * q * (.85 + r() * .3), P[Math.floor(r() * P.length)], k0 * (.86 + r() * .28) * (.86 + .2 * t), (r() - .5) * 7); });
      chiecLa(g, x, y, a, dai * .9, rong * .85, P[Math.floor(r() * P.length)], k0 * 1.1);
    }
  }
}
// lá kép lông chim nhỏ (me tây, phượng)
function cumLong(g, r, P, R) {
  for (let lop = 0; lop < 3; lop++) {
    const k0 = [.5, .78, 1.04][lop], n = [10, 11, 8][lop], le = r() * 6.28;
    for (let i = 0; i < n; i++) {
      let a = le + (i + (r() - .5) * .7) / n * 6.283, x = R + (r() - .5) * R * .6, y = R + (r() - .5) * R * .6; const L = R * ([.97, .9, .72][lop] - r() * .2) - Math.hypot(x - R, y - R) * .45, be = (r() - .5) * .01, m = Math.floor(L / 21);
      for (let s = 0; s < m; s++) {
        const X0 = x, Y0 = y; x += cos(a) * 21; y += sin(a) * 21; a += be * 21; g.strokeStyle = css([104, 96, 58], k0); g.lineWidth = 2.4; g.beginPath(); g.moveTo(X0, Y0); g.lineTo(x, y); g.stroke();
        for (const p of [-1, 1]) { // lá con xếp đôi dọc cuống phụ
          const A = a + p * (.85 + (r() - .5) * .4), l = (58 - 22 * s / m) * (.8 + r() * .4), c = P[Math.floor(r() * P.length)]; const kl = k0 * (.84 + r() * .34); g.fillStyle = css(c, kl * .5); g.beginPath(); g.ellipse(x + cos(A) * l * .5, y + sin(A) * l * .5, l * .48, 5.4, A, 0, 6.3); g.fill(); g.fillStyle = css(c, kl); g.beginPath(); // lót tối dưới lá con cho khỏi thủng thành lưới
          for (let d = 5; d < l; d += 7.4) { const X = x + cos(A) * d, Y = y + sin(A) * d, z = 13 * (1 - .45 * d / l); for (const q of [-1, 1]) { const B = A + q * 1.12, cx = X + cos(B) * z * .55, cy = Y + sin(B) * z * .55; g.moveTo(cx + cos(B) * z * .6, cy + sin(B) * z * .6); g.ellipse(cx, cy, z * .62, 3.3, B, 0, 6.3); } }
          g.fill();
        }
      }
    }
  }
}
// chùm lá dài buông (xoài, mít): lá mọc toả từ đầu cành
function cumXoai(g, r, P, R) {
  for (let lop = 0; lop < 3; lop++) {
    const k0 = [.48, .74, 1][lop], n = [15, 17, 13][lop], le = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = le + (i + (r() - .5) * .6) / n * 6.283, d = R * [.66, .5, .34][lop] * (i % 3 === 0 ? .15 + r() * .4 : .7 + r() * .5), x = R + cos(a) * d, y = R + sin(a) * d, m = 9 + Math.floor(r() * 4), non = lop === 1 && r() < .07;
      for (let s = 0; s < m; s++) { const A = a + (s - (m - 1) / 2) / m * 5.2 + (r() - .5) * .3, xa = 1 - .3 * Math.abs(s / (m - 1) - .5) * 2; chiecLa(g, x, y, A, R * .31 * xa * (.85 + r() * .3), 17 + r() * 4, non ? [104, 108, 54] : P[Math.floor(r() * P.length)], k0 * (.84 + r() * .32), (r() - .5) * 26); }
    }
  }
}
// tàu lá lông chim nằm ngang: gốc bên trái, ngọn bên phải
function tauLa(g, r, w, h, { P, tran, buoc, rongLa, g0, g1, song, day, kho = 0, sau = .5 }) {
  const y0 = h / 2; for (let lop = 0; lop < 2; lop++) {
    const k0 = lop ? 1 : .6;
    for (let x = tran * w + (lop ? 0 : buoc * .5); x < w - 12; x += buoc * (.86 + r() * .28)) {
      const t = (x / w - tran) / (1 - tran), dang = Math.pow(Math.sin(Math.min(1, t * 1.5 + .12) * PI * .5), .8) * (t > .62 ? Math.sqrt(Math.max(.08, 1 - ((t - .62) / .4) ** 2)) : 1);
      for (const p of [-1, 1]) {
        if (r() < (lop ? .035 : 1 - sau)) continue; const a = p * (mix(g0, g1, t) + (lop ? 0 : .1)) + (r() - .5) * .16, L = Math.min((h / 2 - 5) * dang / Math.max(.3, Math.abs(sin(a))), w - 6 - x) * (.8 + r() * .22) * (lop ? 1 : .8); if (L < 8) continue;
        const c = P[Math.floor(r() * P.length)], k = k0 * (.82 + r() * .34), ex = x + cos(a) * L, ey = y0 + sin(a) * L, nx = -sin(a) * rongLa / 2, ny = cos(a) * rongLa / 2, mx = x + cos(a) * L * .45, my = y0 + sin(a) * L * .45;
        g.fillStyle = css(c, k); g.beginPath(); g.moveTo(x - nx * .5, y0 - ny * .5); g.quadraticCurveTo(mx - nx * 1.7, my - ny * 1.7, ex, ey); g.quadraticCurveTo(mx + nx * 1.7, my + ny * 1.7, x + nx * .5, y0 + ny * .5); g.fill();
        g.fillStyle = css(c, k * 1.2); g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(mx - nx * 1.6, my - ny * 1.6, ex, ey); g.quadraticCurveTo(mx, my, x, y0); g.fill();
        if (r() < kho) { g.strokeStyle = css([134, 118, 78], k); g.lineWidth = rongLa * .32; g.beginPath(); g.moveTo(mix(x, ex, .84), mix(y0, ey, .84)); g.lineTo(ex, ey); g.stroke(); }
      }
    }
  }
  g.fillStyle = css(song); g.beginPath(); g.moveTo(0, y0 - day); g.quadraticCurveTo(w * tran, y0 - day * .62, w - 14, y0 - 1.6); g.lineTo(w - 14, y0 + 1.6); g.quadraticCurveTo(w * tran, y0 + day * .62, 0, y0 + day); g.fill();
  g.fillStyle = css(song, 1.22); g.beginPath(); g.moveTo(0, y0 - day * .5); g.lineTo(w - 14, y0 - 1); g.lineTo(w - 14, y0 + .3); g.lineTo(0, y0 + day * .1); g.fill();
}
// bụi cỏ nhìn ngang, gốc ở đáy ô
function buiCo(g, r, w, h, { P, n, bong, rong, xoe }) {
  const la = (x0, xt, H, wd, c, k) => { const y1 = h - H, nx = wd / 2, cx = x0 + (xt - x0) * .22, cy = h - H * .72; const q = g.createLinearGradient(0, h, 0, y1); q.addColorStop(0, css(c, k * .5)); q.addColorStop(.35, css(c, k * .85)); q.addColorStop(1, css(c, k * 1.16)); g.fillStyle = q; g.beginPath(); g.moveTo(x0 - nx, h); g.quadraticCurveTo(cx - nx, cy, xt, y1); g.quadraticCurveTo(cx + nx, cy + 4, x0 + nx, h); g.fill(); };
  for (let i = 0; i < n; i++) {
    const t = i / n, x0 = w / 2 + (r() - .5) * w * .36, e = (x0 - w / 2) / (w * .18), xt = Math.max(8, Math.min(w - 8, x0 + e * w * xoe + (r() - .5) * w * .3)), H = h * (t < .5 ? .62 + r() * .3 : .38 + r() * .4), c = r() < .16 ? [172, 150, 92] : P[Math.floor(r() * P.length)];
    la(x0, xt, H, rong * (.8 + r() * .5), c, .66 + .5 * t);
    if (r() < .4) { // lá gãy gục đầu
      const X = mix(x0, xt, .7), Y = h - H * .86, s = xt > x0 ? 1 : -1; g.strokeStyle = css(c, .8 + .4 * t); g.lineWidth = rong * .62; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + s * 22, Y - 16, X + s * (44 + r() * 26), Y + 24 + r() * 30); g.stroke(); }
  }
  for (let i = 0; i < bong; i++) { // bông lau trắng ngà
    const x0 = w / 2 + (r() - .5) * w * .28, xt = Math.max(46, Math.min(w - 46, x0 + (x0 - w / 2) * 1.5 + (r() - .5) * 70)), y1 = 10 + r() * h * .24, L = 112 + r() * 50, dx = (xt - x0) * .5 + 26; g.strokeStyle = css([166, 158, 102]); g.lineWidth = 3.2; g.beginPath(); g.moveTo(x0, h); g.quadraticCurveTo(x0 + (xt - x0) * .2, h * .5, xt, y1 + 8); g.stroke();
    for (let j = 0; j < 300; j++) { const t = Math.pow(r(), .85), y = y1 + t * L, x = xt - dx * t * L / h * 1.4, e = (r() + r() - 1), l = e * 15 * Math.sin(Math.min(1, t * 1.1 + .06) * PI), n = 14 + r() * 20, v = .8 + r() * .26 - Math.abs(e) * .1; g.strokeStyle = css(r() < .3 ? [204, 188, 166] : [226, 219, 204], v); g.lineWidth = 1.2 + r() * 1.1; g.beginPath(); g.moveTo(x + l * .25, y + 10); g.quadraticCurveTo(x + l * .7, y - n * .3, x + l + (r() - .5) * 5, y - n * .8); g.stroke(); }
  }
}
function cumHoa(g, r, R, mau, tyLe) { // hoa giấy: lá bắc ba cánh lẫn lá xanh
  const P = ['#4f7a35', '#41682c', '#64904a'].map(hex); for (let lop = 0; lop < 3; lop++) for (let i = 0; i < 150; i++) {
    const a = r() * 6.283, lob = .78 + .2 * sin(a * 3 + 1) + .1 * sin(a * 7), d = Math.pow(r(), .6) * R * .93 * lob, x = R + cos(a) * d, y = R + sin(a) * d, k = [.55, .82, 1.04][lop] * (.84 + r() * .3);
    if (r() > tyLe + d / R * .22) { chiecLa(g, x, y, r() * 6.28, 24, 13, P[Math.floor(r() * 3)], k); continue; }
    const c = mau[Math.floor(r() * mau.length)], b = r() * 6.28; for (let p = 0; p < 3; p++) chiecLa(g, x, y, b + p * 2.09 + (r() - .5) * .3, 15, 14, c, k * (.9 + r() * .2)); if (lop === 2) { g.fillStyle = '#f6f0dc'; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
  }
}
function voCay(g, r, w, h, nen, { doc = 0, vong = 0, dom = 0, soc = null }) { // vỏ cây: tối dần hai mép cho tròn thân
  g.fillStyle = css(nen); g.fillRect(0, 0, w, h); const anh = doc > 20 && CH?.anhMau(doc > 60 ? 'vo2' : 'vo1'); if (anh) { g.drawImage(anh, 0, 0, anh.width * .5, anh.height, 0, 0, w, h); g.globalCompositeOperation = 'multiply'; g.fillStyle = css(nen, doc > 60 ? 1.9 : 1.35); g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; return; }
  for (let i = 0; i < 900; i++) { const v = .8 + r() * .42; g.fillStyle = css(nen, v); g.globalAlpha = .35; g.fillRect(r() * w, r() * h, 3 + r() * 9, 5 + r() * 26); } g.globalAlpha = 1;
  for (let i = 0; i < doc; i++) { let x = r() * w, y = r() * h; g.strokeStyle = css(nen, .62 + r() * .2); g.lineWidth = 1.2 + r() * 1.8; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (r() - .5) * 9; y += 14 + r() * 16; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < vong; i++) { const y = (i + .5) / vong * h + (r() - .5) * 6; g.fillStyle = css(nen, .58); g.fillRect(0, y, w, 4.5); g.fillStyle = css(nen, 1.22); g.fillRect(0, y + 4.5, w, 4); }
  for (let i = 0; i < dom; i++) { g.globalAlpha = .22; g.fillStyle = r() < .5 ? '#8f9a72' : '#c9c6b4'; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + r() * 14, 5 + r() * 20, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  if (soc) for (let i = 0; i < 46; i++) { g.globalAlpha = .55; g.fillStyle = css(soc[Math.floor(r() * soc.length)]); g.fillRect(r() * w, r() * h, 3 + r() * 10, 60 + r() * 160); } g.globalAlpha = 1;
}
function veAtlas() {
  const c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: AW, height: AH }) : new OffscreenCanvas(AW, AH), g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = g.lineJoin = 'round';
  const o = (k, hat, ve) => { const [x, y, w, h] = O[k]; g.save(); g.beginPath(); g.rect(x + 3, y + 3, w - 6, h - 6); g.clip(); g.translate(x, y); ve(rng(hat), w, h); g.restore(); };
  const X = a => a.map(hex);
  o('la', 41, r => cumLa(g, r, X(['#4c7a30', '#648f3c', '#3f6a29', '#7ea348', '#557f36']), 256, { canh: 12, dai: 41, rong: 18, buoc: 12.5 }));
  o('long', 42, r => cumLong(g, r, X(['#4f7f33', '#6b9843', '#436d2b', '#86aa50']), 256));
  o('xoai', 43, r => cumXoai(g, r, X(['#37602a', '#4a7633', '#2f5526', '#5d8740']), 256));
  o('lau', 44, (r, w, h) => buiCo(g, r, w, h, { P: X(['#7c8c48', '#8f9a55', '#6d8040', '#a19f5e']), n: 118, bong: 9, rong: 8, xoe: .34 }));
  o('co', 45, (r, w, h) => buiCo(g, r, w, h, { P: X(['#5f8438', '#749747', '#4e722e', '#8ba456']), n: 118, bong: 0, rong: 12, xoe: .5 }));
  o('dnuoc', 46, (r, w, h) => tauLa(g, r, w, h, { P: X(['#4d7a35', '#5f8c40', '#416b2e', '#729a4a']), tran: .2, buoc: 13.6, rongLa: 9.4, g0: .92, g1: .5, song: [124, 128, 72], day: 10, kho: .12, sau: .4 }));
  o('dua', 47, (r, w, h) => tauLa(g, r, w, h, { P: X(['#527d33', '#69923f', '#446d2b', '#83a64c']), tran: .13, buoc: 11.5, rongLa: 8, g0: 1.1, g1: .46, song: [140, 140, 74], day: 7, kho: .05, sau: .5 }));
  o('giay', 48, r => cumHoa(g, r, 128, X(['#c22a86', '#d43f9b', '#a81f74', '#dc5aa8']), .6)); o('giay2', 49, r => cumHoa(g, r, 128, X(['#e08a4e', '#e9a06a', '#e7b7b4', '#d9705a']), .5));
  o('leo', 50, (r, w) => { const P = X(['#4f7c34', '#3f692b', '#679343', '#35591f']); for (let l = 0; l < 3; l++) for (let i = 0; i < 120; i++) chiecLa(g, r() * w, r() * w, 1.57 + (r() - .5) * 1.5, 30, 24, P[Math.floor(r() * 4)], [.5, .78, 1.04][l] * (.84 + r() * .3)); });
  o('bui', 51, r => cumLa(g, r, X(['#55803a', '#6c9445', '#456d2d', '#86a653']), 128, { canh: 9, dai: 27, rong: 13, buoc: 9 }));
  o('chuoi', 52, (r, w, h) => { const P = X(['#5c8f38', '#6f9f45', '#4f8230', '#7fac52']), y0 = h / 2; for (let x = 70; x < w - 6;) { const n = 12 + r() * 34, t = x / w, H = (h / 2 - 5) * Math.pow(Math.sin(Math.min(1, t * 2.6) * PI * .5), .7) * (t > .7 ? Math.sqrt(Math.max(.02, 1 - ((t - .7) / .3) ** 2)) : 1); for (const p of [-1, 1]) { const c = P[Math.floor(r() * 4)], k = (p > 0 ? .86 : 1.06) * (.9 + r() * .16), xe = r() < .3 ? 7 : 1.2, L = H * (.93 + r() * .07); g.fillStyle = css(c, k); g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + 6, y0 + p * L * .6, x + 18, y0 + p * L); g.lineTo(x + n + 18 - xe, y0 + p * L * (.97 + r() * .03)); g.quadraticCurveTo(x + n + 5, y0 + p * L * .6, x + n + 1, y0); g.fill(); g.strokeStyle = css(c, k * .86); g.lineWidth = 1.2; for (let s = 4; s < n - 2; s += 6) { g.beginPath(); g.moveTo(x + s, y0); g.quadraticCurveTo(x + s + 6, y0 + p * L * .6, x + s + 17, y0 + p * L * .97); g.stroke(); } if (r() < .3) { g.strokeStyle = css([150, 120, 62]); g.lineWidth = 5; g.beginPath(); g.moveTo(x + 18, y0 + p * L); g.lineTo(x + n + 14, y0 + p * L * .99); g.stroke(); } } x += n; } g.fillStyle = css([150, 168, 88]); g.beginPath(); g.moveTo(0, y0 - 11); g.lineTo(w - 16, y0 - 1.6); g.lineTo(w - 16, y0 + 1.6); g.lineTo(0, y0 + 11); g.fill(); });
  // vỏ, quả: phủ kín ô nên không cắt mép
  const v = (k, hat, ve) => { const [x, y, w, h] = O[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); ve(rng(hat), w, h); g.restore(); };
  v('voXam', 60, (r, w, h) => voCay(g, r, w, h, [134, 126, 110], { doc: 26, dom: 26 })); v('voNau', 61, (r, w, h) => voCay(g, r, w, h, [98, 87, 72], { doc: 90, dom: 12 }));
  v('voDua', 62, (r, w, h) => voCay(g, r, w, h, [138, 126, 106], { doc: 16, vong: 17, dom: 10 })); v('voCau', 63, (r, w, h) => voCay(g, r, w, h, [158, 152, 138], { vong: 8, dom: 22 }));
  v('beXanh', 64, (r, w, h) => voCay(g, r, w, h, [104, 134, 66], { doc: 6 })); v('voChuoi', 65, (r, w, h) => voCay(g, r, w, h, [128, 138, 76], { doc: 10, soc: [[112, 82, 50], [146, 118, 74], [96, 118, 56]] }));
  v('voThoi', 70, (r, w, h) => { // thân chà là: sẹo gốc bẹ hình thoi so le
    g.fillStyle = css([58, 47, 36]); g.fillRect(0, 0, w, h); const C = 4, H = 13, a = w / C, b2 = h / H; for (let j = -1; j <= H; j++) for (let i = -1; i <= C; i++) { const x = (i + .5 + (j & 1) * .5) * a, y = (j + .5) * b2, k = .8 + r() * .36, c = r() < .2 ? [120, 108, 88] : [112, 92, 68];
      g.fillStyle = css(c, k); g.beginPath(); g.moveTo(x - a * .5, y + b2 * .1); g.quadraticCurveTo(x, y - b2 * 1.05, x + a * .5, y + b2 * .1); g.quadraticCurveTo(x, y + b2 * .95, x - a * .5, y + b2 * .1); g.fill();
      g.fillStyle = css(c, k * 1.3); g.beginPath(); g.moveTo(x - a * .42, y + b2 * .04); g.quadraticCurveTo(x, y - b2 * .9, x + a * .42, y + b2 * .04); g.quadraticCurveTo(x, y - b2 * .3, x - a * .42, y + b2 * .04); g.fill();
      g.strokeStyle = css([44, 35, 27]); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x - a * .5, y + b2 * .14); g.quadraticCurveTo(x, y + b2 * 1, x + a * .5, y + b2 * .14); g.stroke(); for (let q = 0; q < 4; q++) { g.strokeStyle = css(c, k * .7); g.lineWidth = 1.2; const X = x + (r() - .5) * a * .5; g.beginPath(); g.moveTo(X, y - b2 * .2); g.lineTo(X + (r() - .5) * 5, y + b2 * .45); g.stroke(); } } });
  v('quaXanh', 66, (r, w, h) => voCay(g, r, w, h, [106, 132, 58], {})); v('quaVang', 67, (r, w, h) => voCay(g, r, w, h, [178, 158, 74], {})); v('quaNau', 68, (r, w, h) => voCay(g, r, w, h, [92, 66, 44], {})); v('cui', 69, (r, w, h) => voCay(g, r, w, h, [86, 66, 46], { doc: 20 }));
  // Hạ độ tươi như cây cũ; điểm trong suốt mang màu trung bình của ô để mip không viền đen
  const im = g.getImageData(0, 0, AW, AH), D = im.data;
  for (const k in O) {
    const [x, y, w, h] = O[k], hoa = /giay/.test(k), vo = /^vo|be|qua|cui/.test(k), S = hoa ? .86 : vo ? .94 : .6, T = vo || hoa ? [1, .97, .9] : [1.08, 1, .86]; let R = 0, G = 0, B = 0, n = 0;
    for (let j = y; j < y + h; j++) for (let i = (j * AW + x) * 4, e = i + w * 4; i < e; i += 4) { if (D[i + 3] < 24) continue; const l = D[i] * .3 + D[i + 1] * .6 + D[i + 2] * .1; const a = D[i] = (l + (D[i] - l) * S) * T[0], b = D[i + 1] = (l + (D[i + 1] - l) * S) * T[1], c = D[i + 2] = (l + (D[i + 2] - l) * S) * T[2]; R += a; G += b; B += c; n++; }
    R = R / n * .86; G = G / n * .86; B = B / n * .86; for (let j = y; j < y + h; j++) for (let i = (j * AW + x) * 4, e = i + w * 4; i < e; i += 4) if (D[i + 3] < 24) { D[i] = R; D[i + 1] = G; D[i + 2] = B; D[i + 3] = 0; }
  }
  const t = new THREE.DataTexture(new Uint8Array(D.buffer), AW, AH, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* ---------- vật liệu ---------- */
// aw: x sáng tối (AO), y ngả vàng (+) hoặc ngả xanh đậm (-), z độ đưa theo gió (m), w tầm mờ khi sát ống kính, x 1 m (0 = vỏ cây, quả; âm = tấm lá tán, ẩn khi nhìn sát cạnh)
// dl: x khoảng cách đổi bản gần/xa, y khoảng cách hết vẽ; chỉ có tác dụng khi uLod > 0 (Rung bật)
export const uLod = { value: 0 };
function vatLieu(tex, xa) {
  const m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: true }); m.userData.tint = true; m.name = xa ? 'cay-xa' : 'cay-gan';
  patch(m, {
    key: xa ? 'cayx' : 'cayg', uniforms: { uLod },
    vPars: 'attribute vec4 aw;attribute vec2 dl;varying vec4 vA;uniform float uLod;float hc(vec2 p){p=fract(p*vec2(.1031,.1030)*7.13);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\n',
    vert: `vA=aw;
#ifdef USE_INSTANCING
vec3 ip=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;float hi=hc(ip.xz);vA.x*=(.84+.28*hi)*(1.+.15*sin(ip.x*.061+1.3*sin(ip.z*.043))*sin(ip.z*.057+.8));vA.y+=(fract(hi*7.7)-.5)*.2;
vec2 wd=vec2(.82,.57);float s2=1./max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),1e-4);wd=vec2(dot(instanceMatrix[0].xz,wd),dot(instanceMatrix[2].xz,wd))*s2;
#else
vec3 ip=vec3(0.);vec2 wd=vec2(.82,.57);
#endif
float ph=dot(ip.xz,vec2(.11,.08)),gu=.55+.45*sin(uTime*.42-ph*.55);transformed.xz+=wd*(sin(uTime*1.25-ph+position.y*.12)*.6+.35)*gu*aw.z*uWind;transformed+=vec3(sin(uTime*3.1+position.x*2.3+ip.x),sin(uTime*2.6+position.z*2.9+ip.z)*.6,cos(uTime*2.9+position.y*2.1))*.055*aw.z*uWind;
#ifdef USE_INSTANCING
if(uLod>0.){float dI=distance(cameraPosition.xz,ip.xz),k=dl.x*uLod*(.9+.2*fract(hi*3.3));` + (xa ? 'if(dI<k||dI>dl.y*uLod)transformed*=0.;else transformed*=(1.+.28*smoothstep(k*2.,dl.y*uLod*.7,dI)*step(dl.x,70.))*smoothstep(dl.y*uLod,dl.y*uLod*.86,dI);}' : 'if(dI>=k)transformed*=0.;}') + '\n#endif\n',
    fPars: 'varying vec4 vA;\n',
    color: `{vec2 q=vMapUv*vec2(${AW}.,${AH}.);vec2 dx=dFdx(q),dy=dFdy(q);float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));diffuseColor.a*=1.+ml*${xa ? '.34' : '.26'};}
${xa ? '' : 'float cd=distance(cameraPosition,vWP),mg=abs(vA.w);if(cd<1.*mg&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=smoothstep(.3*mg,1.*mg,cd)*1.12-.1)discard;'}
if(vA.w<0.){vec3 fn=cross(dFdx(vWP),dFdy(vWP)),fv=cameraPosition-vWP;diffuseColor.a*=smoothstep(.15,.46,abs(dot(fn,fv))/max(length(fn)*length(fv),1e-6));}
diffuseColor.rgb*=vA.x;{float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vA.y>0.?l*vec3(1.62,1.06,.38):l*vec3(.62,1.02,.78),clamp(abs(vA.y),0.,1.));}`,
    normal: 'if(!gl_FrontFacing)normal=-normal;', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.05,.065,.015)*(1.-uNight)*step(.001,abs(vA.w));'
  });
  return xuyenLa(m, 'step(.001,abs(vA.w))'); // chỉ lá (vA.w khác 0)
}

/* ---------- dựng hình ---------- */
class HC { // gom đỉnh; mọi mảnh của một cây vào một lưới
  constructor(d, x) { this.p = []; this.n = []; this.u = []; this.w = []; this.i = []; this.d = d; this.x = x; }
  v(x, y, z, nx, ny, nz, u, v, w) { const l = Math.hypot(nx, ny, nz) || 1; this.p.push(x, y, z); this.n.push(nx / l, ny / l, nz / l); this.u.push(u, v); this.w.push(w[0], w[1], w[2], w[3]); return this.p.length / 3 - 1; }
  geo() {
    const g = new THREE.BufferGeometry(), F = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)), n = this.p.length / 3; F('position', this.p, 3); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n.map(v => Math.round(v * 127))), 3, true)); F('uv', this.u, 2); F('aw', this.w, 4);
    const dl = new Float32Array(n * 2); for (let k = 0; k < n; k++) { dl[k * 2] = this.d; dl[k * 2 + 1] = this.x; } g.setAttribute('dl', new THREE.BufferAttribute(dl, 2)); g.setIndex(new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const UV = (o, s, t) => { const [x, y, w, h] = O[o]; return [(x + 3 + s * (w - 6)) / AW, (y + 3 + t * (h - 6)) / AH]; };
const E = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
// Tấm lá có giữa phồng nhẹ (5 đỉnh, 4 tam giác) hoặc phẳng (2 tam giác). nc: [tâm tán, bán kính ngang, đứng] để pháp tuyến ôm theo tán
function tam(b, o, x, y, z, s, rx, ry, rz, w, nc, phong = .22, cum = null) {
  E.set(rx, ry, rz); V1.set(1, 0, 0).applyEuler(E); V2.set(0, 1, 0).applyEuler(E); V3.set(0, 0, 1).applyEuler(E); const N = (X, Y, Z) => { let nx = (X - nc[0]) / nc[3], ny = (Y - nc[1]) / nc[4] + .3, nz = (Z - nc[2]) / nc[3]; if (cum) { nx = nx * .68 + (X - cum[0]) / cum[3] * .32; ny = ny * .68 + (Y - cum[1]) / cum[3] * .32; nz = nz * .68 + (Z - cum[2]) / cum[3] * .32; } return [nx, ny, nz]; };
  const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const X = x + (V1.x * i + V2.x * j) * s, Y = y + (V1.y * i + V2.y * j) * s, Z = z + (V1.z * i + V2.z * j) * s; return b.v(X, Y, Z, ...N(X, Y, Z), ...UV(o, (i + 1) / 2, (1 - j) / 2), w); });
  if (!phong) { b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); return; }
  let d = phong * s; if (V3.x * (x - nc[0]) + V3.y * (y - nc[1]) + V3.z * (z - nc[2]) < 0) d = -d; const X = x + V3.x * d, Y = y + V3.y * d, Z = z + V3.z * d, c = b.v(X, Y, Z, ...N(X, Y, Z), ...UV(o, .5, .5), w); for (let k = 0; k < 4; k++) b.i.push(q[k], q[(k + 1) % 4], c);
}
// Thân, cành: ống theo đường gấp khúc [x, y, z, r]; vân lặp soi gương theo từng đoạn nên không hở mép
function ong(b, o, P, canh, w = [1, 0, 0, 0], w1 = w) {
  const A = [], n = P.length; for (let k = 0; k < n; k++) {
    const p = P[k], a = P[Math.max(0, k - 1)], c = P[Math.min(n - 1, k + 1)]; V1.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); V2.set(0, 0, 1); if (Math.abs(V1.z) > .9) V2.set(1, 0, 0); V3.crossVectors(V2, V1).normalize(); V2.crossVectors(V1, V3); const h = []; const t = k / (n - 1), ww = w.map((v, i) => mix(v, w1[i], t));
    for (let s = 0; s <= canh; s++) { const g = s / canh * 6.2832, cx = cos(g), sx = sin(g), nx = V3.x * cx + V2.x * sx, ny = V3.y * cx + V2.y * sx, nz = V3.z * cx + V2.z * sx, m = s / canh * 2; h.push(b.v(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz, ...UV(o, m > 1 ? 2 - m : m, k & 1), ww)); } A.push(h);
  }
  for (let k = 0; k + 1 < n; k++) for (let s = 0; s < canh; s++) { const a = A[k][s], c = A[k][s + 1], d = A[k + 1][s + 1], e = A[k + 1][s]; b.i.push(a, c, d, a, d, e); }
}
// Tàu lá: sống lá cong theo góc nâng el, võng dần tổng cộng `vo` rad; gấp chữ V góc `gap` (âm = rủ xuống)
function tau(b, o, x, y, z, az, el, vo, L, hw, { gap = .5, seg = 5, xoan = 0, w = [1, 0, 0, 1], gio = .3, e = 1.4, kho = 0, len = .55, toi = .62, don = false }) {
  const ax = cos(az), az_ = sin(az), H = []; let px = x, py = y, pz = z; for (let k = 0; k <= seg; k++) {
    const t = k / seg, g = el - vo * Math.pow(t, e), ce = cos(g), se = sin(g); if (k) { const gm = el - vo * Math.pow((k - .5) / seg, e); px += cos(gm) * ax * L / seg; py += sin(gm) * L / seg; pz += cos(gm) * az_ * L / seg; }
    let nx = -se * ax, ny = ce, nz = -se * az_, sx = -az_, sy = 0, sz = ax; if (xoan) { const c = cos(xoan * t), s = sin(xoan * t), a = nx, m = ny, q = nz; nx = a * c + sx * s; ny = m * c + sy * s; nz = q * c + sz * s; sx = sx * c - a * s; sy = sy * c - m * s; sz = sz * c - q * s; }
    const cg = cos(gap) * hw, sg = sin(gap) * hw, W = [w[0] * mix(toi, 1.06, Math.min(1, t * 1.6)), w[1] + kho * t, gio * Math.pow(t, 1.6), w[3]], un = nx * .55, vn = ny * .55 + len, wn = nz * .55;
    const q = [[-1, 0], [0, .5], [1, 1]].filter(c => !don || c[0]).map(([s, v]) => b.v(px + sx * s * cg + nx * Math.abs(s) * sg, py + sy * s * cg + ny * Math.abs(s) * sg, pz + sz * s * cg + nz * Math.abs(s) * sg, un + sx * s * .45, vn + sy * s * .45, wn + sz * s * .45, ...UV(o, t, v), W)); H.push(q);
  }
  for (let k = 0; k < seg; k++) for (let c = 0; c + 1 < H[0].length; c++) b.i.push(H[k][c], H[k][c + 1], H[k + 1][c + 1], H[k][c], H[k + 1][c + 1], H[k + 1][c]);
}
function qua(b, o, x, y, z, r, ry = r, ao = 1) { // hai chóp, hai vòng tám cạnh: 32 tam giác, pháp tuyến trơn
  const D = (i, j, k) => b.v(x + i * r, y + j * ry, z + k * r, i, j + .15, k, ...UV(o, .5 + i * .4, .5 - j * .4 + k * .1), [ao * (.86 + .14 * j), 0, 0, 0]), t = D(0, 1, 0), d = D(0, -1, 0), A = [.5, -.5].map(h => Array.from({ length: 8 }, (_, k) => D(cos(k * .7854) * .87, h, sin(k * .7854) * .87)));
  for (let k = 0; k < 8; k++) { const q = (k + 1) % 8, [u, l] = A; b.i.push(t, u[q], u[k], u[k], u[q], l[k], u[q], l[q], l[k], d, l[k], l[q]); }
}

// Tán gồm nhiều cụm lá ở đầu cành. C: [x, y, z, cỡ]. Bản xa: mỗi cụm một tấm to.
function tanLa(b, r, o, C, nc, xa, { per = 7, ao = .5, hue = 0, gio = .16, dep = .62, to = 1.62, mo = -1, sangXa = 1, co = 1 }) {
  let nn = 0; for (const [x, y, z, q, o2] of C) {
    const sau = Math.min(1, Math.hypot((x - nc[0]) / nc[3], (y - nc[1]) / nc[4], (z - nc[2]) / nc[3])), cum = [x, y - q * .2, z, q];
    if (xa) { const s = q * to, a = Math.atan2(x - nc[0], z - nc[2]); tam(b, o2 || o, x, y, z, s * .72, -.45 + (r() - .5) * .8, a + (nn++ & 1 ? 1.4 : 0) + (r() - .5) * .9, r() * 6.28, [mix(ao, 1.03, sau * .5 + .5 * Math.min(1, Math.max(0, (y - nc[1]) / nc[4] * .5 + .5))) * sangXa, hue, gio * .7, mo], nc, 0, cum); continue; }
    for (let i = 0; i < per; i++) {
      const a = r() * 6.283, t = Math.acos(1 - 2 * ((i + .5) / per)), d = q * (.32 + r() * .5), X = x + sin(t) * cos(a) * d, Y = y + cos(t) * d * dep, Z = z + sin(t) * sin(a) * d, s = q * co * (.6 + r() * .28);
      const v = Math.min(1, Math.hypot((X - nc[0]) / nc[3], (Y - nc[1]) / nc[4], (Z - nc[2]) / nc[3])), cao = Math.min(1, Math.max(0, (Y - nc[1]) / nc[4] * .5 + .5)), sang = mix(ao, 1.06, Math.min(1, v * v * .55 + cao * .5)) * (.92 + r() * .16);
      tam(b, o2 || o, X, Y, Z, s, -1.57 + (r() - .5) * 2.1, r() * 6.28, (r() - .5) * 2.4, [sang, hue + (r() - .5) * .12, gio * (.5 + .5 * v), mo], nc, .24, cum);
    }
  }
}
const elip = (r, n, cx, cy, cz, R, H, q, { duoi = -.62, tron = .8, lech = .22 } = {}) => { // rải cụm đều trên vỏ elip (xoắn ốc), bỏ phần đáy
  const C = []; for (let i = 0; i < n; i++) { const t = 1 - (i + .5) / n * (1 - duoi), a = i * 2.39996 + r() * .5, h = Math.sqrt(Math.max(0, 1 - t * t)), k = tron * (1 - lech / 2 + (r() - .5) * lech); C.push([cx + cos(a) * h * R * k, cy + t * H * k, cz + sin(a) * h * R * k, q * (.8 + r() * .42)]); } return C; };

const L = LOAI, KG = [];
KG[0] = [(b, xa) => { // tán tròn vừa phải, hai thân phụ
  const r = rng(11), W = [1, 0, 0, 0], nc = [.1, 5.35, 0, 3, 2.75]; ong(b, 'voXam', [[0, -.3, 0, .2], [.04, 1.4, .02, .155], [.12, 2.9, .03, .135], [.16, 4.6, .04, .08]], xa ? 3 : 8, W); const C = elip(r, xa ? 13 : 16, .1, 5.35, 0, 3.05, 2.75, 1.16);
  if (!xa) C.forEach(([x, y, z], i) => { if (i % 2 === 0) ong(b, 'voXam', [[.12, 2.6 + (i % 5) * .35, .03, .062], [x * .5, y * .62 + 1.1, z * .5, .04], [x * .92, y - .15, z * .92, .016]], 4, [.75, 0, 0, 0]); }); tanLa(b, r, 'la', C, nc, xa, { ao: .46, to: 1.8, sangXa: 1.08 }); tanLa(b, r, 'la', xa ? [[.1, 5.5, 0, 1.7], [.1, 4.6, .5, 1.6]] : [[.1, 6, 0, 1.45], [.1, 4.9, 0, 1.35]], nc, xa, { ao: .46 });
}, (b, xa) => { // tán đặc, xanh sẫm hơn, lệch nhẹ
  const r = rng(12), W = [.92, 0, 0, 0], nc = [-.1, 4.9, .1, 3.1, 2.7]; ong(b, 'voNau', [[0, -.3, 0, .22], [-.03, 1.1, 0, .17], [-.08, 2.3, .06, .15], [-.1, 4.2, .1, .08]], xa ? 3 : 8, W); const C = elip(r, xa ? 13 : 19, -.1, 4.9, .1, 3.15, 2.7, 1.18, { duoi: -.7, lech: .18 }); C.push([1.2, 7.1, .5, .8]);
  if (!xa) C.forEach(([x, y, z], i) => { if (i % 3 === 0) ong(b, 'voNau', [[-.08, 2.1 + (i % 4) * .3, .06, .07], [x * .5, y * .6 + 1, z * .5, .045], [x * .9, y - .15, z * .9, .018]], 4, [.7, 0, 0, 0]); }); tanLa(b, r, 'xoai', C, nc, xa, { ao: .5, hue: .05, to: 1.8, sangXa: 1.06 }); tanLa(b, r, 'xoai', xa ? [[0, 5.1, 0, 1.75], [-.2, 4.2, .3, 1.6]] : [[-.1, 5.6, 0, 1.6], [-.1, 4.4, .1, 1.5], [.1, 6.3, -.5, 1.2]], nc, xa, { ao: .46 });
}];
KG[1] = [(b, xa) => { // sao, dầu: thân thẳng xám nhạt, tán thuôn ở nửa trên
  const r = rng(21), nc = [0, 10.9, 0, 2.8, 4.9]; ong(b, 'voXam', [[0, -.3, 0, .27], [0, .7, 0, .2], [.03, 4, .02, .17], [.06, 7.5, 0, .14], [.05, 11, .03, .09], [.02, 14.2, 0, .03]], xa ? 3 : 8, [1.06, 0, 0, 0], [.9, 0, .08, 0]); const C = []; const n = xa ? 15 : 19;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = 6.6 + t * 8.1, a = i * 2.4 + r() * .6, R = 2.75 * Math.pow(Math.sin(Math.min(1, .22 + t * .92) * PI), .55) * (.62 + r() * .22) * (t > .9 ? .3 : 1); C.push([cos(a) * R, y, sin(a) * R, (1.42 - .34 * t) * (.85 + r() * .3)]); if (!xa) ong(b, 'voXam', [[.05, Math.min(13.4, y - 1.2), 0, .05], [cos(a) * R * .9, y - .1, sin(a) * R * .9, .016]], 4, [.7, 0, 0, 0]); }
  if (xa) C.push([0, 9.4, 0, 1.4]); tanLa(b, r, 'la', C, nc, xa, { per: 6, ao: .46, hue: -.06, gio: .26, to: 1.75 });
}, (b, xa) => { // cao, tán hai tầng thưa, thân hơi cong
  const r = rng(22), nc = [.3, 12.2, 0, 3, 4.6]; ong(b, 'voXam', [[0, -.3, 0, .25], [.02, .8, 0, .185], [.12, 4.5, .02, .16], [.26, 8.5, .05, .125], [.34, 12, 0, .08], [.3, 15, 0, .03]], xa ? 3 : 8, [1.1, 0, 0, 0], [.92, 0, .08, 0]);
  const C = [], th = xa ? [[9.3, 1.9, 4, 1.3], [11.2, 2.95, 5, 1.35], [13.1, 2.5, 5, 1.3], [14.8, 1.3, 3, 1.1], [15.5, .1, 1, 1]] : [[8.6, 2, 4, 1.15], [10.6, 2.5, 6, 1.3], [12.6, 2.3, 6, 1.3], [14.4, 1.4, 4, 1.25], [15.7, .1, 1, 1.15]]; for (const [y, R, n, q] of th) for (let i = 0; i < n; i++) { const a = (i + r() * .5) / n * 6.283 + y, k = R * (.8 + r() * .3), Y = y + (r() - .5) * .9; C.push([.3 + cos(a) * k, Y, sin(a) * k, q * (.85 + r() * .3)]); if (!xa) ong(b, 'voXam', [[.28, Y - 1.3, 0, .055], [.3 + cos(a) * k * .9, Y - .1, sin(a) * k * .9, .016]], 4, [.7, 0, 0, 0]); }
  C.push([.3, 10.9, 0, 1.25], [.3, 13.2, 0, 1.2]); tanLa(b, r, 'la', C, nc, xa, { per: 6, ao: .5, hue: .1, gio: .28, to: 1.75 }); // hai cụm lõi che khe quanh thân
}];
const tanRong = (hat, o, vo, hue, day) => (b, xa) => { // sáu nhánh lớn đỡ tán dù; mọi đầu nhánh nằm trong bụng một cụm lá, không cụm nào treo không
  const r = rng(hat), nc = [0, 6.1, 0, 6.6, 3.7]; ong(b, vo, xa ? [[0, -.4, 0, .44], [.12, 2.9, .06, .3]] : [[0, -.4, 0, .52], [.05, .5, 0, .38], [.1, 1.7, .05, .33], [.12, 2.9, .06, .3]], xa ? 4 : 9, [.95, 0, 0, 0]);
  const C = [], n = xa ? 17 : day; for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = i * 2.39996 + r() * .4, R = (xa ? 5.2 : 5.7) * Math.sqrt(t) * (.94 + r() * .1), y = 9.15 - 3.1 * Math.pow(R / 5.9, 2.1) + (r() - .5) * .9; C.push([cos(a) * R, y, sin(a) * R, (1.5 + (r() - .5) * .3) * (1 - .12 * t)]); }
  if (xa) { for (let k = 0; k < 4; k++) { const a = k * 1.57 + (r() - .5) * .5, R = 2.7 + r() * .5; ong(b, vo, [[.1, 2.3, .05, .2], [cos(a) * R, 6.1 + r() * .5, sin(a) * R, .08]], 3, [.85, 0, 0, 0]); } for (let k = 0; k < 6; k++) { const a = k * 1.047 + .3; C.push([cos(a) * 5.5, 6.3 + (k & 1) * .7 + r() * .3, sin(a) * 5.5, 1.5]); } }
  else {
    const goc = C.map(c => Math.atan2(c[2], c[0])), R = C.map(c => Math.hypot(c[0], c[2])), lech = (p, q) => Math.abs(Math.atan2(sin(p - q), cos(p - q))), dung = new Set(), M = []; // M: chạc giữa của từng nhánh lớn
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + (r() - .5) * .3; let v = -1, m = 9; C.forEach((c, i) => { if (dung.has(i) || R[i] < 2.8 || R[i] > 4.5) return; const d = lech(goc[i], a); if (d < m) { m = d; v = i; } }); if (v < 0) continue; dung.add(v); const c = C[v], g = goc[v], p = [cos(g + (r() - .5) * .3) * R[v] * .42, 4.1 + r() * .5, sin(g + (r() - .5) * .3) * R[v] * .42]; M.push([g, p]); ong(b, vo, [[.1, 2.3, .05, .2], [...p, .14], [c[0] * .74, mix(p[1], c[1], .62), c[2] * .74, .08], [c[0] * .96, c[1] - .5, c[2] * .96, .035]], 6, [.85, 0, 0, 0], [.6, 0, 0, 0]); }
    C.forEach((c, i) => { if (dung.has(i)) return; let p = [.12, 2.75, .06], g = 9; if (R[i] > 1.6) for (const [a, q] of M) { const d = lech(a, goc[i]); if (d < g) { g = d; p = q; } } ong(b, vo, [[...p, .085], [mix(p[0], c[0], .5), mix(p[1], c[1], .42), mix(p[2], c[2], .5), .05], [c[0] * .96, c[1] - .45, c[2] * .96, .02]], 4, [.75, 0, 0, 0], [.55, 0, 0, 0]); });
  }
  tanLa(b, r, o, C, nc, xa, { per: 6, ao: .5, hue, gio: .2, dep: .45, to: 1.8 });
};
KG[2] = [tanRong(31, 'long', 'voNau', .02, 27), tanRong(32, 'la', 'voXam', -.05, 29)];
const cauVua = (hat, H, phinh, Lt) => (b, xa) => { // cau vua: thân xám trơn phình nhẹ, bẹ xanh, tàu lá cong đều. H = cao thân xám
  const r = rng(hat), k = H / 8.1; ong(b, 'voCau', xa ? [[0, -.3, 0, .3], [0, 4 * k, 0, .26 * phinh], [0, H, 0, .17]] : [[0, -.3, 0, .33], [0, .5, 0, .25], [0, 2.4 * k, 0, .23 * phinh], [0, 4.6 * k, 0, .265 * phinh], [0, 6.6 * k, 0, .22], [0, H, 0, .165]], xa ? 4 : 10, [1.05, 0, 0, 0]); ong(b, 'beXanh', xa ? [[0, H - .1, 0, .19], [0, H + 1.5, 0, .11]] : [[0, H - .05, 0, .19], [0, H + .6, 0, .175], [0, H + 1.5, 0, .09]], xa ? 3 : 8, [1, 0, .02, 0]);
  const n = xa ? 12 : 15; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996, el = mix(1.38, .12, Math.pow(t, .8)) + (r() - .5) * .12; tau(b, 'dua', cos(a) * .06, H + 1.35 - t * .25, sin(a) * .06, a, el, 1.25 + r() * .3, Lt + r() * .5, xa ? .62 : .52, { gap: .3, seg: xa ? 2 : 5, xoan: (r() - .5) * .8, w: [mix(1.05, .86, t), -.02, 0, 1], gio: .24, don: xa }); }
};
KG[3] = [cauVua(41, 8.1, 1, 3.1), cauVua(43, 6.2, 1.12, 2.9), (b, xa) => { // chà là cảnh (b = 2, chỉ gọi khi biết chỗ đó có): thân đầy sẹo bẹ, đầu thân phình như quả dứa, tán dày cong xuống
  const r = rng(42), W = [1.05, 0, 0, 0]; ong(b, 'voThoi', xa ? [[0, -.3, 0, .35], [.02, 1.1, 0, .29], [.03, 2.6, 0, .28], [.04, 4.05, 0, .29], [.05, 4.6, 0, .44], [.05, 5.25, 0, .06]] : [[0, -.3, 0, .38], [0, .5, 0, .3], [.02, 1.8, 0, .275], [.04, 3.1, 0, .275], [.05, 4.1, 0, .3], [.05, 4.45, 0, .41], [.05, 4.75, 0, .42], [.05, 5.05, 0, .27], [.05, 5.3, 0, .02]], xa ? 3 : 11, W);
  if (!xa) for (let i = 0; i < 15; i++) { const a = i * 2.39996 + .4, y = 4.2 + i / 15 * .62, d = .36; ong(b, 'voThoi', [[.05 + cos(a) * d, y, sin(a) * d, .085], [.05 + cos(a) * (d + .13), y + .24, sin(a) * (d + .13), .055], [.05 + cos(a) * (d + .15), y + .27, sin(a) * (d + .15), .001]], 4, [1, .1 + (i % 3) * .12, 0, 0]); } // gốc bẹ cụt chĩa lên
  const n = xa ? 18 : 34; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996, el = mix(1.45, -.3, Math.pow(t, .75)); tau(b, 'dua', .05 + cos(a) * .09, 4.98 - t * .3, sin(a) * .09, a, el, .95 + r() * .35, 3 + r() * .4, xa ? .68 : .36, { gap: .55, seg: xa ? 2 : 4, xoan: (r() - .5) * .6, w: [mix(1.02, .74, t), -.16 + (t > .9 ? .5 : 0), 0, 1], gio: .16, don: xa }); }
}];
const dua = (hat, than, nTau, Lt, soi) => (b, xa) => { // dừa: thân cong, ngọn tàu lá rủ, quả nằm dưới nách lá
  const r = rng(hat), [cx, H, R] = than, P = []; const m = xa ? 3 : 7; for (let k = 0; k <= m; k++) { const t = k / m; P.push([cx * t * t * (1.6 - .6 * t), -.3 + (H + .3) * t, .12 * Math.sin(t * 3), R * (1.05 - .42 * t) * (k ? 1 : 1.5)]); } ong(b, 'voDua', P, xa ? 3 : 8, [1, 0, 0, 0], [1, 0, .05, 0]);
  const [tx, ty, tz] = P[m], n = xa ? 15 : nTau; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996 + r() * .2, el = mix(1.32, -.42, Math.pow(t, .85)); tau(b, 'dua', tx + cos(a) * .1, ty + .1 - t * .15, tz + sin(a) * .1, a, el, 1.15 + r() * .45, Lt * (.88 + r() * .22), xa ? .95 : .66, { gap: -.32 - .2 * t, seg: xa ? 2 : 6, xoan: (r() - .5) * 1.1, w: [mix(1.05, .8, t), t > .9 ? .55 : .06 * t, 0, 1], gio: .34, e: 1.25, don: xa, len: .5 }); }
  if (!xa) for (let i = 0; i < soi; i++) { const a = i * 2.4, d = .24 + (i % 3) * .07; qua(b, i % 4 === 3 ? 'quaVang' : 'quaXanh', tx + cos(a) * d, ty - .2 - (i % 2) * .17, tz + sin(a) * d, .115, .145, .9); }
};
KG[4] = [dua(51, [1.5, 9.1, .17], 19, 4.5, 10), dua(52, [-.35, 3.9, .19], 18, 4.3, 12)];
const dn = (hat, n, hMax) => (b, xa) => { // dừa nước: không thân, tàu lá đứng mọc từ bùn rồi cong ngọn
  const r = rng(hat), N = xa ? 9 : n; for (let i = 0; i < N; i++) { const t = (i + .5) / N, a = i * 2.39996 + r() * .5, el = mix(1.52, 1.02, Math.pow(t, 1.1)) + (r() - .5) * .1, Lf = hMax * mix(1, .8, t) * (.88 + r() * .2), d = .12 + .42 * t, chet = i === N - 1 /* tàu khô gãy gục, rủ sát bụi */; tau(b, 'dnuoc', cos(a) * d, -.55, sin(a) * d, a, chet ? 1.36 : el, chet ? 2.5 : mix(.28, .9, t) * (.7 + r() * .6), chet ? Lf * .66 : Lf, chet ? .62 : xa ? .95 : .8, { gap: .42, seg: xa ? (i < 4 ? 1 : 2) : chet ? 5 : t > .5 ? 3 : 4, xoan: (r() - .5) * 2.2, w: [(chet ? .56 : xa ? .99 : .9) * mix(1.04, .86, t), chet ? .42 : (r() - .62) * .24, 0, .65], gio: .34, e: chet ? 1.3 : 1.9, toi: xa ? .22 : .3, len: .5, don: xa }); }
  if (!xa) for (let i = 0; i < 6; i++) { const a = i * 1.05 + .4, h = .35 + r() * .55; ong(b, 'beXanh', [[cos(a) * .12, -.6, sin(a) * .12, .13], [cos(a) * (.3 + h * .3), h, sin(a) * (.3 + h * .3), .075]], 4, [.5, .35, 0, 0], [.95, .55, 0, 0]); } // cuống tàu đã chặt
};
KG[5] = [dn(61, 12, 7.4), dn(62, 10, 6.3)];
KG[6] = [(b, xa) => { // bụi tròn: tán phủ sát đất, vòng cụm lá thấp cắm xuống dưới mặt đất, vài cành ở giữa
  const r = rng(71), nc = [0, .35, 0, 1.3, 1.35], C = elip(r, xa ? 8 : 13, 0, .32, 0, xa ? 1.12 : 1.2, xa ? 1.08 : 1.32, xa ? .7 : .58, { duoi: -.3, lech: .06 }); if (xa) C.push([0, .6, 0, .7]); for (let i = 0; i < (xa ? 3 : 7); i++) { const a = i * (xa ? 2.094 : .8976) + r() * .4, d = xa ? .72 : .74 + r() * .26; C.push([cos(a) * d, xa ? .3 : .12 + r() * .14, sin(a) * d, xa ? .6 : .44]); }
  if (!xa) { C.push([.3, .5, .2, .62], [-.3, .5, -.15, .62], [.05, .95, .05, .66]); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .3, d = .45 + r() * .3; ong(b, 'cui', [[cos(a) * .1, -.1, sin(a) * .1, .028], [cos(a) * d, .75 + r() * .3, sin(a) * d, .01]], 3, [.7, 0, 0, 0], [.8, 0, .05, 0]); } } tanLa(b, r, 'bui', C, nc, xa, { per: 8, co: .74, ao: .42, gio: .07, to: 1.4, mo: -.8, sangXa: 1.08 });
}, (b, xa) => { // bụi hoang: chồi vươn lộn xộn, cao thấp
  const r = rng(72), nc = [0, .6, 0, 1.35, 1.6], C = []; for (let i = 0; i < (xa ? 9 : 11); i++) { const a = i * 2.4, d = .25 + r() * .8, y = i < 5 ? .45 + r() * .3 : 1 + r() * (xa ? .85 : .75); C.push([cos(a) * d, y, sin(a) * d, (xa ? .68 : .5) * (.8 + r() * .5), i % 3 === 0 ? 'la' : 'bui']); if (!xa && i > 4) ong(b, 'cui', [[cos(a) * d * .3, -.1, sin(a) * d * .3, .022], [cos(a) * d, y, sin(a) * d, .01]], 3, [.8, 0, 0, 0], [.9, 0, .06, 0]); }
  if (!xa) for (let i = 0; i < 5; i++) { const a = i * 1.257 + .7, d = .55 + r() * .3; C.push([cos(a) * d, .14 + r() * .1, sin(a) * d, .4]); } if (!xa) C.push([.1, .85, 0, .55]); tanLa(b, r, 'bui', C, nc, xa, { per: 7, co: .82, ao: .45, hue: .1, gio: .1, to: 1.4, mo: -.8, sangXa: 1.05 });
}];
const coLau = (hat, o, h, w, n) => (b, xa) => { // các tấm cỏ toả từ gốc, nửa trên ngả ra ngoài
  const r = rng(hat), N = xa ? 3 : n; for (let i = 0; i < N; i++) {
    const a = i / N * PI * (xa ? 1 : 2) + r() * .4, ux = cos(a), uz = sin(a), nx = -uz, nz = ux, d = xa ? 0 : .22 + r() * .26, H = h * (xa ? 1.05 : .8 + r() * .3), hw = w * (xa ? 1.2 : .82 + r() * .3), ng = xa ? 0 : .16 + r() * .26, he = (r() - .5) * .12, R = [];
    for (const [t, k] of xa ? [[0, 0], [1, 1]] : [[0, 0], [.5, .3], [1, 1]]) R.push([-1, 1].map(s => b.v(nx * (d * (.35 + .65 * Math.min(1, t * 2)) + ng * k) + ux * (s * hw * (t ? 1 : .72) + (r() - .5) * .1), -.28 + (H + .16) * t, nz * (d * (.35 + .65 * Math.min(1, t * 2)) + ng * k) + uz * (s * hw * (t ? 1 : .72)), nx * .32 + ux * s * .25, 1, nz * .32 + uz * s * .25, ...UV(o, (s + 1) / 2, 1 - t), [mix(.5, 1.06, Math.min(1, t * 1.5)) * (xa ? 1.07 : 1), he, .34 * t * t, .63]))); for (let k = 0; k + 1 < R.length; k++) b.i.push(R[k][0], R[k][1], R[k + 1][1], R[k][0], R[k + 1][1], R[k + 1][0]);
  }
};
KG[7] = [coLau(81, 'lau', 2.55, 1.15, 6), coLau(82, 'co', 1.9, 1.1, 6)];
const xoai = (hat, H, R, cy, q, lech) => (b, xa) => { // xoài: thân thấp, tán vòm đặc sẫm, quả treo cuống dưới tán
  const r = rng(hat), nc = [lech, cy, 0, R, H], y0 = cy - H * .75; ong(b, 'voNau', [[0, -.3, 0, .19], [.03, .8, 0, .15], [.05, y0, .03, .13], [lech * .6 + .02, cy - .4, 0, .06]], xa ? 3 : 7, [.95, 0, 0, 0]); const C = elip(r, xa ? 12 : 18, lech, cy - .05, 0, R * .98, H, q, { duoi: -.66, lech: xa ? .1 : .16 });
  if (!xa) C.forEach(([x, y, z], i) => { if (i % 3 === 0 || i > 13) ong(b, 'voNau', [[.04, y0 - .3 + (i % 4) * .2, .02, .06], [mix(.04, x, .55), mix(y0, y - .3, .5), z * .5, .04], [x * .94, y - .15, z * .94, .016]], 4, [.7, 0, 0, 0]); }); tanLa(b, r, 'xoai', C, nc, xa, { ao: .44, gio: .1, to: 1.84, sangXa: 1.02 }); tanLa(b, r, 'xoai', xa ? [[lech, cy - .1, 0, 1.5]] : [[lech, cy + .5, 0, 1.35], [lech, cy - .35, 0, 1.2]], nc, xa, { ao: .44 });
  if (!xa) C.slice(-7).forEach(([x, y, z], i) => { for (let k = 0; k < (i & 1 ? 1 : 2); k++) { const a = r() * 6.28, X = lech + (x - lech) * .84 + cos(a) * .14, Z = z * .84 + sin(a) * .14, Y = y - q * .62 - r() * .12; ong(b, 'cui', [[X * .98, y, Z * .98, .008], [X, Y + .07, Z, .006]], 3, [.9, .3, 0, 0]); qua(b, i % 3 ? 'quaXanh' : 'quaVang', X, Y, Z, .05, .08, .95); } });
};
KG[8] = [xoai(91, 2.2, 2.7, 3.4, 1, 0), xoai(93, 2.75, 2.45, 4.1, .98, .18), (b, xa) => { // bụi chuối (b = 2): bốn thân giả, tàu lá rộng rách mép
  const r = rng(92), T = [[0, 0, 2.8], [.7, .35, 2.2], [-.55, .5, 1.7], [.1, -.7, 1.1]]; T.forEach(([x, z, h], j) => { ong(b, 'voChuoi', xa ? [[x, -.2, z, .15], [x + .08, h, z, .08]] : [[x, -.2, z, .15], [x + .04, h * .5, z, .12], [x + .08, h, z, .07]], xa ? 3 : 7, [1, 0, 0, 0], [1, 0, .05, 0]); const n = xa ? [7, 6, 4, 3][j] : j < 2 ? 8 : 6; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996 + j, k = h / 2.8; tau(b, 'chuoi', x + .08 + cos(a) * .05, h - .08 - t * .2, z + sin(a) * .05, a, mix(1.42, .3, Math.pow(t, .8)), 1.15 + r() * .5, (2.05 + r() * .4) * mix(.62, 1, k), (xa ? .44 : .33) * mix(.7, 1, k), { gap: .28 - .5 * t, seg: xa ? 2 : 5, xoan: (r() - .5) * .8, w: [mix(1.08, .82, t), i === n - 1 && !xa ? .75 : (r() - .5) * .1, 0, 1], gio: .22, e: 1.3, don: xa }); } });
}];
const hoaGiay = (hat, o) => (b, xa) => { // hoa giấy: cành vòng cung rủ quanh, đầu cành đặc hoa
  const r = rng(hat), nc = [0, .9, 0, 1.4, 1.5], C = [], n = xa ? 11 : 20; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.39996, d = .2 + 1.05 * Math.sqrt(t), y = 2.15 - 1.5 * Math.pow(t, 1.7) + (r() - .5) * .3 - (xa ? .12 : 0); C.push([cos(a) * d, y, sin(a) * d, (xa ? .66 : .43) * (.85 + r() * .3), i % (xa ? 4 : 6) === (xa ? 3 : 5) ? 'bui' : o]); if (!xa && i % 2) ong(b, 'cui', [[cos(a) * .1, -.1, sin(a) * .1, .03], [cos(a) * d * .55, y * .9, sin(a) * d * .55, .018], [cos(a) * d, y, sin(a) * d, .008]], 4, [.85, 0, 0, 0]); }
  if (!xa) for (let i = 0; i < 9; i++) { const a = i * 1.05, g = i > 5; C.push([cos(a * (g ? 2 : 1)) * (g ? .4 : .7), g ? .2 : .5 + r() * .35, sin(a * (g ? 2 : 1)) * (g ? .4 : .7), .5, 'bui']); } else for (let i = 0; i < 5; i++) { const a = i * 1.257 + .5; C.push([cos(a) * .4, .34 + (i & 1) * .22, sin(a) * .4, .56, 'bui']); }
  tanLa(b, r, o, C, nc, xa, { per: 5, ao: .55, gio: .1, to: 1.5, mo: -.63 });
};
KG[9] = [hoaGiay(101, 'giay'), hoaGiay(103, 'giay'), (b, xa) => { // dây leo tường (b = 2): lưng tường ở z = 0, phủ rộng 2,8 m, mặt hướng +z; hoa thưa ở mép trên
  const r = rng(102), nc = [0, 1.1, -1.6, 1.9, 1.9];
  if (xa) { // sáu tấm thẳng ghép kín từ chân tường lên, hai tấm mép trên hơi ngả
    const o = (x, y, hw, hh, z, ng, sang) => { const u = Math.floor(r() * 2), v = Math.floor(r() * 2), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => b.v(x + i * hw, y + j * hh * cos(ng), z + j * hh * sin(ng), i * .15, .45, 1, ...UV('leo', (i + 1) / 2 * (u ? -1 : 1) + u, (1 - j) / 2 * (v ? -1 : 1) + v), [sang * mix(.66, 1, j > 0 ? 1 : 0), 0, .03, .6])); b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
    for (let i = 0; i < 3; i++) { o((i - 1) * 1.08, .52, .55, .6, .16, 0, .72); o((i - 1) * 1.08, 1.68, .55, .6, .16, 0, .9); } for (const x of [-.8, .78]) o(x, 2.24, .78, .3, .26, .2, .94);
    const q = [[-1.55, -.06], [1.55, -.06], [1.55, 2.16], [-1.55, 2.16]].map(([x, y], i) => b.v(x, y, .11, 0, .3, 1, ...UV('beXanh', i % 3 ? 1 : 0, i > 1 ? 0 : 1), [.42, -.1, 0, 0])); b.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); return;
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = ((i + .5) / 4 - .5) * 2.8 + (r() - .5) * .16, y = (j + .55) / 3 * 2.15 + (r() - .5) * .14; for (let k = 0; k < 2; k++) tam(b, 'leo', x + (r() - .5) * .2, y + (r() - .5) * .2, .07 + k * .1 + r() * .05, .5 * (.95 + r() * .2), (r() - .5) * .3, (r() - .5) * .3, Math.floor(r() * 4) * 1.57 + (r() - .5) * .4, [mix(.62, 1, y / 2.2) * (.8 + .2 * k), 0, .02 + .04 * k, .6], nc, .16); }
  for (let i = 0; i < 6; i++) tam(b, 'giay2', (r() - .5) * 2.5, 1.5 + r() * .75, .34 + r() * .08, .13 + r() * .08, -.3 + (r() - .5) * .4, (r() - .5) * .6, r() * 6, [1, 0, .07, .5], nc, 0);
  for (let i = 0; i < 7; i++) { const x = ((i + .5) / 7 - .5) * 2.7 + (r() - .5) * .2; tam(b, 'leo', x, 2.1 + (r() - .5) * .3, .24 + r() * .12, .42 * (.85 + r() * .3), -.5 + (r() - .5) * .5, (r() - .5) * .7, r() * 6, [1.02, 0, .07, .6], nc, .2); }
}];

const coHinh = typeof document !== 'undefined';
export let MAT = null; // { gan, xa }
export const MO_HINH = L.map(l => ({ tan: l.tan, cao: l.cao, than: l.than, gan: [], xa: [], bt: [] }));
if (coHinh) {
  const tex = veAtlas(); MAT = { gan: vatLieu(tex, false), xa: vatLieu(tex, true) };
  KG.forEach((K, i) => { const M = MO_HINH[i]; K.forEach(f => { const g = new HC(L[i].d, L[i].x), x = new HC(L[i].d, L[i].x); f(g, false); f(x, true); const gg = g.geo(), bb = gg.boundingBox; M.bt.push({ gan: [{ geo: gg, mat: MAT.gan }], xa: [{ geo: x.geo(), mat: MAT.xa }], tan: Math.max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z), cao: bb.max.y, than: L[i].bt[M.bt.length][2] }); }); M.gan = M.bt[0].gan; M.xa = M.bt[0].xa; });
}

/* ---------- rải cây ---------- */
const la2 = a => typeof a[0] === 'number'; // vòng nén: số nguyên cm, cặp đầu tuyệt đối, sau là hiệu
const giai = a => { if (!la2(a)) return a; const o = []; let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 100, z / 100]); } return o; };
const cacVong = v => la2(v) ? [giai(v)] : la2(v[0]) && v[0].length === 2 && v.length > 2 && v.every(p => p.length === 2) ? [v] : v.map(giai);
const trong = (R, x, z) => { let c = false; for (const p of R) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const nhieu = (hash, x, z, k) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(hash(i + k, j), hash(i + 1 + k, j), u), mix(hash(i + k, j + 1), hash(i + 1 + k, j + 1), u), v); };
const CAN = { 0: 1.3, 1: 1.2, 2: 2.2, 3: 1, 4: 1, 6: .8, 8: 1.2, 9: 1.1 }; // khoảng hở tới đường, nhà
function hop(loai, x, z, surf) { // đất này trồng được loại này không
  const v = surf(x, z); if (v === 1 || v === 2 || v === 6 || v === 7 || v === 9 || v === 10) return -1; if (v === 5 && loai !== 5) return -1; if (v === 12 && loai !== 6 && loai !== 7) return -1;
  const r = CAN[loai]; if (r) for (let k = 0; k < 4; k++) { const q = surf(x + (k === 0 ? r : k === 1 ? -r : 0), z + (k === 2 ? r : k === 3 ? -r : 0)); if (q === 1 || q === 6 || q === 10 || (q === 5 && loai !== 6)) return -1; } return v;
}
export function raiVeg(veg, hash, surf) {
  const out = []; for (const [loai, md, vong] of veg || []) {
    if (!LOAI[loai] || !(md > 0) || !vong?.length) continue; const R = cacVong(vong), o = Math.sqrt(100 / md); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of R[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const K = loai * 1013 + 7, lum = loai === 6 || loai === 7;
    for (let j = Math.floor(z0 / o) - 1; j <= z1 / o + 1; j++) for (let i = Math.floor(x0 / o) - 1; i <= x1 / o + 1; i++) {
      const h1 = hash(i + K, j - K), h2 = hash(i - 5 * K, j + 3 * K), x = (i + .5 + (j & 1) * .5 + (h1 - .5) * .82) * o, z = (j + .5 + (h2 - .5) * .82) * o; if (x < x0 || x > x1 || z < z0 || z > z1 || !trong(R, x, z)) continue;
      const n = nhieu(hash, x / 22, z / 22, K); if (lum && nhieu(hash, x / 9, z / 9, K + 501) < .2) continue; const v = hop(loai, x, z, surf); if (v < 0) continue; // chừa vài khoảng trống tự nhiên
      const h3 = hash(i + 9 * K, j + K), h4 = hash(i - K, j - 7 * K); out.push({ x, z, y: v === 5 ? -1.72 : 0, a: h3 * 6.2832, s: (.78 + .38 * h4) * (.76 + .48 * n), loai, b: loai === 7 ? (n < .52 + (h2 - .5) * .5 ? 0 : 1) : bienThe(loai, h2) });
    }
  } return out;
}
// Hàng dừa nước bám bờ: tuyến theo mép nước, hai ba hàng so le, hàng ngoài đứng trong nước
export function raiBo(tuyen, hash, surf, { buoc = 2.1, hang = [-.8, 1.1, 3], loai = 5 } = {}) {
  const P = giai(tuyen), out = []; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], l = Math.hypot(bx - ax, bz - az); if (l < .3) continue; const ux = (bx - ax) / l, uz = (bz - az) / l, n = Math.max(1, Math.round(l / buoc)); let nx = -uz, nz = ux; if (surf(ax + ux * l / 2 + nx * 2.5, az + uz * l / 2 + nz * 2.5) === 5) { nx = -nx; nz = -nz; } // pháp tuyến chỉ vào bờ
    for (let k = 0; k < n; k++) hang.forEach((d, q) => { const qx = Math.round(ax * 7 + k * 31), qz = Math.round(az * 7 + q * 977), h = hash(qx, qz), h2 = hash(qx + 17, qz - 5), s = (k + .5 + (h - .5) * .8 + (q & 1) * .5) / n * l, x = ax + ux * s + nx * (d + (h2 - .5) * 1.1), z = az + uz * s + nz * (d + (h2 - .5) * 1.1), v = surf(x, z); if (v === 1 || v === 2 || v === 6 || v === 7 || v === 9 || v === 10) return; out.push({ x, z, y: v === 5 ? -1.72 : 0, a: h * 44, s: .78 + .42 * h2, loai, b: h2 > .5 ? 1 : 0 }); });
  } return out;
}

/* ---------- rừng: LOD bằng InstancedMesh ---------- */
// Cây thấp (dừa nước, bụi, cỏ) đổ bóng bằng bản xa cho nhẹ. Mỗi ô 28 m giữ sẵn ma trận liền khối; 0,2 giây chép các ô trong tầm vào hai lưới gần, xa của từng biến thể.
// Đổi bản gần/xa theo từng cây trong shader (uLod), nên không thấy cả ô nhảy cùng lúc. Càng xa vẽ càng thưa, cây còn lại to thêm một chút.
export class Rung {
  constructor(scene, { bong = true } = {}) { this.scene = scene; this.bong = bong; this.o = new Map(); this.kh = new Map(); this.C = 28; this.hs = 1; this.luoi = L.map((l, i) => MO_HINH[i].bt.map(() => ({ g: null, x: null, ng: 0, nx: 0 }))); this.so = { gan: 0, xa: 0 }; }
  them(khoa, ds) {
    this.go(khoa); const C = this.C, M = new Map(); for (const t of ds) { const k = `${Math.floor(t.x / C)},${Math.floor(t.z / C)},${t.loai},${t.b || 0}`; (M.get(k) || M.set(k, []).get(k)).push(t); }
    const A = []; for (const [k, l] of M) { const [i, j, loai, b] = k.split(',').map(Number); if (!LOAI[loai]) continue; const m = new Float32Array(l.length * 16); l.sort((p, q) => (p.x * 7.13 + p.z * 3.7) % 1 - (q.x * 7.13 + q.z * 3.7) % 1); l.forEach((t, n) => { const c = cos(t.a), s = sin(t.a), q = t.s || 1, o = n * 16; m[o] = c * q; m[o + 2] = -s * q; m[o + 5] = q * (t.sy || 1); m[o + 8] = s * q; m[o + 10] = c * q; m[o + 12] = t.x; m[o + 13] = t.y || 0; m[o + 14] = t.z; m[o + 15] = 1; }); A.push({ x: (i + .5) * C, z: (j + .5) * C, loai, b, m, n: l.length, r: C * .71 }); } this.kh.set(khoa, A);
  }
  nhan(khoa, o) { this.kh.set(khoa, o); } // nhận các ô đã xếp sẵn trong worker
  go(khoa) { this.kh.delete(khoa); }
  _luoi(loai, b, xa, can) { // lấy lưới đủ chỗ, thiếu thì nới gấp rưỡi
    const S = this.luoi[loai][b], k = xa ? 'x' : 'g'; let m = S[k]; if (m && m.instanceMatrix.count >= can) return m; const { geo, mat } = MO_HINH[loai].bt[b][xa ? 'xa' : 'gan'][0], n = Math.max(64, Math.ceil(can * 1.5)); if (m) { this.scene.remove(m); m.dispose(); }
    m = S[k] = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; const re = !L[loai].than; m.castShadow = this.bong && (re ? !!xa : !xa); m.receiveShadow = !xa; if (re && xa) { m.onBeforeShadow = () => { m.userData.n = m.count; m.count = Math.min(m.count, m.userData.bong || 0); }; m.onAfterShadow = () => { m.count = m.userData.n; }; } m.renderOrder = xa ? 2 : 1; m.count = 0; m.name = `cay-${loai}-${b}-${k}`; this.scene.add(m); return m;
  }
  // Ô nằm vắt qua mốc đổi bản được lọc theo từng cây, nên chi phí không phụ thuộc cỡ ô. Chừa 6 m cho xe chạy, 12 m sau lưng cho ống kính quay giữa hai lần gọi.
  update(cx, cz, fx, fz, k = 1) {
    this.hs = k; uLod.value = k; const BO = 46, V = this._v || (this._v = this.luoi.map(a => a.map(() => [[], []]))); for (const a of V) for (const b of a) { b[0].length = 0; b[1].length = 0; } const xep = (p, q) => p.kc - q.kc;
    for (const A of this.kh.values()) for (const c of A) {
      const l = L[c.loai]; if (!V[c.loai]?.[c.b]) continue; const re = !l.than, dx = c.x - cx, dz = c.z - cz, d = Math.hypot(dx, dz), D = l.d * k, nua = c.r || 28.4; if (d - nua > l.x * k) continue; c.kc = d; c.tr = dx * fx + dz * fz; const tr = c.tr > -nua - 6;
      if (d - nua < D * 1.1 + 6 && (tr || (!re && d < 62))) V[c.loai][c.b][0].push(c);
      if ((tr && d + nua > D * .9 - 6) || (re && d - nua < BO)) { const t = Math.max(0, d - nua - D * 2) / (l.x * k) * (re ? 1.5 : 1); V[c.loai][c.b][1].push(c); c.k = re && d - nua < BO ? c.n : Math.max(1, Math.ceil(c.n * Math.max(l.d < 70 ? .4 : .7, 1 - t * 1.2))); } // ô chạm BO được lọc từng cây trên cả ô, không bớt cây nào: đếm thiếu ở đây là ghi quá lưới
    }
    this.so.gan = this.so.xa = 0; let T, o = 0;
    const loc = (c, r0, r1, sau) => { const m = c.m; for (let i = 0; i < c.n * 16; i += 16) { const x = m[i + 12] - cx, z = m[i + 14] - cz, q = x * x + z * z; if (q < r0 * r0 || q >= r1 * r1 || (!sau && x * fx + z * fz < -12)) continue; for (let j = 0; j < 16; j++) T[o + j] = m[i + j]; o += 16; } };
    V.forEach((a, i) => a.forEach((q, b) => { if (!MO_HINH[i].bt[b]) return; const l = L[i], re = !l.than, R1 = l.d * k * 1.1 + 6, R0 = Math.max(0, l.d * k * .9 - 6); for (const xa of [0, 1]) {
      const ds = q[xa].sort(xep); let n = 0; for (const c of ds) n += xa ? c.k : c.n; const S = this.luoi[i][b], m = n ? this._luoi(i, b, xa, n) : S[xa ? 'x' : 'g']; if (!m) continue; T = m.instanceMatrix.array; o = 0;
      if (!xa) for (const c of ds) { const r = c.r || 28.4; if (c.kc + r < R1 && (!re || c.tr > r - 12)) { T.set(c.m, o); o += c.n * 16; } else loc(c, 0, R1, !re); }
      else { // bản xa của cây thấp: các cây đổ bóng (trong BO mét) đứng đầu lưới
        if (re) for (const c of ds) if (c.kc - (c.r || 28.4) < BO) loc(c, 0, BO, true); m.userData.bong = o / 16;
        for (const c of ds) { const r = c.r || 28.4, g = re ? BO : R0; if (c.kc - r < g) loc(c, g, 1e9, false); else { T.set(c.k === c.n ? c.m : c.m.subarray(0, c.k * 16), o); o += c.k * 16; } } }
      m.count = o / 16; m.visible = o > 0; if (!o) continue; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, o); m.instanceMatrix.needsUpdate = true; this.so[xa ? 'xa' : 'gan'] += o / 16;
    } }));
  }
  dispose() { for (const a of this.luoi) for (const s of a) for (const k of ['g', 'x']) if (s[k]) { this.scene.remove(s[k]); s[k].dispose(); s[k] = null; } this.kh.clear(); }
}
