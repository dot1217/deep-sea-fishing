'use strict';
/* ============================================================
   전설의 심해 낚시 v3.5 — 🎮 미니게임 100종 (기본 OFF · 핵/스케줄/순서로만 발동)
   실제 플레이 엔진 8종: catch · dodge · timing · clicker · memory · reflex · count · combo
   ============================================================ */

const MG_KINDS = { catch: '잡기', dodge: '회피', timing: '타이밍', clicker: '연타', memory: '기억', reflex: '반사', count: '세기', combo: '콤보' };
const MG_RAW = [
  ['🪙 떨어지는 황금 코인 잡기','catch','🪙','하늘에서 쏟아지는 황금 코인을 미친 듯이 탭해서 잡아라!',{dur:20,gap:520,sp:1.0,goal:12,rw:900,tgt:'🪙',trap:'💣'}],
  ['🍎 떨어지는 사과 바구니','catch','🍎','나무에서 떨어지는 사과를 탭으로 받아내라. 벌레 먹은 건 피하기!',{dur:18,gap:480,sp:1.1,goal:11,rw:700,tgt:'🍎',trap:'🐛'}],
  ['🐟 뛰어오르는 물고기 손으로 잡기','catch','🐟','물 위로 솟구치는 물고기를 순간 탭으로 낚아채라!',{dur:20,gap:460,sp:1.3,goal:12,rw:850,tgt:'🐟',trap:'🥾'}],
  ['💎 반짝이는 보석 받기','catch','💎','떨어지는 보석을 놓치지 말고 탭! 돌덩이는 탭하면 감점!',{dur:22,gap:440,sp:1.4,goal:14,rw:1100,tgt:'💎',trap:'🪨'}],
  ['⭐ 별똥별 받아담기','catch','⭐','밤하늘에서 쏟아지는 별똥별을 탭해서 소원 항아리에 담아라!',{dur:20,gap:470,sp:1.5,goal:12,rw:1000,tgt:'⭐',trap:'☄️'}],
  ['🍕 흘러내리는 피자 잡기','catch','🍕','뜨거운 피자 조각이 떨어진다! 불꽃 조각은 조심히 피해라!',{dur:18,gap:430,sp:1.3,goal:10,rw:750,tgt:'🍕',trap:'🔥'}],
  ['🐙 문어 다리 피해서 조개 줍기','catch','🐚','조개를 탭해 줍고 문어 다리(🐙)는 건드리지 마라!',{dur:20,gap:450,sp:1.2,goal:11,rw:820,tgt:'🐚',trap:'🐙'}],
  ['🍩 도넛 비 맞이하기','catch','🍩','초콜릿 도넛 비를 탭으로 받아라! 쥐(🐭)는 탭하면 -2!',{dur:18,gap:400,sp:1.25,goal:12,rw:800,tgt:'🍩',trap:'🐭'}],
  ['🧊 얼음 조각 모으기','catch','🧊','미끄러운 얼음을 탭해 모아라! 녹는 물방울(💧)은 피해!',{dur:20,gap:460,sp:1.2,goal:11,rw:780,tgt:'🧊',trap:'💧'}],
  ['🎁 선물 상자 캐치','catch','🎁','산타가 떨어뜨린 선물을 탭으로 받아라! 폭탄(💣)은 도망!',{dur:22,gap:500,sp:1.15,goal:13,rw:950,tgt:'🎁',trap:'💣'}],
  ['🦀 옆걸음 게 잡기','catch','🦀','빠르게 내려오는 게를 탭! 집게(🦞)는 건들면 큰일!',{dur:18,gap:380,sp:1.55,goal:12,rw:900,tgt:'🦀',trap:'🦞'}],
  ['🍓 딸기 따러 가자','catch','🍓','떨어지는 딸기를 탭으로 따담아라! 벌(🐝)은 피해!',{dur:16,gap:380,sp:1.3,goal:10,rw:720,tgt:'🍓',trap:'🐝'}],
  ['🔮 수정구슬 받기','catch','🔮','신비한 수정구슬을 탭! 깨진 유리(💥)는 탭하면 -2!',{dur:20,gap:450,sp:1.35,goal:12,rw:1000,tgt:'🔮',trap:'💥'}],
  ['🍬 사탕 폭포','catch','🍬','쏟아지는 사탕을 탭으로 줍고 이쑤시개(🪥)는 무시해!',{dur:18,gap:350,sp:1.3,goal:14,rw:850,tgt:'🍬',trap:'🪥'}],
  ['🐠 열대어 낚아채기','catch','🐠','화려한 열대어를 탭해 잡아라! 해파리(🪼)는 독이 있어!',{dur:20,gap:420,sp:1.4,goal:12,rw:900,tgt:'🐠',trap:'🪼'}],
  ['🍉 수박 타율왕','catch','🍉','여름 수박을 탭으로 받아라! 칼(🔪)은 탭하면 실점!',{dur:18,gap:460,sp:1.2,goal:11,rw:800,tgt:'🍉',trap:'🔪'}],
  ['🌰 도토리 모으기','catch','🌰','다람쥐가 떨어뜨린 도토리를 탭! 돌멩이(🪨)는 피해!',{dur:18,gap:420,sp:1.25,goal:12,rw:760,tgt:'🌰',trap:'🪨'}],
  ['🪸 산호 조각 수집','catch','🪸','심해 산호를 탭으로 줍고 성게(🌵)는 건드리지 마!',{dur:20,gap:470,sp:1.1,goal:11,rw:820,tgt:'🪸',trap:'🌵'}],
  ['🧁 컵케이크 배달','catch','🧁','컵케이크를 탭으로 받아라! 떨어진 케이크는 감점!',{dur:18,gap:400,sp:1.35,goal:12,rw:790,tgt:'🧁',trap:'💣'}],
  ['🪐 미니 행성 수집','catch','🪐','우주에 떠다니는 행성을 탭! 블랙홀(🕳️)은 절대 탭 금지!',{dur:20,gap:480,sp:1.3,goal:11,rw:1200,tgt:'🪐',trap:'🕳️'}],
  ['🍄 버섯 채집','catch','🍄','숲의 버섯을 탭! 독버섯(☠️)은 탭하면 -3!',{dur:18,gap:420,sp:1.25,goal:11,rw:780,tgt:'🍄',trap:'☠️'}],
  ['🧩 퍼즐 조각 캐치','catch','🧩','흩어지는 퍼즐 조각을 탭해서 모아라! 구멍(🕳️)은 피해!',{dur:20,gap:400,sp:1.45,goal:13,rw:900,tgt:'🧩',trap:'🕳️'}],
  ['🍒 체리 따기','catch','🍒','체리를 탭으로 따고 씨앗(⚫)은 피하라!',{dur:16,gap:360,sp:1.35,goal:10,rw:700,tgt:'🍒',trap:'⚫'}],
  ['🛸 UFO 잡기','catch','🛸','훔쳐 간 소를 되찾자! UFO를 탭! 소는 건드리지 마(🐄)!',{dur:20,gap:430,sp:1.5,goal:12,rw:1150,tgt:'🛸',trap:'🐄'}],
  ['🐢 아기 거북 받기','catch','🐢','해변으로 기어오는 아기 거북을 탭으로 안전하게 받아라! 게(🦀)는 피해!',{dur:18,gap:460,sp:1.15,goal:10,rw:740,tgt:'🐢',trap:'🦀'}],
  ['🦈 상어 피하기','dodge','🦈','좌우로 도망쳐 상어를 피해라! 체력 3으로 버티면 승리!',{dur:18,sp:1.0,gap:560,hp:3,rw:900,obs:'🦈'}],
  ['☄️ 운석 소나기 피하기','dodge','☄️','쏟아지는 운석을 좌우 이동으로 피해라!',{dur:18,sp:1.3,gap:480,hp:3,rw:1000,obs:'☄️'}],
  ['👻 유령의 집 탈출','dodge','👻','떠다니는 유령을 피해 좌우로 이동!',{dur:20,sp:1.1,gap:520,hp:3,rw:950,obs:'👻'}],
  ['🌋 용암 폭탄 피하기','dodge','🌋','화산재와 용암 덩어리를 피해 살아남아라!',{dur:20,sp:1.2,gap:460,hp:2,rw:1100,obs:'🔥'}],
  ['🦑 거대 오징어 촉수 피하기','dodge','🦑','심해에서 뻗어나는 촉수를 좌우로 피해라!',{dur:18,sp:1.35,gap:430,hp:3,rw:1050,obs:'🦑'}],
  ['❄️ 눈사태 피하기','dodge','❄️','눈덩이를 피해 좌우로 달려라!',{dur:18,sp:1.25,gap:450,hp:3,rw:900,obs:'⛄'}],
  ['🐝 벌떼 피하기','dodge','🐝','성난 벌떼를 피해 벌집을 지켜라!',{dur:16,sp:1.5,gap:380,hp:2,rw:950,obs:'🐝'}],
  ['🕷️ 거미 줄 피하기','dodge','🕷️','내려오는 거미를 피해 동굴을 탈출하라!',{dur:18,sp:1.4,gap:400,hp:2,rw:1000,obs:'🕷️'}],
  ['🌪️ 토네이도 피하기','dodge','🌪️','휘몰아치는 토네이도를 좌우로 회피!',{dur:20,sp:1.3,gap:440,hp:3,rw:1100,obs:'🌪️'}],
  ['🐊 악어 피하기','dodge','🐊','강가로 기어오는 악어를 피하라!',{dur:18,sp:1.1,gap:470,hp:3,rw:880,obs:'🐊'}],
  ['🍳 날아오는 프라이팬 피하기','dodge','🍳','분노한 주방장의 프라이팬을 좌우로 피해라!',{dur:16,sp:1.6,gap:340,hp:2,rw:1050,obs:'🍳'}],
  ['💥 불똥 세례 피하기','dodge','💥','쏟아지는 불똥을 피해 생존하라!',{dur:18,sp:1.45,gap:360,hp:2,rw:1000,obs:'💥'}],
  ['⚡ 번개 피하기','dodge','⚡','번개 줄기를 피해 좌우로 대쉬!',{dur:16,sp:1.55,gap:350,hp:2,rw:1050,obs:'⚡'}],
  ['🐍 바다뱀 피하기','dodge','🐍','거대 바다뱀의 머리를 피해라!',{dur:20,sp:1.25,gap:420,hp:3,rw:1150,obs:'🐍'}],
  ['🧟 좀비 물고기 피하기','dodge','🧟','심해에서 올라온 좀비 물고기를 피하라!',{dur:18,sp:1.2,gap:430,hp:3,rw:980,obs:'🧟'}],
  ['🎯 타이밍 바 맞추기','timing','🎯','움직이는 바늘을 초록 구간에 딱 맞춰 탭! 3번 성공하면 클리어!',{sp:1.6,zone:16,rounds:3,rw:900}],
  ['🎣 바늘 초록존 릴링','timing','🎣','빠른 바늘이 초록존을 지날 때 탭! 3번 맞춰라!',{sp:2.0,zone:14,rounds:3,rw:1000}],
  ['🔮 수정 타이밍','timing','🔮','좁아지는 초록존에 바늘을 맞춰라!',{sp:1.8,zone:10,rounds:4,rw:1100}],
  ['🏹 명사수 화살 타이밍','timing','🏹','과녁이 중앙에 왔을 때 탭! 4번 명중!',{sp:2.2,zone:12,rounds:4,rw:1200}],
  ['🎹 피아노 건반 타이밍','timing','🎹','초록 건반에 노트가 닿을 때 탭!',{sp:2.4,zone:15,rounds:4,rw:1150}],
  ['⏱ 초정밀 스톱워치','timing','⏱','0.00초에 가장 가깝게 멈춰라! 3라운드!',{sp:3.0,zone:8,rounds:3,rw:1300}],
  ['🥊 펀치 타이밍','timing','🥊','카운터 순간에 탭! 초록존을 맞춰라!',{sp:1.9,zone:13,rounds:3,rw:1000}],
  ['🍣 초밥 벨트 타이밍','timing','🍣','접시가 초록 자리에 올 때 탭!',{sp:1.7,zone:17,rounds:3,rw:950}],
  ['🚀 로켓 발사 타이밍','timing','🚀','발사 버튼을 초록존에서 눌러라! 2번!',{sp:2.1,zone:11,rounds:2,rw:1050}],
  ['🐧 펭귄 점프 타이밍','timing','🐧','얼음 구멍 직전에 점프! 3번!',{sp:2.0,zone:14,rounds:3,rw:1000}],
  ['🧲 자석 타이밍','timing','🧲','자석이 초록존일 때 끌어당겨라!',{sp:1.8,zone:12,rounds:3,rw:950}],
  ['🛡️ 방패 막기 타이밍','timing','🛡️','공격이 닿는 순간 방패! 3번 막아라!',{sp:2.3,zone:13,rounds:3,rw:1150}],
  ['🎪 외줄타기 타이밍','timing','🎪','중심을 잡을 초록존에서 탭! 4번!',{sp:1.5,zone:15,rounds:4,rw:1000}],
  ['🌊 파도 넘기 타이밍','timing','🌊','파도가 초록존에 왔을 때 점프!',{sp:1.6,zone:16,rounds:3,rw:900}],
  ['🚦 신호등 달리기','timing','🚦','초록 신호에서만 탭! 빨강이면 참아라!',{sp:1.2,zone:20,rounds:5,rw:1000}],
  ['⚡ 랜덤 물고기 폭풍 연타','clicker','⚡','무작위로 튀어나오는 물고기를 닥치는 대로 연타! 20마리 잡아라!',{dur:10,goal:20,move:true,rw:900,tgt:'🐟'}],
  ['🥁 드럼 폭풍 연타','clicker','🥁','신나게 드럼을 연타해라! 10초 안에 30번!',{dur:10,goal:30,move:false,rw:900,tgt:'🥁'}],
  ['🦆 오리 연타 대소동','clicker','🦆','도망가는 오리를 연타! 15마리!',{dur:10,goal:15,move:true,rw:850,tgt:'🦆'}],
  ['🍺 맥주 거품 터뜨리기','clicker','🍺','거품을 빠르게 연타해서 터뜨려라! 25번!',{dur:8,goal:25,move:false,rw:800,tgt:'🍺'}],
  ['🎈 풍선 터뜨리기 폭풍','clicker','🎈','무작위로 떠오르는 풍선을 연타! 18개!',{dur:10,goal:18,move:true,rw:850,tgt:'🎈'}],
  ['🐹 햄스터 구출 연타','clicker','🐹','쏟아지는 햄스터를 연타로 구출! 16마리!',{dur:9,goal:16,move:true,rw:880,tgt:'🐹'}],
  ['🔨 두더지 잡기 연타','clicker','🔨','두더지가 올라오면 즉시 연타! 15번!',{dur:10,goal:15,move:true,rw:900,tgt:'🐹'}],
  ['🍿 팝콘 터뜨리기','clicker','🍿','팝콘을 연타해서 다 터뜨려라! 28번!',{dur:8,goal:28,move:false,rw:820,tgt:'🍿'}],
  ['🐔 치킨 연타 쟁탈전','clicker','🐔','치킨을 향한 연타 폭풍! 22번!',{dur:9,goal:22,move:true,rw:860,tgt:'🍗'}],
  ['💥 폭탄 해체 연타','clicker','💥','폭탄을 미친 듯이 연타해 해체하라! 35번!',{dur:8,goal:35,move:false,rw:1100,tgt:'💣'}],
  ['🦋 나비 연타 잡기','clicker','🦋','날아다니는 나비를 연타로 잡아라! 14마리!',{dur:10,goal:14,move:true,rw:900,tgt:'🦋'}],
  ['🐸 개구리 점프 연타','clicker','🐸','연잎 위 개구리를 연타! 20번!',{dur:10,goal:20,move:true,rw:850,tgt:'🐸'}],
  ['⚽ 공 연타 리프팅','clicker','⚽','공을 떨어뜨리지 않게 연타! 24번!',{dur:9,goal:24,move:true,rw:880,tgt:'⚽'}],
  ['🧟 좀비 연타 대청소','clicker','🧟','밀려오는 좀비를 연타로 밀어내라! 30번!',{dur:10,goal:30,move:true,rw:1000,tgt:'🧟'}],
  ['🔥 장작 연타 불피우기','clicker','🔥','장작을 연타해서 모닥불을 피워라! 26번!',{dur:9,goal:26,move:false,rw:850,tgt:'🔥'}],
  ['🧠 물고기 순서 기억','memory','🧠','4마리 물고기가 깜빡인 순서를 그대로 따라 눌러라!',{len:4,rounds:2,rw:1000}],
  ['🎨 색깔 순서 기억','memory','🎨','5가지 색이 반짝이는 순서를 기억해 눌러라!',{len:4,rounds:2,rw:1000}],
  ['🔢 숫자 순서 누르기','memory','🔢','1~6 숫자가 켜진 순서대로 태핑!',{len:4,rounds:2,rw:1000}],
  ['🐾 발자국 순서 기억','memory','🐾','동물 발자국이 남긴 순서를 따라가라!',{len:5,rounds:1,rw:1100}],
  ['💡 별자리 기억','memory','💡','별이 빛난 순서대로 눌러 별자리를 완성해라!',{len:5,rounds:1,rw:1200}],
  ['🥁 리듬 패드 순서','memory','🥁','드럼 패드가 울린 순서대로 연주해라!',{len:4,rounds:2,rw:1050}],
  ['🧩 모양 순서 기억','memory','🧩','도형이 나타난 순서대로 탭!',{len:5,rounds:1,rw:1000}],
  ['🐙 문어 순서 따라하기','memory','🐙','문어 다리가 짚은 순서를 기억해 따라 눌러라!',{len:5,rounds:1,rw:1100}],
  ['🔔 종소리 순서','memory','🔔','종이 울린 순서를 맞춰 눌러라!',{len:4,rounds:2,rw:950}],
  ['🌌 별빛 순서 퍼즐','memory','🌌','별빛이 스친 순서를 그대로 탭!',{len:6,rounds:1,rw:1300}],
  ['🟢 초록불 반사신경','reflex','🟢','화면이 초록으로 변하는 순간 최대한 빨리 탭!',{rounds:3,limit:450,rw:950}],
  ['👀 눈치 게임 반사','reflex','👀','GO! 글자가 뜨자마자 즉시 탭!',{rounds:3,limit:500,rw:950}],
  ['🐍 뱀의 반사신경','reflex','🐍','공격 신호가 뜨면 즉시 탭해 회피!',{rounds:3,limit:400,rw:1100}],
  ['⚡ 번개 반사 탭','reflex','⚡','번개가 번쩍이는 순간 0.35초 안에 탭!',{rounds:3,limit:350,rw:1150}],
  ['🦅 독수리 반사신경','reflex','🦅','먹잇감이 지나가는 순간 탭!',{rounds:3,limit:380,rw:1100}],
  ['🎯 서든 타이밍','reflex','🎯','빨간 원이 터지는 순간 탭!',{rounds:4,limit:420,rw:1200}],
  ['🚨 경보 반사 대응','reflex','🚨','경보와 함께 뜨는 버튼을 즉시 탭!',{rounds:3,limit:450,rw:1000}],
  ['🐱 고양이 반사신경','reflex','🐱','쥐가 나타나면 고양이처럼 즉시 탭!',{rounds:3,limit:400,rw:1050}],
  ['🔢 물고기 수 세기','count','🔢','잠깐 나타났다 사라지는 물고기 수를 맞혀라!',{rounds:3,show:1600,rw:1000}],
  ['🍎 사과 개수 맞히기','count','🍎','화면의 사과를 세고 가장 가까운 답을 골라라!',{rounds:3,show:1500,rw:950}],
  ['⭐ 별 개수 세기','count','⭐','빛나는 별의 개수를 세어 맞혀라!',{rounds:3,show:1400,rw:1000}],
  ['🪙 동전 세기 달인','count','🪙','떨어진 동전 개수를 세어 맞혀라!',{rounds:3,show:1300,rw:1050}],
  ['🐠 열대어 무리 세기','count','🐠','헤엄치는 열대어 수를 세어라!',{rounds:3,show:1500,rw:1100}],
  ['🎈 풍선 개수 세기','count','🎈','하늘에 뜬 풍선 수를 맞혀라!',{rounds:3,show:1400,rw:950}],
  ['🍩 도넛 상자 세기','count','🍩','상자 속 도넛 개수를 맞혀라!',{rounds:3,show:1300,rw:1000}],
  ['⬆️ 화살표 콤보','combo','⬆️','화면에 뜬 화살표 방향을 순서대로 누르며 콤보를 쌓아라!',{dur:15,goal:15,gap:900,rw:1100}],
  ['🎵 리듬 콤보 마스터','combo','🎵','리듬에 맞춰 방향을 눌러 콤보를 이어라!',{dur:15,goal:18,gap:750,rw:1200}],
  ['🕹️ 방향키 콤보 폭주','combo','🕹️','점점 빨라지는 방향 지시를 따라 눌러라!',{dur:15,goal:16,gap:800,rw:1150}],
  ['🐟 물고기 방향 콤보','combo','🐟','물고기가 가리키는 방향으로 즉시 탭!',{dur:15,goal:15,gap:850,rw:1100}],
  ['🌈 무지개 콤보 챌린지','combo','🌈','무지개 화살표를 따라가며 최고 콤보 도전!',{dur:18,goal:20,gap:700,rw:1300}]
];
const MG_GAMES = MG_RAW.map((r, i) => ({ id: 'mg' + (i + 1), name: r[0], kind: r[1], emoji: r[2], desc: r[3], cfg: r[4], cat: MG_KINDS[r[1]] || '기타' }));
const MG_MAP = {}; MG_GAMES.forEach((g) => { MG_MAP[g.id] = g; });
window.MG_GAMES = MG_GAMES; window.MG_MAP = MG_MAP;

