/* ═══════════════════════════════════════════════════════════════════
   patch3.js — Skillak Platform v5.0 | skillak.hub@gmail.com
   ═══════════════════════════════════════════════════════════════════ */
'use strict';

const PLATFORM_EMAIL = 'skillak.hub@gmail.com';
const _q = id => document.getElementById(id);
const _esc3 = v => String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const _fmt3 = n => Number(n||0).toFixed(2);
const _toast = (m,t='') => { if(typeof showT==='function') showT(m,t); };

/* ══════════════════════════════════════════════════════
   1. DISABLE AUTO-TRANSFER — الأدمن فقط يحوّل الأرباح
   ══════════════════════════════════════════════════════ */
window._doTransferEarnings = async () => {};

/* ══════════════════════════════════════════════════════
   2. SESSION: زر الإنهاء داخل الجلسة = خروج مؤقت فقط
   ══════════════════════════════════════════════════════ */
window.endSession = async function () {
  const bid = typeof curSesBid!=='undefined'?curSesBid:null;
  const bk  = typeof curSesBk!=='undefined'?curSesBk:null;
  const uid  = typeof CU!=='undefined'?CU?.uid:null;
  if (!bid||!bk||!uid) { _p3_cleanup(); if(_q('mainNav'))_q('mainNav').style.display=''; if(typeof go==='function')go('dashboard'); return; }
  if (!confirm('الخروج من الجلسة مؤقتاً؟\n\nالجلسة ستبقى نشطة ويمكنك العودة لاحقاً.\nلإنهاء الجلسة نهائياً: اضغط "إنهاء الجلسة" من قائمة جلساتي.')) return;
  _p3_cleanup();
  try {
    const endMs = typeof getBookingEndMs==='function'?getBookingEndMs(bk):0;
    await db.collection('bookings').doc(bid).set({
      status:'paused', lastPausedAt:firebase.firestore.FieldValue.serverTimestamp(),
      sessionEndsAtMs:endMs||bk.sessionEndsAtMs||0, pausedBy:uid
    },{merge:true}).catch(()=>{});
    await db.collection('sessions').doc(bid).set({
      status:'paused', pausedAt:firebase.firestore.FieldValue.serverTimestamp()
    },{merge:true}).catch(()=>{});
  } catch(e){}
  window.curSesBid=null; window.curSesBk=null;
  if(_q('mainNav'))_q('mainNav').style.display='';
  if(typeof go==='function'){go('dashboard');setTimeout(()=>{if(typeof dNav==='function')dNav('sessions');},300);}
  _toast('خرجت من الجلسة مؤقتاً — يمكنك العودة في أي وقت','inf');
};

function _p3_cleanup(){
  if(typeof sesTInt!=='undefined'&&sesTInt)clearInterval(sesTInt);
  if(typeof _sesCountdownInterval!=='undefined'&&_sesCountdownInterval)clearInterval(_sesCountdownInterval);
  if(typeof sesChatL!=='undefined'&&sesChatL){try{sesChatL();}catch(e){}}
  if(typeof pc!=='undefined'&&pc){try{pc.close();}catch(e){} window.pc=null;}
  if(typeof locSt!=='undefined'&&locSt){locSt.getTracks().forEach(t=>t.stop());window.locSt=null;}
  if(typeof scrSt!=='undefined'&&scrSt){try{scrSt.getTracks().forEach(t=>t.stop());}catch(e){}window.scrSt=null;}
}

/* ══════════════════════════════════════════════════════
   3. إنهاء الجلسة نهائياً — للطالب فقط، من قائمة جلساتي
   ══════════════════════════════════════════════════════ */
window.endSessionPermanently = async function(bid){
  const uid = typeof CU!=='undefined'?CU?.uid:null;
  if(!uid||!bid){_toast('خطأ في البيانات','err');return;}
  try{
    const bSnap = await db.collection('bookings').doc(bid).get();
    if(!bSnap.exists){_toast('لم يتم العثور على الجلسة','err');return;}
    const bk = {id:bid,...bSnap.data()};
    if(bk.studentId!==uid){_toast('الطالب فقط من يملك صلاحية إنهاء الجلسة نهائياً','err');return;}
    if(!['confirmed','active','paused'].includes(bk.status)){_toast('هذه الجلسة لا يمكن إنهاؤها','err');return;}
    if(!confirm(`إنهاء جلسة "${bk.tutorName}" نهائياً؟\n\nلن يتمكن أحد من الدخول بعد الإنهاء.\nسيتم تحويل الأرباح بعد مراجعة الإدارة.`))return;
    await db.collection('bookings').doc(bid).update({
      status:'completed', completedAt:firebase.firestore.FieldValue.serverTimestamp(),
      completedBy:uid, adminConfirmed:false, paymentStatus:'pending_admin',
      actualDuration:bk.actualDuration||bk.duration||60
    });
    await db.collection('sessions').doc(bid).set({
      status:'ended', endedAt:firebase.firestore.FieldValue.serverTimestamp(), endedBy:uid
    },{merge:true}).catch(()=>{});
    // Lock chat
    const threadId=[bk.studentId,bk.tutorId].sort().join('_');
    await db.collection('chatLocks').doc(threadId).set({
      locked:true, lockedAt:firebase.firestore.FieldValue.serverTimestamp(), bookingId:bid
    },{merge:true}).catch(()=>{});
    await db.collection('messages').add({
      threadId, senderId:'system', senderName:'Skillak', receiverId:bk.studentId,
      receiverName:bk.studentName||'',
      text:'انتهت الجلسة. تم قفل الشات تلقائياً. احجز جلسة جديدة للمراسلة.',
      read:false, isSystem:true, createdAt:firebase.firestore.FieldValue.serverTimestamp()
    }).catch(()=>{});
    await db.collection('adminNotifications').add({
      type:'session_completed', bookingId:bid, tutorName:bk.tutorName||'',
      studentName:bk.studentName||'', price:bk.price||0,
      tutorNet:Number(bk.price||0)-Number(bk.tutorFee??bk.fee??0),
      read:false, createdAt:firebase.firestore.FieldValue.serverTimestamp()
    }).catch(()=>{});
    _toast('تم إنهاء الجلسة نهائياً','suc');
    if(!bk.reviewed) setTimeout(()=>_p3_showReview(bid,bk),800);
    if(typeof dNav==='function') setTimeout(()=>dNav('sessions'),400);
  }catch(e){_toast('خطأ: '+e.message,'err');}
};

/* ══════════════════════════════════════════════════════
   4. AUTO END WHEN TIMER EXPIRES
   ══════════════════════════════════════════════════════ */
