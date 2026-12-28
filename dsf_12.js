'use strict';
/* ============================================================
   v3.1 — ⏱ 이벤트 카운트다운 · 이벤트 스케줄러 · 🎵 BGM 파일 업로드
   - 스케줄은 기존 Supabase fishing_global_state.abuse JSONB의 sched 키로 저장 (스키마 변경 없음)
   - 서버 시각(Date 헤더) 오프셋 보정 → 접속자 전원 같은 「다음 이벤트까지」 카운트다운
   - 0초가 되면 모든 화면에서 3·2·1·GO! 연출 후 이벤트 자동 시작 (레이드는 같은 raidId를 계산해 동시 참전)
   ============================================================ */

const CD_STEP = 700;        /* 3 → 2 → 1 각 0.7초 */
const CD_LEAD = CD_STEP * 3; /* 2100ms */
const CD_GO_MS = 900;       /* GO! 표시 유지 */
const BGM_BUCKET = 'fishing-bgm';
const BGM_MAX_MB = 30;

const SCHED = {
  inited: false, offset: 0, offsetAt: 0, syncAt: 0, syncing: false,
  fired: new Set(), pendingRaids: new Set(), modePick: { h: new Set(), a: new Set() },
  lastHudSec: -1, lastHudKey: '', hbgSig: '', rainTimer: null, hbgInited: false
};
const EVENT_CD = { running: false, timer: null, queue: [], keys: [], curKey: '' };