/* ================= 미니게임 오버레이 · 엔진 ================= */
const MG = { active: false, g: null, raf: 0, timers: [], lsn: [], openedAt: 0, onKey: null, state: {}, playing: false };
function mgNow() { return performance.now(); }
function mgClearFx() {
  if (MG.raf) { cancelAnimationFrame(MG.raf); MG.raf = 0; }
  MG.timers.forEach((t) => { try { clearTimeout(t); clearInterval(t); } catch (e) {} });
  MG.timers = [];
  MG.lsn.forEach((l) => { try { l.el.removeEventListener(l.ev, l.fn); } catch (e) {} });
  MG.lsn = [];
  if (MG.onKey) { try { window.removeEventListener('keydown', MG.onKey); } catch (e) {} MG.onKey = null; }
  MG.playing = false;
}
function mgOn(el, ev, fn, opts) { if (!el) return; el.addEventListener(ev, fn, opts); MG.lsn.push({ el, ev, fn }); }
function mgAfter(ms, fn) { const t = setTimeout(() => { MG.timers = MG.timers.filter((x) => x !== t); if (!MG.active) return; fn(); }, ms); MG.timers.push(t); return t; }
function mgEvery(ms, fn) { const t = setInterval(fn, ms); MG.timers.push(t); return t; }
function mgEl(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function mgHud(a, b, c) { const h1 = $('mgHud1'), h2 = $('mgHud2'), h3 = $('mgHud3'); if (h1) h1.textContent = a || ''; if (h2) h2.textContent = b || ''; if (h3) h3.textContent = c || ''; }
function mgMsg(t) { const e = $('mgMsg'); if (e) e.textContent = t || ''; }

function ensureMGOverlay() {
  if ($('mgOverlay')) return $('mgOverlay');
  const wrap = mgEl('div', 'mg-overlay'); wrap.id = 'mgOverlay'; wrap.hidden = true;
  wrap.innerHTML = '<div class="mg-box" role="dialog" aria-modal="true" aria-labelledby="mgName">'
    + '<div class="mg-head"><span class="mg-kicker">🎮 미니게임</span><span id="mgFrom" class="mg-from"></span><button class="mg-stop" id="mgStopBtn" type="button" hidden>⏹ 중단</button><button class="mg-x" id="mgX" type="button" aria-label="미니게임 닫기">✕</button></div>'
    + '<div class="mg-title-row"><span id="mgEmoji" class="mg-emoji">🎮</span><div class="mg-tt"><h2 id="mgName">미니게임</h2><p id="mgDesc"></p></div></div>'
    + '<div class="mg-hud"><span id="mgHud1"></span><span id="mgHud2"></span><span id="mgHud3"></span></div>'
    + '<div id="mgStage" class="mg-stage"></div>'
    + '<div class="mg-foot"><span id="mgMsg" class="mg-msg"></span><button id="mgStartBtn" class="btn gold" type="button">▶ 시작</button></div>'
    + '</div>';
  document.body.appendChild(wrap);
  wrap.querySelector('#mgX').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} closeMinigameLocal(); });
  wrap.querySelector('#mgStopBtn').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} stopMinigameGlobal(); showToast('⏹ 미니게임을 중단했어요.', 'info'); });
  wrap.querySelector('#mgStartBtn').addEventListener('click', () => { if (MG.active && !MG.playing && MG.g) { MG.playing = true; runMGGame(MG.g); } });
  return wrap;
}
function closeMinigameLocal() {
  MG.active = false; MG.playing = false;
  mgClearFx();
  const ov = $('mgOverlay'); if (ov) ov.hidden = true;
  const st = $('mgStage'); if (st) st.innerHTML = '';
  MG.g = null;
}
function openMinigameLocal(g, opts) {
  if (!g) return;
  opts = opts || {};
  /* ⏱ 제한 시간(초) 적용 — 시간형 엔진은 dur, 라운드형 특수 엔진은 라운드 수로 안전하게 환산 */
  const ds = clamp(Math.round(Number(opts.durationSec) || 0), 5, 180);
  if (ds) {
    g = Object.assign({}, g, { cfg: Object.assign({}, g.cfg) });
    if (g.kind === 'charge') g.cfg.rounds = clamp(Math.round(ds / 2.2), 2, 12);
    else if (['catch', 'dodge', 'clicker', 'combo', 'rush', 'order', 'sort', 'boss'].includes(g.kind) || /^mg(9[6-9]|100)$/.test(g.id)) g.cfg.dur = ds;
    else if (g.kind === 'timing') g.cfg.rounds = clamp(Math.round(ds / 2), 2, 30);
    else if (g.kind === 'memory') g.cfg.rounds = clamp(Math.round(ds / 4), 1, 5);
    else if (g.kind === 'reflex') g.cfg.rounds = clamp(Math.round(ds / 1.6), 1, 8);
    else if (g.kind === 'count') g.cfg.rounds = clamp(Math.round(ds / 2.5), 1, 8);
  }
  if (MG.active && MG.g && MG.g.id === g.id && mgNow() - MG.openedAt < 2500) return;
  mgClearFx();
  const ov = ensureMGOverlay();
  MG.active = true; MG.g = g; MG.openedAt = mgNow(); MG.playing = false; MG.state = {};
  const f = $('mgFrom');
  if (f) f.textContent = opts.from ? ('— ' + opts.from) : (opts.source === 'hack' ? '— 핵 패널' : '');
  $('mgEmoji').textContent = g.emoji; $('mgName').textContent = g.name; $('mgDesc').textContent = g.desc + (g.kind === 'catch' ? ' 🧺 바구니로 받기!' : '');
  mgHud('', '', ''); mgMsg('곧 시작합니다… 잠시만 기다려 주세요!');
  const st = $('mgStage'); st.innerHTML = '<div class="mg-wait"><div class="mg-wait-emoji">' + g.emoji + '</div><b>' + esc(g.name) + '</b><small>' + esc(g.cat) + ' 미니게임 · 골드 보상 ' + fmt(g.cfg.rw) + '🪙</small></div>';
  const sb = $('mgStartBtn'); if (sb) { sb.hidden = true; }
  const stp = $('mgStopBtn'); if (stp) stp.hidden = !((typeof UI !== 'undefined' && UI.adminUnlocked) || (typeof isHackOpen === 'function' && isHackOpen()));
  ov.hidden = false;
  try { Sound.ui(); } catch (e) {}
  mgAfter(950, () => { if (MG.active && MG.g === g) { MG.playing = true; runMGGame(g); } });
}
function mgReward(g, win, detail) {
  MG.playing = false; mgClearFx();
  const rw = win ? Math.round(Number(g.cfg.rw) || 500) : 0;
  if (win) {
    try { addCoins(rw, 'minigame'); } catch (e) {}
    try { Sound.coin(); Sound.catchFanfare && Sound.catchFanfare('legendary'); } catch (e) {}
    try { startFlash('gold'); triggerShake(7); } catch (e) {}
    showToast('🎉 미니게임 클리어! 「' + g.name + '」 +' + fmt(rw) + '🪙', 'good');
    addFeed('🎮 <b>미니게임 클리어!</b> ' + esc(g.name) + ' · ' + esc(state.name || '어부') + ' +' + fmt(rw) + '🪙');
  } else {
    try { Sound.fail(); } catch (e) {}
    showToast('🎮 아쉽! 「' + g.name + '」 실패 — 다시 도전해 봐!', 'warn');
  }
  const st = $('mgStage');
  if (st) st.innerHTML = '<div class="mg-result ' + (win ? 'win' : 'lose') + '"><div class="mg-res-emoji">' + (win ? '🏆' : '💨') + '</div><h3>' + (win ? '클리어!' : '아쉬워요!') + '</h3><p>' + esc(detail || '') + '</p><b>' + (win ? '+' + fmt(rw) + '🪙' : '+0🪙') + '</b><button type="button" class="btn gold big" id="mgDoneBtn">확인</button></div>';
  const b = $('mgDoneBtn'); if (b) b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} closeMinigameLocal(); });
  const sb = $('mgStartBtn'); if (sb) sb.hidden = true;
  mgMsg(win ? '🎉 클리어! 보상이 지급됐어요!' : '다음엔 꼭 성공하자!');
}

