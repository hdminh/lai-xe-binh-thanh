// Luu va tai tien do: tu luu, ba o luu tay, chuyen tu khoa cu, dat lai cho dung va xe. Noi duy nhat ghi 'van'.
import { W, cuaLoi, trongMep } from './data.js';
import { KINDS, collide } from './player.js';
import { MISSIONS } from './gta.js';
import { surf } from './props.js';
const so = (v, d, a = -1e15, b = 1e15) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d, vat = o => !!o && typeof o === 'object' && !Array.isArray(o), r2 = v => Math.round(v * 100) / 100;
const CAM = new Set(['foot', 'copbike', 'copcar', 'amb']), mau = c => Array.isArray(c) && c.length === 3 && c.every(q => Array.isArray(q) && (q.length === 3 || q.length === 4) && q.every(v => typeof v === 'number' && v >= 0 && v <= 4)); // xe khong duoc giu khi luu

// doc mot van da luu: thieu truong nao thi bo truong do, khong bao gio nem loi
export function doc(o) {
  if (!vat(o)) return null; const n = Math.floor(so(o.n, 0, 0, MISSIONS.length)), money = Math.round(so(o.money, NaN)); if (o.v !== 2) return o.n > 0 || Number.isFinite(money) ? { v: 2, n, money: Number.isFinite(money) ? money : null, hour: 7.5, rain: 0, vt: null, xe: null, m: {}, cu: 1 } : null;
  const p = o.vt, vt = vat(p) && [p.x, p.z, p.yaw].every(v => typeof v === 'number' && Number.isFinite(v)) && p.x > W.wb[0] && p.x < W.wb[2] && p.z > W.wb[1] && p.z < W.wb[3] ? { x: p.x, z: p.z, y: so(p.y, 0, -3, 400), yaw: p.yaw, q2: p.q2 ? 1 : 0 } : null, q = o.xe, xe = vat(q) && typeof q.kind === 'string' && Object.hasOwn(KINDS, q.kind) && !CAM.has(q.kind) ? { kind: q.kind, col: mau(q.col) ? q.col : null, hp: so(q.hp, 100, 0, 100), own: !!q.own, rec: Number.isInteger(q.rec) ? q.rec : null } : null;
  return { v: 2, luc: so(o.luc, 0, 0), choi: so(o.choi, 0, 0), ten: typeof o.ten === 'string' ? o.ten.slice(0, 60) : '', n, money: Number.isFinite(money) ? money : null, hour: o.hour >= 0 && o.hour < 24 ? +o.hour : 7.5, rain: o.rain === 1 ? 1 : 0, vt, xe, m: vat(o.m) ? o.m : {}, cu: o.cu ? 1 : 0, td: o.td ? 1 : 0 };
}

// dich chuyen xong: bo het xe cu o xa de xe moi moc ngay quanh cho moi
export function donXe(T, x, z, r = 300) { const L = T.v; for (let i = L.length - 1; i >= 0; i--) if (Math.hypot(L[i].x - x, L[i].z - z) > r) L.splice(i, 1); T.first = undefined; }

