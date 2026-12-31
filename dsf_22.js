'use strict';
/* ============================================================
   전설의 심해 낚시 v3.7 — dsf_22.js (마지막 로드 · dsf_21 뒤)
   1) 신규 등급 2종 — 🌟 제네시스(GENESIS) · 👁️ 앱솔루트(ABSOLUTE)   (기존 오메가 위)
   2) 신규 어종 20종 — 85종 → 105종 (기존 상위·중위 등급 + 신규 등급)
   3) 🐉 핵 전용 신화 레이드 4종 — 심해 바실리스크 · 아비설 피닉스 · 크리스탈 고래 · 제네시스 하이드라
      (소환·즉시 종료·어뷰즈 순서·스케줄러는 ☢ 핵 패널에서만 / 라이트 패널에는 없음)
      처치 참전 시 전용 희귀 물고기 드랍 → 보관함
   4) 🟢 핵 패널 상단 실시간 동접자 수 — fishing_presence 하트비트(20초) + 60초 만료
      (Supabase Realtime/DB · 오프라인·테이블 없음도 안전 표시)
   ============================================================ */

/* ============================================================
   1. 신규 등급 — 제네시스 · 앱솔루트
   ============================================================ */
const NEW_RARITIES_V37 = {
  genesis: {
    label: '제네시스', short: '제네시스', en: 'GENESIS', color: '#8dffd0', color2: '#ffd166', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#021a12,#0b8f6a 28%,#8dffd0 52%,#ffd166 76%,#021a12)', ink: '#02241a',
    weight: 0.0022, priceMul: 1600, particles: 184, shake: 40, fan: 12, luckPow: 1.95
  },
  absolute: {
    label: '앱솔루트', short: '앱솔루트', en: 'ABSOLUTE', color: '#ffffff', color2: '#ff4dd2', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#000000,#ff4dd2 22%,#ffffff 48%,#7df9ff 74%,#000000)', ink: '#12001c',
    weight: 0.0008, priceMul: 3333, particles: 206, shake: 44, fan: 13, luckPow: 2.1
  }
};
const NEW_SPAWN_WEIGHTS_V37 = { genesis: 0.09, absolute: 0.03 };
const NEW_SPAWN_LABELS_V37 = { genesis: '제네시스 창세 강림', absolute: '앱솔루트 강림' };
(function applyRaritiesV37() {
  const order = ['genesis', 'absolute'];
  /* RARITY_ORDER: 오메가 다음, 보스/시크릿 앞에 끼워 넣는다 */
  const bossIdx = RARITY_ORDER.indexOf('boss');
  order.forEach((r) => {
    if (!RARITY_ORDER.includes(r)) RARITY_ORDER.splice(bossIdx < 0 ? RARITY_ORDER.length : RARITY_ORDER.indexOf('boss'), 0, r);
    if (!RARITY[r]) RARITY[r] = NEW_RARITIES_V37[r];
    if (!CAST_RARITIES.includes(r)) CAST_RARITIES.push(r);
    if (!HIGH_RARITIES.includes(r)) HIGH_RARITIES.push(r);
    if (!DIVINE_PLUS.includes(r)) DIVINE_PLUS.push(r);
    if (DEFAULT_RARITY_WEIGHTS[r] == null) DEFAULT_RARITY_WEIGHTS[r] = NEW_RARITIES_V37[r].weight;
    if (DEFAULT_RARITY_PRICE[r] == null) DEFAULT_RARITY_PRICE[r] = NEW_RARITIES_V37[r].priceMul;
    if (NEW_SPAWN_WEIGHTS_V37[r] != null && DEFAULT_SPAWN_WEIGHTS[r] == null) DEFAULT_SPAWN_WEIGHTS[r] = NEW_SPAWN_WEIGHTS_V37[r];
    if (NEW_SPAWN_LABELS_V37[r]) SPAWN_LABELS[r] = NEW_SPAWN_LABELS_V37[r];
  });
  /* dsf_16 Fisch 릴링 파라미터 (오메가보다 빠르고 예민하게) */
  try {
    if (typeof FISCH_V35_RARITY !== 'undefined') {
      FISCH_V35_RARITY.genesis = { speed: 0.98, turnMin: 0.2, turnMax: 0.48, burst: 2.26 };
      FISCH_V35_RARITY.absolute = { speed: 1.06, turnMin: 0.16, turnMax: 0.42, burst: 2.38 };
    }
  } catch (e) {}
  /* dsf_01 로드 시점에 만들어진 ADMIN 확률·가격 기본값에도 새 등급을 채워 넣는다 */
  try {
    order.forEach((r) => {
      if (!isFinite(Number(ADMIN.rarityWeights[r]))) ADMIN.rarityWeights[r] = NEW_RARITIES_V37[r].weight;
      if (!isFinite(Number(ADMIN.rarityPriceMuls[r]))) ADMIN.rarityPriceMuls[r] = NEW_RARITIES_V37[r].priceMul;
    });
    /* 이 기기에 저장돼 있던 새 등급 설정값이 있으면 복원 */
    try {
      const raw = JSON.parse(localStorage.getItem(ADMIN_KEY) || 'null');
      if (raw && raw.rarityWeights) order.forEach((r) => { if (isFinite(raw.rarityWeights[r])) ADMIN.rarityWeights[r] = clamp(Number(raw.rarityWeights[r]), 0, 100); });
      if (raw && raw.rarityPriceMuls) order.forEach((r) => { if (isFinite(raw.rarityPriceMuls[r])) ADMIN.rarityPriceMuls[r] = clamp(Number(raw.rarityPriceMuls[r]), 0, 9999); });
    } catch (e) {}
  } catch (e) {}
  /* v3.7 업데이트 로그 */
  try {
    if (!(ADMIN.logs || []).some((l) => l && l.id === 'log-v3.7')) {
      ADMIN.logs = ADMIN.logs || [];
      ADMIN.logs.unshift({ id: 'log-v3.7', date: '2026.12.31', title: 'v3.7 🟢 핵 동접자 · 🌟 제네시스·앱솔루트 105종 · 🐉 신화 레이드 4종!', text: '☢ 핵 패널 상단에 실시간 동접자 수(최근 60초·닉네임 목록), 신규 등급 제네시스·앱솔루트와 20종(총 105종) 신규 어종, 핵 전용 신화 레이드 4종(심해 바실리스크·아비설 피닉스·크리스탈 고래·제네시스 하이드라 — 처치 시 희귀 물고기 드랍)!' });
      ADMIN.logs = ADMIN.logs.slice(0, 30);
    }
    if (!ADMIN.version || /^v[123]\.[0-6](\.|$)/.test(String(ADMIN.version))) ADMIN.version = 'v3.7.0 · 🟢 동접자 · 제네시스·앱솔루트 · 신화 레이드';
  } catch (e) {}
})();

