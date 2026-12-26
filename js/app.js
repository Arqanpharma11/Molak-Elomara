/* ============================================================
   اتحاد الملاك — الجزء الأول: الأساسيات وشاشات الجيران
   ============================================================ */
'use strict';

const app = document.getElementById('app');
const store = createStore();

const AR_LOCALE = 'ar-EG-u-nu-latn';
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/* ---------- helpers ---------- */
function money(v) {
  return nf.format(Math.round((Number(v) || 0) * 100) / 100) + ' ج.م';
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function monthKey(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function monthName(key) {
  const p = key.split('-').map(Number);
  return new Intl.DateTimeFormat(AR_LOCALE, { month: 'long', year: 'numeric' }).format(new Date(p[0], p[1] - 1, 1));
}
function shiftMonth(key, n) {
  const p = key.split('-').map(Number);
  return monthKey(new Date(p[0], p[1] - 1 + n, 1));
}
function fullDate(iso) {
  return new Intl.DateTimeFormat(AR_LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}
function shortDate(iso) {
  return new Intl.DateTimeFormat(AR_LOCALE, { day: 'numeric', month: 'short' }).format(new Date(iso));
}
function timeOf(iso) {
  return new Intl.DateTimeFormat(AR_LOCALE, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}
function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
function pMonth(p) {
  return p.month || (p.date ? String(p.date).slice(0, 7) : '');
}

/* ---------- icons ---------- */
const ICON = {
  building: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7.5L12 3l7 4.5V21"/><path d="M9.5 21v-5.5h5V21"/><path d="M9.5 10h.01M14.5 10h.01M9.5 13h.01M14.5 13h.01"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4a1 1 0 011-1h12a1 1 0 011 1v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>',
  chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  checkCircle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16 9.5"/></svg>',
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20v.01M20 17v.01M17 20v.01"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="13" rx="3"/><path d="M2.5 10h19"/><path d="M17 15h.01"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="19" height="11" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 10v4M18 10v4"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0012.5 3H6a2.5 2.5 0 00-2.5 2.5V13"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 018 0v3"/><path d="M12 15v2"/></svg>',
  restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14l-4-4 4-4"/><path d="M5 10h9a5 5 0 010 10h-3"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2"/><path d="M6 7l1 13a1 1 0 001 1h8a1 1 0 001-1l1-13"/><path d="M10 11v6M14 11v6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.6 1.6 0 00-1.8-.3 1.6 1.6 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.6 1.6 0 00-1-1.5 1.6 1.6 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.6 1.6 0 00.3-1.8 1.6 1.6 0 00-1.5-1H3a2 2 0 110-4h.1a1.6 1.6 0 001.5-1 1.6 1.6 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.6 1.6 0 001.8.3H9a1.6 1.6 0 001-1.5V3a2 2 0 114 0v.1a1.6 1.6 0 001 1.5 1.6 1.6 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.6 1.6 0 00-.3 1.8V9a1.6 1.6 0 001.5 1H21a2 2 0 110 4h-.1a1.6 1.6 0 00-1.5 1z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0115 0"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h9"/></svg>',
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2.5" width="16" height="19" rx="3"/><path d="M8 6.5h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- state ---------- */
const S = {
  settings: null,
  locked: sessionStorage.getItem('bwa.locked') !== '0',
  draft: null,
  lastPayment: null,
  residentMonth: monthKey(),
  adminMonth: monthKey(),
  adminMethod: 'all',
  adminQuery: ''
};

/* ---------- ui utils ---------- */
let toastTimer = null;
function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2300);
}
async function copyText(txt) {
  try {
    await navigator.clipboard.writeText(txt);
    toast('تم النسخ');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('تم النسخ'); } catch (e2) { toast('انسخ يدويًا'); }
    ta.remove();
  }
}
function mount(html, after) {
  app.innerHTML = html;
  window.scrollTo(0, 0);
  if (after) after();
}
function go(path) { location.hash = '#/' + path; }
function currentPath() {
  return (location.hash || '').replace(/^#\/?/, '').replace(/\/+$/, '');
}
function render() {
  const path = currentPath() || 'welcome';
  if (path.indexOf('admin/') === 0 && S.locked) { location.replace('#/admin'); return; }
  const map = {
    welcome: screenWelcome,
    pay: screenPay,
    'pay/method': screenPayMethod,
    done: screenDone,
    expenses: screenExpenses,
    admin: screenAdminAuth,
    'admin/payments': screenAdminPayments,
    'admin/expenses': screenAdminExpenses,
    'admin/share': screenShare,
    'admin/trash': screenTrash,
    'admin/settings': screenAdminSettings
  };
  const fn = map[path] || screenWelcome;
  Promise.resolve(fn()).catch(err => {
    if (err && err.code === 'E_AUTH') {
      if (store.signOut) store.signOut();
      location.replace('#/admin');
      return;
    }
    mount('<header class="bar"><button class="icon-btn on-white" data-go="welcome">' + ICON.back + '</button><div class="bar-title">مشكلة</div></header>' +
      '<main class="body"><div class="err-msg">' + ICON.info + '<div>حصل خطأ في تحميل البيانات: ' + esc(err && err.message ? err.message : err) + '</div></div>' +
      '<button class="btn ghost" data-go="welcome">رجوع للرئيسية</button></main>');
  });
}
function onDocClick(e) {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); go(g.dataset.go); return; }
  const c = e.target.closest('[data-copy]');
  if (c) { e.preventDefault(); copyText(c.dataset.copy); return; }
}

/* ---------- تثبيت التطبيق ---------- */
let installPrompt = null;
let appInstalled = false;

function isStandalone() {
  const mm = window.matchMedia ? window.matchMedia('(display-mode: standalone)').matches : false;
  return mm || navigator.standalone === true;
}
function isIOS() {
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
  renderInstallBox();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  appInstalled = true;
  renderInstallBox();
});