function serverNow() { return Date.now() + (SCHED.offset || 0); }
function fmtHMS(ms) {
  const total = Math.max(0, Math.ceil(Number(ms) / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function defaultSchedName(p) {
  p = p || {};
  if (p.type === 'raid') {
    const r = String(p.raid || 'kraken');
    if (r.indexOf('local:') === 0) { const sp = FISH_MAP[r.slice(6)]; return '👑 ' + (sp ? sp.name : '보스') + ' 레이드'; }
    const d = (typeof RAID_DEFS !== 'undefined' && RAID_DEFS[r]) || RAID_DEFS.kraken;
    return d.emoji + ' ' + d.name + ' 레이드';
  }
  if (p.type === 'mode') { const d = (p.modes || []).length ? MODE_DEFS.find((x) => x.key === p.modes[0]) : null; return d ? '🎭 ' + d.name + ' 타임' : '🎭 전섭 모드 타임'; }
  if (p.type === 'fish') return ({ rain: '🌈 디바인+ 비', divine5: '✨ 디바인+ 5마리', burst10: '💥 10연발 폭격', chest3: '🎁 황금 보물상자 ×3' }[p.fishPreset]) || '🐟 물고기 폭격';
  if (p.type === 'notice') return '📢 ' + String(p.text || '공지 이벤트').slice(0, 24);
  if (p.type === 'seq') return '⚡ 저장된 순서 시작';
  return '⏱ 이벤트';
}
function normalizeEventSched(s) {
  if (!s || typeof s !== 'object') return null;
  const at = Math.round(Number(s.at) || 0);
  if (!at || !isFinite(at) || at < 1000000000000) return null;
  const type = ['raid', 'mode', 'fish', 'notice', 'seq'].includes(s.type) ? s.type : 'raid';
  const out = {
    id: String(s.id || ('ev_' + at.toString(36))).slice(0, 40),
    name: String(s.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40),
    type, at,
    everyMin: clamp(Math.round(Number(s.everyMin) || 0), 0, 1440),
    on: s.on !== false,
    by: String(s.by || '').slice(0, 24)
  };
  if (type === 'raid') {
    const r = String(s.raid || 'kraken');
    out.raid = (RAID_DEFS[r] || (r.indexOf('local:') === 0 && FISH_MAP[r.slice(6)])) ? r : 'kraken';
  } else if (type === 'mode') {
    out.modes = (Array.isArray(s.modes) ? s.modes : []).filter((k) => MODE_KEYS.includes(k)).slice(0, 10);
    if (!out.modes.length) out.modes = ['disco'];
  } else if (type === 'fish') {
    out.fishPreset = ['rain', 'divine5', 'burst10', 'chest3'].includes(s.fishPreset) ? s.fishPreset : 'rain';
  } else if (type === 'notice') {
    out.text = String(s.text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 100);
  } else if (type === 'seq') {
    out.seqId = String(s.seqId || '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 60);
  }
  if (!out.name) out.name = defaultSchedName(out);
  return out;
}
/* 지금 시각 기준 '다가오는' 발생 시각. 한 번짜리는 예약 시각 그대로(지나면 만료). */
function schedOccurrenceFor(s, now) {
  if (!s || !s.at) return 0;
  if (!s.everyMin) return s.at;
  const p = s.everyMin * 60000;
  if (s.at >= now) return s.at;
  return s.at + Math.ceil((now - s.at) / p) * p;
}

/* ---------------- 서버 시각 오프셋 (Supabase Date 헤더) ---------------- */
async function syncServerTime() {
  if (SCHED.syncing) return;
  SCHED.syncing = true; SCHED.syncAt = Date.now();
  try {
    const cfg = (typeof supabaseConfig === 'function') ? supabaseConfig() : null;
    if (!cfg || !cfg.url || !cfg.key || !/^https?:\/\//i.test(cfg.url)) return;
    const t0 = Date.now();
    const res = await fetch(String(cfg.url).replace(/\/$/, '') + '/rest/v1/fishing_global_state?id=eq.1&select=revision', {
      method: 'GET', cache: 'no-store',
      headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key, Accept: 'application/json' }
    });
    const t1 = Date.now();
    const h = res && res.headers ? res.headers.get('date') : null;
    if (h) {
      const srv = new Date(h).getTime();
      if (isFinite(srv) && Math.abs(srv - t1) < 86400000) { SCHED.offset = Math.round(srv - (t0 + t1) / 2); SCHED.offsetAt = t1; }
    }
  } catch (e) {} finally { SCHED.syncing = false; }
}

/* ---------------- DOM 주입: HUD + 3·2·1 연출 ---------------- */
function injectEventFx() {
  if (!$('eventCdFx')) {
    const fx = document.createElement('div');
    fx.id = 'eventCdFx'; fx.className = 'event-cd-fx'; fx.hidden = true; fx.setAttribute('aria-live', 'assertive');
    fx.innerHTML = '<div class="ecd-box"><div class="ecd-kicker">⏱ 이벤트 시작까지</div><div class="ecd-name" id="ecdName">이벤트</div><div class="ecd-num" id="ecdNum">3</div><div class="ecd-sub" id="ecdSub">곧 시작합니다!</div></div>';
    document.body.appendChild(fx);
  }
  if (!$('eventCountdown')) {
    const app = $('app') || document.body;
    const hud = document.createElement('div');
    hud.id = 'eventCountdown'; hud.className = 'event-countdown'; hud.hidden = true; hud.setAttribute('role', 'status'); hud.setAttribute('aria-live', 'polite');
    hud.innerHTML = '<span class="ec-tag">⏱ 다음 이벤트까지</span><b class="ec-name" id="ecName">이벤트</b><b class="ec-time" id="ecTime">00:00:00</b><span class="ec-every" id="ecEvery">한 번</span>';
    app.appendChild(hud);
  }
  try {
    if (typeof Sound !== 'undefined' && !Sound.cdBeep) {
      Sound.cdBeep = function (n, isGo) {
        try {
          this.unlock();
          if (isGo) { this._tone(880, 0.14, 'triangle', 0.085, 0, 1320); this._tone(1320, 0.24, 'triangle', 0.08, 0.07, 1760); this._tone(1760, 0.38, 'sine', 0.055, 0.14); }
          else { this._tone(n === 1 ? 880 : 660, 0.1, 'square', 0.05, 0, n === 1 ? 990 : 740); }
        } catch (e) {}
      };
    }
  } catch (e) {}
}

/* ---------------- 3·2·1·GO! 카운트다운 연출 ---------------- */
function runCountdownAligned(name, fireAt, cb) {
  name = name || '이벤트';
  const key = String(fireAt) + '|' + name;
  if (EVENT_CD.keys.includes(key)) return;
  EVENT_CD.keys.push(key);
  if (EVENT_CD.keys.length > 40) EVENT_CD.keys.shift();
  if (EVENT_CD.running) { EVENT_CD.queue.push({ name: name, fireAt: fireAt, cb: cb }); return; }
  const fx = $('eventCdFx'); if (!fx) { try { cb(); } catch (e) {} return; }
  EVENT_CD.running = true; EVENT_CD.curKey = key;
  fx.hidden = false; fx.classList.remove('go');
  const numEl = $('ecdNum'), subEl = $('ecdSub');
  setText('ecdName', name); setText('ecdSub', '곧 시작합니다!');
  let step = -1, fired = false;
  const startAt = fireAt - CD_LEAD;
  const finish = () => {
    clearInterval(EVENT_CD.timer); EVENT_CD.timer = null;
    EVENT_CD.running = false; EVENT_CD.curKey = '';
    fx.hidden = true; fx.classList.remove('go');
    if (EVENT_CD.queue.length) { const q = EVENT_CD.queue.shift(); runCountdownAligned(q.name, q.fireAt, q.cb); }
  };
  const tick = () => {
    const now = serverNow();
    if (!fired) {
      const idx = Math.floor((now - startAt) / CD_STEP);
      if (idx >= 0 && idx <= 2 && idx > step) {
        step = idx; const n = 3 - idx;
        if (numEl) { numEl.textContent = String(n); numEl.classList.remove('pop'); void numEl.offsetWidth; numEl.classList.add('pop'); }
        try { Sound.cdBeep(n, false); } catch (e) {}
        try { vibrate(25); } catch (e) {}
      }
      if (now >= fireAt) {
        fired = true; step = 3;
        fx.classList.add('go');
        if (numEl) { numEl.textContent = 'GO!'; numEl.classList.remove('pop'); void numEl.offsetWidth; numEl.classList.add('pop'); }
        if (subEl) subEl.textContent = name + ' 시작!!';
        try { Sound.cdBeep(0, true); } catch (e) {}
        try { startFlash('gold'); triggerShake(9); vibrate([25, 35, 55]); } catch (e) {}
        try { cb(); } catch (e) { console.warn('[EVENT] fire', e); }
      }
    } else if (now >= fireAt + CD_GO_MS) { finish(); }
  };
  if (serverNow() > fireAt + 1500) { EVENT_CD.running = false; EVENT_CD.curKey = ''; fx.hidden = true; try { cb(); } catch (e) {} return; }
  tick();
  EVENT_CD.timer = setInterval(tick, 55);
}

/* ---------------- 스케줄 이벤트 실행 ---------------- */
function divinePool() { return CAST_FISH.filter((f) => DIVINE_PLUS.includes(f.rarity)); }
function schedSpawnSpecs(specs) {
  specs = (specs || []).filter((s) => s && s.id); if (!specs.length) return 0;
  if (ROOM.boss || (typeof RAID !== 'undefined' && RAID.active)) return 0;
  const caps = specs;
  /* 모든 기기가 같은 이벤트를 각자 자기 바다에 소환 (전섭 동시 발동, 중복 소환 없음) */
  caps.forEach((spec) => { try { applySpawnLocal(spec, { sync: false }); } catch (e) {} });
  try { updateAllUI(); } catch (e) {}
  if (typeof updateBombStatus === 'function') updateBombStatus();
  return caps.length;
}
function schedRain(sec) {
  sec = clamp(Math.round(Number(sec) || 15), 3, 30);
  if (SCHED.rainTimer) clearInterval(SCHED.rainTimer);
  const endAt = Date.now() + sec * 1000;
  const pool = divinePool();
  const tick = () => {
    if (Date.now() >= endAt || ROOM.boss || (typeof RAID !== 'undefined' && RAID.active)) { clearInterval(SCHED.rainTimer); SCHED.rainTimer = null; return; }
    const sp = pick(pool); if (sp) applySpawnLocal(createSpawnSpec({ fishId: sp.id, source: 'event' }), { sync: false });
  };
  tick();
  SCHED.rainTimer = setInterval(tick, 1000);
}
function executeSchedEvent(s, occ) {
  if (!s) return;
  const from = s.by || '이벤트 스케줄';
  const nm = s.name || '이벤트';
  try { Sound.adminHit(); } catch (e) {}
  if (s.type === 'raid') {
    const r = String(s.raid || 'kraken');
    if (r.indexOf('local:') === 0) {
      const bt = r.slice(6);
      if (!BOSS_TYPES.includes(bt)) return;
      if (ROOM.boss) { showToast('이미 보스 레이드가 진행 중이에요!', 'warn'); return; }
      if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'bossRequest', bossType: bt, forced: true } });
      else startBossHost(bt, { forced: true });
      if (UI.adminUnlocked && GLOBAL.mode === 'cloud' && UI.globalBroadcast !== false) globalPublish('bossRequest', { bossType: bt, forced: true });
      showToast('👑 이벤트 시작! ' + nm, 'good');
      addFeed('⏱ <b>이벤트 시작!</b> 👑 ' + esc(nm));
      return;
    }
    const def = raidDef(r);
    if (typeof RAID !== 'undefined' && RAID.active) { showToast('이미 전섭 레이드가 진행 중이에요! (' + RAID.name + ')', 'warn'); return; }
    const dur = def.duration;
    const spec = {
      raidId: 'sched_' + String(s.id).replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) + '_' + occ.toString(36),
      type: def.type, base: def.base, emoji: def.emoji, bossName: def.name, maxHp: def.maxHp, duration: dur,
      startedAt: occ, endsAt: occ + dur, rewardPool: def.rewardPool, from: from
    };
    startGlobalRaid(spec, { host: false, quiet: false });
    showToast('⏱ 이벤트 시작! ' + def.emoji + ' ' + def.name + ' 레이드!!', 'good');
    addFeed('⏱ <b>이벤트 시작!</b> ' + def.emoji + ' ' + esc(def.name) + ' 레이드 강림 — 함께 공격!');
    return;
  }
  if (s.type === 'mode') {
    const cur = getAbuseSnapshot();
    const ms = Object.assign({}, normalizeModes(cur.modes));
    (s.modes || []).forEach((k) => { if (MODE_KEYS.includes(k)) ms[k] = s.on !== false; });
    if (UI.adminUnlocked && UI.globalBroadcast !== false) requestAbuseChange({ modes: ms });
    else {
      applyAbuseToAdmin(normalizeAbuse(Object.assign({}, cur, { modes: ms })), true);
      if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
      if (typeof updateAllUI === 'function') updateAllUI();
      if (MP.status === 'host') { ROOM.abuse = normalizeAbuse(Object.assign({}, cur, { modes: ms })); broadcastEvent({ type: 'abuse', abuse: ROOM.abuse }); }
    }
    try { startFlash('prism'); } catch (e) {}
    const names = (s.modes || []).map((k) => { const d = MODE_DEFS.find((x) => x.key === k); return d ? d.icon + ' ' + d.name : k; }).join(' + ');
    showToast('🎭 이벤트 시작! ' + nm + ' — ' + names, 'good');
    addFeed('⏱ <b>이벤트 시작!</b> 🎭 ' + esc(nm) + ' (' + esc(names) + ')');
    return;
  }
  if (s.type === 'fish') {
    const preset = s.fishPreset || 'rain';
    if (preset === 'rain') { schedRain(15); }
    else if (preset === 'divine5') {
      const pool = divinePool(), specs = [];
      for (let i = 0; i < 5; i++) { const sp = pick(pool); if (sp) specs.push(createSpawnSpec({ fishId: sp.id, source: 'event' })); }
      schedSpawnSpecs(specs);
    } else if (preset === 'burst10') {
      const pool = FISH.filter((f) => !f.chest && ['legendary', 'mythic'].concat(DIVINE_PLUS).includes(f.rarity)), specs = [];
      for (let i = 0; i < 10; i++) { const sp = pick(pool); if (sp) specs.push(createSpawnSpec({ fishId: sp.id, source: 'event' })); }
      schedSpawnSpecs(specs);
    } else if (preset === 'chest3') {
      schedSpawnSpecs([createChestSpec({ source: 'event' }), createChestSpec({ source: 'event' }), createChestSpec({ source: 'event' })]);
    }
    showToast('🐟 이벤트 시작! ' + nm, 'good');
    addFeed('⏱ <b>이벤트 시작!</b> 🐟 ' + esc(nm));
    return;
  }
  if (s.type === 'seq') {
    const list = (typeof seqSavedLoadAll === 'function') ? seqSavedLoadAll() : [];
    const it = list.find((x) => x.id === s.seqId);
    if (!it) {
      showToast('⚠️ 예약된 저장 순서를 찾을 수 없어요 — 삭제됐거나 이 기기에 없는 순서예요.', 'warn');
      addFeed('⚠️ <b>이벤트 실패</b> ' + esc(nm) + ' — 저장된 순서를 찾을 수 없어요.');
      return;
    }
    addFeed('⏱ <b>이벤트 시작!</b> ⚡ 저장된 순서 「' + esc(it.name) + '」');
    if (typeof seqSavedAct === 'function') seqSavedAct('run', it.id);
    else showToast('⚠️ 순서 실행 모듈을 찾을 수 없어요.', 'warn');
    return;
  }
  if (s.type === 'notice') {
    const txt = s.text || nm;
    if (typeof showEmergencyNotice === 'function') showEmergencyNotice(txt, 8000, from);
    addFeed('⏱ <b>이벤트 시작!</b> 📢 ' + esc(txt));
  }
}