/* ============================================================
   2. 신규 어종 20종 (85종 → 105종)
   ============================================================ */
const NEW_FISH_V37 = [
  /* ── 전설 +2 (200–500m · 캄캄 심해) ── */
  { id: 'byeolbit_daegae', name: '별빛 대게', shape: 'crab', rarity: 'legendary', zone: 2, depth: [200, 500], cm: [40, 95], kg: [2, 9], price: 880, strength: 1.6, speed: 0.95, c1: '#6a5cff', c2: '#ffe9a8', glow: true, desc: '심해 바닥에서 별빛을 머금고 자란 대게. 집게마다 작은 별이 반짝인다.' },
  { id: 'hwanghon_ray', name: '황혼 만타', shape: 'ray', rarity: 'legendary', zone: 2, depth: [200, 500], cm: [170, 330], kg: [55, 190], price: 900, strength: 1.62, speed: 1.22, c1: '#ff8f6b', c2: '#ffe0c2', glow: true, desc: '노을빛 날개를 펼치고 황혼 바다와 심해를 오가는 대형 만타가오리.' },
  /* ── 신화 +2 (500–1,200m · 심연 해구) ── */
  { id: 'wolgwang_shark', name: '월광 상어', shape: 'shark', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [380, 700], kg: [220, 700], price: 2600, strength: 1.95, speed: 1.36, c1: '#1a2452', c2: '#e8f0ff', glow: true, desc: '달빛을 비늘에 새긴 신화의 상어. 헤엄칠 때마다 심연이 푸르게 물든다.' },
  { id: 'sanho_dragon', name: '심연 산호 드래곤', shape: 'dragon', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [450, 850], kg: [350, 950], price: 2700, strength: 1.96, speed: 1.33, c1: '#ff5f8a', c2: '#7df9ff', glow: true, desc: '심해 산호가 천 년을 굳어 태어난 신화의 드래곤. 숨을 쉴 때마다 산호가 핀다.' },
  /* ── 디바인 +2 ── */
  { id: 'aurora_whale', name: '오로라 고래', shape: 'whale', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [1300, 2100], kg: [1600, 4400], price: 8300, strength: 2.18, speed: 1.35, c1: '#1f8a8a', c2: '#b18cff', glow: true, rainbow: true, desc: '오로라가 등 위를 흐르는 디바인 고래. 지느러미 끝에서 초록빛 커튼이 내린다.' },
  { id: 'seonggwang_squid', name: '성광 오징어', shape: 'squid', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [280, 560], kg: [110, 340], price: 8100, strength: 2.16, speed: 1.44, c1: '#5a2bd8', c2: '#ffe36e', glow: true, rainbow: true, desc: '촉수 끝마다 성광이 터지는 디바인 오징어. 빛줄기로 심연을 가른다.' },
  /* ── 코스믹 +1 ── */
  { id: 'nebula_ray', name: '성운 만타', shape: 'ray', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [900, 1500], kg: [900, 2600], price: 12500, strength: 2.38, speed: 1.38, c1: '#3a0f6e', c2: '#7df9ff', glow: true, rainbow: true, desc: '날개 안에 성운이 소용돌이치는 코스믹 만타. 지나간 자리에 별가루가 남는다.' },
  /* ── 셀레스티얼 +1 ── */
  { id: 'seraph_whale', name: '세라핌 고래', shape: 'whale', rarity: 'celestial', zone: 3, depth: [500, 1200], cm: [2000, 3200], kg: [3500, 8000], price: 24000, strength: 2.54, speed: 1.4, c1: '#fff3c4', c2: '#9fd8ff', glow: true, rainbow: true, desc: '여섯 겹의 빛날개를 단 천상의 고래. 노래하면 하늘이 내려와 바다를 안는다.' },
  /* ── 이터널 +1 ── */
  { id: 'eternal_dragon', name: '이터널 드래곤', shape: 'dragon', rarity: 'eternal', zone: 3, depth: [500, 1200], cm: [1800, 3000], kg: [3000, 8000], price: 48000, strength: 2.72, speed: 1.46, c1: '#0a0820', c2: '#9fffe0', glow: true, rainbow: true, desc: '영원의 심연을 감싸고 잠든 드래곤. 눈을 뜨면 바다의 시간이 느려진다.' },
  /* ── 오메가 +2 ── */
  { id: 'omega_hydra', name: '오메가 히드라', shape: 'kraken', rarity: 'omega', zone: 3, depth: [500, 1200], cm: [2800, 4600], kg: [6500, 16000], price: 105000, strength: 3.02, speed: 1.4, c1: '#05000a', c2: '#7df0c4', glow: true, rainbow: true, desc: '머리를 하나 베면 둘이 솟는다는 오메가 등급의 히드라.' },
  { id: 'omega_starwhale', name: '오메가 성운 고래', shape: 'whale', rarity: 'omega', zone: 3, depth: [500, 1200], cm: [3600, 5600], kg: [8500, 21000], price: 110000, strength: 3.05, speed: 1.42, c1: '#0a0020', c2: '#b18cff', glow: true, rainbow: true, desc: '몸속에 성운 하나를 통째로 품은 오메가 등급 고래.' },
  /* ── 🌟 제네시스 (신규 등급 1) +5 ── */
  { id: 'genesis_whale', name: '제네시스 창세 고래', shape: 'whale', rarity: 'genesis', zone: 3, depth: [500, 1200], cm: [4000, 6200], kg: [9000, 24000], price: 180000, strength: 3.15, speed: 1.45, c1: '#031820', c2: '#ffd166', glow: true, rainbow: true, desc: '첫 바다가 태어난 순간을 등에 지고 헤엄치는 제네시스 고래. 숨결마다 별이 태어난다.' },
  { id: 'genesis_dragon', name: '제네시스 태초룡', shape: 'dragon', rarity: 'genesis', zone: 3, depth: [500, 1200], cm: [3200, 5200], kg: [8000, 20000], price: 190000, strength: 3.2, speed: 1.5, c1: '#001a12', c2: '#7df0c4', glow: true, rainbow: true, desc: '세상의 첫 빛으로 비늘을 벼린 제네시스의 태초룡.' },
  { id: 'genesis_serpent', name: '제네시스 바실리스크', shape: 'leviathan', rarity: 'genesis', zone: 3, depth: [500, 1200], cm: [3000, 4800], kg: [6000, 15000], price: 200000, strength: 3.18, speed: 1.52, c1: '#0a1a0a', c2: '#a8ff60', glow: true, rainbow: true, desc: '심해 바실리스크의 핵을 삼킨 제네시스의 왕뱀. 눈빛만으로 심연이 얼어붙는다.' },
  { id: 'genesis_turtle', name: '제네시스 세계거북', shape: 'turtle', rarity: 'genesis', zone: 3, depth: [500, 1200], cm: [2600, 4000], kg: [7000, 18000], price: 185000, strength: 3.12, speed: 1.28, c1: '#021410', c2: '#ffd166', glow: true, rainbow: true, desc: '등껍질 위에 작은 세계를 떠받든 제네시스 거북.' },
  { id: 'genesis_shark', name: '제네시스 원초 상어', shape: 'shark', rarity: 'genesis', zone: 3, depth: [500, 1200], cm: [2400, 3800], kg: [5000, 13000], price: 195000, strength: 3.22, speed: 1.55, c1: '#04141c', c2: '#7df0c4', glow: true, rainbow: true, desc: '모든 상어의 조상이라 불리는 제네시스 원초 상어.' },
  /* ── 👁️ 앱솔루트 (신규 등급 2 · 최종 등급) +4 ── */
  { id: 'absolute_phoenix', name: '앱솔루트 아비설 피닉스', shape: 'dragon', rarity: 'absolute', zone: 3, depth: [500, 1200], cm: [3600, 5600], kg: [9000, 22000], price: 420000, strength: 3.4, speed: 1.6, c1: '#3a0800', c2: '#ffb347', glow: true, rainbow: true, desc: '아비설 피닉스가 심연의 불로 다시 태어난 앱솔루트 최상위 어종.' },
  { id: 'absolute_crystalwhale', name: '앱솔루트 크리스탈 고래', shape: 'whale', rarity: 'absolute', zone: 3, depth: [500, 1200], cm: [4200, 6400], kg: [10000, 26000], price: 450000, strength: 3.45, speed: 1.48, c1: '#041a2a', c2: '#e8fbff', glow: true, rainbow: true, desc: '온몸이 영원히 깨지지 않는 수정으로 이루어진 앱솔루트 고래.' },
  { id: 'absolute_hydra', name: '앱솔루트 하이드라', shape: 'kraken', rarity: 'absolute', zone: 3, depth: [500, 1200], cm: [4000, 6200], kg: [11000, 28000], price: 500000, strength: 3.5, speed: 1.45, c1: '#0a0014', c2: '#ff4dd2', glow: true, rainbow: true, desc: '제네시스 하이드라의 모든 목이 하나로 합쳐진 앱솔루트의 괴수.' },
  { id: 'absolute_genesis', name: '앱솔루트 태초신', shape: 'leviathan', rarity: 'absolute', zone: 3, depth: [500, 1200], cm: [5000, 7500], kg: [15000, 36000], price: 600000, strength: 3.6, speed: 1.58, c1: '#000000', c2: '#ffffff', glow: true, rainbow: true, desc: '창세 이전의 바다를 잠들게 했다는 앱솔루트 최종 어종. 만나면 도감이 빛난다.' }
];
(function applyFishV37() {
  NEW_FISH_V37.forEach((sp) => {
    if (FISH_MAP[sp.id]) return;
    FISH.push(sp);
    FISH_MAP[sp.id] = sp;
    if (sp.castable !== false) CAST_FISH.push(sp);
  });
})();

