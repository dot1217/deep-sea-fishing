'use strict';
function handleEvent(event) {
  if (!event || !event.type) return;
  const now = Date.now();
  switch (event.type) {
    case 'join':
      if (event.pid !== MP.id) { addFeed('👋 <b>' + esc(event.name) + '</b>님이 같은 바다에 들어왔어요!'); }
      break;
    case 'leave':
      addFeed('👋 <b>' + esc(event.name) + '</b>님이 방을 떠났어요.');
      break;
    case 'react': {
      if (ROOM.players[event.pid]) { ROOM.players[event.pid].emoji = event.emoji; ROOM.players[event.pid].emojiUntil = now + 2800; }
      const ai = AI_STATE.players.find((p) => p.id === event.pid);
      if (ai) { ai.emoji = event.emoji; ai.emojiUntil = now + 2800; }
      if (event.pid === MP.id) { GAME.myEmoji = event.emoji; GAME.myEmojiUntil = now + 2800; }
      addFeed(event.emoji + ' <b>' + esc(event.name) + '</b>님의 리액션!');
      if (event.pid !== MP.id) Sound.emojiPop();
      if (typeof updateMultiUI === 'function') updateMultiUI();
      break;
    }
    case 'catch': {
      const isMine = event.pid === MP.id;
      const m = rarityMeta(event.rarity);
      const who = isMine ? '내가' : '<b>' + esc(event.name) + '</b>님이';
      const line = (event.spawn ? '🎉 ' : '🐟 ') + who + ' ' + rarityBadge(event.rarity, 'mini') + ' <b>' + esc(event.fishName) + '</b> ' + fmtKg(event.kg) + 'kg을 낚아 올렸습니다!';
      addFeed(line);
      if (!isMine) {
        showToast((event.spawn ? '🎉 ' : '🐟 ') + event.name + '님이 [' + m.short + '] ' + event.fishName + ' ' + fmtKg(event.kg) + 'kg 포획!', m.fan >= 4 ? 'good' : 'info');
        if (m.fan >= 4) Sound.spawnAlert(event.rarity);
      }
      if (event.spawn && isDivinePlus(event.rarity) && !isMine) startFlash('prism');
      if (typeof updateMultiUI === 'function') updateMultiUI();
      break;
    }
    case 'spawn': applySpawnLocal(event.spawn, event); break;
    case 'spawnClaim': {
      const sc = spawnById(event.spawnId);
      if (sc) { sc.claimedBy = event.pid; sc.claimedByName = event.name; if (GAME.aimedSpawnId === sc.id && event.pid !== MP.id) GAME.aimedSpawnId = null; }
      const rc = roomSpawnById(event.spawnId);
      if (rc) { rc.claimedBy = event.pid; rc.claimedByName = event.name; }
      if (typeof updateSpawnUI === 'function') updateSpawnUI();
      if (event.pid !== MP.id && event.name) { const infoC = sc || rc; addFeed('🎣 <b>' + esc(event.name) + '</b>님이 [' + (infoC ? rarityMeta(infoC.rarity).short : '출현어') + '] ' + esc(infoC ? infoC.name : '출현어') + '에게 도전 중!'); }
      if (typeof updateMultiUI === 'function') updateMultiUI();
      break;
    }
    case 'spawnRelease': {
      const sr = spawnById(event.spawnId); if (sr) { sr.claimedBy = null; sr.claimedByName = null; }
      const rr = roomSpawnById(event.spawnId); if (rr) { rr.claimedBy = null; rr.claimedByName = null; }
      if (typeof updateSpawnUI === 'function') updateSpawnUI();
      break;
    }
    case 'spawnClear': {
      if (event.spawnId) {
        const gone = spawnById(event.spawnId) || roomSpawnById(event.spawnId);
        const before = SPAWNS.length;
        SPAWNS = SPAWNS.filter((s) => s.id !== event.spawnId);
        if (ROOM.spawns) ROOM.spawns = ROOM.spawns.filter((s) => s.id !== event.spawnId);
        if (GAME.aimedSpawnId === event.spawnId) GAME.aimedSpawnId = null;
        if (!event.sync && event.reason === 'expire' && gone) addFeed('⏳ [' + rarityMeta(gone.rarity).short + '] ' + esc(gone.name) + ' 출현 시간이 끝났어요.');
        if (!event.sync && event.reason === 'catch' && gone && SPAWNS.length) addFeed('🐟 <b>' + esc(gone.name) + '</b> 포획! 바다에 아직 출현어 ' + SPAWNS.length + '마리가 남아 있어요.');
      } else {
        const n = SPAWNS.length;
        SPAWNS = []; if (ROOM.spawns) ROOM.spawns = [];
        GAME.aimedSpawnId = null;
        if (!event.sync && n && (event.reason === 'adminClear' || event.reason === 'allClear')) addFeed('🌊 소환된 출현어 ' + n + '마리가 모두 정리됐어요.');
      }
      if (typeof updateSpawnUI === 'function') updateSpawnUI();
      if (typeof updateMultiUI === 'function') updateMultiUI();
      break;
    }
    case 'bossStart': applyBossStartLocal(event.boss, event.sync); break;
    case 'bossEnd': handleBossEnd(event); break;
    case 'abuse': applyAbuseFromRemote(event.abuse, true); break;
    case 'ticker': applyTickerFromRemote(event.ticker, true); break;
    case 'notice':
      if (event.normal) { if (typeof showNormalNotice === 'function') showNormalNotice(event.text, event.from, event.duration || 2000); }
      else if (typeof showEmergencyNotice === 'function') showEmergencyNotice(event.text, event.duration || 8000, event.from);
      break;
    case 'coinGift': if (typeof handleCoinGift === 'function') handleCoinGift(event.amount, event.from); break;
    case 'allClear':
      applyAbuseFromRemote(event.abuse || normalizeAbuse({}), true);
      if (typeof dismissEmergencyNotice === 'function') dismissEmergencyNotice();
      clearSpawnsLocalOnly();
      showToast('🛑 모든 어드밴즈가 해제됐어요.', 'warn');
      break;
    case 'info': showToast(event.text || '', 'warn'); break;
    case 'rename':
      if (ROOM.players[event.pid]) ROOM.players[event.pid].name = event.name;
      if (event.pid !== MP.id) addFeed('✏️ <b>' + esc(event.name) + '</b>님으로 이름을 바꿨어요.');
      if (typeof updateMultiUI === 'function') updateMultiUI();
      break;
    case 'rarityConfig':
      if (event.rarity) {
        const cur = typeof rarityCfgSig === 'function' ? rarityCfgSig({ weights: ADMIN.rarityWeights, prices: ADMIN.rarityPriceMuls, hack: ADMIN.hackRarity }) : JSON.stringify({ weights: ADMIN.rarityWeights, prices: ADMIN.rarityPriceMuls });
        const nw = typeof rarityCfgSig === 'function' ? rarityCfgSig(event.rarity) : JSON.stringify({ weights: event.rarity.weights, prices: event.rarity.prices });
        if (cur !== nw) {
          if (typeof applyRarityConfigToAdmin === 'function') applyRarityConfigToAdmin(event.rarity, true);
          if (typeof updateAllUI === 'function') updateAllUI();
          if ($('adminModal') && $('adminModal').classList.contains('show') && typeof renderAdminPanel === 'function') renderAdminPanel();
        }
      }
      break;
    default: break;
  }
}