/* ---------------- HUD (다음 이벤트까지) ---------------- */
function updateEventHud(srv, s) {
  const hud = $('eventCountdown'); if (!hud) return;
  let show = false, rem = 0;
  if (s && s.at) {
    if (!s.everyMin) { if (srv <= s.at + 300) { show = true; rem = Math.max(0, s.at - srv); } }
    else { const occ = schedOccurrenceFor(s, srv); if (occ) { show = true; rem = Math.max(0, occ - srv); } }
  }
  if (!show) {
    if (!hud.hidden) { hud.hidden = true; document.body.classList.remove('has-eventcd'); SCHED.lastHudSec = -1; SCHED.lastHudKey = ''; }
    return;
  }
  const sec = Math.max(0, Math.ceil(rem / 1000));
  if (hud.hidden) { hud.hidden = false; document.body.classList.add('has-eventcd'); SCHED.lastHudSec = -1; SCHED.lastHudKey = ''; }
  const key = String(s.name || '') + '|' + String(s.everyMin || 0);
  if (key !== SCHED.lastHudKey) {
    SCHED.lastHudKey = key;
    setText('ecName', s.name || '이벤트');
    setText('ecEvery', s.everyMin ? ('🔁 ' + s.everyMin + '분마다') : '한 번');
  }
  if (sec !== SCHED.lastHudSec) {
    SCHED.lastHudSec = sec;
    setText('ecTime', fmtHMS(sec * 1000));
    hud.classList.toggle('soon', sec <= 10 && sec > 0);
    updateSchedNowChip(srv, s);
  }
}
function updateSchedNowChip(srv, s) {
  if (s === undefined) s = (typeof getAbuseSnapshot === 'function') ? getAbuseSnapshot().sched : null;
  let line = '⏱ 예약된 이벤트 없음 — 아래에서 이벤트를 예약해 보세요!';
  if (s && s.at) {
    const occ = schedOccurrenceFor(s, srv);
    const rem = occ - srv;
    if (occ && (s.everyMin || rem > -1500)) {
      const when = new Date(occ);
      const hh = String(when.getHours()).padStart(2, '0'), mm = String(when.getMinutes()).padStart(2, '0'), ss = String(when.getSeconds()).padStart(2, '0');
      line = '⏱ 다음 이벤트: ' + s.name + ' — ' + fmtHMS(Math.max(0, rem)) + ' 후 · ' + (s.everyMin ? '🔁 매 ' + s.everyMin + '분마다' : '한 번만') + ' · ' + hh + ':' + mm + ':' + ss + ' 시작';
    } else if (occ) line = '⏱ 방금 이벤트가 끝났어요 — 새로 예약해 보세요!';
  }
  document.querySelectorAll('[data-sched="nowChip"]').forEach((el) => { if (el.textContent !== line) el.textContent = line; });
}

