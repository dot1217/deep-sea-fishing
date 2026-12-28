'use strict';
function drawCreature(ctx, shape, size, sp, opts) {
  opts = opts || {};
  const S = size;
  const c1 = sp.c1 || '#4ab6d9', c2 = sp.c2 || '#d8f3ff';
  const rainbow = !!sp.rainbow, golden = !!sp.golden || sp.id === 'goldenwhale';
  const x = opts.x != null ? opts.x : 0, y = opts.y != null ? opts.y : 0;
  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);
  ctx.scale(opts.flip ? -S : S, S);
  if (opts.wig) ctx.transform(1, 0, opts.wig, 1, 0, 0); /* 꼬리 흔들림(물고기 유영) */
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  const glow = opts.glow ? (opts.glowColor || (rainbow ? '#ffb3ff' : c1)) : null;
  const glowPx = opts.glowPx != null ? opts.glowPx : 12;
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = glowPx; }
  const OUT = 'rgba(1,10,19,.55)', LW = 0.016;
  const grad = (x0, y0, x1, y1) => mkGrad(ctx, x0, y0, x1, y1, c1, c2, rainbow);
  const fillStroke = (fill, stroke) => { ctx.fillStyle = fill; ctx.fill(); ctx.shadowBlur = 0; if (stroke !== false) { ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.lineJoin = 'round'; ctx.stroke(); } };

  /* ---------- 기본 물고기 ---------- */
  if (shape === 'fish') {
    ctx.fillStyle = shade(c1, 0.75); ctx.beginPath();
    ctx.moveTo(-0.34, 0); ctx.bezierCurveTo(-0.44, -0.1, -0.55, -0.26, -0.63, -0.27); ctx.bezierCurveTo(-0.57, -0.12, -0.57, 0.12, -0.63, 0.27); ctx.bezierCurveTo(-0.53, 0.24, -0.43, 0.1, -0.34, 0); ctx.fill();
    ctx.fillStyle = c2; ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.moveTo(-0.1, -0.265); ctx.bezierCurveTo(-0.02, -0.45, 0.11, -0.44, 0.17, -0.265); ctx.fill(); ctx.globalAlpha /= 0.85;
    ctx.fillStyle = mkGrad(ctx, -0.3, 0.1, 0.25, -0.3, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(-0.36, 0); ctx.bezierCurveTo(-0.3, -0.27, 0.04, -0.36, 0.36, -0.11); ctx.bezierCurveTo(0.44, -0.05, 0.46, 0.03, 0.39, 0.085); ctx.bezierCurveTo(0.18, 0.28, -0.2, 0.26, -0.36, 0); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(0.04, 0.12, 0.22, 0.07, 0.1, 0, 7); ctx.fill();
    if (sp.stripes && !rainbow) {
      ctx.strokeStyle = 'rgba(5,24,40,.38)'; ctx.lineWidth = 0.035; ctx.lineCap = 'round';
      [-0.17, -0.02, 0.13].forEach((sx) => { ctx.beginPath(); ctx.moveTo(sx, -0.23); ctx.quadraticCurveTo(sx + 0.07, 0, sx, 0.24); ctx.stroke(); });
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.lineWidth = 0.02;
      [-0.12, 0.02, 0.16].forEach((sx) => { ctx.beginPath(); ctx.arc(sx, 0.02, 0.055, -0.7, 0.7); ctx.stroke(); });
    }
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.moveTo(0.1, 0.05); ctx.bezierCurveTo(0.02, 0.18, -0.05, 0.22, -0.14, 0.2); ctx.bezierCurveTo(-0.04, 0.13, 0.04, 0.05, 0.1, 0.05); ctx.fill();
    drawEye(ctx, 0.29, -0.075, 0.052);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.02; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0.215, -0.01, 0.095, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.385, 0.09); ctx.quadraticCurveTo(0.35, 0.12, 0.315, 0.1); ctx.stroke();
    if (golden) { ctx.fillStyle = 'rgba(255,255,255,.8)'; [[-0.1, -0.12], [0.08, -0.17], [0.2, -0.02]].forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 0.022, 0, 7); ctx.fill(); }); }
  }

  /* ---------- 상어 ---------- */
  else if (shape === 'shark') {
    ctx.fillStyle = shade(c1, 0.72); ctx.beginPath();
    ctx.moveTo(-0.39, 0); ctx.bezierCurveTo(-0.49, -0.08, -0.58, -0.22, -0.63, -0.36); ctx.bezierCurveTo(-0.55, -0.26, -0.49, -0.21, -0.44, -0.18); ctx.bezierCurveTo(-0.48, -0.05, -0.48, 0.08, -0.44, 0.2); ctx.bezierCurveTo(-0.51, 0.22, -0.57, 0.28, -0.63, 0.38); ctx.bezierCurveTo(-0.53, 0.23, -0.45, 0.09, -0.39, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.07, -0.22); ctx.bezierCurveTo(-0.01, -0.45, 0.07, -0.52, 0.13, -0.5); ctx.bezierCurveTo(0.13, -0.4, 0.17, -0.31, 0.21, -0.23); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.3, 0.15, 0.25, -0.28, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(-0.43, 0); ctx.bezierCurveTo(-0.3, -0.26, 0.05, -0.35, 0.36, -0.13); ctx.bezierCurveTo(0.46, -0.07, 0.52, -0.02, 0.54, 0.02); ctx.bezierCurveTo(0.5, 0.07, 0.42, 0.12, 0.33, 0.17); ctx.bezierCurveTo(0.05, 0.3, -0.26, 0.25, -0.43, 0); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(235,248,255,.28)'; ctx.beginPath(); ctx.moveTo(-0.34, 0.09); ctx.bezierCurveTo(-0.08, 0.27, 0.18, 0.24, 0.42, 0.1); ctx.bezierCurveTo(0.15, 0.19, -0.12, 0.2, -0.34, 0.09); ctx.fill();
    ctx.strokeStyle = 'rgba(5,20,34,.42)'; ctx.lineWidth = 0.018; ctx.lineCap = 'round';
    [0.22, 0.265, 0.31].forEach((gx, i) => { ctx.beginPath(); ctx.moveTo(gx, -0.09 + i * 0.015); ctx.quadraticCurveTo(gx - 0.04, -0.01, gx + 0.005, 0.08 - i * 0.015); ctx.stroke(); });
    ctx.fillStyle = shade(c1, 0.86); ctx.beginPath(); ctx.moveTo(0.08, 0.12); ctx.bezierCurveTo(0.06, 0.26, -0.02, 0.33, -0.1, 0.33); ctx.bezierCurveTo(-0.04, 0.25, -0.01, 0.17, 0.02, 0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.24, -0.19); ctx.lineTo(-0.28, -0.28); ctx.lineTo(-0.2, -0.24); ctx.closePath(); ctx.fill();
    drawEye(ctx, 0.395, -0.045, 0.04);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.53, 0.035); ctx.quadraticCurveTo(0.47, 0.085, 0.405, 0.075); ctx.stroke();
    ctx.fillStyle = '#f4fbff'; for (let i = 0; i < 4; i++) { const tx = 0.43 + i * 0.026; ctx.beginPath(); ctx.moveTo(tx, 0.078); ctx.lineTo(tx + 0.014, 0.098); ctx.lineTo(tx + 0.028, 0.078); ctx.fill(); }
  }

  /* ---------- 오징어 ---------- */
  else if (shape === 'squid') {
    ctx.save(); ctx.rotate(-0.12);
    ctx.lineCap = 'round';
    const arms = [-0.25, -0.15, -0.05, 0.05, 0.15, 0.25];
    arms.forEach((a, i) => {
      ctx.strokeStyle = i % 2 ? c2 : shade(c1, 1.05); ctx.lineWidth = 0.045; ctx.beginPath();
      ctx.moveTo(a * 0.6, 0.16); ctx.bezierCurveTo(a * 1.1, 0.3, a * 0.7 + Math.sin(i) * 0.08, 0.45, a * 1.25, 0.6); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.34)'; [[a * 0.8, 0.3], [a * 0.95, 0.42], [a * 1.12, 0.53]].forEach((p, j) => { ctx.beginPath(); ctx.arc(p[0] + Math.sin(i + j) * 0.02, p[1], 0.016, 0, 7); ctx.fill(); });
    });
    ctx.fillStyle = shade(c1, 0.85);
    ctx.beginPath(); ctx.moveTo(0, -0.56); ctx.lineTo(-0.17, -0.36); ctx.lineTo(0, -0.28); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -0.56); ctx.lineTo(0.17, -0.36); ctx.lineTo(0, -0.28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.2, -0.1, 0.2, 0.25, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(-0.16, -0.32); ctx.bezierCurveTo(-0.23, -0.08, -0.16, 0.1, 0, 0.19); ctx.bezierCurveTo(0.16, 0.1, 0.23, -0.08, 0.16, -0.32); ctx.bezierCurveTo(0.09, -0.5, -0.09, -0.5, -0.16, -0.32); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(-0.05, -0.2, 0.04, 0.15, 0.15, 0, 7); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-0.19, 0.05); ctx.quadraticCurveTo(0, 0.16, 0.19, 0.05); ctx.lineTo(0.16, 0.13); ctx.quadraticCurveTo(0, 0.23, -0.16, 0.13); ctx.fill();
    drawEye(ctx, -0.095, 0.06, 0.068); drawEye(ctx, 0.095, 0.06, 0.068);
    ctx.restore();
  }

  /* ---------- 아귀 ---------- */
  else if (shape === 'angler') {
    ctx.fillStyle = shade(c1, 0.7); ctx.beginPath(); ctx.moveTo(-0.3, 0.02); ctx.bezierCurveTo(-0.38, -0.02, -0.44, -0.12, -0.48, -0.16); ctx.bezierCurveTo(-0.46, -0.04, -0.46, 0.08, -0.48, 0.18); ctx.bezierCurveTo(-0.4, 0.12, -0.34, 0.06, -0.3, 0.02); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-0.18, -0.28); ctx.lineTo(-0.12, -0.43); ctx.lineTo(-0.02, -0.34); ctx.lineTo(0.08, -0.44); ctx.lineTo(0.12, -0.31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.28, 0.28, 0.22, -0.32, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(-0.31, 0.02); ctx.bezierCurveTo(-0.33, -0.24, -0.1, -0.38, 0.14, -0.35); ctx.bezierCurveTo(0.34, -0.33, 0.43, -0.18, 0.43, -0.03); ctx.bezierCurveTo(0.44, 0.15, 0.3, 0.32, 0.06, 0.35); ctx.bezierCurveTo(-0.18, 0.36, -0.32, 0.22, -0.31, 0.02); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(-0.08, -0.16, 0.16, 0.09, -0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#100710'; ctx.beginPath(); ctx.moveTo(0.24, -0.11); ctx.lineTo(0.47, -0.05); ctx.quadraticCurveTo(0.52, 0.03, 0.46, 0.12); ctx.lineTo(0.28, 0.14); ctx.quadraticCurveTo(0.33, 0.01, 0.24, -0.11); ctx.fill();
    ctx.fillStyle = '#f8f2dd'; for (let i = 0; i < 5; i++) { const tx = 0.29 + i * 0.034; ctx.beginPath(); ctx.moveTo(tx, -0.075 + i * 0.012); ctx.lineTo(tx + 0.018, 0.01 + i * 0.005); ctx.lineTo(tx + 0.036, -0.07 + i * 0.012); ctx.fill(); ctx.beginPath(); ctx.moveTo(tx + 0.01, 0.115 - i * 0.008); ctx.lineTo(tx + 0.028, 0.035 + i * 0.008); ctx.lineTo(tx + 0.046, 0.105 - i * 0.008); ctx.fill(); }
    ctx.fillStyle = shade(c1, 0.9); ctx.beginPath(); ctx.moveTo(-0.06, 0.3); ctx.lineTo(0.02, 0.44); ctx.lineTo(0.14, 0.31); ctx.closePath(); ctx.fill();
    drawEye(ctx, 0.12, -0.21, 0.045, '#ffe38a');
    ctx.strokeStyle = c1; ctx.lineWidth = 0.035; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0.06, -0.34); ctx.bezierCurveTo(0.06, -0.58, 0.34, -0.62, 0.42, -0.4); ctx.stroke();
    ctx.save(); ctx.shadowColor = c2; ctx.shadowBlur = 0.18 / Math.max(0.001, 1) * 60; ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(0.44, -0.35, 0.06, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(0.425, -0.37, 0.018, 0, 7); ctx.fill();
    [[-0.16, 0.1], [-0.05, 0.2], [0.08, 0.11], [-0.12, -0.07]].forEach((p) => { ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(p[0], p[1], 0.022, 0, 7); ctx.fill(); });
  }

  /* ---------- 산갈치 (리본형) ---------- */
  else if (shape === 'oarfish') {
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; const px = -0.58 + t * 1.1; const py = 0.02 + Math.sin(t * Math.PI * 2.2 + 0.4) * 0.09 * (0.35 + t * 0.65); pts.push([px, py]); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = c1; ctx.lineWidth = 0.095; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.strokeStyle = shade(c1, 1.18); ctx.lineWidth = 0.044; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - 0.022) : ctx.moveTo(p[0], p[1] - 0.022)); ctx.stroke();
    ctx.strokeStyle = c2; ctx.lineWidth = 0.018; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1] - 0.056) : ctx.moveTo(p[0], p[1] - 0.056)); ctx.stroke();
    for (let i = 2; i < 15; i++) { const p = pts[i]; ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(p[0] - 0.026, p[1] - 0.043); ctx.lineTo(p[0] + 0.01, p[1] - 0.13 + Math.sin(i) * 0.02); ctx.lineTo(p[0] + 0.03, p[1] - 0.04); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = mkGrad(ctx, 0.3, 0.2, 0.58, -0.15, c1, c2, rainbow); ctx.beginPath(); ctx.ellipse(0.47, 0.01, 0.12, 0.08, 0.04, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    drawEye(ctx, 0.52, -0.02, 0.04);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.moveTo(0.58, 0.035); ctx.quadraticCurveTo(0.53, 0.065, 0.48, 0.05); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(0.36, -0.02, 0.03, 0, 7); ctx.fill();
  }

  /* ---------- 해파리 ---------- */
  else if (shape === 'jelly') {
    ctx.lineCap = 'round';
    const arms = [-0.2, -0.11, -0.02, 0.07, 0.16, 0.23];
    arms.forEach((a, i) => {
      ctx.strokeStyle = i % 2 ? c1 : c2; ctx.globalAlpha *= 0.78; ctx.lineWidth = i % 2 ? 0.028 : 0.02; ctx.beginPath();
      ctx.moveTo(a, 0.03); ctx.bezierCurveTo(a + 0.07, 0.2, a - 0.08, 0.34, a + 0.04 * Math.sin(i), 0.56); ctx.stroke(); ctx.globalAlpha /= 0.78;
    });
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(0, 0.03, 0.22, 0.05, 0, 0, 7); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.3, -0.3, 0.3, 0.08, c1, c2, rainbow); ctx.globalAlpha *= 0.9;
    ctx.beginPath(); ctx.moveTo(-0.31, 0.02); ctx.bezierCurveTo(-0.34, -0.3, -0.17, -0.45, 0, -0.45); ctx.bezierCurveTo(0.17, -0.45, 0.34, -0.3, 0.31, 0.02); ctx.bezierCurveTo(0.24, 0.09, 0.17, -0.01, 0.1, 0.05); ctx.bezierCurveTo(0.04, 0.11, -0.02, -0.01, -0.08, 0.05); ctx.bezierCurveTo(-0.14, 0.11, -0.22, -0.01, -0.31, 0.02); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= 0.9;
    ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.014; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.36)'; ctx.beginPath(); ctx.ellipse(-0.08, -0.28, 0.11, 0.06, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; [[-0.14, -0.08], [0.04, -0.16], [0.17, -0.05]].forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 0.022, 0, 7); ctx.fill(); });
  }

  /* ---------- 고래 ---------- */
  else if (shape === 'whale') {
    ctx.fillStyle = shade(c1, 0.78); ctx.beginPath(); ctx.moveTo(-0.4, 0.02); ctx.bezierCurveTo(-0.5, -0.07, -0.58, -0.22, -0.63, -0.31); ctx.bezierCurveTo(-0.54, -0.23, -0.49, -0.19, -0.43, -0.15); ctx.bezierCurveTo(-0.46, 0.02, -0.49, 0.16, -0.61, 0.29); ctx.bezierCurveTo(-0.5, 0.25, -0.44, 0.14, -0.4, 0.02); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.3, 0.18, 0.24, -0.3, c1, c2, rainbow); ctx.beginPath(); ctx.moveTo(-0.43, 0.02); ctx.bezierCurveTo(-0.47, -0.16, -0.25, -0.31, 0.06, -0.31); ctx.bezierCurveTo(0.31, -0.31, 0.49, -0.19, 0.55, -0.03); ctx.bezierCurveTo(0.57, 0.08, 0.49, 0.16, 0.35, 0.2); ctx.bezierCurveTo(0.12, 0.28, -0.2, 0.25, -0.43, 0.02); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(230,248,255,.2)'; ctx.beginPath(); ctx.moveTo(-0.3, 0.05); ctx.bezierCurveTo(0.0, 0.23, 0.23, 0.2, 0.48, 0.08); ctx.bezierCurveTo(0.2, 0.16, -0.06, 0.17, -0.3, 0.05); ctx.fill();
    ctx.strokeStyle = 'rgba(4,22,38,.35)'; ctx.lineWidth = 0.018; ctx.lineCap = 'round';
    [-0.18, -0.05, 0.08].forEach((sx) => { ctx.beginPath(); ctx.moveTo(sx, 0.11); ctx.quadraticCurveTo(sx + 0.05, 0.18, sx + 0.12, 0.19); ctx.stroke(); });
    ctx.fillStyle = shade(c1, 0.92); ctx.beginPath(); ctx.moveTo(0.12, 0.14); ctx.bezierCurveTo(0.07, 0.29, -0.02, 0.37, -0.12, 0.37); ctx.bezierCurveTo(-0.05, 0.29, 0.0, 0.19, 0.04, 0.12); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = shade(c1, 0.9); ctx.beginPath(); ctx.moveTo(-0.13, -0.29); ctx.lineTo(-0.07, -0.36); ctx.lineTo(0.0, -0.3); ctx.closePath(); ctx.fill();
    drawEye(ctx, 0.42, 0.0, 0.035);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.54, 0.05); ctx.quadraticCurveTo(0.47, 0.11, 0.39, 0.09); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(0.51, 0.09, 0.025, 0, 7); ctx.fill();
    if (sp.id === 'starlightwhale' || rainbow) {
      [[-0.25, -0.12], [-0.08, -0.2], [0.12, -0.2], [0.24, -0.1], [-0.18, 0.03], [0.05, -0.04]].forEach((p, i) => {
        ctx.fillStyle = rainbow ? ['#fff', '#ffe5a8', '#b8ffe8'][i % 3] : '#fff5c2'; ctx.save(); ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.arc(p[0], p[1], 0.022 + (i % 2) * 0.01, 0, 7); ctx.fill(); ctx.restore();
      });
    }
    if (golden) {
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 0.015;
      for (let i = 0; i < 4; i++) { const gx = -0.28 + i * 0.17; ctx.beginPath(); ctx.arc(gx, -0.13, 0.08, 3.5, 5.9); ctx.stroke(); }
    }
  }

  /* ---------- 문어 / 크라켄 ---------- */
  else if (shape === 'octopus' || shape === 'kraken') {
    const isK = shape === 'kraken';
    ctx.lineCap = 'round';
    const armSeeds = [[-0.3, 0.1, -0.42, 0.54], [-0.2, 0.09, -0.28, 0.58], [-0.1, 0.08, -0.12, 0.55], [0, 0.08, 0.05, 0.6], [0.1, 0.08, 0.19, 0.56], [0.2, 0.09, 0.32, 0.54], [0.29, 0.1, 0.46, 0.45], [-0.03, 0.05, -0.38, 0.38]];
    armSeeds.forEach((a, i) => {
      ctx.strokeStyle = i % 2 ? shade(c1, 1.08) : shade(c1, 0.9); ctx.lineWidth = isK ? 0.075 : 0.062; ctx.beginPath();
      ctx.moveTo(a[0] * 0.55, a[1]); ctx.bezierCurveTo(a[0] * 0.9, 0.28, a[2] + (i % 2 ? 0.1 : -0.1), 0.3, a[2], a[3]); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; const midx = (a[0] * 0.6 + a[2]) / 2, midy = 0.3;
      for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(midx + (j - 1) * 0.045, midy + j * 0.075, 0.017, 0, 7); ctx.fill(); }
    });
    ctx.fillStyle = mkGrad(ctx, -0.2, 0.05, 0.2, -0.42, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(-0.23, -0.08); ctx.bezierCurveTo(-0.26, -0.38, -0.11, -0.5, 0, -0.5); ctx.bezierCurveTo(0.11, -0.5, 0.26, -0.38, 0.23, -0.08); ctx.bezierCurveTo(0.2, 0.07, 0.1, 0.11, 0, 0.11); ctx.bezierCurveTo(-0.1, 0.11, -0.2, 0.07, -0.23, -0.08); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.ellipse(-0.06, -0.33, 0.08, 0.07, -0.4, 0, 7); ctx.fill();
    if (isK) {
      ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(-0.19, -0.45); ctx.lineTo(-0.24, -0.66); ctx.lineTo(-0.1, -0.52); ctx.lineTo(-0.03, -0.7); ctx.lineTo(0.05, -0.53); ctx.lineTo(0.17, -0.67); ctx.lineTo(0.16, -0.47); ctx.closePath(); ctx.fill();
      ctx.shadowColor = '#ffc85c'; ctx.shadowBlur = 0.1 * S; ctx.strokeStyle = 'rgba(255,220,150,.8)'; ctx.lineWidth = 0.015; ctx.stroke(); ctx.shadowBlur = 0;
    }
    drawEye(ctx, -0.095, -0.17, 0.065, isK ? '#ffd166' : null); drawEye(ctx, 0.095, -0.17, 0.065, isK ? '#ffd166' : null);
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.arc(0, -0.04, 0.06, 0.2, Math.PI - 0.2); ctx.stroke();
  }

  /* ---------- 리바이어던 (바다뱀) ---------- */
  else if (shape === 'leviathan') {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const spine = [[-0.58, 0.24], [-0.48, -0.08], [-0.32, -0.3], [-0.14, -0.2], [0.02, 0.08], [0.18, 0.25], [0.34, 0.14], [0.44, -0.08]];
    ctx.strokeStyle = c1; ctx.lineWidth = 0.135; ctx.beginPath(); ctx.moveTo(spine[0][0], spine[0][1]); ctx.bezierCurveTo(-0.5, -0.36, -0.26, -0.42, -0.12, -0.18); ctx.bezierCurveTo(0.0, 0.06, 0.12, 0.32, 0.3, 0.22); ctx.bezierCurveTo(0.42, 0.14, 0.44, -0.02, 0.42, -0.14); ctx.stroke();
    ctx.strokeStyle = shade(c1, 1.25); ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.48, -0.2); ctx.bezierCurveTo(-0.4, -0.33, -0.26, -0.36, -0.16, -0.22); ctx.stroke();
    ctx.fillStyle = c2;
    [[-0.4, -0.24], [-0.27, -0.33], [-0.13, -0.23], [0.03, 0.02], [0.17, 0.18], [0.32, 0.1]].forEach((p, i) => { ctx.beginPath(); ctx.moveTo(p[0] - 0.025, p[1]); ctx.lineTo(p[0] + 0.015, p[1] - 0.12 - (i % 2) * 0.03); ctx.lineTo(p[0] + 0.045, p[1] - 0.01); ctx.closePath(); ctx.fill(); });
    ctx.fillStyle = mkGrad(ctx, 0.3, 0.1, 0.58, -0.3, c1, c2, rainbow); ctx.beginPath(); ctx.moveTo(0.36, -0.16); ctx.bezierCurveTo(0.44, -0.29, 0.57, -0.3, 0.64, -0.2); ctx.lineTo(0.57, -0.12); ctx.lineTo(0.62, -0.04); ctx.bezierCurveTo(0.54, 0.03, 0.44, 0.02, 0.39, -0.07); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(0.42, -0.25); ctx.lineTo(0.36, -0.43); ctx.lineTo(0.49, -0.29); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.47, -0.27); ctx.lineTo(0.5, -0.45); ctx.lineTo(0.56, -0.28); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.shadowColor = c2; ctx.shadowBlur = 0.08 * S; drawEye(ctx, 0.53, -0.19, 0.038, c2); ctx.restore();
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(0.63, -0.16); ctx.quadraticCurveTo(0.55, -0.09, 0.49, -0.11); ctx.stroke();
  }

  /* ---------- 바다거북 ---------- */
  else if (shape === 'turtle') {
    ctx.fillStyle = shade(c1, 0.9);
    ctx.beginPath(); ctx.moveTo(-0.2, 0.02); ctx.bezierCurveTo(-0.34, -0.02, -0.4, 0.14, -0.36, 0.24); ctx.bezierCurveTo(-0.28, 0.18, -0.24, 0.12, -0.18, 0.09); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.14, 0.05); ctx.bezierCurveTo(0.26, 0.12, 0.3, 0.26, 0.22, 0.34); ctx.bezierCurveTo(0.13, 0.25, 0.1, 0.14, 0.07, 0.07); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.22, 0.12); ctx.bezierCurveTo(-0.3, 0.2, -0.3, 0.32, -0.22, 0.36); ctx.bezierCurveTo(-0.14, 0.28, -0.12, 0.18, -0.12, 0.12); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.3, -0.2, 0.34, 0.05, c1, c2, rainbow); ctx.beginPath(); ctx.moveTo(-0.31, 0.08); ctx.bezierCurveTo(-0.31, -0.23, -0.11, -0.38, 0.08, -0.37); ctx.bezierCurveTo(0.24, -0.36, 0.34, -0.2, 0.33, 0.08); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.016;
    ctx.beginPath(); ctx.moveTo(-0.18, -0.16); ctx.lineTo(-0.03, -0.3); ctx.lineTo(0.12, -0.26); ctx.lineTo(0.21, -0.08); ctx.lineTo(0.02, 0.01); ctx.lineTo(-0.2, -0.02); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.03, -0.3); ctx.lineTo(0.02, 0.01); ctx.moveTo(0.12, -0.26); ctx.lineTo(0.02, 0.01); ctx.moveTo(0.21, -0.08); ctx.lineTo(0.02, 0.01); ctx.stroke();
    ctx.fillStyle = shade(c2, 0.82); ctx.beginPath(); ctx.moveTo(-0.31, 0.08); ctx.quadraticCurveTo(0, 0.2, 0.33, 0.08); ctx.quadraticCurveTo(0.3, 0.18, 0.16, 0.2); ctx.quadraticCurveTo(-0.12, 0.22, -0.31, 0.08); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = mkGrad(ctx, 0.26, 0.1, 0.44, -0.08, c1, c2, rainbow); ctx.beginPath(); ctx.ellipse(0.41, 0.01, 0.12, 0.085, 0.06, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    drawEye(ctx, 0.45, -0.015, 0.035);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.moveTo(0.5, 0.045); ctx.quadraticCurveTo(0.46, 0.07, 0.42, 0.06); ctx.stroke();
    if (rainbow || sp.id === 'starturtle') { [[-0.12, -0.14], [0.07, -0.2], [0.16, -0.02], [-0.02, 0.09]].forEach((p, i) => { ctx.fillStyle = ['#ffe58a', '#9fffe0', '#d8b6ff'][i % 3]; ctx.beginPath(); ctx.arc(p[0], p[1], 0.026, 0, 7); ctx.fill(); }); }
  }

  /* ---------- 가오리 / 만타 (신규) ---------- */
  else if (shape === 'ray') {
    ctx.fillStyle = shade(c1, 0.8); ctx.beginPath(); ctx.moveTo(-0.42, 0.04); ctx.quadraticCurveTo(-0.58, 0.06, -0.66, 0.16); ctx.quadraticCurveTo(-0.52, 0.14, -0.4, 0.16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mkGrad(ctx, -0.4, -0.3, 0.4, 0.3, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(0.5, 0.0); ctx.bezierCurveTo(0.38, -0.2, 0.2, -0.4, 0.0, -0.46); ctx.bezierCurveTo(-0.16, -0.34, -0.34, -0.16, -0.52, -0.06); ctx.bezierCurveTo(-0.42, 0.02, -0.36, 0.08, -0.32, 0.14); ctx.bezierCurveTo(-0.14, 0.3, 0.06, 0.38, 0.2, 0.3); ctx.bezierCurveTo(0.34, 0.22, 0.44, 0.1, 0.5, 0.0); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.ellipse(0.08, 0.05, 0.24, 0.1, -0.08, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(-0.36, -0.08); ctx.quadraticCurveTo(-0.04, -0.26, 0.3, -0.12); ctx.stroke();
    ctx.fillStyle = shade(c1, 0.9); ctx.beginPath(); ctx.moveTo(0.42, -0.08); ctx.quadraticCurveTo(0.56, -0.16, 0.58, -0.04); ctx.quadraticCurveTo(0.5, -0.02, 0.44, 0.0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.42, 0.07); ctx.quadraticCurveTo(0.56, 0.12, 0.56, 0.02); ctx.quadraticCurveTo(0.48, 0.01, 0.43, 0.0); ctx.closePath(); ctx.fill();
    drawEye(ctx, 0.27, -0.11, 0.036); drawEye(ctx, 0.34, -0.04, 0.036);
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.moveTo(0.48, 0.03); ctx.quadraticCurveTo(0.4, 0.07, 0.34, 0.06); ctx.stroke();
  }

  /* ---------- 해마 (신규) ---------- */
  else if (shape === 'seahorse') {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* 꼬리 (나선) */
    const tail = [[0.04, 0.18], [-0.06, 0.36], [-0.1, 0.5], [0.02, 0.58], [0.16, 0.52], [0.18, 0.4], [0.08, 0.36], [0.02, 0.42]];
    ctx.strokeStyle = shade(c1, 0.9); ctx.lineWidth = 0.1; ctx.beginPath(); tail.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.strokeStyle = shade(c2, 1.0); ctx.lineWidth = 0.03; ctx.beginPath(); tail.slice(0, 4).forEach((p, i) => i ? ctx.lineTo(p[0] + 0.015, p[1]) : ctx.moveTo(p[0] + 0.015, p[1])); ctx.stroke();
    /* 몸통 */
    ctx.fillStyle = mkGrad(ctx, -0.2, 0.2, 0.2, -0.36, c1, c2, rainbow); ctx.beginPath();
    ctx.moveTo(-0.12, 0.18); ctx.bezierCurveTo(-0.26, 0.02, -0.22, -0.26, 0.02, -0.36); ctx.bezierCurveTo(0.22, -0.42, 0.32, -0.26, 0.22, -0.12); ctx.bezierCurveTo(0.14, 0.0, 0.2, 0.12, 0.1, 0.22); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    /* 배 마디 */
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.022;
    [-0.06, 0.04, 0.14].forEach((y) => { ctx.beginPath(); ctx.moveTo(-0.14, y); ctx.quadraticCurveTo(0.0, y + 0.05, 0.12, y + 0.01); ctx.stroke(); });
    /* 주둥이 */
    ctx.fillStyle = mkGrad(ctx, 0.2, -0.36, 0.56, -0.24, c1, c2, rainbow); ctx.beginPath(); ctx.moveTo(0.18, -0.36); ctx.quadraticCurveTo(0.42, -0.38, 0.56, -0.28); ctx.quadraticCurveTo(0.44, -0.24, 0.2, -0.26); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    /* 볏 */
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(-0.14, -0.26); ctx.lineTo(-0.28, -0.4); ctx.lineTo(-0.06, -0.34); ctx.lineTo(-0.16, -0.48); ctx.lineTo(0.04, -0.4); ctx.closePath(); ctx.fill();
    /* 등지느러미 */
    ctx.fillStyle = c2; ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.moveTo(-0.2, -0.04); ctx.quadraticCurveTo(-0.42, -0.06, -0.4, 0.1); ctx.quadraticCurveTo(-0.28, 0.06, -0.18, 0.08); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= 0.85;
    drawEye(ctx, 0.14, -0.27, 0.04);
  }

  /* ---------- 게 (신규) ---------- */
  else if (shape === 'crab') {
    ctx.lineCap = 'round';
    /* 다리 */
    ctx.strokeStyle = shade(c1, 0.85); ctx.lineWidth = 0.05;
    [-0.16, -0.04, 0.08].forEach((sx) => { ctx.beginPath(); ctx.moveTo(sx, 0.12); ctx.quadraticCurveTo(sx - 0.14, 0.28, sx - 0.02, 0.42); ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx, 0.12); ctx.quadraticCurveTo(sx + 0.14, 0.28, sx + 0.02, 0.42); ctx.stroke(); });
    /* 집게 */
    ctx.strokeStyle = c1; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(-0.24, -0.08); ctx.quadraticCurveTo(-0.46, -0.2, -0.42, -0.36); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.24, -0.08); ctx.quadraticCurveTo(0.46, -0.2, 0.42, -0.36); ctx.stroke();
    ctx.fillStyle = mkGrad(ctx, -0.54, -0.48, -0.32, -0.24, c1, c2, rainbow); ctx.beginPath(); ctx.ellipse(-0.42, -0.38, 0.13, 0.1, -0.5, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0.42, -0.38, 0.13, 0.1, 0.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(4,16,26,.55)'; ctx.beginPath(); ctx.moveTo(-0.5, -0.42); ctx.lineTo(-0.34, -0.36); ctx.lineTo(-0.42, -0.3); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.5, -0.42); ctx.lineTo(0.34, -0.36); ctx.lineTo(0.42, -0.3); ctx.closePath(); ctx.fill();
    /* 몸통 */
    ctx.fillStyle = mkGrad(ctx, -0.36, -0.2, 0.36, 0.2, c1, c2, rainbow); ctx.beginPath(); ctx.ellipse(0, 0.02, 0.36, 0.24, 0, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(-0.08, -0.06, 0.16, 0.07, -0.2, 0, 7); ctx.fill();
    /* 눈 */
    ctx.strokeStyle = c1; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(-0.12, -0.18); ctx.lineTo(-0.12, -0.28); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0.12, -0.18); ctx.lineTo(0.12, -0.28); ctx.stroke();
    drawEye(ctx, -0.12, -0.31, 0.045); drawEye(ctx, 0.12, -0.31, 0.045);
    /* 입 */
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.arc(0, 0.05, 0.08, 0.2, Math.PI - 0.2); ctx.stroke();
  }

  /* ---------- 동양 용 (신규) ---------- */
  else if (shape === 'dragon') {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* 몸통 사인 곡선 */
    const spine = [[-0.56, 0.22], [-0.46, -0.06], [-0.3, -0.24], [-0.12, -0.14], [0.02, 0.1], [0.18, 0.26], [0.34, 0.16], [0.44, -0.06]];
    ctx.strokeStyle = shade(c1, 0.8); ctx.lineWidth = 0.19; ctx.beginPath(); ctx.moveTo(spine[0][0], spine[0][1]); ctx.bezierCurveTo(-0.5, -0.3, -0.24, -0.36, -0.1, -0.12); ctx.bezierCurveTo(0.02, 0.1, 0.14, 0.32, 0.32, 0.2); ctx.bezierCurveTo(0.44, 0.12, 0.46, -0.04, 0.42, -0.14); ctx.stroke();
    ctx.strokeStyle = mkGrad(ctx, -0.5, 0.2, 0.4, -0.2, c1, c2, rainbow); ctx.lineWidth = 0.13; ctx.beginPath(); ctx.moveTo(spine[0][0], spine[0][1]); ctx.bezierCurveTo(-0.5, -0.3, -0.24, -0.36, -0.1, -0.12); ctx.bezierCurveTo(0.02, 0.1, 0.14, 0.32, 0.32, 0.2); ctx.bezierCurveTo(0.44, 0.12, 0.46, -0.04, 0.42, -0.14); ctx.stroke();
    /* 배 밒 */
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(-0.44, 0.08); ctx.bezierCurveTo(-0.3, 0.14, -0.14, 0.06, -0.02, 0.2); ctx.stroke();
    /* 등 가시 */
    ctx.fillStyle = c2;
    [[-0.4, -0.2], [-0.27, -0.28], [-0.13, -0.18], [0.02, 0.04], [0.16, 0.18], [0.3, 0.14], [0.4, 0.02]].forEach((p, i) => { ctx.beginPath(); ctx.moveTo(p[0] - 0.03, p[1]); ctx.lineTo(p[0] + 0.01, p[1] - 0.13 - (i % 2) * 0.04); ctx.lineTo(p[0] + 0.05, p[1] - 0.01); ctx.closePath(); ctx.fill(); });
    /* 다리 발톱 */
    ctx.strokeStyle = shade(c1, 0.9); ctx.lineWidth = 0.045;
    [[-0.18, 0.2], [0.12, 0.3]].forEach((f) => { ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.quadraticCurveTo(f[0] - 0.08, f[1] + 0.14, f[0] - 0.02, f[1] + 0.22); ctx.stroke(); ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.quadraticCurveTo(f[0] + 0.08, f[1] + 0.12, f[0] + 0.04, f[1] + 0.2); ctx.stroke(); });
    /* 머리 */
    ctx.fillStyle = mkGrad(ctx, 0.34, 0.1, 0.62, -0.3, c1, c2, rainbow); ctx.beginPath(); ctx.moveTo(0.34, -0.14); ctx.bezierCurveTo(0.42, -0.3, 0.58, -0.34, 0.66, -0.2); ctx.lineTo(0.58, -0.11); ctx.lineTo(0.64, -0.02); ctx.bezierCurveTo(0.52, 0.06, 0.42, 0.04, 0.36, -0.05); ctx.closePath(); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = LW; ctx.stroke();
    /* 뿔과 수염 */
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(0.42, -0.26); ctx.lineTo(0.36, -0.46); ctx.lineTo(0.5, -0.3); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0.48, -0.28); ctx.lineTo(0.52, -0.48); ctx.lineTo(0.58, -0.28); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c2; ctx.lineWidth = 0.022; ctx.beginPath(); ctx.moveTo(0.64, -0.14); ctx.quadraticCurveTo(0.76, -0.06, 0.72, 0.08); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0.6, -0.06); ctx.quadraticCurveTo(0.7, 0.04, 0.64, 0.16); ctx.stroke();
    ctx.save(); ctx.shadowColor = c2; ctx.shadowBlur = 0.08 * S; drawEye(ctx, 0.55, -0.2, 0.036, c2); ctx.restore();
    ctx.strokeStyle = OUT; ctx.lineWidth = 0.016; ctx.beginPath(); ctx.moveTo(0.66, -0.15); ctx.quadraticCurveTo(0.58, -0.08, 0.5, -0.1); ctx.stroke();
    /* 구슬 */
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(0.68, 0.02, 0.04, 0, 7); ctx.fill();
  }

  /* ---------- 황금 보물상자 (전투 중 끌려오는 상자) ---------- */
  else if (shape === 'chest') {
    const w = 0.86, h = 0.58;
    ctx.fillStyle = 'rgba(255,215,110,.3)'; ctx.beginPath(); ctx.arc(0, 0, 0.64, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a4a10'; ctx.beginPath(); ctx.roundRect(-w / 2, -h * 0.16, w, h * 0.78, 0.09); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 0.045; ctx.stroke();
    ctx.fillStyle = '#a85f16'; ctx.beginPath(); ctx.moveTo(-w / 2, -h * 0.16); ctx.quadraticCurveTo(-w / 2, -h * 0.78, 0, -h * 0.78); ctx.quadraticCurveTo(w / 2, -h * 0.78, w / 2, -h * 0.16); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ffd166'; ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-0.085, -h * 0.74, 0.17, h * 1.3);
    ctx.fillStyle = '#fff0a8'; ctx.beginPath(); ctx.roundRect(-0.08, -h * 0.12, 0.16, h * 0.3, 0.03); ctx.fill();
    ctx.fillStyle = '#5a2c06'; ctx.beginPath(); ctx.arc(0, -h * 0.02, 0.026, 0, 7); ctx.fill(); ctx.fillRect(-0.013, -h * 0.02, 0.026, 0.075);
  }

  /* ---------- 예외: 기본 물고기 ---------- */
  else {
    ctx.fillStyle = mkGrad(ctx, -0.4, 0.2, 0.4, -0.3, c1, c2, rainbow); ctx.beginPath(); ctx.ellipse(0, 0, 0.4, 0.25, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.35, 0); ctx.lineTo(-0.6, -0.22); ctx.lineTo(-0.55, 0); ctx.lineTo(-0.6, 0.22); ctx.closePath(); ctx.fill();
    drawEye(ctx, 0.25, -0.05, 0.045);
  }
  ctx.restore();
}