/* ============================================================
   3. 🐉 핵 전용 신화 레이드 4종 (hackOnly — 라이트 패널에는 절대 노출 안 함)
   ============================================================ */
const HACK_RAID_KEYS_V37 = ['abyssal_basilisk', 'abyssal_phoenix', 'crystal_whale', 'genesis_hydra'];
const HACK_RAID_DEFS_V37 = {
  abyssal_basilisk: {
    type: 'abyssal_basilisk', base: 'leviathan', emoji: '🐍', name: '심해 바실리스크', short: '바실리스크',
    maxHp: 128000, duration: 180000, rewardPool: 120000, tapFrac: 0.0066, crit: 0.17, presentReward: 2200,
    c1: '#08210f', c2: '#b6ff5a', glow: '#88ff4d', accent: '#9dff57', accent2: '#2ee6a0',
    alert: '심해 바실리스크가 심연에서 깨어났다!', hint: '맹독의 눈을 피하며 모두 힘을 합쳐 공격!',
    hackOnly: true, dropFish: 'genesis_serpent'
  },
  abyssal_phoenix: {
    type: 'abyssal_phoenix', base: 'dragon', emoji: '🔥', name: '아비설 피닉스', short: '아비설 피닉스',
    maxHp: 156000, duration: 200000, rewardPool: 160000, tapFrac: 0.0068, crit: 0.18, presentReward: 2600,
    c1: '#2a0500', c2: '#ffb347', glow: '#ff7a1a', accent: '#ff8a3d', accent2: '#ffe36e',
    alert: '아비설 피닉스가 심연을 불태운다!', hint: '불꽃 날개를 뚫고 모두 함께 공격!',
    hackOnly: true, dropFish: 'absolute_phoenix'
  },
  crystal_whale: {
    type: 'crystal_whale', base: 'whale', emoji: '💎', name: '크리스탈 고래', short: '크리스탈 고래',
    maxHp: 190000, duration: 210000, rewardPool: 210000, tapFrac: 0.007, crit: 0.18, presentReward: 3000,
    c1: '#04202e', c2: '#d8fbff', glow: '#8ff3ff', accent: '#8ff3ff', accent2: '#ffffff',
    alert: '크리스탈 고래가 수정 바다를 일으켰다!', hint: '수정 파편을 피하며 모두 함께 공격!',
    hackOnly: true, dropFish: 'absolute_crystalwhale'
  },
  genesis_hydra: {
    type: 'genesis_hydra', base: 'kraken', emoji: '🐲', name: '제네시스 하이드라', short: '하이드라',
    maxHp: 240000, duration: 240000, rewardPool: 300000, tapFrac: 0.0072, crit: 0.2, presentReward: 4000,
    c1: '#0a0014', c2: '#ff4dd2', glow: '#b18cff', accent: '#c78bff', accent2: '#ff4dd2',
    alert: '제네시스 하이드라가 모든 바다를 뒤흔든다!', hint: '태초의 촉수를 뚫고 전력으로 공격!',
    hackOnly: true, dropFish: 'absolute_hydra'
  }
};
Object.keys(HACK_RAID_DEFS_V37).forEach((k) => { if (!RAID_DEFS[k]) RAID_DEFS[k] = HACK_RAID_DEFS_V37[k]; });

