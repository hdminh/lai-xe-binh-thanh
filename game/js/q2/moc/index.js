// Gom cac goi moc dung tay cua quan 2. Moi goi la mot file export default [ { id, x, z, r, xa(K), gan(K) }, ... ]; goi loi thi bo qua, game van chay.
const GOI = ['cau', 'ga', 'ga-ngam', 'thu-thiem', 'tt-sangtao', 'tt-dieu', 'tt-hanhchinh', 'tt-hoicho', 'thap', 'cat-lai', 'cong-cong', 'q1-marina', 'q1-thaocamvien', 'q1-bason', 'q1-melinh', 'q1-bachdang', 'q1-ubnd', 'q1-nguyenhue', 'q1-nhanguyenhue', 'q1-dongkhoi', 'q1-ducba', 'q1-benthanh', 'q1-nharong', 'q1-thap', 'q1-buivien', 'duong-sat'];
// Thủ Đức, làng đại học, Suối Tiên: chừng 0,7 MB nén nên không nạp lúc mở, khoi.js gọi napMocTD khi tới gần, khi có ai chờ chỗ đó hoặc lúc rảnh. Phải nạp cả nhóm một lượt vì chung một tấm bảng chữ
const GOI_TD = ['td-ktx', 'td-bachkhoa', 'td-quocte', 'td-trungtam', 'td-nhanvan', 'td-nonglam', 'td-suphamkt', 'td-chothuduc', 'td-nhatho', 'td-chua', 'td-congcong', 'td-binhtrieu', 'td-suoitien', 'td-suoitien2'];
const nap = async G => (await Promise.all(G.map(k => import(`./${k}.js`).then(m => m.default || []).catch(e => { console.error('Không nạp được mốc ' + k, e); return []; })))).flat();
export const napMoc = () => nap(GOI), napMocTD = () => nap(GOI_TD);
