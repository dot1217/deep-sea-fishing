'use strict';
function hostClearSpawn(reason, winner, spawnId) {
  const list = ROOM.spawns || [];
  if (!spawnId) {
    if (!list.length) return;
    ROOM.spawns = [];
    const ev = { type: 'spawnClear', spawnId: null, reason: reason || 'expire', winner: winner || null };
    if (MP.status === 'host') broadcastEvent(ev);
    else if (MP.status === 'offline') handleEvent(ev);
    return;
  }
  if (!roomSpawnById(spawnId)) return;
  ROOM.spawns = list.filter((s) => s.id !== spawnId);
  const ev = { type: 'spawnClear', spawnId, reason: reason || 'expire', winner: winner || null };
  if (MP.status === 'host') broadcastEvent(ev);
  else if (MP.status === 'offline') handleEvent(ev);
}
/* 새 출현어를 바다에 ADD (기존 출현어는 그대로 유지) */
function hostSetSpawn(spawn) {
  if (!spawn || !spawn.id) return false;
  if (ROOM.boss) { if (typeof showToast === 'function') showToast('보스 레이드 중에는 출현어가 잠시 숨어요!', 'warn'); return false; }
  const list = ROOM.spawns || (ROOM.spawns = []);
  const idx = list.findIndex((s) => s.id === spawn.id);
  if (idx >= 0) { list[idx] = clone(spawn); return true; }
  list.push(clone(spawn));
  if (MP.status === 'host') broadcastEvent({ type: 'spawn', spawn: clone(spawn) });
  else if (MP.status === 'offline') handleEvent({ type: 'spawn', spawn: clone(spawn) });
  return true;
}
function hostAddBossCharge(n) {
  if (MP.status !== 'host' && MP.status !== 'offline') return;
  ROOM.bossCharge = clamp((ROOM.bossCharge || 0) + n, 0, 100);
  if (typeof updateMultiUI === 'function') updateMultiUI();
}

/* 매 프레임 네트워크 틱 (UI init 루프에서 호출) */
function netTick(now) {
  if (MP.status === 'host') {
    if (ROOM.players[MP.id]) ROOM.players[MP.id] = normalizeRoomPlayer(MP.id, Object.assign({}, myProfile(), { color: '#5de4ff', name: state.name }));
    if (now - MP.lastSnapSent > 180) {
      MP.lastSnapSent = now;
      hostBroadcast('snapshot', { room: roomSnapshot() });
    }
  } else if (MP.status === 'client') {
    if (now - MP.lastStateSent > 170) {
      MP.lastStateSent = now;
      sendToHost({ t: 'state', state: myNetState() });
    }
  }
}

/* 초대 링크/도전장용 현재 주소 */
function baseUrlForShare() {
  try {
    if (location.protocol === 'file:') return '';
    const u = new URL(location.href);
    u.search = ''; u.hash = '';
    return u.toString();
  } catch (e) { return ''; }
}
function inviteLinkForRoom(code) {
  const base = baseUrlForShare();
  if (!base) return '?room=' + code;
  return base + '?room=' + code;
}

/* ============================================================
   게임 핵심 — 캐스팅 · 챔질 · 텐션 · 포획 · 출현어 · 보스 · AI
   ============================================================ */
const GAME = {
  phase: 'idle', charging: false, charge: 0, chargeStart: 0,
  aimedSpawnId: null, castSpawnId: null, castTargetDepth: 0, pendingFish: null,
  lureDepth: 0, sink: { from: 0, to: 0, start: 0, dur: 1000 }, approach: 0,
  lureFx: null, lureX: 0, fishSide: -1, approachFrom: null, approachStart: 0, approachDur: 400,
  bite: { at: 0, start: 0, window: 1150, nextNibble: 0 },
  fish: null, fight: null, pendingCatch: null, pendingBossResult: null,
  boss: { joined: false, tension: 0, reeling: false, downUntil: 0, joinedBossId: null, pendingDmg: 0 },
  myEmoji: '', myEmojiUntil: 0, reactCd: 0,
  lastBubbleAt: 0, lastWarnAt: 0, lastNibbleAt: 0
};
/* ---------- 출현어 목록(멀티 스폰) 상태 ----------
   SPAWNS 배열이 원본 — 여러 마리를 연속 소환해도 각자 독립 id·유영 경로·claim·만료를 가져요.
   예전 코드/테스트 호환용으로 SPAWN 은 '조준 중인 출현어 || 가장 최근 출현어'를 돌려주는 읽기 전용 getter예요. */
let SPAWNS = [];
function spawnById(id) { return id ? (SPAWNS.find((s) => s.id === id) || null) : null; }
function roomSpawnById(id) { return id ? ((ROOM.spawns || []).find((s) => s.id === id) || null) : null; }
function liveSpawns(now) { const t = now || Date.now(); return SPAWNS.filter((s) => s.endsAt > t); }
function spawnFocus() { const aimed = getAimedSpawn(); if (aimed) return aimed; const list = liveSpawns(); return list.length ? list[list.length - 1] : null; }
try { Object.defineProperty(window, 'SPAWN', { configurable: true, get() { return spawnFocus(); } }); } catch (e) {}
let nextSpawnAt = 0;
const AI_STATE = { enabled: !!state.aiFriends, players: [], bossAcc: {} };

/* ---------------- 표시/코인 유틸 ---------------- */
function addCoins(amount, reason) {
  amount = Math.round(Number(amount) || 0);
  if (!amount) return;
  state.coins = Math.max(0, state.coins + amount);
  saveGame();
  if (typeof bumpCoinsUI === 'function') bumpCoinsUI();
  if (typeof updateHUD === 'function') updateHUD();
}
function spendCoins(cost) {
  cost = Math.max(0, Math.round(Number(cost) || 0));
  if (ABUSE.infiniteCoins) return true;
  if (state.coins < cost) return false;
  state.coins -= cost; saveGame();
  if (typeof updateHUD === 'function') updateHUD();
  return true;
}
function buyUpgrade(key) {
  const next = upNext(key);
  if (!next) return;
  if (!spendCoins(next.cost)) {
    Sound.deny(); showToast('🪙 코인이 부족해요! 물고기를 팔아 모아 보세요.', 'warn');
    return;
  }
  state.up[key] = Math.min(UPG[key].levels.length - 1, state.up[key] + 1);
  saveGame(); Sound.coin();
  showToast('⬆️ ' + UPG[key].name + ' Lv.' + state.up[key] + ' · ' + next.name, 'good');
  updateAllUI();
  if (typeof renderShop === 'function') renderShop();
  if (typeof renderMultiUI === 'function') renderMultiUI();
}
function sellHoldItem(index) {
  const c = state.hold[index]; if (!c) return;
  const value = catchPrice(c);
  state.hold.splice(index, 1);
  state.stats.totalIncome = (state.stats.totalIncome || 0) + value;
  addCoins(value, 'sell'); saveGame(); Sound.coin();
  showToast('💰 ' + (FISH_MAP[c.sid] ? FISH_MAP[c.sid].name : '물고기') + ' 판매 +' + fmt(value) + '🪙', 'good');
  updateAllUI(); if (typeof renderShop === 'function') renderShop();
}
function sellAllHold() {
  if (!state.hold.length) { showToast('보관함이 비어 있어요.', 'info'); return; }
  const count = state.hold.length, value = holdTotalValue();
  state.hold = [];
  state.stats.totalIncome = (state.stats.totalIncome || 0) + value;
  addCoins(value, 'sell'); saveGame(); Sound.gift();
  showToast('💰 ' + count + '마리 판매 완료! +' + fmt(value) + '🪙', 'good');
  addFloatText(VIEW.W / 2, VIEW.H * 0.4, '+' + fmt(value) + '🪙', '#ffe08a', 30);
  updateAllUI(); if (typeof renderShop === 'function') renderShop();
}