function runMGGame(g) {
  const st = $('mgStage'); st.innerHTML = ''; MG.state = {};
  const kind = g.kind, cfg = g.cfg;
  if (kind === 'catch') return mgCatch(g, st, cfg);
  if (kind === 'dodge') return mgDodge(g, st, cfg);
  if (kind === 'timing') return mgTiming(g, st, cfg);
  if (kind === 'clicker') return mgClicker(g, st, cfg);
  if (kind === 'memory') return mgMemory(g, st, cfg);
  if (kind === 'reflex') return mgReflex(g, st, cfg);
  if (kind === 'count') return mgCount(g, st, cfg);
  if (kind === 'combo') return mgCombo(g, st, cfg);
  mgReward(g, false, '알 수 없는 미니게임');
}

/* 1) CATCH — 🧺 좌우로 움직이는 바구니로 떨어지는 아이템 받기 (드래그 · 마우스 · ← → · ◀▶ 버튼) */
function mgCatch(g, st, cfg) {
  let score = 0, combo = 0, left = Number(cfg.dur) || 18, last = mgNow(), objs = [];
  let bx = 0.5, tx = 0.5, kl = false, kr = false, drag = false;
  const W = () => st.clientWidth || 320, H = () => st.clientHeight || 300;
  const basket = mgEl('div', 'mg-basket', '🧺'); st.appendChild(basket);
  const arrow = (cls, txt, fn) => {
    const b = mgEl('button', 'mg-barrow ' + cls, txt); b.type = 'button'; st.appendChild(b);
    mgOn(b, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => mgOn(b, ev, () => fn(false)));
  };
  arrow('l', '◀', (v) => { kl = v; });
  arrow('r', '▶', (v) => { kr = v; });
  const setTx = (clientX) => { const r = st.getBoundingClientRect(); tx = clamp((clientX - r.left) / Math.max(1, r.width || W()), 0.06, 0.94); };
  mgOn(st, 'pointerdown', (e) => { drag = true; setTx(e.clientX); });
  mgOn(st, 'pointermove', (e) => { if (drag) setTx(e.clientX); });
  mgOn(st, 'pointerup', () => { drag = false; });
  mgOn(st, 'pointercancel', () => { drag = false; });
  mgOn(window, 'keydown', (e) => { if (e.key === 'ArrowLeft') kl = true; if (e.key === 'ArrowRight') kr = true; });
  mgOn(window, 'keyup', (e) => { if (e.key === 'ArrowLeft') kl = false; if (e.key === 'ArrowRight') kr = false; });
  const hud = () => mgHud('🎯 점수 ' + score + '/' + cfg.goal, '⏱ ' + Math.max(0, Math.ceil(left)) + '초', combo > 1 ? '🔥 콤보 ×' + combo : '');
  hud();
  mgMsg('🧺 바구니를 좌우로 움직여 ' + cfg.tgt + '을(를) 받으세요! ' + cfg.trap + '은(는) 피하기!');
  const place = () => { basket.style.left = (bx * 100) + '%'; };
  place();
  const fx = (txt, col) => {
    const p = mgEl('span', 'mg-bplus', txt); p.style.left = clamp(bx * 100, 10, 82) + '%'; p.style.top = Math.max(14, H() - 78) + 'px';
    if (col) p.style.color = col; st.appendChild(p); setTimeout(() => { try { p.remove(); } catch (e) {} }, 650);
  };
  const pop = (cls) => { basket.classList.remove('good', 'bad'); void basket.offsetWidth; basket.classList.add(cls); setTimeout(() => basket.classList.remove(cls), 170); };
  mgEvery(cfg.gap || 480, () => {
    if (!MG.playing) return;
    const isTrap = Math.random() < 0.22;
    const e = mgEl('span', 'mg-bitem' + (isTrap ? ' trap' : ''), isTrap ? cfg.trap : cfg.tgt);
    const x = rnd(0.08, 0.92);
    e.style.left = (x * 100) + '%'; st.appendChild(e);
    objs.push({ e, x, y: -54, vy: (105 + (cfg.sp || 1) * 70) * rnd(0.85, 1.25), tgt: isTrap ? 'trap' : 'good', alive: true });
  });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.06, (now - last) / 1000); last = now; left -= dt;
    if (kl) tx = clamp(tx - 0.95 * dt, 0.06, 0.94);
    if (kr) tx = clamp(tx + 0.95 * dt, 0.06, 0.94);
    bx += (tx - bx) * Math.min(1, dt * 16); place();
    const HH = H(), catchY = HH - 36, rim = 0.115;
    objs.forEach((o) => {
      if (!o.alive) return;
      o.y += o.vy * dt; o.e.style.top = o.y + 'px';
      if (o.y >= catchY && o.y <= catchY + 36) {
        if (Math.abs(o.x - bx) <= rim) {
          o.alive = false; o.e.classList.add('gone');
          if (o.tgt === 'good') {
            combo++; score++; pop('good'); fx('+1' + (combo > 1 ? ' 🔥×' + combo : ''), '');
            try { Sound.ui(); } catch (er) {}
          } else {
            combo = 0; score = Math.max(0, score - 2); pop('bad'); fx('-2', '#ff9aa5');
            try { Sound.deny(); } catch (er) {}
            st.classList.add('mg-shake'); setTimeout(() => st.classList.remove('mg-shake'), 220);
          }
          setTimeout(() => { try { o.e.remove(); } catch (er) {} }, 190);
          hud();
          if (score >= cfg.goal) { mgReward(g, true, '목표 ' + cfg.goal + '개 달성!' + (combo > 1 ? ' · 콤보 ×' + combo : '')); }
        }
      } else if (o.y > HH + 12) {
        o.alive = false; try { o.e.remove(); } catch (er) {}
        if (o.tgt === 'good' && combo) { combo = 0; hud(); }
      }
    });
    objs = objs.filter((o) => o.alive);
    if (left <= 0) { mgReward(g, score >= cfg.goal, '점수 ' + score + ' / 목표 ' + cfg.goal); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* 2) DODGE — 좌우 이동으로 피하기 */
