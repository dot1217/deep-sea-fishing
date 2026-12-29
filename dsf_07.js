'use strict';
function renderAdminPanel() {
  if (!$('adminModal')) return;
  updateAdminSpawnCount();
  if (typeof setAdminRaidStatus === 'function') setAdminRaidStatus();
  if (typeof setAdminAuctionStatus === 'function') setAdminAuctionStatus();
  const online = isOnline();
  const badge = $('adminSyncBadge');
  const gCloud = !!(typeof GLOBAL !== 'undefined' && GLOBAL && GLOBAL.mode === 'cloud');
  if (badge) {
    badge.className = 'admin-live' + ((online || gCloud) ? '' : ' off');
    badge.textContent = (online ? '● 방 동기화 중 · ' + onlineCount() + '명' : '● 솔로 모드') + (gCloud ? ' · 🌐 전섭 ON' : '');
  }
  const gt = $('admGlobalToggle'); if (gt) gt.classList.toggle('on', UI.globalBroadcast !== false);
  if (typeof renderAdminBgmForm === 'function') renderAdminBgmForm(false);
  if (typeof GLOBAL !== 'undefined' && GLOBAL && GLOBAL.refreshAdminStatus) GLOBAL.refreshAdminStatus();
  /* active badges */
  const chips = [];
  if (ABUSE.luckMax) chips.push('<span class="buff-chip">⚡ 확률 폭증 100%</span>');
  if (ABUSE.sellMult > 1) chips.push('<span class="buff-chip sell">💰 판매 ×' + ABUSE.sellMult + '</span>');
  if (ABUSE.godLine) chips.push('<span class="buff-chip god">🧵 갓라인</span>');
  if (ABUSE.fever) chips.push('<span class="buff-chip ' + ABUSE.fever + '">' + ({ neon: '🌊 네온 피버', storm: '⛈️ 폭풍 피버', gold: '🌞 황금 피버' }[ABUSE.fever]) + '</span>');
  if (ABUSE.infiniteCoins) chips.push('<span class="buff-chip gold">♾️ 무한 코인</span>');
  const ab = $('adminActiveBadges');
  if (ab) ab.innerHTML = chips.length ? chips.join('') : '<span class="buff-chip" style="opacity:.55">활성화된 어드밴즈 없음</span>';
  /* toggles */
  const setOn = (id, on) => { const el = $(id); if (el) el.classList.toggle('on', !!on); };
  setOn('admLuckMax', ABUSE.luckMax); setOn('admGodLine', ABUSE.godLine); setOn('admInfiniteCoins', ABUSE.infiniteCoins); setOn('admFever', !!ABUSE.fever);
  document.querySelectorAll('#admSellGroup button').forEach((b) => b.classList.toggle('on', Number(b.dataset.mult) === ABUSE.sellMult));
  const fstate = $('admFeverState'), fsub = $('admFeverSub');
  if (fstate) fstate.textContent = ABUSE.fever ? ABUSE.fever.toUpperCase() : 'OFF';
  if (fsub) fsub.textContent = ABUSE.fever === 'neon' ? '네온 파티 바다 · 신스 BGM' : ABUSE.fever === 'storm' ? '폭풍우 바다 · 천둥 번개' : ABUSE.fever === 'gold' ? '황금빛 바다 · 벨 BGM' : '바다 조명·파티클·BGM 변신';
  /* 티커 토글 상태 */
  const tt = $('admTickerToggle'); if (tt) tt.classList.toggle('on', UI.tickerDraftOn);
  /* 로그 리스트 */
  const logList = $('admLogList');
  if (logList) {
    logList.innerHTML = (ADMIN.logs || []).map((l) => '<div class="admin-log-item"><div><b>' + esc(l.title || '') + '</b><small>' + esc(l.date || '') + ' · ' + esc(l.text || '') + '</small></div><button type="button" class="log-del" data-id="' + esc(l.id) + '" aria-label="로그 삭제">✕</button></div>').join('') || '<div class="fine-note">등록된 업데이트 로그가 없어요.</div>';
  }
  /* 등급 테이블 */
  renderAdminRarityTable();
}
function renderAdminRarityTable() {
  const wrap = $('admRarityRows'); if (!wrap) return;
  const chance = normalizedCastChances();
  const active = document.activeElement;
  let html = '<div class="rarity-row head"><span>등급</span><span style="text-align:right">확률 가중치</span><span style="text-align:right">가격 배율</span><span style="text-align:right">확률</span></div>';
  RARITY_ORDER.forEach((r) => {
    const m = rarityMeta(r);
    const w = r === 'boss' ? 0 : (Number(ADMIN.rarityWeights[r]) || 0);
    const p = Number(ADMIN.rarityPriceMuls[r]) || 0;
    const ch = r === 'boss' ? '레이드' : (chance[r] < 0.01 ? '<0.01%' : chance[r].toFixed(chance[r] < 1 ? 2 : (chance[r] % 1 ? 1 : 0)) + '%');
    html += '<div class="rarity-row" style="--rc:' + m.color + '">' +
      '<span class="rr-name"><i></i>' + m.label + '</span>' +
      '<input type="number" inputmode="decimal" step="0.05" min="0" max="100" data-rw="' + r + '" value="' + w + '" aria-label="' + m.label + ' 확률 가중치"' + (r === 'boss' ? ' disabled title="보스는 레이드 전용"' : '') + '>' +
      '<input type="number" inputmode="decimal" step="0.1" min="0" max="9999" data-rp="' + r + '" value="' + p + '" aria-label="' + m.label + ' 가격 배율">' +
      '<span class="rr-chance">' + ch + '</span></div>';
  });
  wrap.innerHTML = html;
  if (active && active.dataset && (active.dataset.rw || active.dataset.rp)) {
    const sel = active.dataset.rw ? 'input[data-rw="' + active.dataset.rw + '"]' : 'input[data-rp="' + active.dataset.rp + '"]';
    const el = wrap.querySelector(sel); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {} }
  }
}
function applyAdminRarityTable() {
  const wrap = $('admRarityRows'); if (!wrap) return;
  const weights = {}, prices = {};
  RARITY_ORDER.forEach((r) => {
    const wi = wrap.querySelector('input[data-rw="' + r + '"]'), pi = wrap.querySelector('input[data-rp="' + r + '"]');
    weights[r] = r === 'boss' ? 0 : clamp(Number(wi ? wi.value : ADMIN.rarityWeights[r]) || 0, 0, 100);
    prices[r] = clamp(Number(pi ? pi.value : ADMIN.rarityPriceMuls[r]) || 0, 0, 9999);
  });
  const sum = CAST_RARITIES.reduce((a, r) => a + weights[r], 0);
  if (sum <= 0) { showToast('⚠️ 확률 가중치가 모두 0이에요. 하나 이상은 0보다 크게 해 주세요.', 'warn'); setText('admRarityMsg', '가중치 합이 0이라 적용되지 않았어요.'); return; }
  ADMIN.rarityWeights = weights; ADMIN.rarityPriceMuls = prices; saveAdmin();
  requestRarityChange({ weights, prices });
  renderAdminPanel(); updateAllUI();
  setText('admRarityMsg', '적용 완료! 도감 확률·가격에 즉시 반영됐어요.');
  showToast('🎲 등급 확률·가격 배율 적용 완료!', 'good'); Sound.adminHit();
}
/* 등급 설정을 방에도 동기화 */
function applyRarityConfigToAdmin(cfg, persist) {
  if (!cfg) return;
  RARITY_ORDER.forEach((r) => {
    if (r !== 'boss' && cfg.weights && isFinite(cfg.weights[r])) ADMIN.rarityWeights[r] = clamp(Number(cfg.weights[r]), 0, 100);
    if (cfg.prices && isFinite(cfg.prices[r])) ADMIN.rarityPriceMuls[r] = clamp(Number(cfg.prices[r]), 0, 9999);
  });
  ADMIN.rarityWeights.boss = 0;
  if (cfg.hack && typeof applyHackRarityConfig === 'function') applyHackRarityConfig(cfg.hack, persist);
  if (persist) saveAdmin();
}
function requestRarityChange(cfg) {
  applyRarityConfigToAdmin(cfg, true); MP.lastLocalAdminAt = Date.now();
  const payload = { weights: Object.assign({}, ADMIN.rarityWeights), prices: Object.assign({}, ADMIN.rarityPriceMuls) };
  if (typeof hackRaritySnapshot === 'function') payload.hack = hackRaritySnapshot();
  if (MP.status === 'host') { ROOM.rarity = payload; broadcastEvent({ type: 'rarityConfig', rarity: payload }); }
  else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'rarity', rarity: payload } });
  else ROOM.rarity = payload;
  globalPublish('rarity', { rarity: payload });
  updateAllUI();
}

