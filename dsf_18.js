'use strict';
/* ============================================================
   전설의 심해 낚시 v3.5.1 — dsf_18.js (dsf_17 뒤에 로드)
   1) 맨 아래 5종(mg96~mg100)을 각각 다른 룰·모습·손맛으로 차별화
      · mg96 🥁 리듬 교대 러시 · mg97 🔢 순서 숫자 터치 · mg98 🎚️ 차지 게이지 스톱
      · mg99 🗂️ 좌우 분류 대작전 · mg100 👑 최종 보스 황금 3연타
   2) 핵 패널 🎮 미니게임 탭에 ⏱ 제한 시간 선택(10/15/20/30/60초 + 직접 입력) → 전섭 동일 적용
   ============================================================ */

/* ---------- 1. mg96~mg100 메타 교체 ---------- */
const MG18_META = {
  mg96: ['⬅️➡️ 리듬 교대 러시', 'rush', '🥁', '박자에 맞춰 왼쪽·오른쪽 패드를 번갈아 두드려라!', { dur: 15, gap: 620, goal: 18, rw: 1150 }],
  mg97: ['🔢 순서 숫자 터치', 'order', '🔢', '화면 곳곳에 튀어나온 숫자를 1→2→3… 순서대로 터치!', { dur: 15, goal: 14, count: 7, rw: 1150 }],
  mg98: ['🎚️ 차지 게이지 스톱', 'charge', '🎚️', '꾹 눌러 게이지를 올리다가 초록 구간에서 정확히 손을 떼라!', { rounds: 5, goal: 4, rw: 1150 }],
  mg99: ['🗂️ 좌우 분류 대작전', 'sort', '🗂️', '💎은 오른쪽 📦, 💣은 왼쪽 🗑️! 떨어지기 전에 빨리 분류해라!', { dur: 15, gap: 980, goal: 16, tgt: '💎', trap: '💣', rw: 1200 }],
  mg100: ['👑 최종 보스 황금 3연타', 'boss', '👹', '최종 보스 등장! 황금 버튼을 3연타 콤보로 퍼부어 보스를 쓰러뜨려라!', { dur: 18, goal: 24, rw: 1500 }]
};
try {
  Object.assign(MG_KINDS, { rush: '교대', order: '순서', charge: '차지', sort: '분류', boss: '보스' });
  delete MG_KINDS.combo; /* 맨 아래 5종이 모두 새 엔진으로 바뀜 → 빈 '콤보' 카테고리 정리 */
  Object.keys(MG18_META).forEach((id) => {
    const g = MG_MAP[id]; if (!g) return;
    const m = MG18_META[id];
    g.name = m[0]; g.kind = m[1]; g.emoji = m[2]; g.desc = m[3]; g.cfg = m[4]; g.cat = MG_KINDS[m[1]];
  });
  const catSel = $('mgCat');
  if (catSel) {
    const co = catSel.querySelector('option[value="combo"]'); if (co) co.remove();
    ['rush', 'order', 'charge', 'sort', 'boss'].forEach((k) => { if (!catSel.querySelector('option[value="' + k + '"]')) catSel.insertAdjacentHTML('beforeend', '<option value="' + k + '">' + MG_KINDS[k] + '</option>'); });
  }
} catch (e) {}

