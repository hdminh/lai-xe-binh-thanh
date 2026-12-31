// Bộ dựng dùng chung cho các công trình trung tâm quận 1. Nối thêm vào Bo của thu-thiem.js: tường khoét cửa vòm, gờ chỉ, cột cổ điển, lan can con tiện,
// vách kính cao tầng, thân cong nhiều lớp, đá lát, mặt nước, vòi phun, bảng chữ, bậc đi được, mốc hai bản xa gần.
//
//   const MOC = []; export default MOC;
//   moc(MOC, 'q1-ten', x, z, r, (b, K) => { bản xa, luôn trong cảnh: b.d, vách kính, LED, chữ; ít tam giác }, function* (b, K) { bản gần; giữa các phần nặng: yield* nghi(); });
//
// Khung tường: const f = b.T(A, B): A là đầu TRÁI, B đầu PHẢI khi đứng NGOÀI nhìn vào mặt tường. f(a, y, h) -> [x, y, z]: a mét dọc tường từ A, y cao, h mét nhô RA NGOÀI. f.L chiều dài.
// Vòng [[x, z]...]: đưa qua vongNgoai(R) trước, khi đó mọi cạnh R[i] -> R[i+1] đều là "trái sang phải nhìn từ ngoài".
// Lưới có sẵn trong b:  d màu trơn | w lớp fmat (FI) | g nền đất | k kính nhỏ | l ảnh atlas của thu-thiem | t tường có chất liệu | v vách kính | n lát nền | c chữ, ảnh riêng | s mặt nước | p tia nước | e đèn LED
import * as THREE from '../../three.js';
import { patch, U, NGANG } from '../../materials.js';
import { sanDi } from '../../themnoi.js';
import { nghi, geoDan, lien } from './nghi.js';
import { Bo, KINH, LA, c as mau, dt, trong, kc } from './thu-thiem.js';

const { PI, cos, sin, abs, min, max, hypot, floor, ceil, round } = Math, lerp = (a, b, t) => a + (b - a) * t;
export { nghi, lien, mau, dt, trong, kc, THREE };

