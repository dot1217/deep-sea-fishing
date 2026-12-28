'use strict';
/* ============================================================
   전설의 심해 낚시 v3.2 — 🛍 상점 UI(업그레이드·배·낚싯대) · 배/낚싯대 캔버스 아트 · 관리자 버튼
   - dsf_00.js 데이터(BOATS · RODS · UPG)와 dsf_01.js 스탯 헬퍼를 사용해요
   - 마지막에 로드되어 기존 drawBoat / drawLineAndLure / renderShop / buyUpgrade 를 v3.2 버전으로 대체
   ============================================================ */

function dsfHexA(hex, a) {
  if (!hex) return 'rgba(255,255,255,' + a + ')';
  if (String(hex)[0] !== '#') return hex;
  let h = String(hex).slice(1);
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}

/* ---------------- 상점 DOM 구성 (탭·장착 요약 바·스크롤 영역) ---------------- */
(function initShopDom() {
  const sheet = document.querySelector('#shopModal .sheet'); if (!sheet) return;
  const listEl = $('shopList'); if (!listEl) return;
  if (!$('shopTabs')) {
    const tabs = document.createElement('div');
    tabs.id = 'shopTabs'; tabs.className = 'shop-tabs'; tabs.setAttribute('role', 'tablist');
    tabs.innerHTML = '<button type="button" class="codex-tab on" data-shoptab="upg" role="tab" aria-selected="true">⬆ 업그레이드</button>'
      + '<button type="button" class="codex-tab" data-shoptab="boat" role="tab" aria-selected="false">🚤 배 상점</button>'
      + '<button type="button" class="codex-tab" data-shoptab="rod" role="tab" aria-selected="false">🎣 낚싯대 상점</button>';
    const eq = document.createElement('div'); eq.id = 'shopEquipBar'; eq.className = 'shop-equip-bar';
    const scroll = document.createElement('div'); scroll.id = 'shopScroll'; scroll.className = 'shop-scroll';
    const holdSec = sheet.querySelector('.hold-section');
    sheet.insertBefore(tabs, listEl);
    sheet.insertBefore(eq, listEl);
    sheet.insertBefore(scroll, listEl);
    scroll.appendChild(listEl); if (holdSec) scroll.appendChild(holdSec);
    tabs.addEventListener('click', function (e) {
      const b = e.target.closest('[data-shoptab]'); if (!b) return;
      UI.shopTab = b.dataset.shoptab; try { Sound.ui(); } catch (err) {}
      renderShop();
    });
    listEl.addEventListener('click', function (e) {
      const b = e.target.closest('[data-buy-boat],[data-equip-boat],[data-buy-rod],[data-equip-rod]'); if (!b) return;
      try { Sound.ui(); } catch (err) {}
      if (b.dataset.buyBoat) buyBoat(b.dataset.buyBoat);
      else if (b.dataset.equipBoat) equipBoat(b.dataset.equipBoat);
      else if (b.dataset.buyRod) buyRod(b.dataset.buyRod);
      else if (b.dataset.equipRod) equipRod(b.dataset.equipRod);
    });
  }
  const titleEl = $('shopTitle'); if (titleEl) titleEl.textContent = '🛍️ 상점';
  const subEl = sheet.querySelector('.sheet-head .sheet-sub');
  if (subEl) subEl.textContent = '배·낚싯대 구매·장착 & 영구 업그레이드!';
})();

/* ---------------- 관리자 패널 MAX 버튼 · 핵 패널 큰 코인 버튼 갱신 ---------------- */
(function initAdminShopButtons() {
  const box = $('admMaxButtons');
  if (box) {
    let html = '<button class="btn gold" data-max-up="all" type="button">⚡ 전체 MAX</button>'
      + '<button class="btn" data-max-up="boat" type="button">🚤 배 상점 전체 해금·장착</button>'
      + '<button class="btn" data-max-up="rod" type="button">🎣 낚싯대 상점 전체 해금·장착</button>';
    UPG_ORDER.forEach(function (k) { const u = UPG[k]; html += '<button class="btn" data-max-up="' + k + '" type="button">' + u.icon + ' ' + u.name + ' MAX</button>'; });
    box.innerHTML = html;
  }
  const row = document.querySelector('#htab-power .hack-card .hack-row');
  if (row && !row.querySelector('[data-hack-coin="1000000000000"]')) {
    row.insertAdjacentHTML('beforeend',
      '<button class="hack-btn gold" data-hack-coin="1000000000000" type="button">🪙 내 코인 +1조</button>'
      + '<button class="hack-btn gold" data-hack-coin="10000000000000" type="button">🪙 내 코인 +10조</button>');
  }
})();

/* ---------------- 업그레이드 효과 문구 ---------------- */
function upgEffectText(key, lv) {
  if (key === 'luck') return '희귀 확률 ×' + (1 + lv * 0.05).toFixed(2);
  if (key === 'reel') return '감는 속도 ×' + (1 + lv * 0.035).toFixed(2);
  if (key === 'size') return '무게·크기 ×' + (1 + lv * 0.03).toFixed(2);
  if (key === 'sell') return '판매가 +' + Math.round(lv * 4) + '%';
  if (key === 'bite') return '입질 속도 ×' + (1 + lv * 0.05).toFixed(2);
  if (key === 'raid') return '보스·레이드 딜 ×' + (1 + lv * 0.05).toFixed(2);
  if (key === 'chest') return '상자 확률 +' + Math.round(lv * 4) + '% · 코인 +' + Math.round(lv * 5) + '%';
  if (key === 'hold') return '전체 판매 +' + (lv * 2.5) + '%';
  return '';
}