function adminAddCoins(amount) {
  amount = clamp(Math.round(Number(amount) || 0), 1, 1000000000000000);
  addCoins(amount, 'admin'); Sound.coin(); bumpCoinsUI();
  showToast('🪙 코인 +' + fmt(amount) + ' 추가!', 'good');
  updateAllUI(); renderAdminPanel();
}
function adminMaxUpgrade(key) {
  const allB = () => { state.boats = BOATS.map((b) => b.id); state.boat = BOATS[BOATS.length - 1].id; };
  const allR = () => { state.rods = RODS.map((r) => r.id); state.rod = RODS[RODS.length - 1].id; };
  let label;
  if (key === 'all') { allB(); allR(); UPG_ORDER.forEach((k) => { state.upg[k] = UPG[k].max; }); label = '모든 배·낚싯대 해금 + 업그레이드 MAX'; }
  else if (key === 'boat') { allB(); label = '배 상점 전체 해금·장착 (' + equippedBoat().name + ')'; }
  else if (key === 'rod') { allR(); label = '낚싯대 상점 전체 해금·장착 (' + equippedRod().name + ')'; }
  else if (UPG[key]) { state.upg[key] = UPG[key].max; label = UPG[key].name + ' Lv.' + UPG[key].max + ' MAX'; }
  else return;
  saveGame(); Sound.adminHit();
  showToast('⚡ ' + label + ' 달성!', 'good');
  updateAllUI(); renderAdminPanel();
  if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
}
function adminUnlockCodex() {
  FISH.forEach((sp) => {
    const prev = state.codex[sp.id];
    const mk = Math.round(sp.kg[1] * 0.86 * 100) / 100, mc = Math.round(sp.cm[1] * 0.86);
    state.codex[sp.id] = { maxKg: Math.max(mk, prev ? prev.maxKg || 0 : 0), maxCm: Math.max(mc, prev ? prev.maxCm || 0 : 0), count: Math.max(1, prev ? prev.count || 1 : 1) };
  });
  saveGame(); Sound.gift();
  showToast('📖 도감 ' + FISH.length + '종 전체 해금 완료!', 'good');
  updateAllUI(); renderAdminPanel();
}
function adminResetCodex() {
  state.codex = {}; saveGame(); Sound.deny();
  showToast('📖 도감을 초기화했어요.', 'warn');
  updateAllUI(); renderAdminPanel();
}
function hardResetGameplay() {
  if (isOnline() || MP.connecting) leaveRoom(true, true);
  dismissEmergencyNotice();
  const cm = $('catchModal'); if (cm) cm.classList.remove('show');
  const bm = $('bossResultModal'); if (bm) bm.classList.remove('show');
  GAME.pendingCatch = null; GAME.pendingBossResult = null;
  GAME.phase = 'idle'; GAME.charging = false; GAME.charge = 0; GAME.aimedSpawnId = null; GAME.castSpawnId = null; GAME.pendingFish = null;
  GAME.fish = null; GAME.fight = null; GAME.lureDepth = 0; GAME.approach = 0;
  GAME.lureFx = null; GAME.lureX = 0; GAME.fishSide = -1; GAME.approachFrom = null; GAME.approachStart = 0;
  GAME.boss.joined = false; GAME.boss.reeling = false; GAME.boss.tension = 0; GAME.boss.downUntil = 0; GAME.boss.pendingDmg = 0;
  ROOM.boss = null; ROOM.bossCharge = 0; AI_STATE.bossAcc = {};
  SPAWNS = []; ROOM.spawns = []; UI.spawnBannerId = null; UI.bossBannerId = null;
  if (typeof resetRaidLocal === 'function') resetRaidLocal();
  AI_STATE.players = [];
  document.body.classList.remove('is-danger');
  document.body.dataset.phase = 'idle'; document.body.dataset.spawn = 'none';
  updateSpawnUI(); updateBossUI(); updateBossUI();
}
function adminResetSave() {
  const prevName = state.name, prevMuted = state.muted;
  hardResetGameplay();
  state = defaultSave(); state.name = prevName || randomFisherName(); state.muted = prevMuted;
  saveGame();
  AI_STATE.enabled = false;
  if (typeof closeCatchModal === 'function') closeCatchModal();
  Sound.setMuted(!!state.muted);
  nextSpawnAt = 0; scheduleNextAutoSpawn(15000);
  showToast('🔄 세이브를 초기화했어요. 처음부터 다시 출항!', 'warn');
  updateSoundUI(); updateHUD(); updateAllUI(); renderAdminPanel();
}
function adminAllClear() {
  const keepSched = getAbuseSnapshot().sched;
  const def = normalizeAbuse({ sched: keepSched });
  applyAbuseToAdmin(def, true); MP.lastLocalAdminAt = Date.now();
  dismissEmergencyNotice();
  /* 전체 해제 시 바다에 떠 있는 출현어도 모두 정리 */
  if (MP.status === 'host' || MP.status === 'offline') hostClearSpawn('allClear');
  if (MP.status === 'host') { ROOM.abuse = def; broadcastEvent({ type: 'abuse', abuse: def }); broadcastEvent({ type: 'allClear', abuse: def }); }
  else if (MP.status === 'client') { sendToHost({ t: 'adminRelay', payload: { kind: 'allClear' } }); }
  else { ROOM.abuse = def; showToast('🛑 모든 어드밴즈가 해제됐어요.', 'warn'); }
  globalPublish('allClear', {});
  if (keepSched) globalPublish('abuse', { abuse: getAbuseSnapshot() });
  Sound.deny();
  updateAllUI(); renderAdminPanel();
}
function adminAddLog() {
  const ti = $('admLogTitle'), tx = $('admLogText');
  const title = String(ti ? ti.value : '').trim().slice(0, 50), text = String(tx ? tx.value : '').trim().slice(0, 180);
  if (!title && !text) { showToast('업데이트 제목과 내용을 입력해 주세요.', 'warn'); return; }
  const d = new Date(); const date = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  (ADMIN.logs || (ADMIN.logs = [])).unshift({ id: 'log_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date, title: title || '업데이트 소식', text: text || '' });
  if (ADMIN.logs.length > 30) ADMIN.logs.length = 30;
  saveAdmin(); if (ti) ti.value = ''; if (tx) tx.value = '';
  Sound.ui(); showToast('📜 업데이트 로그를 추가했어요.', 'good'); renderAdminPanel();
}
function adminImportJSON() {
  const ta = $('admJsonText'); const msg = $('admJsonMsg');
  let text = ta ? ta.value.trim() : '';
  if (!text) { setText('admJsonMsg', '불러올 JSON을 먼저 붙여넣어 주세요.'); showToast('JSON 내용이 비어 있어요.', 'warn'); return; }
  let data;
  try { data = JSON.parse(text); } catch (e) { setText('admJsonMsg', 'JSON 형식이 올바르지 않아요.'); showToast('JSONParsing 오류! 형식을 확인해 주세요.', 'bad'); return; }
  if (!data || typeof data !== 'object' || (!data.save && !data.admin)) { setText('admJsonMsg', 'save 또는 admin 설정이 들어 있는 JSON이 아니에요.'); showToast('설정 JSON이 아니에요.', 'warn'); return; }
  const prevSave = localStorage.getItem(SAVE_KEY), prevAdmin = localStorage.getItem(ADMIN_KEY);
  try {
    if (data.save && typeof data.save === 'object') localStorage.setItem(SAVE_KEY, JSON.stringify(data.save));
    if (data.admin && typeof data.admin === 'object') { const adm = Object.assign({}, data.admin); delete adm.pin; localStorage.setItem(ADMIN_KEY, JSON.stringify(adm)); }
    state = loadSave(); ADMIN = loadAdmin(); ABUSE = getAbuseSnapshot();
  } catch (e) {
    try { if (prevSave != null) localStorage.setItem(SAVE_KEY, prevSave); else localStorage.removeItem(SAVE_KEY); if (prevAdmin != null) localStorage.setItem(ADMIN_KEY, prevAdmin); else localStorage.removeItem(ADMIN_KEY); } catch (e2) {}
    setText('admJsonMsg', '불러오는 중 오류가 났어요. 이전 설정을 유지했어요.'); showToast('JSON 불러오기 실패!', 'bad'); return;
  }
  hardResetGameplay();
  applyAbuseToAdmin(ABUSE, false);
  Sound.setMuted(!!state.muted); updateSoundUI(); applyTickerToAdmin({ enabled: ADMIN.noticeEnabled, text: ADMIN.noticeText }, false);
  document.body.dataset.fever = ABUSE.fever || ''; Sound.setFever(ABUSE.fever);
  AI_STATE.enabled = !!state.aiFriends; if (AI_STATE.enabled) buildAIPlayers();
  nextSpawnAt = 0; scheduleNextAutoSpawn(15000);
  const vi = $('admVersionInput'); if (vi) vi.value = ADMIN.version || '';
  const tt = $('admTickerText'); if (tt) tt.value = ADMIN.noticeText || '';
  UI.tickerDraftOn = !!ADMIN.noticeEnabled;
  setText('admJsonMsg', '불러오기 완료! 세이브와 어드민 설정을 적용했어요.');
  showToast('📥 설정 JSON을 불러왔어요!', 'good'); Sound.gift();
  updateAllUI(); renderAdminPanel();
}
/* 관리자 패널은 액션 버튼을 눌러도 닫지 않는다 — 결과는 토스트·상태 문구로만 즉시 표시하고
   패널은 ✕ / 바깥(오버레이) 탭 / 🔒 잠금 / Esc 로만 닫는다. */
function adminActionClock() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
}
function setAdminSpawnStatus(text) {
  const el = $('admSpawnMsg'); if (el) el.textContent = '마지막 소환: ' + text;
}
function adminSummonFromPanel() {
  const sel = $('admBossType'); const type = sel ? sel.value : 'kraken';
  if (typeof RAID !== 'undefined' && RAID.active) { showToast('🌐 전섭 레이드가 진행 중이에요! 전섭 보스를 먼저 공격해 주세요!', 'warn'); return; }
  if (ROOM.boss) { showToast('이미 보스 레이드가 진행 중이에요!', 'warn'); return; }
  if (GAME.phase === 'caught' || $('catchModal').classList.contains('show')) { showToast('먼저 포획 결과를 정리해 주세요!', 'warn'); return; }
  Sound.adminHit();
  if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'bossRequest', bossType: type, forced: true } });
  else startBossHost(type, { forced: true });
  globalPublish('bossRequest', { bossType: type, forced: true });
  const bname = (ROOM.boss && ROOM.boss.name) || ((FISH_MAP[type] && FISH_MAP[type].name) || '보스');
  showToast('👑 ' + bname + ' 레이드 소환! 패널은 그대로 열려 있어요.', 'good');
  setAdminSpawnStatus('👑 ' + bname + ' 레이드 소환 (' + adminActionClock() + ') — 패널을 닫으면 바다에서 바로 만나요!');
}
function adminSpawnFromPanel(kind) {
  if (ROOM.boss) { showToast('보스 레이드 중에는 출현어를 소환할 수 없어요! 보스를 먼저 잡아요!', 'warn'); return; }
  if (typeof RAID !== 'undefined' && RAID.active) { showToast('🌐 전섭 레이드 중에는 출현어가 잠시 숨어요!', 'warn'); return; }
  if (GAME.phase === 'caught' || $('catchModal').classList.contains('show')) { showToast('먼저 포획 결과를 정리해 주세요!', 'warn'); return; }
  let spec;
  if (kind === 'golden') spec = createSpawnSpec({ school: true, source: 'admin' });
  else spec = createSpawnSpec({ rarity: kind, source: 'admin' });
  Sound.adminHit();
  if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'spawn', spawn: spec } });
  else {
    const ok = hostSetSpawn(spec);
    if (!ok) { updateAllUI(); renderAdminPanel(); return; } /* 상한 초과 등 — hostSetSpawn이 이미 안내 토스트를 띄움 */
  }
  globalPublish('spawn', { spawn: spec });
  const m = rarityMeta(spec.rarity);
  const secs = Math.round((spec.duration || 30000) / 1000);
  const total = Math.max(1, liveSpawns().length);
  showToast((spec.school ? '🪙 ' : '🌟 ') + '[' + m.label + '] ' + spec.name + ' 출현! ' + spec.depth + 'm · ' + secs + '초' + (total > 1 ? ' · 바다에 총 ' + total + '마리' : ''), 'good');
  setAdminSpawnStatus('🌟 [' + m.label + '] ' + spec.name + ' · ' + spec.depth + 'm · ' + secs + '초 (' + adminActionClock() + ') · 바다에 총 ' + total + '마리');
  updateAllUI(); renderAdminPanel();
}
function adminClearSpawnsFromPanel() {
  const n = liveSpawns().length;
  const roomN = (ROOM.spawns || []).length;
  const count = Math.max(n, MP.status === 'client' ? 0 : roomN);
  if (!n && !count) { showToast('지금 바다에 소환된 출현어가 없어요.', 'info'); return; }
  Sound.adminHit();
  if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'spawnClear' } });
  else hostClearSpawn('adminClear');
  /* 전섭 전파: DB kind CHECK 허용값인 'spawn' + payload {clear:true} */
  globalPublish('spawn', { clear: true });
  showToast((count ? '🗑 소환 물고기 ' + count + '마리를 모두 삭제했어요!' : '🗑 소환 물고기를 모두 삭제했어요!') + ' (어드밴즈·BGM은 그대로)', 'good');
  setAdminSpawnStatus('🗑 출현어 ' + (count || '') + '마리 전체 삭제 (' + adminActionClock() + ') · 어드밴즈·BGM은 유지');
  updateAllUI(); renderAdminPanel();
}
function adminFeverCycle() {
  const order = ['', 'neon', 'storm', 'gold'];
  const next = order[(order.indexOf(ABUSE.fever || '') + 1) % order.length];
  requestAbuseChange({ fever: next });
  Sound.adminHit();
  const label = { '': '🌊 피버 해제 — 평온한 바다로 돌아왔어요.', neon: '🌊 네온 피버!! 파티 바다가 열렸어요!', storm: '⛈️ 폭풍 피버!! 천둥과 비가 몰아쳐요!', gold: '🌞 황금 피버!! 바다가 황금빛으로 빛나요!' }[next];
  showToast(label, next ? 'good' : 'info');
  if (next && MP.status !== 'client') startFlash(next === 'gold' ? 'gold' : next === 'storm' ? '' : 'prism');
}
function sendNoticeText(text, kind) {
  const normal = kind === 'normal';
  const clean = String(text == null ? '' : text).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 100);
  if (!clean) return false;
  const payload = normal ? { text: clean, duration: 2000, normal: true } : { text: clean, duration: 8000 };
  if (MP.status === 'host') broadcastEvent(Object.assign({ type: 'notice', from: state.name }, payload));
  else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: Object.assign({ kind: 'notice', from: state.name }, payload) });
  else { if (normal) showNormalNotice(clean, state.name, 2000); else showEmergencyNotice(clean, 8000, state.name); }
  globalPublish('notice', payload);
  return true;
}
/* 📢 긴급/일반 공지 — 보내기를 눌러도 입력창·문구·포커스를 그대로 유지한다! */
function adminSendNoticeFromPanel(kind) {
  const normal = kind === 'normal';
  const inp = $(normal ? 'admGeneralNoticeText' : 'admNoticeText');
  const text = String(inp ? inp.value : '').trim().slice(0, 100) || (normal ? '📢 전설의 심해 낚시 공지' : '🚨 전설의 심해 낚시 대축제 시작!');
  sendNoticeText(text, normal ? 'normal' : 'urgent');
  /* 중요: value를 지우지 않고 포커스·커서를 그대로 유지 */
  if (inp) {
    inp.value = inp.value;
    try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
  }
  const msg = (normal ? '📣 일반 공지(2초) 전송 완료! (' : '🚨 긴급 공지 전송 완료! (') + adminActionClock() + ') · 입력 칸 유지';
  setText('admNoticeMsg', msg);
  showToast(normal ? '📣 일반 공지를 보냈어요! 사용자 화면에 2초 동안 표시돼요.' : '🚨 긴급 공지를 보냈어요!', 'good');
}
function sendCoinGift(amount, opts) {
  opts = opts || {};
  amount = clamp(Math.round(Number(amount) || 0), 1, 1000000000);
  if (MP.status === 'host') broadcastEvent({ type: 'coinGift', amount, from: state.name });
  else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'coinGift', amount } });
  else handleCoinGift(amount, state.name);
  globalPublish('coinGift', { amount });
  return amount;
}
function adminCoinGiftFromPanel() {
  const sel = $('admGiftAmount'); const amount = clamp(Number(sel ? sel.value : 10000) || 1000, 1, 1000000000);
  sendCoinGift(amount);
}

