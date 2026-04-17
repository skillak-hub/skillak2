/* ═══════════════════════════════════════════════════════════════════
   patch3.js — Skillak Platform v5.0
   skillak.hub@gmail.com
   ═══════════════════════════════════════════════════════════════════
   ✅ 1. الطالب فقط من يُنهي الجلسة نهائياً
   ✅ 2. زر الخروج للمعلم = إيقاف مؤقت فقط
   ✅ 3. إنهاء تلقائي عند انتهاء وقت الجلسة
   ✅ 4. الشات يُقفل بعد انتهاء الجلسة نهائياً
   ✅ 5. لا تحويل أرباح تلقائي إلا بعد اعتماد الأدمن
   ✅ 6. تحديث فوري لصورة البروفيل في الشات وكل مكان
   ✅ 7. تقرير أدمن شامل عن الجلسة
   ✅ 8. عرض التقييم للطالب فقط بعد الجلسة
   ✅ 9. تحديث تلقائي سريع للداتا والمحفظة والأرقام
   ✅ 10. رسائل خطأ واضحة وتوضيحية
   ✅ 11. المعلم لا يرى نموذج الحجز في ملفات المعلمين
   ✅ 12. استئناف الجلسة من نقطة التوقف
   ✅ 13. البريد الرسمي للمنصة: skillak.hub@gmail.com
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

/* ─── helpers ─── */
const _p3 = {
  e: (id) => document.getElementById(id),
  esc: (v) => String(v || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'),
  fmt: (n) => Number(n || 0).toFixed(2),
  toast: (msg, type='') => { if (typeof showT === 'function') showT(msg, type); else console.log(msg); },
  now: () => Date.now(),
};

const PLATFORM_EMAIL = 'skillak.hub@gmail.com';

/* ══════════════════════════════════════════════════════
   1. DISABLE AUTO-TRANSFER — أرباح بعد اعتماد الأدمن فقط
   ══════════════════════════════════════════════════════ */
// Override _doTransferEarnings to NEVER auto-transfer
window._doTransferEarnings = async function (bid, bk) {
  // No auto-transfer. Admin must confirm manually.
  console.log('[patch3] Auto-transfer disabled — admin must confirm:', bid);
};

/* ══════════════════════════════════════════════════════
   2. SESSION CONTROL — الطالب فقط يُنهي الجلسة نهائياً
   ══════════════════════════════════════════════════════ */
const _p3_origEndSession = window.endSession;
window.endSession = async function () {
  const bid = typeof curSesBid !== 'undefined' ? curSesBid : null;
  const bk = typeof curSesBk !== 'undefined' ? curSesBk : null;
  const uid = typeof CU !== 'undefined' ? CU?.uid : null;

  if (!bid || !bk || !uid) {
    // Just cleanup and go
    _p3_cleanupMedia();
    if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
    if (typeof go === 'function') go('dashboard');
    return;
  }

  const isStudent = bk.studentId === uid;
  const isTutor = bk.tutorId === uid;

  if (isStudent) {
    // Student can end permanently
    const mins = typeof sesSec !== 'undefined' ? Math.floor(sesSec / 60) : 0;
    const secs = typeof sesSec !== 'undefined' ? sesSec % 60 : 0;
    const durStr = mins > 0 ? `${mins} دقيقة ${secs > 0 ? 'و' + secs + ' ثانية' : ''}` : `${secs} ثانية`;

    if (!confirm(`هل تريد إنهاء الجلسة نهائياً؟\nمدة الجلسة: ${durStr}\n\n⚠️ بعد الإنهاء لن يتمكن أحد من الدخول مجدداً.`)) return;

    _p3_cleanupMedia();
    await _p3_finalEndSession(bid, bk, uid);

  } else if (isTutor) {
    // Teacher: exit only (pause) — cannot end permanently
    const mins = typeof sesSec !== 'undefined' ? Math.floor(sesSec / 60) : 0;
    const endMs = typeof getBookingEndMs === 'function' ? getBookingEndMs(bk) : 0;
    const remMs = endMs ? endMs - Date.now() : 0;
    const remMin = Math.max(0, Math.round(remMs / 60000));

    if (!confirm(`الخروج من الجلسة مؤقتاً؟\n\n⏸️ ستبقى الجلسة نشطة (${remMin} دقيقة متبقية)\nيمكن للطالب والمعلم العودة في أي وقت قبل انتهاء المدة.\n\n📌 الإنهاء النهائي: الطالب فقط من يملك صلاحية إنهاء الجلسة نهائياً.`)) return;

    _p3_cleanupMedia();

    // Just pause — do NOT complete
    try {
      const endMs = typeof getBookingEndMs === 'function' ? getBookingEndMs(bk) : 0;
      await db.collection('bookings').doc(bid).set({
        status: 'paused',
        lastPausedAt: firebase.firestore.FieldValue.serverTimestamp(),
        sessionEndsAtMs: endMs || bk.sessionEndsAtMs,
        pausedBy: uid
      }, { merge: true }).catch(() => {});
      await db.collection('sessions').doc(bid).set({
        status: 'paused',
        pausedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(() => {});

      if (typeof curSesBid !== 'undefined') window.curSesBid = null;
      if (typeof curSesBk !== 'undefined') window.curSesBk = null;
      if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
      if (typeof go === 'function') go('dashboard');
      setTimeout(() => { if (typeof dNav === 'function') dNav('sessions'); }, 300);
      _p3.toast('⏸️ خرجت من الجلسة مؤقتاً — يمكنك العودة لاحقاً قبل انتهاء الوقت', 'inf');
    } catch (e) {
      console.error('[patch3] pause:', e);
      if (typeof curSesBid !== 'undefined') window.curSesBid = null;
      if (typeof curSesBk !== 'undefined') window.curSesBk = null;
      if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
      if (typeof go === 'function') go('dashboard');
    }
  }
};

// Final end session (student only)
async function _p3_finalEndSession(bid, bk, uid) {
  try {
    const secsElapsed = typeof sesSec !== 'undefined' ? sesSec : 0;
    await db.collection('bookings').doc(bid).update({
      status: 'completed',
      completedAt: firebase.firestore.FieldValue.serverTimestamp(),
      completedBy: uid,
      actualDuration: secsElapsed ? Math.ceil(secsElapsed / 60) : (bk.duration || 60),
      adminConfirmed: false,
      paymentStatus: 'pending_admin'
    });
    await db.collection('sessions').doc(bid).set({
      status: 'ended',
      endedAt: firebase.firestore.FieldValue.serverTimestamp(),
      endedBy: uid
    }, { merge: true }).catch(() => {});

    // Lock chat for this booking
    await _p3_lockChatForBooking(bid, bk);

    if (typeof curSesBid !== 'undefined') window.curSesBid = null;
    if (typeof curSesBk !== 'undefined') window.curSesBk = null;
    if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
    if (typeof go === 'function') go('dashboard');
    setTimeout(() => { if (typeof dNav === 'function') dNav('sessions'); }, 300);

    // Show review modal only for student
    const isStudent = bk.studentId === uid;
    if (isStudent && !bk.reviewed) {
      setTimeout(() => _p3_showStudentReview(bid, bk), 1000);
    }

    // Notify admin
    _p3_notifyAdminSessionEnd(bid, bk);

  } catch (e) {
    console.error('[patch3] finalEnd:', e);
    _p3.toast('حدث خطأ أثناء إنهاء الجلسة: ' + e.message, 'err');
    if (typeof curSesBid !== 'undefined') window.curSesBid = null;
    if (typeof curSesBk !== 'undefined') window.curSesBk = null;
    if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
    if (typeof go === 'function') go('dashboard');
  }
}

// Cleanup media streams
function _p3_cleanupMedia() {
  if (typeof sesTInt !== 'undefined' && sesTInt) { clearInterval(sesTInt); }
  if (typeof _sesCountdownInterval !== 'undefined' && _sesCountdownInterval) { clearInterval(_sesCountdownInterval); }
  if (typeof sesChatL !== 'undefined' && sesChatL) { try { sesChatL(); } catch (e) {} }
  if (typeof pc !== 'undefined' && pc) { try { pc.close(); } catch (e) {} window.pc = null; }
  if (typeof locSt !== 'undefined' && locSt) { locSt.getTracks().forEach(t => t.stop()); window.locSt = null; }
  if (typeof scrSt !== 'undefined' && scrSt) { try { scrSt.getTracks().forEach(t => t.stop()); } catch (e) {} window.scrSt = null; }
}

/* ══════════════════════════════════════════════════════
   3. AUTO-END SESSION — إنهاء تلقائي عند انتهاء الوقت
   ══════════════════════════════════════════════════════ */
let _p3_autoEndTimer = null;

function _p3_startAutoEndTimer(bk, bid) {
  if (_p3_autoEndTimer) clearInterval(_p3_autoEndTimer);
  const endMs = typeof getBookingEndMs === 'function' ? getBookingEndMs(bk) : 0;
  if (!endMs) return;

  _p3_autoEndTimer = setInterval(async () => {
    const now = Date.now();
    if (now < endMs) return;

    clearInterval(_p3_autoEndTimer);
    _p3_autoEndTimer = null;

    // Time is up — check if session is still active
    const currentBid = typeof curSesBid !== 'undefined' ? curSesBid : null;
    if (currentBid !== bid) return; // Already left session

    _p3.toast('⏰ انتهى وقت الجلسة — يتم الإنهاء التلقائي', 'inf');

    setTimeout(async () => {
      try {
        _p3_cleanupMedia();
        const bSnap = await db.collection('bookings').doc(bid).get();
        const liveBk = bSnap.exists ? bSnap.data() : bk;
        const uid = typeof CU !== 'undefined' ? CU?.uid : null;

        await db.collection('bookings').doc(bid).update({
          status: 'completed',
          completedAt: firebase.firestore.FieldValue.serverTimestamp(),
          completedBy: 'system_timeout',
          actualDuration: liveBk.duration || 60,
          adminConfirmed: false,
          paymentStatus: 'pending_admin'
        }).catch(() => {});
        await db.collection('sessions').doc(bid).set({
          status: 'ended',
          endedAt: firebase.firestore.FieldValue.serverTimestamp(),
          endedBy: 'system_timeout'
        }, { merge: true }).catch(() => {});

        await _p3_lockChatForBooking(bid, liveBk);

        if (typeof curSesBid !== 'undefined') window.curSesBid = null;
        if (typeof curSesBk !== 'undefined') window.curSesBk = null;
        if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
        if (typeof go === 'function') go('dashboard');
        setTimeout(() => { if (typeof dNav === 'function') dNav('sessions'); }, 300);

        // Show review to student
        if (uid === liveBk.studentId && !liveBk.reviewed) {
          setTimeout(() => _p3_showStudentReview(bid, liveBk), 1200);
        }
        _p3_notifyAdminSessionEnd(bid, liveBk);

      } catch (e) {
        console.error('[patch3] autoEnd:', e);
        if (typeof curSesBid !== 'undefined') window.curSesBid = null;
        if (typeof curSesBk !== 'undefined') window.curSesBk = null;
        if (_p3.e('mainNav')) _p3.e('mainNav').style.display = '';
        if (typeof go === 'function') go('dashboard');
      }
    }, 2000);
  }, 5000); // check every 5 seconds
}

/* Hook into enterSession to start timer */
const _p3_origEnter = window.enterSession;
window.enterSession = async function (bookingId) {
  // Clear old timer
  if (_p3_autoEndTimer) { clearInterval(_p3_autoEndTimer); _p3_autoEndTimer = null; }
  try {
    const bSnap = await db.collection('bookings').doc(bookingId).get();
    if (bSnap.exists) {
      const bk = { id: bookingId, ...bSnap.data() };
      _p3_startAutoEndTimer(bk, bookingId);
    }
  } catch (e) {}
  return typeof _p3_origEnter === 'function' ? _p3_origEnter(bookingId) : undefined;
};

/* ══════════════════════════════════════════════════════
   4. CHAT LOCK — الشات يُقفل بعد إنهاء الجلسة نهائياً
   ══════════════════════════════════════════════════════ */
async function _p3_lockChatForBooking(bid, bk) {
  if (!bk || !bk.studentId || !bk.tutorId) return;
  try {
    const threadId = [bk.studentId, bk.tutorId].sort().join('_');
    await db.collection('chatLocks').doc(threadId).set({
      locked: true,
      lockedAt: firebase.firestore.FieldValue.serverTimestamp(),
      bookingId: bid,
      reason: 'session_completed'
    }, { merge: true });

    // Mirror lock message to chat
    await db.collection('messages').add({
      threadId,
      senderId: 'system',
      senderName: 'Skillak',
      receiverId: bk.studentId,
      receiverName: bk.studentName || '—',
      text: '🔒 انتهت الجلسة. تم قفل الشات تلقائياً. للتواصل مجدداً، احجز جلسة جديدة.',
      read: false,
      isSystem: true,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});
  } catch (e) { console.warn('[patch3] lockChat:', e); }
}

/* Patch refreshChatState to check chatLocks */
const _p3_origRefreshChat = window.refreshChatState;
window.refreshChatState = async function (otherUid) {
  const rel = typeof _p3_origRefreshChat === 'function' ? await _p3_origRefreshChat(otherUid) : {};
  if (!rel || !CU) return rel || {};

  // Extra check: is there a chat lock?
  try {
    const threadId = [CU.uid, otherUid].sort().join('_');
    const lockSnap = await db.collection('chatLocks').doc(threadId).get();
    if (lockSnap.exists && lockSnap.data().locked) {
      // Check if there's a new active session after the lock
      const [s1, s2] = await Promise.all([
        db.collection('bookings').where('studentId','==',CU.uid).where('tutorId','==',otherUid).get().catch(()=>({docs:[]})),
        db.collection('bookings').where('tutorId','==',CU.uid).where('studentId','==',otherUid).get().catch(()=>({docs:[]}))
      ]);
      const allBks = [...s1.docs, ...s2.docs].map(d=>({id:d.id,...d.data()}))
        .sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
      const latest = allBks[0];
      const lockTime = lockSnap.data().lockedAt?.seconds || 0;
      const latestTime = latest?.createdAt?.seconds || 0;

      // If latest booking is NEWER than the lock and is active → unlock
      if (latest && latestTime > lockTime && ['confirmed','active','paused'].includes(latest.status)) {
        // New session started after lock — allow chat
        rel.chatAllowed = true;
        rel.chatStatus = '✅ جلسة نشطة — الشات مفتوح';
      } else if (!latest || !['confirmed','active','paused'].includes(latest.status)) {
        rel.chatAllowed = false;
        rel.chatStatus = '🔒 انتهت الجلسة — الشات مقفل. احجز جلسة جديدة للمراسلة.';
      }
    }
  } catch (e) {}
  return rel;
};

/* ══════════════════════════════════════════════════════
   5. STUDENT-ONLY REVIEW — التقييم للطالب فقط بعد الجلسة
   ══════════════════════════════════════════════════════ */
function _p3_showStudentReview(bid, bk) {
  if (!bid || !bk) return;
  const uid = typeof CU !== 'undefined' ? CU?.uid : null;
  if (!uid || bk.studentId !== uid) return; // Only show to student

  if (typeof revBid !== 'undefined') window.revBid = bid;
  if (typeof revTid !== 'undefined') window.revTid = bk.tutorId;

  const ti = _p3.e('revTutorInfo');
  if (ti) {
    const tData = typeof allT !== 'undefined' ? allT.find(t => t.id === bk.tutorId) || {} : {};
    const bg = tData.color || '#fde68a';
    const avHTML = tData.photo
      ? `<img src="${tData.photo}" style="width:44px;height:44px;border-radius:50%;object-fit:cover">`
      : `<div style="width:44px;height:44px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center;font-weight:900;font-family:'Fraunces',serif;font-size:1.1rem">${(bk.tutorName||'م')[0]}</div>`;
    ti.innerHTML = `${avHTML}<div>
      <div style="font-weight:700;font-size:.9rem">${_p3.esc(bk.tutorName||'المعلم')}</div>
      <div style="font-size:.75rem;color:var(--muted)">${tData.category||'معلم'} · ${bk.date||''}</div>
    </div>`;
  }

  const sub = _p3.e('revSub');
  if (sub) sub.textContent = `كيف كانت جلستك مع ${bk.tutorName}؟`;

  if (typeof setSt === 'function') setSt(0);
  const cmt = _p3.e('revCmt');
  if (cmt) cmt.value = '';

  if (typeof openM === 'function') openM('revMod');
}

/* ══════════════════════════════════════════════════════
   6. ADMIN SESSION REPORT — تقرير الأدمن عن الجلسة
   ══════════════════════════════════════════════════════ */
window.openAdminSessionReport = async function (bid) {
  if (!bid) return;
  _p3_injectSessionReportModal();
  const modal = _p3.e('p3SessionReportMod');
  if (!modal) return;

  const content = _p3.e('p3ReportContent');
  if (content) content.innerHTML = '<div style="text-align:center;padding:40px"><div class="spin" style="margin:auto"></div><div style="color:var(--muted);margin-top:10px">جاري تحميل التقرير...</div></div>';

  if (typeof openM === 'function') openM('p3SessionReportMod');

  try {
    const [bSnap, chatSnap] = await Promise.all([
      db.collection('bookings').doc(bid).get(),
      db.collection('sessions').doc(bid).collection('chat').orderBy('createdAt','asc').get().catch(()=>({docs:[]}))
    ]);

    if (!bSnap.exists) {
      if (content) content.innerHTML = '<div style="padding:20px;color:var(--red)">لم يتم العثور على بيانات الجلسة</div>';
      return;
    }

    const bk = { id: bid, ...bSnap.data() };
    const msgs = chatSnap.docs.map(d => d.data());

    const statusMap = {
      pending: '⏳ بانتظار الموافقة', confirmed: '✅ مؤكدة', active: '🔴 نشطة',
      paused: '⏸️ موقوفة مؤقتاً', completed: '🏁 مكتملة', cancelled: '❌ ملغية', refunded: '↩️ مستردة'
    };

    const studentFee = Number(bk.studentFee || 0);
    const tutorFee = Number(bk.tutorFee ?? bk.fee ?? 0);
    const price = Number(bk.price || 0);
    const totalPaid = Number(bk.total || bk.price || 0);
    const tutorNet = price - tutorFee;
    const platformProfit = studentFee + tutorFee;

    const startedAt = bk.startedAt?.toDate ? bk.startedAt.toDate().toLocaleString('ar-EG') : '—';
    const completedAt = bk.completedAt?.toDate ? bk.completedAt.toDate().toLocaleString('ar-EG') : '—';
    const createdAt = bk.createdAt?.toDate ? bk.createdAt.toDate().toLocaleString('ar-EG') : '—';

    if (content) content.innerHTML = `
      <!-- Header -->
      <div style="background:linear-gradient(135deg,#0a0a1a,#0d1a2e);padding:20px;border-radius:0 0 16px 16px;margin:-24px -24px 20px;color:#fff">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <div>
            <div style="font-family:'Fraunces',serif;font-size:1.3rem;font-weight:900">${_p3.esc(bk.tutorName||'—')} × ${_p3.esc(bk.studentName||'—')}</div>
            <div style="font-size:.78rem;opacity:.6;margin-top:3px">${bk.date||'—'} · ${bk.timeLbl||bk.time||'—'} · ${bk.duration||60} دقيقة</div>
          </div>
          <span style="margin-right:auto;background:rgba(255,255,255,.12);border-radius:8px;padding:5px 12px;font-size:.82rem">${statusMap[bk.status]||bk.status||'—'}</span>
        </div>
      </div>

      <!-- Parties -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
        <div style="background:#f8fafc;border-radius:14px;padding:14px">
          <div style="font-size:.65rem;font-weight:800;letter-spacing:.08em;color:var(--teal);margin-bottom:6px">المعلم</div>
          <div style="font-weight:700">${_p3.esc(bk.tutorName||'—')}</div>
          <div style="font-size:.74rem;color:var(--muted);margin-top:3px">ID: ${(bk.tutorId||'').slice(0,12)}...</div>
        </div>
        <div style="background:#f8fafc;border-radius:14px;padding:14px">
          <div style="font-size:.65rem;font-weight:800;letter-spacing:.08em;color:#3b82f6;margin-bottom:6px">الطالب</div>
          <div style="font-weight:700">${_p3.esc(bk.studentName||'—')}</div>
          <div style="font-size:.74rem;color:var(--muted);margin-top:3px">ID: ${(bk.studentId||'').slice(0,12)}...</div>
        </div>
      </div>

      <!-- Timeline -->
      <div style="background:#f8fafc;border-radius:14px;padding:14px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.82rem;margin-bottom:10px">🕐 الجدول الزمني</div>
        <div style="display:grid;gap:6px">
          ${[
            ['📋 تاريخ الحجز', createdAt],
            ['📅 موعد الجلسة', `${bk.date||'—'} ${bk.timeLbl||bk.time||''}`],
            ['▶️ بداية الجلسة', startedAt],
            ['🏁 نهاية الجلسة', completedAt],
            ['⏱️ المدة الفعلية', (bk.actualDuration||bk.duration||60) + ' دقيقة'],
          ].map(([lbl, val]) => `
            <div style="display:flex;justify-content:space-between;font-size:.82rem;padding:5px 0;border-bottom:1px solid #eef2f7">
              <span style="color:#555">${lbl}</span>
              <strong>${_p3.esc(String(val))}</strong>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Financial -->
      <div style="background:linear-gradient(135deg,rgba(13,110,117,.06),rgba(13,110,117,.02));border:1px solid rgba(13,110,117,.15);border-radius:14px;padding:16px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.82rem;margin-bottom:10px;color:#0d6e75">💰 التفاصيل المالية</div>
        ${[
          ['سعر الجلسة (المعلن)', _p3.fmt(price) + ' ج.م'],
          ['رسوم الطالب (عمولة المنصة)', _p3.fmt(studentFee) + ' ج.م', '#ef4444'],
          ['إجمالي دفعه الطالب', _p3.fmt(totalPaid) + ' ج.م', '#1d4ed8'],
          ['عمولة المعلم (خصم المنصة)', _p3.fmt(tutorFee) + ' ج.م', '#ef4444'],
          ['صافي أرباح المعلم', _p3.fmt(tutorNet) + ' ج.م', '#059669'],
          ['إجمالي ربح المنصة', _p3.fmt(platformProfit) + ' ج.م', '#d97706'],
        ].map(([lbl, val, col]) => `
          <div style="display:flex;justify-content:space-between;font-size:.84rem;padding:7px 0;border-bottom:1px solid rgba(13,110,117,.1)">
            <span style="color:#555">${lbl}</span>
            <strong style="color:${col||'#111'}">${val}</strong>
          </div>
        `).join('')}

        <div style="margin-top:12px;padding-top:10px;border-top:2px solid rgba(13,110,117,.2)">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span style="font-weight:700;color:#0d6e75">حالة الدفع للمعلم</span>
            <span class="pill ${bk.adminConfirmed ? 'pc' : 'pp'}">${bk.adminConfirmed ? '✅ تم التحويل' : '⏳ بانتظار اعتماد الأدمن'}</span>
          </div>
        </div>
      </div>

      <!-- Chat Summary -->
      <div style="background:#f8fafc;border-radius:14px;padding:14px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.82rem;margin-bottom:10px">💬 نشاط الشات (${msgs.length} رسالة)</div>
        ${msgs.length ? `
          <div style="max-height:180px;overflow-y:auto;display:flex;flex-direction:column;gap:6px">
            ${msgs.map(m => `
              <div style="background:#fff;border-radius:10px;padding:8px 12px;border-right:3px solid ${m.senderId===bk.tutorId?'var(--teal)':'#3b82f6'}">
                <div style="font-size:.7rem;font-weight:700;color:var(--muted);margin-bottom:3px">${_p3.esc(m.senderName||'—')}</div>
                <div style="font-size:.8rem">${_p3.esc(m.text||'—')}</div>
              </div>
            `).join('')}
          </div>
        ` : '<div style="color:var(--muted);font-size:.8rem;text-align:center;padding:10px">لا توجد رسائل في هذه الجلسة</div>'}
      </div>

      <!-- Notes -->
      ${bk.note ? `
        <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:14px;padding:14px;margin-bottom:16px">
          <div style="font-weight:800;font-size:.82rem;margin-bottom:6px">📝 ملاحظة الطالب</div>
          <div style="font-size:.84rem">${_p3.esc(bk.note)}</div>
        </div>
      ` : ''}

      <!-- Admin Actions -->
      ${!bk.adminConfirmed && bk.status === 'completed' ? `
        <div style="background:#fff;border:1.5px solid rgba(13,110,117,.2);border-radius:14px;padding:16px;margin-bottom:8px">
          <div style="font-weight:800;font-size:.88rem;margin-bottom:12px;color:#111">⚙️ إجراءات الأدمن</div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-p" style="flex:1;min-width:140px" onclick="_p3_adminPayTutorFromReport('${bid}','${bk.tutorId}',${tutorNet})">
              ✅ تحويل ${_p3.fmt(tutorNet)} ج.م للمعلم
            </button>
            <button class="btn" style="flex:1;min-width:140px;background:linear-gradient(135deg,#dc2626,#b91c1c);color:#fff" onclick="_p3_adminRefundFromReport('${bid}','${bk.studentId}',${totalPaid})">
              ↩️ استرداد ${_p3.fmt(totalPaid)} ج.م للطالب
            </button>
          </div>
        </div>
      ` : ''}
    `;

  } catch (e) {
    if (content) content.innerHTML = `<div style="padding:20px;color:var(--red)">تعذر تحميل التقرير: ${e.message}</div>`;
  }
};

function _p3_injectSessionReportModal() {
  if (_p3.e('p3SessionReportMod')) return;
  const el = document.createElement('div');
  el.innerHTML = `
    <div id="p3SessionReportMod" class="mov hidden" style="z-index:2100" onclick="closeBg(event,'p3SessionReportMod')">
      <div class="modal" style="max-width:640px;max-height:90vh;overflow-y:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
          <div style="font-family:'Fraunces',serif;font-size:1.2rem;font-weight:900">📊 تقرير الجلسة</div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-gh btn-sm" onclick="window.print()">🖨️ طباعة</button>
            <button class="mc" onclick="closeM('p3SessionReportMod')">✕</button>
          </div>
        </div>
        <div id="p3ReportContent"></div>
      </div>
    </div>`;
  document.body.appendChild(el);
}

window._p3_adminPayTutorFromReport = async function (bid, tutorId, tutorNet) {
  if (!confirm(`تأكيد تحويل ${_p3.fmt(tutorNet)} ج.م لمحفظة المعلم؟`)) return;
  try {
    await db.runTransaction(async tx => {
      const wr = db.collection('wallets').doc(tutorId);
      const ws = await tx.get(wr);
      const wb = ws.exists ? (ws.data().balance || 0) : 0;
      tx.set(wr, { balance: +(wb + tutorNet).toFixed(2), userId: tutorId }, { merge: true });
      tx.update(db.collection('bookings').doc(bid), {
        adminConfirmed: true,
        tutorPaidAt: firebase.firestore.FieldValue.serverTimestamp(),
        tutorNetAmount: tutorNet,
        paymentStatus: 'paid'
      });
    });
    await db.collection('transactions').add({
      userId: tutorId, type: 'credit', kind: 'session_earnings',
      amount: tutorNet, currency: 'EGP', status: 'approved',
      bookingId: bid,
      description: `أرباح جلسة — معتمدة من الإدارة`,
      approvedBy: typeof CU !== 'undefined' ? CU?.uid : 'admin',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    _p3.toast(`✅ تم تحويل ${_p3.fmt(tutorNet)} ج.م للمعلم`, 'suc');
    if (typeof closeM === 'function') closeM('p3SessionReportMod');
    if (typeof adTab === 'function') adTab('bookings', document.querySelector('.adminTab'));
  } catch (e) {
    _p3.toast('خطأ: ' + e.message, 'err');
  }
};

window._p3_adminRefundFromReport = async function (bid, studentId, refundAmt) {
  if (!confirm(`تأكيد استرداد ${_p3.fmt(refundAmt)} ج.م للطالب؟`)) return;
  try {
    await db.runTransaction(async tx => {
      const wr = db.collection('wallets').doc(studentId);
      const ws = await tx.get(wr);
      const wb = ws.exists ? (ws.data().balance || 0) : 0;
      tx.set(wr, { balance: +(wb + refundAmt).toFixed(2), userId: studentId }, { merge: true });
      tx.update(db.collection('bookings').doc(bid), {
        status: 'refunded', adminConfirmed: true,
        adminRefundedAt: firebase.firestore.FieldValue.serverTimestamp(),
        paymentStatus: 'refunded'
      });
    });
    await db.collection('transactions').add({
      userId: studentId, type: 'credit', kind: 'refund',
      amount: refundAmt, currency: 'EGP', status: 'approved',
      bookingId: bid,
      description: `استرداد جلسة — قرار الإدارة`,
      approvedBy: typeof CU !== 'undefined' ? CU?.uid : 'admin',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    _p3.toast(`↩️ تم استرداد ${_p3.fmt(refundAmt)} ج.م للطالب`, 'suc');
    if (typeof closeM === 'function') closeM('p3SessionReportMod');
    if (typeof adTab === 'function') adTab('bookings', document.querySelector('.adminTab'));
  } catch (e) {
    _p3.toast('خطأ: ' + e.message, 'err');
  }
};

// Add report button to admin bookings table
const _p3_origAdTab2 = window.adTab;
window.adTab = async function (tab, el) {
  const res = typeof _p3_origAdTab2 === 'function' ? await _p3_origAdTab2(tab, el) : undefined;
  if (tab === 'bookings') {
    setTimeout(() => {
      document.querySelectorAll('#adCon tbody tr').forEach(row => {
        if (row.querySelector('.p3-report-btn')) return;
        const bid = row.getAttribute('data-bid') || _p3_extractBidFromRow(row);
        if (!bid) return;
        const td = row.querySelector('td:last-child');
        if (!td) return;
        const btn = document.createElement('button');
        btn.className = 'btn btn-gh btn-xs p3-report-btn';
        btn.textContent = '📊 تقرير';
        btn.onclick = () => window.openAdminSessionReport(bid);
        td.appendChild(btn);
      });
    }, 400);
  }
  return res;
};

function _p3_extractBidFromRow(row) {
  // Try to extract booking ID from inline onclick attributes
  const btns = row.querySelectorAll('button[onclick]');
  for (const btn of btns) {
    const m = btn.getAttribute('onclick')?.match(/['"]([a-zA-Z0-9]{15,})['"]/);
    if (m) return m[1];
  }
  return null;
}

/* ══════════════════════════════════════════════════════
   7. REAL-TIME DATA UPDATES — تحديث تلقائي سريع
   ══════════════════════════════════════════════════════ */
let _p3_walletListener = null;
let _p3_bookingsListener = null;

function _p3_startRealtimeListeners() {
  if (!CU || !CU.uid) return;
  const uid = CU.uid;

  // Wallet real-time
  if (!_p3_walletListener) {
    _p3_walletListener = db.collection('wallets').doc(uid).onSnapshot(snap => {
      if (!snap.exists) return;
      const bal = snap.data().balance || 0;
      if (typeof walBal !== 'undefined') window.walBal = bal;
      const nw = _p3.e('nwAmt');
      if (nw) nw.textContent = bal.toFixed(2) + ' ج.م';
      // Update wallet page if open
      const wb = _p3.e('wBal');
      if (wb) wb.textContent = bal.toFixed(2);
      const wdBal = _p3.e('wdBal');
      if (wdBal) wdBal.textContent = bal.toFixed(2) + ' ج.م';
    }, () => {});
  }

  // Bookings real-time (for dashboard refresh)
  if (!_p3_bookingsListener) {
    let isFirst = true;
    const q1 = db.collection('bookings').where('studentId', '==', uid);
    q1.onSnapshot(snap => {
      if (isFirst) { isFirst = false; return; }
      // Auto-refresh sessions tab if it's open
      const dashCon = _p3.e('dashCon');
      if (dashCon && typeof dashTab !== 'undefined' && (dashTab === 'sessions' || dashTab === 'overview')) {
        if (typeof dNav === 'function') setTimeout(() => dNav(dashTab), 200);
      }
    }, () => {});
  }
}

const _p3_origUpdNavU = window.updNavU;
window.updNavU = function () {
  if (typeof _p3_origUpdNavU === 'function') _p3_origUpdNavU();
  setTimeout(_p3_startRealtimeListeners, 800);
};

/* ══════════════════════════════════════════════════════
   8. PROFILE PHOTO REAL-TIME SYNC
   ══════════════════════════════════════════════════════ */
let _p3_profilePhotoListener = null;

function _p3_startProfilePhotoSync() {
  if (!CU || _p3_profilePhotoListener) return;

  _p3_profilePhotoListener = db.collection('users').doc(CU.uid).onSnapshot(snap => {
    if (!snap.exists) return;
    const data = snap.data();
    const photo = data.photo || '';
    const name = data.name || 'أ';
    const color = data.color || 'var(--amber)';

    if (typeof CP !== 'undefined' && CP) {
      Object.assign(CP, data);
    }

    // Update all avatar instances across the app
    const updateAv = (el) => {
      if (!el) return;
      if (photo) {
        el.innerHTML = `<img src="${photo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;
      } else {
        el.textContent = name[0] || 'أ';
        el.style.background = color;
      }
    };

    updateAv(_p3.e('navAv'));
    updateAv(_p3.e('sbAv'));

    const editPr = _p3.e('editAvPr');
    if (editPr && !window.selectedEditPhoto) updateAv(editPr);

    // Update in chat headers if current user's photo changed
    _p3_syncPhotoInChats(CU.uid, photo, name);

  }, () => {});
}

