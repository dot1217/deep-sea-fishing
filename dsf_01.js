'use strict';

/* ============================================================
   전설의 심해 낚시 — 데이터 · 세이브 · 등급 체계
   ============================================================ */
'use strict';

const APP_VERSION = '3.7.0';
const SAVE_KEY = 'dsf_save_v1';
const ADMIN_KEY = 'dsf_admin_v1';
const START_COINS = 180;

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const nowMs = () => Date.now();
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('ko-KR');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtKg(kg) {
  if (kg < 1) return kg.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  if (kg < 100) return kg.toFixed(1).replace(/\.0$/, '');
  return fmt(kg);
}
function timeLeft(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s + '초';
}
function clone(obj) { try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return null; } }

/* ---------------- 등급 체계 (계훔 감성 7단계) ---------------- */
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic', 'divine', 'cosmic', 'celestial', 'eternal', 'omega', 'boss'];
const RARITY = {
  common: {
    label: '일반', short: '일반', en: 'COMMON', color: '#cbd8e3', color2: '#7f9aae',
    badgeBg: 'linear-gradient(135deg,#f1f7fb,#93a9ba)', ink: '#10202c',
    weight: 50, priceMul: 1, particles: 9, shake: 2, fan: 1, luckPow: 0
  },
  rare: {
    label: '레어', short: '레어', en: 'RARE', color: '#5dd7ff', color2: '#248fd8',
    badgeBg: 'linear-gradient(135deg,#a6f0ff,#238dd6)', ink: '#032033',
    weight: 28, priceMul: 1.8, particles: 18, shake: 4, fan: 2, luckPow: 0.45
  },
  epic: {
    label: '에픽', short: '에픽', en: 'EPIC', color: '#bb7cff', color2: '#6d3be0',
    badgeBg: 'linear-gradient(135deg,#e3c0ff,#7838e6)', ink: '#16032c',
    weight: 14, priceMul: 3.6, particles: 28, shake: 7, fan: 3, luckPow: 0.7
  },
  legendary: {
    label: '전설', short: '전설', en: 'LEGENDARY', color: '#ffbf47', color2: '#f08c10',
    badgeBg: 'linear-gradient(135deg,#fff0a8,#f59e0b 65%,#c96a00)', ink: '#301700',
    weight: 6, priceMul: 8, particles: 44, shake: 11, fan: 4, luckPow: 0.9
  },
  mythic: {
    label: '신화', short: '신화', en: 'MYTHIC', color: '#ff5a92', color2: '#c91652',
    badgeBg: 'linear-gradient(135deg,#ffa3c7,#ff2f73 55%,#b40d47)', ink: '#2a0011',
    weight: 1.7, priceMul: 18, particles: 66, shake: 16, fan: 5, luckPow: 1.1
  },
  divine: {
    label: '디바인', short: '디바인', en: 'DIVINE', color: '#ffe6ff', color2: '#7ce8ff', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#ff7ad9,#ffd166,#7dffb2,#6ee7ff,#b18cff,#ff7ad9)', ink: '#16052a',
    weight: 0.3, priceMul: 45, particles: 92, shake: 23, fan: 6, luckPow: 1.3
  },
  cosmic: {
    label: '코스믹', short: '코스믹', en: 'COSMIC', color: '#7df9ff', color2: '#5b2cff', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#061034,#3a1c9c 28%,#7df9ff 52%,#ff7ad9 76%,#061034)', ink: '#f0fbff',
    weight: 0.12, priceMul: 90, particles: 112, shake: 26, fan: 8, luckPow: 1.45
  },
  celestial: {
    label: '셀레스티얼', short: '셀레스티얼', en: 'CELESTIAL', color: '#ffe9a8', color2: '#9fd8ff', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#fff6cf,#ffd166 30%,#bce7ff 60%,#fff6cf)', ink: '#1e1603',
    weight: 0.05, priceMul: 180, particles: 126, shake: 29, fan: 9, luckPow: 1.55
  },
  eternal: {
    label: '이터널', short: '이터널', en: 'ETERNAL', color: '#c6a4ff', color2: '#7df9ff', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#070718,#3b217f 40%,#c6a4ff 70%,#7df9ff)', ink: '#f4eeff',
    weight: 0.018, priceMul: 360, particles: 142, shake: 32, fan: 10, luckPow: 1.65
  },
  omega: {
    label: '오메가', short: '오메가', en: 'OMEGA', color: '#ff6b85', color2: '#ffd166', rainbow: true,
    badgeBg: 'linear-gradient(110deg,#16000a,#ff2d6f 34%,#ffd166 55%,#7a0018 78%,#16000a)', ink: '#fff5e6',
    weight: 0.006, priceMul: 777, particles: 162, shake: 36, fan: 11, luckPow: 1.8
  },
  boss: {
    label: '보스/시크릿', short: '보스', en: 'BOSS · SECRET', color: '#ff4863', color2: '#69f5ff', secret: true,
    badgeBg: 'linear-gradient(135deg,#3b2508 0%,#a66a15 30%,#150d06 56%,#7c142d 82%,#1a0b13 100%)', ink: '#ffe7ae',
    weight: 0, priceMul: 80, particles: 120, shake: 30, fan: 7, luckPow: 0
  }
};
const CAST_RARITIES = RARITY_ORDER.filter((r) => r !== 'boss');
const HIGH_RARITIES = ['legendary', 'mythic', 'divine', 'cosmic', 'celestial', 'eternal', 'omega'];
const DIVINE_PLUS = ['divine', 'cosmic', 'celestial', 'eternal', 'omega'];
const DEFAULT_RARITY_WEIGHTS = Object.fromEntries(RARITY_ORDER.map((r) => [r, RARITY[r].weight]));
const DEFAULT_RARITY_PRICE = Object.fromEntries(RARITY_ORDER.map((r) => [r, RARITY[r].priceMul]));
const DEFAULT_SPAWN_WEIGHTS = { rare: 8, epic: 20, legendary: 34, mythic: 28, divine: 10, cosmic: 3.5, celestial: 1.6, eternal: 0.7, omega: 0.25 };
const SPAWN_LABELS = {
  rare: '레어 출현', epic: '에픽 출현', legendary: '전설 출현', mythic: '신화 스폰', divine: '디바인 강림',
  cosmic: '코스믹 강림', celestial: '셀레스티얼 강림', eternal: '이터널 강림', omega: '오메가 강림', boss: '보스/시크릿 강림'
};

/* ---------------- v3.0 전섭 모드 (Supabase abuse.modes 로 동기화) ---------------- */
const MODE_DEFS = [
  { key: 'disco', icon: '🪩', name: '디스코 모드', desc: '무지개 조명·스트로브·비트 흔들림' },
  { key: 'rainbow', icon: '🌈', name: '무지개 파티', desc: '오로라·무지개 물결·채도 폭발' },
  { key: 'zerog', icon: '🪐', name: '무중력(우주)', desc: '기포·물고기 역중력 부유 + 별빛' },
  { key: 'turbo', icon: '⚡', name: '터보 2배속 광란', desc: '유영·스폰 속도 2배 폭주' },
  { key: 'goldenrain', icon: '🌧️', name: '황금 코인 비', desc: '화면 가득 코인 파티클 + 판매 ×2' },
  { key: 'snow', icon: '❄️', name: '눈보라', desc: '눈보라·서리 결정' },
  { key: 'thunder', icon: '⛈️', name: '번개 폭풍', desc: '천둥 번개·폭우' },
  { key: 'matrix', icon: '👾', name: '매트릭스(해커)', desc: '초록 코드 비 + CRT 감성' },
  { key: 'mirror', icon: '🔄', name: '거울(좌우반전)', desc: '바다 장면 좌우 반전' },
  { key: 'giant', icon: '🦣', name: '거대 물고기', desc: '출현어 크기 ×1.8' }
];
const MODE_KEYS = MODE_DEFS.map((d) => d.key);
function normalizeModes(m) { const out = {}; MODE_KEYS.forEach((k) => { out[k] = !!(m && m[k]); }); return out; }
function modesSnapshot() { return (typeof ABUSE !== 'undefined' && ABUSE && ABUSE.modes) ? ABUSE.modes : normalizeModes((typeof ADMIN !== 'undefined' && ADMIN && ADMIN.modes) || {}); }
function modeOn(k) { const ms = modesSnapshot(); return !!ms[k]; }
function highRarityLabel(r) { return rarityMeta(r).label; }
function isDivinePlus(r) { return DIVINE_PLUS.includes(r); }
function rarityMeta(r) { return RARITY[r] || RARITY.common; }
function rarityBadge(r, extra) {
  const m = rarityMeta(r);
  const cls = 'rbadge r-' + r + (extra ? ' ' + extra : '');
  return '<span class="' + cls + '">' + esc(m.label) + '</span>';
}
function rarityCssVars(r) {
  const m = rarityMeta(r);
  return '--rc:' + m.color + ';--rc2:' + m.color2 + ';';
}

