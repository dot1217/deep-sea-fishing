'use strict';
function refreshLiveUI(now) {
  if (!GAME.phase) return;
  document.body.dataset.phase = GAME.phase;
  const f = GAME.fight;
  const isFight = GAME.phase === 'fight' && f;
  const isBossFight = GAME.phase === 'bossFight' || GAME.phase === 'bossDown';
  const enraged = ROOM.boss && bossEnraged(now);
  const tension = isFight ? f.tension : (isBossFight ? GAME.boss.tension : 0);
  const danger = (isFight && (f.dash || f.tension >= 84)) || (isBossFight && GAME.phase === 'bossFight' && (enraged || GAME.boss.tension >= 86 || (GAME.boss.reeling && enraged)));
  document.body.classList.toggle('is-danger', !!danger);
  document.body.classList.toggle('has-boss', !!ROOM.boss);
  document.body.dataset.fever = ABUSE.fever || '';
  document.body.dataset.online = MP.status;
  document.body.dataset.spawn = SPAWN && SPAWN.endsAt > now ? SPAWN.rarity : 'none';
  const ab = $('actionBtn'), iconEl = $('actionIcon'), labelEl = $('actionLabel'), subEl = $('actionSub');
  const stateEl = $('dockState'), titleEl = $('dockTitle'), subLine = $('dockSub'), zoneEl = $('dockZone');
  const castG = $('castGauge'), fightW = $('fightWrap');
  const showCast = GAME.phase === 'charging';
  if (castG) castG.hidden = !showCast;
  if (fightW) fightW.hidden = !(isFight || isBossFight);
  let btnDisabled = false, btnIcon = '🌊', btnLabel = '캐스팅', btnSub = '길게 누르기', btnAria = '캐스팅';
  let dState = 'READY', dTitle = '낚시 준비 완료', dSub = '길게 눌러 수심을 정하고 놓으면 캐스팅!', dZone = '최대 ' + maxDepth() + 'm';
  let curDepth = 0;

  if (GAME.phase === 'idle') {
    const aim = getAimedSpawn();
    if (typeof RAID !== 'undefined' && RAID.active && RAID.phase === 'active' && RAID.def) {
      curDepth = 0;
      dState = 'GLOBAL RAID'; dTitle = RAID.def.emoji + ' ' + RAID.name + ' 레이드!';
      dSub = '바다를 탭하거나 버튼을 눌러 함께 공격! (콤보 ×' + Math.max(1, RAID.combo) + ')';
      dZone = '전섭 공동 HP ' + Math.ceil(RAID.hp / Math.max(1, RAID.maxHp) * 100) + '%';
      btnIcon = '⚔️'; btnLabel = '공격!'; btnSub = '연타 · 꾹 누르기'; btnAria = '전섭 보스 공격';
    } else if (typeof RAID !== 'undefined' && RAID.active && (RAID.phase === 'exploding' || RAID.phase === 'escaping')) {
      dState = 'GLOBAL RAID'; dTitle = RAID.phase === 'exploding' ? '💥 ' + RAID.name + ' 격파!!' : '🌊 ' + RAID.name + ' 도주…';
      dSub = RAID.phase === 'exploding' ? '보상 정산 중…' : '다음 레이드를 기다려요!';
      dZone = '전섭 레이드 종료'; btnIcon = RAID.phase === 'exploding' ? '💥' : '🌊'; btnLabel = RAID.phase === 'exploding' ? '격파!!' : '도주'; btnSub = '레이드 종료'; btnDisabled = true; btnAria = '전섭 레이드 종료 중';
    } else if (aim) {
      curDepth = aim.depth;
      const m = rarityMeta(aim.rarity);
      dState = 'TARGET LOCKED'; dTitle = (aim.chest ? '🎁 ' : '🎯 ') + aim.name + ' 조준 중!';
      dSub = '버튼을 누르면 ' + aim.depth + 'm로 바로 집중 캐스팅!'; dZone = (aim.chest ? '[보물상자] ' : '[' + m.label + '] ') + aim.depth + 'm';
      btnIcon = aim.chest ? '🎁' : '🎯'; btnLabel = '노려 캐스팅'; btnSub = '한 번 누르기'; btnAria = aim.name + ' 노려서 캐스팅';
    }
  } else if (GAME.phase === 'charging') {
    curDepth = currentChargeDepth();
    dState = 'CASTING'; dTitle = Math.round(curDepth) + 'm · ' + zoneName(curDepth) + '까지 충전!';
    dSub = '손을 떼면 그 수심으로 캐스팅!'; dZone = '충전 ' + Math.round(GAME.charge * 100) + '%';
    btnIcon = '🎣'; btnLabel = '놓아서 캐스팅'; btnSub = '누르는 중…'; btnAria = '손을 떼어 캐스팅'; btnDisabled = false;
    const fill = $('castGaugeFill'); if (fill) fill.style.width = (GAME.charge * 100) + '%';
    setText('castGaugeDepth', Math.round(curDepth) + 'm'); setText('castGaugeZone', zoneName(curDepth)); setText('castGaugeMax', '최대 ' + maxDepth() + 'm');
  } else if (GAME.phase === 'sinking') {
    curDepth = GAME.lureDepth;
    dState = 'SINKING'; dTitle = Math.round(GAME.lureDepth) + 'm 내려가는 중…'; dSub = zoneName(GAME.lureDepth) + ' · 미끼를 내리고 있어요';
    dZone = zoneName(GAME.lureDepth); btnIcon = '⬇️'; btnLabel = '내리는 중'; btnSub = '잠시만요'; btnDisabled = true; btnAria = '미끼 내리는 중';
  } else if (GAME.phase === 'waiting') {
    curDepth = GAME.lureDepth;
    dState = 'WAITING'; dTitle = '물고기를 기다리는 중…'; dSub = '찌가 흔들리면 바로 챔질!';
    dZone = Math.round(GAME.lureDepth) + 'm · ' + zoneName(GAME.lureDepth); btnIcon = '🎣'; btnLabel = '기다리는 중'; btnSub = '입질 대기'; btnDisabled = true; btnAria = '입질 기다리는 중';
  } else if (GAME.phase === 'bite') {
    curDepth = GAME.lureDepth;
    dState = 'BITE!!'; dTitle = '⚡ 챔질 타이밍!!'; dSub = '지금 버튼을 눌러 챔질! 늦으면 도망가요!';
    dZone = Math.round(GAME.lureDepth) + 'm · ' + zoneName(GAME.lureDepth); btnIcon = '⚡'; btnLabel = '챔질!'; btnSub = '지금 눌러!'; btnAria = '챔질';
  } else if (isFight) {
    curDepth = GAME.lureDepth;
    const sp = GAME.fish ? GAME.fish.sp : null, m = GAME.fish ? rarityMeta(GAME.fish.rarity) : rarityMeta('common');
    dState = 'FIGHT · ' + (sp ? m.short : ''); dTitle = sp ? '[' + m.short + '] ' + sp.name + '과 승부!' : '물고기와 승부!';
    dZone = Math.round(GAME.lureDepth) + 'm · ' + zoneName(GAME.lureDepth);
    if (f.dash) dSub = '🔴 날뛰는 중! 손을 떼어 텐션을 낮춰요!';
    else if (f.tension > 90) dSub = '⚠️ 텐션 위험! 잠깐 손을 떼세요!';
    else if (f.tension < 30) dSub = '줄이 느슨해요. 누르고 감아 텐션을 올려요!';
    else dSub = '🔥 텐션 유지! ' + (f.combo > 1 ? '콤보 ×' + f.combo + ' · ' : '') + '30~84 황금존!';
    if (f.dash) { btnIcon = '🛑'; btnLabel = '손 떼세요!'; btnSub = '날뛰는 중!'; btnAria = '손 떼기'; }
    else if (f.tension > 90) { btnIcon = '✋'; btnLabel = '손 떼세요!'; btnSub = '텐션 위험!'; btnAria = '손 떼기'; }
    else if (f.reel) { btnIcon = '⚙️'; btnLabel = '감는 중…'; btnSub = '떼면 텐션 완화'; btnAria = '계속 감는 중'; }
    else { btnIcon = '🎣'; btnLabel = '누르고 감기'; btnSub = '텐션 30~84 황금존'; btnAria = '누르고 감기'; }
  } else if (GAME.phase === 'bossIdle') {
    curDepth = BOSS_DEPTH; const b = ROOM.boss || { name: '보스' };
    dState = 'BOSS RAID'; dTitle = '🔱 ' + b.name + ' 출현!!'; dSub = '버튼을 눌러 보스에게 줄을 걸고 함께 잡아요!';
    dZone = '심연 해구 · 1,020m'; btnIcon = '🔱'; btnLabel = '줄 걸기'; btnSub = '함께 잡자!'; btnAria = '보스에게 줄 걸기';
  } else if (isBossFight) {
    curDepth = BOSS_DEPTH; const b = ROOM.boss || { name: '보스', hp: 0, maxHp: 1 };
    dState = 'BOSS RAID'; dTitle = GAME.phase === 'bossDown' ? '💫 휩쓸렸다…' : '🔱 ' + b.name + ' 사투 중!';
    dZone = '심연 해구 · 1,020m';
    if (GAME.phase === 'bossDown') {
      dSub = Math.max(0, Math.ceil((GAME.boss.downUntil - now) / 1000)) + '초 뒤 다시 줄을 잡아요!';
      btnIcon = '💫'; btnLabel = '복귀 중'; btnSub = '잠시만요'; btnDisabled = true; btnAria = '보스에게 휩쓸림';
    } else if (enraged) dSub = '⚠️ 격노! 텐션 폭등 — 잠깐 떼세요!';
    else if (GAME.boss.tension > 88) dSub = '⚠️ 텐션 위험! 잠깐 손을 떼세요!';
    else if (GAME.boss.tension < 30) dSub = '줄이 느슨해요. 누르고 당겨 텐션을 올려요!';
    else dSub = '🔥 텐션 유지! 보스 HP ' + Math.ceil(Math.max(0, b.hp) / Math.max(1, b.maxHp) * 100) + '%';
    if (GAME.phase !== 'bossDown') {
      if (enraged || GAME.boss.tension > 88) { btnIcon = '✋'; btnLabel = '손 떼세요!'; btnSub = '텐션 위험!'; btnAria = '손 떼기'; }
      else if (GAME.boss.reeling) { btnIcon = '⚙️'; btnLabel = '당기는 중…'; btnSub = '떼면 텐션 완화'; btnAria = '보스를 당기는 중'; }
      else { btnIcon = '🔱'; btnLabel = '줄 당기기'; btnSub = '텐션 30~86 황금존'; btnAria = '줄 당기기'; }
    }
  } else if (GAME.phase === 'caught') {
    curDepth = 0; dState = 'CATCH!'; dTitle = '🎉 포획 성공!'; dSub = '아래 버튼으로 판매하거나 보관하세요';
    dZone = '결과 확인 중'; btnIcon = '🎉'; btnLabel = '포획!'; btnSub = '결과 확인'; btnDisabled = true; btnAria = '포획 결과 확인 중';
  }
  setText('dockState', dState); setText('dockTitle', dTitle); setText('dockSub', dSub); setText('dockZone', dZone);
  if (iconEl) iconEl.textContent = btnIcon;
  if (labelEl) labelEl.textContent = btnLabel;
  if (subEl) subEl.textContent = btnSub;
  if (ab) { if (ab.disabled !== btnDisabled) ab.disabled = btnDisabled; ab.setAttribute('aria-label', btnAria); }

  /* 존 칩 */
  const aimZone = (GAME.phase === 'idle' && GAME.aimedSpawnId) ? getAimedSpawn() : null;
  const zoneIdx = curDepth > 0 ? zoneAtDepth(curDepth) : (aimZone ? zoneAtDepth(aimZone.depth) : 0);
  setText('curDepthLabel', Math.round(curDepth) + 'm');
  setText('curZoneLabel', ZONES[zoneIdx].name);

  /* 텐션 / 진행 바 */
  if (isFight || isBossFight) {
    const tVal = clamp(tension, 0, 100);
    const tf = $('tensionFill'); if (tf) tf.style.width = tVal + '%';
    const tm = $('tensionMark'); if (tm) tm.style.left = tVal + '%';
    const tb = $('tensionBar'); if (tb) tb.setAttribute('aria-valuenow', Math.round(tVal));
    let prog;
    if (isFight) prog = clamp(f.progress, 0, 1) * 100;
    else { const b = ROOM.boss || { hp: 0, maxHp: 1 }; prog = clamp(1 - (b.hp / Math.max(1, b.maxHp)), 0, 1) * 100; }
    const pf = $('progressFill'); if (pf) pf.style.width = prog + '%';
    let secondLabel = '거리';
    if (isBossFight) secondLabel = '보스';
    if (GAME.fight) GAME.fight.barLabel = secondLabel;
    if (GAME.phase === 'bossFight' || GAME.phase === 'bossDown') {
      document.querySelectorAll('#fightWrap .bar-label').forEach((el, i) => { if (i === 1 && el.textContent !== '보스') el.textContent = '보스'; });
    } else {
      document.querySelectorAll('#fightWrap .bar-label').forEach((el, i) => { if (i === 1 && el.textContent !== '거리') el.textContent = '거리'; });
    }
  }

  /* 피드 자동 지우기 */
  if (UI.feedClearAt && now > UI.feedClearAt) { UI.feedClearAt = 0; const fl = $('feedLine'); if (fl) fl.innerHTML = ''; }

  updateSpawnTick(now);
  updateBossTick(now);
  if (typeof RAID !== 'undefined' && RAID.active) {
    updateRaidTimer(now);
    if (now - (RAID.lastUiAt || 0) >= 400) { RAID.lastUiAt = now; updateRaidUI(); }
  }
  if (typeof updateBuffStripTick === 'function') updateBuffStripTick(now);
}

