// Tıkır Tıkır · parça geometrileri
// Her parça kendi yerel uzayında kurulur: giriş ağzı (0,0,0)'da, bilye +z yönünde girer.
// Parça; görsel + çarpışma geometrisini, çıkış ağzını (konum + yön açısı) ve bilyenin rotasını döndürür.
import * as THREE from 'three';

export const R = 0.055;          // bilye yarıçapı
export const GW = 0.17;          // oluğun iç yarı genişliği
export const CR = 0.065;         // oluk köşe yarıçapı
export const WH = 0.2;          // oluk duvar yüksekliği
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V3(0, 1, 0);

/* ---------- geometri kurucu ---------- */
class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; }
  v(P, N, u, w) { this.p.push(P.x, P.y, P.z); this.n.push(N.x, N.y, N.z); this.uv.push(u, w); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  add(geo, m) {
    const g = geo.index ? geo : geo; const o = this.p.length / 3;
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const P = V3(), N = V3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let k = 0; k < pos.count; k++) {
      P.fromBufferAttribute(pos, k).applyMatrix4(m); N.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      this.v(P, N, uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(g.index.getX(k) + o);
    else for (let k = 0; k < pos.count; k++) this.i.push(k + o);
  }
  get empty() { return !this.i.length; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

/* Parça içeriği: malzeme başına bir geometri + ayrı parçalar (nota çubukları, kapı…) */
class Parts {
  constructor() { this.by = {}; this.list = []; }
  get(mat, collide = true) { const k = mat + (collide ? '' : '~'); return (this.by[k] || (this.by[k] = { mat, collide, gb: new GB() })).gb; }
  extra(o) { this.list.push(o); return o; }
  out() {
    const r = [];
    for (const k in this.by) { const b = this.by[k]; if (!b.gb.empty) r.push({ mat: b.mat, collide: b.collide, geo: b.gb.build() }); }
    for (const o of this.list) r.push(o);
    return r;
  }
}

/* ---------- kesitler ---------- */
// Oluk kesiti (u: yan, v: yukarı). Saat yönünde kapalı çokgen; sm = yumuşak köşe.
function grooveProf(gw = GW, wh = WH, bh = 0.1, bw = null, n = 5, wh2 = null) {
  bw = bw ?? gw + 0.07; wh2 = wh2 ?? wh; const P = [];
  P.push({ u: -bw, v: wh }, { u: -gw, v: wh });
  for (let k = 0; k <= n; k++) { const a = Math.PI + k / n * Math.PI / 2; P.push({ u: -gw + CR + CR * Math.cos(a), v: CR + CR * Math.sin(a), sm: true }); }
  for (let k = 0; k <= n; k++) { const a = 1.5 * Math.PI + k / n * Math.PI / 2; P.push({ u: gw - CR + CR * Math.cos(a), v: CR + CR * Math.sin(a), sm: true }); }
  P.push({ u: gw, v: wh2 }, { u: bw, v: wh2 }, { u: bw, v: -bh }, { u: -bw, v: -bh });
  P[2].sm = P[2 + n].sm = P[3 + n].sm = P[3 + 2 * n].sm = true;
  P[2].sm = false; P[3 + 2 * n].sm = false;   // duvar–kavis birleşimi keskin kalsın (ışık güzel dursun)
  return P;
}
// Kapalı tüp (cam boru): merkez v = rt'de, tabanı oluk tabanıyla aynı hizada.
function tubeProf(rt = 0.18, n = 22) {
  const P = [];
  for (let k = 0; k < n; k++) { const a = -Math.PI / 2 - k / n * Math.PI * 2; P.push({ u: rt * Math.cos(a), v: rt + rt * Math.sin(a), sm: true }); }
  return P;
}

/* ---------- yol süpürme ---------- */
function tangent(f, t) { const e = 0.002; return f(Math.min(1, t + e)).sub(f(Math.max(0, t - e))).normalize(); }
function pathLen(f, n = 80) { let L = 0, a = f(0); for (let k = 1; k <= n; k++) { const b = f(k / n); L += a.distanceTo(b); a = b; } return L; }
function frames(f, opt = {}) {
  const L = pathLen(f), n = Math.max(2, Math.ceil(L / (opt.step || 0.035)));
  const F = []; let prevS = V3(1, 0, 0), dist = 0, last = null;
  for (let k = 0; k <= n; k++) {
    const t = k / n, p = f(t), T = tangent(f, t);
    let s = V3().crossVectors(UP, T);
    if (s.length() < 0.2) { s = prevS.clone().sub(T.clone().multiplyScalar(prevS.dot(T))); }
    s.normalize(); let N = V3().crossVectors(T, s).normalize();
    const b = opt.bank ? opt.bank(t) : 0;
    if (b) { const s2 = s.clone().multiplyScalar(Math.cos(b)).addScaledVector(N, -Math.sin(b)); N = N.clone().multiplyScalar(Math.cos(b)).addScaledVector(s, Math.sin(b)); s = s2; }
    if (last) dist += last.distanceTo(p); last = p;
    prevS = s; F.push({ t, p, T, s, N, d: dist });
  }
  return F;
}
const at = (fr, u, v) => fr.p.clone().addScaledVector(fr.s, u).addScaledVector(fr.N, v);

function sweep(gb, f, profF, opt = {}) {
  const F = frames(f, opt), uvs = opt.uvs ?? 1.6;
  const prof = typeof profF === 'function' ? profF : () => profF;
  const rings = F.map(fr => prof(fr.t));
  const m = rings[0].length, closed = opt.open ? m - 1 : m;
  for (let j = 0; j < closed; j++) {
    const a = j, b = (j + 1) % m; let ia = [], ib = [];
    for (let i = 0; i < F.length; i++) {
      const P = rings[i], fr = F[i];
      const en = (x, y) => { const du = P[y].u - P[x].u, dv = P[y].v - P[x].v, l = Math.hypot(du, dv) || 1; return { u: -dv / l, v: du / l }; };
      const nj = en(a, b);
      const pn = (opt.open && a === 0) ? nj : en((a - 1 + m) % m, a), nn = (opt.open && b === m - 1) ? nj : en(b, (b + 1) % m);
      const na = P[a].sm ? { u: nj.u + pn.u, v: nj.v + pn.v } : nj, nb = P[b].sm ? { u: nj.u + nn.u, v: nj.v + nn.v } : nj;
      const N3 = q => fr.s.clone().multiplyScalar(q.u).addScaledVector(fr.N, q.v).normalize();
      const per = (x) => { let s = 0; for (let k = 0; k < x; k++) s += Math.hypot(P[k + 1].u - P[k].u, P[k + 1].v - P[k].v); return s; };
      ia.push(gb.v(at(fr, P[a].u, P[a].v), N3(na), fr.d * uvs, per(a) * uvs));
      ib.push(gb.v(at(fr, P[b].u, P[b].v), N3(nb), fr.d * uvs, (per(a) + Math.hypot(P[b].u - P[a].u, P[b].v - P[a].v)) * uvs));
    }
    for (let i = 0; i < F.length - 1; i++) { gb.tri(ia[i], ib[i + 1], ib[i]); gb.tri(ia[i], ia[i + 1], ib[i + 1]); }
  }
  if (opt.capStart) cap(gb, F[0], rings[0], -1);
  if (opt.capEnd) cap(gb, F[F.length - 1], rings[rings.length - 1], 1);
  return F;
}
function cap(gb, fr, P, dir) {
  const c2 = P.map(q => new THREE.Vector2(q.u, q.v));
  const tris = THREE.ShapeUtils.triangulateShape(c2, []);
  const N = fr.T.clone().multiplyScalar(dir), o = gb.p.length / 3;
  P.forEach(q => gb.v(at(fr, q.u, q.v), N, q.u * 1.6, q.v * 1.6));
  tris.forEach(t => dir > 0 ? gb.tri(o + t[0], o + t[1], o + t[2]) : gb.tri(o + t[0], o + t[2], o + t[1]));
}
function box(gb, center, size, rotX = 0, rotY = 0) {
  const g = new THREE.BoxGeometry(size.x, size.y, size.z);
  const m = new THREE.Matrix4().compose(center, new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, 0, 'YXZ')), V3(1, 1, 1));
  gb.add(g, m); g.dispose();
}
function cyl(gb, a, b, r, seg = 12, open = false) {
  const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r, r, len, seg, 1, open);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  gb.add(g, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V3(1, 1, 1))); g.dispose();
}
// Yolu parçalı birleştir: segs = [{len, f(s)}]
function chain(segs) {
  const tot = segs.reduce((a, s) => a + s.len, 0);
  return t => {
    let d = Math.min(Math.max(t, 0), 1) * tot;
    for (const s of segs) { if (d <= s.len + 1e-9) return s.f(Math.min(1, d / s.len)); d -= s.len; }
    const l = segs[segs.length - 1]; return l.f(1);
  };
}
const lineF = (a, b) => ({ len: a.distanceTo(b), f: s => a.clone().lerp(b, s) });
const smooth = t => t * t * (3 - 2 * t);
const ease = (t, a, b) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
function routeOf(f, step = 0.08) { const L = pathLen(f), n = Math.max(2, Math.ceil(L / step)), r = []; for (let k = 0; k <= n; k++) r.push(f(k / n)); return r; }
function exitOf(f) { const T = tangent(f, 1); return { p: f(1), yaw: Math.atan2(T.x, T.z) }; }