/* ---------- 처치 드랍 희귀 물고기 (레이드 1회당 1마리 · 참전자 보관함) ---------- */
function grantRaidDropFishV37(def, res) {
  if (!def || !def.dropFish || !res) return;
  const sp = FISH_MAP[def.dropFish]; if (!sp) return;
  if (res.already || !(res.myDmg > 0)) return;
  const KEY = 'dsf_raid_drops_v1';
  let drops = {};
  try { drops = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { drops = {}; }
  if (drops[res.raidId]) return;
  drops[res.raidId] = sp.id;
  try { const ks = Object.keys(drops); while (ks.length > 60) delete drops[ks.shift()]; localStorage.setItem(KEY, JSON.stringify(drops)); } catch (e) {}
  const inst = makeFishInstance(sp, { large: true });
  const kg = inst.kg, cm = inst.cm, rawPrice = inst.rawPrice;
  try { recordCatch({ sp, rarity: sp.rarity, kg, cm, perfect: false, isSpawn: false }); } catch (e) {}
  state.hold.push({ uid: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), sid: sp.id, rarity: sp.rarity, kg, cm, rawPrice, spawn: false, at: Date.now(), fromRaid: def.name });
  saveGame();
  try {
    const note = $('raidResultNote');
    if (note) note.innerHTML = (note.textContent ? note.textContent + ' · ' : '') + def.emoji + ' 🎁 드랍: <b>' + esc(sp.name) + '</b>(' + rarityMeta(sp.rarity).label + ') → 보관함!';
    showToast(def.emoji + ' 🎁 레이드 드랍! ' + sp.name + '을(를) 보관함에 받았어요!', 'good');
    addFeed('🎁 <b>' + esc(def.name) + '</b> 처치 보상 — <b>' + esc(sp.name) + '</b> 획득!!');
    addBurst(VIEW.W / 2, VIEW.H * 0.46, 46, [rarityMeta(sp.rarity).color, sp.c2 || '#ffffff', '#ffffff'], { minSpeed: 70, maxSpeed: 320, gravity: 160, minLife: .7, maxLife: 1.6, type: 'star' });
    updateAllUI();
  } catch (e) {}
}
(function hookRaidDropV37() {
  if (typeof finalizeGlobalRaid !== 'function' || finalizeGlobalRaid._v37) return;
  const orig = finalizeGlobalRaid;
  const wrapped = function () {
    const def = (typeof RAID !== 'undefined' && RAID.def) ? RAID.def : null;
    const res = orig.apply(this, arguments);
    try { if (res && res.success && def && def.dropFish) grantRaidDropFishV37(def, res); } catch (e) { console.warn('[v3.7] raid drop', e); }
    return res;
  };
  wrapped._v37 = true;
  window.finalizeGlobalRaid = finalizeGlobalRaid = wrapped;
})();

