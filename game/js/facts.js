import { W } from './data.js';
// Dac diem tung duong, doc tu anh Google Street View (ghi thang/nam anh). Dung cho vach, dai phan cach, bo via, cay, cot dien.
const near = (x, z, a, b, r) => Math.hypot(x - a, z - b) < r;
// khu Vinhomes Central Park, Landmark 81 va duong 720A: dai giua trong bui cat tia do vinhomes.js dung, bo via da xam, hai ben hang cay (anh Wikimedia 2019-2022, OSM 2026)
export const vinh = (x, z) => x > 296 && z > 560 && x < 780 && z < 1500 && x + z > 1000 && !(x < 520 && z < 600) && x * .79 + z * .61 > 657 && !(z > 1225 && x * .6 - z * .8 < -690);
// vach tim duong hai chieu, chi ke khi co anh chung minh: 'dash' vang dut, 'solid' vang lien, 'white' trang dut, '' khong ke.
// Ung Van Khiem 05/2024, Nguyen Van Thuong 05/2026, D5 06/2024, Nguyen Van Lac 02/2019, hem 602 03/2026: vang dut; Nguyen Gia Tri 08/2022 vang lien, phia bac Ung Van Khiem 06/2024 vang dut
export function centre(n, x, z) {
  if (n === 'Nguyễn Gia Trí') return z < -560 ? 'dash' : 'solid';
  if (n === 'Đường 720A Điện Biên Phủ') return 'solid'; // anh 03: vach vang lien giua duong
  if (n === 'Ngô Tất Tố') return 'solid'; // Ngo Tat To 12/2018: vang lien. Vo Oanh 05/2019, Tan Cang 01/2019: khong co vach
  if (n === 'Trường Sa') return x > -900 ? 'dash' : '';
  if (n === 'Tầm Vu' && z < -1750) return 'solid'; // nhanh chui cau Binh Trieu, video 02/2026
  if (n === 'Nguyễn Văn Thương') return z < 0 ? 'dash' : ''; // 05/2026 va 01/2019: phia bac co vach vang dut; doan gan Dien Bien Phu 01/2019 khong thay vach
  if (/^(Chu Văn An|Nguyễn Cửu Vân|Phan Văn Hân|Ung Văn Khiêm|Bùi Đình Tuý|Đường D5|Huỳnh Mẫn Đạt|Nguyễn Văn Lạc|Hẻm 602 Điện Biên Phủ|Hẻm 860 Xô Viết Nghệ Tĩnh|Tầm Vu|Trần Trọng Kim)$|^Đường (Vạn Hoa|720A)/.test(n)) return 'dash';
  if (/^(Hoàng Sa|Nguyễn Xí)$|^Cầu /.test(n)) return 'white';
  return '';
}
// loai dai phan cach theo cho: rail = rao sat 2 thanh ngang sam mau; bars = rao song dung xam, dau tru do nau; pipe = ong thep xanh nhat; jersey = be tong; spike = rao sat dau nhon; hedge = bui cat thap; '' = chi co go
export function median(n, x, z) {
  if (n === 'Điện Biên Phủ') return x < -1000 ? 'rail' : x > -905 && x < -785 ? 'jersey' : x > -330 && x < 60 ? 'spike' : ''; // 05/2023-06/2024: gan Nguyen Gia Tri rao sat nhon, tru quan bang cam
  if (n === 'Bạch Đằng') return 'bars'; // 08/2022
  if (n === 'Nguyễn Thị Minh Khai') return 'pipe'; // 01/2019
  if (n === 'Xô Viết Nghệ Tĩnh') return z > 415 ? 'bars' : ''; // 09/2022, 05/2024: rao song sam tru cam bat dau tu (-599, 420)
  if (n === 'Nguyễn Hữu Cảnh') return 'hedge'; // 2019-2022
  return '';
}
// bo via dai phan cach: mac dinh be tong tron; son do trang o Nguyen Huu Canh, Hang Xanh, doan Nguyen Gia Tri, doc cau Kinh va dau dao nho
export const redKerb = (x, z, per) => W.kh ? per < 34 : !fig(x, z) && !vinh(x, z) && (per < 34 || near(x, z, -565, 118, 150) || (x > -330 && x < 800 && z > 60 && z < 420) || (x > -330 && x < 900 && z > 540 && z < 1640 && !(x > 480 && z > 900)) || (near(x, z, 60, -1270, 190)) || near(x, z, -809, 160, 45));
// dao cay da giua duong song hanh va lan chinh Dien Bien Phu, phia dong dau Nguyen Gia Tri: lat gach, bo via xam, khong rao (ve tinh 2026, 03/2025, 05/2026)
const FIG = [[-131.6, 167.9], [-120, 171.4], [-108, 175.9], [-98, 180]]; export const fig = (x, z) => x > -137 && x < -92 && segD(x, z, FIG) < 3.6;
// san truoc CII Tower (ve tinh 2026, Street View 05/2024, 06/2024). D(s, n): s doc duong song hanh Dien Bien Phu, n vao trong; V(k, m): k doc Nguyen Van Thuong, m sang phia toa nha
export const D = (s, n) => [107 + s * .891 + n * .454, 269 + s * .454 - n * .891], V = (k, m) => [168 + k * .435 - m * .9, 273 - k * .9 - m * .435];
export const yard = (x, z) => { const s = (x - 107) * .891 + (z - 269) * .454, n = (x - 107) * .454 - (z - 269) * .891, k = (x - 168) * .435 - (z - 273) * .9; return s > -34 && s < 62 && n > 4 && n < 46 && k > -8 && k < 36 || (s > -34 && s < 40 && n > 4 && n < 46); };
// cay lon dat tay theo anh: [x, z, kieu (0 cao tan thua, 1 tan day, 2 tron), co, cao do goc]
export const bigTrees = [[-128, 169, 1, 1.5, .28], [-121.4, 171, 1, 1.62, .28], [-114.4, 173.5, 1, 1.55, .28], [-107, 176.3, 1, 1.4, .28], [126, 266, 1, 1.75, .16], [139, 269.6, 1, 1.85, .16], [136, 252.6, 1, .95, .75], [141.9, 255.4, 1, .92, .75], [165.2, 245.2, 1, .8, .78], [155.6, 257.6, 1, 1, .78], [160.4, 258.2, 1, .86, .78], [152.2, 260, 1, .82, .78], [166.4, 250, 1, .74, .78], ...[[-10.5, 11, 1, 1.2, .16], [-19, 11.5, 1, 1.45, .16], [-28, 11.5, 1, 1.5, .16],].map(q => [...D(q[0], q[1]), ...q.slice(2)])];
// vach va dai lat rieng: [x, z, ux, uz, dai, rong, k]; vach di bo: [x, z, ux, uz, be ngang, dai soc]
const B = [.454, -.891], A = [.891, .454];
export const paint = [...[[127, 254.7], [130.2, 256], [133.2, 257.5], [135.8, 259], [138.6, 260.5], [141.4, 262], [144.2, 263.5]].map(([x, z]) => [x + .32 * 2.6, z + .95 * 2.6, .32, .95, 5.2, .12, 7]), ...Array.from({ length: 32 }, (_, i) => [117.9 - 12.1 * i / 31, 229.2 + 26.1 * i / 31, .907, .421, 1.25, .45, 6]), [154.9, 266.8, -.885, .465, 15.4, 1.1, 3],
  [-574.6, 71.9, 1, 0, 21, .4, 6], [-558.6, 163.7, 1, 0, 15, .4, 6], [-520.4, 98.8, 0, 1, 17, .4, 6], [-599.8, 140, .14, .99, 19, .4, 6]]; // bon dong cuoi: vach dung xe o Hang Xanh