/* ---------------- 어종 선택 / 인스턴스 ---------------- */
function baitLuckMul(r) {
  if (r === 'common' || r === 'boss') return 1;
  const m = RARITY[r].luckPow || 0;
  return Math.pow(totalLuckMul(), m);
}
function pickSpeciesForDepth(depth) {
  let candidates, weights = {};
  const forceHigh = (typeof HACK !== 'undefined' && HACK.forceHighUntil && HACK.forceHighUntil > Date.now());
  if (forceHigh) {
    /* 🎯 핵: 무조건 100% 신규/디바인+ 확률 (1분) */
    candidates = CAST_FISH.filter((f) => DIVINE_PLUS.includes(f.rarity));
    DIVINE_PLUS.forEach((r) => { weights[r] = Math.max(0.05, Number(ADMIN.rarityWeights[r]) || 0); });
  } else if (ABUSE.luckMax) {
    candidates = CAST_FISH.filter((f) => HIGH_RARITIES.includes(f.rarity));
    HIGH_RARITIES.forEach((r) => { weights[r] = Math.max(0.05, Number(ADMIN.rarityWeights[r]) || 0); });
  } else {
    const z = zoneAtDepth(depth);
    candidates = CAST_FISH.filter((f) => f.zone === z);
    candidates.forEach((f) => { if (!(f.rarity in weights)) weights[f.rarity] = Math.max(0, (Number(ADMIN.rarityWeights[f.rarity]) || 0) * baitLuckMul(f.rarity)); });
    if (!candidates.length || Object.values(weights).reduce((a, b) => a + b, 0) <= 0) {
      candidates = CAST_FISH.filter((f) => f.zone === z && ['common', 'rare'].includes(f.rarity));
      candidates.forEach((f) => { weights[f.rarity] = RARITY[f.rarity].weight; });
      if (!candidates.length) candidates = [FISH_MAP.godeungeo];
    }
  }
  /* 🍀 행운 버프(60초): 희귀어(레어 이상) 확률 가중치 2배 */
  if (!ABUSE.luckMax && typeof buffActive === 'function' && buffActive('luck')) {
    Object.keys(weights).forEach((r) => { if (r !== 'common') weights[r] = (weights[r] || 0) * 2; });
  }
  const rarities = Object.keys(weights).filter((r) => candidates.some((f) => f.rarity === r) && weights[r] > 0);
  if (!rarities.length) return pick(candidates);
  const total = rarities.reduce((a, r) => a + weights[r], 0);
  let roll = Math.random() * total, chosenR = rarities[0];
  for (const r of rarities) { if (roll < weights[r]) { chosenR = r; break; } roll -= weights[r]; }
  return pick(candidates.filter((f) => f.rarity === chosenR));
}
function sizeFactor(sp, kg, cm) {
  const wr = clamp((kg - sp.kg[0]) / Math.max(0.0001, sp.kg[1] - sp.kg[0]), 0, 1);
  const lr = clamp((cm - sp.cm[0]) / Math.max(0.0001, sp.cm[1] - sp.cm[0]), 0, 1);
  return clamp(wr * 0.6 + lr * 0.4, 0, 1);
}
function makeFishInstance(sp, opts) {
  opts = opts || {};
  const wr = opts.large ? rnd(0.65, 1.0) : Math.pow(Math.random(), 1.7);
  const sm = (opts.sizeMul != null ? opts.sizeMul : fishSizeMul());
  const kg = Math.round((sp.kg[0] + (sp.kg[1] - sp.kg[0]) * wr) * sm * 100) / 100;
  const cm = Math.round((sp.cm[0] + (sp.cm[1] - sp.cm[0]) * clamp(wr * 0.78 + rnd(0, 0.28), 0, 1)) * sm);
  const sf = sizeFactor(sp, kg, cm);
  let rawPrice = sp.price * (0.8 + 0.55 * sf);
  if (opts.spawnBonus) rawPrice *= 1.5;
  return {
    sp, rarity: sp.rarity, kg, cm, rawPrice: Math.round(rawPrice),
    isSpawn: !!opts.isSpawn, spawnId: opts.spawnId || null, perfect: false
  };
}
function recordCatch(fish) {
  const sp = fish.sp;
  const prev = state.codex[sp.id];
  const isNew = !prev;
  const isRecord = !prev || fish.kg > (prev.maxKg || 0);
  state.codex[sp.id] = {
    maxKg: Math.max(fish.kg, prev ? prev.maxKg || 0 : 0),
    maxCm: Math.max(fish.cm, prev ? prev.maxCm || 0 : 0),
    count: (prev ? prev.count || 0 : 0) + 1
  };
  state.stats.catches = (state.stats.catches || 0) + 1;
  if (fish.perfect) state.stats.perfects = (state.stats.perfects || 0) + 1;
  if (fish.kg > (state.stats.maxKg || 0)) { state.stats.maxKg = fish.kg; state.stats.bestName = sp.name; }
  if (sp.boss) state.stats.bossKills = (state.stats.bossKills || 0) + 1;
  saveGame();
  return { isNew, isRecord, fish };
}

