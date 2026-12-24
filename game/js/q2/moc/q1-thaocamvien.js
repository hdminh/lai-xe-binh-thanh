// Gói q1-thaocamvien: tán rừng cổ thụ của Thảo Cầm Viên (dầu, sao, me tây, xà cừ). Vườn nằm trên đất lõi, lõi chỉ rải cây thường nên nhìn từ sông, từ Golden River chỉ thấy bãi cỏ.
// Vòng vườn theo OSM w32735038. Vị trí từng cây là ước lượng: rải đều trên cỏ, chừa hồ, nhà, đường.
import { moc, THREE } from './bo.js';
import { surf } from '../../props.js';
const { cos, sin, hypot } = Math, MOC = []; export default MOC;
const VUON = [[-1206, 1321], [-1181, 1309], [-1162, 1326], [-1111, 1334], [-1092, 1350], [-1060, 1321], [-1014, 1466], [-994, 1513], [-958, 1564], [-926, 1604], [-871, 1654], [-812, 1687], [-880, 1862], [-912, 1928], [-944, 1939], [-970, 1946], [-1005, 1913], [-1193, 1736], [-1252, 1680], [-1331, 1606], [-1309, 1584], [-1385, 1513]];
const trong = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
let CO = null; const cay = K => { // [x, z, góc, cỡ, loại]
  if (CO) return CO; CO = []; const nen = surf(-916, 1619), O = 12.5;
  for (let i = 0; i < 48; i++) for (let j = 0; j < 52; j++) {
    const h = K.hash(i * 3 + 1, j * 7), h2 = K.hash(j + 5, i * 11), x = -1390 + (i + .12 + h * .76) * O, z = 1304 + (j + .12 + h2 * .76) * O; if (!trong(VUON, x, z) || surf(x, z) !== nen) continue;
    let ok = true; for (let a = 0; a < 8 && ok; a++) ok = surf(x + cos(a * .785) * 4.2, z + sin(a * .785) * 4.2) === nen; if (!ok) continue;
    const h3 = K.hash(i + j * 13, 3); CO.push([x, z, h * 6.28, h3 < .55 ? 1.25 + h2 * .5 : 1.15 + h2 * .45, h3 < .55 ? 2 : 1]);
  }
  return CO;
};
moc(MOC, 'q1-thaocamvien', -1095, 1625, 330, (b, K) => { // xa: mỗi cây một cụm tán thấp cạnh, màu lệch nhau
  const g = new THREE.IcosahedronGeometry(1, 0), v = g.attributes.position, c = new THREE.Color();
  for (const [x, z, a, s, l] of cay(K)) {
    const R = l === 2 ? 7.4 * s : 4.4 * s, y = l === 2 ? 7.2 * s : 10.5 * s, H = l === 2 ? 4 * s : 6 * s, t = K.hash(x | 0, z | 0); c.set('#4c5f2e').offsetHSL((t - .5) * .03, 0, (t - .5) * .07);
    const C = cos(a), S = sin(a); for (let i = 0; i < v.count; i += 3) { const q = [0, 1, 2].map(k => { const X = v.getX(i + k), Y = v.getY(i + k), Z = v.getZ(i + k); return [x + (X * C - Z * S) * R, y + Y * H, z + (X * S + Z * C) * R, Y]; }); b.tam(q.map(p => [p[0], p[1], p[2]]), '#' + c.clone().offsetHSL(0, 0, (q[0][3] + q[1][3] + q[2][3]) * .022).getHexString(), [x, y, z]); }
  }
}, (b, K) => { b.cay(cay(K).map(([x, z, a, s, l]) => [x, 0, z, a, s, l])); });
