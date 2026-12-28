'use strict';
/* ============================================================
   전설의 심해 낚시 v3.3 — 🎰 핵 확률 조작 · 📕 전섭 도감 삭제 · 💥 전섭 모든 기록 초기화 · 🔄 내 배·낚싯대만 기본으로
   - 마지막에 로드되어 pickSpeciesForDepth / normalizedCastChances / rollAutoSpawnRarity 를 감싸요
   - 전섭 동기화는 기존 fishing_global_state.rarity JSONB(rarity 이벤트) + kind 'coinGift' payload 플래그를 그대로 사용 (DB 스키마 변경 없음)
   ============================================================ */

/* ---------------- 🎰 확률 조작 설정 ---------------- */
const HACK_CODES = { dexWipe: 'DEX-WIPE-9042', nuke1: 'NUKE-3817', nuke2: 'FINAL-6294' };

function defaultHackRarity() {
  const mult = {};
  CAST_RARITIES.forEach((r) => { mult[r] = 1; });
  return { mult, fishId: '', fishMode: 'off', fishBoost: 10, chest: null };
}
function normalizeHackRarity(h) {
  const out = defaultHackRarity();
  if (!h || typeof h !== 'object') return out;
  if (h.mult && typeof h.mult === 'object') {
    CAST_RARITIES.forEach((r) => {
      if (isFinite(h.mult[r])) out.mult[r] = clamp(Number(h.mult[r]), 0, 1000);
    });
  }
  if (h.fishId && FISH_MAP[h.fishId]) out.fishId = h.fishId;
  out.fishMode = ['off', 'boost', 'only'].includes(h.fishMode) ? h.fishMode : 'off';
  if (isFinite(h.fishBoost)) out.fishBoost = clamp(Number(h.fishBoost), 1, 1000);
  if (h.chest !== null && h.chest !== undefined && h.chest !== '' && isFinite(Number(h.chest))) out.chest = clamp(Number(h.chest), 0, 100);
  return out;
}
function hackRarityConfig() {
  const cur = ADMIN.hackRarity;
  if (!cur || typeof cur !== 'object') {
    ADMIN.hackRarity = defaultHackRarity();
    return ADMIN.hackRarity;
  }
  if (!cur.mult || typeof cur.mult !== 'object') cur.mult = {};
  CAST_RARITIES.forEach((r) => { if (!isFinite(cur.mult[r])) cur.mult[r] = 1; });
  if (!['off', 'boost', 'only'].includes(cur.fishMode)) cur.fishMode = 'off';
  if (!isFinite(cur.fishBoost)) cur.fishBoost = 10;
  if (cur.chest === undefined) cur.chest = null;
  return cur;
}
function hackRaritySnapshot() { return normalizeHackRarity(hackRarityConfig()); }
function applyHackRarityConfig(cfg, persist) {
  ADMIN.hackRarity = normalizeHackRarity(cfg);
  if (persist) saveAdmin();
  if (HACK_PROB.draft) HACK_PROB.draft = clone(ADMIN.hackRarity);
  if (HACK_PROB.inited) syncHackProbUI();
}
function hackMult(h, r) {
  h = h || hackRarityConfig();
  const v = h && h.mult ? h.mult[r] : 1;
  const n = Number(v);
  return isFinite(n) ? clamp(n, 0, 1000) : 1;
}
function hackMultActive(h) {
  h = h || hackRarityConfig();
  for (const r of CAST_RARITIES) { if (hackMult(h, r) !== 1) return true; }
  return false;
}
function hackPreviewChances(cfg) {
  cfg = cfg ? normalizeHackRarity(cfg) : defaultHackRarity();
  const weight = {}; let total = 0;
  for (const r of CAST_RARITIES) {
    const base = Math.max(0, Number(ADMIN.rarityWeights && ADMIN.rarityWeights[r]) || 0);
    const v = base * hackMult(cfg, r);
    weight[r] = v; total += v;
  }
  const pct = {};
  for (const r of CAST_RARITIES) pct[r] = total > 0 ? (weight[r] / total) * 100 : 0;
  return { pct, weight, total };
}
function hackPctText(p) {
  if (!(p > 0)) return '0%';
  if (p < 0.01) return '<0.01%';
  return p.toFixed(2) + '%';
}
function hackChestChance() {
  const h = hackRarityConfig();
  if (h.chest !== null && h.chest !== undefined && isFinite(Number(h.chest))) return clamp(Number(h.chest) / 100, 0, 1);
  return 0.16 * upgChestChanceMul();
}
function rarityCfgSig(cfg) {
  const c = cfg || {};
  return JSON.stringify({
    w: RARITY_ORDER.map((r) => Number(c.weights && c.weights[r]) || 0),
    p: RARITY_ORDER.map((r) => Number(c.prices && c.prices[r]) || 0),
    h: normalizeHackRarity(c.hack)
  });
}
function hackProbSummary(cfg) {
  const c = normalizeHackRarity(cfg);
  const parts = [];
  if (hackMultActive(c)) {
    const pv = hackPreviewChances(c);
    const blocked = CAST_RARITIES.filter((r) => pv.pct[r] <= 0).length;
    const top = CAST_RARITIES.slice().sort((a, b) => pv.pct[b] - pv.pct[a])[0];
    parts.push((blocked ? blocked + '개 등급 차단 · ' : '') + '최고 ' + rarityMeta(top).label + ' ' + hackPctText(pv.pct[top]));
  }
  if (c.fishId && FISH_MAP[c.fishId] && c.fishMode === 'only') parts.push('🎯 ' + FISH_MAP[c.fishId].name + ' 100% 확정');
  else if (c.fishId && FISH_MAP[c.fishId] && c.fishMode === 'boost') parts.push('⚡ ' + FISH_MAP[c.fishId].name + ' ×' + c.fishBoost);
  if (c.chest !== null) parts.push('🎁 보물상자 ' + c.chest + '%');
  return parts.length ? parts.join(' · ') : '기본 확률';
}

