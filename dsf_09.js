'use strict';
function showRaidResultCard(res) {
  const card = $('raidResultCard'); if (!card) return;
  card.hidden = false;
  card.classList.toggle('fail', !res.success);
  setText('raidResultIcon', res.success ? '💥' : '🌊');
  setText('raidResultKicker', '🌐 전섭 레이드 · ' + res.emoji + ' ' + res.name);
  setText('raidResultTitle', res.success ? res.name + ' 격파!!' : res.name + ' 도주…');
  setText('raidResultDesc', res.success ? '전섭의 어부들이 힘을 합쳐 심연의 괴수를 쓰러뜨렸어요!' : '아쉽게도 제한 시간이 다 돼 보스가 심연 속으로 사라졌어요.');
  setText('raidResultReward', res.success ? (res.already ? '이미 보상을 받았어요' : '+' + fmt(res.reward) + ' 🪙') : '보상 없음');
  const totalPct = res.totalDmg ? Math.round(res.myDmg / res.totalDmg * 100) : 0;
  const meta = $('raidResultMeta');
  if (meta) {
    if (res.success) {
      const mvpPct = res.totalDmg ? Math.round(res.mvpDmg / res.totalDmg * 100) : 0;
      meta.innerHTML = '🥇 MVP <b>' + esc(res.mvpName || '-') + '</b> · ' + fmt(res.mvpDmg) + ' 딜 (' + mvpPct + '%)<br>' +
        '내 기여도 <b>' + fmt(res.myDmg) + '</b> 딜 (' + totalPct + '%)' + (res.myRank ? ' · ' + res.myRank + '위' : '') + ' / 참전 ' + res.participants + '명' +
        (res.presentOnly ? '<br>🎁 참전 보상 +' + fmt(res.reward) + '🪙' : '') +
        '<br>총 누적 딜 ' + fmt(res.totalDmg);
    } else {
      meta.innerHTML = '내 딜 <b>' + fmt(res.myDmg) + '</b> · 참전 ' + res.participants + '명 · 총 누적 딜 ' + fmt(res.totalDmg);
    }
  }
  const top = $('raidResultTop');
  if (top) {
    top.innerHTML = res.top.map((t, i) => '<div class="rr-row' + (t.me ? ' me' : '') + '"><span class="rr-rank">' + (i + 1) + '</span><span class="rr-name">' + esc(t.name) + (t.me ? ' (나)' : '') + '</span><div class="rr-bar"><i style="width:' + clamp(t.pct * 100, 3, 100).toFixed(1) + '%"></i></div><span class="rr-dmg">' + fmt(t.dmg) + '</span></div>').join('');
  }
  setText('raidResultNote', res.already ? '🔒 중복 수령 방지 — 이미 보상을 받은 레이드예요.' : (res.success && res.reward > 0 ? '🪙 코인이 바로 지급됐어요!' : ''));
}
function closeRaidResultCard() {
  const card = $('raidResultCard'); if (card) card.hidden = true;
}

/* ---------- 레이드 메인 틱 · UI ---------- */
function updateGlobalRaid(now, dt) {
  if (!RAID.active || !RAID.def) return;
  if (RAID.phase === 'active') {
    if (now >= RAID.endsAt) { finishGlobalRaid(false, { timeout: true }); return; }
    if (RAID.holding && GAME.phase === 'idle' && now - RAID.lastTapAt >= RAID_HOLD_MS) raidAttack();
    raidTickLocalHelpers(now);
    if (now - RAID.lastSyncAt >= RAID_SYNC_MS) { RAID.lastSyncAt = now; raidBusSend('sync', raidSyncPayload()); }
    if (now - RAID.lastUiAt >= 400) { RAID.lastUiAt = now; updateRaidUI(); }
  } else if (RAID.phase === 'exploding' || RAID.phase === 'escaping') {
    if (now - RAID.phaseAt >= RAID_END_ANIM_MS) finalizeGlobalRaid();
  }
}
function updateRaidTimer(now) {
  if (!RAID.active) return;
  const rem = Math.max(0, Math.ceil((RAID.endsAt - now) / 1000));
  setText('raidTimer', rem + '초');
}
function updateRaidUI() {
  const banner = $('raidBanner'); if (!banner) return;
  const on = !!(RAID.active && RAID.def);
  document.body.classList.toggle('has-raid', on);
  banner.hidden = !on;
  if (on) {
    banner.classList.toggle('r-kraken', RAID.type === 'kraken');
    banner.classList.toggle('r-megalodon', RAID.type === 'megalodon');
    setText('raidName', RAID.def.emoji + ' ' + RAID.def.name);
    const pct = clamp(RAID.hp / Math.max(1, RAID.maxHp) * 100, 0, 100);
    const fill = $('raidHpFill'); if (fill) fill.style.width = pct + '%';
    const bar = banner.querySelector('.raid-hpbar'); if (bar) bar.setAttribute('aria-valuenow', Math.round(pct));
    setText('raidHpText', 'HP ' + fmt(Math.max(0, RAID.hp)) + ' / ' + fmt(RAID.maxHp));
    setText('raidPct', pct.toFixed(pct < 10 ? 1 : 0) + '%');
    setText('raidPlayers', '참전 ' + Object.keys(RAID.ledger || {}).length + '명');
    setText('raidMyDmg', '내 딜 ' + fmt(RAID.myDmg));
    const top = raidTopEntry();
    setText('raidTopLine', RAID.phase === 'exploding' ? '💥 격파!! 보상 정산 중…' : RAID.phase === 'escaping' ? '🌊 보스가 심연으로 도주 중…' : (top ? ('👑 1위 ' + top.name + ' · ' + fmt(top.dmg) + ' 딜 — 바다를 탭해서 함께 공격!') : RAID.def.hint));
    updateRaidTimer(Date.now());
  }
  setAdminRaidStatus();
}
function setAdminRaidStatus() {
  const el = $('admRaidMsg'); if (!el) return;
  if (RAID.active && RAID.def) {
    const rem = Math.max(0, Math.ceil((RAID.endsAt - Date.now()) / 1000));
    const players = Object.keys(RAID.ledger || {}).length;
    const phaseTxt = RAID.phase === 'exploding' ? '격파 연출 중' : RAID.phase === 'escaping' ? '도주 연출 중' : '진행 중';
    el.textContent = '지금 전섭 레이드: ' + RAID.def.emoji + ' ' + RAID.def.name + ' ' + phaseTxt + ' · 공동 HP ' + fmt(RAID.hp) + ' / ' + fmt(RAID.maxHp) + ' · ' + rem + '초 남음 · 참전 ' + players + '명';
  } else {
    el.textContent = '지금 전섭 레이드: 진행 중 아님 · 시작하면 접속한 모든 사람의 바다에 동시에 등장해요!';
  }
}
function initRaidSystem() {
  try { loadRaidClaimed(); } catch (e) {}
  RAID.myPid = myRaidPid();
  try { loadBuffs(); } catch (e) {}
  window.addEventListener('storage', (ev) => {
    if (ev.key === RAID_BUS_LS && ev.newValue) {
      try { const o = JSON.parse(ev.newValue); if (o && o.kind) onRaidBroadcast(o.kind, o.payload || {}); } catch (e) {}
    }
    if (ev.key === BUFF_KEY && ev.newValue) { try { loadBuffs(); updateBuffStripIfNeeded(); } catch (e) {} }
  });
  updateBuffStripIfNeeded();
  updateRaidUI();
}