export default class Save {
  constructor(ctx) { Object.assign(this, { ctx, P: ctx.P, G: ctx.G, gta: ctx.gta, store: ctx.store, indoor: true, boot: null, van: null, cu: 0, khoa: 0, l: -1e9, t: 10 }); ctx.gta.save = () => this.auto(); // khoa: dang cho tai lai trang, khong ghi de
    const an = () => { if (ctx.state === 'play' || ctx.state === 'pause') this.auto(true); }; addEventListener('pagehide', an); document.addEventListener('visibilitychange', () => { if (document.hidden) an(); }); }
  // dang do viec: van cap nhat tien va du lieu, giu cho dung cu de tai lai khong thoat truy na
  ban() { const { P, gta, ctx } = this; return !!(gta.m || gta.st > 0 || gta.lock > 0 || P.air || P.kd > 0 || P.swim || ctx.jobs?.j || this.G.m); }
  can() { const { P, gta, ctx } = this; return gta.lock > 0 ? 'Đợi tỉnh lại đã' : gta.m ? 'Xong nhiệm vụ rồi hãy lưu' : gta.st > 0 ? 'Cắt đuôi đội tuần tra đã' : ctx.jobs?.j || this.G.m ? 'Xong cuốc đã' : P.air || P.kd > 0 || P.swim ? 'Đứng yên trên đất rồi hãy lưu' : ''; }
  gom(giu) { const { P, G, gta, ctx } = this, c = this.van, m = {}; for (const q of ctx.mods) if (q.save && q !== this) try { m[q.id] = q.save(); } catch (e) { if (!q._ls) { q._ls = 1; console.error(q.id + '.save', e); } if (c?.m?.[q.id]) m[q.id] = c.m[q.id]; }
    const o = { v: 2, luc: Date.now(), choi: Math.round(ctx.life?.stat?.giay ?? c?.choi ?? 0), ten: G.street || '', n: gta.done, money: Math.round(G.vi), td: G.tudo ? 1 : 0 /* dang chay tu do */, hour: r2(ctx.sky.hour), rain: ctx.sky.rainT > 0 ? 1 : 0, vt: null, xe: null, m }; if (giu && m.life && c?.m?.life) { m.life.day = c.m.life.day; m.life.h0 = c.m.life.h0; } if (giu) return Object.assign(o, { vt: c?.vt || null, xe: c?.xe || null, hour: c?.hour ?? o.hour, ten: c?.ten || o.ten });
    const p = P.inn?.ex || P; o.vt = { x: r2(p.x), z: r2(p.z), y: P.inn ? 0 : r2(P.y), yaw: r2(p.yaw) }; if (!cuaLoi(p.x, p.z)) o.vt.q2 = 1; if (!P.K.foot && !CAM.has(P.kind) && !P.inn) o.xe = { kind: P.kind, col: P.col ? P.col.map(q => q.map(v => Math.round(v * 1e4) / 1e4)) : null, hp: Math.round(gta.vh), own: !!gta.own, rec: gta.rec || null }; return o; }
  auto(ep = false) { const s = this.ctx.state; if (this.khoa || (s !== 'play' && s !== 'pause')) return false; const t = performance.now(); if (!ep && t - this.l < 5000) return false; this.l = t; this.t = 10; const o = this.gom(this.ban()); this.store.set('van', o); this.van = o; return true; }
  // ---- ba o luu tay. Tra ve '' la xong, khong thi cau ly do
  slot(i) { if (![1, 2, 3].includes(i)) return 'Không có ô này'; const w = this.can(); if (w) return w; const o = this.gom(false); this.store.set('van' + i, o); if (this.store.get('van' + i, null)?.luc !== o.luc) return 'Trình duyệt này không cho lưu'; this.store.set('van', o); this.van = o; this.l = performance.now(); return ''; }
  info(k) { const o = doc(this.store.get(typeof k === 'number' ? 'van' + k : k, null)); return o && { ten: o.ten, n: o.n, money: o.money ?? 5e6, hour: o.hour, luc: o.luc, choi: o.choi }; }
  xoa(i) { this.store.set('van' + i, null); return ''; }
  tai(k) { const b = { k, t: Date.now() }; this.store.set('boot', b); this.khoa = 1; location.reload(); return ''; }
  loadSlot(i) { const o = this.store.get('van' + i, null); if (!doc(o)) return 'Ô này chưa có gì'; this.store.set('van', o); if (this.store.get('van', null)?.luc !== o.luc) return 'Trình duyệt này không cho lưu'; return this.tai('load'); }
  moi() { this.store.set('van', null); this.store.set('gta', {}); return this.tai('new'); }
  // ---- luc tai xong trang
  tuCu() { const g = this.store.get('gta', null); if (!vat(g) || !(g.n > 0 || (typeof g.money === 'number' && Number.isFinite(g.money)))) return null; const o = { v: 2, n: g.n || 0, money: g.money, m: {}, cu: 1 }; this.store.set('van', o); const q = this.store.get('van', null); if (q?.n === o.n && q?.money === o.money) this.store.set('gta', {}); return doc(o); }
  ready() { const { ctx, G, gta, store } = this, b = store.get('boot', null), o = this.van = doc(store.get('van', null)) || this.tuCu(); if (b) store.set('boot', null); const t = vat(b) ? Date.now() - b.t : 1e9; this.boot = t >= -5e3 && t < 6e4 && (b.k === 'new' || (b.k === 'load' && o)) ? b.k : null; this.cu = o?.cu || 0;
    if (o && o.money !== null) G.money = o.money; else if (!Number.isFinite(G.money)) G.money = 5e6; if (o) gta.done = Math.min(MISSIONS.length, o.n); for (const m of ctx.mods) if (m.load && m !== this) { const d = o?.m?.[m.id]; try { m.load(vat(d) ? d : {}); } catch (e) { console.error(m.id + '.load', e); try { m.load({}); } catch { } } } gta.setStart(); }
  // dat lai cho dung va xe cua van dang giu
  khoiPhuc(o = this.van) { const { P, gta, ctx } = this, { sky, U, opt } = ctx; if (!o || window.claude?.hot?.data?.x !== undefined) return false; sky.hour = o.hour; const mua = opt.rain === 2 ? o.rain : opt.rain === 1 ? 1 : 0; sky.rain = sky.rainT = mua; if (U?.uWet) U.uWet.value = mua; gta.rec = null; gta.own = false; gta.hp = gta.vh = 100; P.inn = null; P.air = P.kd = P.swim = 0;
    const v = o.vt, x = o.xe, hong = !v || (W.q2 ? !trongMep(v.x, v.z) || (W.q2.hong && !cuaLoi(v.x, v.z)) : v.q2) /* quan 2 khong chay, hoac cho luu nay nam ngoai mep */ || surf(v.x, v.z) === 6 || (surf(v.x, v.z) === 5 && v.y < .5 && v.y > -2); if (x) { P.set(x.kind, x.col); gta.own = x.own; gta.rec = x.rec; gta.vh = x.hp; } else if (v) P.set('foot'); else { P.set('bike'); gta.own = true; } const c = P.cam;
    if (hong) { const p = ctx.places[0]; ctx.place(p[1], p[2], undefined, p[3]); } else { P.x = v.x; P.z = v.z; P.yaw = v.yaw; const h = P.ground(v.x, v.z, v.y + .2, {}); P.y = Number.isFinite(h) && (h > -2 || v.y < -2) ? h : 0; /* duoi -2 la trong ham song */ P.v = P.steer = P.pitch = P.roll = 0; if (P.K.foot && P.y < 1 && collide(P.x, P.z, P.y, .2, true)) { const q = gta.snap([P.x, P.z], true); P.x = q.x; P.z = q.z; P.y = q.y; } c.ox = c.oy = 0; c.sy = P.yaw; c.py = c.k = undefined; }
    if (P.K.foot) c.sy = P.yaw; ctx.ui.layout(); donXe(ctx.traffic, P.x, P.z); return true; }
  onWin() { this.auto(true); } onRevive() { this.auto(true); }
  update(dt) { if ((this.t -= dt) <= 0) { this.t = 10; this.auto(); } }
}
