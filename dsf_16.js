'use strict';
/* ============================================================
   전설의 심해 낚시 v3.5 — 코어 확장
   1) 🎣 로블록스 Fisch식 릴링 미니게임 (잡기 막대 + 물고기 마커 · 진행도 ↔ 수심 연동)
   2) 🫧 물고기 놓아주기 (포획 팝업 + 보관함)
   3) 📢 공지 발송 · 전송 후 자동 삭제 토글 · 최상위 레이어(z-index) · 핵 🛠️ 라이트 전체 탭 전환 수정
   4) ☁ 저장된 어드밴즈 순서 클라우드 동기화 (abuse JSONB additive · 12KB 한도 내)
   5) ⏱ 이벤트 스케줄러 — ⏱ 일반 카운트다운(countdown) · 🎮 미니게임 시작(minigame) 타입
   ============================================================ */

/* ================= 0. 최상위 공지/토스트/글로벌 레이어 ================= */
(function v35TopLayers() {
  try {
    const move = (id) => { const el = $(id); if (el && el.parentNode !== document.body) document.body.appendChild(el); };
    move('noticeBanner'); move('toastStack');
    if (typeof window.showGlobalMsgBanner === 'function' && !window.showGlobalMsgBanner._v35) {
      const orig = window.showGlobalMsgBanner;
      const wrapped = function () {
        const r = orig.apply(this, arguments);
        try { const el = $('globalMsgBar'); if (el && el.parentNode !== document.body) document.body.appendChild(el); } catch (e) {}
        return r;
      };
      wrapped._v35 = true;
      window.showGlobalMsgBanner = wrapped;
    }
  } catch (e) {}
})();

/* ================= 1. 🎣 Fisch 릴링 미니게임 ================= */
const FISCH_V35_RARITY = {
  common: { speed: 0.26, turnMin: 1.1, turnMax: 2.2, burst: 1.34 },
  rare: { speed: 0.31, turnMin: 0.95, turnMax: 1.9, burst: 1.42 },
  epic: { speed: 0.37, turnMin: 0.8, turnMax: 1.6, burst: 1.5 },
  legendary: { speed: 0.44, turnMin: 0.68, turnMax: 1.35, burst: 1.58 },
  mythic: { speed: 0.51, turnMin: 0.58, turnMax: 1.15, burst: 1.66 },
  divine: { speed: 0.59, turnMin: 0.48, turnMax: 0.98, burst: 1.74 },
  cosmic: { speed: 0.66, turnMin: 0.42, turnMax: 0.86, burst: 1.82 },
  celestial: { speed: 0.73, turnMin: 0.36, turnMax: 0.76, burst: 1.9 },
  eternal: { speed: 0.8, turnMin: 0.3, turnMax: 0.66, burst: 2.0 },
  omega: { speed: 0.9, turnMin: 0.24, turnMax: 0.55, burst: 2.15 },
  boss: { speed: 0.5, turnMin: 0.6, turnMax: 1.2, burst: 1.5 }
};
const FISCH_V35_START = 0.18;

const _v35OrigStartFight = window.startFight;
window.startFight = function (perfect) {
  const ret = _v35OrigStartFight.apply(this, arguments);
  const f = GAME.fight, fish = GAME.fish;
  if (!f || !fish || !fish.sp) return ret;
  try {
    const rar = fish.rarity || fish.sp.rarity || 'common';
    const idx = Math.max(0, RARITY_ORDER.indexOf(rar));
    const d = FISCH_V35_RARITY[rar] || FISCH_V35_RARITY.common;
    const rodP = (typeof rodPower === 'function') ? rodPower() : 1;
    const god = !!(typeof ABUSE !== 'undefined' && ABUSE.godLine);
    /* 🌊 v3.5.2 얕은 수심 보정: zone 3(심연 해구) 어종이 500m보다 얕게 걸렸을 때만 ease<1 (110m→0.25). 500m 이상·zone 0~2는 ease=1 그대로. */
    const ease = (typeof shallowWaterEase === 'function') ? shallowWaterEase(fish, GAME.castTargetDepth) : 1;
    const soft = 1 - ease;
    let barW = clamp((0.135 + rodP * 0.082) * (1 + soft * 0.2), 0.15, 0.34);
    if (god) barW = Math.min(0.42, barW * 1.35);
    const sp0 = FISCH_V35_START;
    f.fisch = true;
    f.startProg = sp0;
    f.startDepth = (GAME.castTargetDepth || 0) / (1 - sp0);
    f.progress = sp0;
    f.tension = 0; f.dash = false; f.dashUntil = 0; f.nextDashAt = 0;
    f.barW = barW; f.barPos = 0.5; f.barVel = 0;
    f.barMax = 0.95 + Math.min(0.35, (rodP - 1) * 0.28);
    f.barResp = 7.5 + Math.min(4, (rodP - 1) * 3.2) + (god ? 3 : 0);
    f.fishPos = rnd(0.12, 0.88); f.fishDir = Math.random() < 0.5 ? -1 : 1;
    f.fishSpeed = d.speed * (0.94 + (Number(fish.sp.speed) || 1) * 0.06) * (1 - soft * 0.45);
    f.turnMin = d.turnMin; f.turnMax = d.turnMax; f.burst = d.burst;
    /* updateFight(now)의 now는 mainLoop의 Date.now() 기준(ms) — 동일 시계로 맞춤 */
    f.nextTurnAt = Date.now() + Math.max(650, rnd(d.turnMin, d.turnMax) * 1000);
    f.burstUntil = 0; f.aligned = false; f._alignedPrev = false;
    f.catchRate = 0.165 * upgReelMul() * rodP * (1 + soft * 0.8);
    f.dropRate = (god ? 0 : (0.05 + idx * 0.0055)) * ease;
    f.shallowEase = ease;
    f.combo = 0; f.god = god;
    f.lastBubbleAt = 0; f.lastSinkFxAt = 0; f.lastSinkSfxAt = 0; f.lastClickAt = 0; f.lastCatchFxAt = 0;
    GAME.lureDepth = f.startDepth * (1 - f.progress);
  } catch (e) {}
  return ret;
};