function mgDodge(g, st, cfg) {
  let hp = Number(cfg.hp) || 3, left = Number(cfg.dur) || 18, last = mgNow(), obs = [], px = 0.5, tx = 0.5, drag = false, kl = false, kr = false;
  const W = () => st.clientWidth || 320, H = () => st.clientHeight || 300;
  const hero = mgEl('div', 'mg-hero', g.emoji || '🚤'); hero.style.bottom = '10px'; st.appendChild(hero);
  const place = () => { hero.style.left = (px * 100) + '%'; };
  place();
  mgHud('❤️ ' + '♥'.repeat(hp), '⏱ ' + Math.ceil(left) + '초', '생존!');
  mgMsg('👆 좌우로 드래그하거나 ← → 키로 ' + (cfg.obs || '장애물') + '을(를) 피하세요!');
  mgOn(st, 'pointerdown', (e) => { drag = true; tx = clamp(e.clientX / W(), 0.06, 0.94); });
  mgOn(st, 'pointermove', (e) => { if (drag) tx = clamp(e.clientX / W(), 0.06, 0.94); });
  mgOn(st, 'pointerup', () => { drag = false; });
  mgOn(st, 'pointercancel', () => { drag = false; });
  mgOn(window, 'keydown', (e) => { if (e.key === 'ArrowLeft') kl = true; if (e.key === 'ArrowRight') kr = true; });
  mgOn(window, 'keyup', (e) => { if (e.key === 'ArrowLeft') kl = false; if (e.key === 'ArrowRight') kr = false; });
  mgEvery(cfg.gap || 500, () => {
    if (!MG.playing) return;
    const e = mgEl('span', 'mg-obs', cfg.obs || '🦈');
    e.style.left = rnd(6, 88) + '%'; st.appendChild(e);
    obs.push({ e, y: -50, vy: (150 + (cfg.sp || 1) * 95) * rnd(0.85, 1.2), x: parseFloat(e.style.left) / 100 });
  });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.06, (now - last) / 1000); last = now; left -= dt;
    if (kl) tx = clamp(tx - 0.8 * dt, 0.06, 0.94);
    if (kr) tx = clamp(tx + 0.8 * dt, 0.06, 0.94);
    px += (tx - px) * Math.min(1, dt * 14); place();
    const HH = H();
    obs.forEach((o) => {
      o.y += o.vy * dt; o.e.style.top = o.y + 'px';
      if (o.y > HH - 80 && o.y < HH - 6 && Math.abs(o.x - px) < 0.11) {
        o.y = HH + 100; o.e.remove(); hp--;
        try { Sound.tensionWarn(); vibrate(20); } catch (e) {}
        st.classList.add('mg-shake'); setTimeout(() => st.classList.remove('mg-shake'), 220);
        if (hp <= 0) mgReward(g, false, '체력 소진! ' + (cfg.obs || '장애물') + '에게 잡혔어요');
      }
    });
    obs = obs.filter((o) => { if (o.y > HH + 30) { try { o.e.remove(); } catch (e) {} return false; } return true; });
    mgHud('❤️ ' + '♥'.repeat(Math.max(0, hp)), '⏱ ' + Math.max(0, Math.ceil(left)) + '초', '생존!');
    if (left <= 0 && MG.playing) { mgReward(g, true, '체력 ' + hp + '으로 끝까지 살아남았어요!'); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* 3) TIMING — 움직이는 바늘을 초록 구간에 맞추기 */
