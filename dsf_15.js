'use strict';
/* ============================================================
   전설의 심해 낚시 — v3.3 추가분 💾 어뷰즈 순서 저장/불러오기 · 🎵 BGM 스텝 · 텍스트 자동 삭제
   - localStorage dsf_abuse_saved_seqs_v1 에 이름 붙인 순서 프리셋 저장
   - 핵 패널 ⚡ 어뷰즈 순서 + 라이트 패널 ⚡ 어드밴즈 탭에서 같은 저장 목록 공유
   - 🎵 BGM 스텝: 곡 제목(선택)·오디오 URL/YouTube 링크, 현재 BGM 원클릭 채우기
   - 텍스트 스텝: 일반(2초)·긴급(8초)·전광판(5초) 자동 페이드아웃/복구
   - 빌더의 텍스트 입력칸은 스텝 추가·실행 시 자동 비움 (관리자 공지 입력칸은 그대로 유지)
   ============================================================ */

const SEQ_SAVED_KEY = 'dsf_abuse_saved_seqs_v1';
const SEQ_SAVED_MAX = 40;
const SEQ_SAVED_TYPES = ['text', 'coin', 'boost', 'boostoff', 'eventend', 'raid', 'raidstop', 'fish', 'mode', 'wait', 'bgm', 'gmsg'];
const SEQ_SAVED_SHORT = { text: '텍스트', coin: '코인', boost: '부스트', boostoff: '부스트 끄기', eventend: '이벤트 종료', raid: '레이드', raidstop: '레이드 종료', fish: '물고기', mode: '모드', wait: '대기', bgm: 'BGM', gmsg: '글로벌 메시지' };
const SEQ_GMSG_DEFAULT = '{닉네임}님이 어드민 어뷰즈를 시작함';
const SEQ_SAVED = { confirmName: '', confirmDel: '', delTimer: null };

/* ---------------- 저장/불러오기 데이터 ---------------- */
function seqSavedStepsCopy(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter((s) => s && typeof s === 'object' && SEQ_SAVED_TYPES.includes(s.type)).slice(0, 40).map((s) => {
    try { return JSON.parse(JSON.stringify(s)); } catch (e) { return null; }
  }).filter(Boolean);
}
function seqSavedLoadAll() {
  try {
    const raw = localStorage.getItem(SEQ_SAVED_KEY); if (!raw) return [];
    const arr = JSON.parse(raw); if (!Array.isArray(arr)) return [];
    const seen = new Set(); const out = [];
    arr.forEach((it, i) => {
      if (!it || typeof it !== 'object') return;
      const name = String(it.name == null ? '' : it.name).trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!name) return;
      let id = String(it.id || ('sq_' + i));
      while (seen.has(id)) id += '_' + i;
      seen.add(id);
      const savedAt = Number(it.savedAt) || 0;
      const updatedAt = Number(it.updatedAt) || savedAt;
      out.push({ id, name, steps: seqSavedStepsCopy(it.steps), savedAt, updatedAt });
    });
    return out.slice(0, SEQ_SAVED_MAX);
  } catch (e) { return []; }
}
function seqSavedWriteAll(list) {
  try { localStorage.setItem(SEQ_SAVED_KEY, JSON.stringify(list)); return true; }
  catch (e) { showToast('⚠️ 저장 공간이 부족해 순서를 저장하지 못했어요.', 'warn'); return false; }
}
function seqSavedSummary(steps) {
  const names = [];
  (steps || []).forEach((s) => { const n = SEQ_SAVED_SHORT[s.type] || s.type; if (!names.includes(n)) names.push(n); });
  return (steps || []).length + '단계 · ' + (names.join('·') || '비어 있음');
}
function seqSavedNextName() {
  const used = new Set(seqSavedLoadAll().map((x) => x.name));
  for (let i = 1; i < 1000; i++) { const n = '내 순서 ' + i; if (!used.has(n)) return n; }
  return '내 순서 ' + (Date.now() % 100000);
}

/* ---------------- 목록 렌더 ---------------- */
function seqSavedItemHTML(it) {
  const steps = it.steps || [];
  const summary = seqSavedSummary(steps);
  const id = esc(it.id);
  const name = esc(it.name);
  const isDel = SEQ_SAVED.confirmDel === it.id;
  return '<div class="seq-saved-item" data-seqsavedrow="' + id + '">'
    + '<div class="ssbody"><b title="' + name + '">' + name + '</b><small title="' + esc(summary) + '">' + esc(summary) + '</small></div>'
    + '<div class="seq-saved-acts">'
    + '<button type="button" class="seq-saved-btn load" data-seqsavedact="load" data-seqsavedid="' + id + '" aria-label="' + name + ' 불러오기">불러오기</button>'
    + '<button type="button" class="seq-saved-btn run" data-seqsavedact="run" data-seqsavedid="' + id + '" aria-label="' + name + ' 바로 실행">▶ 실행</button>'
    + '<button type="button" class="seq-saved-btn del' + (isDel ? ' confirm' : '') + '" data-seqsavedact="del" data-seqsavedid="' + id + '" aria-label="' + name + ' 삭제">' + (isDel ? '⚠️ 삭제 확인' : '🗑 삭제') + '</button>'
    + '</div></div>';
}
function renderSeqSavedLists() {
  const list = seqSavedLoadAll();
  document.querySelectorAll('[data-seqsavedlist]').forEach((wrap) => {
    const empty = wrap.dataset.seqsavedempty || '아직 저장한 순서가 없어요.';
    wrap.innerHTML = list.length ? list.map(seqSavedItemHTML).join('') : '<div class="seq-saved-empty">' + esc(empty) + '</div>';
  });
  document.querySelectorAll('[data-seqsavedcount]').forEach((el) => { el.textContent = '저장 ' + list.length + '개'; });
  try { if (typeof refreshSchedSeqOptionsAll === 'function') refreshSchedSeqOptionsAll(); } catch (e) {}
  updateSeqSaveBtnUI();
}
function updateSeqSaveBtnUI() {
  const btn = $('seqSaveBtn'); if (!btn) return;
  const inp = $('seqSaveName');
  const name = String(inp ? inp.value : '').trim().replace(/\s+/g, ' ');
  const pending = !!name && SEQ_SAVED.confirmName === name;
  btn.textContent = pending ? '⚠️ 같은 이름 덮어쓰기' : '💾 현재 순서 저장';
  btn.classList.toggle('gold', pending);
  btn.classList.toggle('primary', !pending);
}