/* ============================================================
   🎵 BGM(노래) 플레이어 · 🌐 전섭(글로벌) Supabase 실시간 동기화
   - BGM: 직접 오디오 URL(MP3/OGG/WAV...) 우선, 없으면 YouTube IFrame API
   - 전섭: fishing_global_* 전용 테이블 + Realtime Postgres Changes + 관리자 PIN RPC
   - Supabase가 없거나 테이블 미설치여도 localStorage/같은 브라우저 탭 기준으로 조용히 동작
   ============================================================ */
const SUPABASE_FISHING = {
  url: 'https://kruxvsfevskdtrlxjoir.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtydXh2c2ZldnNrZHRybHhqb2lyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNjkxMDEsImV4cCI6MjExMTc0NTEwMX0.I1FhVsaq5x1XgMPF07yqZiq9BPHXOjd4wfzHV5VfTVE'
};
const BGM_KEY = 'dsf_bgm_v1';
const BGM_PREFS_KEY = 'dsf_bgm_prefs_v1';
const GLOBAL_SEEN_KEY = 'dsf_global_seen_v1';
const GLOBAL_GIFTS_KEY = 'dsf_global_gifts_v1';
const GLOBAL_EVENT_LS = 'dsf_global_local_event_v1';

function supabaseConfig() {
  let cfg = { url: SUPABASE_FISHING.url, key: SUPABASE_FISHING.key };
  try { if (window.DSF_SUPABASE === false) return { url: '', key: '' }; const o = window.DSF_SUPABASE; if (o && o.url && o.key) cfg = { url: String(o.url), key: String(o.key) }; } catch (e) {}
  try { const raw = localStorage.getItem('dsf_supabase_v1'); if (raw) { const o = JSON.parse(raw); if (o && o.url && o.key) cfg = { url: String(o.url), key: String(o.key) }; } } catch (e) {}
  return cfg;
}
function normalizeBgm(cfg) {
  cfg = cfg || {};
  const vRaw = Number(cfg.volume);
  const clean = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
  return {
    on: !!cfg.on,
    title: clean(cfg.title, 60),
    artist: clean(cfg.artist, 40),
    url: String(cfg.url || '').trim().slice(0, 500),
    youtube: String(cfg.youtube || '').trim().slice(0, 300),
    volume: isFinite(vRaw) ? clamp(Math.round(vRaw), 0, 100) : 55,
    loop: cfg.loop !== false,
    updatedAt: Number(cfg.updatedAt) || 0
  };
}
function parseYouTubeId(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    if (/(^|\.)youtu\.be$/i.test(u.hostname)) return (u.pathname.split('/').filter(Boolean)[0] || '').slice(0, 11);
    if (/(^|\.)youtube(-nocookie)?\.com$/i.test(u.hostname)) {
      const v = u.searchParams.get('v'); if (v) return v.slice(0, 11);
      const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/); if (m) return m[1];
    }
  } catch (e) {}
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