function fischEscapeV35() {
  const fish = GAME.fish;
  const spawnId = fish && fish.isSpawn ? fish.spawnId : null;
  if (spawnId && typeof spawnReleaseMine === 'function') { try { spawnReleaseMine(spawnId); } catch (e) {} }
  try { Sound.fail(); } catch (e) {}
  try { vibrate([30, 40, 30]); } catch (e) {}
  const lx = GAME.lureX || myLureX(), ly = depthToY(GAME.lureDepth);
  addFloatText(lx, ly - 22, '💨 놓쳤다!', '#ffb0b8', 24);
  addBurst(lx, ly, 18, ['#bff4ff', '#ffffff', '#8fd7ea'], { minSpeed: 40, maxSpeed: 160, gravity: -30, minLife: 0.4, maxLife: 0.9, type: 'circle' });
  const nm = (fish && fish.sp) ? fish.sp.name : '물고기';
  state.stats.escapes = (state.stats.escapes || 0) + 1;
  saveGame();
  showToast('💨 놓쳤다! ' + nm + '이(가) 심해로 도망갔어요!', 'bad');
  addFeed('💨 <b>' + esc(nm) + '</b>을(를) 놓쳤어요… 심해로 도망갔어요.');
  resetToIdle();
}

const _v35OrigUpdateFight = window.updateFight;
window.updateFight = function (now, dt) {
  const f = GAME.fight, fish = GAME.fish;
  if (!f || !fish) return;
  if (!f.fisch) return _v35OrigUpdateFight.apply(this, arguments);
  dt = Math.min(0.05, Number(dt) || 0.016);
  /* 잡기 막대: 누르면 오른쪽 가속, 떼면 왼쪽 가속 (관성 O) */
  const target = f.reel ? f.barMax : -f.barMax;
  f.barVel += (target - f.barVel) * (1 - Math.exp(-dt * f.barResp));
  f.barPos += f.barVel * dt;
  const half = f.barW / 2;
  if (f.barPos < half) { f.barPos = half; if (f.barVel < 0) f.barVel = 0; }
  if (f.barPos > 1 - half) { f.barPos = 1 - half; if (f.barVel > 0) f.barVel = 0; }
  /* 물고기 마커: 등급이 높을수록 빠르고 자주 급선회 */
  /* 시계 안전장치: nextTurnAt이 비정상(NaN·다른 시계 기준으로 너무 먼 미래)이면 현재 now 기준으로 재설정 */
  if (!Number.isFinite(f.nextTurnAt) || f.nextTurnAt > now + 60000) f.nextTurnAt = now + Math.max(650, rnd(f.turnMin, f.turnMax) * 1000);
  const burst = now < (f.burstUntil || 0) ? f.burst : 1;
  f.fishPos += f.fishDir * f.fishSpeed * burst * dt;
  let bounced = false;
  if (f.fishPos <= 0.018) { f.fishPos = 0.018; if (f.fishDir < 0) { f.fishDir = 1; bounced = true; } }
  if (f.fishPos >= 0.982) { f.fishPos = 0.982; if (f.fishDir > 0) { f.fishDir = -1; bounced = true; } }
  /* 벽에 튕기면 최소 650ms는 벽에서 떨어져 헤엄치도록 다음 급선회를 ms 단위로 연기 (× 1000 누락 버그 수정) */
  if (bounced) { f.burstUntil = now + 240; if (f.nextTurnAt < now + 650) f.nextTurnAt = now + Math.max(650, rnd(0.5, 1.0) * (f.turnMin + f.turnMax) * 1000); }
  if (now >= f.nextTurnAt) {
    f.fishDir = -f.fishDir; /* 반대 방향 급선회! */
    f.burstUntil = now + Math.round(rnd(190, 330) * (0.65 + f.burst * 0.35));
    f.nextTurnAt = now + rnd(f.turnMin, f.turnMax) * 1000;
    if (now - (f.lastTurnFxAt || 0) > 420) {
      f.lastTurnFxAt = now;
      const lx0 = GAME.lureX || myLureX(), ly0 = depthToY(GAME.lureDepth);
      addFloatText(lx0 + 18, ly0 - 18, '↩ 급선회!', '#ffd166', 14);
    }
  }
  const aligned = Math.abs(f.fishPos - f.barPos) <= half + 0.004;
  const was = !!f._alignedPrev;
  const lx = GAME.lureX || myLureX(), ly = depthToY(GAME.lureDepth);
  if (aligned) {
    const rate = f.catchRate * (1 + Math.min(0.3, f.combo * 0.02));
    f.progress = clamp(f.progress + rate * dt, 0, 1);
    f.combo = Math.min(12, f.combo + dt * 2.2);
    if (!was && now - (f.lastCatchFxAt || 0) > 240) {
      f.lastCatchFxAt = now;
      addFloatText(lx, ly - 20, '✨ 잡았다! 끌어올려!', '#ffe066', 16);
    }
    if (now - (f.lastBubbleAt || 0) > 110) {
      f.lastBubbleAt = now;
      addBurst(lx - 10, ly + 4, 2, ['#bff4ff', '#ffffff', fish.sp.c2 || '#fff'], { minSpeed: 8, maxSpeed: 40, gravity: -55, minLife: 0.35, maxLife: 0.8, minSize: 1, maxSize: 2.8, type: 'circle' });
    }
    if (now - (f.lastClickAt || 0) > 95) { f.lastClickAt = now; try { Sound.reelClick(); } catch (e) {} }
  } else {
    f.combo = 0;
    if (!f.god) f.progress = Math.max(0, f.progress - f.dropRate * dt);
    if (f.progress <= 0 && !f.god) { f.progress = 0; GAME.lureDepth = f.startDepth; fischEscapeV35(); return; }
    if (now - (f.lastSinkFxAt || 0) > 650) {
      f.lastSinkFxAt = now;
      addFloatText(lx + 24, ly - 6, '💨 가라앉는 중…', '#9fd8ea', 14);
      addBurst(lx, ly, 4, ['#bff4ff', '#ffffff'], { minSpeed: 8, maxSpeed: 42, gravity: -36, minLife: 0.4, maxLife: 0.9, type: 'circle' });
    }
    if (now - (f.lastSinkSfxAt || 0) > 1500) {
      f.lastSinkSfxAt = now;
      try { Sound.tensionWarn(); } catch (e) {}
      try { vibrate(10); } catch (e) {}
    }
  }
  f.aligned = aligned; f._alignedPrev = aligned;
  f.tension = 0; f.dash = false;
  GAME.lureDepth = f.startDepth * (1 - f.progress);
  if (f.progress >= 1) { f.progress = 1; finishCatch(); }
};

