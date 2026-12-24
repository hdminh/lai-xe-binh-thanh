// Lòng hầm sông Sài Gòn (Thủ Thiêm) và ánh sáng trong mọi hầm kín của quận 2.
// Dựng một lần ở luồng chính theo đúng tim đường, cao độ, bề rộng trong W.roads (cạnh t = 5), nên đường đổi thì hầm đổi theo.
// Hình dạng theo ảnh báo chí 2012-2022: mỗi chiều MỘT lòng hầm chung, bên trái hai làn ô tô, bên phải (sát tường ngoài) một làn xe máy,
// ngăn bằng gờ thấp cắm cọc nhựa cam sọc trắng; tường ốp tấm sáng màu tới khoảng 3 m, trên là bê tông trần; đèn pha LED trắng gắn hai bên ngay trên mép ốp;
// quạt phản lực treo ba cái một hàng; biển thoát hiểm xanh hai mặt nhô ra khỏi tường; cửa thoát hiểm ở tường ngoài. Mặt đường là tấm bê tông xi măng.
// Nắng, bóng cây, mưa bị chặn trong shader chung (doHam, denHam ở materials.js); file này chỉ điền số cho nó.
import * as THREE from '../three.js';
import { W, clamp, lerp, hash } from '../data.js';
import { U, patch } from '../materials.js';
import { GBTho as GB, HAM_RIENG } from '../ground.js';
import { HAM, TRU_HAM, vomHam as vom } from './moc/cau.js';
import { SANG_NGAM, GA_NGAM, NHOM_NGAM, duoiMai } from './moc/tuyen-ngam.js';

const BUOC = 6, KHUC = 20; // một mặt cắt mỗi 6 m, một lưới mỗi 20 mặt cắt
const GO = .3, LE = .24, RGO = .55, RLE = .8; // cao gờ trong, cao lối đi bộ, rộng gờ trong, rộng lối đi bộ
const OP = 3.1, TU = 4.75, TRAN = 5.5, VAT = 1.2, HDEN = 3.72, DDEN = 6; // đỉnh tấm ốp, chân vát, trần, bề ngang vát, cao đèn, khoảng cách đèn
const QUAT = [.17, .8]; // hai hàng quạt mỗi chiều, theo tỉ lệ chiều dài
const DD = DDEN.toFixed(1), HD = HDEN.toFixed(2);