/* ---------------- 저장 · 불러오기 · 실행 · 삭제 ---------------- */
function saveCurrentSeqPreset() {
  const inp = $('seqSaveName');
  const name = String(inp ? inp.value : '').trim().replace(/\s+/g, ' ').slice(0, 40);
  if (!name) { showToast('순서 이름을 입력해 주세요. (예: 내 순서 1)', 'warn'); if (inp) { try { inp.focus(); } catch (e) {} } return; }
  if (!SEQ.steps.length) { showToast('먼저 스텝을 추가한 뒤 저장해 주세요.', 'warn'); return; }
  const list = seqSavedLoadAll();
  const idx = list.findIndex((x) => x.name === name);
  if (idx >= 0 && SEQ_SAVED.confirmName !== name) {
    SEQ_SAVED.confirmName = name;
    updateSeqSaveBtnUI();
    showToast('⚠️ 「' + name + '」이 이미 있어요. 한 번 더 누르면 덮어써요.', 'warn');
    return;
  }
  const steps = seqSavedStepsCopy(SEQ.steps);
  const now = Date.now();
  if (idx >= 0) {
    list[idx].steps = steps; list[idx].updatedAt = now;
    if (!list[idx].savedAt) list[idx].savedAt = now;
  } else {
    if (list.length >= SEQ_SAVED_MAX) { showToast('저장은 최대 ' + SEQ_SAVED_MAX + '개까지 가능해요. 오래된 순서를 삭제해 주세요.', 'warn'); return; }
    list.push({ id: 'sq_' + now.toString(36) + Math.random().toString(36).slice(2, 6), name, steps, savedAt: now, updatedAt: now });
  }
  if (!seqSavedWriteAll(list)) return;
  SEQ_SAVED.confirmName = '';
  if (inp) inp.value = seqSavedNextName();
  renderSeqSavedLists();
  try { Sound.gift(); } catch (e) {}
  showToast((idx >= 0 ? '💾 「' + name + '」 덮어썼어요! (' : '💾 「' + name + '」 저장 완료! (') + steps.length + '스텝)', 'good');
}
function seqSavedApplyToEditor(it) {
  if (SEQ.running) { showToast('실행 중에는 불러올 수 없어요. 먼저 ⏹ 중지해 주세요.', 'warn'); return false; }
  const steps = seqSavedStepsCopy(it.steps);
  if (!steps.length) { showToast('⚠️ 이 순서는 스텝이 비어 있어 불러올 수 없어요.', 'warn'); return false; }
  SEQ.steps = steps; SEQ.pct = 0;
  saveSeq(); renderSeqList(); updateSeqRunUI();
  try { if (typeof syncSeqBuilder === 'function') syncSeqBuilder(); if (typeof syncSeqChipStates === 'function') syncSeqChipStates(); } catch (e) {}
  return true;
}
function seqSavedFind(id) { return seqSavedLoadAll().find((x) => x.id === id) || null; }
function seqSavedAct(act, id) {
  const it = seqSavedFind(id); if (!it) { renderSeqSavedLists(); return; }
  if (act === 'load') {
    if (!seqSavedApplyToEditor(it)) return;
    try { Sound.gift(); } catch (e) {}
    showToast('📥 「' + it.name + '」 불러왔어요! (' + it.steps.length + '스텝) ▶ 실행이나 ▶ 순서 시작으로 돌려 보세요.', 'good');
    renderSeqSavedLists();
    return;
  }
  if (act === 'run') {
    if (SEQ.running) { showToast('이미 순서가 실행 중이에요. 먼저 ⏹ 중지해 주세요.', 'warn'); return; }
    if (!seqSavedApplyToEditor(it)) return;
    try { Sound.unlock(); } catch (e) {}
    showToast('▶ 「' + it.name + '」 실행 시작! (' + it.steps.length + '스텝)', 'good');
    renderSeqSavedLists();
    runSequence();
    return;
  }
  if (act === 'del') {
    if (SEQ_SAVED.confirmDel !== id) {
      SEQ_SAVED.confirmDel = id;
      clearTimeout(SEQ_SAVED.delTimer);
      SEQ_SAVED.delTimer = setTimeout(() => { if (SEQ_SAVED.confirmDel === id) { SEQ_SAVED.confirmDel = ''; renderSeqSavedLists(); } }, 5000);
      renderSeqSavedLists();
      showToast('🗑 「' + it.name + '」을(를) 정말 삭제하려면 ⚠️ 삭제 확인을 한 번 더 눌러 주세요.', 'warn');
      return;
    }
    clearTimeout(SEQ_SAVED.delTimer); SEQ_SAVED.confirmDel = '';
    const list = seqSavedLoadAll().filter((x) => x.id !== id);
    if (seqSavedWriteAll(list)) { renderSeqSavedLists(); try { Sound.ui(); } catch (e) {} showToast('🗑 「' + it.name + '」 삭제했어요.', 'info'); }
  }
}