/* ---------- 관리자 액션 ---------- */
function adminStartGlobalRaid(type) {
  const def = raidDef(type);
  if (RAID.active) { showToast('이미 전섭 레이드가 진행 중이에요! (' + RAID.name + ')', 'warn'); return; }
  if (GAME.phase === 'caught' || ($('catchModal') && $('catchModal').classList.contains('show'))) { showToast('먼저 포획 결과를 정리해 주세요!', 'warn'); return; }
  if (GAME.phase === 'fight' || GAME.phase === 'charging' || GAME.phase === 'sinking' || GAME.phase === 'waiting' || GAME.phase === 'bite') { showToast('지금 낚시를 마치면 레이드에 바로 참전할 수 있어요!', 'info'); }
  Sound.adminHit();
  const spec = makeRaidSpec(type);
  const from = state.name || '어드민';
  const payload = { raid: true, raidId: spec.raidId, type: spec.type, bossType: spec.base, bossName: spec.bossName, emoji: spec.emoji, maxHp: spec.maxHp, duration: spec.duration, startedAt: spec.startedAt, endsAt: spec.endsAt, rewardPool: spec.rewardPool, from };
  /* 내 화면(레이드 시작자) 즉시 시작 */
  startGlobalRaid(Object.assign({}, spec, { from }), { host: true });
  /* 전섭 발행 — DB CHECK 허용 kind 'bossRequest' + payload.raid=true */
  globalPublish('bossRequest', payload);
  showToast(def.emoji + ' 전섭 레이드 시작! ' + def.name + '이(가) 모든 바다에 강림했어요!', 'good');
  setAdminSpawnStatus(def.emoji + ' 전섭 레이드 [' + def.name + '] 시작 (' + adminActionClock() + ') — 패널을 닫고 바다를 탭해 함께 공격!');
  setAdminRaidStatus();
  updateAllUI();
}
function adminAbortGlobalRaid() {
  if (!RAID.active) { showToast('진행 중인 전섭 레이드가 없어요.', 'info'); return; }
  Sound.adminHit();
  const id = RAID.id, name = RAID.name || '보스';
  resetRaidLocal();
  raidBusSend('abort', { raidId: id, by: state.name || '어드민' });
  showToast('⏹ 전섭 레이드 중단 — ' + name + '이(가) 물러났어요.', 'info');
  setAdminSpawnStatus('⏹ 전섭 레이드 중단 (' + adminActionClock() + ')');
  updateAllUI();
}
function adminSpawnChestFromPanel() {
  if (ROOM.boss) { showToast('보스 레이드 중에는 보물상자를 소환할 수 없어요!', 'warn'); return; }
  if (RAID.active) { showToast('전섭 레이드 중에는 보물상자가 잠시 숨을 고르고 있어요!', 'warn'); return; }
  if (GAME.phase === 'caught' || ($('catchModal') && $('catchModal').classList.contains('show'))) { showToast('먼저 포획 결과를 정리해 주세요!', 'warn'); return; }
  Sound.adminHit();
  const spec = createChestSpec({ source: 'admin' });
  if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'spawn', spawn: spec } });
  else { const ok = hostSetSpawn(spec); if (!ok) { updateAllUI(); renderAdminPanel(); return; } }
  globalPublish('spawn', { spawn: spec });
  const total = Math.max(1, liveSpawns().length);
  const secs = Math.round((spec.duration || 34000) / 1000);
  showToast('🎁 황금 보물상자 소환! ' + spec.depth + 'm · ' + secs + '초' + (total > 1 ? ' · 바다에 총 ' + total + '개' : ''), 'good');
  setAdminSpawnStatus('🎁 황금 보물상자 · ' + spec.depth + 'm · ' + secs + '초 (' + adminActionClock() + ') · 바다에 총 ' + total + '개');
  updateAllUI(); renderAdminPanel();
}