/* ---------- vật liệu ---------- */
// tường: q (m dọc, m cao), kt kiểu, sg tự sáng ban đêm (0..1, đèn hắt mặt đứng)
export const KT = { voi: 0, gach: 1, khoi: 2, ngoi: 3, chop: 4, da: 5, ton: 6, bong: 7 };
export const TUONG = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 }), {
  key: 'q1tuong', chat: 1, vPars: 'attribute vec2 q;attribute float kt,sg;varying vec2 vQ;varying float vKt,vSg;', vert: 'vQ=q;vKt=kt;vSg=sg;', fPars: 'varying vec2 vQ;varying float vKt,vSg;float gB=0.;vec2 gTn=vec2(0.);',
  color: `{vec2 q=vQ;vec2 fw=max(fwidth(q),vec2(1e-4));float kk=floor(vKt+.5);vec3 c=diffuseColor.rgb;float n1=fbm(q*.21+vWP.xz*.013),n2=vn(q*vec2(2.1,.14)+7.),n3=vn(q*7.3);
if(kk<.5||kk>6.5){float gw=smoothstep(70.,14.,distance(cameraPosition,vWP));if(gw>.004){vec3 t1=ct(q/1.8,14.),t2=ct(q/3.4,13.);gTn=(t1.xy*.8+t2.xy*.3)*gw;c*=1.+gw*(.45*t1.z+.18*t2.z);}c*=.91+.15*n1+.035*n3;float dk=smoothstep(.66,.95,n2);c*=1.-.10*dk;if(kk>6.5){c*=1.03;gB=.35;}}
else if(kk<1.5){vec2 b=q/vec2(.23,.072);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float mo=1.-smoothstep(.3,1.,max(fw.x/.23,fw.y/.072)),h=h21(floor(b)+3.);c*=mix(1.,.78+.40*h,mo);c=mix(c,vec3(.44,.36,.29),mo*max(smoothstep(.462,.478,f.x),smoothstep(.41,.45,f.y))*.7);c*=.84+.26*n1;c*=1.-.12*smoothstep(.6,.9,n2);}
else if(kk<2.5){vec2 b=q/vec2(1.05,.46);b.x+=.5*mod(floor(b.y),2.);vec2 f=.5-abs(fract(b)-.5);float mo=1.-smoothstep(.25,.9,max(fw.x/1.05,fw.y/.46)),h=h21(floor(b)+9.);c*=mix(1.,.90+.16*h,mo);c*=1.-.42*mo*max(1.-smoothstep(.012,.03,f.x),1.-smoothstep(.03,.075,f.y));c*=.90+.16*n1+.05*n3;}
else if(kk<3.5){vec2 b=q/vec2(.24,.33);vec2 f=fract(b);float mo=1.-smoothstep(.35,1.1,max(fw.x/.24,fw.y/.33)),h=h21(floor(b)+5.);c*=mix(.92,(.78+.34*h)*(.62+.52*sin(f.x*3.1416))*(1.-.45*smoothstep(.12,.0,f.y)),mo);c*=.80+.32*n1;c=mix(c,vec3(.10,.095,.07),.22*smoothstep(.55,.85,fbm(q*.8+4.)));}
else if(kk<4.5){float f=fract(q.y/.075),mo=1.-smoothstep(.3,.9,fw.y/.075);c*=mix(.80,.52+.55*f,mo);c*=.92+.12*n1;}
else if(kk<5.5){vec2 b=q/vec2(1.2,.6),f=.5-abs(fract(b)-.5);float mo=1.-smoothstep(.25,.9,max(fw.x/1.2,fw.y/.6)),h=h21(floor(b)+2.);c*=(.93+.12*h)*(.93+.14*vn(q*31.));c*=1.-.30*mo*max(1.-smoothstep(.003,.012,f.x),1.-smoothstep(.006,.024,f.y));gB=.75;}
else{float f=fract(q.x/.2),mo=1.-smoothstep(.3,.9,fw.x/.2);c*=mix(.94,.70+.42*sin(f*3.1416),mo);c*=.88+.2*n1;}
c*=mix(1.,.84,uWet);diffuseColor.rgb=c;}`,
  rough: 'roughnessFactor=mix(roughnessFactor,.22,gB);', normal: 'if(dot(gTn,gTn)>0.)normal=nTb(normal,vQ,gTn);', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vSg*uNight*vec3(1.05,.84,.58);'
});
// vách kính: q (m dọc, m cao, rộng ô, cao tầng), kd (nửa bề rộng nẹp đứng, cao băng sàn, hạt, tỉ lệ phòng sáng), kc màu khung; color là sắc kính
export const VACH = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .55 }), {
  key: 'q1vach', vPars: 'attribute vec4 q,kd;attribute vec3 kc;attribute float kr;varying vec4 vQ,vKd;varying vec3 vKc,vNw;varying float vKr;', vert: 'vQ=q;vKd=kd;vKc=kc;vNw=normal;vKr=kr;', fPars: 'varying vec4 vQ,vKd;varying vec3 vKc,vNw;varying float vKr;float gK=0.;vec2 gO=vec2(0.);vec2 gF=vec2(0.);float gX=0.;',
  color: `{vec2 g=vQ.xy/vQ.zw,w=max(fwidth(g),vec2(1e-4)),ci=floor(g),f=fract(g);float sd=vKd.z*37.,kx=vKd.x/vQ.z,ky=vKd.y/vQ.w;float mx=1.-smoothstep(.22,.75,w.x),my=1.-smoothstep(.22,.75,w.y),dx=min(f.x,1.-f.x);
float ax=mix(min(1.,kx*2.),1.-smoothstep(kx-w.x*.6,kx+w.x*.6,dx),mx)*step(1e-4,kx),ay=mix(ky,1.-smoothstep(ky-w.y*.6,ky+w.y*.6,f.y),my)*step(1e-4,ky);gK=max(ax,ay);gO=ci+sd;gF=f;gX=min(mx,my);
float h=h21(ci+sd),h2=h21(vec2(ci.x*.37+sd,ci.y+5.));vec3 gl=diffuseColor.rgb*mix(1.,.70+.52*h,mix(.35,1.,gX));gl*=.86+.28*vn(vQ.xy*vec2(.021,.013)+sd);gl=mix(gl,gl*1.5+vec3(.05,.048,.043),step(.80,h2)*smoothstep(.35,.5,f.y)*gX*.6);
vec3 fr=vKc*(.86+.2*fbm(vQ.xy*.12+sd));diffuseColor.rgb=mix(gl,fr,gK);}`,
  rough: 'roughnessFactor=mix(roughnessFactor,.55,gK);', metal: 'metalnessFactor=mix(metalnessFactor,.08,gK);',
  normal: '{float a=(h21(gO+1.)-.5)*.020*gX,b=(h21(gO+8.)-.5)*.014*gX;normal=normalize(normal+(1.-gK)*(viewMatrix*vec4(-vNw.z*a,b,vNw.x*a,0.)).xyz);}',
  emis: `{float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);totalEmissiveRadiance+=(1.-gK)*(1.-uNight)*mix(vec3(.012,.017,.02),vec3(.16,.19,.21),fr);
float tg=h21(vec2(gO.y,vKd.z*91.)),lt=step(1.-vKd.w*(.45+1.1*tg),h21(gO+21.)),av=vKd.w*.55;float sang=mix(av,lt*(.35+.65*h21(gO+33.))*(.55+.6*gF.y),gX);vec3 am=mix(vec3(1.,.74,.44),vec3(.82,.93,1.),step(.55,h21(vec2(gO.y,vKd.z*13.))));totalEmissiveRadiance+=am*sang*uNight*(1.-gK)*.85+vec3(.93,1.,.62)*mix(vec3(.04),vKc,gK)*vKr*uNight;}` // kr: đèn pha rọi mặt đứng ban đêm, chủ yếu ăn vào nẹp và gờ tầng
});
// lát nền: q (m theo khung lát), kt kiểu: 0 đá granite xám so le, 1 đá sẫm bóng, 2 ô vuông hai tông, 3 gạch con sâu, 4 bê tông mài, 5 đá cục, 6 gạch terrazzo 40, 7 gỗ sàn ngoài trời
export const NLAT = { granite: 0, sam: 1, o: 2, sau: 3, beton: 4, cuc: 5, terrazzo: 6, go: 7 };
export const LAT = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0 }), {
  key: 'q1lat', vPars: 'attribute vec2 q;attribute float kt;varying vec2 vQ;varying float vKt;', vert: 'vQ=q;vKt=kt;', fPars: 'varying vec2 vQ;varying float vKt;float gR1=.8;',
  color: `{vec2 q=vQ,S=vec2(.6,.3);float kk=floor(vKt+.5),so=1.,j=.004;vec3 c=diffuseColor.rgb;if(kk>.5&&kk<1.5){S=vec2(.8,.4);gR1=.5;}else if(kk>1.5&&kk<2.5){S=vec2(.4);so=0.;}else if(kk>2.5&&kk<3.5){S=vec2(.2,.1);}else if(kk>3.5&&kk<4.5){S=vec2(3.);so=0.;}else if(kk>4.5&&kk<5.5){S=vec2(.11);j=.012;}else if(kk>5.5&&kk<6.5){S=vec2(.4);so=0.;}else if(kk>6.5){S=vec2(2.4,.14);j=.006;}
vec2 b=q/S;b.x+=.5*so*mod(floor(b.y),2.);vec2 fw=fwidth(b),f=(.5-abs(fract(b)-.5))*S;float mo=1.-smoothstep(.3,1.,max(fw.x,fw.y)),h=h21(floor(b)+11.);c*=mix(1.,.86+.26*h,mo*(kk>4.5&&kk<5.5?1.3:1.));if(kk>1.5&&kk<2.5)c*=mix(1.,mix(.72,1.12,mod(floor(b.x)+floor(b.y),2.)),mo);
if(kk>5.5&&kk<6.5)c*=.88+.26*step(.55,vn(q*46.));float jt=1.-smoothstep(j*.6,j*1.6+max(fwidth(q.x),fwidth(q.y))*.5,min(f.x,f.y));c*=1.-.45*jt*mo;c*=.95+.10*vn(q*23.);
float n1=fbm(vWP.xz*.09),n2=fbm(vWP.xz*.7+5.),n3=vn(vWP.xz*3.1);c*=.80+.30*n1;c=mix(c,vec3(.27,.235,.185)*(.8+.4*n3),smoothstep(.56,.86,n2)*.28);{vec2 z=fract(vWP.xz*2.3)-.5;c*=1.-.32*step(.93,h21(floor(vWP.xz*2.3)))*smoothstep(.13,.07,length(z));}
float wt=uWet;c*=mix(1.,.56,wt);gR1=mix(gR1,mix(.30,.04,smoothstep(.45,.62,n1)),wt);diffuseColor.rgb=c;}`, rough: 'roughnessFactor=gR1;', guong: 'uWet*mix(.38,.94,smoothstep(.45,.62,fbm(vWP.xz*.09)))*' + NGANG
});
// mặt nước hồ, bồn phun: gợn nhẹ, soi trời
export const NUOC = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .07, metalness: .1 }), {
  key: 'q1nuoc', normal: '{vec2 P=vWP.xz;float t=uTime;vec2 e=vec2(.05,0.);float a=vn(P*2.3+t*.5)+.6*vn(P*5.1-t*.7),bx=vn((P+e.xy)*2.3+t*.5)+.6*vn((P+e.xy)*5.1-t*.7),bz=vn((P+e.yx)*2.3+t*.5)+.6*vn((P+e.yx)*5.1-t*.7);normal=normalize(normal+(viewMatrix*vec4((a-bx)*.55,0.,(a-bz)*.55,0.)).xyz);}',
  emis: 'totalEmissiveRadiance+=diffuseColor.rgb*(.10*(1.-uNight)+.55*uNight);'
});
// tia nước: dải mỏng quay theo ống kính; aP gốc và pha, aV vận tốc và bề rộng, aT (theo tia 0..1, mép -1..1)
const TIA = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uNight: U.uNight }, vertexShader: 'attribute vec4 aP,aV;attribute vec2 aT;uniform float uTime;varying vec3 v;void main(){float T=2.*aV.y/9.81,t=aT.x*T;vec3 p=aP.xyz+vec3(aV.x,0.,aV.z)*t+vec3(0.,aV.y*t-4.905*t*t,0.);vec3 k=normalize(vec3(aV.x,aV.y-9.81*t,aV.z)+1e-4),s=normalize(cross(k,cameraPosition-p));p+=s*aT.y*aV.w*(.35+1.5*aT.x)*(1.+.25*sin(uTime*9.+aP.w*40.+aT.x*20.));v=vec3(aT.x,aT.y,aP.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float uTime,uNight;varying vec3 v;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}void main(){vec2 q=vec2(v.x*26.-uTime*7.+v.z*50.,v.y*2.);float n=h(floor(q)),m=1.-smoothstep(.35,1.,abs(v.y));float a=m*(.25+.6*n)*(1.-.55*v.x);if(a<.03)discard;gl_FragColor=vec4(mix(vec3(.92,.95,.97),vec3(.75,.82,.95),uNight)*mix(1.,.75,uNight),a*.7);}' });

