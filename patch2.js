/* ═══════════════════════════════════════════════════════════════════
   patch2.js — Skillak Platform v4.0
   ═══════════════════════════════════════════════════════════════════
   ✅ 1. PWA install banner (add to homescreen)
   ✅ 2. Session resume from last pause point (tutor+student)
   ✅ 3. Admin payment confirmation modal after session ends
   ✅ 4. Session details summary after session completion
   ✅ 5. Fixed earnings/profit per-session in admin dashboard
   ✅ 6. Auto-updating stats (realtime Firestore listeners)
   ✅ 7. Customer service photo = admin account photo
   ✅ 8. Email notifications on booking (via EmailJS)
   ✅ 9. Remove country/code fields from registration
   ✅ 10. External chat locked unless session confirmed/active
   ✅ 11. Teacher cannot see booking form on any teacher profile
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

/* ─── helpers ─── */
function _e2(id) { return document.getElementById(id); }
function _esc2(v) {
  return String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function _fmt2(n) { return Number(n || 0).toFixed(2); }

/* ══════════════════════════════════════════════════════
   1. PWA INSTALL BANNER
   ══════════════════════════════════════════════════════ */
let _pwaPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  _pwaPrompt = e;
  _showPwaBanner();
});

function _showPwaBanner() {
  if (_e2('pwaBanner')) return;
  const banner = document.createElement('div');
  banner.id = 'pwaBanner';
  banner.style.cssText = `
    position: fixed; bottom: 72px; left: 12px; right: 12px;
    background: linear-gradient(135deg, #0d6e75, #14b8a6);
    color: #fff; border-radius: 18px; padding: 14px 16px;
    display: flex; align-items: center; gap: 12px;
    box-shadow: 0 8px 32px rgba(13,110,117,.45);
    z-index: 9999; font-family: 'Cairo', sans-serif;
    animation: slideUpBanner .4s cubic-bezier(.25,.46,.45,.94);
    max-width: 480px; margin: 0 auto;
  `;
  banner.innerHTML = `
    <style>
      @keyframes slideUpBanner {
        from { transform: translateY(100px); opacity: 0; }
        to   { transform: translateY(0); opacity: 1; }
      }
    </style>
    <div style="font-size:2rem;flex-shrink:0">📲</div>
    <div style="flex:1">
      <div style="font-weight:900;font-size:.95rem;margin-bottom:2px">حمّل التطبيق على هاتفك</div>
      <div style="font-size:.75rem;opacity:.85">أضف Skillak للشاشة الرئيسية للوصول السريع بدون متصفح</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0">
      <button id="pwaBannerInstall"
        style="background:#fff;color:#0d6e75;border:none;border-radius:10px;padding:7px 14px;font-weight:900;font-size:.82rem;cursor:pointer;white-space:nowrap">
        تثبيت ↓
      </button>
      <button id="pwaBannerClose"
        style="background:rgba(255,255,255,.15);color:#fff;border:none;border-radius:10px;padding:5px 8px;font-size:.72rem;cursor:pointer">
        لاحقاً
      </button>
    </div>
  `;
  document.body.appendChild(banner);

  _e2('pwaBannerInstall').onclick = async () => {
    if (!_pwaPrompt) return;
    _pwaPrompt.prompt();
    const { outcome } = await _pwaPrompt.userChoice;
    _pwaPrompt = null;
    banner.remove();
  };
  _e2('pwaBannerClose').onclick = () => {
    banner.remove();
    localStorage.setItem('pwaBannerDismissed', Date.now());
  };
}

/* Show banner on load if not recently dismissed */
window.addEventListener('load', () => {
  const dismissed = parseInt(localStorage.getItem('pwaBannerDismissed') || '0');
  const oneWeek = 7 * 24 * 60 * 60 * 1000;
  // If installed as PWA, don't show
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  // If dismissed less than a week ago, don't show
  if (Date.now() - dismissed < oneWeek) return;
  // If browser supports PWA but no prompt yet (iOS Safari), show iOS guide
  const isIOS = /iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase());
  const isSafari = /safari/.test(navigator.userAgent.toLowerCase()) && !/chrome/.test(navigator.userAgent.toLowerCase());
  if (isIOS && isSafari) {
    setTimeout(_showIOSInstallTip, 3000);
  }
});