// ---------- vật liệu ----------
// Ánh sáng trong lòng hầm: hai dãy đèn pha ở (o = vW.x, vW.y ; cao HDEN) chiếu xuống giữa đường, cộng ánh hắt lại và ánh trời lọt vào miệng hầm
const HF = `varying vec4 vS,vW;varying vec3 vL,vN;varying float vD;uniform vec3 uTroi;
float dayDen(float s,float o,float h,vec3 n){float E=0.,mo=1.-smoothstep(1.2,3.,fwidth(s));for(int i=0;i<2;i++){float a=i==0?1.:-1.;vec2 l=vec2((i==0?vW.x:vW.y)-o,${HD}-h);float r=max(length(l),.25);l/=r;float ph=max(0.,dot(l,vec2(-.6*a,.8))),nl=max(0.,dot(n.yz,l))+.42*abs(n.x);E+=nl*pow(ph,.7)/(r+1.1)*(1.+mo*.85*exp(-r*.42)*cos(6.2832*s/${DD}));}return E;}
float soiDen(vec3 r,float ro,float s,float o,float h){float I=0.;float m=dot(r.yz,r.yz)+1e-4;for(int i=0;i<2;i++){vec2 l=vec2((i==0?vW.x:vW.y)-o,${HD}-h);float t=dot(l,r.yz)/m;if(t<.3)continue;float sg=ro*t+.11,g=length(l-r.yz*t),sh=s+r.x*t,ds=abs(fract(sh/${DD}+.5)-.5)*${DD};float b=mix(exp(-ds*ds/(sg*sg*1.6)),min(1.,sg*2.2/${DD}),smoothstep(${DD}*.18,${DD}*.42,sg));I+=exp(-g*g/(sg*sg))*b*min(1.,.18/(sg*sg));}return I;}
vec3 trongHam(vec3 c,vec3 n,float bong,float ro){float s=vS.x,o=vS.y,h=vS.z;vec3 V=normalize(vWP-cameraPosition),v=vec3(dot(V.xz,vW.zw),dot(V.xz,vec2(-vW.w,vW.z)),V.y);
float E=dayDen(s,o,h,n)*3.1+.15+.05*n.z*(1.-h/6.);float tr=1./(1.+vD*vD/42.)*(.55+.35*n.z);vec3 L=vec3(.90,.98,1.09)*E*uHamS.y*(1.+uHamS.w*.8*exp(-vD/40.));vec3 k=c*(L+uTroi*tr);
if(bong>0.){vec3 r=reflect(v,n);float f=.05+.95*pow(1.-max(0.,-dot(v,n)),5.);k+=vec3(.93,.985,1.06)*uHamS.y*bong*f*soiDen(r,ro,s,o,h)*20.+uTroi*bong*f*exp(-vD/30.)*.35;}
return mix(vec3(.19,.185,.17)*uHamS.y,k,exp(-distance(vWP,cameraPosition)*.0011));}
`;
const uTroi = { value: new THREE.Vector3() };
// vS: (dọc hầm, ngang so với tim làn ô tô (+ phía ngoài), cao trên mặt đường, loại); vW: (hai dãy đèn theo o, hướng chạy x, z); vL: (mép trong, giữa gờ cọc, mép ngoài); vD: cách miệng gần nhất
const VP = 'attribute vec4 aS,aW;attribute vec3 aL;attribute float aD;varying vec4 vS,vW;varying vec3 vL,vN;varying float vD;', VV = 'vS=aS;vW=aW;vL=aL;vD=aD;vN=normal;';
const mVo = patch(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), {
  key: 'q2ham', uniforms: { uTroi }, vPars: VP, vert: VV, fPars: HF + 'float vach(float d,float w,float f){return 1.-smoothstep(w*.5-f*.5,w*.5+f*.5,abs(d));}float khe(float x,float w,float f){return (1.-smoothstep(w*.5,w*.5+max(f,.004),x))*min(1.,w*2.5/max(f,.001));}\n',
  color: `{float s=vS.x,o=vS.y,h=vS.z,kk=floor(vS.w+.5),fs=fwidth(s),fo=fwidth(o),fh=fwidth(h);vec3 n=normalize(vN),c=vec3(.4);float bong=0.,ro=.1;
if(kk<.5){ // mặt đường: tấm bê tông 5 m, vệt bánh xe, dầu rỏ giữa làn, bụi sát mép, vạch trắng liền
 float xm=step(vL.y,o),la=xm>.5?o-(vL.y+vL.z)*.5:abs(o)+vL.x*.5,tam=floor(s/5.),lan=xm>.5?2.:step(0.,o),v1=fbm(vec2(s*.11,o*.5)),v2=vn(vec2(s*5.,o*13.)),v3=vn(vec2(s*.6,o*2.2));
 c=vec3(.345,.332,.308)*(.74+.42*v1+.12*v2);float hh=h21(vec2(tam,lan)+3.);c*=.93+.13*hh;if(hh>.93)c=mix(c,vec3(.46,.45,.425),.55); // vài tấm mới đổ lại
 float dj=(.5-abs(fract(s/5.)-.5))*5.;c*=1.-.5*khe(dj,.022,fs);c*=1.-.45*khe(min(abs(o),abs(o-vL.y+.38)),.014,fo);
 c*=1.-(xm>.5?.0:.20)*exp(-pow((abs(la)-.76)/.24,2.))*(.6+.6*v1);c*=1.-(xm>.5?.26:.15)*exp(-la*la/(xm>.5?.5:.09))*(.5+.8*v3);
 float m=min(o-vL.x,min(vL.z-o,abs(o-vL.y)-.12));c=mix(c,vec3(.27,.235,.185)*(.7+.5*v2),(1.-smoothstep(0.,.55,m))*(.35+.5*v3)*.7);
 float w=max(max(vach(o-vL.x-.28,.12,fo),xm>.5?0.:vach(o,.13,fo)),max(vach(o-vL.y+.42,.12,fo),vach(o-vL.z+.3,.12,fo)));c=mix(c,vec3(.70,.69,.64),w*(.62+.3*v2)*smoothstep(.12,.34,v3+.12));bong=.6*(1.-.55*v3);ro=.11;float gan=1.-smoothstep(3.,16.,distance(vWP,cameraPosition));
 {float u=floor(s/19.),g=h21(vec2(u,lan+11.));if(g>.52){float ds=s-(u+.35+.3*h21(vec2(u,3.)))*19.-(g-.76)*7.*o-1.5*(vn(vec2(o*1.1,u))-.5)-.35*(vn(vec2(o*5.5,u+9.))-.5),rw=.018+.045*vn(vec2(o*1.9,u+5.));c=mix(c,vec3(.50,.485,.45)*(.8+.4*v2),.72*(1.-smoothstep(rw,rw+max(fs,.012),abs(ds)))*smoothstep(.22,.42,vn(vec2(o*.8,u+2.))+.12));}} // vết nứt trám keo sáng màu chạy chéo ngang làn (ảnh 2012)
 {float mr=1.-smoothstep(.22,.5,fs/.045);if(mr>0.)c*=1.-.20*mr*smoothstep(.16,.02,abs(fract(s/.045)-.5));} // rãnh ngang chống trượt, chỉ thấy khi nhìn gần
 if(gan>0.)c*=1.+gan*(.22*(vn(vec2(s*47.,o*51.))-.5)+.20*(vn(vec2(s*19.,o*5.))-.5)-.10*smoothstep(.62,.8,vn(vec2(s*8.,o*9.))));}
else if(kk<1.5){ // gờ, lối đi bộ bê tông; mặt đứng gờ trong có đoạn mũi tên đỏ nền đen
 float v=fbm(vec2(s*.5,o*2.+h*3.));c=vec3(.40,.385,.35)*(.62+.55*v);c*=1.-.45*khe((.5-abs(fract(s/1.5)-.5))*1.5,.02,fs);if(n.z<.5){c=mix(c,vec3(.2,.17,.13),smoothstep(.2,0.,h)*.6);
  if(o<0.){float q=mod(s,24.);if(q<4.2){float u=fract(q/.7),z=abs(h-.16)/.13;c=mix(vec3(.025),vec3(.62,.05,.03),step(abs(u-.62+z*.34),.16)*step(z,1.));}}}}
else if(kk<2.5){ // tấm ốp thép sơn sáng, rộng 1,15 m, có nẹp đứng
 float p=floor(s/1.15),x=(.5-abs(fract(s/1.15)-.5))*1.15,hp=h21(vec2(p,o>0.?7.:1.)),bui=fbm(vec2(s*.8,h*.7+hp*9.));c=vec3(.735,.735,.715)*(.95+.07*hp);c=mix(c,vec3(.50,.47,.41),.20*bui+.30*smoothstep(1.1,.25,h)*(.4+bui)+.12*smoothstep(2.5,3.1,h));
 float ch=vn(vec2(s*7.,h*.35+hp*5.));c*=1.-.10*smoothstep(.62,.9,ch);float mo=1.-smoothstep(.2,.7,fs);c*=1.-.55*khe(abs(x-.03),.012,fs)*mo;c*=1.+.10*mo*(1.-smoothstep(.02,.03,x));c*=1.-.30*khe(abs(h-3.07),.02,fh);
 n=normalize(n+vec3((hp-.5)*.022+(vn(vec2(s*2.1,h*.5+hp*30.))-.5)*.05,0.,(h21(vec2(p,3.))-.5)*.018));bong=.95;ro=.03;}
else if(kk<4.5){ // 3 bê tông trần phía trên ốp và chỗ vát, 4 trần: đen dần vì khói bụi
 float a=kk<3.5?h*1.3:o,v=fbm(vec2(s*.35,a*.8)),w=vn(vec2(s*2.7,a*.4+4.));c=vec3(.335,.315,.28)*(.55+.62*v);c*=1.-.35*smoothstep(.55,.85,w)*(kk<3.5?1.:.3);c*=1.-.42*khe((.5-abs(fract(s/2.4)-.5))*2.4,.02,fs)*step(.3,h21(vec2(floor(s/2.4+.5),1.)));
 if(kk<3.5)c*=1.-.35*khe(abs(fract(h/1.2+.1)-.5)*1.2,.02,fh);else{c*=.62;float cn=floor(s/11.),ch=h21(vec2(cn,5.)),cw=o-ch*17.+4.+.35*(vn(vec2(s*.5,cn))-.5);c=mix(c,vec3(.36,.35,.32),.55*step(.62,h21(vec2(cn,9.)))*vach(cw,.09,fo)*smoothstep(.25,.6,vn(vec2(s*1.7,3.))));c*=1.-.8*vach(o-1.1,.07,fo);} // vết trám nứt, ống dây chạy dọc
 float dk=abs(mod(s,92.5)-46.);c*=1.-.6*khe(dk,.12,fs);} // khe nối đốt hầm dìm dài 92,5 m
else if(kk<5.5)c=vec3(.07,.068,.064)*(.8+.4*vn(vec2(s*3.,h*9.))); // máng cáp
else c=vec3(.42,.40,.36)*(.6+.5*fbm(vec2(o*.6,h*.7))); // mặt sau vòm miệng hầm
diffuseColor.rgb=trongHam(c,n,bong,ro);}`
});
// biển, cửa, tủ: ảnh ghép; aE: tự phát sáng (0 = chỉ nhận ánh đèn)
const mBien = patch(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false, alphaTest: .5 }), {
  key: 'q2hamb', vPars: 'attribute float aE;varying float vE;varying vec3 vN;', vert: 'vE=aE;vN=normal;', fPars: 'varying float vE;varying vec3 vN;',
  color: 'diffuseColor.rgb*=vE*uHamS.y+(gHam>0.?denHam(vN)*(1.-.8*min(1.,vE)):vec3(.5));'
});
// vật rải nhân bản: cọc tách làn, đèn pha, quạt. part 1: mặt đèn; bat 0 tắt, 1 luôn sáng, 2 chỉ sáng ban ngày (đoạn gần miệng)
const mVat = patch(new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0 }), {
  key: 'q2hamv', vPars: 'attribute vec3 col;attribute float part,bat;varying vec3 vC;varying float vP;', vert: 'vC=col;vP=part>.5?part+bat*10.:0.;', fPars: 'varying vec3 vC;varying float vP;',
  color: '#ifdef USE_INSTANCING_COLOR\ndiffuseColor.rgb=vC*vColor.rgb;\n#else\ndiffuseColor.rgb=vC;\n#endif\n',
  emis: 'if(vP>.5){float b=vP<5.?0.:vP<15.?1.:uHamS.w;totalEmissiveRadiance+=vec3(.93,.98,1.06)*uHamS.y*(.05+13.*b);}'
});
// bóng tiếp đất của xe và vệt đèn hậu soi lên tấm ốp
const mBong = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){vec2 q=1.-smoothstep(vec2(.66,.45),vec2(1.),abs(v));gl_FragColor=vec4(0.,0.,0.,.72*q.x*q.y);}' });
const mSoi = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: U.uHamS }, vertexShader: 'varying vec2 v;varying vec3 c;void main(){v=uv*2.-1.;c=instanceColor;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;varying vec3 c;uniform vec4 k;void main(){float a=exp(-dot(v,v)*4.)-.018;if(a<0.)discard;gl_FragColor=vec4(c*k.y*a,1.);}' });