function mgTiming(g, st, cfg) {
  let hits = 0, misses = 0, maxMiss = Math.max(1, Math.ceil((cfg.rounds || 3) / 2)), pos = 0, dir = 1, last = mgNow(), zs = 0;
  st.innerHTML = '<div class="mg-tbar"><div class="mg-tzone" id="mgTzone"></div><div class="mg-tmark" id="mgTmark"></div></div><div class="mg-tap-hint">👆 화면을 탭!</div>';
  const zone = st.querySelector('#mgTzone'), mark = st.querySelector('#mgTmark');
  const newZone = () => { zs = rnd(4, 100 - cfg.zone - 4); zone.style.left = zs + '%'; zone.style.width = cfg.zone + '%'; };
  newZone();
  mgHud('✅ ' + hits + '/' + cfg.rounds, '❌ ' + misses + '/' + maxMiss, '⏱ 타이밍!');
  mgMsg('🎯 바늘이 초록 구간에 있을 때 화면을 탭하세요!');
  const judge = () => {
    if (!MG.playing) return;
    const inZone = pos >= zs && pos <= zs + cfg.zone;
    if (inZone) { hits++; try { Sound.perfect && Sound.perfect(); } catch (e) {} }
    else { misses++; try { Sound.deny(); } catch (e) {} }
    mgHud('✅ ' + hits + '/' + cfg.rounds, '❌ ' + misses + '/' + maxMiss, '⏱ 타이밍!');
    st.classList.add(inZone ? 'mg-good' : 'mg-bad'); setTimeout(() => st.classList.remove('mg-good', 'mg-bad'), 220);
    if (hits >= cfg.rounds) { mgReward(g, true, cfg.rounds + '번 모두 맞혔어요!'); return; }
    if (misses >= maxMiss) { mgReward(g, false, '초록 구간을 놓쳤어요! (' + hits + '/' + cfg.rounds + ')'); return; }
    newZone();
  };
  mgOn(st, 'pointerdown', (e) => { e.preventDefault(); judge(); });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    pos += dir * (cfg.sp * 100) * dt;
    if (pos >= 100) { pos = 100; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }
    mark.style.left = pos + '%';
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* 4) CLICKER — 제한시간 연타 */
function mgClicker(g, st, cfg) {
  let score = 0, left = Number(cfg.dur) || 10, last = mgNow();
  const btn = mgEl('button', 'mg-clicker-btn', '<span>' + (cfg.tgt || '🐟') + '</span><small>연타!</small>');
  btn.type = 'button'; st.appendChild(btn);
  const place = () => {
    if (!cfg.move) { btn.style.left = '50%'; btn.style.top = '50%'; return; }
    btn.style.left = rnd(18, 82) + '%'; btn.style.top = rnd(20, 80) + '%';
  };
  place();
  mgHud('⚡ ' + score + '/' + cfg.goal, '⏱ ' + Math.ceil(left) + '초', '');
  mgMsg('👆 ' + (cfg.tgt || '🐟') + '을(를) 미친 듯이 연타!!');
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!MG.playing) return;
    score++;
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    if (cfg.move) place();
    try { Sound.reelClick && Sound.reelClick(); } catch (er) {}
    mgHud('⚡ ' + score + '/' + cfg.goal, '⏱ ' + Math.max(0, Math.ceil(left)) + '초', '');
    if (score >= cfg.goal) mgReward(g, true, cfg.dur + '초 동안 ' + score + '번 연타 성공!');
  });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now; left -= dt;
    mgHud('⚡ ' + score + '/' + cfg.goal, '⏱ ' + Math.max(0, Math.ceil(left)) + '초', '');
    if (left <= 0) { mgReward(g, score >= cfg.goal, '연타 ' + score + '회 / 목표 ' + cfg.goal + '회'); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* 5) MEMORY — 순서 기억 */