function renderInstallBox() {
  const box = document.getElementById('installBox');
  if (!box) return;
  if (appInstalled || isStandalone()) {
    box.innerHTML = '';
    box.hidden = true;
    return;
  }
  box.hidden = false;

  if (installPrompt) {
    box.innerHTML = '<button type="button" class="btn ghost" id="installBtn">' + ICON.download + ' ثبّت التطبيق على موبايلك</button>';
    const btn = box.querySelector('#installBtn');
    btn.addEventListener('click', async () => {
      if (!installPrompt) return;
      const prompt = installPrompt;
      installPrompt = null;
      btn.disabled = true;
      try {
        prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          box.innerHTML = '';
          box.hidden = true;
          return;
        }
      } catch (e) {}
      btn.disabled = false;
      renderInstallBox();
    });
    return;
  }

  if (isIOS()) {
    box.innerHTML = '<button type="button" class="btn ghost" id="iosInstallBtn">' + ICON.download + ' إزاي تثبّت التطبيق على الآيفون</button>';
    box.querySelector('#iosInstallBtn').addEventListener('click', openIosInstallSheet);
    return;
  }

  box.innerHTML =
    '<div class="card flat">' +
      '<div class="sm" style="font-weight:700;margin-bottom:4px">تثبيت التطبيق على الموبايل</div>' +
      '<ol class="steps-list" style="font-size:13px;margin:0">' +
        '<li>من قائمة المتصفح (⋮) اختار «إضافة إلى الشاشة الرئيسية».</li>' +
      '</ol>' +
    '</div>';
}

function openIosInstallSheet() {
  const steps = [
    'افتح اللينك في <b>Safari</b>.',
    'دوس زرار المشاركة اللي تحت في النص، الشكل مربع وفيه سهم لفوق.',
    'انزل في القائمة واختار <b>إضافة إلى الشاشة الرئيسية</b>.',
    'دوس <b>إضافة</b> فوق على اليمين.',
    'هتلاقي أيقونة التطبيق على شاشتك، افتحها من هناك.'
  ].map((t, i) => '<li><b>' + (i + 1) + '</b><span>' + t + '</span></li>').join('');

  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML =
    '<div class="sheet-backdrop"></div>' +
    '<div class="sheet" role="dialog" aria-modal="true" aria-label="تثبيت التطبيق على الآيفون">' +
      '<div class="sheet-grab"></div>' +
      '<h3>تثبيت التطبيق على الآيفون</h3>' +
      '<p class="hint" style="text-align:right;margin:0 0 14px">الآيفون مفيهوش زرار تثبيت جوه المتصفح، الخطوات دي هي الطريقة.</p>' +
      '<ol class="install-steps">' + steps + '</ol>' +
      '<button type="button" class="btn primary" id="closeSheet" style="margin-top:18px">تمام</button>' +
    '</div>';
  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.querySelector('.sheet-backdrop').addEventListener('click', close);
  wrap.querySelector('#closeSheet').addEventListener('click', close);
}