/* ---------------- 모달 관리 ---------------- */
const PANEL_IDS = ['codexModal', 'shopModal', 'multiModal', 'settingsModal', 'updatesModal', 'adminModal', 'hackModal', 'fishDetailModal', 'marketModal'];
function closePanelsExcept(keepId) {
  PANEL_IDS.forEach((id) => { if (id !== keepId) { const el = $(id); if (el) el.classList.remove('show'); } });
  if (keepId !== 'adminModal' && keepId !== 'hackModal') document.body.classList.remove('admin-open');
}
function closeModal(id) {
  const el = $(id); if (!el) return;
  el.classList.remove('show');
  if (id === 'bossResultModal') { GAME.pendingBossResult = null; }
  if (id === 'adminModal' || id === 'hackModal') { /* session unlock stays */
    if (!($('adminModal') && $('adminModal').classList.contains('show')) && !($('hackModal') && $('hackModal').classList.contains('show'))) document.body.classList.remove('admin-open');
  }
}
function closeTopModal() {
  const open = Array.from(document.querySelectorAll('.overlay.show')).filter((el) => el.id !== 'catchModal');
  if (!open.length) return;
  open.sort((a, b) => (parseInt(getComputedStyle(b).zIndex, 10) || 0) - (parseInt(getComputedStyle(a).zIndex, 10) || 0));
  closeModal(open[0].id);
}

