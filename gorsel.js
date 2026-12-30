// Ortak görüntü motoru: HDR çizim + ortam kapanması + hacimsel sis + bloom + renk ayarı, gökyüzü ışığı, GPU parçacık, voronoi parçalama.
// Kaynak: Documents/ortak-gorsel/gorsel.js (oyunlardaki kopyaları elle değiştirme, tools ile dağıt).
import * as T from 'three';
export const TEL = matchMedia('(pointer:coarse)').matches;
// telefonda gölge: 17 doku okuması yerine aradeğerli 4 okuma (kenar yine yumuşak)
if (TEL) { const C = T.ShaderChunk, k = C.shadowmap_pars_fragment, i = k.indexOf('#if defined( SHADOWMAP_TYPE_PCF )', k.indexOf('float getShadow(')), j = k.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', i); if (i > 0 && j > i) C.shadowmap_pars_fragment = k.slice(0, i) + `#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )
vec2 tx=vec2(1.)/shadowMapSize,uv=shadowCoord.xy*shadowMapSize-.5,f=fract(uv);uv=(floor(uv)+.5)*tx;f=smoothstep(0.,1.,f);
shadow=mix(mix(texture2DCompare(shadowMap,uv,shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(tx.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,uv+vec2(0.,tx.y),shadowCoord.z),texture2DCompare(shadowMap,uv+tx,shadowCoord.z),f.x),f.y);
` + k.slice(j); }
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const ORTAK = `precision highp float;varying vec2 u;uniform highp sampler2D tD;uniform mat4 iP,iV;uniform vec2 px;
vec3 gor(vec2 q,float d){vec4 p=iP*vec4(q*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
const AO = n => ORTAK + `uniform mat4 P;uniform float rad,guc;uniform highp sampler2D tG;uniform mat4 mG;uniform float vol,H,mx;uniform vec3 cp;
vec2 otur(vec2 q){return (floor(q/px-.01)+.5)*px;}
float dep(vec4 v){return dot(v,vec4(255./256.,255./65536.,255./16777216.,1./16777216.));}
void main(){vec2 u0=otur(u);float d=textureLod(tD,u0,0.).x;if(d<.0021){gl_FragColor=vec4(1.);return;}bool sk=d>=.99999;
#ifndef HACIM
if(sk){gl_FragColor=vec4(1.);return;}
#endif
vec3 p=gor(u0,min(d,.9999));
vec2 ex=vec2(px.x,0.),ey=vec2(0.,px.y);vec3 l=gor(u0-ex,textureLod(tD,u0-ex,0.).x),r=gor(u0+ex,textureLod(tD,u0+ex,0.).x),b=gor(u0-ey,textureLod(tD,u0-ey,0.).x),t=gor(u0+ey,textureLod(tD,u0+ey,0.).x);
vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p;vec3 n=normalize(cross(dx,dy));
float g=ign(gl_FragCoord.xy),a0=g*6.2832,o=0.;float sr=rad*P[1][1]*.5/-p.z;sr=clamp(sr,px.y*3.,.16);
for(int i=0;i<${n};i++){float f=(float(i)+.5)/${n}.,a=a0+float(i)*2.39996;vec2 q=u0+vec2(cos(a)*px.x/px.y,sin(a))*sr*sqrt(f);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue;q=otur(q);float dq=textureLod(tD,q,0.).x;if(dq<.0021)continue;vec3 v=gor(q,dq)-p;float m=dot(v,v);o+=max(0.,dot(v,n)-.02*rad-.0012*-p.z)/(m/rad+.06*rad)*smoothstep(rad*rad*3.,0.,m);}
float ao=clamp(1.-o*guc*1.5/${n}.,0.,1.);
if(sk)ao=1.;float is=1.;
#ifdef HACIM
vec3 w=(iV*vec4(p,1.)).xyz,dir=w-cp;if(mx>0.){float l=length(dir);w=cp+dir*min(1.,mx/l);dir=w-cp;}float t0=clamp((H-cp.y)/min(dir.y,-1e-4),0.,1.);vec3 a1=cp+dir*t0,st=(w-a1)/10.;vec3 q=a1+st*g;is=0.;float ag=0.;
for(int i=0;i<10;i++){vec4 c=mG*vec4(q,1.);float k=exp(-max(q.y,0.)*2./H)+.15;ag+=k;is+=k*(c.x<0.||c.x>1.||c.y<0.||c.y>1.?1.:step(c.z-.002,dep(textureLod(tG,c.xy,0.))));q+=st;}is/=ag;
#endif
gl_FragColor=vec4(ao,is,0.,1.);}`;
const BULAN = `precision highp float;varying vec2 u;uniform sampler2D tA;uniform highp sampler2D tD;uniform vec2 px;uniform float yk;
float z(float d){return 1./(1.0001-d);}
void main(){float d0=z(textureLod(tD,u-px*.25,0.).x);vec2 s=vec2(0.);float w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=u+(vec2(float(i),float(j))+.5)*px;float k=1./(.02+abs(z(textureLod(tD,q-px*.25,0.).x)/d0-1.)*yk);s+=textureLod(tA,q,0.).xy*k;w+=k;}gl_FragColor=vec4(s/w,0.,1.);}`;
const INDIR = `precision highp float;varying vec2 u;uniform sampler2D tA;uniform vec2 px;uniform float es;
void main(){vec3 c=texture2D(tA,u).rgb*4.;c+=texture2D(tA,u+px*vec2(1.,1.)).rgb+texture2D(tA,u+px*vec2(-1.,1.)).rgb+texture2D(tA,u+px*vec2(1.,-1.)).rgb+texture2D(tA,u-px).rgb;c/=8.;
if(es>0.){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b)),k=clamp(l-es+.35,0.,.7);k=k*k/1.4;c*=max(k,l-es)/max(l,1e-4);}gl_FragColor=vec4(c,1.);}`;
const CIKAR = `precision highp float;varying vec2 u;uniform sampler2D tA,tB;uniform vec2 px;uniform float yay;
void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){float k=(2.-abs(float(i)))*(2.-abs(float(j)))/16.;c+=texture2D(tA,u+vec2(float(i),float(j))*px).rgb*k;}gl_FragColor=vec4(texture2D(tB,u).rgb+c*yay,1.);}`;
const SON = ORTAK + `uniform sampler2D tR,tA,tB;uniform vec3 cp,sisC,gunC,tepeC,dipC;uniform float bl,aoK,yog,H,poz,doy,kon,kar,uz,volK,dY,duz;
vec3 notr(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float n=1.-.0576/(p+.24-.76);c*=n/p;return mix(vec3(n),c,1./(.15*(p-n)+1.));}
#ifdef FXA
vec3 al(vec2 q){return texture2D(tR,q).rgb;}float pl(vec3 c){float l=dot(c,vec3(.299,.587,.114));return l/(1.+l);}
vec3 yum(){vec3 m=al(u);float M=pl(m),a=pl(al(u+px*vec2(-1.,-1.))),b=pl(al(u+px*vec2(1.,-1.))),e=pl(al(u+px*vec2(-1.,1.))),f=pl(al(u+px)),lo=min(M,min(min(a,b),min(e,f))),hi=max(M,max(max(a,b),max(e,f)));if(hi-lo<max(.03,hi*.11))return m;vec2 d=vec2((e+f)-(a+b),(a+e)-(b+f));float k=1./(min(abs(d.x),abs(d.y))+max((a+b+e+f)*.03,.008));d=clamp(d*k,-6.,6.)*px;vec3 A=.5*(al(u-d*.167)+al(u+d*.167)),B=A*.5+.25*(al(u-d*.5)+al(u+d*.5));float l=pl(B);return l<lo||l>hi?A:B;}
#endif
void main(){
#ifdef FXA
vec3 c=yum();
#else
vec3 c=texture2D(tR,u).rgb;
#endif
#ifdef AOV
vec2 a=texture2D(tA,u).xy;
#else
vec2 a=vec2(1.);
#endif
float ao=mix(1.,a.x,aoK);c*=mix(vec3(ao),vec3(1.),.35*(1.-ao)*clamp(c,0.,1.));
float d=texture2D(tD,u).x;if(yog>0.&&d>.0021){vec3 w=(iV*vec4(gor(u,min(d,.99995)),1.)).xyz;if(d>.99999&&dY<0.){vec3 e=w-cp;w=cp+e*((dY-cp.y)/min(e.y,-1e-3));}float L=distance(w,cp),y0=clamp(w.y,0.,H*8.),y1=max(cp.y,y0+.01);float S=yog*H*(exp(-y0/H)-exp(-y1/H))/(y1-y0)*L+uz*max(0.,L-cp.y*1.25);if(w.y<-.05&&d<.99999)S*=.25;float T=exp(-S);c=c*T+(sisC*mix(1.,.55+.45*a.y,volK)+gunC*a.y*volK)*(1.-T);}
c+=texture2D(tB,u).rgb*bl;c*=poz;c=max(c,0.);c=mix(notr(c),min(c,vec3(1.)),duz);
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,doy);c=mix(c,c*c*(3.-2.*c),kon);l=clamp(l,0.,1.);c+=dipC*(1.-l)*(1.-l)*l*4.+tepeC*l*l*.5;
vec2 q=u-.5;c*=1.-kar*smoothstep(.18,.75,dot(q,q)*1.6);
c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(ign(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}`;

// ---- görünmeyeni çizme: InstancedMesh kopyalarından yalnız kameranın gördükleri (ve gölgesi görünenler) karta gider.
// Oyunun kendi dizilerine dokunmaz: çizim anında sıkıştırılmış bir kopya takılır, hemen ardından asıl dizi geri konur.
const eF = new T.Frustum(), eM = new T.Matrix4(), eN = new T.Matrix4(), eK = new T.Sphere(), eV = new T.Vector3(), eG = new T.Vector3(), eC = new WeakMap(), eT = []; export const eleme = { acik: 1, cizilen: 0, elenen: 0 };
function ele(sc, cam, sun) {
  eleme.cizilen = eleme.elenen = 0; if (!eleme.acik) return; cam.updateMatrixWorld(); eF.setFromProjectionMatrix(eM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let gol = 0; if (sun?.castShadow) { eG.copy(sun.target.position).sub(sun.position).normalize(); if (eG.y < -.15) { eG.multiplyScalar(-1 / eG.y); gol = 1; } }
  sc.traverseVisible(o => { if (!o.isInstancedMesh || o.count < 6 || o.userData.hep || o.morphTexture || o.isBatchedMesh) return; const g = o.geometry, n = o.count, u = (g.index ? g.index.count : g.attributes.position.count) / 3; if (u * n < 1200) return;
    let c = eC.get(o); if (!c) { c = { g: null, ozel: 0 }; eC.set(o, c); } if (c.g !== g) { c.g = g; c.ozel = Object.values(g.attributes).some(a => a.isInstancedBufferAttribute || a.isInstancedInterleavedBuffer || a.data?.isInstancedInterleavedBuffer); } if (c.ozel) return; if (!g.boundingSphere) g.computeBoundingSphere(); const bs = g.boundingSphere; if (!(bs.radius >= 0)) return;
    const S = o.instanceMatrix.array, R = o.instanceColor?.array, N = o.instanceMatrix.count, dw = o.matrixWorld; if (!c.m || c.m.count < N) { c.m = new T.InstancedBufferAttribute(new Float32Array(N * 16), 16); c.m.setUsage(T.DynamicDrawUsage); } if (R && (!c.r || c.r.count < N || c.r.itemSize !== o.instanceColor.itemSize)) { c.r = new T.InstancedBufferAttribute(new Float32Array(N * o.instanceColor.itemSize), o.instanceColor.itemSize); c.r.setUsage(T.DynamicDrawUsage); }
    const D = c.m.array, k = o.instanceColor?.itemSize || 3, Q = c.r?.array; let j = 0; for (let i = 0; i < n; i++) { const a = i * 16; eN.fromArray(S, a).premultiply(dw); eK.center.copy(bs.center).applyMatrix4(eN); const y = bs.radius * eN.getMaxScaleOnAxis(); if (!(y > 1e-5)) continue; eK.radius = y * 1.15 + .15; let v = eF.intersectsSphere(eK); if (!v && gol && o.castShadow) { eV.copy(eK.center); for (let t = 1; t < 4 && !v; t++) { eK.center.copy(eV).addScaledVector(eG, t / 3 * (y * 2 + 2)); v = eF.intersectsSphere(eK); } } if (!v) continue; for (let q = 0; q < 16; q++) D[j * 16 + q] = S[a + q]; if (R) for (let q = 0; q < k; q++) Q[j * k + q] = R[i * k + q]; j++; }
    eleme.cizilen += j * u; eleme.elenen += (n - j) * u; if (j === n) return; c.m.clearUpdateRanges(); c.m.addUpdateRange(0, j * 16); c.m.needsUpdate = true; if (R) { c.r.clearUpdateRanges(); c.r.addUpdateRange(0, j * k); c.r.needsUpdate = true; } eT.push([o, o.instanceMatrix, o.instanceColor, n, o.frustumCulled]); o.instanceMatrix = c.m; if (R) o.instanceColor = c.r; o.count = j; o.frustumCulled = false; }); }
function geriKoy() { for (const [o, m, r, n, f] of eT) { o.instanceMatrix = m; o.instanceColor = r; o.count = n; o.frustumCulled = f; } eT.length = 0; }
// aynı köşeler birleşir: görüntü birebir aynı, köşe hesabı ve bellek azalır. Köşeleri sonradan değişen modele uygulama
export function dizinle(g) {
  if (g.index || !g.attributes.position) return g; const K = Object.keys(g.attributes), A = K.map(k => g.attributes[k]), n = A[0].count; if (n < 60 || A.some(a => a.isInterleavedBufferAttribute || a.count !== n)) return g; const h = new Map(), ix = new Uint32Array(n), sec = [];
  for (let i = 0; i < n; i++) { let k = ''; for (const a of A) for (let c = 0; c < a.itemSize; c++) k += Math.round(a.array[i * a.itemSize + c] * 4096) + ','; let j = h.get(k); if (j === undefined) { h.set(k, j = sec.length); sec.push(i); } ix[i] = j; }
  if (sec.length > n * .8) return g; A.forEach((a, q) => { const s = a.itemSize, D = new a.array.constructor(sec.length * s); sec.forEach((i, j) => { for (let c = 0; c < s; c++) D[j * s + c] = a.array[i * s + c]; }); g.setAttribute(K[q], new T.BufferAttribute(D, s, a.normalized)); }); g.setIndex(new T.BufferAttribute(sec.length < 65536 ? new Uint16Array(ix) : ix, 1)); return g; }

// ---- telefon kalitesi: 2 kat çözünürlük + ortam gölgesiyle başlar, 1,5 katın altına ve gölgesize asla inmez.
// Kademe 2,6 saniyelik ortalamayla iner; hiçbir kısma işe yaramazsa (güç tasarrufunda ekran zaten 30 karedir) kalite geri verilir.
export const TELK = [[2, 2, 2048], [1, 2, 2048], [1, 1.75, 1536], [1, 1.5, 1024]];
export function telKademe(uygula, ad) { const A = 'hg1-kalite:' + ad, t0 = performance.now(); let k = 0, S = 0, N = 0, E = 0, dur = 0, ort = 16; try { localStorage.removeItem('hg1-gk:' + ad); const v = JSON.parse(localStorage.getItem(A) || 'null'); if (v && Date.now() - v.z < 6048e5) k = Math.max(0, Math.min(TELK.length - 1, v.k | 0)); } catch { }
  const gec = i => { k = i; uygula(i); }, yaz = () => { try { localStorage.setItem(A, JSON.stringify({ k, z: Date.now() })); } catch { } };
  const F = ms => { if (dur || document.hidden || ms > 250 || performance.now() - t0 < 2500) { S = N = 0; return; } N++; if ((S += ms) < 2600) return; ort = S / N; S = N = 0; if (k >= TELK.length - 1) { dur = 1; if (E && ort > E * .93) { gec(1); yaz(); } return; } if (ort < (k ? 22 : 19.5)) return; E ||= ort; gec(k + 1); yaz(); }; Object.defineProperty(F, 'k', { get: () => k }); F.durum = () => [ort, k, dur]; return F; }

export class Gorsel {
  // kal: 3 hepsi, 2 hacimsiz + az örnek, 1 yalnız bloom + renk, 0 doğrudan çizim
  constructor(rd, kal = 3) {
    this.rd = rd; const gl = rd.getContext(); if (!rd.extensions.has('EXT_color_buffer_float') && !rd.extensions.has('EXT_color_buffer_half_float')) kal = 0; gl.getExtension('OES_texture_float_linear');
    this.kal = kal; this.a = { ao: .85, aoR: 1, bloom: .5, esik: 1, poz: 1, doy: 1.06, kon: .12, kar: .22, sis: '#dfeaff', gun: '#ffe6bd', yog: 0, uz: 0, dY: 0, mx: 0, H: 4, vol: .6, dip: '#0a0f1c', tepe: '#0a0703', dipK: .25, tepeK: .2 };
    this.sc = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)).setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))); this.q.frustumCulled = false; this.sc.add(this.q);
    const m = (f, u, d) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, defines: d || {}, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false }), v = x => ({ value: x ?? null });
    this.iV = new T.Matrix4(); const o = { tD: v(), iP: v(), iV: v(this.iV), px: v(new T.Vector2()), cp: v(new T.Vector3()) };
    const aou = () => ({ ...o, px: v(new T.Vector2()), P: v(), rad: v(1), guc: v(1), tG: v(), mG: v(new T.Matrix4()), vol: v(0), H: v(4), mx: v(0) });
    this.mA = [m(AO(8), aou()), m(AO(12), aou(), { HACIM: 1 }), m(AO(12), aou())]; this.mBl = m(BULAN, { tA: v(), tD: o.tD, px: v(new T.Vector2()), yk: v(12) }); this.mI = m(INDIR, { tA: v(), px: v(new T.Vector2()), es: v(0) }); this.mC = m(CIKAR, { tA: v(), tB: v(), px: v(new T.Vector2()), yay: v(.8) });
    const su = { ...o, tR: v(), tA: v(), tB: v(), sisC: v(new T.Color()), gunC: v(new T.Color()), tepeC: v(new T.Color()), dipC: v(new T.Color()), bl: v(0), aoK: v(1), yog: v(0), H: v(4), poz: v(1), doy: v(1), kon: v(0), kar: v(0), uz: v(0), volK: v(0), dY: v(0), duz: v(0) };
    this.mS = [m(SON, su, TEL ? { FXA: 1 } : {}), m(SON, su, TEL ? { AOV: 1, FXA: 1 } : { AOV: 1 })]; this.o = o; this.w = 0;
  }
  seviye(k) { if (k === this.kal) return; this.kal = k; this.w && this.boyut(this.w, this.h); }
  sil() { for (const r of [this.R, this.A, this.A2, ...(this.M || []), ...(this.N || [])]) { r?.depthTexture?.dispose(); r?.dispose(); } this.R = null; }
  boyut(w, h) { // gerçek piksel
    this.w = w = Math.max(2, w | 0); this.h = h = Math.max(2, h | 0); this.sil(); if (!this.kal) return; const hf = this.rd.extensions.has('EXT_color_buffer_float') && !this.a.alfa ? { type: T.HalfFloatType, format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: T.HalfFloatType }, HF = { ...hf, depthBuffer: false }; this.derin = this.kal > 1 || this.a.yog > 0;
    const d = this.derin ? new T.DepthTexture(w, h, T.UnsignedIntType) : null; if (d) d.minFilter = d.magFilter = T.NearestFilter; this.R = new T.WebGLRenderTarget(w, h, { ...hf, samples: this.ms ?? (TEL ? 0 : this.kal > 1 ? 4 : 2), ...(d ? { depthTexture: d } : {}) });
    const a = Math.ceil(w / 2), b = Math.ceil(h / 2), G = { type: T.UnsignedByteType, depthBuffer: false }; if (this.kal > 1) { this.A = new T.WebGLRenderTarget(a, b, G); this.A2 = new T.WebGLRenderTarget(a, b, G); }
    const hf1 = this.kal === 1; this.M = []; this.N = []; let x = hf1 ? Math.ceil(w / 4) : a, y = hf1 ? Math.ceil(h / 4) : b; for (let i = 0; i < (hf1 ? 4 : 6) && Math.min(x, y) > 6; i++) { this.M.push(new T.WebGLRenderTarget(x, y, HF)); if (i) this.N.push(new T.WebGLRenderTarget(this.M[i - 1].width, this.M[i - 1].height, HF)); x = Math.ceil(x / 2); y = Math.ceil(y / 2); }
  }
  p(m, t) { this.q.material = m; this.rd.setRenderTarget(t || null); this.rd.render(this.sc, this.cam); }
  ciz(sc, cam, sun, ust) { // ust: {sc, cam} elde tutulan silah gibi en öndeki sahne
    if (this.eleme !== 0) ele(sc, cam, sun); try { this.ciz_(sc, cam, sun, ust); } finally { geriKoy(); }
  }
  ciz_(sc, cam, sun, ust) {
    const rd = this.rd, a = this.a; if (!this.kal || !this.R) { rd.toneMapping = a.duz ? T.NoToneMapping : T.NeutralToneMapping; rd.toneMappingExposure = a.poz; rd.setRenderTarget(null); if (!rd.autoClear) rd.clear(); rd.render(sc, cam); if (ust) { rd.clearDepth(); rd.render(ust.sc, ust.cam); } return; }
    if (a.yog > 0 && !this.derin) this.boyut(this.w, this.h); rd.toneMapping = T.NoToneMapping; rd.setRenderTarget(this.R); const oc = rd.autoClear; if (!oc) rd.clear(); rd.render(sc, cam); if (ust) { const gl = rd.getContext(); rd.autoClear = false; gl.depthRange(0, .002); rd.render(ust.sc, ust.cam); gl.depthRange(0, 1); rd.autoClear = oc; } this.cizim = rd.info.render.triangles; const as = rd.shadowMap.autoUpdate; rd.shadowMap.autoUpdate = false;
    const o = this.o; o.tD.value = this.R.depthTexture; o.iP.value = cam.projectionMatrixInverse; this.iV.copy(cam.matrixWorld); o.cp.value.setFromMatrixPosition(cam.matrixWorld); let hac = 0;
    if (this.kal > 1) { const g = sun?.castShadow && sun.shadow.map; hac = this.kal > 2 && g && a.yog > 0 ? 1 : 0; const m = this.mA[this.kal > 2 ? hac ? 1 : 2 : 0], u = m.uniforms; u.P.value = cam.projectionMatrix; u.rad.value = a.aoR; u.guc.value = 1; u.px.value.set(1 / this.w, 1 / this.h); u.H.value = a.H; u.mx.value = a.mx; if (hac) { u.tG.value = g.texture; u.mG.value.copy(sun.shadow.matrix); } this.p(m, this.A); const b = this.mBl.uniforms; b.tA.value = this.A.texture; b.px.value.set(1 / this.A.width, 1 / this.A.height); this.p(this.mBl, this.A2); }
    const I = this.mI.uniforms, C = this.mC.uniforms, n = this.M.length; for (let i = 0; i < n; i++) { const s = i ? this.M[i - 1] : this.R; I.tA.value = s.texture; I.px.value.set(1 / s.width, 1 / s.height); I.es.value = i ? 0 : a.esik; this.p(this.mI, this.M[i]); }
    let s = this.M[n - 1]; for (let i = n - 2; i >= 0; i--) { C.tA.value = s.texture; C.tB.value = this.M[i].texture; C.px.value.set(1 / s.width, 1 / s.height); this.p(this.mC, this.N[i]); s = this.N[i]; }
    const m = this.mS[this.kal > 1 ? 1 : 0], u = m.uniforms; o.px.value.set(1 / this.w, 1 / this.h); u.tR.value = this.R.texture; u.tA.value = this.A2?.texture; u.tB.value = s.texture; u.bl.value = a.bloom * .35; u.aoK.value = a.ao; u.yog.value = a.yog; u.uz.value = a.uz; u.duz.value = a.duz || 0; u.dY.value = a.dY; u.H.value = a.H; u.poz.value = a.poz; u.doy.value = a.doy; u.kon.value = a.kon; u.kar.value = a.kar; u.volK.value = hac ? a.vol : 0; u.sisC.value.set(a.sis); u.gunC.value.set(a.gun).multiplyScalar(.5); u.dipC.value.set(a.dip).multiplyScalar(a.dipK); u.tepeC.value.set(a.tepe).multiplyScalar(a.tepeK);
    this.p(m, null); rd.shadowMap.autoUpdate = as;
  }
}
// Kare süresine göre kademe düşürür; geri yükseltmez (gidip gelme göz yorar)
// ad verilirse bulunan kademe 7 gün hatırlanır: zayıf telefon her açılışta baştan takılmaz. Ölçüm kare sayısına değil süreye bağlı (yavaş cihaz da hızlı uyum sağlar)
export function koruyucu(adimlar, sinir = 24, ad = '') {
  let ort = 16, sure = 0, k = 0; const A = 'hg1-gk:' + ad, in_ = () => adimlar[k++]();
  if (ad) try { const v = JSON.parse(localStorage.getItem(A) || 'null'); if (v && Date.now() - v.z < 6048e5) while (k < Math.min(v.k, adimlar.length)) in_(); } catch { }
  return Object.assign(ms => { if (ms > 1000 || document.hidden) return; ort += (ms - ort) * Math.min(.3, ms / 500); if ((sure += ms) < 2200 || ort < sinir || k >= adimlar.length) return; in_(); sure = 0; ort = 16; if (ad) try { localStorage.setItem(A, JSON.stringify({ k, z: Date.now() })); } catch { } }, { durum: () => [ort, k] });
}