/* ---------- 캔버스 렌더링: 거대 보스 ---------- */
function raidRgba(hex, a) { const h = String(hex || '#ffffff').replace('#', ''); const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h; const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16); return 'rgba(' + (isFinite(r) ? r : 255) + ',' + (isFinite(g) ? g : 255) + ',' + (isFinite(b) ? b : 255) + ',' + a + ')'; }
function raidBossPos(now) {
  const W = VIEW.W || 390, H = VIEW.H || 760, t = (now || Date.now()) / 1000;
  const def = RAID.def || RAID_DEFS.kraken;
  const bottomMargin = VIEW.BOTTOM || 140;
  const cy = clamp(VIEW.SURF + (H - VIEW.SURF - bottomMargin) * 0.54, VIEW.SURF + 70, H - bottomMargin - 70);
  const R = clamp(Math.min(W, H) * 0.24, 86, 190);
  if (def.type === 'megalodon') {
    const x = W * 0.5 + Math.sin(t * 0.72) * W * 0.15;
    const y = cy + Math.sin(t * 1.15) * 9 - 10;
    const vx = Math.cos(t * 0.72);
    return { x, y, r: R, flip: vx < 0 };
  }
  const x = W * 0.5 + Math.sin(t * 0.55) * W * 0.035;
  const y = cy + Math.sin(t * 0.95) * 9;
  return { x, y, r: R, flip: true };
}
function drawGlobalRaid(c, now) {
  if (!RAID.active || !RAID.def) return;
  const def = RAID.def, W = VIEW.W, H = VIEW.H, t = now / 1000;
  const pos = raidBossPos(now);
  const shaking = now < RAID.hitFxUntil;
  const x = pos.x + (shaking ? Math.sin(now * 0.12) * 7 : 0), y = pos.y + (shaking ? Math.cos(now * 0.15) * 4 : 0);
  const R = pos.r;
  const killing = RAID.phase === 'exploding', escaping = RAID.phase === 'escaping';
  const killP = killing ? clamp((now - RAID.phaseAt) / RAID_END_ANIM_MS, 0, 1) : 0;
  const escP = escaping ? clamp((now - RAID.phaseAt) / RAID_END_ANIM_MS, 0, 1) : 0;
  const hpRatio = clamp(RAID.hp / Math.max(1, RAID.maxHp), 0, 1);
  const isK = def.type === 'kraken' || def.base === 'kraken';
  const isP = !!def.hackOnly; /* v3.7 신화 레이드 — 보스별 전용 색 오라 */
  const drawY = escaping ? y + escP * escP * H * 0.3 : y;

  c.save();
  /* ── 심해 조명 (크라켄=붉은/보라, 메갈로돈=청록/황금) ── */
  c.globalCompositeOperation = 'lighter';
  const auraR = R * (2.6 + 0.12 * Math.sin(t * 2.2));
  const aura = c.createRadialGradient(x, drawY, R * 0.1, x, drawY, auraR);
  if (isP) { aura.addColorStop(0, raidRgba(def.accent, .46)); aura.addColorStop(.42, raidRgba(def.accent2, .24)); aura.addColorStop(1, 'rgba(0,0,0,0)'); }
  else if (isK) { aura.addColorStop(0, 'rgba(255,64,120,.4)'); aura.addColorStop(.42, 'rgba(150,60,255,.22)'); aura.addColorStop(1, 'rgba(0,0,0,0)'); }
  else { aura.addColorStop(0, 'rgba(60,240,220,.36)'); aura.addColorStop(.42, 'rgba(255,205,90,.18)'); aura.addColorStop(1, 'rgba(0,0,0,0)'); }
  c.fillStyle = aura; c.fillRect(0, 0, W, H);
  /* 위쪽에서 내려찍는 빛기둥 */
  for (let i = 0; i < 3; i++) {
    const bx = x + Math.sin(t * 0.6 + i * 2.1) * R * 0.5;
    const lg = c.createLinearGradient(0, VIEW.SURF, 0, drawY + R);
    lg.addColorStop(0, isP ? raidRgba(def.accent, .3) : isK ? 'rgba(200,120,255,.22)' : 'rgba(90,255,230,.2)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = lg; c.beginPath(); c.moveTo(bx - 10, VIEW.SURF); c.lineTo(bx + 10, VIEW.SURF); c.lineTo(x + (i - 1) * R * 0.5 + 30, drawY + R * 0.4); c.lineTo(x + (i - 1) * R * 0.5 - 30, drawY + R * 0.4); c.closePath(); c.fill();
  }
  /* 소용돌이 링 */
  for (let k = 0; k < 3; k++) {
    const p = ((t * 0.32 + k / 3) % 1);
    c.strokeStyle = isP ? raidRgba(def.accent2, (1 - p) * 0.6) : isK ? 'rgba(200,110,255,' + ((1 - p) * 0.5) + ')' : 'rgba(80,245,225,' + ((1 - p) * 0.45) + ')';
    c.lineWidth = isP ? 3.6 : 3; c.beginPath(); c.ellipse(x, drawY + R * 0.55, R * (0.7 + p * 1.3), R * (0.26 + p * 0.5), 0, 0, 7); c.stroke();
  }
  c.restore();

  /* ── 보스 본체 ── */
  const sizeScale = killing ? (1 + killP * 0.3) : (escaping ? (1 - escP * 0.25) : 1);
  const bodyAlpha = killing ? Math.max(0, 1 - killP * 1.25) : (escaping ? Math.max(0, 1 - escP) : 1);
  if (bodyAlpha > 0.01) {
    if (isK) {
      /* 크라켄: 거대 촉수 8개가 춤추는 연출 */
      const n = 8, cx = x, cy = drawY + R * 0.25;
      c.save();
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.08 + 0.84 * (i / (n - 1)));
        const len = R * (1.25 + 0.2 * Math.sin(t * 1.3 + i * 1.7));
        const sw = Math.sin(t * 1.6 + i * 0.9) * R * 0.34;
        const ex = cx + Math.cos(a) * len + sw, ey = cy + Math.sin(a) * len * 0.95 + R * 0.1;
        const mx = cx + Math.cos(a) * len * 0.55 + sw * 0.4, my = cy + Math.sin(a) * len * 0.5;
        c.strokeStyle = i % 2 ? '#5a1e7e' : '#3a1458'; c.lineWidth = R * 0.13; c.lineCap = 'round';
        c.shadowColor = '#c04bff'; c.shadowBlur = 16;
        c.globalAlpha = bodyAlpha;
        c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
        c.shadowBlur = 0;
        for (let j = 1; j <= 3; j++) {
          const u = j / 4, qx = (1 - u) * (1 - u) * cx + 2 * (1 - u) * u * mx + u * u * ex, qy = (1 - u) * (1 - u) * cy + 2 * (1 - u) * u * my + u * u * ey;
          c.fillStyle = 'rgba(255,120,170,' + ((0.55 + 0.35 * Math.sin(t * 4 + i + j)) * bodyAlpha) + ')';
          c.beginPath(); c.arc(qx, qy, R * 0.025, 0, 7); c.fill();
        }
      }
      c.restore();
    } else {
      /* 메갈로돈: 청록/황금 번개 */
      c.save(); c.globalCompositeOperation = 'lighter';
      const lf = Math.floor(t * 11);
      for (let k = 0; k < 3; k++) {
        const seed = Math.sin((lf + k * 17) * 12.9898) * 43758.5453; const r1 = seed - Math.floor(seed);
        const sx = x + (r1 - 0.5) * R * 2.4, sy = VIEW.SURF + 6;
        c.strokeStyle = k % 2 ? 'rgba(255,225,120,.85)' : 'rgba(90,255,235,.85)';
        c.lineWidth = 2.4 + k; c.shadowColor = k % 2 ? '#ffd166' : '#3ee6d0'; c.shadowBlur = 14;
        c.beginPath(); c.moveTo(sx, sy);
        for (let s = 1; s <= 5; s++) { const ny = sy + (drawY - sy) * (s / 5) * 0.9; const nx = sx + (x - sx) * (s / 5) + Math.sin((lf + k * 7 + s * 3) * 1.7) * R * 0.22; c.lineTo(nx, ny); }
        c.stroke(); c.shadowBlur = 0;
      }
      c.restore();
    }
    /* 본체 (기존 아트 재사용 + 거대 확대) */
    const baseSize = isK ? Math.min(W * 0.72, 360) : Math.min(W * 0.86, 420);
    const size = baseSize * sizeScale * (isK ? 1 : 0.92);
    const defSp = { id: def.base, shape: def.base, c1: def.c1, c2: def.c2 };
    const wig = Math.sin(t * (isK ? 2.2 : 3.1)) * (isK ? 0.05 : 0.085);
    const rot = isK ? Math.sin(t * 0.8) * 0.04 : Math.sin(t * 1.2) * 0.03;
    c.save();
    if (killing) c.globalCompositeOperation = 'lighter';
    drawCreature(c, def.base, size, defSp, { x, y: drawY + Math.sin(t * 1.2) * 6, flip: isK ? false : pos.flip, rot, wig, glow: true, glowPx: killing ? 44 : 26, glowColor: killing ? '#ffffff' : def.glow, alpha: bodyAlpha });
    c.restore();
    /* 메갈로돈 입 벌리기 발광 */
    if (!isK && !killing && !escaping) {
      const dir = pos.flip ? -1 : 1, mouthOpen = 0.5 + 0.5 * Math.sin(t * 3.2);
      const mx2 = x + dir * size * 0.36, my2 = drawY + size * 0.07;
      c.save(); c.globalCompositeOperation = 'lighter';
      const mg = c.createRadialGradient(mx2, my2, 2, mx2, my2, size * 0.2);
      mg.addColorStop(0, 'rgba(255,90,110,' + (0.35 + mouthOpen * 0.35) + ')'); mg.addColorStop(1, 'rgba(255,90,110,0)');
      c.fillStyle = mg; c.beginPath(); c.ellipse(mx2, my2, size * 0.2, size * (0.08 + mouthOpen * 0.1), 0, 0, 7); c.fill();
      c.restore();
    }
  }

  /* ── 피격 플래시 ── */
  if (shaking) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const fg = c.createRadialGradient(x, drawY, 4, x, drawY, R * 1.4);
    fg.addColorStop(0, 'rgba(255,255,255,.35)'); fg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fg; c.beginPath(); c.arc(x, drawY, R * 1.4, 0, 7); c.fill();
    c.restore();
  }

  /* ── 격파 대폭발 / 도주 연출 ── */
  if (killing) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const p = clamp(killP * 1.5 - i * 0.22, 0, 1); if (p <= 0 || p >= 1) continue;
      c.strokeStyle = i === 0 ? 'rgba(255,255,255,' + ((1 - p) * 0.95) + ')' : (isK ? 'rgba(255,120,220,' + ((1 - p) * 0.8) + ')' : 'rgba(120,255,235,' + ((1 - p) * 0.8) + ')');
      c.lineWidth = 10 * (1 - p) + 2; c.beginPath(); c.arc(x, drawY, R * (0.5 + p * 3.2), 0, 7); c.stroke();
    }
    const core = c.createRadialGradient(x, drawY, 2, x, drawY, R * (1 + killP * 2.2));
    core.addColorStop(0, 'rgba(255,255,255,' + Math.max(0, 0.95 - killP) + ')');
    core.addColorStop(.5, 'rgba(255,210,110,' + Math.max(0, 0.55 - killP * 0.6) + ')');
    core.addColorStop(1, 'rgba(255,120,60,0)');
    c.fillStyle = core; c.beginPath(); c.arc(x, drawY, R * (1 + killP * 2.2), 0, 7); c.fill();
    c.restore();
  }
  if (escaping) {
    c.save();
    c.font = '400 ' + (W < 640 ? 18 : 24) + 'px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(200,235,255,' + (1 - escP * 0.6) + ')'; c.shadowColor = '#58c8ff'; c.shadowBlur = 16;
    c.fillText('🌊 ' + def.short + ' 도주 중…', x, Math.max(VIEW.SURF + 40, y - R * 0.9 - escP * 30));
    c.restore();
  }

  /* ── 보스 머리 위 거대 HP 바 ── */
  if (!killing && !escaping) {
    const bw = Math.min(W * 0.66, 440), bh = W < 640 ? 13 : 17;
    const bx = clamp(x, bw / 2 + 10, W - bw / 2 - 10), by = Math.max(VIEW.SURF + 24, drawY - R * 0.98 - (W < 640 ? 30 : 40));
    c.save();
    c.beginPath(); c.roundRect(bx - bw / 2, by, bw, bh, bh / 2); c.fillStyle = 'rgba(4,8,18,.82)'; c.fill();
    c.strokeStyle = isP ? raidRgba(def.accent, .9) : isK ? 'rgba(220,140,255,.85)' : 'rgba(90,240,220,.85)'; c.lineWidth = 1.4; c.stroke();
    const fw = Math.max(0, (bw - 4) * hpRatio);
    if (fw > 1) {
      const g = c.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
      if (isP) { g.addColorStop(0, def.accent); g.addColorStop(.55, def.accent2); g.addColorStop(1, '#ffffff'); }
      else if (isK) { g.addColorStop(0, '#ff3d6e'); g.addColorStop(.55, '#ff8a3d'); g.addColorStop(1, '#ffd166'); }
      else { g.addColorStop(0, '#12c9c0'); g.addColorStop(.55, '#3ee6d0'); g.addColorStop(1, '#ffe08a'); }
      c.beginPath(); c.roundRect(bx - bw / 2 + 2, by + 2, fw, bh - 4, (bh - 4) / 2); c.fillStyle = g; c.fill();
    }
    c.font = (W < 640 ? 11.5 : 13) + 'px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff'; c.shadowColor = '#000'; c.shadowBlur = 6;
    const rem = Math.max(0, Math.ceil((RAID.endsAt - now) / 1000));
    c.fillText(def.emoji + ' ' + def.name + ' · HP ' + fmt(Math.max(0, RAID.hp)) + ' / ' + fmt(RAID.maxHp) + ' · ' + rem + 's', bx, by - (W < 640 ? 10 : 12));
    c.restore();
  }
}