/* ============================================================
   4. 🟢 실시간 동접자 (fishing_presence 하트비트)
   - 탭/세션마다 고유 client_id (sessionStorage → 리로드해도 같은 탭은 1명)
   - 20초마다 last_seen 갱신(보이는 탭일 때만) · 숨긴 지 15초 넘으면 오프라인 처리
   - 페이지 이탈(pagehide/beforeunload) 시 keepalive PATCH로 즉시 만료
   - 핵 패널이 열려 있는 동안 4초마다 60초 이내 행 집계 → 중복 ID 제거
   ============================================================ */
const PRESENCE = {
  CLIENT_KEY: 'dsf_presence_client_v1',
  HEARTBEAT_MS: 20000,
  STALE_MS: 60000,
  POLL_MS: 4000,
  HIDDEN_OFF_MS: 15000,
  clientId: '', inited: false, mode: 'init', online: false, sqlNeeded: false,
  list: [], lastBeatAt: 0, lastOkAt: 0, lastPollAt: 0, hiddenAt: 0, err: '', _timer: null, _poll: null,
  ensureClientId() {
    try {
      let id = sessionStorage.getItem(this.CLIENT_KEY);
      if (!/^[A-Za-z0-9_]{6,48}$/.test(id || '')) {
        id = 'tab_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        sessionStorage.setItem(this.CLIENT_KEY, id);
      }
      return id;
    } catch (e) { return 'tab_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
  },
  db() { try { if (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'cloud' && GLOBAL.db) return GLOBAL.db; } catch (e) {} return null; },
  cfg() { try { return supabaseConfig(); } catch (e) { return { url: '', key: '' }; } },
  myName() { try { return String(state.name || '어부').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) || '어부'; } catch (e) { return '어부'; } },
  isMissingTable(err) { const code = err && (err.code || err.status); return code === 'PGRST205' || code === '42P01' || /Could not find the table|does not exist|relation .* does not exist/i.test(String((err && err.message) || '')); },
  init() {
    if (this.inited) return; this.inited = true;
    this.clientId = this.ensureClientId();
    try {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') { this.hiddenAt = Date.now(); }
        else { this.hiddenAt = 0; this.beat(true); if (typeof isHackOpen === 'function' && isHackOpen()) this.refresh(); }
      });
      window.addEventListener('pagehide', () => this.markOffline());
      window.addEventListener('beforeunload', () => this.markOffline());
      window.addEventListener('online', () => { this.beat(true); });
      window.addEventListener('focus', () => { if (document.visibilityState !== 'hidden') this.beat(false); });
    } catch (e) {}
    this._timer = setInterval(() => {
      if (document.visibilityState === 'hidden') {
        if (this.hiddenAt && Date.now() - this.hiddenAt > this.HIDDEN_OFF_MS) { if (this._hiddenOffSent !== this.hiddenAt) { this._hiddenOffSent = this.hiddenAt; this.markOffline(); } }
        return;
      }
      this.beat(false);
    }, 5000);
    this._poll = setInterval(() => { if (typeof isHackOpen === 'function' && isHackOpen() && document.visibilityState !== 'hidden') this.refresh(); }, this.POLL_MS);
    setTimeout(() => this.beat(true), 1200);
    this.render();
  },
  async beat(force) {
    const now = Date.now();
    if (!force && now - this.lastBeatAt < this.HEARTBEAT_MS - 1500) return;
    if (document.visibilityState === 'hidden' && !force) return;
    const db = this.db();
    if (!db) { this.mode = (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'init') ? 'init' : 'local'; this.lastBeatAt = now; this.render(); return; }
    this.lastBeatAt = now;
    try {
      const row = { client_id: this.clientId, name: this.myName(), page: 'game', last_seen: new Date(now).toISOString() };
      const r = await db.from('fishing_presence').upsert(row, { onConflict: 'client_id' });
      const error = r && r.error;
      if (error) {
        this.sqlNeeded = this.isMissingTable(error);
        this.online = false; this.mode = this.sqlNeeded ? 'nosql' : 'local';
        this.err = String(error.message || error.code || error);
      } else {
        this.sqlNeeded = false; this.online = true; this.mode = 'cloud'; this.err = ''; this.lastOkAt = now;
        if (typeof isHackOpen === 'function' && isHackOpen() && now - this.lastPollAt > 1200) this.refresh();
      }
    } catch (e) { this.online = false; this.err = String(e && e.message || e); }
    this.render();
  },
  markOffline() {
    const cfg = this.cfg(); if (!cfg || !cfg.url || !cfg.key) return;
    try {
      const base = String(cfg.url).replace(/\/+$/, '');
      const url = base + '/rest/v1/fishing_presence?client_id=eq.' + encodeURIComponent(this.clientId);
      const headers = { 'apikey': cfg.key, 'Authorization': 'Bearer ' + cfg.key, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' };
      fetch(url, { method: 'PATCH', keepalive: true, headers, body: JSON.stringify({ last_seen: '1970-01-01T00:00:00.000Z' }) }).catch(() => {});
    } catch (e) {}
  },
  async refresh() {
    this.lastPollAt = Date.now();
    const db = this.db();
    if (!db) { this.mode = (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'init') ? 'init' : 'local'; this.render(); return; }
    try {
      const since = new Date(Date.now() - this.STALE_MS).toISOString();
      const r = await db.from('fishing_presence').select('client_id,name,last_seen').gte('last_seen', since).limit(300);
      if (r && r.error) {
        this.sqlNeeded = this.isMissingTable(r.error);
        this.online = false; this.mode = this.sqlNeeded ? 'nosql' : 'local';
        this.err = String(r.error.message || r.error.code || r.error);
        this.render(); return;
      }
      const rows = (r && Array.isArray(r.data)) ? r.data : [];
      const now = Date.now(), seen = {};
      rows.forEach((row) => {
        if (!row || !row.client_id) return;
        const t = Date.parse(row.last_seen);
        if (!isFinite(t) || now - t > this.STALE_MS + 1500) return;
        if (seen[row.client_id]) return;
        seen[row.client_id] = { id: String(row.client_id), name: String(row.name || '어부').slice(0, 24), lastSeen: t };
      });
      this.list = Object.keys(seen).map((k) => seen[k]).sort((a, b) => b.lastSeen - a.lastSeen);
      this.mode = 'cloud'; this.online = true; this.sqlNeeded = false; this.err = ''; this.lastOkAt = now;
      if (now - (this.lastCleanAt || 0) > 300000) { this.lastCleanAt = now; try { const c = db.rpc('fishing_presence_cleanup'); if (c && typeof c.catch === 'function') c.catch(() => {}); } catch (e) {} }
    } catch (e) { this.err = String(e && e.message || e); }
    this.render();
  },
  summary() {
    const names = this.list.map((x) => (x.id === this.clientId ? x.name + ' (나)' : x.name));
    return { count: this.list.length, names: names.slice(0, 8), more: Math.max(0, names.length - 8) };
  },
  render() {
    const bar = $('hackPresenceBar'); if (!bar) return;
    const cnt = $('hackPresenceCount'), nm = $('hackPresenceNames'), meta = $('hackPresenceMeta');
    bar.classList.toggle('local', this.mode !== 'cloud');
    bar.classList.toggle('warn', this.sqlNeeded);
    const s = this.summary();
    if (this.mode === 'cloud') {
      if (cnt) cnt.textContent = '🟢 현재 동접 ' + s.count + '명';
      if (nm) nm.textContent = s.count ? (s.names.join(', ') + (s.more ? ' 외 ' + s.more + '명' : '')) : '지금 접속 중인 어부가 없어요';
      if (meta) meta.textContent = '최근 60초 기준 · 20초마다 하트비트 · ' + (this.lastOkAt ? new Date(this.lastOkAt).toLocaleTimeString('ko-KR', { hour12: false }) + ' 갱신' : '갱신 중…');
    } else if (this.sqlNeeded) {
      if (cnt) cnt.textContent = '⚠️ 동접 테이블 없음';
      if (nm) nm.textContent = 'supabase_fishing_presence.sql 실행 후 전섭 동접이 집계돼요.';
      if (meta) meta.textContent = this.err || '';
    } else if (this.mode === 'init') {
      if (cnt) cnt.textContent = '🟢 현재 동접 확인 중…';
      if (nm) nm.textContent = '전섭 연결을 확인하고 있어요.';
      if (meta) meta.textContent = '';
    } else {
      if (cnt) cnt.textContent = '🟢 현재 동접 1명 (로컬)';
      if (nm) nm.textContent = '오프라인 — 내 화면만 세요.';
      if (meta) meta.textContent = '인터넷에 연결되면 전섭 동접이 실시간으로 집계돼요.';
    }
  }
};