/* ---------------- 실제 추첨 로직 연결 ---------------- */
function hackBoostedPick(pool, targetId, bm) {
  let total = 0;
  pool.forEach((f) => { total += (f.id === targetId ? bm : 1); });
  let roll = Math.random() * total;
  for (const f of pool) {
    const w = f.id === targetId ? bm : 1;
    if (roll < w) return f;
    roll -= w;
  }
  return pool[pool.length - 1];
}
pickSpeciesForDepth = function (depth) {
  const h = hackRarityConfig();
  const boostSp = (h.fishMode !== 'off' && h.fishId && FISH_MAP[h.fishId]) ? FISH_MAP[h.fishId] : null;
  /* 🎯 특정 물고기 100% 확정 */
  if (boostSp && h.fishMode === 'only') return boostSp;
  const multOn = hackMultActive(h);
  const forceHigh = (typeof HACK !== 'undefined' && HACK.forceHighUntil && HACK.forceHighUntil > Date.now());
  let candidates, weights = {};
  if (multOn && !forceHigh) {
    /* 🎰 핵 확률 조작: 수심 구역 제한 없이 모든 어종 풀 + 등급 배율 */
    candidates = CAST_FISH.slice();
    for (const r of CAST_RARITIES) weights[r] = Math.max(0, Number(ADMIN.rarityWeights && ADMIN.rarityWeights[r]) || 0) * hackMult(h, r);
  } else if (forceHigh) {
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
  if (!multOn && !forceHigh && !ABUSE.luckMax && typeof buffActive === 'function' && buffActive('luck')) {
    Object.keys(weights).forEach((r) => { if (r !== 'common') weights[r] = (weights[r] || 0) * 2; });
  }
  const rarities = Object.keys(weights).filter((r) => candidates.some((f) => f.rarity === r) && weights[r] > 0);
  if (!rarities.length) return pick(candidates);
  const total = rarities.reduce((a, r) => a + weights[r], 0);
  let roll = Math.random() * total, chosenR = rarities[0];
  for (const r of rarities) { if (roll < weights[r]) { chosenR = r; break; } roll -= weights[r]; }
  const pool = candidates.filter((f) => f.rarity === chosenR);
  /* ⚡ 특정 물고기 부스트: 뽑힌 등급 풀 안에서 그 물고기 가중치 ×N */
  if (boostSp && h.fishMode === 'boost' && boostSp.rarity === chosenR && pool.includes(boostSp)) {
    return hackBoostedPick(pool, boostSp.id, clamp(Number(h.fishBoost) || 10, 1, 1000));
  }
  return pick(pool);
};

normalizedCastChances = function () {
  const h = hackRarityConfig();
  const w = {}; let total = 0;
  for (const r of CAST_RARITIES) {
    const v = Math.max(0, Number(ADMIN.rarityWeights && ADMIN.rarityWeights[r]) || 0) * hackMult(h, r);
    w[r] = v; total += v;
  }
  const out = {};
  for (const r of RARITY_ORDER) out[r] = (r === 'boss' || total <= 0) ? 0 : (w[r] / total) * 100;
  if (total <= 0) { for (const r of CAST_RARITIES) out[r] = RARITY[r].weight; }
  return out;
};

rollAutoSpawnRarity = function () {
  const h = hackRarityConfig();
  if (hackMultActive(h)) {
    const w = {}; let total = 0;
    for (const r of Object.keys(DEFAULT_SPAWN_WEIGHTS)) {
      w[r] = DEFAULT_SPAWN_WEIGHTS[r] * hackMult(h, r); total += w[r];
    }
    if (total > 0) {
      let roll = Math.random() * total;
      for (const r of Object.keys(w)) { if (roll < w[r]) return r; roll -= w[r]; }
      return 'legendary';
    }
  }
  /* 기본 로직 */
  const w = {}; let total = 0;
  for (const r of Object.keys(DEFAULT_SPAWN_WEIGHTS)) {
    const ratio = clamp((Number(ADMIN.rarityWeights[r]) || 0) / DEFAULT_RARITY_WEIGHTS[r], 0, 25);
    w[r] = DEFAULT_SPAWN_WEIGHTS[r] * ratio; total += w[r];
  }
  if (total <= 0) return null;
  if (ADMIN.luckMax) { ['divine', 'cosmic', 'celestial', 'eternal', 'omega'].forEach((r) => { w[r] = (w[r] || 0) * 2.5; }); total = Object.values(w).reduce((a, b) => a + b, 0); }
  let roll = Math.random() * total;
  for (const r of Object.keys(w)) { if (roll < w[r]) return r; roll -= w[r]; }
  return 'legendary';
};

/* ============================================================
   🎰 핵 패널 — 🎰 확률 조작 탭 UI
   ============================================================ */
const HACK_PROB = { inited: false, draft: null, search: '' };

function hackProbDraft() {
  if (!HACK_PROB.draft) HACK_PROB.draft = normalizeHackRarity(hackRarityConfig());
  return HACK_PROB.draft;
}
function hackProbSame(a, b) { return JSON.stringify(normalizeHackRarity(a)) === JSON.stringify(normalizeHackRarity(b)); }

function buildHackProbRows() {
  const wrap = $('probRows'); if (!wrap) return;
  let html = '';
  CAST_RARITIES.forEach((r) => {
    const m = rarityMeta(r);
    html += '<div class="prob-row" data-pr="' + r + '" style="--rc:' + m.color + '">' +
      '<span class="prob-name"><i></i>' + esc(m.label) + '</span>' +
      '<input type="range" class="prob-range" data-prrange="' + r + '" min="0" max="1000" step="1" aria-label="' + esc(m.label) + ' 배율 슬라이더">' +
      '<input type="number" class="prob-num hack-input" data-prnum="' + r + '" min="0" max="1000" step="0.1" aria-label="' + esc(m.label) + ' 배율 숫자">' +
      '<span class="prob-pct" data-prpct="' + r + '">0%</span></div>';
  });
  html += '<div class="prob-row prob-row-off" data-pr="boss"><span class="prob-name"><i></i>보스/시크릿</span><span class="prob-note">레이드 · 출현 전용 (확률 조작 대상 아님)</span><span class="prob-pct">—</span></div>';
  wrap.innerHTML = html;
}
function renderHackProbFishOptions() {
  const sel = $('probFishSelect'); if (!sel) return;
  const d = hackProbDraft();
  const q = String(HACK_PROB.search || '').trim().toLowerCase();
  const list = FISH.filter((f) => !q || String(f.name).toLowerCase().indexOf(q) >= 0 || String(f.id).toLowerCase().indexOf(q) >= 0);
  const cur = d.fishId && FISH_MAP[d.fishId] ? FISH_MAP[d.fishId] : null;
  const opts = [];
  if (cur && list.indexOf(cur) < 0) opts.push(cur);
  list.forEach((f) => { opts.push(f); });
  sel.innerHTML = '<option value="">— 물고기 선택 (' + (q ? list.length + '/' + FISH.length : FISH.length) + '종) —</option>' +
    opts.map((f) => '<option value="' + f.id + '">' + rarityMeta(f.rarity).label + ' · ' + esc(f.name) + (f.castable === false ? ' (출현 전용)' : '') + '</option>').join('');
  sel.value = d.fishId || '';
}
function syncHackProbUI() {
  if (!HACK_PROB.inited || !$('htab-prob')) return;
  const d = hackProbDraft();
  const pv = hackPreviewChances(d);
  CAST_RARITIES.forEach((r) => {
    const m = hackMult(d, r);
    const rg = document.querySelector('[data-prrange="' + r + '"]');
    const nm = document.querySelector('[data-prnum="' + r + '"]');
    if (rg && document.activeElement !== rg) rg.value = String(clamp(Math.round(m), 0, 1000));
    if (nm && document.activeElement !== nm) nm.value = String(Math.round(m * 100) / 100);
    const pe = document.querySelector('[data-prpct="' + r + '"]');
    if (pe) {
      const p = pv.pct[r];
      pe.textContent = (pv.total > 0 && p <= 0) ? '0% 차단' : hackPctText(p);
      pe.classList.toggle('zero', pv.total > 0 && p <= 0);
      pe.classList.toggle('hot', p >= 10);
    }
  });
  const sumEl = $('probSumState');
  if (sumEl) sumEl.textContent = pv.total > 0
    ? ('최종 합계 100.00% · ' + CAST_RARITIES.filter((r) => pv.pct[r] > 0).length + '개 등급 등장')
    : '⚠️ 모든 등급 0% — 하나 이상 0보다 크게 해 주세요!';
  /* 보물상자 */
  const cr = $('probChestRange'), cn = $('probChestNum'), cs = $('probChestState');
  const chestDef = d.chest === null || d.chest === undefined;
  if (cr && document.activeElement !== cr) cr.value = String(chestDef ? 16 : d.chest);
  if (cn && document.activeElement !== cn) cn.value = String(chestDef ? 16 : d.chest);
  if (cs) cs.textContent = chestDef ? '기본 16% × 업그레이드' : '🎁 조작 ' + d.chest + '%';
  /* 특정 물고기 */
  const sel = $('probFishSelect');
  if (sel && document.activeElement !== sel) sel.value = d.fishId || '';
  const onlyBtn = $('probFishOnly'), boostBtn = $('probFishBoost');
  if (onlyBtn) onlyBtn.classList.toggle('on', d.fishMode === 'only');
  if (boostBtn) boostBtn.classList.toggle('on', d.fishMode === 'boost');
  const bn = $('probFishBoostNum');
  if (bn && document.activeElement !== bn) bn.value = String(d.fishBoost);
  if (boostBtn) boostBtn.textContent = '⚡ 부스트 ×' + d.fishBoost;
  const fm = $('probFishMsg');
  if (fm) {
    const sp = d.fishId && FISH_MAP[d.fishId] ? FISH_MAP[d.fishId] : null;
    if (!sp) fm.textContent = '물고기를 검색해서 선택하세요. (85종 · 보스/출현 전용 어종도 100% 확정 가능)';
    else if (d.fishMode === 'only') fm.textContent = '🎯 [' + rarityMeta(sp.rarity).label + '] ' + sp.name + ' 100% 확정 켜짐 — 지금부터 모든 캐스팅에서 이 물고기가 나와요!';
    else if (d.fishMode === 'boost') fm.textContent = '⚡ [' + rarityMeta(sp.rarity).label + '] ' + sp.name + ' 부스트 ×' + d.fishBoost + ' 켜짐 — 같은 등급이 뽑히면 이 물고기가 나올 확률이 ' + d.fishBoost + '배!';
    else fm.textContent = '선택: [' + rarityMeta(sp.rarity).label + '] ' + sp.name + ' · 확정/부스트 꺼짐';
  }
  /* 적용 상태 */
  const applied = normalizeHackRarity(ADMIN.hackRarity);
  const dirty = !hackProbSame(d, applied);
  const ac = $('probApplyChip');
  if (ac) { ac.textContent = dirty ? '⚠️ 미적용 변경 있음 — ⚡ 적용을 누르세요' : '✅ 지금 확률과 같음'; ac.classList.toggle('warn', dirty); }
  const act = $('probActiveChip');
  if (act) act.textContent = '현재 적용 중: ' + hackProbSummary(applied);
}

function setHackProbMult(r, raw, fromNum) {
  const d = hackProbDraft();
  const n = Number(raw);
  if (!isFinite(n)) return;
  d.mult[r] = clamp(Math.round(n * 100) / 100, 0, 1000);
  if (fromNum) {
    const rg = document.querySelector('[data-prrange="' + r + '"]');
    if (rg) rg.value = String(clamp(Math.round(d.mult[r]), 0, 1000));
  } else {
    const nm = document.querySelector('[data-prnum="' + r + '"]');
    if (nm) nm.value = String(Math.round(d.mult[r] * 100) / 100);
  }
  syncHackProbUI();
}
function applyHackProbPreset(name) {
  const d = defaultHackRarity();
  if (name === 'epicplus') { d.mult.common = 0; d.mult.rare = 0; }
  else if (name === 'legendplus') { ['common', 'rare', 'epic'].forEach((r) => { d.mult[r] = 0; }); ['legendary', 'mythic', 'divine', 'cosmic', 'celestial', 'eternal', 'omega'].forEach((r) => { d.mult[r] = 1; }); }
  else if (name === 'divineplus') { ['legendary', 'mythic'].forEach((r) => { d.mult[r] = 1; }); DIVINE_PLUS.forEach((r) => { d.mult[r] = 1000; }); }
  else if (name === 'omegaonly') { CAST_RARITIES.forEach((r) => { d.mult[r] = r === 'omega' ? 1 : 0; }); }
  else if (name === 'chestonly') { d.chest = 100; }
  HACK_PROB.draft = d;
  syncHackProbUI();
  const msgs = {
    default: '🔄 기본값으로 초기화했어요 — ⚡ 전섭 확률 적용을 누르면 기본 확률로 돌아가요.',
    epicplus: '💜 희귀+ 전용: 일반·레어 0% → 에픽 이상만 등장! ⚡ 적용을 누르세요.',
    legendplus: '🌟 전설+ 100%: 전설·신화·디바인·코스믹·셀레스티얼·이터널·오메가 중에서만 등장! ⚡ 적용을 누르세요.',
    divineplus: '🌈 디바인+ 폭증: 디바인 이상 배율 ×1000! 아래 미리보기를 확인하고 ⚡ 적용을 누르세요.',
    omegaonly: '👑 오메가만 100%: 모든 등급 0%, 오메가만 등장! ⚡ 적용을 누르세요.',
    chestonly: '🎁 보물상자 100%: 출현어 자동 소환이 항상 황금 보물상자로 바뀌어요! ⚡ 적용을 누르세요.'
  };
  setText('probPresetMsg', msgs[name] || msgs.default);
  try { Sound.ui(); } catch (e) {}
}
function applyHackProbability(isRestore) {
  const d = normalizeHackRarity(HACK_PROB.draft);
  const pv = hackPreviewChances(d);
  if (pv.total <= 0 && !(d.fishMode === 'only' && d.fishId && FISH_MAP[d.fishId])) {
    showToast('⚠️ 모든 등급이 0%예요 — 하나 이상 0보다 크게 설정해 주세요.', 'warn');
    setText('probStatus', '⚠️ 모든 등급이 0%라 적용되지 않았어요. 하나 이상의 등급 배율을 0보다 크게 해 주세요.');
    return false;
  }
  HACK_PROB.draft = clone(d);
  ADMIN.hackRarity = clone(d);
  /* 🎯 디바인+ 1분 확률 강제가 켜져 있으면 해제 (핵 확률과 충돌 방지) */
  if (typeof HACK !== 'undefined' && HACK.forceHighUntil) { HACK.forceHighUntil = 0; }
  requestRarityChange({ weights: Object.assign({}, ADMIN.rarityWeights), prices: Object.assign({}, ADMIN.rarityPriceMuls), hack: clone(d) });
  saveAdmin();
  const cloud = !!(typeof GLOBAL !== 'undefined' && GLOBAL && GLOBAL.mode === 'cloud' && UI.globalBroadcast !== false);
  const msg = (isRestore ? '🔄 기본 확률로 복구 완료!' : '⚡ 확률 조작 적용 완료!') + ' — ' + hackProbSummary(ADMIN.hackRarity) + (cloud ? ' · 🌐 전섭으로 접속자 전체에 전송!' : ' · 📴 로컬 모드(내 화면/같은 기기에만 적용)');
  setText('probStatus', msg + ' · 핵 확률 배율이 켜져 있으면 ⚡ 확률 폭증 100%(luckMax)·행운 버프보다 우선 적용돼요.');
  showToast(isRestore ? '🔄 기본 확률로 복구했어요!' : '🎰 확률 조작 적용 완료! ' + hackProbSummary(ADMIN.hackRarity), 'good');
  try { Sound.adminHit(); } catch (e) {}
  syncHackProbUI();
  if ($('adminModal') && $('adminModal').classList.contains('show') && typeof renderAdminPanel === 'function') renderAdminPanel();
  return true;
}
function restoreHackProbability() {
  HACK_PROB.draft = defaultHackRarity();
  return applyHackProbability(true);
}
function renderHackProbPanel() {
  if (!HACK_PROB.inited) injectHackProbUI();
  if (!HACK_PROB.inited) return;
  if (!HACK_PROB.draft) HACK_PROB.draft = normalizeHackRarity(hackRarityConfig());
  renderHackProbFishOptions();
  syncHackProbUI();
}
function bindHackProbEvents(sec) {
  sec.addEventListener('click', (e) => {
    const p = e.target.closest('[data-probpreset]');
    if (p) { applyHackProbPreset(p.dataset.probpreset); return; }
    const id = e.target.id;
    if (id === 'probFishOnly') {
      const d = hackProbDraft();
      if (!d.fishId || !FISH_MAP[d.fishId]) { showToast('먼저 물고기를 검색해서 선택해 주세요.', 'warn'); return; }
      d.fishMode = d.fishMode === 'only' ? 'off' : 'only';
      try { Sound.ui(); } catch (e2) {}
      syncHackProbUI();
    } else if (id === 'probFishBoost') {
      const d = hackProbDraft();
      if (!d.fishId || !FISH_MAP[d.fishId]) { showToast('먼저 물고기를 검색해서 선택해 주세요.', 'warn'); return; }
      d.fishMode = d.fishMode === 'boost' ? 'off' : 'boost';
      try { Sound.ui(); } catch (e2) {}
      syncHackProbUI();
    } else if (id === 'probFishOff') {
      hackProbDraft().fishMode = 'off';
      try { Sound.ui(); } catch (e2) {}
      syncHackProbUI();
    } else if (id === 'probChestDefault') {
      hackProbDraft().chest = null;
      try { Sound.ui(); } catch (e2) {}
      syncHackProbUI();
    } else if (id === 'probApply') {
      applyHackProbability(false);
    } else if (id === 'probRestore') {
      restoreHackProbability();
    }
  });
  sec.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.prrange) { setHackProbMult(t.dataset.prrange, t.value, false); return; }
    if (t.dataset && t.dataset.prnum) { if (t.value === '') return; setHackProbMult(t.dataset.prnum, t.value, true); return; }
    if (t.id === 'probFishSearch') { HACK_PROB.search = t.value || ''; renderHackProbFishOptions(); syncHackProbUI(); return; }
    if (t.id === 'probFishBoostNum') { if (t.value === '') return; const v = Number(t.value); if (isFinite(v)) { hackProbDraft().fishBoost = clamp(Math.round(v), 1, 1000); syncHackProbUI(); } return; }
    if (t.id === 'probChestRange') { const v = clamp(Number(t.value), 0, 100); hackProbDraft().chest = Math.round(v); const n = $('probChestNum'); if (n) n.value = String(Math.round(v)); syncHackProbUI(); return; }
    if (t.id === 'probChestNum') { if (t.value === '') return; const v = Number(t.value); if (!isFinite(v)) return; hackProbDraft().chest = clamp(Math.round(v), 0, 100); const rg = $('probChestRange'); if (rg) rg.value = String(hackProbDraft().chest); syncHackProbUI(); return; }
  });
  sec.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'probFishSelect') {
      const d = hackProbDraft();
      d.fishId = t.value && FISH_MAP[t.value] ? t.value : '';
      d.fishMode = 'off';
      try { Sound.ui(); } catch (e2) {}
      syncHackProbUI();
    }
  });
}
function injectHackProbUI() {
  if ($('htab-prob')) { HACK_PROB.inited = true; return; }
  const tabs = document.querySelector('#hackModal .hack-tabs');
  const sheet = document.querySelector('#hackModal .hack-sheet');
  if (!tabs || !sheet) return;
  const btn = document.createElement('button');
  btn.className = 'hack-tab'; btn.type = 'button'; btn.dataset.htab = 'prob'; btn.textContent = '🎰 확률 조작';
  btn.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('prob'); });
  tabs.appendChild(btn);
  const sec = document.createElement('section');
  sec.className = 'hack-pane'; sec.id = 'htab-prob';
  sec.innerHTML = '<div class="hack-title">🎰 확률 조작 <small>등급 배율을 바꾸면 실제 낚시 추첨에 바로 반영 · 프리셋 → ⚡ 전섭 확률 적용!</small></div>'
    + '<div class="hack-card">'
    + '<div class="hack-row prob-presets">'
    + '<button class="hack-btn" type="button" data-probpreset="default">🔄 기본값 초기화</button>'
    + '<button class="hack-btn" type="button" data-probpreset="epicplus">💜 희귀+ 전용 (에픽 이상)</button>'
    + '<button class="hack-btn gold" type="button" data-probpreset="legendplus">🌟 전설+ 100%</button>'
    + '<button class="hack-btn pink" type="button" data-probpreset="divineplus">🌈 디바인+ 폭증</button>'
    + '<button class="hack-btn gold" type="button" data-probpreset="omegaonly">👑 오메가만 100%</button>'
    + '<button class="hack-btn gold" type="button" data-probpreset="chestonly">🎁 보물상자 100%</button>'
    + '</div><p class="hack-note" id="probPresetMsg">프리셋을 누르면 아래 최종 확률 미리보기에 즉시 반영돼요. 마음에 들면 <b>⚡ 전섭 확률 적용</b>을 누르세요.</p></div>'
    + '<div class="hack-title">🎚️ 등급별 가중치 배율 <small>×0 = 완전 차단 · ×1 = 기본값 · 최대 ×1000</small></div>'
    + '<div class="hack-card"><div class="prob-rows" id="probRows"></div>'
    + '<div class="prob-sum"><span id="probSumState">최종 합계 100.00%</span><span class="hack-chip" id="probActiveChip">현재 적용 중: 기본 확률</span></div></div>'
    + '<div class="hack-title">🐟 특정 물고기 100% 확정 · 부스트 <small>85종 중 하나를 골라 그 물고기만 나오게 하거나 같은 등급 안에서 확률을 높여요</small></div>'
    + '<div class="hack-card">'
    + '<div class="hack-row"><input id="probFishSearch" class="hack-input prob-fish-search" type="search" placeholder="🔍 물고기 이름 검색" aria-label="물고기 검색">'
    + '<select id="probFishSelect" class="hack-input prob-fish-select" aria-label="특정 물고기 선택"></select></div>'
    + '<div class="hack-row">'
    + '<button class="hack-btn" id="probFishOnly" type="button">🎯 이 물고기 100% 확정</button>'
    + '<button class="hack-btn pink" id="probFishBoost" type="button">⚡ 부스트 ×10</button>'
    + '<input id="probFishBoostNum" class="hack-input prob-boost-num" type="number" min="1" max="1000" step="1" value="10" aria-label="부스트 배율"><span class="hack-note">배</span>'
    + '<button class="hack-btn danger" id="probFishOff" type="button">⚪ 확정/부스트 끄기</button>'
    + '</div><p class="hack-note" id="probFishMsg">물고기를 검색해서 선택하세요.</p></div>'
    + '<div class="hack-title">🎁 보물상자 출현 확률 <small>출현어 자동 소환 시 황금 보물상자가 떠오를 확률 (기본 16% × 보물 탐지 업그레이드)</small></div>'
    + '<div class="hack-card"><div class="hack-row">'
    + '<input id="probChestRange" class="prob-range prob-chest-range" type="range" min="0" max="100" step="1" value="16" aria-label="보물상자 확률">'
    + '<input id="probChestNum" class="hack-input prob-chest-num" type="number" min="0" max="100" step="1" value="16" aria-label="보물상자 확률 숫자"><span class="hack-note">%</span>'
    + '<button class="hack-btn" id="probChestDefault" type="button">기본(16%)</button>'
    + '<span class="hack-chip" id="probChestState">기본 16% × 업그레이드</span>'
    + '</div></div>'
    + '<div class="hack-card prob-apply-card"><div class="hack-row">'
    + '<button class="hack-btn primary big" id="probApply" type="button">⚡ 전섭 확률 적용</button>'
    + '<button class="hack-btn danger big" id="probRestore" type="button">🔄 기본 확률로 복구</button>'
    + '<span class="hack-chip" id="probApplyChip">✅ 지금 확률과 같음</span>'
    + '</div><p class="hack-status" id="probStatus">등급 배율·특정 물고기·보물상자를 바꾸고 ⚡ 전섭 확률 적용을 누르면 접속한 모든 어부에게 즉시 적용돼요. (🔴 핵 확률 배율이 켜져 있으면 ⚡ 확률 폭증 100%·행운 버프보다 우선, 🎯 디바인+ 1분 버튼이 켜져 있으면 그게 우선!)</p></div>';
  sheet.appendChild(sec);
  bindHackProbEvents(sec);
  HACK_PROB.inited = true;
  buildHackProbRows();
  HACK_PROB.draft = normalizeHackRarity(hackRarityConfig());
  renderHackProbFishOptions();
  syncHackProbUI();
}