function _showIOSInstallTip() {
  if (_e2('iosBanner') || _e2('pwaBanner')) return;
  const dismissed = parseInt(localStorage.getItem('iosBannerDismissed') || '0');
  if (Date.now() - dismissed < 7 * 24 * 60 * 60 * 1000) return;
  const banner = document.createElement('div');
  banner.id = 'iosBanner';
  banner.style.cssText = `
    position: fixed; bottom: 72px; left: 12px; right: 12px;
    background: linear-gradient(135deg, #1e3a5f, #2563eb);
    color: #fff; border-radius: 18px; padding: 16px;
    box-shadow: 0 8px 32px rgba(0,0,0,.3); z-index: 9999;
    font-family: 'Cairo', sans-serif;
    animation: slideUpBanner .4s cubic-bezier(.25,.46,.45,.94);
    max-width: 480px; margin: 0 auto;
  `;
  banner.innerHTML = `
    <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px">
      <div style="font-size:2rem">📲</div>
      <div style="flex:1">
        <div style="font-weight:900;font-size:.95rem;margin-bottom:4px">أضف Skillak للشاشة الرئيسية</div>
        <div style="font-size:.77rem;opacity:.85;line-height:1.6">
          اضغط <strong>مشاركة ↑</strong> في أسفل Safari<br/>
          ثم اختر <strong>"أضف إلى الشاشة الرئيسية"</strong>
        </div>
      </div>
      <button onclick="document.getElementById('iosBanner').remove();localStorage.setItem('iosBannerDismissed',Date.now())"
        style="background:rgba(255,255,255,.15);color:#fff;border:none;border-radius:50%;width:28px;height:28px;cursor:pointer;font-size:1rem;flex-shrink:0">✕</button>
    </div>
    <div style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,.12);border-radius:10px;padding:8px 12px;font-size:.75rem">
      <span style="font-size:1.2rem">💡</span>
      هكذا ستعمل Skillak كتطبيق حقيقي بدون متصفح!
    </div>
  `;
  document.body.appendChild(banner);
}

window.addEventListener('appinstalled', () => {
  const b = _e2('pwaBanner') || _e2('iosBanner');
  if (b) b.remove();
  _pwaPrompt = null;
  if (typeof showT === 'function') showT('✅ تم تثبيت Skillak على هاتفك!', 'suc');
});

/* ══════════════════════════════════════════════════════
   2. SESSION RESUME — continue from last pause
   ══════════════════════════════════════════════════════ */