/* ---------------- 이벤트 스케줄러 패널 (라이트·핵 공용) ---------------- */
function schedPanelHTML(scope) {
  const raidOpts = Object.keys(RAID_DEFS).map((k) => { const d = RAID_DEFS[k]; return '<option value="' + esc(k) + '">🌐 ' + d.emoji + ' ' + esc(d.name) + '</option>'; }).join('')
    + BOSS_TYPES.map((k) => { const sp = FISH_MAP[k]; return sp ? '<option value="local:' + esc(k) + '">👑 ' + esc(sp.name) + ' (보스)</option>' : ''; }).join('');
  const modeChips = MODE_DEFS.map((d) => '<button type="button" class="seq-chip" data-schedmode="' + d.key + '" title="' + esc(d.desc) + '">' + d.icon + ' ' + d.name + '</button>').join('');
  const repOpts = [[0, '한 번만'], [1, '1분마다'], [2, '2분마다'], [3, '3분마다'], [5, '5분마다'], [10, '10분마다'], [15, '15분마다'], [30, '30분마다'], [60, '60분마다']].map((o) => '<option value="' + o[0] + '">' + o[1] + '</option>').join('');
  return '<div class="sched-wrap" data-sched-scope="' + scope + '">'
    + '<div class="hack-card">'
    + '<div class="sched-now"><b data-sched="nowChip">⏱ 예약된 이벤트 없음</b></div>'
    + '<div class="hack-row"><input class="hack-input" data-sched="name" type="text" maxlength="40" placeholder="이벤트 이름 (예: 🐙 크라켄 습격!)" style="flex:1;min-width:150px"></div>'
    + '<div class="hack-row">'
    + '<select class="hack-input" data-sched="type" aria-label="이벤트 종류"><option value="raid">🐙 전섭 레이드</option><option value="mode">🎭 전섭 모드</option><option value="fish">🐟 물고기 폭격</option><option value="notice">📢 공지 이벤트</option><option value="seq">⚡ 저장된 순서 시작</option></select>'
    + '<select class="hack-input" data-sched="raid" data-sched-opt="raid" aria-label="레이드 종류">' + raidOpts + '</select>'
    + '<select class="hack-input" data-sched="fishPreset" data-sched-opt="fish" aria-label="물고기 폭격 종류" hidden><option value="rain">🌈 디바인+ 비 15초</option><option value="divine5">✨ 디바인+ 5마리 즉시</option><option value="burst10">💥 10연발 무작위 폭격</option><option value="chest3">🎁 황금 보물상자 ×3</option></select>'
    + '<select class="hack-input" data-sched="seqId" data-sched-opt="seq" aria-label="실행할 저장 순서" hidden></select>'
    + '<input class="hack-input" data-sched="text" data-sched-opt="notice" type="text" maxlength="100" placeholder="이벤트 공지 문구 (예: 🎉 심해 대축제 시작!)" style="flex:1;min-width:160px" hidden>'
    + '</div>'
    + '<div class="hack-row" data-sched-opt="mode" hidden><div class="seq-chips" data-sched="modeChips">' + modeChips + '</div></div>'
    + '<div class="hack-row">'
    + '<span class="hack-note">시작까지</span>'
    + '<input class="hack-input sched-num" data-sched="min" type="number" min="0" max="1440" value="1" aria-label="분"> <span class="hack-note">분</span>'
    + '<input class="hack-input sched-num" data-sched="sec" type="number" min="0" max="59" value="0" aria-label="초"> <span class="hack-note">초 후</span>'
    + '<span class="hack-note" style="margin-left:4px">반복</span>'
    + '<select class="hack-input" data-sched="every" aria-label="반복 간격">' + repOpts + '</select>'
    + '</div>'
    + '<div class="hack-row">'
    + '<button type="button" class="hack-btn primary" data-sched-act="set">⏱ 이 이벤트 예약하기</button>'
    + '<button type="button" class="hack-btn gold" data-sched-act="now">▶ 지금 바로 시작 (3·2·1)</button>'
    + '<button type="button" class="hack-btn gold" data-sched-act="seqnow" data-sched-opt="seq" hidden>⚡ 카운트다운 후 저장된 순서 시작</button>'
    + '<button type="button" class="hack-btn danger" data-sched-act="cancel">✖ 예약 취소</button>'
    + '</div>'
    + '<p class="hack-note" data-sched="msg" role="status" aria-live="polite">예약하면 접속한 모든 어부 화면에 「다음 이벤트까지」 카운트다운이 뜨고, 0초에 3·2·1 연출과 함께 자동 시작돼요!</p>'
    + '</div></div>';
}
function refreshSchedSeqOptionsAll() {
  const list = (typeof seqSavedLoadAll === 'function') ? seqSavedLoadAll() : [];
  document.querySelectorAll('[data-sched="seqId"]').forEach((sel) => {
    const cur = sel.value;
    const html = list.length
      ? list.map((it) => '<option value="' + esc(it.id) + '">⚡ ' + esc(it.name) + ' (' + it.steps.length + '단계)</option>').join('')
      : '<option value="">— 저장된 순서 없음 (☢ 핵 패널에서 먼저 저장) —</option>';
    if (sel._sig !== html) { sel.innerHTML = html; sel._sig = html; }
    if (cur && list.some((it) => it.id === cur)) sel.value = cur;
    else if (list.length) sel.value = list[0].id;
  });
}
function syncSchedForm(root) {
  if (!root) return;
  const typeSel = root.querySelector('[data-sched="type"]'); if (!typeSel) return;
  const type = typeSel.value;
  root.querySelectorAll('[data-sched-opt]').forEach((el) => { el.hidden = el.dataset.schedOpt !== type; });
}
function renderSchedPanel() {
  try { refreshSchedSeqOptionsAll(); } catch (e) {}
  document.querySelectorAll('[data-sched-scope]').forEach((root) => {
    const scope = root.dataset.schedScope, set = SCHED.modePick[scope] || (SCHED.modePick[scope] = new Set());
    root.querySelectorAll('[data-schedmode]').forEach((ch) => ch.classList.toggle('on', set.has(ch.dataset.schedmode)));
    syncSchedForm(root);
  });
  updateSchedNowChip(serverNow());
}
function bindSchedScope(sec) {
  const root = sec.querySelector ? sec.querySelector('[data-sched-scope]') : null; if (!root) return;
  const scope = root.dataset.schedScope;
  root.addEventListener('change', (e) => {
    if (e.target && e.target.matches && e.target.matches('[data-sched="type"]')) { syncSchedForm(root); try { Sound.ui(); } catch (e2) {} }
  });
  root.addEventListener('click', (e) => {
    const chip = e.target.closest ? e.target.closest('[data-schedmode]') : null;
    if (chip) {
      const set = SCHED.modePick[scope];
      const k = chip.dataset.schedmode;
      if (set.has(k)) set.delete(k); else set.add(k);
      chip.classList.toggle('on', set.has(k));
      try { Sound.ui(); } catch (e2) {}
      return;
    }
    const act = e.target.closest ? e.target.closest('[data-sched-act]') : null;
    if (!act) return;
    try { Sound.unlock(); } catch (e3) {}
    if (act.dataset.schedAct === 'set') schedFromForm(root, scope, false);
    else if (act.dataset.schedAct === 'now' || act.dataset.schedAct === 'seqnow') schedFromForm(root, scope, true);
    else if (act.dataset.schedAct === 'cancel') schedCancel(scope);
  });
}
function schedSetMsg(scope, text) {
  const root = document.querySelector('[data-sched-scope="' + scope + '"]'); if (!root) return;
  const el = root.querySelector('[data-sched="msg"]'); if (el) el.textContent = text;
}
function schedFromForm(root, scope, isNow) {
  const q = (k) => root.querySelector('[data-sched="' + k + '"]');
  const type = q('type').value;
  const fields = {
    type: type,
    raid: q('raid').value,
    fishPreset: q('fishPreset').value,
    text: String(q('text').value || '').trim().slice(0, 100),
    modes: Array.from(SCHED.modePick[scope] || []),
    name: String(q('name').value || '').trim().slice(0, 40)
  };
  if (type === 'mode' && !fields.modes.length) { showToast('🎭 이벤트에 켤 모드를 하나 이상 골라 주세요.', 'warn'); schedSetMsg(scope, '⚠️ 모드를 하나 이상 골라 주세요!'); return; }
  if (type === 'seq') {
    const sid = q('seqId') ? q('seqId').value : '';
    const list = (typeof seqSavedLoadAll === 'function') ? seqSavedLoadAll() : [];
    const it = list.find((x) => x.id === sid);
    if (!it) { showToast('⚡ 실행할 저장된 순서를 선택해 주세요. (없으면 ☢ 핵 패널 ⚡ 어뷰즈 순서에서 먼저 저장!)', 'warn'); schedSetMsg(scope, '⚠️ 저장된 순서를 먼저 선택해 주세요!'); return; }
    fields.seqId = it.id;
    if (!fields.name) fields.name = '⚡ ' + it.name;
  }
  let delay, every;
  if (isNow) { delay = CD_LEAD; every = 0; }
  else {
    const mins = Math.max(0, Number(q('min').value) || 0), secs = Math.max(0, Number(q('sec').value) || 0);
    delay = Math.round((mins * 60 + secs) * 1000);
    every = Math.max(0, Math.round(Number(q('every').value) || 0));
    if (delay < 500) { showToast('⏱ 시작까지 1초 이상 남겨 주세요!', 'warn'); schedSetMsg(scope, '⚠️ 시작 시간은 1초 이상이어야 해요.'); return; }
    if (delay > 24 * 3600 * 1000) { showToast('⏱ 예약은 최대 24시간 이내로 해 주세요.', 'warn'); return; }
  }
  const partial = Object.assign({}, fields, {
    id: 'ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    at: serverNow() + delay, everyMin: every, by: state.name || '어드민'
  });
  const sched = normalizeEventSched(partial); if (!sched) { showToast('⏱ 예약 정보를 확인해 주세요.', 'warn'); return; }
  requestAbuseChange({ sched: sched });
  try { Sound.adminHit(); } catch (e) {}
  if (isNow) {
    showToast('⏱ 3·2·1 카운트다운 후 「' + sched.name + '」 시작!!', 'good');
    schedSetMsg(scope, '⏱ 3·2·1 카운트다운 후 「' + sched.name + '」이(가) 시작돼요!');
  } else {
    const when = new Date(sched.at);
    const hh = String(when.getHours()).padStart(2, '0'), mm = String(when.getMinutes()).padStart(2, '0'), ss = String(when.getSeconds()).padStart(2, '0');
    const rep = sched.everyMin ? ' · 🔁 매 ' + sched.everyMin + '분마다 반복' : ' · 한 번만';
    showToast('⏱ 「' + sched.name + '」 예약 완료! ' + fmtHMS(delay) + ' 후(' + hh + ':' + mm + ':' + ss + ') 시작' + (sched.everyMin ? ' · 매 ' + sched.everyMin + '분마다' : ''), 'good');
    schedSetMsg(scope, '✅ 「' + sched.name + '」 예약 완료! ' + fmtHMS(delay) + ' 후(' + hh + ':' + mm + ':' + ss + ') 시작' + rep + ' — 접속한 모두에게 「다음 이벤트까지」 카운트다운이 떠요!');
  }
  addFeed('⏱ <b>이벤트 예약</b> ' + esc(sched.name) + ' — ' + fmtHMS(delay) + ' 후 시작' + (sched.everyMin ? ' (매 ' + sched.everyMin + '분마다)' : ''));
  renderSchedPanel();
}
function schedCancel(scope) {
  const cur = getAbuseSnapshot().sched;
  if (!cur) { showToast('⏱ 취소할 예약이 없어요.', 'info'); schedSetMsg(scope, '취소할 예약이 없어요.'); return; }
  requestAbuseChange({ sched: null });
  try { Sound.deny(); } catch (e) {}
  showToast('✖ 이벤트 예약을 취소했어요 — 「' + cur.name + '」', 'info');
  schedSetMsg(scope, '✖ 예약을 취소했어요. (이전: 「' + cur.name + '」)');
  addFeed('✖ <b>이벤트 예약 취소</b> ' + esc(cur.name));
  renderSchedPanel();
}
function injectSchedUI() {
  if (!$('htab-event')) {
    const hackTabs = document.querySelector('#hackModal .hack-tabs');
    const hackSheet = document.querySelector('#hackModal .hack-sheet');
    if (hackTabs && hackSheet) {
      const b = document.createElement('button');
      b.className = 'hack-tab'; b.type = 'button'; b.dataset.htab = 'event'; b.textContent = '⏱ 이벤트';
      b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('event'); });
      hackTabs.appendChild(b);
      const sec = document.createElement('section');
      sec.className = 'hack-pane'; sec.id = 'htab-event';
      sec.innerHTML = '<div class="hack-title">⏱ 이벤트 스케줄러 <small>0초가 되면 모든 어부 화면에 3·2·1 카운트다운과 함께 이벤트가 자동 시작돼요!</small></div>' + schedPanelHTML('h');
      hackSheet.appendChild(sec);
      bindSchedScope(sec);
    }
  }
  if (!$('atab-event')) {
    const adminTabs = document.querySelector('#adminModal .admin-tabs');
    const adminSheet = document.querySelector('#adminModal .admin-sheet');
    if (adminTabs && adminSheet) {
      const b = document.createElement('button');
      b.className = 'admin-tab'; b.type = 'button'; b.dataset.atab = 'event'; b.textContent = '⏱ 이벤트';
      b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchAdminTab('event'); });
      adminTabs.appendChild(b);
      const sec = document.createElement('section');
      sec.className = 'admin-pane'; sec.id = 'atab-event';
      sec.innerHTML = '<div class="admin-section-title">⏱ 이벤트 스케줄러 <small>0초가 되면 전섭에 3·2·1 카운트다운과 함께 자동 시작!</small></div>' + schedPanelHTML('a');
      adminSheet.appendChild(sec);
      bindSchedScope(sec);
    }
  }
}
function onSchedStateChanged() {
  if (!SCHED.inited) return;
  SCHED.lastHudSec = -1; SCHED.lastHudKey = '';
  try { renderSchedPanel(); } catch (e) {}
}

