# Quận 2: thiết kế và định dạng dữ liệu

Bình Thạnh (gọi là lõi) vẫn dựng một lần lúc mở như trước. Quận 2 cũ, dải nối quận 1 và vành ngoài là phần thêm: chia khối, nạp dần quanh người chơi. Hệ toạ độ chung: mét, x về đông, z về nam, gốc 10.8025, 106.7165. Mặt đất phẳng y = 0, mặt nước y = -1,7: đo trên lưới độ cao DeltaDTM thì 90% đất quận 2 nằm trong 2,2 tới 4,5 m, dốc trung vị 0,07%, nên không dựng gò. Cảm giác địa hình đến từ sông, rạch, bờ, đầm dừa nước, dốc cầu, hầm.

## 1. Nguyên tắc
1. **Lõi giữ nguyên.** Quận 2 không sửa `game/data/*.json` của lõi. `?q2=0` trên địa chỉ chơi riêng bản Bình Thạnh, dùng để so hồi quy: `W.q2` = null thì hình, lời, bản đồ, luật chơi phải y như bản chỉ có Bình Thạnh. Thêm gì cho quận 2 thì để sau điều kiện `W.q2`.
2. **Khối 480 m** (3 x 3 ô 160 m, 640 x 640 ô raster 0,75 m): khối (i, j) phủ x từ 480i, z từ 480j.
3. **Ba tầng**: toàn vùng nạp lúc mở (đồ thị đường, đèn, tên, địa điểm); cảnh xa luôn có (nền, khối nhà, khối cây, mốc lớn); khối chi tiết quanh ống kính, dựng trong Web Worker.
4. **Dùng lại hàm dựng của lõi** (`buildGround`, `buildStreet`, `buildBuildings`...) trong worker. `W.kh` = null là lõi, `W.kh = { i, j, cua(x, z) }` là đang dựng khối: mọi hàm `get(x, z)` trả về thùng rác khi điểm không thuộc khối, nên mỗi mảnh hình thuộc đúng một khối theo vị trí. Đồ gắn cứng của Bình Thạnh chỉ chạy khi `W.kh === null`.
5. **Không tự thêm thứ ngoài đời không có.** Nhà chỉ ở nơi OSM, Overture hay lưới vệ tinh có nhà. Đất trống, đầm, công trường giữ đúng như vậy. Không suy từ quy hoạch thành hiện trạng.
6. **Chỉ số trong mảng của lõi không đổi.** Cạnh, nút, đèn, tên, nhà mới nối SAU; phần bị thay thì đánh dấu tắt (`tat`), không xoá. Vì vậy **`game/data/*.json` của lõi đổi thì phải dựng lại cả bộ quận 2**: số nút, cạnh, tên trong `toan.json` cộng dồn từ số lượng của lõi, dùng bộ cũ là đường nối sai chỗ. `toan.loi` ghi dấu của lõi lúc dựng; `data.js` so lại, lệch thì báo lỗi ở console và chỉ chạy phần lõi.
7. Không ghi vào repo: email, số điện thoại, đường dẫn máy, liên kết riêng, ảnh chụp.