/* ---------------- 어드민 어드밴즈 동기화 헬퍼 ---------------- */
function applyAbuseToAdmin(abuse, persist) {
  const a = normalizeAbuse(abuse);
  ADMIN.luckMax = a.luckMax; ADMIN.sellMult = a.sellMult; ADMIN.godLine = a.godLine; ADMIN.fever = a.fever; ADMIN.infiniteCoins = a.infiniteCoins;
  ADMIN.modes = normalizeModes(a.modes);
  ADMIN.sched = a.sched || null;
  ADMIN.eventEndAt = Number(a.eventEndAt) || 0; ADMIN.eventName = a.eventName || ''; ADMIN.boostEndAt = Number(a.boostEndAt) || 0; ADMIN.modeEndAt = Number(a.modeEndAt) || 0;
  ABUSE = getAbuseSnapshot();
  document.body.dataset.fever = ABUSE.fever || '';
  Sound.setFever(ABUSE.fever);
  applyModesToDom();
  if (persist) saveAdmin();
  if (typeof onSchedStateChanged === 'function') onSchedStateChanged();
}
function applyModesToDom() {
  const ms = modesSnapshot();
  const b = document.body;
  MODE_KEYS.forEach((k) => b.classList.toggle('mode-' + k, !!ms[k]));
  const active = MODE_DEFS.filter((d) => ms[d.key]);
  const cv = $('modeCanvas'); if (cv) cv.hidden = active.length === 0;
  /* 활성 모드 배지는 상단 버프 스트립(#buffStrip)이 담당 — 별도 배지는 사용하지 않는다 */
  const badge = $('modeBadge'); if (badge) badge.hidden = true;
  if (typeof updateHackPanel === 'function') updateHackPanel();
}
function applyAbuseFromRemote(abuse, persist) {
  const n = normalizeAbuse(abuse);
  if (JSON.stringify(getAbuseSnapshot()) === JSON.stringify(n)) return;
  applyAbuseToAdmin(n, persist);
  if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
  if (typeof updateAllUI === 'function') updateAllUI();
  if (typeof renderAdminPanel === 'function' && $('adminModal') && $('adminModal').classList.contains('show')) renderAdminPanel();
}
function requestAbuseChange(patch) {
  const next = normalizeAbuse(Object.assign({}, getAbuseSnapshot(), patch || {}));
  applyAbuseToAdmin(next, true);
  MP.lastLocalAdminAt = Date.now();
  if (MP.status === 'host') { ROOM.abuse = next; broadcastEvent({ type: 'abuse', abuse: next }); }
  else if (MP.status === 'client') { sendToHost({ t: 'adminRelay', payload: { kind: 'abuse', abuse: next } }); }
  else { ROOM.abuse = next; }
  globalPublish('abuse', { abuse: next });
  if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
  if (typeof updateAllUI === 'function') updateAllUI();
}
function applyTickerToAdmin(t, persist) {
  t = t || {};
  ADMIN.noticeText = String(t.text || '').slice(0, 140);
  ADMIN.noticeEnabled = !!t.enabled && !!ADMIN.noticeText.trim();
  if (persist) saveAdmin();
  if (typeof updateTickerUI === 'function') updateTickerUI();
}
function applyTickerFromRemote(t, persist) {
  t = t || {};
  const ne = !!t.enabled && !!String(t.text || '').trim();
  if (ADMIN.noticeEnabled === ne && String(ADMIN.noticeText || '') === String(t.text || '')) return;
  applyTickerToAdmin(t, persist);
}
function requestTickerChange(t) {
  const norm = { enabled: !!t.enabled && !!String(t.text || '').trim(), text: String(t.text || '').slice(0, 140) };
  applyTickerToAdmin(norm, true);
  MP.lastLocalAdminAt = Date.now();
  if (MP.status === 'host') { ROOM.ticker = norm; broadcastEvent({ type: 'ticker', ticker: norm }); }
  else if (MP.status === 'client') { sendToHost({ t: 'adminRelay', payload: { kind: 'ticker', ticker: norm } }); }
  else { ROOM.ticker = norm; }
  globalPublish('ticker', { ticker: norm });
  updateAllUI();
}

/* ---------------- 메인 게임 업데이트 ---------------- */
function actionDown() {
  Sound.unlock();
  if (typeof isAnyModalOpen === 'function' && isAnyModalOpen()) return;
  if (GAME.phase === 'idle' && typeof RAID !== 'undefined' && RAID.active && RAID.phase === 'active') {
    /* 🌐 전섭 레이드 — 버튼을 누르면 보스 공격(누르고 있으면 연속 자동 공격) */
    RAID.holding = true; RAID.lastTapAt = 0; raidAttack(); return;
  }
  if (GAME.phase === 'idle') {
    const aim = getAimedSpawn();
    if (aim) castToDepth(aim.depth, aim);
    else startCharging();
  } else if (GAME.phase === 'bite') {
    attemptHook();
  } else if (GAME.phase === 'fight') {
    if (GAME.fight) { GAME.fight.reel = true; const b = $('actionBtn'); if (b) b.classList.add('held'); }
  } else if (GAME.phase === 'bossIdle') {
    joinBossFight();
  } else if (GAME.phase === 'bossFight') {
    if (Date.now() >= GAME.boss.downUntil) { GAME.boss.reeling = true; const b = $('actionBtn'); if (b) b.classList.add('held'); }
  }
}
function actionUp() {
  if (typeof RAID !== 'undefined') RAID.holding = false;
  const b = $('actionBtn'); if (b) b.classList.remove('held');
  if (GAME.phase === 'charging' && GAME.charging) releaseCast();
  if (GAME.phase === 'fight' && GAME.fight) GAME.fight.reel = false;
  if ((GAME.phase === 'bossFight' || GAME.phase === 'bossDown') && GAME.boss) GAME.boss.reeling = false;
}
function updateGame(now, dt) {
  /* 🪩 디스코 모드: 비트에 맞춰 화면이 살짝 들썩! */
  if (modeOn('disco')) {
    const bt = Math.floor(now / 480);
    if (bt !== UI._discoBeat) { UI._discoBeat = bt; triggerShake(2.6); }
  }
  if (typeof isHackOpen === 'function' && isHackOpen() && now - (UI._hackStatusAt || 0) > 500) {
    UI._hackStatusAt = now;
    if (HACK.tab === 'bomb') updateBombStatus();
    else if (HACK.tab === 'power') updateHackPanel();
  }
  autoSpawnTick(now);
  try { updateGlobalRaid(now, dt); } catch (e) { if (!UI._raidErr) { UI._raidErr = true; console.warn('raid tick', e); } }
  try { updateAuctionTick(now); } catch (e) { if (!UI._aucErr) { UI._aucErr = true; console.warn('auction tick', e); } }
  tickAI(now, dt);
  if (GAME.phase === 'charging' && GAME.charging) {
    GAME.charge = clamp((now - GAME.chargeStart) / chargeDurationMs(), 0, 1);
  } else if (GAME.phase === 'sinking') {
    updateSinking(now);
  } else if (GAME.phase === 'waiting') {
    updateWaiting(now);
  } else if (GAME.phase === 'bite') {
    updateBite(now);
  } else if (GAME.phase === 'fight') {
    updateFight(now, dt);
  } else if (GAME.phase === 'bossFight' || GAME.phase === 'bossDown') {
    updateBossPlayer(now, dt);
  } else if (GAME.phase === 'idle' && ROOM.boss && !GAME.boss.joined) {
    GAME.phase = 'bossIdle';
  }
  if (ROOM.boss && (MP.status === 'host' || MP.status === 'offline')) {
    if (now >= ROOM.boss.endsAt) finishBossHost(false);
  }
  /* AI/로컬 AI 낚시는 tickAI에서 처리. 보스 중 내 룸 상태 갱신 */
  netTick(now);
}

/* ============================================================
   UI · 모달 · 도감/상점/멀티 · 어드민 패널 · 메인 루프
   ============================================================ */
const UI = {
  codexFilter: 'all',
  brandTapCount: 0, brandTapAt: 0,
  adminUnlocked: false, adminTab: 'abuse',
  tickerDraftOn: false,
  feedClearAt: 0,
  spawnBannerId: null, bossBannerId: null,
  lastRankHash: '', lastFeedHash: '', lastBossHash: '',
  noticeTimer: null,
  normalNoticeTimer: null,
  pinTarget: 'light', coinTapCount: 0, coinTapAt: 0,
  detailFromCodex: false,
  maxUpMsgTimer: null,
  adminPin: '', globalBroadcast: true, bgmFormSig: ''
};
const feedItems = [];
let lastFrameTs = 0;