export const arrows = [[124, 233.8, -.907, -.421, 0], [117.6, 240.9, -.42, .907, 0], [124.2, 248.5, .907, .421, 0]]; // mui ten trong san: vao re phai, vong quanh bon nuoc nguoc chieu kim dong ho
// Hang Xanh: vach qua duong lien mot dai, trong nut khong ke vach vong (anh flycam 10/2024, 02/2025, 01/2026). HXV: vung ground.js khong tu ke
export const HXV = [-565, 118, 74];
const HXZ = [[-566.5, 75.6, 0, 1, 39, 3.6], [-567.5, 160, 0, 1, 34, 3.6], [-598.2, 99.6, .99, -.12, 22, 3.4], [-595.8, 139.6, .99, -.14, 20, 3.4], [-524, 98.8, 1, 0, 18, 3.4], [-520.8, 135.4, 1, .02, 22, 3.4], [-602.4, 72.2, .76, -.65, 9, 3], [-598.1, 163.3, .65, .76, 8, 3], [-542.8, 169.4, -.73, .68, 8.5, 3], [-535.4, 70.4, .64, .77, 8.5, 3]];
export const zebra2 = [[...D(0, 11.6), ...B, 14, 3.3], [...D(46.4, 10.8), ...B, 13, 3.4], ...HXZ]; // loi vao CII Tower; mieng Nguyen Van Thuong rong 18 m
export const darkYard = [[V(38, 10), V(38, -5), V(-4, -7), D(62, 2), D(38, 2), D(35, 18), D(41, 26)], [[-182, 148], [-134, 160], [-134, 176], [-182, 166]], [D(-8, 4), D(6.5, 4), D(6.5, 18), D(38, 18), D(41, 26), V(7, 7), V(36, 7), [160.8, 245], [123.3, 227.6], [103, 213], D(-34, 34), D(-34, 13), D(-8, 13)]];
// mat do cay tren via he theo anh (1 = kin hang)
const TD = { 'Đường Vạn Hoa 3': .9, 'Đường Vạn Hoa 4': .8, 'Đường Vạn Hoa 5': .8, 'Đường Vạn Hoa 6': .7, 'Đường 720A Điện Biên Phủ': .5, 'Xô Viết Nghệ Tĩnh': .06, 'Ung Văn Khiêm': .1, 'Võ Oanh': .12, 'Tân Cảng': .15, 'Nguyễn Văn Thương': .14, 'Nguyễn Gia Trí': .3, 'Đường D5': .3, 'Bạch Đằng': .1, 'Đinh Bộ Lĩnh': .35, 'Bùi Đình Tuý': .2, 'Quốc lộ 13': .1, 'Nguyễn Xí': .15, 'Ngô Tất Tố': .15, 'Nguyễn Văn Lạc': .45, 'Trần Quang Long': .8, 'Phan Văn Hân': .15, 'Phú Mỹ': .1, 'Phạm Viết Chánh': .35, 'Huỳnh Mẫn Đạt': .35, 'Chu Văn An': .5, 'Nguyễn Cửu Vân': .25, 'Điện Biên Phủ': .75, 'Nguyễn Hữu Cảnh': .4, 'Trường Sa': 1, 'Hoàng Sa': 1, 'Trần Trọng Kim': 1, 'Tầm Vu': .5 };
export const treeD = n => TD[n] ?? (/^(Hẻm|Đường số)/.test(n) ? .15 : .35);
export const slim = n => /Trường Sa|Hoàng Sa|Trần Trọng Kim|Tầm Vu/.test(n) || n === 'Điện Biên Phủ'; // cay cao, tan thua
// khong co cot dien: khu Vinhomes, Saigon Pearl (cap ngam, 03/2026); Xo Viet Nghe Tinh phia bac Hang Xanh da ngam hoa (06/2024)
export const noPole = (n, x, z) => ngtN(n, z) || (n === 'Xô Viết Nghệ Tĩnh' && x > -640 && z < 60 && z > -420) || n === 'Trần Trọng Kim' || (x > 255 && z > 600) || (x > 790 && z > 540); // khu Vinhomes di day ngam (anh 02, 13), ke ca doan dau dai lo va Duong so 9
export const noBigTree = (x, z) => near(x, z, -449, -822, 46); // dao Xo Viet Nghe Tinh / QL13 / Nguyen Xi: co va bui thap (06/2024)
export const zebras = [['Nguyễn Văn Thương', 556, -136], ['Ung Văn Khiêm', 567.5, -138], ['Ung Văn Khiêm', 577, -119], ['Ung Văn Khiêm', 511.5, -281], ['Đinh Bộ Lĩnh', -788, -640], ['Nguyễn Xí', -432, -830], ['Trường Sa', -617, 1602]]; // 05/2026, 05/2024, 02/2015, 03/2026

