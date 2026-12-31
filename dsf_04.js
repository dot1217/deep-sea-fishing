'use strict';
function drawSpawnOne(c, now, SP) {
  if (!SP) return;
  const rem = SP.endsAt - now;
  if (rem <= 0) return;
  const sp = FISH_MAP[SP.fishId] || FISH_MAP.goldenmack;
  const meta = rarityMeta(SP.rarity || sp.rarity);
  const W = VIEW.W, H = VIEW.H, SURF = VIEW.SURF;
  /* 렌더링·조준·캐스팅이 전부 같은 좌표계(유영 위치)를 사용해요 */
  const pos = spawnSwimPos(SP, now);
  const dim = !!SP.claimedBy && SP.claimedBy !== (typeof MP !== 'undefined' ? MP.id : 'me');
  const mineCasting = !!(typeof GAME !== 'undefined' && GAME.castSpawnId === SP.id && ['sinking', 'waiting', 'bite', 'fight'].includes(GAME.phase));
  let sx = pos.x, sy = pos.y, flip = pos.flip, wig = pos.wig, tilt = clamp(pos.vy * 0.0013, -0.13, 0.13);
  if (mineCasting) {
    /* 내가 캐스팅해 다가오는 중이면 빛기둥도 실제 물고기 위치를 따라가요 */
    if (GAME.phase === 'sinking') { const p2 = spawnSwimPos(SP, now); sx = p2.x; sy = p2.y; flip = p2.flip; wig = p2.wig; tilt = clamp(p2.vy * 0.0013, -0.13, 0.13); }
    else if (GAME.phase === 'waiting' || GAME.phase === 'bite') { const a = approachPoint(now); sx = a.x; sy = a.y; flip = a.flip; wig = a.wig; tilt = a.rot; }
    else if (GAME.phase === 'fight') { sx = (GAME.lureFx != null ? GAME.lureFx * W : W * 0.5) + (GAME.fishSide || -1) * 26; sy = depthToY(GAME.lureDepth || SP.depth); flip = (GAME.fishSide || -1) > 0; wig = Math.sin(now / 1000 * 6) * 0.09; tilt = Math.sin(now / 1000 * 3) * 0.04; }
  }
  const t = (now / 1000) * (modeOn('turbo') ? 2 : 1);
  const cols = rarityColors(SP.rarity || sp.rarity);
  const hi = isDivinePlus(SP.rarity) || SP.rarity === 'boss';
  /* 빔 */
  c.save(); c.globalCompositeOperation = 'lighter';
  const beamTop = dim ? 0.14 : (hi ? 0.5 : 0.32);
  const bg = c.createLinearGradient(0, SURF, 0, sy + 30);
  if (isDivinePlus(SP.rarity)) { bg.addColorStop(0, meta.color + Math.round(beamTop * 255).toString(16).padStart(2, '0')); bg.addColorStop(.5, meta.color2 + Math.round(beamTop * 0.72 * 255).toString(16).padStart(2, '0')); bg.addColorStop(1, meta.color2 + '00'); }
  else { bg.addColorStop(0, meta.color + '00'); bg.addColorStop(.25, meta.color + Math.round(beamTop * 160).toString(16).padStart(2, '0')); bg.addColorStop(1, meta.color2 + '00'); }
  const bw = (hi ? 44 : 28) * (0.9 + 0.1 * Math.sin(t * 2.4));
  c.fillStyle = bg; c.beginPath(); c.moveTo(sx - bw * 0.25, SURF); c.lineTo(sx + bw * 0.25, SURF); c.lineTo(sx + bw, sy + 16); c.lineTo(sx - bw, sy + 16); c.closePath(); c.fill();
  /* 위에서 내려오는 빛줄기 라인 */
  c.strokeStyle = isDivinePlus(SP.rarity) ? meta.color + (dim ? '33' : '99') : meta.color + (dim ? '33' : '77'); c.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(sx + i * 9, SURF); c.lineTo(sx + i * 28, sy); c.stroke(); }
  /* 오라 링 */
  const rr = W < 640 ? 46 : 62;
  for (let k = 0; k < 3; k++) {
    const pulse = ((t * 0.55 + k / 3) % 1);
    c.strokeStyle = isDivinePlus(SP.rarity) ? meta.color + Math.round((1 - pulse) * (dim ? 35 : 170)).toString(16).padStart(2, '0') : meta.color + Math.round((1 - pulse) * (dim ? 35 : 120)).toString(16).padStart(2, '0');
    c.lineWidth = 2.2; c.beginPath(); c.ellipse(sx, sy, rr * (0.7 + pulse * 0.7), rr * (0.5 + pulse * 0.5), 0, 0, 7); c.stroke();
  }
  /* 초고등급(코스믹+) 전용 이중 오라 */
  if (SP.rarity === 'cosmic' || SP.rarity === 'celestial' || SP.rarity === 'eternal' || SP.rarity === 'omega' || SP.rarity === 'genesis' || SP.rarity === 'absolute') {
    const ar = rr * (SP.rarity === 'absolute' ? 1.9 : SP.rarity === 'genesis' ? 1.7 : SP.rarity === 'omega' ? 1.5 : 1.28);
    const ag = c.createRadialGradient(sx, sy, ar * 0.2, sx, sy, ar);
    ag.addColorStop(0, meta.color + (dim ? '22' : '66')); ag.addColorStop(.55, meta.color2 + (dim ? '14' : '33')); ag.addColorStop(1, meta.color2 + '00');
    c.fillStyle = ag; c.beginPath(); c.arc(sx, sy, ar, 0, 7); c.fill();
  }
  /* 별가루 */
  if (!dim) {
    for (let i = 0; i < 8; i++) {
      const a = t * 0.8 + i * 0.8, rad = rr * 0.9 + Math.sin(t * 1.7 + i) * 8;
      const px = sx + Math.cos(a) * rad, py = sy + Math.sin(a * 1.3) * rad * 0.75;
      c.fillStyle = cols[i % cols.length]; c.globalAlpha = 0.55 + 0.35 * Math.sin(t * 3 + i); c.beginPath(); c.arc(px, py, 1.7 + (i % 3) * 0.8, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }
  c.restore();
  /* 물고기 본체 (내가 캐스팅 중이면 찌 옆에서 헤엄쳐 오는 물고기로 그려요) */
  if (SP.chest) {
    /* 🎁 황금 보물상자 — 둥둥 떠다니며 반짝여요 (내가 노려 캐스팅하면 찌 쪽으로 끌려와요) */
    drawTreasureChest(c, sx, sy, now, { dim, tilt, scale: mineCasting ? 0.95 : (W < 640 ? 1 : 1.16), alpha: dim ? 0.45 : 1 });
  } else if (!mineCasting) {
    const baseSize = W < 640 ? 1 : 1.22;
    if (SP.school) {
      const offs = [[0, 0, 62], [-44, -28, 38], [38, -34, 42], [-52, 26, 36], [44, 30, 40], [-16, -58, 34], [12, 56, 34]];
      offs.forEach((o, i) => {
        const wob = Math.sin(t * 2.2 + i * 1.3) * 6;
        drawCreature(c, 'fish', o[2] * baseSize, FISH_MAP.goldenmack, { x: sx + o[0] * baseSize + wob, y: sy + o[1] * baseSize + Math.sin(t * 1.7 + i) * 5, flip: (i % 2 ? !flip : flip), rot: Math.sin(t * 1.5 + i) * 0.08, wig: Math.sin(t * 4.2 + i) * 0.09, glow: true, glowPx: 14, alpha: dim ? 0.5 : 1 });
      });
    } else {
      const sz = (isDivinePlus(SP.rarity) ? 118 : SP.rarity === 'boss' ? 116 : SP.rarity === 'mythic' ? 98 : SP.rarity === 'legendary' ? 86 : SP.rarity === 'epic' ? 72 : 58) * baseSize * (modeOn('giant') ? 1.8 : 1);
      drawCreature(c, sp.shape, sz, sp, { x: sx + Math.sin(t * 1.7) * 3, y: sy + Math.sin(t * 2.1) * 2.5, flip, rot: tilt + Math.sin(t * 1.4) * 0.025, wig, glow: true, glowPx: 22, alpha: dim ? 0.45 : 1 });
    }
  }
  /* 라벨 태그 */
  c.save();
  const label = SP.chest
    ? (SP.claimedBy && SP.claimedBy !== (MP && MP.id) ? '⏳ ' + (SP.claimedByName || '친구') + ' 도전 중' : '🎁 ' + SP.name + ' · ' + Math.ceil(rem / 1000) + 's')
    : (SP.claimedBy && SP.claimedBy !== (MP && MP.id) ? '⏳ ' + (SP.claimedByName || '친구') + ' 도전 중' : '[' + meta.label + '] ' + SP.name + ' · ' + Math.ceil(rem / 1000) + 's');
  const baseSize = W < 640 ? 1 : 1.22;
  c.font = (W < 640 ? '11px' : '13px') + ' Jua, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center';
  const tw = c.measureText(label).width + 20;
  const lx = clamp(sx, tw / 2 + 8, W - tw / 2 - 24);
  let ly = sy + (SP.school ? 80 : isDivinePlus(SP.rarity) ? 76 : 62) * baseSize;
  if (ly > H - VIEW.BOTTOM - 14) ly = Math.max(SURF + 28, sy - (SP.school ? 74 : isDivinePlus(SP.rarity) || SP.rarity === 'boss' ? 68 : 58) * baseSize);
  const r = 10; c.beginPath(); c.roundRect(lx - tw / 2, ly - 12, tw, 24, r);
  c.fillStyle = 'rgba(3,16,28,.82)'; c.fill(); c.strokeStyle = isDivinePlus(SP.rarity) ? meta.color + 'dd' : meta.color + 'aa'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = isDivinePlus(SP.rarity) ? meta.color : SP.rarity === 'boss' ? '#ffe6ad' : meta.color; c.fillText(label, lx, ly + 0.5);
  c.restore();
}

/* 바다에 떠 있는 모든 출현어를 각자 독립된 유영 경로로 그려요 (멀티 스폰) */
function drawSpawn(c, now) {
  if (typeof SPAWNS === 'undefined' || !SPAWNS || !SPAWNS.length) return;
  for (const SP of liveSpawns(now)) drawSpawnOne(c, now, SP);
}

function drawBoss(c, now) {
  if (typeof ROOM === 'undefined' || !ROOM.boss) return;
  const b = ROOM.boss, sp = FISH_MAP[b.type] || FISH_MAP.kraken;
  const W = VIEW.W, H = VIEW.H, t = now / 1000;
  const x = W * 0.5, y = depthToY(BOSS_DEPTH) - 26;
  const enraged = ((now - b.startedAt) % 9000) > 6800 && b.hp > 0;
  const size = W < 640 ? 186 : 270;
  c.save(); c.globalCompositeOperation = 'lighter';
  const bg = c.createRadialGradient(x, y, 10, x, y, size * 1.15);
  bg.addColorStop(0, enraged ? 'rgba(255,70,90,.42)' : 'rgba(255,72,99,.22)'); bg.addColorStop(.45, enraged ? 'rgba(255,180,70,.2)' : 'rgba(105,245,255,.14)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = bg; c.fillRect(x - size * 1.3, y - size * 1.3, size * 2.6, size * 2.6);
  for (let k = 0; k < 3; k++) { const p = ((t * 0.4 + k / 3) % 1); c.strokeStyle = enraged ? 'rgba(255,100,110,' + ((1 - p) * 0.55) + ')' : 'rgba(255,205,110,' + ((1 - p) * 0.36) + ')'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y, size * (0.55 + p * 0.6), size * (0.38 + p * 0.5), 0, 0, 7); c.stroke(); }
  c.restore();
  drawCreature(c, sp.shape, size, sp, { x, y: y + Math.sin(t * 1.1) * 7, flip: true, rot: Math.sin(t * 0.7) * 0.035, glow: true, glowPx: enraged ? 30 : 20, glowColor: enraged ? '#ff5a5a' : '#ffd166', alpha: (b.hp / b.maxHp) < 0.25 ? 0.86 : 1 });
  if (enraged) { c.save(); c.font = '400 ' + (W < 640 ? 14 : 18) + 'px Jua, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff9aa5'; c.shadowColor = '#ff3040'; c.shadowBlur = 14; c.fillText('⚠ 격노! 텐션 폭등 ⚠', x, y - size * 0.55); c.restore(); }
}

function boatShape(level) { return clamp(level || 0, 0, 5); }

function drawBoat(c, p, idx, total, now) {
  const W = VIEW.W, t = now / 1000;
  const x0 = getLaneX(idx, total);
  const surf = VIEW.SURF;
  const bob = Math.sin(t * 1.45 + idx * 1.7) * 2.2;
  const y = surf + bob;
  const lv = boatShape(p.boatLv);
  const scale = W < 640 ? 1 : 1.18;
  const hullW = (lv >= 4 ? 58 : lv >= 2 ? 52 : 46) * scale;
  const col = p.color || '#5de4ff';
  c.save();
  /* 물결 그림자 */
  const rip = c.createRadialGradient(x0, y + 5, 2, x0, y + 5, hullW * 0.95);
  rip.addColorStop(0, 'rgba(0,10,22,.42)'); rip.addColorStop(1, 'rgba(0,10,22,0)');
  c.fillStyle = rip; c.beginPath(); c.ellipse(x0, y + 5, hullW * 0.95, 8, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(225,250,255,.5)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x0, y + 4, hullW * 0.8 + Math.sin(t * 2 + idx) * 3, 4.5, 0, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(225,250,255,.22)'; c.beginPath(); c.ellipse(x0, y + 6, hullW * 1.05 + Math.cos(t * 1.7 + idx) * 3, 6.5, 0, 0, 7); c.stroke();
  /* 선체 */
  const hw = hullW, hh = 15 * scale;
  if (lv === 0) {
    /* 뗏목 */
    c.fillStyle = '#80552d'; c.beginPath(); c.roundRect(x0 - hw * 0.5, y - 7, hw, hh, 5); c.fill();
    c.strokeStyle = '#4f3014'; c.lineWidth = 1.4; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x0 - hw * 0.5 + i * hw / 4, y - 6); c.lineTo(x0 - hw * 0.5 + i * hw / 4, y + 7); c.stroke(); }
    c.fillStyle = '#c9985c'; c.beginPath(); c.roundRect(x0 - hw * 0.5, y - 9, hw, 4, 2); c.fill();
  } else if (lv === 1) {
    c.fillStyle = '#e6edf2'; c.beginPath(); c.moveTo(x0 - hw * 0.5, y - 7); c.lineTo(x0 + hw * 0.45, y - 7); c.lineTo(x0 + hw * 0.58, y + 1); c.quadraticCurveTo(x0 + hw * 0.3, y + 10, x0 - hw * 0.34, y + 9); c.quadraticCurveTo(x0 - hw * 0.52, y + 3, x0 - hw * 0.5, y - 7); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.46, y + 1); c.lineTo(x0 + hw * 0.5, y + 1); c.lineTo(x0 + hw * 0.36, y + 6); c.lineTo(x0 - hw * 0.32, y + 6); c.closePath(); c.fill();
    c.fillStyle = '#d7e6ee'; c.beginPath(); c.roundRect(x0 - hw * 0.16, y - 18, hw * 0.34, 12, 3); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(x0 - hw * 0.11, y - 15, hw * 0.16, 6, 2); c.fill();
  } else if (lv === 2) {
    c.fillStyle = '#f0f5f8'; c.beginPath(); c.moveTo(x0 - hw * 0.52, y - 8); c.lineTo(x0 + hw * 0.46, y - 8); c.lineTo(x0 + hw * 0.62, y + 2); c.quadraticCurveTo(x0 + hw * 0.32, y + 11, x0 - hw * 0.36, y + 10); c.quadraticCurveTo(x0 - hw * 0.55, y + 3, x0 - hw * 0.52, y - 8); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.48, y + 1); c.lineTo(x0 + hw * 0.54, y + 1); c.lineTo(x0 + hw * 0.36, y + 7); c.lineTo(x0 - hw * 0.34, y + 7); c.closePath(); c.fill();
    c.fillStyle = '#dfeaf0'; c.beginPath(); c.roundRect(x0 - hw * 0.24, y - 22, hw * 0.48, 15, 3); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(x0 - hw * 0.18, y - 18, hw * 0.16, 6, 2); c.fill(); c.roundRect(x0 + hw * 0.02, y - 18, hw * 0.16, 6, 2); c.fill();
    c.strokeStyle = '#d7e6ee'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 - hw * 0.05, y - 22); c.lineTo(x0 - hw * 0.05, y - 34); c.stroke();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.05, y - 34); c.lineTo(x0 + hw * 0.18, y - 30); c.lineTo(x0 - hw * 0.05, y - 25); c.closePath(); c.fill();
  } else if (lv === 3) {
    /* 잠수함 */
    c.fillStyle = '#20384d'; c.beginPath(); c.roundRect(x0 - hw * 0.52, y - 5, hw * 1.04, hh + 3, hh * 0.9); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(x0 - hw * 0.42, y - 1, hw * 0.84, 5, 2.5); c.fill();
    c.fillStyle = '#294a63'; c.beginPath(); c.roundRect(x0 - hw * 0.12, y - 18, hw * 0.28, 14, 4); c.fill();
    c.strokeStyle = '#294a63'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x0 + hw * 0.02, y - 18); c.lineTo(x0 + hw * 0.02, y - 28); c.stroke();
    c.fillStyle = '#ffe89a'; c.beginPath(); c.arc(x0 + hw * 0.02, y - 28, 2.6, 0, 7); c.fill();
    c.fillStyle = '#b9f3ff'; c.beginPath(); c.arc(x0 - hw * 0.16, y + 2, 4, 0, 7); c.fill(); c.beginPath(); c.arc(x0 + hw * 0.16, y + 2, 4, 0, 7); c.fill();
    c.strokeStyle = 'rgba(180,240,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x0 - hw * 0.16, y + 2, 5.5, 0, 7); c.stroke();
  } else {
    /* 모함 / 요새 */
    c.fillStyle = lv === 5 ? '#241b13' : '#182d42'; c.beginPath(); c.moveTo(x0 - hw * 0.52, y - 9); c.lineTo(x0 + hw * 0.5, y - 9); c.lineTo(x0 + hw * 0.66, y + 2); c.quadraticCurveTo(x0 + hw * 0.32, y + 12, x0 - hw * 0.38, y + 11); c.quadraticCurveTo(x0 - hw * 0.58, y + 3, x0 - hw * 0.52, y - 9); c.closePath(); c.fill();
    c.fillStyle = lv === 5 ? '#ffcf5c' : col; c.beginPath(); c.moveTo(x0 - hw * 0.48, y - 1); c.lineTo(x0 + hw * 0.58, y - 1); c.lineTo(x0 + hw * 0.4, y + 5); c.lineTo(x0 - hw * 0.34, y + 5); c.closePath(); c.fill();
    c.fillStyle = lv === 5 ? '#3b2a18' : '#213f59'; c.beginPath(); c.roundRect(x0 - hw * 0.18, y - 27, hw * 0.42, 19, 4); c.fill();
    c.fillStyle = lv === 5 ? '#ffd166' : col; c.beginPath(); c.roundRect(x0 - hw * 0.1, y - 22, hw * 0.12, 6, 2); c.fill(); c.roundRect(x0 + hw * 0.06, y - 22, hw * 0.12, 6, 2); c.fill();
    c.strokeStyle = lv === 5 ? '#ffe39a' : '#a9dcee'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0 + hw * 0.03, y - 27); c.lineTo(x0 + hw * 0.03, y - 40); c.stroke();
    c.fillStyle = lv === 5 ? '#fff0a8' : '#7df3ff'; c.beginPath(); c.arc(x0 + hw * 0.03, y - 41, 3, 0, 7); c.fill();
    if (lv === 5) { c.strokeStyle = 'rgba(255,210,110,.9)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x0 - hw * 0.5, y + 7); c.lineTo(x0 + hw * 0.32, y + 7); c.stroke(); }
  }
  /* 낚싯대 */
  const tipX = x0 + hw * 0.34 * scale * 0.9;
  const tipY = y - (lv >= 3 ? 28 : 25) * scale;
  const chargeBack = (p.isMe && GAME.phase === 'charging') ? -GAME.charge * 14 : 0;
  const rodTip = { x: tipX + 15 + chargeBack, y: tipY - 14 };
  c.strokeStyle = '#d9edf6'; c.lineWidth = W < 640 ? 2 : 2.3; c.lineCap = 'round'; c.beginPath();
  c.moveTo(x0 + hw * 0.12, y - 8); c.quadraticCurveTo(x0 + hw * 0.26 + chargeBack * 0.4, y - 21, rodTip.x, rodTip.y); c.stroke();
  c.fillStyle = p.isMe ? '#ffd166' : col; c.beginPath(); c.arc(x0 + hw * 0.12, y - 8, 2.6, 0, 7); c.fill();
  /* 이름표 */
  const label = (p.isMe ? '★ ' : '') + (p.isAI ? '🤖 ' : '') + (p.name || '어부');
  c.font = (W < 640 ? '10px' : '12px') + ' Jua, sans-serif';
  const tw = Math.min(c.measureText(label).width + 16, W * 0.32);
  const py = (lv >= 4 ? y - 52 : lv >= 2 ? y - 46 : y - 36) * 1;
  c.beginPath(); c.roundRect(x0 - tw / 2, py - 11, tw, 21, 10);
  c.fillStyle = p.isMe ? 'rgba(6,31,48,.92)' : 'rgba(4,22,37,.78)'; c.fill();
  c.strokeStyle = p.isMe ? 'rgba(255,215,110,.85)' : 'rgba(130,220,250,.35)'; c.lineWidth = p.isMe ? 1.4 : 1; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = p.isMe ? '#fff0bd' : '#dff5ff'; c.fillText(label, x0, py + 0.5);
  /* 리액션 이모지 */
  if (p.emoji && p.emojiUntil && p.emojiUntil > now) {
    const age = now - (p.emojiUntil - 2600);
    const pop = age < 250 ? 0.5 + (age / 250) * 0.7 : 1.1;
    c.save(); c.font = Math.round(24 * pop) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const ey = py - 29 - Math.min(14, Math.max(0, age - 1600) * 0.03) + Math.sin(t * 5) * 2;
    c.beginPath(); c.roundRect(x0 - 19, ey - 16, 38, 31, 14); c.fillStyle = 'rgba(255,255,255,.94)'; c.fill(); c.strokeStyle = 'rgba(93,228,255,.7)'; c.lineWidth = 1.2; c.stroke();
    c.beginPath(); c.moveTo(x0 - 5, ey + 14); c.lineTo(x0, ey + 21); c.lineTo(x0 + 5, ey + 14); c.closePath(); c.fillStyle = 'rgba(255,255,255,.94)'; c.fill();
    c.fillStyle = '#072033'; c.fillText(p.emoji, x0, ey + 1);
    c.restore();
  }
  c.restore();
  return { x: x0, tipX: rodTip.x, tipY: rodTip.y, y };
}