/* ---------- آخر جار سجّل (تسهيل الكتابة) ---------- */
function readLast() {
  try { return JSON.parse(localStorage.getItem('bwa.last') || 'null'); } catch (e) { return null; }
}
function writeLast(v) {
  try { localStorage.setItem('bwa.last', JSON.stringify(v)); } catch (e) {}
}

/* ============================================================
   شاشة الترحيب
   ============================================================ */
/* سطر الخصوصية اللي تحت خالص في ناحية الجيران */
function privacyNote() {
  return '<div class="privacy">' +
    '<span class="pl">' + ICON.lock + '</span>' +
    '<span>دفعتك بتوصل للإدارة بس، ومحدش من الجيران يقدر يشوفها. مش بنطلب منك حساب ولا كلمة سر.</span>' +
  '</div>';
}

async function screenWelcome() {
  const st = S.settings || {};
  const month = monthKey();
  const amount = Number(st.monthlyAmount || 0);
  let paidCount = 0;
  let monthExpenses = 0;
  try { paidCount = await store.paymentCount(month); } catch (e) { paidCount = 0; }
  try {
    const exps = await store.listExpenses();
    monthExpenses = exps.filter(e => pMonth(e) === month).reduce((s, e) => s + Number(e.amount || 0), 0);
  } catch (e) {}
  mount(
    '<header class="hero">' +
      '<div class="hero-row">' +
        '<div class="logo">' + ICON.building + '</div>' +
        '<div><div class="brand">اتحاد الملاك</div><div class="bname">' + esc(st.buildingName || '') + '</div></div>' +
      '</div>' +
      '<h1>أهلاً بيك</h1>' +
      '<p>سجّل اشتراكك الشهري في خطوتين، وشوف مصروفات العمارة بالتفصيل.</p>' +
    '</header>' +
    '<main class="body">' +
      '<section class="card dues">' +
        '<div>' +
          '<div class="muted sm">الاشتراك المقترح · ' + monthName(month) + '</div>' +
          '<div class="big">' + (amount > 0 ? money(amount) : 'مفتوح') + '</div>' +
        '</div>' +
        '<span class="pill">' + (amount > 0 ? 'مقترح' : 'أي مبلغ') + '</span>' +
      '</section>' +
      '<button class="btn primary" data-go="pay">' + ICON.plus + ' سجّل دفعتك</button>' +
      '<button class="btn ghost" data-go="expenses">' + ICON.receipt + ' مصروفات العمارة</button>' +
      '<div id="installBox" hidden></div>' +
      '<div class="sum-grid">' +
        '<div class="sum"><span>دفعات مسجلة الشهر ده</span><b>' + paidCount + '</b></div>' +
        '<div class="sum"><span>مصروفات الشهر</span><b>' + money(monthExpenses) + '</b></div>' +
      '</div>' +
      '<div class="card flat">' +
        '<div class="sm" style="font-weight:700;margin-bottom:4px">إزاي تسجّل دفعتك</div>' +
        '<ol class="steps-list" style="font-size:13.5px;margin:0">' +
          '<li>اكتب اسمك والدور والمبلغ.</li>' +
          '<li>اختار طريقة الدفع وحوّل المبلغ.</li>' +
          '<li>دوس «أنا دفعت» والدفعة تتسجل باسمك.</li>' +
        '</ol>' +
      '</div>' +
      '<p class="hint">مش محتاج تسجيل ولا حساب.</p>' +
      privacyNote() +
    '</main>' +
    '<footer class="foot"><span id="adminTap">اتحاد الملاك · الإصدار 1.0</span></footer>',
    () => {
      renderInstallBox();
      let taps = 0, timer = null;
      const el = app.querySelector('#adminTap');
      el.addEventListener('click', () => {
        taps++;
        clearTimeout(timer);
        timer = setTimeout(() => { taps = 0; }, 2500);
        if (taps >= 5) {
          taps = 0;
          if (!S.locked) go('admin/payments');
          else go('admin');
        }
      });
    }
  );
}

/* ============================================================
   شاشة تسجيل الدفعة (البيانات + طريقة الدفع)
   ============================================================ */
