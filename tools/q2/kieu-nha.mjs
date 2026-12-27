// Kiểu nhà quận 2: khu, kiểu theo khu, bảng kn (màu tường, mái, kính), màu cho khối cảnh xa, lọc chữ biển hiệu, loại cửa vào.
// Nguồn: ảnh đường phố và ảnh vệ tinh xem bằng mắt 12/2026, thông tin dự án đã công bố. [SUY] = suy ra, chưa có ảnh từng căn.
import { mauNha } from '../../game/js/q2/nha2.js';
import { khuDuong, laThuDuc } from './kieu-duong.mjs';

// ---------- hàm băm: phải giống hệt game/js/data.js ----------
export const hash = (a, b = 0) => {
  let h = Math.imul((a * 73856093) ^ (b * 19349663), 0x5bd1e995);
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
};

// ---------- khu ----------
// Khu đô thị có ranh OSM: nhà bên trong theo một mẫu. pho = kn cho nhà liền kề (kiểu 11), villa = kn cho biệt thự (kiểu 10),
// tang = số tầng thiết kế của nhà phố theo thông tin dự án: lưới 2023 chụp lúc nhiều dãy chưa xây xong
export const KHU_DT = {
  w1424917259: { k: 'sala', pho: 'sari', villa: 'saroma', tang: 5 },
  w1425740126: { k: 'global', pho: 'soho', tang: 5 },
  w464115346: { k: 'lakeview', pho: 'lakeview', villa: 'lakevilla', tang: 4 },
  w1424995574: { k: 'palm', pho: 'palm', villa: 'palmvilla' },
  w1078097939: { k: 'ventura', pho: 'ventura', villa: 'ventura' },
  w1242486508: { k: 'lancaster', villa: 'lancaster' },
  w1424412922: { k: 'vanphuc', pho: 'vanphuc', villa: 'vanphuc', tang: 5 }, // Vạn Phúc: nhà phố 5 tầng trắng kem kiểu tân cổ điển
};
// Khu đồng bộ chưa có ranh OSM, ranh vẽ theo ảnh vệ tinh: Phố Đông / Kiến Á ở Cát Lái (dãy phố mái bằng trắng, biệt thự mái xám đen)
export const CUM_LK = [{ k: 'phodong', pho: 'phodong', villa: 'lakevilla', p: [[6860, 3740], [6990, 3480], [7130, 3440], [7310, 3640], [7120, 3800], [6950, 4000], [6870, 3920]] }];
// Đường nội khu của các compound Thảo Điền: nhà sát hai bên cùng một mẫu mái
export const COMPOUND = /^(tulip|violet|lotus|lily|orchid|cherry blossom)$/;
const trong = (h, x, z) => x >= h[0] && x <= h[2] && z >= h[1] && z <= h[3];
// Bình Trưng cũ và ven phà Cát Lái: nhà ống tự phát dày, chỗ được chia dãy
const DAY = [[3950, 1050, 7350, 2950], [7350, 4350, 8150, 5250], [5150, 2950, 6300, 3250]];
const THAO_DIEN_PHO = [[1250, -650, 2150, 210]];
export const khuDay = (x, z) => laThuDuc(x, z) || DAY.some(h => trong(h, x, z)) || THAO_DIEN_PHO.some(h => trong(h, x, z));
export const khuNha = khuDuong;