function drawLineAndLure(c, p, boatPos, idx, total, now) {
  const t = now / 1000;
  const W = VIEW.W;
  const mode = p.mode;
  if (!['sinking', 'waiting', 'bite', 'fight', 'boss'].includes(mode)) return;
  const isBoss = mode === 'boss';
  const isMine = p.isMe;
  const depth = isBoss ? BOSS_DEPTH : p.depth;
  let lx, ly;
  if (isBoss) { const bp = getBossPoint(idx, total); lx = bp.x; ly = bp.y; }
  else {
    /* 찌는 캐스팅한 그 x좌표에 떨어져요 (내 캐스팅은 GAME.lureFx, 친구 것은 네트워크로 받은 lureFx) */
    const fx = isMine ? (GAME.lureFx != null ? GAME.lureFx : getLaneX(idx, total) / Math.max(1, W)) : (p.lureFx != null ? p.lureFx : getLaneX(idx, total) / Math.max(1, W));
    lx = clamp(fx, 0.04, 0.96) * W; ly = depthToY(depth);
  }
  const tension = p.tension || 0;
  const danger = mode === 'fight' && (p.dash || tension > 86);
  const tip = { x: boatPos.tipX, y: boatPos.tipY };
  /* 줄 */
  c.save();
  const sag = mode === 'sinking' ? 16 : mode === 'waiting' ? 10 : 4;
  const jitter = mode === 'bite' ? Math.sin(t * 33 + idx) * 5 : 0;
  c.beginPath(); c.moveTo(tip.x, tip.y);
  if (mode === 'fight' || isBoss) {
    const bend = danger ? 8 + Math.sin(t * 26) * 3 : 4 + Math.sin(t * 7) * 2;
    c.bezierCurveTo(tip.x + bend, tip.y + (ly - tip.y) * 0.33, lx + bend * 0.6, tip.y + (ly - tip.y) * 0.68, lx, ly);
  } else {
    c.bezierCurveTo(tip.x + sag + 8, tip.y + (ly - tip.y) * 0.4, lx - sag + jitter, tip.y + (ly - tip.y) * 0.7, lx + jitter, ly);
  }
  c.strokeStyle = danger ? 'rgba(255,95,110,.95)' : mode === 'fight' ? 'rgba(165,240,255,.9)' : 'rgba(200,240,255,.62)';
  c.lineWidth = mode === 'fight' || isBoss ? 2 : 1.3;
  if (danger) { c.shadowColor = '#ff4d63'; c.shadowBlur = 9; }
  c.stroke(); c.shadowBlur = 0;
  c.restore();
  /* 찌/미끼 */
  const bobX = mode === 'bite' ? Math.sin(t * 35) * 4.5 : (mode === 'waiting' ? Math.sin(t * 2.2) * 2 : 0);
  const ax = lx + bobX;
  c.save();
  if (mode === 'sinking' || mode === 'waiting' || mode === 'bite') {
    c.shadowColor = '#9cecff'; c.shadowBlur = 12;
    c.fillStyle = '#e9fbff'; c.beginPath(); c.arc(ax, ly, mode === 'bite' ? 5.5 : 4.2, 0, 7); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(220,250,255,.8)'; c.lineWidth = 1.4; c.beginPath(); c.arc(ax, ly + 6, 3.2, 0.2, Math.PI - 0.2); c.stroke();
    c.strokeStyle = 'rgba(230,250,255,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(ax, ly - 5); c.lineTo(ax - 3, ly - 10); c.lineTo(ax + 2, ly - 12); c.stroke();
    if (mode === 'waiting' || mode === 'bite') {
      /* 찌 쪽으로 헤엄쳐 오는 물고기 (순간이동 없이 시작 위치에서 이어져요) */
      const sp = isMine && GAME.pendingFish ? GAME.pendingFish.sp : (p.fishId ? FISH_MAP[p.fishId] : null);
      if (sp) {
        const vis = isMine ? approachPoint(now) : { x: ax - 26, y: ly + 3 + Math.sin(t * 2.6 + idx) * 3, flip: false, rot: Math.sin(t * 1.8) * 0.06, wig: Math.sin(t * 4.2 + idx) * 0.08, e: 1 };
        const prog = vis.e != null ? vis.e : 1;
        const sz = (W < 640 ? 58 : 72) * (0.84 + 0.16 * prog) * (sp.rarity === 'boss' || isDivinePlus(sp.rarity) ? 1.22 : sp.rarity === 'mythic' ? 1.12 : sp.rarity === 'legendary' ? 1.05 : 1) * (modeOn('giant') ? 1.5 : 1);
        const fx = isMine ? vis.x + (ax - lx) : vis.x;
        const fy = vis.y + Math.sin(t * 3.1 + idx) * (mode === 'bite' ? 2.2 : 0);
        drawCreature(c, sp.shape, sz, sp, { x: fx, y: fy, flip: vis.flip, rot: vis.rot || 0, wig: vis.wig, glow: true, glowPx: 12, glowColor: rarityMeta(sp.rarity).color, alpha: mode === 'bite' ? 1 : 0.9 });
        /* 헤엄칠 때 지나가는 기포 */
        if (prog < 0.98 && Math.random() < 0.35) {
          addBurst(fx + (vis.flip ? 22 : -22), fy + rnd(-6, 6), 1, ['#cdf4ff', '#ffffff'], { minSpeed: 6, maxSpeed: 26, gravity: -50, minLife: 0.35, maxLife: 0.8, minSize: 1, maxSize: 2.4, type: 'circle' });
        }
      }
    }
  } else if (mode === 'fight') {
    const sp = isMine && GAME.fish && GAME.fish.sp ? GAME.fish.sp : (p.fishId && FISH_MAP[p.fishId] ? FISH_MAP[p.fishId] : null);
    const rar = isMine && GAME.fish ? GAME.fish.rarity : (p.fishRarity || (sp ? sp.rarity : 'common'));
    const meta = rarityMeta(rar);
    const dash = !!p.dash;
    const side = isMine ? (GAME.fishSide || -1) : -1;
    if (sp) {
      const wob = dash ? Math.sin(t * 18) * 0.16 : Math.sin(t * 5.5 + idx) * 0.055;
      const dir = dash ? Math.sin(t * 9 + idx) * 8 : 0;
      const sz = (W < 640 ? 66 : 88) * (isDivinePlus(rar) || rar === 'boss' ? 1.22 : rar === 'mythic' ? 1.12 : rar === 'legendary' ? 1.04 : 1) * (modeOn('giant') ? 1.5 : 1);
      drawCreature(c, sp.shape, sz, sp, { x: ax + side * (W < 640 ? 26 : 32) + dir + Math.sin(t * 2.6 + idx) * 2, y: ly + (dash ? Math.sin(t * 14) * 5 : Math.sin(t * 2.4 + idx) * 2), flip: side > 0, rot: wob, wig: Math.sin(t * (dash ? 9 : 4.2) + idx) * 0.085, glow: true, glowPx: dash ? 18 : 11, glowColor: dash ? '#ff5a6b' : meta.color, alpha: 1 });
    } else {
      c.fillStyle = meta.color; c.beginPath(); c.ellipse(ax + side * 20, ly, 26, 12, 0, 0, 7); c.fill();
    }
    if (dash) {
      c.strokeStyle = 'rgba(255,100,115,.65)'; c.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 3; c.beginPath(); c.moveTo(ax + Math.cos(a) * 30, ly + Math.sin(a) * 22); c.lineTo(ax + Math.cos(a) * 46, ly + Math.sin(a) * 34); c.stroke(); }
    }
    if (isMine) {
      /* 텐션 게이지 미니 링 */
      c.strokeStyle = danger ? 'rgba(255,80,100,.8)' : 'rgba(255,215,102,.55)'; c.lineWidth = 2; c.beginPath(); c.arc(ax, ly, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (clamp(tension, 0, 100) / 100)); c.stroke();
    }
    c.fillStyle = '#e9fbff'; c.beginPath(); c.arc(ax, ly, 3.4, 0, 7); c.fill();
  } else if (isBoss) {
    c.shadowColor = '#ffd166'; c.shadowBlur = 12; c.fillStyle = '#ffe39a'; c.beginPath(); c.arc(lx, ly, 4.6, 0, 7); c.fill(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,225,150,.8)'; c.lineWidth = 1.4; c.beginPath(); c.arc(lx, ly + 6, 3.4, 0.2, Math.PI - 0.2); c.stroke();
  }
  c.restore();
}
function silhouetteColor(sp, fallback) {
  if (isDivinePlus(sp.rarity)) return { id: sp.id, shape: sp.shape, c1: '#7d5b9c', c2: '#5a78a8' };
  if (sp.rarity === 'boss') return { id: sp.id, shape: sp.shape, c1: '#3a1b18', c2: '#4a2420' };
  return { id: sp.id, shape: sp.shape, c1: sp.c1, c2: sp.c2 };
}