function mgMemory(g, st, cfg) {
  const icons = ['🐟', '🐠', '🐙', '🦀', '🐚', '🦑'];
  let round = 0, seq = [], input = [], showing = true;
  st.innerHTML = '<div class="mg-mem-grid" id="mgMemGrid"></div><div class="mg-tap-hint" id="mgMemHint">순서를 기억하세요!</div>';
  const grid = st.querySelector('#mgMemGrid'), hint = st.querySelector('#mgMemHint');
  icons.forEach((ic, i) => {
    const b = mgEl('button', 'mg-mem-btn'); b.type = 'button'; b.dataset.i = i; b.textContent = ic; grid.appendChild(b);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!MG.playing || showing) return;
      const k = Number(b.dataset.i);
      try { Sound.ui(); } catch (er) {}
      b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 160);
      if (k === seq[input.length]) {
        input.push(k);
        if (input.length >= seq.length) {
          round++; input = [];
          if (round >= (cfg.rounds || 1)) { mgReward(g, true, (cfg.rounds || 1) + '라운드 순서 모두 성공!'); return; }
          mgAfter(450, () => playRound());
        }
      } else {
        mgReward(g, false, '순서가 달라요! ' + round + '/' + (cfg.rounds || 1) + ' 라운드');
      }
    });
  });
  const playRound = () => {
    if (!MG.playing) return;
    showing = true; input = []; seq = [];
    for (let i = 0; i < cfg.len; i++) seq.push(Math.floor(Math.random() * icons.length));
    hint.textContent = '👀 잘 보세요! (' + (round + 1) + '/' + (cfg.rounds || 1) + ')';
    mgHud('🧠 라운드 ' + (round + 1) + '/' + (cfg.rounds || 1), '길이 ' + cfg.len, '');
    seq.forEach((k, i) => {
      mgAfter(350 + i * 520, () => {
        const b = grid.children[k]; if (!b) return; b.classList.add('flash');
        try { Sound.ui(); } catch (e) {}
        setTimeout(() => b.classList.remove('flash'), 320);
      });
    });
    mgAfter(350 + seq.length * 520 + 200, () => { if (!MG.playing) return; showing = false; hint.textContent = '👉 순서대로 눌러 보세요!'; });
  };
  playRound();
}

/* 6) REFLEX — 반사 신경 */
function mgReflex(g, st, cfg) {
  let round = 0, hits = 0, phase = 'wait', greenAt = 0;
  st.innerHTML = '<div class="mg-reflex" id="mgReflex">준비…</div>';
  const box = st.querySelector('#mgReflex');
  mgHud('🎯 성공 ' + hits + '/' + cfg.rounds, '⏱ ' + cfg.limit + 'ms 안에!', '');
  mgMsg('🟢 초록으로 바뀌는 순간 재빨리 탭! 너무 빠르면 실패!');
  const nextRound = () => {
    if (!MG.playing) return;
    phase = 'wait'; box.className = 'mg-reflex wait'; box.textContent = '기다리세요…';
    mgHud('🎯 성공 ' + hits + '/' + cfg.rounds, '⏱ ' + cfg.limit + 'ms 안에!', '');
    mgAfter(rnd(650, 1700), () => {
      if (!MG.playing) return;
      phase = 'go'; greenAt = mgNow(); box.className = 'mg-reflex go'; box.textContent = '지금 탭!!';
      try { Sound.perfect && Sound.perfect(); } catch (e) {}
    });
  };
  mgOn(box, 'pointerdown', (e) => {
    e.preventDefault();
    if (!MG.playing) return;
    if (phase === 'wait') { mgReward(g, false, '너무 빨리 눌렀어요!'); return; }
    if (phase !== 'go') return;
    const ms = mgNow() - greenAt;
    if (ms <= cfg.limit) { hits++; round++; }
    else { round++; }
    if (round >= cfg.rounds) {
      mgReward(g, hits >= cfg.rounds, '반사 성공 ' + hits + '/' + cfg.rounds);
      return;
    }
    nextRound();
  });
  mgOn(window, 'keydown', (e) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); box.dispatchEvent(new Event('pointerdown')); } });
  nextRound();
}

/* 7) COUNT — 개수 세기 */
function mgCount(g, st, cfg) {
  let round = 0, hits = 0, phase = 'show';
  st.innerHTML = '<div class="mg-count-zone" id="mgCountZone"></div><div class="mg-count-ans" id="mgCountAns"></div><div class="mg-tap-hint" id="mgCountHint">개수를 세어 보세요!</div>';
  const zone = st.querySelector('#mgCountZone'), ans = st.querySelector('#mgCountAns'), hint = st.querySelector('#mgCountHint');
  const startRound = () => {
    if (!MG.playing) return;
    phase = 'show'; ans.innerHTML = ''; zone.innerHTML = '';
    const n = Math.floor(rnd(3, 10));
    for (let i = 0; i < n; i++) {
      const e = mgEl('span', 'mg-count-item', g.emoji || '🐟');
      e.style.left = rnd(5, 88) + '%'; e.style.top = rnd(6, 78) + '%'; e.style.transform = 'rotate(' + rnd(-20, 20) + 'deg)';
      zone.appendChild(e);
    }
    mgHud('🔢 라운드 ' + (round + 1) + '/' + cfg.rounds, '✅ ' + hits, '');
    hint.textContent = '👀 개수를 세세요!';
    mgAfter(cfg.show || 1500, () => {
      if (!MG.playing) return;
      phase = 'answer'; zone.innerHTML = '';
      hint.textContent = '👉 정답을 고르세요!';
      const opts = [n - 1, n, n + 1].filter((x) => x > 0);
      opts.sort(() => Math.random() - 0.5);
      opts.forEach((v) => {
        const b = mgEl('button', 'mg-ans-btn', String(v)); b.type = 'button';
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (!MG.playing || phase !== 'answer') return;
          try { Sound.ui(); } catch (er) {}
          if (v === n) hits++;
          round++;
          if (round >= cfg.rounds) { mgReward(g, hits >= Math.ceil(cfg.rounds * 0.6), '정답 ' + hits + '/' + cfg.rounds); return; }
          startRound();
        });
        ans.appendChild(b);
      });
    });
  };
  startRound();
}

