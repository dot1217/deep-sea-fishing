'use strict';
const SEQ_PRESET_SION = {
  name: '시온 풀코스 어뷰즈',
  steps: [
    { type: 'text', mode: 'normal', text: '안녕하세요!' },
    { type: 'coin', amount: 100000 },
    { type: 'boost', boosts: ['luck', 'gold', 'raid'] },
    { type: 'mode', modes: ['disco', 'rainbow', 'goldenrain', 'giant'], on: true },
    { type: 'fish', fishIds: ['prismwhale', 'starturtle', 'yongmunsoho', 'cosmicwhale', 'celestialdragon'] },
    { type: 'wait', seconds: 3 },
    { type: 'fish', fishIds: [], rain: true, rainSec: 15 },
    { type: 'raid', raid: 'kraken' },
    { type: 'wait', seconds: 2 },
    { type: 'text', mode: 'urgent', text: '🚨 시온 풀코스 어뷰즈 발동!! 🚨' }
  ]
};
function loadSeq() {
  try {
    const raw = localStorage.getItem(SEQ_KEY); if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((s) => s && typeof s === 'object' && ['text', 'coin', 'boost', 'raid', 'fish', 'mode', 'wait'].includes(s.type)).slice(0, 40);
  } catch (e) { return []; }
}
function saveSeq() {
  try { localStorage.setItem(SEQ_KEY, JSON.stringify(SEQ.steps)); } catch (e) {}
  const el = $('seqSaveMsg'); if (el) el.textContent = '💾 저장됨 ' + adminActionClock();
  updateSeqFooter();
}
function seqStepTitle(s) {
  return { text: '텍스트 보내기', coin: '코인 뿌리기', boost: '부스트 켜기', raid: '레이드 시작', fish: s.rain ? '디바인+ 비' : '물고기 뿌리기', mode: '모드 켜기/끄기', wait: '대기' }[s.type] || '스텝';
}
function seqStepIcon(s) { return { text: s.mode === 'urgent' ? '🚨' : s.mode === 'ticker' ? '📢' : '💬', coin: '🪙', boost: '🚀', raid: '🐙', fish: s.rain ? '🌈' : '🐟', mode: '🎭', wait: '⏳' }[s.type] || '❔'; }
function seqStepSummary(s) {
  if (s.type === 'text') return ({ normal: '일반 공지(2초)', urgent: '긴급 공지(8초)', ticker: '상단 전광판' }[s.mode] || '공지') + ': "' + (s.text || '') + '"';
  if (s.type === 'coin') return '전원에게 ' + fmt(s.amount) + '🪙 뿌리기';
  if (s.type === 'boost') return (s.boosts || []).map((k) => { const b = SEQ_BOOSTS.find((x) => x.key === k); return b ? b.icon + ' ' + b.name : k; }).join(' + ') || '부스트 없음';
  if (s.type === 'raid') {
    const r = String(s.raid || 'kraken');
    if (r.startsWith('local:')) { const sp = FISH_MAP[r.slice(6)]; return '보스 레이드: ' + (sp ? sp.name : r); }
    const d = RAID_DEFS[r]; return '전섭 레이드: ' + (d ? d.emoji + ' ' + d.name : r);
  }
  if (s.type === 'fish') {
    if (s.rain) return '🌈 디바인+ 비 ' + (s.rainSec || 15) + '초';
    const names = (s.fishIds || []).map((id) => (FISH_MAP[id] ? FISH_MAP[id].name : id));
    return names.length ? '물고기 ' + names.length + '종: ' + names.join(', ') : '물고기 없음';
  }
  if (s.type === 'mode') {
    const names = (s.modes || []).map((k) => { const d = MODE_DEFS.find((x) => x.key === k); return d ? d.icon + d.name : k; }).join(', ');
    return (s.on ? '켜기: ' : '끄기: ') + (names || '없음');
  }
  if (s.type === 'wait') return (s.seconds || 1) + '초 대기';
  return '';
}
function renderSeqList() {
  const wrap = $('seqList'); if (!wrap) return;
  if (!SEQ.steps.length) {
    wrap.innerHTML = '<div class="hack-note" style="padding:10px">순서가 비어 있어요. 위에서 스텝을 추가하거나 🎬 시온 풀코스 어뷰즈를 불러와 보세요!</div>';
    updateSeqFooter(); return;
  }
  wrap.innerHTML = SEQ.steps.map((s, i) => {
    const cls = 'seq-item' + (SEQ.running && SEQ.idx === i ? ' running' : (SEQ.running && SEQ.idx > i ? ' done' : ''));
    return '<div class="' + cls + '" data-seqrow="' + i + '"><span class="sn">' + (i + 1) + '</span><span class="si">' + seqStepIcon(s) + '</span><div class="sbody"><b>' + esc(seqStepTitle(s)) + '</b><small>' + esc(seqStepSummary(s)) + '</small></div><span class="sacts"><button type="button" data-seqact="up" data-seqi="' + i + '"' + (i === 0 || SEQ.running ? ' disabled' : '') + ' title="위로">▲</button><button type="button" data-seqact="down" data-seqi="' + i + '"' + (i === SEQ.steps.length - 1 || SEQ.running ? ' disabled' : '') + ' title="아래로">▼</button><button type="button" data-seqact="del" data-seqi="' + i + '"' + (SEQ.running ? ' disabled' : '') + ' title="삭제">✕</button></span></div>';
  }).join('');
  updateSeqFooter();
}
function updateSeqFooter() {
  setText('seqTotalChip', '총 ' + SEQ.steps.length + '스텝');
  const runBtn = $('seqRunBtn'), stopBtn = $('seqStopBtn');
  if (runBtn) { runBtn.disabled = SEQ.running || SEQ.steps.length === 0; runBtn.textContent = SEQ.running ? '⏳ 실행 중…' : '▶ 순서 시작'; }
  if (stopBtn) stopBtn.disabled = !SEQ.running;
}
function updateSeqRunUI() {
  const fill = $('seqProgressFill'); if (fill) fill.style.width = (SEQ.running ? SEQ.pct : (SEQ.pct >= 100 ? 100 : 0)) + '%';
  const st = $('seqRunStatus');
  if (st) {
    if (SEQ.running) st.textContent = '실행 중 ' + (SEQ.idx + 1) + '/' + SEQ.steps.length + ' · ' + SEQ.pct + '%';
    else if (SEQ.pct >= 100) st.textContent = '✅ 완료!';
    else { const last = SEQ.log[SEQ.log.length - 1]; st.textContent = last && last.text.indexOf('중지') >= 0 ? '⏹ 중지됨' : '대기 중'; }
  }
  updateSeqFooter();
}
function syncSeqBuilder() {
  const type = $('seqStepType') ? $('seqStepType').value : 'text';
  document.querySelectorAll('[data-seqopt]').forEach((el) => { el.hidden = el.dataset.seqopt !== type; });
}
function syncSeqChipStates() {
  document.querySelectorAll('#seqBoostChips .seq-chip').forEach((el) => {
    const on = HACK.seqBoostPick.has(el.dataset.boost); el.classList.toggle('on', on);
    const cb = el.querySelector('input'); if (cb) cb.checked = on;
  });
  document.querySelectorAll('#seqModeChips .seq-chip').forEach((el) => {
    const on = HACK.seqModePick.has(el.dataset.seqmode); el.classList.toggle('on', on);
    const cb = el.querySelector('input'); if (cb) cb.checked = on;
  });
}
function addSeqStepFromBuilder() {
  const type = $('seqStepType').value;
  let step = null;
  if (type === 'text') {
    const text = String($('seqTextMsg').value || '').trim().slice(0, 100);
    if (!text) { showToast('보낼 문구를 입력해 주세요.', 'warn'); return; }
    step = { type: 'text', mode: $('seqTextMode').value || 'normal', text };
  } else if (type === 'coin') {
    const amount = Math.round(Number($('seqCoinAmt').value));
    if (!isFinite(amount) || amount < 1) { showToast('뿌릴 코인 금액을 1 이상 입력해 주세요.', 'warn'); return; }
    step = { type: 'coin', amount: clamp(amount, 1, 1000000000) };
  } else if (type === 'boost') {
    const boosts = Array.from(HACK.seqBoostPick);
    if (!boosts.length) { showToast('켤 부스트를 하나 이상 선택해 주세요.', 'warn'); return; }
    step = { type: 'boost', boosts };
  } else if (type === 'raid') {
    step = { type: 'raid', raid: $('seqRaidPick').value || 'kraken' };
  } else if (type === 'fish') {
    const fishIds = Array.from(HACK.seqPick);
    if (!fishIds.length) { showToast('뿌릴 물고기를 하나 이상 선택해 주세요.', 'warn'); return; }
    step = { type: 'fish', fishIds: fishIds };
  } else if (type === 'mode') {
    const modes = Array.from(HACK.seqModePick);
    if (!modes.length) { showToast('켤/끌 모드를 하나 이상 선택해 주세요.', 'warn'); return; }
    step = { type: 'mode', modes, on: $('seqModeAction').value !== 'off' };
  } else if (type === 'wait') {
    const seconds = clamp(Math.round(Number($('seqWaitSec').value) || 1), 1, 2147483);
    step = { type: 'wait', seconds };
  }
  if (!step) return;
  if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
  SEQ.steps.push(step); saveSeq(); renderSeqList();
  try { Sound.ui(); } catch (e) {}
  showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
}
function seqLogLine(text, cls) {
  SEQ.log.push({ t: adminActionClock(), text: String(text), cls: cls || '' });
  if (SEQ.log.length > 80) SEQ.log.shift();
  const el = $('seqLog'); if (!el) return;
  el.innerHTML = SEQ.log.map((l) => '<div class="' + l.cls + '">[' + l.t + '] ' + esc(l.text) + '</div>').join('');
  el.scrollTop = el.scrollHeight;
}
function seqSleep(ms, token) {
  return new Promise((resolve) => {
    let done = false;
    const fin = () => { if (done) return; done = true; clearTimeout(t); if (SEQ._wake === fin) SEQ._wake = null; resolve(); };
    const t = setTimeout(fin, ms);
    SEQ._wake = fin;
    if (SEQ.abort || token !== SEQ.token) fin();
  });
}
function stopSequence(silent) {
  if (!SEQ.running) return;
  SEQ.abort = true; SEQ.token++;
  if (SEQ._wake) SEQ._wake();
  if (!silent) seqLogLine('⏹ 사용자가 순서를 중지했어요.', 'warn');
}
async function execSeqStep(step, token) {
  const alive = () => !SEQ.abort && token === SEQ.token;
  if (step.type === 'text') {
    if (step.mode === 'ticker') requestTickerChange({ enabled: true, text: String(step.text || '').slice(0, 100) });
    else sendNoticeText(step.text || '', step.mode === 'urgent' ? 'urgent' : 'normal');
    seqLogLine('   ' + (step.mode === 'urgent' ? '🚨 긴급 공지' : step.mode === 'ticker' ? '📢 전광판' : '📣 일반 공지(2초)') + ' 전송: "' + (step.text || '') + '"', 'ok');
    await seqSleep(450, token);
  } else if (step.type === 'coin') {
    const amt = clamp(Math.round(Number(step.amount) || 0), 1, 1000000000);
    sendCoinGift(amt);
    seqLogLine('   🪙 전원에게 ' + fmt(amt) + '🪙 뿌리기 전송!', 'ok');
    await seqSleep(350, token);
  } else if (step.type === 'boost') {
    for (const k of (step.boosts || [])) {
      if (!alive()) break;
      if (k === 'luck' || k === 'gold' || k === 'raid') {
        const left = grantBuff(k, 60000);
        seqLogLine('   ' + BUFF_DEFS[k].icon + ' ' + BUFF_DEFS[k].name + ' ' + left + '초!', 'ok');
        showToast(BUFF_DEFS[k].icon + ' ' + BUFF_DEFS[k].short + ' 버프 ON!', 'good');
      } else if (k === 'fever') {
        requestAbuseChange({ luckMax: true }); seqLogLine('   🔥 초광란 확률폭증(luckMax) ON!', 'ok'); try { startFlash('prism'); } catch (e) {}
      } else if (k === 'speed') {
        const ms = Object.assign({}, normalizeModes(modesSnapshot())); ms.turbo = true; requestAbuseChange({ modes: ms }); seqLogLine('   ⚡ 터보 2배속 모드 ON!', 'ok');
      } else if (k === 'chest') {
        hackSpawnMany([createChestSpec({ source: 'admin' }), createChestSpec({ source: 'admin' }), createChestSpec({ source: 'admin' })]); seqLogLine('   🎁 황금 보물상자 ×3 소환!', 'ok');
      }
      await seqSleep(220, token);
    }
  } else if (step.type === 'raid') {
    const r = String(step.raid || 'kraken');
    if (r.startsWith('local:')) {
      const type = r.slice(6);
      if (ROOM.boss) seqLogLine('   ⚠️ 이미 보스 레이드 진행 중 — 건너뜀', 'warn');
      else {
        if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'bossRequest', bossType: type, forced: true } });
        else startBossHost(type, { forced: true });
        globalPublish('bossRequest', { bossType: type, forced: true });
        const sp = FISH_MAP[type];
        seqLogLine('   👑 보스 레이드 시작: ' + (sp ? sp.name : type), 'ok');
      }
    } else {
      if (RAID.active) { seqLogLine('   ⚠️ 기존 전섭 레이드 중단 후 새 레이드 시작', 'warn'); adminAbortGlobalRaid(); await seqSleep(350, token); }
      if (alive()) { adminStartGlobalRaid(r); seqLogLine('   🌐 전섭 레이드 시작: ' + ((RAID_DEFS[r] && RAID_DEFS[r].name) || r), 'ok'); }
    }
    await seqSleep(450, token);
  } else if (step.type === 'fish') {
    if (step.rain) {
      const sec = clamp(Math.round(Number(step.rainSec) || 15), 2, 30);
      const pool = CAST_FISH.filter((f) => DIVINE_PLUS.includes(f.rarity));
      seqLogLine('   🌈 디바인+ 비 ' + sec + '초 시작!', 'ok');
      for (let s = 0; s < sec; s++) {
        if (!alive()) break;
        if (ROOM.boss || (typeof RAID !== 'undefined' && RAID.active)) { seqLogLine('   ⚠️ 보스/레이드 중이라 비가 중단됐어요', 'warn'); break; }
        const sp = pick(pool);
        hackSpawnMany([createSpawnSpec({ fishId: sp.id, source: 'admin' })]);
        await seqSleep(1000, token);
      }
    } else {
      const ids = (step.fishIds || []).filter((id) => FISH_MAP[id]);
      if (ROOM.boss || (typeof RAID !== 'undefined' && RAID.active)) seqLogLine('   ⚠️ 보스/레이드 중이라 물고기 소환을 건너뜀', 'warn');
      else if (ids.length) {
        const specs = ids.map((id) => createSpawnSpec({ fishId: id, source: 'admin' }));
        const n = hackSpawnMany(specs);
        seqLogLine('   🐟 물고기 ' + n + '마리 소환: ' + ids.map((id) => FISH_MAP[id].name).join(', '), 'ok');
        if (n) showToast('🐟 물고기 ' + n + '마리 소환!', 'good');
      }
      await seqSleep(550, token);
    }
  } else if (step.type === 'mode') {
    const ms = Object.assign({}, normalizeModes(modesSnapshot()));
    (step.modes || []).forEach((k) => { if (MODE_KEYS.includes(k)) ms[k] = !!step.on; });
    requestAbuseChange({ modes: ms });
    seqLogLine('   🎭 모드 ' + (step.on ? 'ON: ' : 'OFF: ') + (step.modes || []).join(', '), 'ok');
    await seqSleep(350, token);
  } else if (step.type === 'wait') {
    const sec = clamp(Number(step.seconds) || 1, 1, 2147483);
    seqLogLine('   ⏳ ' + sec + '초 대기…', 'dim');
    await seqSleep(sec * 1000, token);
  }
}
async function runSequence() {
  if (SEQ.running) return;
  if (!SEQ.steps.length) { showToast('먼저 스텝을 추가해 주세요.', 'warn'); return; }
  SEQ.running = true; SEQ.abort = false; SEQ.idx = -1; SEQ.pct = 0; SEQ.log = [];
  const token = ++SEQ.token;
  seqLogLine('▶ 어뷰즈 순서 시작! (' + SEQ.steps.length + '스텝)', 'ok');
  try { Sound.adminHit(); } catch (e) {}
  renderSeqList(); updateSeqRunUI();
  for (let i = 0; i < SEQ.steps.length; i++) {
    if (SEQ.abort || token !== SEQ.token) break;
    SEQ.idx = i; SEQ.pct = Math.round((i / SEQ.steps.length) * 100);
    renderSeqList(); updateSeqRunUI();
    const st = SEQ.steps[i];
    seqLogLine((i + 1) + '/' + SEQ.steps.length + ' ▶ ' + seqStepTitle(st) + ' — ' + seqStepSummary(st), '');
    try { await execSeqStep(st, token); }
    catch (e) { seqLogLine('⚠️ 스텝 오류: ' + (e && e.message ? e.message : e), 'bad'); }
    if (SEQ.abort || token !== SEQ.token) break;
  }
  const stopped = SEQ.abort;
  SEQ.running = false; SEQ.idx = -1; SEQ.abort = false;
  if (stopped) { SEQ.pct = 0; seqLogLine('⏹ 순서가 중지됐어요.', 'warn'); }
  else { SEQ.pct = 100; seqLogLine('✅ 어뷰즈 순서 완료!', 'ok'); showToast('✅ 어뷰즈 순서 완료!', 'good'); }
  renderSeqList(); updateSeqRunUI();
}
function loadSeqPreset(preset) {
  if (SEQ.running) { showToast('실행 중에는 불러올 수 없어요. 먼저 ⏹ 중지해 주세요.', 'warn'); return; }
  SEQ.steps = clone(preset.steps) || [];
  saveSeq(); renderSeqList();
  try { Sound.gift(); } catch (e) {}
  showToast('🎬 「' + preset.name + '」 불러왔어요! ▶ 순서 시작을 눌러 보세요.', 'good');
}