/* ---------------- 상점 렌더 ---------------- */
function renderShop() {
  const list = $('shopList'); if (!list) return;
  const tab = (UI.shopTab === 'boat' || UI.shopTab === 'rod') ? UI.shopTab : 'upg';
  UI.shopTab = tab;
  setText('shopCoins', coinText());
  const tabsEl = $('shopTabs');
  if (tabsEl) tabsEl.querySelectorAll('[data-shoptab]').forEach(function (b) {
    const on = b.dataset.shoptab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const bar = $('shopEquipBar');
  if (bar) bar.innerHTML = '<span class="eq-chip">🚤 ' + equippedBoat().icon + ' <b>' + esc(equippedBoat().name) + '</b></span>'
    + '<span class="eq-chip">🎣 ' + equippedRod().icon + ' <b>' + esc(equippedRod().name) + '</b></span>'
    + '<span class="eq-chip dim">🌊 최대 수심 <b>' + fmt(maxDepth()) + 'm</b></span>';
  list.className = 'shop-list' + (tab === 'upg' ? '' : ' shop-grid');
  if (tab === 'upg') renderShopUpgrades(list);
  else if (tab === 'boat') renderShopBoats(list);
  else renderShopRods(list);
  renderHoldSection();
}
function renderHoldSection() {
  const hold = state.hold || [];
  const total = holdTotalValue();
  const hlv = upgLv('hold');
  setText('holdTitle', hold.length ? '보관 중 ' + hold.length + '마리 · 예상 판매가 ' + fmt(total) + '🪙' + (hlv > 0 ? ' (🧊 어창 보너스 +' + (hlv * 2.5) + '%)' : '') : '보관 중인 물고기가 없어요');
  const sellAll = $('holdSellAll');
  if (sellAll) { sellAll.disabled = !hold.length; sellAll.textContent = hold.length ? '전체 판매 +' + fmt(total) + '🪙' : '전체 판매'; }
  const hl = $('holdList'); if (!hl) return;
  if (!hold.length) hl.innerHTML = '<div class="hold-empty">포획한 물고기를 보관하면 여기 모여요. 「전체 판매」로 한 번에 팔 수 있어요!</div>';
  else hl.innerHTML = hold.map(function (c, i) {
    const sp = FISH_MAP[c.sid]; if (!sp) return '';
    return '<div class="hold-item" style="' + rarityCssVars(c.rarity) + '">' +
      rarityBadge(c.rarity, 'mini') + '<div class="hi-main"><span class="hi-name">' + esc(sp.name) + '</span><span class="hi-meta">' + fmtKg(c.kg) + 'kg · ' + c.cm + 'cm' + (c.spawn ? ' · ✨출현어' : '') + '</span></div>' +
      '<span class="hi-price">+' + fmt(catchPrice(c)) + '🪙</span><button class="btn gold" type="button" data-sell-hold="' + i + '">팔기</button></div>';
  }).join('');
}
function renderShopUpgrades(list) {
  list.innerHTML = UPG_ORDER.map(function (key) {
    const u = UPG[key], lv = upgLv(key), maxed = lv >= u.max;
    const cost = maxed ? 0 : upgCost(key, lv);
    const pct = Math.round(lv / u.max * 100);
    const can = ABUSE.infiniteCoins || state.coins >= cost;
    let buyHtml;
    if (maxed) buyHtml = '<button class="btn" type="button" disabled>MAX</button><p class="shop-cost">최고 레벨</p>';
    else buyHtml = '<button class="btn ' + (can ? 'gold' : '') + ' shop-buy-btn" type="button" data-upg="' + key + '">업그레이드</button><p class="shop-cost">' + (ABUSE.infiniteCoins ? '♾️ 무료' : (can ? '' : '🪙 부족 · ') + fmt(cost) + '🪙') + '</p>';
    const eff = '<em>' + esc(upgEffectText(key, lv)) + '</em>' + (maxed ? ' · 최고 레벨!' : ' → ' + esc(upgEffectText(key, lv + 1)));
    return '<div class="shop-item ' + (maxed ? 'maxed' : '') + '" style="--pip:' + u.color + '">' +
      '<div class="shop-icon" aria-hidden="true">' + u.icon + '</div>' +
      '<div class="shop-info"><div class="shop-name-line"><b>' + u.name + '</b><span class="shop-level">Lv.' + lv + ' / ' + u.max + '</span></div>' +
      '<div class="shop-desc">' + u.desc + '</div><div class="shop-effect">' + eff + '</div>' +
      '<div class="shop-progress" aria-hidden="true"><i style="width:' + pct + '%;background:' + u.color + '"></i></div></div>' +
      '<div class="shop-buy">' + buyHtml + '</div></div>';
  }).join('');
}
function boatStatChips(b) {
  return '<span class="st-chip">🌊 수심 <b>' + b.depth + 'm</b></span>'
    + '<span class="st-chip">⚔ 보스딜 <b>×' + b.boss.toFixed(2) + '</b></span>'
    + '<span class="st-chip">💰 판매 <b>×' + b.sell.toFixed(2) + '</b></span>'
    + '<span class="st-chip">🍀 희귀 <b>×' + b.luck.toFixed(2) + '</b></span>'
    + '<span class="st-chip">📏 크기 <b>×' + b.size.toFixed(2) + '</b></span>'
    + '<span class="st-chip">💨 캐스팅 <b>×' + b.sink.toFixed(2) + '</b></span>';
}
function rodStatChips(r) {
  return '<span class="st-chip">🌊 수심 <b>+' + r.depth + 'm</b></span>'
    + '<span class="st-chip">💪 파워 <b>×' + r.power.toFixed(2) + '</b></span>'
    + '<span class="st-chip">🎯 텐션 <b>×' + r.tens.toFixed(2) + '</b></span>'
    + '<span class="st-chip">⚡ 입질 <b>×' + r.bite.toFixed(2) + '</b></span>'
    + '<span class="st-chip">🍀 희귀 <b>×' + r.luck.toFixed(2) + '</b></span>'
    + '<span class="st-chip">📏 크기 <b>×' + r.size.toFixed(2) + '</b></span>'
    + '<span class="st-chip">⚔ 레이드 <b>×' + r.raid.toFixed(2) + '</b></span>';
}
function renderShopBoats(list) {
  const eq = curBoatIdx();
  list.innerHTML = BOATS.map(function (b, i) {
    const owned = ownsBoat(b.id), on = i === eq;
    let act;
    if (on) act = '<button class="btn" type="button" disabled>✅ 장착중</button>';
    else if (owned) act = '<button class="btn primary" type="button" data-equip-boat="' + b.id + '">장착하기</button>';
    else {
      const can = ABUSE.infiniteCoins || state.coins >= b.price;
      act = '<button class="btn ' + (can ? 'gold' : '') + '" type="button" data-buy-boat="' + b.id + '">🪙 구매하기</button>'
        + '<p class="shop-cost">' + (ABUSE.infiniteCoins ? '♾️ 무료' : (can ? '' : '🪙 부족 · ') + fmt(b.price) + '🪙') + '</p>';
    }
    return '<div class="shop-card ' + (on ? 'on' : owned ? 'owned' : '') + (i === BOATS.length - 1 ? ' top-tier' : '') + '" data-boat="' + b.id + '">' +
      '<div class="shop-thumb"><canvas width="240" height="160" aria-hidden="true" data-art="boat" data-idx="' + i + '"></canvas></div>' +
      '<div class="shop-card-body"><div class="shop-card-head"><b>' + b.icon + ' ' + esc(b.name) + '</b>' + (on ? '<span class="own-tag on">장착중</span>' : owned ? '<span class="own-tag">보유</span>' : '') + '</div>' +
      '<p class="shop-card-desc">' + esc(b.desc) + '</p>' +
      '<div class="st-grid">' + boatStatChips(b) + '</div>' +
      '<div class="shop-card-foot">' + act + '</div></div></div>';
  }).join('');
  list.querySelectorAll('canvas[data-art="boat"]').forEach(function (cv) { try { drawBoatPreview(cv, parseInt(cv.dataset.idx, 10) || 0); } catch (e) {} });
}
function renderShopRods(list) {
  const eq = curRodIdx();
  list.innerHTML = RODS.map(function (r, i) {
    const owned = ownsRod(r.id), on = i === eq;
    let act;
    if (on) act = '<button class="btn" type="button" disabled>✅ 장착중</button>';
    else if (owned) act = '<button class="btn primary" type="button" data-equip-rod="' + r.id + '">장착하기</button>';
    else {
      const can = ABUSE.infiniteCoins || state.coins >= r.price;
      act = '<button class="btn ' + (can ? 'gold' : '') + '" type="button" data-buy-rod="' + r.id + '">🪙 구매하기</button>'
        + '<p class="shop-cost">' + (ABUSE.infiniteCoins ? '♾️ 무료' : (can ? '' : '🪙 부족 · ') + fmt(r.price) + '🪙') + '</p>';
    }
    return '<div class="shop-card rod-card ' + (on ? 'on' : owned ? 'owned' : '') + (i === RODS.length - 1 ? ' top-tier' : '') + '" data-rod="' + r.id + '" style="--rc:' + r.col + '">' +
      '<div class="shop-thumb"><canvas width="240" height="160" aria-hidden="true" data-art="rod" data-idx="' + i + '"></canvas></div>' +
      '<div class="shop-card-body"><div class="shop-card-head"><b>' + r.icon + ' ' + esc(r.name) + '</b>' + (on ? '<span class="own-tag on">장착중</span>' : owned ? '<span class="own-tag">보유</span>' : '') + '</div>' +
      '<p class="shop-card-desc">' + esc(r.desc) + '</p>' +
      '<div class="st-grid">' + rodStatChips(r) + '</div>' +
      '<div class="shop-card-foot">' + act + '</div></div></div>';
  }).join('');
  list.querySelectorAll('canvas[data-art="rod"]').forEach(function (cv) { try { drawRodPreview(cv, parseInt(cv.dataset.idx, 10) || 0); } catch (e) {} });
}

/* ---------------- 구매 · 장착 ---------------- */
function buyUpgrade(key) {
  const u = UPG[key]; if (!u) return;
  const lv = upgLv(key);
  if (lv >= u.max) { showToast('✨ ' + u.name + '은(는) 이미 최고 레벨이에요!', 'info'); return; }
  const cost = upgCost(key, lv);
  if (!spendCoins(cost)) { try { Sound.deny(); } catch (e) {} showToast('🪙 코인이 부족해요! 코인 ' + fmt(cost) + '🪙가 필요해요.', 'warn'); return; }
  state.upg[key] = lv + 1; saveGame(); try { Sound.coin(); } catch (e) {}
  showToast('⬆️ ' + u.name + ' Lv.' + (lv + 1) + ' · ' + upgEffectText(key, lv + 1), 'good');
  updateAllUI();
}
function buyBoat(id) {
  const i = BOATS.findIndex(function (b) { return b.id === id; }); if (i < 0) return;
  const b = BOATS[i];
  if (ownsBoat(id)) { equipBoat(id); return; }
  if (!spendCoins(b.price)) { try { Sound.deny(); } catch (e) {} showToast('🪙 코인이 부족해요! ' + b.name + '은(는) ' + fmt(b.price) + '🪙가 필요해요.', 'warn'); return; }
  state.boats.push(id); state.boat = id; saveGame(); try { Sound.coin(); } catch (e) {}
  showToast('🚤 ' + b.icon + ' ' + b.name + ' 구매 완료! 바로 장착했어요.', 'good');
  updateAllUI();
}
function equipBoat(id) {
  if (!ownsBoat(id)) return;
  state.boat = id; saveGame();
  const b = equippedBoat();
  showToast('🚤 ' + b.icon + ' ' + b.name + ' 장착! 최대 수심 ' + fmt(maxDepth()) + 'm', 'good');
  updateAllUI();
}
function buyRod(id) {
  const i = RODS.findIndex(function (r) { return r.id === id; }); if (i < 0) return;
  const r = RODS[i];
  if (ownsRod(id)) { equipRod(id); return; }
  if (!spendCoins(r.price)) { try { Sound.deny(); } catch (e) {} showToast('🪙 코인이 부족해요! ' + r.name + '은(는) ' + fmt(r.price) + '🪙가 필요해요.', 'warn'); return; }
  state.rods.push(id); state.rod = id; saveGame(); try { Sound.coin(); } catch (e) {}
  showToast('🎣 ' + r.icon + ' ' + r.name + ' 구매 완료! 바로 장착했어요.', 'good');
  updateAllUI();
}
function equipRod(id) {
  if (!ownsRod(id)) return;
  state.rod = id; saveGame();
  const r = equippedRod();
  showToast('🎣 ' + r.icon + ' ' + r.name + ' 장착! 최대 수심 ' + fmt(maxDepth()) + 'm', 'good');
  updateAllUI();
}

/* ============================================================
   🚤 배 · 🎣 낚싯대 캔버스 아트 (11종 배 · 12종 낚싯대)
   ============================================================ */
function drawBoatBody(c, x0, y, bi, S, col, now, isMe) {
  const t = now / 1000;
  const hw = (44 + bi * 2.2) * S;
  const hh = 15 * S;
  let topH = 18;
  c.save();
  if (bi === 0) {
    /* 종이배 */
    topH = 30;
    c.fillStyle = '#f7fcff';
    c.beginPath(); c.moveTo(x0 - hw * 0.52, y - 9 * S); c.lineTo(x0 + hw * 0.52, y - 9 * S); c.lineTo(x0 + hw * 0.34, y + 7 * S); c.lineTo(x0 - hw * 0.34, y + 7 * S); c.closePath(); c.fill();
    c.strokeStyle = '#9bcddd'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#8fdcf5'; c.beginPath(); c.moveTo(x0 - hw * 0.44, y - 3 * S); c.lineTo(x0 + hw * 0.44, y - 3 * S); c.lineTo(x0 + hw * 0.38, y + 1 * S); c.lineTo(x0 - hw * 0.38, y + 1 * S); c.closePath(); c.fill();
    c.fillStyle = '#eaf6fc'; c.beginPath(); c.moveTo(x0 - 1 * S, y - 9 * S); c.lineTo(x0 + 2 * S, y - 28 * S); c.lineTo(x0 + 15 * S, y - 9 * S); c.closePath(); c.fill();
    c.strokeStyle = '#9bcddd'; c.lineWidth = 1.1; c.stroke();
  } else if (bi === 1) {
    /* 나무 뗏목 */
    topH = 16;
    c.fillStyle = '#80552d'; c.beginPath(); c.roundRect(x0 - hw * 0.5, y - 7 * S, hw, hh, 4 * S); c.fill();
    c.strokeStyle = '#4f3014'; c.lineWidth = 1.3; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x0 - hw * 0.5 + i * hw / 4, y - 6 * S); c.lineTo(x0 - hw * 0.5 + i * hw / 4, y + 7 * S); c.stroke(); }
    c.fillStyle = '#c9985c'; c.beginPath(); c.roundRect(x0 - hw * 0.5, y - 9 * S, hw, 4 * S, 2 * S); c.fill();
    c.fillStyle = '#e9d5a8'; c.fillRect(x0 - hw * 0.28, y - 8 * S, 2.2 * S, hh - 1 * S); c.fillRect(x0 + hw * 0.26, y - 8 * S, 2.2 * S, hh - 1 * S);
  } else if (bi === 2) {
    /* 낡은 통통배 */
    topH = 26;
    c.fillStyle = '#9c6a3a';
    c.beginPath(); c.moveTo(x0 - hw * 0.46, y - 10 * S); c.lineTo(x0 + hw * 0.46, y - 10 * S); c.lineTo(x0 + hw * 0.36, y + 7 * S); c.quadraticCurveTo(x0, y + 13 * S, x0 - hw * 0.36, y + 7 * S); c.closePath(); c.fill();
    c.strokeStyle = '#5e3c1d'; c.lineWidth = 1.1; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x0 + i * hw * 0.22, y - 9 * S); c.lineTo(x0 + i * hw * 0.18, y + 8 * S); c.stroke(); }
    c.fillStyle = '#c58c4f'; c.beginPath(); c.roundRect(x0 - hw * 0.5, y - 15 * S, hw, 5.5 * S, 2.5 * S); c.fill();
    c.strokeStyle = '#e6edf2'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x0 - hw * 0.08, y - 15 * S); c.lineTo(x0 - hw * 0.08, y - 26 * S); c.stroke();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.08, y - 26 * S); c.lineTo(x0 + hw * 0.16, y - 22 * S); c.lineTo(x0 - hw * 0.08, y - 18 * S); c.closePath(); c.fill();
  } else if (bi === 3) {
    /* 고무보트 */
    topH = 19;
    c.lineCap = 'round';
    c.strokeStyle = '#3c4f5e'; c.lineWidth = 8 * S; c.beginPath(); c.moveTo(x0 - hw * 0.44, y - 4 * S); c.quadraticCurveTo(x0, y + 10 * S, x0 + hw * 0.44, y - 4 * S); c.stroke();
    c.strokeStyle = col; c.lineWidth = 2.4 * S; c.beginPath(); c.moveTo(x0 - hw * 0.44, y - 4 * S); c.quadraticCurveTo(x0, y + 10 * S, x0 + hw * 0.44, y - 4 * S); c.stroke();
    c.fillStyle = '#26323c'; c.beginPath(); c.ellipse(x0, y - 2 * S, hw * 0.34, 4 * S, 0, 0, 7); c.fill();
    c.fillStyle = '#1f2a33'; c.beginPath(); c.roundRect(x0 + hw * 0.42, y - 11 * S, 6 * S, 14 * S, 2 * S); c.fill();
    c.fillStyle = '#d7e6ee'; c.beginPath(); c.roundRect(x0 + hw * 0.44, y - 14 * S, 5 * S, 4 * S, 1.5 * S); c.fill();
    c.strokeStyle = '#c5d5e0'; c.lineWidth = 1.6 * S; c.beginPath(); c.moveTo(x0 - hw * 0.1, y - 5 * S); c.lineTo(x0 - hw * 0.1, y - 18 * S); c.stroke();
  } else if (bi === 4) {
    /* 행복한 어선 */
    topH = 34;
    c.fillStyle = '#e6edf2';
    c.beginPath(); c.moveTo(x0 - hw * 0.5, y - 8 * S); c.lineTo(x0 + hw * 0.45, y - 8 * S); c.lineTo(x0 + hw * 0.58, y + 1 * S); c.quadraticCurveTo(x0 + hw * 0.3, y + 10 * S, x0 - hw * 0.34, y + 9 * S); c.quadraticCurveTo(x0 - hw * 0.52, y + 3 * S, x0 - hw * 0.5, y - 8 * S); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.46, y + 1 * S); c.lineTo(x0 + hw * 0.5, y + 1 * S); c.lineTo(x0 + hw * 0.36, y + 6 * S); c.lineTo(x0 - hw * 0.32, y + 6 * S); c.closePath(); c.fill();
    c.fillStyle = '#d7e6ee'; c.beginPath(); c.roundRect(x0 - hw * 0.16, y - 19 * S, hw * 0.34, 12 * S, 3 * S); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(x0 - hw * 0.11, y - 16 * S, hw * 0.16, 6 * S, 2 * S); c.fill();
    c.strokeStyle = '#d7e6ee'; c.lineWidth = 2 * S; c.beginPath(); c.moveTo(x0 - hw * 0.16, y - 19 * S); c.lineTo(x0 - hw * 0.16, y - 33 * S); c.stroke();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.16, y - 33 * S); c.lineTo(x0 + hw * 0.1, y - 29 * S); c.lineTo(x0 - hw * 0.16, y - 24 * S); c.closePath(); c.fill();
  } else if (bi === 5) {
    /* 고속 모터보트 */
    topH = 20;
    c.fillStyle = '#132a3a';
    c.beginPath(); c.moveTo(x0 - hw * 0.5, y - 10 * S); c.lineTo(x0 + hw * 0.42, y - 10 * S); c.lineTo(x0 + hw * 0.62, y - 1 * S); c.quadraticCurveTo(x0 + hw * 0.3, y + 9 * S, x0 - hw * 0.26, y + 8 * S); c.quadraticCurveTo(x0 - hw * 0.5, y + 4 * S, x0 - hw * 0.5, y - 10 * S); c.closePath(); c.fill();
    c.strokeStyle = col; c.lineWidth = 3 * S; c.beginPath(); c.moveTo(x0 - hw * 0.44, y - 3 * S); c.lineTo(x0 + hw * 0.56, y - 3 * S); c.stroke();
    c.fillStyle = 'rgba(160,240,255,.85)'; c.beginPath(); c.moveTo(x0 + hw * 0.02, y - 10 * S); c.lineTo(x0 + hw * 0.13, y - 18 * S); c.lineTo(x0 + hw * 0.27, y - 10 * S); c.closePath(); c.fill();
    c.fillStyle = '#e6edf2'; c.beginPath(); c.roundRect(x0 - hw * 0.18, y - 15 * S, hw * 0.2, 6 * S, 2 * S); c.fill();
    c.strokeStyle = 'rgba(220,250,255,.6)'; c.lineWidth = 1.2;
    for (let k = 0; k < 2; k++) { const ph = (t * 2.2 + k * 0.5) % 1; c.globalAlpha = (1 - ph) * 0.7; c.beginPath(); c.moveTo(x0 - hw * 0.52 - ph * 16 * S, y + 4 * S + ph * 3 * S); c.lineTo(x0 - hw * 0.72 - ph * 22 * S, y + 2 * S - ph * 4 * S); c.stroke(); }
    c.globalAlpha = 1;
  } else if (bi === 6) {
    /* 고급 요트 */
    topH = 47;
    c.fillStyle = '#f3f9fc';
    c.beginPath(); c.moveTo(x0 - hw * 0.52, y - 9 * S); c.lineTo(x0 + hw * 0.5, y - 9 * S); c.lineTo(x0 + hw * 0.64, y + 1 * S); c.quadraticCurveTo(x0 + hw * 0.3, y + 11 * S, x0 - hw * 0.36, y + 10 * S); c.quadraticCurveTo(x0 - hw * 0.56, y + 3 * S, x0 - hw * 0.52, y - 9 * S); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(x0 - hw * 0.48, y); c.lineTo(x0 + hw * 0.56, y); c.lineTo(x0 + hw * 0.4, y + 5 * S); c.lineTo(x0 - hw * 0.34, y + 5 * S); c.closePath(); c.fill();
    c.fillStyle = '#e3eff5'; c.beginPath(); c.roundRect(x0 - hw * 0.26, y - 25 * S, hw * 0.6, 16 * S, 4 * S); c.fill();
    c.fillStyle = '#7fd8f5'; for (let i = 0; i < 3; i++) c.fillRect(x0 - hw * 0.2 + i * hw * 0.18, y - 21 * S, hw * 0.12, 5 * S);
    c.fillStyle = '#f8fcff'; c.beginPath(); c.roundRect(x0 - hw * 0.04, y - 36 * S, hw * 0.34, 11 * S, 3 * S); c.fill();
    c.fillStyle = '#7fd8f5'; c.fillRect(x0 + hw * 0.02, y - 33 * S, hw * 0.1, 4 * S); c.fillRect(x0 + hw * 0.16, y - 33 * S, hw * 0.1, 4 * S);
    c.strokeStyle = '#d7e6ee'; c.lineWidth = 1.8 * S; c.beginPath(); c.moveTo(x0 + hw * 0.1, y - 36 * S); c.lineTo(x0 + hw * 0.1, y - 44 * S); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x0 + hw * 0.1, y - 44 * S, 2 * S, 0, 7); c.fill();
  } else if (bi === 7) {
    /* 심해 탐사선 */
    topH = 31;
    c.fillStyle = '#173447'; c.beginPath(); c.roundRect(x0 - hw * 0.5, y - 7 * S, hw, 16 * S, 8 * S); c.fill();
    c.fillStyle = col; c.beginPath(); c.roundRect(x0 - hw * 0.4, y - 1 * S, hw * 0.8, 4 * S, 2 * S); c.fill();
    c.fillStyle = '#2f6685'; c.beginPath(); c.roundRect(x0 - hw * 0.14, y - 20 * S, hw * 0.32, 15 * S, 6 * S); c.fill();
    c.fillStyle = '#bfefff'; c.beginPath(); c.arc(x0 + hw * 0.02, y - 12 * S, 4.2 * S, 0, 7); c.fill();
    c.strokeStyle = '#7fe3ff'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x0 - hw * 0.02, y - 20 * S); c.lineTo(x0 - hw * 0.02, y - 28 * S); c.stroke();
    c.fillStyle = '#ffe89a'; c.beginPath(); c.arc(x0 - hw * 0.02, y - 29 * S, 2.4 * S, 0, 7); c.fill();
    const gl = c.createRadialGradient(x0 - hw * 0.02, y - 29 * S, 1, x0 - hw * 0.02, y - 29 * S, 15 * S); gl.addColorStop(0, 'rgba(255,232,154,.45)'); gl.addColorStop(1, 'rgba(255,232,154,0)');
    c.fillStyle = gl; c.beginPath(); c.arc(x0 - hw * 0.02, y - 29 * S, 15 * S, 0, 7); c.fill();
    c.fillStyle = '#b9f3ff'; c.beginPath(); c.arc(x0 - hw * 0.28, y + 2 * S, 2.4 * S, 0, 7); c.fill(); c.beginPath(); c.arc(x0 + hw * 0.26, y + 2 * S, 2.4 * S, 0, 7); c.fill();
  } else if (bi === 8) {
    /* 황금 크루즈 */
    topH = 48;
    c.save(); c.shadowColor = '#ffd166'; c.shadowBlur = 14 * S;
    const grad = c.createLinearGradient(0, y - 12 * S, 0, y + 12 * S); grad.addColorStop(0, '#ffe08a'); grad.addColorStop(.5, '#e2a62c'); grad.addColorStop(1, '#8f5c12');
    c.fillStyle = grad;
    c.beginPath(); c.moveTo(x0 - hw * 0.54, y - 10 * S); c.lineTo(x0 + hw * 0.52, y - 10 * S); c.lineTo(x0 + hw * 0.66, y + 2 * S); c.quadraticCurveTo(x0 + hw * 0.32, y + 12 * S, x0 - hw * 0.38, y + 11 * S); c.quadraticCurveTo(x0 - hw * 0.58, y + 3 * S, x0 - hw * 0.54, y - 10 * S); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = '#fff1bf'; c.beginPath(); c.roundRect(x0 - hw * 0.36, y - 26 * S, hw * 0.72, 17 * S, 4 * S); c.fill();
    c.beginPath(); c.roundRect(x0 - hw * 0.22, y - 36 * S, hw * 0.5, 11 * S, 4 * S); c.fill();
    c.beginPath(); c.roundRect(x0 - hw * 0.08, y - 44 * S, hw * 0.26, 9 * S, 3 * S); c.fill();
    c.fillStyle = '#1b4f75'; for (let i = 0; i < 5; i++) c.fillRect(x0 - hw * 0.32 + i * hw * 0.13, y - 22 * S, hw * 0.08, 5 * S);
    for (let i = 0; i < 3; i++) c.fillRect(x0 - hw * 0.18 + i * hw * 0.14, y - 33 * S, hw * 0.08, 4 * S);
    c.fillStyle = '#d94a4a'; c.beginPath(); c.roundRect(x0 - hw * 0.02, y - 48 * S, hw * 0.12, 7 * S, 2 * S); c.fill();
    c.fillStyle = '#ffd166'; c.beginPath(); c.roundRect(x0 - hw * 0.02, y - 45 * S, hw * 0.12, 2 * S, 1 * S); c.fill();
    for (let i = 0; i < 3; i++) { const a = t * 1.6 + i * 2.1; const sx = x0 + Math.cos(a) * hw * 0.7, sy = y - 24 * S + Math.sin(a) * 16 * S; c.fillStyle = 'rgba(255,240,180,' + (0.5 + 0.4 * Math.sin(t * 4 + i)) + ')'; c.beginPath(); c.arc(sx, sy, 1.8 * S, 0, 7); c.fill(); }
  } else if (bi === 9) {
    /* 우주 전함 */
    topH = 40;
    c.fillStyle = '#0f2738';
    c.beginPath(); c.moveTo(x0 - hw * 0.56, y - 4 * S); c.lineTo(x0 - hw * 0.3, y - 14 * S); c.lineTo(x0 + hw * 0.18, y - 14 * S); c.lineTo(x0 + hw * 0.64, y - 2 * S); c.lineTo(x0 + hw * 0.16, y + 11 * S); c.lineTo(x0 - hw * 0.46, y + 9 * S); c.closePath(); c.fill();
    c.strokeStyle = '#7df9ff'; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = col; c.beginPath(); c.roundRect(x0 - hw * 0.16, y - 22 * S, hw * 0.3, 9 * S, 3 * S); c.fill();
    c.strokeStyle = '#c7f6ff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x0 + hw * 0.12, y - 20 * S); c.lineTo(x0 + hw * 0.36, y - 24 * S); c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.roundRect(x0 - hw * 0.34, y - 16 * S, hw * 0.12, 5 * S, 2 * S); c.fill(); c.beginPath(); c.roundRect(x0 + hw * 0.06, y - 17 * S, hw * 0.12, 5 * S, 2 * S); c.fill();
    const fl = 0.7 + 0.3 * Math.sin(t * 12);
    const eg = c.createLinearGradient(x0 - hw * 0.56, y, x0 - hw * 0.56 - 16 * S * fl, y); eg.addColorStop(0, 'rgba(125,249,255,.95)'); eg.addColorStop(.6, 'rgba(120,140,255,.6)'); eg.addColorStop(1, 'rgba(120,140,255,0)');
    c.fillStyle = eg; c.beginPath(); c.moveTo(x0 - hw * 0.54, y - 3 * S); c.lineTo(x0 - hw * 0.54 - 16 * S * fl, y + 1 * S); c.lineTo(x0 - hw * 0.54, y + 6 * S); c.closePath(); c.fill();
    for (let i = 0; i < 2; i++) { c.fillStyle = 'rgba(200,250,255,' + (0.4 + 0.4 * Math.sin(t * 5 + i)) + ')'; c.beginPath(); c.arc(x0 + (i ? 1 : -1) * hw * 0.5, y - (26 + i * 6) * S, 1.6 * S, 0, 7); c.fill(); }
  } else {
    /* 오메가 노아 */
    topH = 46;
    c.save(); c.globalCompositeOperation = 'lighter';
    const hg = c.createRadialGradient(x0, y - 18 * S, 2, x0, y - 18 * S, hw * 1.15); hg.addColorStop(0, 'rgba(255,220,140,.34)'); hg.addColorStop(.5, 'rgba(160,120,255,.2)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = hg; c.beginPath(); c.arc(x0, y - 18 * S, hw * 1.15, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#141033';
    c.beginPath(); c.moveTo(x0 - hw * 0.58, y - 8 * S); c.lineTo(x0 + hw * 0.54, y - 8 * S); c.lineTo(x0 + hw * 0.68, y + 3 * S); c.quadraticCurveTo(x0 + hw * 0.34, y + 13 * S, x0 - hw * 0.4, y + 12 * S); c.quadraticCurveTo(x0 - hw * 0.62, y + 4 * S, x0 - hw * 0.58, y - 8 * S); c.closePath(); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 1.8; c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.roundRect(x0 - hw * 0.46, y - 1 * S, hw * 0.9, 4 * S, 2 * S); c.fill();
    c.fillStyle = '#2a2260'; c.beginPath(); c.roundRect(x0 - hw * 0.34, y - 20 * S, hw * 0.66, 12 * S, 4 * S); c.fill();
    c.strokeStyle = '#b48cff'; c.lineWidth = 1.4; c.stroke();
    c.fillStyle = '#231a52'; c.beginPath(); c.roundRect(x0 - hw * 0.2, y - 31 * S, hw * 0.42, 12 * S, 4 * S); c.fill();
    c.fillStyle = '#ffe08a'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x0 - hw * 0.26 + i * hw * 0.15, y - 14 * S, 2.2 * S, 0, 7); c.fill(); }
    c.fillStyle = '#7df9ff'; c.beginPath(); c.moveTo(x0 + hw * 0.02, y - 34 * S); c.lineTo(x0 + hw * 0.09, y - 44 * S); c.lineTo(x0 + hw * 0.16, y - 34 * S); c.closePath(); c.fill();
    c.fillStyle = '#ff7ad9'; c.beginPath(); c.arc(x0 + hw * 0.09, y - 45 * S, 2.4 * S, 0, 7); c.fill();
    c.strokeStyle = 'hsl(' + ((t * 40) % 360) + ',100%,72%)'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(x0 + hw * 0.09, y - 45 * S, 12 * S, 4.5 * S, 0, 0, 7); c.stroke();
    for (let i = 0; i < 3; i++) { const a = t * 1.2 + i * 2.1; c.fillStyle = 'rgba(255,240,200,' + (0.5 + 0.4 * Math.sin(t * 4 + i)) + ')'; c.beginPath(); c.arc(x0 + Math.cos(a) * hw * 0.75, y - 20 * S + Math.sin(a) * 16 * S, 1.6 * S, 0, 7); c.fill(); }
  }
  c.restore();
  return { hw: hw, topH: topH };
}

