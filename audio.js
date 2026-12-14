// Tıkır Tıkır · sesler (hepsi WebAudio ile anında üretilir, dosya yok)
let ctx = null, master, comp, recDest, noiseBuf, roll = null;
const lastT = { glass: 0, wood: 0 }; let budget = 0, budgetT = 0;
export const snd = {
  on: true,
  get now() { return ctx ? ctx.currentTime : 0; },
  get rec() { return recDest; },
  init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
    recDest = ctx.createMediaStreamDestination(); comp.connect(recDest);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + 0.04 * w) / 1.04; d[i] = b * 3.2 + w * 0.12; }
    // yuvarlanma uğultusu: sürekli çalan filtreli gürültü, seviyesi bilye hızına göre
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.9;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(master); src.start();
    roll = { g, bp };
  },
  // yuvarlanma: lv 0..1, br 0..1 (parlaklık: cam/plastik daha tiz)
  roll(lv, br = 0) {
    if (!ctx || !roll) return; const t = ctx.currentTime;
    roll.g.gain.setTargetAtTime(this.on ? Math.min(0.5, lv * 0.5) : 0, t, 0.06);
    roll.bp.frequency.setTargetAtTime(420 + lv * 500 + br * 900, t, 0.1);
  },
  // bilye bilyeye çarptı: cam "tık"
  glass(v) {
    if (!this.ok('glass', 0.012)) return; const t = ctx.currentTime, vol = Math.min(1, v) * 0.32;
    const f = 2600 + Math.random() * 1800;
    [1, 2.41, 3.9].forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(vol / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + 0.04 / (i + 1));
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.12);
    });
  },
  // bilye tahtaya/plastiğe çarptı: tok "tak"
  wood(v, br = 0) {
    if (!this.ok('wood', 0.01)) return; const t = ctx.currentTime, vol = Math.min(1, v) * 0.45;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = (br ? 2400 : 1100) + Math.random() * 500; bp.Q.value = 3.5;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    s.connect(bp); bp.connect(g); g.connect(master); s.start(t, Math.random() * 1.5, 0.09);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = (br ? 900 : 360) + Math.random() * 80;
    og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.08);
  },
  // metalofon çubuğu
  bell(freq, v = 1) {
    if (!ctx || !this.on) return; const t = ctx.currentTime, vol = Math.min(1, 0.35 + v * 0.5) * 0.3;
    [[1, 1, 1.6], [2.76, 0.32, 0.5], [5.4, 0.16, 0.25], [8.93, 0.06, 0.12]].forEach(([m, a, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
    });
  },
  // geri sayım bip'i
  beep(hi) {
    if (!ctx || !this.on) return; const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = hi ? 1046 : 523;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (hi ? 0.5 : 0.18));
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.6);
  },
  // kapı açıldı: tahta "klak"
  gate() { this.wood(1); setTimeout(() => this.wood(0.7), 60); },
  // bitiş çizgisi: küçük zil
  finish(rank) {
    if (!ctx || !this.on) return;
    const base = rank === 0 ? [784, 988, 1175, 1568] : [1175];
    base.forEach((f, i) => setTimeout(() => this.bell(f, 0.6), i * 90));
  },
  ok(k, gap) {
    if (!ctx || !this.on) return false; const t = ctx.currentTime;
    if (t - budgetT > 0.1) { budgetT = t; budget = 0; }
    if (budget > 7 || t - lastT[k] < gap) return false;
    budget++; lastT[k] = t; return true;
  },
};
export const SCALES = [
  [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51],          // neşeli: majör pentatonik
  [440, 523.25, 587.33, 622.25, 659.25, 783.99, 880, 1046.5],                 // gizemli: blues
  [1318.51, 1174.66, 1046.5, 987.77, 880, 783.99, 698.46, 659.25].reverse(), // yükselen: majör gam
];