/* ---------------- 공통 UI 유틸 ---------------- */
function setText(id, txt) { const el = $(id); if (el && el.textContent !== String(txt)) el.textContent = String(txt); }
function setHTML(id, html) { const el = $(id); if (el && el._html !== html) { el.innerHTML = html; el._html = html; } }
function codexCount() { return Object.keys(state.codex || {}).filter((id) => FISH_MAP[id]).length; }
function isAnyModalOpen() { return !!document.querySelector('.overlay.show'); }
function showToast(text, type) {
  const stack = $('toastStack'); if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type === 'bad' ? 'bad' : type === 'warn' ? 'warn' : type === 'good' ? 'good' : '');
  el.textContent = String(text);
  stack.appendChild(el);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => { try { el.remove(); } catch (e) {} }, 280); }, 2600);
}
function addFeed(html) {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
  feedItems.unshift({ html, time: hh + ':' + mm });
  if (feedItems.length > 24) feedItems.length = 24;
  const fl = $('feedLine'); if (fl) { fl.innerHTML = html; UI.feedClearAt = Date.now() + 4600; }
  if ($('multiModal') && $('multiModal').classList.contains('show')) updateMultiUI();
}
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}
function armConfirm(btn, defaultLabel, confirmLabel, action) {
  if (!btn) return;
  if (btn.dataset.armed === '1') {
    btn.dataset.armed = ''; btn.textContent = defaultLabel; clearTimeout(btn._confirmT); action();
    return;
  }
  btn.dataset.armed = '1'; btn.textContent = confirmLabel;
  btn._confirmT = setTimeout(() => { btn.dataset.armed = ''; btn.textContent = defaultLabel; }, 3200);
}
function bumpCoinsUI() {
  const pill = $('coinPill'); if (!pill) return;
  pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
}
function updateSoundUI() {
  const sb = $('soundBtn'), s2 = $('setSoundBtn');
  if (sb) { sb.textContent = state.muted ? '🔇' : '🔊'; sb.classList.toggle('muted', !!state.muted); sb.setAttribute('aria-label', state.muted ? '소리 켜기' : '소리 끄기'); }
  if (s2) s2.textContent = state.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
}
function toggleMute() {
  Sound.unlock(); state.muted = !state.muted; saveGame(); Sound.setMuted(state.muted); updateSoundUI();
  if (!state.muted) Sound.ui();
  showToast(state.muted ? '🔇 소리를 껐어요.' : '🔊 소리를 켰어요.', 'info');
}

/* ---------------- HUD / 방 / 버프 / 전광판 ---------------- */
function updateTickerUI() {
  const text = String(ADMIN.noticeText || '').trim();
  const on = !!ADMIN.noticeEnabled && !!text;
  const tick = $('ticker'), track = $('tickerTrack');
  document.body.classList.toggle('has-ticker', on);
  if (tick) tick.hidden = !on;
  if (on && track) {
    const content = text + '   ✦   ' + text;
    if (track.textContent !== content) track.textContent = content;
    track.style.animationDuration = clamp(text.length * 0.28, 12, 28) + 's';
  }
}
function updateBuffStripIfNeeded() {
  const chips = [];
  if (ABUSE.luckMax) chips.push('<span class="buff-chip">⚡ 확률 폭증 100%</span>');
  if (ABUSE.sellMult > 1) chips.push('<span class="buff-chip sell">💰 판매 수익 ×' + ABUSE.sellMult + '</span>');
  if (ABUSE.godLine) chips.push('<span class="buff-chip god">🧵 갓라인</span>');
  if (ABUSE.fever === 'neon') chips.push('<span class="buff-chip neon">🌊 네온 피버</span>');
  else if (ABUSE.fever === 'storm') chips.push('<span class="buff-chip storm">⛈️ 폭풍 피버</span>');
  else if (ABUSE.fever === 'gold') chips.push('<span class="buff-chip gold">🌞 황금 피버</span>');
  if (ABUSE.infiniteCoins) chips.push('<span class="buff-chip gold">♾️ 무한 코인</span>');
  /* v3.0 전섭 모드 배지 */
  MODE_DEFS.forEach((d) => { if (modeOn(d.key)) chips.push('<span class="buff-chip" data-mode="' + d.key + '">' + d.icon + ' ' + d.name + '</span>'); });
  /* 🎁 보물상자 버프 타이머 배지 (🍀 희귀 ×2 45s / ⚡ 판매 ×2 45s / ⚔️ 레이드 ×2 45s) */
  if (typeof BUFF_DEFS !== 'undefined') {
    const nowB = Date.now();
    Object.keys(BUFF_DEFS).forEach((k) => {
      const b = BUFF_DEFS[k];
      const left = Math.ceil((BUFFS[k] - nowB) / 1000);
      if (left > 0) chips.push('<span class="buff-chip chest-' + k + '" data-buff="' + k + '">' + b.icon + ' ' + b.short + ' <b>' + left + 's</b></span>');
    });
  }
  const strip = $('buffStrip'); if (!strip) return;
  strip.hidden = chips.length === 0;
  strip.innerHTML = chips.join('');
  document.body.classList.toggle('has-buff', chips.length > 0);
}
let _buffStripSec = -1;
function updateBuffStripTick(now) {
  if (typeof BUFF_DEFS === 'undefined') return;
  const maxLeft = Math.max(BUFFS.luck || 0, BUFFS.gold || 0, BUFFS.raid || 0);
  const sec = maxLeft > now ? Math.ceil((maxLeft - now) / 1000) : -1;
  if (sec === _buffStripSec) return;
  _buffStripSec = sec;
  updateBuffStripIfNeeded();
}
function updateSoundFromState() { Sound.setMuted(!!state.muted); updateSoundUI(); }
function getRankingPlayers() {
  const out = [{
    id: MP.id, name: state.name, color: '#5de4ff', isMe: true, isAI: false,
    catches: state.stats.catches || 0, income: state.stats.totalIncome || 0, maxKg: state.stats.maxKg || 0, bestName: state.stats.bestName || ''
  }];
  if (isOnline()) {
    Object.values(ROOM.players || {}).forEach((p) => { if (p && p.id !== MP.id) out.push(Object.assign({}, p, { isMe: false, isAI: !!p.isAI })); });
  } else if (AI_STATE.enabled) {
    AI_STATE.players.forEach((p) => out.push({ id: p.id, name: p.name, color: p.color, catches: p.catches, income: p.income, maxKg: p.maxKg, bestName: p.bestName, isAI: true, isMe: false }));
  }
  out.sort((a, b) => (b.income - a.income) || (b.catches - a.catches) || (b.maxKg - a.maxKg));
  return out;
}
function getSeaPlayers() {
  const ph = GAME.phase;
  let mode = 'idle';
  if (ph === 'sinking' || ph === 'waiting' || ph === 'bite' || ph === 'fight') mode = ph;
  else if (ph === 'bossFight' || ph === 'bossDown') mode = 'boss';
  let depth = GAME.lureDepth || 0;
  if (ph === 'fight' && GAME.fight) depth = (GAME.fight.startDepth || 0) * (1 - clamp(GAME.fight.progress || 0, 0, 1));
  else if (mode === 'boss') depth = BOSS_DEPTH;
  const me = {
    id: MP.id, name: state.name, color: '#5de4ff', boat: curBoatIdx(), rod: curRodIdx(), isMe: true, isAI: false,
    mode, depth, tension: mode === 'boss' ? (GAME.boss.tension || 0) : (GAME.fight ? GAME.fight.tension || 0 : 0),
    progress: GAME.fight ? GAME.fight.progress || 0 : 0, dash: !!(GAME.fight && GAME.fight.dash),
    fishId: (GAME.fish && GAME.fish.sp) ? GAME.fish.sp.id : ((GAME.pendingFish && (ph === 'waiting' || ph === 'bite')) ? GAME.pendingFish.sp.id : null),
    fishRarity: (GAME.fish && ph === 'fight') ? GAME.fish.rarity : ((GAME.pendingFish && (ph === 'waiting' || ph === 'bite')) ? GAME.pendingFish.rarity : null),
    emoji: GAME.myEmoji || '', emojiUntil: GAME.myEmojiUntil || 0,
    lureFx: GAME.lureFx
  };
  const out = [me];
  if (isOnline()) {
    Object.values(ROOM.players || {}).forEach((p) => {
      if (!p || p.id === MP.id) return;
      out.push({ id: p.id, name: p.name, color: p.color, boat: p.boat, rod: p.rod, isMe: false, isAI: false, mode: p.mode, depth: p.depth, tension: p.tension, progress: p.progress, dash: p.dash, fishId: p.fishId, fishRarity: p.fishRarity, emoji: p.emoji, emojiUntil: p.emojiUntil, lureFx: p.lureFx });
    });
  } else if (AI_STATE.enabled) {
    AI_STATE.players.forEach((p) => {
      out.push({ id: p.id, name: p.name, color: p.color, boat: p.boat, rod: p.rod, isMe: false, isAI: true, mode: p.mode === 'boss' ? 'boss' : p.mode, depth: p.depth, tension: p.tension, progress: p.progress, dash: p.dash, fishId: p.fishId, fishRarity: p.fishRarity, emoji: p.emoji, emojiUntil: p.emojiUntil });
    });
  }
  out.forEach((p, i) => { p.index = i; });
  return out;
}
function rankSummary() {
  const list = getRankingPlayers();
  const top = list[0];
  if (!top) return '-';
  const myIdx = list.findIndex((p) => p.isMe);
  return (top.isMe ? '내가 1위' : esc(top.name) + ' 1위') + (myIdx > 0 ? ' · 나 ' + (myIdx + 1) + '위' : '');
}
function updateRoomUI() {
  document.body.dataset.online = MP.status;
  const rb = $('roomBar'), ct = $('roomCountTag');
  const online = isOnline();
  if (online) {
    const n = onlineCount();
    if (ct) ct.textContent = n + '명';
    if (rb) {
      rb.hidden = false;
      rb.innerHTML = '<span class="online-dot"></span>🌐 방 <b>' + esc(MP.code || '') + '</b> · ' + n + '명' + (isHost() ? ' · 방장' : '') + ' · 🏆 ' + rankSummary();
    }
  } else {
    if (ct) ct.textContent = '';
    if (rb) rb.hidden = true;
  }
}
function updateHUD() {
  setText('coinValue', coinText());
  setText('codexCount', codexCount() + '/' + FISH.length);
  setText('holdCountTag', state.hold.length ? state.hold.length + '마리' : '');
  setText('versionLabel', ADMIN.version || 'v1.3.0');
  updateSoundUI();
  updateTickerUI();
  updateRoomUI();
  updateBuffStripIfNeeded();
}
function updateAllUI() {
  updateHUD();
  if (typeof updateSpawnUI === 'function') updateSpawnUI();
  if (typeof updateBossUI === 'function') updateBossUI();
  if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
  if ($('codexModal') && $('codexModal').classList.contains('show')) renderCodex();
  if ($('multiModal') && $('multiModal').classList.contains('show')) updateMultiUI();
  if ($('adminModal') && $('adminModal').classList.contains('show')) renderAdminPanel();
}