## 2. Ranh giới
Tính ở `tools/q2/vung.mjs` (chạy trực tiếp để in bảng kiểm, import để dùng).
- `W.b` = hộp bao của lõi, KHÔNG phải hình lõi: 10,7 km² trong hộp là vùng quận 2. `W.the` = hình lõi thật (đa giác), `W.cu` = khung phường cũ. `W.wb` = khung cả thế giới, hợp của `toan.wb` và `W.b`, nay là [-3840, -10560, 11040, 7200] (lưu ván, bản đồ).
- `cuaLoi(x, z)`: ngoài hộp `W.b` thì là của lõi khi khối 480 m chứa điểm không có file. Trong hộp: ô 160 m có trong `tat.o` là của quận 2; ô trong `tat.lan` (vừa của lõi vừa của quận 2, nay 5 ô) thì xét theo `vung`; còn lại là của lõi. Chạy được trong worker. `kiem.mjs` so công thức này với ranh trên lưới 7 m.
- `trongMep(x, z)`: chỗ người chơi tới được = hình lõi, hoặc `vung`, hoặc phần trong hộp `W.b` mà `edge.js` lót nền (khối 480 m không thuộc vành cảnh xa). Tường vô hình, luật chặn mép, câu nhắc hết vùng chơi, ván lưu đều hỏi hàm này.
- Phần Thảo Điền, Thủ Thiêm nằm sẵn trong khung phường cũ (bờ đông sông Sài Gòn) do quận 2 dựng lại; ranh chạy theo ô 160 m giữa lòng sông, từ cửa Rạch Chiếc vòng quanh Thanh Đa, Bình Quới tới mép nam hộp lõi. Bờ Bình Quới, Thanh Đa theo lõi, bờ Thảo Điền theo quận 2. Chỉ tắt thứ nằm trọn ngoài phần lõi giữ lại; cạnh có dù một điểm trong lõi thì để nguyên tới nút cuối.
- Cầu Sài Gòn 1, 2 và cầu Thủ Thiêm: cạnh cũ giữ nguyên tới nút cụt, cạnh mới nối tiếp từ đúng nút đó. Bảy cạnh cũ được hạ dốc khoảng 330 m cuối xuống mặt đất bằng trường `cu`; không áp `cu` thì đầu cầu thành bậc 11 m. 12 nút nối là `NOI`. 12 cạnh cũ có đoạn nằm trên đất quận 2 là `CANH_LO`: vẫn thuộc lõi, quận 2 chỉ tô mặt đường và raster.
- Thủ Đức cũ (`data/td/`, có thì `CO_TD` = true): bốn phường nối phía bắc, khung thế giới thành [-3840, -10560, 11040, 7200]. Ranh giữa sông bắt đầu từ mép bắc hộp lõi. `DAI_DUONG` kéo vùng theo tim đường OSM ở chỗ ranh phường chạy giữa đường. `KHUON_THD` lấy trọn làng đại học, cả phần bên Dĩ An (ký túc xá khu B, Hồ Đá, Bách khoa).
- Dải nối quận 1: Nguyễn Hữu Cảnh, Tôn Đức Thắng, bến Bạch Đằng, miệng hầm Võ Văn Kiệt, một đoạn Bến Vân Đồn, để cầu Ba Son và hầm Thủ Thiêm thành vòng khép kín.
- Vùng chơi thò theo các cầu Rạch Chiếc, Nam Lý, Xây Dựng, Bà Cua, Phú Mỹ đủ để qua cầu rồi quay đầu. Chỗ đường xe cắt mép ngoài nằm trong `CUA_RA`.

## 3. Dữ liệu
**Dựng lại**: `node tools/q2/build.mjs` (5 tới 10 phút, không cần mạng) chạy `duong`, `nen`, `nha`, `xa`, `xuat`, `kiem`, dừng ngay khi một bước hỏng. `--tu=nha` chạy từ một bước, `--chi=xuat,kiem` chỉ chạy các bước đó, `--ra=<thư mục>` ghi bộ dữ liệu ra chỗ khác để thử. Kết quả giữa chừng nằm ở `tools/.tam/q2/`; `Q2_TAM=<thư mục>` đổi chỗ này cho `duong`, `kiem-duong`, `nen` khi thử. Cùng đầu vào thì ra giống từng byte, cuối lần chạy in dấu md5 của cả bộ. Không sửa tay file trong `game/data/q2/`.
- Máy ít RAM: đặt `Q2_LUONG=3` để `nen.mjs` mở ít luồng phụ hơn (mặc định tới 12), kết quả không đổi.

| Đổi gì | Chạy lại từ |
|---|---|
| `game/data/*.json` của lõi, `sua-duong.json`, `moc-cau.json` | cả chuỗi |
| `sua-nen.json`, `moc-*.json` khác | `--tu=nen` |
| `sua-nha.json` | `--tu=nha` |
| bảng ga trong `game/js/q2/moc/ga.js` | `--chi=xuat,kiem` |

**Dữ liệu thô** `data/q2/` (38 MB) là bản cắt gọn, đã gỡ thẻ liên hệ; mọi bước đọc qua `docTho(tên)` trong `tho.mjs`, định dạng ghi ở đầu file đó. Thư mục này không nằm trong nhánh chính. Lấy lại bằng một trong hai cách:
- Có nhánh `du-lieu-tho-q2`: `git fetch origin du-lieu-tho-q2` rồi `git restore --source=FETCH_HEAD --worktree -- data/q2`.
- Tải mới từ nguồn (số liệu sẽ mới hơn, không giống từng byte), theo đúng thứ tự:
  1. `npm i --prefix data/new/q2/goi @duckdb/node-api geotiff proj4`
  2. `node tools/q2/tai-osm.mjs q2 q1 vanh`, `node tools/q2/tai-overture.mjs q2 rong diadiem ranh`, `node tools/q2/tai-cao.mjs luoi do`
  3. `node tools/q2/tho.mjs`: lần đầu dừng vì thiếu `cao-that.json`, nhưng đã ghi phần ranh và OSM mà bước sau cần
  4. `node tools/q2/tai-thap.mjs`, rồi `node tools/q2/tho.mjs` lần nữa

  Các bước `tai-*` ghi vào `data/new/q2/` (không đưa vào git), `tho.mjs` gói từ đó sang `data/q2/`.

Vòng và tuyến nén như của lõi: số nguyên cm, cặp đầu tuyệt đối, sau là hiệu, vòng hở (`ring()` trong tools/build.mjs, `un()` trong game/js/data.js).

