'use strict';

/* ============================================================
   전설의 심해 낚시 v3.2 — 상점 데이터 (🚤 배 · 🎣 낚싯대 · ⬆ 업그레이드)
   ============================================================ */
/* ---------------- v3.2 상점 — 🚤 배 · 🎣 낚싯대 · ⬆ 영구 업그레이드 ---------------- */
const BOATS = [
  { id: 'paper', name: '종이배', icon: '⛵', art: 'paper', price: 0, depth: 100, boss: 1.00, sell: 1.00, sink: 1.00, luck: 1.00, size: 1.00, desc: '접어서 만든 하얀 종이배. 가볍지만 금방 젖어요. 모든 전설의 시작!' },
  { id: 'raft', name: '나무 뗏목', icon: '🪵', art: 'raft', price: 600, depth: 130, boss: 1.06, sell: 1.03, sink: 1.04, luck: 1.03, size: 1.02, desc: '통나무를 밧줄로 묶은 든든한 뗏목. 느리지만 어디든 떠내려가요.' },
  { id: 'tub', name: '낡은 통통배', icon: '🛶', art: 'tub', price: 4500, depth: 165, boss: 1.15, sell: 1.07, sink: 1.09, luck: 1.07, size: 1.04, desc: '물이 조금 새는 통통배. 그래도 어부의 꿈을 싣고 출항!' },
  { id: 'rubber', name: '고무보트', icon: '🚤', art: 'rubber', price: 32000, depth: 205, boss: 1.26, sell: 1.12, sink: 1.14, luck: 1.12, size: 1.07, desc: '바람을 넣으면 부풀어 오르는 고무보트. 가볍고 빠르게 미끄러져요.' },
  { id: 'fisher', name: '행복한 어선', icon: '🚢', art: 'fisher', price: 250000, depth: 255, boss: 1.40, sell: 1.18, sink: 1.20, luck: 1.18, size: 1.10, desc: '은빛 선체에 알록달록 돛을 단 어선. 파도를 타는 손맛이 좋아요.' },
  { id: 'speed', name: '고속 모터보트', icon: '🏎️', art: 'speed', price: 2200000, depth: 320, boss: 1.58, sell: 1.25, sink: 1.27, luck: 1.25, size: 1.14, desc: '레이싱 스트라이프와 강력한 엔진! 캐스팅도 촥촥 날아가요.' },
  { id: 'yacht', name: '고급 요트', icon: '🛥️', art: 'yacht', price: 22000000, depth: 400, boss: 1.80, sell: 1.34, sink: 1.34, luck: 1.34, size: 1.18, desc: '두 개의 갑판과 반짝이는 창문. 바다 위의 호텔 같은 럭셔리 요트!' },
  { id: 'explorer', name: '심해 탐사선', icon: '🛸', art: 'explorer', price: 260000000, depth: 510, boss: 2.06, sell: 1.44, sink: 1.42, luck: 1.44, size: 1.23, desc: '탐조등을 켜고 캄캄 심해까지 내려가는 탐사선. 깊은 바다의 문을 열어요.' },
  { id: 'goldcruise', name: '황금 크루즈', icon: '👑', art: 'goldcruise', price: 4500000000, depth: 650, boss: 2.36, sell: 1.56, sink: 1.50, luck: 1.56, size: 1.29, desc: '온몸이 24K 황금으로 빛나는 크루즈선. 지나가는 바다가 환해져요!' },
  { id: 'space', name: '우주 전함', icon: '🚀', art: 'space', price: 120000000000, depth: 850, boss: 2.72, sell: 1.70, sink: 1.58, luck: 1.70, size: 1.35, desc: '은하에서 지구로 상륙한 전함. 추진기 불꽃으로 파도를 가릅니다!' },
  { id: 'noah', name: '오메가 노아', icon: '🌌', art: 'noah', price: 1200000000000, depth: 1050, boss: 3.15, sell: 1.88, sink: 1.68, luck: 1.90, size: 1.42, desc: '모든 바다와 우주를 품은 최종 방주. 오메가의 빛이 온 바다를 비춰요!' }
];
const RODS = [
  { id: 'branch', name: '나뭇가지 대나무', icon: '🌿', price: 0, depth: 20, power: 1.00, tens: 1.00, bite: 1.00, luck: 1.00, size: 1.00, raid: 1.00, col: '#c79a63', line: 'rgba(220,185,130,.78)', desc: '주워 온 나뭇가지에 실 한 가닥. 그래도 물고기는 잡혀요!' },
  { id: 'beginner', name: '초보 낚싯대', icon: '🎣', price: 350, depth: 28, power: 1.06, tens: 0.95, bite: 1.06, luck: 1.08, size: 1.02, raid: 1.05, col: '#9be7ff', line: 'rgba(170,235,255,.82)', desc: '처음 낚시를 배우는 어부의 첫 낚싯대. 가볍고 다루기 쉬워요.' },
  { id: 'carbon', name: '카본 로드', icon: '🪄', price: 3000, depth: 38, power: 1.13, tens: 0.89, bite: 1.13, luck: 1.17, size: 1.05, raid: 1.12, col: '#8fb8cc', line: 'rgba(180,225,255,.85)', desc: '가볍고 단단한 카본 소재. 텐션을 잘 견뎌요.' },
  { id: 'titanium', name: '티타늄 로드', icon: '⚙️', price: 28000, depth: 50, power: 1.21, tens: 0.83, bite: 1.21, luck: 1.27, size: 1.08, raid: 1.20, col: '#dbe6ee', line: 'rgba(220,240,255,.88)', desc: '우주선에도 쓰는 티타늄 합금. 절대 부러지지 않아요.' },
  { id: 'neon', name: '네온 레이저 로드', icon: '💠', price: 320000, depth: 65, power: 1.30, tens: 0.77, bite: 1.30, luck: 1.38, size: 1.12, raid: 1.30, col: '#5dfcff', line: 'rgba(93,252,255,.92)', glow: true, desc: '형광빛 레이저가 감긴 낚싯대. 어두운 바다에서도 반짝반짝!' },
  { id: 'magma', name: '마그마 로드', icon: '🔥', price: 3600000, depth: 80, power: 1.40, tens: 0.71, bite: 1.40, luck: 1.50, size: 1.16, raid: 1.42, col: '#ff7a3c', line: 'rgba(255,140,70,.94)', glow: true, desc: '화산 속 마그마를 벼려 만든 낚싯대. 뜨거운 손맛 그대로!' },
  { id: 'glacier', name: '빙하 크리스탈 로드', icon: '❄️', price: 45000000, depth: 96, power: 1.50, tens: 0.65, bite: 1.50, luck: 1.64, size: 1.20, raid: 1.56, col: '#a8ecff', line: 'rgba(200,245,255,.94)', glow: true, desc: '영원의 얼음으로 깎아낸 크리스탈 로드. 눈처럼 차가워요.' },
  { id: 'golddragon', name: '황금 드래곤 로드', icon: '🐉', price: 600000000, depth: 112, power: 1.62, tens: 0.59, bite: 1.62, luck: 1.80, size: 1.25, raid: 1.72, col: '#ffd166', line: 'rgba(255,220,120,.95)', glow: true, desc: '황금 용의 비늘을 입힌 로드. 용의 기운이 물고기를 부릅니다.' },
  { id: 'cosmic', name: '코스믹 스타 로드', icon: '🌠', price: 9000000000, depth: 130, power: 1.75, tens: 0.53, bite: 1.75, luck: 1.98, size: 1.30, raid: 1.90, col: '#b48cff', line: 'rgba(180,140,255,.95)', glow: true, desc: '별똥별을 잡아 만든 우주 낚싯대. 별빛이 줄을 타고 흘러요.' },
  { id: 'celestial', name: '셀레스티얼 로드', icon: '👼', price: 140000000000, depth: 150, power: 1.90, tens: 0.47, bite: 1.90, luck: 2.20, size: 1.36, raid: 2.12, col: '#fff0b3', line: 'rgba(255,240,180,.96)', glow: true, desc: '하늘의 성광을 두른 천상의 로드. 빛의 오라가 감겨요.' },
  { id: 'eternal', name: '이터널 로드', icon: '♾️', price: 900000000000, depth: 175, power: 2.06, tens: 0.41, bite: 2.06, luck: 2.45, size: 1.42, raid: 2.36, col: '#7df9ff', line: 'rgba(125,249,255,.96)', glow: true, desc: '영원의 시간을 엮은 낚싯대. 영겁의 힘이 깃들었어요.' },
  { id: 'omegaabyss', name: '오메가 심연 로드', icon: '☢️', price: 5000000000000, depth: 200, power: 2.25, tens: 0.35, bite: 2.25, luck: 2.75, size: 1.50, raid: 2.65, col: '#ff4d6d', line: 'rgba(255,120,150,.98)', glow: true, rainbow: true, desc: '모든 심연을 관통하는 최종 낚싯대. 오메가의 무지갯빛이 폭발해요!' }
];
const UPG_ORDER = ['luck', 'reel', 'size', 'sell', 'bite', 'raid', 'chest', 'hold'];
const UPG = {
  luck: { key: 'luck', name: '행운 감각', icon: '🍀', color: '#7dffb2', desc: '희귀어(레어 이상) 출현 확률이 영구히 올라가요', max: 30, base: 150, growth: 1.96, per: 0.05 },
  reel: { key: 'reel', name: '릴 파워', icon: '💪', color: '#6ee7ff', desc: '물고기와 싸울 때 감는 속도가 빨라져요', max: 30, base: 120, growth: 1.94, per: 0.035 },
  size: { key: 'size', name: '대물 조종', icon: '📏', color: '#ffd166', desc: '잡는 물고기의 무게·크기가 커져 판매가도 올라요', max: 25, base: 180, growth: 2.00, per: 0.03 },
  sell: { key: 'sell', name: '장사 수완', icon: '💰', color: '#ffe08a', desc: '물고기를 팔 때 받는 코인이 늘어나요', max: 30, base: 200, growth: 1.98, per: 0.04 },
  bite: { key: 'bite', name: '번개 챔질', icon: '⚡', color: '#9be7ff', desc: '입질까지 기다리는 시간이 짧아져요', max: 25, base: 140, growth: 2.02, per: 0.05 },
  raid: { key: 'raid', name: '레이드 화력', icon: '⚔️', color: '#ff9bd2', desc: '전섭 레이드·보스 레이드 공격 데미지가 세져요', max: 30, base: 220, growth: 1.97, per: 0.05 },
  chest: { key: 'chest', name: '보물 탐지', icon: '🎁', color: '#ffcf6b', desc: '황금 보물상자 출현 확률과 코인 보상이 올라가요', max: 25, base: 160, growth: 2.03, per: 0.04 },
  hold: { key: 'hold', name: '대형 어창', icon: '🧊', color: '#8fd7ea', desc: '보관함에 모아 한 번에 팔 때 일괄 판매 보너스!', max: 25, base: 130, growth: 2.00, per: 0.025 }
};
const LEGACY_UPG_MAX = { rod: 5, reel: 5, line: 4, boat: 5, bait: 5 };