function updateAndDrawParticles(c, dt) {
  /* 경과 업데이트 */
  for (let i = PARTICLES.length - 1; i >= 0; i--) {
    const p = PARTICLES[i]; p.life += dt;
    if (p.life >= p.max) { PARTICLES.splice(i, 1); continue; }
    p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
  PARTICLES.forEach((p) => {
    const a = 1 - p.life / p.max; c.save(); c.globalAlpha = Math.max(0, a); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color;
    if (p.type === 'star') { const s = p.size; c.beginPath(); c.moveTo(0, -s * 2); c.lineTo(s * 0.55, -s * 0.55); c.lineTo(s * 2, 0); c.lineTo(s * 0.55, s * 0.55); c.lineTo(0, s * 2); c.lineTo(-s * 0.55, s * 0.55); c.lineTo(-s * 2, 0); c.lineTo(-s * 0.55, -s * 0.55); c.closePath(); c.fill(); }
    else if (p.type === 'confetti') { c.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9); }
    else if (p.type === 'droplet') { c.beginPath(); c.ellipse(0, 0, p.size * 0.65, p.size * 1.25, 0, 0, 7); c.fill(); }
    else { c.beginPath(); c.arc(0, 0, p.size, 0, 7); c.fill(); }
    c.restore();
  });
  /* 떠오르는 텍스트 */
  for (let i = FLOATS.length - 1; i >= 0; i--) {
    const f = FLOATS[i]; f.life += dt;
    if (f.life >= f.max) { FLOATS.splice(i, 1); continue; }
    f.y += f.vy * dt; f.vy *= 0.96;
    const a = Math.min(1, (f.max - f.life) * 2.2);
    c.save(); c.globalAlpha = a; c.font = '400 ' + f.size + 'px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = Math.max(3, f.size * 0.2); c.strokeStyle = 'rgba(2,12,22,.75)'; c.strokeText(f.text, f.x, f.y);
    c.fillStyle = f.color; c.shadowColor = f.color; c.shadowBlur = f.size * 0.5; c.fillText(f.text, f.x, f.y); c.restore();
  }
}