/* ---------- parçalar ---------- */
const TAU = Math.PI * 2;
export const PIECES = {
  S: {
    name: 'Başlangıç', fixed: true, params: [],
    build() {
      const P = new Parts(), L = 1.0, drop = 0.24;
      const f = t => V3(0, drop * (1 - t) * (1 - 0.5 * t), -L + L * t);
      const gwF = t => GW + (0.45 - GW) * (1 - ease(t, 0.5, 0.86));
      sweep(P.get('red'), f, t => grooveProf(gwF(t), 0.22, 0.1), { capStart: true, step: 0.03 });
      // kapı
      const gz = -0.07, gy = f(1 - 0.07 / L).y;
      const gate = new GB(); box(gate, V3(0, gy + 0.1, gz), V3(GW * 2 + 0.06, 0.22, 0.035));
      P.extra({ mat: 'gate', collide: true, gate: true, geo: gate.build() });
      // başlangıç kemeri: kapının üstünde (takip kamerası arkadan bakınca görüşü kapatmasın)
      const sg = new GB(); cyl(sg, V3(-0.3, gy - 0.25, gz), V3(-0.3, gy + 0.5, gz), 0.025); cyl(sg, V3(0.3, gy - 0.25, gz), V3(0.3, gy + 0.5, gz), 0.025);
      P.extra({ mat: 'dowel', collide: false, geo: sg.build() });
      const bn = new GB(); box(bn, V3(0, gy + 0.5, gz), V3(0.68, 0.13, 0.03));
      P.extra({ mat: 'startBanner', collide: false, geo: bn.build() });
      return {
        parts: P.out(), exit: { p: f(1), yaw: 0 }, route: routeOf(f), posts: [V3(-0.3, -0.05, -0.7), V3(0.3, -0.05, -0.7)],
        spawn: { x: 0.36, z0: -0.93, z1: -0.42, y: t => f(t).y }, L,
      };
    }
  },
  F: {
    name: 'Bitiş', fixed: true, params: [],
    build() {
      const P = new Parts();
      const f1 = t => V3(0, -0.03 * t, 0.45 * t);
      sweep(P.get('wood'), f1, grooveProf(), {});
      // toplama tablası: sonu yukarı kıvrılır, bilyeler geri yuvarlanıp durur
      const f2 = t => V3(0, -0.03 - 0.08 * t + 0.16 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2), 0.45 + 1.0 * t);
      const gwF = t => GW + (0.46 - GW) * ease(t, 0, 0.4);
      sweep(P.get('wood'), f2, t => grooveProf(gwF(t), 0.24 + 0.12 * ease(t, 0.5, 1), 0.1), { capEnd: true });
      const ye = f2(1).y; box(P.get('wood'), V3(0, ye + 0.2, 1.47), V3(1.06, 0.62, 0.05));
      [1, -1].forEach(sg => box(P.get('wood'), V3(sg * 0.51, ye + 0.2, 1.2), V3(0.04, 0.62, 0.5)));
      const ck = new GB(); box(ck, V3(0, -0.012 * 1 + 0.003, 0.22), V3(GW * 2 - 0.02, 0.004, 0.07));
      P.extra({ mat: 'check', collide: false, geo: ck.build() });
      const ar = new GB(); cyl(ar, V3(-0.3, -0.12, 0.22), V3(-0.3, 0.5, 0.22), 0.025); cyl(ar, V3(0.3, -0.12, 0.22), V3(0.3, 0.5, 0.22), 0.025);
      P.extra({ mat: 'dowel', collide: false, geo: ar.build() });
      const bn = new GB(); box(bn, V3(0, 0.5, 0.22), V3(0.68, 0.13, 0.03));
      P.extra({ mat: 'check', collide: false, geo: bn.build() });
      return { parts: P.out(), exit: { p: f2(1), yaw: 0 }, route: [...routeOf(f1), ...routeOf(f2)], posts: [V3(0, -0.12, 1.0)], finishZ: 0.22 };
    }
  },
  d: {
    name: 'Düz rampa', mat: 'wood',
    params: [{ k: 'L', name: 'Uzunluk', o: [['Kısa', 1], ['Orta', 2], ['Uzun', 3]] }, { k: 'e', name: 'Eğim', o: [['Hafif', 0.09], ['Orta', 0.17], ['Dik', 0.32]] }],
    def: { L: 1, e: 1 },
    build(o) {
      const P = new Parts(), L = o.L, s = o.e;
      const f = t => V3(0, -s * L * t, L * t);
      sweep(P.get('wood'), f, grooveProf(), {});
      const posts = []; for (let k = 0; k < Math.ceil(L / 1.2); k++) posts.push(V3(0, -0.1, 0).add(f((k + 0.5) / Math.ceil(L / 1.2))));
      return { parts: P.out(), exit: exitOf(f), route: routeOf(f), posts };
    }
  },
  v: {
    name: 'Viraj', mat: 'wood',
    params: [{ k: 'd', name: 'Yön', o: [['Sola', 1], ['Sağa', -1]] }, { k: 'a', name: 'Dönüş', o: [['Çeyrek', 0.5], ['Yarım', 1]] }],
    def: { d: 0, a: 0 },
    build(o) {
      const P = new Parts(), r = 0.58, A = o.a * Math.PI, d = o.d, len = r * A, drop = 0.12 * len;
      const f = t => { const ph = A * t; return V3(d * (r - r * Math.cos(ph)), -drop * t, r * Math.sin(ph)); };
      const hi = t => WH + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.15));
      sweep(P.get('wood'), f, t => d > 0 ? grooveProf(GW, hi(t), 0.1, null, 5, WH) : grooveProf(GW, WH, 0.1, null, 5, hi(t)), { bank: t => d * 0.2 * Math.sin(Math.PI * t) });
      return { parts: P.out(), exit: exitOf(f), route: routeOf(f), posts: [V3(0, -0.1, 0).add(f(0.5))] };
    }
  },
  w: {
    name: 'Dalga', mat: 'wood',
    params: [{ k: 'k', name: 'Dalga', o: [['2 kıvrım', 1], ['4 kıvrım', 2], ['6 kıvrım', 3]] }],
    def: { k: 1 },
    build(o) {
      const P = new Parts(), k = o.k, L = 1.7 * k + 0.3, A = 0.2;
      const env = t => 1 - Math.pow(1 - Math.sin(Math.PI * t), 3);
      const f = t => V3(A * Math.sin(TAU * k * t) * env(t), -0.17 * L * t, L * t);
      const g = grooveProf(GW + 0.02, WH + 0.02, 0.1, GW + 0.08);
      sweep(P.get('wood2'), f, g, { step: 0.025 });
      const posts = []; for (let i = 0; i < k; i++) posts.push(V3(0, -0.1, 0).add(f((i + 0.5) / k)));
      return { parts: P.out(), exit: exitOf(f), route: routeOf(f, 0.05), posts };
    }
  },
  m: {
    name: 'Merdiven', mat: 'walnut',
    params: [{ k: 'n', name: 'Basamak', o: [['3', 3], ['5', 5], ['8', 8]] }],
    def: { n: 1 },
    build(o) {
      const P = new Parts(), n = o.n, tl = 0.38, ts = 0.04, rise = 0.12;
      let y = 0; const route = [];
      for (let k = 0; k < n; k++) {
        const z0 = k * tl, y0 = y, f = t => V3(0, y0 - ts * t, z0 + tl * t);
        sweep(P.get('walnut'), f, grooveProf(GW, WH + 0.1, rise + 0.12), { capEnd: k < n - 1 });
        route.push(...routeOf(f)); y = y0 - ts - (k < n - 1 ? rise : 0);
      }
      const f0 = t => V3(0, -t * (n * (ts + rise)), t * n * tl);
      return { parts: P.out(), exit: { p: V3(0, y, n * tl), yaw: 0 }, route, posts: [V3(0, y / 2 - 0.25, n * tl / 2)] };
    }
  },
  z: {
    name: 'Zikzak kule', mat: 'walnut',
    params: [{ k: 'n', name: 'Kat', o: [['3', 3], ['4', 4], ['6', 6]] }],
    def: { n: 0 },
    build(o) {
      const P = new Parts(), n = o.n, Lz = 1.1, g = 0.24, sl = 0.12, D = 0.38, bh = 0.045;
      let y = 0; const route = []; let exit;
      const tops = [], bots = [];
      for (let k = 0; k < n; k++) {
        const even = k % 2 === 0, last = k === n - 1;
        const za = even ? (k ? -g : 0) : Lz + g, zb = even ? Lz : (last ? 0 : 0);
        const len = Math.abs(zb - za), y0 = y, y1 = y0 - sl * len;
        const f = t => V3(0, y0 + (y1 - y0) * t, za + (zb - za) * t);
        sweep(P.get('walnut'), f, even ? grooveProf(GW, WH, bh, null, 5, 0.12) : grooveProf(GW, 0.12, bh, null, 5, WH), { capStart: k > 0 });
        route.push(...routeOf(f)); tops.push(y0); bots.push(y1);
        if (last) exit = { p: f(1), yaw: even ? 0 : Math.PI };
        y = y1 - D;
      }
      const bw = GW + 0.07, wt = 0.04;
      // uç kutuları: arka duvar + yan tahtalar (bilye düşerken savrulmasın)
      const endBox = (zWall, zIn, yTop, yBot) => {
        const h = yTop - yBot, cy = (yTop + yBot) / 2, zc = (zWall + zIn) / 2, zl = Math.abs(zWall - zIn);
        box(P.get('walnut'), V3(0, cy, zWall + Math.sign(zWall - zIn) * wt / 2), V3(bw * 2 + wt * 2, h, wt));
        box(P.get('glass'), V3(bw + wt / 2, cy, zc), V3(wt, h, zl + 0.02));   // şeffaf akrilik: içi görünsün
        box(P.get('glass'), V3(-bw - wt / 2, cy, zc), V3(wt, h, zl + 0.02));
      };
      // ön uç (z = Lz..Lz+g): 0→1, 2→3 ... düşüşleri
      let fTop = -Infinity, fBot = Infinity, bTop = -Infinity, bBot = Infinity;
      for (let k = 0; k < n - 1; k++) {
        if (k % 2 === 0) { fTop = Math.max(fTop, bots[k] + 0.2); fBot = Math.min(fBot, tops[k + 1] - bh - 0.02); }
        else { bTop = Math.max(bTop, bots[k] + 0.2); bBot = Math.min(bBot, tops[k + 1] - bh - 0.02); }
      }
      if (fTop > -Infinity) endBox(Lz + g, Lz - 0.06, fTop, fBot);
      if (bTop > -Infinity) endBox(-g, 0.06, bTop, bBot);
      // orta direk
      const yLow = Math.min(...bots) - 0.1;
      cyl(P.get('dowel', false), V3(bw + 0.09, yLow - 0.2, Lz / 2), V3(bw + 0.09, 0.1, Lz / 2), 0.03);
      cyl(P.get('dowel', false), V3(-bw - 0.09, yLow - 0.2, Lz / 2), V3(-bw - 0.09, 0.1, Lz / 2), 0.03);
      return { parts: P.out(), exit, route, posts: [], wide: 0.45 };
    }
  },
  h: {
    name: 'Huni', mat: 'plastic',
    params: [{ k: 'd', name: 'Dönüş', o: [['Sola', 1], ['Sağa', -1]] }],
    def: { d: 0 },
    build(o) {
      const P = new Parts(), d = o.d, Rc = 0.58, cz = 0.5, Rf = 0.86, rh = 0.1, a = 0.045;
      // giriş oluğu: huninin içine teğet iner
      const fc = t => V3(0, -0.3 * t, cz * t);
      sweep(P.get('plastic2'), fc, grooveProf(GW, WH, 0.04, GW + 0.05), {});
      const yC = -0.38;  // r = Rc'de huni yüzeyi
      const h = r => r <= Rc ? yC - a * (1 / r - 1 / Rc) : yC + (a / (Rc * Rc)) * (r - Rc) + 2.75 * (r - Rc) * (r - Rc);
      const pts = [];
      for (let k = 0; k <= 26; k++) { const r = rh + (Rc - rh) * Math.pow(k / 26, 1.7); pts.push(new THREE.Vector2(r, h(r))); }
      for (let k = 1; k <= 16; k++) { const r = Rc + (Rf - Rc) * k / 16; pts.push(new THREE.Vector2(r, h(r))); }
      pts.push(new THREE.Vector2(Rf + 0.05, h(Rf) + 0.01));
      const C = V3(d * Rc, 0, cz);
      const lathe = new THREE.LatheGeometry(pts, 64);
      P.get('plastic').add(lathe, new THREE.Matrix4().makeTranslation(C.x, C.y, C.z)); lathe.dispose();
      const tor = new THREE.TorusGeometry(Rf + 0.05, 0.025, 8, 64); tor.rotateX(Math.PI / 2);
      P.get('plastic').add(tor, new THREE.Matrix4().makeTranslation(C.x, h(Rf) + 0.02, C.z)); tor.dispose();
      const yHole = h(rh);
      cyl(P.get('plastic'), V3(C.x, yHole - 0.12, C.z), V3(C.x, yHole, C.z), rh, 20, true);
      // çıkış oluğu: delikten düşen bilyeyi yakalar
      const y0 = yHole - 0.3, z0 = C.z - 0.3, len = 1.2;
      const fo = t => V3(C.x, y0 - 0.13 * len * t, z0 + len * t);
      sweep(P.get('plastic2'), fo, grooveProf(GW, WH, 0.08), { capStart: true });
      // ayak
      cyl(P.get('dowel', false), V3(C.x - d * 0.45, y0 - 0.1, C.z + 0.4), V3(C.x - d * 0.45, h(0.62), C.z + 0.4), 0.03);
      const route = [...routeOf(fc)];
      route.push(V3(C.x, yC - 0.1, C.z), V3(C.x, yHole, C.z));
      route.push(...routeOf(fo));
      return { parts: P.out(), exit: exitOf(fo), route, posts: [V3(C.x, y0 - 0.2, C.z + 0.7)], disk: { c: C, r: Rf } };
    }
  },
  s: {
    name: 'Sarmal', mat: 'plastic3',
    params: [{ k: 'd', name: 'Yön', o: [['Sola', 1], ['Sağa', -1]] }, { k: 'n', name: 'Tur', o: [['1', 1], ['1,5', 1.5], ['2', 2]] }],
    def: { d: 0, n: 1 },
    build(o) {
      const P = new Parts(), d = o.d, n = o.n, Rh = 0.5, pitch = 0.62;
      const f = t => { const ph = TAU * n * t; return V3(d * (Rh - Rh * Math.cos(ph)), -pitch * n * t, Rh * Math.sin(ph)); };
      const hs = t => WH;
      sweep(P.get('plastic3'), f, t => d > 0 ? grooveProf(GW, hs(t), 0.08, null, 5, WH) : grooveProf(GW, WH, 0.08, null, 5, hs(t)), { bank: t => d * 0.3 * Math.min(1, 5 * t, 5 * (1 - t)), step: 0.03 });
      cyl(P.get('dowel', false), V3(d * Rh, -pitch * n - 0.3, 0), V3(d * Rh, 0.25, 0), 0.05);
      return { parts: P.out(), exit: exitOf(f), route: routeOf(f, 0.06), posts: [], disk: { c: V3(d * Rh, 0, 0), r: Rh + 0.26 } };
    }
  },
  t: {
    name: 'Cam boru', mat: 'glass',
    params: [{ k: 'h', name: 'Düşüş', o: [['Kısa', 0.5], ['Orta', 1.0], ['Uzun', 1.6]] }],
    def: { h: 1 },
    build(o) {
      const P = new Parts(), H = o.h, rb = 0.3, l0 = 0.12;
      const segs = [
        lineF(V3(0, 0, 0), V3(0, -0.03, l0)),
        { len: rb * Math.PI / 2, f: s => { const p = s * Math.PI / 2; return V3(0, -0.03 - rb + rb * Math.cos(p), l0 + rb * Math.sin(p)); } },
        lineF(V3(0, -0.03 - rb, l0 + rb), V3(0, -rb - H, l0 + rb)),
        { len: rb * Math.PI / 2, f: s => { const p = s * Math.PI / 2; return V3(0, -rb - H - rb * Math.sin(p), l0 + 2 * rb - rb * Math.cos(p)); } },
        lineF(V3(0, -2 * rb - H, l0 + 2 * rb), V3(0, -2 * rb - H - 0.02, l0 + 2 * rb + 0.22)),
      ];
      const f = chain(segs);
      sweep(P.get('glass'), f, tubeProf(0.18), { step: 0.03 });
      // ahşap bilezikler
      const fr = frames(f);
      [0.02, 0.5, 0.98].forEach(t => {
        const F = fr[Math.round(t * (fr.length - 1))];
        const g = new THREE.TorusGeometry(0.19, 0.025, 8, 24);
        const m = new THREE.Matrix4().makeBasis(F.s, F.N, F.T).setPosition(at(F, 0, 0.18));
        P.get('dowel', false).add(g, m); g.dispose();
      });
      return { parts: P.out(), exit: exitOf(f), route: routeOf(f, 0.06), posts: [V3(0, -2 * rb - H - 0.15, l0 + 2 * rb + 0.1)] };
    }
  },
  x: {
    name: 'Metalofon', mat: 'metal',
    params: [{ k: 'g', name: 'Gam', o: [['Neşeli', 0], ['Gizemli', 1], ['Yükselen', 2]] }],
    def: { g: 0 },
    build(o) {
      const P = new Parts(), nb = 8, pitch = 0.19, step = 0.05, bw = GW + 0.08;
      const bars = [];
      for (let k = 0; k < nb; k++) {
        const z = 0.12 + k * pitch, y = -0.025 - k * step;
        const g = new GB(); box(g, V3(0, y - 0.015, z), V3(bw * 2 - 0.02 - k * 0.012, 0.03, 0.15), 0.12);
        bars.push(P.extra({ mat: 'bar' + k, collide: true, note: k, geo: g.build(), aabb: { y, z } }));
        // altındaki ayak çubukları
        cyl(P.get('dowel', false), V3(-bw + 0.06, y - 0.03, z), V3(bw - 0.06, y - 0.03, z), 0.012, 6);
      }
      const zEnd = 0.12 + (nb - 1) * pitch + 0.13, yEnd = -0.025 - (nb - 1) * step - 0.06;
      // yan tahtalar (eğimli)
      const len = Math.hypot(zEnd, yEnd), ang = Math.atan2(-yEnd, zEnd);
      [1, -1].forEach(sg => box(P.get('wood'), V3(sg * (bw + 0.02), yEnd / 2 + 0.1, zEnd / 2), V3(0.04, 0.5, len + 0.04), ang));
      const f = t => V3(0, yEnd - 0.06 * t, zEnd - 0.08 + 0.58 * t);
      sweep(P.get('wood'), f, t => grooveProf(GW + (bw - 0.01 - GW) * (1 - smooth(Math.min(1, t * 1.6))), WH + 0.14 * (1 - t)), {});
      const route = [V3(0, 0, 0)]; for (let k = 0; k < nb; k++) route.push(V3(0, -0.025 - k * step, 0.12 + k * pitch)); route.push(...routeOf(f));
      return { parts: P.out(), exit: exitOf(f), route, posts: [V3(0, yEnd - 0.2, zEnd / 2)], scale: o.g };
    }
  },
  c: {
    name: 'Çivi tahtası', mat: 'ply',
    params: [{ k: 'n', name: 'Boy', o: [['Kısa', 1.1], ['Uzun', 1.7]] }],
    def: { n: 0 },
    build(o) {
      const P = new Parts(), Lb = o.n, sl = 0.5, W = 0.55;
      const f = t => V3(0, -0.015 - sl * Lb * t, Lb * t);
      sweep(P.get('ply'), f, grooveProf(W, 0.18, 0.05), {});
      // arka kenar duvarları (girişin iki yanı)
      [1, -1].forEach(sg => box(P.get('ply'), V3(sg * (W + GW + 0.07) / 2 * 1.0 + sg * 0.0, 0.07, -0.01), V3(W - GW - 0.07 + 0.07, 0.2, 0.03)));
      // çiviler (tahtaya dik)
      const nrm = V3(0, 1, sl).normalize(), rows = Math.floor((Lb - 0.3) / 0.16);
      for (let r = 0; r < rows; r++) {
        const z = 0.28 + r * 0.16, off = r % 2 ? 0.095 : 0;
        for (let x = -0.475 + off; x <= 0.48; x += 0.19) {
          if (Math.abs(x) > W - 0.08) continue;
          const base = f(z / Lb); base.x = x;
          cyl(P.get('peg'), base.clone().addScaledVector(nrm, -0.01), base.clone().addScaledVector(nrm, 0.11), 0.026, 10);
        }
      }
      // toplayıcı huni
      const y1 = f(1).y, fc = t => V3(0, y1 - 0.18 * 0.55 * t, Lb + 0.55 * t);
      const gwF = t => W + (GW - W) * smooth(Math.min(1, t * 1.25));
      sweep(P.get('ply'), fc, t => grooveProf(gwF(t), 0.18 - 0.02 * t, 0.05), {});
      const fo = t => V3(0, fc(1).y - 0.03 * t, Lb + 0.55 + 0.2 * t);
      sweep(P.get('ply'), fo, grooveProf(), {});
      const r1 = routeOf(f), r2 = routeOf(fc), r3 = routeOf(fo);
      return { parts: P.out(), exit: exitOf(fo), route: [...r1, ...r2, ...r3], routeW: [...r1.map(() => 0.62), ...r2.map((p, k) => 0.62 - 0.36 * k / (r2.length - 1)), ...r3.map(() => 0.26)], posts: [V3(-0.4, y1 / 2 - 0.15, Lb / 2), V3(0.4, y1 / 2 - 0.15, Lb / 2)] };
    }
  },
};
export const ORDER = ['d', 'v', 'w', 'm', 'z', 'h', 's', 't', 'x', 'c'];

