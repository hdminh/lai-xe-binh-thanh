// Món dùng chung cho các gói td-*.js (Thủ Đức, làng đại học).
import { vongNgoai } from './bo.js';
const { max, min, round } = Math;
export const F = (px, b = 800) => `${b} ${px}px "Be Vietnam Pro",Arial,sans-serif`;
export const TRANG = '#f1f1ec';
export const nap = (b, R, y, m = '#a7a59e') => b.nen(b.d, R, y, m);
// thân có tường khoét cửa sổ từng tầng; cua(L) trả danh sách cột ô cửa. Bản xa dùng vách phẳng cùng màu
export const lop = (b, R, y0, tang, t, o) => b.tuongVong(R, y0, y0 + tang * t + (o.di ?? .9), f => { const n = max(1, round((f.L - 1.2) / (o.buoc || 3.6))), lo = []; if (f.L > 3) for (let j = 0; j < tang; j++) lo.push(...b.day(.6, f.L - .6, n, { y: y0 + j * t + (o.be ?? .95), w: min(o.w || 1.9, (f.L - 1.2) / n - .5), h: o.h || t - 1.75, sau: .22, kinh: o.kinh || '#3d5560', khung: o.khung || '#e8e9e6', chia: [2, 1] })); return { m: o.m, k: o.k || 0, lo }; });
export const than = (b, R, y0, y1, o) => { b.vachVong(R, y0, y1, o); nap(b, R, y1, o.nap); };
export const vien = (b, R, y, r, h, m) => b.phao(R, y, [[0, 0], [r, 0], [r, h], [0, h]], m);
export const tam = R => { let x = 0, z = 0; for (const p of R) { x += p[0]; z += p[1]; } return [x / R.length, z / R.length]; };
export const doan = (b, f, a0, a1, y0, y1, o) => { const p = f(a0, 0, 0), q = f(a1, 0, 0); b.vach([p[0], p[2]], [q[0], q[2]], y0, y1, o); };