function renderScene(now, dt) {
  if (!seaCtx) return;
  initSceneData();
  const c = seaCtx, W = VIEW.W, H = VIEW.H;
  c.clearRect(0, 0, W, H);
  /* 화면 흔들림 */
  if (SHAKE.amp > 0.2) {
    const a = SHAKE.amp;
    const sx = Math.sin(now * 0.09) * a * 0.55 + rnd(-a * 0.35, a * 0.35), sy = Math.cos(now * 0.11) * a * 0.45 + rnd(-a * 0.25, a * 0.25);
    c.save(); c.translate(sx, sy); SHAKE.amp *= Math.pow(0.001, dt);
  } else { SHAKE.amp = 0; c.save(); }
  drawBackground(now, dt);
  drawAmbient(c, now, dt);
  drawSpawn(c, now);
  drawBoss(c, now);
  drawGlobalRaid(c, now);
  /* 바다 위 배들 */
  const players = (typeof getSeaPlayers === 'function') ? getSeaPlayers() : [];
  const count = Math.max(1, players.length);
  /* 뒤쪽(먼저 그릴) 플레이어부터: 나를 맨 마지막에 그려 강조 */
  const ordered = players.slice().sort((a, b) => (a.isMe ? 1 : 0) - (b.isMe ? 1 : 0));
  const positions = new Map();
  ordered.forEach((p) => {
    const idx = p.index != null ? p.index : 0;
    const bp = drawBoat(c, p, idx, count, now);
    positions.set(p.id, { bp, idx });
  });
  /* 줄과 미끼 */
  players.forEach((p) => {
    const pos = positions.get(p.id); if (!pos) return;
    drawLineAndLure(c, p, pos.bp, p.index != null ? p.index : 0, count, now);
  });
  /* 로컬 낚시 중 물고기/찌 근처 물보라 (내 줄 위에) */
  updateAndDrawParticles(c, dt);
  c.restore();
  /* 어두운 하단 페이드 (가독성) */
  const fade = c.createLinearGradient(0, H - 130, 0, H);
  fade.addColorStop(0, 'rgba(1,8,16,0)'); fade.addColorStop(1, 'rgba(1,8,16,.5)');
  c.fillStyle = fade; c.fillRect(0, H - 130, W, 130);
}

