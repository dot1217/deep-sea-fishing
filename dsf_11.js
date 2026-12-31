'use strict';
function adminCoinResetAll() {
  try { Sound.unlock(); } catch (e) {}
  let yes = false;
  try { yes = window.confirm('🪙 전섭 코인 전체 회수 (0원 초기화)\n\n내 코인과 접속한 모든 어부의 코인을 0원으로 회수할까요?\n되돌릴 수 없어요!'); } catch (e) { yes = false; }
  if (!yes) { try { Sound.ui(); } catch (e) {} return; }
  try { Sound.adminHit(); } catch (e) {}
  state.coins = 0; saveGame();
  addFloatText(VIEW.W / 2, VIEW.H * 0.36, '🪙 코인 전체 회수!', '#ffb0b0', 26);
  showToast('🪙 관리자가 코인을 전체 회수했어요! (전섭 접속자 전원 코인 0원)', 'warn');
  if (UI.globalBroadcast !== false) globalPublish('coinGift', { resetAll: true });
  const msg = $('admCoinResetMsg'); if (msg) msg.textContent = '🪙 코인 전체 회수 완료 (' + adminActionClock() + ') — 내 코인 0원' + (UI.globalBroadcast !== false ? ' · 전섭 전송 시도' : ' · 전섭 OFF');
  updateAllUI();
  renderAdminPanel();
}