/* ---------------- 전섭(글로벌) 실시간 동기화 ---------------- */
const GLOBAL = {
  db: null, mode: 'init', sqlNeeded: false, verified: false,
  pins: { light: '', hack: '' }, scope: 'light',
  channel: null, seen: new Set(), gifts: new Set(), revision: 0,
  connecting: false, retryTimer: null, lastPublishAt: 0, _lastFailToast: 0, _lastFail: '',
  init() {
    try { const raw = localStorage.getItem(GLOBAL_SEEN_KEY); if (raw) JSON.parse(raw).forEach((x) => this.seen.add(String(x))); } catch (e) {}
    try { const raw = localStorage.getItem(GLOBAL_GIFTS_KEY); if (raw) JSON.parse(raw).forEach((x) => this.gifts.add(String(x))); } catch (e) {}
    UI.globalBroadcast = true;
    window.addEventListener('storage', (ev) => {
      if (ev.key === GLOBAL_EVENT_LS && ev.newValue) {
        try { const o = JSON.parse(ev.newValue); if (o && o.kind) this.applyGlobal(o.kind, (o.payload || {}), { fromTab: true }); } catch (e) {}
      }
    });
    window.addEventListener('online', () => { if (this.mode !== 'cloud') this.connect(); });
    this.connect();
  },
  saveSeen() { try { localStorage.setItem(GLOBAL_SEEN_KEY, JSON.stringify(Array.from(this.seen).slice(-140))); } catch (e) {} },
  saveGifts() { try { localStorage.setItem(GLOBAL_GIFTS_KEY, JSON.stringify(Array.from(this.gifts).slice(-100))); } catch (e) {} },
  statusText() {
    if (this.mode === 'cloud') return '🌐 전섭 실시간 연결됨 (Supabase)' + (this.verified ? ' · 관리자 인증됨' : '');
    if (this.sqlNeeded) return '⚠️ Supabase 테이블이 아직 없어요 — supabase_fishing_setup.sql을 SQL Editor에서 실행하면 전섭 라이브 ON! (지금은 내 화면/같은 기기에만 적용)';
    if (this.mode === 'init') return '🌐 전섭 연결 확인 중…';
    return '📴 오프라인 모드 — 내 화면/같은 기기에만 적용돼요';
  },
  async connect() {
    if (this.connecting || this.mode === 'cloud') return;
    const cfg = supabaseConfig();
    if (!cfg.url || !cfg.key) { this.mode = 'local'; this.refreshAdminStatus(); return; }
    if (!(window.supabase && window.supabase.createClient)) { this.mode = 'local'; this.refreshAdminStatus(); return; }
    this.connecting = true;
    try {
      if (!this.db) this.db = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
      const { data, error } = await this.db.from('fishing_global_state').select('*').eq('id', 1).maybeSingle();
      if (error) {
        const missing = error.code === 'PGRST205' || error.code === '42P01' || /Could not find the table|does not exist/i.test(error.message || '');
        this.sqlNeeded = missing; this.mode = 'local';
        if (!missing) this.scheduleRetry();
        this.connecting = false; this.refreshAdminStatus(); return;
      }
      this.sqlNeeded = false; this.mode = 'cloud';
      if (data) this.applyStateRow(data);
      await this.backfillEvents();
      this.subscribe();
      try { if (typeof MARKET !== 'undefined' && MARKET.onCloudConnected) MARKET.onCloudConnected(); } catch (e) {}
    } catch (e) { this.mode = 'local'; this.scheduleRetry(); }
    this.connecting = false; this.refreshAdminStatus();
  },
  scheduleRetry() { clearTimeout(this.retryTimer); this.retryTimer = setTimeout(() => { if (this.mode !== 'cloud') this.connect(); }, 45000); },
  subscribe() {
    if (this.channel || !this.db) return;
    const ch = this.db.channel('fishing_global_v1');
    ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fishing_global_events' }, (payload) => { if (payload && payload.new) this.onEventRow(payload.new); });
    /* 🌐 전섭 레이드 실시간 Broadcast 수신 (공동 HP·딜·마무리·중단) — DB 쓰기 없이 anon 채널로 전파 */
    try {
      ['hit', 'sync', 'finish', 'abort'].forEach((ev) => {
        ch.on('broadcast', { event: 'raid_' + ev }, (msg) => { try { onRaidBroadcast(ev, msg && msg.payload ? msg.payload : msg); } catch (e) {} });
      });
    } catch (e) {}
    /* 🔨 전섭 실시간 경매 Broadcast 수신 (시작·입찰·동기화·마감·중단) + 🛒 거래소 Broadcast/DB 변경 수신 */
    try {
      ['start', 'bid', 'sync', 'end', 'abort', 'ask'].forEach((ev) => {
        ch.on('broadcast', { event: 'auction_' + ev }, (msg) => { try { onAuctionBroadcast(ev, msg && msg.payload ? msg.payload : msg); } catch (e) {} });
      });
      ['market_new', 'market_sold', 'market_cancel'].forEach((ev) => {
        ch.on('broadcast', { event: ev }, (msg) => { try { MARKET.onBroadcast(ev, msg && msg.payload ? msg.payload : msg); } catch (e) {} });
      });
      ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fishing_market_listings' }, (payload) => { try { if (payload && payload.new) MARKET.onRow(payload.new); } catch (e) {} });
      ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fishing_market_listings' }, (payload) => { try { if (payload && payload.new) MARKET.onRow(payload.new); } catch (e) {} });
    } catch (e) {}
    this.channel = ch.subscribe((status) => {
      /* 채널 join이 끝나기 전에 발행된 이벤트를 놓치지 않게 join 직후 한 번 더 따라잡아요 */
      if (status === 'SUBSCRIBED') this.backfillEvents();
    });
  },
  async backfillEvents() {
    try {
      const since = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
      const { data, error } = await this.db.from('fishing_global_events').select('*').gte('created_at', since).order('id', { ascending: true }).limit(80);
      if (error || !Array.isArray(data)) return;
      data.forEach((row) => this.onEventRow(row, { backfill: true }));
    } catch (e) {}
  },
  /* 접속 시 지속 상태(어드밴즈·전광판·등급·BGM) 복원 */
  applyStateRow(row) {
    if (!row) return;
    this.revision = Number(row.revision) || 0;
    try {
      const ab = row.abuse || {};
      const modesAny = MODE_KEYS.some((k) => ab.modes && ab.modes[k]);
      const active = !!(ab.luckMax || ab.godLine || ab.infiniteCoins || ab.fever || Number(ab.sellMult) > 1 || modesAny || (ab.sched && ab.sched.at) || ab.eventEndAt);
      if (active) {
        applyAbuseFromRemote(ab, true);
        if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
        if (typeof updateAllUI === 'function') updateAllUI();
      } else if (ADMIN.modes && MODE_KEYS.some((k) => ADMIN.modes[k])) {
        /* 전섭 상태가 비어 있으면 내 모드도 꺼진 상태와 맞춘다 */
        applyAbuseFromRemote(ab, true);
        if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
      }
      const t = row.ticker || {};
      if (t && (t.enabled || String(t.text || '').trim())) applyTickerFromRemote(t, true);
      if (row.rarity && row.rarity.weights) { applyRarityConfigToAdmin(row.rarity, true); if (typeof updateAllUI === 'function') updateAllUI(); }
      if (row.bgm && row.bgm.updatedAt) BGM.applyConfig(row.bgm, { from: 'state' });
      if (typeof updateTickerUI === 'function') updateTickerUI();
    } catch (e) { console.warn('[GLOBAL] state apply', e); }
  },
  onEventRow(row, opts) {
    if (!row || !row.event_id) return;
    const eid = String(row.event_id);
    if (this.seen.has(eid)) return;
    this.seen.add(eid); this.saveSeen();
    const payload = Object.assign({}, row.payload || {});
    if (!payload.eventId) payload.eventId = eid;
    if (!payload.from) payload.from = row.sender || '전섭 어드민';
    this.applyGlobal(row.kind, payload, Object.assign({}, opts || {}, { createdAt: row.created_at }));
  },
  applyGlobal(kind, p, opts) {
    p = p || {}; opts = opts || {};
    const ageMs = opts.createdAt ? (Date.now() - new Date(opts.createdAt).getTime()) : 0;
    try {
      if (kind === 'abuse') {
        if (!p.abuse) return;
        applyAbuseFromRemote(p.abuse, true);
        roomSyncAbuse(normalizeAbuse(p.abuse));
        if (typeof updateBuffStripIfNeeded === 'function') updateBuffStripIfNeeded();
        if (typeof updateAllUI === 'function') updateAllUI();
        if (isAdminOpen() && typeof renderAdminPanel === 'function') renderAdminPanel();
      } else if (kind === 'allClear') {
        const def = normalizeAbuse({ sched: getAbuseSnapshot().sched });
        applyAbuseFromRemote(def, true);
        roomSyncAbuse(def);
        if (typeof dismissEmergencyNotice === 'function') dismissEmergencyNotice();
        applySpawnClearAll();
        if (!opts.silent) { showToast('🛑 전섭 모든 어드밴즈가 해제됐어요.', 'warn'); }
        if (typeof updateAllUI === 'function') updateAllUI();
      } else if (kind === 'notice') {
        /* 🔨 전섭 실시간 경매 시작 — 기존 CHECK 허용 kind 'notice' + payload {auction:true, ...} */
        if (p && p.auction) { try { applyGlobalAuctionStart(p, opts); } catch (e) {} return; }
        /* 📣 일반 공지(2초) — 같은 kind 'notice' + payload.normal=true */
        if (p && p.normal) {
          if (opts.backfill && ageMs > 6000) return;
          if (typeof showNormalNotice === 'function') showNormalNotice(String(p.text || '').slice(0, 120), p.from || '전섭 어드민', clamp(Number(p.duration) || 2000, 800, 6000));
          return;
        }
        if (opts.backfill && ageMs > 90000) return;
        if (typeof showEmergencyNotice === 'function') showEmergencyNotice(String(p.text || '').slice(0, 120), clamp(Number(p.duration) || 8000, 3000, 20000), p.from || '전섭 어드민');
      } else if (kind === 'ticker') {
        if (!p.ticker) return;
        applyTickerFromRemote(p.ticker, true);
        if (MP.status === 'host') { ROOM.ticker = { enabled: !!p.ticker.enabled && !!String(p.ticker.text || '').trim(), text: String(p.ticker.text || '').slice(0, 140) }; broadcastEvent({ type: 'ticker', ticker: ROOM.ticker }); }
        if (typeof updateAllUI === 'function') updateAllUI();
      } else if (kind === 'rarity') {
        if (!p.rarity) return;
        applyRarityConfigToAdmin(p.rarity, true);
        if (MP.status === 'host') { ROOM.rarity = { weights: Object.assign({}, p.rarity.weights), prices: Object.assign({}, p.rarity.prices), hack: p.rarity.hack || null }; broadcastEvent({ type: 'rarityConfig', rarity: ROOM.rarity }); }
        if (typeof updateAllUI === 'function') updateAllUI();
        if (isAdminOpen() && typeof renderAdminPanel === 'function') renderAdminPanel();
      } else if (kind === 'coinGift') {
        /* 📕 전섭 도감 삭제 · 💥 전섭 모든 기록 초기화 — 기존 CHECK 허용 kind 'coinGift' + payload 플래그 */
        if (p.dexWipe && typeof applyGlobalDexWipe === 'function') { applyGlobalDexWipe(p, opts, this); return; }
        if (p.wipeAll && typeof applyGlobalWipeAll === 'function') { applyGlobalWipeAll(p, opts, this); return; }
        /* 🪙 전섭 코인 전체 회수 — 기존 CHECK 허용 kind 'coinGift' + payload {resetAll:true} */
        if (p.resetAll) {
          const eidR = String(p.eventId || ('reset_' + (p.at || opts.createdAt || 0)));
          if (this.gifts.has(eidR)) return;
          this.gifts.add(eidR); this.saveGifts();
          if (opts.backfill && ageMs > 60000) return; /* 오래된 회수 이벤트로 새로고침마다 또 초기화되지 않게 */
          try { applyCoinResetAll(p.from || '전섭 어드민'); } catch (e) {}
          return;
        }
        const eid = String(p.eventId || ('gift_' + (p.amount || 0) + '_' + (p.at || 0)));
        if (this.gifts.has(eid)) return;
        this.gifts.add(eid); this.saveGifts();
        if (typeof handleCoinGift === 'function') handleCoinGift(clamp(Math.round(Number(p.amount) || 0), 1, 10000000), p.from || '전섭 어드민');
      } else if (kind === 'spawn') {
        /* 소환 물고기 전체 삭제 — kind 'spawn' + payload {clear:true} (DB kind CHECK 허용값 그대로 사용) */
        if (p.clear) { applySpawnClearAll(); return; }
        if (!p.spawn || !p.spawn.id || ROOM.boss) return;
        if (p.spawn.endsAt && p.spawn.endsAt <= Date.now()) return;
        if (spawnById(p.spawn.id)) return; /* 이미 바다에 있는 출현어 */
        if (MP.status === 'client') { applySpawnLocal(p.spawn, { sync: true }); return; }
        if (MP.status === 'host') { if (opts.backfill) applySpawnLocal(p.spawn, { sync: true }); else hostSetSpawn(p.spawn); }
        else applySpawnLocal(p.spawn, { sync: !!opts.backfill });
      } else if (kind === 'bossRequest') {
        /* 🌐 전섭 거대 보스 레이드 — 기존 CHECK 허용 kind 'bossRequest' + payload.raid=true */
        if (p.raid) { applyGlobalRaidStart(p, opts); return; }
        if (MP.status === 'client' || ROOM.boss) return;
        if (RAID.active) return;
        if (opts.backfill && ageMs > 60000) return;
        const type = BOSS_TYPES.includes(p.bossType) ? p.bossType : pick(BOSS_TYPES);
        const hpMul = clamp(Number(p.hpMul) || 1, 1, 20);
        startBossHost(type, { forced: true, hpMul, namePrefix: hpMul >= 3 ? '👑×3 ' : '' });
      } else if (kind === 'bgm') {
        if (p.bgm) BGM.applyConfig(p.bgm, { from: 'global' });
      }
    } catch (e) { console.warn('[GLOBAL] apply', kind, e); }
  },
  /* 전섭으로 발행 (내 화면/방에는 이미 적용된 뒤 호출돼요) */
  async publish(kind, payload) {
    const p = Object.assign({}, payload || {});
    if (!p.eventId) p.eventId = 'g_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    const eid = p.eventId;
    /* 같은 브라우저의 다른 탭에도 신호 */
    try { localStorage.setItem(GLOBAL_EVENT_LS, JSON.stringify({ kind, payload: Object.assign({}, p, { from: state.name || '어드민' }), at: Date.now() })); } catch (e) {}
    if (UI.globalBroadcast === false) return { ok: false, error: 'off' };
    if (this.mode !== 'cloud' || !this.db) {
      if (this.sqlNeeded) this.publishFail('전섭 테이블 미설치 — supabase_fishing_setup.sql 실행 후 전섭 라이브!');
      return { ok: false, error: 'local' };
    }
    /* 내가 보낸 이벤트가 Realtime으로 되돌아와 두 번 적용되지 않게 미리 기록 */
    this.seen.add(eid); this.saveSeen();
    /* 🔐 현재 패널의 PIN(라이트/핵)으로만 발행 — 검증된 세션 PIN만 사용 */
    const scope = this.scope === 'hack' ? 'hack' : 'light';
    const pin = this.pins ? (this.pins[scope] || '') : '';
    if (!pin) {
      this.publishFail('🔐 ' + (scope === 'hack' ? '핵' : '라이트') + ' PIN 인증이 필요해요 — 패널을 다시 열어 인증해 주세요.');
      return { ok: false, error: 'no_pin' };
    }
    try {
      const { data, error } = await this.db.rpc('fishing_admin_publish', { p_pin: String(pin), p_kind: kind, p_payload: p, p_sender: state.name || '어드민', p_scope: scope });
      if (error) { this.publishFail('전섭 발행 실패: ' + (error.message || error.code)); return { ok: false, error: error.message || error.code }; }
      if (data && data.ok) { this.verified = true; this.lastPublishAt = Date.now(); this.refreshAdminStatus(); return { ok: true, eventId: eid }; }
      const err = (data && data.error) || 'unknown';
      if (err === 'locked') this.publishFail((scope === 'hack' ? '핵' : '라이트') + ' PIN이 5회 틀려 60초 잠겼어요.');
      else if (err === 'bad_pin') this.publishFail((scope === 'hack' ? '핵' : '라이트') + ' PIN이 서버와 달라요 — 패널을 다시 인증해 주세요.');
      else this.publishFail('전섭 발행 실패: ' + err);
      return { ok: false, error: err };
    } catch (e) { this.publishFail('전섭 네트워크 오류로 이 화면/방에만 적용됐어요.'); return { ok: false, error: 'network' }; }
  },
  publishFail(msg, ms) {
    const now = Date.now();
    if (this._lastFail === msg && now - this._lastFailToast < 8000) return;
    this._lastFail = msg; this._lastFailToast = now;
    showToast('🌐 ' + msg, 'warn');
    this.refreshAdminStatus();
  },
  /* 🔐 PIN 검증·변경 메서드(verifyAdmin·verifyHack·changePin·changeHackPin)는 dsf_21.js에서 연결 */
  refreshAdminStatus() {
    const gm = document.getElementById('admGlobalMsg'); if (gm) gm.textContent = this.statusText();
    const note = document.getElementById('admGlobalNote');
    if (note) note.textContent = this.mode === 'cloud' ? (this.verified ? '🌐 전섭 인증됨 · 사이트 전체에 적용돼요' : '🌐 전섭 연결됨 · PIN 인증 후 전섭에 적용돼요') : (this.sqlNeeded ? '⚠️ SQL 미실행 — 내 화면/방에만 적용' : (this.mode === 'init' ? '연결 확인 중…' : '오프라인 — 내 화면/방에만 적용'));
  }
};