/* ---------------- 수심 구역 ---------------- */
const ZONES = [
  { id: 0, name: '햇살 바다', sub: '반짝이는 표층', from: 0, to: 50, f0: 0, f1: 0.12, top: '#31bfda', mid: '#1594bd', bot: '#0d6c94' },
  { id: 1, name: '황혼 바다', sub: '빛이 흐려지는 중층', from: 50, to: 200, f0: 0.12, f1: 0.33, top: '#0f6b92', mid: '#0b4b75', bot: '#082e52' },
  { id: 2, name: '캄캄 심해', sub: '발광어들의 영역', from: 200, to: 500, f0: 0.33, f1: 0.59, top: '#082e52', mid: '#051f3e', bot: '#03132a' },
  { id: 3, name: '심연 해구', sub: '전설이 잠든 심연', from: 500, to: 1200, f0: 0.59, f1: 1, top: '#04152a', mid: '#020b19', bot: '#01050c' }
];
const DEPTH_STOPS = [0, 50, 200, 500, 1200];
const DEPTH_FRACS = [0, 0.12, 0.33, 0.59, 1];
function zoneAtDepth(d) { return d <= 50 ? 0 : d <= 200 ? 1 : d <= 500 ? 2 : 3; }
function zoneName(d) { return ZONES[zoneAtDepth(d)].name; }
function depthFrac(d) {
  d = clamp(d, 0, 1200);
  for (let i = 1; i < DEPTH_STOPS.length; i++) {
    if (d <= DEPTH_STOPS[i]) {
      const t = (d - DEPTH_STOPS[i - 1]) / (DEPTH_STOPS[i] - DEPTH_STOPS[i - 1]);
      return DEPTH_FRACS[i - 1] + t * (DEPTH_FRACS[i] - DEPTH_FRACS[i - 1]);
    }
  }
  return 1;
}

/* v3.2 상점 데이터(BOATS·RODS·UPG)는 dsf_00.js에서 먼저 불러옵니다 */

