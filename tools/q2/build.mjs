// Dựng toàn bộ dữ liệu quận 2 từ data/q2/ (dữ liệu thô rút gọn, cách lấy: THIET-KE.md mục 3) ra game/data/q2/. 5 tới 10 phút.
//
//   node tools/q2/build.mjs                 chạy cả chuỗi
//   node tools/q2/build.mjs --tu=nha        chạy từ một bước trở đi (dùng lại kết quả các bước trước trong tools/.tam/q2/)
//   node tools/q2/build.mjs --chi=xuat,kiem chỉ chạy các bước này
//   node tools/q2/build.mjs --ra=<thư mục>  ghi bộ dữ liệu ra chỗ khác, không đụng game/data/q2
//
// Chạy lại lúc nào cũng ra đúng từng byte như cũ: không bước nào dùng giờ, số ngẫu nhiên thật hay mạng.
// Tải lại dữ liệu nguồn là việc riêng: tai-osm, tai-overture, tai-cao, tai-thap (ghi data/new/q2/) rồi tho.mjs (gói vào data/q2/).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DAY = path.dirname(fileURLToPath(import.meta.url)), GOC = path.resolve(DAY, '../..');
const BUOC = [
  ['duong', ['duong.mjs'], 'mạng đường, cầu, hầm, đèn'],
  ['nen', ['nen.mjs'], 'đất, nước, cây, rào'],
  ['nha', ['nha.mjs'], 'nhà, tên biển, cửa'],
  ['xa', ['xa.mjs', '+ra'], 'xa.json, xa.bin'],
  ['xuat', ['xuat.mjs', '+ra'], 'toan.json, moc.json, k/*.json'],
  ['kiem', ['kiem.mjs', '+ra'], 'kiểm'],
];
const co = t => process.argv.find(a => a.startsWith(`--${t}=`))?.slice(t.length + 3), ten = BUOC.map(b => b[0]);
const tu = co('tu'), chi = co('chi')?.split(','); for (const t of [tu, ...(chi || [])]) if (t && !ten.includes(t)) { console.error('không có bước', t + '. Các bước:', ten.join(', ')); process.exit(1); }
const RA = path.resolve(co('ra') || path.join(GOC, 'game/data/q2'));
const chay = BUOC.filter(b => chi ? chi.includes(b[0]) : ten.indexOf(b[0]) >= (tu ? ten.indexOf(tu) : 0));

fs.mkdirSync(path.join(GOC, 'tools/.tam/q2'), { recursive: true }); const T = Date.now(), giay = t => ((Date.now() - t) / 1000).toFixed(0) + ' s';
for (const [t, lenh, y] of chay) {
  const t0 = Date.now(); console.log(`\n=== ${t}: ${y}`);
  const r = spawnSync(process.execPath, ['--max-old-space-size=8192', path.join(DAY, lenh[0]), ...lenh.slice(1).map(a => a === '+ra' ? '--ra=' + RA : a)], { cwd: GOC, stdio: 'inherit' });
  if (r.status !== 0) { console.error(`\nbước ${t} hỏng (mã ${r.status ?? r.signal})`); process.exit(1); }
  console.log(`=== ${t} xong, ${giay(t0)}`);
}
// dấu của cả bộ dữ liệu, để so hai lần chạy
const F = fs.readdirSync(RA, { recursive: true }).map(f => String(f).replace(/\\/g, '/')).filter(f => fs.statSync(path.join(RA, f)).isFile()).sort(), h = crypto.createHash('md5');
for (const f of F) h.update(f + '\0').update(fs.readFileSync(path.join(RA, f)));
console.log(`\nxong ${giay(T)}: ${F.length} file, dấu md5 ${h.digest('hex')}`);