async function screenPay() {
  const st = S.settings || {};
  const suggested = Number(st.monthlyAmount || 0);
  if (!S.draft) {
    const last = readLast();
    S.draft = {
      name: last && last.name ? last.name : '',
      floor: last && last.floor != null ? String(last.floor) : '',
      amount: '',
      method: null
    };
  }
  const d = S.draft;
  const methodBtn = (key, label, sub, icon) =>
    '<button type="button" class="method" data-method="' + key + '">' +
      '<span class="mi">' + icon + '</span>' +
      '<span class="mt"><b>' + label + '</b><small>' + sub + '</small></span>' +
      '<span class="chev">' + ICON.chevronLeft + '</span>' +
    '</button>';

  mount(
    '<header class="bar">' +
      '<button class="icon-btn on-white" data-go="welcome">' + ICON.back + '</button>' +
      '<div class="bar-title">تسجيل دفعة</div>' +
      '<div class="steps"><span class="on">1</span><span>2</span></div>' +
    '</header>' +
    '<main class="body">' +
      '<div class="card">' +
        '<label class="field"><span>اسم الجار</span>' +
          '<input id="fName" type="text" inputmode="text" autocomplete="name" placeholder="مثال: محمد السيد" value="' + esc(d.name) + '">' +
        '</label>' +
        '<label class="field"><span>الدور</span>' +
          '<input id="fFloor" type="number" inputmode="numeric" min="0" max="60" placeholder="0 للأرضي" value="' + esc(d.floor) + '">' +
          '<span class="hint">اكتب 0 لو الدور الأرضي</span>' +
        '</label>' +
        '<label class="field"><span>المبلغ اللي دفعته</span>' +
          '<div class="money-input"><input id="fAmount" type="number" inputmode="decimal" min="1" step="1" placeholder="0" value="' + esc(d.amount) + '"><span>ج.م</span></div>' +
          (suggested > 0
            ? '<span class="hint">الاشتراك المقترح ' + money(suggested) + ' — اكتب اللي دفعته فعلًا، أي مبلغ مقبول.</span>'
            : '<span class="hint">اكتب أي مبلغ دفعته.</span>') +
        '</label>' +
      '</div>' +
      '<h2 class="sec">اختار طريقة الدفع</h2>' +
      '<div class="methods">' +
        methodBtn('instapay', 'إنستاباي', 'تحويل فوري بكود QR أو باللينك', ICON.qr) +
        methodBtn('vodafone', 'فودافون كاش', 'تحويل على رقم المحفظة', ICON.wallet) +
        methodBtn('cash', 'كاش', 'تسليم المبلغ نقدًا', ICON.cash) +
      '</div>' +
      '<div class="err-msg" id="err" hidden></div>' +
    '</main>',
    () => {
      const fName = app.querySelector('#fName');
      const fFloor = app.querySelector('#fFloor');
      const fAmount = app.querySelector('#fAmount');
      fName.addEventListener('input', () => { d.name = fName.value; fName.closest('.field').classList.remove('err'); });
      fFloor.addEventListener('input', () => { d.floor = fFloor.value; fFloor.closest('.field').classList.remove('err'); });
      fAmount.addEventListener('input', () => { d.amount = fAmount.value; fAmount.closest('.field').classList.remove('err'); });
      app.querySelectorAll('.method').forEach(btn => btn.addEventListener('click', () => chooseMethod(btn.dataset.method)));
    }
  );
}

/* ضغطة واحدة على طريقة الدفع: تحقق من البيانات وبعدها الدفع على طول */
function chooseMethod(key) {
  const d = S.draft;
  if (!d) return;
  const fName = app.querySelector('#fName');
  const fFloor = app.querySelector('#fFloor');
  const fAmount = app.querySelector('#fAmount');
  const err = app.querySelector('#err');
  if (!fName || !fFloor || !fAmount) return;

  const nameOk = d.name.trim().length >= 2;
  const floorOk = String(d.floor) !== '' && Number(d.floor) >= 0;
  const amountOk = Number(d.amount) > 0;
  fName.closest('.field').classList.toggle('err', !nameOk);
  fFloor.closest('.field').classList.toggle('err', !floorOk);
  fAmount.closest('.field').classList.toggle('err', !amountOk);

  const missing = [];
  if (!nameOk) missing.push('اسم الجار');
  if (!floorOk) missing.push('الدور');
  if (!amountOk) missing.push('المبلغ');
  if (missing.length) {
    err.hidden = false;
    err.innerHTML = ICON.info + '<div>ناقص: ' + missing.join(' · ') + '</div>';
    return;
  }

  err.hidden = true;
  d.name = d.name.trim();
  d.floor = String(Number(d.floor));
  d.amount = String(Number(d.amount));
  d.method = key;

  // إنستاباي: لو الإدارة حاطة لينك دفع كامل، بنفتحه في نفس الضغطة
  if (key === 'instapay' && isHttpLink(S.settings.instapayLink)) {
    window.open(String(S.settings.instapayLink).trim(), '_blank', 'noopener');
  }
  go('pay/method');
}