/* ---------------- 어종 도감 34종 ---------------- */
const FISH = [
  /* ── 0–50m · 햇살 바다 ── */
  { id: 'godeungeo', name: '고등어', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [25, 45], kg: [0.3, 1.4], price: 32, strength: 0.72, speed: 0.95, c1: '#2f8fc4', c2: '#c9efff', stripes: true, desc: '햇살 바다의 영원한 스테디셀러. 떼로 몰려다니며 입질이 빠르다.' },
  { id: 'jeongaengi', name: '전갱이', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [18, 34], kg: [0.2, 0.8], price: 28, strength: 0.66, speed: 1.0, c1: '#4f86bd', c2: '#e8f7ff', stripes: true, desc: '작고 날렵한 은빛 친구. 처음 낚싯대를 잡은 날 가장 먼저 만난다.' },
  { id: 'nongeo', name: '농어', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [35, 75], kg: [1.0, 4.5], price: 48, strength: 0.86, speed: 1.02, c1: '#3b7e70', c2: '#dcf7ea', desc: '강가와 바다를 오가는 힘 좋은 사냥꾼. 은빛 옆줄이 트레이드마크.' },
  { id: 'samchi', name: '삼치', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [45, 90], kg: [1.0, 5.0], price: 55, strength: 0.92, speed: 1.12, c1: '#557996', c2: '#eaf3fa', stripes: true, desc: '물살을 가르는 긴 몸. 날카로운 이빨과 빠른 돌진을 조심하자.' },

  /* ── 50–200m · 황혼 바다 ── */
  { id: 'chamdom', name: '참돔', shape: 'fish', rarity: 'rare', zone: 0, depth: [0, 50], cm: [35, 70], kg: [1.2, 5.5], price: 120, strength: 1.02, speed: 1.12, c1: '#ff5b5b', c2: '#ffe3ae', desc: '붉은빛 왕관을 쓴 바다의 귀족. 황혼이 시작되는 수심에서 자주 보인다.' },
  { id: 'hwangdara', name: '황다랑어', shape: 'fish', rarity: 'rare', zone: 0, depth: [0, 50], cm: [80, 160], kg: [10, 45], price: 170, strength: 1.18, speed: 1.25, c1: '#ffc83d', c2: '#315ba8', desc: '노란 지느러미가 번쩍이는 대형 참치. 한 번 걸리면 거친 돌진이 온다.' },
  { id: 'bangeo', name: '방어', shape: 'fish', rarity: 'rare', zone: 1, depth: [50, 200], cm: [50, 100], kg: [3, 14], price: 110, strength: 1.05, speed: 1.12, c1: '#3e7e9e', c2: '#dcf0fa', stripes: true, desc: '겨울 바다의 힘쎈 미식가. 황혼 바다 입구에서 힘찬 헤엄을 보여준다.' },
  { id: 'dotdom', name: '돗돔', shape: 'fish', rarity: 'rare', zone: 1, depth: [50, 200], cm: [70, 140], kg: [12, 55], price: 180, strength: 1.24, speed: 1.12, c1: '#9a4d48', c2: '#f4c1a2', desc: '어두운 바위틈에 숨어사는 대물. 묵직한 무게로 팔에 무리를 준다.' },
  { id: 'mansae', name: '만새기', shape: 'fish', rarity: 'rare', zone: 1, depth: [50, 200], cm: [90, 170], kg: [10, 35], price: 160, strength: 1.2, speed: 1.22, c1: '#56738d', c2: '#e8f1f8', desc: '이마가 둥근 기묘한 모험가. 먼 바다까지 따라나서는 여행자다.' },
  { id: 'simhaehaepari', name: '심해 해파리', shape: 'jelly', rarity: 'rare', zone: 2, depth: [200, 500], cm: [30, 90], kg: [2, 10], price: 140, strength: 0.95, speed: 0.9, c1: '#8ee6ff', c2: '#ff9de0', desc: '은은한 발광으로 어둠을 밝히는 해파리. 텐션이 낮고 다루기 쉽다.' },

  /* ── 200–500m · 캄캄 심해 ── */
  { id: 'gwisasang', name: '귀상어', shape: 'shark', rarity: 'epic', zone: 1, depth: [50, 200], cm: [180, 320], kg: [60, 180], price: 340, strength: 1.42, speed: 1.26, c1: '#7a8b9c', c2: '#dde8ef', desc: '망치 모양 머리로 전자기를 감지하는 사냥꾼. 황혼 바다의 포식자.' },
  { id: 'daewangojing', name: '대왕오징어', shape: 'squid', rarity: 'epic', zone: 1, depth: [50, 200], cm: [120, 260], kg: [15, 60], price: 310, strength: 1.36, speed: 1.35, c1: '#c46a6a', c2: '#ffe0d8', desc: '거대한 눈과 긴 다리를 가진 심해의 유령. 물을 뿜으며 순간적으로 튄다.' },
  { id: 'sangalchi', name: '산갈치', shape: 'oarfish', rarity: 'epic', zone: 1, depth: [50, 200], cm: [250, 500], kg: [8, 30], price: 360, strength: 1.3, speed: 1.2, c1: '#c3d1e1', c2: '#ff6470', desc: '은빛 리본처럼 긴 몸에 붉은 볏. 전설 속 바다뱀의 모델이 된 어종.' },
  { id: 'chorongagui', name: '초롱아귀', shape: 'angler', rarity: 'epic', zone: 2, depth: [200, 500], cm: [30, 75], kg: [1.5, 9], price: 320, strength: 1.32, speed: 1.05, c1: '#2c334f', c2: '#ffdd6b', desc: '머리끝 초롱에 미끼를 달고 기다리는 심해의 함정꾼.' },
  { id: 'yuryeongsang', name: '유령상어', shape: 'shark', rarity: 'epic', zone: 2, depth: [200, 500], cm: [150, 260], kg: [40, 110], price: 380, strength: 1.44, speed: 1.25, c1: '#bfe8f4', c2: '#4c7f99', glow: true, desc: '창백한 발광 피부로 어둠을 스치는 유령 같은 상어.' },
  { id: 'blackagui', name: '블랙 아귀', shape: 'angler', rarity: 'epic', zone: 2, depth: [200, 500], cm: [50, 120], kg: [5, 25], price: 360, strength: 1.38, speed: 1.08, c1: '#141a2e', c2: '#ff5a7a', desc: '칠흑 같은 몸에 붉은 초롱. 캄캄 심해에서 가장 흉측한 미소를 짓는다.' },
  { id: 'megamouth', name: '메가마우스 상어', shape: 'shark', rarity: 'epic', zone: 2, depth: [200, 500], cm: [250, 420], kg: [80, 250], price: 430, strength: 1.48, speed: 1.18, c1: '#4d5c72', c2: '#c5d4e2', desc: '거대한 입을 활짝 벌려 플랑크톤을 거르는 온순한 거인.' },
  { id: 'coelacanth', name: '실러캔스', shape: 'fish', rarity: 'legendary', zone: 2, depth: [200, 500], cm: [120, 190], kg: [35, 90], price: 780, strength: 1.58, speed: 1.28, c1: '#3b5e86', c2: '#f6d489', desc: '4억 년의 세월을 건너온 살아있는 화석. 푸른 비늘에 금빛 지느러미.' },
  { id: 'vampire', name: '흡혈오징어', shape: 'squid', rarity: 'legendary', zone: 2, depth: [200, 500], cm: [90, 180], kg: [15, 50], price: 720, strength: 1.56, speed: 1.4, c1: '#b51d3b', c2: '#ff9aa8', desc: '검붉은 망토를 두른 심해의 흡혈귀. 빛을 싫어해 더 깊은 곳으로 숨는다.' },

  /* ── 500–1200m · 심연 해구 ── */
  { id: 'abysslung', name: '심연 폐어', shape: 'fish', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [150, 260], kg: [50, 140], price: 880, strength: 1.64, speed: 1.28, c1: '#405770', c2: '#e7c27a', desc: '심연의 공기를 삼켜 버린 고대 폐어. 묵직한 몸으로 끈질기게 버틴다.' },
  { id: 'ancientturtle', name: '고대 바다거북', shape: 'turtle', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [120, 220], kg: [80, 250], price: 920, strength: 1.6, speed: 1.1, c1: '#4b8064', c2: '#e2d6a0', desc: '등껍질에 천 년의 흔적이 새겨진 바다거북. 느리지만 절대 놓치지 않는다.' },
  { id: 'abyssaljelly', name: '심연 별해파리', shape: 'jelly', rarity: 'epic', zone: 3, depth: [500, 1200], cm: [80, 160], kg: [8, 25], price: 420, strength: 1.2, speed: 0.95, c1: '#7b8bff', c2: '#ff7ae0', glow: true, desc: '심연 한가운데서 별처럼 빛나는 해파리. 촉수를 따라 보랏빛이 흐른다.' },
  { id: 'crownangler', name: '왕관 아귀', shape: 'angler', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [80, 150], kg: [15, 55], price: 820, strength: 1.62, speed: 1.15, c1: '#342044', c2: '#ffd166', desc: '머리 위 초롱이 왕관처럼 빛나는 심연의 군주. 이빨이 세 겹이다.' },
  { id: 'blacksmog', name: '블랙 스모그 상어', shape: 'shark', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [300, 500], kg: [150, 400], price: 980, strength: 1.72, speed: 1.34, c1: '#1d1f2b', c2: '#7fd7ff', glow: true, desc: '검은 연기 같은 몸에서 푸른 빛을 내뿜는 심연의 추적자.' },
  { id: 'starlightwhale', name: '별빛 고래', shape: 'whale', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [900, 1500], kg: [800, 2200], price: 2300, strength: 1.9, speed: 1.25, c1: '#2b3a8f', c2: '#b6a4ff', glow: true, desc: '몸 곳곳에 별자리가 반짝이는 신화의 고래. 노래 한 곡에 바다가 울린다.' },
  { id: 'atlasoct', name: '아틀라스 문어', shape: 'octopus', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [300, 600], kg: [120, 400], price: 2100, strength: 1.9, speed: 1.32, c1: '#7b3a5c', c2: '#ffd2a8', desc: '여덟 팔로 바다의 무게를 떠받든다는 심연의 문어.' },
  { id: 'crownjelly', name: '심해의 왕관 해파리', shape: 'jelly', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [120, 240], kg: [15, 45], price: 2400, strength: 1.8, speed: 0.98, c1: '#ff5fc7', c2: '#ffe4fb', glow: true, desc: '분홍빛 왕관을 쓴 신화의 해파리. 닿으면 환상 같은 빛이 퍼진다.' },
  { id: 'prismwhale', name: '프리즘 고래', shape: 'whale', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [1200, 2000], kg: [1500, 4200], price: 6500, strength: 2.14, speed: 1.36, c1: '#8c6cff', c2: '#71f5ff', glow: true, rainbow: true, desc: '빛을 일곱 갈래로 갈라 등에 얹은 디바인 고래. 출현 자체가 기적이다.' },
  { id: 'starturtle', name: '별을 삼킨 거북', shape: 'turtle', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [280, 460], kg: [400, 1100], price: 7200, strength: 2.1, speed: 1.18, c1: '#5f4ed6', c2: '#9fffe0', glow: true, rainbow: true, desc: '등껍질 안에 작은 은하를 품은 디바인 바다거북. 별빛이 껍질 사이로 흘러나온다.' },

  /* ══════════ v3.0 신규 어종 대확장 (34종 → 85종) ══════════ */
  /* ── 일반 +3 ── */
  { id: 'myeolchi', name: '멸치', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [8, 15], kg: [0.01, 0.05], price: 14, strength: 0.5, speed: 1.28, c1: '#8fd3e8', c2: '#f4fbff', stripes: true, desc: '떼지어 은빛 소나기를 만드는 작은 친구. 작지만 입질은 누구보다 빠르다.' },
  { id: 'godomari', name: '도다리', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [20, 38], kg: [0.3, 1.2], price: 34, strength: 0.7, speed: 0.92, c1: '#8a7a55', c2: '#f3e3b5', desc: '바닥에 납작 엎드려 모래를 살펴보는 얼룩무늬 도다리.' },
  { id: 'borimyeol', name: '보리멸', shape: 'fish', rarity: 'common', zone: 0, depth: [0, 50], cm: [15, 28], kg: [0.1, 0.4], price: 26, strength: 0.68, speed: 1.12, c1: '#c9c2a0', c2: '#fbf6dc', desc: '모래톱 위를 유유히 활보하는 노란 은빛 물고기.' },

  /* ── 레어 +5 ── */
  { id: 'yeolgi', name: '열기', shape: 'fish', rarity: 'rare', zone: 0, depth: [0, 50], cm: [25, 50], kg: [0.8, 3.0], price: 125, strength: 1.0, speed: 1.18, c1: '#e05a2b', c2: '#ffd9a8', desc: '불꽃처럼 붉은 물결무늬. 낚시꾼들이 가장 좋아하는 손맛의 대명사.' },
  { id: 'jindom', name: '진돔', shape: 'fish', rarity: 'rare', zone: 0, depth: [0, 50], cm: [30, 55], kg: [1.0, 4.5], price: 135, strength: 1.04, speed: 1.1, c1: '#b84a6a', c2: '#ffd6e2', desc: '분홍빛 비늘을 가진 동해의 사랑받는 어종.' },
  { id: 'eundaegu', name: '은대구', shape: 'fish', rarity: 'rare', zone: 1, depth: [50, 200], cm: [50, 100], kg: [2, 12], price: 150, strength: 1.1, speed: 1.08, c1: '#9fb4c4', c2: '#f2f8fc', stripes: true, desc: '우윳빛 은빛 몸집으로 깊은 바다를 유영하는 대구의 친척.' },
  { id: 'hongeo', name: '홍어', shape: 'ray', rarity: 'rare', zone: 1, depth: [50, 200], cm: [60, 140], kg: [5, 30], price: 165, strength: 1.15, speed: 1.0, c1: '#6a4a3a', c2: '#e8c89a', desc: '넓은 날개를 느리게 파닥이며 모래 위를 나는 가오리과의 어종.' },
  { id: 'seahorse', name: '해마', shape: 'seahorse', rarity: 'rare', zone: 1, depth: [50, 200], cm: [10, 28], kg: [0.05, 0.3], price: 145, strength: 0.85, speed: 0.9, c1: '#ffb347', c2: '#fff0c4', desc: '갈색 꼬리를 해초에 감고 떠도는 황금빛 해마.' },

  /* ── 에픽 +5 ── */
  { id: 'kwangta', name: '대왕 만타가오리', shape: 'ray', rarity: 'epic', zone: 2, depth: [200, 500], cm: [200, 420], kg: [80, 300], price: 430, strength: 1.5, speed: 1.2, c1: '#2b4b6e', c2: '#d6ecff', glow: true, desc: '거대한 날개를 펭펭 펼치는 심해의 활공자.' },
  { id: 'hwangjogae', name: '황금 게', shape: 'crab', rarity: 'epic', zone: 1, depth: [50, 200], cm: [20, 45], kg: [0.5, 3], price: 390, strength: 1.3, speed: 0.9, c1: '#ffb02e', c2: '#fff1b8', glow: true, desc: '괴물 금빛 집게를 뽐내는 심해 해저의 장인.' },
  { id: 'jeongijelly', name: '전기 해파리', shape: 'jelly', rarity: 'epic', zone: 2, depth: [200, 500], cm: [40, 110], kg: [3, 14], price: 400, strength: 1.25, speed: 1.08, c1: '#b07dff', c2: '#ffe86b', glow: true, desc: '촉수마다 보랏빛 전기가 흐르는 해파리.' },
  { id: 'geomulsan', name: '검불 산갈치', shape: 'oarfish', rarity: 'epic', zone: 2, depth: [200, 500], cm: [300, 560], kg: [12, 45], price: 450, strength: 1.35, speed: 1.26, c1: '#5b6ee1', c2: '#ff9ad5', glow: true, desc: '검붉은 볏과 보랏빛 비늘을 가진 산갈치의 비밀 변종.' },
  { id: 'yongkkori', name: '용꼬리 상어', shape: 'shark', rarity: 'epic', zone: 2, depth: [200, 500], cm: [220, 380], kg: [70, 220], price: 470, strength: 1.5, speed: 1.3, c1: '#1f6f78', c2: '#9fffe8', glow: true, desc: '꼬리 지느러미가 용의 꼬리처럼 갈라진 전설의 사냥꾼.' },

  /* ── 전설 +5 ── */
  { id: 'yongkkoi', name: '용의 비늘 잉어', shape: 'fish', rarity: 'legendary', zone: 2, depth: [200, 500], cm: [150, 260], kg: [60, 160], price: 860, strength: 1.6, speed: 1.25, c1: '#ff6b3d', c2: '#ffe9a0', glow: true, desc: '비늘 하나하나가 용의 갑옷처럼 빛나는 잉어.' },
  { id: 'simhaeyong', name: '심해 용', shape: 'dragon', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [400, 800], kg: [300, 900], price: 980, strength: 1.75, speed: 1.35, c1: '#1b6b8f', c2: '#8fffe6', glow: true, desc: '심연 해구를 금빛 촉수로 가르는 등 푸른 바다 용.' },
  { id: 'hwangbogeo', name: '황금 복어', shape: 'fish', rarity: 'legendary', zone: 2, depth: [200, 500], cm: [30, 70], kg: [2, 9], price: 900, strength: 1.56, speed: 1.05, c1: '#ffcf3d', c2: '#fff6c8', glow: true, golden: true, desc: '분홍빛으로 다이아몬드처럼 반짝이는 황금 복어.' },
  { id: 'byeolmun', name: '별의 문어', shape: 'octopus', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [180, 360], kg: [60, 220], price: 940, strength: 1.68, speed: 1.22, c1: '#4a3b8f', c2: '#ffd9a0', glow: true, desc: '여덟 팔 끝마다 별이 빛나는 심해의 별 관측자.' },
  { id: 'eunbitseahorse', name: '은빛 해마 황제', shape: 'seahorse', rarity: 'legendary', zone: 3, depth: [500, 1200], cm: [40, 90], kg: [5, 22], price: 920, strength: 1.6, speed: 1.15, c1: '#d9ecff', c2: '#7cc8ff', glow: true, desc: '은빛 왕관을 쓴 해마들의 황제. 심연의 물결을 조용히 다스린다.' },

  /* ── 신화 +3 ── */
  { id: 'hwayeomwhale', name: '화염 고래', shape: 'whale', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [1000, 1700], kg: [1200, 3000], price: 2650, strength: 1.95, speed: 1.3, c1: '#ff5a2a', c2: '#ffe58a', glow: true, desc: '몸에서 타오르는 불꽃이 물속에서도 꺼지지 않는 전설의 고래.' },
  { id: 'thundereel', name: '천둥 번개 장어', shape: 'oarfish', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [500, 900], kg: [60, 200], price: 2500, strength: 1.92, speed: 1.5, c1: '#4636a8', c2: '#8df9ff', glow: true, desc: '천둥이 칠 때마다 몸이 번쩍이는 번개 장어.' },
  { id: 'moonjelly', name: '달빛 해파리 여왕', shape: 'jelly', rarity: 'mythic', zone: 3, depth: [500, 1200], cm: [140, 260], kg: [20, 60], price: 2450, strength: 1.85, speed: 1.0, c1: '#dfe6ff', c2: '#9fb8ff', glow: true, desc: '달빛을 잔뜩 머금은 은색 우산을 펼치는 해파리 여왕.' },

  /* ── 디바인 +10 (총 12종) ── */
  { id: 'seonghwa', name: '성화 고래', shape: 'whale', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [1100, 1900], kg: [1300, 3800], price: 7800, strength: 2.15, speed: 1.3, c1: '#ffb347', c2: '#ff7ad9', glow: true, rainbow: true, desc: '하늘의 불꽃으로 몸을 가꾸는 디바인 고래. 지느러미 끝마다 성화가 핀다.' },
  { id: 'eunhakraken', name: '은하 심장 문어', shape: 'octopus', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [360, 680], kg: [200, 600], price: 7500, strength: 2.16, speed: 1.3, c1: '#3a1c8f', c2: '#7df9ff', glow: true, rainbow: true, desc: '팔 한가운데에 작은 은하를 품은 디바인 문어.' },
  { id: 'cheonrang', name: '천랑 상어', shape: 'shark', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [420, 780], kg: [300, 900], price: 7900, strength: 2.2, speed: 1.4, c1: '#1f3d9c', c2: '#c9f4ff', glow: true, rainbow: true, desc: '하늘을 나는 늑대의 이름을 얻은 별빛 상어. 심연을 유영한다.' },
  { id: 'yonghwangkoi', name: '용왕의 황금 잉어', shape: 'fish', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [220, 420], kg: [120, 360], price: 7600, strength: 2.12, speed: 1.3, c1: '#ffd166', c2: '#fff6c8', glow: true, rainbow: true, desc: '용문을 넘은 잉어가 황금빛 용왕이 되는 중이라는 디바인 어종.' },
  { id: 'taeyangturtle', name: '태양을 삼킨 거북', shape: 'turtle', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [380, 620], kg: [600, 1500], price: 8000, strength: 2.14, speed: 1.2, c1: '#ff8a3d', c2: '#ffe58a', glow: true, rainbow: true, desc: '등껍질 안에 식지 않는 작은 태양을 품은 디바인 거북.' },
  { id: 'byeolbisquid', name: '별의 비 오징어', shape: 'squid', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [260, 520], kg: [100, 320], price: 7700, strength: 2.16, speed: 1.42, c1: '#6a4bff', c2: '#ffb3f0', glow: true, rainbow: true, desc: '촉수 끝마다 별가루가 떨어지는 디바인 오징어.' },
  { id: 'seonggyejelly', name: '성계의 해파리', shape: 'jelly', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [180, 320], kg: [40, 110], price: 7400, strength: 2.05, speed: 1.05, c1: '#ff9de0', c2: '#9df9ff', glow: true, rainbow: true, desc: '별자리를 수놓은 우산을 펼치면 바다 전체가 환하게 빛난다.' },
  { id: 'yongmunsoho', name: '용문의 수호룡', shape: 'dragon', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [600, 1100], kg: [900, 2600], price: 8200, strength: 2.24, speed: 1.36, c1: '#2b6cff', c2: '#ffe08a', glow: true, rainbow: true, desc: '용문을 지키는 하늘의 수호룡. 지나간 자리에는 무지개가 남는다.' },
  { id: 'hwanghonoar', name: '황혼의 대왕 산갈치', shape: 'oarfish', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [900, 1500], kg: [80, 260], price: 7600, strength: 2.1, speed: 1.35, c1: '#ff6b8a', c2: '#ffe9a8', glow: true, rainbow: true, desc: '노을빛 리본이 수천 미터 심연을 흐르는 산갈치의 왕.' },
  { id: 'seongjwaha', name: '성좌의 귀상어', shape: 'shark', rarity: 'divine', zone: 3, depth: [500, 1200], cm: [460, 820], kg: [400, 1200], price: 7800, strength: 2.18, speed: 1.3, c1: '#7d8bff', c2: '#fff0c4', glow: true, rainbow: true, desc: '망치 머리에 별자리 지도를 새긴 디바인 귀상어.' },

  /* ── 코스믹 (신규 등급 1) ── */
  { id: 'cosmicwhale', name: '코스믹 고래', shape: 'whale', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [1800, 2800], kg: [3000, 7000], price: 12000, strength: 2.35, speed: 1.4, c1: '#0b1a5c', c2: '#7df9ff', glow: true, rainbow: true, desc: '우주 그 자체를 몸에 두른 코스믹 고래. 별이 그 등 위에서 태어난다.' },
  { id: 'galaxyoct', name: '은하수 문어', shape: 'octopus', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [500, 900], kg: [300, 800], price: 11000, strength: 2.3, speed: 1.35, c1: '#3a0f6e', c2: '#ff7af0', glow: true, rainbow: true, desc: '은하수를 여덟 갈래로 흘려보내는 코스믹 문어.' },
  { id: 'nebulajelly', name: '성운 해파리', shape: 'jelly', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [220, 400], kg: [60, 180], price: 10500, strength: 2.2, speed: 1.1, c1: '#5b2cff', c2: '#ffd9ff', glow: true, rainbow: true, desc: '성운이 피어오르는 우산 아래로 혜성이 흘러내린다.' },
  { id: 'quasarshark', name: '퀘이사 상어', shape: 'shark', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [600, 1100], kg: [700, 2000], price: 11500, strength: 2.36, speed: 1.45, c1: '#101a4a', c2: '#8df9ff', glow: true, rainbow: true, desc: '퀘이사급 빛을 뿜으며 시공간을 가르는 우주 상어.' },
  { id: 'spacetimeoar', name: '시공간 산갈치', shape: 'oarfish', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [1200, 2000], kg: [120, 400], price: 10800, strength: 2.28, speed: 1.5, c1: '#25106a', c2: '#ffb3ff', glow: true, rainbow: true, desc: '몸을 움직일 때마다 시공간이 잠시 휘어지는 리본.' },
  { id: 'bigbangturtle', name: '빅뱅 거북', shape: 'turtle', rarity: 'cosmic', zone: 3, depth: [500, 1200], cm: [700, 1200], kg: [1500, 4200], price: 11800, strength: 2.3, speed: 1.22, c1: '#1a0b4a', c2: '#ffd166', glow: true, rainbow: true, desc: '등껍질 안에서 태초의 폭발이 계속되는 코스믹 거북.' },

  /* ── 셀레스티얼 (신규 등급 2) ── */
  { id: 'celestialdragon', name: '셀레스티얼 드래곤', shape: 'dragon', rarity: 'celestial', zone: 3, depth: [500, 1200], cm: [1000, 1800], kg: [2500, 6000], price: 22000, strength: 2.5, speed: 1.45, c1: '#ffd166', c2: '#bce7ff', glow: true, rainbow: true, desc: '하늘의 성채를 지키는 황금빛 천상룡. 날개짓마다 별이 쏟아진다.' },
  { id: 'heavenserpent', name: '천상의 바다뱀', shape: 'leviathan', rarity: 'celestial', zone: 3, depth: [500, 1200], cm: [1500, 2600], kg: [2000, 5200], price: 20000, strength: 2.48, speed: 1.4, c1: '#dfe9ff', c2: '#ffb347', glow: true, rainbow: true, desc: '구름 위를 기듯 헤엄치는 천상의 바다뱀.' },
  { id: 'archangelray', name: '대천사 만타', shape: 'ray', rarity: 'celestial', zone: 3, depth: [500, 1200], cm: [800, 1400], kg: [900, 2400], price: 19000, strength: 2.42, speed: 1.35, c1: '#fff3c4', c2: '#9fd8ff', glow: true, rainbow: true, desc: '하늘의 날개를 가진 대천사 만타가 빛의 자국을 남긴다.' },
  { id: 'seraphjelly', name: '세라핌 해파리', shape: 'jelly', rarity: 'celestial', zone: 3, depth: [500, 1200], cm: [300, 520], kg: [90, 260], price: 18500, strength: 2.35, speed: 1.12, c1: '#ffe9a8', c2: '#ff9de0', glow: true, rainbow: true, desc: '여섯 겹의 빛날개를 두른 세라핌 해파리.' },
  { id: 'halleywhale', name: '혜성 고래', shape: 'whale', rarity: 'celestial', zone: 3, depth: [500, 1200], cm: [2200, 3400], kg: [4000, 9000], price: 23000, strength: 2.52, speed: 1.42, c1: '#1b2a7a', c2: '#ffe08a', glow: true, rainbow: true, desc: '혜성의 꼬리를 달고 우주를 떠도는 천상의 고래.' },

  /* ── 이터널 (신규 등급 3) ── */
  { id: 'eternalturtle', name: '이터널 우주거북', shape: 'turtle', rarity: 'eternal', zone: 3, depth: [500, 1200], cm: [900, 1500], kg: [2500, 7000], price: 42000, strength: 2.65, speed: 1.25, c1: '#0c0a24', c2: '#7df9ff', glow: true, rainbow: true, desc: '영원의 시간을 등에 지고 우주를 떠도는 이터널 거북.' },
  { id: 'eternalwhale', name: '이터널 심연 고래', shape: 'whale', rarity: 'eternal', zone: 3, depth: [500, 1200], cm: [2600, 4000], kg: [5000, 12000], price: 46000, strength: 2.7, speed: 1.38, c1: '#07071a', c2: '#ff7ad9', glow: true, rainbow: true, desc: '빛조차 잊은 심연에서 영원을 노래하는 이터널 고래.' },
  { id: 'eternalkraken', name: '이터널 크라켄 왕', shape: 'octopus', rarity: 'eternal', zone: 3, depth: [500, 1200], cm: [900, 1600], kg: [1800, 5000], price: 40000, strength: 2.62, speed: 1.3, c1: '#140a2e', c2: '#ffe08a', glow: true, rainbow: true, desc: '영원의 심연을 지배하는 크라켄들의 시조.' },
  { id: 'eternalserpent', name: '이터널 시간의 뱀', shape: 'leviathan', rarity: 'eternal', zone: 3, depth: [500, 1200], cm: [2000, 3400], kg: [3000, 8000], price: 44000, strength: 2.68, speed: 1.48, c1: '#06172e', c2: '#9fffe0', glow: true, rainbow: true, desc: '시간의 고리를 물고 꼬리를 삼킨 영원의 뱀.' },

  /* ── 오메가 (신규 등급 4 · 최종 등급) ── */
  { id: 'omegaleviathan', name: '오메가 리바이어던', shape: 'leviathan', rarity: 'omega', zone: 3, depth: [500, 1200], cm: [3000, 5000], kg: [6000, 15000], price: 90000, strength: 2.95, speed: 1.5, c1: '#0a0014', c2: '#ff4d6d', glow: true, rainbow: true, desc: '모든 바다의 종말을 상징하는 오메가 등급 바다뱀.' },
  { id: 'omegagenesis', name: '오메가 제네시스 고래', shape: 'whale', rarity: 'omega', zone: 3, depth: [500, 1200], cm: [3500, 5500], kg: [8000, 20000], price: 95000, strength: 3.0, speed: 1.42, c1: '#000010', c2: '#ffd166', glow: true, rainbow: true, desc: '새로운 우주의 탄생을 품은 오메가 등급 최고의 고래.' },
  { id: 'omegadragon', name: '오메가 아포칼립스 드래곤', shape: 'dragon', rarity: 'omega', zone: 3, depth: [500, 1200], cm: [2800, 4800], kg: [7000, 18000], price: 100000, strength: 3.05, speed: 1.5, c1: '#05000a', c2: '#ff2d6f', glow: true, rainbow: true, desc: '하늘과 바다의 끝을 한 몸에 담은 오메가 등급 드래곤.' },

  /* ── 특별 출현 & 보스/시크릿 ── */
  { id: 'goldenmack', name: '황금 고등어', shape: 'fish', rarity: 'legendary', zone: 1, depth: [50, 200], cm: [45, 80], kg: [2, 7], price: 650, strength: 1.35, speed: 1.25, c1: '#ffcf3d', c2: '#fff4b8', glow: true, golden: true, castable: false, desc: '황금 물고기 떼에서만 만나는 금빛 고등어. 온몸이 24K로 반짝인다.' },
  { id: 'megalodon', name: '메갈로돈', shape: 'shark', rarity: 'boss', zone: 3, depth: [500, 1200], cm: [700, 1600], kg: [1800, 5500], price: 9000, strength: 2.3, speed: 1.4, c1: '#4e6073', c2: '#bab3a1', glow: true, castable: false, boss: true, bossReward: 4200, desc: '선사시대 바다를 지배한 거대 상어. 협동 레이드로만 쓰러뜨릴 수 있다.' },
  { id: 'kraken', name: '크라켄', shape: 'kraken', rarity: 'boss', zone: 3, depth: [500, 1200], cm: [1200, 2500], kg: [2200, 6500], price: 10000, strength: 2.4, speed: 1.25, c1: '#3a184a', c2: '#ff4466', glow: true, castable: false, boss: true, bossReward: 3600, desc: '심연 해구 전체를 촉수로 감싼 전설의 괴수. 일곱 척의 배를 침몰시켰다고 한다.' },
  { id: 'leviathan', name: '리바이어던', shape: 'leviathan', rarity: 'boss', zone: 3, depth: [500, 1200], cm: [1500, 3000], kg: [2500, 7000], price: 12000, strength: 2.5, speed: 1.35, c1: '#1a3f44', c2: '#ffd063', glow: true, castable: false, boss: true, bossReward: 5200, desc: '바다의 끝에서 태어난 심연의 바다뱀. 뿔에 닿은 물결이 검게 물든다.' },
  { id: 'goldenwhale', name: '황금 고래', shape: 'whale', rarity: 'boss', zone: 3, depth: [500, 1200], cm: [1600, 2800], kg: [3000, 8000], price: 11000, strength: 2.45, speed: 1.22, c1: '#ffc93c', c2: '#fff2b3', glow: true, castable: false, boss: true, bossReward: 6400, desc: '온몸이 황금빛인 보스/시크릿 고래. 쓰러뜨리면 황금 물결이 바다를 덮는다.' },
  { id: 'cosmickraken', name: '코스믹 크라켄', shape: 'kraken', rarity: 'boss', zone: 3, depth: [500, 1200], cm: [1800, 3400], kg: [3500, 9000], price: 22000, strength: 2.6, speed: 1.3, c1: '#1a0b4a', c2: '#7df9ff', glow: true, rainbow: true, castable: false, boss: true, bossReward: 9000, desc: '은하수 촉수를 휘두르는 코스믹 등급의 거대 크라켄. 전섭 레이드로만 쓰러뜨린다.' },
  { id: 'chronoswhale', name: '시간의 고래 크로노스', shape: 'whale', rarity: 'boss', zone: 3, depth: [500, 1200], cm: [2600, 4200], kg: [5000, 12000], price: 26000, strength: 2.7, speed: 1.25, c1: '#0a1238', c2: '#ffd166', glow: true, rainbow: true, castable: false, boss: true, bossReward: 11000, desc: '시간의 강을 헤엄치며 과거와 미래를 오가는 최종 보스 고래.' }
];
const FISH_MAP = Object.fromEntries(FISH.map((f) => [f.id, f]));
const CAST_FISH = FISH.filter((f) => f.castable !== false);