/* 🌊 v3.5.2 — 파이트 HUD 상단에 '얕은 수심 보정' 배지 (ease<1일 때만 표시) */
(function v352ShallowBadge() {
  try {
    const top = document.querySelector('#fischWrap .fisch-top');
    if (!top || $('fischShallowBadge')) return;
    const el = document.createElement('span');
    el.id = 'fischShallowBadge'; el.className = 'fisch-shallow';
    el.textContent = '🌊 얕은 수심 보정'; el.hidden = true;
    el.title = '심연 해구(500m) 어종이 얕은 수심에서 걸려 약해졌어요!';
    top.insertBefore(el, $('fischPct') || null);
  } catch (e) {}
})();
function updateFischUIv35(now) {
  const f = GAME.fight;
  const fischWrap = $('fischWrap'), tensionRow = $('tensionRow');
  if (!fischWrap) return;
  const isFight = GAME.phase === 'fight' && f && f.fisch;
  const isBoss = GAME.phase === 'bossFight' || GAME.phase === 'bossDown';
  fischWrap.hidden = !isFight;
  if (tensionRow) tensionRow.hidden = !isBoss;
  if (!isFight) return;
  const sp = GAME.fish ? GAME.fish.sp : null;
  const m = GAME.fish ? rarityMeta(GAME.fish.rarity) : rarityMeta('common');
  const shallow = Number.isFinite(f.shallowEase) && f.shallowEase < 0.999;
  const shEl = $('fischShallowBadge'); if (shEl) shEl.hidden = !shallow;
  const fishTop = fischWrap.querySelector('.fisch-top'); if (fishTop) fishTop.classList.toggle('has-shallow', shallow);
  const bw = clamp(f.barW, 0.05, 0.9);
  const left = clamp(f.barPos - bw / 2, 0, 1 - bw) * 100;
  const bar = $('fischBar'); if (bar) { bar.style.width = (bw * 100) + '%'; bar.style.left = left + '%'; }
  const fishEl = $('fischFish');
  if (fishEl) {
    fishEl.style.left = (clamp(f.fishPos, 0, 1) * 100) + '%';
    /* 🐟 이모지는 기본이 왼쪽을 봄 → 오른쪽으로 갈 때만 좌우 반전해 진행 방향을 바라보게 */
    fishEl.style.transform = 'translate(-50%, -50%) scaleX(' + (f.fishDir > 0 ? -1 : 1) + ')';
  }
  const track = $('fischTrack');
  if (track) {
    track.classList.toggle('aligned', !!f.aligned);
    track.classList.toggle('sinking', !f.aligned);
    track.classList.toggle('god', !!f.god);
    track.setAttribute('aria-valuenow', String(Math.round(f.progress * 100)));
  }
  const pct = Math.round(clamp(f.progress, 0, 1) * 100);
  setText('fischPct', pct + '%');
  setText('fischStatus', (f.aligned ? ('✨ 막대 안에 물고기! 끌어올리는 중' + (f.combo > 1 ? ' · 콤보 ×' + Math.floor(f.combo) : '')) : (f.god ? '🧵 갓라인 ON — 놓쳐도 진행도가 줄지 않아요!' : '💨 안 닿는 중! 물고기가 물속 깊은 곳으로 가라앉고 있어요')) + (shallow ? ' · 🌊 얕은 수심 보정' : ''));
  setText('dockState', 'REELING · ' + (sp ? m.short : ''));
  setText('dockTitle', sp ? '[' + m.short + '] ' + sp.name + '을(를) 끌어올려!' : '물고기를 끌어올려!');
  setText('dockSub', f.aligned ? '✨ 잡기 막대 안에 물고기! 진행도 상승 중!' : '💨 놓친 사이 가라앉는 중… 누르면 오른쪽으로!');
  setText('dockZone', Math.round(GAME.lureDepth) + 'm · ' + zoneName(GAME.lureDepth));
  const ab = $('actionBtn');
  if (ab) {
    if (ab.disabled) ab.disabled = false;
    ab.setAttribute('aria-label', '누르고 있으면 오른쪽, 떼면 왼쪽으로 이동');
    if ($('actionIcon')) $('actionIcon').textContent = f.reel ? '💨' : '🎣';
    if ($('actionLabel')) $('actionLabel').textContent = f.reel ? '릴 감는 중 →' : '누르고 감기';
    if ($('actionSub')) $('actionSub').textContent = '누르면 → / 떼면 ←';
  }
}
const _v35OrigRefreshLiveUI = window.refreshLiveUI;
window.refreshLiveUI = function (now) {
  const ret = _v35OrigRefreshLiveUI.apply(this, arguments);
  try { updateFischUIv35(now); } catch (e) {}
  return ret;
};