function isHttpLink(v) {
  return /^https?:\/\//i.test(String(v || '').trim());
}

/* ============================================================
   شاشة تفاصيل طريقة الدفع
   ============================================================ */
async function screenPayMethod() {
  const d = S.draft;
  if (!d || !d.method) { location.replace('#/pay'); return; }
  const st = S.settings || {};
  const amount = money(d.amount);
  let title = '';
  let body = '';
  let afterMount = null;

  if (d.method === 'instapay') {
    title = 'الدفع بإنستاباي';
    const link = String(st.instapayLink || '').trim();
    if (link) {
      body =
        '<div class="card qr-card">' +
          (isHttpLink(link) ? '<a class="btn primary" href="' + esc(link) + '" target="_blank" rel="noopener">افتح لينك الدفع</a>' : '') +
          '<div class="qr-box" id="qrBox"></div>' +
          '<div class="center"><div class="muted sm">حوّل ' + amount + ' على</div>' +
          '<b style="font-size:17px">' + esc(st.instapayName || link) + '</b></div>' +
          '<div class="copy-row"><code>' + esc(link) + '</code>' +
          '<button type="button" class="btn sm ghost" data-copy="' + esc(link) + '">نسخ</button></div>' +
          '<p class="hint">' + (isHttpLink(link)
            ? 'لو اللينك مفتحش لوحده، دوس الزرار اللي فوق أو امسح الكود من تطبيق إنستاباي.'
            : 'امسح الكود من تطبيق إنستاباي، أو انسخ العنوان وحوّل المبلغ يدويًا.') + '</p>' +
        '</div>';
      afterMount = () => drawQR(app.querySelector('#qrBox'), link);
    } else {
      body =
        '<div class="card qr-card">' +
          '<div class="qr-box"><div class="qr-empty">لسه مفيش لينك إنستاباي متسجل.<br>الإدارة تضيفه من الإعدادات.</div></div>' +
          '<p class="hint">اطلب من الإدارة تضيف لينك الدفع أو عنوان إنستاباي من بوابة الإدارة ← الإعدادات.</p>' +
        '</div>';
    }
  } else if (d.method === 'vodafone') {
    title = 'الدفع بفودافون كاش';
    const num = String(st.vodafoneNumber || '').trim();
    body =
      '<div class="card">' +
        (num
          ? '<div class="center muted sm" style="margin-bottom:10px">حوّل ' + amount + ' على محفظة فودافون كاش</div>' +
            '<div class="copy-row"><code style="font-size:20px;font-weight:700">' + esc(num) + '</code></div>' +
            '<button type="button" class="btn primary" id="copyNum" style="margin-top:12px">' + ICON.copy + ' انسخ الرقم</button>' +
            '<p class="hint">بعد النسخ، افتح تطبيق فودافون كاش ← تحويل ← الصق الرقم.</p>' +
            '<hr class="sep">'
          : '<div class="note">لسه رقم فودافون كاش مش متسجل. الإدارة تضيفه من الإعدادات.</div><hr class="sep">') +
        '<ol class="steps-list">' +
          '<li>افتح تطبيق فودافون كاش.</li>' +
          '<li>اختار «تحويل» والصق الرقم اللي فوق.</li>' +
          '<li>اكتب المبلغ ' + amount + ' وأكّد العملية.</li>' +
          '<li>ارجع هنا ودوس «أنا دفعت — سجّل الدفعة».</li>' +
        '</ol>' +
      '</div>';
    if (num) {
      afterMount = () => {
        const b = app.querySelector('#copyNum');
        if (b) b.addEventListener('click', () => copyText(num));
      };
    }
  } else {
    title = 'الدفع كاش';
    body =
      '<div class="card">' +
        '<div class="note">سلّم ' + amount + ' نقدًا للمسؤول عن تحصيل الاشتراك في العمارة، وبعدها سجّل الدفعة هنا.</div>' +
        '<ol class="steps-list">' +
          '<li>سلّم المبلغ للمسؤول (أمين الصندوق أو مدير العمارة).</li>' +
          '<li>خُد إيصال أو صورة تأكيد لو متاح.</li>' +
          '<li>ارجع هنا ودوس «أنا دفعت — سجّل الدفعة».</li>' +
        '</ol>' +
      '</div>';
  }

  mount(
    '<header class="bar">' +
      '<button class="icon-btn on-white" data-go="pay">' + ICON.back + '</button>' +
      '<div class="bar-title">' + title + '</div>' +
      '<div class="steps"><span class="done">1</span><span class="on">2</span></div>' +
    '</header>' +
    '<main class="body">' +
      '<div class="card flat">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
          '<div><b style="font-size:16px">' + esc(d.name) + '</b>' +
          '<div class="muted xs">الدور ' + esc(d.floor) + '</div></div>' +
          '<div style="font-size:20px;font-weight:700">' + amount + '</div>' +
        '</div>' +
      '</div>' +
      body +
      '<button class="btn primary" id="paid">' + ICON.check + ' أنا دفعت — سجّل الدفعة</button>' +
      '<button class="btn quiet" data-go="pay">تغيير طريقة الدفع</button>' +
    '</main>',
    () => {
      if (afterMount) afterMount();
      app.querySelector('#paid').addEventListener('click', ev => recordPayment(ev.currentTarget));
    }
  );
}

