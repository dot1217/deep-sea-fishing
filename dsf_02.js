'use strict';
const Sound = {
  ac: null, master: null, oceanGain: null, oceanFilter: null, rainGain: null,
  noiseBuf: null, muted: !!state.muted, fever: '', feverStep: 0, nextBeat: 0,
  rainNode: null, oceanSrc: null, lastReel: 0, lastWarn: 0, lastHit: 0, nextThunder: 0,
  _timer: null, _oceanPhase: 0,

  unlock() {
    try {
      if (!this.ac) this.init();
      if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(() => {});
    } catch (e) {}
  },
  init() {
    if (this.ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(this.ac.destination);
      const sr = this.ac.sampleRate, len = Math.floor(sr * 2.2);
      const buf = this.ac.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      /* 바다 앰비언스 */
      this.oceanSrc = this.ac.createBufferSource();
      this.oceanSrc.buffer = buf; this.oceanSrc.loop = true;
      this.oceanFilter = this.ac.createBiquadFilter();
      this.oceanFilter.type = 'lowpass'; this.oceanFilter.frequency.value = 430; this.oceanFilter.Q.value = 0.7;
      this.oceanGain = this.ac.createGain(); this.oceanGain.gain.value = 0.055;
      this.oceanSrc.connect(this.oceanFilter); this.oceanFilter.connect(this.oceanGain); this.oceanGain.connect(this.master);
      this.oceanSrc.start();
      /* 비(폭풍 피버용) */
      const rain = this.ac.createBufferSource(); rain.buffer = buf; rain.loop = true;
      const hp = this.ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
      this.rainGain = this.ac.createGain(); this.rainGain.gain.value = 0;
      rain.connect(hp); hp.connect(this.rainGain); this.rainGain.connect(this.master); rain.start(); this.rainNode = rain;
      this._timer = setInterval(() => this._feverTick(), 70);
    } catch (e) { this.ac = null; }
  },
  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ac) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ac.currentTime, 0.04);
  },
  setFever(mode) {
    mode = mode || '';
    if (this.fever === mode) return;
    this.fever = mode; this.feverStep = 0;
    if (this.ac) this.nextBeat = this.ac.currentTime + 0.05;
    if (this.rainGain && this.ac) this.rainGain.gain.setTargetAtTime(mode === 'storm' && !this.muted ? 0.035 : 0, this.ac.currentTime, 0.35);
  },
  _tone(freq, dur, type, vol, when, slideTo, attack) {
    if (!this.ac || this.muted) return;
    const ac = this.ac, t0 = (when == null ? 0 : when) + ac.currentTime;
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    const a = attack == null ? 0.006 : attack, peak = Math.max(0.0001, vol == null ? 0.08 : vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(dur, a + 0.02));
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.06);
  },
  _noise(dur, vol, filterFreq, type, when, q, slideTo) {
    if (!this.ac || this.muted || !this.noiseBuf) return;
    const ac = this.ac, t0 = (when == null ? 0 : when) + ac.currentTime;
    const src = ac.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(filterFreq || 800, t0); f.Q.value = q || 0.8;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol == null ? 0.1 : vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  },
  ui() { this.unlock(); this._tone(620, 0.055, 'triangle', 0.035, 0, 840); },
  whoosh() {
    this.unlock();
    this._noise(0.28, 0.10, 500, 'bandpass', 0, 1.1, 2400);
    this._tone(420, 0.22, 'sine', 0.04, 0.02, 1050);
  },
  splash() {
    this.unlock();
    this._noise(0.42, 0.16, 1400, 'lowpass', 0, 0.7, 420);
    this._tone(190, 0.24, 'sine', 0.10, 0, 75);
    this._noise(0.2, 0.05, 3200, 'highpass', 0.04);
  },
  nibble() { this._tone(1150, 0.045, 'triangle', 0.055, 0, 1360); this._noise(0.05, 0.045, 2400, 'bandpass', 0, 1.5); },
  bite() {
    this.unlock();
    this._tone(880, 0.08, 'square', 0.065, 0, 1175);
    this._tone(1175, 0.09, 'square', 0.06, 0.09, 1568);
    this._tone(1568, 0.14, 'triangle', 0.085, 0.18);
    this._noise(0.09, 0.10, 1800, 'bandpass', 0, 1.2);
  },
  perfect() {
    this._tone(1046.5, 0.12, 'triangle', 0.085, 0, 1318.5);
    this._tone(1318.5, 0.12, 'triangle', 0.08, 0.08);
    this._tone(1568, 0.22, 'triangle', 0.095, 0.16);
    this._tone(2093, 0.3, 'sine', 0.055, 0.24);
  },
  fail() {
    this._tone(330, 0.2, 'sawtooth', 0.045, 0, 170);
    this._tone(180, 0.3, 'sine', 0.07, 0.1, 95);
  },
  reelClick() {
    const now = performance.now();
    if (now - this.lastReel < 72) return;
    this.lastReel = now;
    this._noise(0.022, 0.045, 2500, 'bandpass', 0, 2.2);
    this._tone(340, 0.02, 'square', 0.018, 0, 420);
  },
  tensionWarn() {
    const now = performance.now();
    if (now - this.lastWarn < 380) return;
    this.lastWarn = now;
    this._tone(1180, 0.065, 'square', 0.035, 0, 1320);
  },
  snap() {
    this.unlock();
    this._noise(0.22, 0.2, 3200, 'highpass', 0, 0.8);
    this._tone(460, 0.38, 'sawtooth', 0.08, 0.01, 70);
    this._noise(0.3, 0.08, 240, 'lowpass', 0.08);
  },
  catchFanfare(rarity) {
    this.unlock();
    const tier = rarityMeta(rarity).fan || 1;
    const scales = {
      1: [523.25, 659.25, 783.99],
      2: [523.25, 659.25, 783.99, 1046.5],
      3: [523.25, 659.25, 783.99, 987.77, 1174.66],
      4: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568],
      5: [440, 523.25, 659.25, 783.99, 987.77, 1174.66, 1568],
      6: [523.25, 659.25, 830.61, 1046.5, 1318.5, 1661.2, 2093, 2637],
      7: [329.63, 415.3, 493.88, 659.25, 830.61, 987.77, 1318.5, 1661.2, 1975.5, 2637]
    };
    const notes = scales[tier] || scales[1];
    notes.forEach((f, i) => {
      const delay = i * (tier >= 4 ? 0.075 : 0.1);
      this._tone(f, tier >= 5 ? 0.42 : 0.28, tier >= 5 ? 'triangle' : 'sine', 0.075 + Math.min(0.04, tier * 0.005), delay);
      if (tier >= 3) this._tone(f * 2, 0.2, 'sine', 0.032, delay + 0.02);
    });
    if (tier >= 5) {
      this._tone(130.81, 1.2, 'sine', 0.12, 0, null, 0.02);
      this._noise(0.6, 0.05, 6000, 'highpass', 0, 0.5);
    }
    if (tier >= 6) {
      for (let i = 0; i < 6; i++) this._tone(1568 + i * 210, 0.35, 'sine', 0.035, 0.25 + i * 0.06);
      this._noise(0.8, 0.05, 7500, 'bandpass', 0.1, 0.5);
    }
    if (tier >= 7) {
      this._tone(65.4, 1.5, 'sawtooth', 0.09, 0, 49, 0.03);
      this._noise(0.9, 0.09, 180, 'lowpass', 0.05);
    }
  },
  spawnAlert(rarity) {
    this.unlock();
    const meta = rarityMeta(rarity);
    this.whoosh();
    this.catchFanfare(rarity);
    if (isDivinePlus(rarity) || rarity === 'boss') {
      this._tone(98, 1.2, 'sawtooth', 0.07, 0, 75, 0.02);
      this._noise(0.9, 0.06, 5200, 'bandpass', 0.05, 0.6);
    }
  },
  bossAlarm() {
    this.unlock();
    for (let i = 0; i < 4; i++) {
      this._tone(i % 2 ? 92.5 : 123.5, 0.3, 'sawtooth', 0.085, i * 0.3, i % 2 ? 78 : 104, 0.02);
      this._tone((i % 2 ? 92.5 : 123.5) * 2, 0.24, 'square', 0.025, i * 0.3);
    }
    this._noise(1.0, 0.08, 190, 'lowpass', 0, 0.8);
  },
  bossHit() {
    const now = performance.now();
    if (now - this.lastHit < 70) return;
    this.lastHit = now;
    this._tone(120, 0.12, 'sine', 0.08, 0, 55);
    this._noise(0.08, 0.07, 520, 'lowpass', 0, 0.8);
  },
  thunder() {
    this.unlock();
    this._noise(1.1, 0.2, 320, 'lowpass', 0, 0.6, 55);
    this._tone(52, 1.0, 'sine', 0.12, 0.02, 34, 0.02);
  },
  coin() { this._tone(1318.5, 0.08, 'triangle', 0.05); this._tone(1760, 0.14, 'triangle', 0.045, 0.06); },
  gift() { for (let i = 0; i < 7; i++) this._tone(880 + i * 170, 0.12, 'triangle', 0.05, i * 0.055); this.coin(); },
  adminHit() {
    this.unlock();
    this._tone(240, 0.18, 'sawtooth', 0.05, 0, 720);
    this._tone(720, 0.18, 'triangle', 0.06, 0.15, 1080);
  },
  noticeSiren() {
    this.unlock();
    for (let i = 0; i < 3; i++) {
      this._tone(i % 2 ? 780 : 988, 0.24, 'square', 0.045, i * 0.24, i % 2 ? 660 : 880);
    }
    this._noise(0.5, 0.06, 2000, 'bandpass', 0.05, 0.9);
  },
  emojiPop() { this._tone(520, 0.09, 'sine', 0.055, 0, 1050); this._tone(1040, 0.1, 'triangle', 0.04, 0.05); },
  deny() { this._tone(220, 0.12, 'square', 0.04, 0, 170); },
  perfectHookBanner() { this._tone(1568, 0.16, 'sine', 0.08); this._tone(2093, 0.24, 'sine', 0.06, 0.09); },

  _feverTick() {
    if (!this.ac || !this.fever) return;
    const ac = this.ac, now = ac.currentTime;
    this._oceanPhase += 0.07;
    if (this.oceanGain) {
      const base = this.fever === 'storm' ? 0.10 : this.fever === 'neon' ? 0.04 : this.fever === 'gold' ? 0.05 : 0.058;
      const swell = Math.sin(this._oceanPhase * 0.42) * (this.fever === 'storm' ? 0.035 : 0.018);
      this.oceanGain.gain.setTargetAtTime(base + swell, now, 0.25);
    }
    if (this.muted) return;
    if (this.nextBeat < now - 0.5) this.nextBeat = now + 0.06;
    while (this.nextBeat < now + 0.28) {
      this._scheduleFeverStep(this.nextBeat);
      const dur = this.fever === 'neon' ? 0.165 : this.fever === 'gold' ? 0.215 : 0.36;
      this.nextBeat += dur;
    }
    if (this.fever === 'storm') {
      if (!this.nextThunder) this.nextThunder = now + 2;
      if (now > this.nextThunder) { this.thunder(); this.nextThunder = now + rnd(4.5, 8.5); }
    }
  },
  _scheduleFeverStep(t) {
    const s = this.feverStep++;
    if (this.fever === 'neon') {
      const arp = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 880, 659.25, 523.25, 659.25, 783.99, 1174.66, 987.77, 783.99, 659.25, 587.33];
      const bass = [130.81, 130.81, 155.56, 116.54];
      this._toneAt(arp[s % arp.length], 0.14, 'triangle', 0.034, t);
      if (s % 4 === 0) this._toneAt(bass[(s / 4) % bass.length], 0.32, 'sawtooth', 0.03, t, 0.5);
      if (s % 4 === 2) this._noiseAt(0.035, 0.025, 6500, 'highpass', t);
      if (s % 8 === 4) this._noiseAt(0.1, 0.035, 1500, 'bandpass', t, 1.1);
    } else if (this.fever === 'gold') {
      const bells = [523.25, 659.25, 783.99, 987.77, 1046.5, 987.77, 783.99, 659.25];
      this._toneAt(bells[s % bells.length], 0.5, 'sine', 0.045, t);
      this._toneAt(bells[(s * 2) % bells.length] * 2, 0.25, 'sine', 0.018, t + 0.01);
      if (s % 8 === 0) this._toneAt(130.81, 1.5, 'sine', 0.045, t, 0.1);
      if (s % 8 === 4) this._toneAt(196, 1.2, 'sine', 0.035, t, 0.1);
    } else if (this.fever === 'storm') {
      const drone = [55, 55, 65.41, 49];
      this._toneAt(drone[s % drone.length], 0.7, 'sawtooth', 0.045, t, 0.15);
      if (s % 2 === 0) this._toneAt(drone[s % drone.length] * 2, 0.5, 'sine', 0.022, t);
    }
  },
  _toneAt(freq, dur, type, vol, when, filter) {
    if (!this.ac || this.muted) return;
    try {
      const osc = this.ac.createOscillator(), g = this.ac.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, when);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      if (filter) {
        const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, when);
        f.frequency.linearRampToValueAtTime(filter * 300, when + dur * 0.5);
        osc.connect(f); f.connect(g);
      } else osc.connect(g);
      g.connect(this.master); osc.start(when); osc.stop(when + dur + 0.05);
    } catch (e) {}
  },
  _noiseAt(dur, vol, freq, type, when, q) {
    if (!this.ac || this.muted || !this.noiseBuf) return;
    try {
      const src = this.ac.createBufferSource(); src.buffer = this.noiseBuf;
      const f = this.ac.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = freq || 2000; f.Q.value = q || 0.7;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(f); f.connect(g); g.connect(this.master); src.start(when); src.stop(when + dur + 0.02);
    } catch (e) {}
  }
};
function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }

/* ============================================================
   캔버스 — 심해 배경 · 물고기 아트 · 배/줄 · 출현어/보스 연출
   ============================================================ */
const VIEW = { W: 0, H: 0, SURF: 150, BOTTOM: 150, DPR: 1 };
let seaCanvas = null, seaCtx = null;
const BUBBLES = [], AMBIENT = [], PARTICLES = [], FLOATS = [], SHAKE = { amp: 0 };
let SCENE_TIME = 0;
let sceneInited = false;

function depthToY(d) {
  const usable = Math.max(60, VIEW.H - VIEW.SURF - VIEW.BOTTOM);
  return VIEW.SURF + depthFrac(d) * usable;
}
function getLaneX(idx, count) {
  const W = VIEW.W || 390;
  if (count <= 1) return W * 0.5;
  if (count === 2) return W * (idx === 0 ? 0.32 : 0.68);
  if (count === 3) return W * ([0.18, 0.5, 0.82][idx] || 0.5);
  return W * ([0.13, 0.38, 0.62, 0.87][idx] || 0.5);
}

/* ---------- 출현어 유영(수영) 경로 — 스폰 id 시드라 모든 기기가 같은 위치를 봐요 ---------- */
function hashStr32(s) {
  let h = 2166136261 >>> 0; s = String(s || '');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function spawnPath(SP) {
  if (!SP) return null;
  if (SP._path && SP._path.id === SP.id) return SP._path;
  const seed = hashStr32(SP.id || 'spawn');
  const R = (n) => { const x = Math.sin((seed % 9973) * 0.0137 + n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const path = {
    id: SP.id,
    homeFx: 0.24 + R(1) * 0.52,          /* 화면 가로 24%~76% 사이 어딘가 */
    ampFx: 0.085 + R(2) * 0.06,          /* 좌우로 유영하는 폭 */
    wx: 0.52 + R(3) * 0.36, wx2: 1.15 + R(4) * 0.6, px: R(5) * 6.283, px2: R(6) * 6.283,
    wy: 0.65 + R(7) * 0.5, wy2: 1.4 + R(8) * 0.7, py: R(9) * 6.283, py2: R(10) * 6.283,
    ampY: 12 + R(11) * 10, flip: true
  };
  SP._path = path;
  return path;
}
/* 현재 시각의 출현어 실제 픽셀 좌표(렌더링·조준·캐스팅이 모두 이 좌표 하나를 씀) */
function spawnSwimPos(sp, now) {
  if (!sp) return null;
  const p = spawnPath(sp);
  /* 🌐 서버 시각 오프셋(SCHED.offset) 보정 — 기기 시계가 달라도 출현어가 같은 위치에 보이게 */
  const W = VIEW.W || 390, H = VIEW.H || 720, t = (((now || Date.now()) + (typeof SCHED !== 'undefined' && SCHED.offset ? SCHED.offset : 0)) / 1000) * (modeOn('turbo') ? 2 : 1);
  const marginX = Math.max(46, W * 0.105);
  const cx = clamp(p.homeFx * W, marginX, W - marginX);
  const rawX = cx + Math.sin(t * p.wx + p.px) * p.ampFx * W + Math.sin(t * p.wx2 + p.px2) * p.ampFx * W * 0.42;
  const x = clamp(rawX, marginX, W - marginX);
  const vx = Math.cos(t * p.wx + p.px) * p.wx * p.ampFx * W + Math.cos(t * p.wx2 + p.px2) * p.wx2 * p.ampFx * W * 0.42;
  if (Math.abs(vx) > 3) p.flip = vx < 0;
  const vy = Math.cos(t * p.wy + p.py) * p.wy * p.ampY + Math.cos(t * p.wy2 + p.py2) * p.wy2 * p.ampY * 0.38;
  const baseY = depthToY(sp.depth);
  const minY = (VIEW.SURF || 150) + 58, maxY = Math.max(minY + 40, (H - (VIEW.BOTTOM || 140)) - 40);
  const y = clamp(baseY + Math.sin(t * p.wy + p.py) * p.ampY + Math.sin(t * p.wy2 + p.py2) * p.ampY * 0.38, minY, maxY);
  return { x, y, vx, vy, flip: p.flip, wig: Math.sin(t * 3.4 + p.px) * 0.08 };
}
function myLaneFx() {
  const players = (typeof getSeaPlayers === 'function') ? getSeaPlayers() : [];
  return getLaneX(0, Math.max(1, players.length)) / Math.max(1, VIEW.W || 390);
}
function myLureX() {
  if (GAME.lureFx != null && VIEW.W) return GAME.lureFx * VIEW.W;
  return getLaneX(0, 1);
}
/* 찌로 헤엄쳐 다가가는 물고기의 현재 좌표(출현어 캐스팅의 시작 위치에서 이어짐) */
function approachPoint(now) {
  const side = GAME.fishSide || -1;
  const from = GAME.approachFrom || { x: GAME.lureX || myLureX(), y: depthToY(GAME.lureDepth) };
  const e0 = clamp((now - (GAME.approachStart || 0)) / Math.max(1, GAME.approachDur || 400), 0, 1);
  const e = e0 * e0 * (3 - 2 * e0);
  const tx = (GAME.lureX || myLureX()) + side * 26, ty = depthToY(GAME.lureDepth) + 3;
  const cx = from.x + (tx - from.x) * 0.55, cy = from.y + (ty - from.y) * 0.25 + (ty < from.y ? -26 : 26);
  const u = 1 - e;
  const x = u * u * from.x + 2 * u * e * cx + e * e * tx;
  const y = u * u * from.y + 2 * u * e * cy + e * e * ty;
  const dx = 2 * u * (cx - from.x) + 2 * e * (tx - cx);
  const dy = 2 * u * (cy - from.y) + 2 * e * (ty - cy);
  const flip = Math.abs(dx) > 2 ? dx < 0 : side > 0;
  return { x, y, flip, rot: clamp(dy * 0.0011, -0.16, 0.16) * (flip ? -1 : 1), wig: Math.sin((now || 0) / 1000 * 4.4) * 0.085, e: e0 };
}

function resizeSea() {
  if (!seaCanvas) return;
  const r = seaCanvas.getBoundingClientRect();
  const W = Math.max(320, r.width || window.innerWidth), H = Math.max(420, r.height || window.innerHeight);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  VIEW.W = W; VIEW.H = H; VIEW.DPR = dpr;
  if (H < 520) { VIEW.SURF = clamp(H * 0.24, 78, 116); VIEW.BOTTOM = 102; }
  else { VIEW.SURF = clamp(H * 0.19, 116, 170); VIEW.BOTTOM = W < 640 ? 140 : 154; }
  seaCanvas.width = Math.round(W * dpr); seaCanvas.height = Math.round(H * dpr);
  seaCtx = seaCanvas.getContext('2d');
  seaCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function initSceneData() {
  if (sceneInited) return; sceneInited = true;
  for (let i = 0; i < 58; i++) {
    BUBBLES.push({ fx: Math.random(), fz: rnd(0.04, 0.98), sp: rnd(0.012, 0.04), size: rnd(1.4, 5.2), ph: rnd(0, 6.28), tint: Math.random() < 0.3 ? 1 : 0 });
  }
  const types = ['fish', 'fish', 'shark', 'whale', 'jelly', 'oarfish', 'fish', 'squid', 'shark', 'jelly', 'turtle', 'fish'];
  for (let i = 0; i < 12; i++) {
    AMBIENT.push({ type: types[i % types.length], fx: Math.random(), fz: rnd(0.1, 0.9), size: rnd(22, 58), speed: rnd(0.012, 0.034) * (Math.random() < 0.5 ? -1 : 1), ph: rnd(0, 6.28), alpha: rnd(0.09, 0.22) });
  }
}

function startFlash(kind) {
  const el = $('screenFlash'); if (!el) return;
  el.className = 'screen-flash ' + (kind || ''); void el.offsetWidth; el.classList.add('flash');
}
function triggerShake(amount) { SHAKE.amp = Math.max(SHAKE.amp, amount || 5); }
function addFloatText(x, y, text, color, size) {
  FLOATS.push({ x, y, text: String(text), color: color || '#fff', size: size || 18, life: 0, max: 1.25, vy: -34 });
}
function addBurst(x, y, count, colors, opts) {
  opts = opts || {};
  const cols = Array.isArray(colors) ? colors : [colors || '#7deaff'];
  for (let i = 0; i < count; i++) {
    const a = opts.angle != null ? opts.angle + rnd(-opts.spread, opts.spread) : rnd(0, Math.PI * 2);
    const sp = rnd(opts.minSpeed || 40, opts.maxSpeed || 240);
    PARTICLES.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0),
      g: opts.gravity == null ? 120 : opts.gravity, drag: opts.drag == null ? 0.985 : opts.drag,
      life: 0, max: rnd(opts.minLife || 0.55, opts.maxLife || 1.2),
      size: rnd(opts.minSize || 2.2, opts.maxSize || 6.5),
      color: pick(cols), type: opts.type || pick(['circle', 'star', 'droplet']), rot: rnd(0, 6.28), vr: rnd(-6, 6)
    });
  }
  if (PARTICLES.length > 420) PARTICLES.splice(0, PARTICLES.length - 420);
}
function rarityColors(r) {
  const m = rarityMeta(r);
  if (r === 'divine') return ['#ff7ad9', '#ffd166', '#7dffb2', '#6ee7ff', '#b18cff', '#ffffff'];
  if (r === 'cosmic') return ['#7df9ff', '#5b2cff', '#ff7ad9', '#b18cff', '#ffffff'];
  if (r === 'celestial') return ['#fff6cf', '#ffd166', '#9fd8ff', '#ffffff', '#ffe9a8'];
  if (r === 'eternal') return ['#c6a4ff', '#7df9ff', '#3b217f', '#ff7ad9', '#ffffff'];
  if (r === 'omega') return ['#ff2d6f', '#ffd166', '#ff6b85', '#ffffff', '#7a0018'];
  if (r === 'boss') return ['#ff4863', '#ffd166', '#69f5ff', '#ffb347', '#ffffff'];
  return [m.color, m.color2, '#ffffff', '#ffe9a8'];
}
function celebrateCatch(rarity) {
  const m = rarityMeta(rarity);
  const cols = rarityColors(rarity);
  const x = VIEW.W / 2, y = VIEW.H * 0.36;
  const starOnly = ['divine', 'cosmic', 'celestial', 'eternal', 'omega', 'boss'].includes(rarity);
  addBurst(x, y, m.particles, cols, { minSpeed: 70, maxSpeed: 260 + m.shake * 12, up: 70, gravity: 160, minLife: 0.7, maxLife: 1.8, minSize: 2.5, maxSize: 4 + m.shake * 0.22, type: starOnly ? 'star' : pick(['star', 'circle', 'confetti']) });
  addBurst(VIEW.W / 2, depthToY(GAME.pendingDepth || GAME.lureDepth || 20), Math.round(m.particles * 0.7), cols, { minSpeed: 50, maxSpeed: 220, up: 90, gravity: 150, minLife: 0.6, maxLife: 1.5 });
  triggerShake(m.shake);
  addFloatText(VIEW.W / 2, VIEW.H * 0.30, ({ common: '낚았다!', rare: '레어!', epic: '에픽!!', legendary: '전설 포획!!', mythic: '신화 강림!!', divine: '디바인!!', cosmic: '코스믹 강림!!', celestial: '셀레스티얼 강림!!', eternal: '이터널 강림!!', omega: '오메가 강림!!', boss: '보스 격파!!' }[rarity] || '포획!'), m.color, isDivinePlus(rarity) || rarity === 'boss' ? 34 : 26);
  startFlash(isDivinePlus(rarity) ? 'prism' : rarity === 'boss' ? 'red' : rarity === 'mythic' || rarity === 'legendary' ? 'gold' : '');
}

/* ============================================================
   물고기 드로잉 (단위 좌표: 대략 -0.6 ~ 0.6, size = 전체 폭)
   ============================================================ */
function mkGrad(ctx, x0, y0, x1, y1, c1, c2, rainbow) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  if (rainbow) { ['#ff7ad9', '#ffd166', '#7dffb2', '#6ee7ff', '#b18cff', '#ff7ad9'].forEach((c, i) => g.addColorStop(i / 5, c)); }
  else { g.addColorStop(0, c1); g.addColorStop(1, c2); }
  return g;
}
function shade(hex, f) {
  try {
    const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = clamp(Math.round(r * f), 0, 255); g = clamp(Math.round(g * f), 0, 255); b = clamp(Math.round(b * f), 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  } catch (e) { return hex; }
}
function drawEye(ctx, x, y, r, glow) {
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  if (glow) { ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(20,5,5,.85)'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.2, r * 0.62, 0, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = '#07131d'; ctx.beginPath(); ctx.arc(x + r * 0.08, y, r * 0.55, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x - r * 0.28, y - r * 0.3, r * 0.22, 0, 7); ctx.fill();
}