/* ================= 2. 🫧 물고기 놓아주기 ================= */
const _v35OrigResolveCatch = window.resolveCatch;
window.resolveCatch = function (action) {
  if (action !== 'release') return _v35OrigResolveCatch.apply(this, arguments);
  const c = GAME.pendingCatch; if (!c) return;
  const name = c.sp ? c.sp.name : '물고기';
  try { Sound.splash(); } catch (e) {}
  addFloatText(VIEW.W / 2, VIEW.H * 0.36, '🫧 ' + name + ' 바다로!', '#9ceeff', 24);
  addBurst(VIEW.W / 2, VIEW.H * 0.32, 16, ['#bff4ff', '#ffffff', '#7fe3ff'], { minSpeed: 40, maxSpeed: 160, gravity: -40, minLife: 0.4, maxLife: 0.9, type: 'circle' });
  state.stats.released = (state.stats.released || 0) + 1;
  saveGame();
  showToast('🫧 ' + name + '을(를) 바다로 놓아줬어요! (도감 기록 유지)', 'good');
  addFeed('🫧 <b>' + esc(name) + '</b>을(를) 바다로 놓아줬어요!');
  GAME.pendingCatch = null;
  if (typeof closeCatchModal === 'function') closeCatchModal();
  GAME.fish = null; GAME.fight = null; GAME.lureDepth = 0;
  GAME.lureFx = null; GAME.lureX = 0; GAME.fishSide = -1; GAME.approachFrom = null; GAME.castSpawnId = null;
  GAME.phase = ROOM.boss && !GAME.boss.joined ? 'bossIdle' : 'idle';
  updateAllUI();
};
function releaseHoldItemV35(index) {
  const hold = state.hold || [];
  const item = hold[index]; if (!item) return;
  const sp = FISH_MAP[item.sid];
  const name = sp ? sp.name : '물고기';
  hold.splice(index, 1);
  state.stats.released = (state.stats.released || 0) + 1;
  saveGame();
  try { Sound.splash(); } catch (e) {}
  showToast('🫧 ' + name + '을(를) 바다로 놓아줬어요!', 'good');
  addFeed('🫧 <b>' + esc(name) + '</b>을(를) 바다로 놓아줬어요!');
  try { if (typeof renderShop === 'function') renderShop(); else if (typeof renderShopV31 === 'function') renderShopV31(); } catch (e) {}
  try { if (typeof renderShopV31 === 'function') renderShopV31(); } catch (e) {}
  updateAllUI();
  try { updateHUD(); } catch (e) {}
}
function addHoldReleaseButtonsV35() {
  document.querySelectorAll('#holdList .hold-item').forEach((row) => {
    if (row.querySelector('[data-release-hold]')) return;
    const sell = row.querySelector('[data-sell-hold]'); if (!sell) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn hold-release-btn'; b.dataset.releaseHold = sell.dataset.sellHold;
    b.textContent = '🫧 놓아주기'; b.title = '코인 없이 바다로 놓아주기 (도감 기록 유지)';
    sell.insertAdjacentElement('afterend', b);
  });
}
if (typeof window.renderHoldSection === 'function') {
  const _origRH = window.renderHoldSection;
  window.renderHoldSection = function () { const r = _origRH.apply(this, arguments); try { addHoldReleaseButtonsV35(); } catch (e) {} return r; };
}
if (typeof window.renderShopV31 === 'function') {
  const _origRS31 = window.renderShopV31;
  window.renderShopV31 = function () { const r = _origRS31.apply(this, arguments); try { addHoldReleaseButtonsV35(); } catch (e) {} return r; };
}
(function () {
  const rb = $('releaseCatchBtn');
  if (rb) rb.addEventListener('click', () => { try { Sound.unlock(); } catch (e) {} resolveCatch('release'); });
  const hl = $('holdList');
  if (hl) hl.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('[data-release-hold]') : null; if (!b) return;
    try { Sound.unlock(); } catch (er) {}
    const idx = parseInt(b.dataset.releaseHold, 10);
    if (!isFinite(idx)) return;
    releaseHoldItemV35(idx);
  });
})();