/* 🎵 BGM — 사용자 화면에는 '지금 나오는 노래' 배지만 (끄기·음소거·볼륨 조절 없음).
   ON/OFF·기본 볼륨은 관리자 패널(🎵 BGM)에서만 바꿀 수 있고, 플레이어는 최대한 자동으로 재생한다.
   - 로드 즉시 자동재생 시도 → 브라우저가 막으면 게임 화면 어디든 첫 제스처(pointerdown·touchstart·click·keydown)에서 즉시 재생
   - 탭 복귀(visibilitychange/focus/pageshow)나 외부 pause 시에도 관리자 BGM이 켜져 있으면 자동 재개
   - 관리자 패널에서 중지/OFF한 경우에만 멈춘다 */
const BGM = {
  cfg: normalizeBgm({}),
  audio: null, audioSrc: '', yt: null, ytId: '', ytReady: false,
  playing: false, blocked: false, previewing: false,
  _state: 'off', _ytPromise: null, _ytTimer: null, _resumeTimer: null, _ytStarted: false, _gestureAt: 0,

  init() {
    try { const raw = localStorage.getItem(BGM_KEY); if (raw) this.cfg = normalizeBgm(JSON.parse(raw)); } catch (e) {}
    try { localStorage.removeItem(BGM_PREFS_KEY); } catch (e) {} /* 예전 사용자 음소거/볼륨 설정은 더 이상 쓰지 않아요 */
    this._applyToEngine(this.cfg, {});
    this.renderUI();
  },
  effVolume() { return clamp(Math.round(Number(this.cfg.volume) || 0), 0, 100); },
  sourceKind(cfg) {
    cfg = cfg || this.cfg;
    if (cfg.url && /^https?:\/\/\S+$/i.test(cfg.url)) return 'audio';
    if (parseYouTubeId(cfg.youtube)) return 'youtube';
    return 'none';
  },
  /* 전섭/관리자에서 받은 설정을 적용. opts.preview:true 면 저장/전섭 상태는 건드리지 않고 미리듣기만 */
  applyConfig(cfg, opts) {
    opts = opts || {};
    const c = normalizeBgm(cfg);
    if (!opts.preview) { this.cfg = c; try { localStorage.setItem(BGM_KEY, JSON.stringify(c)); } catch (e) {} }
    const target = opts.preview ? c : this.cfg;
    this._applyToEngine(target, opts);
    this.renderUI();
  },
  _applyToEngine(c, opts) {
    opts = opts || {};
    const kind = this.sourceKind(c);
    if (!opts.preview) { this.blocked = false; this._ytStarted = false; this._state = c.on ? 'idle' : 'off'; }
    if (!c.on || kind === 'none') {
      this.stopEngine();
      if (!opts.preview) { this.blocked = false; this.playing = false; this._state = c.on ? 'nosource' : 'off'; }
      return;
    }
    if (kind === 'audio') {
      if (this.yt) this.teardownYT();
      if (!this.audio || this.audioSrc !== c.url) {
        if (this.audio) { try { this.audio.pause(); } catch (e) {} }
        const a = new Audio(); a.preload = 'auto';
        this.audio = a; this.audioSrc = c.url;
        a.addEventListener('playing', () => { if (this.audio === a) { this.playing = true; this.blocked = false; this._state = 'playing'; this.renderUI(); } });
        a.addEventListener('pause', () => {
          if (this.audio !== a) return;
          this.playing = false; this.renderUI();
          /* 외부 요인(OS/브라우저)으로 멈춘 경우: 관리자 BGM이 켜져 있으면 스스로 다시 재생 */
          if (!a.ended && this.cfg.on && !this.previewing && this.sourceKind() === 'audio' && this.audioSrc === this.cfg.url && this._state !== 'error') this.scheduleResume();
        });
        a.addEventListener('ended', () => { if (this.audio === a) { this.playing = false; if (this._state === 'playing') this._state = 'idle'; this.renderUI(); } });
        a.addEventListener('error', () => { if (this.audio === a) { this._state = 'error'; this.playing = false; this.blocked = false; this.renderUI(); } });
        a.src = c.url;
      }
      if (this.audio) this.audio.loop = !!c.loop;
      this.applyAudioVolume();
      this.playAudio();
    } else {
      if (this.audio) { try { this.audio.pause(); } catch (e) {} }
      this.ensureYT(parseYouTubeId(c.youtube), !!c.loop, true);
    }
  },
  playAudio() {
    const a = this.audio; if (!a) return;
    if (!a.paused) { if (!this.playing) { this.playing = true; this.blocked = false; this._state = 'playing'; this.renderUI(); } return; }
    try {
      const p = a.play();
      if (p && p.catch) p.catch((err) => {
        if (this.audio !== a) return;
        const nm = err && err.name;
        if (nm === 'AbortError') return;
        if (nm === 'NotAllowedError' || /not allowed|user gesture|interact/i.test(String((err && err.message) || ''))) { this.blocked = true; this.playing = false; this._state = 'blocked'; }
        else { this._state = 'error'; this.playing = false; this.blocked = false; }
        this.renderUI();
      });
    } catch (e) { this.blocked = true; this.renderUI(); }
  },
  applyAudioVolume() {
    const v = this.effVolume();
    if (this.audio) { try { this.audio.volume = clamp(v / 100, 0, 1); this.audio.muted = false; } catch (e) {} }
    if (this.yt && this.ytReady && this.yt.setVolume) { try { this.yt.setVolume(v); if (this.yt.unMute) this.yt.unMute(); } catch (e) {} }
  },
  stopEngine() {
    clearTimeout(this._resumeTimer); this._resumeTimer = null;
    if (this.audio) { try { this.audio.pause(); } catch (e) {} }
    this.teardownYT();
    this.playing = false; this.blocked = false;
  },
  scheduleResume() {
    if (this._resumeTimer) return;
    this._resumeTimer = setTimeout(() => {
      this._resumeTimer = null;
      if (!this.cfg.on || this.previewing || this.playing) return;
      const kind = this.sourceKind();
      if (kind === 'audio') this.playAudio();
      else if (kind === 'youtube') { if (this.yt) this.ytPlay(); else this.ensureYT(parseYouTubeId(this.cfg.youtube), this.cfg.loop, true); }
    }, 350);
  },
  teardownYT() {
    clearTimeout(this._ytTimer);
    if (this.yt) { try { this.yt.destroy(); } catch (e) {} }
    this.yt = null; this.ytId = ''; this.ytReady = false;
    const host = document.getElementById('bgmYtHost'); if (host) host.innerHTML = '';
  },
  loadYT() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (this._ytPromise) return this._ytPromise;
    this._ytPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { if (typeof prev === 'function') prev(); } catch (e) {} resolve(); };
      const tag = document.createElement('script'); tag.src = 'https://www.youtube.com/iframe_api'; tag.async = true;
      tag.onerror = () => { this._ytPromise = null; reject(new Error('yt api load fail')); };
      document.head.appendChild(tag);
      setTimeout(() => { if (!(window.YT && window.YT.Player)) { this._ytPromise = null; reject(new Error('yt api timeout')); } }, 9000);
    });
    return this._ytPromise;
  },
  ensureYT(id, loop, shouldPlay) {
    if (!id) return;
    const start = () => {
      if (!(window.YT && window.YT.Player)) { this._state = 'error'; this.renderUI(); return; }
      if (this.yt && this.ytId === id) {
        try { this.yt.setLoop && this.yt.setLoop(!!loop); } catch (e) {}
        this.applyAudioVolume();
        if (shouldPlay) this.ytPlay();
        return;
      }
      this.teardownYT();
      this.ytId = id;
      const host = document.getElementById('bgmYtHost'); if (!host) return;
      const div = document.createElement('div'); div.id = 'bgmYtPlayer'; host.appendChild(div);
      this.yt = new window.YT.Player(div, {
        width: 1, height: 1, videoId: id,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, loop: loop ? 1 : 0, playlist: id, modestbranding: 1, rel: 0 },
        events: {
          onReady: (ev) => {
            this.ytReady = true;
            try { ev.target.setLoop && ev.target.setLoop(!!loop); } catch (e) {}
            this.applyAudioVolume();
            if (shouldPlay) this.ytPlay();
            this.renderUI();
          },
          onStateChange: (ev) => {
            const st = ev && ev.data;
            if (st === 1) { this.playing = true; this.blocked = false; this._state = 'playing'; this._ytStarted = true; }
            else if (st === 2) {
              this.playing = false;
              /* 이미 재생된 적이 있고 관리자 BGM이 켜져 있으면 외부 일시정지로 보고 자동 재개 시도 */
              if (this._ytStarted && this.cfg.on && !this.previewing) this.scheduleResume();
            }
            else if (st === 0) {
              this.playing = false;
              if (this.cfg.loop && this.yt && this.yt.seekTo && !this.previewing) { try { this.yt.seekTo(0); this.yt.playVideo(); } catch (e) {} }
            }
            this.renderUI();
          },
          onError: () => { this._state = 'error'; this.playing = false; this.blocked = false; this.renderUI(); }
        }
      });
    };
    if (window.YT && window.YT.Player) { start(); return; }
    this.loadYT().then(start).catch(() => { this._state = 'error'; this.blocked = false; this.renderUI(); });
  },
  ytPlay() {
    try { this.yt.playVideo(); } catch (e) {}
    clearTimeout(this._ytTimer);
    this._ytTimer = setTimeout(() => {
      if (this.yt && !this.playing && this.sourceKind() === 'youtube' && !this.previewing) { this.blocked = true; this._state = 'blocked'; this.renderUI(); }
    }, 1600);
  },
  /* 게임 화면 어디든 첫 제스처(pointerdown·touchstart·click·keydown) — 막혀 있으면 즉시 재생 시작 */
  onUserGesture() {
    if (this.previewing) return;
    const kind = this.sourceKind();
    if (!this.cfg.on || kind === 'none' || this.playing) return;
    if (this._state === 'error') return;
    this.blocked = false; this._gestureAt = Date.now();
    if (kind === 'audio') { if (!this.audio || this.audioSrc !== this.cfg.url) this._applyToEngine(this.cfg, {}); else { this.applyAudioVolume(); this.playAudio(); } }
    else { this.applyAudioVolume(); if (this.yt) this.ytPlay(); else this.ensureYT(parseYouTubeId(this.cfg.youtube), this.cfg.loop, true); }
    this.renderUI();
  },
  /* 탭 복귀/포커스 시에도 관리자 BGM이 켜져 있으면 재생 재시도 */
  onVisibleOrFocus() {
    if (this.previewing || !this.cfg.on || this.playing) return;
    if (this._state === 'error') return;
    const kind = this.sourceKind(); if (kind === 'none') return;
    if (kind === 'audio') { if (this.audio && this.audioSrc === this.cfg.url) { this.applyAudioVolume(); this.playAudio(); } else this._applyToEngine(this.cfg, {}); }
    else if (this.yt) { this.applyAudioVolume(); this.ytPlay(); }
    else this.ensureYT(parseYouTubeId(this.cfg.youtube), this.cfg.loop, true);
  },
  /* 관리자 미리듣기 (관리자 패널 전용) */
  previewToggle(cfg) {
    if (this.previewing) { this.stopPreview(); return false; }
    const c = normalizeBgm(Object.assign({}, cfg, { on: true }));
    if (this.sourceKind(c) === 'none') { showToast('🎧 미리듣기할 오디오 URL 또는 YouTube 링크를 입력해 주세요.', 'warn'); return false; }
    this.previewing = true; this.blocked = false;
    this._applyToEngine(c, { preview: true });
    this.renderUI();
    return true;
  },
  stopPreview() {
    if (!this.previewing) return;
    this.previewing = false;
    this.stopEngine();
    this._applyToEngine(this.cfg, {});
    this.renderUI();
  },
  renderUI() {
    const box = document.getElementById('bgmPlayer'); if (!box) return;
    const kind = this.sourceKind();
    const show = !!this.cfg.on && kind !== 'none' && !this.previewing;
    box.hidden = !show;
    if (!show) return;
    box.classList.toggle('is-blocked', !this.playing);
    box.classList.toggle('is-playing', !!this.playing);
    const tEl = document.getElementById('bgmTitle'), sEl = document.getElementById('bgmSub');
    const label = this.cfg.title || (kind === 'youtube' ? 'YouTube BGM' : '배경 음악');
    const full = '🎵 ' + label + (this.cfg.artist ? ' — ' + this.cfg.artist : '');
    if (tEl && tEl.textContent !== full) tEl.textContent = full;
    let sub = '재생 중';
    if (!this.playing) sub = this._state === 'error' ? '⚠️ 재생 실패 — 주소를 확인해 주세요' : '자동 재생 준비 중…';
    if (sEl && sEl.textContent !== sub) sEl.textContent = sub;
  }
};

