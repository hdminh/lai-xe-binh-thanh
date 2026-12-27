// Kiểu đường quận 2: số làn, bề rộng, vỉa hè và bản ghi kd (vạch tim, dải giữa, đèn, dây điện, hàng cây).
// Gán theo TÊN + VỊ TRÍ + KHU, không theo tên trần (Bùi Hữu Nghĩa, Kỳ Hà 4... trùng tên ở nơi khác).
// Nguồn: ảnh đường phố và ảnh vệ tinh xem bằng mắt 12/2026, tin báo, số liệu cầu đường đã công bố. [SUY] = suy ra, chưa có ảnh hay số công bố.
//
// Mỗi đường w: { ten, bd (tên không dấu), cls, link, mw, ow, lanes, x, z (điểm giữa), y, cau, ham, car, bike, hw, sv, cang (nằm trong cảng Cát Lái) }

export const boDau = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
const trong = (h, x, z) => !h || (x >= h[0] && x <= h[2] && z >= h[1] && z <= h[3]);

// ---------- khu ----------
// Tim Võ Nguyên Giáp (xa lộ): phía bắc là Thảo Điền, An Phú bắc
const XALO = [[1400, 360], [1950, 255], [2815, 90], [3500, -40], [3900, -215], [4130, -470], [4420, -1100], [4520, -1700]];
const bacXaLo = (x, z) => {
  for (let i = 1; i < XALO.length; i++) { const a = XALO[i - 1], b = XALO[i]; if (x >= a[0] && x <= b[0]) return z < a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
  return x < 1400 && z < 360;
};
// Tim rạch Bến Nghé: bờ bắc là quận 1, bờ nam là quận 4
const RACH_BN = [[-780, 3600], [-1060, 3640], [-1300, 3720], [-1560, 3850], [-1690, 4010], [-1830, 4160], [-1960, 4300], [-2150, 4460], [-2700, 4900]];
const rachBenNghe = x => { for (let i = 1; i < RACH_BN.length; i++) { const a = RACH_BN[i - 1], b = RACH_BN[i]; if (x >= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 4900; };
// Ranh nam của Thủ Đức cũ: giữa sông Sài Gòn từ cầu Bình Phước vòng Thanh Đa tới cửa Rạch Chiếc, rồi theo Rạch Chiếc; bên kia xa lộ thì từ cầu Rạch Chiếc trở lên
export const NAM_THD = [[-4000, -5400], [-2041, -4713], [-1865, -4292], [-1227, -3876], [-1005, -3665], [-870, -3323], [-830, -2695], [-768, -2468], [-551, -2195], [-236, -2025], [187, -1982], [496, -2005], [905, -2121], [1270, -2287], [1710, -2649], [2228, -3435], [2498, -3637], [2771, -3643], [3259, -3483], [3459, -3376], [3626, -3205], [3755, -2962], [3806, -2736], [3826, -1200], [4440, -1200], [4460, -1700], [14000, -1700]];
export const laThuDuc = (x, z) => { for (let i = 1; i < NAM_THD.length; i++) { const a = NAM_THD[i - 1], b = NAM_THD[i]; if (x >= a[0] && x <= b[0]) return z < a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return false; };
// thd (Thủ Đức cũ), q1, q4, q7, td (Thảo Điền), tt (Thủ Thiêm, Sala), ap (An Phú, Trần Não), tml (Thạnh Mỹ Lợi), kc (Đảo Kim Cương),
// ad (An Phú đông, Rạch Chiếc nam, Global City), bt (Bình Trưng), cl (Cát Lái), cang (cảng)
export function khuDuong(x, z) {
  if (laThuDuc(x, z)) return 'thd';
  if (x < -780) return z > rachBenNghe(x) ? 'q4' : 'q1';
  if (z > 6480 && x < 2760) return 'q7';
  if (bacXaLo(x, z)) return 'td';
  if (x < 1250 ? z > 1300 : x < 1750 ? z > 1900 + (x - 1250) * .9 : x < 2350 && z > 2380) return z > 2300 && x > 2050 ? 'tml' : 'tt';
  if (x > 2600 && x < 3300 && z > 2480 && z < 3300) return 'kc';
  if (x > 7000 && z > 3500 || (x > 6300 && z > 4100)) return z > 4350 && x > 7950 ? 'cang' : 'cl';
  if (x < 3780 && z < 2300) return 'ap';
  if (z > 2100 && x < 4700) return 'tml';
  if (z > 3700 && x < 6300) return 'tml';
  if (z < 860) return 'ad';
  return z > 3400 ? 'cl' : 'bt';
}
// khu quy hoạch mới, hạ tầng ngầm, vỉa hè rộng: [hộp] (Sala, bắc Thủ Thiêm, Global City, Palm City, Lakeview)
const KHU_MOI = [[-1980, -5450, -430, -4080], /* Vạn Phúc */ [7700, -8950, 9950, -7980], /* làng đại học */ [6800, -8960, 7700, -8560], [6780, -9260, 7250, -8740], /* ký túc xá khu B và đường trước cổng */ [-760, 1900, 1750, 3900], [4300, -450, 5450, 430], [3950, 1050, 4400, 1500], [4250, 150, 5000, 700]];
const khuMoi = (x, z) => KHU_MOI.some(h => trong(h, x, z));

// ---------- số làn và bề rộng theo tên, vị trí ----------
// lan, w: áp cho cả đoạn; w là lòng đường (m). "o" = chỉ một chiều (1) hay hai chiều (0)
const RONG = [
  // Nguyễn Thị Định, cầu Giồng Ông Tố 1 -> Mỹ Thủy: đã mở 6 làn, lộ giới 30 m (thông xe 25/12/2026); OSM còn vẽ 2 làn
  { r: /^nguyen thi dinh$/, hop: [4184, 1455, 6330, 3620], o: 0, lan: 6, w: 22 },
  { r: /^nguyen duy trinh$/, lan: 2, w: 8 },
  { r: /^to huu$/, lan: 4, w: 15 },
  { r: /^nguyen thien thanh$/, lan: 2, w: 11 },
  { r: /^bui thien ngo$/, o: 0, lan: 2, w: 8.4 },
  { r: /^nguyen van huong$/, hop: [1450, -1050, 1700, -700], o: 0, lan: 2, w: 11 },
  { r: /^nguyen van huong$/, o: 0, lan: 2, w: 9 },
  { r: /^xuan thuy$/, lan: 2, w: 8 },
  { r: /^thao dien$/, o: 0, lan: 2, w: 8.4 },
  { r: /^quoc huong$/, lan: 2, w: 8 },
  { r: /song hanh cao toc/, o: 0, lan: 2, w: 9 },
  { r: /^an tu cong chua$/, lan: 4, w: 15 },
  { r: /^cau muong kenh$/, o: 0, lan: 2, w: 8.6 },
  { r: /^truong van bang$/, o: 0, lan: 4, w: 14.5 },
  { r: /^nguyen van ba$/, o: 0, lan: 3, w: 11 },
  // Thủ Đức [SUY theo số làn OSM và ảnh vệ tinh]
  { r: /^vo van ngan$/, o: 0, lan: 4, w: 13 },
  { r: /^dang van bi$/, o: 0, lan: 2, w: 10 },
  { r: /^kha van can$/, o: 0, lan: 2, w: 9 },
  { r: /^to ngoc van$/, o: 0, lan: 2, w: 8 },
  { r: /^le van chi$/, o: 0, lan: 4, w: 13 },
  { r: /^hoang dieu 2$/, o: 0, lan: 2, w: 10 },
];
// bề rộng mặc định đường khu dân cư theo khu
const NHO = { td: 6.6, tt: 8, ap: 7, tml: 7.5, kc: 7.5, ad: 7.5, bt: 5.2, cl: 7, cang: 8, q1: 7, q4: 5.6, q7: 7, thd: 6 };

export const laHem = w => w.cls <= 1 && (/^(hem|ngo|ngach)\b/.test(w.bd) || /\d\/\d/.test(w.bd) || w.sv === 'alley');

// trả [số làn, bề rộng lòng đường]. Chưa xét nhà hai bên và chiều ngược song song (duong.mjs làm sau)
export function rong(w) {
  let L = w.lanes;
  for (const q of RONG) if (q.r.test(w.bd) && (q.o === undefined || q.o === (w.ow ? 1 : 0)) && trong(q.hop, w.x, w.z) && !w.link) return [q.lan, q.w];
  if (w.link) { L ||= w.mw ? 2 : 1; return [L, w.mw ? Math.max(6.5, L * 3.6 + 1.4) : L === 1 ? 5.2 : L * 3.5 + .4]; }
  if (w.mw) { L ||= 2; return [L, L * 3.6 + 2.6]; }                    // 2 làn + dải khẩn cấp, mỗi chiều ~10 m
  if (w.cls >= 4) { L ||= 2; return [L, L === 1 ? 4.4 : L * 3.5 + .5]; } // 1 làn = dải xe máy tách riêng
  if (w.cls === 3) { L ||= 2; return [L, w.ow ? (L === 1 ? 5.2 : L * 3.5 + .8) : L <= 2 ? 8.6 : L * 3.4 + 1]; }
  if (w.cls === 2) { L ||= 2; return [L, w.ow ? (L === 1 ? 4.6 : L * 3.4 + .4) : L <= 2 ? 8.2 : L * 3.3 + 1]; }
  if (w.cls === 1) {
    if (laHem(w)) return [w.ow ? 1 : 2, w.ow ? 3.6 : 4];
    const b = NHO[khuDuong(w.x, w.z)];
    return [w.ow ? Math.max(1, Math.min(3, L || 1)) : L > 2 ? L : 2, w.ow ? Math.max(4.6, Math.min(3, L || 1) * 3.2 + 1, b * .72) : L > 2 ? L * 3.2 + .8 : b];
  }
  return [1, w.hw === 'track' ? 3 : w.sv === 'alley' ? 2.6 : khuMoi(w.x, w.z) || /^(td|tml|cl|cang)$/.test(khuDuong(w.x, w.z)) ? 4.2 : 3.4];
}

// vỉa hè mỗi bên (m); trái = phía chiều ngược của đường một chiều
export function viaHe(w) {
  if (w.tron) return .2;
  if (w.mw || w.hw === 'track') return .35;
  if (w.hw === 'service' && laThuDuc(w.x, w.z)) return .1; // đường nội bộ trường học, bệnh viện, chùa, nhà thờ ở Thủ Đức: nhựa liền sân, không vỉa hè, không bó vỉa
  if (w.link) return w.cls >= 4 ? 1.6 : 2;
  const k = khuDuong(w.x, w.z), moi = khuMoi(w.x, w.z);
  if (/^(to huu|nguyen thien thanh)$/.test(w.bd)) return 6;
  if (/^(nguyen co thach|tran bach dang|luu dinh le|nguyen thien thanh)$/.test(w.bd)) return 5;
  if (w.cls >= 4) return k === 'q1' ? 4.5 : 3.4;
  if (w.cls === 3) return moi ? 5 : /^(xuan thuy|thao dien|nguyen duy trinh|nguyen van huong)$/.test(w.bd) ? 1.6 : 3.4;
  if (w.cls === 2) return moi ? 4.5 : /^(xuan thuy|quoc huong|le van thinh|binh trung)$/.test(w.bd) ? 1.5 : 3;
  if (w.cls === 1) return laHem(w) ? .2 : moi ? 4 : { tml: 3, ap: 2.2, kc: 3, ad: 2.6, cl: 2.4, q1: 2.5, q7: 2.4, td: 1, bt: .5, q4: .8, cang: 1, tt: 4, thd: 1 }[k];
  return .2;
}

// ---------- kd ----------
const O = { tim: '', giua: '', xm: 0, den: '', day: 0, cay: null, via: 'xam' };
// luật đầu tiên khớp thì dùng; f(w) trả phần khác mặc định. "giua" là dải nằm BÊN TRÁI cạnh một chiều.
const KD = [
  { t: w => w.tron, k: () => ({}) }, // mặt trơn: dưới ga metro, cầu phao bến phà (không vạch, đèn, dây, cây)
  // cầu, hầm trước
  { t: w => w.ham, k: w => ({ tim: '', giua: /hc1/.test(w.bd) ? 'bt' : '' }) },
  { t: w => w.cau && /phu my/.test(w.bd), k: w => ({ giua: 'bt', xm: 1, den: w.xmR ? '' : 'doi' }) },
  { t: w => w.cau && /ba son|thu thiem/.test(w.bd), k: () => ({ giua: 'co', den: 'don' }) },
  { t: w => w.cau && /sai gon/.test(w.bd), k: w => ({ giua: 'bt', xm: 1, den: 'don' }) },
  { t: w => w.cau && /rach chiec/.test(w.bd), k: w => ({ giua: w.xmR ? 'bt' : 'co', xm: 1, den: 'xanh2' }) },
  { t: w => w.cau && /ca tre lon|ca tre nho|kenh [12]|giong ong to|my thuy|ky ha|ba cua/.test(w.bd) && w.cls >= 4, k: w => ({ giua: w.xmR ? 'bt' : '', xm: 1, den: w.xmR ? 'don' : '' }) },
  { t: w => w.cau && w.cls >= 1, k: w => ({ tim: w.ow ? '' : 'vl', den: w.cls >= 2 ? 'don' : '' }) },
  // trục lớn
  { t: w => /^duong vo nguyen giap$|^vo nguyen giap$|^xa lo ha noi$/.test(w.bd) && w.cls >= 4, k: w => ({ giua: w.xmR ? 'btsd' : 'co', xm: 1, den: 'xanh2', cay: [w.xmR ? 0 : 6, w.xmR ? 14 : 5, .8] }) },
  { t: w => /song hanh (vo nguyen giap|xa lo ha noi)|^duong song hanh$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', den: 'don', day: 1, cay: [0, 14, .7] }) },
  // Thủ Đức: Phạm Văn Đồng có dải cây giữa đường và dải tách làn hỗn hợp; quốc lộ 13, quốc lộ 1 (Đỗ Mười) ngăn bằng rào bê tông, gần như không có cây
  { t: w => /pham van dong$/.test(w.bd) && w.cls >= 4, k: w => ({ giua: 'co', xm: 1, den: 'xanh1', cay: [w.xmR ? 0 : 6, w.xmR ? 13 : 6, .8] }) },
  { t: w => /quoc lo 13$|^(duong )?do muoi$/.test(w.bd) && w.cls >= 4, k: w => ({ giua: w.xmR ? '' : 'bt', xm: 1, den: 'don', day: w.link ? 0 : 1 }) },
  { t: w => /^duong hoang cam$/.test(w.bd), k: () => ({ giua: 'bt', den: 'don', day: 1 }) },
  { t: w => /^(vo van ngan|dang van bi|kha van can|le van chi|to ngoc van|hoang dieu 2)$/.test(w.bd), k: w => ({ tim: w.ow ? '' : w.lanes >= 4 ? 'v2' : 'vd', giua: w.ow ? 'bt' : '', den: 'don', day: 2, cay: [0, 18, .45] }) },
  { t: w => /^mai chi tho$/.test(w.bd) && w.cls >= 4, k: w => ({ giua: 'co', xm: 1, den: 'xanh1', cay: [w.xmR ? 0 : 1, 10, .9], via: trong([-500, 2300, 1900, 3700], w.x, w.z) ? 'hong' : 'xam' }) },
  { t: w => /^mai chi tho$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', den: 'xanh1', cay: [0, 10, .8] }) },
  { t: w => /^dong van cong$/.test(w.bd), k: w => ({ giua: w.xmR ? 'bt' : 'co', xm: 1, den: 'don', cay: [w.xmR ? 0 : 1, w.xmR ? 12 : 8, .9], via: 'hong' }) },
  { t: w => /^vo chi cong$/.test(w.bd), k: w => ({ giua: w.xmR ? 'bt' : 'co', xm: 1, den: 'don', cay: w.xmR ? null : [6, 6, .8] }) },
  { t: w => w.mw && !w.link, k: () => ({ giua: 'co', den: '', cay: null }) },
  { t: w => w.mw, k: () => ({ den: 'don' }) },
  { t: w => /^nguyen thi dinh$/.test(w.bd) && !w.ow && w.lanes >= 6, k: () => ({ tim: 'v2', den: 'don', day: 2 }) },
  { t: w => /^nguyen thi dinh$/.test(w.bd) && w.ow && w.x > 6000, k: w => ({ giua: w.xmR ? 'bt' : 'bt', xm: 1, den: 'don', day: 1 }) },
  { t: w => /^nguyen thi dinh$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', den: 'don', day: 2 }) },
  { t: w => /^nguyen duy trinh$/.test(w.bd), k: () => ({ tim: 'vd', den: 'don', day: 2 }) },
  { t: w => /^xuan thuy$/.test(w.bd), k: () => ({ tim: 'vd', den: 'don', day: 1 }) },
  { t: w => /^(quoc huong|thao dien|nguyen van huong)$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', giua: w.ow ? 'bt' : '', den: 'don', day: 1, cay: [2, 18, .5] }) },
  { t: w => /^nguyen co thach$/.test(w.bd) && w.cls >= 3, k: w => ({ tim: '', giua: 'co', xm: 1, den: 'don', cay: [1, 9, .95], via: 'gach' }) },
  { t: w => /^tran bach dang$/.test(w.bd), k: w => ({ giua: 'co', den: 'doi', cay: [1, 9, .8], via: 'gach' }) },
  { t: w => /^to huu$/.test(w.bd), k: () => ({ tim: 'v2', den: 'don', cay: [1, 8, .95], via: 'gach' }) },
  { t: w => /^nguyen thien thanh$/.test(w.bd), k: () => ({ tim: 'vl', den: 'don', cay: [8, 9, .75], via: 'gach' }) }, // cây non cao 5 tới 7 m (ảnh 01/2026)
  { t: w => /^ton duc thang$/.test(w.bd) && w.ow && trong([-1140, 3040, -1055, 3560], w.x, w.z), k: () => ({ giua: 'sat', den: 'don', cay: [1, 11, .8], via: 'gach' }) }, // Mê Linh tới Hàm Nghi: rào sắt thấp, không cây giữa đường (ảnh 06/2026)
  { t: w => /^bui thien ngo$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vl', den: 'don' }) },
  { t: w => /^duong r12$|^luu dinh le$/.test(w.bd), k: () => ({ giua: 'bt', den: 'doi', cay: [1, 10, .8], via: 'gach' }) },
  { t: w => /^tran nao$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', giua: w.ow ? 'co' : '', den: 'don', day: 1, cay: [0, 9, .8] }) },
  { t: w => /^luong dinh cua$/.test(w.bd), k: () => ({ giua: 'bt', den: 'xanh1', day: 2, cay: [0, 16, .4] }) },
  { t: w => /^(truong van bang|nguyen van ba)$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'v2', giua: w.ow ? 'co' : '', den: 'don', cay: [0, 9, .85] }) },
  { t: w => /^lien phuong$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', giua: w.ow ? 'co' : '', den: 'don', cay: [1, 11, .7] }) },
  { t: w => /^do xuan hop$/.test(w.bd), k: w => ({ tim: w.ow ? '' : 'vd', giua: w.ow ? 'bt' : '', den: 'don', day: 1 }) },
  { t: w => /song hanh cao toc/.test(w.bd), k: () => ({ tim: 'vd', den: 'don', day: 1 }) },
  // còn lại theo khu
  { t: w => laHem(w) || w.cls < 1, k: w => ({ day: /^(bt|q4|cl|thd)$/.test(khuDuong(w.x, w.z)) && w.cls ? 1 : 0 }) },
  {
    t: () => true, k: w => {
      const k = khuDuong(w.x, w.z), moi = khuMoi(w.x, w.z), lon = w.cls >= 2;
      return {
        tim: w.ow ? '' : w.lanes >= 4 ? 'v2' : lon ? 'vd' : '', giua: w.ow && lon && !w.link ? 'co' : '',
        den: moi || lon || k === 'tml' || k === 'q1' ? 'don' : '',
        day: moi || k === 'tt' || k === 'kc' || k === 'q1' ? 0 : k === 'bt' || k === 'q4' || k === 'thd' ? (lon ? 2 : 1) : 1,
        cay: w.link ? null : moi || k === 'kc' ? [1, 9, .9] : k === 'tml' ? [2, 12, .75] : k === 'td' ? [0, 20, .4] : k === 'q1' ? [1, 11, .8] : lon ? [0, 14, .6] : k === 'bt' || k === 'q4' || k === 'thd' ? null : [2, 14, .5],
        via: moi || k === 'q1' ? 'gach' : 'xam',
      };
    },
  },
];
// đường có làn xe máy tách hẳn khỏi làn ô tô; nơi khác (Tôn Đức Thắng, Võ Văn Kiệt) xmR chỉ là làn hỗn hợp, vẫn cần đèn riêng
const TACH_XM = /^(mai chi tho|pham van dong|dong van cong|vo chi cong|nguyen thi dinh|ham nghi)$/;
export const BANG_KD = [];
const CO = new Map();
// chỉ số vào BANG_KD
export function kieuDuong(w) {
  const k = { ...O, ...KD.find(q => q.t(w)).k(w) };
  if (w.xmR && (TACH_XM.test(w.bd) || !w.car) && !w.cau && !w.ham && /^(don|xanh1)$/.test(k.den)) k.den = ''; // làn xe máy tách riêng: đèn đã đứng ở dải tách, thêm hai hàng nữa thì cột mọc chụm ba
  if (w.cang) k.day = 0; // trong ranh cảng Cát Lái (OSM w410427637): không có cột điện phố giữa bãi container
  if (w.ow) k.tim = ''; else if (w.w < 5.6) k.tim = '';
  const s = JSON.stringify(k);
  if (!CO.has(s)) { CO.set(s, BANG_KD.length); BANG_KD.push(k); }
  return CO.get(s);
}