function isAdminOpen() { const m = $('adminModal'); return !!(m && m.classList.contains('show')); }
function roomSyncAbuse(a) {
  if (MP.status === 'host') { ROOM.abuse = normalizeAbuse(a); broadcastEvent({ type: 'abuse', abuse: ROOM.abuse }); }
  else if (MP.status === 'offline') ROOM.abuse = normalizeAbuse(a);
}
function globalPublish(kind, payload) {
  if (UI.globalBroadcast === false) return;
  if (typeof GLOBAL === 'undefined') return;
  GLOBAL.publish(kind, payload);
}

/* ---------------- 관리자 BGM 패널 ---------------- */
function adminBgmDraft() {
  const on = $('admBgmOn') ? $('admBgmOn').classList.contains('on') : false;
  const loop = $('admgLoop') ? $('admgLoop').classList.contains('on') : true;
  return normalizeBgm({
    on,
    title: $('admBgmTitle') ? $('admBgmTitle').value : '',
    artist: $('admBgmArtist') ? $('admBgmArtist').value : '',
    url: $('admBgmUrl') ? $('admBgmUrl').value : '',
    youtube: $('admBgmYoutube') ? $('admBgmYoutube').value : '',
    volume: $('admBgmVolume') ? $('admBgmVolume').value : 55,
    loop
  });
}
function adminBgmFormSig() { return JSON.stringify([BGM.cfg.on, BGM.cfg.title, BGM.cfg.artist, BGM.cfg.url, BGM.cfg.youtube, BGM.cfg.volume, BGM.cfg.loop]); }
function renderAdminBgmForm(force) {
  const sig = adminBgmFormSig();
  if (!force && UI.bgmFormSig === sig) { renderAdminBgmMsg(); return; }
  UI.bgmFormSig = sig;
  const c = BGM.cfg;
  const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
  set('admBgmTitle', c.title || ''); set('admBgmArtist', c.artist || '');
  set('admBgmUrl', c.url || ''); set('admBgmYoutube', c.youtube || '');
  set('admBgmVolume', c.volume);
  const vv = $('admBgmVolumeVal'); if (vv) vv.textContent = (c.volume || 0) + '%';
  const onBtn = $('admBgmOn'); if (onBtn) onBtn.classList.toggle('on', !!c.on);
  const lb = $('admgLoop'); if (lb) lb.classList.toggle('on', c.loop !== false);
  renderAdminBgmMsg();
}
function renderAdminBgmMsg() {
  const msg = $('admBgmMsg'); if (!msg) return;
  const c = BGM.cfg, kind = BGM.sourceKind(c);
  if (BGM.previewing) { msg.textContent = '🎧 미리듣기 중 — 멈추려면 「미리듣기」를 한 번 더 누르세요.'; return; }
  if (!c.on || kind === 'none') { msg.textContent = '지금 전섭 BGM: ⏹ 꺼짐'; return; }
  msg.textContent = '지금 전섭 BGM: 🎵 ' + (c.title || (kind === 'youtube' ? 'YouTube BGM' : '제목 없음')) + (c.artist ? ' — ' + c.artist : '') + ' · 볼륨 ' + c.volume + '%' + (c.loop !== false ? ' · 반복' : '') + (BGM.playing ? ' · 내 화면 재생 중' : (BGM.blocked ? ' · 내 화면은 첫 터치에 자동 재생' : ''));
}
function adminBgmApply() {
  const draft = adminBgmDraft();
  const kind = BGM.sourceKind(draft);
  if (draft.on && kind === 'none') { showToast('🎵 BGM을 켜려면 직접 오디오 URL(https://…) 또는 YouTube 링크를 넣어 주세요.', 'warn'); return; }
  if (draft.url && !/^https?:\/\/\S+$/i.test(draft.url)) { showToast('🎵 오디오 URL은 https:// 로 시작하는 주소를 넣어 주세요.', 'warn'); return; }
  draft.updatedAt = Date.now();
  BGM.previewing = false;
  BGM.applyConfig(draft, { from: 'admin' });
  UI.bgmFormSig = adminBgmFormSig();
  renderAdminBgmMsg();
  globalPublish('bgm', { bgm: draft });
  Sound.adminHit();
  showToast(draft.on ? '🎵 BGM을 적용했어요 — 접속한 모두에게 흘러나와요!' : '⏹ BGM을 껐어요.', draft.on ? 'good' : 'info');
}
function adminBgmStop() {
  const c = normalizeBgm(Object.assign({}, BGM.cfg, { on: false, updatedAt: Date.now() }));
  BGM.previewing = false;
  BGM.applyConfig(c, { from: 'admin' });
  UI.bgmFormSig = adminBgmFormSig();
  renderAdminBgmForm(true);
  globalPublish('bgm', { bgm: c });
  Sound.ui();
  showToast('⏹ 전섭 BGM을 중지했어요.', 'info');
}

