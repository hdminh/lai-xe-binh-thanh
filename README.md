# Lái xe Bình Thạnh, Quận 1 và Thủ Đức

Game thế giới mở chạy trên trình duyệt, dựng trung tâm quận 1, quận Bình Thạnh cũ, quận 2 cũ và quận Thủ Đức cũ kèm trọn làng đại học (TP.HCM) từ bản đồ thật, theo hiện trạng tháng 12/2026.

Chơi: https://hdminh.github.io/lai-xe-binh-thanh/

**Dành cho người từ 18 tuổi.** Có đánh nhau, súng và lấy xe, không máu me. Nhân vật, đội tuần tra, nhiệm vụ, việc làm, thực đơn và giá tiền trong game đều hư cấu, không liên quan tới người, cơ quan hay cơ sở có thật. Dự án cá nhân, miễn phí, không quảng cáo.

Tên và nhãn hiệu trên bảng hiệu thuộc về chủ sở hữu, dự án không liên kết với ai. Muốn gỡ tên cơ sở của bạn thì mở một Issue.

## Điều khiển

| Phím | Việc |
|---|---|
| W A S D hoặc mũi tên | lái xe, đi bộ |
| F | lên xe, xuống xe, lấy xe trên đường |
| Space | thắng gấp, nhảy khi đi bộ |
| E | nhận nhiệm vụ, cuốc xe, vào cửa |
| Chuột trái / chuột phải | đánh, bắn / đỡ đòn, ngắm |
| Q | đổi vũ khí |
| P / M | điện thoại / bản đồ |
| C / R | đổi góc nhìn / đưa xe về đường |
| H, Z, X, L | còi, xi nhan trái, phải, đèn |
| V | bật tắt bảng phím ở góc màn hình |

Điện thoại có nút cảm ứng trên màn hình. Danh sách đủ nằm ở mục Điều khiển trong game.

Mục **Bay flycam** ở màn đầu là chế độ riêng, không nhiệm vụ, không truy nã, không đụng tới ván đang chơi:

| Phím | Việc |
|---|---|
| W A S D | bay tới, lui, sang bên |
| Space / Shift | lên cao / hạ thấp |
| Chuột hoặc phím mũi tên | xoay, ngẩng, cúi |
| Con lăn, hoặc + / - | phóng to, thu nhỏ |
| Chuột trái, P hoặc Enter | chụp ảnh, lưu về máy |
| 1 2 3 | quay chậm, thường, nhanh |
| C / M / H | nhìn thẳng xuống / bản đồ / ẩn hết chữ |
| Esc | đổi giờ, thời tiết, về chỗ cất cánh, thoát |

Trên điện thoại: cần trái lên, xuống, xoay; cần phải bay tới, lui, sang bên; vuốt để nhìn, chụm hai ngón để phóng.
 Thêm `?q2=0` vào địa chỉ để chơi riêng phần Bình Thạnh.

## Chạy trên máy

```bash
cd tools && npm ci --ignore-scripts && cd ..
```

```bash
node tools/serve.mjs
```

Rồi mở http://localhost:5181 .

## Giấy phép

**Mã nguồn** (`game/js` trừ `mocosm.js` và `mocschool.js` ghi ở bảng dưới, `game/css`, `game/index.html`, `tools/*.mjs`, `*.js`, `*.py`, `*.sh`): giữ mọi quyền. Bạn được xem và chạy thử, muốn dùng lại thì hỏi trước.

**Dữ liệu** có giấy phép riêng:

| Tệp | Nguồn | Giấy phép |
|---|---|---|
| `data/osm.json` | © OpenStreetMap contributors | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `data/overture.json` (hình bao nhà) | © OpenStreetMap contributors, Overture Maps Foundation (gồm Microsoft, Google Open Buildings) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `data/places.json` (địa điểm, đã lọc) | Overture Maps Foundation, [overturemaps.org](https://docs.overturemaps.org/attribution/) | [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/), phần của Foursquare theo Apache 2.0 |
| `tools/height2023.*` (cao độ nhà 2023) | Google Open Buildings 2.5D Temporal, đã xử lý lại | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `game/js/mocosm.js`, `game/js/mocschool.js` | hình bao từ OpenStreetMap, Overture Maps; cao độ từ Google Open Buildings 2.5D | ODbL 1.0, phần cao độ CC BY 4.0 |
| `data/q1/*` (trung tâm quận 1, đã lọc) | OpenStreetMap 23/12/2026, Overture Maps 2026-12-16.0 (hình bao nhà, địa điểm), Google Open Buildings 2.5D Temporal (cao độ) | ODbL 1.0; địa điểm CDLA Permissive 2.0, phần của Foursquare theo Apache 2.0; cao độ CC BY 4.0 |
| `game/data/q2/*`, phần Thủ Đức | OpenStreetMap 27/12/2026, Overture Maps 2026-12-16.0 (hình bao nhà, địa điểm, ranh phường), Google Open Buildings 2.5D Temporal (cao độ) | như dòng trên |
| `game/js/q2/moc/td-*.js` | Hình bao OpenStreetMap; dáng, màu nhìn từ ảnh báo, Wikimedia Commons, Flickr, trang của trường; vị trí sân, mái đối chiếu bằng mắt với ảnh vệ tinh Esri World Imagery (không lưu ảnh) | hình bao như dòng trên |
| `game/js/q2/moc/tt-*.js`, phần Thủ Thiêm trong `tools/q2/sua-nen.json` | Lối dạo, sân: OpenStreetMap; ranh hồ, công trường, đất phát quang: đọc trên ảnh Sentinel-2 ngày 17/12/2026 (Contains modified Copernicus Sentinel data 2026); vị trí sân, mái đối chiếu bằng mắt với Esri World Imagery 03/2026; dáng, màu theo ảnh báo 01/2025 tới 12/2026 (không lưu ảnh) | ODbL 1.0; [Copernicus Sentinel](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) |
| `game/data/q2/*` (quận 2) | sinh ra bằng `tools/q2/build.mjs` từ OpenStreetMap, Overture Maps và Google Open Buildings 2.5D Temporal; địa điểm từ Overture Maps và OpenStreetMap | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); địa điểm Overture CDLA Permissive 2.0, phần của Foursquare theo Apache 2.0 |
| `game/data/roads.json`, `buildings.json`, `ground.json`, `meta.json`, `l81.json` | sinh ra từ các nguồn trên bằng `tools/build.mjs`, `tools/l81.mjs` | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |

`tools/pho/*.json`, `game/data/pho.json`, `tools/photo.json`, `tools/sat.json`, `game/js/facts.js`: ghi chép bằng mắt khi đối chiếu ảnh đường phố và ảnh vệ tinh trên Google Maps. Không có ảnh nào trong kho này. Phần này không kèm quyền dùng lại, và sẽ được thay dần bằng ảnh tự chụp. Các tệp `tools/pho/` có `"day": 1` đọc từ video quay tại chỗ trên YouTube (02–12/2026, chỉ xem, không lưu).

Khu Landmark 81 và Vinhomes Central Park (`game/js/khu81.js`, `l81.js`, `l81san.js`, `cpark.js`, `vinhomes.js`, `loivao.js`) dựng bằng mã theo dữ liệu OpenStreetMap, nhìn theo ảnh trên Wikimedia Commons của Lê Minh Phát, Irene Kuo (CC BY 2.0), Tyto Albatraoz (CC BY 3.0), Mina Nauy, Caogiaan (CC BY-SA 3.0), Joefrance1995, Huỳnh Vĩ Nhơn (CC BY-SA 4.0). Không có ảnh nào trong kho này.

Các trường, chợ, chùa, nhà thờ, cao ốc dựng riêng (`game/js/truong.js`, `caooc.js`, `truongpt.js`, `bachieu.js`, `vanlang.js`, `nhatho.js`, `nhatho2.js`, `chua2.js`, `caooc2.js`, `coquan.js`, `khac.js`, `thpt.js`, `truongchung.js`, `themnoi.js`, `tamvu.js`, `conghem.js`, `ngtuvk.js`, `sancii.js`) vẽ lại bằng mã theo hình bao OpenStreetMap, nhìn theo ảnh trên Wikimedia Commons, ảnh báo, trang của từng nơi, video quay tại chỗ và ảnh vệ tinh Esri World Imagery (chỉ xem, không lưu ảnh). Màu, chi tiết là phỏng theo, có thể khác thực tế. Dự án không liên kết với trường hay đơn vị nào.

Trung tâm quận 1 (`game/js/q2/moc/q1-*.js`, `ga-ngam*.js`, `cau.js`, `goldenriver.js`): dựng bằng mã, hình bao theo OpenStreetMap, nhìn theo ảnh báo chí 2025, 2026 và Wikimedia Commons; không chép ảnh nào vào repo.

Quận 2 (`tools/q2/sua-*.json`, `tools/q2/moc-*.json`, `tools/q2/khu.mjs`, `game/js/q2/moc/*.js`): vị trí bến bãi, sân, công trường và một số công trình đo bằng mắt trên [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (Esri, Vantor, Earthstar Geographics và cộng đồng GIS); kiểu khu phố, mặt cắt đường và màu nước xem bằng mắt trên Google Maps; hình dáng công trình theo ảnh báo chí và ảnh trên Wikimedia Commons (phần lớn của Xuanphuocle, CC BY-SA 4.0; Virtual trip, CC BY 4.0); chiều cao tháp theo số công bố, nguồn ghi trong `tools/q2/tai-thap.mjs` và `tools/q2/cong-trinh.json`. Không có ảnh nào trong kho này. Dữ liệu thô rút gọn `data/q2/` không nằm ở nhánh chính, cách lấy lại ghi trong [tools/q2/THIET-KE.md](tools/q2/THIET-KE.md).

Ảnh chất liệu trong `game/data/chat/` (vải, da, tôn, vỏ cây, lá, nhựa đường, gạch, cỏ, tường) gói từ [Poly Haven](https://polyhaven.com) và [ambientCG](https://ambientcg.com), đều là CC0 1.0; danh sách ở đầu `tools/chat.py`.

Người trong game (`game/data/nguoi-that.bin`, `game/data/nguoi/`) dựng từ mô hình, da, quần áo, tóc của [MakeHuman](http://www.makehumancommunity.org), CC0 1.0, bằng `tools/nguoi-that.mjs` và `tools/nguoi-that.py`; đã bỏ logo in trên áo.

Phông chữ Anton, Be Vietnam Pro, Grenze Gotisch: SIL Open Font License. three.js, earcut, clipper-lib: xem giấy phép của từng dự án.