/* ---------------- 출현어 / 보스 배너 ---------------- */
function updateAdminSpawnCount() {
  const el = $('admSpawnCount'); if (!el) return;
  const n = liveSpawns().length;
  el.textContent = n ? '🐟 지금 바다에 출현어 ' + n + '마리' : '🐟 지금 바다에 출현어 없음';
}
function updateSpawnUI() {
  const banner = $('spawnBanner'); if (!banner) return;
  updateAdminSpawnCount();
  if (typeof updateBombStatus === 'function') updateBombStatus();
  const f = spawnFocus();
  if (!f) {
    banner.hidden = true; banner.className = 'spawn-banner'; UI.spawnBannerId = null;
    document.body.dataset.spawn = 'none'; return;
  }
  const liveCount = liveSpawns().length;
  const m = rarityMeta(f.rarity);
  const isNew = UI.spawnBannerId !== f.id;
  banner.hidden = false;
  if (isNew) { banner.className = 'spawn-banner r-' + f.rarity + ' pop'; UI.spawnBannerId = f.id; }
  else if (!banner.classList.contains('r-' + f.rarity)) banner.className = 'spawn-banner r-' + f.rarity;
  const icons = { rare: '✨', epic: '💫', legendary: '✨', mythic: '🚨', divine: '🌈', cosmic: '🌌', celestial: '👼', eternal: '♾️', omega: '☢️', boss: '👑' };
  const suffix = { rare: '출현!', epic: '출현!', legendary: '출현!', mythic: '스폰!', divine: '강림!', cosmic: '강림!', celestial: '강림!', eternal: '강림!', omega: '강림!', boss: '강림!' };
  const label = (f.chest ? '🎁 [황금 보물상자 출현!]' + (liveCount > 1 ? ' · 총 ' + liveCount + '개' : '') : (f.school ? '🪙 [황금 떼 출현!]' : (icons[f.rarity] || '✨') + ' [' + m.label + ' ' + (suffix[f.rarity] || '출현!') + ']') + (liveCount > 1 ? ' · 총 ' + liveCount + '마리' : ''));
  setText('spawnLabel', label);
  setText('spawnName', f.chest ? '🎁 ' + f.name : f.name);
  setText('spawnDepth', f.depth + 'm 해역 · ' + zoneName(f.depth));
  const btn = $('spawnAimBtn'), note = $('spawnClaimNote');
  const claimedOther = f.claimedBy && f.claimedBy !== MP.id;
  const claimedMe = f.claimedBy && f.claimedBy === MP.id;
  const aimed = GAME.aimedSpawnId === f.id;
  if (note) { note.hidden = !claimedOther; if (claimedOther) note.textContent = '⏳ ' + (f.claimedByName || '친구') + '님이 먼저 줄을 걸었어요!'; }
  if (btn) {
    btn.disabled = claimedOther || claimedMe || !!ROOM.boss;
    btn.textContent = claimedOther ? '⏳ ' + (f.claimedByName || '친구') + ' 도전 중' : claimedMe ? '🎣 줄다리기 중…' : aimed ? '✅ 조준 해제' : '🎯 노려서 캐스팅';
  }
  document.body.dataset.spawn = f.rarity;
}
function updateBossUI() {
  const banner = $('bossBanner'); if (!banner) return;
  if (!ROOM.boss) {
    banner.hidden = true; UI.bossBannerId = null; document.body.classList.remove('has-boss'); return;
  }
  document.body.classList.add('has-boss');
  banner.hidden = false;
  if (UI.bossBannerId !== ROOM.boss.id) { UI.bossBannerId = ROOM.boss.id; banner.classList.remove('pop'); }
  setText('bossName', ROOM.boss.name || '보스');
}
function updateSpawnTick(now) {
  const f = spawnFocus();
  const banner = $('spawnBanner');
  if (!f) {
    if (banner && banner.hidden === false) updateSpawnUI();
    return;
  }
  if (UI.spawnBannerId !== f.id) updateSpawnUI();
  const rem = Math.max(0, f.endsAt - now);
  if (banner && banner.hidden === false) {
    setText('spawnTime', Math.ceil(rem / 1000) + '초');
    const bar = $('spawnTimeBar'); if (bar) bar.style.width = clamp(rem / Math.max(1, f.duration || 30000) * 100, 0, 100) + '%';
    if (rem <= 0) { banner.hidden = true; document.body.dataset.spawn = 'none'; }
  }
}
function updateBossTick(now) {
  if (!ROOM.boss) return;
  const b = ROOM.boss;
  const hp = Math.max(0, Number(b.hp) || 0), max = Math.max(1, Number(b.maxHp) || 1);
  const rem = Math.max(0, (b.endsAt || now) - now);
  const fill = $('bossHpFill'); if (fill) fill.style.width = clamp(hp / max * 100, 0, 100) + '%';
  setText('bossHpText', 'HP ' + fmt(hp) + ' / ' + fmt(max));
  setText('bossTimer', Math.ceil(rem / 1000) + '초');
  const enraged = bossEnraged(now);
  const pcount = Object.keys(b.participants || {}).length;
  let hint;
  if (enraged && GAME.phase === 'bossFight') hint = '⚠ 격노! 텐션 폭등 — 화면의 붉은 경고!';
  else if (GAME.phase === 'bossIdle') hint = '🔱 캐스팅 버튼으로 줄을 걸어 참전!';
  else if (GAME.phase === 'bossDown') hint = '💫 휩쓸림! 잠시 후 자동 복귀';
  else if (GAME.phase === 'bossFight') hint = GAME.boss.reeling ? '🔥 줄 당기는 중! 텐션 30~86 유지!' : '누르고 당겨 보스를 쓰러뜨려요!';
  else if (GAME.phase === 'fight' || GAME.phase === 'sinking' || GAME.phase === 'waiting' || GAME.phase === 'bite') hint = '지금 낚시를 마치면 바로 참전!';
  else hint = pcount ? pcount + '명 참전 중! 함께 줄을 걸어요!' : '캐스팅 버튼으로 줄 걸기!';
  setText('bossHint', hint);
}