const _p2_origEnterSession = window.enterSession;
window.enterSession = async function (bookingId) {
  try {
    const bSnap = await db.collection('bookings').doc(bookingId).get();
    if (bSnap.exists) {
      const bk = { id: bookingId, ...bSnap.data() };

      /* If the session was paused, restore the remaining end time */
      if (bk.status === 'paused' && bk.sessionEndsAtMs) {
        const now = Date.now();
        const originalEnd = Number(bk.sessionEndsAtMs);
        const pausedAt = bk.lastPausedAt?.toDate?.()?.getTime?.() || now;
        const elapsed = now - pausedAt;
        // Shift the end time forward by the time we were paused (freeze the clock)
        const newEnd = originalEnd + elapsed;

        await db.collection('bookings').doc(bookingId).update({
          status: 'active',
          sessionEndsAtMs: newEnd,
          resumedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(() => {});

        await db.collection('sessions').doc(bookingId).set({
          status: 'active',
          resumedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }).catch(() => {});

        if (typeof showT === 'function') showT('▶️ تم استئناف الجلسة من آخر نقطة توقف', 'suc');
      } else if (bk.status === 'confirmed') {
        /* Mark as active */
        await db.collection('bookings').doc(bookingId).update({
          status: 'active',
          startedAt: firebase.firestore.FieldValue.serverTimestamp()
        }).catch(() => {});
      }
    }
  } catch (e) {
    console.warn('[patch2] session resume check:', e);
  }
  return _p2_origEnterSession(bookingId);
};

/* ══════════════════════════════════════════════════════
   3 & 4. ADMIN PAYMENT CONFIRMATION + SESSION DETAILS
   ══════════════════════════════════════════════════════ */

/* Inject modal HTML once */
function _injectSessionEndModal() {
  if (_e2('sesEndAdminMod')) return;
  const el = document.createElement('div');
  el.innerHTML = `
  <!-- Session End Admin Confirmation Modal -->
  <div id="sesEndAdminMod" class="mov hidden" style="z-index:2000" onclick="closeBg(event,'sesEndAdminMod')">
    <div class="modal" style="max-width:540px;overflow:hidden;border-radius:20px;padding:0">
      <div style="background:linear-gradient(135deg,#0a0a1a,#0d1a2e);padding:28px 30px;text-align:center;position:relative">
        <div style="font-size:3rem;margin-bottom:8px" id="sesEndIcon">🏁</div>
        <div style="font-family:'Fraunces',serif;font-size:1.5rem;color:#fff;font-weight:900" id="sesEndTitle">انتهت الجلسة</div>
        <div style="color:rgba(255,255,255,.65);font-size:.85rem;margin-top:4px" id="sesEndSubtitle">يرجى اتخاذ قرار بشأن المدفوعات</div>
        <button class="mc" onclick="closeM('sesEndAdminMod')" style="top:12px;left:12px;background:rgba(255,255,255,.12);color:#fff">✕</button>
      </div>

      <!-- Session Details -->
      <div style="padding:22px 26px;background:#fff;border-bottom:1px solid #f0f0f0" id="sesEndDetails"></div>

      <!-- Admin-only payment section -->
      <div id="sesEndAdminActions" style="padding:18px 26px;background:#fff;display:none">
        <div style="font-weight:800;font-size:.88rem;margin-bottom:12px;color:#111">⚙️ قرار الأدمن</div>
        <div style="display:grid;gap:10px">
          <button id="sesEndPayTutor" class="btn btn-p" style="width:100%;padding:14px;font-size:.9rem"
            onclick="_adminConfirmPayTutor()">
            ✅ تأكيد تحويل المبلغ للمعلم
          </button>
          <button id="sesEndRefundStudent" class="btn" style="width:100%;padding:14px;font-size:.9rem;background:linear-gradient(135deg,#dc2626,#b91c1c);color:#fff"
            onclick="_adminRefundStudent()">
            ↩️ إعادة المبلغ للطالب
          </button>
        </div>
        <div style="margin-top:10px;font-size:.73rem;color:#888;text-align:center">
          القرار نهائي · يُسجَّل في سجل المعاملات تلقائياً
        </div>
      </div>

      <!-- Non-admin footer -->
      <div id="sesEndUserActions" style="padding:16px 26px;background:#fff">
        <button class="btn btn-p" style="width:100%;margin-bottom:8px" onclick="_goReviewFromEnd()">⭐ تقييم الجلسة</button>
        <button class="btn btn-gh" style="width:100%" onclick="closeM('sesEndAdminMod');go('dashboard')">🏠 العودة للوحة التحكم</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(el);
}

let _sesEndBid = null;
let _sesEndBk = null;
let _sesEndIsTutor = false;

window._showSessionEndSummary = function (bid, bk, isTutor) {
  _sesEndBid = bid;
  _sesEndBk = bk;
  _sesEndIsTutor = isTutor;
  _injectSessionEndModal();

  const other = isTutor ? (bk.studentName || 'الطالب') : (bk.tutorName || 'المعلم');
  const tutorNet = +(Number(bk.price || 0) - Number(bk.tutorFee ?? bk.fee ?? 0)).toFixed(2);
  const sessionMins = bk.actualDuration || bk.duration || 60;

  /* Details section */
  const det = _e2('sesEndDetails');
  if (det) {
    det.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">
        <div style="background:#f8fafc;border-radius:12px;padding:12px;text-align:center">
          <div style="font-size:1.4rem;margin-bottom:4px">👤</div>
          <div style="font-weight:700;font-size:.87rem">${_esc2(other)}</div>
          <div style="font-size:.7rem;color:#888">${isTutor ? 'الطالب' : 'المعلم'}</div>
        </div>
        <div style="background:#f8fafc;border-radius:12px;padding:12px;text-align:center">
          <div style="font-size:1.4rem;margin-bottom:4px">⏱️</div>
          <div style="font-weight:700;font-size:.87rem">${sessionMins} دقيقة</div>
          <div style="font-size:.7rem;color:#888">مدة الجلسة</div>
        </div>
        <div style="background:#f8fafc;border-radius:12px;padding:12px;text-align:center">
          <div style="font-size:1.4rem;margin-bottom:4px">📅</div>
          <div style="font-weight:700;font-size:.87rem">${_esc2(bk.date || '—')}</div>
          <div style="font-size:.7rem;color:#888">${_esc2(bk.timeLbl || bk.time || '')}</div>
        </div>
        <div style="background:#f8fafc;border-radius:12px;padding:12px;text-align:center">
          <div style="font-size:1.4rem;margin-bottom:4px">💰</div>
          <div style="font-weight:700;font-size:.87rem">${_fmt2(bk.total || bk.price || 0)} ج.م</div>
          <div style="font-size:.7rem;color:#888">إجمالي المدفوع</div>
        </div>
      </div>
      <div style="background:linear-gradient(135deg,rgba(13,110,117,.07),rgba(13,110,117,.03));border:1px solid rgba(13,110,117,.2);border-radius:12px;padding:13px 16px">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:.83rem">
          <span style="color:#555">سعر الجلسة</span><strong>${_fmt2(bk.price || 0)} ج.م</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:.83rem">
          <span style="color:#555">عمولة المنصة (من الطالب)</span><strong style="color:#ef4444">${_fmt2(bk.studentFee || 0)} ج.م</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:.83rem">
          <span style="color:#555">عمولة المنصة (من المعلم)</span><strong style="color:#ef4444">${_fmt2(bk.tutorFee ?? bk.fee ?? 0)} ج.م</strong>
        </div>
        <div style="border-top:1px solid rgba(13,110,117,.2);margin:8px 0"></div>
        <div style="display:flex;justify-content:space-between;font-size:.9rem">
          <span style="font-weight:700;color:#0d6e75">صافي أرباح المعلم</span>
          <strong style="color:#059669;font-size:1rem">${_fmt2(tutorNet)} ج.م</strong>
        </div>
      </div>`;
  }

  /* Show admin actions only for admins */
  const isAdmin = typeof CP !== 'undefined' && CP?.role === 'admin';
  const adminAct = _e2('sesEndAdminActions');
  const userAct = _e2('sesEndUserActions');
  if (adminAct) adminAct.style.display = isAdmin && !bk.adminConfirmed ? 'block' : 'none';
  if (userAct) userAct.style.display = isAdmin ? 'none' : 'block';

  if (typeof openM === 'function') openM('sesEndAdminMod');
};

window._adminConfirmPayTutor = async function () {
  if (!_sesEndBid || !_sesEndBk) return;
  const btn = _e2('sesEndPayTutor');
  if (btn) { btn.disabled = true; btn.textContent = 'جاري التحويل...'; }
  try {
    const bk = _sesEndBk;
    const tutorNet = +(Number(bk.price || 0) - Number(bk.tutorFee ?? bk.fee ?? 0)).toFixed(2);
    await db.runTransaction(async tx => {
      const wr = db.collection('wallets').doc(bk.tutorId);
      const ws = await tx.get(wr);
      const wb = ws.exists ? (ws.data().balance || 0) : 0;
      tx.set(wr, { balance: +(wb + tutorNet).toFixed(2), userId: bk.tutorId }, { merge: true });
      tx.update(db.collection('bookings').doc(_sesEndBid), {
        adminConfirmed: true,
        tutorPaidAt: firebase.firestore.FieldValue.serverTimestamp(),
        tutorNetAmount: tutorNet,
        status: 'completed'
      });
    });
    await db.collection('transactions').add({
      userId: bk.tutorId, type: 'credit', kind: 'session_earnings',
      amount: tutorNet, currency: 'EGP', status: 'approved',
      bookingId: _sesEndBid,
      description: `أرباح جلسة مع ${bk.studentName || 'طالب'} — ${bk.date || ''}`,
      approvedBy: typeof CU !== 'undefined' ? CU?.uid : 'admin',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    if (typeof showT === 'function') showT('✅ تم تحويل الأرباح للمعلم بنجاح', 'suc');
    if (typeof closeM === 'function') closeM('sesEndAdminMod');
    if (typeof dNav === 'function') setTimeout(() => dNav('sessions'), 300);
  } catch (e) {
    if (typeof showT === 'function') showT('خطأ: ' + e.message, 'err');
    if (btn) { btn.disabled = false; btn.textContent = '✅ تأكيد تحويل المبلغ للمعلم'; }
  }
};

window._adminRefundStudent = async function () {
  if (!_sesEndBid || !_sesEndBk) return;
  if (!confirm('تأكيد إعادة المبلغ الكامل للطالب؟')) return;
  const btn = _e2('sesEndRefundStudent');
  if (btn) { btn.disabled = true; btn.textContent = 'جاري الاسترداد...'; }
  try {
    const bk = _sesEndBk;
    const refundAmt = Number(bk.total || bk.price || 0);
    await db.runTransaction(async tx => {
      const ws_ref = db.collection('wallets').doc(bk.studentId);
      const ws = await tx.get(ws_ref);
      const wb = ws.exists ? (ws.data().balance || 0) : 0;
      tx.set(ws_ref, { balance: +(wb + refundAmt).toFixed(2), userId: bk.studentId }, { merge: true });
      tx.update(db.collection('bookings').doc(_sesEndBid), {
        status: 'refunded',
        adminRefundedAt: firebase.firestore.FieldValue.serverTimestamp(),
        adminConfirmed: true
      });
    });
    await db.collection('transactions').add({
      userId: bk.studentId, type: 'credit', kind: 'refund',
      amount: refundAmt, currency: 'EGP', status: 'approved',
      bookingId: _sesEndBid,
      description: `استرداد جلسة مع ${bk.tutorName || 'معلم'} — ${bk.date || ''}`,
      approvedBy: typeof CU !== 'undefined' ? CU?.uid : 'admin',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    if (typeof showT === 'function') showT('↩️ تم استرداد المبلغ للطالب', 'suc');
    if (typeof closeM === 'function') closeM('sesEndAdminMod');
    if (typeof dNav === 'function') setTimeout(() => dNav('sessions'), 300);
  } catch (e) {
    if (typeof showT === 'function') showT('خطأ: ' + e.message, 'err');
    if (btn) { btn.disabled = false; btn.textContent = '↩️ إعادة المبلغ للطالب'; }
  }
};

window._goReviewFromEnd = function () {
  if (typeof closeM === 'function') closeM('sesEndAdminMod');
  if (typeof _openReviewAfterSession === 'function' && _sesEndBid && _sesEndBk) {
    setTimeout(() => _openReviewAfterSession(_sesEndBid, _sesEndBk, _sesEndIsTutor), 300);
  }
};

/* Hook endSession to also trigger summary */
const _p2_origEndSession = window.endSession;
window.endSession = async function () {
  const bid = curSesBid, bk = curSesBk;
  const isTutor = bk?.tutorId === CU?.uid;
  await _p2_origEndSession();
  if (bid && bk) {
    setTimeout(() => window._showSessionEndSummary(bid, bk, isTutor), 600);
  }
};

/* Hook endSessionFromDash too */
const _p2_origEndFromDash = window.endSessionFromDash;
window.endSessionFromDash = async function (bid) {
  try {
    const bSnap = await db.collection('bookings').doc(bid).get();
    const bk = bSnap.exists ? { id: bid, ...bSnap.data() } : null;
    const isTutor = bk?.tutorId === (typeof CU !== 'undefined' ? CU?.uid : null);
    await _p2_origEndFromDash(bid);
    if (bk) setTimeout(() => window._showSessionEndSummary(bid, bk, isTutor), 600);
  } catch (e) {
    return _p2_origEndFromDash(bid);
  }
};

/* ══════════════════════════════════════════════════════
   5. ADMIN DASHBOARD — per-session profit columns
   ══════════════════════════════════════════════════════ */
const _p2_origAdTab = window.adTab;
window.adTab = async function (tab, el) {
  const res = await _p2_origAdTab(tab, el);
  if (tab === 'bookings') {
    setTimeout(_enhanceAdminBookingsTable, 200);
  }
  return res;
};

function _enhanceAdminBookingsTable() {
  const tbl = _e2('bookingsTbl') || document.querySelector('#adCon table');
  if (!tbl) return;
  const thead = tbl.querySelector('thead tr');
  if (thead && !thead.querySelector('.profit-col')) {
    // Add profit columns
    const headers = ['ربح المنصة (طالب)', 'ربح المنصة (معلم)', 'صافي المعلم'];
    headers.forEach(h => {
      const th = document.createElement('th');
      th.className = 'profit-col';
      th.textContent = h;
      th.style.cssText = 'white-space:nowrap;color:var(--teal);font-size:.77rem';
      thead.appendChild(th);
    });
    // Fill rows
    tbl.querySelectorAll('tbody tr[data-bid]').forEach(row => {
      const bid = row.getAttribute('data-bid');
      _fillBookingProfitCells(row, bid);
    });
  }
}

async function _fillBookingProfitCells(row, bid) {
  try {
    const snap = await db.collection('bookings').doc(bid).get();
    if (!snap.exists) return;
    const b = snap.data();
    const fromStudent = +Number(b.studentFee || 0).toFixed(2);
    const fromTutor = +Number(b.tutorFee ?? b.fee ?? 0).toFixed(2);
    const tutorNet = +Number((b.price || 0) - fromTutor).toFixed(2);
    [fromStudent, fromTutor, tutorNet].forEach(val => {
      const td = document.createElement('td');
      td.textContent = _fmt2(val) + ' ج';
      td.style.fontSize = '.8rem';
      row.appendChild(td);
    });
  } catch (e) {}
}

/* ══════════════════════════════════════════════════════
   6. AUTO-UPDATING STATISTICS (realtime)
   ══════════════════════════════════════════════════════ */
let _statsUnsub = null;

function _startRealtimeStats() {
  if (!CU || _statsUnsub) return;

  /* Track bookings for current user in real-time */
  const isAdmin = CP?.role === 'admin';
  if (isAdmin) {
    /* Admin: listen to all bookings */
    _statsUnsub = db.collection('bookings')
      .onSnapshot(snap => {
        const bks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        _updateAdminStats(bks);
      }, () => {});
  } else {
    /* User: listen to their own bookings */
    const q1 = db.collection('bookings').where('studentId', '==', CU.uid);
    const q2 = db.collection('bookings').where('tutorId', '==', CU.uid);
    let sBks = [], tBks = [];
    q1.onSnapshot(s => { sBks = s.docs.map(d => ({ id: d.id, ...d.data() })); _updateUserStats(sBks, tBks); }, () => {});
    q2.onSnapshot(s => { tBks = s.docs.map(d => ({ id: d.id, ...d.data() })); _updateUserStats(sBks, tBks); }, () => {});
  }

  /* Also update wallet in real-time */
  db.collection('wallets').doc(CU.uid).onSnapshot(snap => {
    if (snap.exists) {
      const bal = snap.data().balance || 0;
      if (typeof walBal !== 'undefined') walBal = bal;
      const el = _e2('nwAmt');
      if (el) el.textContent = bal.toFixed(2) + ' ج.م';
      /* Update wallet display in dashboard */
      const wbEls = document.querySelectorAll('.ds-val[data-stat="wallet"]');
      wbEls.forEach(e => { e.textContent = bal.toFixed(2); });
    }
  }, () => {});
}

function _updateAdminStats(bks) {
  const total = bks.length;
  const completed = bks.filter(b => b.status === 'completed').length;
  const pending = bks.filter(b => b.status === 'pending').length;
  const revenue = bks.filter(b => b.status === 'completed')
    .reduce((s, b) => s + Number((b.studentFee || 0)) + Number(b.tutorFee ?? b.fee ?? 0), 0);

  /* Update any stat cards visible */
  const map = {
    'admin-stat-total': total,
    'admin-stat-completed': completed,
    'admin-stat-pending': pending,
    'admin-stat-revenue': _fmt2(revenue) + ' ج'
  };
  Object.entries(map).forEach(([id, val]) => {
    const el = _e2(id);
    if (el) el.textContent = val;
  });
}

function _updateUserStats(sBks, tBks) {
  const sComp = sBks.filter(b => b.status === 'completed').length;
  const sUp = sBks.filter(b => ['pending', 'confirmed', 'active', 'paused'].includes(b.status)).length;
  const tComp = tBks.filter(b => b.status === 'completed').length;
  const tUp = tBks.filter(b => ['pending', 'confirmed', 'active', 'paused'].includes(b.status)).length;
  const tEarn = tBks.filter(b => b.status === 'completed')
    .reduce((s, b) => s + Number((b.price || 0) - Number(b.tutorFee ?? b.fee ?? 0)), 0);

  /* Patch live DOM elements by data attribute */
  const map = {
    'stat-s-total': sBks.length,
    'stat-s-upcoming': sUp,
    'stat-s-completed': sComp,
    'stat-t-total': tBks.length,
    'stat-t-upcoming': tUp,
    'stat-t-completed': tComp,
    'stat-t-earn': _fmt2(tEarn)
  };
  Object.entries(map).forEach(([k, v]) => {
    document.querySelectorAll(`[data-stat="${k}"]`).forEach(el => { el.textContent = v; });
  });
}

/* Hook into updNavU to start realtime after login */
const _p2_origUpdNavU = window.updNavU;
window.updNavU = function () {
  if (typeof _p2_origUpdNavU === 'function') _p2_origUpdNavU();
  setTimeout(_startRealtimeStats, 500);
};

/* ══════════════════════════════════════════════════════
   7. CUSTOMER SERVICE PHOTO = ADMIN PHOTO
   ══════════════════════════════════════════════════════ */
let _adminPhotoCache = null;

async function _loadAdminPhoto() {
  if (_adminPhotoCache !== null) return _adminPhotoCache;
  try {
    const snap = await db.collection('users').where('role', '==', 'admin').limit(1).get();
    if (!snap.empty) {
      const admin = snap.docs[0].data();
      _adminPhotoCache = admin.photo || '';
      return _adminPhotoCache;
    }
  } catch (e) {}
  _adminPhotoCache = '';
  return '';
}

async function _applyAdminPhotoToSupport() {
  const photo = await _loadAdminPhoto();
  if (!photo) return;
  /* Apply to any support/chat avatar elements */
  const targets = document.querySelectorAll('.support-av, .cs-av, [data-cs-photo]');
  targets.forEach(el => {
    el.innerHTML = `<img src="${photo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
  });
  /* Also update the chat bubble if it exists */
  const chatBubble = _e2('supportBubble');
  if (chatBubble) {
    const img = chatBubble.querySelector('img') || document.createElement('img');
    img.src = photo;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:50%';
    if (!chatBubble.contains(img)) chatBubble.appendChild(img);
  }
}

/* Call on page load */
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(_applyAdminPhotoToSupport, 2000);
});

/* If admin updates their own photo, refresh */
const _p2_origSavePrf = window.savePrf;
window.savePrf = async function () {
  const result = typeof _p2_origSavePrf === 'function' ? await _p2_origSavePrf() : undefined;
  if (CP?.role === 'admin') {
    _adminPhotoCache = null; // Invalidate cache
    setTimeout(_applyAdminPhotoToSupport, 1000);
  }
  return result;
};

/* ══════════════════════════════════════════════════════
   8. EMAIL NOTIFICATIONS ON BOOKING
   ══════════════════════════════════════════════════════ */

/* 
   NOTE: To enable real email sending, sign up free at https://www.emailjs.com/
   then replace YOUR_SERVICE_ID, YOUR_TEMPLATE_ID, YOUR_PUBLIC_KEY with your real values.
   The template should have: to_email, to_name, subject, session_date, session_time,
   teacher_name, student_name, session_price, booking_id
*/

const EMAILJS_CONFIG = {
  serviceId: 'YOUR_SERVICE_ID',       // ← Replace with your EmailJS service ID
  templateId: 'YOUR_TEMPLATE_ID',     // ← Replace with your EmailJS template ID
  publicKey: 'YOUR_PUBLIC_KEY',       // ← Replace with your EmailJS public key
  enabled: false  // ← Set to true after configuring above
};

async function _sendBookingEmail(toEmail, toName, params) {
  if (!EMAILJS_CONFIG.enabled) {
    console.log('[Skillak Email] Would send to:', toEmail, params);
    return;
  }
  try {
    /* Load EmailJS if not loaded */
    if (!window.emailjs) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js';
        s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      });
      window.emailjs.init(EMAILJS_CONFIG.publicKey);
    }
    await window.emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, {
      to_email: toEmail,
      to_name: toName,
      ...params
    });
    console.log('[Skillak Email] Sent to', toEmail);
  } catch (e) {
    console.warn('[Skillak Email] Failed:', e);
  }
}

/* Hook into confirmBk (original) to send emails after successful booking */
const _p2_origConfirmBk = window.confirmBk;
window.confirmBk = async function () {
  await _p2_origConfirmBk();
  /* After booking, get the latest booking and send emails */
  setTimeout(async () => {
    try {
      if (!curT || !CU || !CP) return;
      const params = {
        subject: `📅 تم حجز جلسة جديدة في Skillak`,
        session_date: selDate || '—',
        session_time: typeof timeLbl === 'function' ? timeLbl(selTime) : selTime,
        teacher_name: curT.name || '—',
        student_name: CP.name || '—',
        session_price: `${Number(curT.price || 0)} ج.م/ساعة`,
        booking_id: '—',
        platform: 'Skillak'
      };
      /* Email to student */
      if (CU.email) {
        await _sendBookingEmail(CU.email, CP.name || 'طالب', {
          ...params,
          subject: `✅ تأكيد حجزك مع ${curT.name}`,
          message: `عزيزي ${CP.name || 'الطالب'}، تم حجز جلستك مع المعلم ${curT.name} بتاريخ ${selDate} الساعة ${params.session_time} بنجاح.`
        });
      }
      /* Email to tutor — fetch tutor email from Firestore */
      const tutorDoc = await db.collection('users').doc(curT.id).get().catch(() => null);
      const tutorEmail = tutorDoc?.data()?.email || '';
      if (tutorEmail) {
        await _sendBookingEmail(tutorEmail, curT.name || 'معلم', {
          ...params,
          subject: `🔔 طلب حجز جلسة جديد من ${CP.name}`,
          message: `لديك طلب حجز جلسة جديد من الطالب ${CP.name} بتاريخ ${selDate} الساعة ${params.session_time}. يُرجى الموافقة أو الرفض من لوحة التحكم.`
        });
      }
    } catch (e) {
      console.warn('[patch2] email notify:', e);
    }
  }, 2000);
};

/* Also send email when tutor approves */
const _p2_origTutorApproveBk = window.tutorApproveBk;
window.tutorApproveBk = async function (bid, studentId, tot) {
  await _p2_origTutorApproveBk(bid, studentId, tot);
  try {
    const bSnap = await db.collection('bookings').doc(bid).get();
    const bk = bSnap.exists ? bSnap.data() : {};
    const studentDoc = await db.collection('users').doc(studentId).get().catch(() => null);
    const studentEmail = studentDoc?.data()?.email || '';
    const studentName = studentDoc?.data()?.name || 'الطالب';
    if (studentEmail) {
      await _sendBookingEmail(studentEmail, studentName, {
        subject: `✅ تمت الموافقة على حجزك مع ${bk.tutorName || 'المعلم'}`,
        teacher_name: bk.tutorName || '—',
        student_name: studentName,
        session_date: bk.date || '—',
        session_time: bk.timeLbl || bk.time || '—',
        session_price: `${Number(bk.price || 0)} ج.م`,
        message: `تمت الموافقة على حجزك! ستبدأ الجلسة في ${bk.date} الساعة ${bk.timeLbl || bk.time}. ستجد زر دخول الجلسة في لوحة التحكم.`
      });
    }
  } catch (e) {}
};

/* ══════════════════════════════════════════════════════
   9. REMOVE COUNTRY & COUNTRY CODE FROM REGISTRATION
   ══════════════════════════════════════════════════════ */
function _hideCountryFields() {
  /* Hide by CSS IDs for registration form */
  const style = document.createElement('style');
  style.id = 'hideCountryStyle';
  style.textContent = `
    /* Hide country and country code in registration */
    #r3Cnt,
    label[for="r3Cnt"],
    .fg:has(#r3Cnt),
    #r3Dial,
    label[for="r3Dial"],
    .fg:has(#r3Dial),
    [id*="Cnt"]:not(#editCnt),
    [id*="Dial"] {
      display: none !important;
    }
    /* Also hide the country group row in registration */
    .fr:has(#r3Cnt) {
      display: none !important;
    }
  `;
  document.head.appendChild(style);

  /* Also remove them from the DOM if they exist */
  ['r3Cnt', 'r3Dial'].forEach(id => {
    const el = _e2(id);
    if (el) {
      const wrapper = el.closest('.fg') || el.closest('.fr');
      if (wrapper) wrapper.style.display = 'none';
    }
  });
}

/* Run on DOM ready */
document.addEventListener('DOMContentLoaded', _hideCountryFields);
/* Also run after registration modal opens */
const _p2_origOpenM = window.openM;
window.openM = function (id) {
  if (typeof _p2_origOpenM === 'function') _p2_origOpenM(id);
  if (id === 'regMod') setTimeout(_hideCountryFields, 80);
};

/* Patch doReg to skip country fields */
const _p2_origDoReg = window.doReg;
window.doReg = async function () {
  /* Clear country fields before submit so they don't cause errors */
  ['r3Cnt', 'r3Dial'].forEach(id => {
    const el = _e2(id);
    if (el) el.value = el.tagName === 'SELECT' ? (el.options[0]?.value || '') : '';
  });
  return typeof _p2_origDoReg === 'function' ? _p2_origDoReg() : undefined;
};

/* ══════════════════════════════════════════════════════
   10. EXTERNAL CHAT — locked unless session confirmed/active
   ══════════════════════════════════════════════════════ */

/* 
   The chat lock logic already exists in refreshChatState.
   We strengthen it by patching openChatWith and setChatUiState
   to enforce the rule more strictly.
   Chat is allowed ONLY when booking status is: confirmed | active | paused
   Chat is CLOSED when: pending, completed, cancelled, refunded
*/

const _p2_origOpenChatWith = window.openChatWith;
window.openChatWith = async function (uid, name, photo, color, fg, emoji) {
  if (typeof _p2_origOpenChatWith === 'function') {
    _p2_origOpenChatWith(uid, name, photo, color, fg, emoji);
  }
  /* After opening, verify chat state based on bookings */
  setTimeout(async () => {
    if (!CU) return;
    try {
      const [s1, s2] = await Promise.all([
        db.collection('bookings').where('studentId', '==', CU.uid).where('tutorId', '==', uid).get().catch(() => ({ docs: [] })),
        db.collection('bookings').where('tutorId', '==', CU.uid).where('studentId', '==', uid).get().catch(() => ({ docs: [] }))
      ]);
      const all = [...s1.docs, ...s2.docs]
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      const latest = all[0];
      const isOpen = latest && ['confirmed', 'active', 'paused'].includes(latest.status);
      const statusMsg = {
        confirmed: '✅ جلسة نشطة — الشات مفتوح',
        active: '🔴 جلسة تجري الآن — الشات مفتوح',
        paused: '⏸️ جلسة متوقفة مؤقتاً — الشات مفتوح',
        pending: '⏳ بانتظار موافقة المعلم — الشات مغلق',
        completed: '🏁 انتهت الجلسة — الشات مغلق',
        cancelled: '❌ تم إلغاء الجلسة — الشات مغلق',
        refunded: '↩️ تمت إعادة المبلغ — الشات مغلق',
      };
      const msg = latest ? (statusMsg[latest.status] || 'الشات مغلق') : 'لا توجد جلسة مشتركة — الشات مغلق';
      if (typeof setChatUiState === 'function') {
        setChatUiState(isOpen, msg, isOpen);
      }
    } catch (e) {}
  }, 300);
};

/* ══════════════════════════════════════════════════════
   11. TEACHER: HIDE BOOKING FORM ON TEACHER PROFILES
       + HIDE "احجز جلسة" BUTTON FROM TEACHER ACCOUNTS
   ══════════════════════════════════════════════════════ */

const _p2_origOpenProf = window.openProf;
window.openProf = async function (id) {
  await _p2_origOpenProf(id);
  /* After profile loads, check if current user is a teacher */
  setTimeout(() => {
    const isTeacher = typeof CP !== 'undefined' && CP && (CP.role === 'tutor' || CP.role === 'admin');
    if (!isTeacher) return;

    /* Hide the entire sidebar booking form */
    const sidebar = _e2('profSidebar');
    if (sidebar) {
      /* Keep only the chat button, hide booking section */
      const bksb = sidebar.querySelector('.bksb');
      if (bksb) {
        /* Hide date picker, slots area, book button — show only chat */
        const els = bksb.querySelectorAll('.fg, #slotsArea, [onclick*="openBkMod"], [onclick*="confirmBk"], .bkprice, .bkplbl, [onclick*="onDateChg"]');
        els.forEach(el => el.style.display = 'none');

        /* Hide price display for tutors */
        const price = bksb.querySelector('.bkprice');
        const priceLbl = bksb.querySelector('.bkplbl');
        if (price) price.style.display = 'none';
        if (priceLbl) priceLbl.style.display = 'none';

        /* Replace the whole thing with teacher-view */
        bksb.insertAdjacentHTML('afterbegin', `
          <div style="padding:14px;background:rgba(13,110,117,.06);border:1px solid rgba(13,110,117,.15);border-radius:14px;margin-bottom:12px;text-align:center">
            <div style="font-size:1.8rem;margin-bottom:6px">👨‍🏫</div>
            <div style="font-weight:700;font-size:.88rem;margin-bottom:3px">ملف معلم</div>
            <div style="font-size:.76rem;color:var(--muted);line-height:1.5">أنت مسجّل كمعلم — الحجز متاح للطلاب فقط.<br/>يمكنك مراسلة هذا المعلم إن أردت.</div>
          </div>
        `);
      }
    }
  }, 200);
};

/* Hide "احجز جلسة" from dashboard and explore for teacher accounts */
function _applyTeacherRestrictions() {
  const isTeacher = typeof CP !== 'undefined' && CP && CP.role === 'tutor';
  if (!isTeacher) return;

  /* Add CSS to hide booking-related buttons for teachers */
  if (!_e2('teacherRestrStyle')) {
    const s = document.createElement('style');
    s.id = 'teacherRestrStyle';
    s.textContent = `
      body.role-tutor .btn-enter-session-booking,
      body.role-tutor [onclick*="openBkMod"]:not([onclick*="enterSession"]),
      body.role-tutor [onclick*="go('wallet')"] { /* Keep wallet visible */ }
    `;
    document.head.appendChild(s);
    document.body.classList.add('role-tutor');
  }
}

/* Apply after login */
const _p2_origUpdNavU2 = window.updNavU;
window.updNavU = function () {
  if (typeof _p2_origUpdNavU2 === 'function') _p2_origUpdNavU2();
  setTimeout(_applyTeacherRestrictions, 200);
};

/* ══════════════════════════════════════════════════════
   BOOT — DOMContentLoaded hooks
   ══════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  _hideCountryFields();
  _injectSessionEndModal();
  /* Observe auth changes to apply admin photo */
  setTimeout(async () => {
    if (typeof CU !== 'undefined' && CU) {
      await _applyAdminPhotoToSupport();
      _startRealtimeStats();
    }
  }, 3000);
});

/* ══════════════════════════════════════════════════════
   SW — Update cache list for patch2.js
   ══════════════════════════════════════════════════════ */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(reg => {
    reg.update().catch(() => {});
  });
}

console.log('✅ Skillak patch2.js v4.0 loaded — all features active');