/* 썸네일/포획카드용 아트 캔버스 */
function drawFishArt(canvas, sp, opts) {
  if (!canvas || !sp) return;
  opts = opts || {};
  const w = opts.w || 560, h = opts.h || 360;
  const dpr = 2;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const c = canvas.getContext('2d'); if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const meta = rarityMeta(sp.rarity);
  const locked = !!opts.locked;
  /* 배경 */
  const bg = c.createLinearGradient(0, 0, 0, h);
  if (locked) { bg.addColorStop(0, '#0a1c2b'); bg.addColorStop(1, '#030b13'); }
  else if (sp.rarity === 'omega') { bg.addColorStop(0, '#2a0010'); bg.addColorStop(.5, '#14060a'); bg.addColorStop(1, '#050002'); }
  else if (sp.rarity === 'eternal') { bg.addColorStop(0, '#0d0a2e'); bg.addColorStop(.5, '#101a45'); bg.addColorStop(1, '#04030f'); }
  else if (sp.rarity === 'celestial') { bg.addColorStop(0, '#2c2408'); bg.addColorStop(.5, '#162a4a'); bg.addColorStop(1, '#0a1424'); }
  else if (sp.rarity === 'cosmic') { bg.addColorStop(0, '#080c2e'); bg.addColorStop(.5, '#1a1260'); bg.addColorStop(1, '#05061a'); }
  else if (sp.rarity === 'divine') { bg.addColorStop(0, '#2a1050'); bg.addColorStop(.5, '#0e1f4a'); bg.addColorStop(1, '#160a32'); }
  else if (sp.rarity === 'boss') { bg.addColorStop(0, '#271609'); bg.addColorStop(.55, '#0c1017'); bg.addColorStop(1, '#04070c'); }
  else if (sp.rarity === 'mythic') { bg.addColorStop(0, '#3a0c26'); bg.addColorStop(1, '#07060f'); }
  else { bg.addColorStop(0, '#0b3a57'); bg.addColorStop(.55, '#07243d'); bg.addColorStop(1, '#03101d'); }
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  /* 발광 오라 */
  const rg = c.createRadialGradient(w / 2, h * 0.52, 10, w / 2, h * 0.52, w * 0.55);
  if (sp.rarity === 'omega') { rg.addColorStop(0, 'rgba(255,90,130,.55)'); rg.addColorStop(.42, 'rgba(255,209,102,.26)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); }
  else if (sp.rarity === 'eternal') { rg.addColorStop(0, 'rgba(198,164,255,.52)'); rg.addColorStop(.45, 'rgba(125,249,255,.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); }
  else if (sp.rarity === 'celestial') { rg.addColorStop(0, 'rgba(255,240,190,.52)'); rg.addColorStop(.45, 'rgba(159,216,255,.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); }
  else if (sp.rarity === 'cosmic') { rg.addColorStop(0, 'rgba(125,249,255,.5)'); rg.addColorStop(.45, 'rgba(91,44,255,.24)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); }
  else if (sp.rarity === 'divine') { rg.addColorStop(0, 'rgba(255,200,255,.45)'); rg.addColorStop(.45, 'rgba(110,231,255,.2)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); }
  else { rg.addColorStop(0, meta.color + (locked ? '18' : '55')); rg.addColorStop(.5, meta.color2 + (locked ? '0c' : '20')); rg.addColorStop(1, 'rgba(0,0,0,0)'); }
  c.fillStyle = rg; c.fillRect(0, 0, w, h);
  /* 빛줄기 */
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const lg = c.createLinearGradient(0, 0, 0, h); lg.addColorStop(0, locked ? 'rgba(130,180,210,.08)' : meta.color + '38'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = lg; c.beginPath(); const sx = w * (0.12 + i * 0.24); c.moveTo(sx, 0); c.lineTo(sx + 38, 0); c.lineTo(sx + 90 + i * 22, h * 0.85); c.lineTo(sx - 24, h * 0.85); c.closePath(); c.fill();
  }
  c.restore();
  /* 바닥 실루엣 */
  c.fillStyle = 'rgba(0,6,14,.42)'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h - 28); c.quadraticCurveTo(w * 0.22, h - 58, w * 0.44, h - 26); c.quadraticCurveTo(w * 0.7, h - 44, w, h - 18); c.lineTo(w, h); c.closePath(); c.fill();
  /* 기포 */
  for (let i = 0; i < 13; i++) {
    const bx = (i * 97.3 + 31) % w, by = (i * 59.7 + 20) % (h - 30), br = 2 + (i % 4) * 1.6;
    c.strokeStyle = locked ? 'rgba(160,200,220,.12)' : 'rgba(200,245,255,.22)'; c.lineWidth = 1.3; c.beginPath(); c.arc(bx, by, br, 0, 7); c.stroke();
  }
  /* 물고기 */
  const size = Math.min(w * (sp.shape === 'whale' || sp.shape === 'leviathan' || sp.shape === 'kraken' ? 0.74 : 0.62), h * 0.9);
  const artSp = locked ? { id: 'locked', shape: sp.shape, c1: '#0e2638', c2: '#15384f' } : sp;
  c.save();
  if (!locked) c.filter = 'drop-shadow(0 14px 16px rgba(0,0,0,.45))';
  drawCreature(c, sp.shape, size, artSp, { x: w * 0.5, y: h * 0.53, glow: !locked, glowPx: locked ? 0 : (sp.rarity === 'omega' ? 34 : isDivinePlus(sp.rarity) ? 28 : 18), rot: sp.shape === 'squid' ? 0 : -0.05 });
  c.restore();
  if (locked) {
    c.fillStyle = 'rgba(180,225,245,.45)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 58px Jua, sans-serif'; c.fillText('?', w / 2, h * 0.53);
  } else {
    /* 반짝임 */
    const spCols = rarityColors(sp.rarity);
    for (let i = 0; i < (sp.rarity === 'common' ? 5 : sp.rarity === 'rare' ? 8 : 14); i++) {
      const sx = (i * 83.7 + 47) % w, sy = (i * 47.3 + 24) % h, ss = 2 + (i % 3) * 1.6;
      c.fillStyle = spCols[i % spCols.length]; c.globalAlpha = 0.55 + (i % 3) * 0.15;
      c.beginPath(); c.moveTo(sx, sy - ss * 2); c.lineTo(sx + ss * 0.55, sy - ss * 0.55); c.lineTo(sx + ss * 2, sy); c.lineTo(sx + ss * 0.55, sy + ss * 0.55); c.lineTo(sx, sy + ss * 2); c.lineTo(sx - ss * 0.55, sy + ss * 0.55); c.lineTo(sx - ss * 2, sy); c.lineTo(sx - ss * 0.55, sy - ss * 0.55); c.closePath(); c.fill();
    }
    c.globalAlpha = 1;
  }
  /* 비네트 */
  const vg = c.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.68);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,4,10,.62)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);
}

/* ============================================================
   바다 장면 렌더링
   ============================================================ */
function getBossPoint(idx, total) {
  const x = VIEW.W * 0.5 + (idx - (total - 1) / 2) * Math.min(46, VIEW.W * 0.08);
  const y = depthToY(BOSS_DEPTH) - 22;
  return { x, y };
}
function activeFever() { return (typeof ABUSE !== 'undefined' && ABUSE.fever) || ''; }
function drawBackground(now, dt) {
  const c = seaCtx, W = VIEW.W, H = VIEW.H, SURF = VIEW.SURF, fever = activeFever();
  const t = now / 1000;
  /* 하늘 */
  const sky = c.createLinearGradient(0, 0, 0, SURF + 30);
  if (fever === 'neon') { sky.addColorStop(0, '#100a37'); sky.addColorStop(.6, '#3b186c'); sky.addColorStop(1, '#7a2c88'); }
  else if (fever === 'storm') { sky.addColorStop(0, '#060b18'); sky.addColorStop(.65, '#15263d'); sky.addColorStop(1, '#29445e'); }
  else if (fever === 'gold') { sky.addColorStop(0, '#2c1c08'); sky.addColorStop(.55, '#745010'); sky.addColorStop(1, '#e2a531'); }
  else { sky.addColorStop(0, '#041022'); sky.addColorStop(.55, '#0b3554'); sky.addColorStop(1, '#1a7fa4'); }
  c.fillStyle = sky; c.fillRect(0, 0, W, SURF + 6);
  /* 별 */
  if (fever !== 'gold') {
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 137.5 + 13) % W), sy = ((i * 53.3 + 10) % (SURF * 0.62));
      const tw = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * (0.7 + (i % 5) * 0.22) + i));
      c.fillStyle = fever === 'storm' ? 'rgba(200,220,255,' + (tw * 0.4) + ')' : 'rgba(230,244,255,' + tw + ')';
      c.beginPath(); c.arc(sx, sy, 0.7 + (i % 3) * 0.45, 0, 7); c.fill();
    }
  }
  /* 달 / 해 */
  const mx = W * 0.82, my = Math.max(44, SURF * 0.34);
  const mg = c.createRadialGradient(mx, my, 4, mx, my, 62);
  if (fever === 'gold') { mg.addColorStop(0, 'rgba(255,240,170,.95)'); mg.addColorStop(.4, 'rgba(255,200,80,.45)'); mg.addColorStop(1, 'rgba(255,200,80,0)'); }
  else if (fever === 'neon') { mg.addColorStop(0, 'rgba(255,180,255,.95)'); mg.addColorStop(.4, 'rgba(255,92,232,.35)'); mg.addColorStop(1, 'rgba(255,92,232,0)'); }
  else if (fever === 'storm') { mg.addColorStop(0, 'rgba(160,190,225,.28)'); mg.addColorStop(1, 'rgba(160,190,225,0)'); }
  else { mg.addColorStop(0, 'rgba(235,248,255,.9)'); mg.addColorStop(.38, 'rgba(140,220,255,.3)'); mg.addColorStop(1, 'rgba(140,220,255,0)'); }
  c.fillStyle = mg; c.beginPath(); c.arc(mx, my, 64, 0, 7); c.fill();
  c.fillStyle = fever === 'gold' ? '#fff0b0' : fever === 'neon' ? '#ffd8ff' : fever === 'storm' ? '#9db2cc' : '#e8f9ff';
  c.beginPath(); c.arc(mx, my, 14, 0, 7); c.fill();

  /* 바다 본체 */
  const og = c.createLinearGradient(0, SURF, 0, H);
  if (fever === 'neon') { og.addColorStop(0, '#4a209a'); og.addColorStop(.16, '#2f1b76'); og.addColorStop(.4, '#1c1255'); og.addColorStop(.7, '#100a36'); og.addColorStop(1, '#060318'); }
  else if (fever === 'storm') { og.addColorStop(0, '#16344e'); og.addColorStop(.14, '#102a42'); og.addColorStop(.38, '#0b1e32'); og.addColorStop(.68, '#071424'); og.addColorStop(1, '#020813'); }
  else if (fever === 'gold') { og.addColorStop(0, '#6d5a18'); og.addColorStop(.15, '#345a49'); og.addColorStop(.4, '#15485c'); og.addColorStop(.7, '#0a2a42'); og.addColorStop(1, '#041322'); }
  else { og.addColorStop(0, '#2ebcd9'); og.addColorStop(.12, '#1590b8'); og.addColorStop(.33, '#0b537b'); og.addColorStop(.59, '#072d50'); og.addColorStop(1, '#020a15'); }
  c.fillStyle = og; c.fillRect(0, SURF, W, H - SURF);
  /* 구역 경계 부드러운 띠 */
  [0.12, 0.33, 0.59].forEach((f, i) => {
    const by = SURF + f * (H - SURF - VIEW.BOTTOM);
    const g = c.createLinearGradient(0, by - 24, 0, by + 24);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,4,12,' + (fever ? 0.16 : 0.18) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, by - 24, W, 48);
  });
  /* 빛내림 */
  c.save(); c.globalCompositeOperation = 'lighter';
  const rayCol = fever === 'neon' ? '255,120,255' : fever === 'storm' ? '150,190,230' : fever === 'gold' ? '255,220,120' : '190,245,255';
  for (let i = 0; i < 5; i++) {
    const rx = W * (0.12 + i * 0.18) + Math.sin(t * 0.14 + i * 1.7) * 14;
    const rayLen = H * (0.42 + (i % 2) * 0.15), rayW = 28 + (i % 3) * 16;
    const rg = c.createLinearGradient(0, SURF, 0, SURF + rayLen);
    const alpha = (fever === 'storm' ? 0.05 : 0.12) * (0.78 + 0.22 * Math.sin(t * 0.6 + i * 2.1));
    rg.addColorStop(0, 'rgba(' + rayCol + ',' + alpha + ')'); rg.addColorStop(1, 'rgba(' + rayCol + ',0)');
    c.fillStyle = rg; c.beginPath(); c.moveTo(rx, SURF); c.lineTo(rx + rayW * 0.55, SURF); c.lineTo(rx + rayW * 2.5, SURF + rayLen); c.lineTo(rx - rayW * 0.6, SURF + rayLen); c.closePath(); c.fill();
  }
  c.restore();
  /* 열대/네온/황금 입자 배경 */
  if (fever === 'neon') {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const fx = ((i * 173.2 + t * (12 + i % 4) * 2) % (W + 40)) - 20, fy = H * (0.2 + ((i * 37) % 70) / 100);
      const cc = i % 2 ? '255,92,232' : '102,246,255'; c.fillStyle = 'rgba(' + cc + ',' + (0.1 + 0.12 * Math.sin(t * 1.4 + i)) + ')';
      c.beginPath(); c.arc(fx, fy, 8 + (i % 3) * 5, 0, 7); c.fill();
    }
    for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? 'rgba(255,92,232,.16)' : 'rgba(102,246,255,.15)'; c.lineWidth = 2; c.beginPath(); const ly = H * (0.3 + i * 0.14); c.moveTo(0, ly + Math.sin(t + i) * 14); c.bezierCurveTo(W * 0.3, ly - 30, W * 0.7, ly + 30, W, ly - Math.sin(t * 1.2 + i) * 16); c.stroke(); }
    c.restore();
  } else if (fever === 'gold') {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) {
      const gx = (i * 97 + Math.sin(t * 0.6 + i) * 20) % W, gy = SURF + ((i * 73 + (H - SURF) * 10 - t * (14 + i % 5) * 4) % (H - SURF));
      c.fillStyle = 'rgba(255,220,120,' + (0.25 + 0.25 * Math.sin(t * 2 + i)) + ')'; c.beginPath(); c.arc(gx, gy, 1.2 + (i % 3) * 0.9, 0, 7); c.fill();
    }
    c.restore();
  }
  /* 표층 물결 */
  drawSurface(c, SURF, now, fever);
  /* 깊이 경계·눈금 */
  drawDepthMarks(c, now);
  /* 비 (폭풍) */
  if (fever === 'storm') {
    c.save(); c.strokeStyle = 'rgba(190,220,255,.3)'; c.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) {
      const rx = ((i * 83.7 + t * 380) % (W + 70)) - 35, ry = ((i * 127.3 + t * 720) % (H * 0.85)) - 30;
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 8, ry + 24); c.stroke();
    }
    const ph = (now % 6800) / 6800;
    if (ph < 0.035) {
      const a = Math.sin((ph / 0.035) * Math.PI) * 0.45; c.fillStyle = 'rgba(200,220,255,' + a + ')'; c.fillRect(0, 0, W, SURF * 1.4);
      c.strokeStyle = 'rgba(230,244,255,' + (a * 2) + ')'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(W * 0.24, 0); c.lineTo(W * 0.2 + 18, SURF * 0.36); c.lineTo(W * 0.235 + 14, SURF * 0.37); c.lineTo(W * 0.19 + 14, SURF * 0.8); c.stroke();
    }
    c.restore();
  }
  /* 해구 바닥 실루엣 */
  const btm = H - 8;
  c.fillStyle = fever === 'gold' ? 'rgba(18,16,6,.72)' : 'rgba(0,4,10,.8)';
  c.beginPath(); c.moveTo(0, H);
  c.lineTo(0, btm - 12); c.quadraticCurveTo(W * 0.12, btm - 34, W * 0.25, btm - 8); c.quadraticCurveTo(W * 0.4, btm + 14, W * 0.55, btm - 20); c.quadraticCurveTo(W * 0.72, btm - 46, W * 0.86, btm - 10); c.quadraticCurveTo(W * 0.94, btm + 6, W, btm - 16); c.lineTo(W, H); c.closePath(); c.fill();
}