/* ---------- 2. mg96 🥁 리듬 교대 러시 ---------- */
function mg18AltRush(g, st, cfg) {
  let score = 0, combo = 0, side = 0, beatAt = mgNow(), gap = cfg.gap || 620, left = Number(cfg.dur) || 15, last = mgNow();
  st.innerHTML = '<div class="mg-alt-prompt" id="mgAltP">⬅️</div><button type="button" class="mg-alt-pad l" data-s="0">⬅️</button><button type="button" class="mg-alt-pad r" data-s="1">➡️</button>';
  const pr = st.querySelector('#mgAltP'), pads = st.querySelectorAll('.mg-alt-pad');
  const hud = () => mgHud('⚡ ' + score + '/' + cfg.goal, '🔥 콤보 ' + combo, '⏱ ' + Math.max(0, Math.ceil(left)) + '초');
  const show = () => { pr.textContent = side ? '➡️' : '⬅️'; pr.classList.remove('pop'); void pr.offsetWidth; pr.classList.add('pop'); pads[side].classList.add('on'); pads[1 - side].classList.remove('on'); beatAt = mgNow(); };
  show(); hud();
  mgMsg('🥁 박자에 맞춰 ⬅️➡️ 를 번갈아 두드려라! (화면 패드 · ← → 키)');
  const hit = (s) => {
    if (!MG.playing) return;
    if (s === side) {
      score++; combo++; try { Sound.ui(); } catch (e) {}
      side = 1 - side; if (cfg.dur - left > 3 && gap > 360) gap = Math.max(360, gap * 0.97);
      show(); hud();
      if (score >= cfg.goal) mgReward(g, true, score + '개 성공!');
    } else {
      combo = 0; try { Sound.deny(); } catch (e) {}
      st.classList.add('mg-bad'); setTimeout(() => st.classList.remove('mg-bad'), 200);
      pads[s].classList.add('wrong'); setTimeout(() => pads[s].classList.remove('wrong'), 160); hud();
    }
  };
  pads.forEach((b) => mgOn(b, 'pointerdown', (e) => { e.preventDefault(); hit(Number(b.dataset.s)); }));
  mgOn(window, 'keydown', (e) => { if (e.key === 'ArrowLeft') hit(0); else if (e.key === 'ArrowRight') hit(1); });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now; left -= dt;
    if (now - beatAt > gap * 1.9) { combo = 0; side = 1 - side; show(); }
    hud();
    if (left <= 0) { mgReward(g, score >= cfg.goal, '성공 ' + score + '/' + cfg.goal); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* ---------- 3. mg97 🔢 순서 숫자 터치 ---------- */
function mg18NumOrder(g, st, cfg) {
  let score = 0, combo = 0, left = Number(cfg.dur) || 15, last = mgNow(), next = 1, count = clamp(Math.round(cfg.count || 7), 4, 9);
  st.innerHTML = '<div class="mg-num-zone" id="mgNumZone"></div>';
  const zone = st.querySelector('#mgNumZone');
  const hud = () => mgHud('🎯 ' + score + '/' + cfg.goal, '👉 다음 숫자: ' + next, '⏱ ' + Math.max(0, Math.ceil(left)) + '초');
  const deal = () => {
    zone.innerHTML = ''; next = 1; const spots = [];
    for (let i = 1; i <= count; i++) {
      let x = 10, y = 10, ok = false, t = 0;
      while (!ok && t++ < 40) { x = rnd(6, 72); y = rnd(6, 62); ok = spots.every((p) => Math.abs(p.x - x) > 21 || Math.abs(p.y - y) > 24); }
      spots.push({ x, y });
      const b = mgEl('button', 'mg-num-b', String(i)); b.type = 'button'; b.style.left = x + '%'; b.style.top = y + '%'; b.dataset.n = i;
      zone.appendChild(b);
      mgOn(b, 'pointerdown', (e) => {
        e.preventDefault(); if (!MG.playing || !b.isConnected) return;
        if (Number(b.dataset.n) === next) {
          score++; combo++; next++; b.classList.add('hit'); try { Sound.ui(); } catch (er) {}
          setTimeout(() => { try { b.remove(); } catch (er) {} }, 150);
          if (next > count) { deal(); }
          hud();
          if (score >= cfg.goal) mgReward(g, true, score + '개 성공!');
        } else {
          combo = 0; try { Sound.deny(); } catch (er) {}
          st.classList.add('mg-bad'); setTimeout(() => st.classList.remove('mg-bad'), 200); hud();
        }
      });
    }
    hud();
  };
  deal();
  mgMsg('🔢 1번부터 차례대로 터치! 전부 누르면 새 숫자들이 다시 튀어나와요!');
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now; left -= dt;
    mgHud('🎯 ' + score + '/' + cfg.goal, '👉 다음 숫자: ' + next, '⏱ ' + Math.max(0, Math.ceil(left)) + '초');
    if (left <= 0) { mgReward(g, score >= cfg.goal, '성공 ' + score + '/' + cfg.goal); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* ---------- 4. mg98 🎚️ 차지 게이지 스톱 ---------- */
function mg18Charge(g, st, cfg) {
  const rounds = clamp(Math.round(cfg.rounds || 5), 2, 12), need = clamp(Math.round(cfg.goal || 4), 1, rounds);
  let hits = 0, round = 0, pos = 0, holding = false, active = false, zs = 55, zw = 18, last = mgNow();
  st.innerHTML = '<div class="mg-charge"><div class="mg-charge-zone" id="mgChZone"></div><div class="mg-charge-fill" id="mgChFill"></div></div><div class="mg-charge-hint" id="mgChHint"></div>';
  const zone = st.querySelector('#mgChZone'), fill = st.querySelector('#mgChFill'), hint = st.querySelector('#mgChHint');
  const hud = () => mgHud('✅ 성공 ' + hits + '/' + need, '🔄 라운드 ' + Math.min(round + 1, rounds) + '/' + rounds, '');
  const newRound = () => {
    if (!MG.playing) return;
    pos = 0; holding = false; active = true; zw = Math.max(9, 20 - round * 1.6); zs = rnd(44, 86 - zw);
    zone.style.left = zs + '%'; zone.style.width = zw + '%'; fill.style.width = '0%';
    hint.textContent = '👇 꾹 눌렀다가 초록 구간에서 떼세요! (터치/마우스/Space)';
    hud();
  };
  const judge = () => {
    if (!active) return;
    active = false; holding = false;
    const ok = pos >= zs && pos <= zs + zw;
    if (ok) { hits++; try { Sound.perfect && Sound.perfect(); } catch (e) {} }
    else { try { Sound.deny(); } catch (e) {} }
    st.classList.add(ok ? 'mg-good' : 'mg-bad'); setTimeout(() => st.classList.remove('mg-good', 'mg-bad'), 220);
    round++; hud();
    if (round >= rounds) { mgReward(g, hits >= need, '성공 ' + hits + '/' + rounds + ' · 목표 ' + need); return; }
    mgAfter(520, newRound);
  };
  mgOn(st, 'pointerdown', (e) => { e.preventDefault(); if (active) holding = true; });
  mgOn(st, 'pointerup', () => { if (active && holding) judge(); });
  mgOn(st, 'pointercancel', () => { if (active && holding) judge(); });
  mgOn(window, 'keydown', (e) => { if (e.code === 'Space' && active && !holding) { e.preventDefault(); holding = true; } });
  mgOn(window, 'keyup', (e) => { if (e.code === 'Space' && active && holding) judge(); });
  mgMsg('🎚️ 게이지를 초록 구간에 맞춰 멈춰라! ' + need + '/' + rounds + ' 성공하면 클리어!');
  newRound();
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (active && holding) {
      pos += (0.62 + round * 0.11 + (cfg.sp || 0) * 0.1) * 100 * dt;
      if (pos >= 100) { pos = 100; fill.style.width = '100%'; judge(); }
      else fill.style.width = pos + '%';
    }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* ---------- 5. mg99 🗂️ 좌우 분류 대작전 ---------- */
function mg18SortBins(g, st, cfg) {
  let score = 0, combo = 0, left = Number(cfg.dur) || 15, last = mgNow(), cur = null, nextAt = mgNow() + 350, gap = cfg.gap || 980;
  const GOOD = cfg.tgt || '💎', BAD = cfg.trap || '💣';
  st.innerHTML = '<div class="mg-sort-item" id="mgSortItem">' + GOOD + '</div><div class="mg-sort-rule">' + GOOD + ' → 오른쪽 📦 · ' + BAD + ' → 왼쪽 🗑️</div><button type="button" class="mg-sort-bin l" data-b="l">🗑️<small>◀ 왼쪽</small></button><button type="button" class="mg-sort-bin r" data-b="r">📦<small>오른쪽 ▶</small></button>';
  const item = st.querySelector('#mgSortItem'), bins = st.querySelectorAll('.mg-sort-bin');
  const hud = () => mgHud('🎯 ' + score + '/' + cfg.goal, '🔥 콤보 ' + combo, '⏱ ' + Math.max(0, Math.ceil(left)) + '초');
  const spawn = () => {
    const bad = Math.random() < 0.4;
    cur = { bad, exp: bad ? 'l' : 'r', at: mgNow(), ttl: gap * 1.65 };
    item.textContent = bad ? BAD : GOOD; item.style.top = '22%';
    item.classList.remove('pop'); void item.offsetWidth; item.classList.add('pop');
    hud();
  };
  const pick = (b) => {
    if (!MG.playing || !cur) return;
    const btn = st.querySelector('.mg-sort-bin.' + b);
    btn.classList.add('on'); setTimeout(() => btn.classList.remove('on'), 150);
    if (b === cur.exp) {
      score++; combo++; cur = null; item.style.top = '68%'; item.textContent = '✅';
      try { Sound.ui(); } catch (e) {} nextAt = mgNow() + 220;
    } else {
      combo = 0; score = Math.max(0, score - 1); cur = null; item.textContent = '❌';
      try { Sound.deny(); } catch (e) {} st.classList.add('mg-bad'); setTimeout(() => st.classList.remove('mg-bad'), 200); nextAt = mgNow() + 260;
    }
    hud();
    if (score >= cfg.goal) mgReward(g, true, score + '개 성공!');
  };
  bins.forEach((b) => mgOn(b, 'pointerdown', (e) => { e.preventDefault(); pick(b.dataset.b); }));
  mgOn(window, 'keydown', (e) => { if (e.key === 'ArrowLeft') pick('l'); else if (e.key === 'ArrowRight') pick('r'); });
  mgMsg('🗂️ ' + GOOD + '은 오른쪽, ' + BAD + '은 왼쪽! (버튼 · ← → 키)');
  hud();
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now; left -= dt;
    if (cur && now - cur.at > cur.ttl) { cur = null; combo = 0; item.textContent = '💨'; nextAt = now + 220; hud(); }
    if (!cur && now >= nextAt) spawn();
    if (left <= 0) { mgReward(g, score >= cfg.goal, '성공 ' + score + '/' + cfg.goal); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* ---------- 6. mg100 👑 최종 보스 황금 3연타 ---------- */
function mg18BossFinale(g, st, cfg) {
  const goal = Math.max(6, Math.round(cfg.goal || 24));
  let score = 0, combo = 0, streak = 0, lastTap = 0, left = Number(cfg.dur) || 18, last = mgNow(), waveFlash = mgNow();
  st.innerHTML = '<div class="mg-boss-hp"><i id="mgBossHp"></i></div><div class="mg-boss-emoji" id="mgBossE">👹</div><div class="mg-boss-count" id="mgBossC"></div><button type="button" class="mg-boss-btn" id="mgBossBtn">👊<small>3연타!</small></button>';
  const boss = st.querySelector('#mgBossE'), hp = st.querySelector('#mgBossHp'), cnt = st.querySelector('#mgBossC'), btn = st.querySelector('#mgBossBtn');
  const hud = () => { mgHud('💥 ' + score + '/' + goal, '🔥 콤보 ' + combo, '⏱ ' + Math.max(0, Math.ceil(left)) + '초'); hp.style.width = Math.max(0, 100 - (score / goal) * 100) + '%'; };
  const refresh = () => { cnt.textContent = streak === 0 ? '👊 3연타로 공격!' : (streak === 1 ? '👊👊 한 번 더!' : '👊👊👊 지금!!'); };
  hud(); refresh();
  mgMsg('👑 황금 버튼(또는 Space)을 3연타 콤보로 퍼부어라! 끊기면 콤보 리셋!');
  const tap = () => {
    if (!MG.playing) return;
    const now = mgNow();
    if (streak > 0 && now - lastTap > 620) { streak = 0; combo = 0; try { Sound.deny(); } catch (e) {} }
    streak++; lastTap = now;
    btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
    try { Sound.reelClick && Sound.reelClick(); } catch (e) {}
    if (streak >= 3) {
      streak = 0; score += 3; combo++;
      try { Sound.perfect && Sound.perfect(); vibrate && vibrate(18); } catch (e) {}
      boss.classList.add('hurt'); setTimeout(() => boss.classList.remove('hurt'), 160);
      boss.textContent = score >= goal * 0.66 ? '😱' : (score >= goal * 0.33 ? '😨' : '👹');
      waveFlash = now; st.classList.add('mg-good'); setTimeout(() => st.classList.remove('mg-good'), 150);
      hud();
      if (score >= goal) { mgReward(g, true, '보스 격파! ' + goal + '타 달성 · 콤보 ' + combo); return; }
    } else hud();
    refresh();
  };
  mgOn(btn, 'pointerdown', (e) => { e.preventDefault(); tap(); });
  mgOn(window, 'keydown', (e) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); tap(); } });
  const tick = () => {
    if (!MG.playing) return;
    const now = mgNow(), dt = Math.min(0.05, (now - last) / 1000); last = now; left -= dt;
    if (streak > 0 && now - lastTap > 620) { streak = 0; combo = 0; refresh(); hud(); }
    if (left <= 0) { mgReward(g, score >= goal, '점수 ' + score + ' / 목표 ' + goal); return; }
    MG.raf = requestAnimationFrame(tick);
  };
  MG.raf = requestAnimationFrame(tick);
}

/* ---------- 7. mg96~mg100 디스패치 ---------- */
const MG18_FN = { mg96: mg18AltRush, mg97: mg18NumOrder, mg98: mg18Charge, mg99: mg18SortBins, mg100: mg18BossFinale };
const _v18OrigRunMG = window.runMGGame;
window.runMGGame = runMGGame = function (g) {
  const f = g && MG18_FN[g.id];
  if (f) { const st = $('mgStage'); if (st) st.innerHTML = ''; MG.state = {}; return f(g, st, g.cfg); }
  return _v18OrigRunMG.apply(this, arguments);
};

/* ---------- 8. ⏱ 제한 시간(초) — 핵 미니게임 탭 상단 선택 · 전섭 동일 적용 ---------- */
const MG18_DUR_KEY = 'dsf_mg_dur_v1';
let MG18_DUR = 15;
function mg18DurGet() { return MG18_DUR; }
function mg18DurSet(v) {
  const n = clamp(Math.round(Number(v) || 0), 5, 180);
  MG18_DUR = n || 0;
  try { localStorage.setItem(MG18_DUR_KEY, String(MG18_DUR)); } catch (e) {}
  mg18RenderDur();
}
function mg18RenderDur() {
  document.querySelectorAll('#htab-minigame [data-mgdur]').forEach((b) => b.classList.toggle('on', Number(b.dataset.mgdur) === MG18_DUR));
  const inp = $('mgDurCustom'); if (inp && document.activeElement !== inp) inp.value = MG18_DUR ? String(MG18_DUR) : '';
  const st = $('mgDurState'); if (st) st.textContent = MG18_DUR ? ('⏱ ' + MG18_DUR + '초로 전섭 시작!') : '게임 기본 시간';
}
function injectMGDurRow() {
  const card = document.querySelector('#htab-minigame .hack-card'); if (!card || $('mgDurRow')) return;
  try { const saved = Number(localStorage.getItem(MG18_DUR_KEY)); if (saved >= 5) MG18_DUR = clamp(Math.round(saved), 5, 180); } catch (e) {}
  const row = document.createElement('div'); row.className = 'hack-row'; row.id = 'mgDurRow';
  row.innerHTML = '<span class="hack-chip">⏱ 제한 시간</span>' + [10, 15, 20, 30, 60].map((s) => '<button type="button" class="hack-btn" data-mgdur="' + s + '">' + s + '초</button>').join('')
    + '<input id="mgDurCustom" class="hack-input" type="number" min="5" max="180" step="1" placeholder="직접 입력(초)" style="width:120px" aria-label="제한 시간 직접 입력(초)"><span class="hack-note" id="mgDurState"></span>';
  card.insertBefore(row, card.firstChild);
  row.querySelectorAll('[data-mgdur]').forEach((b) => b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} mg18DurSet(Number(b.dataset.mgdur)); }));
  const inp = row.querySelector('#mgDurCustom');
  inp.addEventListener('change', () => { const v = clamp(Math.round(Number(inp.value) || 0), 5, 180); mg18DurSet(v || 15); });
  mg18RenderDur();
}
/* 모든 미니게임 시작 경로(핵 버튼·랜덤·예약·순서)에 선택한 제한 시간을 실어 보냄 */
const _v18OrigStartMG = window.startMinigame;
window.startMinigame = startMinigame = function (id, opts) {
  opts = Object.assign({}, opts || {});
  if (opts.durationSec == null) opts.durationSec = MG18_DUR || 0;
  return _v18OrigStartMG(id, opts);
};
window.mg18DurGet = mg18DurGet;
window.mg18DurSet = mg18DurSet;

function initMGv18() {
  try { injectMGDurRow(); } catch (e) {}
  try { if (typeof renderMGList === 'function') renderMGList(); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { initMGv18(); } catch (e) {} });
else { try { initMGv18(); } catch (e) {} }
