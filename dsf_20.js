'use strict';
/* ============================================================
   전설의 심해 낚시 v3.5.1 — dsf_20.js (마지막 로드)
   🧭 첫 진입 경험 — 닉네임 선택 + 게임 화면에서 직접 해 보는 인터랙티브 튜토리얼
   · localStorage 'dsf_onboarded_v1' 이 없을 때만 한 번 실행 (완료·취소하면 다시 안 뜸)
   · 안내 배너 오른쪽 ✕ = 언제든 튜토리얼 취소/건너뛰기
   ============================================================ */
const OB_KEY = 'dsf_onboarded_v1';
const OB = { active: false, step: 0, tick: null, hlEls: [] };

function obFlagSet() { try { localStorage.setItem(OB_KEY, '1'); } catch (e) {} }
function obFlagDone() { try { return !!localStorage.getItem(OB_KEY); } catch (e) { return true; } }

function obRandomName() {
  if (typeof randomFisherName === 'function') return randomFisherName();
  return '심해어부' + String(Math.floor(Math.random() * 9000) + 1000);
}
function obClearHl() {
  OB.hlEls.forEach((el) => { try { el.classList.remove('ob-hl'); } catch (e) {} });
  OB.hlEls = [];
}
function obSetHl(el) {
  if (OB.hlEls.length === 1 && OB.hlEls[0] === el) return;
  obClearHl();
  if (el) { try { el.classList.add('ob-hl'); OB.hlEls.push(el); } catch (e) {} }
}
function obBanner() {
  let b = $('obBanner');
  if (!b) {
    b = document.createElement('div'); b.id = 'obBanner'; b.className = 'ob-banner'; b.setAttribute('role', 'status');
    b.innerHTML = '<span class="ob-emoji">🧭</span><span class="ob-text" id="obText"></span><button type="button" class="ob-x" id="obCancel" aria-label="튜토리얼 취소" title="튜토리얼 취소">✕</button>';
    document.body.appendChild(b);
    b.querySelector('#obCancel').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} obFinish(false); });
  }
  return b;
}
function obSay(txt) { const t = $('obText'); if (t) t.textContent = txt; }

/* ---------- Step 0: 닉네임 선택 모달 ---------- */
function obShowNickModal() {
  if ($('obNick')) return;
  const m = document.createElement('div'); m.className = 'ob-modal'; m.id = 'obNick';
  m.innerHTML = '<div class="ob-card" role="dialog" aria-modal="true" aria-labelledby="obTitle">'
    + '<div class="ob-emoji">🎣</div><h2 id="obTitle">전설의 심해 낚시</h2><p>바다에서 사용할 닉네임을 정해 주세요!</p>'
    + '<div class="ob-name-row"><input id="obNameInput" type="text" maxlength="8" autocomplete="off" placeholder="닉네임 (최대 8자)" aria-label="닉네임"><button id="obRandBtn" type="button" aria-label="랜덤 닉네임">🎲</button></div>'
    + '<button id="obStartBtn" class="btn gold big" type="button">시작하기</button>'
    + '<button id="obSkipBtn" class="ob-skip" type="button">✕ 건너뛰기</button></div>';
  document.body.appendChild(m);
  const inp = $('obNameInput');
  inp.value = (typeof state !== 'undefined' && state.name) ? state.name : obRandomName();
  if (typeof state !== 'undefined' && state.name === '시온') inp.value = obRandomName();
  $('obRandBtn').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} inp.value = obRandomName(); inp.focus(); });
  $('obStartBtn').addEventListener('click', () => {
    try { Sound.unlock(); } catch (e) {}
    let nm = String(inp.value || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 8);
    if (!nm) nm = obRandomName();
    try {
      if (typeof cleanName === 'function') nm = cleanName(nm, obRandomName());
      state.name = nm; if (typeof saveGame === 'function') saveGame();
      const ni = $('mpNameInput'); if (ni) ni.value = nm;
      const si = $('setNameInput'); if (si) si.value = nm;
      if (typeof updateAllUI === 'function') updateAllUI();
    } catch (e) {}
    m.hidden = true; try { m.remove(); } catch (e) {}
    showToast('✏️ 「' + nm + '」 어부님, 환영해요!', 'good');
    obStartTutorial();
  });
  $('obSkipBtn').addEventListener('click', () => { try { m.remove(); } catch (e) {} obFlagSet(); try { Sound.ui(); } catch (e) {} });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('obStartBtn').click(); } });
}