/* ---------------- 도감 ---------------- */
function renderCodex() {
  const grid = $('codexGrid'); if (!grid) return;
  const chances = normalizedCastChances();
  const filters = ['all'].concat(RARITY_ORDER);
  const countBy = {};
  RARITY_ORDER.forEach((r) => { const list = FISH.filter((f) => f.rarity === r); countBy[r] = { total: list.length, found: list.filter((f) => state.codex[f.id]).length }; });
  const discovered = codexCount();
  setText('codexSummary', '발견 ' + discovered + ' / ' + FISH.length + ' · 등급별 수집 현황을 확인해 보세요!');
  const pf = $('codexProgressFill'); if (pf) pf.style.width = (discovered / FISH.length * 100) + '%';
  /* 등급 확률/가격 배율 스트립 */
  const strip = $('codexChanceStrip');
  if (strip) {
    strip.innerHTML = RARITY_ORDER.map((r) => {
      const m = rarityMeta(r);
      const pct = r === 'boss' ? '레이드' : (chances[r] < 0.01 ? '<0.01%' : chances[r].toFixed(chances[r] < 1 ? 2 : (chances[r] % 1 ? 1 : 0)) + '%');
      return '<span class="chance-chip r-' + r + '"><i></i>' + m.label + ' <b>' + pct + '</b> <em>가격 ×' + (Number(ADMIN.rarityPriceMuls[r]) || 0) + '</em></span>';
    }).join('') + '<span class="chance-chip chance-note">바다 서식 등급만 출현 · 상세 확률은 미끼·어드민 설정 반영</span>';
  }
  /* 탭 */
  const tabs = $('codexTabs');
  if (tabs) {
    tabs.innerHTML = filters.map((r) => {
      const label = r === 'all' ? '전체' : rarityMeta(r).label;
      const found = r === 'all' ? discovered : countBy[r].found;
      const total = r === 'all' ? FISH.length : countBy[r].total;
      return '<button type="button" class="codex-tab ' + (r === 'all' ? '' : 'tab-' + r) + (UI.codexFilter === r ? ' on' : '') + '" data-filter="' + r + '" role="tab" aria-selected="' + (UI.codexFilter === r) + '">' + label + ' <b>' + found + '/' + total + '</b></button>';
    }).join('');
  }
  /* 카드 */
  const list = UI.codexFilter === 'all' ? FISH.slice() : FISH.filter((f) => f.rarity === UI.codexFilter);
  grid.innerHTML = list.map((sp) => {
    const rec = state.codex[sp.id];
    const found = !!rec;
    const zr = sp.zone === 0 ? '0–50m' : sp.zone === 1 ? '50–200m' : sp.zone === 2 ? '200–500m' : '500–1,200m';
    const sub = found
      ? '<span>최대 ' + fmtKg(rec.maxKg || 0) + 'kg</span><span>도감 ×' + (rec.count || 1) + '</span>'
      : '<span>' + zr + '</span><span>미발견</span>';
    return '<button type="button" class="fish-card ' + (found ? 'found' : 'locked') + ' rarity-' + sp.rarity + '" data-fishid="' + sp.id + '" style="' + rarityCssVars(sp.rarity) + '">' +
      '<span class="fc-badge">' + rarityBadge(sp.rarity, 'mini') + '</span>' +
      '<canvas width="360" height="225" aria-hidden="true"></canvas>' +
      '<div class="fish-card-body"><div class="fc-name"><span>' + (found ? esc(sp.name) : '???') + '</span></div><div class="fc-sub">' + sub + '</div></div></button>';
  }).join('');
  grid.querySelectorAll('.fish-card').forEach((card) => {
    const sp = FISH_MAP[card.dataset.fishid]; const found = !!state.codex[sp.id];
    const cv = card.querySelector('canvas'); if (cv) drawFishArt(cv, sp, { locked: !found, w: 360, h: 225 });
  });
  const empty = $('codexEmpty'); if (empty) empty.hidden = list.length > 0;
}
function openFishDetail(id) {
  const sp = FISH_MAP[id]; const rec = state.codex[id]; if (!sp) return;
  if (!rec) {
    const zr = sp.zone === 0 ? '0–50m' : sp.zone === 1 ? '50–200m' : sp.zone === 2 ? '200–500m' : '500–1,200m';
    showToast('아직 발견하지 못한 어종이에요. ' + zr + ' 해역에서 만날 수 있어요!', 'info');
    return;
  }
  const zr = sp.zone === 0 ? '0–50m' : sp.zone === 1 ? '50–200m' : sp.zone === 2 ? '200–500m' : '500–1,200m';
  const body = $('fishDetailBody'); if (!body) return;
  body.innerHTML =
    '<div class="fd-art" style="' + rarityCssVars(sp.rarity) + '"><canvas id="fishDetailCanvas" width="560" height="315" aria-hidden="true"></canvas></div>' +
    '<div class="fd-top">' + rarityBadge(sp.rarity) + '<h2 id="fishDetailName">' + esc(sp.name) + '</h2></div>' +
    '<p class="fd-desc">' + esc(sp.desc) + '</p>' +
    '<div class="fd-stats">' +
    '<div class="fd-stat"><small>서식 수심</small><b>' + zr + ' · ' + zoneName(sp.zone === 0 ? 10 : sp.zone === 1 ? 100 : sp.zone === 2 ? 300 : 800) + '</b></div>' +
    '<div class="fd-stat"><small>최대 크기 · 무게</small><b>' + sp.cm[0] + '–' + sp.cm[1] + 'cm · ' + sp.kg[0] + '–' + sp.kg[1] + 'kg</b></div>' +
    '<div class="fd-stat"><small>등급 가격 배율</small><b>×' + (Number(ADMIN.rarityPriceMuls[sp.rarity]) || 0) + ' · 기본 ' + fmt(sp.price) + '🪙</b></div>' +
    '<div class="fd-stat"><small>내 최고 기록</small><b>' + fmtKg(rec.maxKg || 0) + 'kg · ' + (rec.maxCm || 0) + 'cm · ' + (rec.count || 1) + '마리</b></div>' +
    '</div>' +
    (sp.boss ? '<div class="fd-record">👑 협동 보스 레이드에서 만날 수 있는 보스/시크릿 어종이에요.</div>' : sp.golden ? '<div class="fd-record">🪙 황금 물고기 떼 출현에서만 만날 수 있어요.</div>' : '<div class="fd-record">🎯 바다에 출현어로 나타나면 「노려서 캐스팅」으로 특별 보너스를 노려 보세요!</div>');
  $('fishDetailModal').classList.add('show');
  requestAnimationFrame(() => { const cv = $('fishDetailCanvas'); if (cv) drawFishArt(cv, sp, { locked: false, w: 560, h: 315 }); });
  Sound.ui();
}
function openCodex() {
  closePanelsExcept('codexModal'); Sound.ui(); $('codexModal').classList.add('show'); renderCodex();
}