function _p3_syncPhotoInChats(uid, photo, name) {
  // Update any open chat that shows this user's messages
  const msgs = document.querySelectorAll('.mbub.mine img, .mrow.mine .ciav img');
  msgs.forEach(img => {
    if (photo) img.src = photo;
  });
}

/* Sync other users' photos in contact list */
window._p3_fetchUserPhoto = async function (uid) {
  try {
    const snap = await db.collection('users').doc(uid).get();
    if (snap.exists) return snap.data().photo || '';
  } catch (e) {}
  return '';
};

const _p3_origLoadContacts2 = window.loadContacts;
window.loadContacts = async function () {
  if (typeof _p3_origLoadContacts2 === 'function') await _p3_origLoadContacts2();
  // Sync photos from Firestore for each contact
  setTimeout(async () => {
    const items = document.querySelectorAll('.citem');
    for (const item of items) {
      const uid = item.id.replace('ci-', '');
      if (!uid || uid === 'undefined') continue;
      try {
        const snap = await db.collection('users').doc(uid).get();
        if (!snap.exists) continue;
        const data = snap.data();
        if (!data.photo) continue;
        const av = item.querySelector('.ciav');
        if (av && !av.querySelector('img')) {
          av.innerHTML = `<img src="${data.photo}" style="width:46px;height:46px;border-radius:50%;object-fit:cover">`;
        } else if (av && av.querySelector('img')) {
          av.querySelector('img').src = data.photo;
        }
      } catch (e) {}
    }
  }, 500);
};