/* ---------------- ☢ 핵 패널 UI ---------------- */
function initHackPanelOnce() {
  if (HACK.inited) return; HACK.inited = true;
  const rarityOpts = RARITY_ORDER.map((r) => '<option value="' + r + '">' + esc(rarityMeta(r).label) + '</option>').join('');
  ['seqFishRarity', 'bombFishRarity'].forEach((id) => {
    const el = $(id); if (el) el.innerHTML = '<option value="">전체 등급 (' + FISH.length + '종)</option>' + rarityOpts;
  });
  const bb = $('bombBossPick');
  if (bb) bb.innerHTML = BOSS_TYPES.map((id) => { const sp = FISH_MAP[id]; return sp ? '<option value="' + esc(id) + '">' + esc(sp.name) + '</option>' : ''; }).join('');
  bb && (bb.value = 'kraken');
  const rp = $('seqRaidPick');
  if (rp) {
    rp.innerHTML = Object.keys(RAID_DEFS).map((k) => { const d = RAID_DEFS[k]; return '<option value="' + esc(k) + '">🌐 ' + d.emoji + ' ' + esc(d.name) + ' (전섭 레이드)</option>'; }).join('')
      + BOSS_TYPES.map((k) => { const sp = FISH_MAP[k]; return sp ? '<option value="local:' + esc(k) + '">👑 ' + esc(sp.name) + ' (보스 레이드)</option>' : ''; }).join('');
  }
  const bc = $('seqBoostChips');
  if (bc) bc.innerHTML = SEQ_BOOSTS.map((b) => '<label class="seq-chip" data-boost="' + b.key + '" title="' + esc(b.desc) + '"><input type="checkbox" tabindex="-1">' + b.icon + ' ' + b.name + '</label>').join('');
  const mc = $('seqModeChips');
  if (mc) mc.innerHTML = MODE_DEFS.map((d) => '<label class="seq-chip" data-seqmode="' + d.key + '" title="' + esc(d.desc) + '"><input type="checkbox" tabindex="-1">' + d.icon + ' ' + d.name + '</label>').join('');
  const mg = $('hackModeGrid');
  if (mg) mg.innerHTML = MODE_DEFS.map((d) => '<button type="button" class="mode-toggle" data-hackmode="' + d.key + '"><span class="mi">' + d.icon + '</span><span><b>' + d.name + '</b><small>' + d.desc + '</small></span><i class="sw"></i></button>').join('');
  SEQ.steps = loadSeq();
  renderSeqList(); updateSeqRunUI(); syncSeqBuilder(); syncSeqChipStates();
  renderFishPicker('seq'); renderFishPicker('bomb');
  updateHackPanel();
}
function updateHackGlobalUI() {
  const g = (typeof GLOBAL !== 'undefined') ? GLOBAL : null;
  const mode = $('hackGlobalMode'), pin = $('hackGlobalPin'), msg = $('hackGlobalMsg');
  if (mode) mode.textContent = g ? (g.mode === 'cloud' ? '🌐 전섭 실시간 연결됨 (Supabase)' : g.sqlNeeded ? '⚠️ SQL 미실행 — 로컬 모드' : g.mode === 'init' ? '연결 확인 중…' : '📴 오프라인 — 로컬 모드') : 'GLOBAL 없음';
  if (pin) pin.textContent = '☢ 핵 PIN: ' + (g && g.pins && g.pins.hack ? '✅ 인증됨' : '대기 — 핵 패널 인증 필요');
  if (msg) msg.textContent = (g ? g.statusText() : '') + ' · 전섭 적용: ' + (UI.globalBroadcast !== false ? 'ON' : 'OFF');
  const tg = $('hackGlobalToggle2'); if (tg) tg.classList.toggle('on', UI.globalBroadcast !== false);
  const badge = $('hackSyncBadge');
  if (badge) {
    const online = isOnline(), gCloud = !!(g && g.mode === 'cloud');
    badge.className = 'admin-live' + ((online || gCloud) ? '' : ' off');
    badge.textContent = '☢ ' + (online ? '방 ' + onlineCount() + '명' : '솔로') + (gCloud ? ' · 🌐 전섭 ON' : '');
  }
}
function updateHackPanel() {
  if (!isHackOpen()) return;
  const ms = modesSnapshot();
  document.querySelectorAll('[data-hackmode]').forEach((b) => b.classList.toggle('on', !!ms[b.dataset.hackmode]));
  const activeN = MODE_KEYS.filter((k) => ms[k]).length;
  setText('hackModeCount', '활성 모드 ' + activeN + '개');
  const setOn = (id, on) => { const el = $(id); if (el) el.classList.toggle('on', !!on); };
  setOn('hackLuckMax', ABUSE.luckMax); setOn('hackGodLine', ABUSE.godLine); setOn('hackInfiniteCoins', ABUSE.infiniteCoins); setOn('hackFever', !!ABUSE.fever);
  document.querySelectorAll('#hackSellPresets button').forEach((b) => b.classList.toggle('on', Number(b.dataset.hacksell) === Number(ABUSE.sellMult)));
  const hfSt = $('hackFeverState'), hfSub = $('hackFeverSub');
  if (hfSt) hfSt.textContent = ABUSE.fever ? ABUSE.fever.toUpperCase() : 'OFF';
  if (hfSub) hfSub.textContent = ABUSE.fever === 'neon' ? '네온 파티 바다 · 신스 BGM' : ABUSE.fever === 'storm' ? '폭풍우 바다 · 천둥 번개' : ABUSE.fever === 'gold' ? '황금빛 바다 · 벨 BGM' : '바다 조명·파티클·BGM 변신';
  const ps = $('hackPowerStatus');
  if (ps) ps.textContent = '🪙 내 코인 ' + coinText() + ' · 💰 판매 ×' + ABUSE.sellMult + (ABUSE.fever ? ' · 🌊 피버 ' + ABUSE.fever.toUpperCase() : '') + ' · ' + (isOnline() ? '방 ' + onlineCount() + '명' : '솔로 모드') + ' · 활성 모드 ' + activeN + '개';
  updateHackGlobalUI();
  updateBombStatus();
  if (HACK.tab === 'seq') updateSeqFooter();
}
function sendHackNotice(kind) {
  const inp = $('hackNoticeText');
  const text = String(inp ? inp.value : '').trim().slice(0, 100);
  if (!text) { showToast('공지 문구를 입력해 주세요.', 'warn'); return; }
  const ok = sendNoticeText(text, kind);
  if (ok) {
    try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
    showToast(kind === 'normal' ? '📣 일반 공지(2초) 전송! 입력 칸 유지' : '🚨 긴급 공지 전송! 입력 칸 유지', 'good');
  }
}
function bindHackEvents() {
  if (!$('hackModal')) return;
  document.querySelectorAll('.hack-tab').forEach((b) => b.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} switchHackTab(b.dataset.htab); }));
  $('hackToLight').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} openAdminModal(); });
  $('hackLockBtn').addEventListener('click', () => { UI.adminUnlocked = false; UI.adminPin = ''; UI.hackPin = ''; try { GLOBAL.pins = { light: '', hack: '' }; GLOBAL.verified = false; GLOBAL.refreshAdminStatus(); } catch (e) {} closeModal('hackModal'); showToast('🔒 핵 관리자 패널을 잠갔어요.', 'info'); });
  /* ⚡ 어뷰즈 순서 */
  $('seqStepType').addEventListener('change', () => { try { Sound.ui(); } catch (e) {} syncSeqBuilder(); });
  $('seqAddStep').addEventListener('click', addSeqStepFromBuilder);
  $('seqPresetDefault').addEventListener('click', () => loadSeqPreset(SEQ_PRESET_SION));
  $('seqClearAll').addEventListener('click', () => {
    if (SEQ.running) { showToast('실행 중에는 비울 수 없어요. 먼저 ⏹ 중지하세요.', 'warn'); return; }
    SEQ.steps = []; saveSeq(); renderSeqList(); try { Sound.ui(); } catch (e) {}
    showToast('🧹 순서를 비웠어요.', 'info');
  });
  $('seqList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-seqact]'); if (!b || SEQ.running) return;
    const i = Number(b.dataset.seqi), act = b.dataset.seqact;
    if (act === 'up' && i > 0) { const tmp = SEQ.steps[i - 1]; SEQ.steps[i - 1] = SEQ.steps[i]; SEQ.steps[i] = tmp; }
    else if (act === 'down' && i < SEQ.steps.length - 1) { const tmp = SEQ.steps[i + 1]; SEQ.steps[i + 1] = SEQ.steps[i]; SEQ.steps[i] = tmp; }
    else if (act === 'del') SEQ.steps.splice(i, 1);
    else return;
    saveSeq(); renderSeqList(); try { Sound.ui(); } catch (e2) {}
  });
  $('seqRunBtn').addEventListener('click', () => { try { Sound.unlock(); } catch (e) {} runSequence(); });
  $('seqStopBtn').addEventListener('click', () => { try { Sound.ui(); } catch (e) {} stopSequence(); });
  $('seqCoinPresets').addEventListener('click', (e) => { const b = e.target.closest('[data-seqcoin]'); if (!b) return; $('seqCoinAmt').value = b.dataset.seqcoin; try { Sound.ui(); } catch (e2) {} });
  $('seqBoostChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.seq-chip'); if (!chip) return;
    const key = chip.dataset.boost; e.preventDefault();
    if (HACK.seqBoostPick.has(key)) HACK.seqBoostPick.delete(key); else HACK.seqBoostPick.add(key);
    syncSeqChipStates(); try { Sound.ui(); } catch (e2) {}
  });
  $('seqModeChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.seq-chip'); if (!chip) return;
    const key = chip.dataset.seqmode; e.preventDefault();
    if (HACK.seqModePick.has(key)) HACK.seqModePick.delete(key); else HACK.seqModePick.add(key);
    syncSeqChipStates(); try { Sound.ui(); } catch (e2) {}
  });
  /* 🐟 물고기 피커 (seq / bomb 공통) */
  ['seq', 'bomb'].forEach((kind) => {
    const sel = $(kind + 'FishRarity');
    if (sel) sel.addEventListener('change', () => { if (kind === 'seq') HACK.seqFilter = sel.value; else HACK.bombFilter = sel.value; renderFishPicker(kind); });
    const q = $(kind + 'FishSearch');
    if (q) q.addEventListener('input', () => { if (kind === 'seq') HACK.seqSearch = q.value || ''; else HACK.bombSearch = q.value || ''; renderFishPicker(kind); });
    const grid = $(kind + 'FishGrid');
    if (grid) grid.addEventListener('click', (e) => {
      const b = e.target.closest('.fish-pick'); if (!b) return;
      const set = kind === 'seq' ? HACK.seqPick : HACK.bombPick;
      const id = b.dataset.pickfish;
      if (set.has(id)) set.delete(id); else set.add(id);
      b.classList.toggle('on', set.has(id)); updatePickCount(kind); try { Sound.ui(); } catch (e2) {}
    });
    const sa = $(kind + 'FishSelectAll'); if (sa) sa.addEventListener('click', () => pickFishBulk(kind, 'all'));
    const sh = $(kind + 'FishSelectHigh'); if (sh) sh.addEventListener('click', () => pickFishBulk(kind, 'high'));
    const sc = $(kind + 'FishClear'); if (sc) sc.addEventListener('click', () => pickFishBulk(kind, 'clear'));
  });
  /* 💥 물고기 폭격 */
  $('bombSpawnSelected').addEventListener('click', hackBombSelected);
  $('bombBurst10').addEventListener('click', hackBombBurst10);
  $('bombDivineRain').addEventListener('click', toggleDivineRain);
  $('bombBoss3').addEventListener('click', hackBossTriple);
  $('bombForceHigh').addEventListener('click', toggleForceHigh);
  $('bombChest3').addEventListener('click', hackBombChests);
  $('bombClear').addEventListener('click', () => { adminClearSpawnsFromPanel(); updateBombStatus(); });
  $('bombBossPick').addEventListener('change', (e) => { HACK.bossPick = e.target.value; });
  /* 🎭 모드 */
  $('hackModeGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-hackmode]'); if (!b) return; toggleHackMode(b.dataset.hackmode); });
  $('hackPartyAll').addEventListener('click', () => { hackSetModes({ disco: true, goldenrain: true, rainbow: true, giant: true }); showToast('🎉 풀파티 올인원 ON! (디스코+코인비+무지개+거대)', 'good'); try { startFlash('prism'); } catch (e) {} });
  $('hackModesOff').addEventListener('click', () => { requestAbuseChange({ modes: normalizeModes({}) }); try { Sound.deny(); } catch (e) {} showToast('🧹 모든 모드를 껐어요.', 'info'); });
  /* 💥 자원·파괴 */
  document.querySelectorAll('[data-hack-coin]').forEach((b) => b.addEventListener('click', () => { adminAddCoins(Number(b.dataset.hackCoin)); updateHackPanel(); }));
  $('hackGift1M').addEventListener('click', () => { sendCoinGift(1000000); showToast('🎁 전원에게 100만 🪙 뿌리기 전송!', 'good'); });
  $('hackGift100M').addEventListener('click', () => { sendCoinGift(100000000); showToast('🎁 전원에게 1억 🪙 뿌리기 전송!', 'good'); });
  $('hackCoinResetAll').addEventListener('click', () => adminCoinResetAll());
  $('hackMaxAll').addEventListener('click', () => { adminMaxUpgrade('all'); updateHackPanel(); });
  $('hackUnlockCodex').addEventListener('click', () => { adminUnlockCodex(); updateHackPanel(); });
  $('hackResetCodex').addEventListener('click', () => { adminResetCodex(); updateHackPanel(); });
  $('hackClearFish').addEventListener('click', () => { adminClearSpawnsFromPanel(); updateHackPanel(); });
  /* ⚡ 어드민 어드밴즈 카드(라이트 패널과 1:1 연동) — 카드는 dsf_15가 주입하므로 클릭을 위임으로 처리 */
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    const sell = t.closest('#hackSellPresets [data-hacksell]');
    if (sell) {
      const mult = Number(sell.dataset.hacksell);
      requestAbuseChange({ sellMult: mult });
      try { Sound.adminHit(); } catch (e2) {}
      showToast(mult === 1 ? '💰 판매 수익 배율 ×1 (기본으로 복구)' : '💰 판매 수익 배율 ×' + mult + ' 적용!! (라이트 패널과 공유)', mult > 1 ? 'good' : 'info');
      updateHackPanel(); return;
    }
    const btn = t.closest('#hackLuckMax,#hackGodLine,#hackFever,#hackInfiniteCoins,#hackAllClearBtn,#hackEndEventBtn');
    if (!btn) return;
    const bid = btn.id;
    if (bid === 'hackEndEventBtn') { try { endEventAll(); } catch (e2) {} return; }
    if (bid === 'hackLuckMax') { const on = !ABUSE.luckMax; requestAbuseChange({ luckMax: on }); try { Sound.adminHit(); } catch (e2) {} showToast(on ? '⚡ 전설·신화 100% 확률 폭증 ON! (전설~디바인)' : '⚡ 전설·신화 100% 확률 폭증 OFF', on ? 'good' : 'info'); updateHackPanel(); }
    else if (bid === 'hackGodLine') { const on = !ABUSE.godLine; requestAbuseChange({ godLine: on }); try { Sound.adminHit(); } catch (e2) {} showToast(on ? '🧵 갓라인 ON! 줄이 절대 안 터져요' : '🧵 갓라인 OFF', on ? 'good' : 'info'); updateHackPanel(); }
    else if (bid === 'hackFever') { try { adminFeverCycle(); } catch (e2) {} updateHackPanel(); }
    else if (bid === 'hackInfiniteCoins') { const on = !ABUSE.infiniteCoins; requestAbuseChange({ infiniteCoins: on }); try { Sound.adminHit(); } catch (e2) {} showToast(on ? '♾️ 무한 코인 ON!' : '♾️ 무한 코인 OFF', on ? 'good' : 'info'); updateHackPanel(); }
    else if (bid === 'hackAllClearBtn') { adminAllClear(); updateHackPanel(); }
  });
  /* 🌐 전섭 */
  $('hackGlobalToggle2').addEventListener('click', () => {
    UI.globalBroadcast = !UI.globalBroadcast;
    if ($('admGlobalToggle')) $('admGlobalToggle').classList.toggle('on', UI.globalBroadcast);
    try { Sound.ui(); } catch (e) {}
    showToast(UI.globalBroadcast ? '🌐 전섭 전체에 함께 적용 ON' : '📴 전섭 적용 OFF — 내 화면에만 적용', UI.globalBroadcast ? 'good' : 'info');
    updateHackPanel();
  });
  $('hackGlobalVerify').addEventListener('click', () => { try { PIN_AUTH.reverifyHack(); } catch (e) {} });
  if ($('hackPinApply') && typeof PIN_AUTH !== 'undefined') PIN_AUTH.bindHackPinUI();
  $('hackGlobalPing').addEventListener('click', () => { try { if (GLOBAL.mode !== 'cloud') { GLOBAL.connecting = false; GLOBAL.connect(); } showToast('📡 전섭 연결 상태를 새로고침했어요.', 'info'); } catch (e) {} setTimeout(updateHackGlobalUI, 900); });
  $('hackNoticeUrgent').addEventListener('click', () => sendHackNotice('urgent'));
  $('hackNoticeNormal').addEventListener('click', () => sendHackNotice('normal'));
  $('hackNoticeText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); sendHackNotice('normal'); } });
  syncSeqBuilder(); syncSeqChipStates();
}

