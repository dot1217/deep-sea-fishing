'use strict';
/* ============================================================
   전설의 심해 낚시 v3.5.1 — dsf_19.js (dsf_18 뒤에 로드)
   🕹️ 게임 미니게임 — 핵 전용 미션 챌린지 (기본 OFF · 전섭 동시 진행)
   · 내가 정한 제한 시간 동안 내가 고른 여러 목표들을 달성하면 보상 코인!
   · 전파: 기존 허용 kind 'notice' + payload { mission:true, msSpec } (DB 스키마 변경 없음)
   · 플레이어 화면: 상단 실시간 미션 카드 (남은 시간 + 목표 진행도 바)
   ============================================================ */

const MS_DEFS = [
  ['fish', '🐟 물고기', 5, '마리 얻기'],
  ['rare', '✨ 희귀 이상', 2, '마리 얻기'],
  ['legend', '🌟 전설 이상', 1, '마리 얻기'],
  ['mythic', '💎 신화 이상', 1, '마리 얻기'],
  ['specific', '🎯 특정 물고기', 1, '마리 얻기'],
  ['coins', '🪙 코인', 50000, '모으기'],
  ['release', '🫧 물고기', 2, '마리 놓아주기'],
  ['chest', '🎁 선물상자(보물상자)', 1, '개 받기'],
  ['succ', '🌊 콤보/성공', 5, '회 (릴링 성공)']
];
const MS_DUR_OPTS = [30, 60, 180, 300];
const MS_CFG_KEY = 'dsf_mission_cfg_v1';
const MS = { active: false, done: false, spec: null, prog: {}, endsAt: 0, tick: null, hideAt: 0 };
let MS_DUR = 60;

function msDurLabel(s) { s = Number(s) || 0; return s >= 60 && s % 60 === 0 ? ((s / 60) + '분') : (s + '초'); }