/* ---------------- 메인 틱: 자동 시작 판정 + HUD 갱신 ---------------- */
function updateEventSched(now) {
  if (!SCHED.inited) return;
  if (!SCHED.syncing && Date.now() - SCHED.syncAt > 60000) syncServerTime();
  const srv = serverNow();
  const s = getAbuseSnapshot().sched;
  if (s && s.at) {
    const occ = schedOccurrenceFor(s, srv);
    const key = s.id + '@' + occ;
    if (occ && !SCHED.fired.has(key) && srv >= occ - CD_LEAD && srv <= occ + 150) {
      SCHED.fired.add(key);
      if (SCHED.fired.size > 60) SCHED.fired.clear();
      if (!s.everyMin) {
        const secLeft = Math.max(0, Math.ceil((occ - srv) / 1000));
        addFeed('⏱ <b>이벤트 시작까지</b> ' + esc(s.name) + ' — ' + secLeft + '초!');
      }
      (function (schedSnap, occAt) {
        runCountdownAligned(schedSnap.name, occAt, () => {
          try { executeSchedEvent(schedSnap, occAt); } catch (e) { console.warn('[EVENT] exec', e); }
          if (!schedSnap.everyMin && UI.adminUnlocked) {
            setTimeout(() => {
              const cur = getAbuseSnapshot().sched;
              if (cur && cur.id === schedSnap.id && cur.at === schedSnap.at) requestAbuseChange({ sched: null });
            }, 1600);
          }
        });
      })(s, occ);
    }
    updateEventHud(srv, s);
  } else {
    updateEventHud(srv, null);
  }
}