/* ================= 3. 📢 공지 자동 삭제 토글 · 핵 라이트 전체 탭 ================= */
const NOTICE_AC_KEY_V35 = 'dsf_notice_autoclear_v1';
function noticeAutoClearOnV35() {
  try { const v = localStorage.getItem(NOTICE_AC_KEY_V35); return v === null ? true : v === '1'; } catch (e) { return true; }
}
function syncNoticeAutoClearUIV35() {
  const cb = $('admNoticeAutoClear');
  if (cb) cb.checked = noticeAutoClearOnV35();
}
window.adminSendNoticeFromPanel = function (kind) {
  const normal = kind === 'normal';
  const inp = $(normal ? 'admGeneralNoticeText' : 'admNoticeText');
  const text = String(inp ? inp.value : '').trim().slice(0, 100);
  if (!text) {
    showToast('공지 문구를 입력해 주세요.', 'warn');
    if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) {} }
    return;
  }
  sendNoticeText(text, normal ? 'normal' : 'urgent');
  const auto = noticeAutoClearOnV35();
  if (inp) {
    if (auto) inp.value = '';
    try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
  }
  const msg = (normal ? '📣 일반 공지(2초) 전송 완료! (' : '🚨 긴급 공지 전송 완료! (') + adminActionClock() + ') · ' + (auto ? '입력 칸 자동 삭제됨 🧹' : '입력 칸 유지');
  setText('admNoticeMsg', msg);
  showToast(normal ? '📣 일반 공지를 보냈어요! 사용자 화면에 2초 동안 표시돼요.' : '🚨 긴급 공지를 보냈어요!', 'good');
};
if (typeof window.sendHackNotice === 'function') {
  window.sendHackNotice = function (kind) {
    const inp = $('hackNoticeText');
    const text = String(inp ? inp.value : '').trim().slice(0, 100);
    if (!text) { showToast('공지 문구를 입력해 주세요.', 'warn'); return; }
    const ok = sendNoticeText(text, kind);
    if (!ok) return;
    const auto = noticeAutoClearOnV35();
    if (inp) {
      if (auto) inp.value = '';
      try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
    }
    showToast(kind === 'normal' ? ('📣 일반 공지(2초) 전송! ' + (auto ? '입력 칸 자동 삭제 🧹' : '입력 칸 유지')) : ('🚨 긴급 공지 전송! ' + (auto ? '입력 칸 자동 삭제 🧹' : '입력 칸 유지')), 'good');
  };
}
(function () {
  const cb = $('admNoticeAutoClear');
  if (cb) cb.addEventListener('change', () => {
    try { localStorage.setItem(NOTICE_AC_KEY_V35, cb.checked ? '1' : '0'); } catch (e) {}
    syncNoticeAutoClearUIV35();
    try { Sound.ui(); } catch (e) {}
  });
  syncNoticeAutoClearUIV35();
})();

/* 🛠️ 핵 패널 🛠️ 라이트 전체 탭: 라이트 탭 바(.admin-tabs)도 함께 옮겨 탭 전환이 되게! */
let _v35TabsHome = null;
const _v35OrigMountLight = window.mountLightPanesInHack;
window.mountLightPanesInHack = function () {
  const ret = _v35OrigMountLight.apply(this, arguments);
  try {
    const host = $('htabLightBody'); if (!host) return ret;
    const tabs = document.querySelector('#adminModal .admin-tabs');
    if (tabs && tabs.parentNode !== host) {
      if (!_v35TabsHome) _v35TabsHome = { parent: tabs.parentNode, next: tabs.nextSibling };
      host.insertBefore(tabs, host.firstChild);
    }
    const cur = (typeof UI !== 'undefined' && UI.adminTab) ? UI.adminTab : 'abuse';
    if (typeof switchAdminTab === 'function') switchAdminTab(cur);
  } catch (e) {}
  return ret;
};
const _v35OrigRestoreLight = window.restoreLightPanesToAdmin;
window.restoreLightPanesToAdmin = function () {
  try {
    const host = $('htabLightBody');
    const tabs = host ? host.querySelector('.admin-tabs') : null;
    if (tabs && _v35TabsHome && _v35TabsHome.parent) {
      const anchor = (_v35TabsHome.next && _v35TabsHome.next.parentNode === _v35TabsHome.parent) ? _v35TabsHome.next : _v35TabsHome.parent.querySelector('.admin-pane');
      _v35TabsHome.parent.insertBefore(tabs, anchor || null);
    }
  } catch (e) {}
  const ret = _v35OrigRestoreLight.apply(this, arguments);
  try {
    const cur = (typeof UI !== 'undefined' && UI.adminTab) ? UI.adminTab : 'abuse';
    if (typeof switchAdminTab === 'function') switchAdminTab(cur);
  } catch (e) {}
  return ret;
};