/* ---------- 플레이어 미션 카드 ---------- */
function msCard() {
  let el = $('msCard');
  if (!el) {
    el = document.createElement('div'); el.id = 'msCard'; el.className = 'ms-card'; el.hidden = true;
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="ms-head"><span>🕹️ 게임 미니게임</span><b id="msTime">00:00</b></div><div class="ms-goals" id="msGoals"></div>';
    document.body.appendChild(el);
  }
  return el;
}
function msGoalRows(spec) {
  return (spec.goals || []).map((g) => {
    const d = MS_DEFS.find((x) => x[0] === g.k); if (!d) return '';
    const nm = g.k === 'specific' ? ('🎯 ' + ((FISH_MAP[g.fishId] || {}).name || '특정 물고기') + ' ' + g.n + '마리') : (d[1] + ' ' + fmt(g.n) + ' ' + d[3]);
    const cur = Math.min(g.n, Math.round(MS.prog[g.k] || 0));
    const pct = clamp((cur / Math.max(1, g.n)) * 100, 0, 100);
    const ok = cur >= g.n;
    return '<div class="ms-row' + (ok ? ' ok' : '') + '" data-msgrow="' + g.k + '"><span class="ms-lbl">' + esc(nm) + '</span><span class="ms-bar"><i style="width:' + pct + '%"></i></span><b>' + (ok ? '✅' : cur + '/' + g.n) + '</b></div>';
  }).join('');
}
function msStopLocalQuiet() {
  if (MS.tick) { clearInterval(MS.tick); MS.tick = null; }
  MS.active = false; MS.done = false; MS.spec = null; MS.prog = {};
  const el = $('msCard'); if (el) { el.hidden = true; el.classList.remove('done', 'fail'); }
}
function msStartLocal(spec, opts) {
  if (!spec || !Array.isArray(spec.goals) || !spec.goals.length) return;
  if (MS.active && MS.spec && MS.spec.id === spec.id) return;
  const dur = clamp(Math.round(Number(spec.dur) || 60), 5, 3600);
  spec = Object.assign({}, spec, { dur });
  const startedAt = Number(spec.startedAt) || Date.now();
  const endsAt = startedAt + dur * 1000;
  if (endsAt - Date.now() < 1200) return; /* 이미 끝난(오래된) 미션 이벤트는 무시 */
  msStopLocalQuiet();
  MS.active = true; MS.done = false; MS.spec = spec; MS.prog = {};
  spec.goals.forEach((g) => { MS.prog[g.k] = 0; });
  MS.endsAt = endsAt;
  const el = msCard(); el.hidden = false; el.classList.remove('done', 'fail');
  $('msGoals').innerHTML = msGoalRows(spec);
  msTimeTick();
  MS.tick = setInterval(msTimeTick, 250);
  try { Sound.spawnAlert && Sound.spawnAlert('legendary'); } catch (e) {}
  showToast('🕹️ 게임 미니게임 시작! ' + msDurLabel(dur) + ' 동안 모든 목표를 달성하세요!', 'good');
  addFeed('🕹️ <b>게임 미니게임 시작!</b> ' + msDurLabel(dur) + ' · 목표 ' + spec.goals.length + '개 · 보상 ' + fmt(spec.reward || 0) + '🪙');
  if (!opts || !opts.remote) try { Sound.ui(); } catch (e) {}
}
function msTimeTick() {
  if (!MS.spec) return;
  const tm = $('msTime');
  const rem = Math.max(0, Math.ceil((MS.endsAt - Date.now()) / 1000));
  if (tm) { const m = Math.floor(rem / 60), s = rem % 60; tm.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
  if (MS.done) {
    if (Date.now() >= MS.hideAt) msStopLocalQuiet();
    return;
  }
  if (rem <= 0) msFail();
}
function msBump(k, n) {
  if (!MS.active || MS.done || !MS.spec || !MS.spec.goals.some((g) => g.k === k)) return;
  MS.prog[k] = (MS.prog[k] || 0) + (n == null ? 1 : Math.max(0, Number(n) || 0));
  const rows = $('msGoals'); if (rows) rows.innerHTML = msGoalRows(MS.spec);
  if (MS.spec.goals.every((g) => (MS.prog[g.k] || 0) >= g.n)) msClear();
}
function msClear() {
  if (MS.done || !MS.spec) return;
  MS.done = true;
  const rw = Math.max(0, Math.round(Number(MS.spec.reward) || 0));
  try { startFlash('gold'); triggerShake(8); if (Sound.gift) Sound.gift(); if (Sound.coin) Sound.coin(); } catch (e) {}
  showToast('🎉 미션 클리어! +' + fmt(rw) + '🪙', 'good');
  addFeed('🎉 <b>게임 미니게임 클리어!</b> ' + esc(state.name || '어부') + ' +' + fmt(rw) + '🪙');
  const el = $('msCard'); if (el) { el.classList.add('done'); const g = $('msGoals'); if (g) g.innerHTML = '<div class="ms-end win">🎉 미션 클리어! +' + fmt(rw) + '🪙</div>'; }
  MS.hideAt = Date.now() + 5000;
  if (rw > 0) { try { addCoins(rw, 'mission'); } catch (e) {} }
}
function msFail() {
  if (MS.done || !MS.spec) return;
  MS.done = true;
  try { if (Sound.fail) Sound.fail(); } catch (e) {}
  showToast('⏰ 시간 종료! 미션 실패…', 'warn');
  addFeed('⏰ <b>게임 미니게임 시간 종료!</b> 목표를 다 달성하지 못했어요.');
  const el = $('msCard'); if (el) { el.classList.add('fail'); const g = $('msGoals'); if (g) g.innerHTML = '<div class="ms-end lose">⏰ 시간 종료! 미션 실패</div>'; }
  MS.hideAt = Date.now() + 3500;
}

/* ---------- 전파(전섭 · 방) ---------- */
function msSend(payload) {
  try {
    if (MP.status === 'host') broadcastEvent(Object.assign({ type: 'notice', from: payload.sender }, payload));
    else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: Object.assign({ kind: 'notice', from: payload.sender }, payload) });
    globalPublish('notice', payload);
  } catch (e) {}
}
function msOnRemote(payload, from) {
  if (!payload) return false;
  if (payload.missionStop) { msStopLocalQuiet(); return true; }
  if (payload.msSpec) { msStartLocal(payload.msSpec, { remote: true, from: from || '전섭 어드민' }); return true; }
  return true;
}
const _msPrevHandleEvent = window.handleEvent;
window.handleEvent = function (event) {
  if (event && event.type === 'notice' && event.mission) return msOnRemote(event, event.from);
  return _msPrevHandleEvent.apply(this, arguments);
};
const _msPrevRelay = window.hostHandleAdminRelay;
window.hostHandleAdminRelay = function (payload, fromPid) {
  if (payload && payload.kind === 'notice' && payload.mission) {
    const fromName = (ROOM.players[fromPid] && ROOM.players[fromPid].name) || state.name || '어드민';
    if (payload.missionStop) broadcastEvent({ type: 'notice', mission: true, missionStop: true, from: fromName });
    else broadcastEvent({ type: 'notice', mission: true, msSpec: payload.msSpec, from: fromName });
    return;
  }
  return _msPrevRelay.apply(this, arguments);
};
if (typeof GLOBAL !== 'undefined' && GLOBAL && typeof GLOBAL.applyGlobal === 'function' && !GLOBAL._msWrapped) {
  const _msPrevApply = GLOBAL.applyGlobal;
  GLOBAL.applyGlobal = function (kind, p, opts) {
    if (kind === 'notice' && p && p.mission) { msOnRemote(p, p.sender || p.from || '전섭 어드민'); return; }
    return _msPrevApply.apply(this, arguments);
  };
  GLOBAL._msWrapped = true;
}