function drawQR(el, text) {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 1, scalable: true });
    const svg = el.querySelector('svg');
    if (svg) {
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
    }
  } catch (e) {
    el.innerHTML = '<div class="qr-empty">تعذّر تكوين الكود. انسخ العنوان من تحت.</div>';
  }
}

async function recordPayment(btn) {
  const d = S.draft;
  if (!d) { go('pay'); return; }
  const label = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.textContent = 'بيتسجل…'; }
  try {
    const now = new Date();
    const payment = {
      id: uid(),
      name: d.name,
      floor: Number(d.floor),
      amount: Number(d.amount),
      method: d.method,
      date: now.toISOString(),
      month: monthKey(now)
    };
    const saved = await store.addPayment(payment);
    writeLast({ name: d.name, floor: d.floor });
    S.lastPayment = saved || payment;
    S.draft = null;
    go('done');
  } catch (e) {
    toast('مقدرناش نسجل الدفعة. جرّب تاني.');
    if (btn) { btn.disabled = false; btn.innerHTML = label; }
  }
}

/* ============================================================
   شاشة التأكيد
   ============================================================ */
async function screenDone() {
  const p = S.lastPayment;
  if (!p) { location.replace('#/welcome'); return; }
  const methodLabel = { instapay: 'إنستاباي', vodafone: 'فودافون كاش', cash: 'كاش' }[p.method] || p.method;
  mount(
    '<header class="bar">' +
      '<button class="icon-btn on-white" data-go="welcome">' + ICON.back + '</button>' +
      '<div class="bar-title">تم التسجيل</div>' +
    '</header>' +
    '<main class="body">' +
      '<div class="done-wrap">' +
        '<div class="done-mark">' + ICON.checkCircle + '</div>' +
        '<div class="center"><h3>تم تسجيل دفعتك</h3>' +
        '<p class="hint">شكرًا يا ' + esc(String(p.name).split(' ')[0]) + '. الدفعة اتسجلت باسمك ودورك.</p></div>' +
        '<div class="card receipt" style="margin-top:4px">' +
          '<div class="rrow"><span>الاسم</span><b>' + esc(p.name) + '</b></div>' +
          '<div class="rrow"><span>الدور</span><b>' + esc(p.floor) + '</b></div>' +
          '<div class="rrow"><span>المبلغ</span><b>' + money(p.amount) + '</b></div>' +
          '<div class="rrow"><span>طريقة الدفع</span><b>' + methodLabel + '</b></div>' +
          '<div class="rrow"><span>التاريخ</span><b>' + fullDate(p.date) + ' — ' + timeOf(p.date) + '</b></div>' +
        '</div>' +
      '</div>' +
      '<button class="btn primary" data-go="pay">سجّل دفعة تانية</button>' +
      '<button class="btn ghost" data-go="expenses">مصروفات العمارة</button>' +
      '<button class="btn quiet" data-go="welcome">الرئيسية</button>' +
      privacyNote() +
    '</main>'
  );
}