/* ================= 4. ☁ 저장된 어드밴즈 순서 클라우드 동기화 ================= */
const SS_V35_LS_REV = 'dsf_abuse_saved_seqs_rev_v1';
const SS_V35_MAX_BYTES = 6000;
let SS_V35_MERGING = false;
function ssRevGetV35() { try { return Number(localStorage.getItem(SS_V35_LS_REV)) || 0; } catch (e) { return 0; } }
function ssRevSetV35(v) { try { localStorage.setItem(SS_V35_LS_REV, String(Number(v) || 0)); } catch (e) {} }
function ssByteLenV35(str) { try { return new TextEncoder().encode(str).length; } catch (e) { return str.length * 3; } }
function ssCleanArrayV35(arr) {
  const out = []; const seen = new Set();
  (Array.isArray(arr) ? arr : []).forEach((it, i) => {
    if (!it || typeof it !== 'object') return;
    const name = String(it.name == null ? '' : it.name).trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!name) return;
    let id = String(it.id || ('sq_' + i)); while (seen.has(id)) id += '_' + i;
    seen.add(id);
    const steps = (typeof seqSavedStepsCopy === 'function') ? seqSavedStepsCopy(it.steps) : [];
    const savedAt = Number(it.savedAt) || 0; const updatedAt = Number(it.updatedAt) || savedAt;
    out.push({ id, name, steps, savedAt, updatedAt });
  });
  return out.slice(0, (typeof SEQ_SAVED_MAX !== 'undefined' ? SEQ_SAVED_MAX : 40));
}
function ssBundleV35() {
  const all = seqSavedLoadAll().slice().sort((a, b) => (b.updatedAt || b.savedAt || 0) - (a.updatedAt || a.savedAt || 0));
  const out = [];
  for (let i = 0; i < all.length; i++) {
    const cand = out.concat([all[i]]);
    if (ssByteLenV35(JSON.stringify(cand)) <= SS_V35_MAX_BYTES) out.push(all[i]);
    else break;
  }
  return out;
}
const _v35OrigNormalizeAbuse = window.normalizeAbuse;
window.normalizeAbuse = function (a) {
  const out = _v35OrigNormalizeAbuse.apply(this, arguments);
  if (a && typeof a === 'object') {
    if (Array.isArray(a.savedSeqs)) out.savedSeqs = ssCleanArrayV35(a.savedSeqs);
    if (Number(a.savedSeqRev) > 0) out.savedSeqRev = Math.round(Number(a.savedSeqRev));
  }
  return out;
};
const _v35OrigGetAbuseSnapshot = window.getAbuseSnapshot;
window.getAbuseSnapshot = function () {
  const s = _v35OrigGetAbuseSnapshot.apply(this, arguments);
  try { s.savedSeqs = ssBundleV35(); s.savedSeqRev = ssRevGetV35(); } catch (e) {}
  return s;
};
function ssPublishV35() {
  try {
    const rev = Math.max(Date.now(), ssRevGetV35() + 1);
    ssRevSetV35(rev);
    const bundle = ssBundleV35();
    const next = Object.assign({}, normalizeAbuse(getAbuseSnapshot()), { savedSeqs: bundle, savedSeqRev: rev });
    MP.lastLocalAdminAt = Date.now();
    if (MP.status === 'host') { ROOM.abuse = next; broadcastEvent({ type: 'abuse', abuse: next }); }
    else if (MP.status === 'offline') ROOM.abuse = next;
    globalPublish('abuse', { abuse: next });
    return rev;
  } catch (e) { return 0; }
}
function ssMergeFromCloudV35(arr, remoteRev) {
  try {
    remoteRev = Number(remoteRev) || 0;
    const clean = ssCleanArrayV35(arr);
    if (!clean.length && !remoteRev) return false;
    const local = seqSavedLoadAll(); const localRev = ssRevGetV35();
    let next = null, rev = localRev, republish = false;
    if (remoteRev > localRev) {
      if (localRev === 0 && local.length) {
        const map = new Map(); local.forEach((it) => map.set(it.id, it));
        clean.forEach((it) => { const ex = map.get(it.id); if (!ex || (it.updatedAt || 0) >= (ex.updatedAt || 0)) map.set(it.id, it); });
        next = Array.from(map.values()).slice(0, (typeof SEQ_SAVED_MAX !== 'undefined' ? SEQ_SAVED_MAX : 40));
        republish = JSON.stringify(next) !== JSON.stringify(clean);
      } else next = clean;
      rev = remoteRev;
    } else return false;
    if (JSON.stringify(local) === JSON.stringify(next)) { ssRevSetV35(rev); return false; }
    SS_V35_MERGING = true;
    let ok = false;
    try { ok = seqSavedWriteAll(next); } finally { SS_V35_MERGING = false; }
    if (ok) {
      ssRevSetV35(rev);
      try { renderSeqSavedLists(); } catch (e) {}
      try { if (typeof refreshSchedSeqOptionsAll === 'function') refreshSchedSeqOptionsAll(); } catch (e) {}
      if (republish) setTimeout(() => { try { ssRevSetV35(Math.max(Date.now(), rev + 1)); const b = ssBundleV35(); const base = normalizeAbuse(getAbuseSnapshot()); globalPublish('abuse', { abuse: Object.assign({}, base, { savedSeqs: b, savedSeqRev: ssRevGetV35() }) }); } catch (e) {} }, 80);
    }
    return ok;
  } catch (e) { return false; }
}
const _v35OrigApplyAbuseToAdmin = window.applyAbuseToAdmin;
window.applyAbuseToAdmin = function (abuse, persist) {
  const ret = _v35OrigApplyAbuseToAdmin.apply(this, arguments);
  try { if (abuse && typeof abuse === 'object' && Array.isArray(abuse.savedSeqs)) ssMergeFromCloudV35(abuse.savedSeqs, Number(abuse.savedSeqRev) || 0); } catch (e) {}
  return ret;
};
const _v35OrigSeqSavedWriteAll = window.seqSavedWriteAll;
window.seqSavedWriteAll = function (list) {
  const ok = _v35OrigSeqSavedWriteAll.apply(this, arguments);
  if (ok && !SS_V35_MERGING) { try { ssPublishV35(); } catch (e) {} }
  return ok;
};
if (typeof GLOBAL !== 'undefined' && GLOBAL && typeof GLOBAL.applyStateRow === 'function') {
  const _v35OrigApplyState = GLOBAL.applyStateRow;
  GLOBAL.applyStateRow = function (row) {
    const ret = _v35OrigApplyState.apply(this, arguments);
    try { if (row && row.abuse && Array.isArray(row.abuse.savedSeqs)) ssMergeFromCloudV35(row.abuse.savedSeqs, Number(row.abuse.savedSeqRev) || 0); } catch (e) {}
    try { if (row && row.abuse && typeof gspApplyCloudCfg === 'function') gspApplyCloudCfg(row.abuse.gspawn); } catch (e) {}
    return ret;
  };
}