/* ---------------- 수동 레이드·보스 소환에도 3·2·1 연출 ---------------- */
(function () {
  if (typeof adminStartGlobalRaid === 'function') {
    const _origRaid = adminStartGlobalRaid;
    window.adminStartGlobalRaid = adminStartGlobalRaid = function (type) {
      const def = raidDef(type);
      if (typeof RAID !== 'undefined' && RAID.active) return _origRaid(type);
      if (GAME.phase === 'caught' || ($('catchModal') && $('catchModal').classList.contains('show'))) return _origRaid(type);
      if (GAME.phase === 'fight' || GAME.phase === 'charging' || GAME.phase === 'sinking' || GAME.phase === 'waiting' || GAME.phase === 'bite') showToast('지금 낚시를 마치면 레이드에 바로 참전할 수 있어요!', 'info');
      try { Sound.adminHit(); } catch (e) {}
      const fireAt = serverNow() + CD_LEAD;
      const spec = makeRaidSpec(type);
      spec.startedAt = fireAt; spec.endsAt = fireAt + def.duration; spec.duration = def.duration;
      const from = state.name || '어드민';
      const payload = { raid: true, raidId: spec.raidId, type: spec.type, bossType: spec.base, bossName: spec.bossName, emoji: spec.emoji, maxHp: spec.maxHp, duration: spec.duration, startedAt: spec.startedAt, endsAt: spec.endsAt, rewardPool: spec.rewardPool, from: from, countdown: true };
      SCHED.pendingRaids.add(spec.raidId);
      globalPublish('bossRequest', payload);
      addFeed('⏱ <b>전섭 레이드 예고</b> ' + def.emoji + ' ' + esc(def.name) + ' — 3·2·1 카운트다운 후 강림!');
      runCountdownAligned(def.emoji + ' ' + def.name + ' 레이드', fireAt, () => {
        SCHED.pendingRaids.delete(spec.raidId);
        if (RAID.active) return;
        startGlobalRaid(Object.assign({}, spec, { from: from }), { host: true });
        showToast(def.emoji + ' 전섭 레이드 시작! ' + def.name + '이(가) 모든 바다에 강림했어요!', 'good');
        try { if (typeof setAdminSpawnStatus === 'function') setAdminSpawnStatus(def.emoji + ' 전섭 레이드 [' + def.name + '] 시작 (' + adminActionClock() + ') — 패널을 닫고 바다를 탭해 함께 공격!'); if (typeof setAdminRaidStatus === 'function') setAdminRaidStatus(); } catch (e) {}
        updateAllUI();
      });
      updateAllUI();
    };
  }
  if (typeof applyGlobalRaidStart === 'function') {
    const _origApply = applyGlobalRaidStart;
    window.applyGlobalRaidStart = applyGlobalRaidStart = function (p, opts) {
      opts = opts || {};
      const spec = raidSpecFromPayload(p);
      if (!spec) return;
      if (spec.endsAt <= Date.now()) return;
      if (RAID.active || SCHED.pendingRaids.has(spec.raidId)) return;
      if (!opts.backfill && spec.startedAt && spec.startedAt - serverNow() > 300) {
        SCHED.pendingRaids.add(spec.raidId);
        addFeed('⏱ <b>전섭 레이드 예고</b> ' + (spec.emoji || '') + ' ' + esc(spec.bossName) + ' — 3·2·1 카운트다운 후 강림!');
        runCountdownAligned((spec.emoji || '') + ' ' + spec.bossName + ' 레이드', spec.startedAt, () => {
          SCHED.pendingRaids.delete(spec.raidId);
          if (RAID.active) return;
          startGlobalRaid(spec, { host: false, quiet: false });
          showToast(spec.emoji + ' 전섭 경보! ' + spec.bossName + '이(가) 강림했어요!', 'good');
        });
        return;
      }
      _origApply(p, opts);
    };
  }
  if (typeof adminSummonFromPanel === 'function') {
    const _origSummon = adminSummonFromPanel;
    window.adminSummonFromPanel = adminSummonFromPanel = function () {
      if (typeof RAID !== 'undefined' && RAID.active) return _origSummon();
      if (ROOM.boss) return _origSummon();
      if (GAME.phase === 'caught' || ($('catchModal') && $('catchModal').classList.contains('show'))) return _origSummon();
      const sel = $('admBossType'); const type = BOSS_TYPES.includes(sel && sel.value) ? sel.value : 'kraken';
      const sp = FISH_MAP[type];
      try { Sound.adminHit(); } catch (e) {}
      const fireAt = serverNow() + CD_LEAD;
      runCountdownAligned('👑 ' + (sp ? sp.name : '보스') + ' 레이드', fireAt, () => { _origSummon(); });
    };
  }
})();

/* ============================================================
   🎵 BGM — 내 기기 음악 파일 업로드 (Supabase Storage · fishing-bgm) + ☢ 핵 패널 BGM 탭
   ============================================================ */