### 3.1 `toan.json` (toàn vùng)
```
{ v:1, loi:[nút, cạnh, tên, nhà, biển, mã nối],  // dấu của lõi lúc dựng (dauLoi trong xuat.mjs)
  wb:[x0,z0,x1,z1] (m), k:480,
  vung:[[vòng ngoài, lỗ...], ...],            // vùng chơi (gồm mặt sông), đã trừ lõi
  tat:{ o:[[i,j]...], lan:[[i,j]...], e, b, tr, sig, bar, fb, poi, bus, cross, isl, pit },   // ô 160 m quận 2 dựng trọn, ô lẫn hai bên, chỉ số trong các bảng của lõi phải tắt
  khoi:[[i,j]...],                              // các khối có file
  names, node:[x,z,...], roads, sig, cross, bus, poi, sn, fb, tr, isl, pit,   // cùng định dạng meta.json, roads.json, chỉ phần mới
  kd:[...], kn:[...],                           // kiểu đường, kiểu nhà
  khu:[{ ten, kieu, p:vòng }],                  // tên khu hiện trên màn hình; lấy vòng đầu tiên chứa điểm
  nuoc:[[x, z, r (m), '#màu']...],              // màu nước theo vùng (hàm mẫu mauNuoc trong khu.mjs)
  ga:[{ id, ten, x, z, ux, uz, ke:'canh'|'giua' }],
  cu:[[cạnh của lõi, [h cm từng đỉnh]], ...],   // cao độ thay ở đầu cầu Sài Gòn, Thủ Thiêm; áp TRƯỚC khi dựng lõi
  cua:[[loại, sn, x, z, nx, nz, rộng]...] }     // cửa vào nhà
```
- Chỉ số nút, tên, cạnh là chỉ số TOÀN CỤC: nhỏ hơn số lượng của lõi thì trỏ về mảng của lõi.
- `roads` như `roads.json`, thêm `q` chỉ số vào `kd`, `y` số tầng. `t`: 1 cầu nhỏ, 2 cầu thường, 3 cầu lớn, 4 dốc hầm hở, 5 hầm kín. `h` là cao độ thật, từ -20 tới 49 m. `d`:1 = đoạn nối dài cho đủ dốc (đắp đất có tường chắn, không trụ). `u`:1 = đường quay đầu tự thêm ở mép vùng hoặc đầu cụt.
- `tr`: máng hầm hở của đường cộng hố hai miệng hầm mà `nen.mjs` khoét (`ho`).
- `kd[]`: `{ tim:'' | 'vd' vàng đứt | 'vl' vàng liền | 'v2' hai vạch vàng, giua:'' | 'co' dải cỏ | 'bt' rào bê tông | 'btsd' rào sọc đỏ trắng | 'sat' rào sắt, xm:0|1 làn xe máy tách riêng, den:'' | 'don' | 'doi' | 'xanh1' | 'xanh2', day:0|1|2 dây điện nổi, cay:null, via:'xam'|'hong'|'gach' }`. `giua` là dải bên TRÁI chiều chạy của cạnh một chiều. Hàng cây phố đã tính thành cây cụ thể trong khối nên `cay` ghi null. Quận 2 đọc `kd`, không dùng luật theo tên đường trong facts.js.
- `kn[]`: `{ c:'#màu tường', k:mẫu mặt đứng, m:kiểu mái, mc:'#màu mái', kinh:'#màu kính', de:cao đế m, chop:kiểu đỉnh }`, thiếu trường nào thì chọn theo hash.
- `poi`: bỏ điểm nhạy cảm (công an, lãnh sự, massage, phòng khám...) theo `NHAY` trong `xuat.mjs`.
- `sn`: tên bảng hiệu. Mọi tên quán ở quận 2 phải nằm ở đây, kể cả tên trùng với lõi, vì khối dùng tấm biển riêng. Chữ nguồn gõ sai (tên đường, biển, địa điểm) sửa ở `suaDuong`, `suaDiem`, `BIEN` trong `xuat.mjs`, không đổi số thứ tự.
- `cua`: loại `quan | cafe | tienloi | khachsan | quanao | toc | gym`, điểm đứng trước cửa, hướng ra ngoài, bề rộng mặt tiền (m).