/* ============================================================
   온라인 멀티 (PeerJS WebRTC P2P · 방장 허브 구조)
   ============================================================ */
const PEER_PREFIX = 'dsf-legend-v1-';
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PLAYER_COLORS = ['#5de4ff', '#ff9bd2', '#ffd166', '#8dffb4', '#c6a4ff', '#ffa06b'];
const MP = {
  status: 'offline', code: null, peer: null, hostConn: null, conns: new Map(),
  id: 'me_' + Math.random().toString(36).slice(2, 8), connecting: false, closing: false,
  attempt: 0, lastStateSent: 0, lastSnapSent: 0, lastSnapAt: 0, lastLocalAdminAt: 0, joinedAt: 0
};
const ROOM = { players: {}, bossCharge: 0, boss: null, spawns: [], ticker: { enabled: false, text: '' }, abuse: null, rarity: null };

function isOnline() { return MP.status === 'host' || MP.status === 'client'; }
function isHost() { return MP.status === 'host'; }
function isClient() { return MP.status === 'client'; }
function onlineCount() { return Object.keys(ROOM.players || {}).length; }
function genRoomCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  return s;
}
function normalizeCode(raw) { return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); }
function normalizeAbuse(a) {
  a = a || {};
  return {
    luckMax: !!a.luckMax,
    sellMult: [1, 2, 3, 5, 10, 50, 100].includes(Number(a.sellMult)) ? Number(a.sellMult) : 1,
    godLine: !!a.godLine,
    fever: ['', 'neon', 'storm', 'gold'].includes(a.fever) ? a.fever : '',
    infiniteCoins: !!a.infiniteCoins,
    modes: normalizeModes(a.modes),
    sched: (typeof normalizeEventSched === 'function' ? normalizeEventSched(a.sched) : null),
    eventEndAt: (Number(a.eventEndAt) || 0) > 1000000000000 ? Math.round(Number(a.eventEndAt)) : 0,
    eventName: String(a.eventName || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40),
    boostEndAt: (Number(a.boostEndAt) || 0) > 1000000000000 ? Math.round(Number(a.boostEndAt)) : 0,
    modeEndAt: (Number(a.modeEndAt) || 0) > 1000000000000 ? Math.round(Number(a.modeEndAt)) : 0
  };
}
function peerLoaded() { return typeof window.Peer !== 'undefined'; }

function myProfile() {
  const base = myNetState();
  return base;
}
function myNetState() {
  const ph = GAME.phase;
  let mode = 'idle';
  if (ph === 'sinking' || ph === 'waiting' || ph === 'bite' || ph === 'fight') mode = ph;
  else if (ph === 'bossFight' || ph === 'bossDown') mode = 'boss';
  let depth = GAME.lureDepth || 0;
  if (ph === 'fight') depth = (GAME.fight.startDepth || 0) * (1 - clamp(GAME.fight.progress || 0, 0, 1));
  else if (ph === 'bossFight' || ph === 'bossDown') depth = BOSS_DEPTH;
  return {
    name: state.name, color: '#5de4ff', boatLv: state.up.boat, boat: curBoatIdx(), rod: curRodIdx(),
    mode, depth: Math.round(depth), tension: Math.round(ph === 'bossFight' || ph === 'bossDown' ? (GAME.boss.tension || 0) : (GAME.fight ? GAME.fight.tension || 0 : 0)),
    progress: Math.round((GAME.fight ? GAME.fight.progress || 0 : 0) * 100) / 100,
    dash: !!(GAME.fight && GAME.fight.dash) || false,
    fishId: (GAME.fish && GAME.fish.sp && ph === 'fight') ? GAME.fish.sp.id : ((GAME.pendingFish && GAME.pendingFish.sp && (ph === 'waiting' || ph === 'bite')) ? GAME.pendingFish.sp.id : null),
    fishRarity: (GAME.fish && ph === 'fight') ? GAME.fish.rarity : ((GAME.pendingFish && (ph === 'waiting' || ph === 'bite')) ? GAME.pendingFish.rarity : null),
    catches: state.stats.catches, income: state.stats.totalIncome, maxKg: state.stats.maxKg, bestName: state.stats.bestName || '',
    emoji: GAME.myEmoji || '', emojiUntil: GAME.myEmojiUntil || 0,
    lureFx: (mode !== 'idle' && mode !== 'boss' && GAME.lureFx != null) ? Math.round(GAME.lureFx * 1000) / 1000 : null,
    bossJoined: !!GAME.boss.joined, bossTension: Math.round(GAME.boss.tension || 0)
  };
}
function nextPlayerColor() {
  const used = new Set(Object.values(ROOM.players).map((p) => p.color));
  return PLAYER_COLORS.find((c) => !used.has(c)) || PLAYER_COLORS[Object.keys(ROOM.players).length % PLAYER_COLORS.length];
}
function cleanName(n, fallback) {
  n = String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 10);
  return n || fallback || '어부';
}
function normalizeRoomPlayer(id, src) {
  src = src || {};
  return {
    id, name: cleanName(src.name, '어부'), color: src.color || '#8fd7ea', boatLv: clamp(parseInt(src.boatLv, 10) || 0, 0, 5),
    boat: src.boat != null ? clamp(parseInt(src.boat, 10) || 0, 0, BOATS.length - 1) : legacyBoatIdx(src.boatLv), rod: src.rod != null ? clamp(parseInt(src.rod, 10) || 0, 0, RODS.length - 1) : 0,
    mode: ['idle', 'sinking', 'waiting', 'bite', 'fight', 'boss'].includes(src.mode) ? src.mode : 'idle',
    depth: clamp(Number(src.depth) || 0, 0, 1200), tension: clamp(Number(src.tension) || 0, 0, 100), progress: clamp(Number(src.progress) || 0, 0, 1),
    dash: !!src.dash, fishId: src.fishId && FISH_MAP[src.fishId] ? src.fishId : null, fishRarity: RARITY[src.fishRarity] ? src.fishRarity : null,
    catches: Math.max(0, parseInt(src.catches, 10) || 0), income: Math.max(0, Number(src.income) || 0),
    maxKg: Math.max(0, Number(src.maxKg) || 0), bestName: String(src.bestName || '').slice(0, 20),
    emoji: ['👏', '🔥', '😱', '🤣', '👑'].includes(src.emoji) ? src.emoji : '', emojiUntil: Number(src.emojiUntil) || 0,
    lureFx: (src.lureFx != null && isFinite(src.lureFx)) ? clamp(Number(src.lureFx), 0.04, 0.96) : null,
    bossJoined: !!src.bossJoined, bossTension: clamp(Number(src.bossTension) || 0, 0, 100), isAI: !!src.isAI
  };
}
function roomSnapshot() {
  const spList = clone(ROOM.spawns) || [];
  return {
    players: clone(ROOM.players) || {}, bossCharge: ROOM.bossCharge || 0, boss: clone(ROOM.boss),
    spawns: spList, spawn: spList.length ? clone(spList[spList.length - 1]) : null,
    ticker: clone(ROOM.ticker) || { enabled: false, text: '' }, abuse: clone(ROOM.abuse), rarity: clone(ROOM.rarity)
  };
}