/* ---------------- 출현어 스폰 (계훔 감성) ---------------- */
function spawnDepthFor(sp) {
  const ranges = [[24, 46], [78, 188], [265, 475], [640, 1040]];
  const r = ranges[sp.zone] || ranges[3];
  return Math.round(rnd(r[0], r[1]));
}
function createSpawnSpec(opts) {
  opts = opts || {};
  let sp, rarity = opts.rarity, school = !!opts.school, name, depth, duration;
  if (school) {
    sp = FISH_MAP.goldenmack; rarity = 'legendary'; name = '황금 물고기 떼';
    depth = opts.depth != null ? opts.depth : rnd(105, 170); duration = 28000;
  } else {
    if (opts.fishId && FISH_MAP[opts.fishId]) { sp = FISH_MAP[opts.fishId]; rarity = sp.rarity; }
    else {
      rarity = rarity || 'legendary';
      const pool = CAST_FISH.filter((f) => f.rarity === rarity);
      sp = pool.length ? pick(pool) : pick(CAST_FISH.filter((f) => HIGH_RARITIES.includes(f.rarity)));
      rarity = sp.rarity;
    }
    name = sp.name;
    depth = opts.depth != null ? opts.depth : spawnDepthFor(sp);
    const durMap = { legendary: 30000, mythic: 34000, divine: 38000, cosmic: 42000, celestial: 46000, eternal: 50000, omega: 60000, genesis: 72000, absolute: 84000, boss: 45000 };
    duration = durMap[rarity] || 26000;
  }
  if (opts.duration) duration = opts.duration;
  const now = Date.now();
  return {
    id: 'sp_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 6),
    fishId: sp.id, name, rarity, school, depth: Math.round(depth),
    endsAt: now + duration, duration, startedAt: now, source: opts.source || 'auto',
    claimedBy: null, claimedByName: null
  };
}
function scheduleNextAutoSpawn(delay) {
  const turbo = modeOn('turbo') ? 0.35 : 1;
  nextSpawnAt = Date.now() + (delay != null ? delay : rnd(22000, 35000)) * turbo;
}
function rollAutoSpawnRarity() {
  const w = {}; let total = 0;
  for (const r of Object.keys(DEFAULT_SPAWN_WEIGHTS)) {
    const ratio = clamp((Number(ADMIN.rarityWeights[r]) || 0) / DEFAULT_RARITY_WEIGHTS[r], 0, 25);
    w[r] = DEFAULT_SPAWN_WEIGHTS[r] * ratio; total += w[r];
  }
  if (total <= 0) return null;
  if (ADMIN.luckMax) { ['divine', 'cosmic', 'celestial', 'eternal', 'omega', 'genesis', 'absolute'].forEach((r) => { w[r] = (w[r] || 0) * 2.5; }); total = Object.values(w).reduce((a, b) => a + b, 0); }
  let roll = Math.random() * total;
  for (const r of Object.keys(w)) { if (roll < w[r]) return r; roll -= w[r]; }
  return 'legendary';
}
function autoSpawnTick(now) {
  if (MP.status === 'client') return;
  if (ROOM.boss) return;
  if (typeof RAID !== 'undefined' && RAID.active) return; /* 🌐 전섭 레이드 중에는 출현어 자동 소환 잠시 정지 */
  /* 만료된 출현어는 각자 독립적으로 정리 */
  const list = ROOM.spawns || [];
  if (list.length) {
    if (MP.status === 'host' || MP.status === 'offline') {
      list.filter((sp) => now >= sp.endsAt).forEach((sp) => hostClearSpawn('expire', null, sp.id));
    }
    return; /* 자동 소환은 바다에 출현어가 하나도 없을 때만 */
  }
  if (!nextSpawnAt) scheduleNextAutoSpawn(14000);
  if (now < nextSpawnAt) return;
  scheduleNextAutoSpawn();
  const tier = rollAutoSpawnRarity();
  if (!tier) { scheduleNextAutoSpawn(20000); return; }
  /* 🎁 가끔(약 16%) 황금 보물상자가 둥둥 떠다녀요 */
  const chestChance = typeof hackChestChance === 'function' ? hackChestChance() : 0.16 * upgChestChanceMul();
  const spec = Math.random() < chestChance ? createChestSpec({ source: 'auto' }) : createSpawnSpec({ rarity: tier, source: 'auto' });
  hostSetSpawn(spec);
}
/* 출현어 1마리를 바다 목록에 추가(또는 같은 id 갱신) — 기존 출현어들은 그대로 유지 */
function applySpawnLocal(spawn, ev) {
  ev = ev || {};
  if (!spawn || !spawn.id) return;
  const existing = spawnById(spawn.id);
  if (existing) {
    existing.endsAt = spawn.endsAt; existing.claimedBy = spawn.claimedBy || null; existing.claimedByName = spawn.claimedByName || null;
    const rsp = roomSpawnById(spawn.id); if (rsp) { rsp.endsAt = existing.endsAt; rsp.claimedBy = existing.claimedBy; rsp.claimedByName = existing.claimedByName; }
    if (typeof updateSpawnUI === 'function') updateSpawnUI();
    return;
  }
  const sp = clone(spawn);
  SPAWNS.push(sp);
  if (MP.status !== 'client') {
    if (!ROOM.spawns) ROOM.spawns = [];
    if (!roomSpawnById(sp.id)) ROOM.spawns.push(clone(sp));
  }
  if (MP.status === 'host' || MP.status === 'offline') scheduleNextAutoSpawn(Math.max(12000, (sp.duration || 30000) + rnd(17000, 28000)));
  if (typeof updateSpawnUI === 'function') updateSpawnUI();
  if (!ev.sync) {
    const m = rarityMeta(sp.rarity);
    Sound.spawnAlert(sp.rarity);
    startFlash(sp.rarity === 'divine' ? 'prism' : sp.rarity === 'mythic' ? 'red' : sp.rarity === 'legendary' ? 'gold' : '');
    triggerShake(sp.rarity === 'divine' ? 12 : sp.rarity === 'mythic' ? 8 : 4);
    vibrate(sp.rarity === 'divine' ? [30, 40, 30, 40, 80] : sp.rarity === 'mythic' ? [25, 30, 60] : [20, 30]);
    const spPos = spawnSwimPos(sp, Date.now());
    const sx = spPos.x, sy = spPos.y;
    const cols = rarityColors(sp.rarity);
    addBurst(sx, sy, m.particles, cols, { minSpeed: 40, maxSpeed: 250, gravity: 40, minLife: 0.7, maxLife: 1.7, type: 'star' });
    addBurst(VIEW.W / 2, VIEW.H * 0.28, Math.round(m.particles * 0.6), cols, { minSpeed: 90, maxSpeed: 320, gravity: 130, minLife: 0.6, maxLife: 1.3, type: sp.rarity === 'divine' || sp.rarity === 'mythic' ? 'star' : 'confetti' });
    addFloatText(VIEW.W / 2, VIEW.H * 0.26, '[' + m.label + '] ' + sp.name + ' 출현!', m.color, sp.rarity === 'divine' ? 30 : 24);
    addFeed('🌟 ' + rarityBadge(sp.rarity, 'mini') + ' <b>' + esc(sp.name) + '</b>이(가) ' + sp.depth + 'm 해역에 나타났어요! (' + Math.round((sp.duration || 30000) / 1000) + '초)');
    const banner = $('spawnBanner');
    if (banner) { banner.classList.remove('pop'); void banner.offsetWidth; banner.classList.add('pop'); }
  }
  if (typeof updateMultiUI === 'function') updateMultiUI();
  if (typeof updateHUD === 'function') updateHUD();
}
/* 로컬 목록만 비움 (방/전섭 전파 없음) */
function clearSpawnsLocalOnly() {
  SPAWNS = [];
  if (ROOM.spawns && ROOM.spawns.length) ROOM.spawns = [];
  if (GAME.aimedSpawnId) GAME.aimedSpawnId = null;
  if (typeof updateSpawnUI === 'function') updateSpawnUI();
  if (typeof updateMultiUI === 'function') updateMultiUI();
}
/* 전섭/방 전체 출현어 정리 — 호스트/솔로는 방에도 전파, 클라이언트는 로컬만 */
function applySpawnClearAll() {
  if (MP.status === 'host' || MP.status === 'offline') hostClearSpawn('adminClear');
  else clearSpawnsLocalOnly();
}
/* 소켓 끊김 등 조용한 초기화 (이벤트 없이) */
function clearSpawnLocalSilent() {
  SPAWNS = []; GAME.aimedSpawnId = null; ROOM.spawns = [];
  if (typeof updateSpawnUI === 'function') updateSpawnUI();
}
function getAimedSpawn() {
  if (!GAME.aimedSpawnId) return null;
  const sp = spawnById(GAME.aimedSpawnId);
  if (!sp) return null;
  if (sp.endsAt <= Date.now()) return null;
  if (sp.claimedBy && sp.claimedBy !== MP.id) return null;
  return sp;
}
function aimSpawn(spawnId) {
  const sp = spawnById(spawnId);
  if (!sp) { showToast('출현어가 이미 사라졌어요.', 'warn'); return; }
  if (sp.endsAt <= Date.now()) { showToast('출현 시간이 끝났어요.', 'warn'); return; }
  if (sp.claimedBy && sp.claimedBy !== MP.id) { showToast('⏳ ' + (sp.claimedByName || '친구') + '님이 먼저 도전 중이에요!', 'warn'); return; }
  if (ROOM.boss) { showToast('보스 레이드 중에는 출현어를 노릴 수 없어요!', 'warn'); return; }
  if (!['idle', 'charging'].includes(GAME.phase)) { showToast('먼저 낚싯줄을 정리해 주세요!', 'warn'); return; }
  const target = getAimedSpawn();
  if (target && target.id === spawnId) {
    GAME.aimedSpawnId = null; showToast('🎯 조준을 풀었어요.', 'info');
  } else {
    if (GAME.phase === 'charging') { GAME.charging = false; GAME.phase = 'idle'; }
    GAME.aimedSpawnId = spawnId;
    const m = rarityMeta(sp.rarity);
    showToast('🎯 [' + m.label + '] ' + sp.name + ' · ' + sp.depth + 'm를 노려요! 캐스팅 버튼을 누르면 바로 출발!', 'good');
    Sound.ui();
  }
  updateAllUI();
}
function handleSpawnCatchInHost(pid, info) {
  const wasSpawn = !!(info && info.spawnId && roomSpawnById(info.spawnId));
  if (wasSpawn) hostClearSpawn('catch', null, info.spawnId);
  return wasSpawn;
}
function spawnClaimMine(spawnId) {
  if (!spawnId) return;
  if (MP.status === 'host') hostHandleSpawnClaim(MP.id, spawnId);
  else if (MP.status === 'client') sendToHost({ t: 'spawnClaim', spawnId });
  else if (roomSpawnById(spawnId) || spawnById(spawnId)) handleEvent({ type: 'spawnClaim', spawnId, pid: MP.id, name: state.name });
}
function spawnReleaseMine(spawnId) {
  if (!spawnId) return;
  if (MP.status === 'host') hostHandleSpawnRelease(MP.id, spawnId);
  else if (MP.status === 'client') sendToHost({ t: 'spawnRelease', spawnId });
  else { const sp = roomSpawnById(spawnId) || spawnById(spawnId); if (sp && sp.claimedBy === MP.id) handleEvent({ type: 'spawnRelease', spawnId, pid: MP.id }); }
}