### 3.2 `k/<i>_<j>.json` (một khối)
```
{ i, j,
  t:[{ i, j, r, s, m, g, a, l, w, u, c }],   // ô 160 m như ground.json; u bụi rậm, đầm lầy; c đất công trường
  s:"base64",                                   // raster RLE 704 x 704 (lề 32 ô mỗi phía), cặp byte [mã, độ dài 1..255]
  b:[ [kiểu, cao dm, seed, vòng, [[cạnh, hạng đường, lùi dm]...], tên|0, sn*2+fd|-1, kn|-1] ... ],
  tr:[ [x, z, tán dm, loại, 1?] ... ],        // cây lẻ (cm); phần tử thứ năm = 1: cây hàng phố, có hốc cây
  veg:[ [loại, cây/100 m2, vòng] ... ],        // mảng cây
  bar:[ [kiểu, cao cm, tuyến] ... ],           // rào, tường
  bo:[ [kiểu, tuyến] ... ],                    // bờ: 0 đất dốc, 1 kè có lan can, 2 kè trơn, 3 dừa nước
  vt:[ [loại, x cm, z cm, góc độ, cỡ %, màu] ... ] }  // 0 container 40 feet, 1 container 20 feet
```
- `l + u + c + w +` máng, hố hầm = trọn phần ô thuộc vùng chơi. `l` nằm DƯỚI đường, vỉa hè, dải, cỏ, bãi nhựa; `r, s, m, g, a, u, c, w` không chồng nhau. Nước cắt dưới đường mặt đất, không cắt dưới cầu.
- Mã raster: 0 đất, 1 đường, 2 vỉa hè, 3 dải phân cách, 4 cỏ, 5 nước, 6 nhà, 7 sân trước, 9 ngoài vùng, 10 hầm hở, 11 bụi rậm, đầm (đi được, chậm), 12 công trường. `surf()` trả 8 khi khối chưa nạp. Raster tô một lần cho cả thế giới rồi cắt, nên lề hai khối kề luôn khớp. Nhà mốc không có trong raster, mốc tự khai tường.
- Vật liệu mặt đất (`k` trong ground.js, chỉ quận 2): 9 bụi rậm, đầm; 10 đất công trường; 11 bê tông dốc hầm; 12 bãi nhựa `a`; 13 mặt cầu bê tông mới đổ. Nhựa nằm ngoài vệt làn xe vẫn ra màu lòng đường nhờ `bigRoadsKhoi` tô theo đa giác `r`.
- Kiểu nhà trong khối: 0 tới 9 như lõi; từ 10 trở lên khác nghĩa với lõi (ở lõi 10 là nhà do `vinhomes.js` vẽ, 11 là khối của `mocdl.js`): 10 biệt thự, 11 nhà phố liền kề đồng bộ, 12 tháp có đế (đế và thân là hai bản ghi), 13 nhà xưởng, kho lớn, 14 khung bê tông đang xây.
- Loại cây: 0 tán tròn, 1 thân thẳng cao, 2 tán rộng, 3 cau, cọ, 4 dừa, 5 dừa nước, 6 bụi, 7 cỏ lau, 8 cây vườn, 9 hoa, dây leo.
- Thứ ghi trong file khối thuộc hẳn khối đó, mã không lọc lại theo vị trí. Thứ ghi trong `toan.json` thì chia theo vị trí. Ô lõi bị `W.b` cắt ngang: khối chỉ xuất phần ngoài khung.
- Chân dốc cầu: `duong.mjs` trải nhựa dưới gầm dốc tới chỗ mặt dốc cao 1,3 m (`NHUA`), để tường dải phân cách cao 0,9 m không chắn ngang lòng dốc.

### 3.3 `xa.json` + `xa.bin` (cảnh xa)
- `xa.json`: `{ v:1, dem:50, mau, nuoc, khoi:[{ i, j, n:0|1, o, c, cay?, lk?, l, w, g, u, c2, a }], duong:[[rộng dm, cờ, tuyến, cao?]...], ngoai:{ l, w } }`. Đa giác tính bằng dm. `n:0` là phần trong vùng (ẩn khi khối chi tiết hiện), `n:1` là vành ngoài khoảng 1,5 km (luôn hiện). `o, c`: hộp nhà từ thứ `o`, `c` cái. `duong` chỉ gồm đường ngoài vùng chơi: cờ bit 0 có đèn, bit 1 là cầu.
- `xa.bin`: N hộp nhà x 14 byte xếp theo cột byte (byte 0 của N hộp, rồi byte 1...), little-endian: u16 cx, cz cm (từ góc khối lùi 50 m), u16 dài, rộng cm, u8 góc (x π/256), u16 cao dm, u8 chân m, u8 màu tường, u8 màu mái | kiểu mái << 5. Tiếp theo là lưới cây mỗi khối 24 x 24 ô 20 m, 2 byte một ô.
- Tháp quận 1 nhìn từ Thủ Thiêm là bản xa của các mốc `moc/q1-*.js`, không nằm trong `xa.bin`.
- Lưới chiều cao 2023 bão hoà ở khoảng 95 m: toà có trong `cao-that.json` (`tai-thap.mjs`, có nguồn từng toà) thì lấy `h` ở đó trước mọi nguồn khác.

### 3.4 `moc.json`
`[{ id, x, z, r, xoa }]` gộp từ `tools/q2/moc-*.json`, chỉ để tra cứu và kiểm; game không đọc.