/* ============================================================
   5. ☢ 핵 패널 UI 주입 (동접자 바 · 🐉 신화 레이드 탭)
   ============================================================ */
const HACK_V37 = { inited: false, statusTimer: null };
/* dsf_14의 확률 조작 탭 문구에 남은 옛 어종 수(85종)를 실제 FISH.length로 맞춘다 */
function fixCountLabelsV37() {
  try {
    document.querySelectorAll('#htab-prob small, #probFishMsg').forEach((el) => {
      if (el && el.textContent && el.textContent.indexOf('85종') >= 0) el.textContent = el.textContent.replace(/85종/g, FISH.length + '종');
    });
  } catch (e) {}
}
function injectPresenceBarV37() {
  const sheet = document.querySelector('#hackModal .hack-sheet');
  if (!sheet || $('hackPresenceBar')) return;
  const bar = document.createElement('div');
  bar.id = 'hackPresenceBar'; bar.className = 'hack-presence local';
  bar.setAttribute('role', 'status'); bar.setAttribute('aria-live', 'polite');
  bar.innerHTML = '<span class="hp-dot" aria-hidden="true"></span><b id="hackPresenceCount">🟢 현재 동접 확인 중…</b>'
    + '<span class="hp-names" id="hackPresenceNames"></span><span class="hp-meta" id="hackPresenceMeta"></span>';
  const head = sheet.querySelector('.hack-head');
  if (head) head.insertAdjacentElement('afterend', bar); else sheet.insertBefore(bar, sheet.firstChild);
  PRESENCE.render();
}
function renderHackRaidDropsV37() {
  const wrap = $('hackRaidDropList'); if (!wrap) return;
  wrap.innerHTML = HACK_RAID_KEYS_V37.map((k) => {
    const d = RAID_DEFS[k], sp = d ? FISH_MAP[d.dropFish] : null; if (!d) return '';
    const m = sp ? rarityMeta(sp.rarity) : null;
    return '<div class="hack-drop-row">' + d.emoji + '<div><b>' + esc(d.name) + '</b><br><small>→ ' + (sp ? rarityBadge(sp.rarity, 'mini') + ' ' + esc(sp.name) : '드랍 없음') + (sp ? ' · ' + fmt(sp.price) + '🪙' : '') + '</small></div></div>';
  }).join('');
}
function updateHackRaidStatusV37() {
  const chip = $('hackRaidActiveChip'), msg = $('hackRaidMsg');
  if (!chip) return;
  const on = (typeof RAID !== 'undefined' && RAID.active && RAID.def);
  if (on) {
    const rem = Math.max(0, Math.ceil((RAID.endsAt - Date.now()) / 1000));
    const pct = Math.round(clamp(RAID.hp / Math.max(1, RAID.maxHp) * 100, 0, 100));
    chip.textContent = RAID.def.emoji + ' ' + RAID.def.name + ' 진행 중 · HP ' + pct + '% · ' + rem + '초';
    if (msg) msg.textContent = RAID.def.emoji + ' ' + RAID.def.name + ' — 공동 HP ' + fmt(Math.max(0, RAID.hp)) + ' / ' + fmt(RAID.maxHp) + ' · 참전 ' + Object.keys(RAID.ledger || {}).length + '명 · 처치 시 ' + (FISH_MAP[RAID.def.dropFish] ? FISH_MAP[RAID.def.dropFish].name + ' 드랍' : '보상 지급');
  } else {
    chip.textContent = '진행 중 레이드 없음';
    if (msg) msg.textContent = '신화 레이드를 시작하면 3·2·1 카운트다운 후 접속한 모든 어부의 바다에 강림해요. (☢ 핵 전용)';
  }
}
function injectHackRaidTabV37() {
  if (!$('htab-mythraid')) {
    const tabs = document.querySelector('#hackModal .hack-tabs');
    const sheet = document.querySelector('#hackModal .hack-sheet');
    if (!tabs || !sheet) return;
    const b = document.createElement('button');
    b.className = 'hack-tab'; b.type = 'button'; b.dataset.htab = 'mythraid'; b.textContent = '🐉 신화 레이드';
    b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('mythraid'); });
    tabs.appendChild(b);
    const sec = document.createElement('section'); sec.className = 'hack-pane'; sec.id = 'htab-mythraid';
    const cards = HACK_RAID_KEYS_V37.map((k) => {
      const d = RAID_DEFS[k], sp = d ? FISH_MAP[d.dropFish] : null; if (!d) return '';
      return '<button type="button" class="hack-raid-btn ' + esc(k) + '" data-hackraid="' + esc(k) + '">' + d.emoji + ' ' + esc(d.name) + ' 레이드 시작<small>HP ' + fmt(d.maxHp) + ' · ' + Math.round(d.duration / 1000) + '초 · 전섭 동시 등장' + (sp ? ' · 드랍: ' + esc(sp.name) : '') + '</small></button>';
    }).join('');
    sec.innerHTML = '<div class="hack-title">🐉 신화 레이드 <small>☢ 핵 전용 — 라이트 패널에는 없어요 · 전섭 동시 강림 · 처치 참전 시 희귀 물고기 드랍!</small></div>'
      + '<div class="hack-card"><div class="hack-raid-grid">' + cards + '</div>'
      + '<div class="hack-row" style="margin-top:9px"><button type="button" class="hack-btn danger" id="hackRaidAbort">⏹ 진행 중 레이드 즉시 종료</button><span class="hack-chip" id="hackRaidActiveChip">진행 중 레이드 없음</span></div>'
      + '<p class="hack-note" id="hackRaidMsg" role="status" aria-live="polite">신화 레이드를 시작하면 3·2·1 카운트다운 후 접속한 모든 어부의 바다에 강림해요. (☢ 핵 전용)</p></div>'
      + '<div class="hack-title">💎 레이드 드랍 도감 <small>처치에 참전(딜 1 이상)하면 희귀 물고기가 보관함으로 들어와요</small></div>'
      + '<div class="hack-card"><div class="hack-drop-list" id="hackRaidDropList"></div></div>';
    sheet.appendChild(sec);
    sec.querySelectorAll('[data-hackraid]').forEach((btn) => btn.addEventListener('click', () => {
      try { Sound.unlock(); } catch (e) {}
      const k = btn.dataset.hackraid;
      try { adminStartGlobalRaid(k); } catch (e) { console.warn('[v3.7] raid start', e); }
      updateHackRaidStatusV37();
    }));
    const ab = $('hackRaidAbort');
    if (ab) ab.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} if (typeof adminAbortGlobalRaid === 'function') adminAbortGlobalRaid(); updateHackRaidStatusV37(); });
    renderHackRaidDropsV37();
    updateHackRaidStatusV37();
    /* switchHackTab이 새 탭을 받도록 래핑 (다른 래퍼 사이에 끼지 않게 현재 함수를 감싼다) */
    const _orig = window.switchHackTab;
    if (_orig && !_orig._mythraid) {
      const wrapped = function (tab) {
        if (tab === 'mythraid') {
          HACK.tab = 'mythraid';
          document.querySelectorAll('.hack-tab').forEach((x) => x.classList.toggle('on', x.dataset.htab === 'mythraid'));
          document.querySelectorAll('.hack-pane').forEach((p) => p.classList.toggle('on', p.id === 'htab-mythraid'));
          try { if (typeof restoreLightPanesToAdmin === 'function') restoreLightPanesToAdmin(); } catch (e) {}
          updateHackRaidStatusV37();
          return;
        }
        return _orig.apply(this, arguments);
      };
      wrapped._mythraid = true;
      window.switchHackTab = wrapped;
    }
  }
  if (!HACK_V37.statusTimer) {
    HACK_V37.statusTimer = setInterval(() => {
      try { if (isHackOpen() && HACK.tab === 'mythraid') updateHackRaidStatusV37(); } catch (e) {}
    }, 500);
  }
}
function initV37() {
  if (HACK_V37.inited) return; HACK_V37.inited = true;
  try { injectPresenceBarV37(); } catch (e) { console.warn('[v3.7] presence bar', e); }
  try { injectHackRaidTabV37(); } catch (e) { console.warn('[v3.7] raid tab', e); }
  try {
    if (typeof syncHackProbUI === 'function' && !syncHackProbUI._v37) {
      const _origSyncProb = syncHackProbUI;
      const wrappedSyncProb = function () { const r = _origSyncProb.apply(this, arguments); try { fixCountLabelsV37(); } catch (e) {} return r; };
      wrappedSyncProb._v37 = true;
      window.syncHackProbUI = syncHackProbUI = wrappedSyncProb;
    }
    fixCountLabelsV37();
  } catch (e) {}
  try { PRESENCE.init(); } catch (e) { console.warn('[v3.7] presence init', e); }
  /* 핵 패널을 열면 즉시 동접자 새로고침 */
  try {
    if (typeof openHackModal === 'function' && !openHackModal._v37) {
      const _origOpen = openHackModal;
      const wrappedOpen = function () {
        const r = _origOpen.apply(this, arguments);
        try { if (!$('hackPresenceBar')) injectPresenceBarV37(); if (!$('htab-mythraid')) injectHackRaidTabV37(); fixCountLabelsV37(); PRESENCE.beat(true); PRESENCE.refresh(); updateHackRaidStatusV37(); } catch (e) {}
        return r;
      };
      wrappedOpen._v37 = true;
      window.openHackModal = openHackModal = wrappedOpen;
    }
  } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { initV37(); } catch (e) {} });
else initV37();
