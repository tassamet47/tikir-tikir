// Tıkır Tıkır · bilye parkuru atölyesi
import * as THREE from 'three'; import { Gorsel } from './gorsel.js?v=3';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PIECES, ORDER, R, layout, buildPiece, encode, decode, vals } from './track.js?v=3';
const layoutF = layout;
import { snd, SCALES } from './audio.js?v=2';

const $ = id => document.getElementById(id);
const body = document.body;
const MOB = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
/* Kalite kademeleri: d = çözünürlük, sh = gölge haritası (0 = gölge yok), every = gölge kaç karede bir */
const QS = MOB ? [{ d: 1.5, sh: 1024, every: 2 }, { d: 1.75, sh: 1536, every: 2 }, { d: 2, sh: 2048, every: 2 }, { d: 2, sh: 2048, every: 2 }] : [{ d: 0.85, sh: 0, every: 1 }, { d: 1, sh: 512, every: 3 }, { d: 1.3, sh: 1024, every: 2 }, { d: 2, sh: 2048, every: 1 }];
let ql = 3;
const dpr = () => Math.min(devicePixelRatio || 1, QS[ql].d);
const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem('tikir:' + k)); localStorage.setItem('tikir:' + k, JSON.stringify(v)); } catch (e) { return null; } };

/* ---------- bildirim + modallar ---------- */
let toastT;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
function openModal(id) { closeModals(); $(id).hidden = false; }
function closeModals() { document.querySelectorAll('.modal').forEach(m => m.hidden = true); }
document.querySelectorAll('.modal').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.hidden = true; });
});

/* ---------- renkler ---------- */
export const COLORS = [
  { k: 'k', ad: 'Kırmızı', c: '#E5383B' }, { k: 'm', ad: 'Mavi', c: '#2F7DF6' }, { k: 's', ad: 'Sarı', c: '#FFC531' },
  { k: 'y', ad: 'Yeşil', c: '#2BB673' }, { k: 'o', ad: 'Mor', c: '#9B5DE5' }, { k: 't', ad: 'Turuncu', c: '#FF8C42' },
  { k: 'p', ad: 'Pembe', c: '#FF6FB5' }, { k: 'u', ad: 'Turkuaz', c: '#22C3D6' }, { k: 'b', ad: 'Beyaz', c: '#F4F1EA' },
  { k: 'z', ad: 'Siyah', c: '#2B2B30' },
];
const colorOf = k => COLORS.find(c => c.k === k) || COLORS[0];

/* ---------- hazır parkurlar ---------- */
const PRESETS = [
  { id: 'ilk', ad: 'İlk Parkur', d: 'Dalga, viraj, huni ve merdiven. Başlamak için ideal.', p: 'd11-w1-v01-d01-h0-m1' },
  { id: 'huni', ad: 'Huni Kulesi', d: 'Üç huni, aralarında cam borular. Bilyeler dönüp dönüp düşer.', p: 'h0-t0-h1-t0-h0' },
  { id: 'merdiven', ad: 'Merdiven Yarışı', d: 'Zikzak kuleler ve basamaklar: tık tık tık.', p: 'd01-z2-v10-m2' },
  { id: 'civi', ad: 'Çivi Yağmuru', d: 'Şans işi! Çivilere çarpan bilye sıralamayı altüst eder.', p: 'c1-v00-d11-c0' },
  { id: 'muzik', ad: 'Müzikli Şelale', d: 'Metalofonlar çalar, bilyeler şarkı söyler.', p: 'x0-v00-x1-v10-x2' },
  { id: 'buyuk', ad: 'Büyük Tur', d: 'Her parçadan biraz. Uzun ve heyecanlı bir yarış.', p: 'w2-v01-s11-d11-h1-t1-c0-v10-x0-m1' },
];


/* ---------- yapay zeka bağlantısı: ?parca=dalga.4,viraj.sag,huni.sol&renk=kirmizi,mavi&bilye=2&isim=Ali,Ayse&ad=... ---------- */
const fold = s => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/[^a-z0-9]/g, '');
const SOL = { d: 0 }, SAG = { d: 1 };
const AI = {
  duz: ['d', { kisa: { L: 0 }, orta: { L: 1 }, uzun: { L: 2 }, hafif: { e: 0 }, egimli: { e: 1 }, dik: { e: 2 } }],
  viraj: ['v', { sol: SOL, sola: SOL, sag: SAG, saga: SAG, ceyrek: { a: 0 }, yarim: { a: 1 }, u: { a: 1 } }],
  dalga: ['w', { 2: { k: 0 }, 4: { k: 1 }, 6: { k: 2 }, kisa: { k: 0 }, orta: { k: 1 }, uzun: { k: 2 } }],
  merdiven: ['m', { 3: { n: 0 }, 5: { n: 1 }, 8: { n: 2 }, kisa: { n: 0 }, orta: { n: 1 }, uzun: { n: 2 } }],
  zikzak: ['z', { 3: { n: 0 }, 4: { n: 1 }, 6: { n: 2 }, kisa: { n: 0 }, orta: { n: 1 }, uzun: { n: 2 } }],
  huni: ['h', { sol: SOL, sola: SOL, sag: SAG, saga: SAG }],
  sarmal: ['s', { sol: SOL, sola: SOL, sag: SAG, saga: SAG, 1: { n: 0 }, 15: { n: 1 }, 2: { n: 2 } }],
  cam: ['t', { kisa: { h: 0 }, orta: { h: 1 }, uzun: { h: 2 } }],
  metalofon: ['x', { neseli: { g: 0 }, gizemli: { g: 1 }, yukselen: { g: 2 } }],
  civi: ['c', { kisa: { n: 0 }, uzun: { n: 1 } }],
};
const AI_ALIAS = { duzrampa: 'duz', rampa: 'duz', d: 'duz', camboru: 'cam', boru: 'cam', tup: 'cam', civitahtasi: 'civi', plinko: 'civi', spiral: 'sarmal', zikzakkule: 'zikzak', kule: 'zikzak', ksilofon: 'metalofon', ksilafon: 'metalofon', ziller: 'metalofon', basamak: 'merdiven', donus: 'viraj', kivrim: 'dalga' };
const COLOR_ALIAS = { kirmizi: 'k', mavi: 'm', sari: 's', yesil: 'y', mor: 'o', turuncu: 't', pembe: 'p', turkuaz: 'u', beyaz: 'b', siyah: 'z', red: 'k', blue: 'm', yellow: 's', green: 'y', purple: 'o', orange: 't', pink: 'p', cyan: 'u', white: 'b', black: 'z' };
function parseAiTrack(str) {
  const out = [{ t: 'S' }];
  String(str || '').split(/[,;|\s]+/).filter(Boolean).slice(0, 30).forEach(tok => {
    const bits = tok.split(/[.:_]/).map(fold).filter(Boolean); if (!bits.length) return;
    let name = bits[0]; name = AI_ALIAS[name] || name;
    if (!AI[name]) name = Object.keys(AI).find(k => name.startsWith(k)) || name;
    const def = AI[name]; if (!def) return;
    const p = { ...PIECES[def[0]].def };
    bits.slice(1).forEach(b => { const o = def[1][b] || def[1][b.replace(/^(\d+)\D.*$/, '$1')]; if (o) Object.assign(p, o); });
    out.push({ t: def[0], p });
  });
  out.push({ t: 'F' });
  return out;
}
// çakışmaları çöz: dönen parçaların yönünü çevir, olmazsa araya kısa rampa koy
function autoFix(track) {
  let best = layout(track).bad.size; if (!best) return 0; const start = best;
  for (let pass = 0; pass < 3 && best; pass++) for (let i = 1; i < track.length - 1 && best; i++) {
    const pc = track[i]; if (!PIECES[pc.t].params?.some(q => q.k === 'd')) continue;
    const old = pc.p.d ?? 0; pc.p = { ...pc.p, d: old ? 0 : 1 };
    const b = layout(track).bad.size; if (b < best) best = b; else pc.p = { ...pc.p, d: old };
  }
  for (let tries = 0; tries < 6 && best; tries++) {
    const bad = [...layout(track).bad].filter(i => i > 0 && i < track.length - 1); if (!bad.length) break;
    track.splice(bad[bad.length - 1], 0, { t: 'd', p: { L: 1, e: 1 } });
    best = layout(track).bad.size;
  }
  return start - best;
}

/* ---------- durum ---------- */
const S = {
  track: decode(PRESETS[0].p),
  racers: { on: ['k', 'm', 's', 'y'], per: 1, names: {}, out: true },
  grav: 18, sound: true, shadow: true, cam: 'follow',
};
let sel = -1, undo = [], L = null;
const saved = LS('state');
if (saved) { try { if (saved.p !== undefined) S.track = decode(saved.p); Object.assign(S.racers, saved.racers || {}); ['grav', 'sound', 'shadow'].forEach(k => saved[k] !== undefined && (S[k] = saved[k])); } catch (e) { } }
let fromLink = false;
let fromAi = null;
(function readAi() {
  const h = new URLSearchParams(location.search + '&' + location.hash.slice(1).replace(/^\?/, ''));
  if (!h.get('parca')) return;
  const tr = parseAiTrack(h.get('parca')); if (tr.length < 3) return;
  const fixed = autoFix(tr); S.track = tr; fromLink = true; fromAi = { ad: (h.get('ad') || '').slice(0, 40), fixed };
  const cs = (h.get('renk') || '').split(/[,;|]+/).map(x => COLOR_ALIAS[fold(x)]).filter((k, i, arr) => k && arr.indexOf(k) === i).slice(0, 8);
  const ns = (h.get('isim') || '').split(/[,;|]+/).map(x => x.trim().slice(0, 16));
  if (cs.length >= 2) S.racers.on = cs;
  else if (ns.filter(Boolean).length >= 2) S.racers.on = COLORS.slice(0, Math.min(8, ns.filter(Boolean).length)).map(c => c.k);
  const per = parseInt(h.get('bilye'), 10); if (per >= 1 && per <= 4) S.racers.per = per;
  S.racers.names = {}; ns.forEach((n, i) => { if (n && S.racers.on[i]) S.racers.names[S.racers.on[i]] = n; });
  if (fromAi.ad) S.msg = fromAi.ad;
  try { history.replaceState(null, '', location.pathname + '#p=' + encode(S.track) + '&r=' + S.racers.on.join('') + S.racers.per + (Object.keys(S.racers.names).length ? '&n=' + encodeURIComponent(S.racers.on.map(k => S.racers.names[k] || '').join('|')) : '')); } catch (e) { }
})();
(function readHash() {
  if (fromAi) return;
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.has('p')) return;
  S.track = decode(h.get('p')); fromLink = true;
  const r = h.get('r');
  if (r) { const ks = r.replace(/\d/g, '').split('').filter(k => COLORS.some(c => c.k === k)); const n = parseInt(r.replace(/\D/g, ''), 10); if (ks.length >= 1) S.racers.on = ks; if (n >= 1 && n <= 4) S.racers.per = n; }
  const nm = h.get('n'); S.racers.names = {};
  if (nm) nm.split('|').forEach((x, i) => { if (S.racers.on[i] && x) S.racers.names[S.racers.on[i]] = x.slice(0, 16); });
  if (h.get('m')) S.msg = h.get('m').slice(0, 80);
})();
function save() { LS('state', { p: encode(S.track), racers: S.racers, grav: S.grav, sound: S.sound, shadow: S.shadow }); }
const nameOf = k => S.racers.names[k] || colorOf(k).ad;