// đèn LED mặt đứng: q (m dọc, m cao), lk (kiểu, pha, nhịp giây, độ sáng), color màu 1, m2 màu 2. Ban ngày là thanh nhôm mờ, tối tự sáng theo uNight
// kiểu: 0 sáng đều | 1 chạy từ chân lên đỉnh rồi tắt dần | 2 chuyển dần giữa hai màu | 3 lấp lánh từng ô 1,2 m | 4 sóng ngang | 5 cầu vồng chậm | 6 thở (sáng dần, mờ dần) | 7 màn hình: mảng màu trôi
export const LEDK = { deu: 0, chay: 1, doi: 2, lap: 3, song: 4, vong: 5, tho: 6, man: 7 };
export const LED = patch(new THREE.MeshStandardMaterial({ roughness: .5, metalness: .2, color: '#8d9294' }), {
  key: 'q1led', vPars: 'attribute vec2 q;attribute vec4 lk;attribute vec3 col,m2;varying vec2 vQ;varying vec4 vLk;varying vec3 vC1,vC2;', vert: 'vQ=q;vLk=lk;vC1=col;vC2=m2;', fPars: 'varying vec2 vQ;varying vec4 vLk;varying vec3 vC1,vC2;',
  emis: `{float k=floor(vLk.x+.5),T=max(vLk.z,.5),t=uTime/T+vLk.y,s=1.;vec3 c=vC1;if(k<.5){}else if(k<1.5){float y=fract(vQ.y*.0045-t);s=.12+.88*pow(y,5.);}else if(k<2.5)c=mix(vC1,vC2,.5+.5*sin(t*6.2832+vQ.y*.01));else if(k<3.5){float h=h21(floor(vQ/1.2)+floor(t*6.));s=.15+1.1*step(.72,h);c=mix(vC1,vC2,step(.9,h));}
else if(k<4.5){float w=.5+.5*sin(vQ.x*.12+vQ.y*.03-t*6.2832);s=.2+.9*w*w;c=mix(vC2,vC1,w);}else if(k<5.5)c=.55+.45*cos(6.2832*(t+vQ.y*.0035+vec3(0.,.33,.67)));else if(k<6.5)s=.35+.65*(.5+.5*sin(t*6.2832));else{vec2 g=floor(vQ/vec2(.8,.8));float a=fbm(g*.05+vec2(t*3.,-t)),b=fbm(g*.09-vec2(t,t*2.)+9.);c=mix(vC1,vC2,smoothstep(.3,.7,a));c=mix(c,vec3(1.),smoothstep(.62,.8,b)*.6);s=.45+.6*b;}
totalEmissiveRadiance+=c*s*vLk.w*uNight;}`
});
/* ---------- bảng chữ, hình riêng: mọi gói ghi vào một ảnh ghép, xếp lúc dùng lần đầu ---------- */
// Ba tấm: 0 quận 1 và quận 2, 2 bờ Thủ Thiêm (tên mở đầu bằng tt-), 1 Thủ Đức và làng đại học (tên biển mở đầu bằng thd-, ldh- hoặc td-<tên gói>-; q1-thap.js cũng có biển td- nên phải ghi rõ gói). Mỗi tấm chỉ vẽ khi có biển đầu tiên cần tới.
const TAM = [0, 1, 2].map(k => ({ k, BANG: new Map(), ANH: null, AW: k > 1 ? 1024 : 2048, AH: k > 1 ? 1024 : 2048 })), tamCua = ten => TAM[/^tt-/.test(ten) ? 2 : /^(thd|ldh)-|^td-(ktx|bachkhoa|quocte|trungtam|nhanvan|nonglam|suphamkt|chothuduc|nhatho|chua|congcong|binhtrieu|suoitien2?)-/.test(ten) ? 1 : 0]; // cỡ ảnh ghép: máy mạnh nới tới 4096 x 4096; máy yếu tới 4096 x 2048, tấm Thủ Đức 2048 x 2048
// bien('q1-rex', 'REX HOTEL', { w: 512, h: 96, font: '700 72px "Be Vietnam Pro",Arial', m: '#c9a24a', nen: null }) hoặc bien(ten, (g, w, h) => vẽ canvas, { w, h }). nen null = chữ rời trên nền trong
export function bien(ten, noi, { w = 512, h = 96, font = '700 64px "Be Vietnam Pro",Arial,sans-serif', m = '#ffffff', nen = null } = {}) {
  const { ANH, BANG } = tamCua(ten); if (ANH) console.warn('bien() gọi muộn, bảng đã xếp xong:', ten); BANG.set(ten, { w, h, ve: typeof noi === 'function' ? noi : (g, W, H) => { if (nen) { g.fillStyle = nen; g.fillRect(0, 0, W, H); } g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = m; const L = String(noi).split('\n'); L.forEach((t, i) => g.fillText(t, W / 2, H * (i + .5) / L.length + H * .03, W - 8)); } }); return ten;
}
bien('q1-trang', (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }, { w: 16, h: 16 });
bien('q1-co', (g, w, h) => { g.fillStyle = '#d01f26'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffdf1f'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = (i & 1 ? .115 : .3) * h; g.lineTo(w / 2 + cos(a) * r, h / 2 + sin(a) * r); } g.fill(); }, { w: 192, h: 128 });
const taoChu = () => patch(new THREE.MeshStandardMaterial({ alphaTest: .42, side: THREE.DoubleSide, roughness: .55, vertexColors: true }), { key: 'q1chu', vPars: 'attribute float sg;varying float vSg;', vert: 'vSg=sg;', fPars: 'varying float vSg;', normal: 'if(!gl_FrontFacing)normal=-normal;', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vSg*uNight;' });
export const CHU = taoChu(), CHU2 = taoChu(), CHU3 = taoChu(); // CHU2: tấm Thủ Đức, CHU3: bờ Thủ Thiêm
function xepBang(K, T) {
  if (T.ANH) return; let { AW, AH } = T; const { BANG } = T, thu = tran => { const o = new Map(); let x = 2, y = 2, hg = 0; for (const [t, w, h] of [...BANG].map(([t, q]) => { const k = min(1, Math.sqrt(tran / (q.w * q.h))); return [t, ceil(q.w * k), ceil(q.h * k)]; }).sort((a, b) => b[2] - a[2])) { if (x + w + 2 > AW) { x = 2; y += hg + 4; hg = 0; } if (y + h + 2 > AH || w + 4 > AW) return null; o.set(t, [x, y, w, h]); x += w + 4; hg = max(hg, h); } return o; };
  let tran = 1e9, o = thu(tran); for (const [w, h] of K?.low ? T.k ? [] : [[4096, 2048]] : [[4096, 2048], [4096, 4096]]) if (!o) { AW = w; AH = h; o = thu(tran); } if (!o) for (tran = 3e5; !(o = thu(tran)); ) tran *= .9; /* tran: diện tích lớn nhất của một bảng (điểm ảnh). Chật chỗ thì chỉ thu hình to, biển nhỏ giữ nguyên nét */ if (tran < 2e4) console.log(`bảng chữ ${['quận 1', 'Thủ Đức', 'Thủ Thiêm'][T.k]} chật, mỗi bảng còn tối đa`, tran | 0, 'điểm ảnh'); const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d');
  const ve = ([t, [x, y, w, h]]) => { const q = BANG.get(t); g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip(); g.translate(x, y); g.scale(w / q.w, h / q.h); try { q.ve(g, q.w, q.h); } catch (e) { console.error('bảng ' + t, e); } g.restore(); };
  const t = new THREE.Texture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; [CHU, CHU2, CHU3][T.k].map = t; T.AW = AW; T.AH = AH; T.ANH = o;
  // tấm Thủ Đức dựng lúc đang chơi: vẽ mỗi nhịp vài mili giây, vẽ xong mới đưa lên GPU một lần
  if (!T.k) { for (const q of o) ve(q); t.needsUpdate = true; } else { const L = [...o]; const nhip = () => { const t0 = performance.now(); while (L.length && performance.now() - t0 < 6) ve(L.pop()); if (L.length) setTimeout(nhip, 4); else t.needsUpdate = true; }; nhip(); }
}

/* ---------- hình phẳng ---------- */
export const vongNgoai = R => dt(R) > 0 ? R.slice().reverse() : R.slice(); // mọi cạnh i -> i+1 là trái sang phải nhìn từ ngoài (mặt ngoài = (-uz, ux))
export const noiVong = (R, d, kin = 1) => { const n = R.length, N = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }; return R.map((p, i) => { const a = kin || i ? R[(i + n - 1) % n] : null, b = kin || i < n - 1 ? R[(i + 1) % n] : null, n1 = a ? N(a, p) : N(p, b), n2 = b ? N(p, b) : n1, k = d / max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k]; }); }; // nở ra ngoài d mét (âm: co vào)
export const V = s => { const a = s.trim().split(/[\s,]+/).map(Number), o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; }; // 'x z x z ...' -> vòng
export const cung = (x, z, r, a0 = 0, a1 = PI * 2, n = 24, r2 = r) => { const kin = abs(a1 - a0) > 6.28; return Array.from({ length: kin ? n : n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [x + cos(t) * r, z + sin(t) * r2]; }); };
const vom = (a, w, yv, hv, n) => Array.from({ length: n + 1 }, (_, i) => { const t = PI * i / n; return [a + cos(t) * w / 2, yv + sin(t) * hv]; }); // phải sang trái, chân vòm ở yv, nhô hv
// đường viền một ô cửa trong mặt tường, ngược chiều kim đồng hồ khi nhìn từ ngoài: dưới trái, dưới phải, rồi vòm
const vienO = o => { const r = o.w / 2, vo = o.vom === true ? 1 : o.vom || 0, hv = r * vo, n = vo ? o.n || 10 : 0; return vo ? [[o.a - r, o.y], [o.a + r, o.y], ...vom(o.a, o.w, o.y + o.h - hv, hv, n)] : [[o.a - r, o.y], [o.a + r, o.y], [o.a + r, o.y + o.h], [o.a - r, o.y + o.h]]; };

export class Q1 extends Bo {
  constructor(K) { super(K); this.t = new K.GB({ q: 2, kt: 1, sg: 1, color: 3 }); this.v = new K.GB({ q: 4, kd: 4, kc: 3, kr: 1, color: 3 }); this.n = new K.GB({ q: 2, kt: 1, color: 3 }); this.s = new K.GB({ color: 3 }); this.p = new K.GB({ aP: 4, aV: 4, aT: 2 }); this.cc = new K.GB({ uv: 2, color: 3, sg: 1 }); this.ce = new K.GB({ uv: 2, color: 3, sg: 1 }); this.cd = new K.GB({ uv: 2, color: 3, sg: 1 }); this.e = new K.GB({ q: 2, lk: 4, col: 3, m2: 3 }); this.sg = 0; this.sd = []; }
  // khung tường từ A (trái) tới B (phải) nhìn từ ngoài; dịch: nhô ra thêm d mét
  T(A, B, d = 0) { const L = hypot(B[0] - A[0], B[1] - A[1]) || 1e-6, ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, f = this.F(A[0] - uz * d, A[1] + ux * d, ux, uz); f.L = L; f.n = [-uz, ux]; return f; }
  ex2(q, m, kt, sg) { return { q, kt, sg: sg ?? this.sg, color: typeof m === 'string' ? mau(m) : m }; }
  // đa giác phẳng bất kỳ trong mặt tường f, cách ra h; P [[a, y]...], lỗ H; vào lưới t
  mang(f, P, H, h, m, kt = 0, sg, lat = 0) {
    const gb = this.t, v2 = r => r.map(p => new THREE.Vector2(p[0], p[1])), o = v2(P), hs = H.map(v2), tr = THREE.ShapeUtils.triangulateShape(o, hs), A = o.concat(...hs), n = f.n || [-f.uz, f.ux], k = lat ? -1 : 1, id = A.map(p => { const w = f(p.x, p.y, h); return gb.v(w[0], w[1], w[2], n[0] * k, 0, n[1] * k, this.ex2([p.x, p.y], m, kt, sg)); });
    for (const t of tr) { const [a, b, c] = t.map(i => A[i]), s = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (s > 0 !== !!lat) gb.i.push(id[t[0]], id[t[1]], id[t[2]]); else gb.i.push(id[t[0]], id[t[2]], id[t[1]]); }
  }
  // Tường phẳng có ô cửa thật (khoét lỗ, có bề dày, kính lùi vào).
  // tuong(f, a0, a1, y0, y1, { m màu, k KT.*, h nhô ra, sg sáng đêm, lo: [ô...] })
  // ô: { a tâm, y chân, w, h (tổng cả vòm), vom 0 | 1 (nửa tròn) | .3 (cung dẹt), sau .35, kinh màu | null (trống), khung màu, nep .06, chia [cột, hàng], vien [rộng, nhô, màu], be [nhô, cao, màu] bậu cửa, chop màu cửa chớp kín, mo [màu] hai cánh chớp mở }
  tuong(f, a0, a1, y0, y1, { m = '#e8dfc8', k = 0, h = 0, sg, lo = [] } = {}) {
    const O = lo.filter(o => o.a - o.w / 2 > a0 + .01 && o.a + o.w / 2 < a1 - .01 && o.y + o.h < y1 - .01), cham = O.filter(o => o.y <= y0 + .02), trongT = O.filter(o => o.y > y0 + .02);
    // cửa chạm chân tường: đưa vào viền ngoài thay vì khoét lỗ
    const P = [[a0, y0]]; for (const o of cham.sort((p, q) => p.a - q.a)) { const e = vienO({ ...o, y: y0, h: o.h + o.y - y0 }); P.push(e[0], ...e.slice(2).reverse(), e[1]); } P.push([a1, y0], [a1, y1], [a0, y1]); this.mang(f, P, trongT.map(vienO), h, m, k, sg); for (const o of O) this.oCua(f, o, h, m, k, sg);
  }
  oCua(f, o, h, m, k, sg) { // má cửa, kính, nẹp, viền, bậu
    const E = vienO(o), s = o.sau ?? .35, n = f.n || [-f.uz, f.ux], gb = this.t, col = typeof m === 'string' ? mau(m) : m, toi = o.ma ? mau(o.ma) : col.map(v => v * .82); let dai = 0;
    for (let i = 0; i < E.length; i++) { const a = E[i], b = E[(i + 1) % E.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) continue; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, N = [f.ux * nx, ny, f.uz * nx], q = (p, d) => { const w = f(p[0], p[1], h - d); return gb.v(w[0], w[1], w[2], ...N, { q: [dai + (p === b ? l : 0), d], kt: k === 1 ? 1 : 0, sg: (sg ?? this.sg) * .7, color: toi }); }; gb.quad(q(a, 0), q(b, 0), q(b, s), q(a, s)); dai += l; }
    const B = f(0, 0, h - s), g = this.F(B[0], B[2], f.ux, f.uz); if (o.chop) { this.mang(f, E, [], h - s * .45, o.chop, KT.chop, 0); return this.vienCua(f, o, h, E); }
    if (o.kinh !== null) { const kn = o.kinh || '#22313a', ex = { color: o.sang ? mau(kn).map((v, i) => v + [1.6, 1.25, .8][i] * o.sang) : mau(kn) }, id = E.map(p => { const w = g(p[0], p[1], 0); return this.k.v(w[0], w[1], w[2], n[0], 0, n[1], ex); }); for (let i = 1; i < E.length - 1; i++) this.k.i.push(id[0], id[i], id[i + 1]);
      const kh = o.khung || '#efece2', w = o.nep ?? .06, [cx, cy] = o.chia || [2, 2], r = o.w / 2, vo = o.vom === true ? 1 : o.vom || 0, yv = o.y + o.h - r * vo; for (let i = 0; i <= cx; i++) { const a = o.a - r + o.w * i / cx, t = abs(a - o.a) / r, yt = yv + (vo ? sin(Math.acos(min(1, t))) * r * vo : 0); if (yt - o.y > .1) this.hop(g, a, o.y, .03, w, yt - o.y, .06, kh); } for (let j = 0; j <= cy; j++) { const y = o.y + (yv - o.y) * j / cy; this.hop(g, o.a, y - (j ? w / 2 : 0), .03, o.w, w, .07, kh); } if (vo) for (let i = 0, V0 = vom(o.a, o.w, yv, r * vo, o.n || 10); i < V0.length - 1; i++) this.th(g(V0[i][0], V0[i][1], .03), g(V0[i + 1][0], V0[i + 1][1], .03), w, w, kh); }
    if (o.mo) { const mm = o.mo === 1 ? '#4c6b57' : o.mo, l = o.w / 2; for (const e of [-1, 1]) { const x = o.a + e * (o.w / 2 + l / 2 + .02); this.mang(f, [[x - l / 2, o.y], [x + l / 2, o.y], [x + l / 2, o.y + o.h * (o.vom ? .86 : 1)], [x - l / 2, o.y + o.h * (o.vom ? .86 : 1)]], [], h + .07, mm, KT.chop, 0); } }
    this.vienCua(f, o, h, E);
  }
  vienCua(f, o, h, E) { if (o.vien) { const [w, d, mv] = o.vien, vo = !!o.vom, Q = E.slice(1).concat([E[0]]), S = vo ? Q : [E[1], E[2], E[3], E[0]]; for (let i = 0; i < S.length - 1; i++) { const p = S[i], q = S[i + 1], l = hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l * w / 2, ny = -(q[0] - p[0]) / l * w / 2; this.th(f(p[0] + nx, p[1] + ny, h + d / 2), f(q[0] + nx, q[1] + ny, h + d / 2), i === 0 || i === S.length - 2 || !vo ? w : w * 1.06, d, mv); } } if (o.be) this.hop(f, o.a, o.y - o.be[1], h + o.be[0] / 2 - .02, o.w + .3, o.be[1], o.be[0], o.be[2]); }
  // n ô giống nhau chia đều giữa a0 và a1
  day(a0, a1, n, o) { return Array.from({ length: n }, (_, i) => ({ ...o, a: a0 + (a1 - a0) * (i + .5) / n, ...(typeof o.rieng === 'function' ? o.rieng(i) : {}) })); }
  // tường quanh một vòng, mỗi cạnh một lần gọi: fn(f, i) trả tuỳ chọn như tuong()
  tuongVong(R, y0, y1, fn) { R = vongNgoai(R); for (let i = 0; i < R.length; i++) { const f = this.T(R[i], R[(i + 1) % R.length]); if (f.L > .02) this.tuong(f, 0, f.L, y0, y1, typeof fn === 'function' ? fn(f, i) || {} : fn); } }
  // gờ chỉ, mái đua, bệ chạy quanh vòng hoặc dọc tuyến trái sang phải. prof [[nhô ra, cao]...] từ dưới lên; kin 0: tuyến hở
  phao(R, y, prof, m, { kin = 1, k = 0, sg } = {}) {
    if (kin) R = vongNgoai(R); const gb = this.t, n = R.length, X = prof.map(p => noiVong(R, p[0], kin)); let q0 = 0; for (let i = 0; i < n - (kin ? 0 : 1); i++) { const j = (i + 1) % n, L = hypot(R[j][0] - R[i][0], R[j][1] - R[i][1]); if (L < 1e-3) continue; const ux = (R[j][0] - R[i][0]) / L, uz = (R[j][1] - R[i][1]) / L; let v0 = 0; for (let s = 1; s < prof.length; s++) { const du = prof[s][0] - prof[s - 1][0], dy = prof[s][1] - prof[s - 1][1], l = hypot(du, dy); if (l < 1e-4) continue; const N = [-uz * dy / l, -du / l, ux * dy / l], q = (p, yy, u, v) => gb.v(p[0], y + yy, p[1], ...N, this.ex2([u, v], m, k, sg)); gb.quad(q(X[s - 1][i], prof[s - 1][1], q0, v0), q(X[s - 1][j], prof[s - 1][1], q0 + L, v0), q(X[s][j], prof[s][1], q0 + L, v0 + l), q(X[s][i], prof[s][1], q0, v0 + l)); v0 += l; } q0 += L; }
  }
  // tấm phẳng nằm ngang bằng chất liệu tường (sàn, nóc) ; up -1 là trần
  san2(R, y, m, k = 0, up = 1, lo = []) { const gb = this.t, v2 = r => r.map(p => new THREE.Vector2(p[0], p[1])), o = v2(R), hs = lo.map(v2), tr = THREE.ShapeUtils.triangulateShape(o, hs), A = o.concat(...hs), id = A.map(p => gb.v(p.x, y, p.y, 0, up, 0, this.ex2([p.x, p.y], m, k))); for (const t of tr) { const [a, b, c] = t.map(i => A[i]), s = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (s > 0 === up > 0) gb.i.push(id[t[0]], id[t[2]], id[t[1]]); else gb.i.push(id[t[0]], id[t[1]], id[t[2]]); } }
  // cột tròn cổ điển: bệ, thân thon, mũ. kieu 'tron' | 'ionic' | 'corinth'
  cotTron(x, z, y, h, r, { m = '#efe6d2', kieu = 'tron', n = 16, be = 1 } = {}) {
    const b = be ? r * .55 : 0, mu = kieu === 'corinth' ? r * 2.3 : kieu === 'ionic' ? r * 1.1 : r * .7, y1 = y + h - mu; if (be) this.hop(this.F(x, z), 0, y, 0, r * 2.7, b * .55, r * 2.7, m); const T = [[r * 1.28, y + b * .55], [r * 1.3, y + b * .8], [r * 1.08, y + b * .95], [r, y + b * 1.25], [r * .985, y + h * .4], [r * .85, y1 - r * .12], [r * .96, y1 - r * .06], [r * .96, y1], [r * .86, y1 + .01]];
    if (kieu === 'corinth') T.push([r * .92, y1 + mu * .3], [r * 1.12, y1 + mu * .34], [r * .98, y1 + mu * .38], [r * 1.02, y1 + mu * .62], [r * 1.3, y1 + mu * .68], [r * 1.1, y1 + mu * .72], [r * 1.34, y1 + mu * .88]); else if (kieu === 'ionic') T.push([r * 1.0, y1 + mu * .4], [r * 1.12, y1 + mu * .7]); else T.push([r * 1.02, y1 + mu * .3], [r * 1.25, y1 + mu * .7]);
    for (let i = 1; i < T.length; i++) this.tru(x, z, T[i - 1][1], T[i][1], T[i - 1][0], T[i][0], n, m, this.d, 0); this.hop(this.F(x, z), 0, y + h - mu * .16, 0, r * 2.75, mu * .16, r * 2.75, m); if (kieu !== 'tron') for (const [a, b2] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = kieu === 'ionic' ? .95 : .98; this.tru(x + a * r * q, z + b2 * r * q, y + h - mu * (kieu === 'ionic' ? .78 : .36), y + h - mu * .16, r * .30, r * .34, 8, m, this.d, 0); }
  }
  // trụ dẹt áp tường: a tâm, w rộng, d nhô
  cotDet(f, a, y, h, w, d, m, { h0 = 0, be = .35, mu = .4 } = {}) { this.hop(f, a, y, h0 + d / 2, w, h, d, m); if (be) this.hop(f, a, y, h0 + d / 2 + .03, w + .14, be, d + .1, m); if (mu) { this.hop(f, a, y + h - mu, h0 + d / 2 + .03, w + .1, mu * .35, d + .08, m); this.hop(f, a, y + h - mu * .4, h0 + d / 2 + .05, w + .2, mu * .4, d + .16, m); } }
  // lan can con tiện đá: P tuyến [[x, z]...], buoc giữa các con tiện, tru: khoảng trụ
  lanTru(P, y, h = 1, m = '#ece4d2', { buoc = .34, tru = 3.4, va = 1 } = {}) { for (let i = 1; i < P.length; i++) { const f = this.T(P[i - 1], P[i]), L = f.L, nt = max(1, round(L / tru)); this.hop(f, L / 2, y, 0, L, h * .14, .26, m); this.hop(f, L / 2, y + h * .86, 0, L, h * .14, .3, m); for (let j = 0; j <= nt; j++) if (j < nt || i === P.length - 1) this.hop(f, L * j / nt, y, 0, .36, h * 1.04, .36, m); for (let j = 0; j < nt; j++) { const a0 = L * j / nt + .2, a1 = L * (j + 1) / nt - .2, q = max(1, floor((a1 - a0) / buoc)); for (let e = 0; e < q; e++) { const p = f(a0 + (a1 - a0) * (e + .5) / q, 0, 0); let T = [[.05, .14], [.085, .3], [.045, .5], [.065, .72], [.05, .86]]; for (let s = 1; s < T.length; s++) this.tru(p[0], p[2], y + h * T[s - 1][1], y + h * T[s][1], T[s - 1][0], T[s][0], 6, m, this.d, 0); } } if (va) this.r.push([P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], y - .2, y + h]); } }
  // trán tường tam giác: a tâm, y chân, w rộng, h cao, d dày
  tran(f, a, y, w, h, d, m, { h0 = 0, go = .28 } = {}) { this.mang(f, [[a - w / 2, y], [a + w / 2, y], [a, y + h]], [], h0 + d * .5, m); for (const e of [-1, 1]) this.th(f(a + e * (w / 2 + go), y + go * .3, h0 + d / 2), f(a, y + h + go * .5, h0 + d / 2), d + .1, go, m); this.th(f(a - w / 2 - go, y, h0 + d / 2), f(a + w / 2 + go, y, h0 + d / 2), d + .14, go, m); }
  // ---------- vách kính ----------
  exv(q, o) { return { q, kd: [(o.nep ?? .1) / 2, o.san ?? .9, o.hat ?? .3, o.sang ?? .35], kc: mau(o.khung || '#c9cdcc'), kr: typeof o.roi === 'function' ? o.roi(q[1]) : o.roi || 0, color: mau(o.m || '#3f5763') }; } // roi: số, hoặc hàm theo cao (khi y0 = 0)
  // vách phẳng giữa A (trái) và B (phải); o: rộng ô, t: cao tầng, nep bề rộng nẹp đứng, san cao băng sàn, khung màu khung, m sắc kính, sang tỉ lệ phòng sáng đêm, hat hạt
  vach(A, B, y0, y1, o = {}) { const f = this.T(A, B), n = max(1, round(f.L / (o.o || 1.5))), w = f.L / n, t = o.t || 3.9, gb = this.v, P = [[0, y0], [f.L, y0], [f.L, y1], [0, y1]].map(([a, y]) => { const p = f(a, y, o.h || 0); return gb.v(p[0], p[1], p[2], f.n[0], 0, f.n[1], this.exv([a, y - (o.y0 ?? y0), w, t], o)); }); gb.quad(...P); return f; }
  vachVong(R, y0, y1, o = {}) { R = vongNgoai(R); for (let i = 0; i < R.length; i++) { const A = R[i], B = R[(i + 1) % R.length]; if (hypot(B[0] - A[0], B[1] - A[1]) > .05) this.vach(A, B, y0, y1, { ...o, hat: (o.hat ?? .3) + i * .071 }); } }
  // thân cong: L [{ y, R vòng cùng số điểm }...] từ dưới lên; pháp tuyến mượt trừ góc gắt hơn goc rad
  than(L, o = {}) { const N = L[0].R.length, gb = this.v, W = L.map(l => { const R = vongNgoai(l.R); let s = 0; const c = [0]; for (let i = 0; i < N; i++) { const a = R[i], b = R[(i + 1) % N]; s += hypot(b[0] - a[0], b[1] - a[1]); c.push(s); } return { y: l.y, R, c, s }; }), S0 = max(...W.map(w => w.s)), ow = S0 / round(S0 / (o.o || 1.5)), goc = cos(o.goc ?? .6); for (let j = 1; j < W.length; j++) { const A = W[j - 1], B = W[j], dy = B.y - A.y; for (let i = 0; i < N; i++) { const i1 = (i + 1) % N, E = [[A.R[i], A.R[i1]], [B.R[i], B.R[i1]]], nrm = (R, k, e) => { const N1 = (p, q) => { const l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, n0 = N1(R[i], R[i1]), n1 = k === i ? N1(R[(i + N - 1) % N], R[i]) : N1(R[i1], R[(i + 2) % N]); return n0[0] * n1[0] + n0[1] * n1[1] > goc ? [(n0[0] + n1[0]) / 2, (n0[1] + n1[1]) / 2] : n0; };
    const v = (w, k, jj) => { const R = w.R, p = R[k % N], n = nrm(R, k % N), q = (w === A ? B : A).R[k % N], d = ((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1]) * (w === A ? 1 : -1), l = hypot(n[0], -d / dy, n[1]) || 1; return gb.v(p[0], w.y, p[1], n[0] / l, -d / dy / l, n[1] / l, this.exv([S0 * (k === N || (k === i1 && i1 === 0) ? 1 : (jj ? w.c[k] : w.c[k]) / w.s), w.y - (o.y0 ?? W[0].y), ow, o.t || 3.9], o)); }; void E; gb.quad(v(A, i, 0), v(A, i + 1, 0), v(B, i + 1, 1), v(B, i, 1)); } } }
  // ---------- nền, nước ----------
  // lát: R vòng (lo: lỗ), y, kiểu NLAT.*, màu, F hướng lát [ux, uz]
  lat(R, y, k, m, { lo = [], u = [1, 0] } = {}) { const gb = this.n, v2 = r => r.map(p => new THREE.Vector2(p[0], p[1])), o = v2(R), hs = lo.map(v2), tr = THREE.ShapeUtils.triangulateShape(o, hs), A = o.concat(...hs), col = typeof m === 'string' ? mau(m) : m, id = A.map(p => gb.v(p.x, y, p.y, 0, 1, 0, { q: [p.x * u[0] + p.y * u[1], -p.x * u[1] + p.y * u[0]], kt: k, color: col })); for (const t of tr) { const [a, b, c] = t.map(i => A[i]), s = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (s > 0) gb.i.push(id[t[0]], id[t[2]], id[t[1]]); else gb.i.push(id[t[0]], id[t[1]], id[t[2]]); } }
  // hình chữ nhật lát trong khung f: a0..a1 dọc, h0..h1 ngang
  latO(f, a0, a1, h0, h1, y, k, m) { this.lat([[a0, h0], [a1, h0], [a1, h1], [a0, h1]].map(([a, h]) => { const p = f(a, y, h); return [p[0], p[2]]; }), y, k, m, { u: [f.ux, f.uz] }); }
  nuoc(R, y, m = '#2f4a4a', lo = []) { this.K.fillPoly(this.s, [R, ...lo], y, { color: mau(m) }); }
  // tia nước: L [[x, y, z, cao, rộng = .06, lệch x = 0, lệch z = 0]...]; lệch là quãng ngang nước rơi xa gốc
  phun(L) { const gb = this.p, n = 9; for (const [x, y, z, h, w = .06, dx = 0, dz = 0] of L) { const vy = Math.sqrt(2 * 9.81 * h), T = 2 * vy / 9.81, ph = (x * 12.9 + z * 78.2) % 1, id = []; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) id.push(gb.v(x, y + h * .5, z, 0, 1, 0, { aP: [x, y, z, ph], aV: [dx / T, vy, dz / T, w], aT: [i / n, e] })); for (let i = 0; i < n; i++) gb.quad(id[i * 2], id[i * 2 + 1], id[i * 2 + 3], id[i * 2 + 2]); } }
  // ---------- chữ, ảnh ----------
  // đặt ảnh ten lên mặt tường f, tâm a, chân y, nhô h, rộng w (cao tự theo tỉ lệ nếu bỏ hh); s sáng đêm 0..2; m nhân màu
  chu(f, a, y, h, w, ten, { hh, s = 1, m = '#ffffff', hai = 0 } = {}) { const M = tamCua(ten); xepBang(this.K, M); const { AW, AH } = M, o = M.ANH.get(ten), q = M.BANG.get(ten); if (!o) return console.error('thiếu bảng chữ', ten); const H = hh ?? w * q.h / q.w, [X, Y, w0, h0] = o, U0 = X / AW, U1 = (X + w0) / AW, V0 = 1 - (Y + h0) / AH, V1 = 1 - Y / AH, n = f.n || [-f.uz, f.ux], gb = [this.cc, this.cd, this.ce][M.k], P = [[-w / 2, 0, U0, V0], [w / 2, 0, U1, V0], [w / 2, H, U1, V1], [-w / 2, H, U0, V1]].map(([b, c, u, v]) => { const p = f(a + b, y + c, h); return gb.v(p[0], p[1], p[2], n[0], 0, n[1], { uv: [u, v], color: mau(m), sg: s }); }); gb.quad(...P); void hai; }
  // ảnh nằm ngang (hoa văn sàn, logo): tâm x, z, hướng u, rộng w, dài l
  chuNam(x, z, y, w, l, ten, { u = [1, 0], s = 0, m = '#ffffff' } = {}) { const M = tamCua(ten); xepBang(this.K, M); const { AW, AH } = M, o = M.ANH.get(ten); if (!o) return console.error('thiếu bảng chữ', ten); const [X, Y, w0, h0] = o, gb = [this.cc, this.cd, this.ce][M.k], P = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => gb.v(x + u[0] * a * w / 2 - u[1] * b * l / 2, y, z + u[1] * a * w / 2 + u[0] * b * l / 2, 0, 1, 0, { uv: [(X + (a + 1) / 2 * w0) / AW, 1 - (Y + (b + 1) / 2 * h0) / AH], color: mau(m), sg: s })); gb.quad(...P); }
  // cờ đỏ sao vàng treo cột: chân (x, z), cao h, lá rộng w, hướng bay u
  cotCo(x, z, y, h, w = 2.4, u = [.9, .43]) { this.tru(x, z, y, y + h, .06, .035, 6, '#d9dbd9'); this.tru(x, z, y + h, y + h + .12, .07, .02, 6, '#d8b24a'); const f = this.F(x, z, u[0], u[1]); this.chu(f, w / 2 + .05, y + h - w * .667 - .1, 0, w, 'q1-co', { s: .25 }); }
  // ---------- đèn LED ----------
  exl(q, o) { const a = mau(o.m || '#ffe2b0'); return { q, lk: [o.k ?? 0, o.pha ?? 0, o.nhip ?? 6, o.s ?? 1.6], col: a, m2: o.m2 ? mau(o.m2) : a }; }
  // mảng LED trên mặt tường f: a0..a1, y0..y1, nhô h. o: { k LEDK.*, m màu, m2 màu hai, nhip giây một vòng, pha 0..1, s độ sáng 0,5..4 }
  led(f, a0, a1, y0, y1, h = .06, o = {}) { const n = f.n || [-f.uz, f.ux], gb = this.e; gb.quad(...[[a0, y0], [a1, y0], [a1, y1], [a0, y1]].map(([a, y]) => { const p = f(a, y, h); return gb.v(p[0], p[1], p[2], n[0], 0, n[1], this.exl([a, y], o)); })); }
  // dải LED theo đường gấp trong không gian [[x, y, z]...], thanh vuông cạnh w: viền mái, viền cột, dây cáp
  ledDai(P, w = .12, o = {}) { let d = 0; const gb = this.e; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], L = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (L < 1e-3) continue; const D = [(q[0] - p[0]) / L, (q[1] - p[1]) / L, (q[2] - p[2]) / L], h = hypot(D[0], D[2]), S = h > .02 ? [-D[2] / h, 0, D[0] / h] : [1, 0, 0], N = [D[1] * S[2] - D[2] * S[1], D[2] * S[0] - D[0] * S[2], D[0] * S[1] - D[1] * S[0]], r = w / 2, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [0, 1, 2].map(k => (S[k] * a + N[k] * b) * r)), M = [N, S.map(v => -v), N.map(v => -v), S]; for (let j = 0; j < 4; j++) { const a = C[j], b = C[(j + 1) & 3], n = M[j], v = (e, c, u) => gb.v(e[0] + c[0], e[1] + c[1], e[2] + c[2], ...n, this.exl([u, e[1]], o)), I = [v(p, a, d), v(q, a, d + L), v(q, b, d + L), v(p, b, d)], cr = [(q[1] - p[1]) * (b[2] - a[2]) - (q[2] - p[2]) * (b[1] - a[1]), (q[2] - p[2]) * (b[0] - a[0]) - (q[0] - p[0]) * (b[2] - a[2]), (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0])]; cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0 ? gb.quad(...I) : gb.quad(...I.reverse()); } d += L; } }
  ledVong(R, y, w, o) { const P = R.map(p => [p[0], y, p[1]]); this.ledDai([...P, P[0]], w, o); }
  // ---------- lối đi được trên cao: a, b điểm đầu cuối, cao h0 h1, nửa bề rộng hw ----------
  san(a, b, h0, h1, hw) { this.sd.push([a, b, h0, h1, hw]); }
  // bậc thềm trước mặt tường f: từ chân ngoài h1 (thấp) vào h0 (cao), rộng a0..a1, cao từ y0 lên y1; đi được
  bac(f, a0, a1, h0, h1, y0, y1, m, { n = max(1, round((y1 - y0) / .16)), k = 5 } = {}) { const s = (h1 - h0) / n, dy = (y1 - y0) / n; for (let i = 0; i < n; i++) { const Y = y0 + dy * (i + 1), H1 = h1 - s * i, A = f(a0, 0, 0), B = f(a1, 0, 0), g = this.T([A[0], A[2]], [B[0], B[2]]), R = [[0, h0], [g.L, h0], [g.L, H1], [0, H1]].map(([a, h]) => { const p = g(a, 0, h); return [p[0], p[2]]; }); if (i === n - 1) this.san2(R, Y, m, k); else this.san2([[0, H1 - s], [g.L, H1 - s], [g.L, H1], [0, H1]].map(([a, h]) => { const p = g(a, 0, h); return [p[0], p[2]]; }), Y, m, k); this.mang(g, [[0, Y - dy], [g.L, Y - dy], [g.L, Y], [0, Y]], [], H1, m, k); for (const e of [0, 1]) { const Q = e ? this.T([R[1][0], R[1][1]], [R[2][0], R[2][1]]) : this.T([R[3][0], R[3][1]], [R[0][0], R[0][1]]); this.mang(Q, [[0, Y - dy], [Q.L, Y - dy], [Q.L, Y], [0, Y]], [], 0, m, k, undefined, e ? 1 : 1); this.mang(Q, [[0, Y - dy], [Q.L, Y - dy], [Q.L, Y], [0, Y]], [], 0, m, k); } }
    // mặt đi được chia dải hẹp: đầu mỗi đoạn là nửa hình tròn, để một dải rộng thì phình ra tận lòng đường; phía trong thềm vẫn phủ sâu như nửa hình tròn cũ
    const W = (a1 - a0) / 2, c = max(1, ceil(W / .6)), w = W / c, d = h1 > h0 ? -1 : 1, P = (a, h) => { const p = f(a, 0, h); return [p[0], p[2]]; };
    for (let i = 0; i < c; i++) { const a = a0 + w * (2 * i + 1), V = Math.sqrt(max(0, W * W - (a - (a0 + a1) / 2) ** 2)); this.san(P(a, h1), P(a, h0), y0, y1, w); if (c > 1 && V > w * 1.5) this.san(P(a, h0 + d * w), P(a, h0 + d * (V - w * .4)), y1, y1, w); } }
  *xong() { const q = yield* super.xong(); for (const [g, m, bong, nhan] of [[this.t, TUONG, 1, 1], [this.v, VACH, 1, 1], [this.n, LAT, 0, 1], [this.s, NUOC, 0, 1], [this.cc, CHU, 0, 0], [this.cd, CHU2, 0, 0], [this.ce, CHU3, 0, 0], [this.e, LED, 0, 0], [this.p, TIA, 0, 0]]) if (g.i.length) { const o = new THREE.Mesh(yield* geoDan(g), m); o.castShadow = !!bong; o.receiveShadow = !!nhan; if (m === TIA) o.geometry.boundingSphere.radius += 6; q.o.add(o); } return q; }
}

