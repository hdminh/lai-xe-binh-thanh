// Uniform dung chung + ham va shader: anh den duong ban dem, bong do xa, mat duong uot.
import * as THREE from './three.js';
import { W } from './data.js';
export const U = { uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uLit: { value: 0 }, uLamp: { value: null }, uLampR: { value: new THREE.Vector4(0, 0, 1, 1) }, uBig: { value: null }, uBigR: { value: new THREE.Vector4(0, 0, 1, 1) }, uLampQ: { value: null }, uLampQR: { value: new THREE.Vector4(0, 0, 1 / 1920, 0) }, uBigQ: { value: null }, uBigQR: { value: new THREE.Vector4(0, 0, 1 / 1920, 1 / 1920) }, uFarT: { value: null }, uFarM: { value: new THREE.Matrix4() }, uFarOn: { value: 0 }, uFocus: { value: new THREE.Vector3() }, uWind: { value: 1 }, uWarm: { value: new THREE.Vector3(1, 1, 1) }, uGuong: { value: 0 }, uCt: { value: null }, uCm: { value: null }, uDenN: { value: 0 }, uDenP: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uDenM: { value: [0, 0, 0, 0] }, uHamP: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uHamQ: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uHamT: { value: Array.from({ length: 16 }, () => new THREE.Vector4(6.2, 0, 0, 0)) }, uHamS: { value: new THREE.Vector4() } }; // uWarm: chi dung khi khong co hau ky (may yeu); uLampQ, uBigQ: cua so truot 1920 m lap lai, moi khoi quan 2 mot o 480 m (uLampQR: tam, 1/1920, bat)
const VP = `varying vec3 vWP;uniform float uTime,uWind;\n`;
// doan ve dau trong shader cua moi vat lieu. FP: khong co quan 2. FPQ: co quan 2, them den cua khoi, anh sang trong ham kin, va h21 lay du 1024 truoc (xa goc hang cay so thi so thuc 32 bit khong con du min cho nhieu hat)
// denDong: den quay tren xe tuan tra (gta.js denChop): hai luong nguoc nhau, vang cam va trang, quet len tuong, mat duong, nguoi, xe
const CHUNG = `uniform float uDenN,uDenM[4];uniform vec4 uDenP[4];vec3 denDong(vec3 n){vec3 s=vec3(0.);for(int i=0;i<4;i++){if(float(i)>=uDenN)break;vec3 L=uDenP[i].xyz-vWP;float d=length(L);if(d>34.)continue;L/=d;float q=dot(normalize(-L.xz+1e-4),vec2(sin(uDenP[i].w),cos(uDenP[i].w)));s+=(vec3(1.,.46,.08)*1.35*(.10+pow(max(q,0.),6.))+vec3(1.,.96,.86)*(.05+pow(max(-q,0.),6.)))*max(dot(n,L)*.75+.25,0.)*uDenM[i]/(1.+d*d*.012)*smoothstep(34.,12.,d);}return s;}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.)*.25+vn(p*4.1+3.)*.125+vn(p*8.2)*.0625;}
float farShadow(){if(uFarOn<.5)return 1.;vec4 q=uFarM*vec4(vWP,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99)return 1.;float o=0.;const float e=1./2048.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)o+=step(s.z-.0016,texture2D(uFarT,s.xy+vec2(i,j)*e*1.1).r);o/=9.;return mix(1.,o,smoothstep(48.,66.,distance(vWP.xz,uFocus.xz)));}`;
const FP = `varying vec3 vWP;uniform float uTime,uNight,uWet,uLit,uFarOn;uniform vec3 uWarm;uniform sampler2D uLamp,uFarT;uniform vec4 uLampR;uniform mat4 uFarM;uniform vec3 uFocus;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
${CHUNG}
float nutHX(){return 1.-smoothstep(28.,98.,distance(vWP.xz,vec2(-565.,118.)));}
vec3 lampLight(){vec2 lx=abs(vWP.xz-cameraPosition.xz);if(max(lx.x,lx.y)>1000.)return vec3(0.);vec3 c=texture2D(uLamp,(vWP.xz-uLampR.xy)*uLampR.zw).rgb;return c*(.3+.62*c)*uNight*1.05*(1.-.85*smoothstep(3.,12.,vWP.y))*(1.-smoothstep(12.,22.,vWP.y))*(.8+.2*smoothstep(0.,1.5,vWP.y));}\n`;
// ham kin quan 2 (q2/ham.js dien): P = hai dau truc, Q = cao do hai dau + khoang cach toi mieng ham gan nhat hai dau (cong nghin lan nua be rong tinh bang dm), S = so doan, do sang den, 1 khi ong kinh o doan ham metro sat mieng (long ham nho len khoi mat dat), nang ngoai troi. gHam: sau trong ham bao nhieu met (0 = ngoai), gHamY: cao tren mat duong
// T = cao long ham tren mat duong, do sang den ga metro (0 = ham xe): ga ngam va ham metro cung dung co che nay (ham.js lay SANG_NGAM cua moc/tuyen-ngam.js). gHamL > 0 la dang o trong metro: khong uot, bien va den tu sang ca ban ngay
// hai ham canh nhau thi vung cua chung chong len nhau o vach giua: lay doan co truc gan nhat, dung lay doan sau nhat (tuong se loang lo tung mang sang toi)
// nutHX: cum den pha cao o nga tu Hang Xanh loang vang cam ra ca nut (anh dem 10/2024); chia cho mau nen de nhua toi van hien ma vach trang khong loa
// lampLight: nen den cua loi la anh cuon quanh nguoi choi (props.js), qua 1.000 m thi tat. uLampQ: kenh a la cao do chan den ((m+32)/96), nen den tren cau cao, trong ham sau van sang dung cho
const FPQ = `varying vec3 vWP;uniform float uTime,uNight,uWet,uLit,uFarOn;uniform vec3 uWarm;uniform sampler2D uLamp,uLampQ,uFarT;uniform vec4 uLampR,uLampQR;uniform mat4 uFarM;uniform vec3 uFocus;
uniform vec4 uHamP[16],uHamQ[16],uHamT[16],uHamS;float gHam=0.,gHamY=0.,gHamL=0.;
void doHam(){if(vWP.y>(uHamS.z>.5?3.4:-.6)||uHamS.x<.5)return;float gn=1e9;for(int i=0;i<16;i++){if(float(i)>=uHamS.x)break;vec2 a=uHamP[i].xy,b=uHamP[i].zw-a,p=vWP.xz-a;float L=length(b),t=dot(p,b)/L;vec2 q=uHamQ[i].xy;float R=floor(uHamQ[i].z/1000.),d0=uHamQ[i].z-R*1000.,d1=uHamQ[i].w,u=clamp(t/L,0.,1.);if(t<(d0>.1?-8.:0.)||t>L+(d1>.1?8.:0.)||abs(p.x*b.y-p.y*b.x)/L>R*.1)continue;float y=vWP.y-mix(q.x,q.y,u);if(y<-1.2||y>uHamT[i].x||(vWP.y>-.6&&uHamT[i].z<.5))continue;float e=length(p-b*u);if(e<gn){gn=e;gHam=max(mix(d0,d1,u),.01);gHamY=y;gHamL=uHamT[i].y;}}}
float gUot(){return gHam>0.?0.:uWet;}
float gDem(){return gHamL>0.?max(uNight,smoothstep(4.,16.,gHam)):uNight;}
vec3 denHam(vec3 n){float h=gHamY;if(gHamL>0.)return vec3(1.,.985,.955)*(.60+.26*max(n.y,0.)+.10*abs(n.x)+.05*n.z-.06*max(-n.y,0.))*gHamL*uHamS.y*(1.-exp(-gHam/9.));return vec3(.92,.98,1.07)*mix(.34+.66*max(n.y,0.)+.06*n.y,.13,smoothstep(3.7,5.,h))*mix(.55+.45*smoothstep(0.,.8,h),1.,step(.6,n.y))*uHamS.y*(1.+uHamS.w*.8*exp(-gHam/40.));}
float h21(vec2 p){p=mod(p,1024.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
${CHUNG}
float lampY(float y){return (1.-.85*smoothstep(3.,12.,y))*(1.-smoothstep(12.,22.,y))*(.8+.2*smoothstep(0.,1.5,y));}
float nutHX(){return 1.-smoothstep(28.,98.,distance(vWP.xz,vec2(-565.,118.)));}
vec3 lampLight(){if(uNight<.01||gHam>5.||gHamL>0.)return vec3(0.);vec2 lx=abs(vWP.xz-cameraPosition.xz);vec3 c=texture2D(uLamp,(vWP.xz-uLampR.xy)*uLampR.zw).rgb*step(max(lx.x,lx.y),1000.);if(uLampQR.w<.5)return c*(.3+.62*c)*uNight*1.05*lampY(vWP.y);
vec4 q=texture2D(uLampQ,vWP.xz*uLampQR.z);float y=vWP.y-q.a*96.+32.;return (c*(.3+.62*c)*lampY(vWP.y)+q.rgb*(.3+.62*q.rgb)*lampY(y)*smoothstep(-4.,-1.5,y)*(1.-smoothstep(540.,650.,distance(vWP.xz,uLampQR.xy))))*uNight*1.05;}
#define uWet gUot()
#define uNight gDem()
`;
// o.guong: độ soi bóng của mặt ướt (0..1), ghi vào kênh alpha (1 - độ soi) cho post.js đọc; uGuong = 0 (trời khô, mức hình Nhẹ, trong nhà) thì alpha luôn 1
export const NGANG = 'smoothstep(.75,.95,inverseTransformDirection(normal,viewMatrix).y)'; // mặt nằm ngang
// o.chat: chất liệu dùng ảnh thật (chat.js). ct(uv, lớp): pháp tuyến và độ sáng; nTb: nghiêng pháp tuyến theo uv; chat2: chiếu ảnh lên vật theo hai mặt phẳng dọc (p toạ độ, nr pháp tuyến gốc), trả độ sáng, chatN: áp pháp tuyến đã lấy
const CHAT = `uniform mediump sampler2DArray uCt,uCm;vec2 gU1=vec2(0.),gU2=vec2(0.),gN1=vec2(0.),gN2=vec2(0.);float gWm=1.;
vec3 ct(vec2 u,float l){vec4 t=texture(uCt,vec3(u,l));return vec3(t.xy*2.-1.,(t.z*255.-128.)/127.);}
vec3 nTb(vec3 n,vec2 uv,vec2 d){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),p=cross(b,n),q=cross(n,a);vec2 s=dFdx(uv),t=dFdy(uv);vec3 T=p*s.x+q*t.x,B=p*s.y+q*t.y;float k=max(dot(T,T),dot(B,B));return k>0.?normalize(n+(T*d.x+B*d.y)*inversesqrt(k)):n;}
float chat2(vec3 p,vec3 nr,float s,float l,float k){float w=gWm=smoothstep(.34,.66,abs(nr.z)/(abs(nr.x)+abs(nr.z)+1e-4));gU1=p.xy*s;gU2=p.zy*s;vec3 a=ct(gU1,l),b=ct(gU2,l);gN1=a.xy*w*k;gN2=b.xy*(1.-w)*k;return mix(b.z,a.z,w);}
vec3 chatN(vec3 n){return nTb(nTb(n,gU1,gN1),gU2,gN2);}\n`;
export function patch(m, o = {}) {
  m.onBeforeCompile = s => { const q2 = !!W.q2;
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VP + (o.vPars || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vnorm || ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}\n' + (o.vEnd || ''));
    let f = s.fragmentShader; const add = (k, c) => { if (c) f = f.replace(`#include <${k}>`, `#include <${k}>\n${c}\n`); };
    f = f.replace('#include <common>', '#include <common>\n' + (q2 ? FPQ : FP) + (o.guong ? 'uniform float uGuong;' : '') + (o.chat ? CHAT : '') + (o.fPars || ''));
    add('color_fragment', q2 ? 'doHam();\n' + (o.color || '') : o.color); add('roughnessmap_fragment', o.rough); add('metalnessmap_fragment', o.metal); add('normal_fragment_maps', o.normal); add('emissivemap_fragment', o.emis);
    if (m.isMeshStandardMaterial || m.isMeshLambertMaterial) { add('lights_fragment_begin', `{float fs=farShadow();reflectedLight.directDiffuse*=fs;reflectedLight.directSpecular*=fs;${q2 ? 'if(gHam>0.){float k=1.-smoothstep(0.,2.5,gHam);reflectedLight.directDiffuse*=k;reflectedLight.directSpecular*=k;}' : ''}}`); add('lights_fragment_end', 'if(uDenN>.5)reflectedLight.indirectDiffuse+=diffuseColor.rgb*denDong(inverseTransformDirection(normal,viewMatrix))*(.35+2.7*uNight);' + (q2 ? 'if(gHam>0.){float k=exp(-gHam/13.);reflectedLight.indirectDiffuse*=k;reflectedLight.indirectSpecular*=max(k,.1);reflectedLight.indirectDiffuse+=diffuseColor.rgb*denHam(inverseTransformDirection(normal,viewMatrix));}' : '') + '{vec3 ld=lampLight();reflectedLight.indirectDiffuse+=diffuseColor.rgb*ld+nutHX()*ld*vec3(1.,.56,.17)*diffuseColor.rgb/(diffuseColor.rgb+.28)*1.5;}'); }
    add('opaque_fragment', 'gl_FragColor.rgb*=uWarm;' + (o.guong ? `gl_FragColor.a=1.-uGuong*clamp(${o.guong},0.,1.);` : '')); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => o.key || 'p' + JSON.stringify([o.vert, o.color, o.rough, o.emis, o.normal, o.vEnd]); return m;
}
// Nắng xuyên lá: gọi sau patch(). Theo bóng đổ, mạnh khi nhìn ngược nắng; la: biểu thức 0/1 cho biết chỗ nào là lá
export function xuyenLa(m, la = '1.') {
  const cu = m.onBeforeCompile; m.onBeforeCompile = s => { cu(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS>0
{float bk=max(0.,-dot(geometryNormal,directLight.direction)),nn=max(0.,dot(geometryViewDir,-directLight.direction));reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.27,.30,.085)*${la}*(bk*.45+nn*nn*nn*.6);}
#endif`); };
  return m;
}