const BOSS_TYPES = ['kraken', 'megalodon', 'leviathan', 'goldenwhale', 'cosmickraken', 'chronoswhale'];
const BOSS_DEPTH = 1020;
/* 🎁 황금 보물상자 — 출현어(SPAWNS) 체계를 그대로 타는 특수 출현어의 가짜 어종 스펙 */
const CHEST_SP = { id: 'treasurechest', name: '황금 보물상자', shape: 'chest', rarity: 'legendary', zone: 1, depth: [110, 420], cm: [60, 90], kg: [20, 60], price: 0, strength: 1.42, speed: 1.22, c1: '#ffcf3d', c2: '#fff4b8', glow: true, castable: false, chest: true, desc: '반짝이는 황금빛 보물상자. 대박 코인이나 강력한 버프 아이템이 들어 있다.' };

/* ---------------- 세이브 / 관리자 기본값 ---------------- */
function randomFisherName() { return '심해어부' + String(Math.floor(Math.random() * 9000) + 1000); }
function defaultSave() {
  return {
    v: 1, coins: START_COINS,
    /* legacy v3.1 이하 업그레이드 기록(참고용 보존) */
    up: { rod: 0, reel: 0, line: 0, boat: 0, bait: 0 },
    /* v3.2 상점 — 보유/장착 배·낚싯대 + 영구 업그레이드 */
    shopV: 2, boat: 'paper', rod: 'branch', boats: ['paper'], rods: ['branch'],
    upg: { luck: 0, reel: 0, size: 0, sell: 0, bite: 0, raid: 0, chest: 0, hold: 0 },
    depthBonus: 0,
    codex: {}, hold: [],
    stats: { catches: 0, totalIncome: 0, maxKg: 0, bestName: '', perfects: 0, snaps: 0, bossKills: 0 },
    name: randomFisherName(), muted: false, aiFriends: false, createdAt: Date.now()
  };
}
function defaultAdmin() {
  return {
    /* 🔐 PIN 평문은 저장하지 않는다 — 라이트/핵 PIN은 Supabase 서버 RPC로만 검증하고 세션 메모리에만 둔다 */
    version: 'v3.7.0 · 🟢 동접자 · 제네시스·앱솔루트 · 신화 레이드',
    logs: [
      { id: 'log-v3.3', date: '2026.12.28', title: 'v3.3 🎰 핵 확률 조작 · 📕 전섭 도감 삭제 · 💥 전섭 모든 기록 초기화!', text: '☢ 핵 패널 🎰 확률 조작 탭(등급 배율 ×0~×1000·실시간 최종 확률 미리보기·프리셋 6종·특정 물고기 확정/부스트·보물상자 확률·전섭 동기화), 🌐 전섭 탭 📕 도감 삭제(코드 인증)·💥 모든 기록 초기화(4단계 관문), 🔄 내 배·낚싯대만 기본으로, 그리고 구버전 세이브는 종이배·나뭇가지로 시작해요!' },
      { id: 'log-v3.2', date: '2026.12.28', title: 'v3.2 🛍 배·낚싯대 상점 · 업그레이드 대개편!', text: '🚤 배 상점 11종(종이배→오메가 노아) · 🎣 낚싯대 상점 12종(나뭇가지→오메가 심연 로드) · ⬆ 영구 업그레이드 8종(Lv.25~30) · 📈 물가 대폭 상향 · 📱 모든 화면 크기에 맞춘 반응형 최적화!' },
      { id: 'log-v3', date: '2026.12.28', title: 'v3.0 ☢ MEGA HACK · 어뷰즈 순서 · 디바인 대확장!', text: '⚡ 어뷰즈 순서 빌더, ☢ 핵 관리자 패널(코인 6번), 🛠 라이트 패널(제목 5번), 디바인 12종 포함 85종 대도감, 코스믹·셀레스티얼·이터널·오메가 등급, 전섭 10종 모드(디스코·무중력·매트릭스 등), 2초 일반 공지가 열렸어요!' },
      { id: 'log-v2', date: '2026.12.27', title: 'v2.0 전섭 라이브 · BGM · 물고기 유영 대수술!', text: '출현어가 진짜 바다 속을 헤엄쳐 다니고, 찌 쪽으로 순간이동 없이 헤엄쳐 와요! 🎵 전섭 BGM 플레이어와 🌐 모든 접속자에게 동시에 터지는 전섭 어드밴즈·공지·코인 선물·출현어·보스 소환이 열렸어요.' },
      { id: 'log-initial', date: '2026.12.26', title: '전설의 심해 낚시 오픈!', text: '수심 1,200m 심연 해구와 34종 어종 도감이 열렸어요. 친구와 같은 바다에서 협동 보스 레이드도 즐겨 보세요!' }
    ],
    noticeEnabled: false, noticeText: '', modes: normalizeModes({}),
    sellMult: 1, luckMax: false, godLine: false, fever: '', infiniteCoins: false, sched: null, eventEndAt: 0, eventName: '', boostEndAt: 0, modeEndAt: 0,
    rarityWeights: { ...DEFAULT_RARITY_WEIGHTS },
    rarityPriceMuls: { ...DEFAULT_RARITY_PRICE }
  };
}
function normalizeShopSave(s) {
  const okBoat = (id) => BOATS.some((b) => b.id === id);
  const okRod = (id) => RODS.some((r) => r.id === id);
  s.boats = Array.isArray(s.boats) ? s.boats.filter(okBoat) : [];
  s.rods = Array.isArray(s.rods) ? s.rods.filter(okRod) : [];
  if (!s.boats.includes('paper')) s.boats.unshift('paper');
  if (!s.rods.includes('branch')) s.rods.unshift('branch');
  if (!okBoat(s.boat) || !s.boats.includes(s.boat)) s.boat = s.boats[0];
  if (!okRod(s.rod) || !s.rods.includes(s.rod)) s.rod = s.rods[0];
  s.upg = Object.assign({}, s.upg || {});
  UPG_ORDER.forEach((k) => { s.upg[k] = clamp(Math.round(Number(s.upg[k]) || 0), 0, UPG[k].max); });
  s.depthBonus = clamp(Math.round(Number(s.depthBonus) || 0), 0, 1200);
  s.shopV = 2;
  return s;
}
/* v3.1 이하 구버전 세이브 → v3.2 상점 마이그레이션 (코인·도감·보관함·설정 100% 보존) */
function migrateShopSave(s, oldUp) {
  const lv = (v, mx) => clamp(parseInt(v, 10) || 0, 0, mx);
  const ob = lv(oldUp.boat, 5), or = lv(oldUp.rod, 5), ore = lv(oldUp.reel, 5), ol = lv(oldUp.line, 4), oba = lv(oldUp.bait, 5);
  const boatMap = [1, 3, 5, 7, 9, 10];   /* 뗏목→나무뗏목 · 어선→고무보트 · 탐험선→모터보트 · 잠수함→탐사선 · 모함→우주전함 · 요새→오메가노아 */
  const rodMap = [0, 2, 4, 6, 8, 10];    /* 대나무→나뭇가지 · 카본→카본 · 딥씨→네온 · 티타늄→빙하 · 작살→코스믹 · 용왕→이터널 */
  /* v3.3: 구버전 만렙이라도 배·낚싯대는 기본 무료 템(종이배·나뭇가지)으로 시작 — 직접 사서 모으게 한다! */
  const bObj = BOATS[0], rObj = RODS[0];
  const lineDepth = [120, 220, 450, 800, 1200][ol] || 120;
  s.boat = bObj.id; s.rod = rObj.id;
  s.boats = [bObj.id];
  s.rods = [rObj.id];
  s.depthBonus = Math.max(0, lineDepth - (bObj.depth + rObj.depth));
  s.upg = {
    luck: Math.min(UPG.luck.max, oba * 2), reel: Math.min(UPG.reel.max, ore * 2), size: 0,
    sell: Math.min(UPG.sell.max, ob * 2), bite: Math.min(UPG.bite.max, oba * 2),
    raid: Math.min(UPG.raid.max, or * 2), chest: 0, hold: 0
  };
  s.shopV = 2; s.migratedV32 = true;
  return normalizeShopSave(s);
}
function loadSave() {
  const base = defaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return base;
    const s = Object.assign(base, data);
    s.up = Object.assign({}, base.up, data.up || {});
    Object.keys(LEGACY_UPG_MAX).forEach((k) => { s.up[k] = clamp(parseInt(s.up[k], 10) || 0, 0, LEGACY_UPG_MAX[k]); });
    s.stats = Object.assign({}, base.stats, data.stats || {});
    s.codex = (data.codex && typeof data.codex === 'object') ? data.codex : {};
    s.hold = Array.isArray(data.hold) ? data.hold.filter((c) => c && FISH_MAP[c.sid]) : [];
    s.coins = Math.max(0, Number(s.coins) || 0);
    s.name = String(s.name || randomFisherName()).slice(0, 10);
    s.muted = !!s.muted; s.aiFriends = !!s.aiFriends;
    if (!data.shopV || Number(data.shopV) < 2) return migrateShopSave(s, data.up || {});
    return normalizeShopSave(s);
  } catch (e) { return base; }
}
function loadAdmin() {
  const base = defaultAdmin();
  const baseVersion = base.version;
  const baseLogs = base.logs.slice();
  try {
    const raw = localStorage.getItem(ADMIN_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return base;
    const a = Object.assign(base, data);
    /* 🔐 예전 버전이 저장해 둔 평문 pin은 즉시 지운다 (이후 검증은 서버 RPC) */
    delete a.pin;
    if (data.pin != null) { try { const cleaned = Object.assign({}, data); delete cleaned.pin; localStorage.setItem(ADMIN_KEY, JSON.stringify(cleaned)); } catch (e) {} }
    a.logs = Array.isArray(data.logs) ? data.logs.filter((x) => x && typeof x === 'object').slice(0, 30) : baseLogs.slice();
    if (!a.logs.some((l) => l && l.id === 'log-v2')) { const v2 = baseLogs.find((l) => l.id === 'log-v2'); if (v2) { a.logs.unshift(v2); a.logs = a.logs.slice(0, 30); } }
    a.rarityWeights = Object.assign({}, DEFAULT_RARITY_WEIGHTS);
    a.rarityPriceMuls = Object.assign({}, DEFAULT_RARITY_PRICE);
    for (const r of RARITY_ORDER) {
      if (data.rarityWeights && isFinite(data.rarityWeights[r])) a.rarityWeights[r] = clamp(Number(data.rarityWeights[r]), 0, 100);
      if (data.rarityPriceMuls && isFinite(data.rarityPriceMuls[r])) a.rarityPriceMuls[r] = clamp(Number(data.rarityPriceMuls[r]), 0, 9999);
    }
    a.rarityWeights.boss = 0;
    if (!a.logs.some((l) => l && l.id === 'log-v3')) { const v3 = baseLogs.find((l) => l.id === 'log-v3'); if (v3) { a.logs.unshift(v3); a.logs = a.logs.slice(0, 30); } }
    if (!a.logs.some((l) => l && l.id === 'log-v3.2')) { const v32 = baseLogs.find((l) => l.id === 'log-v3.2'); if (v32) { a.logs.unshift(v32); a.logs = a.logs.slice(0, 30); } }
    if (!a.logs.some((l) => l && l.id === 'log-v3.3')) { const v33 = baseLogs.find((l) => l.id === 'log-v3.3'); if (v33) { a.logs.unshift(v33); a.logs = a.logs.slice(0, 30); } }
    a.modes = normalizeModes(data.modes);
    a.sellMult = [1, 2, 3, 5, 10, 50, 100].includes(Number(a.sellMult)) ? Number(a.sellMult) : 1;
    a.fever = ['', 'neon', 'storm', 'gold'].includes(a.fever) ? a.fever : '';
    a.luckMax = !!a.luckMax; a.godLine = !!a.godLine; a.infiniteCoins = !!a.infiniteCoins;
    a.noticeEnabled = !!a.noticeEnabled; a.noticeText = String(a.noticeText || '');
    a.version = String(a.version || baseVersion); if (/^v[123]\.[0-6]\./.test(a.version)) a.version = baseVersion; a.noticeEnabled = !!a.noticeEnabled;
    return a;
  } catch (e) { return base; }
}
let state = loadSave();
let ADMIN = loadAdmin();
let ABUSE = {
  luckMax: !!ADMIN.luckMax, sellMult: ADMIN.sellMult || 1, godLine: !!ADMIN.godLine,
  fever: ADMIN.fever || '', infiniteCoins: !!ADMIN.infiniteCoins, modes: normalizeModes(ADMIN.modes)
};
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }
function saveAdmin() { try { const clean = Object.assign({}, ADMIN); delete clean.pin; localStorage.setItem(ADMIN_KEY, JSON.stringify(clean)); } catch (e) {} }