/* 8) COMBO — 방향 콤보 */
function mgCombo(g, st, cfg) {
  const arrows = [['⬆️', 'ArrowUp'], ['⬇️', 'ArrowDown'], ['⬅️', 'ArrowLeft'], ['➡️', 'ArrowRight']];
  let cur = 0, score = 0, combo = 0, left = Number(cfg.dur) || 15, last = mgNow(), gap = cfg.gap || 850;
  st.innerHTML = '<div class="mg-combo-prompt" id="mgComboPrompt">⬆️</div><div class="mg-combo-pad"><button type="button" data-dir="0">⬆️</button><button type="button" data-dir="1">⬇️</button><button type="button" data-dir="2">⬅️</button><button type="button" data-dir="3">➡️</button></div>';
  const prompt = st.querySelector('#mgComboPrompt'), pad = st.querySelector('.mg-combo-pad');
  const showNext = () => { cur = Math.floor(Math.random() * 4); prompt.textContent = arrows[cur][0]; prompt.classList.remove('pop'); void prompt.offsetWidth; prompt.classList.add('pop'); };
  showNext();
  mgHud('⚡ ' + score + '/' + cfg.goal, '🔥 콤보 ' + combo, '⏱ ' + Math.ceil(left) + '초');
  mgMsg('👉 표시된 방향 버튼(또는 방향키)을 빠르게 누르세요!');
  const hitDir = (d) => {
    if (!MG.playing) return;
    if (d === cur) {
      score++; combo++;
      try { Sound.ui(); } catch (e) {}
      if (cfg.dur - left > 3 && gap > 420) gap = Math.max(420, gap * 0.96);
      showNext();
      mgHud('⚡ ' + score + '/' + cfg.goal, '🔥 콤보 ' + combo, '⏱ ' + Math.ceil(left) + '초');
      if (score >= cfg.goal) mgReward(g, true, score + '개 성공!');
    } else {
      combo = 0; try { Sound.deny(); } catch (e) {}
      st.classList.add('mg-bad'); setTimeout(() => st.classList.remove('mg-bad'), 200);
      showNext(); mgHud('⚡ ' + score + '/' + cfg.goal, '🔥 콤보 ' + combo, '⏱ ' + Math.ceil(left) + '초');
    }
  };
  pad.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); hitDir(Number(b.dataset.dir)); }));
  mgOn(window, 'keydown', (e) => {
    if (!/^Arrow/.test(e.key)) return; e.preventDefault();
    const i = arrows.findIndex((a) => a[1] === e.key); if (i >= 0) hitDir(i);
  });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now; left -= dt;
    mgHud('⚡ ' + score + '/' + cfg.goal, '🔥 콤보 ' + combo, '⏱ ' + Math.max(0, Math.ceil(left)) + '초');
    if (left <= 0) { mgReward(g, score >= cfg.goal, '성공 ' + score + '/' + cfg.goal); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* ================= 시작 · 중단 · 전파 ================= */
function hashStrV35(s) { let h = 2166136261; s = String(s || ''); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }
function pickMinigame(id, seed) {
  if (id === 'random' || !id) {
    const n = (seed != null) ? (Number(seed) >>> 0) : Math.floor(Math.random() * 1000000);
    return MG_GAMES[n % MG_GAMES.length];
  }
  return MG_MAP[id] || MG_GAMES[hashStrV35(id) % MG_GAMES.length];
}
function startMinigame(id, opts) {
  opts = opts || {};
  let g;
  if (opts.seed != null) g = pickMinigame(id, hashStrV35(opts.seed));
  else g = pickMinigame(id);
  openMinigameLocal(g, opts);
  if (opts.broadcast !== false) {
    const payload = { minigame: true, mgId: g.id, mgSeed: opts.seed || '', durationSec: Math.round(Number(opts.durationSec) || 0), sender: (typeof state !== 'undefined' && state.name) ? state.name : '어드민' };
    try {
      if (MP.status === 'host') broadcastEvent(Object.assign({ type: 'notice', from: payload.sender }, payload));
      else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: Object.assign({ kind: 'notice', from: payload.sender }, payload) });
      globalPublish('notice', payload);
    } catch (e) {}
  }
  return g;
}
function stopMinigameGlobal() {
  closeMinigameLocal();
  try {
    const payload = { minigame: true, minigameStop: true, sender: (typeof state !== 'undefined' && state.name) ? state.name : '어드민' };
    if (MP.status === 'host') broadcastEvent(Object.assign({ type: 'notice', from: payload.sender }, payload));
    else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: Object.assign({ kind: 'notice', from: payload.sender }, payload) });
    globalPublish('notice', payload);
  } catch (e) {}
}
function openMinigameFromRemote(mgId, mgSeed, from, durSec) {
  const g = pickMinigame(mgId || 'random', mgSeed ? hashStrV35(mgSeed) : undefined);
  openMinigameLocal(g, { remote: true, from: from || '어드민', durationSec: durSec });
}
window.startMinigame = startMinigame;
window.stopMinigameGlobal = stopMinigameGlobal;
window.openMinigameLocal = openMinigameLocal;
window.closeMinigameLocal = closeMinigameLocal;

/* 수신측: 방 이벤트 · 호스트 중계 · 전섭 동기화 */
const _mgOrigHandleEvent = window.handleEvent;
window.handleEvent = function (event) {
  if (event && event.type === 'notice' && event.minigame) {
    if (event.minigameStop) { closeMinigameLocal(); return; }
    openMinigameFromRemote(event.mgId, event.mgSeed, event.from, event.durationSec);
    return;
  }
  return _mgOrigHandleEvent.apply(this, arguments);
};
const _mgOrigHostRelay = window.hostHandleAdminRelay;
window.hostHandleAdminRelay = function (payload, fromPid) {
  if (payload && payload.kind === 'notice' && payload.minigame) {
    const fromName = (ROOM.players[fromPid] && ROOM.players[fromPid].name) || state.name || '어드민';
    if (payload.minigameStop) broadcastEvent({ type: 'notice', minigame: true, minigameStop: true, from: fromName });
    else broadcastEvent({ type: 'notice', minigame: true, mgId: payload.mgId, mgSeed: payload.mgSeed || '', durationSec: payload.durationSec || 0, from: fromName });
    return;
  }
  return _mgOrigHostRelay.apply(this, arguments);
};
if (typeof GLOBAL !== 'undefined' && GLOBAL && typeof GLOBAL.applyGlobal === 'function' && !GLOBAL._mgWrapped) {
  const _mgOrigApply = GLOBAL.applyGlobal;
  GLOBAL.applyGlobal = function (kind, p, opts) {
    if (kind === 'notice' && p && p.minigame) {
      const o = opts || {}; const ageMs = o.createdAt ? (Date.now() - new Date(o.createdAt).getTime()) : 0;
      if (o.backfill && ageMs > 60000) return;
      if (p.minigameStop) closeMinigameLocal();
      else openMinigameFromRemote(p.mgId, p.mgSeed, p.sender || p.from || '전섭 어드민', p.durationSec);
      return;
    }
    return _mgOrigApply.apply(this, arguments);
  };
  GLOBAL._mgWrapped = true;
}