/* ---------------- 캐스팅 & 낚시 상태 머신 ---------------- */
function startCharging() {
  GAME.phase = 'charging'; GAME.charging = true; GAME.charge = 0; GAME.chargeStart = Date.now();
  GAME.aimedSpawnId = null; Sound.ui(); updateAllUI();
}
function chargeDurationMs() { return 1050 / boatSink(); }
function currentChargeDepth() { return 8 + GAME.charge * Math.max(0, maxDepth() - 8); }
function releaseCast() {
  if (!GAME.charging) return;
  GAME.charging = false;
  const depth = clamp(currentChargeDepth(), 8, maxDepth());
  castToDepth(depth, null);
}
function castToDepth(depth, spawn) {
  if (ROOM.boss) { showToast('보스 레이드 중에는 낚시 대신 보스에게 줄을 걸어요!', 'warn'); return; }
  const now = Date.now();
  let spec, approachFrom = null;
  if (spawn) {
    if (spawn.endsAt <= now) { showToast('출현 시간이 끝났어요.', 'warn'); syncPhaseAfterBossOrIdle(); return; }
    if (spawn.claimedBy && spawn.claimedBy !== MP.id) { showToast('이미 다른 친구가 도전 중이에요!', 'warn'); return; }
    if (spawn.chest) {
      /* 🎁 황금 보물상자 — 낚아 올리면 팡! 개봉 연출 + 랜덤 대박 보상 */
      spec = makeFishInstance(CHEST_SP, { large: true, isSpawn: true, spawnId: spawn.id });
      spec.isChest = true; spec.rawPrice = 0;
    } else {
      const sp = spawn.school ? FISH_MAP.goldenmack : (FISH_MAP[spawn.fishId] || FISH_MAP.goldenmack);
      spec = makeFishInstance(sp, { large: true, spawnBonus: true, isSpawn: true, spawnId: spawn.id });
    }
    depth = spawn.depth; GAME.castSpawnId = spawn.id;
    /* 찌는 출현어가 지금 헤엄치고 있는 바로 그 x좌표로 떨어져요 */
    const sw = spawnSwimPos(spawnById(spawn.id) || spawn, now);
    approachFrom = { x: sw.x, y: sw.y };
    GAME.lureFx = clamp(sw.x / Math.max(1, VIEW.W), 0.10, 0.90);
  } else {
    const sp = pickSpeciesForDepth(depth);
    spec = makeFishInstance(sp, {});
    GAME.castSpawnId = null;
    GAME.lureFx = myLaneFx();
  }
  GAME.lureX = GAME.lureFx * (VIEW.W || 390);
  GAME.approachFrom = approachFrom;
  GAME.approachStart = now; GAME.approachDur = 400; GAME.fishSide = -1;
  GAME.pendingFish = spec;
  GAME.castTargetDepth = clamp(depth, 5, 1200);
  GAME.aimedSpawnId = null;
  const durMs = spawn ? (550 + depthFrac(GAME.castTargetDepth) * 1250) / boatSink() : (850 + depthFrac(GAME.castTargetDepth) * 1900) / boatSink();
  GAME.sink = { from: 0, to: GAME.castTargetDepth, start: now, dur: durMs };
  GAME.phase = 'sinking'; GAME.lureDepth = 0; GAME.approach = 0;
  GAME.bite.at = 0; GAME.bite.start = 0; GAME.fight = null; GAME.fish = null;
  /* 줄을 걸자마자 출현어를 내 것으로 표시 (다른 친구는 도전 중으로 보임) */
  if (spawn) spawnClaimMine(spawn.id);
  /* 물보라 + 휙 */
  const laneX = GAME.lureX;
  Sound.whoosh();
  addBurst(laneX, VIEW.SURF + 4, 10, ['#dffbff', '#78e8ff', '#ffffff'], { minSpeed: 35, maxSpeed: 120, angle: -Math.PI / 2, spread: 0.9, gravity: 180, minLife: 0.35, maxLife: 0.7, minSize: 1.5, maxSize: 3.6, type: 'droplet' });
  addFloatText(laneX, VIEW.SURF - 38, spawn ? '집중 캐스팅!' : '휙—!', spawn ? rarityMeta(spawn.rarity).color : '#aeefff', spawn ? 21 : 20);
  vibrate(12);
  updateAllUI();
}
function updateSinking(now) {
  const s = GAME.sink;
  const t = clamp((now - s.start) / Math.max(1, s.dur), 0, 1);
  GAME.lureDepth = s.to * (1 - Math.pow(1 - t, 2.1));
  if (t >= 1) onLureArrived(now);
}
function onLureArrived(now) {
  GAME.lureDepth = GAME.castTargetDepth;
  GAME.phase = 'waiting';
  GAME.approach = 0;
  /* 물고기의 '지금 위치'를 다시 잡아줘요 — 출현어는 찌가 내려오는 동안에도 계속 헤엄치고 있었으니까요 */
  if (GAME.castSpawnId && spawnById(GAME.castSpawnId)) {
    const sw = spawnSwimPos(spawnById(GAME.castSpawnId), now);
    GAME.approachFrom = { x: sw.x, y: sw.y };
  } else if (!GAME.approachFrom) {
    /* 일반 캐스팅: 찌에서 먼 바깥쪽에서 헤엄쳐 들어와요 */
    const lx0 = GAME.lureX || myLureX();
    const side = lx0 > VIEW.W * 0.5 ? -1 : 1;
    GAME.approachFrom = { x: clamp(lx0 + side * (VIEW.W * 0.34 + 30), 20, VIEW.W - 20), y: depthToY(GAME.lureDepth) + rnd(-24, 24) };
  }
  const from = GAME.approachFrom, lx = GAME.lureX || myLureX();
  GAME.fishSide = from.x <= lx ? -1 : 1; /* 물고기가 찌의 왼쪽에서 오면 -1, 오른쪽에서 오면 +1 */
  Sound.splash();
  const laneX = lx, y = depthToY(GAME.lureDepth);
  addBurst(laneX, y, 10, ['#bff4ff', '#ffffff'], { minSpeed: 20, maxSpeed: 80, gravity: -30, minLife: 0.35, maxLife: 0.8, minSize: 1.2, maxSize: 3, type: 'circle' });
  vibrate(8);
  const isSpawn = !!GAME.pendingFish && GAME.pendingFish.isSpawn;
  const biteMs = (isSpawn ? rnd(480, 850) : rnd(780, 1450)) / (rodBiteMul() * upgBiteMul());
  GAME.approachStart = now;
  GAME.approachDur = Math.max(220, biteMs * 0.86);
  GAME.bite.at = now + biteMs;
  GAME.bite.start = 0; GAME.bite.window = 1150;
  GAME.bite.nextNibble = now + biteMs * 0.48;
  updateAllUI();
}
function updateWaiting(now) {
  /* 찌 쪽으로 헤엄쳐 오는 진행도 (0 → 1) */
  GAME.approach = clamp((now - GAME.approachStart) / Math.max(1, GAME.approachDur), 0, 1);
  if (now < GAME.bite.at && now >= GAME.bite.nextNibble) {
    GAME.bite.nextNibble = now + rnd(220, 360);
    GAME.lastNibbleAt = now;
    Sound.nibble(); vibrate(10);
    const laneX = GAME.lureX || myLureX(); addFloatText(laneX + 26, depthToY(GAME.lureDepth) - 18, '톡…', '#bff2ff', 14);
  }
  if (now >= GAME.bite.at) {
    GAME.phase = 'bite'; GAME.bite.start = now; GAME.approach = 1;
    Sound.bite(); vibrate([35, 30, 75]); triggerShake(3);
    updateAllUI();
  }
}
function updateBite(now) {
  if (GAME.bite.start && now - GAME.bite.start > GAME.bite.window) {
    missBite('⏰ 아쉽! 챔질 타이밍을 놓쳤어요.');
  }
}
function missBite(msg) {
  const wasSpawn = GAME.castSpawnId;
  Sound.fail(); vibrate(20);
  if (wasSpawn) spawnReleaseMine(wasSpawn);
  addFloatText(GAME.lureX || myLureX(), depthToY(GAME.lureDepth) - 20, '도망갔다…', '#ffb0b8', 18);
  showToast(msg + ' 다시 도전!', 'warn');
  resetToIdle();
}
function resetToIdle() {
  const spid = GAME.castSpawnId;
  const spNow = spid ? spawnById(spid) : null;
  if (spNow && spNow.claimedBy === MP.id) spawnReleaseMine(spid);
  GAME.charging = false; GAME.charge = 0; GAME.pendingFish = null; GAME.fish = null; GAME.fight = null;
  GAME.lureDepth = 0; GAME.approach = 0; GAME.castSpawnId = null; GAME.bite.start = 0; GAME.bite.at = 0;
  GAME.lureFx = null; GAME.lureX = 0; GAME.fishSide = -1; GAME.approachFrom = null; GAME.approachStart = 0; GAME.approachDur = 400;
  GAME.phase = (ROOM.boss && !GAME.boss.joined) ? 'bossIdle' : 'idle';
  document.body.classList.remove('is-danger');
  updateAllUI();
}
function attemptHook() {
  if (GAME.phase !== 'bite') return;
  const elapsed = Date.now() - GAME.bite.start;
  if (elapsed > GAME.bite.window) { missBite('⏰ 너무 늦었어요!'); return; }
  const perfect = elapsed >= 90 && elapsed <= 380;
  startFight(perfect);
}
/* 🌊 v3.5.2 얕은 수심 보정 — 심연 해구(zone 3) 어종이 공식 서식 수심(500m)보다 얕게 걸렸을 때만 완화(ease<1).
   500m 이상·zone 0~2·보스는 ease=1이라 기존 밸런스가 1도 바뀌지 않는다. */