/* ---------- parametre çözümü + kodlama ---------- */
export function vals(pc) {
  const def = PIECES[pc.t], o = {};
  (def.params || []).forEach(p => { const i = pc.p?.[p.k] ?? def.def[p.k]; o[p.k] = p.o[Math.min(i, p.o.length - 1)][1]; });
  return o;
}
export function encode(track) {
  return track.filter(pc => !PIECES[pc.t].fixed).map(pc => pc.t + (PIECES[pc.t].params || []).map(p => pc.p?.[p.k] ?? PIECES[pc.t].def[p.k]).join('')).join('-');
}
export function decode(str) {
  const out = [{ t: 'S' }];
  (str || '').split('-').forEach(c => {
    const t = c[0], def = PIECES[t]; if (!def || def.fixed) return;
    const p = {}; (def.params || []).forEach((q, i) => { const v = parseInt(c[1 + i], 10); p[q.k] = isNaN(v) ? def.def[q.k] : Math.min(v, q.o.length - 1); });
    out.push({ t, p });
  });
  out.push({ t: 'F' });
  return out;
}

/* ---------- yerleşim ---------- */
const cache = new Map();
export function buildPiece(pc) {
  const key = pc.t + JSON.stringify(vals(pc));
  if (!cache.has(key)) cache.set(key, PIECES[pc.t].build(vals(pc)));
  return cache.get(key);
}
// Zinciri dünyaya yerleştir: her parçanın matrisi, rotası, çakışmaları
export function layout(track) {
  let pos = V3(), yaw = 0; const out = [];
  track.forEach((pc, i) => {
    const b = buildPiece(pc);
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(pos);
    const route = b.route.map(p => p.clone().applyMatrix4(m));
    const posts = b.posts.map(p => p.clone().applyMatrix4(m));
    out.push({ i, pc, b, m, yaw, pos: pos.clone(), route, posts, disk: b.disk ? { c: b.disk.c.clone().applyMatrix4(m), r: b.disk.r } : null });
    pos = b.exit.p.clone().applyMatrix4(m); yaw = yaw + b.exit.yaw;
  });
  // çakışma: komşu olmayan iki parçanın rotası yatayda yakın ve dikeyde yakınsa
  const bad = new Set();
  const rad = (L, k) => (L.b.routeW ? L.b.routeW[k] : L.b.wide) || 0.26;
  for (let a = 0; a < out.length; a++) for (let c = a + 2; c < out.length; c++) {
    const A = out[a], C = out[c]; let hit = false;
    const near = (p, q, ra, rc) => Math.hypot(p.x - q.x, p.z - q.z) < ra + rc && Math.abs(p.y - q.y) < 0.36;
    const ptsA = A.route, ptsC = C.route;
    for (let i = 0; i < ptsA.length && !hit; i += 1) for (let j = 0; j < ptsC.length; j += 1) if (near(ptsA[i], ptsC[j], rad(A, i), rad(C, j))) { hit = true; break; }
    if (!hit && A.disk) for (const q of ptsC) if (Math.hypot(q.x - A.disk.c.x, q.z - A.disk.c.z) < A.disk.r + 0.14 && q.y > A.disk.c.y - 0.75 && q.y < A.disk.c.y + 0.3) { hit = true; break; }
    if (!hit && C.disk) for (const q of ptsA) if (Math.hypot(q.x - C.disk.c.x, q.z - C.disk.c.z) < C.disk.r + 0.14 && q.y > C.disk.c.y - 0.75 && q.y < C.disk.c.y + 0.3) { hit = true; break; }
    if (hit) { bad.add(a); bad.add(c); }
  }
  // ilerleme ölçüsü için tek bir rota
  const prog = []; let acc = 0, last = null;
  out.forEach(L => L.route.forEach(p => { if (last) acc += last.distanceTo(p); last = p; prog.push({ p, s: acc, i: L.i }); }));
  return { list: out, bad, prog, total: acc };
}