/* ---------------- 상점 ---------------- */
function upgradeEffectText(key, lv) {
  const cur = UPG[key].levels[lv];
  if (key === 'rod') return '텐션 완화 ' + Math.round((1 - cur.tens) * 100) + '% · 감는 힘 ×' + cur.power.toFixed(2);
  if (key === 'reel') return '감는 속도 ×' + cur.speed.toFixed(2);
  if (key === 'line') return '최대 수심 ' + cur.depth + 'm · 줄 장력 ×' + cur.strength.toFixed(2);
  if (key === 'boat') return '보스 딜 ×' + cur.boss.toFixed(2) + ' · 판매 +' + Math.round((cur.sell - 1) * 100) + '% · Lv.' + lv + ' 외형';
  if (key === 'bait') return '희귀 확률 ×' + cur.luck.toFixed(2) + ' · 입질 속도 ×' + cur.bite.toFixed(2);
  return '';
}
function renderShopV31() {
  const list = $('shopList'); if (!list) return;
  setText('shopCoins', coinText());
  list.innerHTML = UPG_ORDER.map((key) => {
    const u = UPG[key], lv = state.up[key], cur = upCur(key), next = upNext(key);
    const pips = u.levels.map((_, i) => '<i class="' + (i <= lv ? 'on' : '') + '"></i>').join('');
    let effect;
    if (next) effect = '<em>' + esc(upgradeEffectText(key, lv)) + '</em> → ' + esc(upgradeEffectText(key, lv + 1));
    else effect = '<em>' + esc(upgradeEffectText(key, lv)) + '</em> · 최고 등급 달성!';
    let buyHtml;
    if (!next) buyHtml = '<button class="btn" type="button" disabled>MAX</button><p class="shop-cost">최고 등급</p>';
    else {
      const can = ABUSE.infiniteCoins || state.coins >= next.cost;
      buyHtml = '<button class="btn ' + (can ? 'gold' : '') + ' shop-buy-btn" type="button" data-upg="' + key + '">업그레이드</button><p class="shop-cost">' + (ABUSE.infiniteCoins ? '♾️ 무료' : (can ? '' : '🪙 부족 · ') + fmt(next.cost) + '🪙') + '</p>';
    }
    return '<div class="shop-item ' + (!next ? 'maxed' : '') + '" style="--pip:' + u.color + '">' +
      '<div class="shop-icon" aria-hidden="true">' + u.icon + '</div>' +
      '<div class="shop-info"><div class="shop-name-line"><b>' + u.name + '</b><span class="shop-level">Lv.' + lv + '<span class="lvl-pips">' + pips + '</span></span><span class="shop-cur-name">' + esc(next ? (lv === 0 ? '현재: ' + cur.name : cur.name) : cur.name) + '</span></div>' +
      '<div class="shop-desc">' + u.desc + '</div><div class="shop-effect">' + effect + '</div></div>' +
      '<div class="shop-buy">' + buyHtml + '</div></div>';
  }).join('');
  /* 보관함 */
  const hold = state.hold || [];
  const total = holdTotalValue();
  setText('holdTitle', hold.length ? '보관 중 ' + hold.length + '마리 · 예상 판매가 ' + fmt(total) + '🪙' : '보관 중인 물고기가 없어요');
  const sellAll = $('holdSellAll');
  if (sellAll) { sellAll.disabled = !hold.length; sellAll.textContent = hold.length ? '전체 판매 +' + fmt(total) + '🪙' : '전체 판매'; }
  const hl = $('holdList'); if (hl) {
    if (!hold.length) hl.innerHTML = '<div class="hold-empty">포획한 물고기를 보관하면 여기 모여요. 「전체 판매」로 한 번에 팔 수 있어요!</div>';
    else hl.innerHTML = hold.map((c, i) => {
      const sp = FISH_MAP[c.sid]; if (!sp) return '';
      return '<div class="hold-item" style="' + rarityCssVars(c.rarity) + '">' +
        rarityBadge(c.rarity, 'mini') + '<div class="hi-main"><span class="hi-name">' + esc(sp.name) + '</span><span class="hi-meta">' + fmtKg(c.kg) + 'kg · ' + c.cm + 'cm' + (c.spawn ? ' · ✨출현어' : '') + '</span></div>' +
        '<span class="hi-price">+' + fmt(catchPrice(c)) + '🪙</span><button class="btn gold" type="button" data-sell-hold="' + i + '">팔기</button></div>';
    }).join('');
  }
}
function openShop() { closePanelsExcept('shopModal'); Sound.ui(); $('shopModal').classList.add('show'); renderShop(); }

/* ---------------- 친구 / 멀티 ---------------- */
function setNetMsg(text, cls) {
  const el = $('mpNetMsg'); if (!el) return;
  el.textContent = text || ''; el.className = 'net-msg' + (cls ? ' ' + cls : '');
}
function renderInviteLink() {
  const inp = $('mpInviteLink'); if (!inp) return;
  if (!MP.code) { inp.value = ''; return; }
  const link = inviteLinkForRoom(MP.code);
  if (inp.value !== link) inp.value = link;
  const badge = $('mpConnBadge'); if (badge) badge.textContent = isHost() ? '내가 방장이에요' : '친구 방에 접속 중';
}
function updateMultiUI() {
  if (!$('multiModal') || !$('multiModal').classList.contains('show')) return;
  const online = isOnline(), connecting = MP.connecting;
  const offlineArea = $('mpOfflineArea'), onlineArea = $('mpOnlineArea');
  if (offlineArea) offlineArea.hidden = online;
  if (onlineArea) onlineArea.hidden = !online;
  const cb = $('mpCreateBtn'), jb = $('mpJoinBtn');
  if (cb) { cb.disabled = connecting; cb.textContent = connecting && !online ? '연결 중…' : '✨ 방 만들기'; }
  if (jb) jb.disabled = connecting;
  if (online) {
    setText('mpRoomCode', MP.code || '');
    renderInviteLink();
    setText('mpOnlineCount', onlineCount() + '명 접속 중 · 나 포함');
  }
  /* AI 친구 */
  const aiBtn = $('aiToggleBtn'), aiStatus = $('aiStatus');
  if (aiBtn) {
    aiBtn.disabled = online;
    aiBtn.textContent = online ? '온라인 방에서는 친구들과!' : (AI_STATE.enabled ? '😴 AI 친구 쉬게 하기' : '🤖 AI 친구와 함께하기');
  }
  if (aiStatus) aiStatus.textContent = online ? '온라인 방에서는 진짜 친구들과 함께! 방을 나가면 AI 친구를 다시 부를 수 있어요.' : (AI_STATE.enabled ? '루나 · 대장 문어가 같은 바다에서 낚시하고 보스 레이드에도 함께해요.' : '친구가 없어도 AI 친구 2명과 경쟁하고 협동 보스 레이드에 도전할 수 있어요.');
  /* 랭킹 */
  const rankList = getRankingPlayers();
  const rankHtml = rankList.map((p, i) => {
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1);
    return '<div class="rank-row ' + (p.isMe ? 'me' : '') + '">' +
      '<div class="rank-no ' + (i < 3 ? 'top' : '') + '">' + medal + '</div>' +
      '<span class="rank-avatar" style="--pc:' + (p.color || '#5de4ff') + '"></span>' +
      '<div class="rank-main"><div class="rank-name">' + esc(p.name || '어부') + (p.isMe ? '<small>나</small>' : '') + (p.isAI ? '<small>AI</small>' : '') + '</div>' +
      '<div class="rank-stats">' + (p.catches || 0) + '마리 · 최대 ' + fmtKg(p.maxKg || 0) + 'kg' + (p.bestName ? ' (' + esc(p.bestName) + ')' : '') + '</div></div>' +
      '<div class="rank-income">' + fmt(p.income || 0) + '🪙</div></div>';
  }).join('') + (rankList.length === 1 ? '<div class="rank-empty">친구를 초대하거나 AI 친구를 불러보세요. 잡은 수 · 총 수익 · 최대어로 실시간 경쟁해요!</div>' : '');
  if (rankHtml !== UI.lastRankHash) { UI.lastRankHash = rankHtml; const rk = $('mpRanking'); if (rk) rk.innerHTML = rankHtml; }
  /* 보스 */
  const charge = clamp(ROOM.bossCharge || 0, 0, 100);
  const chargeFill = $('mpBossChargeFill'); if (chargeFill) chargeFill.style.width = charge + '%';
  setText('mpBossChargeText', Math.round(charge) + '%');
  const bossBox = $('mpBossBox'), summon = $('mpBossSummonBtn');
  const aiN = (!online && AI_STATE.enabled) ? AI_STATE.players.length : 0;
  const totalP = (online ? onlineCount() : 1) + aiN;
  let bossText = '물고기를 잡아 게이지를 100%까지 채우면 보스를 소환할 수 있어요!';
  if (ROOM.boss) bossText = '👑 ' + ROOM.boss.name + ' 레이드 진행 중! HP ' + fmt(Math.max(0, ROOM.boss.hp)) + ' / ' + fmt(ROOM.boss.maxHp) + ' · 남은 시간 ' + Math.max(0, Math.ceil((ROOM.boss.endsAt - Date.now()) / 1000)) + '초 — 창을 닫고 캐스팅 버튼으로 참전!';
  else if (charge >= 100 && totalP < 2) bossText = '게이지 MAX! 친구를 초대하거나 AI 친구를 불러오면 협동 보스 레이드를 시작할 수 있어요.';
  else if (charge >= 100) bossText = '🔥 레이드 게이지 MAX! 지금 보스를 소환하면 친구들과 함께 크라켄·메갈로돈·레비아탄·황금 고래에 도전해요!';
  if (bossText !== UI.lastBossHash) { UI.lastBossHash = bossText; if (bossBox) bossBox.textContent = bossText; }
  if (summon) {
    summon.disabled = !!ROOM.boss || charge < 100 || totalP < 2;
    summon.textContent = ROOM.boss ? '🔱 레이드 진행 중' : charge >= 100 && totalP >= 2 ? '🔱 보스 소환!' : '🔱 보스 소환 (게이지 100% · 2명 이상)';
  }
  /* 리액션 */
  document.querySelectorAll('#mpReactions .react-btn').forEach((b) => { b.disabled = !(online || AI_STATE.enabled); });
  const reactNote = $('mpReactionNote');
  if (reactNote) reactNote.textContent = online ? '같은 방 친구들의 배 위에 리액션이 둥둥 떠올라요.' : AI_STATE.enabled ? 'AI 친구들이 가끔 리액션을 따라 해요!' : 'AI 친구를 부르거나 방에 들어가면 리액션을 보낼 수 있어요.';
  /* 피드 */
  const feedHtml = feedItems.length ? feedItems.map((f) => '<div class="feed-item"><small>' + f.time + '</small><div>' + f.html + '</div></div>').join('') : '<div class="feed-empty">아직 소식이 없어요. 첫 물고기를 낚아 소식을 전해 보세요!</div>';
  if (feedHtml !== UI.lastFeedHash) { UI.lastFeedHash = feedHtml; const mf = $('mpFeed'); if (mf) mf.innerHTML = feedHtml; }
}
function renderMultiUI() { updateMultiUI(); }
function openMulti() {
  closePanelsExcept('multiModal'); Sound.ui();
  const ni = $('mpNameInput'); if (ni) ni.value = state.name;
  $('multiModal').classList.add('show'); updateMultiUI();
}
function savePlayerName(raw, fromMulti) {
  const name = cleanName(raw, state.name || randomFisherName());
  state.name = name; saveGame();
  const ni = $('mpNameInput'); if (ni && ni.value !== name) ni.value = name;
  const si = $('setNameInput'); if (si && si.value !== name) si.value = name;
  showToast('✏️ 이름을 「' + name + '」로 바꿨어요.', 'good'); Sound.ui();
  if (MP.status === 'client') sendToHost({ t: 'hello', profile: Object.assign(myProfile(), { name }) });
  else if (MP.status === 'host') { if (ROOM.players[MP.id]) ROOM.players[MP.id].name = name; hostBroadcast('snapshot', { room: roomSnapshot() }); }
  updateAllUI();
}
function openShareBox() {
  const stats = state.stats, cnt = codexCount();
  let link = '';
  if (isOnline() && MP.code) link = inviteLinkForRoom(MP.code);
  else { const base = baseUrlForShare(); link = base || ''; }
  let text = '🎣 전설의 심해 낚시 도전장!\n';
  text += '나의 기록: 최대어 ' + (stats.maxKg ? fmtKg(stats.maxKg) + 'kg (' + (stats.bestName || '전설 어종') + ')' : '아직 기록 없음') + ' · 총 수익 ' + fmt(stats.totalIncome || 0) + '🪙 · 도감 ' + cnt + '/' + FISH.length + '\n';
  if (isOnline() && MP.code) text += '같은 바다에서 겨뤄보자! 👉 방 코드: ' + MP.code + '\n' + link;
  else text += '같은 바다에서 겨뤄보자! 👉 ' + (link || '전설의 심해 낚시');
  const box = $('mpShareBox'), ta = $('mpShareText');
  if (box) box.hidden = false; if (ta) ta.value = text;
  Sound.ui();
}