/* ---------------- 🎵 BGM 스텝 ---------------- */
function seqBgmFillFromCurrent() {
  const c = BGM.cfg || {};
  const link = String(c.url || c.youtube || '').trim();
  const ti = $('seqBgmTitle'), li = $('seqBgmLink'), ac = $('seqBgmAction');
  if (ti) ti.value = String(c.title || '').slice(0, 60);
  if (li) li.value = link.slice(0, 500);
  if (ac) ac.value = 'on';
  if (link) { showToast('📋 지금 BGM 설정을 채웠어요: ' + (c.title || link.slice(0, 30)), 'good'); try { Sound.ui(); } catch (e) {} }
  else showToast('지금 설정된 BGM 링크가 없어요. 오디오 URL이나 YouTube 링크를 직접 넣어 주세요.', 'warn');
}
function seqBgmSourceOf(step) {
  const link = String(step.link || '').trim();
  let url = '', youtube = '';
  if (link) {
    const yid = parseYouTubeId(link);
    if (yid && !/\.(mp3|m4a|ogg|wav|aac|flac)(\?|#|$)/i.test(link)) youtube = link;
    else if (/^https?:\/\/\S+$/i.test(link)) url = link;
  } else { url = String(BGM.cfg.url || ''); youtube = String(BGM.cfg.youtube || ''); }
  return { url, youtube };
}
function refreshBgmFormsAfterSeq() {
  try { if (typeof renderAdminBgmForm === 'function') renderAdminBgmForm(true); } catch (e) {}
  try { if (typeof renderHackBgmForm === 'function') renderHackBgmForm(true); } catch (e) {}
  try { if (typeof renderAdminBgmMsg === 'function') renderAdminBgmMsg(); } catch (e) {}
  try { if (typeof renderHackBgmMsg === 'function') renderHackBgmMsg(); } catch (e) {}
}
function applySeqBgmStep(step) {
  const on = step.on !== false;
  if (!on) {
    const c = normalizeBgm(Object.assign({}, BGM.cfg, { on: false, updatedAt: Date.now() }));
    BGM.previewing = false;
    BGM.applyConfig(c, { from: 'admin' });
    refreshBgmFormsAfterSeq();
    globalPublish('bgm', { bgm: c });
    return { ok: true, msg: '⏹ BGM 끄기' };
  }
  const src = seqBgmSourceOf(step);
  if (BGM.sourceKind(normalizeBgm({ url: src.url, youtube: src.youtube })) === 'none') return { ok: false, msg: '⚠️ BGM 주소가 없어 건너뜀' };
  const sameSrc = (!!src.url && src.url === BGM.cfg.url && !src.youtube) || (!!src.youtube && !src.url && parseYouTubeId(src.youtube) === parseYouTubeId(BGM.cfg.youtube));
  const title = String(step.title || '').trim().slice(0, 60) || (sameSrc ? String(BGM.cfg.title || '') : '');
  const draft = normalizeBgm({
    on: true, title, artist: sameSrc ? String(BGM.cfg.artist || '') : '',
    url: src.url, youtube: src.youtube, volume: BGM.cfg.volume, loop: BGM.cfg.loop !== false, updatedAt: Date.now()
  });
  BGM.previewing = false;
  BGM.applyConfig(draft, { from: 'admin' });
  refreshBgmFormsAfterSeq();
  globalPublish('bgm', { bgm: draft });
  return { ok: true, msg: '🎵 BGM 켜기: ' + (title || (src.youtube ? 'YouTube BGM' : '배경 음악')) };
}

/* ---------------- 🛑 레이드 종료 스텝 ---------------- */
function seqEndRaidStep() {
  const ended = [];
  try {
    if (typeof RAID !== 'undefined' && RAID.active) {
      const nm = RAID.name || '전섭 레이드';
      if (typeof adminAbortGlobalRaid === 'function') { adminAbortGlobalRaid(); ended.push('🌐 ' + nm); }
    }
  } catch (e) {}
  try {
    if (typeof ROOM !== 'undefined' && ROOM.boss) {
      const boss = clone(ROOM.boss);
      const nm = (boss && boss.name) || '보스';
      ROOM.boss = null; ROOM.bossCharge = 0;
      const ev = { type: 'bossEnd', success: false, boss, rewards: {}, mvpPid: null, mvpName: '', totalDamage: 0, quiet: true };
      if (typeof broadcastEvent === 'function' && MP.status === 'host') broadcastEvent(ev);
      else if (typeof handleEvent === 'function') handleEvent(ev);
      try {
        if (GAME.pendingBossResult) {
          GAME.pendingBossResult = null;
          const bm = $('bossResultModal'); if (bm) bm.classList.remove('show');
        }
      } catch (e) {}
      if (typeof updateBossUI === 'function') updateBossUI();
      if (typeof updateAllUI === 'function') updateAllUI();
      ended.push('👑 ' + nm);
    }
  } catch (e) {}
  return ended;
}

/* ---------------- 기존 순서 로더/표시 함수에 bgm·raidstop 타입 연결 ---------------- */
window.loadSeq = function loadSeqAllTypes() {
  try {
    const raw = localStorage.getItem(SEQ_KEY); if (!raw) return [];
    const arr = JSON.parse(raw); if (!Array.isArray(arr)) return [];
    return arr.filter((s) => s && typeof s === 'object' && SEQ_SAVED_TYPES.includes(s.type)).slice(0, 40);
  } catch (e) { return []; }
};
const _v15OrigStepTitle = window.seqStepTitle;
window.seqStepTitle = function (s) {
  if (s && s.type === 'bgm') return s.on === false ? 'BGM 끄기' : 'BGM 켜기';
  if (s && s.type === 'raidstop') return '레이드 종료';
  if (s && s.type === 'gmsg') return '글로벌 메시지';
  if (s && s.type === 'boostoff') return '부스트 끄기';
  if (s && s.type === 'eventend') return '이벤트 종료';
  return _v15OrigStepTitle.apply(this, arguments);
};
const _v15OrigStepIcon = window.seqStepIcon;
window.seqStepIcon = function (s) {
  if (s && s.type === 'bgm') return s.on === false ? '⏹' : '🎵';
  if (s && s.type === 'raidstop') return '🛑';
  if (s && s.type === 'gmsg') return '📢';
  if (s && s.type === 'boostoff') return '⏹';
  if (s && s.type === 'eventend') return '⏹';
  return _v15OrigStepIcon.apply(this, arguments);
};
const _v15OrigStepSummary = window.seqStepSummary;
window.seqStepSummary = function (s) {
  if (s && s.type === 'raidstop') return '진행 중인 전섭·보스 레이드를 즉시 종료';
  if (s && s.type === 'gmsg') return '🌐 글로벌 메시지: "' + String(s.text || SEQ_GMSG_DEFAULT) + '"';
  if (s && s.type === 'boost') {
    const legacy = (s.boosts || []).map((k) => { const b = SEQ_BOOSTS.find((x) => x.key === k); return b ? b.icon + ' ' + b.name : k; });
    return legacy.concat(seqAdvStepParts(seqAdvStepPatch(s))).join(' + ') || '부스트 없음';
  }
  if (s && s.type === 'boostoff') {
    if (s.all) return '🧹 전체 부스트·어드민 어드밴즈 한 번에 끄기';
    const names = (s.buffs || []).filter((k) => BOOST_OFF_KEYS.includes(k)).map((k) => BOOST_OFF_LABEL[k] || k);
    return names.length ? '끄기: ' + names.join(' + ') : '끌 항목 없음';
  }
  if (s && s.type === 'eventend') return '예약·카운트다운·레이드·어드민 어드밴즈 4종·모드까지 전부 종료 (전섭 동기화)';
  if (s && s.type === 'bgm') {
    if (s.on === false) return 'BGM 끄기';
    const title = String(s.title || '').trim();
    const link = String(s.link || '').trim();
    return 'BGM 켜기: ' + (title || (link ? link.slice(0, 42) : '지금 재생 중인 곡'));
  }
  return _v15OrigStepSummary.apply(this, arguments);
};

/* 스텝 추가: bgm 타입 직접 처리 + 텍스트 스텝 추가 후 입력칸 자동 비움 */
const _v15OrigAddSeqStep = window.addSeqStepFromBuilder;
window.addSeqStepFromBuilder = function () {
  const typeEl = $('seqStepType');
  const type = typeEl ? typeEl.value : 'text';
  if (type === 'bgm') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const on = !$('seqBgmAction') || $('seqBgmAction').value !== 'off';
    const title = String($('seqBgmTitle') ? $('seqBgmTitle').value : '').trim().slice(0, 60);
    const link = String($('seqBgmLink') ? $('seqBgmLink').value : '').trim().slice(0, 500);
    if (on && link && !parseYouTubeId(link) && !/^https?:\/\/\S+$/i.test(link)) { showToast('🎵 오디오 URL은 https://… 로 시작하거나 YouTube 링크·영상 ID를 넣어 주세요.', 'warn'); return; }
    const step = { type: 'bgm', on, title, link };
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  if (type === 'raidstop') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const step = { type: 'raidstop' };
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  if (type === 'gmsg') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const text = String($('seqGmsgText') ? $('seqGmsgText').value : '').trim().slice(0, 100);
    if (!text) { showToast('📢 보낼 글로벌 메시지 문구를 입력해 주세요.', 'warn'); return; }
    const step = { type: 'gmsg', text };
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  if (type === 'boost') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const boosts = Array.from(HACK.seqBoostPick);
    const adv = seqAdvStepRead();
    if (!boosts.length && !Object.keys(adv).length) { showToast('켤 부스트나 ⚡ 어드민 어드밴즈 항목을 하나 이상 골라 주세요.', 'warn'); return; }
    const step = Object.assign({ type: 'boost', boosts }, adv);
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  if (type === 'boostoff') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const all = !!SEQ_BOOST_OFF.all;
    const buffs = Array.from(SEQ_BOOST_OFF.pick).filter((k) => BOOST_OFF_KEYS.includes(k));
    if (!all && !buffs.length) { showToast('⏹ 끌 부스트·어드민 어드밴즈를 하나 이상 고르거나 🧹 전체 끄기 칩을 눌러 주세요.', 'warn'); return; }
    const step = { type: 'boostoff', all, buffs };
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  if (type === 'eventend') {
    if (SEQ.steps.length >= 40) { showToast('스텝은 최대 40개까지 넣을 수 있어요.', 'warn'); return; }
    const step = { type: 'eventend' };
    SEQ.steps.push(step); saveSeq(); renderSeqList();
    try { Sound.ui(); } catch (e) {}
    showToast('➕ ' + SEQ.steps.length + '번 스텝 추가: ' + seqStepTitle(step), 'good');
    return;
  }
  const before = SEQ.steps.length;
  const ret = _v15OrigAddSeqStep.apply(this, arguments);
  if (type === 'text' && SEQ.steps.length > before) {
    const inp = $('seqTextMsg');
    if (inp) { inp.value = ''; try { inp.focus({ preventScroll: true }); } catch (e) {} }
  }
  return ret;
};

/* 실행 시작 시 남아 있는 빌더 텍스트 입력칸도 비움 */
const _v15OrigRunSequence = window.runSequence;
window.runSequence = function () {
  const p = _v15OrigRunSequence.apply(this, arguments);
  if (SEQ.running) { const inp = $('seqTextMsg'); if (inp && inp.value) inp.value = ''; }
  return p;
};

/* 스텝 실행: bgm 타입 + 전광판 텍스트 자동 복구 */
const _v15OrigExecSeqStep = window.execSeqStep;
window.execSeqStep = async function (step, token) {
  if (step && step.type === 'bgm') {
    try { Sound.unlock(); } catch (e) {}
    let out;
    try { out = applySeqBgmStep(step); } catch (e) { out = { ok: false, msg: '⚠️ BGM 오류: ' + (e && e.message ? e.message : e) }; }
    seqLogLine('   ' + out.msg, out.ok ? 'ok' : 'warn');
    await seqSleep(450, token);
    return;
  }
  if (step && step.type === 'raidstop') {
    let ended = [];
    try { ended = seqEndRaidStep(); } catch (e) { ended = []; }
    if (ended.length) seqLogLine('   🛑 레이드 종료: ' + ended.join(', '), 'ok');
    else seqLogLine('   🛑 종료할 레이드가 없어요 (이미 종료됨)', 'warn');
    await seqSleep(350, token);
    return;
  }
  if (step && step.type === 'gmsg') {
    const nick = (typeof state !== 'undefined' && state && state.name) ? String(state.name) : '어드민';
    const msg = String(step.text || SEQ_GMSG_DEFAULT).replace(/\{닉네임\}/g, nick).replace(/\{nickname\}/gi, nick).trim().slice(0, 100);
    if (msg) {
      sendGlobalMsg(msg); /* 🌐 일반 공지 팝업이 아닌 GLOBAL 전용 배너 + 피드 */
      seqLogLine('   🌐 글로벌 메시지: "' + msg + '"', 'ok');
    } else seqLogLine('   ⚠️ 글로벌 메시지 문구가 비어 있어 건너뜀', 'warn');
    await seqSleep(450, token);
    return;
  }
  if (step && step.type === 'boost') {
    const patch = seqAdvStepPatch(step);
    if (Object.keys(patch).length) {
      if (SEQ.abort || token !== SEQ.token) return;
      requestAbuseChange(patch);
      if (patch.fever) { try { startFlash(patch.fever === 'gold' ? 'gold' : patch.fever === 'storm' ? '' : 'prism'); } catch (e) {} }
      if ('luckMax' in patch) seqLogLine('   ' + (patch.luckMax ? '⚡ 전설·신화 100% 확률 폭증 ON!' : '⚡ 전설·신화 100% 확률 폭증 OFF'), 'ok');
      if ('godLine' in patch) seqLogLine('   ' + (patch.godLine ? '🧵 갓라인 ON! (줄 무적)' : '🧵 갓라인 OFF'), 'ok');
      if ('sellMult' in patch) seqLogLine('   💰 판매 수익 배율 ×' + patch.sellMult + (patch.sellMult === 1 ? ' (기본으로 복구)' : ' 적용!'), 'ok');
      if ('fever' in patch) seqLogLine('   ' + (patch.fever ? '🌊 바다 피버: ' + SEQ_ADV_FEVER_LABEL[patch.fever] + ' ON!' : '🌊 바다 피버 OFF (평온한 바다)'), 'ok');
      try { Sound.adminHit(); } catch (e) {}
      await seqSleep(260, token);
    }
    if ((step.boosts || []).length) return _v15OrigExecSeqStep.apply(this, arguments);
    return;
  }
  if (step && step.type === 'boostoff') {
    if (SEQ.abort || token !== SEQ.token) return;
    const all = !!step.all;
    const offs = Array.isArray(step.buffs) ? step.buffs.filter((k) => BOOST_OFF_KEYS.includes(k)) : [];
    const offSet = all ? BOOST_OFF_KEYS.slice() : offs;
    const done = [];
    const buffKeys = offSet.filter((k) => ['luck', 'gold', 'raid'].includes(k));
    if (buffKeys.length) {
      buffKeys.forEach((k) => { BUFFS[k] = 0; });
      saveBuffs(); if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
      done.push('버프 OFF: ' + buffKeys.map((k) => (BUFF_DEFS[k] ? BUFF_DEFS[k].icon + ' ' + BUFF_DEFS[k].name : k)).join(', '));
    }
    const patch = {};
    if (offSet.includes('luckMax')) patch.luckMax = false;
    if (offSet.includes('godLine')) patch.godLine = false;
    if (offSet.includes('sellMult')) patch.sellMult = 1;
    if (offSet.includes('fever')) patch.fever = '';
    if (offSet.includes('turbo')) { const ms = Object.assign({}, normalizeModes(modesSnapshot())); ms.turbo = false; patch.modes = ms; }
    if (Object.keys(patch).length) {
      requestAbuseChange(patch);
      if (patch.luckMax === false) done.push('⚡ 전설·신화 100% 확률 폭증 OFF');
      if (patch.godLine === false) done.push('🧵 갓라인 OFF');
      if (patch.sellMult === 1) done.push('💰 판매 수익 배율 ×1 (기본)');
      if (patch.fever === '') done.push('🌊 바다 피버 OFF (평온한 바다)');
      if (patch.modes) done.push('⚡ 낚시 2배속(터보) OFF');
    }
    if (done.length) {
      done.forEach((l) => seqLogLine('   ⏹ ' + l, 'ok'));
      try { Sound.deny(); } catch (e) {}
      showToast('⏹ ' + (all ? '전체 부스트·어드민 어드밴즈를 껐어요!' : '선택한 부스트·어드민 어드밴즈를 껐어요!'), 'info');
    } else seqLogLine('   ⏹ 끌 항목이 선택되지 않았어요', 'warn');
    await seqSleep(300, token);
    return;
  }
  if (step && step.type === 'eventend') {
    let out = null;
    try { out = endEventAll(); } catch (e) { out = null; }
    seqLogLine('   ⏹ 이벤트 종료 — ' + (out && out.summary ? out.summary : '완료'), 'ok');
    await seqSleep(450, token);
    return;
  }
  if (step && step.type === 'text' && step.mode === 'ticker') {
    const text = String(step.text || '').slice(0, 100);
    const prev = { enabled: !!ADMIN.noticeEnabled, text: String(ADMIN.noticeText || '') };
    const sec = clamp(Number(step.seconds) || 5, 1, 30);
    requestTickerChange({ enabled: true, text });
    seqLogLine('   📢 전광판 전송: "' + text + '" (' + sec + '초 뒤 자동으로 사라져요)', 'ok');
    await seqSleep(sec * 1000, token);
    if (ADMIN.noticeEnabled && ADMIN.noticeText === text) {
      const tk = $('ticker'); if (tk) tk.classList.add('ticker-dismiss');
      await new Promise((r) => setTimeout(r, 300));
      if (tk) tk.classList.remove('ticker-dismiss');
      if (ADMIN.noticeEnabled && ADMIN.noticeText === text) requestTickerChange(prev);
    }
    return;
  }
  return _v15OrigExecSeqStep.apply(this, arguments);
};

/* 긴급 공지도 시간이 되면 깔끔하게 페이드아웃 후 삭제 */
const _v15OrigShowUrgent = window.showEmergencyNotice;
window.showEmergencyNotice = function (text, duration, from) {
  const el = $('noticeBanner');
  if (el) el.classList.remove('urgent-out');
  _v15OrigShowUrgent.apply(this, arguments);
  if (!el || el.hidden || el.dataset.kind !== 'urgent') return;
  clearTimeout(UI.noticeTimer);
  const ms = clamp(Number(duration) || 8000, 2500, 20000);
  UI.noticeTimer = setTimeout(() => {
    if (el.dataset.kind !== 'urgent') return;
    el.classList.add('urgent-out');
    UI.noticeTimer = setTimeout(() => {
      if (el.dataset.kind !== 'urgent') return;
      el.classList.remove('urgent-out');
      if (typeof dismissEmergencyNotice === 'function') dismissEmergencyNotice();
    }, 340);
  }, Math.max(0, ms - 340));
};

/* ---------------- ⚡ 어드민 어드밴즈 4종 (핵 패널 카드 · 순서 스텝 확장) ---------------- */
const SEQ_ADV_SELL_MULTS = [1, 2, 3, 5, 10, 50, 100];
const SEQ_ADV_FEVERS = ['neon', 'storm', 'gold'];
const SEQ_ADV_FEVER_LABEL = { neon: '🌊 네온 피버', storm: '⛈️ 폭풍 피버', gold: '🌞 황금 피버' };

function seqAdvStepRead() {
  const out = {};
  const lv = $('seqLuckMaxSel') ? $('seqLuckMaxSel').value : '';
  if (lv === 'on' || lv === 'off') out.luckMax = lv === 'on';
  const gv = $('seqGodLineSel') ? $('seqGodLineSel').value : '';
  if (gv === 'on' || gv === 'off') out.godLine = gv === 'on';
  const sv = $('seqSellMultSel') ? $('seqSellMultSel').value : '';
  if (sv !== '' && SEQ_ADV_SELL_MULTS.includes(Number(sv))) out.sellMult = Number(sv);
  const fv = $('seqFeverSel') ? $('seqFeverSel').value : '';
  if (fv === 'off') out.fever = '';
  else if (SEQ_ADV_FEVERS.includes(fv)) out.fever = fv;
  return out;
}
function seqAdvStepPatch(step) {
  const patch = {};
  if (typeof step.luckMax === 'boolean') patch.luckMax = step.luckMax;
  if (typeof step.godLine === 'boolean') patch.godLine = step.godLine;
  if (step.sellMult != null && SEQ_ADV_SELL_MULTS.includes(Number(step.sellMult))) patch.sellMult = Number(step.sellMult);
  if (typeof step.fever === 'string') patch.fever = SEQ_ADV_FEVERS.includes(step.fever) ? step.fever : '';
  return patch;
}
function seqAdvStepParts(patch) {
  const parts = [];
  if ('luckMax' in patch) parts.push(patch.luckMax ? '⚡ 확률 폭증 100% ON' : '⚡ 확률 폭증 OFF');
  if ('godLine' in patch) parts.push(patch.godLine ? '🧵 갓라인 ON' : '🧵 갓라인 OFF');
  if ('sellMult' in patch) parts.push('💰 판매 ×' + patch.sellMult);
  if ('fever' in patch) parts.push(patch.fever ? '🌊 ' + ({ neon: '네온', storm: '폭풍', gold: '황금' }[patch.fever]) + ' 피버' : '🌊 피버 OFF');
  return parts;
}

/* ---------------- ⏹ 이벤트 종료 (예약·카운트다운·레이드·어드밴즈 4종·핵 모드 전부 종료) ---------------- */
function cancelPendingEventCountdowns() {
  try {
    if (typeof EVENT_CD !== 'undefined' && EVENT_CD) {
      if (EVENT_CD.timer) { clearInterval(EVENT_CD.timer); EVENT_CD.timer = null; }
      EVENT_CD.running = false; EVENT_CD.curKey = ''; EVENT_CD.queue.length = 0;
      const fx = $('eventCdFx'); if (fx) { fx.hidden = true; fx.classList.remove('go'); }
    }
    if (typeof SCHED !== 'undefined' && SCHED) {
      if (SCHED.pendingRaids && SCHED.pendingRaids.clear) SCHED.pendingRaids.clear();
      if (SCHED.rainTimer) { clearInterval(SCHED.rainTimer); SCHED.rainTimer = null; }
    }
  } catch (e) {}
}
function endEventAll(opts) {
  opts = opts || {};
  const out = { sched: false, raid: [], adv: false, modes: 0 };
  try { const cur = getAbuseSnapshot().sched; if (cur && cur.at) out.sched = true; } catch (e) {}
  /* 1) 진행 중인 카운트다운 + 예약 스케줄 취소 */
  cancelPendingEventCountdowns();
  try { if (getAbuseSnapshot().sched) requestAbuseChange({ sched: null }); } catch (e) {}
  /* 2) 진행 중인 전섭·보스 레이드 종료 (기존 seqEndRaidStep 재사용) */
  try { out.raid = seqEndRaidStep() || []; } catch (e) { out.raid = []; }
  /* 3·4) 어드밴즈 4종·무한 코인·핵 모드 전부 OFF + 출현어 정리 (기존 adminAllClear 재사용 · 전섭 공개) */
  try {
    const b = getAbuseSnapshot();
    out.adv = !!(b.luckMax || b.godLine || Number(b.sellMult) > 1 || b.fever || b.infiniteCoins);
    out.modes = MODE_KEYS.filter((k) => b.modes && b.modes[k]).length;
    adminAllClear();
  } catch (e) { console.warn('[SEQ] endEventAll', e); }
  try { if (getAbuseSnapshot().sched) requestAbuseChange({ sched: null }); } catch (e) {}
  const parts = [];
  if (out.sched) parts.push('예약 취소');
  if (out.raid.length) parts.push('레이드 종료 ' + out.raid.join(', '));
  if (out.adv) parts.push('어드밴즈 OFF');
  if (out.modes) parts.push('모드 ' + out.modes + '개 OFF');
  out.summary = parts.length ? parts.join(' · ') : '진행 중인 이벤트 없음 — 안전하게 정리됨';
  addFeed('⏹ <b>이벤트 종료</b> ' + esc(out.summary));
  showToast((opts.auto ? '⏹ 이벤트 시간이 끝나 자동 종료됐어요! (' : '⏹ 이벤트가 종료됐어요! (') + out.summary + ')', 'info');
  try { updateAllUI(); if (isAdminOpen()) renderAdminPanel(); if (isHackOpen()) updateHackPanel(); if (typeof renderSchedPanel === 'function') renderSchedPanel(); } catch (e) {}
  return out;
}

/* 핵 패널 💥 자원·파괴 맨 위에 ⚡ 어드민 어드밴즈 카드 주입 (라이트 패널과 같은 ABUSE 상태·1:1 연동) */
function injectHackAdvCard() {
  const pane = $('htab-power'); if (!pane || $('hackAdvCard')) return;
  const html = '<div class="hack-title" id="hackAdvTitle">⚡ 어드민 어드밴즈 <small>라이트 패널 ⚡ 어드밴즈와 1:1 실시간 연동 · 전섭 동기화</small></div>'
    + '<div class="hack-card" id="hackAdvCard">'
    + '<div class="hack-adv-grid">'
    + '<button class="hack-adv" id="hackLuckMax" type="button"><span class="ai">⚡</span><span class="txt"><b>전설·신화 100% 확률 폭증</b><small>캐스팅하면 전설~디바인만!</small></span><i class="hsw"></i></button>'
    + '<button class="hack-adv" id="hackGodLine" type="button"><span class="ai">🧵</span><span class="txt"><b>갓라인</b><small>줄이 절대로 터지지 않아요</small></span><i class="hsw"></i></button>'
    + '<button class="hack-adv wide" id="hackFever" type="button"><span class="ai">🌊</span><span class="txt"><b>네온·폭풍/황금 바다 피버</b><small id="hackFeverSub">바다 조명·파티클·BGM 변신</small></span><em class="hst" id="hackFeverState">OFF</em></button>'
    + '</div>'
    + '<div class="hack-row hack-adv-sell"><span class="hack-note">💰 판매 수익 배율</span><div class="hack-seg" id="hackSellPresets">'
    + '<button type="button" data-hacksell="1">×1</button><button type="button" data-hacksell="3">×3</button><button type="button" data-hacksell="5">×5</button><button type="button" data-hacksell="10">×10</button><button type="button" data-hacksell="50">×50</button><button type="button" data-hacksell="100">×100</button>'
    + '</div></div>'
    + '<div class="hack-row"><button class="hack-btn" id="hackInfiniteCoins" type="button">♾️ 무한 코인</button><button class="hack-btn danger" id="hackAllClearBtn" type="button">🛑 모든 어드밴즈 끄기</button><button class="hack-btn danger" id="hackEndEventBtn" type="button" title="예약·카운트다운·레이드·어드밴즈 4종·모드까지 한 번에 종료">⏹ 이벤트 종료</button></div>'
    + '<div class="hack-row"><span class="hack-note">💡 피버는 누를 때마다 네온 → 폭풍 → 황금 → OFF 순환 · ⏹ 이벤트 종료는 예약·레이드·어드밴즈·모드를 한 번에 끄고 전섭에 동기화해요.</span></div>'
    + '</div>';
  pane.insertAdjacentHTML('afterbegin', html);
}
/* 어뷰즈 순서 🚀 부스트 켜기 스텝에 ⚡ 어드민 어드밴즈 4종 선택 칸 + ⏹ 부스트 끄기 스텝 주입 */
const BOOST_OFF_KEYS = ['luck', 'gold', 'raid', 'turbo', 'luckMax', 'godLine', 'sellMult', 'fever'];
const BOOST_OFF_LABEL = {
  luck: '🍀 희귀 ×2 버프', gold: '⚡ 판매 ×2 버프', raid: '⚔️ 레이드 ×2 버프', turbo: '⚡ 낚시 2배속(터보)',
  luckMax: '⚡ 확률 폭증 100%', godLine: '🧵 갓라인', sellMult: '💰 판매 배율 → ×1', fever: '🌊 바다 피버'
};
const SEQ_BOOST_OFF = { pick: new Set(), all: false };
function syncSeqBoostOffUI() {
  const allChip = document.querySelector('#seqBoostOffAll [data-boostoffall]');
  if (allChip) { allChip.classList.toggle('on', SEQ_BOOST_OFF.all); const cb = allChip.querySelector('input'); if (cb) cb.checked = SEQ_BOOST_OFF.all; }
  document.querySelectorAll('#seqBoostOffChips [data-boostoff]').forEach((el) => {
    const on = SEQ_BOOST_OFF.pick.has(el.dataset.boostoff);
    el.classList.toggle('on', on && !SEQ_BOOST_OFF.all);
    el.classList.toggle('dim', SEQ_BOOST_OFF.all);
    const cb = el.querySelector('input'); if (cb) cb.checked = on;
  });
}
function injectSeqAdvBoostUI() {
  const opt = document.querySelector('#htab-seq [data-seqopt="boost"]');
  if (opt && !$('seqAdvBox')) {
    opt.insertAdjacentHTML('beforeend',
      '<div class="seq-adv-box" id="seqAdvBox">'
      + '<div class="seq-adv-head">⚡ 어드민 어드밴즈 <small>고른 항목만 바뀌어요 · 안 고르면 그대로 유지 · 위 부스트 칩과 함께 실행 가능 (끄기는 ⏹ 부스트 끄기 스텝)</small></div>'
      + '<label class="seq-adv-row"><span>⚡ 전설·신화 100% 확률 폭증</span><select id="seqLuckMaxSel" class="hack-input" aria-label="확률 폭증 ON/OFF"><option value="">변경 안 함</option><option value="on">켜기 ON</option><option value="off">끄기 OFF</option></select></label>'
      + '<label class="seq-adv-row"><span>🧵 갓라인 (줄 무적)</span><select id="seqGodLineSel" class="hack-input" aria-label="갓라인 ON/OFF"><option value="">변경 안 함</option><option value="on">켜기 ON</option><option value="off">끄기 OFF</option></select></label>'
      + '<label class="seq-adv-row"><span>💰 판매 수익 배율</span><select id="seqSellMultSel" class="hack-input" aria-label="판매 수익 배율"><option value="">변경 안 함</option><option value="1">×1 (기본)</option><option value="3">×3</option><option value="5">×5</option><option value="10">×10</option><option value="50">×50</option><option value="100">×100</option></select></label>'
      + '<label class="seq-adv-row"><span>🌊 네온·폭풍/황금 바다 피버</span><select id="seqFeverSel" class="hack-input" aria-label="바다 피버"><option value="">변경 안 함</option><option value="off">끄기 OFF</option><option value="neon">🌊 네온 피버</option><option value="storm">⛈️ 폭풍 피버</option><option value="gold">🌞 황금 피버</option></select></label>'
      + '</div>');
  }
  const sel = $('seqStepType');
  if (sel && !sel.querySelector('option[value="boostoff"]')) {
    const o = document.createElement('option'); o.value = 'boostoff'; o.textContent = '⏹ 부스트 끄기 (ON/OFF)';
    sel.appendChild(o);
  }
  if (sel && !sel.querySelector('option[value="eventend"]')) {
    const oe = document.createElement('option'); oe.value = 'eventend'; oe.textContent = '⏹ 이벤트 종료 (전체 끄기)';
    sel.appendChild(oe);
  }
  const builder = document.querySelector('#htab-seq .seq-builder');
  if (builder && !builder.querySelector('[data-seqopt="boostoff"]')) {
    builder.insertAdjacentHTML('beforeend',
      '<div class="seq-opt" data-seqopt="boostoff" hidden>'
      + '<div class="seq-chips" id="seqBoostOffAll"><label class="seq-chip" data-boostoffall="1" title="행운·황금 손·레이드 버프 + 확률 폭증·갓라인·판매 배율(×1)·피버·터보까지 전부 끄기"><input type="checkbox" tabindex="-1">🧹 전체 부스트 한 번에 끄기</label></div>'
      + '<div class="seq-chips" id="seqBoostOffChips">'
      + BOOST_OFF_KEYS.map((k) => '<label class="seq-chip" data-boostoff="' + k + '"><input type="checkbox" tabindex="-1">' + BOOST_OFF_LABEL[k] + '</label>').join('')
      + '</div>'
      + '<span class="hack-note">고른 만큼만 즉시 OFF — 💰 판매 배율은 ×1로, 🌊 피버는 OFF로 돌아가요. 🧹 칩을 누르면 위 칩과 상광없이 전부 끔!</span>'
      + '</div>');
    syncSeqBoostOffUI();
  }
  if (builder && !builder.querySelector('[data-seqopt="eventend"]')) {
    builder.insertAdjacentHTML('beforeend',
      '<div class="seq-opt" data-seqopt="eventend" hidden><span class="hack-note">⏹ 예약·카운트다운 취소 + 진행 중인 전섭/보스 레이드 종료 + ⚡ 어드민 어드밴즈 4종 OFF(판매 ×1 · 피버 OFF) + 핵 모드까지 한 번에 종료하고 전섭에 동기화해요.</span></div>');
  }
}
/* 라이트·핵 패널 이벤트 스케줄러 + 라이트 어드밴즈 탭에 ⏹ 이벤트 종료 버튼 주입 */
function injectEventEndButtons() {
  document.querySelectorAll('[data-sched-scope] [data-sched-act="cancel"]').forEach((btn) => {
    if (!btn.parentNode || btn.parentNode.querySelector('[data-sched-act="end"]')) return;
    btn.insertAdjacentHTML('afterend', '<button type="button" class="hack-btn danger" data-sched-act="end" title="예약·카운트다운·레이드·어드밴즈 4종·모드까지 한 번에 종료 (전섭 동기화)">⏹ 이벤트 종료</button>');
  });
}

/* ---------------- 📢🌐 글로벌 메시지 전용 배너 + 피드 (일반 공지 팝업 아님) ---------------- */
const SEQ_GM_DUR = 4000;
let _v15GmHide = null, _v15GmOut = null;
function ensureGlobalMsgBar() {
  let el = $('globalMsgBar');
  if (el) return el;
  const host = $('app') || document.body;
  host.insertAdjacentHTML('beforeend',
    '<div id="globalMsgBar" class="gm-bar" hidden role="status" aria-live="polite">'
    + '<span class="gm-ic" aria-hidden="true">🌐</span><span class="gm-badge">GLOBAL</span>'
    + '<span class="gm-text" id="globalMsgBarText"></span><span class="gm-from" id="globalMsgBarFrom"></span></div>');
  return $('globalMsgBar');
}
function showGlobalMsgBanner(text, from, duration) {
  const clean = String(text == null ? '' : text).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 120);
  if (!clean) return false;
  const el = ensureGlobalMsgBar(); if (!el) return false;
  const ms = clamp(Number(duration) || SEQ_GM_DUR, 1200, 8000);
  const sig = clean + '|' + String(from || '');
  const nowN = Date.now();
  /* 같은 글로벌 메시지가 방 이벤트·전섭 이벤트로 중복 도착해도 한 번만 */
  if (!el.hidden && UI._gmSig === sig && nowN - (UI._gmAt || 0) < Math.max(1500, ms)) return true;
  UI._gmSig = sig; UI._gmAt = nowN;
  clearTimeout(_v15GmHide); clearTimeout(_v15GmOut);
  const tx = $('globalMsgBarText'), fr = $('globalMsgBarFrom');
  if (tx) tx.textContent = clean;
  if (fr) fr.textContent = from ? '— ' + from : '';
  el.classList.remove('out'); el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  try { Sound.ui(); } catch (e) {}
  addFeed('<span class="gm-feed-tag">🌐 GLOBAL</span> ' + esc(clean));
  _v15GmHide = setTimeout(() => {
    el.classList.add('out');
    _v15GmOut = setTimeout(() => { el.hidden = true; el.classList.remove('out'); UI._gmSig = ''; }, 520);
  }, Math.max(600, ms - 520));
  return true;
}
function sendGlobalMsg(text) {
  const msg = String(text == null ? '' : text).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 100);
  if (!msg) return false;
  const from = (typeof state !== 'undefined' && state && state.name) ? String(state.name) : '어드민';
  const duration = SEQ_GM_DUR;
  showGlobalMsgBanner(msg, from, duration);
  try {
    if (MP.status === 'host') broadcastEvent({ type: 'notice', globalMsg: true, text: msg, duration, from });
    else if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'notice', globalMsg: true, text: msg, duration, from } });
  } catch (e) {}
  /* 기존 DB CHECK 허용 kind 'notice' 유지 + globalMsg 플래그로 일반 공지와 구분 */
  globalPublish('notice', { text: msg, globalMsg: true, duration, sender: from });
  return true;
}