/* ============================================================
   📕 전섭 도감 삭제 · 💥 전섭 모든 기록 초기화 (4단계 관문)
   - 전섭 이벤트: 기존 CHECK 허용 kind 'coinGift' + payload 플래그(dexWipe / wipeAll)
   - 중복 방지: eventId 를 GLOBAL.gifts + dsf_wipe_guard_v1 에 저장 → 새로고침/백필에도 1회만 적용
   ============================================================ */
const WIPE_GUARD_KEY = 'dsf_wipe_guard_v1';
const WIPE_STATE = { gate: 0, finalArmed: false, lastDexId: '', lastFullId: '' };
function wipeGuardLoad() { try { const o = JSON.parse(localStorage.getItem(WIPE_GUARD_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } }
function wipeGuardSave(g) { try { localStorage.setItem(WIPE_GUARD_KEY, JSON.stringify(g)); } catch (e) {} }
function wipeNewEid(kind) { return kind + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6); }
function wipeMarkSelf(kind, eid) {
  try { if (typeof GLOBAL !== 'undefined' && GLOBAL && GLOBAL.gifts) { GLOBAL.gifts.add(eid); GLOBAL.saveGifts(); } } catch (e) {}
  const g = wipeGuardLoad(); g[kind + 'Id'] = eid; g[kind + 'At'] = Date.now(); wipeGuardSave(g);
  if (kind === 'dex') WIPE_STATE.lastDexId = eid; else WIPE_STATE.lastFullId = eid;
}

function executeDexWipe(from) {
  const had = Object.keys(state.codex || {}).length;
  state.codex = {};
  saveGame();
  try { Sound.deny(); } catch (e) {}
  addFloatText(VIEW.W / 2, VIEW.H * 0.36, '📕 도감 전체 삭제!', '#ffb0b0', 26);
  showToast('📕 관리자(' + (from || '전섭 어드민') + ')가 도감을 전부 삭제했어요!' + (had ? ' (' + had + '종 사라짐)' : ''), 'warn');
  if (typeof updateAllUI === 'function') updateAllUI();
  if ($('codexModal') && $('codexModal').classList.contains('show') && typeof renderCodex === 'function') { try { renderCodex(); } catch (e) {} }
  if ($('adminModal') && $('adminModal').classList.contains('show') && typeof renderAdminPanel === 'function') { try { renderAdminPanel(); } catch (e) {} }
}
function executeFullWipe(from) {
  const prevName = state.name, prevMuted = state.muted;
  try { if (typeof hardResetGameplay === 'function') hardResetGameplay(); } catch (e) {}
  state = defaultSave();
  state.name = prevName || randomFisherName();
  state.muted = prevMuted;
  saveGame();
  try { AI_STATE.enabled = false; } catch (e) {}
  try { nextSpawnAt = 0; if (typeof scheduleNextAutoSpawn === 'function') scheduleNextAutoSpawn(15000); } catch (e) {}
  try { if (typeof closeCatchModal === 'function') closeCatchModal(); } catch (e) {}
  try { Sound.setMuted(!!state.muted); Sound.deny(); } catch (e) {}
  addFloatText(VIEW.W / 2, VIEW.H * 0.36, '💥 모든 기록 초기화!', '#ffb0b0', 28);
  showToast('💥 관리자(' + (from || '전섭 어드민') + ')가 모든 기록을 초기화했어요! 처음부터 다시 출항!', 'warn');
  if (typeof updateSoundUI === 'function') updateSoundUI();
  if (typeof updateHUD === 'function') updateHUD();
  if (typeof updateAllUI === 'function') updateAllUI();
  if ($('shopModal') && $('shopModal').classList.contains('show') && typeof renderShop === 'function') renderShop();
  if ($('codexModal') && $('codexModal').classList.contains('show') && typeof renderCodex === 'function') renderCodex();
  if ($('adminModal') && $('adminModal').classList.contains('show') && typeof renderAdminPanel === 'function') renderAdminPanel();
}

/* 수신(다른 기기/탭/백필) — kind 'coinGift' + p.dexWipe / p.wipeAll */
function wipeDeliverySeen(kind, key, eid, opts, g) {
  /* fromTab: 같은 브라우저의 다른 탭 → 저장소를 공유하므로 그 탭의 메모리 상태에도 즉시 반영 (중복 실행 아님) */
  const fromTab = !!opts.fromTab;
  if (!fromTab) {
    if (g && g.gifts) { if (g.gifts.has(eid)) return true; g.gifts.add(eid); try { g.saveGifts(); } catch (e) {} }
    const guard = wipeGuardLoad();
    if (guard[key] === eid) return true;
    const created = opts.createdAt ? new Date(opts.createdAt).getTime() : 0;
    if (opts.backfill && created && Date.now() - created > 60000) return true;
  } else if (g && g.gifts) {
    g.gifts.add(eid); try { g.saveGifts(); } catch (e) {}
  }
  const guard = wipeGuardLoad();
  guard[key] = eid; guard[key + 'At'] = Date.now(); wipeGuardSave(guard);
  return false;
}
function applyGlobalDexWipe(p, opts, g) {
  p = p || {}; opts = opts || {}; g = g || (typeof GLOBAL !== 'undefined' ? GLOBAL : null);
  const eid = String(p.eventId || ('dexwipe_' + (p.at || opts.createdAt || 0)));
  if (wipeDeliverySeen('dex', 'dexId', eid, opts, g)) return false;
  WIPE_STATE.lastDexId = eid;
  executeDexWipe(p.from || '전섭 어드민');
  return true;
}
function applyGlobalWipeAll(p, opts, g) {
  p = p || {}; opts = opts || {}; g = g || (typeof GLOBAL !== 'undefined' ? GLOBAL : null);
  const eid = String(p.eventId || ('wipeall_' + (p.at || opts.createdAt || 0)));
  if (wipeDeliverySeen('full', 'fullId', eid, opts, g)) return false;
  WIPE_STATE.lastFullId = eid;
  executeFullWipe(p.from || '전섭 어드민');
  return true;
}

function publishWipeEvent(extra) {
  try {
    if (typeof GLOBAL === 'undefined' || !GLOBAL || typeof GLOBAL.publish !== 'function') return Promise.resolve({ ok: false, error: 'no_global' });
    const r = GLOBAL.publish('coinGift', extra);
    return (r && typeof r.then === 'function') ? r : Promise.resolve(r);
  } catch (e) { return Promise.resolve({ ok: false, error: 'exception' }); }
}
function wipeSendStatus(eid, res, targetId) {
  const done = () => {
    const ok = res && res.ok;
    const cloud = !!(typeof GLOBAL !== 'undefined' && GLOBAL && GLOBAL.mode === 'cloud' && UI.globalBroadcast !== false);
    const txt = ok ? ('🌐 전섭 전송 완료! (' + adminActionClock() + ' · ' + eid + ')') : (cloud ? '⚠️ 전섭 전송 실패 — 로컬(내 화면/같은 브라우저)에만 적용됨' : '📴 로컬 모드 — 내 화면/같은 브라우저 탭에만 적용됨');
    setText(targetId, txt);
  };
  if (res && typeof res.then === 'function') res.then(done); else done();
}
function requestDexWipe(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (code !== HACK_CODES.dexWipe) return { ok: false, error: 'bad_code' };
  const eid = wipeNewEid('dexwipe');
  wipeMarkSelf('dex', eid);
  executeDexWipe(state.name || '어드민');
  const res = publishWipeEvent({ dexWipe: true, eventId: eid, at: Date.now() });
  wipeSendStatus(eid, res, 'wipeDexMsg');
  return { ok: true, eventId: eid };
}
function requestFullWipe() {
  const eid = wipeNewEid('wipeall');
  wipeMarkSelf('full', eid);
  executeFullWipe(state.name || '어드민');
  const res = publishWipeEvent({ wipeAll: true, eventId: eid, at: Date.now() });
  wipeSendStatus(eid, res, 'wipeAllLog');
  return { ok: true, eventId: eid };
}

function wipeGateChip() {
  const g = WIPE_STATE.gate;
  const labels = { 0: '대기 · 관문 0/4', 1: '관문 1/4 · 1차 경고', 2: '관문 2/4 · 2차 경고 → 1차 코드', 3: '관문 3/4 통과 · 관문 4/4 최종 확인', 4: '✅ 관문 4/4 통과 · 초기화 완료' };
  setText('wipeAllStep', labels[g] || labels[0]);
  const st = $('wipeAllStep');
  if (st) { st.className = 'hack-chip' + (g >= 4 ? ' ok' : (g > 0 ? ' warn' : '')); }
}
function wipeResetGate(logText) {
  WIPE_STATE.gate = 0; WIPE_STATE.finalArmed = false;
  renderWipeAllStage(); wipeGateChip();
  if (logText) setText('wipeAllLog', logText);
}
function renderWipeAllStage() {
  const st = $('wipeAllStage'); if (!st) return;
  const g = WIPE_STATE.gate;
  if (g === 0) { st.hidden = true; st.innerHTML = ''; return; }
  st.hidden = false;
  if (g === 1) {
    st.innerHTML = '<div class="wipe-warn"><b>⚠️ 1차 경고 — 관문 1/4</b><p>정말 접속자 <b>전원</b>의 모든 기록(코인·도감·보관함·배·낚싯대·업그레이드·통계)을 초기화할까요?</p>'
      + '<p class="hack-note">되돌릴 수 없어요! 계속하려면 아래 <b>한 번 더 확인</b> 버튼을 누르세요.</p>'
      + '<div class="hack-row"><button class="hack-btn danger" type="button" data-wipeact="next">⚠️ 한 번 더 확인</button><button class="hack-btn" type="button" data-wipeact="cancel">취소</button></div></div>';
  } else if (g === 2) {
    st.innerHTML = '<div class="wipe-warn"><b>🚨 2차 경고 — 관문 2/4</b><p>전섭 <b>모든 어부의 기록이 영구히 사라집니다.</b> 그래도 계속하시겠어요?</p>'
      + '<p class="hack-note">관문 3/4 — 계속하려면 <b>1차 코드</b>를 입력하세요. (틀리면 단계가 처음부터 초기화돼요!)</p>'
      + '<div class="hack-row"><input id="wipeAllCode1" class="hack-input wipe-code" type="text" maxlength="24" placeholder="1차 코드 입력" autocomplete="off" spellcheck="false">'
      + '<button class="hack-btn danger" type="button" data-wipeact="code1">코드 확인</button><button class="hack-btn" type="button" data-wipeact="cancel">취소</button></div></div>';
  } else if (g === 3) {
    st.innerHTML = '<div class="wipe-warn"><b>☠️ 최종 확인 — 관문 4/4</b><p><b>최종 확인</b> 버튼을 누르고, <b>2차 코드</b>를 입력한 뒤 <b>💥 초기화 실행</b>을 누르세요.</p>'
      + '<div class="hack-row"><button class="hack-btn danger' + (WIPE_STATE.finalArmed ? ' on' : '') + '" type="button" data-wipeact="final">' + (WIPE_STATE.finalArmed ? '✅ 최종 확인됨' : '☠️ 최종 확인') + '</button>'
      + '<input id="wipeAllCode2" class="hack-input wipe-code" type="text" maxlength="24" placeholder="2차 코드 입력" autocomplete="off" spellcheck="false">'
      + '<button class="hack-btn danger" type="button" data-wipeact="exec">💥 초기화 실행</button>'
      + '<button class="hack-btn" type="button" data-wipeact="cancel">취소</button></div></div>';
  } else if (g === 4) {
    st.innerHTML = '<div class="wipe-warn done"><b>✅ 관문 4/4 통과 — 실행 완료!</b><p>전섭 모든 기록 초기화 이벤트를 발송했어요. 접속한 모든 어부의 기록이 초기화됐어요.</p>'
      + '<div class="hack-row"><button class="hack-btn" type="button" data-wipeact="restart">닫기 · 처음으로</button></div></div>';
  }
}
function wipeCode1Passed() {
  WIPE_STATE.gate = 3; WIPE_STATE.finalArmed = false;
  renderWipeAllStage(); wipeGateChip();
  setText('wipeAllLog', '✅ 관문 3/4 통과! 이제 관문 4/4 — 최종 확인 버튼 + 2차 코드 인증을 통과하세요.');
  try { Sound.ui(); } catch (e) {}
}
function wipeAct(act) {
  if (act === 'next') {
    WIPE_STATE.gate = 2; renderWipeAllStage(); wipeGateChip();
    return;
  }
  if (act === 'cancel') { wipeResetGate('✖ 취소했어요 — 관문 단계가 처음(0/4)으로 초기화됐어요.'); try { Sound.ui(); } catch (e) {} return; }
  if (act === 'restart') { wipeResetGate(''); return; }
  if (act === 'code1') {
    const inp = $('wipeAllCode1');
    const code = String(inp ? inp.value : '').trim().toUpperCase();
    if (code === HACK_CODES.nuke1) { wipeCode1Passed(); return; }
    try { Sound.deny(); } catch (e) {}
    wipeResetGate('❌ 1차 코드가 일치하지 않아요 — 실행되지 않았고 관문이 처음(0/4)으로 초기화됐어요.');
    wipeGateChip();
    return;
  }
  if (act === 'final') {
    WIPE_STATE.finalArmed = !WIPE_STATE.finalArmed;
    renderWipeAllStage(); wipeGateChip();
    return;
  }
  if (act === 'exec') {
    if (!WIPE_STATE.finalArmed) { setText('wipeAllLog', '⚠️ 먼저 「☠️ 최종 확인」 버튼을 눌러 주세요. (아직 실행되지 않았어요)'); return; }
    const inp = $('wipeAllCode2');
    const code = String(inp ? inp.value : '').trim().toUpperCase();
    if (code !== HACK_CODES.nuke2) {
      try { Sound.deny(); } catch (e) {}
      wipeResetGate('❌ 2차 코드가 일치하지 않아요 — 실행되지 않았고 관문이 처음(0/4)으로 초기화됐어요.');
      return;
    }
    WIPE_STATE.gate = 4; WIPE_STATE.finalArmed = false;
    renderWipeAllStage(); wipeGateChip();
    setText('wipeAllLog', '💥 관문 4/4 통과 — 전섭 모든 기록 초기화 실행!');
    requestFullWipe();
  }
}
function bindHackWipeEvents() {
  const pane = $('htab-global'); if (!pane) return;
  pane.addEventListener('click', (e) => {
    if (e.target.id === 'wipeDexOpen') {
      const box = $('wipeDexBox'); if (!box) return;
      box.hidden = !box.hidden;
      setText('wipeDexMsg', '');
      if (!box.hidden) { const inp = $('wipeDexCode'); if (inp) { inp.value = ''; try { inp.focus(); } catch (e2) {} } }
      try { Sound.ui(); } catch (e2) {}
      return;
    }
    if (e.target.id === 'wipeDexCancel') {
      const box = $('wipeDexBox'); if (box) box.hidden = true;
      const inp = $('wipeDexCode'); if (inp) inp.value = '';
      setText('wipeDexMsg', '취소했어요.');
      return;
    }
    if (e.target.id === 'wipeDexConfirm') { wipeDexConfirm(); return; }
    if (e.target.id === 'wipeAllStart') {
      WIPE_STATE.gate = 1; WIPE_STATE.finalArmed = false;
      renderWipeAllStage(); wipeGateChip();
      setText('wipeAllLog', '⚠️ 관문 1/4 — 1차 경고를 확인하세요.');
      try { Sound.ui(); } catch (e2) {}
      return;
    }
    const wb = e.target.closest('[data-wipeact]');
    if (wb) { wipeAct(wb.dataset.wipeact); }
  });
  pane.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    if (e.target && e.target.id === 'wipeDexCode') { e.preventDefault(); wipeDexConfirm(); }
    else if (e.target && e.target.id === 'wipeAllCode1') { e.preventDefault(); wipeAct('code1'); }
    else if (e.target && e.target.id === 'wipeAllCode2') { e.preventDefault(); wipeAct('exec'); }
  });
}
function wipeDexConfirm() {
  const inp = $('wipeDexCode');
  const code = String(inp ? inp.value : '').trim().toUpperCase();
  const r = requestDexWipe(code);
  if (!r.ok) {
    try { Sound.deny(); } catch (e) {}
    setText('wipeDexMsg', '❌ 도감 삭제 코드가 일치하지 않아요 — 아무 일도 일어나지 않았어요.');
    return;
  }
  setText('wipeDexState', '✅ 실행됨 ' + adminActionClock());
  setText('wipeDexMsg', '📕 전섭 도감 삭제 이벤트 발송! (' + adminActionClock() + ')');
  const box = $('wipeDexBox'); if (box) box.hidden = true;
  if (inp) inp.value = '';
  try { Sound.adminHit(); } catch (e) {}
}
function injectHackWipeUI() {
  const pane = $('htab-global'); if (!pane || $('wipeDexCard')) return;
  pane.insertAdjacentHTML('beforeend',
    '<div class="hack-title">📕 전섭 도감 삭제 <small>코드를 입력해야 실행 · 접속한 모든 어부의 도감이 사라져요</small></div>'
    + '<div class="hack-card" id="wipeDexCard">'
    + '<div class="hack-row"><button class="hack-btn danger big" id="wipeDexOpen" type="button">📕 전섭 도감 삭제</button><span class="hack-chip" id="wipeDexState">대기</span></div>'
    + '<div class="wipe-box" id="wipeDexBox" hidden>'
    + '<p class="hack-note">⚠️ 이 작업은 접속자 전원의 도감을 영구히 지워요. 계속하려면 <b>도감 삭제 코드</b>를 입력하세요.</p>'
    + '<div class="hack-row"><input id="wipeDexCode" class="hack-input wipe-code" type="text" maxlength="24" placeholder="도감 삭제 코드 입력" autocomplete="off" spellcheck="false">'
    + '<button class="hack-btn danger" id="wipeDexConfirm" type="button">📕 도감 삭제 실행</button>'
    + '<button class="hack-btn" id="wipeDexCancel" type="button">취소</button></div>'
    + '<p class="hack-note" id="wipeDexMsg" role="status" aria-live="polite"></p></div></div>'
    + '<div class="hack-title">💥 전섭 모든 기록 초기화 <small>4단계 관문을 모두 통과해야 실행 · 코인·도감·보관함·배·낚싯대·업그레이드·통계가 사라져요</small></div>'
    + '<div class="hack-card" id="wipeAllCard">'
    + '<div class="hack-row"><button class="hack-btn danger big" id="wipeAllStart" type="button">💥 전섭 모든 기록 초기화</button><span class="hack-chip" id="wipeAllStep">대기 · 관문 0/4</span></div>'
    + '<div class="wipe-stage" id="wipeAllStage" hidden></div>'
    + '<p class="hack-note" id="wipeAllLog" role="status" aria-live="polite">관문 1(1차 경고) → 2(한 번 더 확인) → 3(1차 코드) → 4(최종 확인 + 2차 코드)를 모두 통과해야 전섭 이벤트가 발송돼요.</p>'
    + '</div>');
  bindHackWipeEvents();
  wipeGateChip();
}