/* ---------------- 설정 / 업데이트 노트 ---------------- */
function renderUpdatesList() {
  const list = $('updatesList'); if (!list) return;
  setText('updatesVersion', ADMIN.version || '');
  const logs = ADMIN.logs && ADMIN.logs.length ? ADMIN.logs : [{ id: 'x', date: '', title: '업데이트 노트가 없어요', text: '새 소식이 올라오면 여기에 표시돼요.' }];
  list.innerHTML = logs.map((l) => '<div class="update-item"><small>' + esc(l.date || '') + '</small><b>' + esc(l.title || '') + '</b><p>' + esc(l.text || '') + '</p></div>').join('');
}
function openSettings() {
  closePanelsExcept('settingsModal'); Sound.ui();
  const si = $('setNameInput'); if (si) si.value = state.name;
  updateSoundUI();
  $('settingsModal').classList.add('show');
}

/* ---------------- 포획 / 보스 결과 모달 ---------------- */
function openCatchModal(c) {
  const card = $('catchCard'); if (!card) return;
  const sp = c.sp, m = rarityMeta(c.rarity);
  card.className = 'catch-card rarity-' + c.rarity;
  const kicker = { common: '포획 성공!', rare: '레어 포획!', epic: '에픽 포획!', legendary: '전설 포획!!', mythic: '신화 포획!!', divine: '디바인 강림!!', boss: '보스 격파!!' }[c.rarity] || '포획 성공!';
  setText('catchKicker', kicker);
  const rl = $('catchRarityLabel'); if (rl) { rl.className = 'rbadge r-' + c.rarity; rl.textContent = m.label; }
  setText('catchName', sp.name);
  const nb = $('catchNewBadge'), rb = $('catchRecordBadge');
  if (nb) nb.hidden = !c.isNew; if (rb) rb.hidden = !c.isRecord;
  setText('catchDesc', sp.desc);
  setText('catchCm', c.cm + 'cm'); setText('catchKg', fmtKg(c.kg) + 'kg');
  setText('catchZone', sp.zone === 0 ? '0–50m' : sp.zone === 1 ? '50–200m' : sp.zone === 2 ? '200–500m' : '500–1,200m');
  setText('catchRarity', m.label);
  const sn = $('catchSpawnNote'); if (sn) sn.hidden = !c.isSpawn;
  const price = catchPrice(c);
  setText('catchPrice', fmt(price) + ' 🪙');
  const sellBtn = $('sellCatchBtn'); if (sellBtn) sellBtn.textContent = '💰 팔기 +' + fmt(price) + '🪙';
  $('catchModal').classList.add('show');
  requestAnimationFrame(() => { const cv = $('catchCanvas'); if (cv) drawFishArt(cv, sp, { locked: false, w: 560, h: 360 }); });
}
function closeCatchModal() { const el = $('catchModal'); if (el) el.classList.remove('show'); }
function openBossResultModal(res) {
  const card = $('bossResultCard'); if (!card) return;
  const fishName = res.boss ? res.boss.name : '보스';
  card.className = 'boss-result-sheet' + (res.success ? '' : ' fail');
  setText('bossResultIcon', res.success ? '👑' : '🌊');
  setText('bossResultTitle', res.success ? fishName + ' 격파!!' : '레이드 실패…');
  setText('bossResultDesc', res.success ? '친구들과 힘을 합쳐 심연의 보스를 쓰러뜨렸어요!' : '시간이 다 되어 보스가 깊은 바다로 사라졌어요.');
  setText('bossResultReward', res.success ? '+' + fmt(res.reward) + ' 🪙' : '보상 없음');
  const meta = $('bossResultMeta');
  if (meta) {
    if (res.success) {
      meta.innerHTML = 'MVP <b>' + esc(res.mvpName || state.name) + '</b> · 내 딜 ' + fmt(res.myDamage || 0) + ' / 전체 ' + fmt(res.totalDamage || 0) + '<br>도감에 ' + res.fishName + ' ' + fmtKg(res.kg || 0) + 'kg ' + (res.isNew ? 'NEW 등록!' : res.isRecord ? '신기록 갱신!' : '기록 등록!');
    } else meta.textContent = '다음엔 친구와 힘을 더 모아 다시 도전해요!';
  }
  $('bossResultModal').classList.add('show');
}