/* ---------- Step 1~4: 실제 게임 화면에서 직접 해 보는 튜토리얼 ---------- */
function obStartTutorial() {
  OB.active = true; OB.step = 1;
  obBanner();
  OB.tick = setInterval(obPoll, 160);
  obPoll();
}
function obPoll() {
  if (!OB.active) return;
  try {
    const ph = (typeof GAME !== 'undefined' && GAME) ? GAME.phase : 'idle';
    const ab = $('actionBtn');
    if (OB.step === 1) {
      obSetHl(ab);
      obSay('1️⃣ [던지기] 버튼을 길게 눌렀다 떼서 낚싯줄을 던져 보세요!');
      if (ph === 'sinking' || ph === 'waiting') { OB.step = 2; return obPoll(); }
      if (ph === 'bite') { OB.step = 2; return obPoll(); }
      if (ph === 'fight') { OB.step = 3; return obPoll(); }
      if (ph === 'caught') { OB.step = 4; return obPoll(); }
    } else if (OB.step === 2) {
      obSetHl(ab);
      if (ph === 'bite') obSay('2️⃣ 입질이 왔어요! 지금 바로 [⚡ 챔질!] 버튼을 누르세요!');
      else if (ph === 'sinking' || ph === 'waiting') obSay('⏳ 찌가 내려가는 중… 찌가 흔들리며 [⚡ 챔질!]이 뜨면 눌러요!');
      if (ph === 'fight') { OB.step = 3; return obPoll(); }
      if (ph === 'caught') { OB.step = 4; return obPoll(); }
      if (ph === 'idle' || ph === 'charging') { OB.step = 1; return obPoll(); }
    } else if (OB.step === 3) {
      obSetHl(ab);
      obSay('3️⃣ 누르면 → / 떼면 ← ! 흰 막대를 🐟 물고기 위에 겹치게 움직여 잡아 올려요!');
      if (ph === 'caught') { OB.step = 4; return obPoll(); }
      if (ph === 'idle' || ph === 'charging') { OB.step = 1; return obPoll(); }
    } else if (OB.step === 4) {
      const acts = document.querySelector('#catchModal .catch-actions');
      obSetHl(acts || $('sellCatchBtn'));
      obSay('4️⃣ 결과 팝업에서 [💰 팔기] · [📦 보관] · [🫧 놓아주기] 중 아무거나 하나 눌러 보세요!');
      if (ph !== 'caught' || !GAME.pendingCatch) { obFinish(true); }
    }
  } catch (e) {}
}
function obFinish(completed) {
  if (OB.tick) { clearInterval(OB.tick); OB.tick = null; }
  OB.active = false; OB.step = 0;
  obClearHl();
  const b = $('obBanner'); if (b) { try { b.remove(); } catch (e) {} }
  obFlagSet();
  if (completed) {
    const rw = 500;
    try { startFlash('gold'); triggerShake(6); if (Sound.gift) Sound.gift(); if (Sound.coin) Sound.coin(); } catch (e) {}
    try { addCoins(rw, 'tutorial'); } catch (e) {}
    showToast('🎉 튜토리얼 완료! +' + rw + '🪙 보상!', 'good');
    try { addFeed('🎉 <b>튜토리얼 완료!</b> 첫 낚시 성공을 축하해요! +' + rw + '🪙'); } catch (e) {}
  } else {
    showToast('건너뛰었어요. 자유롭게 낚시를 즐겨 보세요!', 'info');
  }
}
window.obStartTutorial = obStartTutorial;
window.obFinish = obFinish;

function initOBv351() {
  if (obFlagDone()) return;
  obShowNickModal();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { setTimeout(() => { try { initOBv351(); } catch (e) {} }, 700); });
else setTimeout(() => { try { initOBv351(); } catch (e) {} }, 700);