/* ---------- sahne ---------- */
const canvas = $('gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('nogl').hidden = false; throw e; }
renderer.setPixelRatio(dpr()); renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = S.shadow; renderer.shadowMap.type = MOB ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
// ortak ışık hattı: parıltı, köşe gölgesi, renk; telefonda hafif kademe
const gor = new Gorsel(renderer, MOB ? 1 : 2); Object.assign(gor.a, { ao: .9, aoR: .25, bloom: .5, esik: 1.1, poz: .8, doy: .9, kon: .12, kar: .2 }); const gorBoy = new THREE.Vector2(); let gorK = -1;
function cizim() { renderer.getDrawingBufferSize(gorBoy); const k = rec ? (MOB ? 1 : 2) : (MOB ? [1, 1, 1, 2] : [0, 0, 1, 2])[ql]; if (gorBoy.x !== gor.w || gorBoy.y !== gor.h || k !== gorK) { gorK = k; gor.kal = k; gor.boyut(gorBoy.x, gorBoy.y); } gor.ciz(scene, camera, sun); }

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 200);
camera.position.set(3.5, 3.2, 4.5);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.09; controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 0.6; controls.maxDistance = 30;
controls.screenSpacePanning = true;

// arka plan: sıcak atölye gradyanı
(function bg() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#FFF3DF'); g.addColorStop(0.55, '#F8E0BD'); g.addColorStop(1, '#EFCB9C');
  x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
})();
scene.fog = new THREE.Fog(0xF1D1A6, 12, 40);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const hemi = new THREE.HemisphereLight(0xFFF4E0, MOB ? 0xDDB48A : 0xC08A55, MOB ? 2 : 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xFFE7C4, 2.3); sun.castShadow = true;
sun.shadow.mapSize.setScalar(QS[ql].sh || 512); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
scene.add(sun, sun.target);

// zemin: halı/oyun minderi
const ground = (function () {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const g = x.createRadialGradient(256, 256, 30, 256, 256, 256); g.addColorStop(0, '#F7E2C2'); g.addColorStop(0.7, '#F1D1A6'); g.addColorStop(1, '#F1D1A6');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = 'rgba(181,84,27,.10)'; x.lineWidth = 6; [90, 150, 210].forEach(r => { x.beginPath(); x.arc(256, 256, r, 0, Math.PI * 2); x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(14, 64), MOB ? new THREE.MeshLambertMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m); return m;
})();

/* ---------- malzemeler ---------- */
function woodTex(seed = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256);
  let s = seed * 9301; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const y0 = rnd() * 256, a = 2 + rnd() * 7, f = 0.004 + rnd() * 0.01, ph = rnd() * 6;
    x.strokeStyle = `rgba(150,92,40,${0.05 + rnd() * 0.14})`; x.lineWidth = 0.6 + rnd() * 2.2; x.beginPath();
    for (let X = 0; X <= 512; X += 8) { const Y = y0 + Math.sin(X * f + ph) * a + Math.sin(X * f * 3.1) * a * 0.3; X ? x.lineTo(X, Y) : x.moveTo(X, Y); }
    x.stroke();
  }
  for (let i = 0; i < 5; i++) { const cx = rnd() * 512, cy = rnd() * 256; x.strokeStyle = 'rgba(140,80,30,.12)'; for (let r = 2; r < 14; r += 3) { x.beginPath(); x.ellipse(cx, cy, r * 2.4, r, 0, 0, 7); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function checkTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#222' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
function bannerTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.fillStyle = '#E5483B'; x.fillRect(0, 0, 512, 96); x.fillStyle = '#fff'; x.font = '700 64px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BAŞLA', 256, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const WT = woodTex(3), WT2 = woodTex(7);
// telefonda mat ahşap sade ışık modeliyle çizilir (kare başına yaklaşık 4 kat hafif); bilyeler parlak kalır
const std = o => { if (!MOB) return new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }); const { roughness, metalness, ...m } = o; return new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...m }); };
const MATS = {
  wood: std({ map: WT, color: 0xF4D3A1, roughness: 0.62 }),
  wood2: std({ map: WT2, color: 0xEDC28C, roughness: 0.58 }),
  walnut: std({ map: WT, color: 0xB77A48, roughness: 0.6 }),
  ply: std({ map: WT2, color: 0xF6DDB5, roughness: 0.7 }),
  red: std({ map: WT, color: 0xE76A52, roughness: 0.5 }),
  plastic: std({ color: 0xFFC531, roughness: 0.32 }),
  plastic2: std({ color: 0xFFB01F, roughness: 0.36 }),
  plastic3: std({ color: 0x1FA79A, roughness: 0.34 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xE9FBFF, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, envMapIntensity: 1.6 }),
  peg: std({ color: 0xE5483B, roughness: 0.4 }),
  dowel: std({ map: WT2, color: 0xD9A86C, roughness: 0.6 }),
  check: std({ map: checkTex(), roughness: 0.6 }),
  startBanner: std({ map: bannerTex(), roughness: 0.6 }),
  gate: std({ color: 0xFFF6E6, roughness: 0.5 }),
};
const BARC = ['#E5383B', '#FF8C42', '#FFC531', '#2BB673', '#22C3D6', '#2F7DF6', '#9B5DE5', '#FF6FB5'];
BARC.forEach((c, i) => MATS['bar' + i] = std({ color: c, metalness: 0.55, roughness: 0.28, emissive: c, emissiveIntensity: 0 }));
const variant = {};
function matFor(key, kind) {
  if (!kind) return MATS[key];
  const k = key + ':' + kind; if (variant[k]) return variant[k];
  const m = MATS[key].clone(); m.emissive = new THREE.Color(kind === 'sel' ? 0xFF8A1E : 0xFF2A10); m.emissiveIntensity = kind === 'sel' ? 0.32 : 0.45;
  return variant[k] = m;
}

/* ---------- parkuru çiz ---------- */
const trackG = new THREE.Group(); scene.add(trackG);
let pickables = [], floorY = -2, pieceGroups = [];
function rebuild(focus) {
  L = layout(S.track);
  trackG.children.slice().forEach(o => { trackG.remove(o); if (o.userData.own) o.traverse(m => m.geometry && m.geometry.dispose()); });
  pickables = []; pieceGroups = [];
  let minY = Infinity; const box = new THREE.Box3();
  L.list.forEach(it => it.route.forEach(p => { minY = Math.min(minY, p.y); box.expandByPoint(p); }));
  floorY = minY - 0.45; ground.position.y = floorY;
  L.list.forEach(it => {
    const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(it.m);
    const kind = it.i === sel ? 'sel' : (L.bad.has(it.i) ? 'bad' : null);
    it.b.parts.forEach(pt => {
      const isBar = pt.mat.startsWith('bar');
      const m = new THREE.Mesh(pt.geo, isBar ? MATS[pt.mat] : matFor(pt.mat, pt.mat === 'glass' ? null : kind));
      m.castShadow = pt.mat !== 'glass' && pt.mat !== 'check'; m.receiveShadow = true; m.userData.i = it.i; m.userData.part = pt;
      g.add(m); pickables.push(m);
    });
    trackG.add(g); pieceGroups[it.i] = g;
  });
  // ayaklar: altında başka parça yoksa yere kadar ahşap direk
  const postGeo = [];
  L.list.forEach(it => it.posts.forEach(p => {
    const blocked = L.list.some(o => o.i !== it.i && o.route.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 0.34 && q.y < p.y));
    if (blocked || p.y - floorY < 0.05) return;
    const h = p.y - floorY, cg = new THREE.CylinderGeometry(0.035, 0.045, h, 10); cg.translate(p.x, floorY + h / 2, p.z); postGeo.push(cg);
    const fg = new THREE.CylinderGeometry(0.11, 0.13, 0.04, 16); fg.translate(p.x, floorY + 0.02, p.z); postGeo.push(fg);
  }));
  postGeo.forEach(cg => { const m = new THREE.Mesh(cg, MATS.dowel); m.castShadow = true; m.userData.own = true; trackG.add(m); });
  // güneş + gölge kutusu
  const c = box.getCenter(new THREE.Vector3()), r = Math.max(2, box.getSize(new THREE.Vector3()).length() / 2 + 0.8);
  sun.position.copy(c).add(new THREE.Vector3(0.45, 1, 0.3).normalize().multiplyScalar(r * 2));
  sun.target.position.copy(c);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 4 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.fog.near = r * 4.5; scene.fog.far = r * 12;
  ground.position.x = c.x; ground.position.z = c.z; ground.scale.setScalar(Math.max(1, r / 5));
  L.box = box; L.center = c; L.radius = r; refreshOccluders();
  // çakışma uyarısı
  if (L.bad.size) { $('warn').hidden = false; $('warnT').textContent = `${L.bad.size} parça birbirinin içinden geçiyor`; } else $('warn').hidden = true;
  if (focus === 'fit') fitCam(true);
  else if (typeof focus === 'number' && L.list[focus]) focusPiece(focus);
  updInsp();
}
function pieceCenter(i) { const r = L.list[i].route; const b = new THREE.Box3(); r.forEach(p => b.expandByPoint(p)); return b.getCenter(new THREE.Vector3()); }
let camGoal = null;
function focusPiece(i) {
  const c = pieceCenter(i); const off = camera.position.clone().sub(controls.target);
  const d = Math.min(Math.max(off.length(), 2.6), 5.5); off.setLength(d);
  camGoal = { t: c, p: c.clone().add(off) };
}
function fitCam(now) {
  const c = L.center.clone(), r = L.radius;
  const fov = camera.fov * Math.PI / 180, asp = camera.aspect;
  const dist = r / Math.sin(Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * asp)) / 2) * 0.82;
  const dir = new THREE.Vector3(0.75, 0.62, 0.9).normalize();
  camGoal = { t: c, p: c.clone().addScaledVector(dir, dist) };
  if (now) { controls.target.copy(camGoal.t); camera.position.copy(camGoal.p); camGoal = null; }
}

/* ---------- düzenleme ---------- */
function snapshot() { return encode(S.track) + '|' + sel; }
function commit(focus) {
  undo.push(lastSnap); if (undo.length > 60) undo.shift(); lastSnap = snapshot();
  save(); rebuild(focus);
}
let lastSnap = snapshot();
$('bUndo').onclick = () => {
  if (mode !== 'edit') return; const u = undo.pop(); if (!u) return toast('Geri alınacak bir şey yok.');
  const [p, s] = u.split('|'); S.track = decode(p); sel = +s; if (sel >= S.track.length) sel = -1; lastSnap = snapshot(); save(); rebuild();
};
function addPiece(t) {
  if (mode !== 'edit') return;
  const at = sel >= 0 && sel < S.track.length - 1 ? sel + 1 : S.track.length - 1;
  S.track.splice(at, 0, { t, p: { ...PIECES[t].def } }); sel = at; dispatchEvent(new CustomEvent('il',{detail:{parca:1}})); commit(at); snd.init(); snd.wood(0.6);
  if (L.bad.has(at)) toast('Bu parça başka bir parçanın içinden geçiyor. Yönünü değiştir ya da araya bir viraj ekle.', 3600);
}
const ICONS = {
  d: '<path d="M5 9 41 25"/><circle cx="13" cy="9" r="3.4" fill="#E5383B" stroke="none"/>',
  v: '<path d="M6 28V20a12 12 0 0 1 12-12h22"/><circle cx="27" cy="5" r="3.4" fill="#2F7DF6" stroke="none"/>',
  w: '<path d="M4 8c6 0 6 9 12 9s6-9 12-9 6 9 14 13"/><circle cx="9" cy="5" r="3.4" fill="#FFC531" stroke="none"/>',
  m: '<path d="M4 7h9v6h9v6h9v6h11"/><circle cx="9" cy="4" r="3" fill="#2BB673" stroke="none"/>',
  z: '<path d="M6 6h32l-4 8H10l-4 8h32"/><circle cx="14" cy="3" r="2.8" fill="#9B5DE5" stroke="none"/>',
  h: '<path d="M5 6h36L26 21v9h-6v-9z" fill="#FFC531"/><path d="M12 10h22"/>',
  s: '<path d="M23 3v28"/><ellipse cx="23" cy="9" rx="15" ry="4"/><ellipse cx="23" cy="19" rx="15" ry="4"/><circle cx="8" cy="9" r="3" fill="#1FA79A" stroke="none"/>',
  t: '<path d="M4 6h9a4 4 0 0 1 4 4v12a4 4 0 0 0 4 4h20"/><path d="M4 12h5v10a10 10 0 0 0 10 10h22" opacity=".45"/>',
  x: '<rect x="4" y="5" width="7" height="22" rx="2" fill="#E5383B"/><rect x="13" y="8" width="7" height="18" rx="2" fill="#FFC531"/><rect x="22" y="11" width="7" height="14" rx="2" fill="#2BB673"/><rect x="31" y="14" width="7" height="10" rx="2" fill="#2F7DF6"/>',
  c: '<path d="M5 5h36v16L28 30h-10L5 21z"/><g fill="#E5383B" stroke="none"><circle cx="13" cy="11" r="2"/><circle cx="23" cy="11" r="2"/><circle cx="33" cy="11" r="2"/><circle cx="18" cy="17" r="2"/><circle cx="28" cy="17" r="2"/></g>',
  S: '<path d="M6 6h34v12L26 26h-6L6 18z" fill="#E76A52"/>', F: '<path d="M8 4v26M8 5h26v12H8" /><path d="M14 5v12M20 5v12M26 5v12" opacity=".5"/>',
};
const icon = t => `<svg viewBox="0 0 46 34">${ICONS[t] || ''}</svg>`;
$('palette').innerHTML = ORDER.map(t => `<button class="tile" type="button" data-t="${t}">${icon(t)}<b>${PIECES[t].name}</b></button>`).join('');
$('palette').addEventListener('click', e => { const b = e.target.closest('.tile'); if (!b) return; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); addPiece(b.dataset.t); });