/* ---------- 연결 유틸 ---------- */
function hostBroadcast(t, payload, exceptPid) {
  if (MP.status !== 'host') return;
  const msg = Object.assign({ t }, payload || {});
  MP.conns.forEach((conn, pid) => {
    if (pid === exceptPid) return;
    try { if (conn.open) conn.send(msg); } catch (e) {}
  });
}
function sendToHost(obj) {
  if (MP.status === 'client' && MP.hostConn) { try { if (MP.hostConn.open) MP.hostConn.send(obj); } catch (e) {} }
}
function broadcastEvent(event) {
  if (!event) return;
  if (MP.status === 'host') {
    handleEvent(event);
    hostBroadcast('event', { event });
  } else if (MP.status === 'offline') {
    handleEvent(event);
  } else if (MP.status === 'client') {
    /* 클라이언트는 로컬 이벤트를 직접 퍼뜨리지 않고 방장 허브를 거친다 */
  }
}
function destroyPeerQuietly() {
  try { MP.conns.forEach((c) => { try { c.close(); } catch (e) {} }); } catch (e) {}
  try { if (MP.hostConn) MP.hostConn.close(); } catch (e) {}
  try { if (MP.peer) MP.peer.destroy(); } catch (e) {}
  MP.conns = new Map(); MP.hostConn = null; MP.peer = null;
}
function clearRoomState() {
  ROOM.players = {}; ROOM.bossCharge = 0; ROOM.boss = null; ROOM.spawns = [];
  ROOM.ticker = { enabled: false, text: '' }; ROOM.abuse = null; ROOM.rarity = null;
}
function initHostRoom() {
  clearRoomState();
  ROOM.abuse = getAbuseSnapshot();
  ROOM.ticker = { enabled: !!ADMIN.noticeEnabled && !!String(ADMIN.noticeText || '').trim(), text: String(ADMIN.noticeText || '') };
  ROOM.rarity = { weights: Object.assign({}, ADMIN.rarityWeights), prices: Object.assign({}, ADMIN.rarityPriceMuls) };
  if (typeof hackRaritySnapshot === 'function') ROOM.rarity.hack = hackRaritySnapshot();
  ROOM.players[MP.id] = normalizeRoomPlayer(MP.id, Object.assign(myProfile(), { color: '#5de4ff', name: state.name }));
}
function setNetMsgSafe(text, cls) { if (typeof setNetMsg === 'function') setNetMsg(text, cls); }
function refreshOnlineUI() {
  if (typeof updateRoomUI === 'function') updateRoomUI();
  if (typeof updateMultiUI === 'function') updateMultiUI();
  if (typeof updateHUD === 'function') updateHUD();
}

function failConnect(message, opts) {
  opts = opts || {};
  const wasAttempt = opts.attempt != null ? opts.attempt : MP.attempt;
  if (wasAttempt !== MP.attempt) return;
  MP.closing = true; destroyPeerQuietly(); MP.closing = false;
  MP.status = 'offline'; MP.code = null; MP.connecting = false;
  clearRoomState();
  setNetMsgSafe(message, 'error');
  if (typeof showToast === 'function') showToast(message, 'bad');
  if (opts.autoAI !== false) {
    if (typeof setAIFriends === 'function') setAIFriends(true, true);
    if (typeof showToast === 'function') showToast('🤖 AI 친구 2명과 바로 이어서 놀게요!', 'warn');
  }
  refreshOnlineUI();
}

/* ---------- 방 만들기 ---------- */
function hostRoom() {
  if (MP.connecting) return;
  if (isOnline() || GAME.phase === 'charging' || GAME.phase === 'fight') { if (isOnline()) showToast('이미 방에 접속 중이에요!', 'warn'); return; }
  if (!peerLoaded()) { failConnect('PeerJS 연결 모듈을 불러오지 못했어요. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', { autoAI: true }); return; }
  MP.attempt++; const attempt = MP.attempt;
  MP.connecting = true; MP.status = 'connecting';
  setNetMsgSafe('방 코드를 준비하는 중…', 'busy'); refreshOnlineUI();
  const tryCode = (code, tries) => {
    if (attempt !== MP.attempt) return;
    let peer;
    try { peer = new Peer(PEER_PREFIX + code, { debug: 1 }); }
    catch (e) { failConnect('P2P 연결을 시작하지 못했어요. AI 친구와 놀아 드릴게요.', { attempt, autoAI: true }); return; }
    MP.peer = peer;
    let settled = false;
    const timer = setTimeout(() => { if (attempt === MP.attempt && !settled) { settled = true; failConnect('연결 시간이 초과됐어요. 네트워크가 P2P를 막고 있을 수 있어요.', { attempt, autoAI: true }); } }, 10000);
    peer.on('connection', (conn) => { if (attempt === MP.attempt && MP.status === 'host') setupHostConn(conn); });
    peer.on('open', (id) => {
      if (attempt !== MP.attempt) { try { peer.destroy(); } catch (e) {} return; }
      settled = true; clearTimeout(timer);
      MP.id = id; MP.code = code; MP.status = 'host'; MP.connecting = false; MP.joinedAt = Date.now();
      initHostRoom();
      setNetMsgSafe('방이 열렸어요! 코드나 초대 링크를 친구에게 보내 보세요.', 'ok');
      if (typeof showToast === 'function') showToast('🌐 방이 열렸어요! 코드 ' + code, 'good');
      if (typeof Sound !== 'undefined') Sound.coin();
      refreshOnlineUI();
      if (typeof renderInviteLink === 'function') renderInviteLink();
    });
    peer.on('error', (err) => {
      if (attempt !== MP.attempt) return;
      const type = err && err.type;
      if (type === 'unavailable-id' && tries < 4) { settled = true; clearTimeout(timer); try { peer.destroy(); } catch (e) {} tryCode(genRoomCode(), tries + 1); return; }
      settled = true; clearTimeout(timer);
      let msg = '온라인 방 연결에 실패했어요. 네트워크가 P2P를 막고 있을 수 있어요.';
      if (type === 'browser-incompatible') msg = '이 브라우저에서는 P2P 연결을 지원하지 않아요.';
      else if (type === 'server-error' || type === 'socket-error' || type === 'network') msg = '무료 P2P 중계 서버에 연결하지 못했어요. 잠시 후 다시 시도하거나 AI 친구와 함께 놀아요.';
      failConnect(msg, { attempt, autoAI: true });
    });
  };
  tryCode(genRoomCode(), 0);
}

/* ---------- 방 입장 ---------- */
function joinRoom(rawCode, opts) {
  opts = opts || {};
  const code = normalizeCode(rawCode);
  if (MP.connecting) return;
  if (!code || code.length < 4) { setNetMsgSafe('4~6자리 방 코드를 입력해 주세요.', 'error'); return; }
  if (!peerLoaded()) { failConnect('PeerJS 연결 모듈을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.', { autoAI: true }); return; }
  if (MP.status !== 'offline') leaveRoom(true, true);
  MP.attempt++; const attempt = MP.attempt;
  MP.connecting = true; MP.status = 'connecting'; MP.code = code;
  setNetMsgSafe('방 ' + code + '에 접속하는 중…', 'busy'); refreshOnlineUI();
  let peer;
  try { peer = new Peer({ debug: 1 }); }
  catch (e) { failConnect('P2P 연결을 시작하지 못했어요. AI 친구와 놀아 드릴게요.', { attempt, autoAI: true }); return; }
  MP.peer = peer;
  let settled = false;
  const timer = setTimeout(() => { if (attempt === MP.attempt && !settled) { settled = true; failConnect('방 응답이 없어요. 네트워크가 P2P를 막고 있을 수 있어요. AI 친구와 먼저 놀면서 다시 시도해 주세요!', { attempt, autoAI: true }); } }, 10000);
  peer.on('open', (id) => {
    if (attempt !== MP.attempt) { try { peer.destroy(); } catch (e) {} return; }
    MP.id = id;
    let conn;
    try { conn = peer.connect(PEER_PREFIX + code, { reliable: true, metadata: { name: state.name } }); }
    catch (e) { settled = true; clearTimeout(timer); failConnect('방에 연결하지 못했어요.', { attempt, autoAI: true }); return; }
    MP.hostConn = conn;
    conn.on('open', () => {
      if (attempt !== MP.attempt) return;
      settled = true; clearTimeout(timer);
      MP.status = 'client'; MP.connecting = false; MP.joinedAt = Date.now(); MP.code = code;
      setNetMsgSafe('방 ' + code + '에 입장했어요!', 'ok');
      if (typeof showToast === 'function') showToast('🌐 방 ' + code + '에 입장했어요!', 'good');
      if (typeof Sound !== 'undefined') Sound.coin();
      conn.send({ t: 'hello', profile: Object.assign(myProfile(), { name: state.name }) });
      refreshOnlineUI();
    });
    conn.on('data', clientOnData);
    conn.on('close', () => {
      if (attempt !== MP.attempt || MP.closing) return;
      if (MP.status === 'client') {
        const hadJoined = MP.joinedAt > 0;
        if (hadJoined) onConnectionLost('방장과의 연결이 끊겼어요.');
        else failConnect('방에 입장하지 못했어요. 방 코드를 확인하거나 AI 친구와 먼저 놀아 보세요!', { attempt, autoAI: true });
      }
    });
    conn.on('error', () => {
      if (attempt !== MP.attempt || MP.closing) return;
      if (!settled) { settled = true; clearTimeout(timer); failConnect('방에 연결하지 못했어요. 네트워크가 P2P를 막고 있을 수 있어요.', { attempt, autoAI: true }); }
    });
    conn.on('iceStateChanged', (st) => {
      if ((st === 'failed' || st === 'closed') && attempt === MP.attempt && MP.status === 'client') {
        onConnectionLost('P2P 연결이 끊어졌어요. 네트워크 환경 때문에 연결이 안 될 수 있어요.');
      }
    });
  });
  peer.on('error', (err) => {
    if (attempt !== MP.attempt) return;
    const type = err && err.type;
    if (settled) return;
    settled = true; clearTimeout(timer);
    if (type === 'peer-unavailable') failConnect('방 코드 ' + code + '를 찾을 수 없어요. 코드를 다시 확인하거나 AI 친구와 먼저 놀아 보세요!', { attempt, autoAI: true });
    else if (type === 'browser-incompatible') failConnect('이 브라우저에서는 P2P 연결을 지원하지 않아요.', { attempt, autoAI: true });
    else failConnect('방에 연결하지 못했어요. 네트워크가 P2P를 막고 있을 수 있어요. AI 친구와 바로 놀아 보세요!', { attempt, autoAI: true });
  });
}