## 4. Mã trong game (`game/js/q2/`)
- `khoi.js` quản lý khối. `ctx.khoi`: `cho(x, z, r = 250, hien)` trả Promise khi mọi khối trong bán kính đã có va chạm và raster (`hien`: đã vẽ xong, kể cả mốc); `sanSang(x, z)`; `ghim(x, z, r)`, `boGhim()`; `khiNap(fn)`, `khiGo(fn)`; `daHien(i, j)`. Người chơi xa hơn tầm nạp thì đứng chờ, không rơi.
- `tho.js` worker; `vat.js` raster, đèn, cây hàng, bờ, container, ảnh đèn đêm; `nha2.js` kiểu nhà 10 tới 14; `mat-dung-*.js` hoạ tiết mặt đứng; `cay.js` cây cỏ; `xa.js` cảnh xa; `ham.js` lòng hầm sông Sài Gòn; `ve-ban-do.js`, `ban-do-lon.js` bản đồ.
- **File chạy trong worker phải `import` từ `'../three.js'`**, không dùng `'three'`: worker không có import map.
- **Mốc** `moc/*.js` (danh sách gói ở `moc/index.js`): mảng `{ id, x, z, r, xa(K), gan(K) }`. `K = { THREE, GB, obox, fillPoly, lin, hash, W, U, elevAt, surf, mat }`. `xa` trả vật nhẹ luôn có trong cảnh. `gan` trả `{ o, rails:[[x0,z0,x1,z1,y0,y1]...], cot:[[x,z,r,yTren]...], den:[[x,z,bán kính,[r,g,b],cao chân]...] }`, có thể là hàm sinh: đặt `yield* nghi()` (`moc/nghi.js`) giữa các phần nặng, bước nào quá 2,2 ms thì nhường sang khung sau; ai gọi thẳng `gan` phải chạy `next()` tới hết. Vật liệu khai báo ở đầu module, không tạo trong lúc chơi. Bản gần hiện khi ống kính vào trong `max(r, 300) + 260` m, cất khi xa thêm 200 m, gỡ hẳn khi xa thêm 450 m; hỏi `m.on?.hien` để biết bản gần đang hiện.
- Biển hiệu: ảnh biển có 516 ô tên, cấp theo khối đang nạp, khối gỡ thì trả ô; hết ô thì tạm dùng bảng chung (đếm ở `khoi.dl.hetBien`).
- `thap-bang.js`: trường `don` của từng tháp là khoảng cột mái đón cách tường (m, mặc định 3,4); đường sát tháp đổi thì soi lại.
- Metro: cầu cạn từ x > 1345 do `moc/ga.js` vẽ (`METRO_TU`), lõi vẽ tới đúng mặt cắt đó; đổi số này phải đổi `buildMetro` trong ground.js. Tàu, lịch chạy, toa dùng chung `tau.js`; ba ga quận 2 ghi vào `STA` bằng `dangKyGa(STA, W)`, gọi trước `new Traffic`. `STA[id].ben` là bên mở cửa tàu (1 = trái, ga An Phú có ke giữa), `veCua` là hàm ga tự vẽ cửa chắn, `W.q2.hetRay` là chỗ tàu chạy tới rồi dừng.
- Metro ngầm (Bến Thành, Nhà hát Thành phố, Ba Son): số liệu thuần ở `moc/tuyen-ngam.js` (bảng tim ray `BANG`, trắc dọc `P1`, `P2`, `yRay(c, k)`, ba ga `GA_NGAM` với sàn, thang, cổng, lối, vật chặn); hình ở `moc/ga-ngam.js` (khung ga, cửa chắn ke, lòng hầm, dốc Ba Son), nội thất từng ga ở `ga-ngam-bt.js`, `ga-ngam-nh.js`, `ga-ngam-bs.js`, quy ước ghi đầu `ga-ngam.js`. Chỗ khoét đất ở miệng thang: `moc-q1-metro.json` (khoá `khoet`), đổi vị trí lối trong `tuyen-ngam.js` thì sửa tay tệp này cho khớp (vòng `khoet`, `xoa`, `khongCay` tính từ `e.ho`, `e.hw` của từng lối trong `GA_NGAM`) rồi chạy `--tu=nen`.
- Ruột ga Bến Thành (`moc/ga-ngam-bt.js`): sàn, trần, vách, cột chung một vật liệu `MBT`, hoạ tiết và hàng đèn âm vẽ trong shader theo toạ độ (s, t) của ga (`khu()` chia vùng trần, `cho()` chỗ đặt đèn, sàn soi lại đúng các đèn đó), nên đổi vùng trần thì sửa `khu()`, không thêm hình. Bảng giờ tàu và kim đồng hồ chạy qua `G.nhip`. Vị trí ô thông tầng, cột ke, quầy, máy bán vé, tranh gốm, cột bốn mùa hoa, chữ trên hộp đèn là ước lượng. `loi()` dựng nhà che lối 1, mái vòm xanh (ảnh 4/9/2026), nhà thông gió; lối 2, 3, 6 và mái giếng trời ở `q1-benthanh.js`; vòm sen nhìn từ dưới nằm sát dưới lớp mái đó, đổi cao mái thì đổi `Y` trong `gieng()`.
  - `buildMetro` bỏ đoạn cầu phẳng cũ phía z > 1438 (c = 2712), dốc 35 phần nghìn và miệng hầm do mốc `metro-doc` vẽ; đất dưới máng khoét bằng `khoetLuoi` trong `ground.js` (`HO_MANG`), nhà "mái che" của lõi bị tắt trong `moTho`.
  - Ruột ga Nhà hát (`ga-ngam-nh.js`) và Ba Son (`ga-ngam-bs.js`) dựng bằng đồ chung ở `moc/ga-ngam-do.js`: vật liệu `GAM` tự tính sáng (gạch, đá, nhôm sọc, trần tấm; sàn soi lại đèn trần theo vùng `VUNG`, nên đổi chỗ khe đèn thì sửa cả công thức trong đó), lớp `Xay` xây theo khung ga (s, t), biển `bienGa`, `bienKe`, `bienTuyen` (trùng nội dung thì dùng chung một ảnh), nhà che phố `nhaChe2`. Tên bảng chữ của hai ga mang đầu `mnh-`, `mbs-`, `mga-`; đặt tên thì soát trùng với gói khác, trùng là đè nhau không báo.
  - Miệng thang và vật xung quanh, đều ở `tuyen-ngam.js`: `chanLoi` bỏ đoạn tường của mốc khác cắt ngang lòng thang (`player.js` gọi), `chanXe` thanh chỉ chặn xe ở miệng 12 lối, `khoetVien(R)` cắt mặt lát của mốc cho chừa miệng thang (mốc nào lát đá ngang qua lối ga phải gọi), `trongNhaChe` để `khoi.js` bỏ xe máy, ghế tự sinh rơi vào lòng thang, `duoiMai` chỗ không có mưa. Khung kính lối 2, 3, 6 Bến Thành là `nhaKinh` trong `ga-ngam-do.js`.
  - Máy quay trong ga đi qua `luiMay` (tránh cột, quầy, bảng, thành thang, cửa chắn). Hàm hỏi mặt nền (`ground`) không được đổi trạng thái trong ga: xe tuần tra cũng hỏi hàm này.
  - Thềm hai bậc trước nhà che đi được nhờ các dải ngang trong `e.them` (`sanDi`), để dải dọc thì hai đầu loang ra vỉa hè. Lối 4 Nhà hát là giếng thang hở trước Union Square; lối 4, 5 Ba Son chưa rõ mở nên chỉ có cột biển trên phố và cửa kính khép dưới sảnh. Bậc chân, quầy vé chặn đường đi khai bằng `khoiCan` trong `tuyen-ngam.js`.
  - `tau.js`: `r.C` lý trình, `r.H` cao độ từng điểm; `phu(k, n)` chuyến n đỗ ke nào ở Bến Thành, `noi(n)` chuyến về đổi đầu thành chuyến đi nào. `d.p` là số hiệu ke (0: ke 2, 1: ke 1), `STA[id].veCua(c0, c1)` theo số hiệu ke.
  - Người chơi đi bộ thật xuống ga: `dilai.js` (`nhipNgam`, `P.inn = innNg` khi y < -1,2), sàn `sanNgam`, vách `vachNgam`, ống kính `trongNgam`; vé ở `this.ve`.
  - Ánh sáng: `doHam` dùng chung với hầm xe, mỗi đoạn thêm `uHamT` (cao, sáng, sát miệng); dưới đất `uWet` = 0 và `uNight` = 1 qua hai macro cuối FPQ. Ở sâu thì `ham.js` cho ống kính chỉ vẽ lớp 1, nên vật thêm dưới đất phải `layers.enable(1)`.