/* ---------- mốc hai bản ---------- */
const DA_SAN = new Set();
// Một mẫu ẩn cho mỗi vật liệu riêng để khoi.js biên dịch sẵn lúc tải, không khựng khi lại gần
let coMau = false; const mauAn = K => { const G = new THREE.Group(), b = new Q1(K), f = b.F(0, 0), y = -95; G.name = 'mau-q1'; G.visible = false; b.mang(f, [[0, y], [.1, y], [.1, y + .1]], [], 0, '#888'); b.vach([0, 0], [.2, 0], y, y + .1); b.lat([[0, 0], [.1, 0], [.1, .1]], y, 0, '#888'); b.nuoc([[0, 0], [.1, 0], [.1, .1]], y); b.chu(f, 0, y, 0, .1, 'q1-trang'); b.phun([[0, y, 0, .1]]); b.led(f, 0, .1, y, y + .1); for (const [g, m, bong] of [[b.t, TUONG, 1], [b.v, VACH, 1], [b.n, LAT, 0], [b.s, NUOC, 0], [b.cc, CHU, 0], [b.e, LED, 0], [b.p, TIA, 0]]) { const o = new THREE.Mesh(g.geo(), m); o.castShadow = !!bong; o.receiveShadow = m !== TIA && m !== CHU; G.add(o); } return G; };
export function moc(DS, id, x, z, r, fx, fg, { doi } = {}) {
  let X = null; const an = v => { if (X) X.visible = v; };
  DS.push({ id, x, z, r,
    xa(K) { const o = []; if (!coMau) { coMau = true; o.push(mauAn(K)); } if (fx) { const b = new Q1(K); if (doi) b.doi = doi; const v = fx(b, K); if (v?.next) lien(v); X = new THREE.Group(); X.name = 'xa-' + id; for (const [g, m] of [[b.d, K.mat.dmat], [b.v, VACH], [b.t, TUONG], [b.e, LED], [b.cc, CHU], [b.cd, CHU2], [b.ce, CHU3]]) if (g.i.length) { const q = new THREE.Mesh(g.geo(), m); q.matrixAutoUpdate = false; X.add(q); } X.matrixAutoUpdate = false; o.push(X); } return o; },
    *gan(K) { const b = new Q1(K), v = fg(b, K); if (v?.next) yield* v; yield* nghi(); if (!DA_SAN.has(id)) { DA_SAN.add(id); for (const s of b.sd) sanDi(...s); } const q = yield* b.xong(); q.o.name = 'gan-' + id; q.o.traverse(o => { o.matrixAutoUpdate = false; }); q.o.addEventListener('added', () => an(false)); q.o.addEventListener('removed', () => an(true)); return q; } });
}