/* ---------------- 🔄 내 배·낚싯대만 기본으로 ---------------- */
function adminResetBoatRodDefault() {
  state.boats = ['paper']; state.rods = ['branch']; state.boat = 'paper'; state.rod = 'branch';
  saveGame();
  try { Sound.adminHit(); } catch (e) {}
  showToast('🔄 내 배·낚싯대만 기본(종이배 · 나뭇가지)으로 되돌렸어요! (코인·도감·업그레이드는 유지)', 'good');
  if (typeof updateAllUI === 'function') updateAllUI();
  if ($('shopModal') && $('shopModal').classList.contains('show') && typeof renderShop === 'function') renderShop();
  if (typeof isHackOpen === 'function' && isHackOpen() && typeof updateHackPanel === 'function') updateHackPanel();
}
function injectHackBoatRodReset() {
  const row = document.querySelector('#htab-power .hack-card .hack-row'); if (!row || $('hackResetBoatRod')) return;
  const b = document.createElement('button');
  b.className = 'hack-btn danger'; b.id = 'hackResetBoatRod'; b.type = 'button'; b.textContent = '🔄 내 배·낚싯대만 기본으로';
  b.title = '보유/장착 배·낚싯대를 종이배·나뭇가지로 되돌려요 (코인·도감·업그레이드 유지)';
  b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} adminResetBoatRodDefault(); });
  row.appendChild(b);
}