/* ---------------- 초기화 / 메인 루프 ---------------- */

/* ============================================================
   🛒 온라인 거래소 · 💰 판매 선택(가상/온라인) · 🔨 전섭 실시간 경매 · 🪙 코인 전체 회수
   - 매물: Supabase fishing_market_listings (RPC create/buy/cancel) + Realtime + 안전 폴백(localStorage/Broadcast)
   - 경매: Realtime Broadcast (auction_*) + fishing_global_events kind 'notice' + payload.auction
   - 코인 회수: fishing_global_events kind 'coinGift' + payload.resetAll
   ============================================================ */
const PLAYER_UID_KEY = 'dsf_player_uid_v1';
const MARKET_SETTLED_KEY = 'dsf_market_settled_v1';
const MARKET_LOCAL_KEY = 'dsf_market_local_v1';
const MARKET_BUS_LS = 'dsf_market_bus_v1';
const AUCTION_BUS_LS = 'dsf_auction_bus_v1';

function myPlayerUid() {
  let uid = '';
  try { uid = localStorage.getItem(PLAYER_UID_KEY) || ''; } catch (e) {}
  if (!/^[A-Za-z0-9_]{6,48}$/.test(uid)) {
    uid = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    try { localStorage.setItem(PLAYER_UID_KEY, uid); } catch (e) {}
  }
  return uid;
}
const MY_UID = myPlayerUid();