/* ============================================================
   🎁 황금 보물상자 · 랜덤 버프 아이템
   ============================================================ */
const BUFF_KEY = 'dsf_buffs_v1';
const BUFF_DEFS = {
  luck: { key: 'luck', icon: '🍀', name: '행운 버프', short: '희귀 ×2', color: '#7dffb2', dur: 60000, desc: '60초 동안 희귀어(레어 이상) 출현 확률 2배!' },
  gold: { key: 'gold', icon: '⚡', name: '황금 손 버프', short: '판매 ×2', color: '#ffe08a', dur: 60000, desc: '60초 동안 모든 물고기 판매가 2배!' },
  raid: { key: 'raid', icon: '⚔️', name: '레이드 파워 버프', short: '레이드 ×2', color: '#ff9bd2', dur: 60000, desc: '60초 동안 크라켄·메갈로돈 타격 데미지 2배!' }
};
const BUFFS = { luck: 0, gold: 0, raid: 0 };
function loadBuffs() {
  try {
    const o = JSON.parse(localStorage.getItem(BUFF_KEY) || '{}');
    Object.keys(BUFF_DEFS).forEach((k) => { BUFFS[k] = Math.max(0, Number(o[k]) || 0); });
  } catch (e) {}
}
function saveBuffs() { try { localStorage.setItem(BUFF_KEY, JSON.stringify({ luck: BUFFS.luck, gold: BUFFS.gold, raid: BUFFS.raid })); } catch (e) {} }
function buffActive(k, now) { return (BUFFS[k] || 0) > (now || Date.now()); }
function grantBuff(k, ms) {
  const def = BUFF_DEFS[k]; if (!def) return 0;
  const now = Date.now();
  const base = BUFFS[k] > now ? BUFFS[k] : now;
  BUFFS[k] = base + (ms || def.dur);
  saveBuffs(); updateBuffStripIfNeeded();
  return Math.ceil((BUFFS[k] - now) / 1000);
}