/* ============================================================
   v3.4 ⏳ 이벤트 지속 시간 · 📅 날짜·시각 예약 · 남은 시간 HUD · 자동 종료
   ============================================================ */
const SCHED_DUR_PRESETS = [[60, '1분'], [180, '3분'], [300, '5분'], [600, '10분'], [1800, '30분'], [0, '무제한']];
function fmtDurLabel(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  if (!sec) return '무제한';
  if (sec < 60) return sec + '초';
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return m + '분' + (s ? ' ' + s + '초' : '');
  return Math.floor(m / 60) + '시간 ' + (m % 60) + '분';
}
function fmtMDHM(ms) {
  const d = new Date(Number(ms) || 0);
  return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function fmtDaysHMS(ms) {
  const total = Math.max(0, Math.ceil(Number(ms) / 1000));
  const d = Math.floor(total / 86400), h = Math.floor((total % 86400) / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  const hms = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  return d > 0 ? d + '일 ' + hms : hms;
}
function fmtRemain(ms) {
  const total = Math.max(0, Math.ceil(Number(ms) / 1000));
  if (total >= 3600) return String(Math.floor(total / 3600)).padStart(2, '0') + ':' + String(Math.floor((total % 3600) / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

/* sched.durSec 보존 (기존 normalizeEventSched는 모르는 필드를 버리므로 래핑) */
const _v14OrigNormSched = window.normalizeEventSched;
window.normalizeEventSched = function (s) {
  const out = _v14OrigNormSched.apply(this, arguments);
  if (out) out.durSec = clamp(Math.round(Number(s && s.durSec) || 0), 0, 86400);
  return out;
};

/* HUD: 이벤트 진행 중 남은 시간(eventEndAt) + 다음 이벤트(날짜·시각)까지 남은 시간 */
function updateEventHudV34(srv, s) {
  const hud = $('eventCountdown'); if (!hud) return;
  const ab = (typeof getAbuseSnapshot === 'function') ? getAbuseSnapshot() : null;
  const endAt = ab ? (Number(ab.eventEndAt) || 0) : 0;
  const live = endAt > 0 && srv < endAt + 300;
  let show = false, rem = 0;
  if (live) { show = true; rem = Math.max(0, endAt - srv); }
  else if (s && s.at) {
    if (!s.everyMin) { if (srv <= s.at + 300) { show = true; rem = Math.max(0, s.at - srv); } }
    else { const occ = schedOccurrenceFor(s, srv); if (occ) { show = true; rem = Math.max(0, occ - srv); } }
  }
  if (!show) {
    if (!hud.hidden) { hud.hidden = true; document.body.classList.remove('has-eventcd'); hud.classList.remove('live'); SCHED.lastHudSec = -1; SCHED.lastHudKey = ''; }
    return;
  }
  if (hud.hidden) { hud.hidden = false; document.body.classList.add('has-eventcd'); SCHED.lastHudSec = -1; SCHED.lastHudKey = ''; }
  hud.classList.toggle('live', live);
  const tag = hud.querySelector('.ec-tag');
  const key = live ? ('live|' + (ab.eventName || '') + '|' + endAt) : ('next|' + String(s.name || '') + '|' + String(s.everyMin || 0) + '|' + (s.everyMin ? '' : String(s.at)) + '|' + (s.durSec || 0));
  if (key !== SCHED.lastHudKey) {
    SCHED.lastHudKey = key;
    if (tag) tag.textContent = live ? '⏳ 이벤트 진행 중 · 남은 시간' : ('⏱ 다음 이벤트' + (!s.everyMin && s.at ? ' (' + fmtMDHM(s.at) + ')' : '') + '까지');
    setText('ecName', live ? (ab.eventName || '이벤트') : (s.name || '이벤트'));
    setText('ecEvery', live ? ('⏹ ' + fmtMDHM(endAt) + ' 자동 종료') : ((s.everyMin ? '🔁 ' + s.everyMin + '분마다 · ' : '') + '⏳ ' + fmtDurLabel(s.durSec || 0)));
  }
  const sec = Math.max(0, Math.ceil(rem / 1000));
  if (sec !== SCHED.lastHudSec) {
    SCHED.lastHudSec = sec;
    setText('ecTime', live ? fmtRemain(sec * 1000) : fmtDaysHMS(sec * 1000));
    hud.classList.toggle('soon', sec <= 10 && sec > 0);
    updateSchedNowChip(srv, s);
  }
}
window.updateEventHud = updateEventHudV34;

/* 이벤트 시작 시 종료 시각(eventEndAt) 전섭 동기화 */
function setEventWindow(endAt, name) {
  const cur = getAbuseSnapshot();
  const patch = { eventEndAt: Math.max(0, Math.round(Number(endAt) || 0)), eventName: String(name || '').slice(0, 40) };
  if ((Number(cur.eventEndAt) || 0) === patch.eventEndAt && String(cur.eventName || '') === patch.eventName) return;
  if (UI.adminUnlocked) requestAbuseChange(patch);
  else {
    const nxt = normalizeAbuse(Object.assign({}, cur, patch));
    applyAbuseToAdmin(nxt, true);
    if (MP.status === 'host') { ROOM.abuse = nxt; broadcastEvent({ type: 'abuse', abuse: nxt }); }
    else if (MP.status === 'offline') ROOM.abuse = nxt;
    if (typeof updateAllUI === 'function') updateAllUI();
  }
}
const _v14OrigExecSched = window.executeSchedEvent;
window.executeSchedEvent = function (s, occ) {
  const ret = _v14OrigExecSched.apply(this, arguments);
  try {
    const dsec = clamp(Math.round(Number(s && s.durSec) || 0), 0, 86400);
    const base = Math.max(serverNow(), Math.round(Number(occ) || 0));
    setEventWindow(dsec > 0 ? base + dsec * 1000 : 0, s && s.name);
    if (dsec > 0) showToast('⏳ 「' + (s.name || '이벤트') + '」 ' + fmtDurLabel(dsec) + ' 진행 후 ⏹ 자동 종료돼요!', 'info');
  } catch (e) {}
  return ret;
};

/* 스케줄러(☢ 핵 패널)에 ⏳ 이벤트 지속 시간 · 📅 날짜·시각 예약 UI 주입 */
function syncSchedDurUI(root) {
  if (!root) return;
  const dm = root.querySelector('[data-sched="dmin"]'), ds = root.querySelector('[data-sched="dsec"]');
  const total = Math.max(0, Math.round((Number(dm ? dm.value : 0) || 0) * 60 + (Number(ds ? ds.value : 0) || 0)));
  root.querySelectorAll('[data-scheddur]').forEach((b) => b.classList.toggle('on', Number(b.dataset.scheddur) === total));
}
function injectSchedDurUI() {
  document.querySelectorAll('[data-sched-scope]').forEach((root) => {
    if (root.querySelector('[data-sched="dt"]')) return;
    const anchor = root.querySelector('[data-sched="every"]');
    const row = anchor && anchor.closest ? anchor.closest('.hack-row') : null;
    if (!row) return;
    const chips = SCHED_DUR_PRESETS.map((p) => '<button type="button" class="seq-chip" data-scheddur="' + p[0] + '">' + p[1] + '</button>').join('');
    row.insertAdjacentHTML('afterend',
      '<div class="hack-row">'
      + '<span class="hack-note">📅 날짜·시각 예약</span>'
      + '<input class="hack-input" data-sched="dt" type="datetime-local" aria-label="이벤트 날짜와 시각">'
      + '<span class="hack-note">채우면 그 날짜·시각에 시작 (비우면 위 N분/초 뒤) · 예: 12/31 20:00</span>'
      + '</div>'
      + '<div class="hack-row">'
      + '<span class="hack-note">⏳ 이벤트 지속 시간</span>'
      + '<div class="seq-chips" data-sched="durChips">' + chips + '</div>'
      + '<input class="hack-input sched-num" data-sched="dmin" type="number" min="0" max="1440" value="0" aria-label="지속 분"><span class="hack-note">분</span>'
      + '<input class="hack-input sched-num" data-sched="dsec" type="number" min="0" max="59" value="0" aria-label="지속 초"><span class="hack-note">초 (0 = 무제한 · 0초가 되면 자동 종료)</span>'
      + '</div>');
    syncSchedDurUI(root);
  });
}
document.addEventListener('click', (e) => {
  const chip = e.target && e.target.closest ? e.target.closest('[data-scheddur]') : null;
  if (!chip) return;
  const root = chip.closest('[data-sched-scope]'); if (!root) return;
  e.preventDefault();
  const total = Math.max(0, Number(chip.dataset.scheddur) || 0);
  const dm = root.querySelector('[data-sched="dmin"]'), ds = root.querySelector('[data-sched="dsec"]');
  if (dm) dm.value = Math.floor(total / 60);
  if (ds) ds.value = total % 60;
  syncSchedDurUI(root);
  try { Sound.ui(); } catch (err) {}
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t || !t.dataset || (t.dataset.sched !== 'dmin' && t.dataset.sched !== 'dsec')) return;
  const root = t.closest ? t.closest('[data-sched-scope]') : null;
  if (root) syncSchedDurUI(root);
});

/* ---------------- 초기 주입 ---------------- */
function initHackV33UI() {
  try { injectHackProbUI(); } catch (e) { console.warn('[PROB] init', e); }
  try { injectHackWipeUI(); } catch (e) { console.warn('[WIPE] init', e); }
  try { injectHackBoatRodReset(); } catch (e) {}
  try { injectSchedDurUI(); } catch (e) { console.warn('[SCHED] dur init', e); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHackV33UI);
else initHackV33UI();