function normListing(row) {
  if (!row || typeof row !== 'object') return null;
  const pick = (a, b) => (row[a] != null ? row[a] : row[b]);
  return {
    listingId: String(pick('listing_id', 'listingId') || ''),
    sellerId: String(pick('seller_id', 'sellerId') || ''),
    sellerName: String(pick('seller_name', 'sellerName') || '어부').slice(0, 24),
    fishId: String(pick('fish_id', 'fishId') || ''),
    fishName: String(pick('fish_name', 'fishName') || '물고기').slice(0, 48),
    rarity: String(row.rarity || 'common'),
    kg: Math.max(0, Number(row.kg) || 0),
    cm: Math.max(0, Number(row.cm) || 0),
    rawPrice: Math.max(0, Number(pick('raw_price', 'rawPrice')) || 0),
    price: Math.max(1, Math.round(Number(row.price) || 1)),
    spawn: row.spawn === true || row.spawn === 'true',
    status: String(row.status || 'open'),
    buyerId: String(pick('buyer_id', 'buyerId') || ''),
    buyerName: String(pick('buyer_name', 'buyerName') || ''),
    soldAt: pick('sold_at', 'soldAt') || null,
    createdAt: pick('created_at', 'createdAt') || null
  };
}

const MARKET = {
  items: [], mode: 'init', loading: false, sqlNeeded: false, lastSyncAt: 0, settled: new Set(), localRows: [],
  init() {
    try { const raw = localStorage.getItem(MARKET_SETTLED_KEY); if (raw) JSON.parse(raw).forEach((x) => this.settled.add(String(x))); } catch (e) {}
    this.loadLocal();
    this.items = this.localRows.slice();
    this.render();
  },
  saveSettled() { try { localStorage.setItem(MARKET_SETTLED_KEY, JSON.stringify(Array.from(this.settled).slice(-400))); } catch (e) {} },
  loadLocal() {
    try {
      const raw = localStorage.getItem(MARKET_LOCAL_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      this.localRows = Array.isArray(arr) ? arr.map(normListing).filter((x) => x && x.listingId) : [];
    } catch (e) { this.localRows = []; }
    return this.localRows;
  },
  saveLocal(arr) {
    this.localRows = Array.isArray(arr) ? arr : [];
    try { localStorage.setItem(MARKET_LOCAL_KEY, JSON.stringify(this.localRows.slice(0, 150))); } catch (e) {}
  },
  loadLocalRows() { return this.loadLocal().slice(); },
  cloudDb() { try { if (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'cloud' && GLOBAL.db) return GLOBAL.db; } catch (e) {} return null; },
  markSettled(id) { this.settled.add(String(id)); this.saveSettled(); },
  async onCloudConnected() {
    const db = this.cloudDb();
    const mineLocal = this.localRows.filter((x) => x.status === 'open' && x.sellerId === MY_UID);
    if (db && mineLocal.length) {
      for (const it of mineLocal) { try { await db.rpc('fishing_market_create', { p_listing: it }); } catch (e) {} }
      this.saveLocal(this.localRows.filter((x) => !(x.sellerId === MY_UID && x.status === 'open')));
    }
    this.refresh();
  },
  async refresh(opts) {
    opts = opts || {};
    const db = this.cloudDb();
    if (!db) { this.mode = 'local'; this.loadLocal(); this.items = this.localRows.slice(); this.render(); return; }
    if (this.loading && !opts.force) return;
    this.loading = true;
    this.render();
    try {
      const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      const { data, error } = await db.from('fishing_market_listings').select('*')
        .gte('created_at', since).order('created_at', { ascending: false }).limit(200);
      this.loading = false;
      if (error) {
        const missing = error.code === 'PGRST205' || error.code === '42P01' || /Could not find the table|does not exist/i.test(error.message || '');
        this.sqlNeeded = missing;
        this.mode = 'local'; this.loadLocal(); this.items = this.localRows.slice(); this.render();
        return;
      }
      this.sqlNeeded = false; this.mode = 'cloud';
      const rows = (data || []).map(normListing).filter((x) => x && x.listingId);
      this.items = rows;
      this.lastSyncAt = Date.now();
      rows.forEach((r) => { if (r.status === 'sold' && r.sellerId === MY_UID) this.settleSold(r); });
      this.render();
    } catch (e) {
      this.loading = false; this.mode = 'local'; this.loadLocal(); this.items = this.localRows.slice(); this.render();
    }
  },
  settleSold(row) {
    const it = normListing(row);
    if (!it || it.sellerId !== MY_UID || it.status !== 'sold') return false;
    if (this.settled.has(it.listingId)) return false;
    this.markSettled(it.listingId);
    const price = Math.max(0, Math.round(Number(it.price) || 0));
    if (price > 0) addCoins(price, 'market');
    state.stats.totalIncome = (state.stats.totalIncome || 0) + price;
    state.stats.marketSales = (state.stats.marketSales || 0) + 1;
    saveGame();
    try { Sound.coin(); } catch (e) {}
    showToast('💰 내 매물이 팔렸어요! [' + it.fishName + '] +' + fmt(price) + '🪙 입금 (구매자: ' + (it.buyerName || '어부') + ')', 'good');
    addFloatText(VIEW.W / 2, VIEW.H * 0.4, '+' + fmt(price) + '🪙', '#ffe08a', 26);
    updateAllUI();
    if ($('marketModal') && $('marketModal').classList.contains('show')) this.render();
    return true;
  },
  broadcast(ev, payload) {
    try { localStorage.setItem(MARKET_BUS_LS, JSON.stringify({ kind: ev, payload, at: Date.now(), _r: Math.random() })); } catch (e) {}
    try {
      if (typeof GLOBAL !== 'undefined' && GLOBAL.mode === 'cloud' && GLOBAL.channel && typeof GLOBAL.channel.send === 'function') {
        const ret = GLOBAL.channel.send({ type: 'broadcast', event: ev, payload });
        if (ret && typeof ret.catch === 'function') ret.catch(() => {});
      }
    } catch (e) {}
  },
  upsertItem(it) {
    if (!it || !it.listingId) return;
    const idx = this.items.findIndex((x) => x.listingId === it.listingId);
    if (idx >= 0) this.items[idx] = Object.assign({}, this.items[idx], it);
    else this.items.unshift(it);
  },
  onRow(row) {
    const it = normListing(row); if (!it || !it.listingId) return;
    this.upsertItem(it);
    if (it.status === 'sold' && it.sellerId === MY_UID) this.settleSold(it);
    this.render();
  },
  onBroadcast(ev, p) {
    if (!p) return;
    try {
      if (ev === 'market_new' && p.listing) { this.onRow(p.listing); }
      else if (ev === 'market_sold' && p.listing) {
        const it = normListing(p.listing); if (!it) return;
        it.status = 'sold';
        this.upsertItem(it);
        if (it.sellerId === MY_UID) this.settleSold(it);
        this.render();
      } else if (ev === 'market_cancel' && p.listing) {
        const it = normListing(p.listing); if (!it) return;
        it.status = 'cancelled';
        this.upsertItem(it);
        this.render();
      }
    } catch (e) { console.warn('[MARKET] broadcast', ev, e); }
  },
  async create(payload) {
    const nowIso = new Date().toISOString();
    const listing = normListing(Object.assign({
      listingId: 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
      sellerId: MY_UID, sellerName: String(state.name || '어부').slice(0, 16), status: 'open', createdAt: nowIso
    }, payload || {}));
    const db = this.cloudDb();
    if (db) {
      try {
        const { data, error } = await db.rpc('fishing_market_create', { p_listing: listing });
        if (!error && data && data.ok) {
          this.mode = 'cloud'; this.sqlNeeded = false;
          this.upsertItem(listing);
          this.broadcast('market_new', { listing });
          this.render();
          return { ok: true, listing, cloud: true };
        }
        const msg = (error && (error.message || error.code)) || (data && data.error) || 'unknown';
        console.warn('[MARKET] create failed → local fallback:', msg);
        if (error && (error.code === 'PGRST205' || error.code === '42883')) this.sqlNeeded = true;
      } catch (e) { console.warn('[MARKET] create error → local fallback', e); }
    }
    this.mode = 'local';
    const arr = this.loadLocalRows();
    arr.unshift(listing);
    this.saveLocal(arr);
    this.items = arr.slice();
    this.broadcast('market_new', { listing });
    this.render();
    return { ok: true, listing, local: true };
  },
  async buy(listingId) {
    const it = this.items.find((x) => x.listingId === listingId);
    if (!it || it.status !== 'open') { showToast('이미 팔렸거나 사라진 매물이에요.', 'warn'); this.refresh(); return { ok: false }; }
    if (it.sellerId === MY_UID) { showToast('내가 올린 매물은 살 수 없어요.', 'info'); return { ok: false }; }
    const price = Math.max(0, Math.round(it.price));
    if (!ABUSE.infiniteCoins && state.coins < price) { showToast('🪙 코인이 부족해요! (필요: ' + fmt(price) + '🪙 · 내 코인: ' + fmt(state.coins) + '🪙)', 'warn'); try { Sound.deny(); } catch (e) {} return { ok: false }; }
    if (!spendCoins(price)) { showToast('🪙 코인이 부족해요!', 'warn'); try { Sound.deny(); } catch (e) {} return { ok: false }; }
    const refund = () => { if (!ABUSE.infiniteCoins && price > 0) addCoins(price, 'refund'); };
    const db = this.cloudDb();
    let soldRow = null, usedLocal = false, failedMsg = '';
    if (db) {
      try {
        const { data, error } = await db.rpc('fishing_market_buy', { p_listing_id: listingId, p_buyer_id: MY_UID, p_buyer_name: String(state.name || '어부').slice(0, 16) });
        if (!error && data && data.ok) {
          soldRow = normListing(data.listing) || Object.assign({}, it, { status: 'sold', buyerId: MY_UID, buyerName: state.name });

          this.sqlNeeded = false;
        } else if (!error && data && !data.ok) {
          refund();
          const er = data.error || 'unknown';
          showToast((er === 'already_sold' || er === 'already_cancelled') ? '😢 방금 다른 어부가 사 갔어요!' : '구매 실패: ' + er, 'warn');
          this.refresh();
          return { ok: false };
        } else {
          console.warn('[MARKET] buy rpc failed → local fallback', error && (error.message || error.code));
          failedMsg = (error && (error.message || error.code)) || 'rpc';
          if (error && (error.code === 'PGRST205' || error.code === '42883')) this.sqlNeeded = true;
          usedLocal = true;
        }
      } catch (e) { failedMsg = 'network'; usedLocal = true; }
    } else usedLocal = true;
    if (usedLocal) {
      const arr = this.loadLocalRows();
      const r = arr.find((x) => x.listingId === listingId);
      if (r && r.status === 'open' && r.sellerId !== MY_UID) {
        r.status = 'sold'; r.buyerId = MY_UID; r.buyerName = String(state.name || '어부'); r.soldAt = new Date().toISOString();
        this.saveLocal(arr);
        soldRow = r;
      } else if (!r) {
        /* 클라우드 매물인데 RPC만 실패한 경우 — 구매 확정 불가 → 환불 */
        refund();
        showToast('구매 처리에 실패했어요(' + failedMsg + '). 코인은 그대로예요.', 'bad');
        return { ok: false };
      }
      this.items = arr.slice();
    }
    const finalRow = normListing(Object.assign({}, it, soldRow || {}, { status: 'sold', buyerId: MY_UID, buyerName: String(state.name || '어부') }));
    finalRow.price = price;
    this.upsertItem(finalRow);
    this.giveBoughtFish(finalRow);
    this.broadcast('market_sold', { listing: finalRow });
    try { Sound.gift(); } catch (e) {}
    showToast('🎉 ' + finalRow.fishName + ' 구매 완료! 보관함에 넣었어요. -' + fmt(price) + '🪙', 'good');
    addFloatText(VIEW.W / 2, VIEW.H * 0.36, '-' + fmt(price) + '🪙 🛒', '#ffe08a', 26);
    updateAllUI();
    if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
    this.render();
    return { ok: true };
  },
  giveBoughtFish(row) {
    const sp = FISH_MAP[row.fishId]; if (!sp) return;
    const kg = Math.max(0.05, Number(row.kg) || sp.kg[0]);
    const cm = Math.max(1, Number(row.cm) || sp.cm[0]);
    const rawPrice = Math.max(1, Number(row.rawPrice) || sp.price);
    state.hold.push({ uid: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), sid: sp.id, rarity: sp.rarity || row.rarity, kg, cm, rawPrice, spawn: !!row.spawn, at: Date.now(), fromMarket: row.sellerName || '거래소' });
    const prev = state.codex[sp.id];
    state.codex[sp.id] = { maxKg: Math.max(kg, prev ? prev.maxKg || 0 : 0), maxCm: Math.max(cm, prev ? prev.maxCm || 0 : 0), count: (prev ? prev.count || 0 : 0) + 1 };
    state.stats.catches = (state.stats.catches || 0) + 1;
    if (kg > (state.stats.maxKg || 0)) { state.stats.maxKg = kg; state.stats.bestName = sp.name; }
    saveGame();
  },
  async cancel(listingId) {
    const it = this.items.find((x) => x.listingId === listingId);
    if (!it || it.status !== 'open') { showToast('이미 사라진 매물이에요.', 'info'); this.refresh(); return { ok: false }; }
    if (it.sellerId !== MY_UID) return { ok: false };
    const db = this.cloudDb();
    let ok = false, usedLocal = false;
    if (db) {
      try {
        const { data, error } = await db.rpc('fishing_market_cancel', { p_listing_id: listingId, p_seller_id: MY_UID });
        if (!error && data && data.ok) ok = true;
        else if (!error && data && !data.ok) {
          showToast(data.error === 'not_open' ? '이미 팔렸어요 — 취소할 수 없어요.' : '매물 취소 실패: ' + data.error, 'warn');
          this.refresh(); return { ok: false };
        } else usedLocal = true;
      } catch (e) { usedLocal = true; }
    } else usedLocal = true;
    if (usedLocal) {
      const arr = this.loadLocalRows(); const r = arr.find((x) => x.listingId === listingId);
      if (r && r.status === 'open') { r.status = 'cancelled'; this.saveLocal(arr); ok = true; }
      else if (r) { showToast('이미 팔렸어요 — 취소할 수 없어요.', 'warn'); this.refresh(); return { ok: false }; }
      else { showToast('매물 취소 처리에 실패했어요.', 'warn'); return { ok: false }; }
      this.items = arr.slice();
    }
    if (!ok) return { ok: false };
    const idx = this.items.findIndex((x) => x.listingId === listingId);
    if (idx >= 0) this.items[idx] = Object.assign({}, this.items[idx], { status: 'cancelled' });
    const sp = FISH_MAP[it.fishId];
    if (sp) {
      state.hold.push({ uid: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), sid: sp.id, rarity: it.rarity, kg: it.kg, cm: it.cm, rawPrice: it.rawPrice, spawn: !!it.spawn, at: Date.now() });
      saveGame();
    }
    this.broadcast('market_cancel', { listing: it });
    showToast('↩️ 매물을 취소했어요. ' + it.fishName + '이(가) 보관함으로 돌아왔어요.', 'info');
    try { Sound.ui(); } catch (e) {}
    updateAllUI();
    if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
    this.render();
    return { ok: true };
  },
  countOpen() { return (this.items || []).filter((x) => x.status === 'open').length; },
  render() {
    const listEl = $('marketList'), mineEl = $('marketMineList');
    if (!listEl && !mineEl) { const tag = $('marketCountTag'); if (tag) setText('marketCountTag', this.countOpen() ? String(this.countOpen()) : ''); return; }
    const openAll = (this.items || []).filter((x) => x.status === 'open');
    const mine = openAll.filter((x) => x.sellerId === MY_UID).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const others = openAll.filter((x) => x.sellerId !== MY_UID).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const q = String(UI.marketSearch || '').trim().toLowerCase();
    const rf = UI.marketRarity || '';
    const filtered = others.filter((x) => {
      if (rf && x.rarity !== rf) return false;
      if (!q) return true;
      return String(x.fishName || '').toLowerCase().includes(q) || String(x.sellerName || '').toLowerCase().includes(q);
    });
    setText('marketCoins', coinText());
    setText('marketCountTag', openAll.length ? String(openAll.length) : '');
    setText('marketMineCount', mine.length ? mine.length + '개' : '');
    setText('marketAllCount', filtered.length ? filtered.length + '개' : '');
    const st = $('marketStatus');
    if (st) {
      if (this.mode === 'cloud') st.textContent = '🟢 실시간 거래소 연결됨 · 매물 ' + openAll.length + '개' + (this.lastSyncAt ? ' · 마지막 갱신 ' + new Date(this.lastSyncAt).toLocaleTimeString('ko-KR', { hour12: false }) : '');
      else if (this.sqlNeeded) st.textContent = '⚠️ 거래소 테이블 미설치 — 오프라인 모드(이 기기에서만 보여요)';
      else if (this.loading) st.textContent = '🔄 거래소 불러오는 중…';
      else st.textContent = '📴 오프라인 모드 — 이 기기에서만 보여요';
    }
    if (mineEl) {
      if (!mine.length) mineEl.innerHTML = '<div class="mk-empty">아직 올린 매물이 없어요. 물고기 포획 화면이나 보관함에서 「팔기 → 🌐 온라인에 팔기」로 올려 보세요!</div>';
      else mineEl.innerHTML = mine.map((x) => {
        const m = rarityMeta(x.rarity);
        return '<div class="mk-item mine" style="' + rarityCssVars(x.rarity) + '">' + rarityBadge(x.rarity, 'mini') +
          '<div class="mk-main"><span class="mk-name">' + esc(x.fishName) + '</span><span class="mk-meta">' + fmtKg(x.kg) + 'kg · ' + esc(String(x.cm)) + 'cm · ' + esc(m.label) + (x.spawn ? ' · ✨출현어' : '') + '</span></div>' +
          '<span class="mk-price">' + fmt(x.price) + '🪙<small>내 매물</small></span><button class="btn danger" type="button" data-mk-cancel="' + esc(x.listingId) + '">취소</button></div>';
      }).join('');
    }
    if (listEl) {
      if (!filtered.length) listEl.innerHTML = '<div class="mk-empty">' + (others.length ? '검색 조건에 맞는 매물이 없어요.' : '지금 올라온 매물이 없어요. 첫 물고기를 올려 보세요!') + '</div>';
      else listEl.innerHTML = filtered.map((x) => {
        const m = rarityMeta(x.rarity);
        const confirm = UI.mkConfirmId === x.listingId && (Date.now() - (UI.mkConfirmAt || 0) < 3000);
        const can = ABUSE.infiniteCoins || state.coins >= x.price;
        return '<div class="mk-item" style="' + rarityCssVars(x.rarity) + '">' + rarityBadge(x.rarity, 'mini') +
          '<div class="mk-main"><span class="mk-name">' + esc(x.fishName) + '</span><span class="mk-meta">' + fmtKg(x.kg) + 'kg · ' + esc(String(x.cm)) + 'cm · ' + esc(m.label) + ' · 판매자 ' + esc(x.sellerName || '어부') + '</span></div>' +
          '<span class="mk-price">' + fmt(x.price) + '🪙<small>' + (can ? '구매 가능' : '코인 부족') + '</small></span>' +
          '<button class="btn ' + (confirm ? 'danger' : 'gold') + '" type="button" data-mk-buy="' + esc(x.listingId) + '">' + (confirm ? '한 번 더!' : '구매') + '</button></div>';
      }).join('');
    }
  }
};