let _p3_autoEndTimer=null;
function _p3_startAutoEnd(bk,bid){
  if(_p3_autoEndTimer)clearInterval(_p3_autoEndTimer);
  const endMs=typeof getBookingEndMs==='function'?getBookingEndMs(bk):0;
  if(!endMs)return;
  _p3_autoEndTimer=setInterval(async()=>{
    if(Date.now()<endMs)return;
    clearInterval(_p3_autoEndTimer);_p3_autoEndTimer=null;
    const curBid=typeof curSesBid!=='undefined'?curSesBid:null;
    if(curBid!==bid)return;
    _toast('انتهى وقت الجلسة — يتم الإغلاق التلقائي','inf');
    setTimeout(async()=>{
      _p3_cleanup();
      await db.collection('bookings').doc(bid).update({
        status:'completed', completedAt:firebase.firestore.FieldValue.serverTimestamp(),
        completedBy:'system_timeout', adminConfirmed:false, paymentStatus:'pending_admin'
      }).catch(()=>{});
      await db.collection('sessions').doc(bid).set({status:'ended',endedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true}).catch(()=>{});
      const bkF=(await db.collection('bookings').doc(bid).get().catch(()=>null))?.data()||bk;
      const uid=typeof CU!=='undefined'?CU?.uid:null;
      if(uid===bkF.studentId&&!bkF.reviewed)setTimeout(()=>_p3_showReview(bid,bkF),1000);
      window.curSesBid=null;window.curSesBk=null;
      if(_q('mainNav'))_q('mainNav').style.display='';
      if(typeof go==='function'){go('dashboard');setTimeout(()=>{if(typeof dNav==='function')dNav('sessions');},300);}
    },2000);
  },5000);
}

const _p3_enterOrig=window.enterSession;
window.enterSession=async function(bookingId){
  if(_p3_autoEndTimer){clearInterval(_p3_autoEndTimer);_p3_autoEndTimer=null;}
  try{const s=await db.collection('bookings').doc(bookingId).get();if(s.exists)_p3_startAutoEnd({id:bookingId,...s.data()},bookingId);}catch(e){}
  return typeof _p3_enterOrig==='function'?_p3_enterOrig(bookingId):undefined;
};

/* ══════════════════════════════════════════════════════
   5. REVIEW — للطالب فقط بعد الجلسة
   ══════════════════════════════════════════════════════ */
function _p3_showReview(bid,bk){
  const uid=typeof CU!=='undefined'?CU?.uid:null;
  if(!uid||bk.studentId!==uid)return;
  window.revBid=bid;window.revTid=bk.tutorId;
  const ti=_q('revTutorInfo');
  if(ti){
    const tD=typeof allT!=='undefined'?allT.find(t=>t.id===bk.tutorId)||{}:{};
    const bg=tD.color||'#fde68a';
    const av=tD.photo?`<img src="${tD.photo}" style="width:44px;height:44px;border-radius:50%;object-fit:cover">`
      :`<div style="width:44px;height:44px;border-radius:50%;background:${bg};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:1.1rem">${(bk.tutorName||'م')[0]}</div>`;
    ti.innerHTML=`${av}<div><div style="font-weight:700">${_esc3(bk.tutorName||'المعلم')}</div><div style="font-size:.75rem;color:var(--muted)">${tD.category||'معلم'} · ${bk.date||''}</div></div>`;
  }
  const sub=_q('revSub');if(sub)sub.textContent=`كيف كانت جلستك مع ${bk.tutorName}؟`;
  if(typeof setSt==='function')setSt(0);
  const cmt=_q('revCmt');if(cmt)cmt.value='';
  if(typeof openM==='function')openM('revMod');
}

/* ══════════════════════════════════════════════════════
   6. bkTblHTML — زر "إنهاء الجلسة" خارج الجلسة
   ══════════════════════════════════════════════════════ */