const _p3_origUpdNavU2 = window.updNavU;
window.updNavU = function () {
  if (typeof _p3_origUpdNavU2 === 'function') _p3_origUpdNavU2();
  setTimeout(_p3_startProfilePhotoSync, 600);
};

/* ══════════════════════════════════════════════════════
   9. SESSION CONTROLS UI — واجهة تحكم الجلسة المُحسّنة
   ══════════════════════════════════════════════════════ */
function _p3_updateSessionControls() {
  const uid = typeof CU !== 'undefined' ? CU?.uid : null;
  const bk = typeof curSesBk !== 'undefined' ? curSesBk : null;
  if (!uid || !bk) return;

  const isStudent = bk.studentId === uid;
  const isTutor = bk.tutorId === uid;

  // Find end button and update its behavior/label
  const endBtn = _p3.e('endBtn');
  if (!endBtn) return;

  if (isStudent) {
    endBtn.innerHTML = '📵';
    endBtn.title = 'إنهاء الجلسة نهائياً';
    endBtn.style.background = 'linear-gradient(135deg, #dc2626, #b91c1c)';
    // Update the label below if exists
    const endLbl = endBtn.closest('.cwrap')?.querySelector('.clbl');
    if (endLbl) endLbl.textContent = 'إنهاء';
  } else if (isTutor) {
    endBtn.innerHTML = '🚪';
    endBtn.title = 'الخروج من الجلسة مؤقتاً (الطالب فقط يُنهي نهائياً)';
    endBtn.style.background = 'rgba(245,158,11,.25)';
    const endLbl = endBtn.closest('.cwrap')?.querySelector('.clbl');
    if (endLbl) endLbl.textContent = 'خروج';
  }
}