/* 수신측: 방 이벤트·호스트 중계·전섭 이벤트 모두 globalMsg면 전용 배너로 */
const _v15OrigHandleEvent = window.handleEvent;
window.handleEvent = function (event) {
  if (event && event.type === 'notice' && event.globalMsg) {
    showGlobalMsgBanner(String(event.text || '').slice(0, 120), event.from || '어드민', clamp(Number(event.duration) || SEQ_GM_DUR, 1200, 8000));
    return;
  }
  return _v15OrigHandleEvent.apply(this, arguments);
};
const _v15OrigHostRelay = window.hostHandleAdminRelay;
window.hostHandleAdminRelay = function (payload, fromPid) {
  if (payload && payload.kind === 'notice' && payload.globalMsg) {
    const fromName = (ROOM.players[fromPid] && ROOM.players[fromPid].name) || state.name || '어드민';
    const text = String(payload.text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 120);
    if (text) broadcastEvent({ type: 'notice', globalMsg: true, text, duration: clamp(Number(payload.duration) || SEQ_GM_DUR, 1200, 8000), from: fromName });
    return;
  }
  return _v15OrigHostRelay.apply(this, arguments);
};
if (typeof GLOBAL !== 'undefined' && GLOBAL && typeof GLOBAL.applyGlobal === 'function' && !GLOBAL._v15GlobalMsgWrapped) {
  const _v15OrigApplyGlobal = GLOBAL.applyGlobal;
  GLOBAL.applyGlobal = function (kind, p, opts) {
    if (kind === 'notice' && p && p.globalMsg) {
      const o = opts || {};
      const ageMs = o.createdAt ? (Date.now() - new Date(o.createdAt).getTime()) : 0;
      if (!(o.backfill && ageMs > 8000)) {
        showGlobalMsgBanner(String(p.text || '').slice(0, 120), p.sender || p.from || '전섭 어드민', clamp(Number(p.duration) || SEQ_GM_DUR, 1200, 8000));
      }
      return;
    }
    return _v15OrigApplyGlobal.apply(this, arguments);
  };
  GLOBAL._v15GlobalMsgWrapped = true;
}