window.bkTblHTML=function(list){
  if(!list||!list.length)return`<div style="text-align:center;padding:50px 20px;color:var(--muted)">
    <div style="font-size:3rem;margin-bottom:12px">📭</div>
    <p style="font-weight:700;font-size:1rem;margin-bottom:6px">لا توجد جلسات بعد</p>
    <a style="color:var(--teal);cursor:pointer;font-weight:700" onclick="go('explore')">اعثر على معلم واحجز الآن ←</a>
  </div>`;
  const stL={pending:'⏳ بانتظار الموافقة',confirmed:'✅ مؤكدة',active:'🔴 نشطة الآن',paused:'⏸️ موقوفة مؤقتاً',completed:'🏁 مكتملة',cancelled:'❌ ملغية',refunded:'↩️ مستردة'};
  const stC={pending:'pp',confirmed:'pc',active:'pc',paused:'pp',completed:'pco',cancelled:'pca',refunded:'pc'};
  const uid=typeof CU!=='undefined'?CU?.uid:null;
  const isMob=window.innerWidth<=768;
  const rows=list.map(b=>{
    const isS=b.studentId===uid,isTut=b.tutorId===uid;
    const other=isS?b.tutorName:b.studentName;
    const otherUid=isS?b.tutorId:b.studentId;
    const canJoin=typeof canJoinSession==='function'?canJoinSession(b):['confirmed','active','paused'].includes(b.status);
    const canEndPerm=isS&&['confirmed','active','paused'].includes(b.status);
    const canRev=isS&&b.status==='completed'&&!b.reviewed;
    const canCan=isS&&b.status==='pending';
    const canTutorAct=isTut&&b.status==='pending';
    const canChat=otherUid&&uid!==otherUid&&['confirmed','active','paused'].includes(b.status);
    const safeName=(_esc3(other||'—')).replace(/'/g,"\\'");
    const safeUid=(otherUid||'').replace(/'/g,"\\'");
    const avBg=typeof ABG!=='undefined'?ABG[(other?.charCodeAt(0)||0)%ABG.length]:'#fde68a';
    const acts=`
      ${canTutorAct?`<button class="btn btn-s btn-xs" onclick="tutorApproveBk('${b.id}','${b.studentId}',${b.total||b.price||0})">✅ موافقة</button><button class="btn btn-d btn-xs" onclick="tutorRejectBk('${b.id}','${b.studentId}',${b.total||b.price||0})">❌ رفض</button>`:''}
      ${canJoin?`<button class="btn btn-xs" style="background:linear-gradient(135deg,#0d6e75,#14b8a6);color:#fff;font-weight:800" onclick="enterSession('${b.id}')">🎥 دخول الجلسة</button>`:''}
      ${canEndPerm?`<button class="btn btn-xs" style="background:linear-gradient(135deg,#dc2626,#b91c1c);color:#fff;font-weight:700" onclick="endSessionPermanently('${b.id}')">⏹ إنهاء الجلسة</button>`:''}
      ${canChat?`<button class="btn btn-xs" style="background:#25d366;color:#fff" onclick="openChatWith('${safeUid}','${safeName}','','','','${_esc3((other||'؟')[0]}')">💬 شات</button>`:''}
      ${canRev?`<button class="btn btn-a btn-xs" onclick="openRevFromBk('${b.id}','${b.tutorId}','${_esc3(b.tutorName||'')}')">⭐ قيّم</button>`:''}
      ${canCan?`<button class="btn btn-xs" style="background:transparent;color:var(--red);border:1.5px solid var(--red);border-radius:var(--rxs)" onclick="cancelBk('${b.id}',${b.total||b.price||0})">إلغاء</button>`:''}
      ${!canTutorAct&&!canJoin&&!canEndPerm&&!canRev&&!canCan&&!canChat?'<span style="color:var(--muted);font-size:.78rem">—</span>':''}`;
    if(isMob)return`<div class="bkcard${['active'].includes(b.status)?' bkcard-active':''}" style="margin-bottom:12px">
      <div class="bkcard-h"><div style="display:flex;align-items:center;gap:10px;min-width:0">
        <div class="tav" style="background:${avBg};flex-shrink:0">${_esc3((other||'؟')[0])}</div>
        <div style="min-width:0"><div class="bkcard-title">${_esc3(other||'—')}</div>
          <div class="bkcard-sub">${isS?'معلم':'طالب'} · ${_esc3(b.date||'—')} · ${_esc3(b.timeLbl||b.time||'')}</div>
        </div></div>
        <span class="pill ${stC[b.status]||'pp'}">${stL[b.status]||b.status}</span>
      </div>
      <div class="bkcard-meta"><span class="tag">⏱️ ${b.duration||60} دق</span><span class="tag tag-a">💰 ${_fmt3(b.price)} ج.م</span></div>
      <div class="bkcard-actions">${acts}</div>
    </div>`;
    return`<tr style="${['active'].includes(b.status)?'background:rgba(13,110,117,.04)':''}">
      <td><div style="display:flex;align-items:center;gap:9px"><div class="tav" style="background:${avBg}">${_esc3((other||'؟')[0])}</div>
        <div><div style="font-weight:700;font-size:.87rem">${_esc3(other||'—')}</div><div style="font-size:.71rem;color:var(--muted)">${isS?'معلم':'طالب'}</div></div></div></td>
      <td><div style="font-weight:600;font-size:.86rem">${_esc3(b.date||'—')}</div><div style="font-size:.76rem;color:var(--muted)">${_esc3(b.timeLbl||b.time||'')} · ${b.duration||60} دق</div></td>
      <td style="font-weight:700;color:var(--teal)">${_fmt3(b.price)} ج.م</td>
      <td><span class="pill ${stC[b.status]||'pp'}">${stL[b.status]||b.status}</span></td>
      <td><div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${acts}</div></td>
    </tr>`;
  });
  if(isMob)return`<div class="bkcards">${rows.join('')}</div>`;
  return`<div class="dtbl-wrap"><table class="dtbl"><thead><tr><th>الطرف الآخر</th><th>التاريخ والوقت</th><th>المبلغ</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
};

/* ══════════════════════════════════════════════════════
   7. DASHBOARD "BOTH" — لوحة الطالب والمعلم معاً
   ══════════════════════════════════════════════════════ */
window.rdOverview=async function(el){
  if(!CU||!CP)return;
  if(CP.role!=='both')return _p3_rdSingle(el);
  el.innerHTML='<div style="display:flex;align-items:center;justify-content:center;height:200px"><div class="spin"></div></div>';
  const uid=CU.uid;
  try{
    const[sb,tb]=await Promise.all([
      db.collection('bookings').where('studentId','==',uid).get().catch(()=>({docs:[]})),
      db.collection('bookings').where('tutorId','==',uid).get().catch(()=>({docs:[]}))
    ]);
    const sBks=sb.docs.map(d=>({id:d.id,...d.data()}));
    const tBks=tb.docs.map(d=>({id:d.id,...d.data()}));
    const sComp=sBks.filter(b=>b.status==='completed').length;
    const sUp=sBks.filter(b=>['pending','confirmed','active','paused'].includes(b.status)).length;
    const sPend=sBks.filter(b=>b.status==='pending').length;
    const tComp=tBks.filter(b=>b.status==='completed').length;
    const tUp=tBks.filter(b=>['pending','confirmed','active','paused'].includes(b.status)).length;
    const tPend=tBks.filter(b=>b.status==='pending').length;
    const tEarn=tBks.filter(b=>b.status==='completed').reduce((s,b)=>s+Number((b.price||0)-Number(b.tutorFee??b.fee??0)),0);
    const recent=[...sBks,...tBks].filter((b,i,a)=>a.findIndex(x=>x.id===b.id)===i)
      .sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).slice(0,10);
    const walSnap=await db.collection('wallets').doc(uid).get().catch(()=>null);
    const bal=walSnap?.exists?(walSnap.data().balance||0):0;

    el.innerHTML=`
    <div class="dashphdr">
      <div><div style="font-size:.7rem;font-weight:800;letter-spacing:.1em;color:var(--amber);margin-bottom:3px">لوحة مزدوجة</div>
        <div class="dashph">مرحباً، ${_esc3(CP.name?.split(' ')[0]||'أهلاً')} 👋</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-p" onclick="go('explore')">+ احجز جلسة</button>
        <button class="btn btn-gh" onclick="go('editProfile')">✏️ ملفي</button>
      </div>
    </div>

    <!-- STUDENT BLOCK -->
    <div style="background:linear-gradient(135deg,#1e40af,#3b82f6);border-radius:20px;padding:22px;margin-bottom:16px;color:#fff;box-shadow:0 6px 24px rgba(59,130,246,.25)">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
        <div style="width:48px;height:48px;border-radius:14px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-size:1.5rem;flex-shrink:0">🎓</div>
        <div><div style="font-weight:900;font-size:1.05rem">أنا كطالب</div><div style="font-size:.75rem;opacity:.65;margin-top:2px">نشاطي التعليمي وجلساتي</div></div>
        ${sUp>0?`<div style="margin-right:auto;background:rgba(255,255,255,.18);border-radius:10px;padding:5px 12px;font-size:.78rem;font-weight:700">🔔 ${sUp} قادمة</div>`:''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:${sPend>0?'12px':'0'}">
        ${[[sBks.length,'إجمالي','📅'],[sUp,'قادمة','⏰'],[sComp,'مكتملة','✅'],[`${_fmt3(bal)}<small style="font-size:.6rem;opacity:.7"> ج</small>`,'رصيدي','💳']].map(([v,l,ic])=>`
        <div style="background:rgba(255,255,255,.14);border-radius:14px;padding:13px 8px;text-align:center">
          <div style="font-size:.9rem;margin-bottom:4px">${ic}</div>
          <div style="font-size:1.25rem;font-weight:900;font-family:'Fraunces',serif;line-height:1.1">${v}</div>
          <div style="font-size:.62rem;opacity:.7;margin-top:4px">${l}</div>
        </div>`).join('')}
      </div>
      ${sPend>0?`<div style="background:rgba(255,255,255,.14);border-radius:12px;padding:10px 14px;display:flex;align-items:center;gap:10px;font-size:.83rem">
        <span>⏳ ${sPend} حجز في انتظار موافقة المعلم</span>
        <button onclick="dNav('sessions')" style="margin-right:auto;background:rgba(255,255,255,.2);color:#fff;border:none;border-radius:8px;padding:5px 12px;cursor:pointer;font-family:'Cairo';font-size:.78rem">عرض ←</button>
      </div>`:''}
    </div>

    <!-- TEACHER BLOCK -->
    <div style="background:linear-gradient(135deg,#064e3b,#059669);border-radius:20px;padding:22px;margin-bottom:20px;color:#fff;box-shadow:0 6px 24px rgba(5,150,105,.25)">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
        <div style="width:48px;height:48px;border-radius:14px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center;font-size:1.5rem;flex-shrink:0">👨‍🏫</div>
        <div><div style="font-weight:900;font-size:1.05rem">أنا كمعلم</div><div style="font-size:.75rem;opacity:.65;margin-top:2px">أدائي وأرباحي وتقييماتي</div></div>
        ${tPend>0?`<div style="margin-right:auto;background:rgba(245,158,11,.35);border:1px solid rgba(245,158,11,.5);border-radius:10px;padding:5px 12px;font-size:.78rem;font-weight:700">⚠️ ${tPend} ينتظر موافقتك</div>`:''}
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px">
        ${[[tBks.length,'إجمالي','📅'],[tUp,'قادمة','⏰'],[tComp,'مكتملة','✅'],[`${_fmt3(tEarn)}<small style="font-size:.6rem;opacity:.7"> ج</small>`,'أرباحي','💰']].map(([v,l,ic])=>`
        <div style="background:rgba(255,255,255,.14);border-radius:14px;padding:13px 8px;text-align:center">
          <div style="font-size:.9rem;margin-bottom:4px">${ic}</div>
          <div style="font-size:1.25rem;font-weight:900;font-family:'Fraunces',serif;line-height:1.1">${v}</div>
          <div style="font-size:.62rem;opacity:.7;margin-top:4px">${l}</div>
        </div>`).join('')}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
        <div style="background:rgba(255,255,255,.15);border-radius:9px;padding:5px 12px;font-size:.78rem;font-weight:700">⭐ ${parseFloat(CP.rating||0).toFixed(1)} (${CP.totalReviews||0})</div>
        <div style="background:rgba(255,255,255,.15);border-radius:9px;padding:5px 12px;font-size:.78rem;font-weight:700">💰 ${CP.price||0} ج/ساعة</div>
        <button onclick="dNav('availability')" style="background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:8px;padding:6px 12px;cursor:pointer;font-family:'Cairo';font-size:.78rem">⏰ أوقاتي</button>
        <button onclick="dNav('earnings')" style="background:rgba(255,255,255,.18);color:#fff;border:none;border-radius:8px;padding:6px 12px;cursor:pointer;font-family:'Cairo';font-size:.78rem">📊 أرباحي</button>
      </div>
    </div>

    <div class="dsec"><div class="dsech"><div class="dsect">📋 آخر الجلسات</div>
      <button class="btn btn-gh btn-sm" onclick="dNav('sessions')">عرض الكل</button></div>
      ${typeof bkTblHTML==='function'?bkTblHTML(recent):''}
    </div>`;
  }catch(e){console.error('[patch3] both overview:',e);_p3_rdSingle(el);}
};

async function _p3_rdSingle(el){
  const uid=CU.uid,p=CP;
  const isTutor=p.role==='tutor'||p.role==='admin';
  const[sb,tb]=await Promise.all([
    db.collection('bookings').where('studentId','==',uid).get().catch(()=>({docs:[]})),
    db.collection('bookings').where('tutorId','==',uid).get().catch(()=>({docs:[]}))
  ]);
  const sBks=sb.docs.map(d=>({id:d.id,...d.data()}));
  const tBks=tb.docs.map(d=>({id:d.id,...d.data()}));
  const myBks=isTutor?tBks:sBks;
  const upcoming=myBks.filter(b=>['pending','confirmed','active','paused'].includes(b.status)).length;
  const earn=tBks.filter(b=>b.status==='completed').reduce((s,b)=>s+Number((b.price||0)-Number(b.tutorFee??b.fee??0)),0);
  const all=[...sBks,...tBks].filter((b,i,a)=>a.findIndex(x=>x.id===b.id)===i)
    .sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).slice(0,10);
  el.innerHTML=`
  <div class="dashphdr"><div><div style="font-size:.7rem;font-weight:800;letter-spacing:.1em;color:var(--amber);margin-bottom:3px">لوحة التحكم</div>
    <div class="dashph">مرحباً، ${p.name?.split(' ')[0]||'أهلاً'} 👋</div></div>
    <button class="btn btn-p" onclick="go('explore')">+ احجز جلسة</button>
  </div>
  <div class="srow">
    <div class="sc acc"><div class="scic">📅</div><div class="scval">${myBks.length}</div><div class="sclbl">${isTutor?'جلساتي كمعلم':'جلساتي كطالب'}</div></div>
    <div class="sc"><div class="scic">⏰</div><div class="scval">${upcoming}</div><div class="sclbl">قادمة</div></div>
    ${isTutor?`<div class="sc amb"><div class="scic">💰</div><div class="scval" style="font-size:1.3rem">${_fmt3(earn)}<span style="font-size:.6rem">ج</span></div><div class="sclbl">صافي الأرباح</div></div>
    <div class="sc"><div class="scic">⭐</div><div class="scval">${(p.rating||0).toFixed(1)}</div><div class="sclbl">تقييمي</div></div>
    `:`<div class="sc"><div class="scic">💳</div><div class="scval" style="font-size:1.3rem">${(typeof walBal!=='undefined'?walBal:0).toFixed(0)}<span style="font-size:.6rem">ج</span></div><div class="sclbl">رصيد المحفظة</div></div>
    <div class="sc"><div class="scic">✅</div><div class="scval">${sBks.filter(b=>b.status==='completed').length}</div><div class="sclbl">مكتملة</div></div>`}
  </div>
  ${upcoming>0?`<div class="dsec" style="margin-bottom:18px;border-color:var(--teal)">
    <div class="dsech" style="background:var(--teal3)"><div class="dsect" style="color:var(--teal)">⏰ قادمة (${upcoming})</div>
    <button class="btn btn-p btn-sm" onclick="dNav('sessions')">عرض الكل</button></div>
    ${bkTblHTML(all.filter(b=>['pending','confirmed','active','paused'].includes(b.status)&&(isTutor?b.tutorId===uid:b.studentId===uid)))}</div>`:''}
  <div class="dsec"><div class="dsech"><div class="dsect">آخر الجلسات</div>
    <button class="btn btn-gh btn-sm" onclick="dNav('sessions')">عرض الكل</button></div>${bkTblHTML(all)}</div>`;
}

/* ══════════════════════════════════════════════════════
   8. ADMIN — تقرير الجلسات الدائم
   ══════════════════════════════════════════════════════ */
const _p3_origAdTab=window.adTab;
window.adTab=async function(tab,el){
  _p3_injectTab();
  const res=typeof _p3_origAdTab==='function'?await _p3_origAdTab(tab,el):undefined;
  if(tab==='sessions'){const con=_q('adCon');if(con)await _p3_buildReport(con);}
  if(tab==='bookings'){
    setTimeout(()=>{
      document.querySelectorAll('#adCon tbody tr').forEach(row=>{
        if(row.querySelector('.p3-rb'))return;
        const bid=_p3_bid(row);if(!bid)return;
        const td=row.querySelector('td:last-child');if(!td)return;
        const btn=document.createElement('button');
        btn.className='btn btn-gh btn-xs p3-rb';btn.textContent='📊';
        btn.title='تقرير الجلسة';btn.onclick=()=>_p3_modal(bid);
        td.appendChild(btn);
      });
    },400);
  }
  return res;
};

function _p3_injectTab(){
  const tabs=document.querySelector('#page-admin [style*="gap:7px"]');
  if(!tabs||tabs.querySelector('[data-p3tab]'))return;
  const btn=document.createElement('button');
  btn.className='btn btn-gh btn-sm adminTab';btn.setAttribute('data-p3tab','1');
  btn.textContent='📊 تقرير الجلسات';btn.onclick=function(){window.adTab('sessions',this);};
  tabs.appendChild(btn);
}

function _p3_bid(row){
  for(const btn of row.querySelectorAll('button[onclick]')){
    const m=btn.getAttribute('onclick')?.match(/['"]([a-zA-Z0-9]{15,})['"]/);
    if(m)return m[1];
  }
  return null;
}

async function _p3_buildReport(con){
  con.innerHTML='<div style="text-align:center;padding:50px"><div class="spin" style="margin:auto"></div><div style="color:var(--muted);margin-top:10px">جاري تحميل التقرير...</div></div>';
  try{
    const[bSnap,rSnap,paySnap,wdSnap]=await Promise.all([
      db.collection('bookings').orderBy('createdAt','desc').get().catch(()=>({docs:[]})),
      db.collection('reviews').get().catch(()=>({docs:[]})),
      db.collection('paymentRequests').where('status','==','pending').get().catch(()=>({size:0})),
      db.collection('withdrawalRequests').where('status','==','pending').get().catch(()=>({size:0}))
    ]);
    const bks=bSnap.docs.map(d=>({id:d.id,...d.data()}));
    const revs=rSnap.docs.map(d=>({id:d.id,...d.data()}));
    const comp=bks.filter(b=>b.status==='completed');
    const pend=bks.filter(b=>b.status==='pending');
    const act=bks.filter(b=>['active','confirmed','paused'].includes(b.status));
    const pendPay=comp.filter(b=>!b.adminConfirmed);
    const totalRev=comp.reduce((s,b)=>s+Number(b.studentFee||0)+Number(b.tutorFee??b.fee??0),0);
    const stL={pending:'⏳',confirmed:'✅',active:'🔴',paused:'⏸️',completed:'🏁',cancelled:'❌',refunded:'↩️'};
    const stC={pending:'pp',confirmed:'pc',active:'pc',paused:'pp',completed:'pco',cancelled:'pca',refunded:'pc'};

    con.innerHTML=`
    <div class="dashphdr" style="margin-bottom:20px">
      <div><div class="dashph">📊 تقرير الجلسات</div>
        <div style="font-size:.76rem;color:var(--muted);margin-top:3px">${new Date().toLocaleString('ar-EG')}</div></div>
      <button class="btn btn-gh" onclick="adTab('sessions',this)">🔄 تحديث</button>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:20px">
      ${[['📅','إجمالي الحجوزات',bks.length,'var(--teal)'],['🔴','نشطة الآن',act.length,'#10b981'],
        ['⏳','انتظار الموافقة',pend.length,'#f59e0b'],['🏁','مكتملة',comp.length,'#3b82f6'],
        ['⚡','تحتاج تحويل الأرباح',pendPay.length,'#f59e0b'],['💰','أرباح المنصة',_fmt3(totalRev)+' ج','#8b5cf6'],
        ['⭐','إجمالي التقييمات',revs.length,'var(--amber)'],['🔔','شحن معلق',paySnap.size||0,'#ef4444'],
      ].map(([ic,lbl,val,col])=>`<div class="sc"><div class="scic">${ic}</div>
        <div class="scval" style="font-size:1.3rem;color:${col}">${val}</div>
        <div class="sclbl">${lbl}</div></div>`).join('')}
    </div>

    ${pendPay.length>0?`<div style="background:#fff8e1;border:1.5px solid #f59e0b;border-radius:14px;padding:14px 18px;margin-bottom:16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
      <div style="font-size:1.3rem">⚠️</div>
      <div style="flex:1"><div style="font-weight:800;color:#b45309">${pendPay.length} جلسة بانتظار تحويل الأرباح</div>
        <div style="font-size:.78rem;color:#92400e;margin-top:2px">راجعها وحوّل الأرباح أو أعدها للطالب</div></div>
      <button onclick="adTab('bookings',this)" style="background:#f59e0b;color:#fff;border:none;border-radius:10px;padding:8px 14px;cursor:pointer;font-family:'Cairo';font-size:.82rem;font-weight:700">مراجعة الحجوزات ←</button>
    </div>`:''}

    <div class="dsec" style="overflow-x:auto">
      <div class="dsech">
        <div class="dsect">سجل الجلسات الكامل (${bks.length})</div>
        <div style="display:flex;gap:8px">
          <input type="text" placeholder="🔍 بحث..." oninput="_p3_filt(this.value)"
            style="padding:7px 12px;border:1.5px solid var(--border);border-radius:var(--rsm);font-family:'Cairo';font-size:.8rem;width:150px">
          <select onchange="_p3_filt(document.querySelector('#p3T input').value)"
            style="padding:7px;border:1.5px solid var(--border);border-radius:var(--rsm);font-family:'Cairo';font-size:.8rem">
            <option value="">كل الحالات</option>
            <option value="completed">مكتملة</option><option value="active">نشطة</option>
            <option value="confirmed">مؤكدة</option><option value="paused">موقوفة</option>
            <option value="pending">انتظار</option><option value="cancelled">ملغية</option>
          </select>
        </div>
      </div>
      <table class="dtbl" id="p3T">
        <thead><tr><th>الطالب</th><th>المعلم</th><th>التاريخ</th><th>المبلغ</th><th>ربح المنصة</th><th>صافي المعلم</th><th>الحالة</th><th>دفع المعلم</th><th>إجراء</th></tr></thead>
        <tbody>
          ${bks.map(b=>{
            const sF=Number(b.studentFee||0),tF=Number(b.tutorFee??b.fee??0);
            const net=Number(b.price||0)-tF;
            return`<tr data-s="${b.status}" data-q="${((b.studentName||'')+(b.tutorName||'')).toLowerCase()}">
              <td><div style="font-weight:700;font-size:.85rem">${_esc3(b.studentName||'—')}</div></td>
              <td><div style="font-weight:700;font-size:.85rem">${_esc3(b.tutorName||'—')}</div></td>
              <td style="white-space:nowrap;font-size:.8rem">${_esc3(b.date||'—')}<br><span style="color:var(--muted);font-size:.72rem">${_esc3(b.timeLbl||b.time||'')} · ${b.actualDuration||b.duration||60}د</span></td>
              <td style="font-weight:800;color:var(--teal)">${_fmt3(b.total||b.price||0)} ج</td>
              <td style="color:#8b5cf6;font-size:.82rem">${_fmt3(sF+tF)} ج</td>
              <td style="font-weight:700;color:#059669">${_fmt3(net)} ج</td>
              <td><span class="pill ${stC[b.status]||'pp'}">${stL[b.status]||''} ${b.status||''}</span></td>
              <td>${b.status==='completed'?(b.adminConfirmed?'<span class="pill pc" style="font-size:.72rem">✅ تم</span>':'<span class="pill pp" style="font-size:.72rem">⏳</span>'):'—'}</td>
              <td><div style="display:flex;gap:4px;flex-wrap:wrap">
                <button class="btn btn-gh btn-xs" onclick="_p3_modal('${b.id}')" title="تقرير">📊</button>
                ${b.status==='completed'&&!b.adminConfirmed?`
                  <button class="btn btn-s btn-xs" onclick="_p3_pay('${b.id}','${b.tutorId}',${net})">💰</button>
                  <button class="btn btn-d btn-xs" onclick="_p3_refund('${b.id}','${b.studentId}',${Number(b.total||b.price||0)})">↩️</button>`:''}
                ${b.status==='confirmed'?`<button class="btn btn-xs" style="background:var(--teal);color:#fff" onclick="_p3_complete('${b.id}')">🏁</button>`:''}
              </div></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  }catch(e){con.innerHTML=`<div style="padding:30px;color:var(--red);text-align:center">تعذر تحميل التقرير: ${e.message}</div>`;}
}

window._p3_filt=function(q){
  const sel=document.querySelector('#p3T+*')||{value:''};
  const st=(document.querySelector('#adCon select')||{}).value||'';
  document.querySelectorAll('#p3T tbody tr').forEach(row=>{
    const txt=row.getAttribute('data-q')||'';
    const rs=row.getAttribute('data-s')||'';
    row.style.display=((!q||txt.includes(q.toLowerCase()))&&(!st||rs===st))?'':'none';
  });
};

window._p3_complete=async function(bid){
  if(!confirm('تأكيد اكتمال الجلسة؟'))return;
  try{await db.collection('bookings').doc(bid).update({status:'completed',completedAt:firebase.firestore.FieldValue.serverTimestamp()});
    _toast('تم تأكيد اكتمال الجلسة','suc');adTab('sessions',document.querySelector('[data-p3tab]'));}
  catch(e){_toast('خطأ: '+e.message,'err');}
};

window._p3_pay=async function(bid,tutorId,net){
  if(!confirm(`تحويل ${_fmt3(net)} ج.م للمعلم؟`))return;
  try{
    await db.runTransaction(async tx=>{
      const wr=db.collection('wallets').doc(tutorId),ws=await tx.get(wr),wb=ws.exists?(ws.data().balance||0):0;
      tx.set(wr,{balance:+(wb+net).toFixed(2),userId:tutorId},{merge:true});
      tx.update(db.collection('bookings').doc(bid),{adminConfirmed:true,tutorPaidAt:firebase.firestore.FieldValue.serverTimestamp(),paymentStatus:'paid'});
    });
    const bkD=(await db.collection('bookings').doc(bid).get()).data()||{};
    await db.collection('transactions').add({userId:tutorId,type:'credit',kind:'session_earnings',amount:net,currency:'EGP',status:'approved',bookingId:bid,description:`أرباح جلسة مع ${bkD.studentName||'طالب'}`,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
    _toast(`تم تحويل ${_fmt3(net)} ج.م للمعلم`,'suc');adTab('sessions',document.querySelector('[data-p3tab]'));
  }catch(e){_toast('خطأ: '+e.message,'err');}
};

window._p3_refund=async function(bid,studentId,ref){
  if(!confirm(`إعادة ${_fmt3(ref)} ج.م للطالب؟`))return;
  try{
    await db.runTransaction(async tx=>{
      const wr=db.collection('wallets').doc(studentId),ws=await tx.get(wr),wb=ws.exists?(ws.data().balance||0):0;
      tx.set(wr,{balance:+(wb+ref).toFixed(2),userId:studentId},{merge:true});
      tx.update(db.collection('bookings').doc(bid),{status:'refunded',adminConfirmed:true,adminRefundedAt:firebase.firestore.FieldValue.serverTimestamp(),paymentStatus:'refunded'});
    });
    await db.collection('transactions').add({userId:studentId,type:'credit',kind:'refund',amount:ref,currency:'EGP',status:'approved',bookingId:bid,description:'استرداد — قرار الإدارة',createdAt:firebase.firestore.FieldValue.serverTimestamp()});
    _toast(`تم استرداد ${_fmt3(ref)} ج.م للطالب`,'suc');adTab('sessions',document.querySelector('[data-p3tab]'));
  }catch(e){_toast('خطأ: '+e.message,'err');}
};

/* ══════════════════════════════════════════════════════
   9. SESSION REPORT MODAL
   ══════════════════════════════════════════════════════ */
window._p3_modal=async function(bid){
  if(!bid)return;
  if(!_q('p3Mod')){
    const div=document.createElement('div');
    div.innerHTML=`<div id="p3Mod" class="mov hidden" style="z-index:2100" onclick="closeBg(event,'p3Mod')">
      <div class="modal" style="max-width:660px;max-height:90vh;overflow-y:auto;padding:0">
        <div style="position:sticky;top:0;background:#fff;padding:18px 24px 14px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;z-index:2">
          <div style="font-family:'Fraunces',serif;font-size:1.1rem;font-weight:900">📊 تقرير الجلسة</div>
          <div style="display:flex;gap:8px"><button class="btn btn-gh btn-sm" onclick="window.print()">🖨️</button>
            <button class="mc" style="position:static" onclick="closeM('p3Mod')">✕</button></div>
        </div><div id="p3Bod" style="padding:22px"></div>
      </div></div>`;
    document.body.appendChild(div);
  }
  const bod=_q('p3Bod');
  if(bod)bod.innerHTML='<div style="text-align:center;padding:40px"><div class="spin" style="margin:auto"></div></div>';
  if(typeof openM==='function')openM('p3Mod');
  try{
    const[bSnap,chatSnap,revSnap]=await Promise.all([
      db.collection('bookings').doc(bid).get(),
      db.collection('sessions').doc(bid).collection('chat').orderBy('createdAt','asc').get().catch(()=>({docs:[]})),
      db.collection('reviews').where('bookingId','==',bid).get().catch(()=>({docs:[]}))
    ]);
    if(!bSnap.exists){if(bod)bod.innerHTML='<div style="padding:30px;color:var(--red)">لم يتم العثور على الجلسة</div>';return;}
    const bk={id:bid,...bSnap.data()};
    const msgs=chatSnap.docs.map(d=>d.data());
    const revs=revSnap.docs.map(d=>d.data());
    const price=Number(bk.price||0),sF=Number(bk.studentFee||0),tF=Number(bk.tutorFee??bk.fee??0);
    const net=price-tF,plat=sF+tF;
    const stL={pending:'⏳ انتظار',confirmed:'✅ مؤكدة',active:'🔴 نشطة',paused:'⏸️ موقوفة',completed:'🏁 مكتملة',cancelled:'❌ ملغية',refunded:'↩️ مستردة'};
    if(bod)bod.innerHTML=`
      <div style="background:linear-gradient(135deg,#0a0a1a,#0d1a2e);padding:20px 22px;border-radius:14px;margin-bottom:18px;color:#fff">
        <div style="font-family:'Fraunces',serif;font-size:1.15rem;font-weight:900;margin-bottom:6px">${_esc3(bk.tutorName||'—')} × ${_esc3(bk.studentName||'—')}</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
          <span style="background:rgba(255,255,255,.12);border-radius:8px;padding:4px 10px;font-size:.75rem">${bk.date||'—'} · ${bk.timeLbl||bk.time||''}</span>
          <span style="background:rgba(255,255,255,.12);border-radius:8px;padding:4px 10px;font-size:.75rem">${bk.actualDuration||bk.duration||60} دقيقة</span>
          <span style="background:rgba(255,255,255,.12);border-radius:8px;padding:4px 10px;font-size:.75rem">${stL[bk.status]||bk.status}</span>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">
        ${[['👨‍🏫','المعلم',bk.tutorName,bk.tutorId,'#065f46'],['🎓','الطالب',bk.studentName,bk.studentId,'#1e40af']].map(([ic,lbl,name,id,col])=>`
        <div style="background:#f8fafc;border-radius:12px;padding:13px">
          <div style="font-size:.62rem;font-weight:800;letter-spacing:.08em;color:${col};margin-bottom:5px">${lbl}</div>
          <div style="font-weight:700;margin-bottom:2px">${_esc3(name||'—')}</div>
          <div style="font-size:.72rem;color:var(--muted)">${(id||'').slice(0,16)}...</div>
        </div>`).join('')}
      </div>
      <div style="background:linear-gradient(135deg,rgba(13,110,117,.06),rgba(13,110,117,.02));border:1px solid rgba(13,110,117,.15);border-radius:14px;padding:16px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.84rem;margin-bottom:12px;color:#0d6e75">💰 التفاصيل المالية</div>
        ${[['سعر الجلسة',_fmt3(price)+' ج.م','#111'],['عمولة الطالب',_fmt3(sF)+' ج.م','#ef4444'],
          ['إجمالي المدفوع',_fmt3(Number(bk.total||bk.price||0))+' ج.م','#1d4ed8'],
          ['عمولة المعلم',_fmt3(tF)+' ج.م','#ef4444'],
          ['ربح المنصة الإجمالي',_fmt3(plat)+' ج.م','#8b5cf6'],
          ['صافي المعلم',_fmt3(net)+' ج.م','#059669']
        ].map(([l,v,c])=>`<div style="display:flex;justify-content:space-between;font-size:.83rem;padding:7px 0;border-bottom:1px solid rgba(13,110,117,.1)">
          <span style="color:#555">${l}</span><strong style="color:${c}">${v}</strong></div>`).join('')}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:10px">
          <span style="font-weight:700;color:#0d6e75">حالة دفع المعلم</span>
          <span class="pill ${bk.adminConfirmed?'pc':'pp'}">${bk.adminConfirmed?'✅ تم التحويل':'⏳ بانتظار الأدمن'}</span>
        </div>
      </div>
      ${msgs.length?`<div style="background:#f8fafc;border-radius:14px;padding:14px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.82rem;margin-bottom:10px">💬 شات الجلسة (${msgs.length} رسالة)</div>
        <div style="max-height:200px;overflow-y:auto;display:flex;flex-direction:column;gap:6px">
          ${msgs.map(m=>`<div style="background:#fff;border-radius:10px;padding:8px 12px;border-right:3px solid ${m.senderId===bk.tutorId?'var(--teal)':'#3b82f6'}">
            <div style="font-size:.68rem;font-weight:700;color:var(--muted);margin-bottom:2px">${_esc3(m.senderName||'—')}</div>
            <div style="font-size:.8rem">${_esc3(m.text||'—')}</div>
          </div>`).join('')}
        </div></div>`:''}
      ${revs.length?`<div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:14px;padding:14px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.82rem;margin-bottom:10px">⭐ التقييم</div>
        ${revs.map(r=>`<div style="display:flex;gap:10px;align-items:flex-start">
          <div>${'⭐'.repeat(r.rating||0)}</div>
          <div><div style="font-size:.82rem;font-weight:700">${_esc3(r.studentName||'—')}</div>
            <div style="font-size:.78rem;color:#555">${_esc3(r.comment||'—')}</div></div>
        </div>`).join('')}</div>`:''}
      ${bk.note?`<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:14px;padding:14px;margin-bottom:16px">
        <div style="font-weight:800;font-size:.82rem;margin-bottom:6px">📝 ملاحظة الطالب</div>
        <div style="font-size:.84rem">${_esc3(bk.note)}</div></div>`:''}
      ${bk.status==='completed'&&!bk.adminConfirmed?`<div style="background:#fff;border:1.5px solid rgba(13,110,117,.2);border-radius:14px;padding:16px">
        <div style="font-weight:800;font-size:.88rem;margin-bottom:12px">⚙️ إجراءات الأدمن</div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-p" style="flex:1;min-width:140px" onclick="_p3_pay('${bid}','${bk.tutorId}',${net});closeM('p3Mod')">✅ تحويل ${_fmt3(net)} ج.م للمعلم</button>
          <button class="btn" style="flex:1;min-width:140px;background:linear-gradient(135deg,#dc2626,#b91c1c);color:#fff"
            onclick="_p3_refund('${bid}','${bk.studentId}',${Number(bk.total||bk.price||0)});closeM('p3Mod')">↩️ إعادة المبلغ للطالب</button>
        </div></div>`:''}`;
  }catch(e){if(bod)bod.innerHTML=`<div style="padding:30px;color:var(--red);text-align:center">تعذر التحميل: ${e.message}</div>`;}
};

/* ══════════════════════════════════════════════════════
   10. TEACHER — لا يرى نموذج الحجز في ملفات المعلمين
   ══════════════════════════════════════════════════════ */
const _p3_origProf=window.openProf;
window.openProf=async function(id){
  const res=typeof _p3_origProf==='function'?await _p3_origProf(id):undefined;
  setTimeout(()=>{
    const role=typeof CP!=='undefined'?CP?.role:null;
    if(!role||role==='learner')return;
    const sidebar=_q('profSidebar');
    if(!sidebar||sidebar.querySelector('.p3-tn'))return;
    const bksb=sidebar.querySelector('.bksb');if(!bksb)return;
    bksb.querySelectorAll('.fg,#slotsArea,button[onclick*="openBkMod"],.bkprice,.bkplbl').forEach(el=>el.style.display='none');
    const n=document.createElement('div');n.className='p3-tn';
    n.style.cssText='padding:16px;background:rgba(13,110,117,.06);border:1.5px solid rgba(13,110,117,.15);border-radius:16px;margin-bottom:12px;text-align:center';
    n.innerHTML=`<div style="font-size:1.8rem;margin-bottom:8px">👨‍🏫</div><div style="font-weight:800;font-size:.9rem;margin-bottom:4px">ملف معلم</div>
      <div style="font-size:.76rem;color:var(--muted);line-height:1.7">أنت مسجّل كمعلم — الحجز للطلاب فقط.<br/>يمكنك التواصل عبر الشات.</div>`;
    bksb.insertBefore(n,bksb.firstChild);
  },300);
  return res;
};

/* ══════════════════════════════════════════════════════
   11. REAL-TIME — محفظة + صورة البروفيل
   ══════════════════════════════════════════════════════ */
let _p3_walSub=null,_p3_prSub=null;
function _p3_rt(){
  if(!CU)return;
  if(!_p3_walSub){
    _p3_walSub=db.collection('wallets').doc(CU.uid).onSnapshot(snap=>{
      if(!snap.exists)return;const bal=snap.data().balance||0;window.walBal=bal;
      const nw=_q('nwAmt');if(nw)nw.textContent=bal.toFixed(2)+' ج.م';
      const wb=_q('wBal');if(wb)wb.textContent=bal.toFixed(2);
    },()=>{});
  }
  if(!_p3_prSub){
    _p3_prSub=db.collection('users').doc(CU.uid).onSnapshot(snap=>{
      if(!snap.exists)return;const d=snap.data();
      if(typeof CP!=='undefined'&&CP)Object.assign(CP,d);
      const photo=d.photo||'',name=d.name||'أ',color=d.color||'var(--amber)';
      const upd=el=>{if(!el)return;if(photo){el.innerHTML=`<img src="${photo}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;}else{el.textContent=name[0];el.style.background=color;}};
      upd(_q('navAv'));upd(_q('sbAv'));
      const ep=_q('editAvPr');if(ep&&!window.selectedEditPhoto)upd(ep);
    },()=>{});
  }
}

/* ══════════════════════════════════════════════════════
   12. CHAT LOCK after permanent session end
   ══════════════════════════════════════════════════════ */
const _p3_origRefreshChat=window.refreshChatState;
window.refreshChatState=async function(otherUid){
  const rel=typeof _p3_origRefreshChat==='function'?await _p3_origRefreshChat(otherUid):{};
  if(!rel||!CU)return rel||{};
  try{
    const threadId=[CU.uid,otherUid].sort().join('_');
    const lockSnap=await db.collection('chatLocks').doc(threadId).get();
    if(!lockSnap.exists||!lockSnap.data().locked)return rel;
    const lockTime=lockSnap.data().lockedAt?.seconds||0;
    const[s1,s2]=await Promise.all([
      db.collection('bookings').where('studentId','==',CU.uid).where('tutorId','==',otherUid).get().catch(()=>({docs:[]})),
      db.collection('bookings').where('tutorId','==',CU.uid).where('studentId','==',otherUid).get().catch(()=>({docs:[]}))
    ]);
    const allBks=[...s1.docs,...s2.docs].map(d=>({id:d.id,...d.data()}))
      .sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
    const latest=allBks[0];
    if(latest&&(latest.createdAt?.seconds||0)>lockTime&&['confirmed','active','paused'].includes(latest.status)){
      rel.chatAllowed=true;rel.chatStatus='✅ جلسة نشطة — الشات مفتوح';
    }else{rel.chatAllowed=false;rel.chatStatus='🔒 انتهت الجلسة — الشات مغلق';}
  }catch(e){}
  return rel;
};

/* ══════════════════════════════════════════════════════
   13. ERROR MESSAGES — رسائل خطأ واضحة
   ══════════════════════════════════════════════════════ */
const _p3_origBk=window.confirmBk;
window.confirmBk=async function(){
  if(!CU){_toast('يرجى تسجيل الدخول أولاً للحجز','err');if(typeof openM==='function')openM('loginMod');return;}
  if(!(typeof selDate!=='undefined'&&selDate)){_toast('اختر تاريخ الجلسة أولاً','err');return;}
  if(!(typeof selTime!=='undefined'&&selTime)){_toast('اختر وقت الجلسة أولاً','err');return;}
  const ct=typeof curT!=='undefined'?curT:null;
  if(!ct){_toast('لم يتم تحديد المعلم','err');return;}
  if(typeof canBookTarget==='function'&&!canBookTarget(ct.id)){_toast('لا يمكنك الحجز كمعلّم أو مع نفسك','err');return;}
  const fees=typeof calcBookingFees==='function'?calcBookingFees(ct.price):{totalDue:0};
  const bal=typeof walBal!=='undefined'?walBal:0;
  if(bal<fees.totalDue){
    _toast(`رصيدك (${bal.toFixed(2)} ج.م) أقل من المطلوب (${fees.totalDue.toFixed(2)} ج.م) — اشحن المحفظة أولاً`,'err');
    setTimeout(()=>{if(typeof closeM==='function')closeM('bkMod');if(typeof go==='function')go('wallet');},1800);return;
  }
  try{
    const ex=await db.collection('bookings').where('studentId','==',CU.uid).where('tutorId','==',ct.id).where('date','==',selDate).where('time','==',selTime).where('status','in',['pending','confirmed']).get();
    if(!ex.empty){_toast('لديك حجز مسبق في نفس الوقت مع هذا المعلم','err');return;}
  }catch(e){}
  return typeof _p3_origBk==='function'?_p3_origBk():undefined;
};

/* ══════════════════════════════════════════════════════
   14. ADMIN NOTIFICATIONS BADGE
   ══════════════════════════════════════════════════════ */
function _p3_badge(){
  if(!CU||typeof CP==='undefined'||CP?.role!=='admin')return;
  db.collection('bookings').where('status','==','completed').where('adminConfirmed','==',false)
    .get().then(snap=>{
      const n=snap.size||0,badge=_q('admBkBadge');
      if(!badge)return;
      if(n>0){badge.textContent=n>9?'9+':n;badge.classList.remove('hidden');}
      else badge.classList.add('hidden');
    }).catch(()=>{});
}

/* ══════════════════════════════════════════════════════
   15. HOOK UPDNAVU — start all listeners after login
   ══════════════════════════════════════════════════════ */
const _p3_origNav=window.updNavU;
window.updNavU=function(){
  if(typeof _p3_origNav==='function')_p3_origNav();
  setTimeout(_p3_rt,600);
  setTimeout(_p3_badge,1200);
  setInterval(_p3_badge,60000);
};

/* ══════════════════════════════════════════════════════
   16. SESSION EXIT BUTTON LABEL
   ══════════════════════════════════════════════════════ */
const _p3_origEnter2=window.enterSession;
window.enterSession=async function(bookingId){
  const res=typeof _p3_origEnter2==='function'?await _p3_origEnter2(bookingId):undefined;
  setTimeout(()=>{
    const endBtn=_q('endBtn')||document.querySelector('.cbtn.end');
    if(endBtn){
      endBtn.innerHTML='🚪';endBtn.title='خروج مؤقت من الجلسة';
      endBtn.style.background='rgba(245,158,11,.3)';
      const lbl=endBtn.closest?.('.cwrap')?.querySelector?.('.clbl');
      if(lbl)lbl.textContent='خروج';
    }
  },1200);
  return res;
};

/* ══════════════════════════════════════════════════════
   BOOT
   ══════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded',()=>{
  const s=document.createElement('style');
  s.textContent=`
    .p3-tn{animation:p3fi .3s ease}@keyframes p3fi{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
    #p3T tbody tr:hover{background:rgba(13,110,117,.03)}
    @media print{body>*:not(#p3Mod){display:none!important}#p3Mod{position:static!important;background:none!important}#p3Mod .modal{box-shadow:none!important;max-height:none!important}}
    [data-p3tab].btn-p{background:linear-gradient(135deg,var(--teal),var(--teal2))!important;color:#fff!important}
  `;
  document.head.appendChild(s);

  // Inject admin tab when page is ready
  const obs=new MutationObserver(()=>_p3_injectTab());
  const ap=_q('page-admin');if(ap)obs.observe(ap,{childList:true,subtree:true});
});

console.log(`Skillak patch3.js v5.0 | ${PLATFORM_EMAIL}`);