/* Hook into enterSession render */
const _p3_origEnter2 = window.enterSession;
window.enterSession = async function (bookingId) {
  const result = typeof _p3_origEnter2 === 'function' ? await _p3_origEnter2(bookingId) : undefined;
  setTimeout(_p3_updateSessionControls, 800);
  setTimeout(_p3_updateSessionControls, 2000); // retry after DOM settles
  return result;
};

/* ══════════════════════════════════════════════════════
   10. IMPROVED ERROR MESSAGES — رسائل خطأ واضحة
   ══════════════════════════════════════════════════════ */

// Enhanced validation for booking
const _p3_origConfirmBk = window.confirmBk;
window.confirmBk = async function () {
  if (!CU) { _p3.toast('🔐 يرجى تسجيل الدخول أولاً', 'err'); if (typeof openM === 'function') openM('loginMod'); return; }

  const selDateVal = typeof selDate !== 'undefined' ? selDate : null;
  const selTimeVal = typeof selTime !== 'undefined' ? selTime : null;
  const curTVal = typeof curT !== 'undefined' ? curT : null;

  if (!selDateVal) { _p3.toast('❌ يرجى اختيار تاريخ الجلسة أولاً', 'err'); return; }
  if (!selTimeVal) { _p3.toast('❌ يرجى اختيار وقت الجلسة أولاً', 'err'); return; }
  if (!curTVal) { _p3.toast('❌ لم يتم تحديد المعلم. يرجى الرجوع واختيار معلم', 'err'); return; }
  if (typeof canBookTarget === 'function' && !canBookTarget(curTVal.id)) {
    _p3.toast('⛔ لا يمكنك حجز جلسة مع نفسك أو كمعلّم', 'err'); return;
  }

  const fees = typeof calcBookingFees === 'function' ? calcBookingFees(curTVal.price) : { totalDue: 0 };
  const walBal2 = typeof walBal !== 'undefined' ? walBal : 0;
  if (walBal2 < fees.totalDue) {
    _p3.toast(`💳 رصيدك (${walBal2.toFixed(2)} ج.م) غير كافٍ. المطلوب: ${fees.totalDue.toFixed(2)} ج.م. يرجى شحن المحفظة أولاً.`, 'err');
    setTimeout(() => { if (typeof go === 'function') go('wallet'); }, 2000);
    return;
  }

  // Check for duplicate booking
  try {
    const existing = await db.collection('bookings')
      .where('studentId', '==', CU.uid)
      .where('tutorId', '==', curTVal.id)
      .where('date', '==', selDateVal)
      .where('time', '==', selTimeVal)
      .where('status', 'in', ['pending', 'confirmed'])
      .get();
    if (!existing.empty) {
      _p3.toast('⚠️ لديك حجز مسبق في نفس الوقت مع هذا المعلم. يرجى التحقق من جلساتك.', 'err');
      return;
    }
  } catch (e) {}

  return typeof _p3_origConfirmBk === 'function' ? _p3_origConfirmBk() : undefined;
};