/* ---------------- UI 주입 + 이벤트 ---------------- */
function injectSeqSavedUI() {
  const sel = $('seqStepType');
  if (sel && !sel.querySelector('option[value="bgm"]')) {
    const opt = document.createElement('option');
    opt.value = 'bgm'; opt.textContent = '🎵 BGM 켜기/끄기';
    sel.appendChild(opt);
  }
  if (sel && !sel.querySelector('option[value="raidstop"]')) {
    const opt2 = document.createElement('option');
    opt2.value = 'raidstop'; opt2.textContent = '🛑 레이드 종료';
    sel.appendChild(opt2);
  }
  if (sel && !sel.querySelector('option[value="gmsg"]')) {
    const opt3 = document.createElement('option');
    opt3.value = 'gmsg'; opt3.textContent = '📢 글로벌 메시지';
    sel.appendChild(opt3);
  }
  const builder = document.querySelector('#htab-seq .seq-builder');
  if (builder && !builder.querySelector('[data-seqopt="bgm"]')) {
    builder.insertAdjacentHTML('beforeend',
      '<div class="seq-opt" data-seqopt="bgm" hidden>'
      + '<select id="seqBgmAction" class="hack-input" aria-label="BGM 동작"><option value="on">🎵 BGM 켜기</option><option value="off">⏹ BGM 끄기</option></select>'
      + '<input id="seqBgmTitle" class="hack-input seq-bgm-title" type="text" maxlength="60" placeholder="곡 제목 (선택)" autocomplete="off">'
      + '<input id="seqBgmLink" class="hack-input seq-bgm-link" type="text" maxlength="500" placeholder="오디오 URL (https://…mp3) 또는 YouTube 링크" autocomplete="off" spellcheck="false">'
      + '<button class="hack-btn" id="seqBgmFillNow" type="button" title="지금 재생 중인/설정된 BGM을 이 칸에 채워요">📋 지금 BGM 채우기</button>'
      + '</div>');
    const fill = $('seqBgmFillNow');
    if (fill) fill.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} seqBgmFillFromCurrent(); });
  }
  if (builder && !builder.querySelector('[data-seqopt="raidstop"]')) {
    builder.insertAdjacentHTML('beforeend',
      '<div class="seq-opt" data-seqopt="raidstop" hidden><span class="hack-note">🛑 진행 중인 전섭 레이드와 보스 레이드를 즉시 종료해요.</span></div>');
  }
  if (builder && !builder.querySelector('[data-seqopt="gmsg"]')) {
    builder.insertAdjacentHTML('beforeend',
      '<div class="seq-opt" data-seqopt="gmsg" hidden><input id="seqGmsgText" class="hack-input seq-gmsg-text" type="text" maxlength="100" value="' + esc(SEQ_GMSG_DEFAULT) + '" placeholder="글로벌 메시지 (예: {닉네임}님이 어드민 어뷰즈를 시작함)" autocomplete="off"><span class="hack-note">{닉네임} → 내 닉네임 자동 치환 · 전섭 일반 공지(2초 자동 페이드아웃)</span></div>');
  }
  const pane = $('htab-seq');
  if (pane && !$('seqSavedCard')) {
    const card = pane.querySelector('.hack-card');
    const html = '<div class="hack-title">💾 저장한 순서 <small>이름을 붙여 여러 개 저장 · 불러오기 · 바로 실행 · 삭제 (새로고침해도 유지)</small></div>'
      + '<div class="hack-card" id="seqSavedCard">'
      + '<div class="hack-row"><input id="seqSaveName" class="hack-input seq-save-name" type="text" maxlength="40" placeholder="순서 이름 (예: 내 순서 1)" autocomplete="off" spellcheck="false">'
      + '<button class="hack-btn primary" id="seqSaveBtn" type="button">💾 현재 순서 저장</button>'
      + '<span class="hack-chip" id="seqSavedCount" data-seqsavedcount>저장 0개</span></div>'
      + '<div class="seq-saved-list" id="seqSavedList" data-seqsavedlist="hack" data-seqsavedempty="아직 저장한 순서가 없어요. 위에서 이름을 정하고 「💾 현재 순서 저장」을 눌러 보세요!"></div>'
      + '</div>';
    if (card) card.insertAdjacentHTML('afterend', html); else pane.insertAdjacentHTML('beforeend', html);
    const inp = $('seqSaveName');
    if (inp) {
      inp.value = seqSavedNextName();
      inp.addEventListener('input', () => {
        const nm = inp.value.trim().replace(/\s+/g, ' ');
        if (SEQ_SAVED.confirmName && SEQ_SAVED.confirmName !== nm) SEQ_SAVED.confirmName = '';
        updateSeqSaveBtnUI();
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveCurrentSeqPreset(); } });
    }
    const sb = $('seqSaveBtn');
    if (sb) sb.addEventListener('click', () => { try { Sound.ui(); } catch (e) {} saveCurrentSeqPreset(); });
  }
  const admPane = $('atab-abuse');
  if (admPane && !$('admSeqSavedSection')) {
    admPane.insertAdjacentHTML('beforeend',
      '<div id="admSeqSavedSection">'
      + '<div class="admin-section-title">💾 저장된 어뷰즈 순서 <small>☢ 핵 패널 ⚡ 어뷰즈 순서와 같은 저장 목록</small></div>'
      + '<div class="admin-inline wrap"><span class="fine-note" data-seqsavedcount>저장 0개</span><span class="fine-note">불러오기 = 편집 순서로 넣기 · ▶ 실행 = 바로 실행 · 🗑 삭제</span></div>'
      + '<div class="seq-saved-list" id="admSeqSavedList" data-seqsavedlist="light" data-seqsavedempty="아직 저장한 순서가 없어요. ☢ 핵 패널 → ⚡ 어뷰즈 순서에서 스텝을 만들고 「💾 현재 순서 저장」을 눌러 보세요!"></div>'
      + '</div>');
  }
}
function bindSeqSavedEvents() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-seqsavedact]');
    if (b) {
      e.preventDefault();
      if (SEQ_SAVED.confirmDel && SEQ_SAVED.confirmDel !== b.dataset.seqsavedid) { SEQ_SAVED.confirmDel = ''; clearTimeout(SEQ_SAVED.delTimer); }
      seqSavedAct(b.dataset.seqsavedact, b.dataset.seqsavedid);
      return;
    }
    if (e.target.closest && e.target.closest('.hack-tab[data-htab="seq"], .admin-tab[data-atab="abuse"]')) setTimeout(renderSeqSavedLists, 0);
    /* ⏹ 이벤트 종료 버튼 (스케줄러 · 라이트 어드밴즈 탭) */
    const endBtn = e.target.closest && e.target.closest('[data-sched-act="end"]');
    if (endBtn) { e.preventDefault(); try { Sound.adminHit(); } catch (e3) {} endEventAll(); return; }
    /* ⏹ 부스트 끄기 칩 선택 토글 */
    const allChip = e.target.closest('#seqBoostOffAll [data-boostoffall]');
    if (allChip) { e.preventDefault(); SEQ_BOOST_OFF.all = !SEQ_BOOST_OFF.all; syncSeqBoostOffUI(); try { Sound.ui(); } catch (e2) {} return; }
    const offChip = e.target.closest('#seqBoostOffChips [data-boostoff]');
    if (offChip) {
      e.preventDefault();
      const key = offChip.dataset.boostoff;
      if (SEQ_BOOST_OFF.pick.has(key)) SEQ_BOOST_OFF.pick.delete(key); else SEQ_BOOST_OFF.pick.add(key);
      syncSeqBoostOffUI(); try { Sound.ui(); } catch (e2) {}
    }
  });
  window.addEventListener('storage', (e) => {
    if (e.key === SEQ_SAVED_KEY) { SEQ_SAVED.confirmDel = ''; SEQ_SAVED.confirmName = ''; renderSeqSavedLists(); }
  });
}
function initSeqV15() {
  try { injectSeqSavedUI(); } catch (e) { console.warn('[SEQ15] inject', e); }
  try { injectHackAdvCard(); } catch (e) { console.warn('[SEQ15] adv card', e); }
  try { injectSeqAdvBoostUI(); } catch (e) { console.warn('[SEQ15] adv boost', e); }
  try { injectEventEndButtons(); } catch (e) { console.warn('[SEQ15] end btn', e); }
  try { bindSeqSavedEvents(); } catch (e) { console.warn('[SEQ15] bind', e); }
  try { renderSeqSavedLists(); } catch (e) { console.warn('[SEQ15] render', e); }
}
/* 핵 패널 ⚡ 어드민 어드밴즈 카드는 스크립트 로드 시점(body 끝 = 마크업 파싱 완료)에 바로 주입 — initApp보다 먼저 */
try { injectHackAdvCard(); } catch (e) { console.warn('[SEQ15] adv card now', e); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSeqV15);
else initSeqV15();