function bgmExtOf(name) { const m = /\.([A-Za-z0-9]+)$/.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; }
function bgmMimeOf(ext, type) {
  if (type && /^audio\//i.test(type)) return type;
  return ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg', weba: 'audio/webm', webm: 'audio/webm' }[ext] || 'application/octet-stream');
}
function bgmUploadMsg(target, text, cls) {
  const el = $(target === 'light' ? 'admBgmUploadMsg' : 'hbgUploadMsg'); if (!el) return;
  el.textContent = text;
  el.style.color = cls === 'bad' ? '#ff9ba8' : cls === 'good' ? '#8dffc4' : '';
}
function uploadBgmToSupabase(file, ext, onProgress) {
  return new Promise((resolve) => {
    const cfg = (typeof supabaseConfig === 'function') ? supabaseConfig() : null;
    if (!cfg || !cfg.url || !cfg.key) { resolve({ ok: false, error: 'Supabase 설정이 없어요' }); return; }
    const safeExt = /^[a-z0-9]{2,5}$/.test(ext) ? ext : 'mp3';
    const path = 'bgm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8) + '.' + safeExt;
    const base = String(cfg.url).replace(/\/$/, '');
    const xhr = new XMLHttpRequest();
    let done = false;
    const finish = (r) => { if (done) return; done = true; resolve(r); };
    try {
      xhr.open('POST', base + '/storage/v1/object/' + BGM_BUCKET + '/' + path, true);
      xhr.setRequestHeader('apikey', cfg.key);
      xhr.setRequestHeader('Authorization', 'Bearer ' + cfg.key);
      xhr.setRequestHeader('Content-Type', bgmMimeOf(safeExt, file.type));
      xhr.setRequestHeader('cache-control', '3600');
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.timeout = 180000;
      xhr.upload.onprogress = (e) => { if (e.lengthComputable && e.total > 0) { try { onProgress(Math.min(99, Math.round(e.loaded / e.total * 100))); } catch (er) {} } };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) finish({ ok: true, url: base + '/storage/v1/object/public/' + BGM_BUCKET + '/' + path });
        else {
          let msg = 'HTTP ' + xhr.status;
          try { const j = JSON.parse(xhr.responseText || '{}'); msg = j.message || j.error || j.error_description || msg; if (j.statusCode) msg += ' (' + j.statusCode + ')'; } catch (e) {}
          finish({ ok: false, error: msg });
        }
      };
      xhr.onerror = () => finish({ ok: false, error: '네트워크 오류' });
      xhr.ontimeout = () => finish({ ok: false, error: '시간 초과' });
      xhr.send(file);
      try { onProgress(0); } catch (e) {}
    } catch (e) { finish({ ok: false, error: (e && e.message) ? e.message : String(e) }); }
  });
}
function bgmPickFile(file, target) {
  if (!file) return;
  const ext = bgmExtOf(file.name);
  const okExt = ['mp3', 'm4a', 'ogg', 'wav', 'aac', 'flac', 'opus', 'weba', 'webm'].includes(ext) || /^audio\//i.test(file.type || '');
  if (!okExt) { bgmUploadMsg(target, '❌ 음악 파일(MP3 · M4A · OGG · WAV)만 넣을 수 있어요.', 'bad'); try { Sound.deny(); } catch (e) {} return; }
  if (file.size > BGM_MAX_MB * 1024 * 1024) {
    bgmUploadMsg(target, '❌ 파일이 너무 커요 (' + (file.size / 1048576).toFixed(1) + 'MB) — 최대 ' + BGM_MAX_MB + 'MB까지 가능해요.', 'bad');
    showToast('🎵 파일이 너무 커요! 최대 ' + BGM_MAX_MB + 'MB까지 가능해요.', 'warn'); return;
  }
  bgmUploadMsg(target, '⏳ 업로드 준비 중…', '');
  showToast('⏳ 「' + String(file.name || '음악').slice(0, 30) + '」 업로드 중… (최대 ' + BGM_MAX_MB + 'MB)', 'info');
  uploadBgmToSupabase(file, ext, (pct) => { bgmUploadMsg(target, '⏳ 업로드 중… ' + pct + '% (최대 ' + BGM_MAX_MB + 'MB)', ''); })
    .then((r) => {
      if (!r.ok) {
        const needBucket = /bucket|not found|404|400/i.test(String(r.error || ''));
        bgmUploadMsg(target, '❌ 업로드 실패: ' + r.error + (needBucket ? ' — Supabase에 fishing-bgm 버킷(SQL 실행)이 필요해요.' : ''), 'bad');
        showToast('🎵 업로드 실패: ' + String(r.error || '').slice(0, 70), 'bad');
        try { Sound.fail(); } catch (e) {}
        return;
      }
      applyUploadedBgm(r.url, file.name, target);
    });
}
function applyUploadedBgm(url, filename, target) {
  const base = String(filename || '노래').replace(/\.[A-Za-z0-9]+$/, '').trim().slice(0, 60) || '노래';
  ['admBgmUrl', 'hbgUrl'].forEach((id) => { const el = $(id); if (el) el.value = url; });
  if ($('admBgmTitle') && !$('admBgmTitle').value.trim()) $('admBgmTitle').value = base;
  if ($('hbgTitle') && !$('hbgTitle').value.trim()) $('hbgTitle').value = base;
  ['admBgmOn', 'hbgOn'].forEach((id) => { const b = $(id); if (b) b.classList.add('on'); });
  bgmUploadMsg(target, '✅ 업로드 완료! 🎵 「' + base + '」 지금 모든 어부에게 재생 중!', 'good');
  try { Sound.unlock(); } catch (e) {}
  if (target === 'hack') { try { hackBgmApply(true); } catch (e) {} }
  else { try { adminBgmApply(); } catch (e) {} }
  showToast('🎵 음악 파일 업로드 완료! 「' + base + '」 전섭에 바로 재생!!', 'good');
}
function hackBgmDraft() {
  return normalizeBgm({
    on: $('hbgOn') ? $('hbgOn').classList.contains('on') : false,
    loop: $('hbgLoop') ? $('hbgLoop').classList.contains('on') : true,
    title: $('hbgTitle') ? $('hbgTitle').value : '',
    artist: $('hbgArtist') ? $('hbgArtist').value : '',
    url: $('hbgUrl') ? $('hbgUrl').value : '',
    youtube: $('hbgYoutube') ? $('hbgYoutube').value : '',
    volume: $('hbgVolume') ? $('hbgVolume').value : 55
  });
}
function renderHackBgmMsg() {
  const el = $('hbgMsg'); if (!el) return;
  const c = BGM.cfg, kind = BGM.sourceKind(c);
  if (BGM.previewing) { el.textContent = '🎧 미리듣기 중 — 멈추려면 「미리듣기」를 한 번 더 누르세요.'; return; }
  if (!c.on || kind === 'none') { el.textContent = '지금 전섭 BGM: ⏹ 꺼짐'; return; }
  el.textContent = '지금 전섭 BGM: 🎵 ' + (c.title || (kind === 'youtube' ? 'YouTube BGM' : '제목 없음')) + (c.artist ? ' — ' + c.artist : '') + ' · 볼륨 ' + c.volume + '%' + (c.loop !== false ? ' · 반복' : '') + (BGM.playing ? ' · 내 화면 재생 중' : (BGM.blocked ? ' · 내 화면은 첫 터치에 자동 재생' : ''));
}
function hackBgmFormSig() { return JSON.stringify([BGM.cfg.on, BGM.cfg.title, BGM.cfg.artist, BGM.cfg.url, BGM.cfg.youtube, BGM.cfg.volume, BGM.cfg.loop]); }
function renderHackBgmForm(force) {
  if (!$('hbgTitle')) return;
  const sig = hackBgmFormSig();
  if (!force && SCHED.hbgSig === sig) { renderHackBgmMsg(); return; }
  SCHED.hbgSig = sig;
  const c = BGM.cfg;
  const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
  set('hbgTitle', c.title || ''); set('hbgArtist', c.artist || ''); set('hbgUrl', c.url || ''); set('hbgYoutube', c.youtube || '');
  set('hbgVolume', c.volume);
  const vv = $('hbgVolVal'); if (vv) vv.textContent = (c.volume || 0) + '%';
  const onBtn = $('hbgOn'); if (onBtn) { onBtn.classList.toggle('on', !!c.on); onBtn.textContent = c.on ? '🟢 BGM 켜짐' : '⚪ BGM 켜기'; }
  const lb = $('hbgLoop'); if (lb) lb.classList.toggle('on', c.loop !== false);
  renderHackBgmMsg();
}
function hackBgmApply(auto) {
  const draft = hackBgmDraft(); const kind = BGM.sourceKind(draft);
  if (draft.on && kind === 'none') { showToast('🎵 BGM을 켜려면 직접 오디오 URL(https://…) 또는 YouTube 링크를 넣어 주세요.', 'warn'); return; }
  if (draft.url && !/^https?:\/\/\S+$/i.test(draft.url)) { showToast('🎵 오디오 URL은 https:// 로 시작하는 주소를 넣어 주세요.', 'warn'); return; }
  draft.updatedAt = Date.now();
  BGM.previewing = false;
  BGM.applyConfig(draft, { from: 'admin' });
  if (typeof renderAdminBgmForm === 'function') renderAdminBgmForm(true);
  renderHackBgmForm(true);
  globalPublish('bgm', { bgm: draft });
  try { Sound.adminHit(); } catch (e) {}
  if (!auto) showToast(draft.on ? '🎵 BGM을 적용했어요 — 접속한 모두에게 흘러나와요!' : '⏹ BGM을 껐어요.', draft.on ? 'good' : 'info');
}
function hackBgmStop() {
  const c = normalizeBgm(Object.assign({}, BGM.cfg, { on: false, updatedAt: Date.now() }));
  BGM.previewing = false;
  BGM.applyConfig(c, { from: 'admin' });
  if (typeof renderAdminBgmForm === 'function') renderAdminBgmForm(true);
  renderHackBgmForm(true);
  globalPublish('bgm', { bgm: c });
  try { Sound.ui(); } catch (e) {}
  showToast('⏹ 전섭 BGM을 중지했어요.', 'info');
}
function bindHackBgmEvents() {
  if (SCHED.hbgInited) return; SCHED.hbgInited = true;
  $('hbgOn').addEventListener('click', () => { const b = $('hbgOn'); b.classList.toggle('on'); b.textContent = b.classList.contains('on') ? '🟢 BGM 켜짐' : '⚪ BGM 켜기'; try { Sound.ui(); } catch (e) {} });
  $('hbgLoop').addEventListener('click', () => { $('hbgLoop').classList.toggle('on'); try { Sound.ui(); } catch (e) {} });
  $('hbgVolume').addEventListener('input', (e) => { setText('hbgVolVal', e.target.value + '%'); });
  $('hbgPreview').addEventListener('click', () => { try { Sound.unlock(); } catch (e) {} const on = BGM.previewToggle(hackBgmDraft()); setText('hbgPreview', on ? '⏹ 미리듣기 중지' : '🎧 미리듣기'); renderHackBgmMsg(); });
  $('hbgApply').addEventListener('click', () => { try { Sound.unlock(); } catch (e) {} setText('hbgPreview', '🎧 미리듣기'); hackBgmApply(false); });
  $('hbgStop').addEventListener('click', () => { setText('hbgPreview', '🎧 미리듣기'); hackBgmStop(); });
  $('hbgFile').addEventListener('change', () => { const inp = $('hbgFile'); const f = inp.files && inp.files[0]; if (f) bgmPickFile(f, 'hack'); try { inp.value = ''; } catch (e) {} });
  $('hbgTitle').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); try { Sound.unlock(); } catch (er) {} hackBgmApply(false); } });
}
function injectBgmUI() {
  /* 라이트 🎵 BGM 탭: 내 기기 파일 고르기 버튼 (URL 입력 바로 아래) */
  const urlInp = $('admBgmUrl');
  const row = urlInp && urlInp.closest ? urlInp.closest('.admin-inline') : null;
  if (row && row.parentNode && !$('admBgmFile')) {
    const wrap = document.createElement('div');
    wrap.className = 'admin-inline wrap bgm-file-row';
    wrap.innerHTML = '<label class="btn gold" for="admBgmFile">📁 내 기기에서 음악 파일 고르기</label>'
      + '<input class="bgm-file-input" id="admBgmFile" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.flac">'
      + '<span class="fine-note" id="admBgmUploadMsg">MP3 · M4A · OGG · WAV · 최대 ' + BGM_MAX_MB + 'MB — 고르면 전섭 저장소에 업로드 후 바로 전체 적용!</span>';
    row.parentNode.insertBefore(wrap, row.nextSibling);
    $('admBgmFile').addEventListener('change', () => { const inp = $('admBgmFile'); const f = inp.files && inp.files[0]; if (f) bgmPickFile(f, 'light'); try { inp.value = ''; } catch (e) {} });
  }
  /* ☢ 핵 패널: 🎵 BGM 탭 (파일 업로드 + URL + YouTube + 즉시 적용 + 전체 중지) */
  if (!$('htab-bgm')) {
    const hackTabs = document.querySelector('#hackModal .hack-tabs');
    const hackSheet = document.querySelector('#hackModal .hack-sheet');
    if (hackTabs && hackSheet) {
      const b = document.createElement('button');
      b.className = 'hack-tab'; b.type = 'button'; b.dataset.htab = 'bgm'; b.textContent = '🎵 BGM';
      b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('bgm'); });
      hackTabs.appendChild(b);
      const sec = document.createElement('section');
      sec.className = 'hack-pane'; sec.id = 'htab-bgm';
      sec.innerHTML = '<div class="hack-title">🎵 전섭 BGM (노래) <small>파일 업로드 · 직접 오디오 URL · YouTube — 접속한 모든 어부에게 같은 노래!</small></div>'
        + '<div class="hack-card">'
        + '<div class="hack-row"><button class="hack-btn" id="hbgOn" type="button">⚪ BGM 켜기</button><button class="hack-btn on" id="hbgLoop" type="button">🔁 한 곡 반복</button></div>'
        + '<div class="hack-row"><input id="hbgTitle" class="hack-input" type="text" maxlength="60" placeholder="곡 제목 (비우면 파일명 자동)" style="flex:1;min-width:150px"><input id="hbgArtist" class="hack-input" type="text" maxlength="40" placeholder="아티스트 (선택)" style="width:140px"></div>'
        + '<div class="hack-row"><input id="hbgUrl" class="hack-input" type="url" maxlength="500" placeholder="직접 오디오 URL — https://…mp3 / .ogg / .wav" autocomplete="off" style="flex:1;min-width:180px"></div>'
        + '<div class="hack-row"><input id="hbgYoutube" class="hack-input" type="text" maxlength="300" placeholder="YouTube 링크 또는 영상 ID (선택)" autocomplete="off" style="flex:1;min-width:180px"></div>'
        + '<div class="hack-row"><span class="hack-note">기본 볼륨 <b id="hbgVolVal">55%</b></span><input id="hbgVolume" type="range" min="0" max="100" value="55" aria-label="기본 볼륨" style="flex:1;min-width:120px"></div>'
        + '<div class="hack-row"><label class="hack-btn gold hbg-file-btn" for="hbgFile">📁 내 기기에서 음악 파일 고르기</label><input id="hbgFile" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.flac"></div>'
        + '<p class="hack-note" id="hbgUploadMsg">MP3 · M4A · OGG · WAV 파일을 고르면 전섭 전용 저장소(fishing-bgm)에 올라가고 바로 전체 적용돼요 (최대 ' + BGM_MAX_MB + 'MB).</p>'
        + '<div class="hack-row"><button class="hack-btn" id="hbgPreview" type="button">🎧 미리듣기</button><button class="hack-btn primary" id="hbgApply" type="button">🎵 즉시 전체 적용</button><button class="hack-btn danger" id="hbgStop" type="button">⏹ 전체 중지</button></div>'
        + '<p class="hack-note" id="hbgMsg">지금 전섭 BGM: ⏹ 꺼짐</p>'
        + '</div>';
      hackSheet.appendChild(sec);
      bindHackBgmEvents();
    }
  }
  renderHackBgmForm(true);
}