/* ---------- 방장 측 연결/메시지 ---------- */
function setupHostConn(conn) {
  if (onlineCount() >= 4) { try { conn.on('open', () => { try { conn.send({ t: 'full' }); setTimeout(() => { try { conn.close(); } catch (e) {} }, 250); } catch (e) {} }); } catch (e) {} return; }
  try { conn.on('open', () => { MP.conns.set(conn.peer, conn); }); } catch (e) { MP.conns.set(conn.peer, conn); }
  conn.on('data', (msg) => hostOnData(conn, msg));
  conn.on('close', () => hostOnDisconnect(conn.peer));
  conn.on('error', () => hostOnDisconnect(conn.peer));
}
function hostOnData(conn, msg) {
  if (!msg || typeof msg !== 'object') return;
  const pid = conn.peer;
  const existing = ROOM.players[pid];
  switch (msg.t) {
    case 'hello': {
      if (!existing && onlineCount() >= 4) { try { conn.send({ t: 'full' }); } catch (e) {} return; }
      const prof = msg.profile || {};
      const name = cleanName(prof.name, existing ? existing.name : '어부');
      if (existing) {
        if (name !== existing.name) { existing.name = name; broadcastEvent({ type: 'rename', pid, name }); }
        try { conn.send({ t: 'welcome', you: pid, snapshot: roomSnapshot(), host: state.name, quiet: true }); } catch (e) {}
        hostBroadcast('snapshot', { room: roomSnapshot() });
        refreshOnlineUI();
        break;
      }
      ROOM.players[pid] = normalizeRoomPlayer(pid, Object.assign({}, prof, { name, color: nextPlayerColor() }));
      try { conn.send({ t: 'welcome', you: pid, snapshot: roomSnapshot(), host: state.name }); } catch (e) {}
      broadcastEvent({ type: 'join', pid, name });
      hostBroadcast('snapshot', { room: roomSnapshot() });
      refreshOnlineUI();
      break;
    }
    case 'state': {
      if (!ROOM.players[pid]) break;
      const p = normalizeRoomPlayer(pid, Object.assign({}, ROOM.players[pid], msg.state || {}, { name: ROOM.players[pid].name, color: ROOM.players[pid].color }));
      ROOM.players[pid] = p;
      break;
    }
    case 'react': {
      if (!ROOM.players[pid]) break;
      const emoji = ['👏', '🔥', '😱', '🤣', '👑'].includes(msg.emoji) ? msg.emoji : '';
      if (!emoji) break;
      const until = Date.now() + 2600;
      ROOM.players[pid].emoji = emoji; ROOM.players[pid].emojiUntil = until;
      broadcastEvent({ type: 'react', pid, name: ROOM.players[pid].name, emoji });
      break;
    }
    case 'catch': hostHandleCatch(pid, msg.info); break;
    case 'spawnClaim': hostHandleSpawnClaim(pid, msg.spawnId); break;
    case 'spawnRelease': hostHandleSpawnRelease(pid, msg.spawnId); break;
    case 'bossJoin': {
      ensureBossParticipant(pid, ROOM.players[pid] ? ROOM.players[pid].name : '어부');
      hostBroadcast('snapshot', { room: roomSnapshot() });
      break;
    }
    case 'bossHit': if (ROOM.boss) { ensureBossParticipant(pid, ROOM.players[pid] ? ROOM.players[pid].name : '어부'); applyBossDamage(pid, Number(msg.dmg) || 0); } break;
    case 'adminRelay': hostHandleAdminRelay(msg.payload, pid); break;
    case 'leave': hostOnDisconnect(pid); break;
    default: break;
  }
}
function hostOnDisconnect(pid) {
  const p = ROOM.players[pid];
  if (!p) return;
  delete ROOM.players[pid];
  MP.conns.delete(pid);
  if (ROOM.boss && ROOM.boss.participants && ROOM.boss.participants[pid]) delete ROOM.boss.participants[pid];
  broadcastEvent({ type: 'leave', pid, name: p.name });
  hostBroadcast('snapshot', { room: roomSnapshot() });
  refreshOnlineUI();
}
function hostHandleAdminRelay(payload, fromPid) {
  if (!payload || typeof payload !== 'object') return;
  const fromName = (ROOM.players[fromPid] && ROOM.players[fromPid].name) || state.name;
  switch (payload.kind) {
    case 'abuse': hostSetRoomAbuse(payload.abuse); break;
    case 'ticker': hostSetRoomTicker(payload.ticker); break;
    case 'rarity': hostSetRoomRarity(payload.rarity); break;
    case 'notice': {
      const text = String(payload.text || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 120) || '🚨 전설의 심해 낚시 소식!';
      const normal = !!payload.normal;
      broadcastEvent({ type: 'notice', text, normal, duration: normal ? 2000 : clamp(Number(payload.duration) || 8000, 3000, 20000), from: fromName });
      break;
    }
    case 'coinGift': broadcastEvent({ type: 'coinGift', amount: clamp(Math.round(Number(payload.amount) || 0), 1, 10000000), from: fromName }); break;
    case 'spawn': if (payload.spawn && !ROOM.boss) hostSetSpawn(payload.spawn); break;
    case 'spawnClear': hostClearSpawn('adminClear'); break;
    case 'bossRequest': {
      if (ROOM.boss) break;
      const forced = !!payload.forced;
      if (!forced) {
        if (ROOM.bossCharge < 100) { try { MP.conns.get(fromPid) && MP.conns.get(fromPid).send({ t: 'event', event: { type: 'info', text: '레이드 게이지가 아직 100%가 아니에요!' } }); } catch (e) {} break; }
        if (onlineCount() + (AI_STATE && AI_STATE.enabled ? AI_STATE.players.length : 0) < 2) break;
      }
      const type = BOSS_TYPES.includes(payload.bossType) ? payload.bossType : pick(BOSS_TYPES);
      const hpMul = clamp(Number(payload.hpMul) || 1, 1, 20);
      startBossHost(type, { forced, hpMul, namePrefix: hpMul >= 3 ? '👑×3 ' : '' });
      break;
    }
    case 'allClear': {
      const def = normalizeAbuse({});
      hostSetRoomAbuse(def);
      hostClearSpawn('allClear');
      broadcastEvent({ type: 'allClear', abuse: def });
      break;
    }
    default: break;
  }
}
function hostSetRoomAbuse(abuse) {
  ROOM.abuse = normalizeAbuse(abuse);
  if (MP.status === 'host') broadcastEvent({ type: 'abuse', abuse: ROOM.abuse });
  else if (MP.status === 'offline') handleEvent({ type: 'abuse', abuse: ROOM.abuse });
}
function hostSetRoomTicker(ticker) {
  ROOM.ticker = { enabled: !!ticker.enabled && !!String(ticker.text || '').trim(), text: String(ticker.text || '').slice(0, 140) };
  if (MP.status === 'host') broadcastEvent({ type: 'ticker', ticker: ROOM.ticker });
  else if (MP.status === 'offline') handleEvent({ type: 'ticker', ticker: ROOM.ticker });
}
function hostSetRoomRarity(cfg) {
  if (!cfg) return;
  const weights = {}, prices = {};
  RARITY_ORDER.forEach((r) => {
    weights[r] = r === 'boss' ? 0 : clamp(Number(cfg.weights && cfg.weights[r]) || 0, 0, 100);
    prices[r] = clamp(Number(cfg.prices && cfg.prices[r]) || 0, 0, 9999);
  });
  ROOM.rarity = { weights, prices };
  if (cfg.hack && typeof normalizeHackRarity === 'function') ROOM.rarity.hack = normalizeHackRarity(cfg.hack);
  if (MP.status === 'host') broadcastEvent({ type: 'rarityConfig', rarity: ROOM.rarity });
  else if (MP.status === 'offline') handleEvent({ type: 'rarityConfig', rarity: ROOM.rarity });
}