- Cầu, hầm có mốc tự dựng thì khai ở cuối `moc/cau.js`: `KHONG_TRU` (lõi không cắm trụ), `KHONG_DEN` (khối không đặt cột đèn), `HAM` (dốc hầm sông).
- Cột đèn (`denDuong` trong vat.js) đứng ở dải phân cách hoặc vỉa hè theo `kd.den`; chỗ dải ngăn đã phá thì dời ra vỉa hè ngoài cùng bên phải.
- Đèn đêm có hai ảnh: `uLamp` cuộn theo người chơi là của lõi, `uLampQ` lặp mỗi 1920 m là của khối. Muốn thêm đèn ở quận 2 thì trả `den` từ mốc, đừng ghi thẳng vào `uLampQ`.
- `suongXa()` trong sky.js thay đoạn sương của three trước khi biên dịch. Vật liệu tự viết sương riêng phải bỏ qua khi `THREE.ShaderChunk.fog_fragment.includes('sqrt(')`.
- Biên vùng chơi là tường vô hình `bienVung()` trong xa.js.
- Không nạp được `toan.json` hoặc không mở được worker thì game vẫn chạy với phần lõi. Ván lưu ở quận 2 lúc đó về điểm mặc định.
- Khối treo quá 30 giây hoặc lỗi mạng thì 20 giây sau thử lại; người đứng ở khối chưa có đất chỉ đi chậm (`choDat` trong khung.js).
- Lưới đẩy lên GPU xong là nhả mảng ở CPU, nên mất ngữ cảnh WebGL thì three không dựng lại được: `main.js` lưu ván rồi tải lại trang. Mất lần nữa trong 60 giây, hoặc trình duyệt không trả lại ngữ cảnh, thì hiện nút cho người chơi bấm.
- Có quận 2 thì bản đồ nhỏ và lớn dùng chung nền `BanDo` (`ve-ban-do.js`: vẽ dần theo ô 480 px, năm mức nét; `new MiniMap()` trả về lớp này), còn cách vẽ tên, dấu của bản đồ lớn lấy từ `BAN_DO_LON` (`ban-do-lon.js`), gán đè lên hàm cùng tên của `BigMap`. Không có quận 2 thì hai bản đồ chạy mã gốc trong game.js, bigmap.js. Đổi định dạng `xa` thì sửa cả `veO`, `nhaXa`, `duongVanh`. Mã `q2-...` của địa danh trong bigmap.js nằm trong ván lưu, đừng đổi.