/* ============================================================
   ☢ v3.0 MEGA HACK 패널 · ⚡ 어뷰즈 순서 · 🎭 전섭 모드 · 🐟 물고기 폭격
   - 코인 버튼 6번 연속 탭 → 핵 PIN(서버 검증) → 핵 관리자 패널
   - 모드는 기존 abuse JSONB에 modes 키로 저장되어 Supabase로 전섭 동기화
   ============================================================ */
const HACK = {
  tab: 'seq', inited: false,
  seqPick: new Set(), bombPick: new Set(),
  seqFilter: '', seqSearch: '', bombFilter: '', bombSearch: '',
  seqBoostPick: new Set(['luck', 'gold']), seqModePick: new Set(['disco']),
  bossPick: 'kraken', forceHighUntil: 0,
  rainTimer: null, rainEndAt: 0
};
const SEQ_BOOSTS = [
  { key: 'luck', icon: '🍀', name: '희귀 ×2', desc: '행운 버프 60초' },
  { key: 'gold', icon: '⚡', name: '판매 ×2', desc: '황금 손 버프 60초' },
  { key: 'raid', icon: '⚔️', name: '레이드 ×2', desc: '레이드 파워 60초' },
  { key: 'fever', icon: '🔥', name: '초광란 확률폭증', desc: 'luckMax 100% ON' },
  { key: 'speed', icon: '⚡', name: '낚시 2배속', desc: '터보 모드 ON' },
  { key: 'chest', icon: '🎁', name: '보물상자 버프', desc: '황금 보물상자 ×3 소환' }
];
function isHackOpen() { const m = $('hackModal'); return !!(m && m.classList.contains('show')); }