function updInsp() {
  const pc = S.track[sel];
  if (!pc || mode !== 'edit') { $('insp').hidden = true; return; }
  const def = PIECES[pc.t]; $('insp').hidden = false;
  $('iIco').innerHTML = icon(pc.t); $('iName').textContent = def.name; $('iIdx').textContent = def.fixed ? '' : `${sel}. parça`;
  $('iParams').innerHTML = (def.params || []).map(p => `<div class="prow"><span>${p.name}</span><div class="seg">${p.o.map((o, i) => `<button type="button" data-k="${p.k}" data-v="${i}" class="${(pc.p?.[p.k] ?? def.def[p.k]) === i ? 'on' : ''}">${o[0]}</button>`).join('')}</div></div>`).join('');
  $('iActs').hidden = !!def.fixed;
  $('iHint').textContent = def.fixed ? (pc.t === 'S' ? 'Bilyeler burada bekler, geri sayımdan sonra kapı açılır.' : 'İlk bu çizgiyi geçen renk kazanır.') + ' Alttan bir parça seçersen ' + (pc.t === 'S' ? 'hemen arkasına' : 'bitişten önce') + ' eklenir.' : 'Alttan bir parça seçersen bunun arkasına eklenir.';
  $('iActs').querySelector('[data-a=left]').disabled = sel <= 1;
  $('iActs').querySelector('[data-a=right]').disabled = sel >= S.track.length - 2;
}
$('iParams').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b) return; const pc = S.track[sel];
  pc.p = { ...(pc.p || {}), [b.dataset.k]: +b.dataset.v }; commit(sel); snd.init(); snd.wood(0.4);
});
$('iActs').addEventListener('click', e => {
  const a = e.target.closest('button')?.dataset.a; if (!a || sel < 1) return; const T = S.track;
  if (a === 'del') { T.splice(sel, 1); sel = -1; commit(); }
  if (a === 'dup') { T.splice(sel + 1, 0, JSON.parse(JSON.stringify(T[sel]))); sel++; commit(sel); }
  if (a === 'left' && sel > 1) { [T[sel - 1], T[sel]] = [T[sel], T[sel - 1]]; sel--; commit(sel); }
  if (a === 'right' && sel < T.length - 2) { [T[sel + 1], T[sel]] = [T[sel], T[sel + 1]]; sel++; commit(sel); }
});
$('iClose').onclick = () => { sel = -1; rebuild(); };

// parçaya dokunup seçme
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; camGoal = null; });
canvas.addEventListener('pointerup', e => {
  if (!down || mode !== 'edit') return; const d = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (d > 7 || performance.now() - down.t > 500) return;
  const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(pickables, false)[0];
  const ni = hit ? hit.object.userData.i : -1;
  if (ni !== sel) { sel = ni; rebuild(); if (sel >= 0) snd.init(); }
});

/* ---------- yarışçılar ---------- */
function renderRacers() {
  $('racerDots').innerHTML = S.racers.on.slice(0, 6).map(k => `<i style="--c:${colorOf(k).c}"></i>`).join('');
  $('colorGrid').innerHTML = COLORS.map(c => `<button type="button" data-k="${c.k}" style="--c:${c.c}" class="${S.racers.on.includes(c.k) ? 'on' : ''}" aria-label="${c.ad}"></button>`).join('');
  document.querySelectorAll('#perColor button').forEach(b => b.classList.toggle('on', +b.dataset.n === S.racers.per));
  $('nameList').innerHTML = S.racers.on.map(k => `<label><i style="--c:${colorOf(k).c}"></i><input data-k="${k}" maxlength="16" placeholder="${colorOf(k).ad}" value="${(S.racers.names[k] || '').replace(/"/g, '&quot;')}"></label>`).join('');
  $('rOut').checked = S.racers.out;
}
$('colorGrid').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k, on = S.racers.on;
  if (on.includes(k)) { if (on.length <= 2) return toast('En az iki renk yarışmalı.'); on.splice(on.indexOf(k), 1); }
  else { if (on.length >= 8) return toast('En fazla 8 renk.'); on.push(k); }
  save(); renderRacers();
});
$('perColor').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.racers.per = +b.dataset.n; save(); renderRacers(); });
$('nameList').addEventListener('input', e => { const i = e.target.closest('input'); if (!i) return; const v = i.value.trim(); if (v) S.racers.names[i.dataset.k] = v; else delete S.racers.names[i.dataset.k]; save(); });
$('rOut').onchange = e => { S.racers.out = e.target.checked; save(); };
$('bRacers').onclick = () => { renderRacers(); openModal('mRacers'); };

/* ---------- fizik ---------- */
let RAPIER = null, world = null, marbles = [], gateCols = [], bars = [], race = null, mode = 'edit';
const marbleGeo = new THREE.SphereGeometry(R, 28, 20);
const marbleMats = {};
function marbleMat(k) {
  if (marbleMats[k]) return marbleMats[k];
  const col = colorOf(k).c, c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = col; x.fillRect(0, 0, 256, 128);
  // kedi gözü bilye: içinde kıvrılan açık şeritler (dönüşü göstersin)
  x.globalAlpha = 0.55; x.strokeStyle = '#fff'; x.lineWidth = 9;
  for (let j = 0; j < 3; j++) { x.beginPath(); for (let X = 0; X <= 256; X += 4) { const Y = 64 + Math.sin(X / 256 * Math.PI * 2 * (j + 1) + j) * (30 - j * 6); X ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); x.lineWidth = 5; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return marbleMats[k] = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 });
}
const marbleG = new THREE.Group(); scene.add(marbleG);
let physP = null;
function loadPhysics() {
  if (!physP) physP = import('rapier').then(async mod => { const R0 = mod.default || mod; await R0.init(); RAPIER = R0; }).catch(e => { physP = null; throw e; });
  return physP;
}
async function ensurePhysics() {
  if (RAPIER) return;
  $('busy').hidden = false; $('busyT').textContent = 'Fizik motoru yükleniyor…';
  try { await loadPhysics(); }
  catch (e) { toast('Fizik motoru yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.'); throw e; }
  finally { $('busy').hidden = true; }
}
function buildWorld() {
  if (world) { world.free(); world = null; }
  world = new RAPIER.World({ x: 0, y: -S.grav, z: 0 }); world.timestep = 1 / 240;
  gateCols = []; bars = [];
  const flags = RAPIER.TriMeshFlags ? RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES : undefined;
  L.list.forEach(it => it.b.parts.forEach(pt => {
    if (!pt.collide) return;
    const pos = pt.geo.attributes.position, v = new Float32Array(pos.count * 3), P = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) { P.fromBufferAttribute(pos, k).applyMatrix4(it.m); v[k * 3] = P.x; v[k * 3 + 1] = P.y; v[k * 3 + 2] = P.z; }
    const idx = new Uint32Array(pt.geo.index.array);
    const cd = (flags !== undefined && pt.mat !== 'plastic' && pt.mat !== 'glass' ? RAPIER.ColliderDesc.trimesh(v, idx, flags) : RAPIER.ColliderDesc.trimesh(v, idx)).setFriction(pt.mat === 'glass' ? 0.15 : 0.45).setRestitution(pt.note != null ? 0.3 : 0.28);
    const col = world.createCollider(cd);
    if (pt.gate) gateCols.push({ col, mesh: pieceGroups[it.i].children.find(m => m.userData.part === pt) });
    if (pt.note != null) {
      const bb = new THREE.Box3().setFromBufferAttribute(pt.geo.attributes.position).applyMatrix4(it.m).expandByScalar(R + 0.03);
      bars.push({ bb, note: pt.note, scale: it.b.scale || 0, mesh: pieceGroups[it.i].children.find(m => m.userData.part === pt), glow: 0 });
    }
  }));
  world.createCollider(RAPIER.ColliderDesc.cuboid(60, 0.2, 60).setTranslation(L.center.x, floorY - 0.2, L.center.z).setFriction(0.8).setRestitution(0.2));
}
function spawnMarbles() {
  marbleG.clear(); marbles = [];
  const st = L.list[0], sp = st.b.spawn, keys = [];
  S.racers.on.forEach(k => { for (let n = 0; n < S.racers.per; n++) keys.push(k); });
  for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  const cols = 6, dx = (sp.x * 2) / (cols - 1);
  keys.forEach((k, n) => {
    const cx = n % cols, row = Math.floor(n / cols);
    const lz = sp.z0 + 0.02 + row * 0.125, t = (lz + 1) / 1.0;
    const lp = new THREE.Vector3(-sp.x + cx * dx + (Math.random() - 0.5) * 0.03, sp.y(Math.max(0, Math.min(1, t))) + R + 0.02 + (row % 2) * 0.01, lz + (Math.random() - 0.5) * 0.02);
    const wp = lp.applyMatrix4(st.m);
    const rb = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(wp.x, wp.y, wp.z).setCcdEnabled(true).setLinearDamping(0.32).setAngularDamping(0.3).setCanSleep(false));
    world.createCollider(RAPIER.ColliderDesc.ball(R).setDensity(2.6).setFriction(0.4).setRestitution(0.42), rb);
    const mesh = new THREE.Mesh(marbleGeo, marbleMat(k)); mesh.castShadow = true; marbleG.add(mesh);
    marbles.push({ k, rb, mesh, v: new THREE.Vector3(), pos: wp.clone(), s: 0, pi: 0, fin: null, out: null, still: 0, nudges: 0, lastImp: 0 });
  });
}