function shallowWaterEase(fish, depth) {
  const sp = fish && fish.sp;
  if (!sp || sp.zone !== 3 || sp.boss) return 1;
  const d = Number(depth);
  if (!isFinite(d) || d <= 0 || d >= 500) return 1;
  return clamp(d / 500, 0.25, 1);
}
function startFight(perfect) {
  const fish = GAME.pendingFish; if (!fish) { resetToIdle(); return; }
  const now = Date.now();
  fish.perfect = perfect;
  const shallowEase = shallowWaterEase(fish, GAME.castTargetDepth);
  GAME.fish = fish; GAME.fight = {
    tension: perfect ? 18 : 10, progress: 0, reel: false, dash: false, dashUntil: 0, nextDashAt: now + rnd(1650, 2400) / Math.max(0.8, fish.sp.speed),
    startDepth: GAME.castTargetDepth, tensionRate: 24 * fish.sp.strength * rodTens() * shallowEase,
    reelSpeed: 0.132 * upgReelMul() * rodPower() * (1 + (1 - shallowEase) * 0.8), sweetTime: 0, combo: 0, perfect,
    shallowEase
  };
  GAME.phase = 'fight';
  GAME.lureDepth = GAME.castTargetDepth;
  if (fish.isSpawn && fish.spawnId) spawnClaimMine(fish.spawnId);
  Sound.splash(); if (perfect) Sound.perfect(); else Sound.ui();
  vibrate(perfect ? [18, 20, 55] : 25);
  const lx = GAME.lureX || myLureX(), ly = depthToY(GAME.lureDepth);
  addFloatText(lx, ly - 28, perfect ? 'PERFECT!!' : '챔질 성공!', perfect ? '#ffe066' : '#aef0ff', perfect ? 24 : 20);
  addBurst(lx, ly, perfect ? 16 : 8, ['#dffbff', '#ffe066'], { minSpeed: 30, maxSpeed: 140, gravity: 40, minLife: 0.4, maxLife: 0.9, type: 'star' });
  updateAllUI();
}
function updateFight(now, dt) {
  const f = GAME.fight, fish = GAME.fish; if (!f || !fish) return;
  if (!f.dash && now >= f.nextDashAt) {
    f.dash = true; f.dashUntil = now + rnd(1150, 1750);
    Sound.deny(); vibrate([25, 30, 25]);
    const lx = GAME.lureX || myLureX(), ly = depthToY(GAME.lureDepth);
    addFloatText(lx, ly - 26, '💥 날뛰기!', '#ff9aa5', 21);
    addBurst(lx, ly, 9, ['#ff8b9b', '#ffd166', '#bff4ff'], { minSpeed: 40, maxSpeed: 150, gravity: 40, minLife: 0.3, maxLife: 0.7 });
  }
  if (f.dash && now >= f.dashUntil) {
    f.dash = false; f.nextDashAt = now + rnd(1400, 2200) / Math.max(0.8, fish.sp.speed) * (1 - 0.2 * f.progress);
  }
  const sweet = f.tension >= 30 && f.tension <= 84;
  if (f.reel) {
    const rate = f.tensionRate * (f.dash ? 2.05 : 1);
    f.tension += rate * dt;
    if (ABUSE.godLine) f.tension = Math.min(f.tension, 96);
    if (f.tension >= 100) { snapFight(); return; }
    if (sweet && !f.dash) { f.sweetTime += dt; f.combo = Math.min(20, Math.floor(f.sweetTime / 0.8) + 1); }
    else if (f.tension > 88 || f.dash) { f.sweetTime = 0; f.combo = 0; }
    const bonus = 1 + Math.min(0.35, f.combo * 0.018);
    f.progress = clamp(f.progress + f.reelSpeed * dt * (f.dash ? 0.3 : 1) * (sweet && !f.dash ? bonus : 1), 0, 1);
    Sound.reelClick();
    if (now - GAME.lastBubbleAt > 95) {
      GAME.lastBubbleAt = now;
      const lx = GAME.lureX || myLureX(), ly = depthToY(GAME.lureDepth);
      addBurst(lx - 12, ly + 4, 2, ['#bff4ff', '#ffffff', fish.sp.c2 || '#fff'], { minSpeed: 6, maxSpeed: 32, gravity: -40, minLife: 0.4, maxLife: 0.85, minSize: 1, maxSize: 2.8, type: 'circle' });
    }
  } else {
    f.tension = Math.max(0, f.tension - 46 * dt);
    if (f.tension < 28) { f.sweetTime = Math.max(0, f.sweetTime - dt * 1.2); if (f.tension < 15) f.combo = 0; }
    if (f.progress > 0) f.progress = Math.max(0, f.progress - 0.008 * dt);
  }
  if (!ABUSE.godLine && (f.tension >= 84 || (f.dash && f.reel))) {
    if (now - GAME.lastWarnAt > 380) { GAME.lastWarnAt = now; Sound.tensionWarn(); vibrate(12); }
  }
  GAME.fight.tension = clamp(f.tension, 0, 100);
  GAME.lureDepth = f.startDepth * (1 - f.progress);
  if (f.progress >= 1) finishCatch();
}
function snapFight() {
  const fish = GAME.fish; const spawnId = fish && fish.isSpawn ? fish.spawnId : null;
  if (spawnId) spawnReleaseMine(spawnId);
  Sound.snap(); vibrate([70, 40, 95]); triggerShake(16); startFlash('red');
  const lx = GAME.lureX || myLureX(), ly = depthToY(GAME.lureDepth);
  addFloatText(lx, ly - 22, '줄이 터졌다!', '#ff8795', 24);
  addBurst(lx, ly, 26, ['#ffffff', '#9ceeff', '#ff8795'], { minSpeed: 70, maxSpeed: 250, gravity: 120, minLife: 0.4, maxLife: 0.9 });
  state.stats.snaps = (state.stats.snaps || 0) + 1; saveGame();
  showToast('💥 텐션 100%! 줄이 터졌어요. 날뛸 땐 손을 떼세요!', 'bad');
  resetToIdle();
}
function finishCatch() {
  const fish = GAME.fish; if (!fish) { resetToIdle(); return; }
  if (fish.isChest) { finishChestCatch(fish); return; }
  const now = Date.now();
  const wasSpawn = fish.isSpawn;
  GAME.phase = 'caught'; GAME.charging = false; GAME.fight && (GAME.fight.reel = false); GAME.boss.reeling = false;
  document.body.classList.remove('is-danger');
  const rec = recordCatch(fish);
  GAME.pendingDepth = GAME.castTargetDepth;
  GAME.pendingCatch = {
    sp: fish.sp, fishId: fish.sp.id, rarity: fish.rarity, kg: fish.kg, cm: fish.cm, rawPrice: fish.rawPrice,
    isSpawn: fish.isSpawn, spawnId: fish.spawnId, perfect: fish.perfect, isNew: rec.isNew, isRecord: rec.isRecord
  };
  Sound.catchFanfare(fish.rarity);
  vibrate(rarityMeta(fish.rarity).fan >= 5 ? [25, 35, 25, 35, 100] : [20, 30, 60]);
  celebrateCatch(fish.rarity);
  if (wasSpawn) addFloatText(VIEW.W / 2, VIEW.H * 0.36, '✨ 출현어 포획! ✨', rarityMeta(fish.rarity).color, 24);
  /* 알림 전파 */
  const info = { fishId: fish.sp.id, fishName: fish.sp.name, rarity: fish.rarity, kg: fish.kg, cm: fish.cm, rawPrice: fish.rawPrice, spawnId: fish.isSpawn ? fish.spawnId : null };
  if (MP.status === 'client') sendToHost({ t: 'catch', info });
  else hostHandleCatch(MP.id, info);
  if (typeof openCatchModal === 'function') openCatchModal(GAME.pendingCatch);
  updateAllUI();
}
function hostHandleCatch(pid, info) {
  if (MP.status === 'client') return;
  if (info && info.chest) {
    /* 🎁 보물상자 포획 — 상자만 제거하고 보상은 낚은 사람 화면에서 개봉 */
    if (info.spawnId && roomSpawnById(info.spawnId)) hostClearSpawn('catch', { pid, name: pid === MP.id ? state.name : ((ROOM.players[pid] && ROOM.players[pid].name) || '어부'), chest: true }, info.spawnId);
    return;
  }
  if (!info || !FISH_MAP[info.fishId]) return;
  const sp = FISH_MAP[info.fishId];
  if (sp.castable === false && !sp.golden) return;
  const kg = clamp(Number(info.kg) || sp.kg[0], 0.05, sp.kg[1] * 4);
  const cm = clamp(Number(info.cm) || sp.cm[0], 1, sp.cm[1] * 4);
  const rawPrice = clamp(Number(info.rawPrice) || sp.price, 1, sp.price * 40);
  let name = pid === MP.id ? state.name : ((ROOM.players[pid] && ROOM.players[pid].name) || '어부');
  const spw = info && info.spawnId ? roomSpawnById(info.spawnId) : null;
  const wasSpawn = !!spw;
  const event = { type: 'catch', pid, name, fishId: sp.id, fishName: wasSpawn && spw.school ? '황금 고등어' : sp.name, rarity: sp.rarity, kg: Math.round(kg * 100) / 100, cm, rawPrice, spawn: wasSpawn, spawnId: info.spawnId || null };
  if (MP.status === 'host') broadcastEvent(event); else handleEvent(event);
  if (wasSpawn) hostClearSpawn('catch', { pid, name, fishName: event.fishName, rarity: event.rarity }, info.spawnId);
  hostAddBossCharge(wasSpawn ? 16 : 9);
}
function resolveCatch(action) {
  const c = GAME.pendingCatch; if (!c) return;
  if (action === 'sell') {
    const value = catchPrice(c);
    state.stats.totalIncome = (state.stats.totalIncome || 0) + value;
    addCoins(value, 'sell'); saveGame();
    Sound.coin();
    addFloatText(VIEW.W / 2, VIEW.H * 0.36, '+' + fmt(value) + '🪙', '#ffe08a', 28);
    addBurst(VIEW.W / 2, VIEW.H * 0.32, 14, ['#ffe08a', '#fff4c4', '#ffbf47'], { minSpeed: 60, maxSpeed: 220, gravity: 180, minLife: 0.5, maxLife: 1.1, type: 'circle' });
    showToast('💰 ' + c.sp.name + ' 판매 +' + fmt(value) + '🪙', 'good');
  } else {
    state.hold.push({
      uid: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      sid: c.sp.id, rarity: c.rarity, kg: c.kg, cm: c.cm, rawPrice: c.rawPrice, spawn: !!c.isSpawn, at: Date.now()
    });
    saveGame(); Sound.ui();
    showToast('📦 ' + c.sp.name + '을(를) 보관함에 넣었어요.', 'good');
  }
  GAME.pendingCatch = null;
  if (typeof closeCatchModal === 'function') closeCatchModal();
  GAME.fish = null; GAME.fight = null; GAME.lureDepth = 0;
  GAME.lureFx = null; GAME.lureX = 0; GAME.fishSide = -1; GAME.approachFrom = null; GAME.castSpawnId = null;
  GAME.phase = ROOM.boss && !GAME.boss.joined ? 'bossIdle' : 'idle';
  updateAllUI();
}
function syncPhaseAfterBossOrIdle() {
  if (['idle', 'charging', 'bossIdle'].includes(GAME.phase)) {
    GAME.phase = ROOM.boss && !GAME.boss.joined ? 'bossIdle' : 'idle';
    GAME.charging = false;
  }
  updateAllUI();
}

