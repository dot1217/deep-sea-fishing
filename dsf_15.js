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
const SEQ_SAVED_TYPES = ['text', 'coin', 'boost', 'raid', 'raidstop', 'fish', 'mode', 'wait', 'bgm', 'gmsg'];
const SEQ_SAVED_SHORT = { text: '텍스트', coin: '코인', boost: '부스트', raid: '레이드', raidstop: '레이드 종료', fish: '물고기', mode: '모드', wait: '대기', bgm: 'BGM', gmsg: '글로벌 메시지' };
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
  return _v15OrigStepTitle.apply(this, arguments);
};
const _v15OrigStepIcon = window.seqStepIcon;
window.seqStepIcon = function (s) {
  if (s && s.type === 'bgm') return s.on === false ? '⏹' : '🎵';
  if (s && s.type === 'raidstop') return '🛑';
  if (s && s.type === 'gmsg') return '📢';
  return _v15OrigStepIcon.apply(this, arguments);
};
const _v15OrigStepSummary = window.seqStepSummary;
window.seqStepSummary = function (s) {
  if (s && s.type === 'raidstop') return '진행 중인 전섭·보스 레이드를 즉시 종료';
  if (s && s.type === 'gmsg') return '전섭 공지: "' + String(s.text || SEQ_GMSG_DEFAULT) + '"';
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
      if (typeof sendNoticeText === 'function') sendNoticeText(msg, 'normal');
      seqLogLine('   📢 글로벌 메시지: "' + msg + '"', 'ok');
    } else seqLogLine('   ⚠️ 글로벌 메시지 문구가 비어 있어 건너뜀', 'warn');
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
  });
  window.addEventListener('storage', (e) => {
    if (e.key === SEQ_SAVED_KEY) { SEQ_SAVED.confirmDel = ''; SEQ_SAVED.confirmName = ''; renderSeqSavedLists(); }
  });
}
function initSeqV15() {
  try { injectSeqSavedUI(); } catch (e) { console.warn('[SEQ15] inject', e); }
  try { bindSeqSavedEvents(); } catch (e) { console.warn('[SEQ15] bind', e); }
  try { renderSeqSavedLists(); } catch (e) { console.warn('[SEQ15] render', e); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSeqV15);
else initSeqV15();