// ---------- bảng kiểu nhà ----------
// c tường, mc mái, k mẫu mặt đứng, m kiểu mái, kinh kính, de cao đế (m), chop kiểu đỉnh
export const KN = {
  // khu đồng bộ. Sala: tông nâu xám (có ảnh); nơi khác [SUY] từ mô tả "trắng, kem, mái bằng xám"
  sari: { k: 'sala', c: '#a89f93', m: 'bang' }, saroma: { k: 'ngoi', c: '#efe4d2', m: 'ngoi', mc: '#9c5a43' },
  soho: { k: 'trang', c: '#e6e3dc', m: 'bang' }, lakeview: { k: 'trang', c: '#ece8df', m: 'bang' }, lakevilla: { k: 'thai', c: '#efeae0', m: 'ngoi', mc: '#6d6f72' },
  palm: { k: 'kem', c: '#ead9bc', m: 'bang' }, palmvilla: { k: 'thai', c: '#efe3cc', m: 'ngoi', mc: '#7f5d4e' },
  ventura: { k: 'kem', c: '#eadcc4', m: 'bang' }, phodong: { k: 'kem', c: '#efe0c0', m: 'bang' }, lancaster: { k: 'tancodien', c: '#f3ecdb', m: 'ngoi', mc: '#6d6f72' },
  // compound Thảo Điền: mỗi đường một tông mái cam đất
  tulip: { k: 'ngoi', c: '#f0e6d2', m: 'ngoi', mc: '#a8644a' }, violet: { k: 'ngoi', c: '#f4efe4', m: 'ngoi', mc: '#9c5f4a' }, lotus: { k: 'ngoi', c: '#efe0c4', m: 'ngoi', mc: '#a86c4e' },
  lily: { k: 'ngoi', c: '#f2ead9', m: 'ngoi', mc: '#985842' }, orchid: { k: 'ngoi', c: '#ecdcb8', m: 'ngoi', mc: '#a5684c' }, cherry: { k: 'ngoi', c: '#f3ecdc', m: 'ngoi', mc: '#8e5d4a' },
  vanphuc: { k: 'tancodien', c: '#f0e9da', m: 'bang', mc: '#a9a59b' },
  silo: { k: 'btong', c: '#b9b6ae', mc: '#a5a29a', kinh: '#8f9294', chop: 'phang' }, // silo, tháp máy trong nhà máy
  bon: { c: '#cdc8b8', mc: '#b9b4a6' }, // bồn dầu
  // xưởng, kho: tôn xám xanh, vài nhà xanh lá, đỏ gạch (H trong bảng khu)
  xuong1: { c: '#c9cdcc', mc: '#b9bfc1' }, xuong2: { c: '#b7c4cb', mc: '#8fa3ae' }, xuong3: { c: '#d6d3c8', mc: '#a3adb2' }, xuong4: { c: '#a9b7ae', mc: '#9aa7a0' }, xuong5: { c: '#c8ccca', mc: '#7d8f97' }, xuong6: { c: '#d2cdc2', mc: '#a65a48' },
  // tháp không có màu riêng: tường và mái đặt sẵn để khối xa khớp với nhà gần
  thap1: { c: '#e6e2d8', mc: '#b9b5ab' }, thap2: { c: '#efe6d2', mc: '#b8ab94' }, thap3: { c: '#d5d6d3', mc: '#8f9496' }, thap4: { c: '#e9ddc6', mc: '#a5846a' }, thap5: { c: '#f0eee8', mc: '#9aa3a8' }, thap6: { c: '#cfc8bb', mc: '#8a8378' },
  thapkinh1: { c: '#aeb9bf', mc: '#8d979c', kinh: '#5b7382' }, thapkinh2: { c: '#c5c8c7', mc: '#8f9496', kinh: '#48606c' },
  // công trình công cộng, trường quốc tế
  truong: { c: '#ecd9a6', mc: '#a9553f' }, truongqt: { c: '#efeee9', mc: '#c4c8ca' }, benhvien: { c: '#eef0ee', mc: '#b9bfc1' }, congso: { c: '#eee4c6', mc: '#b5b1a6' }, nhatho: { c: '#efdcae' }, chua: { c: '#e8cf98' }, khung: {},
};
// Bảng kn xuất ra: chỉ những dòng có nhà dùng
export class BangKn {
  constructor() { this.v = []; this.m = new Map(); }
  lay(q) { // q: tên trong KN hoặc bản ghi
    if (!q) return -1; const o = typeof q === 'string' ? KN[q] : q; if (!o || !Object.keys(o).length) return -1;
    const s = JSON.stringify(o); if (!this.m.has(s)) { this.m.set(s, this.v.length); this.v.push(o); } return this.m.get(s);
  }
}