/* ---------------- 이벤트 바인딩 ---------------- */
function bindCoreEvents() {
  /* 첫 터치/키 입력에 Web Audio 활성화 */
  window.addEventListener('pointerdown', () => Sound.unlock(), { capture: true, passive: true });
  window.addEventListener('keydown', () => Sound.unlock(), { capture: true });

  /* sound / menu */
  $('soundBtn').addEventListener('click', toggleMute);
  $('menuBtn').addEventListener('click', openSettings);
  $('setSoundBtn').addEventListener('click', toggleMute);
  $('openCodex').addEventListener('click', openCodex);
  $('openShop').addEventListener('click', openShop);
  $('openMulti').addEventListener('click', openMulti);
  $('spawnAimBtn').addEventListener('click', () => { const spF = spawnFocus(); if (!spF) return; Sound.ui(); aimSpawn(spF.id); });

  /* brand 5-tap hidden admin (라이트) */
  $('brandTap').addEventListener('click', () => {
    const now = performance.now();
    if (now - UI.brandTapAt > 1800) UI.brandTapCount = 0;
    UI.brandTapAt = now; UI.brandTapCount++;
    if (UI.brandTapCount >= 5) { UI.brandTapCount = 0; openPinModal('light'); }
  });
  /* coin pill 6-tap hidden ☢ MEGA HACK admin */
  $('coinPill').addEventListener('click', () => {
    const now = performance.now();
    if (now - UI.coinTapAt > 2200) UI.coinTapCount = 0;
    UI.coinTapAt = now; UI.coinTapCount++;
    if (UI.coinTapCount >= 6) { UI.coinTapCount = 0; openPinModal('hack'); }
  });

  /* action button pointer + keyboard */
  const ab = $('actionBtn');
  ab.addEventListener('pointerdown', (e) => {
    if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    if (ab.disabled) return;
    try { ab.setPointerCapture(e.pointerId); } catch (err) {}
    actionDown();
  });
  ab.addEventListener('pointerup', (e) => { e.preventDefault(); actionUp(); });
  ab.addEventListener('pointercancel', () => actionUp());
  ab.addEventListener('lostpointercapture', () => actionUp());
  ab.addEventListener('contextmenu', (e) => e.preventDefault());

  /* 캔버스에서 출현어 직접 탭 → 그 마리를 조준 (여러 마리 중 탭한 한 마리) */
  $('sea').addEventListener('click', (e) => {
    if (isAnyModalOpen()) return;
    /* 🌐 전섭 레이드 진행 중에는 바다를 탭할 때마다 거대 보스를 공격! */
    if (typeof RAID !== 'undefined' && RAID.active && RAID.phase === 'active' && GAME.phase === 'idle') { raidAttack(); return; }
    const nowTap = Date.now();
    const list = liveSpawns(nowTap);
    if (!list.length) return;
    const r = $('sea').getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const rad = VIEW.W < 640 ? 82 : 105;
    let best = null, bestD = Infinity;
    for (const spT of list) {
      const spPos = spawnSwimPos(spT, nowTap);
      const d = Math.hypot(x - spPos.x, (y - spPos.y) * 0.85);
      if (d < rad && d < bestD) { best = spT; bestD = d; }
    }
    if (best) aimSpawn(best.id);
  });

  /* 모달 닫기 버튼·배경 클릭 */
  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => { Sound.ui(); closeModal(btn.dataset.close); });
  });
  document.querySelectorAll('.overlay').forEach((ov) => {
    ov.addEventListener('click', (e) => {
      if (e.target !== ov) return;
      if (ov.id === 'catchModal') return;
      Sound.ui(); closeModal(ov.id);
    });
  });

  /* 도감 탭/카드 위임 */
  $('codexTabs').addEventListener('click', (e) => {
    const t = e.target.closest('.codex-tab'); if (!t) return;
    UI.codexFilter = t.dataset.filter; Sound.ui(); renderCodex();
  });
  $('codexGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.fish-card'); if (!card) return;
    Sound.ui(); openFishDetail(card.dataset.fishid);
  });

  /* 상점 위임 */
  $('shopList').addEventListener('click', (e) => {
    const b = e.target.closest('.shop-buy-btn'); if (!b) return;
    Sound.ui(); buyUpgrade(b.dataset.upg);
  });
  $('holdSellAll').addEventListener('click', () => { Sound.ui(); sellAllHold(); });
  $('holdList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sell-hold]'); if (!b) return;
    Sound.ui();
    const idx = parseInt(b.dataset.sellHold, 10);
    const item = (state.hold || [])[idx];
    if (!item) return;
    openSellChoice({ kind: 'hold', uid: item.uid, index: idx });
  });

  /* 멀티 */
  $('mpNameSave').addEventListener('click', () => savePlayerName($('mpNameInput').value, true));
  $('mpNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); savePlayerName($('mpNameInput').value, true); } });
  $('mpCreateBtn').addEventListener('click', () => { Sound.ui(); setNetMsg('', ''); hostRoom(); });
  $('mpJoinBtn').addEventListener('click', () => { Sound.ui(); setNetMsg('', ''); joinRoom($('mpCodeInput').value); });
  $('mpCodeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); setNetMsg('', ''); joinRoom($('mpCodeInput').value); } });
  $('mpLeaveBtn').addEventListener('click', () => { Sound.ui(); leaveRoom(true, false); });
  $('mpCopyInvite').addEventListener('click', async () => {
    const v = $('mpInviteLink').value; if (!v) return;
    const ok = await copyText(v);
    showToast(ok ? '🔗 초대 링크를 복사했어요!' : '복사가 안 됐어요. 링크를 길게 눌러 복사해 주세요.', ok ? 'good' : 'warn');
    Sound.ui();
  });
  $('aiToggleBtn').addEventListener('click', () => { Sound.ui(); if (!isOnline()) setAIFriends(!AI_STATE.enabled); });
  $('mpBossSummonBtn').addEventListener('click', () => { Sound.ui(); requestBossSummonFromUI(); });
  $('mpReactions').addEventListener('click', (e) => {
    const b = e.target.closest('.react-btn'); if (!b) return;
    sendReaction(b.dataset.emoji);
  });
  $('mpShareBtn').addEventListener('click', openShareBox);
  $('mpShareClose').addEventListener('click', () => { $('mpShareBox').hidden = true; Sound.ui(); });
  $('mpShareCopy').addEventListener('click', async () => {
    const ok = await copyText($('mpShareText').value);
    showToast(ok ? '📋 도전장을 복사했어요! 친구에게 보내 보세요.' : '복사가 안 됐어요. 내용을 길게 눌러 복사해 주세요.', ok ? 'good' : 'warn');
    Sound.ui();
  });

  /* 설정 */
  $('setNameSave').addEventListener('click', () => savePlayerName($('setNameInput').value, false));
  $('setNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); savePlayerName($('setNameInput').value, false); } });
  $('setUpdatesBtn').addEventListener('click', () => { closePanelsExcept('updatesModal'); Sound.ui(); renderUpdatesList(); $('updatesModal').classList.add('show'); });
  $('setResetBtn').addEventListener('click', () => {
    Sound.unlock();
    armConfirm($('setResetBtn'), '초기화', '한 번 더 누르면 초기화!', () => {
      hardResetGameplay();
      const prevName = state.name, prevMuted = state.muted;
      state = defaultSave(); state.name = prevName || randomFisherName(); state.muted = prevMuted; saveGame();
      AI_STATE.enabled = false; nextSpawnAt = 0; scheduleNextAutoSpawn(15000);
      closeModal('settingsModal'); showToast('🔄 세이브를 초기화했어요. 처음부터 다시 출항!', 'warn');
      updateSoundUI(); updateHUD(); updateAllUI();
    });
  });

  /* 포획 모달 */
  $('catchModal').addEventListener('click', (e) => { if (e.target === $('catchModal')) return; });
  $('sellCatchBtn').addEventListener('click', () => { Sound.unlock(); openSellChoice({ kind: 'catch' }); });
  $('keepCatchBtn').addEventListener('click', () => { Sound.unlock(); resolveCatch('keep'); });

  /* 💰 판매 선택 · 🌐 온라인 판매 가격 · 🛒 온라인 거래소 */
  $('openMarket').addEventListener('click', () => openMarket());
  $('sellChoiceNpc').addEventListener('click', () => {
    const ctx = UI.sellCtx; if (!ctx) { closeModal('sellChoiceModal'); return; }
    Sound.unlock(); closeModal('sellChoiceModal'); UI.sellCtx = null;
    if (ctx.kind === 'catch') resolveCatch('sell');
    else {
      const idx = (state.hold || []).findIndex((x) => x.uid === ctx.uid);
      if (idx >= 0) sellHoldItem(idx);
    }
  });
  $('sellChoiceOnline').addEventListener('click', () => { Sound.ui(); openSellPrice(UI.sellCtx); });
  $('sellPriceInput').addEventListener('input', updateSellPriceHighlight);
  $('sellPricePresets').addEventListener('click', (e) => {
    const b = e.target.closest('.price-preset'); if (!b) return;
    const p = (UI.sellPresets || []).find((x) => String(x.mul) === String(b.dataset.mul)); if (!p) return;
    const inp = $('sellPriceInput'); if (inp) inp.value = String(p.price);
    Sound.ui(); updateSellPriceHighlight();
  });
  $('sellPriceSubmit').addEventListener('click', () => { Sound.unlock(); submitSellOnline(); });
  $('sellPriceInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitSellOnline(); } });
  $('marketRefresh').addEventListener('click', () => { Sound.ui(); MARKET.refresh({ force: true }); });
  $('marketSearch').addEventListener('input', (e) => { UI.marketSearch = e.target.value || ''; MARKET.render(); });
  $('marketRarity').addEventListener('change', (e) => { UI.marketRarity = e.target.value || ''; MARKET.render(); });
  $('marketList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mk-buy]'); if (!b) return;
    const id = b.dataset.mkBuy;
    if (UI.mkConfirmId === id && Date.now() - (UI.mkConfirmAt || 0) < 3000) { UI.mkConfirmId = null; Sound.ui(); MARKET.buy(id); }
    else { UI.mkConfirmId = id; UI.mkConfirmAt = Date.now(); Sound.ui(); MARKET.render(); }
  });
  $('marketMineList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mk-cancel]'); if (!b) return;
    Sound.ui(); MARKET.cancel(b.dataset.mkCancel);
  });

  /* 🔨 전섭 실시간 경매 (입찰) */
  $('auctionCard').addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-auc-add]');
    if (addBtn) {
      Sound.unlock();
      const add = Math.round(Number(addBtn.dataset.aucAdd) || 0);
      const base = AUCTION.topBidderId ? AUCTION.topBid : AUCTION.startPrice;
      myAuctionBid(base + add);
    }
  });
  $('auctionBidBtn').addEventListener('click', () => {
    Sound.unlock();
    const inp = $('auctionCustomBid'); const v = Math.floor(Number(inp && inp.value));
    if (myAuctionBid(v) && inp) inp.value = '';
  });
  $('auctionCustomBid').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('auctionBidBtn').click(); } });

  /* 🔨 관리자 경매 컨트롤 (패널은 열린 채 유지) */
  $('admAucFish').addEventListener('change', () => { applyAdminAuctionFishDefaults(); Sound.ui(); });
  $('admAucDuration').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sec]'); if (!b) return;
    AUCTION.durationSel = Number(b.dataset.sec) || 60;
    document.querySelectorAll('#admAucDuration button').forEach((x) => x.classList.toggle('on', x === b));
    Sound.ui();
  });
  $('admAucStartBtn').addEventListener('click', () => { Sound.unlock(); adminStartAuction(); });
  $('admAucStopBtn').addEventListener('click', () => { Sound.unlock(); adminAbortAuction(); });

  /* 🪙 전섭 코인 전체 회수 (0원 초기화) */
  $('admCoinResetAll').addEventListener('click', adminCoinResetAll);
  $('bossResultClose').addEventListener('click', () => { Sound.ui(); closeModal('bossResultModal'); });

  /* PIN */
  $('pinForm').addEventListener('submit', (e) => { e.preventDefault(); submitPin(); });
  $('pinCancel').addEventListener('click', () => { Sound.ui(); closePinModal(); });
  $('pinInput').addEventListener('input', () => { $('pinError').textContent = ''; });

  /* 🎵 BGM 자동재생 — 게임 화면 어디든 첫 제스처(pointerdown·touchstart·click·keydown)에서 즉시 재생 시작 */
  window.addEventListener('pointerdown', () => { try { BGM.onUserGesture(); } catch (e) {} }, { capture: true, passive: true });
  window.addEventListener('touchstart', () => { try { BGM.onUserGesture(); } catch (e) {} }, { capture: true, passive: true });
  window.addEventListener('click', () => { try { BGM.onUserGesture(); } catch (e) {} }, { capture: true, passive: true });
  window.addEventListener('keydown', () => { try { BGM.onUserGesture(); } catch (e) {} }, { capture: true });
  window.addEventListener('focus', () => { try { BGM.onVisibleOrFocus(); } catch (e) {} });
  window.addEventListener('pageshow', () => { try { BGM.onVisibleOrFocus(); } catch (e) {} });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { BGM.onVisibleOrFocus(); } catch (e) {} } });
  $('admBgmOn').addEventListener('click', () => { $('admBgmOn').classList.toggle('on'); Sound.ui(); });
  $('admgLoop').addEventListener('click', () => { $('admgLoop').classList.toggle('on'); Sound.ui(); });
  $('admBgmVolume').addEventListener('input', (e) => { setText('admBgmVolumeVal', e.target.value + '%'); });
  $('admBgmPreview').addEventListener('click', () => { Sound.unlock(); const on = BGM.previewToggle(adminBgmDraft()); setText('admBgmPreview', on ? '⏹ 미리듣기 중지' : '🎧 미리듣기'); renderAdminBgmMsg(); });
  $('admBgmApply').addEventListener('click', () => { Sound.unlock(); setText('admBgmPreview', '🎧 미리듣기'); adminBgmApply(); });
  $('admBgmStop').addEventListener('click', () => { setText('admBgmPreview', '🎧 미리듣기'); adminBgmStop(); });
  $('admGlobalToggle').addEventListener('click', () => {
    UI.globalBroadcast = !UI.globalBroadcast; $('admGlobalToggle').classList.toggle('on', UI.globalBroadcast); Sound.ui();
    GLOBAL.refreshAdminStatus();
    showToast(UI.globalBroadcast ? '🌐 전섭 전체에 함께 적용을 켰어요.' : '📴 전섭 적용 OFF — 내 화면/방에만 적용돼요.', UI.globalBroadcast ? 'good' : 'info');
  });

  /* 관리자 탭 */
  document.querySelectorAll('.admin-tab').forEach((tab) => tab.addEventListener('click', () => { Sound.ui(); switchAdminTab(tab.dataset.atab); }));
  $('adminLockBtn').addEventListener('click', () => { UI.adminUnlocked = false; UI.adminPin = ''; UI.hackPin = ''; try { GLOBAL.pins = { light: '', hack: '' }; GLOBAL.verified = false; GLOBAL.refreshAdminStatus(); } catch (e) {} closeModal('adminModal'); showToast('🔒 관리자 패널을 잠갔어요.', 'info'); });

  /* 어드민 어드밴즈 */
  $('admLuckMax').addEventListener('click', () => {
    const on = !ABUSE.luckMax; requestAbuseChange({ luckMax: on }); Sound.adminHit();
    showToast(on ? '⚡ 전설~디바인 확률 폭증 ON! 이제 캐스팅하면 최상급만!' : '확률 폭증 OFF', on ? 'good' : 'info');
  });
  $('admGodLine').addEventListener('click', () => {
    const on = !ABUSE.godLine; requestAbuseChange({ godLine: on }); Sound.adminHit();
    showToast(on ? '🧵 갓라인 ON! 줄이 절대 터지지 않아요!' : '갓라인 OFF', on ? 'good' : 'info');
  });
  $('admSellGroup').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mult]'); if (!b) return;
    const mult = Number(b.dataset.mult); requestAbuseChange({ sellMult: mult }); Sound.adminHit();
    showToast(mult === 1 ? '💰 판매 수익 배율을 기본(×1)으로 되돌렸어요.' : '💰 판매 수익 ×' + mult + ' 적용! 물고기를 팔아 폭발적인 코인을!', mult > 1 ? 'good' : 'info');
  });
  $('admFever').addEventListener('click', adminFeverCycle);
  $('admBossSummon').addEventListener('click', adminSummonFromPanel);
  $('admRaidKraken').addEventListener('click', () => adminStartGlobalRaid('kraken'));
  $('admRaidMegalodon').addEventListener('click', () => adminStartGlobalRaid('megalodon'));
  $('admRaidAbort').addEventListener('click', adminAbortGlobalRaid);
  $('admSpawnChest').addEventListener('click', adminSpawnChestFromPanel);
  $('raidResultClose').addEventListener('click', () => { Sound.ui(); closeRaidResultCard(); });
  $('chestClose').addEventListener('click', () => { Sound.ui(); closeModal('chestModal'); });
  $('admSpawnLegend').addEventListener('click', () => adminSpawnFromPanel('legendary'));
  $('admSpawnMythic').addEventListener('click', () => adminSpawnFromPanel('mythic'));
  $('admSpawnDivine').addEventListener('click', () => adminSpawnFromPanel('divine'));
  $('admSpawnBoss').addEventListener('click', adminSummonFromPanel);
  $('admSpawnGolden').addEventListener('click', () => adminSpawnFromPanel('golden'));
  $('admCoinGift').addEventListener('click', adminCoinGiftFromPanel);
  $('admNoticeSend').addEventListener('click', () => adminSendNoticeFromPanel('urgent'));
  if ($('admGeneralNoticeSend')) $('admGeneralNoticeSend').addEventListener('click', () => adminSendNoticeFromPanel('normal'));
  /* 📢 Enter 키로 공지 바로 전송 (입력창·문구 유지) */
  ['admNoticeText', 'admGeneralNoticeText'].forEach((id) => {
    const el = $(id); if (!el) return;
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); adminSendNoticeFromPanel(id === 'admGeneralNoticeText' ? 'normal' : 'urgent'); }
    });
  });
  /* 라이트 패널에서는 핵 패널로 가는 버튼을 두지 않는다 — 핵 패널은 오직 코인 버튼 6번 연속 클릭 → PIN 입력으로만 열려요 */
  $('admAllClear').addEventListener('click', () => { Sound.adminHit(); adminAllClear(); });
  $('admClearSpawns').addEventListener('click', () => { adminClearSpawnsFromPanel(); });

  /* 자원 탭 */
  document.querySelectorAll('[data-coin-add]').forEach((b) => b.addEventListener('click', () => adminAddCoins(Number(b.dataset.coinAdd))));
  $('admCoinAddCustom').addEventListener('click', () => {
    const inp = $('admCoinCustom'); const v = Math.floor(Number(inp.value));
    if (!isFinite(v) || v <= 0) { showToast('추가할 코인 수를 1 이상 입력해 주세요.', 'warn'); return; }
    adminAddCoins(v); inp.value = '';
  });
  $('admCoinCustom').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('admCoinAddCustom').click(); } });
  $('admInfiniteCoins').addEventListener('click', () => {
    const on = !ABUSE.infiniteCoins; requestAbuseChange({ infiniteCoins: on }); Sound.adminHit();
    showToast(on ? '♾️ 무한 코인 ON! 업그레이드가 무료예요!' : '무한 코인 OFF', on ? 'good' : 'info');
  });
  $('admMaxButtons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-max-up]'); if (!b) return;
    adminMaxUpgrade(b.dataset.maxUp);
  });
  $('admUnlockCodex').addEventListener('click', adminUnlockCodex);
  $('admResetCodex').addEventListener('click', () => { Sound.unlock(); armConfirm($('admResetCodex'), '도감 초기화', '한 번 더 누르면 초기화!', adminResetCodex); });
  $('admResetSave').addEventListener('click', () => { Sound.unlock(); armConfirm($('admResetSave'), '세이브 초기화', '한 번 더 누르면 초기화!', adminResetSave); });
  $('admRarityApply').addEventListener('click', () => { Sound.unlock(); applyAdminRarityTable(); });
  $('admRarityReset').addEventListener('click', () => {
    ADMIN.rarityWeights = Object.assign({}, DEFAULT_RARITY_WEIGHTS); ADMIN.rarityPriceMuls = Object.assign({}, DEFAULT_RARITY_PRICE);
    saveAdmin(); requestRarityChange({ weights: ADMIN.rarityWeights, prices: ADMIN.rarityPriceMuls });
    renderAdminPanel(); updateAllUI(); Sound.ui(); setText('admRarityMsg', '기본 확률·가격 배율로 되돌렸어요.');
  });

  /* 공지/업데이트 탭 */
  $('admVersionApply').addEventListener('click', () => {
    const inp = $('admVersionInput'); const v = String(inp.value || '').trim().slice(0, 40);
    if (!v) { showToast('버전 이름을 입력해 주세요.', 'warn'); return; }
    ADMIN.version = v; saveAdmin(); updateHUD(); Sound.ui(); showToast('🏷️ 버전 이름을 「' + v + '」로 적용했어요.', 'good');
  });
  $('admLogAdd').addEventListener('click', adminAddLog);
  $('admLogList').addEventListener('click', (e) => {
    const b = e.target.closest('.log-del'); if (!b) return;
    ADMIN.logs = (ADMIN.logs || []).filter((l) => l.id !== b.dataset.id); saveAdmin(); Sound.ui(); renderAdminPanel(); showToast('로그를 삭제했어요.', 'info');
  });
  $('admTickerToggle').addEventListener('click', () => { UI.tickerDraftOn = !UI.tickerDraftOn; $('admTickerToggle').classList.toggle('on', UI.tickerDraftOn); Sound.ui(); });
  $('admTickerApply').addEventListener('click', () => {
    const text = String($('admTickerText').value || '').trim().slice(0, 100);
    if (UI.tickerDraftOn && !text) { showToast('전광판에 흐를 문구를 입력해 주세요.', 'warn'); return; }
    requestTickerChange({ enabled: UI.tickerDraftOn, text });
    Sound.ui(); showToast(UI.tickerDraftOn ? '📢 상단 전광판 공지를 켰어요!' : '📢 상단 전광판 공지를 껐어요.', UI.tickerDraftOn ? 'good' : 'info');
  });
  $('admPinApply').addEventListener('click', async () => {
    const oldInp = $('admPinOld'), inp = $('admNewPin');
    const oldV = String((oldInp && oldInp.value) || '').trim();
    const v = String((inp && inp.value) || '').trim();
    if (!/^\d{4,8}$/.test(v)) { setText('admPinMsg', '새 라이트 PIN은 4~8자리 숫자로 입력해 주세요.'); showToast('새 PIN은 4~8자리 숫자여야 해요.', 'warn'); return; }
    if (!/^\d{4,8}$/.test(oldV)) { setText('admPinMsg', '현재 라이트 PIN을 입력해 주세요.'); showToast('현재 라이트 PIN을 입력해 주세요.', 'warn'); return; }
    if (oldV === v) { setText('admPinMsg', '지금 쓰는 PIN과 다른 새 PIN을 입력해 주세요.'); showToast('새 PIN이 현재 PIN과 같아요.', 'warn'); return; }
    setText('admPinMsg', '라이트 PIN 변경 중…');
    const r = await GLOBAL.changePin(oldV, v);
    if (r && r.ok) {
      UI.adminPin = v; inp.value = ''; if (oldInp) oldInp.value = '';
      setText('admPinMsg', '✅ 라이트 PIN이 변경됐어요 — 모든 기기에 바로 적용되고 핵 PIN은 그대로예요.');
      showToast('🔐 라이트 PIN을 변경했어요. 다음부터 새 라이트 PIN을 사용하세요.', 'good'); Sound.ui();
    } else {
      const code = (r && r.error) || '?';
      const msg = code === 'bad_pin' ? '현재 라이트 PIN이 올바르지 않아요.' : code === 'locked' ? '5회 실패로 60초 잠겼어요. 잠시 후 다시 해 주세요.' : code === 'local' ? '📴 오프라인 — 인터넷 연결 후 변경할 수 있어요.' : '변경 실패 (' + code + ')';
      setText('admPinMsg', msg); showToast('🔐 ' + msg, 'warn');
    }
  });

  /* JSON 탭 */
  $('admJsonExport').addEventListener('click', () => {
    const adm = Object.assign({}, ADMIN); delete adm.pin;
    const data = { app: 'deep-sea-fishing', exportedAt: new Date().toISOString(), save: state, admin: adm };
    $('admJsonText').value = JSON.stringify(data, null, 2);
    setText('admJsonMsg', '내보내기 완료! 복사해서 안전한 곳에 보관하세요.');
    showToast('📄 설정 JSON을 만들었어요.', 'good'); Sound.ui();
  });
  $('admJsonCopy').addEventListener('click', async () => {
    const ta = $('admJsonText'); if (!ta.value) { const adm = Object.assign({}, ADMIN); delete adm.pin; ta.value = JSON.stringify({ app: 'deep-sea-fishing', exportedAt: new Date().toISOString(), save: state, admin: adm }, null, 2); }
    const ok = await copyText(ta.value);
    setText('admJsonMsg', ok ? '복사 완료!' : '복사가 안 됐어요. 직접 선택해서 복사해 주세요.');
    showToast(ok ? '📋 설정 JSON을 복사했어요.' : '복사 실패 — 직접 선택해 주세요.', ok ? 'good' : 'warn');
  });
  $('admJsonImport').addEventListener('click', () => { Sound.unlock(); adminImportJSON(); });
}

/* ---------------- 키보드 ---------------- */
function isTypingTarget(t) {
  if (!t) return false;
  const tag = (t.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
}
function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    /* 관리자 숨긴 단축키: Ctrl+Shift+A / Alt+Shift+A */
    if ((e.ctrlKey || e.altKey) && e.shiftKey && (e.code === 'KeyA' || String(e.key).toLowerCase() === 'a')) {
      e.preventDefault(); openPinModal(); return;
    }
    if (e.key === 'Escape') {
      if ($('pinModal').classList.contains('show')) { closePinModal(); return; }
      if (isAnyModalOpen()) { closeTopModal(); return; }
      return;
    }
    if (isTypingTarget(e.target)) return;
    if (e.code === 'Space') {
      if (isAnyModalOpen()) return;
      e.preventDefault();
      if (e.repeat) return;
      actionDown(); return;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && !isTypingTarget(e.target)) { e.preventDefault(); actionUp(); }
  });
}

/* ---------------- 실시간 UI 갱신 (매 프레임) ---------------- */