## 5. Ngưỡng
- Bán kính khối chi tiết: high 620 m, med 520 m, low 380 m; gỡ khi xa hơn thêm 160 m; nạp trước theo hướng chạy.
- Mục tiêu (RTX 5060 Ti, 1440 x 900): high từ 90 khung/giây ở khu dày nhất, không khung nào quá 50 ms khi chạy 100 km/h qua ranh khối; dựng một khối trong worker tới 300 ms, luồng chính nhận khối tới 5 ms mỗi khung.
- Tải thêm lúc mở tới 4,4 MB gzip (chưa có Thủ Đức: 2,5), mỗi khối tới 150 KB gzip (`kiem.mjs` kiểm). Heap không tăng mãi khi chạy vòng quanh.

## 6. Sửa tay
Toạ độ mét trong game. Cách ghi từng khoá nằm ở đầu file `.mjs` đọc nó.

| File | Sửa gì |
|---|---|
| `sua-duong.json` | bỏ, cắt, uốn đường; bề rộng, số làn; luật cao độ cầu, hầm; cầu bộ hành; đường đang thi công (`duong.mjs`) |
| `sua-nen.json` | cỏ, bụi, bãi nhựa, công trường, ao, rào, loại bờ, chỗ không trồng cây (`nen.mjs`) |
| `sua-nha.json` | bỏ, thêm, sửa nhà, khung dở dang, bồn, mái che (`nha.mjs`) |
| `cong-trinh.json` | tháp và công trình có nguồn: tầng, chiều cao, màu, trạng thái |
| `moc-*.json` | `xoa`: nhà, cây, rào trong vòng nhường chỗ cho mốc dựng tay. Khoá phụ: `hamHo` khoét nền, `khongCay`, `nen` mặt đi được trên nước, `bo` ép loại bờ, `cao` cao độ cầu, `duong`, `boDuong`, `cau` bỏ đường hoặc giữ cạnh mà không vẽ |

Khoá cho công trường, đường đóng:
- `sua-duong.json` `dong`: [mã OSM] đường có thật đang cấm xe. Giữ hình, `v` = 0, `lt` = 0, khúc chỉ dẫn tới đó cũng đóng.
- `sua-nen.json`: `boDai` vòng bỏ dải phân cách; `chan` rào bê tông ngang đường đóng (`p` tuyến, `cao` m); `boRao` [mã OSM] bỏ rào; `khongCay` có `rong` thì `p` là tuyến, không có thì là vòng; loại nền `r` trong `sau` là nhựa nhập vào lòng đường.
- `sua-nha.json` `cat`: [vòng] cắt phần nhà lấn vào (giải toả một phần).

Sửa đường xong chạy `node tools/q2/kiem-duong.mjs` (liên thông, giao cắt, dốc, chỗ bị bịt). `kiem.mjs` ở cuối chuỗi kiểm file game sẽ nạp.

**Cố ý không dựng** (chưa có tới 12/2026): tháp Empire 88, tháp 99 tầng, nhà hát opera, Palace Residence, tháp Khát Vọng, sân Rạch Chiếc mới, cầu Cát Lái, Phú Mỹ 2, Thủ Thiêm 3 và 4. Cầu Phú Hữu có thật nhưng nằm ngoài vùng chơi.