/* ---------------- 🎭 전섭 모드 ---------------- */
function toggleHackMode(key) {
  const def = MODE_DEFS.find((d) => d.key === key); if (!def) return;
  const ms = Object.assign({}, normalizeModes(modesSnapshot()));
  ms[key] = !ms[key];
  requestAbuseChange({ modes: ms });
  try { Sound.adminHit(); } catch (e) {}
  showToast(def.icon + ' ' + def.name + (ms[key] ? ' ON!!' : ' OFF'), ms[key] ? 'good' : 'info');
  if (ms[key]) startFlash('prism');
}
function hackSetModes(patch) {
  const ms = Object.assign({}, normalizeModes(modesSnapshot()), patch);
  requestAbuseChange({ modes: ms });
  try { Sound.adminHit(); } catch (e) {}
}
let _modeCtx = null, _modeSize = { w: 0, h: 0, dpr: 1 };
function ensureModeCanvas() {
  const cv = $('modeCanvas'); if (!cv) return null;
  const W = Math.max(320, window.innerWidth || 390), H = Math.max(420, window.innerHeight || 760);
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  if (_modeSize.w !== W || _modeSize.h !== H || _modeSize.dpr !== dpr) {
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    _modeSize = { w: W, h: H, dpr };
  }
  _modeCtx = cv.getContext('2d');
  if (_modeCtx) _modeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return _modeCtx;
}
/* 모드 캔버스 이펙트 — 별빛·코인비·눈보라·번개·매트릭스·디스코·오로라 */
function renderModeFx(now, dt) {
  const ms = modesSnapshot();
  const cv = $('modeCanvas'); if (!cv) return;
  const any = !!(ms.zerog || ms.goldenrain || ms.snow || ms.thunder || ms.matrix || ms.disco || ms.rainbow);
  if (!any) { if (!cv.hidden) cv.hidden = true; return; }
  if (cv.hidden) cv.hidden = false;
  const c = ensureModeCanvas(); if (!c) return;
  const W = _modeSize.w, H = _modeSize.h, t = now / 1000;
  c.clearRect(0, 0, W, H);
  if (ms.zerog) {
    c.save();
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97.3 + Math.sin(t * 0.2 + i) * 30) % W + W) % W;
      const y = ((i * 57.1 - t * (8 + (i % 5) * 6)) % H + H) % H;
      c.fillStyle = 'rgba(200,220,255,' + (0.35 + 0.4 * Math.sin(t * 2 + i)).toFixed(3) + ')';
      c.beginPath(); c.arc(x, y, 1 + (i % 4) * 0.6, 0, 7); c.fill();
    }
    c.restore();
  }
  if (ms.goldenrain) {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 34; i++) {
      const x = ((i * 83.7 + t * (20 + (i % 7) * 4)) % (W + 40)) - 20;
      const y = ((i * 53.3 + t * (170 + (i % 5) * 40)) % (H + 60)) - 30;
      c.save(); c.translate(x, y); c.rotate(Math.sin(t * 3 + i) * 0.55);
      c.globalAlpha = 0.88;
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill();
      c.strokeStyle = '#fff3b0'; c.lineWidth = 1.6; c.stroke();
      c.fillStyle = '#8a5a00'; c.font = '9px Jua, sans-serif'; c.fillText('코인', 0, 1);
      c.restore();
    }
    c.restore();
  }
  if (ms.snow) {
    c.save(); c.fillStyle = '#eaf6ff';
    for (let i = 0; i < 90; i++) {
      const x = ((i * 71.3 + Math.sin(t * 0.7 + i) * 26 + t * 24) % (W + 30) + (W + 30)) % (W + 30) - 15;
      const y = ((i * 49.7 + t * (60 + (i % 6) * 22)) % (H + 20)) - 10;
      c.globalAlpha = 0.5 + 0.4 * Math.sin(t * 2 + i);
      c.beginPath(); c.arc(x, y, 1.2 + (i % 3) * 1.1, 0, 7); c.fill();
    }
    c.restore();
  }
  if (ms.thunder) {
    c.save(); c.strokeStyle = 'rgba(190,220,255,.35)'; c.lineWidth = 1.2;
    for (let i = 0; i < 80; i++) {
      const x = ((i * 67.1 + t * 420 * (0.7 + (i % 3) * 0.2)) % (W + 60)) - 30;
      const y = ((i * 113.7 + t * 780) % (H + 40)) - 20;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 9, y + 26); c.stroke();
    }
    const ph = (now % 5200) / 5200;
    if (ph < 0.05) {
      const a = Math.sin((ph / 0.05) * Math.PI);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(200,225,255,' + (a * 0.28).toFixed(3) + ')'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(235,245,255,' + Math.min(1, a * 2.2).toFixed(3) + ')'; c.lineWidth = 3;
      const tick = Math.floor(now / 5200);
      let lx = W * (0.2 + 0.6 * ((tick * 37) % 100) / 100), ly = 0;
      c.beginPath(); c.moveTo(lx, ly);
      for (let s = 1; s <= 7; s++) { lx += Math.sin(s * 3.1 + tick) * 46; ly = H * 0.62 * (s / 7); c.lineTo(lx, ly); }
      c.stroke();
    }
    c.restore();
  }
  if (ms.matrix) {
    c.save(); c.font = '13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'; c.textBaseline = 'top';
    const cols = Math.max(1, Math.floor(W / 15));
    const glyphs = '01ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿ<>[]{}#$%&';
    for (let i = 0; i < cols; i++) {
      const seed = (i * 2654435761) >>> 0;
      const sp = 0.5 + ((seed >>> 8) % 100) / 55;
      const x = i * 15 + 4;
      const head = ((t * sp * 140 + (seed % H)) % (H + 220)) - 110;
      for (let j = 0; j < 14; j++) {
        const y = head - j * 15; if (y < -15 || y > H) continue;
        const ch = glyphs[(i * 7 + j * 3 + Math.floor(t * 6 + i)) % glyphs.length];
        c.fillStyle = j === 0 ? 'rgba(215,255,230,.95)' : 'rgba(0,255,110,' + Math.max(0.05, 0.62 - j * 0.045).toFixed(3) + ')';
        c.fillText(ch, x, y);
      }
    }
    c.restore();
  }
  if (ms.disco) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = t * (0.8 + i * 0.13) + i * 0.9;
      const col = ['255,80,220', '80,220,255', '255,220,80', '130,255,150', '180,120,255'][i % 5];
      const g = c.createLinearGradient(W / 2, H * 0.1, W / 2 + Math.cos(a) * W * 0.7, H * 0.1 + Math.sin(a) * H * 0.75);
      g.addColorStop(0, 'rgba(' + col + ',.32)'); g.addColorStop(1, 'rgba(' + col + ',0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(W / 2, H * 0.1);
      c.lineTo(W / 2 + Math.cos(a - 0.11) * W, H * 0.1 + Math.sin(a - 0.11) * H);
      c.lineTo(W / 2 + Math.cos(a + 0.11) * W, H * 0.1 + Math.sin(a + 0.11) * H);
      c.closePath(); c.fill();
    }
    const bx = W / 2, by = H * 0.1;
    c.fillStyle = 'rgba(230,240,255,.9)'; c.beginPath(); c.arc(bx, by, 14, 0, 7); c.fill();
    for (let k = 0; k < 10; k++) {
      const a = t * 1.6 + k * 0.63;
      c.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.3 * Math.sin(t * 5 + k)).toFixed(3) + ')';
      c.beginPath(); c.arc(bx + Math.cos(a) * 26, by + Math.sin(a) * 18, 2.2, 0, 7); c.fill();
    }
    c.restore();
  }
  if (ms.rainbow) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const y0 = H * (0.16 + i * 0.19) + Math.sin(t * 0.8 + i) * 26;
      const g = c.createLinearGradient(0, y0 - 60, 0, y0 + 60);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(.5, 'rgba(' + ['255,122,217', '255,209,102', '110,231,255', '177,140,255'][i] + ',.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath();
      c.moveTo(0, y0 + Math.sin(t * 0.5 + i) * 18);
      for (let x = 0; x <= W; x += 24) c.lineTo(x, y0 + Math.sin(x * 0.008 + t * 0.9 + i * 1.7) * 34);
      c.lineTo(W, y0 + 80); c.lineTo(0, y0 + 80); c.closePath(); c.fill();
    }
    c.restore();
  }
}