// ---- gökyüzü ışığı (HDR): yansıma ve dolgu ışığı buradan gelir
export function ortam(rd, o) { // {ust, ufuk, yer, gun, yon:Vector3, gunG, bulut}
  const c = x => new T.Color(x), s = new T.Scene(), m = new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: { a: { value: c(o.ust) }, b: { value: c(o.ufuk) }, y: { value: c(o.yer) }, g: { value: c(o.gun).multiplyScalar(o.gunG ?? 14) }, d: { value: o.yon.clone().normalize() }, bu: { value: o.bulut ?? .35 } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 v;uniform vec3 a,b,y,g,d;uniform float bu;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 q=normalize(v);vec3 c=q.y>0.?mix(b,a,pow(q.y,.55)):mix(b*.7,y*.55,smoothstep(0.,.25,-q.y));if(q.y>.02){vec2 p=q.xz/(q.y+.25)*1.6;float k=n(p)*.55+n(p*2.1+3.)*.3+n(p*4.3)*.15;c=mix(c,vec3(1.5)*max(b,vec3(.12)),smoothstep(.48,.75,k)*bu*smoothstep(.02,.2,q.y));}
float s=max(0.,dot(q,d));c+=g*(smoothstep(.985,.996,s)+.02*pow(s,24.));gl_FragColor=vec4(c,1.);}` })); s.add(m);
  const p = new T.PMREMGenerator(rd), t = rd.toneMapping; rd.toneMapping = T.NoToneMapping; const r = p.fromScene(s, .02, .1, 50); rd.toneMapping = t; p.dispose(); m.geometry.dispose(); m.material.dispose(); return r;
}

// ---- GPU parçacık: tek çizim, konum formülden (CPU yalnız doğuşta çalışır)
export const TUR = { duman: 0, kivilcim: 1, parca: 2, isik: 3 };
export class Parcacik {
  constructor(n = 900) {
    const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; this.n = n; this.i = 0; this.t = 0; this.A = {};
    for (const k of ['p', 'v', 'c', 'k']) { const a = this.A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute('a' + k, a); } for (let i = 0; i < n; i++) this.A.p.array[i * 4 + 3] = -1e3;
    this.u = { t: { value: 0 }, gun: { value: new T.Color('#fff') } };
    this.m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: this.u, vertexShader: `attribute vec4 ap,av,ac,ak;uniform float t;varying vec2 q;varying vec4 c;varying float k,f,tn;
void main(){float s=t-ap.w;f=s/av.w;k=ak.x;c=ac;q=position.xy;if(f<0.||f>1.){gl_Position=vec4(2.,2.,2.,1.);return;}float d=ak.w;vec3 p=ap.xyz+av.xyz*(1.-exp(-d*s))/d;p.y+=.5*ak.z*s*s;
float b=ac.a*(k<.5?.45+f*1.1:k<1.5?1.-f*.7:k<2.5?1.-f*f:sin(f*3.1416));float a=ak.y+s*(k<.5?.5:k>1.5&&k<2.5?7.*fract(ak.y*7.)-3.5:0.);tn=a;vec4 m=viewMatrix*vec4(p,1.);vec2 e=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;if(k>1.5&&k<2.5)e.y*=cos(s*9.+ak.y*5.);
if(k>.5&&k<1.5){vec3 vv=(viewMatrix*vec4(av.xyz*exp(-d*s)+vec3(0.,ak.z*s,0.),0.)).xyz;vec2 n=normalize(vv.xy+1e-4);e=n*position.x*(1.5+length(vv.xy)*.12)+vec2(-n.y,n.x)*position.y*.35;}
m.xy+=e*b;gl_Position=projectionMatrix*m;}`, fragmentShader: `varying vec2 q;varying vec4 c;varying float k,f,tn;uniform vec3 gun;
void main(){float r=length(q)*2.;if(k<.5){if(r>1.)discard;vec2 n=mat2(cos(tn),-sin(tn),sin(tn),cos(tn))*q;float s=.72+.5*n.y+.15*n.x;float y=.5+.5*sin(q.x*9.+tn*3.)*sin(q.y*8.-tn);float a=smoothstep(1.,.15,r+y*.22)*(1.-f)*sqrt(1.-f)*.85*smoothstep(0.,.06,f);gl_FragColor=vec4(c.rgb*gun*s*a,a);}
else if(k<1.5){float a=smoothstep(1.,0.,r)*(1.-f*f);gl_FragColor=vec4(c.rgb*a*3.,a*.2);}
else if(k<2.5){vec2 z=abs(q);if(max(z.x,z.y*1.4)>.42)discard;float a=1.-smoothstep(.75,1.,f);gl_FragColor=vec4(c.rgb*gun*(.75+.35*sin(tn*3.))*a,a);}
else{float a=(smoothstep(1.,0.,r)*.35+smoothstep(.35,0.,r))*(1.-f);gl_FragColor=vec4(c.rgb*a*2.2,a*.1);}}` })); this.m.frustumCulled = false; this.m.renderOrder = 20; this.C = new T.Color();
  }
  at(k, x, y, z, vx, vy, vz, om, bo, renk, g = 0, su = 1.5) { const i = this.i = (this.i + 1) % this.n, j = i * 4, A = this.A, C = renk.isColor ? renk : this.C.set(renk); A.p.array.set([x, y, z, this.t], j); A.v.array.set([vx, vy, vz, om], j); A.c.array.set([C.r, C.g, C.b, bo], j); A.k.array.set([k, Math.random() * 6.28, g, su], j); this.kir = Math.min(this.n, (this.kir || 0) + 1); }
  sifirla() { this.A.p.array.fill(-1e3); this.A.p.clearUpdateRanges(); this.A.p.needsUpdate = true; }
  adim(dt) { this.t += dt; this.u.t.value = this.t; const n = this.kir; if (!n) return; this.kir = 0; const s = this.i - n + 1; for (const k in this.A) { const a = this.A[k]; a.clearUpdateRanges(); if (s >= 0) a.addUpdateRange(s * 4, n * 4); else { a.addUpdateRange(0, (this.i + 1) * 4); a.addUpdateRange((s + this.n) * 4, -s * 4); } a.needsUpdate = true; } }
}

// ---- voronoi parçalama: yüzeyi hücrelere keser, içine dolgu çekirdeği koyar
export function parcala(geo, n, rnd, dolgu = '#b9b4ad') { // -> [{geo, x,y,z, r}]
  const at = Object.keys(geo.attributes).filter(k => !geo.attributes[k].isInstancedBufferAttribute), sz = at.map(k => geo.attributes[k].itemSize), of = []; let st = 0; for (const s of sz) { of.push(st); st += s; } const ip = of[at.indexOf('position')], g = geo.index ? geo.toNonIndexed() : geo, V = g.attributes.position.count; g.computeBoundingBox(); const b = g.boundingBox, S = b.getSize(new T.Vector3()), kat = Math.max(1, Math.round(n * S.y / (S.x + S.y + S.z) * .9));
  const oku = i => { const v = new Array(st); at.forEach((k, a) => { const A = g.attributes[k]; for (let c = 0; c < sz[a]; c++) v[of[a] + c] = A.array[i * sz[a] + c]; }); return v; }, ucg = []; for (let i = 0; i < V; i += 3) ucg.push([oku(i), oku(i + 1), oku(i + 2)]);
  const T0 = Array.from({ length: n }, (_, i) => [b.min.x + S.x * (.08 + .84 * rnd()), b.min.y + S.y * ((i % kat) + .15 + .7 * rnd()) / kat, b.min.z + S.z * (.08 + .84 * rnd())]), C = new T.Color(dolgu), out = [];
  const kes = (P, N, d, o, yeni) => { const R = []; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], a = A[o] * N[0] + A[o + 1] * N[1] + A[o + 2] * N[2] - d, c = B[o] * N[0] + B[o + 1] * N[1] + B[o + 2] * N[2] - d; if (a <= 0) R.push(A); if (a * c < 0) { const t = a / (a - c), q = A.map((x, k) => x + (B[k] - x) * t); R.push(q); yeni?.push(q); } } return R; };
  const m = [b.min.x + S.x * .17, b.min.y + S.y * .02, b.min.z + S.z * .17], M = [b.max.x - S.x * .17, b.min.y + S.y * .56, b.max.z - S.z * .17], ku = [[0, 2, 6, 4], [1, 5, 7, 3], [0, 4, 5, 1], [2, 3, 7, 6], [0, 1, 3, 2], [4, 6, 7, 5]].map(f => f.map(i => [i & 4 ? M[0] : m[0], i & 2 ? M[1] : m[1], i & 1 ? M[2] : m[2]]));
  for (const p of T0) {
    const pl = T0.filter(q => q !== p).map(q => { const N = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; return [N, (q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - p[0] * p[0] - p[1] * p[1] - p[2] * p[2]) / 2]; }), O = [], ekle = P => { for (let i = 1; i < P.length - 1; i++) O.push(P[0], P[i], P[i + 1]); };
    for (const t of ucg) { let P = t; for (const [N, d] of pl) { P = kes(P, N, d, ip); if (P.length < 3) break; } if (P.length > 2) ekle(P); }
    let F = ku; for (const [N, d] of pl) { const Y = []; F = F.map(f => kes(f, N, d, 0, Y)).filter(f => f.length > 2); if (Y.length > 2) { const c = [0, 1, 2].map(k => Y.reduce((a, y) => a + y[k], 0) / Y.length), l = Math.hypot(...N), n1 = N.map(x => x / l), e = Math.abs(n1[1]) < .9 ? [0, 1, 0] : [1, 0, 0], a = [n1[1] * e[2] - n1[2] * e[1], n1[2] * e[0] - n1[0] * e[2], n1[0] * e[1] - n1[1] * e[0]], bb = [n1[1] * a[2] - n1[2] * a[1], n1[2] * a[0] - n1[0] * a[2], n1[0] * a[1] - n1[1] * a[0]], aci = y => Math.atan2((y[0] - c[0]) * bb[0] + (y[1] - c[1]) * bb[1] + (y[2] - c[2]) * bb[2], (y[0] - c[0]) * a[0] + (y[1] - c[1]) * a[1] + (y[2] - c[2]) * a[2]); F.push(Y.sort((x, y) => aci(x) - aci(y))); } }
    for (const f of F) { const u = [0, 1, 2].map(k => f[1][k] - f[0][k]), w = [0, 1, 2].map(k => f[2][k] - f[0][k]); let N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N); if (l < 1e-9) continue; N = N.map(x => x / l); const dis = N[0] * (f[0][0] - p[0]) + N[1] * (f[0][1] - p[1]) + N[2] * (f[0][2] - p[2]) < 0; if (dis) { f.reverse(); N = N.map(x => -x); }
      ekle(f.map(y => { const v = new Array(st).fill(0); at.forEach((k, a) => { const s = k === 'position' ? y : k === 'normal' ? N : k === 'color' ? [C.r, C.g, C.b] : k === 'fx' ? [0, 0, .95, 0] : null; if (s) for (let c = 0; c < sz[a]; c++) v[of[a] + c] = s[c] ?? 0; }); return v; })); }
    if (O.length < 6) continue; const c = [0, 0, 0]; for (const v of O) for (let k = 0; k < 3; k++) c[k] += v[ip + k] / O.length; let r = 0; const G = new T.BufferGeometry(); at.forEach((k, a) => { const A = new Float32Array(O.length * sz[a]); O.forEach((v, i) => { for (let q = 0; q < sz[a]; q++) A[i * sz[a] + q] = v[of[a] + q] - (k === 'position' ? c[q] : 0); }); G.setAttribute(k, new T.BufferAttribute(A, sz[a])); }); const A = G.attributes.position.array; for (let i = 0; i < A.length; i += 3) r = Math.max(r, Math.hypot(A[i], A[i + 1], A[i + 2])); out.push({ geo: G, x: c[0], y: c[1], z: c[2], r });
  }
  return out;
}
// ---- alan ağırlıklı yumuşak normal: geniş yüz düz kalır, pah ve yuvarlaklar yumuşar
export function yumusat(P, N, ac = .5) { // sıralı üçgen dizileri
  const V = P.length / 3, F = new Float32Array(P.length), h = new Map(); for (let i = 0; i < V; i += 3) { const a = i * 3, x1 = P[a + 3] - P[a], y1 = P[a + 4] - P[a + 1], z1 = P[a + 5] - P[a + 2], x2 = P[a + 6] - P[a], y2 = P[a + 7] - P[a + 1], z2 = P[a + 8] - P[a + 2], n = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; for (let k = 0; k < 9; k++) F[a + k] = n[k % 3]; }
  for (let i = 0; i < V; i++) { const k = Math.round(P[i * 3] * 500) + ',' + Math.round(P[i * 3 + 1] * 500) + ',' + Math.round(P[i * 3 + 2] * 500), a = h.get(k); a ? a.push(i) : h.set(k, [i]); }
  const O = new Float32Array(P.length); for (const L of h.values()) for (const i of L) { const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; let x = 0, y = 0, z = 0; for (const j of L) if (N[j * 3] * nx + N[j * 3 + 1] * ny + N[j * 3 + 2] * nz > ac) { x += F[j * 3]; y += F[j * 3 + 1]; z += F[j * 3 + 2]; } const l = Math.hypot(x, y, z); if (l > 1e-12) { O[i * 3] = x / l; O[i * 3 + 1] = y / l; O[i * 3 + 2] = z / l; } else { O[i * 3] = nx; O[i * 3 + 1] = ny; O[i * 3 + 2] = nz; } } return O;
}
// ---- döşenebilir gürültü dokusu: RG = eğim, B = yükseklik, A = ince tane
export function gurultu(rd, N = 256) {
  const r = (() => { let a = 7; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(), H = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  for (let o = 0, f = 4, g = .5; o < 5; o++, f *= 2, g *= .55) { const L = Float32Array.from({ length: f * f }, r), k = f / N; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = x * k, b = y * k; const i = a | 0, j = b | 0; a -= i; b -= j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = (i + 1) % f, q = (j + 1) % f; H[y * N + x] += g * ((L[j * f + i] * (1 - a) + L[j * f + p] * a) * (1 - b) + (L[q * f + i] * (1 - a) + L[q * f + p] * a) * b); } }
  let a = 9, b = 0; for (const h of H) { a = Math.min(a, h); b = Math.max(b, h); } for (let i = 0; i < H.length; i++) H[i] = (H[i] - a) / (b - a); const e = v => Math.max(0, Math.min(255, 127.5 + v * 1100));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = i * 4; D[j] = e(H[y * N + (x + N - 1) % N] - H[y * N + (x + 1) % N]); D[j + 1] = e(H[((y + N - 1) % N) * N + x] - H[((y + 1) % N) * N + x]); D[j + 2] = H[i] * 255; D[j + 3] = r() * 255; }
  const t = new T.DataTexture(D, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(TEL ? 2 : 8, rd.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}

// ---- eski (Lambert) malzemenin yerine geçen PBR malzeme: aynı parametreler, üstüne ince yüzey dokusu
export const NZ = { value: null };
// telefonda ucuz yol: dolaylı ışık yarı küre ışığından gelir, ortam yansıması yalnız parlak yüzeylerde okunur
export const hafif = s => { if (TEL) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
if(material.roughness<.5)radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*smoothstep(.5,.36,material.roughness);
#endif`); };
// kendi malzemelerini kuran oyunlar için: telefonda bütün malzemeler hafif ışık yolunu kullanır (ilk çizimden önce çağır, yarı küre ışığını artır)
export const hafifHepsi = () => { if (TEL && !T.ShaderChunk._hf) { T.ShaderChunk._hf = '1'; const s = { fragmentShader: '#include <lights_fragment_maps>' }; hafif(s); T.ShaderChunk.lights_fragment_maps = s.fragmentShader; } return TEL; };
// ortam haritasının dağınık ışığı yerine, aynı renklerde ucuz yarı küre ışığı (yalnız telefonda)
export const ortamIsik = (sc, o, g) => { if (!TEL) return; const h = sc.userData.oI ||= (() => { const l = new T.HemisphereLight(); sc.add(l); return l; })(); h.color.copy(o.ust).lerp(o.ufuk, .45); h.groundColor.copy(o.yer).lerp(o.ufuk, .2); h.intensity = Math.PI * g; };
export class PBR extends T.MeshStandardMaterial {
  constructor(o = {}) { super({ roughness: .62, metalness: 0, ...o }); this.tane = o.map ? 0 : 1; }
  onBeforeCompile(s) { hafif(s); if (!this.tane || !NZ.value) return; s.uniforms.tNz = NZ; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fx;varying vec3 vOz,vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOz=position;vFx=fx;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOz,vFx;uniform sampler2D tNz;').replace('#include <roughnessmap_fragment>', 'float gz=' + (TEL ? '.5' : 'texture2D(tNz,vec2(vOz.x+vOz.y*.71,vOz.z+vOz.y*.53)*.21).b') + ';float r0=vFx.x>0.?vFx.x:roughness,roughnessFactor=clamp(r0+(gz-.5)*.4*r0,.05,1.);diffuseColor.rgb*=.95+.1*gz;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(metalness,vFx.y);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFx.z;'); }
  customProgramCacheKey() { return 'pbr' + this.tane; } }
// mat geniş yüzeyler: telefonda ucuz Lambert, bilgisayarda PBR
export const mat = (o = {}) => { if (!TEL) return new PBR(o); const { roughness, metalness, ...k } = o; return new T.MeshLambertMaterial(k); };
// birleşik geometride her rengin malzemesi: tablo {renk: [pürüz, metal, ışıma]}
const anahtar = new Map(), AC = new T.Color(), kod = (r, g, b) => (r * 1023 | 0) * 1048576 + (g * 1023 | 0) * 1024 + (b * 1023 | 0);
export const malzemeler = o => { for (const k in o) for (const c of k.split(' ')) { AC.set(c); anahtar.set(kod(Math.fround(AC.r), Math.fround(AC.g), Math.fround(AC.b)), o[k]); } };
export function fxEkle(g) { const c = g.attributes.color, n = c.count, f = new Float32Array(n * 3); let v = 0; for (let i = 0; i < n; i++) { const m = anahtar.get(kod(c.getX(i), c.getY(i), c.getZ(i))); if (m) { f.set(m, i * 3); v = 1; } } if (v) g.setAttribute('fx', new T.BufferAttribute(f, 3)); return g; }
// yansıtan su: üstüne resimli doku verilebilir
export class Su extends T.MeshStandardMaterial { constructor(o = {}) { super({ roughness: .09, metalness: 0, ...o }); this.akis = { value: 0 }; } onBeforeCompile(s) { hafif(s); s.uniforms.tNz = NZ; s.uniforms.akis = this.akis; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDn;').replace('#include <project_vertex>', '#include <project_vertex>\nvDn=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDn;uniform sampler2D tNz;uniform float akis;').replace('#include <normal_fragment_maps>', 'vec2 su=(texture2D(tNz,vDn.xz*.045+akis*vec2(.012,.008)).rg+texture2D(tNz,vDn.zx*.11-akis*vec2(.01,.015)).rg-1.)*.42;normal=normalize((viewMatrix*vec4(su.x,1.,su.y,0.)).xyz);'); } customProgramCacheKey() { return 'su'; } }

// ---- hazır hat: gökyüzü ışığı + kademe + kendini ayarlayan çözünürlük. Bulduğu kademeyi hatırlar.
const YOLLAR = { pc: [[3, 2, 2048], [2, 1.5, 2048], [1, 1.25, 1024], [1, 1, 1024], [0, 1, 1024], [0, .8, 512]], tel: TELK };
export class Hat {
  constructor(rd, o = {}) { this.rd = rd; this.tel = o.tel ?? matchMedia('(pointer:coarse)').matches; this.L = YOLLAR[this.tel ? 'tel' : 'pc']; this.ad = 'hg1-gk:' + (o.ad || location.pathname); let i = 0; if (this.tel) { this.tk = telKademe(k => this.gec(k), o.ad || location.pathname); i = this.tk.k; } else try { const q = localStorage.getItem(this.ad); if (q != null) i = Math.max(0, Math.min(this.L.length - 1, +q || 0)); } catch { } this.i = i; if (!NZ.value) NZ.value = gurultu(rd, 128); this.g = new Gorsel(rd, this.L[i][0]); this.isik = o.isik || [.34, 1.45]; this.E = new Map(); this.ort = 16; this.n = 0; this.son = 0; this.kare = 0; this.bos = 0; Object.assign(this.g.a, o.a || {}); }
  get a() { return this.g.a; }
  cevre(sc, o) { const c = x => new T.Color(x), ge = o.gece, ky = [o.ust, o.ufuk, o.yer, o.gun, ge].join(); let e = this.E.get(ky); if (!e) { if (this.E.size > 8) { const [k0, e0] = this.E.entries().next().value; e0.dispose(); this.E.delete(k0); } const yon = o.yon || new T.Vector3(.4, .8, .4), _t = ortam(this.rd, { ust: c(o.ust), ufuk: c(o.ufuk), yer: c(o.yer), gun: o.gun || '#fff1d8', yon, gunG: ge ? 5 : 14, bulut: ge ? .1 : .35 }); this.E.set(ky, e = _t); } sc.environment = e.texture; sc.environmentIntensity = o.g ?? (ge ? 1.1 : .75); if (o.a) Object.assign(this.g.a, o.a); }
  boyut(w = innerWidth, h = innerHeight) { this.W = w; this.H = h; const d = Math.min(devicePixelRatio || 1, this.L[this.i][1]); this.rd.setPixelRatio(d); this.rd.setSize(w, h, false); this.g.kal = Math.min(this.L[this.i][0], this.enK ?? 3); this.g.boyut(this.rd.domElement.width, this.rd.domElement.height); }
  gec(i) { this.i = i; this.boyut(this.W, this.H); this.gl = 1; }
  // takılma ölçümü: ekran yenilemesi zaten düşükse (güç tasarrufu) boşuna kaliteyi kısmaz
  olc() { const t = performance.now(), ms = t - this.son; this.son = t; if (this.tk) { if (!this.kilit) this.tk(ms); return; } if (ms > 180 || document.hidden || this.kilit) return; this.ort += (ms - this.ort) * .05; if (++this.n < 75) return; if (this.on) { const iyi = this.ort < this.on * .93; this.bos = iyi ? 0 : this.bos + 1; this.on = 0; if (this.bos >= 3) { this.kilit = 1; this.gec(Math.max(0, this.i - 3)); this.yaz(); return; } } if (this.ort > 21.5 && this.i < this.L.length - 1) { this.on = this.ort; this.gec(this.i + 1); this.yaz(); this.n = 0; this.ort = 17; } }
  yaz() { try { localStorage.setItem(this.ad, this.i); } catch { } }
  ciz(sc, cam, sun, ust, zorla) { if (this.tel && !zorla && performance.now() - this.son < 9.5) return; this.olc(); const I = []; for (const s of ust ? [sc, ust.sc] : [sc]) for (const o of s.children) if (o.isHemisphereLight || o.isDirectionalLight) { I.push(o, o.intensity); o.intensity *= o.isHemisphereLight ? TEL ? Math.min(1, this.isik[0] * 2.1) : this.isik[0] : this.isik[1]; } const sm = this.rd.shadowMap, m = this.L[this.i][2]; if (sun?.shadow && sun.shadow.mapSize.x > m) { sun.shadow.mapSize.setScalar(m); sun.shadow.map?.dispose(); sun.shadow.map = null; } const au = sm.autoUpdate; if (this.tel && au) { sm.autoUpdate = false; sm.needsUpdate = this.kare % 2 === 0 || !!this.gl; } this.gl = 0; this.kare++; this.g.ciz(sc, cam, sun, ust); sm.autoUpdate = au; for (let i = 0; i < I.length; i += 2) I[i].intensity = I[i + 1]; }
  // ilk karede takılmasın: gizli her şey bir kez görünmez boyda gerçekten çizilir
  isit(sc, cam, sun, ust) { const L = [], sf = new T.Matrix4().makeScale(0, 0, 0), gl = this.rd.getContext(); for (const k of ust ? [sc, ust.sc] : [sc]) k.traverse(o => { if (o === k || o.isLight) return; const q = { o, v: o.visible, f: o.frustumCulled, c: o.count }; L.push(q); if (o.isInstancedMesh && !o.count && o.instanceMatrix.count) { o.getMatrixAt(0, q.m = new T.Matrix4()); o.setMatrixAt(0, sf); o.instanceMatrix.needsUpdate = true; o.count = 1; } o.visible = true; o.frustumCulled = false; }); this.ciz(sc, cam, sun, ust, 1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); for (const q of L) { q.o.visible = q.v; q.o.frustumCulled = q.f; if (q.m) { q.o.setMatrixAt(0, q.m); q.o.instanceMatrix.needsUpdate = true; q.o.count = q.c; } } }
}