/* ================= 핵 패널 🎮 미니게임 탭 ================= */
let MG_UI = { q: '', cat: 'all' };
function renderMGList() {
  const list = $('mgList'); if (!list) return;
  const q = MG_UI.q.trim().toLowerCase();
  const arr = MG_GAMES.filter((g) => (MG_UI.cat === 'all' || g.kind === MG_UI.cat) && (!q || g.name.toLowerCase().indexOf(q) >= 0 || g.desc.toLowerCase().indexOf(q) >= 0 || g.id.indexOf(q) >= 0));
  const cnt = $('mgCount'); if (cnt) cnt.textContent = '🎮 ' + arr.length + ' / ' + MG_GAMES.length + '종';
  list.innerHTML = arr.length ? arr.map((g) => '<button type="button" class="mg-item" data-mgid="' + g.id + '"><span class="mi-emo">' + g.emoji + '</span><span class="mi-body"><b>' + esc(g.name) + '</b><small>' + esc(g.cat) + ' · ' + esc(g.desc) + '</small></span><span class="mi-rw">+' + fmt(g.cfg.rw) + '🪙</span><span class="mi-go">▶</span></button>').join('')
    : '<div class="hack-note" style="padding:12px">검색 결과가 없어요. 다른 단어로 찾아보세요!</div>';
}
function injectMGTab() {
  const tabs = document.querySelector('#hackModal .hack-tabs');
  const sheet = document.querySelector('#hackModal .hack-sheet');
  if (!tabs || !sheet) return;
  if (!$('htab-minigame')) {
    const b = document.createElement('button'); b.className = 'hack-tab'; b.type = 'button'; b.dataset.htab = 'minigame'; b.textContent = '🎮 미니게임';
    b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab('minigame'); });
    tabs.appendChild(b);
    const sec = document.createElement('section'); sec.className = 'hack-pane'; sec.id = 'htab-minigame';
    const cats = '<option value="all">전체 카테고리</option>' + Object.keys(MG_KINDS).map((k) => '<option value="' + k + '">' + MG_KINDS[k] + '</option>').join('');
    sec.innerHTML = '<div class="hack-title">🎮 미니게임 100종 <small>기본 OFF — 핵에서 시작할 때만 전섭에 열려요! 클리어하면 코인 보상!</small></div>'
      + '<div class="hack-card"><div class="hack-row"><input id="mgSearch" class="hack-input" type="text" placeholder="🔍 미니게임 검색 (예: 상어, 코인, 타이밍…)" style="flex:1;min-width:150px"><select id="mgCat" class="hack-input" aria-label="카테고리">' + cats + '</select><span class="hack-chip" id="mgCount">🎮 100종</span></div>'
      + '<div class="hack-row"><button type="button" class="hack-btn gold" id="mgRandomBtn">🎲 랜덤 미니게임 쏘기</button><button type="button" class="hack-btn danger" id="mgGlobalStop">⏹ 중단</button><span class="hack-note">게임을 누르거나 검색해서 ▶ 전섭 시작</span></div></div>'
      + '<div id="mgList" class="mg-list"></div>';
    sheet.appendChild(sec);
    $('mgSearch').addEventListener('input', (e) => { MG_UI.q = e.target.value || ''; renderMGList(); });
    $('mgCat').addEventListener('change', (e) => { MG_UI.cat = e.target.value || 'all'; renderMGList(); try { Sound.ui(); } catch (er) {} });
    $('mgRandomBtn').addEventListener('click', () => { try { Sound.unlock(); } catch (e) {} const g = startMinigame('random', { source: 'hack' }); showToast('🎲 랜덤 미니게임: ' + g.emoji + ' ' + g.name + '!', 'good'); });
    $('mgGlobalStop').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} stopMinigameGlobal(); showToast('⏹ 미니게임을 중단했어요.', 'info'); });
    $('mgList').addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('[data-mgid]') : null; if (!b) return;
      try { Sound.unlock(); } catch (er) {}
      const g = startMinigame(b.dataset.mgid, { source: 'hack' });
      showToast('🎮 「' + g.name + '」 전섭 시작!', 'good');
    });
    renderMGList();
  }
  const _origSwitch = window.switchHackTab;
  if (!window.switchHackTab._mg) {
    const wrapped = function (tab) {
      if (tab === 'minigame') {
        HACK.tab = 'minigame';
        document.querySelectorAll('.hack-tab').forEach((b) => b.classList.toggle('on', b.dataset.htab === 'minigame'));
        document.querySelectorAll('.hack-pane').forEach((p) => p.classList.toggle('on', p.id === 'htab-minigame'));
        try { if (typeof restoreLightPanesToAdmin === 'function') restoreLightPanesToAdmin(); } catch (e) {}
        try { renderMGList(); } catch (e) {}
        return;
      }
      return _origSwitch.apply(this, arguments);
    };
    wrapped._mg = true;
    window.switchHackTab = wrapped;
  }
}

/* ================= 스케줄러 · 어드뷰즈 순서 연동 ================= */
function mgOptionsHTML(prefix) {
  return '<option value="random">🎲 랜덤 미니게임</option>' + MG_GAMES.map((g) => '<option value="' + g.id + '">' + g.emoji + ' ' + esc(g.name) + ' (+' + fmt(g.cfg.rw) + '🪙)</option>').join('');
}
function injectMGInSchedAndSeq() {
  if (typeof SEQ_SAVED_TYPES !== 'undefined' && Array.isArray(SEQ_SAVED_TYPES) && !SEQ_SAVED_TYPES.includes('minigame')) SEQ_SAVED_TYPES.push('minigame');
  if (typeof SEQ_SAVED_SHORT !== 'undefined') SEQ_SAVED_SHORT.minigame = '미니게임';
  /* 이벤트 스케줄러 */
  document.querySelectorAll('[data-sched="type"]').forEach((sel) => {
    if (!sel.querySelector('option[value="countdown"]')) sel.insertAdjacentHTML('beforeend', '<option value="countdown">⏱ 일반 카운트다운</option><option value="minigame">🎮 미니게임 시작</option>');
    const row = sel.parentNode;
    if (row && !row.querySelector('[data-sched="mgPick"]')) {
      const pick = document.createElement('select'); pick.className = 'hack-input'; pick.dataset.sched = 'mgPick'; pick.dataset.schedOpt = 'minigame'; pick.hidden = true;
      pick.setAttribute('aria-label', '시작할 미니게임'); pick.innerHTML = mgOptionsHTML('s');
      row.appendChild(pick);
    }
  });
  /* 어드밴즈 순서 빌더 */
  const st = $('seqStepType');
  if (st && !st.querySelector('option[value="minigame"]')) { const o = document.createElement('option'); o.value = 'minigame'; o.textContent = '🎮 미니게임 시작'; st.appendChild(o); }
  const builder = document.querySelector('#htab-seq .seq-builder');
  if (builder && !builder.querySelector('[data-seqopt="minigame"]')) {
    const div = document.createElement('div'); div.className = 'seq-opt'; div.dataset.seqopt = 'minigame'; div.hidden = true;
    div.innerHTML = '<select id="seqMgPick" class="hack-input" aria-label="미니게임 선택">' + mgOptionsHTML('q') + '</select><span class="hack-note">🎮 전섭에 미니게임을 열어요 (클리어하면 코인 보상)</span>';
    builder.appendChild(div);
  }
}
function syncMGSchedPicker(root) {
  if (!root) return;
  const ts = root.querySelector && root.querySelector('[data-sched="type"]'); if (!ts) return;
  const pick = root.querySelector('[data-sched="mgPick"]'); const txt = root.querySelector('[data-sched="text"]');
  if (!pick || !txt) return;
  if (ts.value === 'minigame') txt.value = '__mg:' + (pick.value || 'random');
  else if (txt.value.indexOf('__mg:') === 0) txt.value = '';
}
document.addEventListener('change', (e) => {
  try {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.sched === 'type') { const root = t.closest('[data-sched-scope]'); syncMGSchedPicker(root); }
    if (t.dataset.sched === 'mgPick') { const root = t.closest('[data-sched-scope]'); syncMGSchedPicker(root); }
  } catch (er) {}
});

/* 순서 스텝: 추가 · 표시 · 실행 */
const _mgOrigStepTitle = window.seqStepTitle;
window.seqStepTitle = function (s) { if (s && s.type === 'minigame') return '미니게임 시작'; return _mgOrigStepTitle.apply(this, arguments); };
const _mgOrigStepIcon = window.seqStepIcon;
window.seqStepIcon = function (s) { if (s && s.type === 'minigame') return '🎮'; return _mgOrigStepIcon.apply(this, arguments); };
const _mgOrigStepSummary = window.seqStepSummary;
window.seqStepSummary = function (s) {
  if (s && s.type === 'minigame') {
    const id = s.minigameId || 'random';
    if (id === 'random') return '🎲 랜덤 미니게임 시작';
    const g = MG_MAP[id]; return '🎮 ' + (g ? (g.emoji + ' ' + g.name) : id) + ' 시작';
  }
  return _mgOrigStepSummary.apply(this, arguments);
};
const _mgOrigAddSeq = window.addSeqStepFromBuilder;
window.addSeqStepFromBuilder = function () {
  const typeEl = $('seqStepType'); const type = typeEl ? typeEl.value : 'text';
  if (type === 'minigame') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const pickEl = $('seqMgPick'); const mid = pickEl ? pickEl.value : 'random';
    const step = { type: 'minigame', minigameId: (mid && MG_MAP[mid]) ? mid : 'random' };
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  return _mgOrigAddSeq.apply(this, arguments);
};
const _mgOrigExecStep = window.execSeqStep;
window.execSeqStep = async function (step, token) {
  if (step && step.type === 'minigame') {
    try { Sound.unlock(); } catch (e) {}
    const g = startMinigame(step.minigameId || 'random', { source: 'seq', from: state.name || '어드민' });
    seqLogLine('   🎮 미니게임 시작: ' + g.emoji + ' ' + g.name + ' (+' + fmt(g.cfg.rw) + '🪙)', 'ok');
    await seqSleep(450, token);
    return;
  }
  return _mgOrigExecStep.apply(this, arguments);
};

/* 초기화 */
function initMGv35() {
  try { injectMGTab(); } catch (e) {}
  try { injectMGInSchedAndSeq(); } catch (e) {}
  try { if (typeof renderSchedPanel === 'function') renderSchedPanel(); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { initMGv35(); } catch (e) {} });
else { try { initMGv35(); } catch (e) {} }