// ---------- màu khối cảnh xa ----------
const l1 = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, g1 = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
export const lin = h => [1, 3, 5].map(i => l1(parseInt(h.slice(i, i + 2), 16) / 255));
export const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(g1(Math.max(0, v)) * 255))).toString(16).padStart(2, '0')).join('');
// bảng màu chép nguyên từ game/js/buildings.js, đổi bên đó thì đổi ở đây (nha.mjs so hai bảng mỗi lần chạy)
export const WALL = ['#f1e7d0', '#f6f2e8', '#e9d9a8', '#f3efe6', '#dfe6e4', '#cfe0e3', '#e8cfae', '#d9e2cc', '#efe9dc', '#e6b98f', '#c9d6dd', '#f0d9c4', '#d8d3c8', '#e7dcc0', '#bfd3c4', '#f2f0ea', '#d9b38a', '#cdbfae', '#eadfe0', '#b9c6cb'];
export const TON = ['#7f868a', '#6f8288', '#8b8d88', '#8a5546', '#5c7680', '#9a958b', '#5b7568', '#747a7d', '#8d7f72', '#67757c'];
const WL = WALL.map(lin), TL = TON.map(lin), MB = [[.66, .65, .62], [.58, .57, .54], [.70, .67, .61], [.52, .52, .51], [.62, .56, .50]];
// lớp mái nhân với màu: trung bình ảnh của từng lớp (tuyến tính), đo trên ảnh facadeTex [ƯỚC]
const NGOI_TB = [.36, .15, .10];
// b: { type, h, seed, p, area, n (số đỉnh) }, kn: bản ghi hoặc null -> { tuong, mai: '#..', kieu: 0 bằng, 1 ngói dốc, 2 tôn dốc }
export function mauXa(b, kn) {
  const R = k => hash(b.seed, k), t = b.type, F = Math.floor;
  if (t >= 10 && t !== 12) { const q = mauNha({ ...b, i: 0, kn }, kn, hash); return { tuong: hex(q.tuong), mai: hex(q.mai), kieu: q.kieu === 'ngoi' ? 1 : q.kieu === 'ton' ? 2 : 0 }; }
  const shade = .86 + R(3) * .2; let col = WL[F(R(1) * 20)].map(v => v * shade), rc = MB[F(R(30) * 5)], kieu = 0;
  if (t === 12) { col = kn?.c ? lin(kn.c) : [.80, .78, .73]; rc = kn?.mc ? lin(kn.mc) : [.44, .43, .40]; return { tuong: hex(col), mai: hex(rc), kieu: 0 }; }
  if (t === 2) col = WL[[1, 3, 8, 15, 4][F(R(1) * 5)]];
  if (t === 4) { col = R(42) < .62 ? [[.80, .75, .62], [.78, .77, .72], [.72, .74, .72]][F(R(43) * 3)] : TL[F(R(4) * 10)]; rc = TL[F(R(6) * 10)]; kieu = 2; }
  if (t === 5) col = R(4) < .4 ? [.88, .84, .74] : [.92, .80, .50];
  if (t === 6) { col = [.93, .82, .55]; rc = NGOI_TB; kieu = 1; }
  if (kn?.c) col = lin(kn.c); if (kn?.mc && t !== 6) rc = lin(kn.mc);
  if (t <= 1) {
    const gf = 4, fh = t ? 3.5 : 3.4, fl = Math.max(1, Math.round((b.h - gf) / fh) + 1), ngoi = b.n === 4 && fl <= 4 && ((t === 0 && R(31) < .13) || (t === 1 && b.area < 330 && R(31) < .3));
    const ton = ngoi || (t === 1 && fl <= 2 && R(7) < .8) || (t === 0 && R(7) < (fl <= 1 ? .95 : fl === 2 ? .72 : fl === 3 ? .42 : .18));
    if (ton) { rc = ngoi && R(33) < .75 ? NGOI_TB : ngoi ? [.26, .42, .31] : TL[F(R(6) * 10)]; kieu = ngoi ? 1 : 2; }
  }
  return { tuong: hex(col), mai: hex(rc), kieu };
}