/* ---------------- 🐟 물고기 다중 선택 피커 · 폭격 ---------------- */
function filteredFishList(kind) {
  const r = kind === 'seq' ? HACK.seqFilter : HACK.bombFilter;
  const q = String(kind === 'seq' ? HACK.seqSearch : HACK.bombSearch).trim().toLowerCase();
  const order = {}; RARITY_ORDER.slice().reverse().forEach((x, i) => { order[x] = i; });
  return FISH.filter((sp) => {
    if (r && sp.rarity !== r) return false;
    if (q) {
      const hay = (sp.name + ' ' + sp.id + ' ' + rarityMeta(sp.rarity).label + ' ' + rarityMeta(sp.rarity).en).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => (order[a.rarity] - order[b.rarity]) || (b.price - a.price));
}
function renderFishPicker(kind) {
  const grid = $(kind + 'FishGrid'); if (!grid) return;
  const set = kind === 'seq' ? HACK.seqPick : HACK.bombPick;
  const list = filteredFishList(kind);
  grid.innerHTML = list.map((sp) => {
    const m = rarityMeta(sp.rarity);
    return '<button type="button" class="fish-pick' + (set.has(sp.id) ? ' on' : '') + '" data-pickfish="' + esc(sp.id) + '" data-pickkind="' + kind + '" style="--rc:' + m.color + '" title="' + esc(sp.name + ' · ' + m.label + ' · ' + fmt(sp.price) + '🪙') + '"><i></i><b>' + esc(sp.name) + '</b><small>' + esc(m.short) + '</small></button>';
  }).join('') || '<div class="hack-note" style="padding:8px;grid-column:1/-1">검색 결과가 없어요.</div>';
  updatePickCount(kind);
}
function updatePickCount(kind) {
  const set = kind === 'seq' ? HACK.seqPick : HACK.bombPick;
  setText(kind + 'FishCount', '선택 ' + set.size + '마리');
  if (typeof updateSeqFooter === 'function') updateSeqFooter();
}
function pickFishBulk(kind, mode) {
  const set = kind === 'seq' ? HACK.seqPick : HACK.bombPick;
  if (mode === 'clear') set.clear();
  else if (mode === 'all') filteredFishList(kind).forEach((f) => set.add(f.id));
  else if (mode === 'high') DIVINE_PLUS.forEach((r) => FISH.filter((f) => f.rarity === r).forEach((f) => set.add(f.id)));
  renderFishPicker(kind);
  try { Sound.ui(); } catch (e) {}
}
function hackSpawnMany(specs) {
  specs = (specs || []).filter((s) => s && s.id);
  if (!specs.length) return 0;
  if (ROOM.boss) { showToast('👑 보스 레이드 중에는 출현어를 소환할 수 없어요! 보스부터 정리해 주세요.', 'warn'); return 0; }
  if (typeof RAID !== 'undefined' && RAID.active) { showToast('🌐 전섭 레이드 중에는 출현어가 잠시 숨어요!', 'warn'); return 0; }
  const capped = specs;
  try { Sound.adminHit(); } catch (e) {}
  capped.forEach((spec) => {
    if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'spawn', spawn: spec } });
    else hostSetSpawn(spec);
    globalPublish('spawn', { spawn: spec });
  });
  try { updateAllUI(); } catch (e) {}
  if (typeof updateBombStatus === 'function') updateBombStatus();
  return capped.length;
}
function hackBombSelected() {
  const ids = Array.from(HACK.bombPick);
  if (!ids.length) { showToast('먼저 소환할 물고기를 선택해 주세요!', 'warn'); return; }
  const specs = ids.map((id) => createSpawnSpec({ fishId: id, source: 'admin' }));
  const n = hackSpawnMany(specs);
  if (n) { showToast('🎯 선택한 물고기 ' + n + '마리 소환!!', 'good'); startFlash('prism'); }
  updateBombStatus();
}
function hackBombBurst10() {
  const picked = Array.from(HACK.bombPick);
  const pool = picked.length ? picked : FISH.filter((f) => !f.chest).map((f) => f.id);
  const ids = [];
  for (let i = 0; i < 10; i++) ids.push(pick(pool));
  const specs = ids.map((id) => createSpawnSpec({ fishId: id, source: 'admin' }));
  const n = hackSpawnMany(specs);
  if (n) { showToast('💥 10연발 폭격!! ' + n + '마리 동시 소환!', 'good'); startFlash('gold'); try { triggerShake(12); } catch (e) {} }
  updateBombStatus();
}
function hackBombChests() {
  const specs = [createChestSpec({ source: 'admin' }), createChestSpec({ source: 'admin' }), createChestSpec({ source: 'admin' })];
  const n = hackSpawnMany(specs);
  if (n) showToast('🎁 황금 보물상자 ' + n + '개 소환!!', 'good');
  updateBombStatus();
}
function toggleDivineRain() {
  if (HACK.rainTimer) { stopDivineRain(true); return; }
  HACK.rainEndAt = Date.now() + 15000;
  showToast('🌈 디바인+ 비 15초 시작!!', 'good');
  try { Sound.adminHit(); startFlash('prism'); } catch (e) {}
  const pool = CAST_FISH.filter((f) => DIVINE_PLUS.includes(f.rarity));
  const tick = () => {
    if (Date.now() >= HACK.rainEndAt) { stopDivineRain(false); return; }
    if (ROOM.boss || (typeof RAID !== 'undefined' && RAID.active)) { stopDivineRain(true); showToast('🌈 보스/레이드 중이라 디바인+ 비가 중단됐어요.', 'warn'); return; }
    const sp = pick(pool);
    hackSpawnMany([createSpawnSpec({ fishId: sp.id, source: 'admin' })]);
    updateBombStatus();
  };
  tick();
  HACK.rainTimer = setInterval(tick, 1000);
  updateBombStatus();
}
function stopDivineRain(quiet) {
  if (HACK.rainTimer) { clearInterval(HACK.rainTimer); HACK.rainTimer = null; }
  const was = HACK.rainEndAt > 0; HACK.rainEndAt = 0;
  if (!quiet && was) showToast('🌈 디바인+ 비 종료!', 'info');
  updateBombStatus();
}
function toggleForceHigh() {
  HACK.forceHighUntil = HACK.forceHighUntil > Date.now() ? 0 : Date.now() + 60000;
  showToast(HACK.forceHighUntil ? '🎯 1분 동안 무조건 100% 신규/디바인+ 확률!!' : '🎯 100% 신규/디바인+ 해제', HACK.forceHighUntil ? 'good' : 'info');
  try { Sound.adminHit(); } catch (e) {}
  updateBombStatus();
}
function hackBossTriple() {
  if (typeof RAID !== 'undefined' && RAID.active) { showToast('🌐 전섭 레이드 중에는 보스 소환 불가!', 'warn'); return; }
  if (ROOM.boss) { showToast('이미 보스 레이드가 진행 중이에요!', 'warn'); return; }
  if (GAME.phase === 'caught') { showToast('먼저 포획 결과를 정리해 주세요!', 'warn'); return; }
  const sel = $('bombBossPick');
  const type = BOSS_TYPES.includes(sel && sel.value) ? sel.value : 'kraken';
  try { Sound.adminHit(); } catch (e) {}
  if (MP.status === 'client') sendToHost({ t: 'adminRelay', payload: { kind: 'bossRequest', bossType: type, forced: true, hpMul: 3 } });
  else startBossHost(type, { forced: true, hpMul: 3, namePrefix: '👑×3 ' });
  globalPublish('bossRequest', { bossType: type, forced: true, hpMul: 3 });
  const sp = FISH_MAP[type];
  showToast('👑 ' + (sp ? sp.name : '보스') + ' ×3 HP 강림!!', 'good');
  updateAllUI();
}
function updateBombStatus() {
  const el = $('bombStatus'); if (!el) return;
  const n = liveSpawns().length;
  const rainLeft = HACK.rainEndAt > Date.now() ? Math.ceil((HACK.rainEndAt - Date.now()) / 1000) : 0;
  const fh = HACK.forceHighUntil > Date.now() ? Math.ceil((HACK.forceHighUntil - Date.now()) / 1000) : 0;
  el.textContent = '🐟 바다에 출현어 ' + n + '마리' + (rainLeft ? ' · 🌈 디바인+ 비 ' + rainLeft + '초' : '') + (fh ? ' · 🎯 100% 신규/디바인+ ' + fh + '초' : '');
  const rb = $('bombDivineRain'); if (rb) rb.classList.toggle('on', rainLeft > 0);
  const fb = $('bombForceHigh'); if (fb) fb.classList.toggle('on', fh > 0);
}

/* ---------------- ⚡ 어뷰즈 순서 (시퀀스 빌더 & 자동 실행기) ---------------- */
const SEQ_KEY = 'dsf_abuse_seq_v1';
const SEQ = { steps: [], running: false, abort: false, idx: -1, token: 0, log: [], pct: 0, _wake: null };