**Là suy ra, chưa có số công bố**: hình dốc và cao độ giữa nhịp của phần lớn cầu; bề rộng từng làn trong hầm; cao độ cầu Phú Mỹ ở tháp; số sàn các toà đang xây (Narra, Opusk, Midtown); chiều cao toà ghi `nguonH` là W*, T, Q, E trong `cong-trinh.json`; mặt đứng phía không có ảnh của các mốc; chiều cao cẩu, container, bồn dầu ở Cát Lái; cột đèn cầu Thủ Thiêm (theo ảnh 2008 tới 2010); hướng, màu nước, kiểu bờ ở chỗ không ghi trong `bo`.
- Quận 1, `sua-nen.json` mục `sau`: `s` lát ngang vỉa hè (.16, thay cả dải phân cách nằm trong vòng; đường đi bộ dạng vùng trong OSM cũng thành `s`), `r` nhựa thêm vào khoảng trống, `rr` nhựa phẳng bỏ luôn vỉa hè, đảo, dải phân cách. `boOsm`, `boRao` bỏ hồ, vườn, rào mà mốc tự dựng lại.
- `moc-*.json`: `khoet` là vòng khoét nền (miệng cầu thang ga, hồ sâu). `sua-duong.json`: `vach` thêm, `boVach` bỏ vạch qua đường; `boFb` bỏ cả cầu bộ hành lẫn bậc thang.
- `KHONG_TRU` trong `moc/cau.js`: phần tử thứ năm bằng 1 thì `ground.js` bỏ luôn gờ và lan can mép cầu ở đoạn đó.
- Mặt đường tính theo ô 3.840 m (`matO` trong `duong.mjs`), mối cắt trùng ranh khối. Gộp cả vùng một lần thì lâu gấp nhiều lần. Gộp, trừ các hình khít cạnh nhau (lòng đường với dải phân cách) phải đi qua `gopChac`, `truChac`: thư viện Clipper có lúc quấn sai, vỉa hè cả vùng biến mất mà không báo lỗi; hai hàm này soát diện tích sau mỗi phép.
- `toan.keo`: số mét kéo dài hai ray metro quá ga Suối Tiên; `data.js` nối vào `W.metro`, lý trình trong `ga.js` tính âm cho đoạn này.
- `duong.mjs` nhớ kết quả mặt đường ở `tools/.tam/q2/mat-duong.json`: hình đường, dữ liệu nhà và mã không đổi thì dùng lại, đỡ hơn một phút.
- `khu.mjs` kiểu khu `Q` (trung tâm quận 1): khoảng trống giữa nhà là sân lát, không phải cỏ.
- Chụp ảnh thử: phải dời người chơi tới nơi (`P.x`, `P.z`) rồi chờ khoảng 250 khung thì bản gần mới hiện; chỉ dời máy quay thì thấy bản xa.

## 7. Phần chơi
- **Chỉ thêm cuối, không chen**: `PLACES` (Bình Thạnh) và `PLACES2` (quận 2, nối sau), `MISSIONS`, `RACES` (cuộc số 3 là cuộc đặc biệt, năm cuộc đầu mở quà). Điểm và nhiệm vụ quận 2 chỉ thêm khi có `W.q2`. Mã điểm xe ôm nằm trong ván lưu: nơi của Bình Thạnh là `om` + số thứ tự, nơi của quận 2 là `q2-` + số thứ tự đếm riêng trong phần quận 2 (bigmap.js chia bằng `cuaLoi`), nên thêm nơi ở Bình Thạnh không làm lệch mã quận 2.
- **Lời và luật theo CLAUDE.md**: đội tuần tra hư cấu thay cho công an, đua thu phí dự thi (`phi`), không ghi tên cơ quan. Chỗ được thả ra (`DON2` trong gta.js) là điểm ven đường, cách mọi trụ sở có thật từ 500 m; chỗ ra viện (`VIEN2`) nằm trước bệnh viện nhưng không nêu tên.
- **Dịch chuyển tức thời** phải nằm trong `hud.cut`: `khung.js` giữ màn đen tới khi khối quanh người nạp xong (tối đa 7 giây) rồi đặt lại chân. Chỗ không qua màn đen thì gọi `ctx.choKhoi()` sau khi đặt `P.x, P.z`.
- **Đồ thị đường**: `e.lt` bit 1 xe máy, bit 2 ô tô, nghĩa là cạnh nằm trong mạng liền lớn nhất; chỉ có khi có `W.q2`. Xe tự lái không mọc trên đường có `lt` 0. `route()` trả `part` khi đích ở mảnh rời, tuyến chỉ tới chỗ gần nhất.
- **Mốc cuộc đua** đặt giữa đoạn đường cấp 2 trở lên, đừng đặt ở nút.
- **Lưu trong hầm**: `y` dưới -2 là đang ở trong hầm sông.