function drawRodBody(c, x0, y, hw, bi, ri, S, chargeBack, now, isMe) {
  const t = now / 1000;
  const rod = RODS[clamp(ri || 0, 0, RODS.length - 1)];
  const rodTop = (bi >= 9 ? 44 : bi >= 8 ? 42 : bi >= 6 ? 36 : bi >= 3 ? 30 : 25) * S;
  const tipX = x0 + hw * 0.34 * 0.9;
  const tipY = y - rodTop;
  const rodTip = { x: tipX + 15 * S + chargeBack, y: tipY - 14 * S };
  c.save();
  c.lineCap = 'round';
  if (rod.glow) {
    const auraCol = rod.rainbow ? ('hsl(' + ((t * 70) % 360) + ',100%,70%)') : rod.col;
    const g = c.createRadialGradient(rodTip.x, rodTip.y, 1, rodTip.x, rodTip.y, 13 * S);
    g.addColorStop(0, dsfHexA(auraCol, 0.34)); g.addColorStop(1, dsfHexA(auraCol, 0));
    c.fillStyle = g; c.beginPath(); c.arc(rodTip.x, rodTip.y, 13 * S, 0, 7); c.fill();
    for (let k = 0; k < 3; k++) {
      const a = t * 2 + k * 2.1;
      c.fillStyle = auraCol; c.globalAlpha = 0.8;
      c.beginPath(); c.arc(rodTip.x + Math.cos(a) * (9 + k * 3) * S, rodTip.y + Math.sin(a) * (7 + k * 2) * S, 1.5 * S, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }
  c.strokeStyle = rod.rainbow ? ('hsl(' + ((t * 70) % 360) + ',100%,70%)') : rod.col;
  c.lineWidth = 2.3 * S;
  if (rod.glow) { c.shadowColor = rod.col; c.shadowBlur = 10; }
  c.beginPath();
  c.moveTo(x0 + hw * 0.12, y - 8 * S);
  c.quadraticCurveTo(x0 + hw * 0.26 + chargeBack * 0.4, y - 21 * S, rodTip.x, rodTip.y);
  c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = isMe ? '#ffd166' : rod.col;
  c.beginPath(); c.arc(x0 + hw * 0.12, y - 8 * S, 2.6 * S, 0, 7); c.fill();
  c.restore();
  return { tipX: rodTip.x, tipY: rodTip.y };
}

/* ---------------- 바다 위 배 + 낚싯대 (dsf_04의 기존 drawBoat 대체) ---------------- */
function drawBoat(c, p, idx, total, now) {
  const W = VIEW.W, t = now / 1000;
  const x0 = getLaneX(idx, total);
  const surf = VIEW.SURF;
  const bob = Math.sin(t * 1.45 + idx * 1.7) * 2.2;
  const y = surf + bob;
  const bi = clamp(p.boat != null ? p.boat : legacyBoatIdx(p.boatLv), 0, BOATS.length - 1);
  const ri = clamp(p.rod != null ? p.rod : 0, 0, RODS.length - 1);
  const scale = (W < 400 ? 0.92 : W < 640 ? 0.98 : 1.18);
  const col = p.color || '#5de4ff';
  const hullW = (44 + bi * 2.2) * scale;
  c.save();
  /* 물결 그림자 */
  const rip = c.createRadialGradient(x0, y + 5, 2, x0, y + 5, hullW * 0.95);
  rip.addColorStop(0, 'rgba(0,10,22,.42)'); rip.addColorStop(1, 'rgba(0,10,22,0)');
  c.fillStyle = rip; c.beginPath(); c.ellipse(x0, y + 5, hullW * 0.95, 8, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(225,250,255,.5)'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x0, y + 4, hullW * 0.8 + Math.sin(t * 2 + idx) * 3, 4.5, 0, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(225,250,255,.22)'; c.beginPath(); c.ellipse(x0, y + 6, hullW * 1.05 + Math.cos(t * 1.7 + idx) * 3, 6.5, 0, 0, 7); c.stroke();
  const bodyRes = drawBoatBody(c, x0, y, bi, scale, col, now, !!p.isMe);
  const chargeBack = (p.isMe && GAME.phase === 'charging') ? -GAME.charge * 14 : 0;
  const rodRes = drawRodBody(c, x0, y, bodyRes.hw, bi, ri, scale, chargeBack, now, !!p.isMe);
  /* 이름표 */
  const label = (p.isMe ? '★ ' : '') + (p.isAI ? '🤖 ' : '') + (p.name || '어부');
  c.font = (W < 640 ? '10px' : '12px') + ' Jua, sans-serif';
  const tw = Math.min(c.measureText(label).width + 16, W * 0.32);
  const off = Math.min(46, Math.max(34, bodyRes.topH + 10));
  const py = y - off * Math.min(1, scale + 0.08);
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
  return { x: x0, tipX: rodRes.tipX, tipY: rodRes.tipY, y: y };
}

/* ---------------- 줄 색상 — 장착 낚싯대 색/오라 반영 ---------------- */
function rodLineStyle(c, ri, danger, mode, x1, y1, x2, y2, now) {
  if (danger) return 'rgba(255,95,110,.95)';
  const rod = RODS[clamp(ri || 0, 0, RODS.length - 1)];
  if (rod.rainbow) {
    const g = c.createLinearGradient(x1, y1, x2, y2);
    const h = (now / 8) % 360;
    g.addColorStop(0, 'hsl(' + h + ',100%,72%)');
    g.addColorStop(.5, 'hsl(' + ((h + 120) % 360) + ',100%,72%)');
    g.addColorStop(1, 'hsl(' + ((h + 240) % 360) + ',100%,72%)');
    return g;
  }
  return rod.line;
}

/* ---------------- 줄과 미끼 (dsf_04의 기존 drawLineAndLure 대체 · 낚싯대 줄 색 반영) ---------------- */
function drawLineAndLure(c, p, boatPos, idx, total, now) {
  const t = now / 1000;
  const W = VIEW.W;
  const mode = p.mode;
  if (!['sinking', 'waiting', 'bite', 'fight', 'boss'].includes(mode)) return;
  const isBoss = mode === 'boss';
  const isMine = p.isMe;
  const ri = clamp(p.rod != null ? p.rod : 0, 0, RODS.length - 1);
  const rod = RODS[ri];
  const depth = isBoss ? BOSS_DEPTH : p.depth;
  let lx, ly;
  if (isBoss) { const bp = getBossPoint(idx, total); lx = bp.x; ly = bp.y; }
  else {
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
  c.strokeStyle = rodLineStyle(c, ri, danger, mode, tip.x, tip.y, lx, ly, now);
  c.lineWidth = mode === 'fight' || isBoss ? 2 : 1.3;
  if (danger) { c.shadowColor = '#ff4d63'; c.shadowBlur = 9; }
  else if (rod.glow) { c.shadowColor = rod.col; c.shadowBlur = 6; }
  c.stroke(); c.shadowBlur = 0;
  c.restore();
  /* 찌/미끼 */
  const bobX = mode === 'bite' ? Math.sin(t * 35) * 4.5 : (mode === 'waiting' ? Math.sin(t * 2.2) * 2 : 0);
  const ax = lx + bobX;
  c.save();
  if (mode === 'sinking' || mode === 'waiting' || mode === 'bite') {
    c.shadowColor = rod.glow ? rod.col : '#9cecff'; c.shadowBlur = 12;
    c.fillStyle = '#e9fbff'; c.beginPath(); c.arc(ax, ly, mode === 'bite' ? 5.5 : 4.2, 0, 7); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(220,250,255,.8)'; c.lineWidth = 1.4; c.beginPath(); c.arc(ax, ly + 6, 3.2, 0.2, Math.PI - 0.2); c.stroke();
    c.strokeStyle = 'rgba(230,250,255,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(ax, ly - 5); c.lineTo(ax - 3, ly - 10); c.lineTo(ax + 2, ly - 12); c.stroke();
    if (mode === 'waiting' || mode === 'bite') {
      const sp = isMine && GAME.pendingFish ? GAME.pendingFish.sp : (p.fishId ? FISH_MAP[p.fishId] : null);
      if (sp) {
        const vis = isMine ? approachPoint(now) : { x: ax - 26, y: ly + 3 + Math.sin(t * 2.6 + idx) * 3, flip: false, rot: Math.sin(t * 1.8) * 0.06, wig: Math.sin(t * 4.2 + idx) * 0.08, e: 1 };
        const prog = vis.e != null ? vis.e : 1;
        const sz = (W < 640 ? 58 : 72) * (0.84 + 0.16 * prog) * (sp.rarity === 'boss' || isDivinePlus(sp.rarity) ? 1.22 : sp.rarity === 'mythic' ? 1.12 : sp.rarity === 'legendary' ? 1.05 : 1) * (modeOn('giant') ? 1.5 : 1);
        const fx = isMine ? vis.x + (ax - lx) : vis.x;
        const fy = vis.y + Math.sin(t * 3.1 + idx) * (mode === 'bite' ? 2.2 : 0);
        drawCreature(c, sp.shape, sz, sp, { x: fx, y: fy, flip: vis.flip, rot: vis.rot || 0, wig: vis.wig, glow: true, glowPx: 12, glowColor: rarityMeta(sp.rarity).color, alpha: mode === 'bite' ? 1 : 0.9 });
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
      c.strokeStyle = danger ? 'rgba(255,80,100,.8)' : 'rgba(255,215,102,.55)'; c.lineWidth = 2; c.beginPath(); c.arc(ax, ly, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (clamp(tension, 0, 100) / 100)); c.stroke();
    }
    c.fillStyle = '#e9fbff'; c.beginPath(); c.arc(ax, ly, 3.4, 0, 7); c.fill();
  } else if (isBoss) {
    c.shadowColor = '#ffd166'; c.shadowBlur = 12; c.fillStyle = '#ffe39a'; c.beginPath(); c.arc(lx, ly, 4.6, 0, 7); c.fill(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,225,150,.8)'; c.lineWidth = 1.4; c.beginPath(); c.arc(lx, ly + 6, 3.4, 0.2, Math.PI - 0.2); c.stroke();
  }
  c.restore();
}

/* ---------------- 상점 썸네일 미리보기 ---------------- */
function drawShopPreviewBg(c, w, h, accent) {
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0d3a5a'); bg.addColorStop(.55, '#082339'); bg.addColorStop(1, '#04101c');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const gl = c.createRadialGradient(w * 0.5, h * 0.35, 2, w * 0.5, h * 0.35, w * 0.6);
  gl.addColorStop(0, dsfHexA(accent || '#5de4ff', 0.22)); gl.addColorStop(1, dsfHexA(accent || '#5de4ff', 0));
  c.fillStyle = gl; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {
    const sx = (i * 73 + 17) % w, sy = (i * 41 + 9) % (h * 0.55);
    c.fillStyle = 'rgba(200,240,255,' + (0.12 + (i % 3) * 0.08) + ')';
    c.beginPath(); c.arc(sx, sy, 1 + (i % 2) * 0.6, 0, 7); c.fill();
  }
  const surfY = Math.round(h * 0.68);
  c.fillStyle = 'rgba(93,228,255,.14)'; c.fillRect(0, surfY, w, h - surfY);
  c.strokeStyle = 'rgba(170,240,255,.55)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, surfY); c.lineTo(w, surfY); c.stroke();
  c.strokeStyle = 'rgba(170,240,255,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w * 0.08, surfY + 9); c.lineTo(w * 0.92, surfY + 9); c.stroke();
  return surfY;
}
function drawBoatPreview(cv, idx) {
  const c = cv.getContext('2d'); const w = cv.width, h = cv.height;
  c.clearRect(0, 0, w, h);
  const b = BOATS[clamp(idx, 0, BOATS.length - 1)];
  const accent = idx >= 10 ? '#ff7ad9' : idx >= 9 ? '#7df9ff' : idx >= 8 ? '#ffd166' : idx >= 6 ? '#8be9ff' : '#5de4ff';
  const surfY = drawShopPreviewBg(c, w, h, accent);
  const S = 1.18;
  const x0 = w * 0.5, y = surfY + 5;
  const res = drawBoatBody(c, x0, y, idx, S, accent, performance.now(), false);
  drawRodBody(c, x0, y, res.hw, idx, Math.min(RODS.length - 1, Math.max(0, idx)), S, 0, performance.now(), false);
}
function drawRodPreview(cv, idx) {
  const c = cv.getContext('2d'); const w = cv.width, h = cv.height;
  c.clearRect(0, 0, w, h);
  const r = RODS[clamp(idx, 0, RODS.length - 1)];
  const surfY = drawShopPreviewBg(c, w, h, r.col);
  const S = 1.35;
  const bi = clamp(Math.round(idx / 2) + 2, 0, 5); /* 미리보기용 작은 배 */
  const x0 = w * 0.44, y = surfY + 4;
  const res = drawBoatBody(c, x0, y, bi, S * 0.86, '#5de4ff', performance.now(), false);
  /* 낚싯대를 크게 강조해서 그려요 */
  const t = performance.now() / 1000;
  const tipX = x0 + res.hw * 0.3, tipY = y - 16 * S;
  const rodTip = { x: Math.min(w - 16, x0 + res.hw * 0.9 + 34), y: Math.max(18, surfY - 88) };
  c.save(); c.lineCap = 'round';
  if (r.glow) {
    const auraCol = r.rainbow ? ('hsl(' + ((t * 70) % 360) + ',100%,70%)') : r.col;
    const g = c.createRadialGradient(rodTip.x, rodTip.y, 1, rodTip.x, rodTip.y, 30);
    g.addColorStop(0, dsfHexA(auraCol, 0.6)); g.addColorStop(1, dsfHexA(auraCol, 0));
    c.fillStyle = g; c.beginPath(); c.arc(rodTip.x, rodTip.y, 30, 0, 7); c.fill();
  }
  c.strokeStyle = r.rainbow ? ('hsl(' + ((t * 70) % 360) + ',100%,70%)') : r.col;
  c.lineWidth = 4.2;
  if (r.glow) { c.shadowColor = r.col; c.shadowBlur = 14; }
  c.beginPath(); c.moveTo(tipX, tipY); c.quadraticCurveTo(x0 + res.hw * 0.72, surfY - 58, rodTip.x, rodTip.y); c.stroke();
  c.shadowBlur = 0;
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(tipX, tipY, 4.2, 0, 7); c.fill();
  /* 줄이 살짝 늘어진 미리보기 */
  c.strokeStyle = r.rainbow ? ('hsl(' + ((t * 60 + 90) % 360) + ',100%,74%)') : r.line;
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(rodTip.x, rodTip.y); c.quadraticCurveTo(rodTip.x + 8, surfY + 10, rodTip.x - 12, Math.min(h - 12, surfY + 34)); c.stroke();
  c.restore();
}

/* 상점이 열릴 때 탭 상태 보장 */
(function ensureShopTab() { try { if (typeof UI !== 'undefined' && !UI.shopTab) UI.shopTab = 'upg'; } catch (e) {} })();

/* ---------------- HUD 코인 표시: 큰 금액은 만/억/조로 짧게 + 배지 밖으로 넘치지 않게 자동 축소 ---------------- */
function coinShortText(n) {
  if (ABUSE.infiniteCoins) return '∞';
  n = Math.max(0, Number(n) || 0);
  if (n < 100000) return fmt(n);
  if (n < 100000000) return (Math.round(n / 1000) / 10) + '만';
  if (n < 1000000000000) return (Math.round(n / 10000000) / 10) + '억';
  if (n < 10000000000000000) return (Math.round(n / 10000000000) / 100) + '조';
  return fmt(Math.round(n / 1000000000000)) + '조';
}
(function wrapHudCoinFit() {
  if (typeof updateHUD !== 'function' || updateHUD.__v32fit) return;
  const orig = updateHUD;
  updateHUD = function () {
    orig.apply(this, arguments);
    try {
      const b = $('coinValue'), pill = $('coinPill'); if (!b || !pill) return;
      b.textContent = coinShortText(state.coins);
      b.style.fontSize = '';
      const avail = pill.clientWidth - 34;
      const w = b.scrollWidth;
      if (avail > 0 && w > avail) {
        const base = parseFloat(getComputedStyle(b).fontSize) || 13.5;
        b.style.fontSize = Math.max(9, Math.floor(base * avail / w * 10) / 10) + 'px';
      }
    } catch (e) {}
  };
  updateHUD.__v32fit = true;
})();

/* ============================================================
   v3.4 운영 확장 (☢ 핵 패널 전용)
   - 🛠️ 라이트 전체 탭: 라이트 패널 기능을 핵 패널 안에서 그대로 사용
   - ⏱ 부스트 지속 시간 / 모드 지속 시간 (타이머·자동 OFF·남은 시간 배지)
   - 💾 이벤트 상태 localStorage 미러(dsf_event_state_v1) — 새로고침 즉시 복원
   - ⏹ 이벤트 종료 시각이 되면 자동 종료 · 남은 시간 HUD 갱신
   ============================================================ */
const V34_DURS = [[0, '무제한'], [60, '1분'], [180, '3분'], [300, '5분'], [600, '10분'], [1800, '30분']];
function v34DurText(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  if (!sec) return '무제한';
  if (sec < 60) return sec + '초';
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return m + '분' + (s ? ' ' + s + '초' : '');
  return Math.floor(m / 60) + '시간 ' + (m % 60) + '분';
}
function v34RemainText(ms) {
  const t = Math.max(0, Math.ceil(Number(ms) / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  return m + ':' + String(s).padStart(2, '0');
}
function v34DurSecOf(prefix) {
  const dm = $(prefix + 'DurMin'), ds = $(prefix + 'DurSec');
  return clamp(Math.round((Number(dm ? dm.value : 0) || 0) * 60 + (Number(ds ? ds.value : 0) || 0)), 0, 86400);
}
function v34ActiveOf(prefix, ab) {
  if (prefix === 'boost') return !!(ab.luckMax || ab.godLine || Number(ab.sellMult) > 1 || ab.fever);
  return MODE_KEYS.some((k) => ab.modes && ab.modes[k]);
}
function v34SyncDurUI(prefix) {
  const total = v34DurSecOf(prefix);
  document.querySelectorAll('[data-v34dur^="' + prefix + ':"]').forEach((b) => b.classList.toggle('on', Number(String(b.dataset.v34dur).split(':')[1]) === total));
  const badge = $(prefix + 'TimerBadge'); if (!badge) return;
  const ab = getAbuseSnapshot();
  const active = v34ActiveOf(prefix, ab);
  const endAt = Number(ab[prefix + 'EndAt']) || 0;
  const nowS = serverNow();
  if (endAt > nowS) { badge.textContent = '⏱ 남은 시간 ' + v34RemainText(endAt - nowS); badge.classList.add('on'); }
  else if (active && total > 0) { badge.textContent = '⏱ ' + v34DurText(total) + ' 타이머 대기'; badge.classList.remove('on'); }
  else { badge.textContent = '무제한 (직접 끌 때까지 유지)'; badge.classList.remove('on'); }
}
function v34ApplyTimer(prefix) {
  const ab = getAbuseSnapshot();
  const on = v34ActiveOf(prefix, ab);
  const dur = v34DurSecOf(prefix);
  const key = prefix + 'EndAt';
  const curEnd = Number(ab[key]) || 0;
  if (on) {
    const endAt = dur > 0 ? serverNow() + dur * 1000 : 0;
    if (curEnd !== endAt) {
      const p = {}; p[key] = endAt;
      requestAbuseChange(p);
      if (dur > 0) showToast('⏱ ' + (prefix === 'boost' ? '부스트' : '모드') + ' 지속 시간 ' + v34DurText(dur) + ' — 0초가 되면 자동 OFF!', 'info');
    }
  } else if (curEnd > 0) { const p = {}; p[key] = 0; requestAbuseChange(p); }
  v34SyncDurUI(prefix);
}
function v34DurRowHTML(prefix, label, note) {
  return '<div class="hack-row" id="' + prefix + 'TimerRow">'
    + '<span class="hack-note">' + label + '</span>'
    + '<div class="seq-chips" id="' + prefix + 'DurChips">'
    + V34_DURS.map((p) => '<button type="button" class="seq-chip" data-v34dur="' + prefix + ':' + p[0] + '">' + p[1] + '</button>').join('')
    + '</div>'
    + '<input class="hack-input sched-num" id="' + prefix + 'DurMin" type="number" min="0" max="1440" value="0" aria-label="' + note + ' 분"><span class="hack-note">분</span>'
    + '<input class="hack-input sched-num" id="' + prefix + 'DurSec" type="number" min="0" max="59" value="0" aria-label="' + note + ' 초"><span class="hack-note">초</span>'
    + '<span class="hack-chip" id="' + prefix + 'TimerBadge">무제한 (직접 끌 때까지 유지)</span>'
    + '</div>';
}
function injectHackTimersUI() {
  const card = $('hackAdvCard');
  if (card && !$('boostTimerRow')) card.insertAdjacentHTML('beforeend', v34DurRowHTML('boost', '⏱ 부스트 지속 시간', '부스트 지속'));
  const modes = $('htab-modes');
  if (modes && !$('modeTimerRow')) {
    const party = $('hackPartyAll');
    const prow = party && party.closest ? party.closest('.hack-row') : null;
    const html = '<div class="hack-title">⏱ 모드 지속 시간 <small>모드를 켤 때 선택한 시간이 지나면 자동 OFF · 무제한은 직접 끌 때까지</small></div>' + v34DurRowHTML('mode', '⏱ 모드 지속 시간', '모드 지속');
    if (prow) prow.insertAdjacentHTML('beforebegin', html);
    else modes.insertAdjacentHTML('afterbegin', html);
  }
  v34SyncDurUI('boost'); v34SyncDurUI('mode');
}
document.addEventListener('click', (e) => {
  const chip = e.target && e.target.closest ? e.target.closest('[data-v34dur]') : null;
  if (chip) {
    e.preventDefault();
    const parts = String(chip.dataset.v34dur).split(':');
    const prefix = parts[0], total = Math.max(0, Number(parts[1]) || 0);
    const dm = $(prefix + 'DurMin'), ds = $(prefix + 'DurSec');
    if (dm) dm.value = Math.floor(total / 60);
    if (ds) ds.value = total % 60;
    v34SyncDurUI(prefix);
    setTimeout(() => { try { v34ApplyTimer(prefix); } catch (err) {} }, 0);
    try { Sound.ui(); } catch (err) {}
    return;
  }
  const t = e.target && e.target.closest ? e.target.closest('#hackLuckMax,#hackGodLine,#hackFever,#hackSellPresets [data-hacksell],#hackModeGrid [data-hackmode],#hackPartyAll,#hackModesOff') : null;
  if (t) {
    const isMode = !!(t.closest && t.closest('#htab-modes'));
    setTimeout(() => { try { v34ApplyTimer(isMode ? 'mode' : 'boost'); } catch (err) {} }, 0);
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'boostDurMin' || t.id === 'boostDurSec') v34SyncDurUI('boost');
  else if (t.id === 'modeDurMin' || t.id === 'modeDurSec') v34SyncDurUI('mode');
});

/* ⏹ 이벤트 자동 종료 · ⏱ 부스트/모드 타이머 만료 자동 OFF · 배지 틱 (매 프레임) */
const _v34OrigUpdateSched = window.updateEventSched;
window.updateEventSched = function (now) {
  try {
    if (typeof SCHED !== 'undefined' && SCHED && SCHED.inited) {
      const ab = getAbuseSnapshot(); const nowS = serverNow();
      if ((Number(ab.eventEndAt) || 0) > 0 && nowS >= Number(ab.eventEndAt) + 60 && !SCHED._evEndBusy) {
        SCHED._evEndBusy = true; setTimeout(() => { SCHED._evEndBusy = false; }, 2500);
        if (typeof endEventAll === 'function') endEventAll({ auto: true });
      }
      if ((Number(ab.boostEndAt) || 0) > 0 && nowS >= Number(ab.boostEndAt) + 50 && !SCHED._bEndBusy) {
        SCHED._bEndBusy = true; setTimeout(() => { SCHED._bEndBusy = false; }, 2000);
        const on = v34ActiveOf('boost', ab);
        requestAbuseChange({ luckMax: false, godLine: false, sellMult: 1, fever: '', boostEndAt: 0 });
        if (on) { showToast('⏱ 부스트 지속 시간이 끝나 자동으로 꺼졌어요! (확률 폭증 · 갓라인 · 판매 배율 · 피버 OFF)', 'info'); addFeed('⏱ <b>부스트 시간 종료</b> — 어드민 어드밴즈 자동 OFF'); }
      }
      if ((Number(ab.modeEndAt) || 0) > 0 && nowS >= Number(ab.modeEndAt) + 50 && !SCHED._mEndBusy) {
        SCHED._mEndBusy = true; setTimeout(() => { SCHED._mEndBusy = false; }, 2000);
        const on = v34ActiveOf('mode', ab);
        requestAbuseChange({ modes: normalizeModes({}), modeEndAt: 0 });
        if (on) { showToast('⏱ 모드 지속 시간이 끝나 자동으로 꺼졌어요!', 'info'); addFeed('⏱ <b>모드 시간 종료</b> — 전섭 모드 자동 OFF'); }
      }
      if (isHackOpen() && Date.now() - (SCHED._tmAt || 0) > 480) {
        SCHED._tmAt = Date.now();
        if (HACK.tab === 'power' || HACK.tab === 'modes') { v34SyncDurUI('boost'); v34SyncDurUI('mode'); }
      }
    }
  } catch (e) {}
  return _v34OrigUpdateSched.apply(this, arguments);
};

function initV34Ops() {
  try { injectHackLightTab(); } catch (e) { console.warn('[V34] light tab', e); }
  try { injectHackTimersUI(); } catch (e) { console.warn('[V34] timers', e); }
  try { restoreEventMirror(); } catch (e) { console.warn('[V34] mirror', e); }
  try { saveEventMirror(); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV34Ops);
else initV34Ops();