// Better error for registration
const _p3_origDoReg = window.doReg;
window.doReg = async function () {
  const email = _p3.e('r2E')?.value?.trim();
  const pass = _p3.e('r2P')?.value;
  const first = _p3.e('r2F')?.value?.trim();
  const phone = _p3.e('r2Ph')?.value?.trim();

  if (!first) { _p3.toast('❌ يرجى إدخال اسمك الأول', 'err'); return; }
  if (!email) { _p3.toast('❌ يرجى إدخال البريد الإلكتروني', 'err'); return; }
  if (!email.includes('@') || !email.includes('.')) { _p3.toast('❌ البريد الإلكتروني غير صحيح — مثال: name@gmail.com', 'err'); return; }
  if (!pass || pass.length < 6) { _p3.toast('❌ كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'err'); return; }
  if (!phone || phone.length < 10) { _p3.toast('❌ يرجى إدخال رقم هاتف صحيح (10 أرقام على الأقل)', 'err'); return; }
  if (!/^\d+$/.test(phone.replace(/[\s+\-]/g, ''))) { _p3.toast('❌ رقم الهاتف يجب أن يحتوي على أرقام فقط', 'err'); return; }

  return typeof _p3_origDoReg === 'function' ? _p3_origDoReg() : undefined;
};

// Better error for withdrawal
const _p3_origSubmitWithdrawal = window.submitWithdrawal;
window.submitWithdrawal = async function () {
  const amtEl = _p3.e('wdAmt');
  const amt = parseFloat(amtEl?.value || 0);
  const walBal3 = typeof walBal !== 'undefined' ? walBal : 0;

  if (!amt || isNaN(amt)) { _p3.toast('❌ يرجى إدخال المبلغ المطلوب سحبه', 'err'); return; }
  if (amt < 100) { _p3.toast('❌ الحد الأدنى للسحب هو 100 ج.م', 'err'); return; }
  if (amt > walBal3) { _p3.toast(`❌ رصيدك الحالي (${walBal3.toFixed(2)} ج.م) أقل من المبلغ المطلوب سحبه`, 'err'); return; }

  return typeof _p3_origSubmitWithdrawal === 'function' ? _p3_origSubmitWithdrawal() : undefined;
};

/* ══════════════════════════════════════════════════════
   11. ADMIN SESSION NOTIFICATION — إشعار الأدمن
   ══════════════════════════════════════════════════════ */
async function _p3_notifyAdminSessionEnd(bid, bk) {
  try {
    await db.collection('adminNotifications').add({
      type: 'session_completed',
      bookingId: bid,
      tutorName: bk.tutorName || '—',
      studentName: bk.studentName || '—',
      price: bk.price || 0,
      tutorFee: bk.tutorFee || 0,
      tutorNet: Number(bk.price || 0) - Number(bk.tutorFee ?? bk.fee ?? 0),
      date: bk.date || '—',
      read: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      message: `انتهت الجلسة بين ${bk.studentName} و${bk.tutorName}. يتطلب اعتمادك لتحويل الأرباح.`
    });
  } catch (e) { /* silent */ }
}

/* Admin badge for pending session payments */
function _p3_updateAdminPaymentBadge() {
  if (!CU || typeof CP === 'undefined' || CP?.role !== 'admin') return;
  db.collection('bookings')
    .where('status', '==', 'completed')
    .where('adminConfirmed', '==', false)
    .get().then(snap => {
      const count = snap.size || 0;
      const badge = _p3.e('admBkBadge');
      if (badge) {
        if (count > 0) {
          badge.textContent = count > 9 ? '9+' : count;
          badge.classList.remove('hidden');
        } else {
          badge.classList.add('hidden');
        }
      }
    }).catch(() => {});
}

/* ══════════════════════════════════════════════════════
   12. TEACHER RESTRICTION — المعلم لا يرى نموذج الحجز
   ══════════════════════════════════════════════════════ */
const _p3_origOpenProf = window.openProf;
window.openProf = async function (id) {
  const result = typeof _p3_origOpenProf === 'function' ? await _p3_origOpenProf(id) : undefined;
  setTimeout(() => {
    const role = typeof CP !== 'undefined' ? CP?.role : null;
    if (!role || role === 'learner') return; // Students can book

    const sidebar = _p3.e('profSidebar');
    if (!sidebar) return;

    // For tutors and admins: replace booking form with info panel
    if (role === 'tutor' || role === 'admin') {
      const bksb = sidebar.querySelector('.bksb');
      if (!bksb || bksb.querySelector('.p3-teacher-notice')) return;

      // Hide date picker, slots, book button
      bksb.querySelectorAll('.fg, #slotsArea').forEach(el => el.style.display = 'none');
      bksb.querySelectorAll('button[onclick*="openBkMod"], button[onclick*="onDateChg"]')
        .forEach(el => el.style.display = 'none');

      const notice = document.createElement('div');
      notice.className = 'p3-teacher-notice';
      notice.style.cssText = 'padding:16px;background:rgba(13,110,117,.06);border:1px solid rgba(13,110,117,.15);border-radius:14px;margin-bottom:12px;text-align:center';
      notice.innerHTML = `
        <div style="font-size:2rem;margin-bottom:8px">👨‍🏫</div>
        <div style="font-weight:800;font-size:.9rem;margin-bottom:4px">عرض ملف معلم</div>
        <div style="font-size:.78rem;color:var(--muted);line-height:1.6">
          أنت مسجّل كمعلم — الحجز متاح للطلاب فقط.<br/>
          يمكنك التواصل مع هذا المعلم عبر الشات.
        </div>`;
      bksb.insertBefore(notice, bksb.firstChild);
    }
  }, 300);
  return result;
};

/* ══════════════════════════════════════════════════════
   13. PLATFORM EMAIL — بريد المنصة
   ══════════════════════════════════════════════════════ */
// Add support email to contact/support areas
function _p3_injectPlatformEmail() {
  // Add to contact section if exists
  const contactEls = document.querySelectorAll('[data-platform-email], .platform-email');
  contactEls.forEach(el => { el.textContent = PLATFORM_EMAIL; el.href = `mailto:${PLATFORM_EMAIL}`; });

  // Check footer
  const footer = document.querySelector('footer, .footer, #footer');
  if (footer && !footer.querySelector('.p3-email-link')) {
    const emailLink = document.createElement('a');
    emailLink.href = `mailto:${PLATFORM_EMAIL}`;
    emailLink.className = 'p3-email-link';
    emailLink.textContent = PLATFORM_EMAIL;
    emailLink.style.cssText = 'color:var(--teal);display:block;margin-top:6px;font-size:.8rem';
    footer.appendChild(emailLink);
  }
}

/* ══════════════════════════════════════════════════════
   14. endSessionFromDash — STUDENT ONLY
   ══════════════════════════════════════════════════════ */
window.endSessionFromDash = async function (bid) {
  if (!bid) return;
  const uid = typeof CU !== 'undefined' ? CU?.uid : null;
  if (!uid) { _p3.toast('يرجى تسجيل الدخول', 'err'); return; }

  try {
    const bSnap = await db.collection('bookings').doc(bid).get();
    if (!bSnap.exists) { _p3.toast('❌ لم يتم العثور على الجلسة', 'err'); return; }
    const bk = { id: bid, ...bSnap.data() };
    const isStudent = bk.studentId === uid;
    const isTutor = bk.tutorId === uid;

    if (isStudent) {
      if (!confirm('إنهاء هذه الجلسة نهائياً؟ لن يتمكن أحد من الدخول بعد الإنهاء.')) return;
      await db.collection('bookings').doc(bid).update({
        status: 'completed',
        completedAt: firebase.firestore.FieldValue.serverTimestamp(),
        completedBy: uid,
        adminConfirmed: false,
        paymentStatus: 'pending_admin'
      });
      await db.collection('sessions').doc(bid).set({
        status: 'ended', endedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(() => {});
      await _p3_lockChatForBooking(bid, bk);
      _p3_notifyAdminSessionEnd(bid, bk);
      _p3.toast('✅ تم إنهاء الجلسة', 'suc');
      if (!bk.reviewed) setTimeout(() => _p3_showStudentReview(bid, bk), 700);
    } else if (isTutor) {
      if (!confirm('الخروج من الجلسة مؤقتاً؟ الجلسة ستبقى نشطة حتى ينهيها الطالب.')) return;
      const endMs = typeof getBookingEndMs === 'function' ? getBookingEndMs(bk) : 0;
      await db.collection('bookings').doc(bid).set({
        status: 'paused',
        lastPausedAt: firebase.firestore.FieldValue.serverTimestamp(),
        sessionEndsAtMs: endMs,
        pausedBy: uid
      }, { merge: true }).catch(() => {});
      _p3.toast('⏸️ تم الخروج من الجلسة مؤقتاً', 'inf');
    } else {
      _p3.toast('⛔ غير مصرح لك بهذا الإجراء', 'err'); return;
    }

    if (typeof dNav === 'function') setTimeout(() => dNav('sessions'), 300);
  } catch (e) {
    _p3.toast('خطأ: ' + e.message, 'err');
  }
};

/* ══════════════════════════════════════════════════════
   15. SESSION BAR — update controls based on role
   ══════════════════════════════════════════════════════ */
// Patch the session controls HTML to show correct labels
const _p3_origEnter3 = window.enterSession;
window.enterSession = async function (bookingId) {
  const result = typeof _p3_origEnter3 === 'function' ? await _p3_origEnter3(bookingId) : undefined;

  setTimeout(() => {
    const bk = typeof curSesBk !== 'undefined' ? curSesBk : null;
    const uid = typeof CU !== 'undefined' ? CU?.uid : null;
    if (!bk || !uid) return;

    const isStudent = bk.studentId === uid;
    const isTutor = bk.tutorId === uid;
    const endBtn = _p3.e('endBtn');

    if (endBtn) {
      if (isStudent) {
        endBtn.innerHTML = '📵';
        endBtn.style.cssText = 'width:56px;height:56px;border-radius:50%;border:none;cursor:pointer;font-size:1.4rem;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#dc2626,#b91c1c);box-shadow:0 4px 15px rgba(220,38,38,.4)';
        endBtn.title = 'إنهاء الجلسة نهائياً (للطالب فقط)';
        const lbl = endBtn.closest?.('.cwrap')?.querySelector?.('.clbl');
        if (lbl) lbl.textContent = 'إنهاء نهائي';
      } else if (isTutor) {
        endBtn.innerHTML = '🚪';
        endBtn.style.cssText = 'width:56px;height:56px;border-radius:50%;border:none;cursor:pointer;font-size:1.4rem;display:flex;align-items:center;justify-content:center;background:rgba(245,158,11,.25);box-shadow:0 2px 8px rgba(0,0,0,.2)';
        endBtn.title = 'الخروج مؤقتاً (الجلسة لا تزال نشطة للطالب)';
        const lbl = endBtn.closest?.('.cwrap')?.querySelector?.('.clbl');
        if (lbl) lbl.textContent = 'خروج مؤقت';
      }
    }
  }, 1500);

  return result;
};

/* ══════════════════════════════════════════════════════
   16. CHAT STATUS — حالة الشات بعد الجلسة
   ══════════════════════════════════════════════════════ */
const _p3_origSetChatUiState = window.setChatUiState;
window.setChatUiState = function (allowed, statusText, showCall) {
  if (typeof _p3_origSetChatUiState === 'function') {
    _p3_origSetChatUiState(allowed, statusText, showCall);
  }

  const status = _p3.e('chatHdrStatus');
  if (!status || !statusText) return;

  // Color the status based on state
  if (!allowed && statusText.includes('مقفل')) {
    status.style.color = '#ef4444';
  } else if (allowed) {
    status.style.color = 'var(--teal)';
  } else {
    status.style.color = 'var(--muted)';
  }
};

/* ══════════════════════════════════════════════════════
   BOOT
   ══════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  _p3_injectPlatformEmail();

  // Add print styles for session reports
  const printStyle = document.createElement('style');
  printStyle.textContent = `
    @media print {
      body > *:not(#p3SessionReportMod) { display: none !important; }
      #p3SessionReportMod { position: static !important; background: none !important; }
      #p3SessionReportMod .modal { box-shadow: none !important; max-height: none !important; }
    }
    /* Session controls role-based styling */
    .ses-role-badge {
      font-size: .65rem;
      padding: 3px 8px;
      border-radius: 20px;
      font-weight: 700;
    }
    .ses-role-student { background: rgba(59,130,246,.15); color: #1d4ed8; }
    .ses-role-tutor { background: rgba(13,110,117,.15); color: #0d6e75; }
  `;
  document.head.appendChild(printStyle);
});

/* After login, start admin badge updates */
const _p3_origUpdNavU3 = window.updNavU;
window.updNavU = function () {
  if (typeof _p3_origUpdNavU3 === 'function') _p3_origUpdNavU3();
  setTimeout(_p3_updateAdminPaymentBadge, 1500);
  setInterval(_p3_updateAdminPaymentBadge, 60000); // refresh every minute
};

console.log(`✅ Skillak patch3.js v5.0 loaded | Contact: ${PLATFORM_EMAIL}`);