/* ---------- 🎁 보물상자 (출현어 SPAWNS 체계 호환 · chest:true) ---------- */
function drawSpark4(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y - s); c.lineTo(x + s * 0.34, y - s * 0.34); c.lineTo(x + s, y); c.lineTo(x + s * 0.34, y + s * 0.34);
  c.lineTo(x, y + s); c.lineTo(x - s * 0.34, y + s * 0.34); c.lineTo(x - s, y); c.lineTo(x - s * 0.34, y - s * 0.34);
  c.closePath(); c.fill();
}
function drawTreasureChest(c, x, y, now, opts) {
  opts = opts || {};
  const t = now / 1000;
  const W = VIEW.W || 390;
  const s = (W < 640 ? 60 : 72) * (opts.scale || 1);
  const dim = !!opts.dim;
  c.save();
  c.translate(x, y + Math.sin(t * 2.1) * 3);
  c.rotate(Math.sin(t * 1.5) * 0.06 + (opts.tilt || 0));
  if (opts.alpha != null) c.globalAlpha *= opts.alpha;
  /* 황금 오라 */
  const g = c.createRadialGradient(0, 0, 2, 0, 0, s * 1.2);
  g.addColorStop(0, 'rgba(255,225,120,.55)'); g.addColorStop(.55, 'rgba(255,180,60,.18)'); g.addColorStop(1, 'rgba(255,180,60,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 1.2, 0, 7); c.fill();
  /* 몸통 */
  const w = s, h = s * 0.62;
  const body = c.createLinearGradient(0, -h * 0.4, 0, h * 0.62);
  body.addColorStop(0, '#b8741f'); body.addColorStop(.5, '#8a4a10'); body.addColorStop(1, '#5a2c06');
  c.fillStyle = body; c.beginPath(); c.roundRect(-w / 2, -h * 0.16, w, h * 0.78, 7); c.fill();
  c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
  /* 뚜껑 */
  c.fillStyle = '#a85f16'; c.beginPath(); c.moveTo(-w / 2, -h * 0.16); c.quadraticCurveTo(-w / 2, -h * 0.74, 0, -h * 0.74); c.quadraticCurveTo(w / 2, -h * 0.74, w / 2, -h * 0.16); c.closePath(); c.fill();
  c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.stroke();
  /* 금띠 */
  c.fillStyle = '#ffd166'; c.fillRect(-w * 0.1, -h * 0.72, w * 0.2, h * 1.3);
  c.strokeStyle = 'rgba(90,44,6,.55)'; c.lineWidth = 1.2; c.strokeRect(-w * 0.1, -h * 0.72, w * 0.2, h * 1.3);
  /* 잠금장치 */
  c.fillStyle = '#fff0a8'; c.beginPath(); c.roundRect(-w * 0.09, -h * 0.14, w * 0.18, h * 0.3, 3); c.fill();
  c.fillStyle = '#5a2c06'; c.beginPath(); c.arc(0, -h * 0.02, 2.6, 0, 7); c.fill(); c.fillRect(-1.4, -h * 0.02, 2.8, 7);
  /* 반짝이 */
  if (!dim) {
    for (let i = 0; i < 5; i++) {
      const a = t * 1.5 + i * 1.257, px = Math.cos(a) * w * (0.55 + 0.1 * Math.sin(t + i)), py = Math.sin(a * 1.2) * h * 0.6 - h * 0.1;
      const ss = 2.2 + (i % 3) * 1.5 + Math.sin(t * 5 + i) * 0.8;
      c.fillStyle = i % 2 ? '#fff4c4' : '#ffe08a'; c.globalAlpha = (opts.alpha != null ? opts.alpha : 1) * (0.55 + 0.45 * Math.sin(t * 4 + i));
      drawSpark4(c, px, py, ss);
    }
    c.globalAlpha = 1;
  }
  c.restore();
}
function createChestSpec(opts) {
  opts = opts || {};
  const now = Date.now();
  const depth = Math.round(opts.depth != null ? opts.depth : rnd(110, 420));
  const duration = Math.round(opts.duration || 34000);
  return {
    id: 'chest_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    chest: true, fishId: 'treasurechest', name: '황금 보물상자', rarity: 'legendary', school: false,
    depth, endsAt: now + duration, duration, startedAt: now, source: opts.source || 'auto',
    claimedBy: null, claimedByName: null
  };
}
function rollChestReward() {
  const r = Math.random();
  if (r < 0.55) {
    const tier = Math.random(), cMul = upgChestCoinMul();
    let amt;
    if (tier < 0.55) amt = Math.round(rint(2000, 6000) * cMul);
    else if (tier < 0.80) amt = Math.round(rint(8000, 15000) * cMul);
    else if (tier < 0.95) amt = Math.round(rint(20000, 35000) * cMul);
    else amt = Math.round(50000 * cMul);
    return { kind: 'coin', icon: '💰', title: amt >= 20000 ? '초대박 코인!!' : amt >= 8000 ? '대박 코인!' : '보물 코인!', desc: '상자 속에서 황금 동전 ' + fmt(amt) + '개가 쏟아져 나왔어요!' };
  } else if (r < 0.70) return { kind: 'luck', buff: 'luck', icon: '🍀', title: '행운 버프 획득!', desc: BUFF_DEFS.luck.desc };
  else if (r < 0.85) return { kind: 'gold', buff: 'gold', icon: '⚡', title: '황금 손 버프 획득!', desc: BUFF_DEFS.gold.desc };
  return { kind: 'raid', buff: 'raid', icon: '⚔️', title: '레이드 파워 버프 획득!', desc: BUFF_DEFS.raid.desc };
}
function openTreasureChest() {
  const rw = rollChestReward();
  try { Sound.gift(); if (rw.kind === 'coin') Sound.coin(); else Sound.perfect(); } catch (e) {}
  startFlash('gold'); triggerShake(12); vibrate([25, 35, 25, 35, 100]);
  addFloatText(VIEW.W / 2, VIEW.H * 0.33, '💥 팡!! 보물상자 개봉!', '#ffe08a', 30);
  addBurst(VIEW.W / 2, VIEW.H * 0.4, 64, ['#ffe08a', '#ffbf47', '#fff4c4', '#ff9bd2', '#7deaff'], { minSpeed: 80, maxSpeed: 340, up: 80, gravity: 200, minLife: .8, maxLife: 1.8, type: 'star' });
  addBurst(VIEW.W / 2, VIEW.H * 0.4, 26, ['#ffe08a', '#ffffff', '#ffd166'], { minSpeed: 60, maxSpeed: 260, up: 40, gravity: 260, minLife: .7, maxLife: 1.4, type: 'confetti' });
  let rewardText = '';
  if (rw.kind === 'coin') {
    state.stats.totalIncome = (state.stats.totalIncome || 0) + rw.amount;
    addCoins(rw.amount, 'chest');
    rewardText = '+' + fmt(rw.amount) + ' 🪙';
    addFloatText(VIEW.W / 2, VIEW.H * 0.42, '💰 +' + fmt(rw.amount) + '🪙', '#ffe08a', 34);
  } else {
    const left = grantBuff(rw.buff, BUFF_DEFS[rw.buff].dur);
    rewardText = BUFF_DEFS[rw.buff].icon + ' ' + BUFF_DEFS[rw.buff].name + ' ' + left + '초!';
    addFloatText(VIEW.W / 2, VIEW.H * 0.42, BUFF_DEFS[rw.buff].icon + ' ' + BUFF_DEFS[rw.buff].short + ' ' + left + '초!', BUFF_DEFS[rw.buff].color, 30);
  }
  const modal = $('chestModal');
  if (modal) {
    setText('chestTitle', rw.icon + ' ' + rw.title);
    setText('chestReward', rewardText);
    setText('chestDesc', rw.desc + (rw.kind !== 'coin' ? ' 상단 배지에 남은 시간이 표시돼요!' : ''));
    modal.dataset.kind = rw.kind;
    modal.classList.add('show');
  }
  addFeed('🎁 <b>황금 보물상자 개봉!</b> ' + rw.icon + ' ' + esc(rw.title) + ' — ' + esc(rewardText));
  showToast('🎁 보물상자 개봉! ' + rw.icon + ' ' + rw.title, 'good');
  state.stats.chests = (state.stats.chests || 0) + 1;
  saveGame();
  updateAllUI();
  updateBuffStripIfNeeded();
  return rw;
}
function finishChestCatch(fish) {
  const spawnId = fish.spawnId || GAME.castSpawnId;
  GAME.fight && (GAME.fight.reel = false);
  document.body.classList.remove('is-danger');
  if (spawnId) {
    if (MP.status === 'host') hostClearSpawn('catch', { pid: MP.id, name: state.name, chest: true }, spawnId);
    else if (MP.status === 'client') sendToHost({ t: 'catch', info: { fishId: 'treasurechest', spawnId, chest: true, rarity: 'legendary' } });
    else handleEvent({ type: 'spawnClear', spawnId, reason: 'catch', winner: { pid: MP.id, name: state.name, chest: true } });
  }
  GAME.charging = false; GAME.charge = 0; GAME.pendingFish = null; GAME.fish = null; GAME.fight = null;
  GAME.lureDepth = 0; GAME.approach = 0; GAME.castSpawnId = null; GAME.bite.start = 0; GAME.bite.at = 0;
  GAME.lureFx = null; GAME.lureX = 0; GAME.fishSide = -1; GAME.approachFrom = null; GAME.approachStart = 0; GAME.approachDur = 400;
  GAME.phase = (ROOM.boss && !GAME.boss.joined) ? 'bossIdle' : 'idle';
  openTreasureChest();
  updateAllUI();
}

/* ============================================================
   🌐 전섭 거대 보스 레이드 — 심연의 거대 크라켄 · 전설의 메갈로돈
   - 시작: 관리자 패널 → globalPublish('bossRequest', { raid:true, ... })
     (fishing_global_events.kind CHECK 허용값 그대로 + payload.raid 로 구분)
   - 실시간 공동 HP/딜: Supabase Realtime Broadcast(채널 fishing_global_v1 · DB 쓰기 없음)
     + 로컬/오프라인은 localStorage 버스(같은 브라우저 다른 탭) + AI 친구 2명 보조
   - 처치 보상: raidId당 이 기기에서 1회만 지급(localStorage 중복 방지)
   ============================================================ */
const RAID_DEFS = {
  kraken: {
    type: 'kraken', base: 'kraken', emoji: '🐙', name: '심연의 거대 크라켄', short: '거대 크라켄',
    maxHp: 52000, duration: 120000, rewardPool: 30000, tapFrac: 0.0062, crit: 0.12, presentReward: 800,
    c1: '#3a1458', c2: '#ff3f6f', glow: '#c04bff', accent: '#ff7ab8', accent2: '#b06bff',
    alert: '심연의 거대 크라켄이 강림했다!', hint: '촉수에 휩쓸리기 전에 모두 힘을 합쳐 공격!'
  },
  megalodon: {
    type: 'megalodon', base: 'megalodon', emoji: '🦈', name: '전설의 메갈로돈', short: '메갈로돈',
    maxHp: 44000, duration: 90000, rewardPool: 26000, tapFrac: 0.0074, crit: 0.14, presentReward: 700,
    c1: '#0f4d5c', c2: '#ffd166', glow: '#39f0d4', accent: '#3ee6d0', accent2: '#ffd166',
    alert: '전설의 메갈로돈이 바다를 갈랐다!', hint: '번개가 치는 바다 — 지느러미와 입을 노려 공격!'
  },
  cosmic_kraken: {
    type: 'cosmic_kraken', base: 'kraken', emoji: '🌌', name: '코스믹 크라켄', short: '코스믹 크라켄',
    maxHp: 72000, duration: 150000, rewardPool: 48000, tapFrac: 0.0062, crit: 0.15, presentReward: 1200,
    c1: '#1a0b4a', c2: '#7df9ff', glow: '#7df9ff', accent: '#7df9ff', accent2: '#ff7ad9',
    alert: '코스믹 크라켄이 시공간을 갈랐다!', hint: '무지개 촉수를 피하며 모두 힘을 합쳐 공격!'
  },
  omega_leviathan: {
    type: 'omega_leviathan', base: 'leviathan', emoji: '🐉', name: '오메가 리바이어던', short: '오메가 리바이어던',
    maxHp: 90000, duration: 180000, rewardPool: 70000, tapFrac: 0.0068, crit: 0.16, presentReward: 1500,
    c1: '#05000a', c2: '#ff2d6f', glow: '#ff4d6d', accent: '#ff4d6d', accent2: '#ffd166',
    alert: '오메가 리바이어던이 모든 바다를 삼킨다!', hint: '종말의 바다 — 마지막 힘을 다해 공격!'
  }
};
const RAID_CLAIM_KEY = 'dsf_raid_claimed_v1';
const RAID_PID_KEY = 'dsf_raid_pid_v1';
const RAID_BUS_LS = 'dsf_raid_bus_v1';
const RAID_TAP_CD_MS = 110;
const RAID_HOLD_MS = 160;
const RAID_SYNC_MS = 2000;
const RAID_END_ANIM_MS = 1350;

const RAID = {
  active: false, id: null, type: null, def: null, name: '',
  maxHp: 0, hp: 0, startedAt: 0, endsAt: 0, duration: 0, rewardPool: 0,
  phase: '', phaseAt: 0, isHost: false, from: '',
  ledger: {}, myPid: '', myDmg: 0,
  seenHits: new Set(), seenFinish: new Set(), claimed: new Set(),
  combo: 0, lastHitAt: 0, hitFxUntil: 0,
  lastTapAt: 0, holding: false,
  lastSyncAt: 0, lastUiAt: 0, result: null, lastId: null
};

function myRaidPid() {
  try {
    let id = localStorage.getItem(RAID_PID_KEY);
    if (!id) { id = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem(RAID_PID_KEY, id); }
    return id;
  } catch (e) { return 'p_local'; }
}
function loadRaidClaimed() {
  try { const raw = localStorage.getItem(RAID_CLAIM_KEY); if (raw) JSON.parse(raw).forEach((x) => RAID.claimed.add(String(x))); } catch (e) {}
}
function saveRaidClaimed() {
  try { localStorage.setItem(RAID_CLAIM_KEY, JSON.stringify(Array.from(RAID.claimed).slice(-80))); } catch (e) {}
}
function raidDef(type) { return RAID_DEFS[type] || RAID_DEFS.kraken; }
function cleanRaidName(n) { return String(n == null ? '' : n).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || '어부'; }
function makeRaidSpec(type) {
  const def = raidDef(type);
  const now = Date.now();
  return {
    raidId: 'raid_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 7),
    type: def.type, base: def.base, emoji: def.emoji, bossName: def.name,
    maxHp: def.maxHp, duration: def.duration, startedAt: now, endsAt: now + def.duration, rewardPool: def.rewardPool
  };
}
function raidSpecFromPayload(p) {
  if (!p || !p.raidId) return null;
  const def = raidDef(p.type || p.bossType);
  const now = Date.now();
  const startedAt = Number(p.startedAt) || now;
  const duration = clamp(Number(p.duration) || def.duration, 20000, 300000);
  const endsAt = Number(p.endsAt) || (startedAt + duration);
  const maxHp = clamp(Math.round(Number(p.maxHp) || def.maxHp), 1000, 5000000);
  return {
    raidId: String(p.raidId), type: def.type, base: def.base, emoji: p.emoji || def.emoji, bossName: p.bossName || def.name,
    maxHp, duration, startedAt, endsAt, rewardPool: Math.max(1000, Number(p.rewardPool) || def.rewardPool), from: String(p.from || '전섭 어드민')
  };
}
function raidTotalDmg() {
  const L = RAID.ledger || {}; let t = 0;
  Object.keys(L).forEach((k) => { t += (L[k] && L[k].dmg) || 0; });
  return t;
}
function raidTopEntry() {
  const L = RAID.ledger || {}; let best = null;
  Object.keys(L).forEach((k) => { const e = L[k]; if (e && (!best || (e.dmg || 0) > (best.dmg || 0))) best = { pid: k, name: e.name || '어부', dmg: e.dmg || 0 }; });
  return best;
}
function cloneRaidLedger() {
  const out = {}, L = RAID.ledger || {};
  Object.keys(L).forEach((k) => { out[k] = { name: L[k].name || '어부', dmg: Math.round(L[k].dmg || 0) }; });
  return out;
}
function mergeRaidLedger(other) {
  if (!other || typeof other !== 'object') return;
  Object.keys(other).forEach((pid) => {
    const inc = other[pid]; if (!inc) return;
    const dmg = Math.max(0, Math.round(Number(inc.dmg) || 0));
    const ent = RAID.ledger[pid] || (RAID.ledger[pid] = { name: cleanRaidName(inc.name), dmg: 0 });
    if (inc.name) ent.name = cleanRaidName(inc.name);
    if (dmg > ent.dmg) ent.dmg = dmg;
  });
  RAID.myDmg = Math.round((RAID.ledger[RAID.myPid] && RAID.ledger[RAID.myPid].dmg) || 0);
}

/* ---------- 전섭 레이드 버스 (Broadcast + localStorage) ---------- */
function raidBusSend(kind, payload) {
  const p = payload || {};
  try { localStorage.setItem(RAID_BUS_LS, JSON.stringify({ kind, payload: p, at: Date.now() })); } catch (e) {}
  try {
    if (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'cloud' && GLOBAL.channel && typeof GLOBAL.channel.send === 'function') {
      const ret = GLOBAL.channel.send({ type: 'broadcast', event: 'raid_' + kind, payload: p });
      if (ret && typeof ret.catch === 'function') ret.catch(() => {});
    }
  } catch (e) {}
}
function raidSyncPayload() {
  return {
    raidId: RAID.id, hp: RAID.hp, maxHp: RAID.maxHp, ledger: cloneRaidLedger(), at: Date.now(),
    spec: { raidId: RAID.id, type: RAID.type, base: RAID.def ? RAID.def.base : RAID.type, emoji: RAID.def ? RAID.def.emoji : '', bossName: RAID.name, maxHp: RAID.maxHp, duration: RAID.duration, startedAt: RAID.startedAt, endsAt: RAID.endsAt, rewardPool: RAID.rewardPool, from: RAID.from }
  };
}
function onRaidBroadcast(ev, p) {
  if (!p) return;
  try {
    if (ev === 'hit') { if (RAID.active && p.raidId === RAID.id) applyRaidHit(p, {}); return; }
    if (ev === 'sync') {
      if (!RAID.active && p.spec && p.spec.raidId && p.spec.raidId === p.raidId) {
        /* 시작 이벤트를 놓쳤어도 동기화 스냅샷으로 복구 */
        const spec = raidSpecFromPayload(Object.assign({}, p.spec, { raid: true }));
        if (spec && spec.endsAt > Date.now()) startGlobalRaid(spec, { host: false, quiet: true });
      }
      if (RAID.active && p.raidId === RAID.id) applyRaidSync(p);
      return;
    }
    if (ev === 'finish') { if (RAID.active && p.raidId === RAID.id) applyRaidFinish(p); return; }
    if (ev === 'abort') { if (RAID.active && p.raidId === RAID.id) abortGlobalRaidLocal('remote'); return; }
  } catch (e) { console.warn('[RAID] broadcast', ev, e); }
}

/* ---------- 전섭 레이드 시작/종료 ---------- */
function startGlobalRaid(spec, opts) {
  opts = opts || {};
  const now = Date.now();
  if (!spec || !spec.raidId) return false;
  if (RAID.active) return false;
  if (spec.endsAt <= now) return false;
  const def = raidDef(spec.type);
  if (ROOM.boss) resetLocalBossAfterDisconnect();
  if (MP.status !== 'client') { try { hostClearSpawn('raid'); } catch (e) {} }
  RAID.active = true; RAID.id = spec.raidId; RAID.lastId = spec.raidId; RAID.type = def.type; RAID.def = def;
  RAID.name = spec.bossName || def.name; RAID.maxHp = spec.maxHp; RAID.hp = spec.maxHp;
  RAID.startedAt = spec.startedAt || now; RAID.endsAt = spec.endsAt; RAID.duration = spec.duration;
  RAID.rewardPool = spec.rewardPool || def.rewardPool;
  RAID.phase = 'active'; RAID.phaseAt = now; RAID.isHost = !!opts.host; RAID.from = spec.from || '전섭 어드민';
  RAID.ledger = {}; RAID.myDmg = 0; RAID.seenHits = new Set(); RAID.combo = 0; RAID.lastHitAt = 0;
  RAID.lastTapAt = 0; RAID.holding = false; RAID.hitFxUntil = 0;
  RAID.lastSyncAt = 0; RAID.lastUiAt = 0; RAID.result = null;
  RAID.myPid = myRaidPid();
  GAME.aimedSpawnId = null;
  document.body.classList.add('has-raid');
  updateRaidUI();
  if (!opts.quiet) {
    showRaidAlert(def, opts.host ? (state.name || '') : (spec.from || ''));
    try { Sound.noticeSiren(); Sound.thunder(); } catch (e) {}
    startFlash(def.type === 'kraken' ? 'prism' : 'gold'); triggerShake(14); vibrate([40, 50, 40, 50, 140]);
  }
  addFloatText(VIEW.W / 2, VIEW.H * 0.30, def.emoji + ' ' + def.name + ' 강림!!', def.accent || '#ffd166', 28);
  const bp = raidBossPos(now);
  addBurst(bp.x, bp.y, 70, [def.accent, def.accent2, '#ffffff'], { minSpeed: 70, maxSpeed: 320, gravity: 20, minLife: .8, maxLife: 1.9, type: 'star' });
  addFeed('🌐 <b>전섭 레이드</b> ' + def.emoji + ' <b>' + esc(def.name) + '</b> 강림! 모두 바다를 탭해서 함께 공격하세요!');
  showToast('🌐 전섭 레이드 시작! ' + def.emoji + ' ' + def.name + ' — 함께 공격해 쓰러뜨려요!', 'good');
  updateAllUI();
  return true;
}
function applyGlobalRaidStart(p, opts) {
  opts = opts || {};
  const spec = raidSpecFromPayload(p);
  if (!spec) return;
  if (spec.endsAt <= Date.now()) return; /* 이미 끝난 레이드(backfill) */
  if (RAID.active) return; /* 이미 레이드 진행 중 */
  startGlobalRaid(spec, { host: false, quiet: !!opts.backfill });
  if (!opts.backfill) showToast(spec.emoji + ' 전섭 경보! ' + spec.bossName + '이(가) 강림했어요!', 'good');
}
function showRaidAlert(def, from) {
  const el = $('raidAlert'); if (!el) return;
  setText('raidAlertKicker', '🚨 전섭 경보 · ' + (from ? from + ' 님' : '전섭') + ' 🚨');
  setText('raidAlertText', def.emoji + ' ' + def.alert);
  setText('raidAlertSub', def.hint + ' · 바다를 탭하거나 ⚔️ 공격 버튼!');
  el.dataset.type = def.type;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  clearTimeout(UI.raidAlertTimer);
  UI.raidAlertTimer = setTimeout(() => { el.hidden = true; }, 5200);
}
function resetRaidLocal() {
  RAID.active = false; RAID.phase = ''; RAID.holding = false; RAID.result = null;
  document.body.classList.remove('has-raid');
  const b = $('raidBanner'); if (b) b.hidden = true;
  const a = $('raidAlert'); if (a) a.hidden = true;
  closeRaidResultCard();
  setAdminRaidStatus();
}
function abortGlobalRaidLocal(reason) {
  if (!RAID.active) return;
  const name = RAID.name || '보스';
  resetRaidLocal();
  showToast(reason === 'remote' ? '⏹ 어드민이 전섭 레이드를 중단했어요 (' + name + ')' : '⏹ 전섭 레이드를 중단했어요 (' + name + ')', 'info');
  addFeed('⏹ <b>' + esc(name) + '</b> 전섭 레이드가 중단됐어요.');
  updateAllUI();
}

/* ---------- 플레이어 공격 · 데미지 ---------- */
function raidAttack() {
  if (!RAID.active || RAID.phase !== 'active') return false;
  const now = Date.now();
  if (now - RAID.lastTapAt < RAID_TAP_CD_MS) return false;
  RAID.lastTapAt = now;
  const def = RAID.def;
  const comboOk = (now - RAID.lastHitAt) <= 1800;
  RAID.combo = comboOk ? Math.min(RAID.combo + 1, 40) : 1;
  const comboMul = 1 + Math.min(Math.max(0, RAID.combo - 1), 20) * 0.025; /* 최대 ×1.5 */
  const crit = Math.random() < (def.crit || 0.12);
  let dmg = RAID.maxHp * (def.tapFrac || 0.0062) * rnd(0.82, 1.22) * comboMul * (crit ? 2.4 : 1);
  /* 장비 보너스 + ⚔️ 레이드 파워 버프(×2) */
  dmg *= rodRaidMul() * upgRaidMul();
  if (buffActive('raid', now)) dmg *= 2;
  dmg = Math.max(1, Math.round(dmg));
  RAID.lastHitAt = now;
  const eid = 'h_' + RAID.myPid + '_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  const payload = { raidId: RAID.id, pid: RAID.myPid, name: state.name || '어부', dmg, crit, eid, at: now };
  /* 내 화면 즉시 반영(네트워크 지연 없음) + 전섭 Broadcast */
  applyRaidHit(payload, { mine: true });
  if (RAID.phase === 'active') raidBusSend('hit', payload);
  return true;
}
function applyRaidHit(p, opts) {
  opts = opts || {};
  if (!RAID.active || !p || p.raidId !== RAID.id) return;
  if (RAID.phase !== 'active') return;
  const eid = String(p.eid || '');
  if (!eid || RAID.seenHits.has(eid)) return;
  RAID.seenHits.add(eid);
  const dmg = clamp(Math.round(Number(p.dmg) || 0), 0, Math.max(1, RAID.maxHp));
  if (dmg <= 0) return;
  const pid = String(p.pid || 'unknown');
  const name = cleanRaidName(p.name);
  const ent = RAID.ledger[pid] || (RAID.ledger[pid] = { name, dmg: 0 });
  ent.name = name; ent.dmg += dmg;
  if (pid === RAID.myPid) RAID.myDmg += dmg;
  RAID.hp = Math.max(0, RAID.hp - dmg);
  const now = Date.now();
  const pt = raidBossPos(now);
  const rr = pt.r;
  if (opts.mine) {
    RAID.hitFxUntil = now + 140;
    const col = p.crit ? '#ffe36e' : (RAID.def.accent || '#ff9ab0');
    addFloatText(pt.x + rnd(-rr * 0.5, rr * 0.5), pt.y - rr * 0.42 + rnd(-14, 10), (p.crit ? '💥 ' : '') + '-' + fmt(dmg) + (p.crit ? ' CRIT!' : ''), col, p.crit ? 30 : 22);
    if (p.crit) addBurst(pt.x, pt.y - rr * 0.2, 16, ['#ffe36e', '#ffffff', RAID.def.accent2], { minSpeed: 70, maxSpeed: 260, gravity: 120, minLife: .35, maxLife: .8, type: 'star' });
    else addBurst(pt.x + rnd(-rr * 0.4, rr * 0.4), pt.y + rnd(-rr * 0.3, rr * 0.3), 5, [col, '#ffffff'], { minSpeed: 40, maxSpeed: 150, gravity: 100, minLife: .25, maxLife: .6, type: 'circle' });
    triggerShake(p.crit ? 7 : 3.2);
    if (p.crit) startFlash('gold');
    try { Sound.bossHit(); if (p.crit) Sound.coin(); } catch (e) {}
    vibrate(p.crit ? 18 : 8);
    if (RAID.combo >= 5 && RAID.combo % 5 === 0) addFloatText(pt.x, pt.y - rr * 0.82, '🔥 콤보 ×' + RAID.combo + '!', '#ffd166', 20);
  } else if (Math.random() < 0.45) {
    addFloatText(pt.x + rnd(-rr * 0.62, rr * 0.62), pt.y - rr * 0.28 + rnd(-12, 12), '-' + fmt(dmg) + ' ' + name, 'rgba(255,255,255,.78)', 14);
  }
  if (RAID.hp <= 0) { finishGlobalRaid(true, { byPid: pid, byName: name }); return; }
  updateRaidUI();
}
function applyRaidSync(p) {
  if (!RAID.active || !p) return;
  const hp = clamp(Math.round(Number(p.hp) || 0), 0, RAID.maxHp);
  if (hp < RAID.hp) RAID.hp = hp; /* min 합류 — 놓친 딜 이벤트를 스냅샷으로 따라잡기 */
  mergeRaidLedger(p.ledger);
  if (RAID.phase === 'active' && RAID.hp <= 0) { finishGlobalRaid(true, { fromRemote: true }); return; }
  updateRaidUI();
}
function raidTickLocalHelpers(now) {
  /* 전섭 라이브(cloud)에서는 진짜 접속자끼리 협동 — 오프라인/로컬에서만 AI 친구 2명이 함께 공격 */
  if (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'cloud') return;
  const helpers = [{ pid: 'ai_raid_luna', name: '루나' }, { pid: 'ai_raid_pado', name: '대장 문어' }];
  if (!RAID.aiAcc) RAID.aiAcc = {};
  const dt = Math.min(0.5, Math.max(0, (now - (RAID.aiAt || now)) / 1000));
  RAID.aiAt = now;
  if (dt <= 0) return;
  helpers.forEach((h, i) => {
    const dps = RAID.maxHp * (0.0042 + i * 0.0012);
    RAID.aiAcc[h.pid] = (RAID.aiAcc[h.pid] || 0) + dps * dt;
    if (RAID.aiAcc[h.pid] >= RAID.maxHp * 0.012) {
      const dmg = Math.round(RAID.aiAcc[h.pid]); RAID.aiAcc[h.pid] = 0;
      applyRaidHit({ raidId: RAID.id, pid: h.pid, name: h.name, dmg, eid: 'ai_' + h.pid + '_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 5), at: now }, {});
    }
  });
}

/* ---------- 처치 · 도주 · 보상 ---------- */
function finishGlobalRaid(success, opts) {
  opts = opts || {};
  if (!RAID.active || RAID.phase !== 'active') return;
  const now = Date.now();
  RAID.phase = success ? 'exploding' : 'escaping';
  RAID.phaseAt = now;
  RAID.holding = false;
  const def = RAID.def;
  const pt = raidBossPos(now);
  if (success) {
    try { Sound.catchFanfare('boss'); Sound.thunder(); } catch (e) {}
    startFlash('gold'); triggerShake(22); vibrate([30, 40, 30, 40, 120]);
    addFloatText(VIEW.W / 2, VIEW.H * 0.30, '💥 ' + def.name + ' 격파!!', '#ffe36e', 32);
    addBurst(pt.x, pt.y, 90, [def.accent2, '#ffe08a', '#ffffff', def.accent], { minSpeed: 90, maxSpeed: 420, gravity: 60, minLife: .8, maxLife: 2.0, type: 'star' });
    addBurst(pt.x, pt.y, 40, ['#ffe08a', '#ffbf47', '#ffffff'], { minSpeed: 70, maxSpeed: 320, gravity: 220, minLife: .7, maxLife: 1.6, type: 'confetti' });
    addFeed('🏆 <b>' + esc(def.name) + '</b> 격파!! 전섭 참전자 모두에게 보상이 지급됐어요!');
    if (!opts.fromRemote) {
      const top = raidTopEntry();
      const total = raidTotalDmg();
      raidBusSend('finish', { raidId: RAID.id, success: true, ledger: cloneRaidLedger(), totalDmg: total, mvpPid: top ? top.pid : null, mvpName: top ? top.name : '', mvpDmg: top ? top.dmg : 0, byName: opts.byName || '', at: now });
    }
  } else {
    try { Sound.fail(); } catch (e) {}
    addFloatText(VIEW.W / 2, VIEW.H * 0.34, '🌊 ' + def.short + ' 도주…', '#9fd8ff', 26);
    addFeed('🌊 <b>' + esc(def.name) + '</b> 레이드 시간 종료 — 보스가 심연으로 도망쳤어요.');
    showToast('⏰ 시간이 다 돼서 ' + def.name + '이(가) 도주했어요…', 'warn');
    if (!opts.fromRemote) raidBusSend('finish', { raidId: RAID.id, success: false, ledger: cloneRaidLedger(), totalDmg: raidTotalDmg(), at: now });
  }
  updateRaidUI();
}
function applyRaidFinish(p) {
  if (!RAID.active || RAID.phase !== 'active') return;
  if (p.ledger) mergeRaidLedger(p.ledger);
  if (p.success) { RAID.hp = 0; finishGlobalRaid(true, { fromRemote: true }); }
  else finishGlobalRaid(false, { fromRemote: true });
}
function raidRewardFor(pid, led, totalDmg, mvpPid) {
  const me = led[pid]; if (!me) return 0;
  const pool = RAID.rewardPool || (RAID.def && RAID.def.rewardPool) || 20000;
  const P = Object.keys(led).length || 1;
  const base = pool * 0.45 / P;
  const share = pool * 0.40 * ((me.dmg || 0) / Math.max(1, totalDmg));
  const mvpBonus = pid === mvpPid ? pool * 0.15 : 0;
  return Math.max(200, Math.round(base + share + mvpBonus));
}
function finalizeGlobalRaid() {
  const success = RAID.phase === 'exploding';
  const now = Date.now();
  const led = RAID.ledger || {};
  const pids = Object.keys(led);
  const totalDmg = raidTotalDmg();
  const sorted = pids.map((pid) => ({ pid, name: (led[pid] && led[pid].name) || '어부', dmg: (led[pid] && led[pid].dmg) || 0 })).sort((a, b) => b.dmg - a.dmg);
  const mvp = sorted.length ? sorted[0] : null;
  const myIdx = sorted.findIndex((x) => x.pid === RAID.myPid);
  const myDmg = (led[RAID.myPid] && led[RAID.myPid].dmg) || 0;
  const def = RAID.def || RAID_DEFS.kraken;
  let reward = 0, already = false, presentOnly = false;
  if (success) {
    if (myDmg > 0) reward = raidRewardFor(RAID.myPid, led, totalDmg, mvp ? mvp.pid : null);
    else { reward = def.presentReward || 800; presentOnly = true; }
    if (RAID.claimed.has(RAID.id)) { already = true; reward = 0; }
    else { RAID.claimed.add(RAID.id); saveRaidClaimed(); }
  }
  if (reward > 0) {
    state.stats.totalIncome = (state.stats.totalIncome || 0) + reward;
    addCoins(reward, 'raid');
    try { Sound.gift(); Sound.coin(); } catch (e) {}
    addFloatText(VIEW.W / 2, VIEW.H * 0.40, '🏆 +' + fmt(reward) + '🪙', '#ffe08a', 34);
    addBurst(VIEW.W / 2, VIEW.H * 0.38, 60, ['#ffe08a', '#ffbf47', '#fff4c4', '#ff9bd2'], { minSpeed: 80, maxSpeed: 320, up: 90, gravity: 200, minLife: .8, maxLife: 1.7, type: 'star' });
  }
  const res = {
    success, raidId: RAID.id, type: RAID.type, name: RAID.name, emoji: def.emoji,
    reward, already, presentOnly, myDmg, totalDmg,
    myRank: myIdx >= 0 ? myIdx + 1 : 0, participants: pids.length,
    mvpName: mvp ? mvp.name : '', mvpDmg: mvp ? mvp.dmg : 0, mvpPid: mvp ? mvp.pid : null,
    top: sorted.slice(0, 5).map((x) => ({ name: x.name, dmg: x.dmg, pct: totalDmg ? x.dmg / totalDmg : 0, me: x.pid === RAID.myPid })),
    elapsed: Math.max(0, Math.min(RAID.duration, now - RAID.startedAt)), remaining: Math.max(0, RAID.endsAt - now)
  };
  RAID.result = res;
  showRaidResultCard(res);
  /* 상태 정리 (결과 카드는 남김) */
  RAID.active = false; RAID.phase = ''; RAID.holding = false;
  document.body.classList.remove('has-raid');
  const b = $('raidBanner'); if (b) b.hidden = true;
  setAdminRaidStatus();
  updateAllUI();
  return res;
}