/* ---------------- 🔨 전섭 실시간 경매 ---------------- */
const AUCTION = {
  active: false, id: '', phase: '', fishId: '', fishName: '', rarity: 'legendary', kg: 0, cm: 0, rawPrice: 0,
  startPrice: 0, duration: 60000, startedAt: 0, endsAt: 0, topBid: 0, topBidderId: '', topBidderName: '',
  bidCount: 0, isStarter: false, from: '', myBid: 0, resolved: false, winnerId: '', result: null,
  syncTimer: null, hideTimer: null, lastBidAt: 0, _lastTickUi: 0, durationSel: 60
};
function cleanAuctionSpec(p) {
  if (!p || typeof p !== 'object') return null;
  const sp = FISH_MAP[p.fishId]; if (!sp) return null;
  const startPrice = Math.max(1, Math.round(Number(p.startPrice) || 1));
  const duration = clamp(Math.round(Number(p.duration) || 60000), 5000, 600000);
  const startedAt = Number(p.startedAt) || Date.now();
  const endsAt = Number(p.endsAt) || (startedAt + duration);
  const kg = Math.round(Math.max(0.05, Number(p.kg) || ((sp.kg[0] + sp.kg[1]) / 2)) * 100) / 100;
  const cm = Math.max(1, Math.round(Number(p.cm) || ((sp.cm[0] + sp.cm[1]) / 2)));
  const sf = sizeFactor(sp, kg, cm);
  const rawPrice = Math.max(1, Math.round(Number(p.rawPrice) || (sp.price * (0.8 + 0.55 * sf))));
  return {
    auctionId: String(p.auctionId || ('auc_' + startedAt.toString(36))), fishId: sp.id, fishName: sp.name,
    rarity: sp.rarity, kg, cm, rawPrice, startPrice, duration, startedAt, endsAt,
    from: String(p.from || '전섭 어드민').slice(0, 16)
  };
}
function auctionBroadcast(kind, payload) {
  const p = payload || {};
  try { localStorage.setItem(AUCTION_BUS_LS, JSON.stringify({ kind, payload: p, at: Date.now(), _r: Math.random() })); } catch (e) {}
  try {
    if (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'cloud' && GLOBAL.channel && typeof GLOBAL.channel.send === 'function') {
      const ret = GLOBAL.channel.send({ type: 'broadcast', event: 'auction_' + kind, payload: p });
      if (ret && typeof ret.catch === 'function') ret.catch(() => {});
    }
  } catch (e) {}
}
function stopAuctionSync() { if (AUCTION.syncTimer) { clearInterval(AUCTION.syncTimer); AUCTION.syncTimer = null; } }
function auctionSyncPayload() {
  return {
    auctionId: AUCTION.id, topBid: AUCTION.topBid, topBidderId: AUCTION.topBidderId, topBidderName: AUCTION.topBidderName,
    bidCount: AUCTION.bidCount, endsAt: AUCTION.endsAt,
    spec: { auctionId: AUCTION.id, fishId: AUCTION.fishId, fishName: AUCTION.fishName, rarity: AUCTION.rarity, kg: AUCTION.kg, cm: AUCTION.cm, rawPrice: AUCTION.rawPrice, startPrice: AUCTION.startPrice, duration: AUCTION.duration, startedAt: AUCTION.startedAt, endsAt: AUCTION.endsAt, from: AUCTION.from }
  };
}
function startAuctionSync() {
  stopAuctionSync();
  AUCTION.syncTimer = setInterval(() => {
    if (!AUCTION.active || AUCTION.phase !== 'active') { stopAuctionSync(); return; }
    auctionBroadcast('sync', auctionSyncPayload());
  }, 1500);
}
function auctionEmojiFor(rarity) {
  return rarity === 'divine' ? '🌈' : rarity === 'mythic' ? '💗' : rarity === 'boss' ? '👑' : rarity === 'legendary' ? '✨' : rarity === 'epic' ? '🔮' : rarity === 'rare' ? '💎' : '🐟';
}
function renderAuctionResult() {
  const res = $('auctionResult'); if (!res) return;
  const r = AUCTION.result || {};
  if (r.cancelled) res.innerHTML = '<b>⏹ 경매가 중단됐어요</b><small>관리자가 경매를 멈췄어요. 코인 이동 없음.</small>';
  else if (!r.winnerId) res.innerHTML = '<b>😢 유찰 — 입찰자가 없었어요</b><small>' + esc(AUCTION.fishName) + ' 경매가 끝났어요.</small>';
  else res.innerHTML = '<b>' + (r.winnerId === MY_UID ? '🎉 내가 낙찰!!' : '🏆 ' + esc(r.winnerName || '어부') + ' 님이 낙찰!') + '</b><small>' + esc(AUCTION.fishName) + ' · ' + fmt(r.amount) + '🪙</small>';
}
function updateAuctionTimerUI(now) {
  if (!AUCTION.id) return;
  const rem = Math.max(0, AUCTION.endsAt - now);
  const secs = Math.ceil(rem / 1000);
  setText('auctionTimer', AUCTION.phase === 'active' ? (secs + '초') : '종료');
  const fill = $('auctionBarFill');
  if (fill) { const pct = clamp(rem / Math.max(1, AUCTION.endsAt - AUCTION.startedAt) * 100, 0, 100); fill.style.width = pct + '%'; }
  const note = $('auctionNote');
  if (note && AUCTION.phase === 'active') {
    const minNext = AUCTION.topBidderId ? AUCTION.topBid + 1 : AUCTION.startPrice;
    setText('auctionNote', '최소 입찰가 ' + fmt(minNext) + '🪙 · 내 코인 ' + coinText() + '🪙' + (AUCTION.topBidderId === MY_UID ? ' · 🏅 내가 최고가!' : ''));
  }
}
function updateAuctionUI() {
  const card = $('auctionCard'); if (!card) return;
  if (!AUCTION.id) { card.hidden = true; return; }
  card.hidden = false;
  const m = rarityMeta(AUCTION.rarity);
  card.dataset.rarity = AUCTION.rarity;
  setText('auctionSubTag', '[' + m.label + ']' + (AUCTION.from ? ' · ' + AUCTION.from + ' 님' : ''));
  setText('auctionFishEmoji', auctionEmojiFor(AUCTION.rarity));
  setText('auctionFishName', AUCTION.fishName);
  setText('auctionFishMeta', fmtKg(AUCTION.kg) + 'kg · ' + AUCTION.cm + 'cm · ' + m.label);
  const hasBid = !!AUCTION.topBidderId;
  setText('auctionTopBid', fmt(hasBid ? AUCTION.topBid : AUCTION.startPrice) + ' 🪙');
  setText('auctionTopBidder', hasBid ? '🏅 ' + AUCTION.topBidderName + (AUCTION.topBidderId === MY_UID ? ' (나)' : '') : '입찰 없음 · 시작가');
  const done = AUCTION.phase !== 'active';
  card.classList.toggle('done', done);
  card.classList.toggle('win', done && AUCTION.winnerId === MY_UID);
  const bidArea = $('auctionBidArea'); if (bidArea) bidArea.hidden = done;
  const res = $('auctionResult');
  if (res) { res.hidden = !done; if (done) renderAuctionResult(); }
  updateAuctionTimerUI(Date.now());
}
function startAuctionLocal(spec, opts) {
  opts = opts || {};
  if (!spec || !spec.auctionId) return false;
  if (AUCTION.phase === 'active' && AUCTION.id === spec.auctionId) return false;
  const now = Date.now();
  if (spec.endsAt <= now) return false;
  clearTimeout(AUCTION.hideTimer);
  stopAuctionSync();
  Object.assign(AUCTION, {
    active: true, id: spec.auctionId, phase: 'active', fishId: spec.fishId, fishName: spec.fishName, rarity: spec.rarity,
    kg: spec.kg, cm: spec.cm, rawPrice: spec.rawPrice, startPrice: spec.startPrice, duration: spec.duration,
    startedAt: spec.startedAt, endsAt: spec.endsAt, topBid: spec.startPrice, topBidderId: '', topBidderName: '',
    bidCount: 0, isStarter: !!opts.starter, from: spec.from || '', myBid: 0, resolved: false, winnerId: '', result: null, lastBidAt: 0, _lastTickUi: 0
  });
  const card = $('auctionCard'); if (card) { card.hidden = false; card.classList.remove('done', 'win'); }
  const ci = $('auctionCustomBid'); if (ci) ci.value = '';
  updateAuctionUI();
  if (typeof setAdminAuctionStatus === 'function') setAdminAuctionStatus();
  if (!opts.quiet) {
    try { Sound.noticeSiren(); } catch (e) {}
    startFlash('gold'); triggerShake(10);
    addFloatText(VIEW.W / 2, VIEW.H * 0.30, '🔨 전섭 경매 시작!', '#ffd166', 26);
    showToast('🔨 전섭 실시간 경매 시작! [' + rarityMeta(spec.rarity).label + '] ' + spec.fishName + ' · 시작가 ' + fmt(spec.startPrice) + '🪙 · ' + Math.round(spec.duration / 1000) + '초!', 'good');
  }
  if (AUCTION.isStarter) startAuctionSync();
  else auctionBroadcast('ask', { auctionId: AUCTION.id });
  return true;
}
function finishAuctionLocal(res) {
  if (AUCTION.phase === 'done') return;
  AUCTION.resolved = true; AUCTION.phase = 'done'; AUCTION.active = false;
  stopAuctionSync();
  AUCTION.result = res; AUCTION.winnerId = (res && res.winnerId) || '';
  let won = false;
  if (res && !res.cancelled && res.winnerId && res.winnerId === MY_UID) {
    const cost = Math.max(0, Math.round(Number(res.amount) || 0));
    const ok = spendCoins(cost);
    if (ok) {
      won = true;
      const sp = FISH_MAP[AUCTION.fishId];
      if (sp) {
        const kg = AUCTION.kg, cm = AUCTION.cm, rawPrice = AUCTION.rawPrice;
        state.hold.push({ uid: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), sid: sp.id, rarity: sp.rarity, kg, cm, rawPrice, spawn: false, at: Date.now(), fromAuction: true });
        const prev = state.codex[sp.id];
        state.codex[sp.id] = { maxKg: Math.max(kg, prev ? prev.maxKg || 0 : 0), maxCm: Math.max(cm, prev ? prev.maxCm || 0 : 0), count: (prev ? prev.count || 0 : 0) + 1 };
        state.stats.catches = (state.stats.catches || 0) + 1;
        if (kg > (state.stats.maxKg || 0)) { state.stats.maxKg = kg; state.stats.bestName = sp.name; }
        saveGame();
      }
      try { Sound.gift(); } catch (e) {}
      startFlash('gold'); triggerShake(16);
      addBurst(VIEW.W / 2, VIEW.H * 0.34, 60, ['#ffd166', '#fff3b0', '#ff9d4c'], { minSpeed: 70, maxSpeed: 280, gravity: 150, minLife: 0.6, maxLife: 1.5, type: 'star' });
      addFloatText(VIEW.W / 2, VIEW.H * 0.30, '🔨 낙찰!! -' + fmt(cost) + '🪙', '#ffe08a', 28);
      showToast('🎉 낙찰!! [' + AUCTION.fishName + ']을(를) ' + fmt(cost) + '🪙에 낙찰받아 보관함에 넣었어요! (코인 -' + fmt(cost) + '🪙)', 'good');
    } else {
      showToast('⚠️ 코인이 부족해 낙찰이 취소됐어요. (필요: ' + fmt(cost) + '🪙)', 'bad');
    }
  } else if (res && !res.cancelled && res.winnerId) {
    showToast('🏆 ' + (res.winnerName || '어부') + ' 님이 [' + AUCTION.fishName + ']을(를) ' + fmt(res.amount) + '🪙에 낙찰받았어요!', 'info');
  } else if (res && res.cancelled) {
    showToast('⏹ 전섭 경매가 중단됐어요.', 'info');
  } else {
    showToast('🔨 경매 유찰 — 입찰자가 없었어요.', 'info');
  }
  try {
    addFeed('🔨 <b>전섭 경매</b> ' + esc(AUCTION.fishName) + (res && res.cancelled ? ' 경매 중단' : res && res.winnerId ? ' → 🏆 ' + esc(res.winnerName || '어부') + ' ' + fmt(res.amount) + '🪙 낙찰!' + (won ? ' (내 낙찰!)' : '') : ' → 유찰'));
  } catch (e) {}
  if (typeof updateHUD === 'function') updateHUD();
  if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
  updateAuctionUI();
  if (typeof setAdminAuctionStatus === 'function') setAdminAuctionStatus();
  clearTimeout(AUCTION.hideTimer);
  const keepMs = (res && res.cancelled) ? 5000 : 9000;
  AUCTION.hideTimer = setTimeout(() => {
    if (AUCTION.phase === 'done') {
      AUCTION.id = ''; AUCTION.phase = '';
      const card = $('auctionCard'); if (card) card.hidden = true;
      if (typeof setAdminAuctionStatus === 'function') setAdminAuctionStatus();
    }
  }, keepMs);
}
function resolveAuction() {
  if (AUCTION.phase !== 'active' || AUCTION.resolved) return;
  AUCTION.resolved = true;
  stopAuctionSync();
  const res = { auctionId: AUCTION.id, winnerId: AUCTION.topBidderId || '', winnerName: AUCTION.topBidderName || '', amount: AUCTION.topBid || 0, cancelled: false, fishId: AUCTION.fishId, fishName: AUCTION.fishName, kg: AUCTION.kg, cm: AUCTION.cm, rawPrice: AUCTION.rawPrice, rarity: AUCTION.rarity };
  if (AUCTION.isStarter) auctionBroadcast('end', res);
  finishAuctionLocal(res);
}
function updateAuctionTick(now) {
  if (!AUCTION.id) return;
  if (AUCTION.phase === 'active') {
    if (now - (AUCTION._lastTickUi || 0) > 180) {
      AUCTION._lastTickUi = now;
      updateAuctionTimerUI(now);
      if (isAdminOpen() && typeof setAdminAuctionStatus === 'function') setAdminAuctionStatus();
    }
    if (now >= AUCTION.endsAt && !AUCTION.resolved) {
      const grace = AUCTION.isStarter ? 0 : 700;
      if (now >= AUCTION.endsAt + grace) resolveAuction();
    }
  }
}
function myAuctionBid(amount) {
  amount = Math.floor(Number(amount) || 0);
  if (AUCTION.phase !== 'active' || !AUCTION.active) { showToast('지금 진행 중인 경매가 없어요.', 'info'); return false; }
  const now = Date.now();
  if (now > AUCTION.endsAt) { showToast('⏱ 경매가 방금 마감됐어요!', 'warn'); return false; }
  const minBid = AUCTION.topBidderId ? (AUCTION.topBid + 1) : AUCTION.startPrice;
  if (!isFinite(amount) || amount < minBid) { showToast('현재 최고가보다 높게 입찰해 주세요! (최소 ' + fmt(minBid) + '🪙)', 'warn'); try { Sound.deny(); } catch (e) {} return false; }
  if (!ABUSE.infiniteCoins && state.coins < amount) { showToast('🪙 코인이 부족해요! (필요: ' + fmt(amount) + '🪙 · 내 코인: ' + fmt(state.coins) + '🪙)', 'warn'); try { Sound.deny(); } catch (e) {} return false; }
  AUCTION.topBid = amount; AUCTION.topBidderId = MY_UID; AUCTION.topBidderName = String(state.name || '어부').slice(0, 16);
  AUCTION.bidCount++; AUCTION.myBid = amount; AUCTION.lastBidAt = now;
  auctionBroadcast('bid', { auctionId: AUCTION.id, bidderId: MY_UID, bidderName: AUCTION.topBidderName, amount });
  updateAuctionUI();
  try { Sound.coin(); } catch (e) {}
  showToast('🔨 ' + fmt(amount) + '🪙 입찰! 현재 최고가예요!' + (AUCTION.topBidderId === MY_UID ? '' : ''), 'good');
  addFloatText(VIEW.W / 2, VIEW.H * 0.42, '🔨 ' + fmt(amount) + '🪙', '#ffd166', 24);
  return true;
}
function onAuctionBroadcast(kind, p) {
  if (!p) return;
  try {
    if (kind === 'start') {
      if (AUCTION.phase === 'active' && AUCTION.id === p.auctionId) return;
      const spec = cleanAuctionSpec(p);
      if (!spec) return;
      if (AUCTION.phase === 'active' && AUCTION.id !== spec.auctionId) { AUCTION.resolved = true; AUCTION.phase = 'done'; AUCTION.active = false; stopAuctionSync(); }
      startAuctionLocal(spec, { starter: false, quiet: true });
      return;
    }
    if (kind === 'sync') {
      if (AUCTION.phase === 'active' && AUCTION.id === p.auctionId) {
        if (Number(p.topBid) > AUCTION.topBid && p.topBidderId) {
          AUCTION.topBid = Number(p.topBid); AUCTION.topBidderId = String(p.topBidderId); AUCTION.topBidderName = String(p.topBidderName || '어부').slice(0, 16);
          AUCTION.bidCount = Math.max(AUCTION.bidCount, Number(p.bidCount) || 0);
          updateAuctionUI();
        }
        return;
      }
      if (AUCTION.phase !== 'active' && p.spec && Number(p.endsAt) > Date.now()) {
        const spec = cleanAuctionSpec(p.spec);
        if (spec && startAuctionLocal(spec, { starter: false, quiet: true })) {
          if (Number(p.topBid) > AUCTION.topBid && p.topBidderId) {
            AUCTION.topBid = Number(p.topBid); AUCTION.topBidderId = String(p.topBidderId); AUCTION.topBidderName = String(p.topBidderName || '어부').slice(0, 16);
            updateAuctionUI();
          }
        }
      }
      return;
    }
    if (kind === 'ask') {
      if (AUCTION.phase === 'active' && AUCTION.isStarter && p.auctionId === AUCTION.id) auctionBroadcast('sync', auctionSyncPayload());
      return;
    }
    if (kind === 'bid') {
      if (AUCTION.phase !== 'active' || p.auctionId !== AUCTION.id) return;
      if (Date.now() > AUCTION.endsAt + 1500) return;
      const amt = Math.round(Number(p.amount) || 0);
      if (amt > AUCTION.topBid) {
        AUCTION.topBid = amt; AUCTION.topBidderId = String(p.bidderId || ''); AUCTION.topBidderName = String(p.bidderName || '어부').slice(0, 16);
        AUCTION.bidCount++; AUCTION.lastBidAt = Date.now();
        if (AUCTION.topBidderId !== MY_UID) showToast('🔨 ' + AUCTION.topBidderName + ' 님이 ' + fmt(amt) + '🪙로 최고가를 올렸어요!', 'info');
        updateAuctionUI();
      }
      return;
    }
    if (kind === 'end') {
      if (p.auctionId !== AUCTION.id) return;
      if (AUCTION.phase === 'done') return;
      const res = { auctionId: p.auctionId, winnerId: p.winnerId || '', winnerName: p.winnerName || '', amount: Math.round(Number(p.amount) || 0), cancelled: !!p.cancelled, fishId: AUCTION.fishId, fishName: AUCTION.fishName, kg: AUCTION.kg, cm: AUCTION.cm, rawPrice: AUCTION.rawPrice, rarity: AUCTION.rarity };
      finishAuctionLocal(res);
      return;
    }
    if (kind === 'abort') {
      if (p.auctionId !== AUCTION.id || AUCTION.phase !== 'active') return;
      finishAuctionLocal({ auctionId: AUCTION.id, winnerId: '', winnerName: '', amount: 0, cancelled: true, fishId: AUCTION.fishId, fishName: AUCTION.fishName });
      return;
    }
  } catch (e) { console.warn('[AUCTION] broadcast', kind, e); }
}
function applyGlobalAuctionStart(p, opts) {
  opts = opts || {};
  if (!p || !p.auction) return;
  const spec = cleanAuctionSpec(p);
  if (!spec || spec.endsAt <= Date.now()) return;
  if (AUCTION.phase === 'active' && AUCTION.id === spec.auctionId) return;
  if (AUCTION.phase === 'active' && AUCTION.id !== spec.auctionId) { AUCTION.resolved = true; AUCTION.phase = 'done'; AUCTION.active = false; stopAuctionSync(); }
  startAuctionLocal(spec, { starter: false, quiet: !!opts.backfill });
}
function setAdminAuctionStatus() {
  const el = $('admAucMsg'); if (!el) return;
  if (AUCTION.phase === 'active' && AUCTION.active) {
    const rem = Math.max(0, Math.ceil((AUCTION.endsAt - Date.now()) / 1000));
    const top = AUCTION.topBidderId ? fmt(AUCTION.topBid) + '🪙 · 🏅 ' + AUCTION.topBidderName : '아직 입찰 없음 (시작가 ' + fmt(AUCTION.startPrice) + '🪙)';
    el.textContent = '지금 전섭 경매: 🔨 [' + rarityMeta(AUCTION.rarity).label + '] ' + AUCTION.fishName + ' · ' + fmtKg(AUCTION.kg) + 'kg · 최고가 ' + top + ' · ' + rem + '초 남음';
  } else if (AUCTION.phase === 'done' && AUCTION.result) {
    const r = AUCTION.result;
    el.textContent = '마지막 전섭 경매: ' + (r.cancelled ? '⏹ 중단됨' : r.winnerId ? '🏆 ' + (r.winnerName || '어부') + ' 님이 ' + fmt(r.amount) + '🪙에 낙찰 (' + AUCTION.fishName + ')' : '😢 유찰 — 입찰자 없음 (' + AUCTION.fishName + ')');
  } else {
    el.textContent = '지금 전섭 경매: 진행 중 아님 · 물고기·시작가·시간을 정하고 시작하면 모든 접속자 화면에 경매 카드가 떠요!';
  }
}
let _admFishFilled = false;
function applyAdminAuctionFishDefaults() {
  const sel = $('admAucFish'); const sp = sel ? FISH_MAP[sel.value] : null; if (!sp) return;
  const kgInp = $('admAucKg'); if (kgInp) kgInp.value = String(Math.round(((sp.kg[0] + sp.kg[1]) / 2) * 10) / 10);
  const st = $('admAucStart'); if (st) st.value = String(Math.max(100, Math.round(sp.price * 1.2 / 100) * 100));
}
function renderAdminAuctionForm() {
  const sel = $('admAucFish'); if (!sel) return;
  if (!_admFishFilled) {
    const order = { absolute: -2, genesis: -1, omega: 0, eternal: 1, celestial: 2, cosmic: 3, divine: 4, mythic: 5, legendary: 6, epic: 7, rare: 8, common: 9, boss: 10 };
    const list = FISH.filter((f) => !f.chest).slice().sort((a, b) => (order[a.rarity] == null ? 9 : order[a.rarity]) - (order[b.rarity] == null ? 9 : order[b.rarity]) || b.price - a.price);
    sel.innerHTML = list.map((f) => '<option value="' + esc(f.id) + '">' + esc(rarityMeta(f.rarity).short) + ' · ' + esc(f.name) + ' (' + fmt(f.price) + '🪙)</option>').join('');
    _admFishFilled = true;
    sel.value = FISH_MAP['starlightwhale'] ? 'starlightwhale' : (list[0] ? list[0].id : '');
    applyAdminAuctionFishDefaults();
  }
  document.querySelectorAll('#admAucDuration button').forEach((b) => b.classList.toggle('on', Number(b.dataset.sec) === Number(AUCTION.durationSel)));
  setAdminAuctionStatus();
}
function adminStartAuction() {
  if (AUCTION.phase === 'active' && AUCTION.active) { showToast('이미 전섭 경매가 진행 중이에요! (' + AUCTION.fishName + ')', 'warn'); return; }
  const sel = $('admAucFish'); const fishId = sel ? sel.value : '';
  const sp = FISH_MAP[fishId];
  if (!sp) { showToast('경매에 올릴 물고기를 골라 주세요.', 'warn'); return; }
  const kgInp = $('admAucKg'); const startInp = $('admAucStart');
  let kg = Number(kgInp && kgInp.value);
  if (!isFinite(kg) || kg <= 0) kg = (sp.kg[0] + sp.kg[1]) / 2;
  kg = Math.round(clamp(kg, Math.max(0.05, sp.kg[0] * 0.5), sp.kg[1] * 1.5) * 100) / 100;
  let startPrice = Math.floor(Number(startInp && startInp.value));
  if (!isFinite(startPrice) || startPrice < 1) startPrice = Math.max(100, Math.round(sp.price * 1.2));
  startPrice = clamp(startPrice, 1, 999999999);
  const sec = [30, 60, 120].includes(Number(AUCTION.durationSel)) ? Number(AUCTION.durationSel) : 60;
  const duration = sec * 1000;
  const now = Date.now();
  const wr = clamp((kg - sp.kg[0]) / Math.max(0.0001, sp.kg[1] - sp.kg[0]), 0, 1);
  const cm = Math.round(sp.cm[0] + (sp.cm[1] - sp.cm[0]) * (wr * 0.78));
  const sf = sizeFactor(sp, kg, cm);
  const rawPrice = Math.round(sp.price * (0.8 + 0.55 * sf));
  const spec = { auctionId: 'auc_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 7), fishId: sp.id, fishName: sp.name, rarity: sp.rarity, kg, cm, rawPrice, startPrice, duration, startedAt: now, endsAt: now + duration, from: String(state.name || '어드민').slice(0, 16) };
  try { Sound.adminHit(); } catch (e) {}
  startAuctionLocal(spec, { starter: true, quiet: false });
  auctionBroadcast('start', spec);
  if (typeof globalPublish === 'function') globalPublish('notice', Object.assign({ auction: true }, spec));
  setAdminAuctionStatus();
  showToast('🔨 전섭 경매 시작! [' + rarityMeta(sp.rarity).label + '] ' + sp.name + ' · 시작가 ' + fmt(startPrice) + '🪙 · ' + sec + '초 — 패널은 그대로 열려 있어요.', 'good');
}
function adminAbortAuction() {
  if (AUCTION.phase !== 'active' || !AUCTION.active) { showToast('진행 중인 전섭 경매가 없어요.', 'info'); return; }
  try { Sound.adminHit(); } catch (e) {}
  const id = AUCTION.id;
  auctionBroadcast('abort', { auctionId: id, by: String(state.name || '어드민').slice(0, 16) });
  finishAuctionLocal({ auctionId: id, winnerId: '', winnerName: '', amount: 0, cancelled: true, fishId: AUCTION.fishId, fishName: AUCTION.fishName });
  showToast('⏹ 전섭 경매 중단 — ' + AUCTION.fishName + ' 경매를 멈췄어요.', 'info');
}
function initAuctionSystem() {
  if (![30, 60, 120].includes(Number(AUCTION.durationSel))) AUCTION.durationSel = 60;
  window.addEventListener('storage', (ev) => {
    if (ev.key === AUCTION_BUS_LS && ev.newValue) {
      try { const o = JSON.parse(ev.newValue); if (o && o.kind) onAuctionBroadcast(o.kind, o.payload || {}); } catch (e) {}
    }
    if (ev.key === MARKET_BUS_LS && ev.newValue) {
      try { const o = JSON.parse(ev.newValue); if (o && o.kind) MARKET.onBroadcast(o.kind, o.payload || {}); } catch (e) {}
    }
  });
  renderAdminAuctionForm();
  updateAuctionUI();
}
function resizeAll() { try { resizeSea(); } catch (e) {} }
function startFromUrl() {
  let code = '';
  try { code = normalizeCode(new URLSearchParams(location.search).get('room') || ''); } catch (e) {}
  if (!code) return;
  const ci = $('mpCodeInput'); if (ci) ci.value = code;
  setTimeout(() => {
    if (MP.status !== 'offline' || MP.connecting) return;
    openMulti();
    setNetMsg('초대 링크로 방 ' + code + '에 입장하는 중…', 'busy');
    joinRoom(code);
  }, 450);
}
function initApp() {
  seaCanvas = $('sea');
  resizeSea(); initSceneData();
  UI.tickerDraftOn = !!ADMIN.noticeEnabled;
  Sound.setFever(ABUSE.fever || '');
  bindCoreEvents(); bindKeyboard();
  try { bindHackEvents(); } catch (e) { console.warn('hack bind', e); }
  updateSoundFromState();
  updateHUD(); updateSpawnUI(); updateBossUI(); updateBuffStripIfNeeded();
  try { applyModesToDom(); } catch (e) {}
  try { BGM.init(); GLOBAL.init(); } catch (e) { console.warn('bgm/global init', e); }
  try { initEventSched(); } catch (e) { console.warn('eventcd init', e); }
  try { initRaidSystem(); } catch (e) { console.warn('raid init', e); }
  try { MARKET.init(); initAuctionSystem(); } catch (e) { console.warn('market/auction init', e); }
  window.addEventListener('resize', () => { clearTimeout(window._rszT); window._rszT = setTimeout(resizeAll, 120); });
  window.addEventListener('orientationchange', () => setTimeout(resizeAll, 250));
  if (typeof document !== 'undefined' && window.visualViewport) { try { window.visualViewport.addEventListener('resize', () => { clearTimeout(window._rszT); window._rszT = setTimeout(resizeAll, 150); }); } catch (e) {} }
  if (AI_STATE.enabled) buildAIPlayers();
  scheduleNextAutoSpawn(15000);
  UI.lastFrame = performance.now();
  requestAnimationFrame(mainLoop);
  startFromUrl();
  /* 업데이트 로그 확인 힌트 없음 — 숨긴 관리자 진입은 타이틀 5탭 / Ctrl+Shift+A, Alt+Shift+A */
  if (ADMIN.logs && ADMIN.logs.length && !sessionStorage.getItem('dsf_seen_updates')) {
    try { sessionStorage.setItem('dsf_seen_updates', '1'); } catch (e) {}
  }
}
function mainLoop(ts) {
  const now = Date.now();
  const dt = Math.min(0.05, Math.max(0.001, (ts - UI.lastFrame) / 1000 || 0.016));
  UI.lastFrame = ts;
  try { updateGame(now, dt); } catch (e) { if (!UI._errLogged) { UI._errLogged = true; console.error('game update error', e); } }
  try { renderScene(now, dt); } catch (e) { if (!UI._rErr) { UI._rErr = true; console.error('render error', e); } }
  try { renderModeFx(now, dt); } catch (e) { if (!UI._mErr) { UI._mErr = true; console.warn('mode fx error', e); } }
  try { refreshLiveUI(now); } catch (e) { if (!UI._uiErr) { UI._uiErr = true; console.error('ui error', e); } }
  try { updateEventSched(now); } catch (e) { if (!UI._evErr) { UI._evErr = true; console.warn('eventcd error', e); } }
  requestAnimationFrame(mainLoop);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
else initApp();


/* ============================================================
   v3.4 운영 확장 A — 💾 이벤트 상태 미러 · 🛠️ 핵 패널 라이트 전체 탭
   ============================================================ */
const EVENT_STATE_LS = 'dsf_event_state_v1';
/* 💾 이벤트 상태 localStorage 미러 — 새로고침 즉시 복원 */
function saveEventMirror() {
  try {
    const ab = getAbuseSnapshot(); const s = ab.sched || null;
    localStorage.setItem(EVENT_STATE_LS, JSON.stringify({
      at: Date.now(), sched: s, targetAt: s && s.at ? s.at : 0,
      eventEndAt: Number(ab.eventEndAt) || 0, eventTitle: ab.eventName || (s ? s.name : ''),
      durationSec: s ? (Number(s.durSec) || 0) : 0, kind: s ? s.type : '',
      boostEndAt: Number(ab.boostEndAt) || 0, modeEndAt: Number(ab.modeEndAt) || 0
    }));
  } catch (e) {}
}
function restoreEventMirror() {
  try {
    const raw = localStorage.getItem(EVENT_STATE_LS); if (!raw) return;
    const o = JSON.parse(raw); if (!o || typeof o !== 'object') return;
    const nowS = serverNow(); const cur = getAbuseSnapshot(); const patch = {};
    if (o.sched && o.sched.at && o.sched.at > nowS - 500 && !(cur.sched && cur.sched.at === o.sched.at)) patch.sched = o.sched;
    const endAt = Number(o.eventEndAt) || 0;
    if (endAt > nowS + 300) { if ((Number(cur.eventEndAt) || 0) !== endAt) { patch.eventEndAt = endAt; patch.eventName = o.eventTitle || ''; } }
    else if ((Number(cur.eventEndAt) || 0) > 0 && (Number(cur.eventEndAt) || 0) <= nowS + 300) { patch.eventEndAt = 0; patch.eventName = ''; }
    const bEnd = Number(o.boostEndAt) || 0;
    if (bEnd > nowS + 300 && !((Number(cur.boostEndAt) || 0) > nowS)) patch.boostEndAt = bEnd;
    const mEnd = Number(o.modeEndAt) || 0;
    if (mEnd > nowS + 300 && !((Number(cur.modeEndAt) || 0) > nowS)) patch.modeEndAt = mEnd;
    if (Object.keys(patch).length) {
      applyAbuseToAdmin(normalizeAbuse(Object.assign({}, cur, patch)), true);
      if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
      if (typeof updateAllUI === 'function') updateAllUI();
    }
  } catch (e) {}
}
const _v34OrigApplyAbuse = window.applyAbuseToAdmin;
window.applyAbuseToAdmin = function (abuse, persist) {
  const ret = _v34OrigApplyAbuse.apply(this, arguments);
  try { saveEventMirror(); } catch (e) {}
  return ret;
};

/* ---------------- 🛠️ 라이트 전체 탭 (라이트 패널 기능을 핵 패널에서 그대로 사용) ---------------- */
let _v34LightHome = null;
function v34AdminPanes() { return Array.from(document.querySelectorAll('#adminModal .admin-pane')); }
function mountLightPanesInHack() {
  const host = $('htabLightBody'); if (!host) return;
  const panes = v34AdminPanes(); if (!panes.length) return;
  if (!_v34LightHome) _v34LightHome = { parent: panes[0].parentNode, after: panes[panes.length - 1].nextSibling };
  panes.forEach((p) => { p.classList.add('on'); host.appendChild(p); });
  try { renderAdminPanel(); } catch (e) {}
  try { if (typeof renderAdminAuctionForm === 'function') renderAdminAuctionForm(); } catch (e) {}
  try { if (typeof renderAdminBgmForm === 'function') renderAdminBgmForm(false); } catch (e) {}
}
function restoreLightPanesToAdmin() {
  const host = $('htabLightBody'); if (!host) return;
  const moved = Array.from(host.children).filter((el) => el.classList && el.classList.contains('admin-pane'));
  if (!moved.length) return;
  const home = _v34LightHome || { parent: document.querySelector('#adminModal .admin-sheet'), after: null };
  moved.forEach((p) => { p.classList.remove('on'); if (home.parent) home.parent.insertBefore(p, home.after || null); });
  const first = document.querySelector('#adminModal .admin-pane'); if (first) first.classList.add('on');
}
function injectHackLightTab() {
  const tabs = document.querySelector('#hackModal .hack-tabs');
  const sheet = document.querySelector('#hackModal .hack-sheet');
  if (!tabs || !sheet || $('htab-light')) return;
  const b = document.createElement('button');
  b.className = 'hack-tab'; b.type = 'button'; b.dataset.htab = 'light'; b.textContent = '🛠️ 라이트 전체';
  b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('light'); });
  tabs.appendChild(b);
  const sec = document.createElement('section');
  sec.className = 'hack-pane'; sec.id = 'htab-light';
  sec.innerHTML = '<div class="hack-title">🛠️ 라이트 패널 전체 기능 <small>어드밴즈 · 자원·등급 · 공지·업데이트 · BGM · 경매 · 설정 JSON을 핵 패널 안에서 그대로 사용 (라이트 패널과 1:1 연동)</small></div><div id="htabLightBody" class="hack-light-body"></div>';
  sheet.appendChild(sec);
}
const _v34OrigSwitchHackTab = window.switchHackTab;
window.switchHackTab = function (tab) {
  const ret = _v34OrigSwitchHackTab.apply(this, arguments);
  try { if (HACK.tab === 'light') mountLightPanesInHack(); else restoreLightPanesToAdmin(); } catch (e) {}
  return ret;
};
const _v34OrigOpenAdmin = window.openAdminModal;
window.openAdminModal = function () {
  try { restoreLightPanesToAdmin(); } catch (e) {}
  return _v34OrigOpenAdmin.apply(this, arguments);
};
const _v34OrigCloseModal = window.closeModal;
window.closeModal = function (id) {
  if (id === 'hackModal') { try { restoreLightPanesToAdmin(); } catch (e) {} }
  return _v34OrigCloseModal.apply(this, arguments);
};
const _v34OrigUpdateAllUI = window.updateAllUI;
window.updateAllUI = function () {
  const ret = _v34OrigUpdateAllUI.apply(this, arguments);
  try { if (isHackOpen() && HACK.tab === 'light') renderAdminPanel(); } catch (e) {}
  return ret;
};