const segD = (x, z, a) => { let d = 1e9; for (let i = 1; i < a.length; i++) { const [x0, z0] = a[i - 1], [x1, z1] = a[i], X = x1 - x0, Z = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * X + (z - z0) * Z) / (X * X + Z * Z))); d = Math.min(d, Math.hypot(x0 + X * t - x, z0 + Z * t - z)); } return d; };
// hai go phan cach hep hai ben Dien Bien Phu truoc CII Tower, Pearl Plaza: chi lat be tong, khong cay, khong cot den (anh ve tinh 2026, anh 05/2024); go giua tren cau Van Thanh 1 lat gach (05/2024)
// cho thang va duoi gam cau bo hanh truoc Pearl Plaza: khong cay, khong cot den
const BARE = [[[210.2, 314.4], [244.4, 333.4]], [[177.2, 369.6], [210.7, 389.7]], [[227.3, 323.9], [193.9, 379.6]], [[60, 253.6], [187, 317]], [[38, 279], [169, 347]], [[-54, 217.2], [-7.3, 238.7], [2, 243]]];
export const TTK = [[[837.8,543.4],[827.6,555.6],[816.7,567.3],[805.7,579.0],[794.7,590.6],[783.7,602.2],[772.7,613.8],[761.7,625.4],[750.8,637.1],[740.3,648.8],[730.3,661.2],[720.6,673.7],[713.9,682.8]],[[692.6,705.4],[685.8,719.6],[679.6,734.2],[674.1,749.0],[669.1,764.0],[664.5,779.3],[660.9,794.6],[658.1,810.0],[655.8,825.7],[654.1,841.6],[653.0,857.3],[652.6,873.0],[653.0,888.7],[654.2,904.6],[656.1,920.3],[658.3,936.0],[661.3,951.6],[664.9,966.9],[669.3,982.0],[671.5,988.0]],[[713.9,682.8],[706.6,696.7],[699.2,710.9],[692.5,724.9],[686.4,739.7],[681.0,754.6],[676.1,769.5],[671.9,784.9],[668.3,800.3],[665.6,815.9],[663.6,831.6],[662.0,847.3],[661.1,863.1],[661.0,878.9],[661.7,894.6],[663.2,910.5],[665.2,926.2],[667.8,941.7],[671.3,957.0],[675.4,972.5],[678.7,983.7]],[[682.2,1015.8],[688.2,1030.7],[694.1,1045.5],[700.0,1060.4],[705.9,1075.3],[711.8,1090.1],[717.8,1105.3],[722.6,1120.5],[726.0,1136.6],[728.5,1152.6],[729.4,1169.0],[729.0,1185.5],[727.3,1201.6],[724.2,1217.8],[719.6,1233.5],[714.3,1248.7],[707.5,1263.6],[699.4,1277.7],[690.7,1291.5],[681.8,1304.8],[672.9,1318.1]],[[684.8,1000.3],[690.8,1015.2],[696.7,1030.0],[702.6,1045.0],[708.5,1059.8],[714.3,1074.7],[720.2,1089.6],[725.9,1104.6],[730.8,1120.1],[734.4,1136.1],[736.8,1152.3],[737.8,1168.7],[737.2,1184.8],[735.7,1201.1],[733.0,1217.4],[728.9,1232.8],[723.4,1248.3],[717.0,1263.6],[709.3,1278.0],[700.7,1291.5],[691.9,1304.9],[683.0,1318.2]]]; // dai giua dai lo Tran Trong Kim: cay nho, bui va den hai can dung rieng
export const bareMed = (x, z) => (x > 640 && z > 510 && z < 1330 && TTK.some(a => segD(x, z, a) < 2.6)) || BARE.some(a => segD(x, z, a) < 3.2);
// go giua Dien Bien Phu gan Nguyen Gia Tri: tham co, rao sat dau nhon, hang cay tan tron (anh 05/2024, 06/2024)
const TMED = [[-226, 157.4], [-214, 161.1], [-202, 164.7], [-190, 168.4], [-178, 172.0], [-166, 175.7], [-154, 179.7], [-142, 183.7], [-130, 187.7], [-118, 192.0], [-106, 196.5], [-94, 201.4], [-82, 206.2], [-70, 211.1], [-60, 215.2]];
export const treeMed = (x, z) => x > -226 && x < -58 && segD(x, z, TMED) < 4;
export const treeRow = step => { const o = []; let L = step / 2; for (let i = 1; i < TMED.length; i++) { const [x0, z0] = TMED[i - 1], [x1, z1] = TMED[i], l = Math.hypot(x1 - x0, z1 - z0); for (; L < l; L += step) o.push([x0 + (x1 - x0) * L / l, z0 + (z1 - z0) * L / l]); L -= l; } return o; };
// Nguyen Gia Tri noi dai: khong cot dien, chi vai cay non (anh 06/2024)
export const ngtN = (n, z) => n === 'Nguyễn Gia Trí' && z < -590;