/* ============================================================
   مصروفات العمارة (شاشة الجيران)
   ============================================================ */
/* ---------- عارض صورة الوصل ---------- */
function openPhoto(url, title) {
  if (!url) return;
  const wrap = document.createElement('div');
  wrap.className = 'photo-wrap';
  wrap.innerHTML =
    '<button type="button" class="photo-close" aria-label="إغلاق">' + ICON.close + '</button>' +
    '<img alt="' + esc(title || 'صورة الوصل') + '" src="' + esc(url) + '">';
  document.body.appendChild(wrap);
  const onKey = ev => { if (ev.key === 'Escape') close(); };
  function close() {
    wrap.remove();
    document.removeEventListener('keydown', onKey);
  }
  wrap.addEventListener('click', ev => {
    if (ev.target === wrap || (ev.target.closest && ev.target.closest('.photo-close'))) close();
  });
  document.addEventListener('keydown', onKey);
}

async function screenExpenses() {
  const month = S.residentMonth;
  const all = await store.listExpenses();
  const items = all.filter(e => pMonth(e) === month).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const total = items.reduce((s, e) => s + Number(e.amount || 0), 0);
  const isCurrent = month === monthKey();

  const rows = items.length
    ? items.map(e => {
        const shot = e.receiptPath ? store.receiptUrl(e.receiptPath) : '';
        return '<div class="row">' +
          '<div class="av">' + ICON.calc + '</div>' +
          '<div class="main"><b>' + esc(e.title) + '</b>' +
          '<small>' + (e.date ? shortDate(e.date) : '') + '</small></div>' +
          (shot
            ? '<button type="button" class="thumb" data-shot="' + esc(shot) + '" data-shot-title="' + esc(e.title) + '" aria-label="صورة وصل ' + esc(e.title) + '">' +
                '<img src="' + esc(shot) + '" alt="وصل ' + esc(e.title) + '" loading="lazy">' +
                '<span class="thumb-badge" aria-hidden="true">' + ICON.receipt + '</span>' +
              '</button>'
            : '') +
          '<div class="amt">' + money(e.amount) + '</div>' +
        '</div>';
      }).join('')
    : '<div class="empty">' + ICON.receipt + '<div>مفيش مصروفات مسجلة للشهر ده.</div></div>';

  mount(
    '<header class="bar">' +
      '<button class="icon-btn on-white" data-go="welcome">' + ICON.back + '</button>' +
      '<div class="bar-title">مصروفات العمارة</div>' +
    '</header>' +
    '<main class="body">' +
      '<div class="month-nav">' +
        '<button data-month="-1" aria-label="الشهر السابق">' + ICON.chevronRight + '</button>' +
        '<b>' + monthName(month) + '</b>' +
        '<button data-month="1" aria-label="الشهر التالي"' + (isCurrent ? ' disabled' : '') + '>' + ICON.chevronLeft + '</button>' +
      '</div>' +
      '<section class="card dues">' +
        '<div><div class="muted sm">إجمالي مصروفات الشهر</div>' +
        '<div class="big">' + money(total) + '</div></div>' +
        '<span class="pill gold">' + items.length + ' بند</span>' +
      '</section>' +
      '<div class="list">' + rows + '</div>' +
      '<p class="hint">دي مصروفات العمارة المسجلة بواسطة الإدارة، وبتتحدث أول بأول.</p>' +
    '</main>',
    () => {
      app.querySelectorAll('[data-month]').forEach(b => b.addEventListener('click', () => {
        S.residentMonth = shiftMonth(S.residentMonth, Number(b.dataset.month));
        render();
      }));
      app.querySelectorAll('[data-shot]').forEach(b => b.addEventListener('click', () => {
        openPhoto(b.dataset.shot, b.dataset.shotTitle);
      }));
      /* لو ملف الصورة نفسه مش موجود على التخزين، نشيل المربع بدل ما يبان مكسور */
      app.querySelectorAll('.thumb img').forEach(img => img.addEventListener('error', () => {
        const box = img.closest('.thumb');
        if (box) box.remove();
      }));
    }
  );
}