/* ---------------- v3.2 상점 스탯 헬퍼 ---------------- */
function curBoatIdx() { const i = BOATS.findIndex((b) => b.id === state.boat); return i >= 0 ? i : 0; }
function curRodIdx() { const i = RODS.findIndex((r) => r.id === state.rod); return i >= 0 ? i : 0; }
function equippedBoat() { return BOATS[curBoatIdx()]; }
function equippedRod() { return RODS[curRodIdx()]; }
function legacyBoatIdx(lv) { const map = [1, 3, 5, 7, 9, 10]; return map[clamp(parseInt(lv, 10) || 0, 0, 5)]; }
function legacyRodIdx(lv) { const map = [0, 2, 4, 6, 8, 10]; return map[clamp(parseInt(lv, 10) || 0, 0, 5)]; }
function upgLv(key) { return clamp(Math.round(Number(state.upg && state.upg[key]) || 0), 0, UPG[key].max); }
function upgCost(key, lv) { return Math.round(UPG[key].base * Math.pow(UPG[key].growth, clamp(lv, 0, UPG[key].max - 1))); }
function upgLuckMul() { return 1 + upgLv('luck') * 0.05; }
function upgReelMul() { return 1 + upgLv('reel') * 0.035; }
function upgSizeMul() { return 1 + upgLv('size') * 0.03; }
function upgSellMul() { return 1 + upgLv('sell') * 0.04; }
function upgBiteMul() { return 1 + upgLv('bite') * 0.05; }
function upgRaidMul() { return 1 + upgLv('raid') * 0.05; }
function upgChestChanceMul() { return 1 + upgLv('chest') * 0.04; }
function upgChestCoinMul() { return 1 + upgLv('chest') * 0.05; }
function upgHoldMul() { return 1 + upgLv('hold') * 0.025; }
function maxDepth() { return clamp(Math.round(equippedBoat().depth + equippedRod().depth + (Number(state.depthBonus) || 0)), 20, 1200); }
function boatSellMul() { return equippedBoat().sell * upgSellMul(); }
function boatSink() { return equippedBoat().sink; }
function boatBossMul() { return equippedBoat().boss; }
function boatLuckMul() { return equippedBoat().luck; }
function boatSizeMul() { return equippedBoat().size; }
function rodPower() { return equippedRod().power; }
function rodTens() { return equippedRod().tens; }
function rodBiteMul() { return equippedRod().bite; }
function rodLuckMul() { return equippedRod().luck; }
function rodSizeMul() { return equippedRod().size; }
function rodRaidMul() { return equippedRod().raid; }
function totalLuckMul() { return rodLuckMul() * boatLuckMul() * upgLuckMul(); }
function fishSizeMul() { return rodSizeMul() * boatSizeMul() * upgSizeMul(); }
function ownsBoat(id) { return (state.boats || []).includes(id); }
function ownsRod(id) { return (state.rods || []).includes(id); }
function rarityPriceRatio(r) {
  const cur = ADMIN.rarityPriceMuls[r] != null ? ADMIN.rarityPriceMuls[r] : RARITY[r].priceMul;
  return cur / DEFAULT_RARITY_PRICE[r];
}
function catchPrice(c) {
  const base = Number(c.rawPrice) || 0;
  /* ⚡ 황금 손 버프(60초): 판매가 2배 · 🌧️ 황금 코인 비 모드: 판매 ×2 */
  const buffMul = (typeof buffActive === 'function' && buffActive('gold')) ? 2 : 1;
  const rainMul = modeOn('goldenrain') ? 2 : 1;
  return Math.max(1, Math.round(base * rarityPriceRatio(c.rarity) * boatSellMul() * ABUSE.sellMult * buffMul * rainMul));
}
function holdTotalValue() { return Math.round(state.hold.reduce((a, c) => a + catchPrice(c), 0) * upgHoldMul()); }
function getAbuseSnapshot() {
  return { luckMax: !!ADMIN.luckMax, sellMult: ADMIN.sellMult || 1, godLine: !!ADMIN.godLine, fever: ADMIN.fever || '', infiniteCoins: !!ADMIN.infiniteCoins, modes: normalizeModes(ADMIN.modes), sched: (typeof normalizeEventSched === 'function' ? normalizeEventSched(ADMIN.sched) : null), eventEndAt: Number(ADMIN.eventEndAt) || 0, eventName: ADMIN.eventName || '', boostEndAt: Number(ADMIN.boostEndAt) || 0, modeEndAt: Number(ADMIN.modeEndAt) || 0 };
}
function coinText() { return ABUSE.infiniteCoins ? '∞' : fmt(state.coins); }

/* ---------------- 등급 확률 계산 ---------------- */
function normalizedCastChances() {
  const w = {}; let total = 0;
  for (const r of CAST_RARITIES) {
    const v = Math.max(0, Number(ADMIN.rarityWeights?.[r]) || 0);
    w[r] = v; total += v;
  }
  const out = {};
  for (const r of RARITY_ORDER) out[r] = (r === 'boss' || total <= 0) ? 0 : (w[r] / total) * 100;
  if (total <= 0) { for (const r of CAST_RARITIES) out[r] = RARITY[r].weight; }
  return out;
}

/* ============================================================
   사운드 (Web Audio API 합성 · 외부 음원 없음)
   ============================================================ */