/* ================= 5. ⏱ 스케줄러 — 일반 카운트다운 · 미니게임 타입 ================= */
const _v35OrigNormalizeSched = window.normalizeEventSched;
window.normalizeEventSched = function (s) {
  if (s && typeof s === 'object' && (s.type === 'countdown' || s.type === 'countdown_only' || s.type === 'minigame')) {
    const at = Math.round(Number(s.at) || 0);
    if (!at || !isFinite(at) || at < 1000000000000) return null;
    const type = s.type === 'minigame' ? 'minigame' : 'countdown';
    const name = String(s.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    const out = {
      id: String(s.id || ('ev_' + at.toString(36))).slice(0, 40), name, type, at,
      everyMin: clamp(Math.round(Number(s.everyMin) || 0), 0, 1440), on: s.on !== false, by: String(s.by || '').slice(0, 24)
    };
    if (type === 'minigame') {
      let mid = String(s.minigameId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
      if (!mid && typeof s.text === 'string' && s.text.indexOf('__mg:') === 0) mid = s.text.slice(5).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
      out.minigameId = mid || 'random';
      if (!out.name) out.name = '🎮 미니게임';
    } else if (!out.name) out.name = '⏱ 카운트다운';
    return out;
  }
  return _v35OrigNormalizeSched.apply(this, arguments);
};
const _v35OrigDefaultSchedName = window.defaultSchedName;
window.defaultSchedName = function (p) {
  if (p && p.type === 'countdown') return '⏱ ' + String(p.name || '카운트다운').slice(0, 24);
  if (p && p.type === 'minigame') return '🎮 미니게임';
  return _v35OrigDefaultSchedName.apply(this, arguments);
};
const _v35OrigExecSched = window.executeSchedEvent;
window.executeSchedEvent = function (s, occ) {
  if (s && s.type === 'countdown') {
    try { Sound.adminHit(); } catch (e) {}
    try { startFlash('prism'); triggerShake(6); } catch (e) {}
    showToast('🎉 「' + (s.name || '카운트다운') + '」 카운트다운 완료!!', 'good');
    addFeed('⏱ <b>카운트다운 완료!</b> 🎉 ' + esc(s.name || ''));
    return;
  }
  if (s && s.type === 'minigame') {
    try { Sound.adminHit(); } catch (e) {}
    try { if (typeof window.startMinigame === 'function') window.startMinigame(s.minigameId || 'random', { source: 'sched', from: s.by || '이벤트 스케줄', seed: String(s.id || 'sched') + '@' + String(occ || 0), broadcast: !!UI.adminUnlocked }); else showToast('🎮 미니게임 모듈을 찾을 수 없어요.', 'warn'); } catch (e) {}
    addFeed('⏱ <b>이벤트 시작!</b> 🎮 ' + esc(s.name || '미니게임'));
    return;
  }
  return _v35OrigExecSched.apply(this, arguments);
};

/* ================= 6. 🌐 전섭 동일 자동 스폰 (결정론적 시간 슬롯 시드) =================
   - 자동 출현어(보물상자 포함)를 각 기기가 Math.random()으로 따로 뽑지 않고,
     서버 시각 오프셋(serverNow() = Date.now() + SCHED.offset, Supabase Date 헤더 기준)으로 계산한
     시간 슬롯(slot = floor(serverNow() / 60000)) 시드로 종·등급·수심·지속시간·유영 경로(스폰 id 시드)·
     크기까지 결정 → 어떤 기기에서 접속해도 같은 순간·같은 물고기·같은 위치!
   - 관리자/핵 수동 즉시 스폰 · 물고기 폭격 · 어드밴즈 순서 스폰과 공존 (16마리 제한 없음 유지)
   - 늦게 접속·새로고침해도 현재 슬롯의 출현어를 그대로 재현
   - fishing_global_state.abuse.gspawn(선택: {off, salt}) 이 있으면 전섭 자동 스폰 설정으로 반영
   ============================================================================================ */
const GSP_SLOT_MS = 60000;
const GSP_SALT_BASE = 'dsf_gsp_v1';
const GSP_CFG = { off: false, salt: '' };
const GSP_DONE = new Set();   /* 이번 세션에서 이미 반영한 슬롯 id */
function gspApplyCloudCfg(g) {
  if (!g || typeof g !== 'object') { GSP_CFG.off = false; GSP_CFG.salt = ''; return; }
  GSP_CFG.off = !!g.off;
  GSP_CFG.salt = String(g.salt || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
}
/* 시드 고정 결정론적 난수 (mulberry32) — 함수 실행 동안만 Math.random을 대체 */
function gspWithRand(seed, fn) {
  const orig = Math.random;
  let s = seed >>> 0;
  Math.random = function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try { return fn(); } finally { Math.random = orig; }
}
function gspSalt() { return GSP_SALT_BASE + (GSP_CFG.salt ? '|' + GSP_CFG.salt : ''); }
function gspSlotId(slot) { return 'gsp_' + slot.toString(36); }
function gspSpecForSlot(slot, off) {
  const start = slot * GSP_SLOT_MS - (Number(off) || 0);   /* 로컬 Date.now() 기준으로 환산한 슬롯 시작 시각 */
  const seed = hashStr32(gspSalt() + '|' + slot);
  return gspWithRand(seed, () => {
    const h = (typeof hackRarityConfig === 'function') ? hackRarityConfig() : null;
    const hc = (h && h.chest !== null && h.chest !== undefined && isFinite(Number(h.chest))) ? clamp(Number(h.chest) / 100, 0, 1) : 0.16;
    let spec;
    if (Math.random() < hc) spec = createChestSpec({ source: 'global' });
    else {
      const tier = rollAutoSpawnRarity() || 'legendary';
      spec = createSpawnSpec({ rarity: tier, source: 'global' });
    }
    const dur = clamp(Math.round(Number(spec.duration) || 30000), 5000, GSP_SLOT_MS);
    spec.id = gspSlotId(slot);
    spec.source = 'global';
    spec.slot = slot;
    spec.startedAt = start;
    spec.duration = dur;
    spec.endsAt = start + dur;
    spec.claimedBy = null; spec.claimedByName = null;
    return spec;
  });
}
/* 자동 출현어 틱 교체 — 만료 정리 + 슬롯 시드 출현어 반영(호스트/오프라인/클라이언트 모두 동일 계산) */
autoSpawnTick = function (now) {
  /* 만료된 출현어 정리 (호스트/오프라인 권위) */
  if (typeof ROOM !== 'undefined' && ROOM.spawns && ROOM.spawns.length) {
    if (MP.status === 'host' || MP.status === 'offline') {
      ROOM.spawns.filter((sp) => now >= sp.endsAt).forEach((sp) => hostClearSpawn('expire', null, sp.id));
    }
  }
  if (GSP_CFG.off) return;
  if (ROOM.boss) return;
  if (typeof RAID !== 'undefined' && RAID.active) return;
  const srv = (typeof serverNow === 'function') ? serverNow() : Date.now();
  const off = (typeof SCHED !== 'undefined' && SCHED.offset) ? SCHED.offset : 0;
  const slot = Math.floor(srv / GSP_SLOT_MS);
  for (let k = slot - 1; k <= slot; k++) {
    if (k <= 0) continue;
    const sid = gspSlotId(k);
    if (GSP_DONE.has(sid)) continue;
    const spec = gspSpecForSlot(k, off);
    GSP_DONE.add(sid);
    if (GSP_DONE.size > 200) { const it = GSP_DONE.values(); for (let i = 0; i < 80; i++) GSP_DONE.delete(it.next().value); }
    if (spec.endsAt <= now + 400) continue;   /* 이미 끝났거나 0.4초 미만 남음 */
    if (spawnById(sid) || roomSpawnById(sid)) continue;  /* 이미 바다에 있음 */
    if (MP.status === 'host' || MP.status === 'offline') hostSetSpawn(spec);
    else if (MP.status === 'client') applySpawnLocal(spec, {});
  }
};
/* 출현어 크기(kg·cm)도 스폰 id 시드로 결정 — 누가 잡아도 같은 크기 */
const _v351OrigMakeFish = makeFishInstance;
makeFishInstance = function (sp, opts) {
  opts = opts || {};
  if (opts.spawnId && typeof spawnById === 'function' && spawnById(opts.spawnId)) {
    return gspWithRand(hashStr32('dsf_gsp_size|' + opts.spawnId), () => _v351OrigMakeFish(sp, opts));
  }
  return _v351OrigMakeFish(sp, opts);
};
window.GSP_DEBUG = { slotMs: GSP_SLOT_MS, specForSlot: gspSpecForSlot, slotId: gspSlotId, cfg: GSP_CFG };