/* ---------- yarış ---------- */
const finishInv = new THREE.Matrix4();
async function startRace(opt = {}) {
  if (mode === 'race') return;
  snd.init(); closeModals();
  if (L.bad.size) toast('Bazı parçalar iç içe; bilyeler takılabilir.', 2600);
  await ensurePhysics();
  sel = -1; rebuild();
  buildWorld(); spawnMarbles();
  finishInv.copy(L.list[L.list.length - 1].m).invert();
  mode = 'race'; body.classList.add('racing'); $('bPlayT').textContent = 'Durdur'; $('hud').hidden = false; updInsp();
  race = { t: -3.2, started: false, done: false, finN: 0, rec: !!opt.rec, slow: 1, slowUntil: 0, lastRank: 0, countN: 4, endT: null, followI: 0, tah: null };
  camFollow.init = false; camRide.init = false;
  if (S.cam === 'free') fitCam(false);
}
function stopRace() {
  mode = 'edit'; race = null; body.classList.remove('racing'); $('bPlayT').textContent = 'Yarışı başlat'; $('hud').hidden = true; $('count').hidden = true;
  marbleG.clear(); marbles = []; if (world) { world.free(); world = null; }
  gateCols.forEach(g => g.mesh && (g.mesh.position.y = 0)); bars.forEach(b => b.mesh && (b.mesh.material.emissiveIntensity = 0));
  snd.roll(0); controls.enabled = true; rebuild(); fitCam(false);
}
$('bPlay').onclick = () => { if (rec) return; mode === 'race' ? stopRace() : startRace(); };
function openGate() {
  gateCols.forEach(g => { world.removeCollider(g.col, true); g.open = 0.001; });
  snd.gate();
}
function countdown(n) {
  const c = $('count'); c.hidden = false; c.classList.toggle('go', n === 0);
  c.innerHTML = `<span>${n ? n : 'BAŞLA!'}</span>`; snd.beep(n === 0);
  race.countTxt = n ? String(n) : 'BAŞLA!'; race.countAt = performance.now();
  if (n === 0) setTimeout(() => { if (race) { c.hidden = true; race.countTxt = null; } }, 850);
}
const VMAX = 3.4;
const G = new THREE.Vector3(), tmpV = new THREE.Vector3();
function stepRace(dt) {
  if (!race || !world) return;
  // geri sayım
  if (!race.started) {
    const n = Math.ceil(-race.t);
    if (n < race.countN && n <= 3) { race.countN = n; countdown(n); }
    if (race.t >= 0) { race.started = true; openGate(); countdown(0); }
  }
  // ağır çekim
  let scale = 1;
  if (race.slowOn) scale = 0.35;
  race.t += dt * scale;
  race.kal = (race.kal || 0) + dt * scale * 240; const steps = Math.min(12, Math.floor(race.kal)); race.kal = Math.min(1, race.kal - steps); // artan süre sonraki kareye: hız ekrandan bağımsız ve düzgün
  const gdt = -S.grav / 240;
  for (let s = 0; s < steps; s++) {
    world.step();
    for (const m of marbles) {
      if (m.out) continue;
      const lv = m.rb.linvel();
      const dvx = lv.x - m.v.x, dvy = lv.y - m.v.y - gdt, dvz = lv.z - m.v.z, imp = Math.hypot(dvx, dvy, dvz);
      const sp = Math.hypot(lv.x, lv.y, lv.z);
      if (sp > VMAX) { const k = VMAX / sp; m.rb.setLinvel({ x: lv.x * k, y: lv.y * k, z: lv.z * k }, true); m.v.set(lv.x * k, lv.y * k, lv.z * k); }
      else m.v.set(lv.x, lv.y, lv.z);
      if (imp > 0.45 && race.started) impact(m, imp);
    }
  }
  // konum, ilerleme, bitiş, eleme
  const prog = L.prog;
  for (const m of marbles) {
    const t = m.rb.translation(); m.pos.set(t.x, t.y, t.z);
    const q = m.rb.rotation(); m.mesh.position.copy(m.pos); m.mesh.quaternion.set(q.x, q.y, q.z, q.w);
    if (m.fin || m.out) continue;
    // en yakın rota noktası (son bilinen konumun çevresinde)
    let best = 1e9, bi = m.pi; const a = Math.max(0, m.pi - 30), b = Math.min(prog.length - 1, m.pi + 60);
    for (let i = a; i <= b; i++) { const p = prog[i].p, d = (p.x - t.x) ** 2 + (p.y - t.y) ** 2 * 2 + (p.z - t.z) ** 2; if (d < best) { best = d; bi = i; } }
    if (best > 0.6) for (let i = 0; i < prog.length; i++) { const p = prog[i].p, d = (p.x - t.x) ** 2 + (p.y - t.y) ** 2 * 2 + (p.z - t.z) ** 2; if (d < best) { best = d; bi = i; } }
    m.pi = bi; m.s = Math.max(m.s * 0.0 + prog[bi].s, prog[bi].s);
    if (!race.started) continue;
    tmpV.copy(m.pos).applyMatrix4(finishInv);
    if (tmpV.z > L.list[L.list.length - 1].b.finishZ && tmpV.z < 1.6 && Math.abs(tmpV.y) < 0.45 && Math.abs(tmpV.x) < 0.6 && L.prog[m.pi].i >= L.list.length - 2) {
      m.fin = { t: race.t, rank: race.finN++ }; snd.finish(m.fin.rank);
      if (m.fin.rank === 0) { race.slowOn = false; race.winAt = race.t; }
      continue;
    }
    if (m.pos.y < floorY + R + 0.08 || m.pos.y < floorY - 1) {
      if (S.racers.out) { m.out = { t: race.t, why: 'düştü' }; snd.wood(0.8); }
      else respawn(m);
      continue;
    }
    const sp = Math.hypot(m.v.x, m.v.y, m.v.z);
    m.still = sp < 0.05 ? m.still + dt * scale : 0;
    if (m.still > 2.2) {
      m.nudges++; m.still = 0;
      if (m.nudges <= 3) nudge(m);
      else if (m.nudges <= 5) respawn(m, 6);
      else m.out = { t: race.t, why: 'takıldı' };
    }
  }
  // ağır çekim: lider bitişe yaklaşınca
  if (race.slowWanted && race.started && race.finN === 0) {
    const fin = L.prog[L.prog.length - 1].s, lead = Math.max(...marbles.filter(m => !m.out).map(m => m.s), 0);
    race.slowOn = fin - lead < 1.3 && fin - lead > 0.05;
  } else race.slowOn = false;
  // kapı animasyonu
  gateCols.forEach(g => { if (g.open && g.mesh) { g.open = Math.min(1, g.open + dt * 3); g.mesh.position.y = g.open * 0.5; } });
  bars.forEach(b => { if (b.glow > 0) { b.glow = Math.max(0, b.glow - dt * 3); b.mesh.material.emissiveIntensity = b.glow * 0.9; } });
  // ses: yuvarlanma
  if (race.started) for (const m of marbles) {
    if (m.out || m.fin) continue; const sp = Math.hypot(m.v.x, m.v.z, m.v.y);
    if (sp > 0.25 && Math.random() < sp * dt * scale * 5) { const mat = PIECES[S.track[L.prog[m.pi].i].t].mat || 'wood'; snd.grain(sp / 3.4, mat.startsWith('plastic') || mat === 'glass' || mat === 'metal' ? 1 : 0); }
  }
  // bitti mi?
  const left = marbles.filter(m => !m.fin && !m.out).length;
  if (race.started && !race.endT && (left === 0 || race.t > 150)) race.endT = race.t;
  if (race.endT != null && race.t - race.endT > (race.rec ? 2.6 : 1.0) && !race.done) { race.done = true; endRace(); }
  // hud
  if (performance.now() - race.lastRank > 140) { race.lastRank = performance.now(); renderRank(); }
  $('hudT').textContent = Math.max(0, race.t).toFixed(1);
}
function impact(m, imp) {
  const v = Math.min(1, (imp - 0.4) / 3);
  for (const o of marbles) if (o !== m && !o.out && o.pos.distanceToSquared(m.pos) < (2 * R + 0.012) ** 2) { snd.glass(v); return; }
  for (const b of bars) if (b.bb.containsPoint(m.pos)) {
    if (performance.now() - (b.last || 0) > 70) { b.last = performance.now(); snd.bell(SCALES[b.scale][b.note], v); b.glow = 1; }
    return;
  }
  const pr = L.prog[Math.min(m.pi, L.prog.length - 1)], pc = pr && S.track[pr.i]; const mat = (pc && PIECES[pc.t].mat) || 'wood';
  snd.wood(v * 0.8, mat.startsWith('plastic') || mat === 'glass' ? 1 : 0);
}
function respawn(m, back = 4) {
  const i = Math.max(0, m.pi - back), p = L.prog[i].p;
  m.rb.setTranslation({ x: p.x, y: p.y + R + 0.12, z: p.z }, true); m.rb.setLinvel({ x: 0, y: 0, z: 0 }, true); m.rb.setAngvel({ x: 0, y: 0, z: 0 }, true); m.v.set(0, 0, 0);
}
function nudge(m) {
  const a = L.prog[Math.max(0, m.pi - 2)].p, b = L.prog[Math.min(L.prog.length - 1, m.pi + 3)].p;
  const d = b.clone().sub(a); d.y = 0; if (d.lengthSq() > 1e-6) d.setLength(0.25);
  const ang = Math.random() * Math.PI * 2; d.x += Math.cos(ang) * 0.2; d.z += Math.sin(ang) * 0.2; d.y = 0.22;
  const mass = m.rb.mass(); m.rb.applyImpulse({ x: d.x * mass, y: d.y * mass, z: d.z * mass }, true);
}
function teams() {
  const T = S.racers.on.map(k => {
    const ms = marbles.filter(m => m.k === k);
    const fins = ms.filter(m => m.fin).sort((a, b) => a.fin.rank - b.fin.rank);
    const alive = ms.filter(m => !m.out && !m.fin);
    return { k, ms, fin: fins[0]?.fin || null, out: !fins.length && !alive.length, best: Math.max(...ms.map(m => m.s), 0), why: ms.find(m => m.out)?.out.why };
  });
  T.sort((a, b) => (a.fin && b.fin) ? a.fin.rank - b.fin.rank : a.fin ? -1 : b.fin ? 1 : (a.out !== b.out ? (a.out ? 1 : -1) : b.best - a.best));
  return T;
}
// Kazananı tahmin: geri sayım bitene kadar listeden bir renk seçilir
$('rank').addEventListener('pointerdown', e => { const l = e.target.closest('li'); if (!l || !race || race.started || race.rec) return; race.tah = l.dataset.k; snd.wood(0.4); renderRank(); });
function renderRank() {
  const T = teams(), sec = !race.started && !race.rec && T.length > 1; if (sec) T.sort((a, b) => S.racers.on.indexOf(a.k) - S.racers.on.indexOf(b.k)); $('hud').classList.toggle('sec', sec); $('tahN').hidden = !sec;
  $('rank').innerHTML = T.map((t, i) => `<li data-k="${t.k}" class="${t.out ? 'out' : ''} ${t.fin ? 'fin' : ''} ${race.tah === t.k ? 'tah' : ''}"><em>${t.fin && t.fin.rank === 0 ? '🏆' : i + 1}</em><i style="--c:${colorOf(t.k).c}"></i>${esc(nameOf(t.k))}<small>${t.fin ? t.fin.t.toFixed(2) + ' sn' : t.out ? (t.why || 'elendi') : ''}</small></li>`).join('');
  race.teams = T;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function endRace() {
  renderRank(); snd.roll(0);
  const T = race.teams; dispatchEvent(new CustomEvent('il',{detail:{yaris:1,bilye:marbles.length,_uzun:S.track.length,_bit:1}}));
  if (race.rec) { finishRec(); return; }
  showResult(T);
}
let lastResult = null;
function showResult(T) {
  lastResult = T;
  const top = T.slice(0, 3), order = [1, 0, 2];
  $('podium').innerHTML = order.map(i => top[i] ? `<div class="p${i + 1}"><i style="--c:${colorOf(top[i].k).c}"></i><b>${esc(nameOf(top[i].k))}</b><span>${top[i].fin ? i + 1 : '–'}</span></div>` : '').join('');
  const w = T[0];
  $('resTitle').textContent = w && w.fin ? `${nameOf(w.k)} kazandı!` : 'Kimse bitişe ulaşamadı 😅';
  $('resList').innerHTML = T.map((t, i) => `<li><span>${i + 1}.</span><i style="--c:${colorOf(t.k).c}"></i>${esc(nameOf(t.k))}<small>${t.fin ? t.fin.t.toFixed(2) + ' sn' : (t.why || 'elendi')}</small></li>`).join('');
  const th = race && race.tah, tn = $('resTah'); tn.hidden = !th || !(w && w.fin);
  if (!tn.hidden) { const b = w.k === th, n = b ? (LS('tahmin') || 0) + 1 : 0; LS('tahmin', n); tn.textContent = b ? (n > 1 ? `Bildin, üst üste ${n}. kez!` : 'Tahminin tuttu!') : `Tahminin ${nameOf(th)} idi, ${T.findIndex(t => t.k === th) + 1}. oldu.`; }
  openModal('mResult');
}
$('resAgain').onclick = () => { stopRace(); startRace(); };
$('resEdit').onclick = () => { closeModals(); stopRace(); };
$('resVideo').onclick = () => { closeModals(); stopRace(); openShare(true); };
$('resShare').onclick = () => {
  const T = lastResult; if (!T) return;
  const w = T[0];
  HG1X.share({ heading: 'Sonucu paylaş', title: 'Tıkır Tıkır', text: w && w.fin ? `${nameOf(w.k)} kazandı! 🏁 Sen de kendi bilye parkurunu kur:` : 'Bilye yarışı! 🏁', url: shareUrl(), image: () => resultCard(T) });
};
function resultCard(T) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  cizim();
  x.fillStyle = '#F6E3C6'; x.fillRect(0, 0, W, H);
  const iw = canvas.width, ih = canvas.height, sc = Math.max(W / iw, 760 / ih);
  x.drawImage(canvas, (W - iw * sc) / 2, 0, iw * sc, ih * sc);
  const g = x.createLinearGradient(0, 560, 0, 800); g.addColorStop(0, 'rgba(246,227,198,0)'); g.addColorStop(1, '#F6E3C6'); x.fillStyle = g; x.fillRect(0, 560, W, 240);
  x.fillStyle = '#F6E3C6'; x.fillRect(0, 800, W, H - 800);
  x.textAlign = 'center'; x.fillStyle = '#3A2618'; x.font = '700 76px Fredoka, sans-serif';
  const w = T[0]; x.fillText(w && w.fin ? `${nameOf(w.k)} kazandı!` : 'Bilye yarışı', W / 2, 880);
  T.slice(0, 5).forEach((t, i) => {
    const y = 960 + i * 70; x.fillStyle = i === 0 ? '#FFC531' : '#FFF9EF'; x.strokeStyle = '#3A2618'; x.lineWidth = 4;
    roundRect(x, 220, y - 44, 640, 58, 16); x.fill(); x.stroke();
    x.fillStyle = colorOf(t.k).c; x.beginPath(); x.arc(280, y - 15, 20, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#3A2618'; x.textAlign = 'left'; x.font = '600 36px Fredoka, sans-serif'; x.fillText(`${i + 1}. ${nameOf(t.k)}`, 320, y);
    x.textAlign = 'right'; x.font = '600 30px Outfit, sans-serif'; x.fillText(t.fin ? t.fin.t.toFixed(2) + ' sn' : (t.why || 'elendi'), 840, y); x.textAlign = 'center';
  });
  x.font = '700 40px Fredoka, sans-serif'; x.fillStyle = '#B5541B'; x.fillText('TIKIR TIKIR', W / 2, H - 70);
  x.font = '600 26px Outfit, sans-serif'; x.fillStyle = '#7d6450'; x.fillText('tassamet47.github.io/tikir-tikir', W / 2, H - 32);
  return new Promise(r => c.toBlob(b => r(new File([b], 'tikir-tikir-sonuc.png', { type: 'image/png' })), 'image/png'));
}
function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }

/* ---------- kamera ---------- */
const camFollow = { init: false, t: new THREE.Vector3(), p: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1) };
const CAMS = { follow: 'Takip', ride: 'Bilye gözü', wide: 'Geniş', free: 'Serbest' };
$('bCam').onclick = () => {
  const order = ['follow', 'ride', 'wide', 'free']; S.cam = order[(order.indexOf(S.cam) + 1) % 4]; $('bCamT').textContent = CAMS[S.cam];
  toast({ follow: 'Kamera öndeki bilyeyi takip eder.', ride: 'Kamera bilyelerle birlikte parkurda yuvarlanır.', wide: 'Kamera tüm parkuru gösterir.', free: 'Kamerayı parmağınla döndür.' }[S.cam]);
  camFollow.init = false; camRide.init = false;
};
function updCamera(dt) {
  if (camGoal && mode === 'edit') {
    const k = 1 - Math.exp(-dt * 5); controls.target.lerp(camGoal.t, k); camera.position.lerp(camGoal.p, k);
    if (camera.position.distanceTo(camGoal.p) < 0.01) camGoal = null;
  }
  if (mode !== 'race') { controls.enabled = true; controls.update(); return; }
  const cm = rec ? vid.cam : S.cam;
  // bilye gözü: geniş açı, yakın kesme düzlemi; diğer modlarda normale dön
  const fovT = cm === 'ride' ? 60 : 42, nearT = cm === 'ride' ? 0.012 : 0.05;
  if (Math.abs(camera.fov - fovT) > 0.05 || camera.near !== nearT) { camera.fov += (fovT - camera.fov) * (1 - Math.exp(-dt * 4)); if (Math.abs(camera.fov - fovT) < 0.1) camera.fov = fovT; camera.near = nearT; camera.updateProjectionMatrix(); }
  if (cm !== 'ride') camera.up.set(0, 1, 0);
  if (cm === 'ride') { controls.enabled = false; rideCam(dt); return; }
  if (cm === 'free') { controls.enabled = true; controls.update(); return; }
  controls.enabled = false;
  if (cm === 'wide') {
    const c = L.center, r = L.radius, ang = race.t * 0.03 + 0.8;
    const fov = camera.fov * Math.PI / 180, fit = r / Math.sin(Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * camera.aspect)) / 2) * 0.78;
    const goal = new THREE.Vector3(c.x + Math.sin(ang) * fit * 0.8, c.y + fit * 0.55, c.z + Math.cos(ang) * fit * 0.8);
    const k = camFollow.init ? 1 - Math.exp(-dt * 2) : 1; camFollow.init = true;
    camera.position.lerp(goal, k); controls.target.lerp(c, k); camera.lookAt(controls.target); return;
  }
  // lider takibi: liderin bulunduğu parçanın "en iyi çekim" noktasına göre, bir sonrakine önceden dönerek
  const act = marbles.filter(m => !m.out && !m.fin).sort((x, y) => y.s - x.s);
  const lead = act[0] || null;
  const vert = camera.aspect < 1;
  if (!L.shots) buildShots();
  let tgt, targets = [], shot;
  camFollow.ahead = null;
  if (!lead) { const f = L.list[L.list.length - 1]; tgt = new THREE.Vector3(0, 0, 0.9).applyMatrix4(f.m); targets = [tgt.clone()]; shot = shotAt(L.prog.length - 1, L.total, 0); }
  else {
    if (camFollow.lead !== lead) { camFollow.lead = lead; camFollow.ls = lead.s; }
    const vs = Math.max(0, (lead.s - camFollow.ls) / Math.max(dt, 1e-3)); camFollow.ls = lead.s;
    camFollow.vs = (camFollow.vs || 0) + (Math.min(vs, 5) - (camFollow.vs || 0)) * (1 - Math.exp(-dt * 3));
    targets = act.slice(0, 3).filter(m => m.pos.distanceTo(lead.pos) < 1.4).map(m => m.pos);
    tgt = lead.pos.clone(); let n = 1;
    for (let j = 1; j < targets.length; j++) { tgt.addScaledVector(targets[j], 0.5); n += 0.5; }
    tgt.multiplyScalar(1 / n);
    // biraz ileriye bak: bilyenin gideceği yer de görünsün
    const ah = L.prog[Math.min(L.prog.length - 1, lead.pi + 5)].p; tgt.lerp(ah, 0.15);
    shot = shotAt(lead.pi, lead.s, camFollow.vs);
    // yarım saniye sonra bilyenin olacağı yer: kamera oranın da görünmesini önceden ister
    let ai = lead.pi; const sa = lead.s + Math.max(0.25, camFollow.vs * 0.5);
    while (ai < L.prog.length - 1 && L.prog[ai].s < sa) ai++;
    camFollow.ahead = L.prog[ai].p.clone().setY(L.prog[ai].p.y + R * 0.6);
    // dönen parçalarda (huni, sarmal, kule) bakış noktası parçanın merkezine yaslanır: kamera bilyeyle savrulmaz
    if (shot.an > 0) { tgt.x += (shot.c.x - tgt.x) * shot.an; tgt.z += (shot.c.z - tgt.z) * shot.an; }
  }
  let spread = 0; for (const p of targets) spread = Math.max(spread, p.distanceTo(tgt));
  // dikey ekranda yatay görüş dar: yayılan bilyeleri sığdıracak uzaklık
  const hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect));
  const baseD = Math.min(4.8, Math.max(vert ? 2.5 : 3, (Math.min(1.4, spread) + R * 3) / Math.tan(hf) * 0.95));
  if (!camFollow.init) {
    camFollow.init = true; camFollow.t.copy(tgt); camFollow.dist = baseD * shot.dk; camFollow.dk = shot.dk;
    camFollow.u = shot.u.clone(); camFollow.vel = new THREE.Vector3(); camFollow.ovr = null; camFollow.next = 0; camFollow.sr = null;
  }
  camFollow.want = shot;
  camFollow.t.lerp(tgt, 1 - Math.exp(-dt * 4.2));
  camFollow.next -= dt; camFollow.hold = (camFollow.hold || 0) - dt;
  if (camFollow.next <= 0) { camFollow.next = (camFollow.sr && camFollow.sr.i) ? 0 : camFollow.fast ? 0.08 : 0.15; chooseView(camFollow.t, targets, baseD); }
  const goal = camFollow.ovr ? camFollow.ovr.u : shot.u, gdk = camFollow.ovr ? camFollow.ovr.dk : shot.dk;
  // yumuşak yay: açısal hız sınırlı, ani savrulma yok
  const k = camFollow.fast ? 3.6 : 1.8, vel = camFollow.vel;
  vel.addScaledVector(goal.clone().sub(camFollow.u), k * k * dt).multiplyScalar(Math.max(0, 1 - 2 * k * dt));
  const vmax = camFollow.fast ? 1.8 : .7; if (vel.length() > vmax) vel.setLength(vmax);
  camFollow.u.addScaledVector(vel, dt).normalize();
  camFollow.dk = gdk;
  camFollow.dist += (baseD * gdk - camFollow.dist) * (1 - Math.exp(-dt * 1.6));
  camera.position.copy(camFollow.t).addScaledVector(camFollow.u, camFollow.dist);
  controls.target.copy(camFollow.t); camera.lookAt(camFollow.t);
}
// Bilye gözü: liderin hemen arkasında, oluğun içinde, bilye yüksekliğinde yuvarlanan kamera
const camRide = { init: false, p: new THREE.Vector3(), look: new THREE.Vector3(), f: new THREE.Vector3(0, 0, 1), roll: 0, yaw: 0 };
function progAt(pi, s) {
  const P = L.prog; let i = Math.max(0, Math.min(P.length - 1, pi));
  while (i < P.length - 1 && P[i].s < s) i++;
  while (i > 0 && P[i - 1].s > s) i--;
  const a = P[Math.max(0, i - 1)], b = P[i], t = b.s > a.s ? Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))) : 1;
  return a.p.clone().lerp(b.p, t);
}
function rideCam(dt) {
  const lead = marbles.filter(m => !m.out && !m.fin).sort((x, y) => y.s - x.s)[0];
  const pi = lead ? lead.pi : L.prog.length - 1, s = lead ? lead.s : L.total;
  // yön: bilyenin gerçek hızı (yavaşken yolun yönü); kamera bilyeye yapışık, hemen arkasında ve oluk duvarının biraz üstünde
  const ahead = progAt(pi, s + 0.5), mp = lead ? lead.pos.clone() : progAt(pi, s);
  const fw = ahead.clone().sub(mp); fw.y *= 0.5;
  if (lead) { const lv = lead.rb.linvel(), sp = Math.hypot(lv.x, lv.y, lv.z); if (sp > 0.35) fw.normalize().add(new THREE.Vector3(lv.x, lv.y * 0.5, lv.z).normalize().multiplyScalar(0.6)); }
  if (fw.lengthSq() < 1e-6) fw.copy(camRide.f); fw.normalize();
  const goal = mp.clone().addScaledVector(camRide.init ? camRide.f : fw, -0.3).add(new THREE.Vector3(0, R * 3.5, 0));
  if (!camRide.init) { camRide.init = true; camRide.lk = false; camRide.p.copy(goal); camRide.f.copy(fw); camRide.yaw = Math.atan2(fw.x, fw.z); camRide.roll = 0; }
  camRide.f.lerp(fw, 1 - Math.exp(-dt * 2.2)).normalize();
  camRide.p.lerp(goal, 1 - Math.exp(-dt * 7));
  // virajda yatış: yön değişim hızına göre kamera hafifçe yana yatar
  const yaw = Math.atan2(camRide.f.x, camRide.f.z); let dy = yaw - camRide.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camRide.yaw = yaw;
  const rollT = 0; // yana yatma yok;
  camRide.roll += (rollT - camRide.roll) * (1 - Math.exp(-dt * 1.8));
  // tahta üstünde tıkırdama: hızla artan küçük titreşim
  const v = lead ? Math.min(1, (camFollow.vs || 0) / 3) : 0, tt = performance.now() / 1000, sh = 0 * v;
  camera.position.copy(camRide.p).add(new THREE.Vector3(Math.sin(tt * 23) * sh, Math.sin(tt * 31 + 1) * sh, 0));
  if (lead) { const vs = Math.max(0, (s - (camFollow.ls ?? s)) / Math.max(dt, 1e-3)); camFollow.vs = (camFollow.vs || 0) + (Math.min(vs, 5) - (camFollow.vs || 0)) * (1 - Math.exp(-dt * 3)); camFollow.ls = s; }
  const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(camRide.f, camRide.roll);
  camera.up.copy(up);
  const lk = mp.clone().addScaledVector(camRide.f, 0.4).add(new THREE.Vector3(0, -R * 1.6, 0));
  if (camRide.lk) camRide.look.lerp(lk, 1 - Math.exp(-dt * 5)); else { camRide.look.copy(lk); camRide.lk = true; }
  controls.target.copy(camRide.look); camera.lookAt(camRide.look);
}
// Her parça tipi için en iyi çekim: az = yolun arkasından yana açı, el = yükseklik (derece),
// dk = uzaklık çarpanı, an = bakışın parça merkezine yaslanma oranı, side = kamera hangi yanda
const SHOT = {
  S: { az: 20, el: 42, dk: 1, an: 0 },
  F: { az: 35, el: 52, dk: 1.05, an: 0.5 },
  d: { az: 30, el: 46, dk: 1, an: 0 },                      // düz: yandan kovalama
  v: { az: 60, el: 50, dk: 1.05, an: 0.12, side: 'bulge' },  // viraj: dış taraftan, tüm yay görünür
  w: { az: 68, el: 42, dk: 1.2, an: 0.1 },                 // dalga: profilden, inip çıkışlar belli
  m: { az: 65, el: 40, dk: 1.1, an: 0.1 },                 // merdiven: yandan basamaklar
  z: { az: 90, el: 26, dk: 1.3, an: 0.85, side: 'x' },      // zikzak kule: kulenin karşısından, asansör gibi iner
  h: { az: 15, el: 70, dk: 1.15, an: 0.85 },                // huni: tepeden, dönüşü sabit kadrajda izler
  s: { az: 10, el: 38, dk: 1.3, an: 0.85 },                 // sarmal: eksene kilitli, bilye etrafında döner
  t: { az: 70, el: 32, dk: 1.05, an: 0.2 },                 // cam boru: yandan
  x: { az: 50, el: 42, dk: 0.9, an: 0.1 },                  // metalofon: yakın, tuşlar görünür
  c: { az: 0, el: 58, dk: 1.1, an: 0.25 },                   // çivi tahtası: arkadan yukarıdan
};
const UP = new THREE.Vector3(0, 1, 0);
function shotDir(back, side, az, el) {
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  const h = back.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize();
  return h.multiplyScalar(Math.cos(e)).addScaledVector(UP, Math.sin(e)).normalize();
}
function buildShots() {
  const sh = L.list.map(() => ({ s0: Infinity, s1: 0 }));
  L.prog.forEach(q => { const o = sh[q.i]; o.s0 = Math.min(o.s0, q.s); o.s1 = Math.max(o.s1, q.s); });
  let prevSide = null;
  L.list.forEach((it, k) => {
    const cfg = SHOT[it.pc.t] || SHOT.d, r = it.route, o = sh[k];
    const fwd = new THREE.Vector3(Math.sin(it.yaw), 0, Math.cos(it.yaw));
    let dir = r[r.length - 1].clone().sub(r[0]); dir.y = 0;
    if (dir.lengthSq() < 0.04 || 'hsz'.includes(it.pc.t)) dir = fwd.clone();
    dir.normalize();
    const box = new THREE.Box3(); r.forEach(p => box.expandByPoint(p));
    o.c = it.disk ? it.disk.c.clone() : box.getCenter(new THREE.Vector3());
    let side = new THREE.Vector3(dir.z, 0, -dir.x);
    if (cfg.side === 'x') side.set(Math.cos(it.yaw), 0, -Math.sin(it.yaw));
    else {
      let pick = 0;
      if (cfg.side === 'bulge') {
        const mid = r[0].clone().add(r[r.length - 1]).multiplyScalar(0.5), cen = new THREE.Vector3();
        r.forEach(p => cen.add(p)); cen.multiplyScalar(1 / r.length).sub(mid); cen.y = 0; pick = side.dot(cen);
      }
      // yoksa parkurun dışından içeri bak: diğer parçalar bilyenin önüne değil arkasına düşer
      if (Math.abs(pick) < 0.05) { const out = o.c.clone().sub(L.center); out.y = 0; pick = out.lengthSq() > 0.09 ? side.dot(out.normalize()) : 0; }
      if (Math.abs(pick) < 0.15 && prevSide) pick = side.dot(prevSide) || 1;
      if (pick < 0) side.negate();
    }
    prevSide = side;
    o.u = shotDir(dir.clone().negate(), side, cfg.az, cfg.el); o.dk = cfg.dk; o.an = cfg.an;
  });
  L.shots = sh;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// liderin konumuna göre istenen çekim: girişte öncekinden devralır, çıkışa yaklaşınca sonrakine önceden döner
function shotAt(pi, s, vs) {
  const sh = L.shots, k = L.prog[pi].i, o = sh[k], pv = sh[k - 1] || o, nx = sh[k + 1] || o;
  const len = Math.max(0.01, o.s1 - o.s0), f = Math.min(1, Math.max(0, (s - o.s0) / len));
  const tte = (o.s1 - s) / Math.max(0.3, vs); // çıkışa kalan süre
  const wIn = 0.5 * (1 - sstep(0, 0.3, f)), wOut = 0.5 * Math.max(sstep(0.55, 1, f), 1 - sstep(0, 1.1, tte));
  const w0 = Math.max(0, 1 - wIn - wOut), u = new THREE.Vector3(), c = new THREE.Vector3();
  let dk = 0, an = 0;
  for (const [q, w] of [[o, w0], [pv, wIn], [nx, wOut]]) { u.addScaledVector(q.u, w); dk += q.dk * w; an += q.an * w; c.addScaledVector(q.c, q.an * w); }
  if (an > 1e-4) c.multiplyScalar(1 / an); else c.copy(o.c);
  return { u: u.normalize(), dk, an, c };
}
const camRay = new THREE.Raycaster(); let occList = [];
function refreshOccluders() {
  occList = pickables.filter(m => !['glass', 'check'].includes(m.userData.part.mat)).map(m => {
    const s = m.geometry.boundingSphere.clone().applyMatrix4(m.parent.matrix); return { m, s };
  });
  trackG.children.forEach(m => { if (m.userData.own && m.geometry) { m.geometry.computeBoundingSphere(); occList.push({ m, s: m.geometry.boundingSphere.clone() }); } });
}
const UPR = new THREE.Vector3(0, R * 0.75, 0);
function pointSeen(from, p, near) {
  const dir = p.clone().sub(from), dist = dir.length(); camRay.set(from, dir.normalize()); camRay.far = dist - R * 1.1;
  return !camRay.intersectObjects(near, false).length;
}
function seen(from, targets, near) {
  let n = 0;
  for (const p of targets) if (pointSeen(from, p, near) && pointSeen(from, p.clone().add(UPR), near)) n++;
  return n;
}
const AZ = [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180], EL = [50, 62, 38, 75, 26, 86, 14];
function chooseView(t, targets, D) {
  const t0 = performance.now(); try { return chooseView0(t, targets, D); } finally { camFollow.cvN = (camFollow.cvN || 0) + 1; camFollow.cvT = (camFollow.cvT || 0) + performance.now() - t0; camFollow.cvMax = Math.max(camFollow.cvMax || 0, performance.now() - t0); }
}
const leadSeen = (from, p, near) => pointSeen(from, p, near) && pointSeen(from, p.clone().add(UPR), near);
// Parçanın çekimi lideri görüyorsa onu kullan; bir şey öne girerse çekime en yakın açık açıyı ara
function chooseView0(t, targets, D) {
  const near = occList.filter(o => o.s.center.distanceTo(t) - o.s.radius < D * 1.5 + 0.4).map(o => o.m);
  const want = camFollow.want, sr = camFollow.sr || (camFollow.sr = { i: 0, best: null, bestN: -1 });
  if (!sr.i) {
    const ah = camFollow.ahead, okAt = (u, dk) => { const f = t.clone().addScaledVector(u, D * dk); return leadSeen(f, targets[0], near) && (!ah || pointSeen(f, ah, near)); };
    if (okAt(want.u, want.dk)) { if (camFollow.hold <= 0) camFollow.ovr = null; camFollow.fast = false; return; }
    if (camFollow.ovr && okAt(camFollow.ovr.u, camFollow.ovr.dk)) { camFollow.fast = false; return; }
  }
  const back = want.u.clone(); back.y = 0; back.normalize(); const side = new THREE.Vector3(back.z, 0, -back.x);
  const cur = camFollow.ovr ? camFollow.ovr.u : want.u, cands = [];
  for (const dk of [1, 1.4, 0.7]) for (const el of EL) for (const az of AZ) {
    const u = shotDir(back, side, az, el);
    cands.push({ u, dk: want.dk * dk, pref: u.angleTo(want.u) * 1.2 + u.angleTo(cur) * 0.6 + Math.abs(1 - dk) * 0.7 });
  }
  cands.sort((x, y) => x.pref - y.pref);
  // Süre sınırı aşılırsa arama bir sonraki çağrıda kaldığı yerden sürer
  const tb = performance.now(), ah = camFollow.ahead, full = 10 + targets.length - 1 + (ah ? 5 : 0);
  if (sr.i >= cands.length) { sr.i = 0; sr.best = null; sr.bestN = -1; }
  let found = null;
  for (; sr.i < cands.length; sr.i++) {
    if (performance.now() - tb > (MOB ? 2.5 : 4.5)) break;
    const c = cands[sr.i], from = t.clone().addScaledVector(c.u, D * c.dk);
    const n = leadSeen(from, targets[0], near) ? 10 + seen(from, targets.slice(1), near) + (ah && pointSeen(from, ah, near) ? 5 : 0) : 0;
    if (n === full) { found = c; break; }
    if (n > sr.bestN) { sr.bestN = n; sr.best = c; }
  }
  const use = found || ((sr.i >= cands.length || sr.bestN >= 10) && sr.best);
  if (use) { camFollow.ovr = { u: use.u.clone(), dk: use.dk }; camFollow.hold = 0.8; }
  if (found || sr.i >= cands.length) { sr.i = 0; sr.best = null; sr.bestN = -1; }
  camFollow.fast = !pointSeen(camera.position, targets[0], near);
}

/* ---------- döngü ---------- */
let lastT = performance.now(), shN = 0;
/* Akıcılık denetçisi: kare hızı düşerse kaliteyi bir kademe indirir; indirmek işe yaramazsa (ör. pil tasarrufunda 30 fps sınırı) geri alıp bırakır. */
function makeGov(level, apply, busy) {
  let n = 0, s = 0, prev = 0, lock = false, warm = 40;
  return dt => {
    if (lock || dt <= 0) return;
    if (busy() || dt > 0.3) { n = s = 0; return; }
    if (warm-- > 0) return;
    s += dt; n++; if (s < 1.4) return;
    const f = n / s; n = s = 0;
    if (prev) { if (f < prev * 1.06) { lock = true; apply(++level); return; } prev = 0; }
    if (f < 45 && level > 0) { prev = f; warm = 15; apply(--level); }
  };
}
const govern = makeGov(ql, l => { ql = l; resize(); const s = QS[l].sh, on = S.shadow && s > 0; if (s && sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } if (s) sun.shadow.mapSize.setScalar(s); sun.castShadow = on; }, () => !!rec || document.hidden);
function frame(now) {
  const rdt = (now - lastT) / 1000, dt = Math.min(0.05, rdt); lastT = now; govern(rdt);
  { const sm = renderer.shadowMap, ev = rec ? 1 : QS[ql].every; sm.autoUpdate = ev === 1; if (ev > 1 && ++shN % ev === 0) sm.needsUpdate = true; }
  if (mode === 'race') stepRace(dt);
  updCamera(dt);
  cizim();
  if (rec) recFrame();
  requestAnimationFrame(frame);
}
function resize() {
  if (rec) return;
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

/* ---------- video ---------- */
const RW = 720, RH = 1280;
const vid = { cap: 'guess', own: '', cam: 'follow', rank: true, slow: true };
Object.assign(vid, LS('vid') || {});
let rec = null, lastVideo = null;
function pickMime() {
  const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const m of c) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
function openShare(videoFocus) {
  $('shMsg').value = S.msg || $('shMsg').value;
  document.querySelectorAll('#vCap button').forEach(b => b.classList.toggle('on', b.dataset.c === vid.cap));
  document.querySelectorAll('#vCam button').forEach(b => b.classList.toggle('on', b.dataset.v === vid.cam));
  $('vOwnBox').hidden = vid.cap !== 'own'; $('vOwn').value = vid.own; $('vRank').checked = vid.rank; $('vSlow').checked = vid.slow;
  openModal('mShare');
  if (videoFocus) setTimeout(() => $('vGo').scrollIntoView({ block: 'center', behavior: 'smooth' }), 250);
}
$('bShare').onclick = () => openShare(false);
$('bVideo').onclick = () => openShare(true);
$('vCap').onclick = e => { const b = e.target.closest('button'); if (!b) return; vid.cap = b.dataset.c; LS('vid', vid); openShare(); };
$('vCam').onclick = e => { const b = e.target.closest('button'); if (!b) return; vid.cam = b.dataset.v; LS('vid', vid); document.querySelectorAll('#vCam button').forEach(x => x.classList.toggle('on', x === b)); };
$('vOwn').oninput = e => { vid.own = e.target.value; LS('vid', vid); };
$('vRank').onchange = e => { vid.rank = e.target.checked; LS('vid', vid); };
$('vSlow').onchange = e => { vid.slow = e.target.checked; LS('vid', vid); };
$('vGo').onclick = () => startRec();
async function startRec() {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return toast('Bu tarayıcı video kaydını desteklemiyor. Chrome ya da Safari\'nin güncel sürümüyle dene.');
  closeModals(); snd.init(); if (mode === 'race') stopRace();
  await ensurePhysics();
  try { await document.fonts.load('700 40px "Fredoka"'); await document.fonts.load('600 20px "Outfit"'); } catch (e) { }
  const mime = pickMime();
  const rc = document.createElement('canvas'); rc.width = RW; rc.height = RH; const rx = rc.getContext('2d');
  body.classList.add('rec');
  renderer.setPixelRatio(1); renderer.setSize(RW, RH, false); camera.aspect = RW / RH; camera.updateProjectionMatrix();
  const stream = rc.captureStream(30);
  snd.rec && snd.rec.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 7e6, audioBitsPerSecond: 160000 } : undefined);
  const chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec = { mr, rx, rc, chunks, mime: mr.mimeType || mime, t0: performance.now(), started: false };
  $('recbar').hidden = false;
  rec.tick = setInterval(() => { const s = Math.floor((performance.now() - rec.t0) / 1000); $('recT').textContent = `Kaydediliyor ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 500);
  await startRace({ rec: true });
  race.slowWanted = vid.slow;
}
function recFrame() {
  const { rx } = rec;
  rx.drawImage(renderer.domElement, 0, 0, RW, RH);
  if (!rec.started) { rec.started = true; rec.mr.start(250); }
  const pill = (txt, y, size, bg = 'rgba(255,249,239,.95)', fg = '#3A2618') => {
    rx.font = `700 ${size}px Fredoka, system-ui, sans-serif`; const w = rx.measureText(txt).width;
    rx.fillStyle = bg; rx.strokeStyle = '#3A2618'; rx.lineWidth = 4; roundRect(rx, RW / 2 - w / 2 - 22, y - size * 0.92, w + 44, size * 1.36, 18); rx.fill(); rx.stroke();
    rx.fillStyle = fg; rx.textAlign = 'center'; rx.textBaseline = 'alphabetic'; rx.fillText(txt, RW / 2, y + size * 0.12);
  };
  const cap = vid.cap === 'guess' ? 'Hangi renk kazanır?' : vid.cap === 'own' ? vid.own.trim() : '';
  if (cap) pill(cap, 128, 50);
  // canlı sıralama
  if (vid.rank && race && race.teams && race.started) {
    race.teams.slice(0, 8).forEach((t, i) => {
      const y = 200 + i * 50; rx.fillStyle = t.fin ? 'rgba(255,240,184,.95)' : 'rgba(255,249,239,.9)'; rx.strokeStyle = '#3A2618'; rx.lineWidth = 3;
      roundRect(rx, 18, y, 210, 42, 12); rx.fill(); rx.stroke();
      rx.fillStyle = colorOf(t.k).c; rx.beginPath(); rx.arc(64, y + 21, 13, 0, 7); rx.fill(); rx.stroke();
      rx.fillStyle = '#3A2618'; rx.font = '600 22px Fredoka, sans-serif'; rx.textAlign = 'left'; rx.globalAlpha = t.out ? 0.45 : 1;
      rx.fillText(String(i + 1), 30, y + 29); rx.fillText(nameOf(t.k).slice(0, 10), 86, y + 29); rx.globalAlpha = 1;
    });
  }
  // geri sayım
  if (race && race.countTxt) {
    const a = Math.min(1, (performance.now() - race.countAt) / 160);
    rx.save(); rx.translate(RW / 2, RH / 2); rx.scale(1.4 - 0.4 * a, 1.4 - 0.4 * a);
    rx.font = '700 170px Fredoka, sans-serif'; rx.textAlign = 'center'; rx.textBaseline = 'middle'; rx.lineWidth = 14; rx.strokeStyle = '#3A2618';
    rx.strokeText(race.countTxt, 0, 0); rx.fillStyle = race.countTxt.length > 2 ? '#FFC531' : '#fff'; rx.fillText(race.countTxt, 0, 0); rx.restore();
  }
  // kazanan
  if (race && race.winAt != null && race.teams) {
    const w = race.teams[0]; if (w && w.fin) {
      const a = Math.min(1, (race.t - race.winAt) / 0.3);
      rx.save(); rx.globalAlpha = a; pill(`🏆 ${nameOf(w.k)} kazandı!`, RH - 250, 54, colorOf(w.k).c, w.k === 'b' || w.k === 's' ? '#3A2618' : '#fff'); rx.restore();
    }
  }
  rx.save(); rx.textAlign = 'center'; rx.fillStyle = '#3A2618'; rx.font = '700 34px Fredoka, system-ui, sans-serif';
  rx.fillStyle = 'rgba(255,249,239,.85)'; roundRect(rx, RW / 2 - 200, RH - 128, 400, 84, 18); rx.fill();
  rx.fillStyle = '#3A2618'; rx.fillText('TIKIR TIKIR', RW / 2, RH - 88);
  rx.fillStyle = '#7d6450'; rx.font = '600 20px Outfit, system-ui, sans-serif'; rx.fillText('tassamet47.github.io/tikir-tikir', RW / 2, RH - 58);
  rx.restore();
}
function finishRec(cancel) {
  if (!rec) return; const r = rec; rec = null;
  clearInterval(r.tick); $('recbar').hidden = true;
  body.classList.remove('rec'); resize();
  const done = () => {
    if (cancel) return;
    const type = (r.mime || 'video/webm').split(';')[0], ext = type.includes('mp4') ? 'mp4' : 'webm';
    dispatchEvent(new CustomEvent('il',{detail:{video:1}}));
    const blob = new Blob(r.chunks, { type }), url = URL.createObjectURL(blob);
    const v = $('vOut'); v.src = url; v.play().catch(() => { });
    $('vDl').href = url; $('vDl').download = `tikir-tikir.${ext}`;
    $('vInfo').textContent = `${(blob.size / 1048576).toFixed(1)} MB · ${ext.toUpperCase()}` + (ext === 'webm' ? ' · Instagram MP4 istiyorsa Safari ya da güncel Chrome ile kaydet.' : '');
    lastVideo = new File([blob], `tikir-tikir.${ext}`, { type });
    stopRace(); openModal('mVideo');
  };
  if (r.mr.state !== 'inactive') { r.mr.onstop = done; r.mr.stop(); } else done();
  if (cancel) stopRace();
}
$('bRecStop').onclick = () => finishRec(!race || !race.endT);
$('vShare').onclick = () => {
  if (!lastVideo) return;
  HG1X.share({ heading: 'Videonu paylaş', title: 'Tıkır Tıkır', text: 'Hangi renk kazanır? 🏁', url: location.origin + location.pathname, file: lastVideo });
};

/* ---------- paylaşım, parkurlar, menü ---------- */
function shareUrl() {
  const r = S.racers, names = r.on.map(k => r.names[k] || '').join('|');
  const msg = $('shMsg').value.trim();
  return location.origin + location.pathname + '#p=' + encode(S.track) + '&r=' + r.on.join('') + r.per + (names.replace(/\|/g, '') ? '&n=' + encodeURIComponent(names) : '');
}
$('shGo').onclick = () => HG1X.share({ heading: 'Parkurunu paylaş', title: 'Tıkır Tıkır', text: $('shMsg').value.trim() || 'Bu parkurda hangi renk kazanır? 🏁', url: shareUrl() });
$('shCopy').onclick = async () => { try { await navigator.clipboard.writeText(shareUrl()); toast('Bağlantı kopyalandı.'); } catch (e) { prompt('Bağlantı:', shareUrl()); } };

function renderTracks() {
  const card = (t, mine) => {
    const tr = decode(t.p), n = tr.length - 2, kinds = [...new Set(tr.slice(1, -1).map(x => PIECES[x.t].name))].slice(0, 4);
    return `<div class="tcard" role="button" tabindex="0" data-p="${t.p}"><b>${esc(t.ad)}</b><small>${esc(t.d || n + ' parça')}</small><span class="chips">${kinds.map(k => `<i>${k}</i>`).join('')}</span>${mine ? `<button class="x" type="button" data-del="${t.id}" aria-label="Sil">✕</button>` : ''}</div>`;
  };
  $('presetList').innerHTML = PRESETS.map(t => card(t)).join('');
  const my = LS('mine') || [];
  $('myList').innerHTML = my.length ? my.map(t => card(t, true)).join('') : '<p class="empty">Henüz kaydettiğin bir parkur yok.</p>';
}
$('bTracks').onclick = () => { if (mode !== 'edit') return; renderTracks(); openModal('mTracks'); };
document.querySelector('#mTracks .sheet').addEventListener('click', e => {
  const del = e.target.closest('[data-del]');
  if (del) { const my = (LS('mine') || []).filter(t => t.id !== del.dataset.del); LS('mine', my); renderTracks(); return; }
  const c = e.target.closest('.tcard'); if (!c) return;
  S.track = decode(c.dataset.p); sel = -1; commit('fit'); closeModals(); toast('Parkur kuruldu. Yarışı başlat!');
});
$('bSaveTrack').onclick = () => {
  const ad = (prompt('Parkurunun adı:', 'Parkurum') || '').trim().slice(0, 30); if (!ad) return;
  const my = LS('mine') || []; my.unshift({ id: Date.now().toString(36), ad, p: encode(S.track) }); LS('mine', my.slice(0, 30)); renderTracks(); toast('Kaydedildi.');
};
$('bNewTrack').onclick = () => { S.track = decode('d11'); sel = 1; commit('fit'); closeModals(); toast('Alttan parça seçerek parkurunu uzat.'); };
$('bMenu').onclick = () => {
  $('mSound').checked = S.sound; $('mShadow').checked = S.shadow;
  document.querySelectorAll('#mGrav button').forEach(b => b.classList.toggle('on', +b.dataset.g === S.grav));
  openModal('mMenu');
};
$('mSound').onchange = e => { S.sound = snd.on = e.target.checked; save(); };
$('mShadow').onchange = e => { S.shadow = e.target.checked; renderer.shadowMap.enabled = S.shadow; scene.traverse(o => o.material && (o.material.needsUpdate = true)); save(); };
$('mGrav').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.grav = +b.dataset.g; save(); document.querySelectorAll('#mGrav button').forEach(x => x.classList.toggle('on', x === b)); if (world) world.gravity = { x: 0, y: -S.grav, z: 0 }; };
$('mFrame').onclick = () => { closeModals(); fitCam(false); };
$('mHelp').onclick = () => openModal('mHelpM');
$('mClear').onclick = () => { if (mode !== 'edit') return; S.track = decode(''); sel = 0; commit('fit'); closeModals(); toast('Parkur boşaldı. Alttan parça ekle.'); };


/* ---------- yapay zekaya parkur kurdur ---------- */
const SITE = 'https://tassamet47.github.io/tikir-tikir/';
function aiText(wish) {
  const w = wish || 'heyecanlı, sürprizli bir bilye yarışı parkuru';
  return `Tıkır Tıkır sitesinde (ücretsiz, reklamsız bir bilye parkuru oyunu) şu isteğe göre bir bilye yarışı parkuru kuran tek bir bağlantı hazırla: "${w}"\n\n` +
    `Biçim: ${SITE}?parca=PARÇALAR&renk=RENKLER&bilye=SAYI&isim=İSİMLER&ad=PARKUR_ADI\n\n` +
    `PARÇALAR: virgülle ayrılır, boşluk yok, sırayla uç uca eklenir (başlangıç kapısı ve bitiş çizgisi kendiliğinden gelir). Parçanın seçenekleri adından sonra nokta ile yazılır:\n` +
    `- duz (düz rampa): kisa/orta/uzun, hafif/egimli/dik → duz.uzun.dik\n` +
    `- viraj: sol/sag, ceyrek/yarim (yarim = U dönüşü) → viraj.sag.yarim\n` +
    `- dalga (kıvrımlı oluk): 2/4/6 kıvrım → dalga.4\n` +
    `- merdiven (basamaklardan zıplayarak iner): 3/5/8 basamak → merdiven.5\n` +
    `- zikzak (kat kat inen kule): 3/4/6 kat → zikzak.4\n` +
    `- huni (bilyeler dönerek ortadaki delikten düşer): sol/sag → huni.sol\n` +
    `- sarmal (spiral iniş): sol/sag, 1/15/2 tur (15 = bir buçuk) → sarmal.sag.2\n` +
    `- cam (cam boruda dikey düşüş): kisa/orta/uzun → cam.uzun\n` +
    `- metalofon (bilye çarptıkça nota çalar): neseli/gizemli/yukselen → metalofon.neseli\n` +
    `- civi (çivi tahtası, sıralamayı karıştırır): kisa/uzun → civi.uzun\n` +
    `Parkur hep aşağı iner. 6-14 parça iyi bir uzunluk. Çeşitli parçalar kullan, ard arda aynı parçayı ikiden fazla koyma. Viraj ve sarmalların yönünü dönüşümlü seç (bir sol, bir sağ) ki parkur kendi içinden geçmesin; çakışma olursa site yönleri kendisi düzeltir.\n\n` +
    `RENKLER (2-8): kirmizi, mavi, sari, yesil, mor, turuncu, pembe, turkuaz, beyaz, siyah. bilye: her renkten kaç bilye (1-4). isim: istekte kişi, takım ya da ülke adları varsa renklerle aynı sırada yaz (yoksa isim ekleme). ad: parkurun kısa adı. Boşlukları %20 yap, Türkçe harfleri olduğu gibi yazabilirsin.\n\n` +
    `Örnek: ${SITE}?parca=duz.orta,dalga.4,viraj.sag,huni.sol,cam.orta,metalofon.neseli,merdiven.5&renk=kirmizi,mavi,sari&bilye=2&isim=Ali,Ay%C5%9Fe,Can&ad=Huni%20Macerasi\n\n` +
    `Önce kısaca hangi parçaları neden seçtiğini anlat, sonra bağlantıyı kod bloğuna koymadan tek bir tıklanabilir bağlantı olarak ver. Ayrıntılı tarif: ${SITE}yapayzeka.md`;
}
function aiPrompt() {
  const q = encodeURIComponent(aiText($('aiWish').value.trim()));
  $('aiGpt').href = 'https://chatgpt.com/?q=' + q;
  $('aiClaude').href = 'https://claude.ai/new?q=' + q;
  $('aiGrok').href = 'https://grok.com/?q=' + q;
}
$('aiWish').oninput = aiPrompt;
const openAi = () => { aiPrompt(); openModal('mAi'); };
$('bAi').onclick = openAi; $('mAi0').onclick = openAi;
document.querySelectorAll('#aiIdeas button').forEach(b => b.onclick = () => { $('aiWish').value = b.textContent; aiPrompt(); });
$('aiGemini').onclick = () => {
  const t = aiText($('aiWish').value.trim()), go = () => window.open('https://gemini.google.com/app', '_blank', 'noopener');
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { toast('İstem kopyalandı, Gemini\'ye yapıştır'); go(); }, () => { prompt('İstemi kopyala, sonra Gemini\'ye yapıştır:', t); go(); });
};
$('aiCopy').onclick = () => { const t = aiText($('aiWish').value.trim()); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('İstem kopyalandı. İstediğin yapay zekaya yapıştır.'), () => prompt('İstemi kopyala:', t)); };

/* ---------- başlat ---------- */
snd.on = S.sound; $('bCamT').textContent = CAMS[S.cam];
renderRacers();
rebuild('fit');
requestAnimationFrame(frame);
if (fromAi) setTimeout(() => toast((fromAi.ad ? `“${fromAi.ad}” kuruldu. ` : 'Yapay zekanın parkuru kuruldu. ') + (fromAi.fixed ? 'İç içe geçen parçaları düzelttim. ' : '') + 'Yarışı başlat!', 4200), 3400);
else if (fromLink) setTimeout(() => toast(S.msg || 'Sana bir parkur gönderildi. Yarışı başlat!', 3500), 3400);
else if (!LS('seen')) { LS('seen', 1); setTimeout(() => openModal('mHelpM'), 3400); }
// fiziği arka planda erkenden yükle
setTimeout(() => loadPhysics().catch(() => { }), 1500);

// test kancaları
window.__tt = {
  S, camFollow, camRide, get L() { return L; }, get marbles() { return marbles; }, get race() { return race; }, get mode() { return mode; },
  startRace, stopRace, encode, decode, parseAiTrack, autoFix, bad(p) { const T = decode(p); const l = layoutF(T); return [...l.bad].map(i => i + T[i].t); }, rebuild, setTrack(p) { S.track = decode(p); sel = -1; rebuild('fit'); }, select(i) { sel = i; rebuild(i); }, addPiece, camera, controls, renderer,
  // takip kamerası testi: öndeki 3 bilye karede mi, bir parçanın arkasında mı?
  visTest(sec, dt = 1 / 30) {
    const ray = new THREE.Raycaster(), stats = { rot: [0, 0, 0] }, nd = new THREE.Vector3(), pf = new THREE.Vector3(), cf = new THREE.Vector3(); let k = 0;
    const occ = pickables.filter(m => !['glass', 'check', 'startBanner', 'dowel'].includes(m.userData.part.mat));
    for (let t = 0; t < sec && race && !race.done; t += dt) {
      stepRace(dt); updCamera(dt); camera.updateMatrixWorld();
      camera.getWorldDirection(cf); if (race.started && k) { const w = cf.angleTo(pf) / dt * 57.3; stats.rot[0] += w; stats.rot[1] = Math.max(stats.rot[1], w); stats.rot[2]++; } pf.copy(cf);
      if (++k % 3 || !race.started) continue;
      const act = marbles.filter(m => !m.out && !m.fin).sort((x, y) => y.s - x.s).slice(0, 3);
      act.forEach((m, j) => {
        const ty = S.track[L.prog[m.pi].i].t, key = ty + (j ? '' : '*');
        const st = stats[key] || (stats[key] = [0, 0, 0]); st[1]++;
        nd.copy(m.pos).project(camera); const inF = Math.abs(nd.x) < 0.92 && Math.abs(nd.y) < 0.92 && nd.z < 1;
        const occA = occList.map(o => o.m), hid = !(pointSeen(camera.position, m.pos, occA) && pointSeen(camera.position, m.pos.clone().add(UPR), occA)), hits = [];
        if (hid && !j && window.__dbg) { const d = m.pos.clone().sub(camera.position); ray.set(camera.position, d.clone().normalize()); ray.far = d.length() - R * 1.1; const h = ray.intersectObjects(occA, false)[0] || (ray.set(camera.position, m.pos.clone().add(UPR).sub(camera.position).normalize()), ray.intersectObjects(occA, false)[0]); const li = L.prog[m.pi].i; (stats.dbg = stats.dbg || []).push(ty + li + '>' + (h ? (h.object.userData.i === li ? 'self-' + h.object.userData.part?.mat : 'p' + h.object.userData.i + (h.object.userData.part?.mat || 'own')) : '?') + (camFollow.ovr ? ' O' : '') + (camFollow.fast ? ' F' : '')); }
        if (inF && !hid) st[0]++; else if (!inF) st[2]++;
        if (false) { const li = L.prog[m.pi].i, loc = m.pos.clone().applyMatrix4(L.list[li].m.clone().invert()); (stats.dbg = stats.dbg || []).push(loc.y.toFixed(2) + '/' + loc.z.toFixed(2) + ':' + (hits[0].object.userData.i === li ? 'self-' + hits[0].object.userData.part.mat : 'p' + hits[0].object.userData.i) + ':' + hits[0].distance.toFixed(1)); }
      });
    }
    return stats;
  },
  // fizik hızlı simülasyon: render etmeden ilerlet
  async sim(sec, dt = 1 / 30) { for (let t = 0; t < sec && race && !race.done; t += dt) stepRace(dt); return race ? { t: race.t, done: race.done } : null; },
};
