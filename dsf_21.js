'use strict';
/* ============================================================
   🔐 v3.6 PIN 인증 — 라이트 PIN / 핵 PIN 완전 분리
   - 온라인(cloud): 무조건 Supabase RPC 응답으로만 패널을 연다.
   - 오프라인: 이 기기에서 마지막으로 서버 검증된 PIN의 SHA-256 해시와 비교.
   - 평문 PIN은 저장하지 않고 세션 메모리에만 둔다.
   - 라이트 PIN 변경: fishing_admin_set_pin / 핵 PIN 변경: fishing_hack_set_pin
   - 전섭 발행: fishing_admin_publish(p_scope 'light' | 'hack')
   ============================================================ */
const PIN_AUTH = {
  KEY: 'dsf_pin_verified_v1',
  hashes() { try { const o = JSON.parse(localStorage.getItem(this.KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } },
  async hash(pin) {
    const s = String(pin || '');
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return 'sha256:' + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h1 = 0x811c9dc5, h2 = 0x01000193;
      for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0; h2 = (Math.imul(h2 + s.charCodeAt(i), 2654435761) ^ (h1 >>> 7)) >>> 0; }
      return 'fnv:' + h1.toString(16) + '_' + h2.toString(16);
    }
  },
  async saveHash(scope, pin) {
    try { const o = this.hashes(); o[scope === 'hack' ? 'hack' : 'light'] = await this.hash(pin); o.at = Date.now(); localStorage.setItem(this.KEY, JSON.stringify(o)); } catch (e) {}
  },
  async matchesHash(scope, pin) {
    const stored = this.hashes()[scope === 'hack' ? 'hack' : 'light'];
    if (!stored) return null;
    return stored === await this.hash(pin);
  },
  open(target) {
    Sound.unlock();
    const modal = $('pinModal'); if (!modal) return;
    UI.pinTarget = target === 'hack' ? 'hack' : 'light';
    const hack = UI.pinTarget === 'hack';
    setText('pinTitle', hack ? '☢ 핵 관리자 인증' : '🛠️ 라이트 관리자 인증');
    setText('pinTargetSub', hack ? '☢ MEGA HACK 패널 진입 — 핵 PIN을 입력해 주세요.' : '관리자 패널 라이트 진입 — 라이트 PIN을 입력해 주세요.');
    const sheet = document.querySelector('#pinModal .pin-sheet'); if (sheet) sheet.classList.toggle('hack-pin', hack);
    $('pinInput').value = ''; $('pinError').textContent = '';
    modal.classList.add('show');
    setTimeout(() => { try { $('pinInput').focus(); } catch (e) {} }, 60);
  },
  close() { const m = $('pinModal'); if (m) m.classList.remove('show'); },
  fail(msg, inp) {
    const err = $('pinError'); if (err) err.textContent = msg;
    const sheet = document.querySelector('#pinModal .pin-sheet');
    if (sheet) { sheet.classList.remove('shake'); void sheet.offsetWidth; sheet.classList.add('shake'); }
    if (inp) { inp.value = ''; setTimeout(() => { try { inp.focus(); } catch (e) {} }, 80); }
    Sound.deny();
  },
  async ensureConnected(waitMs) {
    try { if (GLOBAL.mode === 'cloud') return true; if (typeof GLOBAL.connect === 'function') GLOBAL.connect(); } catch (e) {}
    const until = Date.now() + (waitMs || 2000);
    while (Date.now() < until) { if (GLOBAL.mode === 'cloud') return true; await new Promise((r) => setTimeout(r, 150)); }
    return GLOBAL.mode === 'cloud';
  },
  async tryServer(scope, pin) {
    const online = (typeof navigator === 'undefined' || navigator.onLine !== false);
    let cfg = { url: '', key: '' }; try { cfg = supabaseConfig(); } catch (e) {}
    if (!online || !cfg.url || !cfg.key) return { tried: false };
    if (GLOBAL.mode !== 'cloud') await this.ensureConnected(1800);
    if (GLOBAL.mode !== 'cloud' || !GLOBAL.db) return { tried: false };
    const ok = await this.verify(scope, pin);
    return { tried: true, ok: !!ok };
  },
  async submit() {
    const inp = $('pinInput'); if (!inp) return;
    const target = UI.pinTarget === 'hack' ? 'hack' : 'light';
    const pin = String(inp.value || '').trim();
    if (!/^\d{4,8}$/.test(pin)) { this.fail('PIN은 4~8자리 숫자로 입력해 주세요.', inp); return; }
    const sub = document.querySelector('#pinForm button[type=submit]'); if (sub) sub.disabled = true;
    try {
      let ok = false, offline = false;
      /* 🌐 서버를 쓸 수 있으면(cloud): 무조건 서버 RPC 응답으로만 판정 — localStorage·기본값 우회 없음 */
      const r = await this.tryServer(target, pin);
      if (r.tried) { ok = r.ok; if (ok) await this.saveHash(target, pin); }
      else {
        /* 📴 진짜 오프라인일 때만: 마지막으로 서버 검증된 PIN 해시와 비교 */
        const m = await this.matchesHash(target, pin);
        if (m === true) { ok = true; offline = true; }
        else if (m === null) { this.fail('📴 오프라인 상태예요 — 인터넷에 연결된 뒤 다시 인증해 주세요.', inp); return; }
      }
      if (!ok) { this.fail('PIN이 올바르지 않아요. (5회 틀리면 60초 동안 잠겨요)', inp); return; }
      $('pinError').textContent = '';
      if (target === 'hack') { UI.hackPin = pin; UI.pinScope = 'hack'; GLOBAL.pins.hack = pin; GLOBAL.scope = 'hack'; }
      else { UI.adminPin = pin; UI.pinScope = 'light'; GLOBAL.pins.light = pin; GLOBAL.scope = 'light'; }
      UI.adminUnlocked = true;
      this.close();
      Sound.adminHit();
      try { GLOBAL.refreshAdminStatus(); } catch (e) {}
      if (offline) showToast('📴 오프라인 — 이전에 인증된 ' + (target === 'hack' ? '핵' : '라이트') + ' PIN으로 열었어요. 전섭 발행은 연결되면 돼요.', 'warn');
      if (target === 'hack') openHackModal(); else openAdminModal();
    } finally { if (sub) sub.disabled = false; }
  },
  async verify(scope, pin) {
    const key = scope === 'hack' ? 'hack' : 'light';
    const v = String(pin || '').trim();
    if (!GLOBAL || GLOBAL.mode !== 'cloud' || !GLOBAL.db) return false;
    try {
      const { data, error } = await GLOBAL.db.rpc(key === 'hack' ? 'fishing_hack_verify' : 'fishing_admin_verify', { p_pin: v });
      const ok = !error && !!data;
      if (ok) { GLOBAL.pins[key] = v; GLOBAL.verified = true; } else if (GLOBAL.pins[key]) { GLOBAL.pins[key] = ''; }
      GLOBAL.refreshAdminStatus();
      return ok;
    } catch (e) { GLOBAL.refreshAdminStatus(); return false; }
  },
  async change(scope, oldPin, newPin) {
    const key = scope === 'hack' ? 'hack' : 'light';
    if (!GLOBAL || GLOBAL.mode !== 'cloud' || !GLOBAL.db) return { ok: false, error: 'local' };
    try {
      const { data, error } = await GLOBAL.db.rpc(key === 'hack' ? 'fishing_hack_set_pin' : 'fishing_admin_set_pin', { p_old: String(oldPin), p_new: String(newPin) });
      if (error) return { ok: false, error: error.message || error.code };
      if (data && data.ok) { GLOBAL.pins[key] = String(newPin); GLOBAL.verified = true; await this.saveHash(key, newPin); GLOBAL.refreshAdminStatus(); return { ok: true }; }
      return { ok: false, error: (data && data.error) || 'unknown' };
    } catch (e) { return { ok: false, error: 'network' }; }
  },
  async reverifyHack() {
    const pin = UI.hackPin || (GLOBAL.pins && GLOBAL.pins.hack) || '';
    if (!pin) { showToast('🔐 핵 PIN을 다시 입력해 인증해 주세요.', 'warn'); return; }
    showToast('🔐 핵 PIN 확인 중…', 'info');
    const ok = await this.verify('hack', pin);
    showToast(ok ? '✅ 핵 PIN 인증됨' : '❌ 핵 PIN이 서버와 달라요 — 패널을 다시 인증해 주세요.', ok ? 'good' : 'warn');
    if (!ok) { UI.hackPin = ''; GLOBAL.pins.hack = ''; }
    try { updateHackGlobalUI(); } catch (e) {}
  },
  injectHackPinSection() {
    const pane = $('htab-global'); if (!pane || $('hackPinApply')) return;
    const html = '<div class="hack-title">🔐 핵 PIN 변경 <small>모든 기기에 바로 적용 · 라이트 PIN과 별개(핵 PIN으로만 변경 가능)</small></div>'
      + '<div class="hack-card"><div class="hack-row">'
      + '<input id="hackPinOld" class="hack-input" type="password" inputmode="numeric" maxlength="8" placeholder="현재 핵 PIN" autocomplete="current-password">'
      + '<input id="hackPinNew" class="hack-input" type="password" inputmode="numeric" maxlength="8" placeholder="새 핵 PIN (4~8자리 숫자)" autocomplete="new-password">'
      + '<button class="hack-btn primary" id="hackPinApply" type="button">☢ 핵 PIN 변경</button>'
      + '</div><p class="hack-note" id="hackPinMsg">핵 PIN을 바꿔도 라이트 PIN은 그대로예요. 라이트 PIN으로는 핵 PIN을 바꿀 수 없어요.</p></div>';
    pane.insertAdjacentHTML('beforeend', html);
  },
  _hackBound: false,
  bindHackPinUI() {
    this.injectHackPinSection();
    if (this._hackBound || !$('hackPinApply')) return;
    this._hackBound = true;
    $('hackPinApply').addEventListener('click', async () => {
      const oldInp = $('hackPinOld'), inp = $('hackPinNew');
      const oldV = String((oldInp && oldInp.value) || '').trim();
      const v = String((inp && inp.value) || '').trim();
      if (!/^\d{4,8}$/.test(v)) { setText('hackPinMsg', '새 핵 PIN은 4~8자리 숫자로 입력해 주세요.'); showToast('새 핵 PIN은 4~8자리 숫자여야 해요.', 'warn'); return; }
      if (!/^\d{4,8}$/.test(oldV)) { setText('hackPinMsg', '현재 핵 PIN을 입력해 주세요.'); showToast('현재 핵 PIN을 입력해 주세요.', 'warn'); return; }
      if (oldV === v) { setText('hackPinMsg', '지금 쓰는 핵 PIN과 다른 새 PIN을 입력해 주세요.'); showToast('새 핵 PIN이 현재 핵 PIN과 같아요.', 'warn'); return; }
      setText('hackPinMsg', '핵 PIN 변경 중…');
      const r = await this.change('hack', oldV, v);
      if (r && r.ok) {
        UI.hackPin = v; inp.value = ''; if (oldInp) oldInp.value = '';
        setText('hackPinMsg', '✅ 핵 PIN이 변경됐어요 — 모든 기기에 바로 적용되고 라이트 PIN은 그대로예요.');
        showToast('☢ 🔐 핵 PIN을 변경했어요. 다음부터 새 핵 PIN을 사용하세요.', 'good');
        try { updateHackGlobalUI(); } catch (e) {}
      } else {
        const code = (r && r.error) || '?';
        const msg = code === 'bad_pin' ? '현재 핵 PIN이 올바르지 않아요. (라이트 PIN으로는 바꿀 수 없어요)' : code === 'locked' ? '5회 실패로 60초 잠겼어요. 잠시 후 다시 해 주세요.' : code === 'local' ? '📴 오프라인 — 인터넷 연결 후 변경할 수 있어요.' : '변경 실패 (' + code + ')';
        setText('hackPinMsg', msg); showToast('☢ 🔐 ' + msg, 'warn');
      }
    });
  }
};
try { PIN_AUTH.injectHackPinSection(); } catch (e) {}
GLOBAL.verifyAdmin = function (pin) { return PIN_AUTH.verify('light', pin); };
GLOBAL.verifyHack = function (pin) { return PIN_AUTH.verify('hack', pin); };
GLOBAL.changePin = function (oldPin, newPin) { return PIN_AUTH.change('light', oldPin, newPin); };
GLOBAL.changeHackPin = function (oldPin, newPin) { return PIN_AUTH.change('hack', oldPin, newPin); };