/* ---------------- 보스 레이드 ---------------- */
function createBoss(type, opts) {
  const fish = FISH_MAP[type] || FISH_MAP.kraken;
  const n = Math.max(1, isOnline() ? onlineCount() : (1 + ((AI_STATE.enabled && !isOnline()) ? AI_STATE.players.length : 0)));
  const maxHp = Math.round((1300 + 650 * (n - 1)) * clamp(Number(opts && opts.hpMul) || 1, 1, 20));
  const ratio = clamp(rarityPriceRatio('boss'), 0.2, 20);
  const now = Date.now();
  return {
    id: 'boss_' + now.toString(36) + Math.random().toString(36).slice(2, 5),
    type: fish.id, name: ((opts && opts.namePrefix) || '') + fish.name, rarity: 'boss', hp: maxHp, maxHp,
    startedAt: now, endsAt: now + 35000, duration: 35000,
    participants: {}, forced: !!(opts && opts.forced),
    reward: Math.round((fish.bossReward || 3600) * ratio) * (clamp(Number(opts && opts.hpMul) || 1, 1, 20) >= 3 ? 3 : 1), mvp: null
  };
}
function startBossHost(type, opts) {
  if (MP.status === 'client') return;
  if (typeof RAID !== 'undefined' && RAID.active) { showToast('🌐 전섭 레이드가 진행 중이에요! 전섭 보스를 먼저 공격해 주세요!', 'warn'); return; }
  if (ROOM.boss) { showToast('이미 보스 레이드 중이에요!', 'warn'); return; }
  if (GAME.phase === 'caught') { showToast('포획 결과를 먼저 정리해 주세요!', 'warn'); return; }
  type = BOSS_TYPES.includes(type) ? type : pick(BOSS_TYPES);
  if ((ROOM.spawns || []).length) hostClearSpawn('boss');
  const boss = createBoss(type, opts);
  ROOM.bossCharge = 0;
  ROOM.boss = boss;
  if (MP.status === 'host') broadcastEvent({ type: 'bossStart', boss: clone(ROOM.boss) });
  else handleEvent({ type: 'bossStart', boss: clone(boss) });
}
function ensureBossParticipant(pid, name) {
  if (!ROOM.boss) return null;
  if (!ROOM.boss.participants) ROOM.boss.participants = {};
  if (!ROOM.boss.participants[pid]) ROOM.boss.participants[pid] = { name: name || '어부', dmg: 0, joinedAt: Date.now() };
  return ROOM.boss.participants[pid];
}
function applyBossStartLocal(boss, sync) {
  if (!boss) return;
  ROOM.boss = clone(boss);
  if (!ROOM.boss.participants) ROOM.boss.participants = {};
  GAME.boss.joined = false; GAME.boss.tension = 0; GAME.boss.reeling = false; GAME.boss.downUntil = 0; GAME.boss.pendingDmg = 0; GAME.boss.joinedBossId = ROOM.boss.id;
  GAME.aimedSpawnId = null;
  if (['idle', 'charging'].includes(GAME.phase)) { GAME.charging = false; GAME.phase = 'bossIdle'; }
  if (!sync) {
    Sound.bossAlarm(); vibrate([40, 50, 40, 50, 100]); triggerShake(12);
    startFlash(ROOM.boss.forced ? 'red' : 'gold');
    const fish = FISH_MAP[ROOM.boss.type] || FISH_MAP.kraken;
    const bx = VIEW.W * 0.5, by = depthToY(BOSS_DEPTH) - 26;
    addBurst(bx, by, 60, rarityColors('boss'), { minSpeed: 60, maxSpeed: 280, gravity: 30, minLife: 0.8, maxLife: 1.8, type: 'star' });
    addFloatText(VIEW.W / 2, VIEW.H * 0.27, '👑 ' + fish.name + ' 레이드 시작!', '#ffd166', 27);
    addFeed('👑 <b>' + esc(fish.name) + '</b> 레이드가 시작됐어요! 함께 줄을 걸어 쓰러뜨려요!');
  }
  if (AI_STATE.enabled && !isOnline()) aiJoinBoss();
  updateAllUI(); updateBossUI();
}
function joinBossFight() {
  if (!ROOM.boss || GAME.phase !== 'bossIdle') return;
  if (Date.now() >= ROOM.boss.endsAt) return;
  GAME.boss.joined = true; GAME.boss.tension = 10; GAME.boss.reeling = false; GAME.boss.downUntil = 0; GAME.boss.pendingDmg = 0;
  GAME.phase = 'bossFight';
  if (MP.status === 'host' || MP.status === 'offline') ensureBossParticipant(MP.id, state.name);
  if (MP.status === 'client') sendToHost({ t: 'bossJoin' });
  else if (MP.status === 'host') hostBroadcast('snapshot', { room: roomSnapshot() });
  Sound.whoosh(); vibrate(20);
  addFloatText(getLaneX(0, 1), depthToY(BOSS_DEPTH) - 52, '줄 걸기 성공!', '#ffd166', 21);
  updateAllUI(); updateBossUI();
}
function bossEnraged(now) { return ROOM.boss ? ((now - ROOM.boss.startedAt) % 9000) > 6800 : false; }
function applyBossDamage(pid, dmg) {
  if (MP.status === 'client') return;
  if (!ROOM.boss || ROOM.boss.hp <= 0) return;
  dmg = Math.max(0, Number(dmg) || 0); if (!dmg) return;
  const p = ensureBossParticipant(pid, pid === MP.id ? state.name : '어부');
  if (p) p.dmg += dmg;
  ROOM.boss.hp = Math.max(0, Math.round(ROOM.boss.hp - dmg));
  if (dmg >= 4) Sound.bossHit();
  if (ROOM.boss.hp <= 0) finishBossHost(true);
}
function bossKnockout(now) {
  GAME.boss.tension = 100; GAME.boss.reeling = false; GAME.boss.pendingDmg = 0;
  GAME.boss.downUntil = now + 2800; GAME.phase = 'bossDown';
  document.body.classList.remove('is-danger');
  Sound.snap(); startFlash('red'); triggerShake(16); vibrate([65, 40, 90]);
  addFloatText(getLaneX(0, 1), depthToY(BOSS_DEPTH) - 50, '휩쓸렸다!', '#ff9aa5', 23);
  addBurst(VIEW.W * 0.5, depthToY(BOSS_DEPTH) - 10, 24, ['#ff5a6b', '#ffd166', '#ffffff'], { minSpeed: 60, maxSpeed: 230, gravity: 100, minLife: 0.4, maxLife: 0.9 });
  showToast('💥 텐션 폭발! 2.8초 뒤 다시 줄을 잡을 수 있어요.', 'bad');
  updateAllUI(); updateBossUI();
}
function flushBossDamage(send) {
  const d = Math.round(GAME.boss.pendingDmg); GAME.boss.pendingDmg = 0;
  if (d <= 0 || !ROOM.boss) return;
  if (MP.status === 'client') { if (send !== false) sendToHost({ t: 'bossHit', dmg: d }); }
  else applyBossDamage(MP.id, d);
}
function updateBossPlayer(now, dt) {
  if (!ROOM.boss) {
    if (GAME.phase === 'bossIdle' || GAME.phase === 'bossFight' || GAME.phase === 'bossDown') { GAME.phase = 'idle'; GAME.boss.joined = false; GAME.boss.reeling = false; }
    return;
  }
  if (MP.status === 'client' && now > ROOM.boss.endsAt + 4000) {
    handleEvent({ type: 'bossEnd', success: false, boss: clone(ROOM.boss), rewards: {}, totalDamage: 0, quiet: false });
    return;
  }
  if (GAME.phase === 'bossDown') {
    GAME.boss.tension = Math.max(0, GAME.boss.tension - 34 * dt);
    if (now >= GAME.boss.downUntil) {
      GAME.phase = 'bossFight'; GAME.boss.tension = 8; GAME.boss.downUntil = 0;
      showToast('💪 다시 줄을 잡았어요!', 'good'); vibrate(15);
    }
    return;
  }
  if (GAME.phase !== 'bossFight') return;
  if (!GAME.boss.joined) { GAME.phase = 'bossIdle'; return; }
  const enraged = bossEnraged(now);
  const b = GAME.boss;
  if (b.reeling) {
    b.tension += 25 * rodTens() * (enraged ? 1.7 : 1) * dt;
    if (ABUSE.godLine) b.tension = Math.min(b.tension, 96);
    if (b.tension >= 100 && !ABUSE.godLine) { bossKnockout(now); return; }
    const sweet = b.tension >= 30 && b.tension <= 86;
    const dps = 72 * boatBossMul() * upgRaidMul() * (sweet ? 1.32 : 1);
    b.pendingDmg += dps * dt;
    Sound.reelClick();
    if (now - GAME.lastBubbleAt > 100) {
      GAME.lastBubbleAt = now;
      const bp = getBossPoint(0, 1);
      addBurst(bp.x + rnd(-40, 40), bp.y - rnd(0, 40), 2, ['#ffe6a3', '#ffd166', '#ffffff'], { minSpeed: 10, maxSpeed: 55, gravity: -35, minLife: 0.35, maxLife: 0.8, minSize: 1, maxSize: 2.8, type: 'circle' });
    }
    if (b.pendingDmg >= 18) flushBossDamage(true);
    if (now - GAME.lastWarnAt > 380 && b.tension >= 84) { GAME.lastWarnAt = now; Sound.tensionWarn(); vibrate(12); }
  } else {
    b.tension = Math.max(0, b.tension - 46 * dt);
    if (b.pendingDmg >= 5) flushBossDamage(true);
  }
  GAME.fight && (GAME.fight.tension = 0);
}
function finishBossHost(success) {
  if (MP.status === 'client') return;
  const b = ROOM.boss; if (!b) return;
  const snap = clone(b);
  const participants = b.participants || {};
  const pids = Object.keys(participants);
  let rewards = {}, mvpPid = null, mvpName = '', totalDmg = 0;
  pids.forEach((pid) => { totalDmg += participants[pid].dmg || 0; });
  if (success) {
    if (!pids.length) { participants[MP.id] = { name: state.name, dmg: 1, joinedAt: Date.now() }; pids.push(MP.id); totalDmg = 1; }
    const pot = Math.max(100, b.reward || 3000);
    const P = pids.length;
    let best = null;
    pids.forEach((pid) => {
      const dmg = participants[pid].dmg || 0;
      const share = Math.round(pot * 0.7 / P + pot * 0.3 * (totalDmg > 0 ? dmg / totalDmg : 1 / P));
      rewards[pid] = Math.max(50, share);
      if (!best || dmg > (participants[best].dmg || 0)) best = pid;
    });
    mvpPid = best; mvpName = best ? participants[best].name : '';
    if (mvpPid) { rewards[mvpPid] = (rewards[mvpPid] || 0) + Math.round(pot * 0.15); snap.mvp = mvpPid; }
    snap.participants = participants;
  }
  ROOM.boss = null; ROOM.bossCharge = 0;
  const event = { type: 'bossEnd', success: !!success, boss: snap, rewards, mvpPid, mvpName, totalDamage: Math.round(totalDmg), quiet: false };
  if (MP.status === 'host') broadcastEvent(event); else handleEvent(event);
}
function handleBossEnd(event) {
  const b = event.boss || ROOM.boss; const success = !!event.success;
  ROOM.boss = null; GAME.boss.joined = false; GAME.boss.reeling = false; GAME.boss.tension = 0; GAME.boss.downUntil = 0; GAME.boss.pendingDmg = 0; GAME.boss.joinedBossId = null;
  AI_STATE.bossAcc = {};
  if (GAME.phase !== 'caught') GAME.phase = 'idle';
  document.body.classList.remove('is-danger');
  let awarded = 0;
  if (success && b) {
    awarded = Math.round(Number(event.rewards && event.rewards[MP.id]) || 0);
    if (awarded > 0) {
      state.stats.totalIncome = (state.stats.totalIncome || 0) + awarded;
      addCoins(awarded, 'boss');
    }
    const sp = FISH_MAP[b.type] || FISH_MAP.kraken;
    const inst = makeFishInstance(sp, { large: true });
    inst.perfect = true;
    const rec = recordCatch(inst);
    Sound.catchFanfare('boss'); vibrate([25, 35, 25, 35, 110]); celebrateCatch('boss');
    GAME.pendingBossResult = {
      success: true, boss: b, reward: awarded, mvpName: event.mvpName || '', mvpPid: event.mvpPid || null,
      myDamage: Math.round((b.participants && b.participants[MP.id] && b.participants[MP.id].dmg) || 0),
      totalDamage: Math.round(event.totalDamage || 0), isNew: rec.isNew, isRecord: rec.isRecord,
      kg: inst.kg, cm: inst.cm, fishName: sp.name
    };
    addFeed('🏆 <b>' + esc(sp.name) + '</b> 격파! ' + (event.mvpName ? 'MVP ' + esc(event.mvpName) + ' · ' : '') + '내 보상 +' + fmt(awarded) + '🪙');
  } else if (b) {
    if (!event.quiet) { Sound.fail(); showToast('⏰ 시간이 다 됐어요! 보스가 다시 심연으로 사라졌어요.', 'warn'); }
    GAME.pendingBossResult = { success: false, boss: b, reward: 0, mvpName: event.mvpName || '', myDamage: 0, totalDamage: event.totalDamage || 0 };
    addFeed('🌊 <b>' + esc(b.name) + '</b> 레이드가 아쉽게 끝났어요. 다음엔 꼭 잡아요!');
  }
  scheduleNextAutoSpawn(9000);
  updateAllUI(); updateBossUI();
  if (GAME.pendingBossResult && typeof openBossResultModal === 'function') openBossResultModal(GAME.pendingBossResult);
}
function resetLocalBossAfterDisconnect() {
  ROOM.boss = null;
  GAME.boss.joined = false; GAME.boss.reeling = false; GAME.boss.tension = 0; GAME.boss.downUntil = 0; GAME.boss.pendingDmg = 0;
  AI_STATE.bossAcc = {};
  if (['bossIdle', 'bossFight', 'bossDown'].includes(GAME.phase)) GAME.phase = 'idle';
  document.body.classList.remove('is-danger');
  if (typeof updateBossUI === 'function') updateBossUI();
}
function requestBossSummonFromUI() {
  if (ROOM.boss) { showToast('이미 보스 레이드 중이에요!', 'warn'); return; }
  const aiN = (!isOnline() && AI_STATE.enabled) ? AI_STATE.players.length : 0;
  const total = (isOnline() ? onlineCount() : (ROOM.players[MP.id] ? 1 : 1)) + aiN;
  if (ROOM.bossCharge < 100) { showToast('레이드 게이지가 아직 ' + Math.round(ROOM.bossCharge || 0) + '%예요. 물고기를 더 잡아 채워요!', 'warn'); return; }
  if (total < 2) { showToast('친구를 초대하거나 AI 친구와 함께해야 보스 레이드에 도전할 수 있어요!', 'warn'); return; }
  const type = pick(BOSS_TYPES);
  if (typeof closeModal === 'function') closeModal('multiModal');
  if (MP.status === 'host' || MP.status === 'offline') startBossHost(type, { forced: false });
  else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'bossRequest', bossType: type, forced: false } });
}