/* ---------- 클라이언트 측 수신 ---------- */
function clientOnData(msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.t === 'full') { failConnect('방이 가득 찼어요! (최대 4명)', { autoAI: true }); return; }
  if (msg.t === 'welcome') {
    MP.joinedAt = Date.now();
    if (msg.snapshot) applyRoomSnapshot(msg.snapshot, true);
    if (msg.host) ROOM.hostName = msg.host;
    setNetMsgSafe('방에 입장했어요! 친구들과 같은 바다에서 낚시해요.', 'ok');
    refreshOnlineUI();
    return;
  }
  if (msg.t === 'snapshot') { applyRoomSnapshot(msg.room, false); return; }
  if (msg.t === 'event') { handleEvent(msg.event); return; }
}
function applyRoomSnapshot(room, isWelcome) {
  if (!room || typeof room !== 'object') return;
  MP.lastSnapAt = Date.now();
  if (room.players && typeof room.players === 'object') {
    const out = {};
    for (const [pid, p] of Object.entries(room.players)) out[pid] = normalizeRoomPlayer(pid, p);
    ROOM.players = out;
  }
  ROOM.bossCharge = clamp(Number(room.bossCharge) || 0, 0, 100);
  /* ticker / abuse (로컬에서 막 바꾼 직후 스냅샷 되돌림 방지) */
  const grace = Date.now() - MP.lastLocalAdminAt < 700;
  if (room.ticker && !grace) {
    const cur = ADMIN.noticeEnabled && String(ADMIN.noticeText || '').trim();
    const nw = !!room.ticker.enabled && !!String(room.ticker.text || '').trim();
    if (!!cur !== nw || (nw && ADMIN.noticeText !== room.ticker.text)) {
      if (typeof applyTickerFromRemote === 'function') applyTickerFromRemote(room.ticker, true);
    }
  }
  if (room.abuse && !grace) {
    const cur = getAbuseSnapshot(), nw = normalizeAbuse(room.abuse);
    if (JSON.stringify(cur) !== JSON.stringify(nw)) { if (typeof applyAbuseFromRemote === 'function') applyAbuseFromRemote(nw, true); }
  }
  if (room.rarity && !grace) {
    const curR = JSON.stringify({ weights: ADMIN.rarityWeights, prices: ADMIN.rarityPriceMuls, hack: typeof hackRaritySnapshot === 'function' ? hackRaritySnapshot() : null });
    const nwR = JSON.stringify({ weights: room.rarity.weights, prices: room.rarity.prices, hack: typeof normalizeHackRarity === 'function' ? normalizeHackRarity(room.rarity.hack) : null });
    if (curR !== nwR && typeof applyRarityConfigToAdmin === 'function') {
      applyRarityConfigToAdmin(room.rarity, true);
      if (typeof updateAllUI === 'function') updateAllUI();
      if (typeof renderAdminPanel === 'function' && $('adminModal') && $('adminModal').classList.contains('show')) renderAdminPanel();
    }
  }
  /* boss: 시작/업데이트 동기화 (종료는 bossEnd 이벤트로 처리) */
  if (room.boss) {
    if (!ROOM.boss || ROOM.boss.id !== room.boss.id) {
      handleEvent({ type: 'bossStart', boss: clone(room.boss), sync: true });
    } else {
      ROOM.boss.hp = room.boss.hp; ROOM.boss.maxHp = room.boss.maxHp; ROOM.boss.endsAt = room.boss.endsAt;
      ROOM.boss.participants = room.boss.participants || {}; ROOM.boss.startedAt = room.boss.startedAt;
    }
  }
  /* spawn: 방장 스냅샷 기준으로 놓친 이벤트 보정 — 여러 마리 전부 동기화 */
  if (MP.status === 'client') {
    const roomSpawns = Array.isArray(room.spawns) ? room.spawns : (room.spawn ? [room.spawn] : []);
    const roomIds = new Set(roomSpawns.map((s) => s.id));
    SPAWNS.slice().forEach((sp) => { if (!roomIds.has(sp.id)) handleEvent({ type: 'spawnClear', spawnId: sp.id, sync: true, reason: 'sync' }); });
    roomSpawns.forEach((r) => {
      const mine = spawnById(r.id);
      if (!mine) handleEvent({ type: 'spawn', spawn: clone(r), sync: true });
      else { mine.endsAt = r.endsAt; mine.claimedBy = r.claimedBy || null; mine.claimedByName = r.claimedByName || null; }
    });
    if (typeof updateSpawnUI === 'function') updateSpawnUI();
  } else if (room.spawns && Array.isArray(room.spawns)) {
    /* 오프라인/호스트: 스냅샷은 참고만 — 로컬 권위(ROOM.spawns) 유지 */
  }
  if (typeof updateMultiUI === 'function') updateMultiUI();
}
function onConnectionLost(message) {
  if (MP.closing) return;
  const fromHost = MP.status === 'host';
  MP.attempt++;
  MP.closing = true; destroyPeerQuietly(); MP.closing = false;
  MP.status = 'offline'; MP.connecting = false; MP.code = null; MP.joinedAt = 0;
  clearRoomState();
  if (typeof resetLocalBossAfterDisconnect === 'function') resetLocalBossAfterDisconnect();
  if (typeof clearSpawnLocalSilent === 'function') clearSpawnLocalSilent();
  setNetMsgSafe(message, 'error');
  if (typeof showToast === 'function') showToast('🔌 ' + message + ' AI 친구와 이어서 놀게요!', 'bad');
  if (typeof setAIFriends === 'function') setAIFriends(true, true);
  if (typeof scheduleNextAutoSpawn === 'function') scheduleNextAutoSpawn(7000);
  refreshOnlineUI();
}
function leaveRoom(manual, quiet) {
  if (MP.status === 'offline' && !MP.connecting && !MP.peer) {
    if (!quiet) { clearRoomState(); refreshOnlineUI(); }
    return;
  }
  MP.attempt++;
  MP.closing = true;
  if (MP.status === 'client' && MP.hostConn) { try { if (MP.hostConn.open) MP.hostConn.send({ t: 'leave' }); } catch (e) {} }
  if (MP.status === 'host') { try { hostBroadcast('event', { event: { type: 'notice', text: '방장이 방을 닫았어요. AI 친구와 놀아 보세요!', duration: 4000, from: 'system' } }); } catch (e) {} }
  destroyPeerQuietly(); MP.closing = false;
  MP.status = 'offline'; MP.code = null; MP.connecting = false; MP.joinedAt = 0;
  clearRoomState();
  if (typeof resetLocalBossAfterDisconnect === 'function') resetLocalBossAfterDisconnect();
  if (typeof clearSpawnLocalSilent === 'function') clearSpawnLocalSilent();
  if (!quiet) {
    setNetMsgSafe('방에서 나왔어요. 언제든 다시 만들어 친구를 초대해요!', 'ok');
    if (typeof showToast === 'function') showToast('👋 방에서 나왔어요.', 'info');
  }
  if (typeof scheduleNextAutoSpawn === 'function') scheduleNextAutoSpawn(8000);
  refreshOnlineUI();
}

/* ---------- 리액션 / 스폰 / 스냅샷 틱 ---------- */
function sendReaction(emoji) {
  emoji = ['👏', '🔥', '😱', '🤣', '👑'].includes(emoji) ? emoji : '';
  if (!emoji) return;
  const now = Date.now();
  if (now - GAME.reactCd < 650) return;
  GAME.reactCd = now; GAME.myEmoji = emoji; GAME.myEmojiUntil = now + 2600;
  if (typeof Sound !== 'undefined') Sound.emojiPop();
  if (MP.status === 'host') hostAddReactionLocal(MP.id, emoji);
  else if (MP.status === 'client') sendToHost({ t: 'react', emoji });
  else {
    handleEvent({ type: 'react', pid: MP.id, name: state.name, emoji });
    if (AI_STATE.enabled) aiMaybeReactBack(emoji);
  }
  updateBuffStripIfNeeded();
}
function hostAddReactionLocal(pid, emoji) {
  if (!ROOM.players[pid]) ROOM.players[pid] = normalizeRoomPlayer(pid, { name: pid === MP.id ? state.name : '어부', color: pid === MP.id ? '#5de4ff' : nextPlayerColor() });
  const until = Date.now() + 2600;
  ROOM.players[pid].emoji = emoji; ROOM.players[pid].emojiUntil = until;
  broadcastEvent({ type: 'react', pid, name: ROOM.players[pid].name, emoji });
}
function hostHandleSpawnClaim(pid, spawnId) {
  const list = ROOM.spawns || (ROOM.spawns = []);
  /* spawnId가 없으면(구버전 호출) 첫 번째 출현어 대상 */
  const sp = spawnId ? roomSpawnById(spawnId) : list.find((s) => !s.claimedBy && s.endsAt > Date.now());
  if (!sp) return;
  if (sp.endsAt <= Date.now()) return;
  if (sp.claimedBy && sp.claimedBy !== pid) return;
  const name = (ROOM.players[pid] && ROOM.players[pid].name) || (pid === MP.id ? state.name : '어부');
  sp.claimedBy = pid; sp.claimedByName = name;
  broadcastEvent({ type: 'spawnClaim', spawnId: sp.id, pid, name });
}
function hostHandleSpawnRelease(pid, spawnId) {
  const list = ROOM.spawns || [];
  const sp = spawnId ? roomSpawnById(spawnId) : list.find((s) => s.claimedBy === pid);
  if (!sp || sp.claimedBy !== pid) return;
  sp.claimedBy = null; sp.claimedByName = null;
  broadcastEvent({ type: 'spawnRelease', spawnId: sp.id, pid });
}
/* spawnId가 있으면 그 한 마리만, 없으면 바다에 떠 있는 모든 출현어를 정리 */