function openMarket() {
  closePanelsExcept('marketModal');
  Sound.ui();
  const m = $('marketModal'); if (m) m.classList.add('show');
  UI.mkConfirmId = null;
  MARKET.render();
  MARKET.refresh();
}

/* ---------------- 💰 팔기 선택 · 🌐 온라인 판매 가격 ---------------- */
function sellCtxInfo(ctx) {
  if (!ctx) return null;
  if (ctx.kind === 'catch') {
    const c = GAME.pendingCatch; if (!c) return null;
    return { sp: c.sp, rarity: c.rarity, kg: c.kg, cm: c.cm, rawPrice: c.rawPrice, spawn: !!c.isSpawn, base: catchPrice(c) };
  }
  const it = (state.hold || []).find((x) => x.uid === ctx.uid); if (!it) return null;
  const sp = FISH_MAP[it.sid]; if (!sp) return null;
  return { sp, rarity: it.rarity, kg: it.kg, cm: it.cm, rawPrice: it.rawPrice, spawn: !!it.spawn, base: catchPrice(it) };
}
function openSellChoice(ctx) {
  const info = sellCtxInfo(ctx); if (!info) return;
  UI.sellCtx = ctx;
  const m = rarityMeta(info.rarity);
  setText('sellChoiceSub', '[' + m.label + '] ' + info.sp.name + ' · ' + fmtKg(info.kg) + 'kg · ' + info.cm + 'cm');
  const fishEl = $('sellChoiceFish');
  if (fishEl) fishEl.innerHTML = rarityBadge(info.rarity, 'mini') + '<b>' + esc(info.sp.name) + '</b><small style="color:#8fb3c4;font-size:11px">' + fmtKg(info.kg) + 'kg · ' + info.cm + 'cm</small>';
  setText('sellChoiceNpcSub', '🪙 NPC에게 바로 팔고 ' + fmt(info.base) + '🪙 받기');
  try { Sound.ui(); } catch (e) {}
  const mEl = $('sellChoiceModal'); if (mEl) mEl.classList.add('show');
}
function openSellPrice(ctx) {
  const info = sellCtxInfo(ctx); if (!info) return;
  UI.sellCtx = ctx;
  const base = Math.max(1, Math.round(info.base));
  const prices = [1, 1.5, 2, 3].map((mul) => ({ mul, price: Math.max(1, Math.round(base * mul)) }));
  UI.sellPresets = prices;
  const m = rarityMeta(info.rarity);
  setText('sellPriceSub', '[' + m.label + '] ' + info.sp.name + ' · ' + fmtKg(info.kg) + 'kg · 기본 판매가 ' + fmt(base) + '🪙');
  const fishEl = $('sellPriceFish');
  if (fishEl) fishEl.innerHTML = rarityBadge(info.rarity, 'mini') + '<b>' + esc(info.sp.name) + '</b><small style="color:#8fb3c4;font-size:11px">' + fmtKg(info.kg) + 'kg · ' + info.cm + 'cm</small>';
  const pre = $('sellPricePresets');
  if (pre) pre.innerHTML = prices.map((p) => '<button class="price-preset" type="button" data-mul="' + p.mul + '">×' + p.mul + '<b>' + fmt(p.price) + '🪙</b><em>' + (p.mul === 1 ? '기본가' : p.mul === 1.5 ? '추천' : p.mul === 2 ? '2배' : '3배') + '</em></button>').join('');
  const inp = $('sellPriceInput'); if (inp) inp.value = String(Math.max(1, Math.round(base * 1.5)));
  updateSellPriceHighlight();
  setText('sellPriceNote', '다른 어부가 이 가격에 사 가면 코인이 자동 입금돼요. 올린 매물은 🛒 온라인 거래소의 「내가 올린 매물」에서 언제든 취소할 수 있어요(취소하면 물고기는 보관함으로 돌아와요).');
  closeModal('sellChoiceModal');
  const mEl = $('sellPriceModal'); if (mEl) mEl.classList.add('show');
}
function updateSellPriceHighlight() {
  const inp = $('sellPriceInput'); const v = Math.round(Number(inp && inp.value) || 0);
  document.querySelectorAll('#sellPricePresets .price-preset').forEach((b) => {
    const p = (UI.sellPresets || []).find((x) => String(x.mul) === String(b.dataset.mul));
    b.classList.toggle('on', !!p && p.price === v);
  });
}
async function submitSellOnline() {
  const ctx = UI.sellCtx; const info = sellCtxInfo(ctx);
  if (!ctx || !info) { closeModal('sellPriceModal'); return; }
  const inp = $('sellPriceInput');
  const price = Math.floor(Number(inp && inp.value));
  if (!isFinite(price) || price < 1) { showToast('판매 가격을 1🪙 이상 입력해 주세요.', 'warn'); try { Sound.deny(); } catch (e) {} return; }
  if (price > 999999999) { showToast('가격이 너무 커요 (최대 999,999,999🪙).', 'warn'); return; }
  const btn = $('sellPriceSubmit'); if (btn && btn.disabled) return;
  if (btn) btn.disabled = true;
  const payload = { fishId: info.sp.id, fishName: info.sp.name, rarity: info.rarity, kg: info.kg, cm: info.cm, rawPrice: info.rawPrice, spawn: !!info.spawn, price };
  const r = await MARKET.create(payload);
  if (btn) btn.disabled = false;
  if (!r || !r.ok) { showToast('거래소에 올리지 못했어요. 잠시 후 다시 시도해 주세요.', 'bad'); return; }
  if (ctx.kind === 'catch') {
    GAME.pendingCatch = null;
    if (typeof closeCatchModal === 'function') closeCatchModal();
    GAME.fish = null; GAME.fight = null; GAME.lureDepth = 0;
    GAME.lureFx = null; GAME.lureX = 0; GAME.fishSide = -1; GAME.approachFrom = null; GAME.castSpawnId = null;
    GAME.phase = ROOM.boss && !GAME.boss.joined ? 'bossIdle' : 'idle';
  } else {
    const idx = (state.hold || []).findIndex((x) => x.uid === ctx.uid);
    if (idx >= 0) state.hold.splice(idx, 1);
    saveGame();
    if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
  }
  UI.sellCtx = null;
  closeModal('sellPriceModal'); closeModal('sellChoiceModal');
  try { Sound.coin(); } catch (e) {}
  addFloatText(VIEW.W / 2, VIEW.H * 0.36, '🛒 거래소 등록!', '#8ff0ff', 24);
  showToast('🛒 온라인 거래소에 올렸어요! [' + info.sp.name + '] ' + fmt(price) + '🪙' + (r.local ? ' · ⚠️ 오프라인 모드(이 기기에서만 보여요)' : ''), 'good');
  updateAllUI();
  return r;
}

/* ---------------- 🪙 전섭 코인 전체 회수 ---------------- */
function applyCoinResetAll(from) {
  state.coins = 0; saveGame();
  if (typeof bumpCoinsUI === 'function') bumpCoinsUI();
  if (typeof updateHUD === 'function') updateHUD();
  try { Sound.deny(); } catch (e) {}
  addFloatText(VIEW.W / 2, VIEW.H * 0.36, '🪙 코인 전체 회수!', '#ffb0b0', 26);
  showToast('🪙 관리자가 코인을 전체 회수했어요! 내 코인을 0원으로 초기화했어요.', 'warn');
  if ($('shopModal') && $('shopModal').classList.contains('show')) renderShop();
  if ($('marketModal') && $('marketModal').classList.contains('show')) MARKET.render();
  if (isAdminOpen() && typeof renderAdminPanel === 'function') renderAdminPanel();
}