/* ---------------- AI 낚시 친구 ---------------- */
const AI_TEMPLATES = [
  { id: 'ai_luna', name: '루나', color: '#ff9bd2', boatLv: 1, boat: 2, rod: 2 },
  { id: 'ai_pado', name: '대장 문어', color: '#8dffb4', boatLv: 2, boat: 4, rod: 3 }
];
function setAIFriends(enabled, silent) {
  if (enabled && isOnline()) {
    if (!silent) showToast('온라인 방에서는 친구들과 함께! AI 친구는 방을 나간 뒤에 부를 수 있어요.', 'warn');
    return;
  }
  AI_STATE.enabled = !!enabled; state.aiFriends = !!enabled; saveGame();
  if (enabled) {
    if (!AI_STATE.players.length) buildAIPlayers();
    if (ROOM.boss) aiJoinBoss();
    scheduleNextAutoSpawn(7000);
    if (!silent) showToast('🤖 AI 친구 2명이 바다에 합류했어요!', 'good');
  } else {
    AI_STATE.players = []; AI_STATE.bossAcc = {};
    if (!silent) showToast('😴 AI 친구들이 조용히 쉬러 갔어요.', 'info');
  }
  updateAllUI(); if (typeof updateMultiUI === 'function') updateMultiUI();
}
function buildAIPlayers() {
  AI_STATE.players = AI_TEMPLATES.map((t, i) => ({
    id: t.id, name: t.name, color: t.color, boatLv: t.boatLv, boat: t.boat, rod: t.rod, isAI: true,
    mode: 'idle', phaseT: rnd(0.5, 1.6), depth: 0, targetDepth: 0, startDepth: 0, progress: 0, tension: 0, dash: false,
    fightDur: 2.6, fishId: null, fishRarity: null, currentSp: null,
    emoji: '', emojiUntil: 0, catches: [2, 1][i], income: [280, 190][i], maxKg: [3.8, 12.4][i], bestName: ['참돔', '귀상어'][i],
    bossJoined: false, nextReactAt: 0
  }));
  AI_STATE.bossAcc = {};
  if (ROOM.boss) aiJoinBoss();
}
function chooseAIFish(ai) {
  const z = zoneAtDepth(ai.targetDepth);
  const cands = CAST_FISH.filter((f) => f.zone === z);
  const weights = { common: 38, rare: 30, epic: 21, legendary: 9, mythic: 1.8, divine: 0.25 };
  const rs = Object.keys(weights).filter((r) => cands.some((f) => f.rarity === r));
  let total = rs.reduce((a, r) => a + weights[r], 0), roll = Math.random() * total, chosen = rs[0] || null;
  for (const r of rs) { if (roll < weights[r]) { chosen = r; break; } roll -= weights[r]; }
  const pool = cands.filter((f) => f.rarity === chosen);
  const sp = pool.length ? pick(pool) : pick(cands.length ? cands : [FISH_MAP.godeungeo]);
  ai.currentSp = sp; ai.fishId = sp.id; ai.fishRarity = sp.rarity;
}
function aiCatch(ai) {
  const sp = ai.currentSp; if (!sp) return;
  const inst = makeFishInstance(sp, {});
  ai.catches += 1; ai.income += Math.round(inst.rawPrice * 0.95);
  if (inst.kg > ai.maxKg) { ai.maxKg = inst.kg; ai.bestName = sp.name; }
  const event = { type: 'catch', pid: ai.id, name: ai.name, fishId: sp.id, fishName: sp.name, rarity: sp.rarity, kg: inst.kg, cm: inst.cm, rawPrice: inst.rawPrice, spawn: false, ai: true };
  handleEvent(event);
  hostAddBossCharge(5);
}
function aiJoinBoss() {
  if (!AI_STATE.enabled || isOnline() || !ROOM.boss) return;
  if (!AI_STATE.players.length) buildAIPlayers();
  AI_STATE.players.forEach((ai) => { ai.mode = 'boss'; ai.depth = BOSS_DEPTH; ai.fishId = null; ai.fishRarity = null; ai.bossJoined = true; ensureBossParticipant(ai.id, ai.name); });
  AI_STATE.bossAcc = {};
}
function aiMaybeReactBack(emoji) {
  if (!AI_STATE.enabled || isOnline() || !AI_STATE.players.length) return;
  const ai = pick(AI_STATE.players);
  const back = pick(['👏', '🔥', '🤣', '👑', '😱']);
  setTimeout(() => {
    if (!AI_STATE.enabled || isOnline()) return;
    ai.emoji = back; ai.emojiUntil = Date.now() + 2600;
    handleEvent({ type: 'react', pid: ai.id, name: ai.name, emoji: back });
    if (typeof updateMultiUI === 'function') updateMultiUI();
  }, rnd(450, 1000));
}
function tickAI(now, dt) {
  if (!AI_STATE.enabled || isOnline()) return;
  if (!AI_STATE.players.length) buildAIPlayers();
  if (ROOM.boss) {
    AI_STATE.players.forEach((ai, i) => {
      if (ai.mode !== 'boss') { ai.mode = 'boss'; ai.bossJoined = true; ensureBossParticipant(ai.id, ai.name); }
      ai.depth = BOSS_DEPTH; ai.progress = 0; ai.tension = 45 + 32 * Math.sin(now / 280 + i * 2); ai.dash = Math.sin(now / 600 + i) > 0.62;
      const dps = 46 * (1 + i * 0.1) * (ai.dash ? 0.45 : 1) * (bossEnraged(now) ? 0.6 : 1);
      AI_STATE.bossAcc[ai.id] = (AI_STATE.bossAcc[ai.id] || 0) + dps * dt;
      if (AI_STATE.bossAcc[ai.id] >= 24) { const d = AI_STATE.bossAcc[ai.id]; AI_STATE.bossAcc[ai.id] = 0; applyBossDamage(ai.id, d); }
    });
    return;
  }
  AI_STATE.players.forEach((ai, i) => {
    if (ai.mode === 'boss') { ai.mode = 'idle'; ai.phaseT = rnd(0.5, 1.4); ai.bossJoined = false; ai.depth = 0; ai.progress = 0; ai.tension = 0; }
    ai.phaseT -= dt;
    switch (ai.mode) {
      case 'idle':
        ai.depth = 0; ai.progress = 0; ai.tension = 0; ai.dash = false;
        if (ai.phaseT <= 0) {
          ai.mode = 'sinking'; ai.phaseT = rnd(1.0, 1.6); ai.targetDepth = rnd(18, Math.max(45, maxDepth() * 0.92)); ai.depth = 0; ai.fishId = null; ai.fishRarity = null; ai.currentSp = null;
        }
        break;
      case 'sinking': {
        const t = 1 - clamp(ai.phaseT / 1.5, 0, 1);
        ai.depth = ai.targetDepth * (1 - Math.pow(1 - t, 2));
        if (ai.phaseT <= 0) { ai.mode = 'waiting'; ai.phaseT = rnd(0.8, 1.4); ai.depth = ai.targetDepth; }
        break;
      }
      case 'waiting':
        if (ai.phaseT <= 0) { ai.mode = 'bite'; ai.phaseT = 0.8; chooseAIFish(ai); }
        break;
      case 'bite':
        ai.depth = ai.targetDepth + Math.sin(now / 33 + i) * 3;
        if (ai.phaseT <= 0) { ai.mode = 'fight'; ai.phaseT = rnd(2.2, 3.2); ai.fightDur = ai.phaseT; ai.startDepth = ai.targetDepth; ai.depth = ai.startDepth; }
        break;
      case 'fight': {
        const p = clamp(1 - ai.phaseT / Math.max(0.1, ai.fightDur), 0, 1);
        ai.progress = p; ai.depth = ai.startDepth * (1 - p);
        ai.dash = Math.sin(now / 480 + i * 1.9) > 0.5;
        ai.tension = clamp(46 + 34 * Math.sin(now / 250 + i * 2), 0, 96);
        if (ai.phaseT <= 0) {
          aiCatch(ai);
          ai.mode = 'idle'; ai.phaseT = rnd(0.8, 2.0); ai.depth = 0; ai.progress = 0; ai.tension = 0; ai.dash = false; ai.fishId = null; ai.fishRarity = null; ai.currentSp = null;
        }
        break;
      }
      default: ai.mode = 'idle'; ai.phaseT = 1;
    }
  });
}

/* ---------------- 네트워크/로컬 이벤트 처리 ---------------- */