/* ---------- 진행도 훅 (낚시·보물상자·코인·놓아주기) ---------- */
try {
  const _msOrigRecordCatch = recordCatch;
  recordCatch = function (fish) {
    const r = _msOrigRecordCatch.apply(this, arguments);
    try {
      if (MS.active && !MS.done && fish && fish.sp) {
        const rar = fish.rarity || fish.sp.rarity;
        const idx = RARITY_ORDER.indexOf(rar);
        msBump('fish', 1);
        if (idx >= RARITY_ORDER.indexOf('rare')) msBump('rare', 1);
        if (idx >= RARITY_ORDER.indexOf('legendary')) msBump('legend', 1);
        if (idx >= RARITY_ORDER.indexOf('mythic')) msBump('mythic', 1);
        const sg = (MS.spec.goals || []).find((g) => g.k === 'specific');
        if (sg && fish.sp.id === sg.fishId) msBump('specific', 1);
      }
    } catch (e) {}
    return r;
  };
  const _msOrigFinishCatch = finishCatch;
  finishCatch = function () {
    const f = GAME.fish, isChest = !!(f && f.isChest);
    const r = _msOrigFinishCatch.apply(this, arguments);
    try { if (MS.active && !MS.done && f && !isChest) msBump('succ', 1); } catch (e) {}
    return r;
  };
  const _msOrigOpenChest = openTreasureChest;
  openTreasureChest = function () {
    const r = _msOrigOpenChest.apply(this, arguments);
    try { if (MS.active && !MS.done) msBump('chest', 1); } catch (e) {}
    return r;
  };
  const _msOrigAddCoins = addCoins;
  addCoins = function (amount, reason) {
    const r = _msOrigAddCoins.apply(this, arguments);
    try { if (MS.active && !MS.done && reason !== 'mission' && Number(amount) > 0) msBump('coins', Math.round(Number(amount))); } catch (e) {}
    return r;
  };
  const _msOrigResolveCatch = window.resolveCatch;
  window.resolveCatch = function (action) {
    const r = _msOrigResolveCatch.apply(this, arguments);
    try { if (MS.active && !MS.done && action === 'release') msBump('release', 1); } catch (e) {}
    return r;
  };
  const _msOrigReleaseHold = releaseHoldItemV35;
  releaseHoldItemV35 = function (index) {
    const before = (state.hold || []).length;
    const r = _msOrigReleaseHold.apply(this, arguments);
    try { if (MS.active && !MS.done && (state.hold || []).length < before) msBump('release', 1); } catch (e) {}
    return r;
  };
} catch (e) { console.warn('[MS] hooks', e); }