function drawSurface(c, surf, now, fever) {
  const W = VIEW.W, t = now / 1000;
  const layers = [
    { amp: 4.5, len: 0.011, sp: 0.75, off: 0, col: fever === 'neon' ? 'rgba(120,60,200,.55)' : fever === 'gold' ? 'rgba(150,110,30,.55)' : 'rgba(40,160,200,.58)', y: 4 },
    { amp: 3.2, len: 0.017, sp: -1.05, off: 2.1, col: fever === 'neon' ? 'rgba(255,92,232,.32)' : fever === 'gold' ? 'rgba(255,210,110,.35)' : 'rgba(120,225,250,.36)', y: -2 },
    { amp: 2.2, len: 0.026, sp: 1.4, off: 4.2, col: fever === 'neon' ? 'rgba(160,240,255,.5)' : fever === 'gold' ? 'rgba(255,240,180,.55)' : 'rgba(225,250,255,.55)', y: -6 }
  ];
  layers.forEach((L, li) => {
    c.beginPath(); c.moveTo(0, surf + 26);
    for (let x = 0; x <= W + 12; x += 12) { const y = surf + L.y + Math.sin(x * L.len + t * L.sp + L.off) * L.amp + Math.sin(x * L.len * 0.43 + t * 0.5) * L.amp * 0.5; c.lineTo(x, y); }
    c.lineTo(W, surf + 26); c.closePath(); c.fillStyle = li === 0 ? 'rgba(5,40,66,.6)' : L.col; c.fill();
    c.strokeStyle = L.col; c.lineWidth = li === 2 ? 1.8 : 1.1; c.beginPath();
    for (let x = 0; x <= W + 12; x += 12) { const y = surf + L.y + Math.sin(x * L.len + t * L.sp + L.off) * L.amp + Math.sin(x * L.len * 0.43 + t * 0.5) * L.amp * 0.5; if (x === 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  });
  /* 반짝이는 표층 스파클 */
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const sx = ((i * 79.4 + t * 11 * (1 + (i % 3))) % (W + 20)) - 10, sy = surf - 5 + Math.sin(t * 1.4 + i * 2.2) * 4;
    c.fillStyle = fever === 'neon' ? 'rgba(255,160,250,' + (0.35 + 0.3 * Math.sin(t * 2 + i)) + ')' : fever === 'gold' ? 'rgba(255,235,160,' + (0.45 + 0.3 * Math.sin(t * 2 + i)) + ')' : 'rgba(225,250,255,' + (0.4 + 0.35 * Math.sin(t * 2 + i)) + ')';
    c.beginPath(); c.ellipse(sx, sy, 6 + (i % 3) * 3, 1.2, 0, 0, 7); c.fill();
  }
  c.restore();
}

function drawDepthMarks(c, now) {
  const W = VIEW.W, H = VIEW.H, SURF = VIEW.SURF;
  const use = Math.min(W, 640);
  /* 구역 이름 (왼쪽) */
  c.save(); c.textBaseline = 'middle'; c.textAlign = 'left';
  ZONES.forEach((z, i) => {
    const y0 = SURF + z.f0 * (H - SURF - VIEW.BOTTOM), y1 = SURF + z.f1 * (H - SURF - VIEW.BOTTOM);
    const cy = y0 + Math.min(44, (y1 - y0) * 0.26);
    c.fillStyle = 'rgba(205,242,255,.24)'; c.font = '400 12px Jua, sans-serif';
    c.fillText(z.name, 12, cy);
    if (W > 480) { c.fillStyle = 'rgba(170,215,235,.16)'; c.font = '10px Gowun Dodum, sans-serif'; c.fillText(z.sub, 12, cy + 15); }
  });
  c.restore();
  /* 깊이 눈금 (오른쪽) */
  const rx = W - (W < 640 ? 15 : 26);
  c.save(); c.strokeStyle = 'rgba(175,230,250,.2)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(rx, SURF + 8); c.lineTo(rx, H - VIEW.BOTTOM + 4); c.stroke();
  c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = '10px Jua, sans-serif';
  [50, 200, 500, 1000].forEach((d) => {
    const y = depthToY(d);
    c.strokeStyle = 'rgba(175,230,250,.28)'; c.beginPath(); c.moveTo(rx - 5, y); c.lineTo(rx + 3, y); c.stroke();
    c.fillStyle = 'rgba(205,240,255,.46)'; c.fillText(d >= 1000 ? '1,000m' : d + 'm', rx - 7, y);
    c.strokeStyle = 'rgba(175,230,250,.075)'; c.setLineDash([3, 8]); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.setLineDash([]);
  });
  /* 최대 수심 표시 */
  const md = maxDepth(), my = depthToY(md);
  c.strokeStyle = 'rgba(255,210,100,.3)'; c.setLineDash([6, 7]); c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(W * 0.12, my); c.lineTo(rx - 34, my); c.stroke(); c.setLineDash([]);
  c.fillStyle = 'rgba(255,220,140,.62)'; c.font = '10px Jua, sans-serif'; c.textAlign = 'right';
  c.fillText('줄 한계 ' + md + 'm', rx - 7, Math.min(H - VIEW.BOTTOM - 2, my - 10));
  c.restore();
}

function drawAmbient(c, now, dt) {
  const W = VIEW.W, H = VIEW.H, t = now / 1000;
  const zg = modeOn('zerog');
  /* 기포 (🪐 무중력 모드에서는 역중력으로 조각 상승!) */
  BUBBLES.forEach((b, i) => {
    if (zg) {
      b.fz += b.sp * dt * 0.34;
      if (b.fz > 0.98) { b.fz = 0.02; b.fx = Math.random(); }
    } else {
      b.fz -= b.sp * dt * 0.34;
      if (b.fz < 0.01) { b.fz = 0.98; b.fx = Math.random(); }
    }
    const y = VIEW.SURF + b.fz * (H - VIEW.SURF);
    const x = b.fx * W + Math.sin(t * 0.8 + b.ph) * 10;
    const depthF = b.fz;
    c.strokeStyle = b.tint ? 'rgba(255,160,235,' + (0.2 + depthF * 0.2) + ')' : 'rgba(160,235,255,' + (0.16 + depthF * 0.26) + ')';
    c.lineWidth = 1.1; c.beginPath(); c.arc(x, y, b.size, 0, 7); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(x - b.size * 0.3, y - b.size * 0.3, Math.max(0.5, b.size * 0.22), 0, 7); c.fill();
  });
  /* 먼 바다 실루엣 */
  AMBIENT.forEach((a, i) => {
    a.fx += a.speed * dt * 0.2;
    if (a.fx > 1.1) a.fx = -0.1; else if (a.fx < -0.1) a.fx = 1.1;
    const y = depthToY(a.fz * 1150) + Math.sin(t * 0.7 + a.ph) * 8;
    const sz = a.size * (W < 640 ? 0.8 : 1);
    const dark = a.fz > 0.58 ? 'rgba(2,14,27,' + a.alpha + ')' : 'rgba(3,36,58,' + a.alpha + ')';
    c.save(); c.globalAlpha = 1;
    drawCreature(c, a.type, sz, { id: 'amb', c1: dark, c2: dark }, { x: a.fx * W, y, flip: a.speed > 0, glow: false, alpha: 0.95, rot: Math.sin(t * 0.5 + a.ph) * 0.05 });
    c.restore();
  });
}