// ---------- chữ trên biển ----------
// lọc như tools/build.mjs: bỏ công ty, tin rao, mã số, chữ có số điện thoại, tên quá dài; thêm các thứ không hợp trong game
const XAU = /công ty|cty|tuyển|bất động|địa ốc|chuyên|sửa chữa|website|\.com|\.vn\b|đường|studio .* cho|\d{6}|ngã tư|quận|phường|chung cư|real estate|land\b|group|massage|fwb|bar club|\bclub\b|\bbar\b|\bpub\b|beer|\bbia\b|karaoke|casino|\bbet\b|vape|hookah|shisha|lounge|cho thuê|for rent|căn hộ|apartment|villa|thẩm mỹ|clinic|phòng khám|nha khoa|bác sĩ|bệnh viện|nhà thuốc|pharma|luật|kế toán|dịch vụ|vận tải|logistics|bảo hiểm|vay |cầm đồ|atm\b|trạm|bãi (giữ )?xe|parking|ubnd|công an|văn phòng|office|hẻm|ngõ|khu dân cư|kdc|tòa nhà|toà nhà|building|tower|trường|school|mầm non|đại học|chùa|nhà thờ|church|temple|thánh|giáo xứ/i;
export function tenBien(t) {
  const q = (t || '').normalize('NFC').replace(/\s+/g, ' ').trim().split(/\s[-–|(:]|[|(]|\s?[-–]\s(?=\d|CN|Chi)/)[0].replace(/\s?(quận|q\.?|tp\.?|p\.?)\s?\d+.*$/i, '').replace(/^\d+[/\d]*\s/, '').replace(/\s(thảo điền|an phú|bình trưng|cát lái|thạnh mỹ lợi|thủ đức|sala|thủ thiêm)( đông| tây)?$/i, '').trim();
  return q.length >= 3 && q.length <= 25 && !XAU.test(q) && /^[\p{L}\p{N}\s.,'’&+!-]+$/u.test(q) && /\p{L}{2}/u.test(q) ? q.toUpperCase() : null;
}
export const AN = /restaurant|eatery|cafe|coffee|beverage|food|bakery|dessert|pizza|noodle|\btea\b|tea_|ice_cream|smoothie|juice|sandwich|burger|steakhouse|buffet|diner|bistro/;
export const HANG = /store|shop|salon|hotel|gym|fitness|bank|optic|apparel|clothing|boutique|electronics|laundry|flower|gift|lodging|mall|market|barber|hair|bookstore|supermarket|grocery|convenience|jewelry|furniture|motorcycle|bicycle|toy|pet/;

// ---------- loại cửa vào, đúng bộ phòng của game/js/interiors.js ----------
// quan, cafe, tienloi, khachsan, quanao, toc, gym. Luật chữ rút gọn từ loai() bên đó, thiếu thì theo hạng mục Overture.
const co = (t, w) => new RegExp(`(?<![\\p{L}\\d])(?:${w})(?![\\p{L}\\d])`, 'u').test(t);
const CAM = 'BANK|\\p{L}*BANK|ACB|BIDV|VIB|NGÂN HÀNG|THUỐC|KÍNH|EYEWEAR|\\p{L}*SPA|NAILS?|BI-?DA|BILLIARDS?|BEAUTY|GAMING|SỈ|NHÀ SÁCH|GARAGE|MOTO|MOTOR|SỬA|VLXD|SẮT|THÉP|YẾN SÀO|NƯỚC UỐNG|XÂY DỰNG|QUẢNG CÁO|PHOTOCOPY|STUDIO|CELLPHONES|LAUNDRY|GIẶT SẤY|DECOR|XĂNG DẦU|THÚ Y|PET|BADMINTON|CẦU LÔNG|YOGA|PILATES|ĐIỆN MÁY|DI ĐỘNG|ĐIỆN THOẠI|NƯỚC TINH KHIẾT|MINISO|TRANG SỨC|JEWELRY|PNJ|ĐỒNG HỒ|MAT KINH|WINE|WINEHOUSE|WINEHUB|RƯỢU|RƯỢU VANG|KHO VANG|VANG NHẬP|BOTTLE STORE|HOA TƯƠI|ĐỒ THỜ|BON SAI|AGARWOOD|TATTOO|PHỤ TÙNG|MÁY BĂM|CHĂM XE|ĐO ĐẠC|CYBERCORE|GAME|PLAYGROUND|WEDDING|WEDDINGBOOK|BRIDAL|DU THUYỀN|SALES MANAGER|INSTITUTE|THƯ VIỆN|E&C|SÂN BÓNG|PICKLEBALL|TENNIS|GOLF';
const BAN_LE = '(?!SMART)\\p{L}+MART|MART|MARTS|MARKET|MALL|BIG C|HOMEFARM|KLEVER FRUIT|FRUITS?|TRÁI CÂY|RAU CỦ|RAU CU|VINAMILK|THỰC PHẨM|NÔNG SẢN|FOODS'; // hàng thực phẩm Overture xếp chung với quán ăn
export function loaiCua(ten, cat = '') {
  const t = ten.toUpperCase();
  if (co(t, 'TÓC|BARBER|BARBERSHOP|HAIR|HAIRSALON') || /barber|hair_salon/.test(cat)) return co(t, 'SPA|NAILS?') ? null : 'toc';
  if (co(t, 'GYM|FITNESS') || /^gym$|fitness/.test(cat)) return co(t, 'YOGA|PILATES|KICK|BOXING') ? null : 'gym';
  if (co(t, CAM)) return null;
  if (co(t, 'CIRCLE K|WINMART\\+?|GS25|FAMILY ?MART|MINI ?STOP|7-ELEVEN|SIÊU THỊ|BÁCH HÓA|BÁCH HOÁ|TẠP HÓA|TẠP HOÁ|CO\\.?OP ?FOOD|ANNAM GOURMET') || /convenience|supermarket|grocery/.test(cat) || co(t, BAN_LE) && !co(t, 'QUÁN|NHÀ HÀNG|RESTAURANT|CAFE|COFFEE')) return 'tienloi';
  if (co(t, 'HOTEL|KHÁCH SẠN|NHÀ NGHỈ|MOTEL|HOMESTAY') || /hotel|motel|lodging|hostel|bed_and/.test(cat)) return 'khachsan';
  if (co(t, 'QUẦN ÁO|THỜI TRANG|FASHION|MENSWEAR|DENIM') || /clothing|apparel|fashion/.test(cat)) return co(t, 'NỮ|BABY|KIDS') || /women|child|baby|lingerie|shoe/.test(cat) ? null : 'quanao';
  if (co(t, 'COFFEE|CAFE|CAFÉ|CÀ PHÊ|TEA|TRÀ|TRÀ SỮA|MIXUE|KATINAT|JUICE|SINH TỐ|CHÈ|BAKERY|TIỆM BÁNH') || /cafe|coffee|tea_room|bubble_tea|bakery|dessert|ice_cream|juice|smoothie/.test(cat)) return 'cafe';
  if (/restaurant|eatery|food|pizza|noodle|burger|steak|buffet|diner|bistro|sandwich/.test(cat) || co(t, 'QUÁN|CƠM|BÚN|PHỞ|HỦ TIẾU|BÁNH MÌ|LẨU|NHÀ HÀNG|RESTAURANT|BISTRO|PIZZA|SUSHI|BBQ|KITCHEN|BẾP')) return 'quan';
  return null;
}
// trục được phủ tên thật trước, kèm trọng số chỗ
export const TRUC = [['Xuân Thủy', 60], ['Thảo Điền', 60], ['Quốc Hương', 45], ['Trần Não', 55], ['Lương Định Của', 55], ['Nguyễn Duy Trinh', 70], ['Nguyễn Thị Định', 70], ['Nguyễn Hoàng', 40], ['Song Hành', 45], ['Đỗ Quang', 20], ['Nguyễn Văn Hưởng', 30], ['Vũ Tông Phan', 24], ['Nguyễn Quý Đức', 16], ['Trương Văn Bang', 16], ['Lê Văn Thịnh', 30], ['Bình Trưng', 24], ['Đồng Văn Cống', 16], ['Nguyễn Cơ Thạch', 24], ['Lê Hiến Mai', 14], ['Nguyễn Ư Dĩ', 20], ['Trần Ngọc Diện', 16], ['Đỗ Xuân Hợp', 24], ['Nguyễn Tuyển', 16], ['Lê Hữu Kiều', 12], ['Trần Lựu', 16], ['Dương Văn An', 12], ['Bùi Tá Hán', 12], ['Thái Thuận', 12], ['Cao Đức Lân', 12], ['Đặng Hữu Phổ', 10], ['Tống Hữu Định', 14]];