// ---------- ảnh ghép biển và cửa (vẽ lại theo ảnh, 1024 x 512) ----------
const O_ = { thoat: [0, 0, 112, 256], cua: [116, 0, 200, 400], tu: [320, 0, 200, 288], sos: [524, 0, 96, 256], n60: [624, 0, 128, 128], n40: [756, 0, 128, 128], xemay: [888, 0, 128, 128], cam: [624, 132, 128, 128], oto: [756, 132, 128, 128], hai: [888, 132, 128, 128], giam: [624, 264, 200, 128], den: [828, 264, 32, 32], xam: [864, 264, 32, 32], cam2: [900, 264, 32, 32], do: [936, 264, 32, 32], toi: [116, 404, 100, 100], batden: [320, 292, 300, 120] };
function anhGhep() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), o = (k, f) => { const [x, y, w, h] = O_[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, F = (m, ...r) => { g.fillStyle = m; g.fillRect(...r); }, chu = (t, x, y, co, m, d = 700) => { g.fillStyle = m; g.font = `${d} ${co}px "Be Vietnam Pro",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); }, tron = (x, y, r, m) => { g.fillStyle = m; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.fillStyle = '#101113'; g.fillRect(0, 0, 1024, 512);
  o('thoat', (w, h) => { F('#14181a', 0, 0, w, h); F('#0fb04c', 8, 8, w - 16, h - 16); g.strokeStyle = g.fillStyle = '#f2fff4'; g.lineCap = g.lineJoin = 'round'; F('#f2fff4', 24, 24, 64, 88); g.fillStyle = '#0b8a3b'; tron(62, 40, 8, '#0b8a3b'); g.strokeStyle = '#0b8a3b'; g.lineWidth = 9; g.beginPath(); g.moveTo(57, 54); g.lineTo(50, 74); g.lineTo(64, 86); g.lineTo(58, 104); g.moveTo(50, 74); g.lineTo(42, 90); g.lineTo(30, 92); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(38, 66); g.lineTo(56, 56); g.lineTo(68, 68); g.lineTo(78, 62); g.stroke();
    g.strokeStyle = '#f2fff4'; g.lineWidth = 15; g.beginPath(); g.moveTo(24, 182); g.lineTo(84, 182); g.moveTo(60, 154); g.lineTo(88, 182); g.lineTo(60, 210); g.stroke(); });
  o('cua', (w, h) => { F('#3c3a36', 0, 0, w, h); F('#8b8a86', 10, 10, w - 20, h - 10); F('#7a7974', 16, 16, w - 32, h - 20); F('#0e8f7c', 26, 62, w - 52, 34); chu('LỐI THOÁT HIỂM', w / 2, 80, 16, '#fff', 800); F('#cfcfca', 26, 216, 12, 40); F('#cfcfca', 26, 232, 34, 8); F('#5a5954', 16, 372, w - 32, 28); F('#b9b8b2', w - 40, 22, 22, 6); });
  o('tu', (w, h) => { F('#4b4a46', 0, 0, w, h); F('#a9a8a3', 6, 6, w - 12, h - 12); F('#8f8e89', w / 2 - 1, 6, 3, h - 12); F('#b3201a', 16, 26, w - 32, 38); chu('PCCC', w / 2, 46, 27, '#fff', 800); tron(w / 2, 104, 22, '#b3201a'); tron(w / 2, 104, 12, '#d9d8d2'); F('#55544f', w / 2 - 14, 164, 6, 36); F('#55544f', w / 2 + 10, 164, 6, 36); });
  o('sos', (w, h) => { F('#e9ecec', 0, 0, w, h); F('#1d57a8', 6, 6, w - 12, 150); g.strokeStyle = '#fff'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(32, 46); g.quadraticCurveTo(28, 100, 66, 118); g.stroke(); g.lineWidth = 20; g.beginPath(); g.moveTo(34, 42); g.lineTo(38, 54); g.moveTo(58, 112); g.lineTo(70, 116); g.stroke(); chu('SOS', w / 2, 200, 38, '#c4201a', 800); });
  const led = (k, t) => o(k, (w, h) => { F('#0a0a0b', 0, 0, w, h); g.strokeStyle = '#ff2414'; g.lineWidth = 13; g.beginPath(); g.arc(w / 2, h / 2, 50, 0, 7); g.stroke(); chu(t, w / 2, h / 2 + 4, 54, '#fff3e4', 700); }); led('n60', '60'); led('n40', '40');
  const cam = (k, f) => o(k, (w, h) => { F('#0f1011', 0, 0, w, h); tron(w / 2, h / 2, 60, '#f3f3f0'); g.strokeStyle = '#c81e1a'; g.lineWidth = 13; g.beginPath(); g.arc(w / 2, h / 2, 53, 0, 7); g.stroke(); f(w, h); g.beginPath(); g.moveTo(w / 2 - 37, h / 2 - 37); g.lineTo(w / 2 + 37, h / 2 + 37); g.stroke(); });
  const xe2 = (m, x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = g.fillStyle = m; g.lineWidth = 5; g.lineCap = 'round'; for (const q of [-22, 22]) { g.beginPath(); g.arc(q, 12, 10, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-22, 12); g.lineTo(-6, 0); g.lineTo(12, 0); g.lineTo(22, 12); g.lineTo(14, -14); g.lineTo(6, -14); g.stroke(); g.fillRect(-20, -6, 24, 7); g.restore(); };
  cam('cam', (w, h) => xe2('#17181a', w / 2, h / 2, 1.05)); o('hai', (w, h) => { F('#0f1011', 0, 0, w, h); tron(w / 2, h / 2, 60, '#e02418'); F('#fff', w / 2 - 38, h / 2 - 10, 76, 20); });
  o('oto', (w, h) => { F('#1b55ad', 0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(24, 82); g.lineTo(24, 64); g.lineTo(38, 58); g.lineTo(48, 40); g.lineTo(84, 40); g.lineTo(94, 58); g.lineTo(106, 64); g.lineTo(106, 82); g.fill(); tron(44, 84, 10, '#fff'); tron(86, 84, 10, '#fff'); F('#1b55ad', 50, 46, 14, 12); F('#1b55ad', 68, 46, 14, 12); }); o('xemay', (w, h) => { F('#1b55ad', 0, 0, w, h); xe2('#fff', w / 2, h / 2, 1.5); });
  o('giam', (w, h) => { F('#0a0a0b', 0, 0, w, h); chu('GIẢM', w / 2, 42, 40, '#ffb35c', 700); chu('TỐC ĐỘ', w / 2, 90, 40, '#ffb35c', 700); }); F('#0c0d0e', ...O_.den); F('#55575a', ...O_.xam); F('#ff9a2e', ...O_.cam2); F('#ff2a18', ...O_.do); o('toi', (w, h) => F('#1a1917', 0, 0, w, h));
  o('batden', (w, h) => { F('#1f4f9c', 0, 0, w, 52); chu('BẬT ĐÈN CHIẾU GẦN', w / 2, 28, 26, '#fff', 800); F('#e8a21e', 0, 52, w, h - 52); chu('ĐI ĐÚNG LÀN ĐƯỜNG', w / 2, 88, 26, '#15161a', 800); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- tim đường ----------
const vuong = (H, x, z) => { const dx = x - H.goc[0], dz = z - H.goc[1]; return [dx * H.ra[0] + dz * H.ra[1], -dx * H.ra[1] + dz * H.ra[0]]; };
const luiMieng = (x, z) => { for (const H of Object.values(HAM || {})) { const [a, o] = vuong(H, x, z); if (Math.abs(a) < 8 && Math.abs(o) < 26) return { H, a }; } return null; };
// nối các cạnh liền nhau thành một chuỗi, để hầm bị cắt thành mấy cạnh thì vẫn là một lòng hầm
function chuoi(L) {
  const con = new Set(L), ra = []; while (con.size) { let e = [...con][0], n = 0; for (let q; n++ < 99 && (q = [...con].find(r => r !== e && r.b === e.a));) e = q; const C = []; while (e) { con.delete(e); C.push(e); const b = e.b; e = [...con].find(r => r.a === b); }
    const p = [], h = []; for (const q of C) q.p.forEach((v, i) => { if (i || !p.length) { p.push(v); h.push(q.h ? q.h[i] : 0); } }); const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); ra.push({ p, h, cum, len: cum.at(-1), w: Math.max(...C.map(q => q.w)), xm: !C[0].car && C[0].bike, e: C }); } return ra;
}
function lay(T, s) { const c = T.cum; s = clamp(s, 0, T.len); let lo = 1, hi = c.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < s) lo = m + 1; else hi = m; } const a = T.p[lo - 1], b = T.p[lo], l = c[lo] - c[lo - 1] || 1e-6, t = (s - c[lo - 1]) / l; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(T.h[lo - 1], T.h[lo], t)]; }
function gan(T, x, z) { let bd = 1e9, r = null; for (let i = 1; i < T.p.length; i++) { const a = T.p[i - 1], b = T.p[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), X = a[0] + dx * t, Z = a[1] + dz * t, d = (X - x) ** 2 + (Z - z) ** 2; if (d < bd) { bd = d; r = [X, Z, T.cum[i - 1] + (T.cum[i] - T.cum[i - 1]) * t, lerp(T.h[i - 1], T.h[i], t)]; } } return r; }
// mặt cắt dọc một lòng hầm (một chiều): tim ô tô, hướng, cao độ, các mép theo phương ngang (+ là bên phải chiều chạy, phía làn xe máy)
function matCat(T, M) {
  const hw = T.w / 2, n = Math.max(2, Math.ceil(T.len / BUOC)), D = []; for (let i = 0; i <= n; i++) {
    const s = T.len * i / n, [x, z, h] = lay(T, s), a = lay(T, s - 5), b = lay(T, s + 5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let g = hw + .3, oB = hw; if (M) { const q = gan(M, x, z), oM = (q[0] - x) * -uz + (q[1] - z) * ux; g = (hw + oM - M.w / 2) / 2; oB = oM + M.w / 2; }
    D.push({ s, x, z, ux, uz, h, oA: -hw, g, oB, w0: -hw - RGO, w1: oB + RLE, d: Math.min(s, T.len - s) }); }
  // làm trơn mép ngoài (dữ liệu hai làn đo riêng nên lệch vài phân)
  for (const k of ['g', 'oB']) { const v = D.map(q => q[k]); D.forEach((q, i) => { let t = 0, m = 0; for (let j = Math.max(0, i - 3); j <= Math.min(n, i + 3); j++) { t += v[j]; m++; } q[k] = i && i < n ? t / m : v[i]; }); } for (const q of D) q.w1 = q.oB + RLE; return D;
}
const cho = (q, o, h) => [q.x - q.uz * o, q.h + h, q.z + q.ux * o];
const noi = (D, s) => { const f = clamp(s / (D[1].s - D[0].s || 1), 0, D.length - 1 - 1e-6), i = Math.floor(f), t = f - i, a = D[i], b = D[i + 1], o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };

// ---------- hình ----------
class Vo extends GB { constructor() { super({ aS: 4, aW: 4, aL: 3, aD: 1 }); }
  d(q, o, h, k, n) { const p = cho(q, o, h); return this.v(p[0], p[1], p[2], n[0], n[1], n[2], { aS: [q.s, o, h, k], aW: [q.w0 + .3, q.w1 - .3, q.ux, q.uz], aL: [q.oA, q.g, q.oB], aD: q.d }); }
  dai(a, b, f, k, n) { const [o0, h0, o1, h1] = f(a), [p0, g0, p1, g1] = f(b); this.quad(this.d(a, o0, h0, k, n), this.d(a, o1, h1, k, n), this.d(b, p1, g1, k, n), this.d(b, p0, g0, k, n)); } }
const V2 = .707;
const MAT = [ // [hàm (mặt cắt) -> hai điểm (o, h), loại, pháp tuyến (dọc, ngang, lên)]
  [q => [q.oA, 0, q.g, 0], 0, [0, 0, 1]], [q => [q.g, 0, q.oB, 0], 0, [0, 0, 1]],
  [q => [q.oA, 0, q.oA, GO], 1, [0, 1, 0]], [q => [q.oA, GO, q.w0, GO], 1, [0, 0, 1]], [q => [q.oB, 0, q.oB, LE], 1, [0, -1, 0]], [q => [q.oB, LE, q.w1, LE], 1, [0, 0, 1]],
  [q => [q.w0, GO, q.w0, OP], 2, [0, 1, 0]], [q => [q.w1, LE, q.w1, OP], 2, [0, -1, 0]],
  [q => [q.w0 - .07, OP, q.w0 - .07, TU], 3, [0, 1, 0]], [q => [q.w1 + .07, OP, q.w1 + .07, TU], 3, [0, -1, 0]],
  [q => [q.w0 - .07, TU, q.w0 + VAT, TRAN], 3, [0, V2, -V2]], [q => [q.w1 + .07, TU, q.w1 - VAT, TRAN], 3, [0, -V2, -V2]],
  [q => [q.w0 + VAT, TRAN, q.w1 - VAT, TRAN], 4, [0, 0, -1]],
  // máng cáp chạy ngay trên mép ốp
  [q => [q.w0 + .15, OP + .06, q.w0 + .15, OP + .2], 5, [0, 1, 0]], [q => [q.w0 - .07, OP + .06, q.w0 + .15, OP + .06], 5, [0, 0, -1]], [q => [q.w0 - .07, OP + .2, q.w0 + .15, OP + .2], 5, [0, 0, 1]],
  [q => [q.w1 - .15, OP + .06, q.w1 - .15, OP + .2], 5, [0, -1, 0]], [q => [q.w1 + .07, OP + .06, q.w1 - .15, OP + .06], 5, [0, 0, -1]], [q => [q.w1 + .07, OP + .2, q.w1 - .15, OP + .2], 5, [0, 0, 1]] ];

// vòm miệng hầm nhìn từ trong ra: bịt phần giữa lòng hầm và khuôn vòm của moc/cau.js (mieng(): cùng công thức vòm); mo: vòm mở thêm vào phía trụ giữa
function bitMieng(g, q, dau, mo) { const lo = q.oA - .32 - mo, hi = q.oB + .32, n = [dau ? -1 : 1, 0, 0], tam = (o0, a0, o1, a1, b0 = TRAN, b1 = TRAN) => g.quad(g.d(q, o0, a0, 6, n), g.d(q, o1, a1, 6, n), g.d(q, o1, b1, 6, n), g.d(q, o0, b0, 6, n));
  if (lo > q.w0 - .1) tam(q.w0 - .1, -.2, lo, -.2, TRAN, TRAN); tam(hi, -.2, q.w1 + .1, -.2, TRAN, TRAN); for (let i = 0; i < 18; i++) { const o0 = lerp(lo, hi, i / 18), o1 = lerp(lo, hi, (i + 1) / 18); tam(o0, Math.min(vom(i / 18), TRAN), o1, Math.min(vom((i + 1) / 18), TRAN), TRAN + .35, TRAN + .35); } }

const ngauS = (a, b = 0) => hash(Math.round(a * 37) + b * 911); // số ngẫu nhiên cố định theo vị trí
class Mau { // lưới mẫu nhỏ cho vật nhân bản: x dọc hầm, y lên, z hướng vào giữa đường
  constructor() { this.g = new GB({ col: 3, part: 1 }); }
  q(P, n, c, k = 0) { this.g.quad(...P.map(p => this.g.v(p[0], p[1], p[2], n[0], n[1], n[2], { col: c, part: k }))); }
  hop(x, y, z, a, b, c, m, xoay = 0, mat = null) { const C = Math.cos(xoay), S = Math.sin(xoay), T = (i, j, k) => { const Y = j * b / 2, Z = k * c / 2; return [x + i * a / 2, y + Y * C - Z * S, z + Y * S + Z * C]; }, N = (i, j, k) => [i, j * C - k * S, j * S + k * C]; for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => T(n[0] + u[0] * s + v[0] * t, n[1] + u[1] * s + v[1] * t, n[2] + u[2] * s + v[2] * t)); const den = mat && n[1] === -1; this.q(P, N(...n), den ? mat : m, den ? 1 : 0); } }
  ong(a, b, r0, r1, n, m, truc = 1, trong = 0) { const U3 = (t, r, d) => { const c = Math.cos(t) * r, s = Math.sin(t) * r; return truc ? [c, d, s] : [d, c, s]; }; for (let i = 0; i < n; i++) { const t0 = i / n * 6.28319, t1 = (i + 1) / n * 6.28319, k = (t0 + t1) / 2, s = trong ? -1 : 1, P = [U3(t0, r0, a), U3(t1, r0, a), U3(t1, r1, b), U3(t0, r1, b)], N = U3(k, s, 0); if ((truc ? 1 : -1) * s > 0) P.reverse(); this.q(P, N, m); } }
}
const mauCoc = low => { const m = new Mau(), cam = [.98, .215, .04], bac = [.74, .73, .66], go = [.60, .17, .035], L = 1.43, P = [[-.15, 0], [-.13, .1], [-.07, .16], [.07, .16], [.13, .1], [.15, 0]]; for (let i = 1; i < 6; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [0, (b[0] - a[0]) / l, -(b[1] - a[1]) / l]; m.q([[-L / 2, a[1], a[0]], [-L / 2, b[1], b[0]], [L / 2, b[1], b[0]], [L / 2, a[1], a[0]]], n, go); } for (const d of [-1, 1]) { const v = P.map(p => m.g.v(d * L / 2, p[1], p[0], d, 0, 0, { col: go, part: 0 })); for (let i = 1; i < 5; i++) m.g.i.push(...(d > 0 ? [v[0], v[i + 1], v[i]] : [v[0], v[i], v[i + 1]])); }
  for (const x of low ? [0] : [-.36, .36]) { const g0 = m.g.p.length, S = [[.16, .52, cam], [.52, .6, bac], [.6, .68, cam], [.68, .76, bac], [.76, .86, cam]]; for (const [a, b, c] of low ? [[.16, .86, [.86, .27, .11]]] : S) m.ong(a, b, .047, .047, low ? 4 : 6, c); m.q([[-.04, .86, -.04], [-.04, .86, .04], [.04, .86, .04], [.04, .86, -.04]], [0, 1, 0], cam); for (let i = g0; i < m.g.p.length; i += 3) m.g.p[i] += x; } return m.g.geo(); };
const mauDen = () => { const m = new Mau(), x = [.13, .13, .13]; m.hop(0, 0, .0, .46, .13, .34, x, -.64, [.85, .87, .9]); m.hop(0, .02, -.2, .06, .06, .3, x); m.hop(0, .02, -.33, .3, .3, .04, x); return m.g.geo(); };
const mauQuat = () => { const m = new Mau(), x = [.40, .41, .42], s = [.58, .59, .60], t = [.03, .03, .032], R = .64, L = 4.2; for (const [a, b, r, c] of [[-L / 2, -L / 2 + .1, R + .05, s], [-L / 2 + .1, -.75, R, x], [-.75, -.68, R + .04, s], [-.68, .68, R + .015, x], [.68, .75, R + .04, s], [.75, L / 2 - .1, R, x], [L / 2 - .1, L / 2, R + .05, s]]) m.ong(a, b, r, r, 18, c, 0); m.ong(-L / 2, -.6, R - .03, R - .06, 18, t, 0, 1); m.ong(.6, L / 2, R - .06, R - .03, 18, t, 0, 1);
  for (const d of [-1, 1]) { const X = d * .62, v = (r, a) => [X, Math.cos(a) * r, Math.sin(a) * r], X2 = d * L / 2; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28319, b = (i + 1) / 18 * 6.28319, P = [[X2, Math.cos(a) * (R - .03), Math.sin(a) * (R - .03)], [X2, Math.cos(b) * (R - .03), Math.sin(b) * (R - .03)], [X2, Math.cos(b) * (R + .05), Math.sin(b) * (R + .05)], [X2, Math.cos(a) * (R + .05), Math.sin(a) * (R + .05)]]; m.q(d > 0 ? P : P.reverse(), [d, 0, 0], s); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28319, P = [v(.14, a), v(.59, a - .1), v(.59, a + .3), v(.14, a + .42)]; m.q(d > 0 ? P : P.reverse(), [d, 0, 0], [.16, .16, .17]); m.q(d > 0 ? [v(0, 0), v(.15, a), v(.15, a + .63), v(0, 0)] : [v(0, 0), v(.15, a + .63), v(.15, a), v(0, 0)], [d, 0, 0], [.24, .24, .25]); } }
  for (const q of [-1.3, 1.3]) for (const z of [-.42, .42]) m.hop(q, .58, z, .08, .46, .06, s); return m.g.geo(); };

class Bien extends GB { constructor() { super({ uv: 2, aE: 1 }); }
  // tấm chữ nhật: tâm c, trục ngang u (sang phải theo người xem), dọc v, pháp tuyến n
  tam(c, u, n, w, h, o, e = 0, vy = [0, 1, 0]) { const [X, Y, Wd, H] = O_[o], P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => this.v(...[0, 1, 2].map(k => c[k] + u[k] * s * w / 2 + vy[k] * t * h / 2), n[0], n[1], n[2], { uv: [(X + 1 + (Wd - 2) * (s + 1) / 2) / 1024, 1 - (Y + H - 1 - (H - 2) * (t + 1) / 2) / 512], aE: e })); this.quad(...P); }
  hop(q, s, o, h, a, b, c, m, bo = 0) { // hộp trơn: tâm (dọc s, ngang o, cao h), cỡ dọc a, cao b, ngang c; bo: bit 1 bỏ mặt sau (phía đi tới), bit 2 bỏ mặt trước, vì đã có tấm biển che
    const f = [q.ux, 0, q.uz], r = [-q.uz, 0, q.ux], C = (d, e, y) => { const p = cho(q, o + e, h + y); return [p[0] + f[0] * (s + d), p[1], p[2] + f[2] * (s + d)]; }, A = v => v.map(x => -x); for (const [d, n, u] of [[1, f, A(r)], [-1, A(f), r]]) if (!(bo & (d > 0 ? 1 : 2))) this.tam(C(d * a / 2, 0, 0), u, n, c, b, m); for (const [d, n, u] of [[1, r, f], [-1, A(r), A(f)]]) this.tam(C(0, d * c / 2, 0), u, n, a, b, m); for (const d of [1, -1]) this.tam(C(0, 0, d * b / 2), f, [0, d, 0], a, c, m, 0, d > 0 ? A(r) : r); } }

const uHinh = (g, m) => { const q = new THREE.Mesh(g, m); q.matrixAutoUpdate = false; return q; };

// một lòng hầm (một chiều): trả danh sách nhóm lưới theo khúc
function dungLong(T, M, D, low, bienAnh, OT) {
  const mo = q => { let d = 99; for (const k of OT) if (k !== T) { const r = gan(k, q.x, q.z); d = Math.min(d, Math.hypot(r[0] - q.x, r[1] - q.z) - (T.w + k.w) / 2); } return d > 20 ? 0 : Math.max(0, (d - .64 - TRU_HAM) / 2); };
  const N = D.length - 1, m0 = luiMieng(D[0].x, D[0].z), m1 = luiMieng(D[N].x, D[N].z), S0 = m0 ? Math.max(.05, m0.a + .64) : 0, S1 = T.len - (m1 ? Math.max(.05, m1.a + .64) : 0), ra = []; // tường, trần chỉ tới sau khuôn vòm; mặt đường thì liền tới dốc hở
  const A = noi(D, S0), B = noi(D, S1), r = i => i === 0 ? A : i === N ? B : D[i];
  for (let i0 = 0; i0 < N; i0 += KHUC) { const i1 = Math.min(N, i0 + KHUC), g = new Vo();
    // sàn thò ra ngoài miệng 1,2 m, nằm ngay dưới mặt dốc: hầm cắt vuông góc theo tim làn ô tô, còn mặt dốc của làn xe máy hết ở nút riêng, lệch vài tấc
    for (const [i, d] of [[0, -1.2], [N, 1.2]]) if (i === i0 || i === i1) { const q = D[i], lui = (d, h) => ({ ...q, x: q.x + q.ux * d, z: q.z + q.uz * d, s: q.s + d, h: q.h - h }), a = lui(d < 0 ? .5 : -.5, .03), b = lui(d, .03); for (const [f, k, n] of MAT.slice(0, 2)) d < 0 ? g.dai(b, a, f, k, n) : g.dai(a, b, f, k, n); }
    for (let i = i0; i < i1; i++) MAT.forEach(([f, k, n], j) => g.dai(j < 6 ? D[i] : r(i), j < 6 ? D[i + 1] : r(i + 1), f, k, n)); if (i0 === 0 && m0) bitMieng(g, A, 0, mo(A)); if (i1 === N && m1) bitMieng(g, B, 1, mo(B)); const o = uHinh(g.geo(), mVo); o.renderOrder = -5; ra.push({ s0: D[i0].s, s1: D[i1].s, o: [o] }); }
  // --- vật nhân bản ---
  const E = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), mau = new THREE.Color(), rai = (geo, L, kh) => { if (!L.length) return; const g = geo.clone(), I = new THREE.InstancedMesh(g, mVat, L.length); L.forEach((t, i) => { X.set(...t.x); Y.set(...t.y); Z.crossVectors(X, Y).normalize(); E.makeBasis(X, Y, Z); E.setPosition(...t.p); I.setMatrixAt(i, E); I.setColorAt(i, mau.setRGB(t.m, t.m, t.m)); }); g.setAttribute('bat', new THREE.InstancedBufferAttribute(new Float32Array(L.map(t => t.bat || 0)), 1)); I.computeBoundingSphere(); I.matrixAutoUpdate = false; kh.o.push(I); };
  const doc = (q, s) => { const a = noi(D, s - 2), b = noi(D, s + 2), l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.hypot(l, b.h - a.h); return [(b.x - a.x) / k, (b.h - a.h) / k, (b.z - a.z) / k]; }, len = [0, 1, 0];
  const cocG = mauCoc(low), denG = mauDen(), quatG = mauQuat(), am = v => v.map(x => -x);
  for (const kh of ra) { const C = [], L = [];
    if (M) for (let s = Math.ceil((kh.s0 - .8) / 1.5) * 1.5 + .8; s < Math.min(kh.s1, T.len - .7); s += 1.5) { const q = noi(D, s), u = doc(q, s), h = ngauS(s, 3); C.push({ x: u, y: [-u[1] * u[0] + (h - .5) * .012, 1, -u[1] * u[2]], p: cho(q, q.g + (h - .5) * .03, 0), m: .72 + .34 * ngauS(s, 5) }); }
    const them = (s, bat) => { const q = noi(D, s), u = doc(q, s); for (const d of [1, -1]) { if (bat === 1 && ngauS(s, d + 8) < .035) bat = 0; L.push({ x: d > 0 ? u : am(u), y: len, p: cho(q, d > 0 ? q.w0 + .29 : q.w1 - .29, HDEN), m: 1, bat }); } }; // đèn hướng +z của mẫu vào giữa đường
    for (let s = Math.ceil(kh.s0 / DDEN) * DDEN; s < kh.s1; s += DDEN) if (s > S0 + 1 && s < S1 - 1) them(s, 1);
    for (let s = Math.ceil(kh.s0 / 2) * 2; s < kh.s1; s += 2) { const d = Math.min(s - S0, S1 - s); if (s % DDEN && d > 1 && d < (low ? 24 : 62)) them(s, 2); else if (!low && s % DDEN === 2 && d >= 62 && ngauS(s, 1) < .5) them(s, 0); }
    rai(cocG, C, kh); rai(denG, L, kh);
    // quạt phản lực: 12 cái cho cả hầm, mỗi chiều hai hàng ba (vị trí dọc hầm là ước lượng)
    const F = []; for (const s of QUAT.map(k => T.len * k)) if (s >= kh.s0 && s < kh.s1) { const q = noi(D, s), u = doc(q, s), g = (q.w0 + q.w1) / 2; for (const d of [-1, 0, 1]) F.push({ x: u, y: [-u[1] * u[0], 1, -u[1] * u[2]], p: cho(q, g + d * Math.min(3.1, (q.w1 - q.w0) * .27), TRAN - .8), m: 1 }); } rai(quatG, F, kh);
    // --- biển, cửa, tủ ---
    const g = new Bien(), nC = Math.max(1, Math.round(T.len / 55)), aC = T.len / nC, f = q => [q.ux, 0, q.uz], ph = q => [-q.uz, 0, q.ux];
    const bien = (q, o, s, h, w, c, k, e, nguoc = k) => { const F_ = f(q), p = cho(q, o, h), P = ds => [p[0] + F_[0] * ds, p[1], p[2] + F_[2] * ds]; g.tam(P(-.075), ph(q), am(F_), w, c, k, e); if (nguoc) g.tam(P(.075), ph(q).map(x => nguoc === k && k === 'thoat' ? x : -x), F_, w, c, nguoc, e); g.hop(q, 0, o, h, .14, c, w, 'den', nguoc ? 3 : 2); }; // hai mặt nhìn dọc hầm; mũi tên luôn chỉ về tường ngoài
    for (let i = 0; i < nC * 2; i++) { const s = aC * (i / 2 + .25); if (s < kh.s0 || s >= kh.s1 || s < S0 + 4 || s > S1 - 4) continue; const q = noi(D, s), F_ = f(q), R = ph(q), tai = (ds, o, h) => { const p = cho(q, o, h); return [p[0] + F_[0] * ds, p[1], p[2] + F_[2] * ds]; };
      for (const d of [-1, 1]) { const o = d < 0 ? q.w0 + .3 : q.w1 - .3; bien(q, o, s, 2.72, .36, .82, 'thoat', 1.25); g.hop(q, 0, d < 0 ? q.w0 + .1 : q.w1 - .1, 2.72, .06, .08, .2, 'xam'); const b = tai(0, o, 2.2); for (const [n, u] of [[am(F_), R], [F_, am(R)]]) g.tam(b, u, n, .13, .12, 'cam2', 5); }
      if (i & 1) { // tủ chữa cháy, đèn đỏ
        const o = q.w1 - .04; g.tam(tai(-3, o, 1.32), am(F_), am(R), 1.05, 1.5, 'tu'); g.tam(tai(-3, o - .05, 2.25), am(F_), am(R), .12, .12, 'do', 5); }
      else { const o = q.w1 - .02; g.tam(tai(2.3, o, 1.5), am(F_), am(R), 1.7, 2.6, 'toi'); g.tam(tai(2.3, o - .02, 1.3), am(F_), am(R), 1.05, 2.12, 'cua'); bien({ ...q, x: q.x + F_[0] * 3.6, z: q.z + F_[2] * 3.6 }, q.w1 - .2, s, 2.05, .26, .68, 'sos', .5); } }
    // miệng vào: biển LED tốc độ, cấm xe máy, làn ô tô, làn xe máy; miệng ra (nhìn từ ngoài): cấm đi ngược chiều
    if (kh.s0 === 0) { const q = noi(D, S0 + .5), me = mo(q), hv = o => Math.min(4.75, vom((o - q.oA + .32 + me) / (q.oB - q.oA + .64 + me)) - .5), lw = T.w / 2; for (const c of [-lw / 2, lw / 2]) [['cam', -.84, .9], ['n60', 0, 2.4], ['oto', .84, 1]].forEach(([k, d, e]) => bien(q, c + d, 0, hv(c + d), .74, .74, k, e, null)); if (M) { const c = (q.g + q.oB) / 2; [['xemay', -.42, 1], ['n40', .42, 2.4]].forEach(([k, d, e]) => bien(q, c + d, 0, hv(c + .84), .74, .74, k, e, null)); } }
    if (kh.s1 === D[N].s) { const q = noi(D, S1 - .5), me = mo(q), lw = T.w / 2; for (const c of [-lw / 2, lw / 2, ...(M ? [(q.g + q.oB) / 2] : [])]) { const h = Math.min(4.75, vom((c - q.oA + .32 + me) / (q.oB - q.oA + .64 + me)) - .5), p = cho(q, c, h); g.tam([p[0] + q.ux * .08, p[1], p[2] + q.uz * .08], am(ph(q)), f(q), .7, .7, 'hai', 2); g.hop(q, 0, c, h, .14, .7, .7, 'den', 1); } }
    for (const s of [T.len * .36]) if (s >= kh.s0 && s < kh.s1) { const q = noi(D, s); bien(q, q.w1 - .62, s, 2.75, 1.05, .67, 'giam', 2.2, null); }
    if (g.i.length) kh.o.push(uHinh(g.geo(), bienAnh)); } for (const q of [cocG, denG, quatG]) q.dispose(); return ra;
}

// ---------- đoạn thẳng gần đúng của mọi hầm kín, cho shader chung ----------
// L: [[x, y, z]...] dọc hầm, R: nửa bề rộng. Trả các đoạn { p:[x0,z0,x1,z1], y:[..], d:[..], R }
function doan(L, R) {
  const cum = [0]; for (let i = 1; i < L.length; i++) cum.push(cum[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][2] - L[i - 1][2])); const len = cum.at(-1), lech = (a, b) => { let m = 0, k = -1; for (let i = a + 1; i < b; i++) { const t = (cum[i] - cum[a]) / (cum[b] - cum[a] || 1), e = Math.max(Math.hypot(lerp(L[a][0], L[b][0], t) - L[i][0], lerp(L[a][2], L[b][2], t) - L[i][2]) / .35, Math.abs(lerp(L[a][1], L[b][1], t) - L[i][1]) / .4); if (e > m) { m = e; k = i; } } return m > 1 ? k : -1; };
  let g = 0; while (cum[g] < len / 2) g++; const K = [0, g, L.length - 1], chia = (a, b) => { const k = lech(a, b); if (k > 0) { K.push(k); chia(a, k); chia(k, b); } }; chia(0, g); chia(g, L.length - 1); K.sort((a, b) => a - b); const O = []; for (let i = 1; i < K.length; i++) { const a = K[i - 1], b = K[i], A = L[a], B = L[b]; if (a !== b) O.push({ p: [A[0], A[2], B[0], B[2]], y: [A[1], B[1]], d: [Math.min(cum[a], len - cum[a]), Math.min(cum[b], len - cum[b])], R }); } return O;
}

export function moHam({ scene, sky, traffic, P, snd, low, exp }) {
  const E5 = W.roads.filter(e => e.elev === 5 && e.kd && !e.tat && e.h), H5 = E5.filter(e => HAM_RIENG.test(e.name || '')), C = chuoi(H5), OT = C.filter(c => !c.xm), XM = C.filter(c => c.xm), long = [], OG = [];
  for (const e of E5) if (!H5.includes(e)) OG.push(...doan(e.p.map((p, i) => [p[0], e.h[i], p[1]]), e.w / 2 + .5)); // chỉ dư nửa mét: rộng hơn thì trùm sang tường của dốc hở chạy sát bên
  const anh = OT.length ? anhGhep() : null; mBien.map = anh;
  for (const T of OT) { // làn xe máy cùng chiều, gần nhất, nằm bên phải
    const m = lay(T, T.len / 2), k = lay(T, T.len / 2 + 5); let M = null, bd = 14; for (const c of XM) { const q = gan(c, m[0], m[1]), d = Math.hypot(q[0] - m[0], q[1] - m[1]), r = lay(c, q[2] + 5), cung = (r[0] - q[0]) * (k[0] - m[0]) + (r[1] - q[1]) * (k[1] - m[1]) > 0; if (cung && d < bd) { bd = d; M = c; } }
    const D = matCat(T, M), nhom = dungLong(T, M, D, low, mBien, OT); for (const n of nhom) for (const o of n.o) { o.visible = false; scene.add(o); } const g = { T, M, D, nhom, hien: false }; long.push(g); OG.push(...doan(D.map(q => { const p = cho(q, (q.w0 + q.w1) / 2, 0); return p; }), (D[0].w1 - D[0].w0) / 2 + .6)); }
  if (!OG.length) return null;
  for (const o of OG) { o.x = (o.p[0] + o.p[2]) / 2; o.z = (o.p[1] + o.p[3]) / 2; o.l = Math.hypot(o.p[2] - o.p[0], o.p[3] - o.p[1]); }
  // ---- metro ngầm: cùng cơ chế sáng với hầm xe (uHamT.y > 0 là metro). Ống kính ở sâu dưới ga hoặc trong hầm metro thì chỉ vẽ lớp 1: ga, hầm, tàu, người, đèn; cả thành phố phía trên bỏ hẳn
  const NG = W.q2?.ngam ? SANG_NGAM.map(o => ({ ...o, x: (o.p[0] + o.p[2]) / 2, z: (o.p[1] + o.p[3]) / 2, l: Math.hypot(o.p[2] - o.p[0], o.p[3] - o.p[1]) })) : []; let may = null, sauN = false, lop = false;
  const oNgam = (x, y, z) => { if (y > 3.4) return null; let ra = null, g = 1e9; for (const o of NG) { const bx = o.p[2] - o.p[0], bz = o.p[3] - o.p[1], px = x - o.p[0], pz = z - o.p[1], t = (px * bx + pz * bz) / o.l; if (t < (o.d[0] > .1 ? -8 : 0) || t > o.l + (o.d[1] > .1 ? 8 : 0) || Math.abs(px * bz - pz * bx) / o.l > o.R || y > -.6 && !o.mieng) continue; const u = clamp(t / o.l, 0, 1), h = lerp(o.y[0], o.y[1], u), e = Math.hypot(px - bx * u, pz - bz * u); if (y < h - 1.2 || y > h + o.H || e > g) continue; g = e; ra = { o, d: lerp(o.d[0], o.d[1], u) }; } return ra; };
  const lop1 = () => { if (lop) return; lop = true; const L = []; for (const k in traffic.tau.I) L.push(traffic.tau.I[k].m); for (const a of traffic.ppl.I) for (const i of a) L.push(i.m); L.push(P.hero.i.m); scene.traverse(o => { if (o.isLight) L.push(o); }); for (const o of L) o?.layers.enable(1); };
  const nhinRa = (x, y, z) => y > -4.5 || GA_NGAM.some(g => g.loi.some(e => Math.hypot(e.chan[0] - x, e.chan[1] - z) < 9 || (x - e.P[0]) * e.u[0] + (z - e.P[1]) * e.u[1] > 0 && Math.hypot(e.P[0] - x, e.P[1] - z) < e.a1 && Math.abs((x - e.P[0]) * -e.u[1] + (z - e.P[1]) * e.u[0]) < e.W) || g.gieng && Math.hypot(...[0, 1].map(i => g.f.Q(g.gieng.s, g.gieng.t)[i] - [x, z][i])) < 17);
  // bóng tiếp đất, vệt soi đèn hậu
  const MAX = low ? 24 : 64, tam = new THREE.PlaneGeometry(1, 1), bong = new THREE.InstancedMesh(tam.clone().rotateX(-Math.PI / 2), mBong, MAX), soi = new THREE.InstancedMesh(tam, mSoi, MAX * 2); soi.setColorAt(0, new THREE.Color(0, 0, 0)); for (const o of [bong, soi]) { o.frustumCulled = false; o.count = 0; o.visible = false; o.renderOrder = 2; scene.add(o); }
  let t = 0, lx = 1e9, lz = 0, trong = null, vang = null, denCu = false; const E = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), mau = new THREE.Color();

  // đoạn hầm kín chứa điểm; y là cao độ điểm
  const oDau = (x, y, z, lui = 0) => { if (y > -.6) return null; let ra = null; for (const o of OG) { const bx = o.p[2] - o.p[0], bz = o.p[3] - o.p[1], px = x - o.p[0], pz = z - o.p[1], t = (px * bx + pz * bz) / o.l; if (t < (o.d[0] > .1 ? -8 : -lui) || t > o.l + (o.d[1] > .1 ? 8 : lui) || Math.abs(px * bz - pz * bx) / o.l > o.R) continue; const u = clamp(t / o.l, 0, 1), h = lerp(o.y[0], o.y[1], u); if (y < h - 1.2 || y > h + 6.2) continue; const l = (px * bz - pz * bx) / -o.l; if (!ra || Math.abs(l) < Math.abs(ra.l)) ra = { o, h, d: lerp(o.d[0], o.d[1], u), l }; } return ra; }; // hai hầm sát nhau: lấy hầm có trục gần nhất
  // vị trí trong lòng hầm sông Sài Gòn
  const oLong = (x, y, z) => { for (const g of long) { const D = g.D, a = D[0], b = D.at(-1), r = 40; if (x < Math.min(a.x, b.x) - r || x > Math.max(a.x, b.x) + r || z < Math.min(a.z, b.z) - r || z > Math.max(a.z, b.z) + r) continue; let i = g.i ?? 0, bd = 1e9; const xet = (u, v) => { for (let j = u; j <= v; j++) { const q = D[j]; if (!q) continue; const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; i = j; } } }; xet(i - 4, i + 4); if (bd > 200) xet(0, D.length - 1); g.i = i; const q = D[i], s = q.s + (x - q.x) * q.ux + (z - q.z) * q.uz; if (s < 0 || s > g.T.len) continue; const c = noi(D, s), o = (x - c.x) * -c.uz + (z - c.z) * c.ux; if (o < c.w0 - .5 || o > c.w1 + .5 || y < c.h - 1.5 || y > c.h + 6) continue; return { g, q: c, s, o }; } return null; };

  function chonOng(x, z, y) { const sau = NG.length && y < -3 && oNgam(x, y, z), L = (sau ? NG : NG.length ? OG.concat(NG.filter(o => Math.hypot(o.x - x, o.z - z) - o.l / 2 < (o.ham ? o.d[1] < 90 ? 500 : 0 : 170))) : OG).map(o => [Math.max(0, Math.hypot(o.x - x, o.z - z) - o.l / 2), o]).sort((a, b) => a[0] - b[0]).slice(0, 16); let n = 0; for (const [d, o] of L) { if (d > 900) break; U.uHamP.value[n].set(...o.p); U.uHamQ.value[n].set(o.y[0], o.y[1], Math.ceil(o.R * 10) * 1000 + o.d[0], o.d[1]); U.uHamT.value[n].set(o.H || 6.2, o.L || 0, o.mieng ? 1 : 0, 0); n++; } U.uHamS.value.x = n; }
  function hien(x, y, z) { // chỉ vẽ khi ống kính ở trong hầm hoặc nhìn được vào miệng; ở sâu bên trong thì bỏ lòng hầm bên kia
    for (const g of long) { const D = g.D, a = D[0], b = D.at(-1), tr = trong?.g === g, ngoai = Math.min(Math.hypot(a.x - x, a.z - z), Math.hypot(b.x - x, b.z - z)), sau = trong && !tr ? Math.min(trong.s, trong.g.T.len - trong.s) : 0, v = tr || (trong ? sau < 45 : ngoai < 420 && y < 40);
      for (const q of g.nhom) for (const o of q.o) o.visible = v; } } // cả lòng hầm: từ ngoài miệng nhìn suốt theo dốc thấy tới đoạn giữa, bỏ khúc giữa thì hở một vạch trời
  function xeTrong(cx, cy, cz) { // bóng và vệt soi của xe ở gần
    let n = 0, m = 0; bong.visible = soi.visible = false; if (!long.length || !U.uHamS.value.x) return; const xet = (x, y, z, fx, fz, L, w, den, phanh) => { if (y > -2 || (x - cx) ** 2 + (z - cz) ** 2 > (low ? 3600 : 19600) || n >= MAX) return; const r = oLong(x, y, z); if (!r) return; const q = r.q; X.set(fx, 0, fz); Y.set(0, 1, 0); Z.set(-fz, 0, fx); const dh = noi(r.g.D, Math.min(r.s + 3, r.g.T.len)).h - q.h, k = dh / 3 * (fx * q.ux + fz * q.uz); X.y = k; E.makeBasis(X.clone().multiplyScalar(L + .3 + w * .4), Y, Z.multiplyScalar(w * 1.35 + .5)); E.setPosition(x, q.h + .025, z); bong.setMatrixAt(n++, E);
      if (low || L < 1) return; const xc = trong?.g === r.g ? trong : null; if (!xc) return; for (const d of [-1, 1]) { const wo = d < 0 ? q.w0 + .02 : q.w1 - .02, a = Math.abs(wo - xc.o), b = Math.abs(wo - r.o); if (a < .3) continue; const nh = r.s < xc.s, sl = r.s + (nh ? L / 2 : -L / 2), xa = (fx * q.ux + fz * q.uz) * (r.s - xc.s) > 0, s = lerp(xc.s, sl, a / (a + b)); if (s < 1 || s > r.g.T.len - 1) continue; const p = noi(r.g.D, s), h = lerp(cy - trong.q.h, .8, a / (a + b)), S = h > 2.8 ? -1 : Math.abs(sl - xc.s) / (a + b), rg = .5 + b * .16, sang = (xa ? .8 + phanh * 2.4 : 2) * (den ? 1 : .25) / (1 + b * .22); if (S < 0) continue; const P0 = cho(p, wo - d * .015, h); X.set(p.ux, 0, p.uz).multiplyScalar(rg * (1.4 + S * .9)); Y.set(0, .5 + b * .07, 0); Z.set(-p.uz, 0, p.ux); E.makeBasis(X, Y, Z); E.setPosition(...P0); soi.setMatrixAt(m, E); soi.setColorAt(m++, xa ? mau.setRGB(sang, sang * .035, sang * .02) : mau.setRGB(sang * .8, sang * .78, sang * .72)); } };
    if (!P.inn && P.cam.mode !== 2) xet(P.x, P.y, P.z, Math.sin(P.yaw), Math.cos(P.yaw), P.K.foot ? .3 : P.L, P.K.foot ? .2 : P.W, P.light, P.braking ? 1 : 0); for (const v of traffic.v) xet(v.x, v.y, v.z, v.fx, v.fz, v.L, v.W, 1, v.br || 0);
    bong.count = n; bong.visible = n > 0; soi.count = m; soi.visible = m > 0; if (n) bong.instanceMatrix.needsUpdate = true; if (m) { soi.instanceMatrix.needsUpdate = true; soi.instanceColor.needsUpdate = true; } }
  function batDen() { // xe trong hầm bật đèn cả ban ngày: ghi thẳng vào thuộc tính của lưới xe sau khi traffic đã vẽ xong
    const S = (I, i, f) => { const M = I.M, y = M[i * 16 + 13]; if (y < -2 && oDau(M[i * 16 + 12], y + .2, M[i * 16 + 14])) I.s[i * 4 + 1] = 1; }; for (const L of [traffic.hi, traffic.lo]) for (const I of L || []) if (I?.n && I.s && I.M) for (let i = 0; i < I.n; i++) S(I, i); }
  function tieng(k) { const c = snd?.c, m = snd?.m; if (!c || !m || !c.createConvolver) return; if (!vang) { const n = Math.floor(c.sampleRate * 1.5), b = c.createBuffer(2, n, c.sampleRate); for (let h = 0; h < 2; h++) { const d = b.getChannelData(h); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * .35; d[i] = l * Math.exp(-i / n * 5.5); } } const v = c.createConvolver(), g = c.createGain(); v.buffer = b; g.gain.value = 0; v.connect(g).connect(c.destination); vang = { v, g, noi: false }; }
    if (k > 0 && !vang.noi) { m.connect(vang.v); vang.noi = true; } vang.g.gain.setTargetAtTime(k * .55, c.currentTime, .25); if (k === 0 && vang.noi && vang.g.gain.value < .002) { m.disconnect(vang.v); vang.noi = false; } }

  const ra = {
    long, OG, oDau, oLong,
    // giữ ống kính trong lòng hầm: gọi ngay sau P.camera
    oNgam, cam(cam) { may = cam; if (P.inn || P.y > -1.5) return; const c = cam.position, v = oDau(P.x, P.y + .5, P.z); if (!v) { // sắp chui vào hoặc vừa ra khỏi miệng hầm: hạ ống kính dần cho lọt dưới vòm
        for (const g of long) for (const [q, d] of [[g.D[0], -1], [g.D.at(-1), 1]]) { const s = ((P.x - q.x) * q.ux + (P.z - q.z) * q.uz) * d, o = (P.x - q.x) * -q.uz + (P.z - q.z) * q.ux; if (s > 0 && s < 32 && o > q.w0 && o < q.w1) c.y = Math.min(c.y, P.y + lerp(4.3, 13, s / 32)); } return; } if (P.cam.mode === 3 && c.y > P.y + 12) { const f = P.cam.sy ?? P.yaw; c.set(P.x - Math.sin(f) * 9, P.y + 3.9, P.z - Math.cos(f) * 9); cam.lookAt(P.x, P.y + .8, P.z); P.cam.yaw = Math.atan2(P.x - c.x, P.z - c.z); }
      const g = oLong(P.x, P.y + .5, P.z); if (g) { const D = g.g.D, q = D[clamp(g.g.i, 0, D.length - 1)], s = q.s + (c.x - q.x) * q.ux + (c.z - q.z) * q.uz; if (s > .5 && s < g.g.T.len - .5) { const n = noi(D, s), o = (c.x - n.x) * -n.uz + (c.z - n.z) * n.ux, k = clamp(o, n.w0 + .45, n.w1 - .45); if (k !== o) { c.x += -n.uz * (k - o); c.z += n.ux * (k - o); } const vat = Math.max(Math.min(k - n.w0, n.w1 - k) < VAT + .3 ? .75 : 0, ...QUAT.map(q => 1.35 * clamp(1.2 - Math.abs(s - g.g.T.len * q) / 12, 0, 1))); c.y = clamp(c.y, n.h + .35, n.h + TRAN - .4 - vat - .7 * clamp(1 - Math.min(s, g.g.T.len - s) / 12, 0, 1)); } else { const e = s < 1 ? D[0] : D.at(-1); c.y = Math.min(c.y, Math.max(e.h, P.y) + 4.3); } }
      else { const w = oDau(c.x, Math.min(c.y, v.h + 5), c.z); if (w) { c.y = Math.min(c.y, Math.min(-.75, w.h + 5.5) - .35); const l = w.o.R - 1.1 - .4; if (Math.abs(w.l) > l) { const k = (Math.abs(w.l) - l) * Math.sign(w.l), nx = -(w.o.p[3] - w.o.p[1]) / w.o.l, nz = (w.o.p[2] - w.o.p[0]) / w.o.l; c.x -= nx * k; c.z -= nz * k; } } } },
    // gọi mỗi khung sau sky.update và traffic.render
    update(dt, x, y, z) {
      if ((t -= dt || .02) <= 0 || Math.abs(x - lx) + Math.abs(z - lz) > 25) { t = .25; lx = x; lz = z; chonOng(x, z, y); }
      const m = NG.length ? oNgam(x, y, z) : null, s1 = !!m && (m.o.ham ? m.d > 60 : !nhinRa(x, y, z)); if (s1 !== sauN && may) { sauN = s1; chonOng(x, z, y); if (s1) { lop1(); may.layers.set(1); } else may.layers.set(0); } U.uHamS.value.z = m?.o.mieng ? 1 : 0; for (const o of NHOM_NGAM) o.nhin?.(x, y, z, m, s1);
      const S = U.uHamS.value, d = 1 - U.uNight.value, o = oDau(x, y, z); S.ngam = clamp((S.ngam || 0) + (sauN && !m?.o.ham ? 1 : -1) * (dt || .02) * 1.6, 0, 1); /* trong ga ngầm: ảnh bớt ngả vàng */ const quen = clamp((o ? o.d : m ? m.d * 1.6 : 0) / 32, 0, 1); S.y = 1.95 / exp() * lerp(1 - .48 * d, 1, quen * quen * (3 - 2 * quen)); S.w = d; // ban ngày đứng ngoài nhìn vào thì hầm tối, vào khoảng 30 m thì mắt quen dần
      if (!S.x) { trong = null; if (vang) tieng(0); if (denCu) { if (U.uNight.value < .4) P.light = 0; denCu = false; } hien(x, y, z); bong.visible = soi.visible = false; return; } // xa mọi hầm trên 900 m
      const h = sky.hemi, n = sky.sun; uTroi.value.set(h.color.r, h.color.g, h.color.b).multiplyScalar(h.intensity * .55).addScaledVector(X.set(n.color.r, n.color.g, n.color.b), n.intensity * .07);
      trong = oLong(x, y, z); if (o && o.d > 6 || m && m.d > 2 || NG.length && duoiMai(x, y, z)) sky.rainM.visible = false; hien(x, y, z); batDen(); xeTrong(x, y, z);
      const p = P.inn ? null : oDau(P.x, P.y + .5, P.z); if (p && !P.light && !P.K.foot) { P.light = 1; denCu = true; } else if (!p && denCu) { if (U.uNight.value < .4) P.light = 0; denCu = false; } tieng(p ? clamp(p.d / 25, .25, 1) : 0);
    }
  };
  for (const k of ['cam', 'update']) { const f = ra[k]; let hong = 0; ra[k] = (...a) => { if (hong > 9) return; try { f(...a); } catch (e) { if (!hong++) console.error('hầm', e); } }; } // lỗi ở đây không được làm dừng game
  return ra;
}