/* ---------------- ⚡ 어뷰즈 순서 '대기' 스텝 보강 ---------------- */
function seqWaitLabel(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  if (sec < 60) return sec + '초';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h > 0) return h + '시간' + (m ? ' ' + m + '분' : '') + (s ? ' ' + s + '초' : '');
  return m + '분' + (s ? ' ' + s + '초' : '');
}
function hardenSeqWait() {
  if (typeof seqSleep === 'function' && !window.__seqSleepHardened) {
    window.__seqSleepHardened = true;
    const _origSleep = seqSleep;
    window.seqSleep = seqSleep = function (ms, token) {
      let n = Number(ms); if (!isFinite(n) || n < 0) n = 0;
      return _origSleep(n, token);
    };
  }
  if (typeof execSeqStep === 'function' && !window.__seqWaitWrapped) {
    window.__seqWaitWrapped = true;
    const _origExec = execSeqStep;
    window.execSeqStep = execSeqStep = async function (step, token) {
      if (step && step.type === 'wait') {
        const raw = step.seconds != null ? step.seconds : (step.waitSec != null ? step.waitSec : step.sec);
        const sec = clamp(Math.round(Number(raw) || 1), 1, 2147483);
        const alive = () => !SEQ.abort && token === SEQ.token;
        seqLogLine('   ⏳ ' + seqWaitLabel(sec) + ' (' + sec + '초) 대기…', 'dim');
        const t0 = Date.now();
        const iv = setInterval(() => {
          if (!alive()) { clearInterval(iv); return; }
          const left = Math.max(0, Math.ceil((sec * 1000 - (Date.now() - t0)) / 1000));
          setText('seqRunStatus', '⏳ 대기 중… ' + seqWaitLabel(left) + ' 남음');
        }, 250);
        await seqSleep(sec * 1000, token);
        clearInterval(iv);
        if (alive()) { seqLogLine('   ⏳ ' + seqWaitLabel(sec) + ' 대기 완료', 'ok'); updateSeqRunUI(); }
        return;
      }
      return _origExec(step, token);
    };
  }
}

/* ---------------- 초기화 ---------------- */
function initEventSched() {
  if (SCHED.inited) return;
  SCHED.inited = true;
  injectEventFx();
  injectSchedUI();
  injectBgmUI();
  hardenSeqWait();
  try {
    if (typeof BGM !== 'undefined' && BGM && typeof BGM.renderUI === 'function' && !BGM.__uiWrapped) {
      BGM.__uiWrapped = true;
      const origUI = BGM.renderUI.bind(BGM);
      BGM.renderUI = function () { origUI(); try { renderHackBgmForm(false); if (typeof renderAdminBgmMsg === 'function') renderAdminBgmMsg(); } catch (e) {} };
    }
  } catch (e) {}
  syncServerTime();
  SCHED.syncAt = Date.now();
  setInterval(() => { try { updateEventSched(Date.now()); } catch (e) {} }, 400);
  renderSchedPanel();
  updateEventSched(Date.now());
}