/* ---------------- 긴급 공지 · 일반 공지(2초) & 코인 폭탄 ---------------- */
function showEmergencyNotice(text, duration, from) {
  const el = $('noticeBanner'); if (!el) return;
  clearTimeout(UI.noticeTimer); clearTimeout(UI.normalNoticeTimer);
  el.classList.remove('normal', 'normal-out'); el.dataset.kind = 'urgent';
  setText('noticeKicker', '🚨 긴급 공지 🚨');
  setText('noticeText', text || '🚨 긴급 공지!');
  setText('noticeSub', (from ? '— ' + from + '님의 ' : '— ') + '긴급 공지 · 잠시 후 자동으로 사라져요');
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  Sound.noticeSiren(); startFlash('red'); triggerShake(10); vibrate([40, 50, 40, 50, 130]);
  addBurst(VIEW.W / 2, VIEW.H * 0.22, 42, ['#ffd166', '#ff6b7f', '#ffffff'], { minSpeed: 90, maxSpeed: 320, gravity: 120, minLife: 0.7, maxLife: 1.5 });
  addFeed('📢 <b>긴급 공지</b> ' + esc(text || ''));
  UI.noticeTimer = setTimeout(() => dismissEmergencyNotice(), clamp(duration || 8000, 2500, 20000));
}
/* 📣 일반 공지 — 사용자 화면에 딱 2초 동안 보였다가 부드럽게 사라져요 (중복 도착 시 타이머 리셋) */
function showNormalNotice(text, from, duration) {
  const el = $('noticeBanner'); if (!el) return;
  const ms = clamp(Number(duration) || 2000, 800, 6000);
  const sig = String(text || '') + '|' + String(from || '');
  const nowN = Date.now();
  /* 같은 공지가 방 이벤트·전섭 이벤트로 중복 도착해도 한 번만 표시 (깜빡임 방지) */
  if (!el.hidden && el.dataset.kind === 'normal' && UI._normalSig === sig && nowN - (UI._normalAt || 0) < Math.max(1200, ms)) return;
  clearTimeout(UI.noticeTimer); clearTimeout(UI.normalNoticeTimer);
  UI._normalSig = sig; UI._normalAt = nowN;
  el.classList.remove('normal-out'); el.classList.add('normal'); el.dataset.kind = 'normal';
  setText('noticeKicker', '📣 일반 공지');
  setText('noticeText', text || '📢 일반 공지');
  setText('noticeSub', (from ? '— ' + from + '님의 ' : '— ') + '일반 공지');
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  el.hidden = false;
  try { Sound.ui(); } catch (e) {}
  addFeed('📣 <b>일반 공지</b> ' + esc(text || ''));
  UI.normalNoticeTimer = setTimeout(() => {
    el.classList.add('normal-out');
    UI.normalNoticeTimer = setTimeout(() => { el.hidden = true; el.classList.remove('normal', 'normal-out'); delete el.dataset.kind; UI._normalSig = ''; }, 480);
  }, ms);
}
function dismissEmergencyNotice() {
  clearTimeout(UI.noticeTimer); UI.noticeTimer = null;
  clearTimeout(UI.normalNoticeTimer); UI.normalNoticeTimer = null;
  const el = $('noticeBanner'); if (el) { el.hidden = true; el.classList.remove('normal', 'normal-out'); delete el.dataset.kind; }
}
function handleCoinGift(amount, from) {
  amount = clamp(Math.round(Number(amount) || 0), 1, 1000000000);
  addCoins(amount, 'gift');
  Sound.gift(); startFlash('gold'); triggerShake(7); vibrate([20, 30, 20, 30, 60]);
  addFloatText(VIEW.W / 2, VIEW.H * 0.34, '🎁 +' + fmt(amount) + '🪙', '#ffe08a', 36);
  addBurst(VIEW.W / 2, VIEW.H * 0.34, 54, ['#ffe08a', '#ffbf47', '#fff4c4'], { minSpeed: 70, maxSpeed: 300, up: 80, gravity: 210, minLife: 0.7, maxLife: 1.6, type: 'circle' });
  showToast('🎁 ' + (from || '어드민') + '님이 전원에게 ' + fmt(amount) + '🪙 선물 폭탄!!', 'good');
  addFeed('🎁 <b>전원 코인 폭탄!</b> ' + esc(from || '어드민') + '님이 모두에게 +' + fmt(amount) + '🪙');
  updateAllUI();
}

/* ---------------- 관리자 PIN / 패널 ---------------- */
function openPinModal(target) {
  Sound.unlock();
  const modal = $('pinModal'); if (!modal) return;
  UI.pinTarget = target === 'hack' ? 'hack' : 'light';
  const hack = UI.pinTarget === 'hack';
  setText('pinTitle', hack ? '☢ 핵 관리자 인증' : '🛠️ 라이트 관리자 인증');
  setText('pinTargetSub', hack ? '☢ MEGA HACK 패널 진입 — PIN을 입력해 주세요.' : '관리자 패널 라이트 진입 — PIN을 입력해 주세요.');
  const sheet = document.querySelector('#pinModal .pin-sheet'); if (sheet) sheet.classList.toggle('hack-pin', hack);
  $('pinInput').value = ''; $('pinError').textContent = '';
  modal.classList.add('show');
  setTimeout(() => { try { $('pinInput').focus(); } catch (e) {} }, 60);
}
function closePinModal() { const m = $('pinModal'); if (m) m.classList.remove('show'); }
function submitPin() {
  const inp = $('pinInput'), err = $('pinError'); if (!inp) return;
  if (String(inp.value) === String(ADMIN.pin)) {
    UI.adminUnlocked = true; UI.adminPin = String(inp.value); closePinModal(); err.textContent = '';
    Sound.adminHit();
    try { GLOBAL.verifyAdmin(UI.adminPin); } catch (e) {}
    if (UI.pinTarget === 'hack') openHackModal(); else openAdminModal();
  } else {
    err.textContent = 'PIN이 올바르지 않아요.';
    const sheet = document.querySelector('#pinModal .pin-sheet');
    if (sheet) { sheet.classList.remove('shake'); void sheet.offsetWidth; sheet.classList.add('shake'); }
    inp.value = ''; setTimeout(() => { try { inp.focus(); } catch (e) {} }, 80);
    Sound.deny();
  }
}
function openAdminModal() {
  closePanelsExcept('adminModal');
  const m = $('adminModal'); if (!m) return;
  m.classList.add('show');
  document.body.classList.add('admin-open');
  UI.tickerDraftOn = !!ADMIN.noticeEnabled;
  const vi = $('admVersionInput'); if (vi) vi.value = ADMIN.version || '';
  const tt = $('admTickerText'); if (tt) tt.value = ADMIN.noticeText || '';
  renderAdminPanel();
  switchAdminTab(UI.adminTab || 'abuse');
}
function openHackModal() {
  closePanelsExcept('hackModal');
  const m = $('hackModal'); if (!m) return;
  m.classList.add('show');
  document.body.classList.add('admin-open');
  try { initHackPanelOnce(); } catch (e) { console.warn('[HACK] init', e); }
  updateHackPanel();
  switchHackTab(HACK.tab || 'seq');
  try { Sound.adminHit(); } catch (e) {}
}
function switchHackTab(tab) {
  if (!['seq', 'bomb', 'modes', 'power', 'global', 'event', 'bgm', 'prob', 'light'].includes(tab)) tab = 'seq';
  HACK.tab = tab;
  document.querySelectorAll('.hack-tab').forEach((b) => {
    const on = b.dataset.htab === tab; b.classList.toggle('on', on);
    if (on) { try { b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {} }
  });
  document.querySelectorAll('.hack-pane').forEach((p) => p.classList.toggle('on', p.id === 'htab-' + tab));
  if (tab === 'seq') { renderSeqList(); updateSeqRunUI(); }
  if (tab === 'bomb') { renderFishPicker('bomb'); updateBombStatus(); }
  if (tab === 'modes' || tab === 'power' || tab === 'global') { updateHackPanel(); }
  if (tab === 'global') updateHackGlobalUI();
  if (tab === 'event' && typeof renderSchedPanel === 'function') renderSchedPanel();
  if (tab === 'bgm' && typeof renderHackBgmForm === 'function') renderHackBgmForm(true);
  if (tab === 'prob' && typeof renderHackProbPanel === 'function') renderHackProbPanel();
}
function switchAdminTab(tab) {
  if (!['abuse', 'resource', 'notice', 'bgm', 'auction', 'json', 'event'].includes(tab)) tab = 'abuse';
  UI.adminTab = tab;
  document.querySelectorAll('.admin-tab').forEach((b) => b.classList.toggle('on', b.dataset.atab === tab));
  document.querySelectorAll('.admin-pane').forEach((p) => p.classList.toggle('on', p.id === 'atab-' + tab));
  if (tab === 'bgm' && typeof renderAdminBgmForm === 'function') renderAdminBgmForm(false);
  if (tab === 'auction' && typeof renderAdminAuctionForm === 'function') renderAdminAuctionForm();
  if (tab === 'event' && typeof renderSchedPanel === 'function') renderSchedPanel();
}