/* ---------- 핵 패널 🕹️ 게임 미니게임 탭 ---------- */
function msSaveCfg(spec) {
  try {
    const cfg = { dur: spec ? spec.dur : MS_DUR, reward: Number(($('msReward') || {}).value) || 50000, fishId: ($('msFishSel') || {}).value || '', goals: [] };
    document.querySelectorAll('#htab-mission [data-msg]').forEach((ch) => {
      if (!ch.checked) return;
      const num = document.querySelector('#htab-mission [data-msn="' + ch.dataset.msg + '"]');
      cfg.goals.push({ k: ch.dataset.msg, n: Number(num && num.value) || 1 });
    });
    localStorage.setItem(MS_CFG_KEY, JSON.stringify(cfg));
  } catch (e) {}
}
function msLoadCfg() {
  try {
    const raw = localStorage.getItem(MS_CFG_KEY); if (!raw) return;
    const c = JSON.parse(raw); if (!c) return;
    if (c.dur >= 5) MS_DUR = clamp(Math.round(c.dur), 5, 3600);
    const rw = $('msReward'); if (rw && c.reward != null) rw.value = String(c.reward);
    const fs = $('msFishSel'); if (fs && c.fishId && FISH_MAP[c.fishId]) fs.value = c.fishId;
    (c.goals || []).forEach((g) => {
      const ch = document.querySelector('#htab-mission [data-msg="' + g.k + '"]'); if (!ch) return;
      ch.checked = true;
      const num = document.querySelector('#htab-mission [data-msn="' + g.k + '"]'); if (num && g.n) num.value = String(g.n);
    });
  } catch (e) {}
}
function msRenderDurUI() {
  document.querySelectorAll('#htab-mission [data-msdur]').forEach((b) => b.classList.toggle('on', Number(b.dataset.msdur) === MS_DUR));
  const inp = $('msDurCustom'); if (inp && document.activeElement !== inp) inp.value = MS_DUR_OPTS.includes(MS_DUR) ? '' : String(MS_DUR);
  const st = $('msDurState'); if (st) st.textContent = '⏱ ' + msDurLabel(MS_DUR) + ' (' + MS_DUR + '초)';
  const cur = $('msState'); if (cur) cur.textContent = MS.active ? ('▶ 진행 중 · ' + msDurLabel(MS.spec.dur) + ' · 목표 ' + MS.spec.goals.length + '개') : '대기 중 — 기본 OFF';
}
function msBuildSpec() {
  const goals = [];
  document.querySelectorAll('#htab-mission [data-msg]').forEach((ch) => {
    const k = ch.dataset.msg; if (!ch.checked) return;
    const num = document.querySelector('#htab-mission [data-msn="' + k + '"]');
    const n = clamp(Math.round(Number(num && num.value) || 0) || 1, 1, k === 'coins' ? 100000000 : 99999);
    const g = { k, n };
    if (k === 'specific') g.fishId = ($('msFishSel') && $('msFishSel').value) || '';
    goals.push(g);
  });
  const reward = clamp(Math.round(Number(($('msReward') || {}).value) || 0), 0, 100000000);
  return { id: 'ms_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6), dur: MS_DUR, reward, goals, startedAt: Date.now(), by: (state.name || '어드민') };
}
function msStartAll() {
  try { Sound.unlock(); } catch (e) {}
  const spec = msBuildSpec();
  if (!spec.goals.length) { showToast('🕹️ 목표를 하나 이상 체크해 주세요!', 'warn'); return; }
  if (spec.goals.some((g) => g.k === 'specific' && !g.fishId)) { showToast('🎯 특정 물고기를 먼저 선택해 주세요!', 'warn'); return; }
  msSaveCfg(spec);
  msStartLocal(spec, { local: true });
  msSend({ mission: true, msSpec: spec, sender: (state.name || '어드민') });
  msRenderDurUI();
}
function msStopAll() {
  msStopLocalQuiet();
  msSend({ mission: true, missionStop: true, sender: (state.name || '어드민') });
  msRenderDurUI();
  showToast('⏹ 게임 미니게임을 중단했어요.', 'info');
}
function msInjectTab() {
  const tabs = document.querySelector('#hackModal .hack-tabs'), sheet = document.querySelector('#hackModal .hack-sheet');
  if (!tabs || !sheet) return;
  if (!$('htab-mission')) {
    const b = document.createElement('button'); b.className = 'hack-tab'; b.type = 'button'; b.dataset.htab = 'mission'; b.textContent = '🕹️ 게임 미니게임';
    b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('mission'); });
    tabs.appendChild(b);
    const fishOpts = '<option value="">— 물고기 선택 —</option>' + FISH.map((f) => '<option value="' + f.id + '">' + rarityMeta(f.rarity).label + ' · ' + esc(f.name) + '</option>').join('');
    const goalRows = MS_DEFS.map((d) => {
      const inp = '<input type="number" class="hack-input ms-num" data-msn="' + d[0] + '" min="1" max="99999999" value="' + d[2] + '" aria-label="' + d[0] + ' 목표 수량">';
      const fishSel = d[0] === 'specific' ? '<select id="msFishSel" class="hack-input" aria-label="특정 물고기 선택" style="max-width:160px">' + fishOpts + '</select>' : '';
      return '<label class="ms-def"><input type="checkbox" data-msg="' + d[0] + '"><span class="ms-def-l">' + fishSel + d[1] + ' ' + inp + ' ' + d[3] + '</span></label>';
    }).join('');
    const sec = document.createElement('section'); sec.className = 'hack-pane'; sec.id = 'htab-mission';
    sec.innerHTML = '<div class="hack-title">🕹️ 게임 미니게임 <small>핵 전용 · 기본 OFF — 내가 정한 시간 동안 여러 목표를 달성하면 보상 코인! 전섭 동시 진행</small></div>'
      + '<div class="hack-card">'
      + '<div class="hack-row"><span class="hack-chip">⏱ 제한 시간</span>' + MS_DUR_OPTS.map((s) => '<button type="button" class="hack-btn" data-msdur="' + s + '">' + msDurLabel(s) + '</button>').join('')
      + '<input id="msDurCustom" class="hack-input" type="number" min="10" max="3600" step="10" placeholder="직접 입력(초)" style="width:130px" aria-label="제한 시간 직접 입력(초)"><span class="hack-note" id="msDurState"></span></div>'
      + '<div class="ms-defs">' + goalRows + '</div>'
      + '<div class="hack-row" style="margin-top:8px"><span class="hack-chip">🪙 클리어 보상</span><input id="msReward" class="hack-input" type="number" min="0" max="100000000" step="1000" value="50000" style="width:140px" aria-label="클리어 보상 코인"> 🪙</div>'
      + '<div class="hack-row"><button type="button" class="hack-btn gold" id="msStartBtn">▶ 전섭 미션 시작</button><button type="button" class="hack-btn danger" id="msStopBtn">⏹ 중단</button><span class="hack-note" id="msState"></span></div>'
      + '</div>';
    sheet.appendChild(sec);
    sec.querySelectorAll('[data-msdur]').forEach((btn) => btn.addEventListener('click', () => { MS_DUR = Number(btn.dataset.msdur) || 60; try { Sound.ui(); } catch (e) {} msRenderDurUI(); msSaveCfg(null); }));
    const dc = $('msDurCustom');
    if (dc) dc.addEventListener('change', () => { const v = clamp(Math.round(Number(dc.value) || 0), 10, 3600); if (v) MS_DUR = v; msRenderDurUI(); msSaveCfg(null); });
    $('msStartBtn').addEventListener('click', msStartAll);
    $('msStopBtn').addEventListener('click', msStopAll);
    sec.addEventListener('change', () => msSaveCfg(null));
    msLoadCfg();
    msRenderDurUI();
  }
  const _prevSwitch = window.switchHackTab;
  if (_prevSwitch && !_prevSwitch._ms) {
    const wrapped = function (tab) {
      if (tab === 'mission') {
        HACK.tab = 'mission';
        document.querySelectorAll('.hack-tab').forEach((b) => b.classList.toggle('on', b.dataset.htab === 'mission'));
        document.querySelectorAll('.hack-pane').forEach((p) => p.classList.toggle('on', p.id === 'htab-mission'));
        try { if (typeof restoreLightPanesToAdmin === 'function') restoreLightPanesToAdmin(); } catch (e) {}
        try { msRenderDurUI(); } catch (e) {}
        return;
      }
      return _prevSwitch.apply(this, arguments);
    };
    wrapped._ms = true;
    window.switchHackTab = wrapped;
  }
}
window.msStartAll = msStartAll;
window.msStopAll = msStopAll;

function initMSv351() {
  try { msInjectTab(); } catch (e) { console.warn('[MS] init', e); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { initMSv351(); } catch (e) {} });
else { try { initMSv351(); } catch (e) {} }
