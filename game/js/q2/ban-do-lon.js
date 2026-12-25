// Bản đồ lớn khi có quận 2: các hàm này đè lên hàm cùng tên của BigMap (bigmap.js), bản chỉ có Bình Thạnh vẽ theo hàm gốc.
// Rộng gấp ba nên nền vẽ theo ô (BanDo trong ve-ban-do.js), tên khu, tên đường, dấu hiện dần theo mức thu phóng.
import { W, clamp } from '../data.js';
import { ZONES } from '../hud.js';
import { N, huy } from '../bigmap.js';
import { SONG, tenKhu, tenCau, tuyenGon } from './ve-ban-do.js';
const hyp = Math.hypot;

export const BAN_DO_LON = {
  doi() { this.dirty(); }, // nền theo ô tự nét dần, không cần lớp nét phụ
  // cho dat ten duong, moi ten cach nhau 220 m. L: tong chieu dai duong mang ten do
  tenDuong() {
    if (this.td) return this.td; const A = [], M = new Map(), T = new Map(); for (const e of W.roads) if (e.name && !e.tat) T.set(e.name, (T.get(e.name) || 0) + e.len * (e.ow ? .5 : 1));
    for (const e of W.roads.filter(e => e.name && !e.tat && !/^(Cầu|Hầm) /i.test(e.name)).sort((a, b) => b.cls - a.cls || b.len - a.len)) for (let i = 1; i < e.p.length; i++) {
      const a = e.p[i - 1], b = e.p[i], l = hyp(b[0] - a[0], b[1] - a[1]); if (l < 40 && !(e.cls <= 1 && l > 24)) continue; const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, S = M.get(e.name) || M.set(e.name, []).get(e.name); if (S.some(q => hyp(q.x - x, q.z - z) < 220)) continue;
      let g = Math.atan2(b[1] - a[1], b[0] - a[0]); if (g > Math.PI / 2) g -= Math.PI; if (g <= -Math.PI / 2) g += Math.PI; const L = T.get(e.name), phu = /^(Nhánh|Dẫn|Đường dẫn|Dạ cầu)/.test(e.name), c = e.cls;
      const q = { x, z, a: g, l: Math.max(l, e.len * .8), cls: c, n: e.name, L, z0: phu ? 1.2 : c >= 4 ? L > 3000 ? .1 : L > 1200 ? .18 : .28 : c === 3 ? L > 2500 ? .22 : .5 : c === 2 ? 1 : 2.2 }; S.push(q); A.push(q);
    } return this.td = A.sort((a, b) => b.cls - a.cls || (a.cls >= 3 ? b.L - a.L : 0));
  },
  // dau nao hien o muc thu phong nay; chon rieng mot nhom thi hien som hon
  hienDau(q) { const z = this.z / (this.chi ? .35 : 1); return z >= (q.z0 ?? (q.xa ? 1 : .4)) && (this.bat(q.c) || (q.to && !this.chi && !!this.f.dc)); },
  veTuyen(g, X, Y, w, h) { const { G } = this, r = G.r; if (!r || this.mode !== 'play') return; const P = r.path, i0 = Math.min(G.ri || 0, P.length - 1), M = tuyenGon(P, .6 / this.z), n = M ? M.length : P.length, D = new Path2D(); let k = i0 + 1; if (M) { let a = 0, b = n; while (a < b) { const c = (a + b) >> 1; if (M[c] <= i0) a = c + 1; else b = c; } k = a; } let x = X(P[i0][0]), y = Y(P[i0][1]), noi = 0; // bo doan nam han ngoai khung
    for (; k < n; k++) { const p = P[M ? M[k] : k], a = X(p[0]), b = Y(p[1]); if ((x < -9 && a < -9) || (y < -9 && b < -9) || (x > w + 9 && a > w + 9) || (y > h + 9 && b > h + 9)) noi = 0; else { if (!noi) D.moveTo(x, y); D.lineTo(a, b); noi = 1; } x = a; y = b; } for (const [col, lw] of [['#0b1c33', 8], ['#3f97ff', 4.5]]) { g.strokeStyle = col; g.lineWidth = lw; g.stroke(D); } },
  draw() {
    const g = this.g, D = this.D, { w, h, z, map: m } = this; if (!w || !this.cv.width) return; const X = x => (x - this.cx) * z + w / 2, Y = y => (y - this.cz) * z + h / 2, [x0, z0] = this.nguoc(0, 0), [x1, z1] = this.nguoc(w, h);
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = m.mauNgoai; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.save(); g.translate(X(0), Y(0)); g.scale(z, z); m.ve(g, x0, z0, x1, z1, m.muc(z, D), { toi: [this.vx * 350, this.vz * 350], nen: m.tong() }); g.restore();
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ecd6ae'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = g.lineCap = 'round'; this.veTuyen(g, X, Y, w, h);
    const BV = '"Be Vietnam Pro",sans-serif', rong = (q, f, t) => q.tw?.[0] === f ? q.tw[1] : (q.tw = [f, g.measureText(t).width])[1];

    // dau: uu tien cao truoc, gan nhau thi bo cai sau (thu nho thi gian cach rong hon). Tinh xong moi ve chu
    const H = this.hienCo = [], O = [], cham = new Map(), xet = (q, s) => { const x = X(q.x), y = Y(q.z); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) return; if (s) { const i = Math.floor(x / 32), j = Math.floor(y / 32); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of cham.get((i + a) * 9999 + j + b) || []) if (hyp(o[0] - x, o[1] - y) < s) return; } const k = Math.floor(x / 32) * 9999 + Math.floor(y / 32); (cham.get(k) || cham.set(k, []).get(k)).push([x, y]); H.push(q); O.push([q, x, y]); };
    const gian = z < .3 ? 26 : z < .5 ? 21 : 17; if (this.sel && !this.sel.dong) xet(this.sel, 0); const M = this.dong(), nhoQua = q => z < .3 && !this.chi && q.p > 0 && q.c && q.c !== 'nv' && q.c !== 'nha'; for (const q of M) if (!q.nho && q.p < 2 && !nhoQua(q)) xet(q, z < .3 && q.p > 0 ? 16 : 0); for (const q of this.dung()) if (q !== this.sel && q.c !== 'khac' && this.hienDau(q)) xet(q, gian); for (const q of M) if (q.nho || (q.p >= 2 && z >= .3)) xet(q, q.nho ? 0 : 14);
    const B = [], de = b => B.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);

    // ten khu khi thu nho, giu cho truoc: khu lon truoc, khu nho chi hien khi phong vua du
    if (z < .95) for (const q of this.tk ||= tenKhu(ZONES)) {
      if (z >= (q.tren || 9) || z < [0, .2, .28, 0][q.h]) continue; const a = X(q.x), f = q.h === 3 ? `700 ${z < .05 ? 11 : z < .16 ? 13 : 15}px ${BV}` : `700 ${(z < .05 ? 15 : z < .16 ? 19 : z < .4 ? 23 : 32) - (q.h > 1 ? 2 : 0) + (q.h === 0 && z < .4 ? 2 : 0)}px "Grenze Gotisch",Anton,serif`; g.font = f; const kw = rong(q, f, q.n) / 2 + 4; let b = Y(q.z) - (z < .4 ? 0 : 24); if (a < -40 || b < 0 || a > w + 40 || b > h) continue; const ha = z < .4 ? 11 : 15;
      let ok = false; for (const d of [0, -22, 22, -44, 44, 66, -66]) if (!O.some(o => !o[0].nho && Math.abs(o[1] - a) < kw + 9 && Math.abs(o[2] - b - d) < ha + 10) && !de([a - kw, b + d - ha, a + kw, b + d + ha])) { b += d; ok = true; break; } if (!ok) { if (q.h > 1 || de([a - kw, b - ha, a + kw, b + ha])) continue; }
      B.push([a - kw, b - ha, a + kw, b + ha]); g.lineWidth = q.h === 3 ? 3 : 5; if (q.h === 3) { g.strokeStyle = '#9c9276'; g.strokeText(q.n, a, b); g.fillStyle = '#4b4636'; } else { g.strokeStyle = '#000'; g.strokeText(q.n, a, b); g.fillStyle = '#ece3cb'; } g.fillText(q.n, a, b);
    }
    const chu = (t, x, y, f, col) => { g.font = f; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }, C = [];
    const nhan = (q, x, y, ep) => { const f = `${q.to || q.p < 2 ? '800 13' : '700 12'}px ${BV}`; g.font = f; const n = ep ? q.n : q.nn || q.n, t = n.length > 30 ? n.slice(0, 28) + '…' : n, tw = q.tw?.[0] === f + ep ? q.tw[1] : (q.tw = [f + ep, g.measureText(t).width])[1], yy = y + (ep ? 24 : 18), b = [x - tw / 2 - 3, yy - 8, x + tw / 2 + 3, yy + 8]; if (!ep && (de(b) || O.some(o => o[0] !== q && !o[0].nho && o[1] > b[0] - 8 && o[1] < b[2] + 8 && o[2] > b[1] - 8 && o[2] < b[3] + 8))) return; B.push(b); C.push([t, clamp(x, tw / 2 + 6, w - tw / 2 - 6), yy, f, ep ? '#ffd45e' : '#f3ead4']); };
    for (const o of O) if (o[0] === this.sel || o[0] === this.hov) nhan(o[0], o[1], o[2], 1); for (const [q, x, y] of O) if (q !== this.sel && q !== this.hov && q.n && !q.nho && (q.p < 1 || (q.to && z >= Math.max(q.nn ? .2 : .5, (q.z0 || 0) * 1.3)) || (q.vao && z >= 1.4) || z >= 1.9)) nhan(q, x, y);

    // chu nam doc theo dong song, duong: xet tung doan 16 px xem co de len gi khong
    const V = [], ban = (x, y, r) => V.some(v => hyp(v[0] - x, v[1] - y) < v[2] + r) || B.some(b => x > b[0] - r && x < b[2] + r && y > b[1] - r && y < b[3] + r), doc = (n, x, y, a, tw, f, col, vien, lw) => { const c = Math.cos(a), s = Math.sin(a), k = Math.ceil(tw / 16), P = [], ex = Math.abs(c) * tw / 2 + 3, ey = Math.abs(s) * tw / 2 + 3; if (x < ex || y < ey || x > w - ex || y > h - ey) return false; for (let i = 0; i <= k; i++) { const t = (i / k - .5) * tw; if (ban(x + c * t, y + s * t, 8)) return false; P.push([x + c * t, y + s * t, 8]); } V.push(...P); g.save(); g.translate(x, y); g.rotate(a); g.font = f; g.lineWidth = lw; g.strokeStyle = vien; g.strokeText(n, 0, 0); g.fillStyle = col; g.fillText(n, 0, 0); g.restore(); return true; };
    for (const [q, x, y] of O) if (!q.nho) V.push([x, y, 10]); const lap = new Map(), thua = (n, x, y, d) => { const L = lap.get(n); return !L || L.every(p => hyp(p[0] - x, p[1] - y) > d); }, ghi = (n, x, y) => { (lap.get(n) || lap.set(n, []).get(n)).push([x, y]); };
    for (const q of SONG) { const [n, sx, sz, a, zn, c] = q, x = X(sx), y = Y(sz); if (z < zn || z > 2.2 || x < 10 || y < 10 || x > w - 10 || y > h - 10 || !thua(n, x, y, 300)) continue; const f = `italic 600 ${z < .16 ? c - 2 : z > .7 ? c + 3 : c}px ${BV}`; g.font = f; if (doc(n, x, y, a, rong(q, f, n), f, '#1d4a5e', '#86afb0', 3)) ghi(n, x, y); }
    for (const q of this.tc ||= tenCau()) { if (z < q.z0) continue; const x = X(q.x), y = Y(q.z) - 13; if (x < 10 || y < 10 || x > w - 10 || y > h - 10) continue; const f = `800 ${z < .3 ? 11 : 12}px ${BV}`; g.font = f; const tw = rong(q, f, q.n), b = [x - tw / 2 - 2, y - 7, x + tw / 2 + 2, y + 7]; if (de(b) || !doc(q.n, x, y, 0, tw, f, '#4a1f0c', '#f7ecd2', 3.5)) continue; B.push(b); }
    const co = z < .5 ? 11 : z < 1.2 ? 12 : 13, fd = `700 ${co}px ${BV}`; g.font = fd; for (const q of this.tenDuong()) { if (z < q.z0) continue; const x = X(q.x), y = Y(q.z); if (x < 10 || y < 10 || x > w - 10 || y > h - 10) continue; q.w ||= g.measureText(q.n).width / co; const tw = q.w * co; if (tw > Math.max(q.l * z * 1.15, q.cls >= 3 ? Math.max(90, Math.min(210, q.L * z * .45)) : 0) || !thua(q.n, x, y, 260)) continue; if (doc(q.n, x, y, q.a, tw, fd, '#33291a', q.cls >= 4 ? '#f6d98a' : '#f7ecd2', 3.5)) ghi(q.n, x, y); g.font = fd; }

    // bieu tuong va ten
    for (let i = O.length - 1; i >= 0; i--) { const [q, x, y] = O[i]; if (q.nho) { g.fillStyle = q.col; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.fillRect(x - 4, y - 4, 8, 8); g.strokeRect(x - 4, y - 4, 8, 8); continue; } const s = q === this.hov || q === this.sel ? 28 : (q.p < 3 ? 22 : 19) - (z < .3 ? 3 : 0); if (q.c || q.ic) g.drawImage(huy(q.ic || 'cham', q.col || N[q.c]?.mau || N.khac.mau, q.ft && !this.mo(q.ft), q.vao), x - s / 2, y - s / 2, s, s); }
    for (const c of C) chu(...c); this.nguoiDich(g, X, Y);
  },
};
