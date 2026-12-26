/* ============================================================
   اتحاد الملاك — الجزء الثاني: بوابة الإدارة
   ============================================================ */
'use strict';

const METHOD_META = {
  instapay: { label: 'إنستاباي', cls: 'instapay' },
  vodafone: { label: 'فودافون كاش', cls: 'vodafone' },
  cash: { label: 'كاش', cls: 'cash' }
};

function methodOptions(selected) {
  return Object.keys(METHOD_META).map(k =>
    '<option value="' + k + '"' + (k === selected ? ' selected' : '') + '>' + METHOD_META[k].label + '</option>'
  ).join('');
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '؟';
  return (parts[0][0] || '') + (parts[1] ? parts[1][0] : '');
}

function adminBar(title, backTo) {
  return '<header class="bar">' +
    '<button class="icon-btn on-white" data-go="' + (backTo || 'welcome') + '">' + ICON.back + '</button>' +
    '<div class="bar-title">' + title + '</div>' +
    '<button class="icon-btn on-white" id="lockNow" aria-label="قفل البوابة">' + ICON.lock + '</button>' +
  '</header>';
}

function adminTabs(active) {
  const tab = (key, label, icon) =>
    '<button class="tab" ' + (active === key ? 'aria-current="page"' : '') + ' data-go="admin/' + key + '">' +
      icon + '<span>' + label + '</span></button>';
  return '<nav class="tabs">' +
    tab('payments', 'الدفعات', ICON.list) +
    tab('expenses', 'المصروفات', ICON.receipt) +
    tab('trash', 'السلة', ICON.trash) +
    tab('share', 'المشاركة', ICON.qr) +
    tab('settings', 'الإعدادات', ICON.gear) +
  '</nav>';
}

function bindAdminChrome() {
  const b = app.querySelector('#lockNow');
  if (b) b.addEventListener('click', () => {
    S.locked = true;
    sessionStorage.setItem('bwa.locked', '1');
    go('welcome');
    toast('البوابة اتقفلت');
  });
}

function monthNavHtml(key) {
  const canNext = key < monthKey();
  return '<div class="month-nav">' +
    '<button data-month="-1" aria-label="الشهر السابق">' + ICON.chevronRight + '</button>' +
    '<b>' + monthName(key) + '</b>' +
    '<button data-month="1" aria-label="الشهر التالي"' + (canNext ? '' : ' disabled') + '>' + ICON.chevronLeft + '</button>' +
  '</div>';
}

function bindMonthNav(onShift) {
  app.querySelectorAll('[data-month]').forEach(b =>
    b.addEventListener('click', () => onShift(Number(b.dataset.month)))
  );
}

/* ============================================================
   دخول الإدارة (Supabase Auth) — البوابة مش مفتوحة بالمفتاح العام
   ============================================================ */
function requireAdmin() {
  if (store.isAdmin && !store.isAdmin()) { location.replace('#/admin'); return false; }
  return true;
}

async function screenAdminAuth() {
  if (!store.isAdmin || store.isAdmin()) { screenLock(); return; }
  const cfg = window.BWA_CONFIG || {};
  const hasCloud = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);

  if (!hasCloud) { screenLock(); return; }

  mount(
    '<header class="bar">' +
      '<button class="icon-btn on-white" data-go="welcome">' + ICON.back + '</button>' +
      '<div class="bar-title">دخول الإدارة</div>' +
      '<span style="width:40px"></span>' +
    '</header>' +
    '<div class="lock">' +
      '<div class="ico">' + ICON.lock + '</div>' +
      '<div class="center"><h3>دخول الإدارة</h3>' +
      '<p class="hint">بحساب الإدارة اللي عملته في Supabase. البوابة دي للإدارة بس، والجيران مش محتاجينها.</p></div>' +
      '<div style="width:100%;max-width:320px">' +
        '<label class="field"><span>الإيميل</span>' +
          '<input id="authEmail" type="email" dir="ltr" inputmode="email" autocomplete="username" placeholder="you@example.com"></label>' +
        '<label class="field"><span>كلمة السر</span>' +
          '<input id="authPass" type="password" dir="ltr" autocomplete="current-password" placeholder="••••••••"></label>' +
        '<button class="btn primary" id="authGo" style="margin-top:4px">دخول</button>' +
      '</div>' +
      '<div class="err-msg" id="authErr" hidden style="max-width:320px"></div>' +
    '</div>',
    () => {
      const errEl = app.querySelector('#authErr');
      const showErr = msg => { errEl.hidden = false; errEl.innerHTML = ICON.info + '<div>' + esc(msg) + '</div>'; };
      const submit = async () => {
        const btn = app.querySelector('#authGo');
        const email = app.querySelector('#authEmail').value.trim();
        const pass = app.querySelector('#authPass').value;
        if (!email || !pass) { showErr('اكتب الإيميل وكلمة السر'); return; }
        btn.disabled = true;
        btn.textContent = 'بيدخل…';
        try {
          await store.signIn(email, pass);
          S.settings = await store.getSettings();
          try { await store.migrateLocal(); } catch (e) {}
          S.locked = true;
          sessionStorage.setItem('bwa.locked', '1');
          location.replace('#/admin');
          render();
        } catch (e) {
          btn.disabled = false;
          btn.textContent = 'دخول';
          showErr(e && e.status === 400 ? 'الإيميل أو كلمة السر غلط' : 'مقدرناش ندخل. جرّب تاني.');
        }
      };
      app.querySelector('#authGo').addEventListener('click', submit);
      app.querySelector('#authPass').addEventListener('keydown', ev => { if (ev.key === 'Enter') submit(); });
    }
  );
}

/* ============================================================
   شاشة الـPIN
   ============================================================ */
function screenLock() {
  if (!store.isAdmin || !store.isAdmin()) { location.replace('#/admin'); return; }
  const pin = String((S.settings && S.settings.pin) || DEFAULT_PIN);
  const len = pin.length >= 4 ? Math.min(pin.length, 6) : 4;
  const isDefault = pin === DEFAULT_PIN;
  let entered = '';

  const dots = Array.from({ length: len }, () => '<i></i>').join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'blank', '0', 'del'];
  const keypad = keys.map(k => {
    if (k === 'del') return '<button type="button" class="key" data-key="del" aria-label="حذف">⌫</button>';
    if (k === 'blank') return '<span class="key blank"></span>';
    return '<button type="button" class="key" data-key="' + k + '">' + k + '</button>';
  }).join('');

  mount(
    '<header class="bar">' +
      '<button class="icon-btn on-white" data-go="welcome">' + ICON.back + '</button>' +
      '<div class="bar-title">بوابة الإدارة</div>' +
      '<span style="width:40px"></span>' +
    '</header>' +
    '<div class="lock">' +
      '<div class="ico">' + ICON.lock + '</div>' +
      '<div class="center"><h3>ادخل الـPIN</h3>' +
      '<p class="hint">البوابة دي للإدارة بس. الجيران مش محتاجينها.</p></div>' +
      '<div class="dots" id="dots">' + dots + '</div>' +
      '<div class="err-msg" id="pinErr" hidden style="max-width:290px"></div>' +
      (isDefault ? '<div class="note" style="max-width:290px">الـPIN الافتراضي <b>1234</b> — غيّره من الإعدادات أول ما تدخل.</div>' : '') +
      '<div class="keypad">' + keypad + '</div>' +
    '</div>',
    () => {
      const dotsEl = app.querySelector('#dots');
      const errEl = app.querySelector('#pinErr');
      const paint = () => dotsEl.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < entered.length));

      function fail() {
        errEl.hidden = false;
        errEl.innerHTML = ICON.info + '<div>الـPIN غلط. جرّب تاني.</div>';
        dotsEl.classList.add('shake');
        setTimeout(() => dotsEl.classList.remove('shake'), 380);
        entered = '';
        paint();
      }

      app.querySelectorAll('[data-key]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.key;
          if (k === 'del') { entered = entered.slice(0, -1); paint(); return; }
          if (entered.length >= len) return;
          entered += k;
          errEl.hidden = true;
          paint();
          if (entered.length === len) {
            if (entered === pin) {
              S.locked = false;
              sessionStorage.setItem('bwa.locked', '0');
              go('admin/payments');
            } else {
              setTimeout(fail, 130);
            }
          }
        });
      });
    }
  );
}

/* ============================================================
   الدفعات (لوحة الأدمن)
   ============================================================ */
async function screenAdminPayments() {
  if (!requireAdmin()) return;
  mount(adminBar('الدفعات') + '<main class="body"><p class="hint">بيتحمّل…</p></main>' + adminTabs('payments'), bindAdminChrome);

  const [payments, expenses] = await Promise.all([store.listPayments(), store.listExpenses()]);
  const month = S.adminMonth;
  const monthP = payments.filter(p => pMonth(p) === month);
  const monthE = expenses.filter(e => pMonth(e) === month);
  const collected = monthP.reduce((s, p) => s + Number(p.amount || 0), 0);
  const spent = monthE.reduce((s, e) => s + Number(e.amount || 0), 0);
  const balance = collected - spent;

  const chips = [['all', 'الكل'], ['instapay', 'إنستاباي'], ['vodafone', 'فودافون كاش'], ['cash', 'كاش']]
    .map(([k, l]) => '<button class="chip" data-chip="' + k + '" aria-pressed="' + (S.adminMethod === k) + '">' + l + '</button>')
    .join('');

  mount(
    adminBar('الدفعات') +
    '<main class="body">' +
      '<div class="sum-grid">' +
        '<div class="sum"><span>محصّل الشهر</span><b>' + money(collected) + '</b></div>' +
        '<div class="sum"><span>عدد الدفعات</span><b>' + monthP.length + '</b></div>' +
        '<div class="sum"><span>مصروفات الشهر</span><b>' + money(spent) + '</b></div>' +
        '<div class="sum ' + (balance >= 0 ? 'pos' : 'neg') + '"><span>رصيد الشهر</span><b>' + money(balance) + '</b></div>' +
      '</div>' +
      monthNavHtml(month) +
      '<div class="chips">' + chips + '</div>' +
      '<div class="search">' + ICON.search + '<input id="q" type="search" placeholder="دوّر بالاسم أو الدور" value="' + esc(S.adminQuery) + '"></div>' +
      '<div class="list" id="payList"></div>' +
      '<div class="hint" id="payCount"></div>' +
      '<button class="btn ghost" id="addPay">' + ICON.plus + ' إضافة دفعة يدويًا</button>' +
    '</main>' +
    adminTabs('payments'),
    () => {
      bindAdminChrome();
      const listEl = app.querySelector('#payList');
      const countEl = app.querySelector('#payCount');

      function paintRows() {
        const q = S.adminQuery.trim();
        let rows = monthP.slice();
        if (S.adminMethod !== 'all') rows = rows.filter(p => p.method === S.adminMethod);
        if (q) rows = rows.filter(p => String(p.name).indexOf(q) > -1 || String(p.floor) === q || String(p.floor).indexOf(q) > -1);
        rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
        if (!rows.length) {
          listEl.innerHTML = '<div class="empty">' + ICON.list + '<div>مفيش دفعات مطابقة.</div></div>';
        } else {
          listEl.innerHTML = rows.map(p => {
            const m = METHOD_META[p.method] || { label: p.method || '—', cls: '' };
            return '<button class="row tap" data-pay="' + esc(p.id) + '">' +
              '<div class="av">' + esc(initials(p.name)) + '</div>' +
              '<div class="main"><b>' + esc(p.name) + '</b>' +
                '<small><span>الدور ' + esc(p.floor) + '</span>' +
                '<span class="badge ' + m.cls + '">' + m.label + '</span>' +
                '<span>' + shortDate(p.date) + '</span></small></div>' +
              '<div class="amt">' + money(p.amount) + '</div>' +
            '</button>';
          }).join('');
        }
        const sum = rows.reduce((s, p) => s + Number(p.amount || 0), 0);
        countEl.textContent = rows.length ? (rows.length + ' دفعة · إجمالي ' + money(sum)) : '';
        listEl.querySelectorAll('[data-pay]').forEach(btn => btn.addEventListener('click', () => {
          const p = payments.find(x => String(x.id) === btn.dataset.pay);
          if (p) openPaymentSheet(p);
        }));
      }

      paintRows();

      app.querySelectorAll('[data-chip]').forEach(c => c.addEventListener('click', () => {
        S.adminMethod = c.dataset.chip;
        app.querySelectorAll('[data-chip]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.chip === S.adminMethod)));
        paintRows();
      }));

      const qEl = app.querySelector('#q');
      qEl.addEventListener('input', () => { S.adminQuery = qEl.value; paintRows(); });

      bindMonthNav(n => { S.adminMonth = shiftMonth(S.adminMonth, n); render(); });
      app.querySelector('#addPay').addEventListener('click', () => openPaymentSheet(null));
    }
  );
}

/* ============================================================
   المصروفات (لوحة الأدمن)
   ============================================================ */
async function screenAdminExpenses() {
  if (!requireAdmin()) return;
  mount(adminBar('المصروفات') + '<main class="body"><p class="hint">بيتحمّل…</p></main>' + adminTabs('expenses'), bindAdminChrome);
  const all = await store.listExpenses();
  const month = S.adminMonth;
  const items = all.filter(e => pMonth(e) === month).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const total = items.reduce((s, e) => s + Number(e.amount || 0), 0);

  const rows = items.length
    ? items.map(e => {
        const shot = e.receiptPath ? store.receiptUrl(e.receiptPath) : '';
        return '<button class="row tap" data-exp="' + esc(e.id) + '">' +
          '<div class="av">' + ICON.calc + '</div>' +
          '<div class="main"><b>' + esc(e.title) + '</b><small><span>' + shortDate(e.date) + '</span></small></div>' +
          (shot ? '<span class="thumb mini"><img src="' + esc(shot) + '" alt="" loading="lazy"></span>' : '') +
          '<div class="amt">' + money(e.amount) + '</div>' +
        '</button>';
      }).join('')
    : '<div class="empty">' + ICON.receipt + '<div>مفيش مصروفات للشهر ده. ضيف أول بند.</div></div>';

  mount(
    adminBar('المصروفات') +
    '<main class="body">' +
      '<div class="sum-grid">' +
        '<div class="sum wide"><span>إجمالي مصروفات ' + monthName(month) + '</span><b>' + money(total) + '</b></div>' +
      '</div>' +
      monthNavHtml(month) +
      '<div class="list">' + rows + '</div>' +
      '<button class="btn primary" id="addExp">' + ICON.plus + ' إضافة مصروف</button>' +
      '<p class="hint">المصروفات دي هي اللي الجيران بيشوفوها في شاشة «مصروفات العمارة».</p>' +
    '</main>' +
    adminTabs('expenses'),
    () => {
      bindAdminChrome();
      bindMonthNav(n => { S.adminMonth = shiftMonth(S.adminMonth, n); render(); });
      app.querySelector('#addExp').addEventListener('click', () => openExpenseSheet(null));
      app.querySelectorAll('[data-exp]').forEach(btn => btn.addEventListener('click', () => {
        const e = all.find(x => String(x.id) === btn.dataset.exp);
        if (e) openExpenseSheet(e);
      }));
      /* صورة مش موجودة على التخزين: نشيل المصغّر بدل ما يبان مكسور */
      app.querySelectorAll('.thumb img').forEach(img => img.addEventListener('error', () => {
        const box = img.closest('.thumb');
        if (box) box.remove();
      }));
    }
  );
}

/* ============================================================
   الإعدادات
   ============================================================ */
async function screenAdminSettings() {
  if (!requireAdmin()) return;
  const st = S.settings || {};
  const cfg = window.BWA_CONFIG || {};
  const isCloud = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const isDefaultPin = String(st.pin || '') === DEFAULT_PIN;

  mount(
    adminBar('الإعدادات') +
    '<main class="body">' +
      (isDefaultPin ? '<div class="note">إنت لسه على الـPIN الافتراضي (1234). غيّره من تحت عشان البوابة تبقى لك لوحدك.</div>' : '') +
      '<section class="card">' +
        '<h2 class="sec" style="margin:0 0 12px">بيانات العمارة</h2>' +
        '<label class="field"><span>اسم العمارة</span><input id="sBuilding" type="text" value="' + esc(st.buildingName || '') + '" placeholder="برج رقم ٩"></label>' +
        '<label class="field"><span>الاشتراك المقترح (اختياري)</span>' +
          '<div class="money-input"><input id="sAmount" type="number" min="0" step="1" value="' + esc(st.monthlyAmount || 0) + '"><span>ج.م</span></div>' +
          '<span class="hint">بيظهر للجار كاقتراح بس. الجار بيكتب المبلغ اللي دفعه فعلًا، وأي مبلغ مقبول — مفيش حد أقصى ومفيش مبلغ إجباري.</span>' +
        '</label>' +
        '<label class="field"><span>عنوان إنستاباي أو لينك الدفع</span>' +
          '<input id="sInsta" type="text" dir="ltr" value="' + esc(st.instapayLink || '') + '" placeholder="name@instapay أو https://ipn.eg/...">' +
          '<span class="hint">لو حطيت لينك الدفع الكامل من تطبيق إنستاباي، الكود هيفتح الدفع على طول. لو حطيت العنوان بس، الكود بيوري العنوان للنسخ.</span>' +
        '</label>' +
        '<label class="field"><span>اسم مستلم إنستاباي (اختياري)</span>' +
          '<input id="sInstaName" type="text" value="' + esc(st.instapayName || '') + '" placeholder="اسم صاحب الحساب">' +
        '</label>' +
        '<label class="field"><span>رقم فودافون كاش</span>' +
          '<input id="sVodafone" type="tel" dir="ltr" inputmode="tel" value="' + esc(st.vodafoneNumber || '') + '" placeholder="01xxxxxxxxx">' +
        '</label>' +
        '<button class="btn primary" id="saveSettings">حفظ البيانات</button>' +
      '</section>' +

      '<section class="card">' +
        '<h2 class="sec" style="margin:0 0 12px">PIN البوابة</h2>' +
        '<label class="field"><span>الـPIN الحالي</span><input id="pinNow" type="password" inputmode="numeric" maxlength="6" placeholder="••••"></label>' +
        '<label class="field"><span>الـPIN الجديد</span><input id="pinNew" type="password" inputmode="numeric" maxlength="6" placeholder="4 لـ6 أرقام"></label>' +
        '<label class="field"><span>تأكيد الـPIN الجديد</span><input id="pinNew2" type="password" inputmode="numeric" maxlength="6" placeholder="نفس الرقم"></label>' +
        '<button class="btn ghost" id="savePin">تغيير الـPIN</button>' +
      '</section>' +

      (isCloud ? '<section class="card">' +
        '<h2 class="sec" style="margin:0 0 12px">حساب الإدارة</h2>' +
        '<p class="sm muted" style="margin:0 0 10px">مسجل دخول بـ <b dir="ltr">' + esc(store.adminEmail() || '—') + '</b></p>' +
        '<button class="btn ghost" id="signOut">تسجيل الخروج من الجهاز</button>' +
      '</section>' : '') +

      '<section class="card">' +
        '<h2 class="sec" style="margin:0 0 12px">البيانات</h2>' +
        '<p class="sm muted" style="margin:0 0 12px">التخزين الحالي: <b>' + (isCloud ? 'قاعدة بيانات مشتركة (Supabase)' : 'على الموبايل ده بس') + '</b>.</p>' +
        (isCloud ? '' : '<p class="sm muted" style="margin:0 0 12px">يعني لو جار سجل من موبايله، التسجيل بيبقى على موبايله وإنت مش هتشوفه. عشان الكل يسجل وإنت تشوف كل حاجة من موبايلك، لازم قاعدة بيانات على السحابة (ملف <span dir="ltr">supabase-schema.sql</span> معاه خطوات في README).</p>') +
        '<button class="btn ghost" id="backup">' + ICON.download + ' نزّل نسخة كاملة (JSON)</button>' +
      '</section>' +

      '<p class="hint">اتحاد الملاك · الإصدار 1.0</p>' +
    '</main>' +
    adminTabs('settings'),
    () => {
      bindAdminChrome();

      app.querySelector('#saveSettings').addEventListener('click', async ev => {
        const btn = ev.currentTarget;
        const patch = {
          buildingName: app.querySelector('#sBuilding').value.trim() || 'برج رقم ٩',
          monthlyAmount: Number(app.querySelector('#sAmount').value || 0),
          instapayLink: app.querySelector('#sInsta').value.trim(),
          instapayName: app.querySelector('#sInstaName').value.trim(),
          vodafoneNumber: app.querySelector('#sVodafone').value.trim()
        };
        btn.disabled = true;
        try {
          S.settings = await store.saveSettings(patch);
          toast('تم حفظ الإعدادات');
        } catch (e) {
          toast('مقدرناش نحفظ. جرّب تاني.');
        }
        btn.disabled = false;
      });

      app.querySelector('#savePin').addEventListener('click', async ev => {
        const btn = ev.currentTarget;
        const now = app.querySelector('#pinNow').value.trim();
        const p1 = app.querySelector('#pinNew').value.trim();
        const p2 = app.querySelector('#pinNew2').value.trim();
        if (now !== String(S.settings.pin)) { toast('الـPIN الحالي غلط'); return; }
        if (!/^\d{4,6}$/.test(p1)) { toast('الـPIN الجديد لازم 4 لـ6 أرقام'); return; }
        if (p1 !== p2) { toast('التأكيد مش مطابق'); return; }
        btn.disabled = true;
        try {
          S.settings = await store.saveSettings({ pin: p1 });
          app.querySelector('#pinNow').value = '';
          app.querySelector('#pinNew').value = '';
          app.querySelector('#pinNew2').value = '';
          toast('تم تغيير الـPIN');
          render();
        } catch (e) {
          toast('مقدرناش نحفظ. جرّب تاني.');
        }
        btn.disabled = false;
      });

      app.querySelector('#backup').addEventListener('click', downloadBackup);

      const so = app.querySelector('#signOut');
      if (so) so.addEventListener('click', async () => {
        if (!confirm('هتخرج من حساب الإدارة على الجهاز ده، وهتحتاج تدخل تاني في المرة الجاية. تكمّل؟')) return;
        store.signOut();
        S.settings = await store.getSettings();
        toast('خرجت من الحساب');
        location.replace('#/admin');
        render();
      });
    }
  );
}

/* ============================================================
   النوافذ السفلية (إضافة / تعديل)
   ============================================================ */
function openSheet(titleHtml, fieldsHtml, actionsHtml, onSubmit) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = '<div class="sheet-backdrop"></div>' +
    '<form class="sheet" novalidate>' +
      '<div class="sheet-grab"></div>' + titleHtml + fieldsHtml + actionsHtml +
    '</form>';
  document.body.appendChild(wrap);
  const form = wrap.querySelector('form');
  const close = () => wrap.remove();

  wrap.querySelector('.sheet-backdrop').addEventListener('click', close);
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await onSubmit(new FormData(form), close, form);
    } catch (err) {
      toast(err && err.message ? err.message : 'حصل خطأ');
      if (btn) btn.disabled = false;
    }
  });
  const first = form.querySelector('input,select');
  if (first) setTimeout(() => first.focus(), 150);
  return { wrap, close };
}

function openPaymentSheet(p) {
  const isNew = !p;
  const dateVal = p && p.date ? String(p.date).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const fields =
    '<label class="field"><span>اسم الجار</span><input name="name" required value="' + esc(p ? p.name : '') + '" placeholder="اسم الجار"></label>' +
    '<label class="field"><span>الدور</span><input name="floor" type="number" min="0" required inputmode="numeric" value="' + esc(p ? p.floor : '') + '"></label>' +
    '<label class="field"><span>المبلغ</span><div class="money-input"><input name="amount" type="number" min="1" step="1" required value="' + esc(p ? p.amount : '') + '"><span>ج.م</span></div></label>' +
    '<label class="field"><span>طريقة الدفع</span><select name="method">' + methodOptions(p ? p.method : 'cash') + '</select></label>' +
    '<label class="field"><span>التاريخ</span><input name="date" type="date" value="' + dateVal + '"></label>';
  const actions = '<div class="sheet-actions">' +
    (isNew ? '' : '<button type="button" class="btn danger" data-del aria-label="حذف">' + ICON.trash + '</button>') +
    '<button class="btn primary" type="submit">حفظ</button></div>';

  const { wrap, close } = openSheet('<h3>' + (isNew ? 'إضافة دفعة' : 'تعديل دفعة') + '</h3>', fields, actions, async (fd) => {
    const data = {
      name: String(fd.get('name') || '').trim(),
      floor: Number(fd.get('floor')),
      amount: Number(fd.get('amount')),
      method: String(fd.get('method')),
      date: new Date(String(fd.get('date') || new Date().toISOString().slice(0, 10)) + 'T12:00:00').toISOString()
    };
    if (data.name.length < 2) throw new Error('اكتب اسم الجار');
    if (!(data.amount > 0)) throw new Error('اكتب مبلغ صحيح');
    if (isNew) await store.addPayment(data);
    else await store.updatePayment(p.id, data);
    close();
    toast('تم الحفظ');
    render();
  });

  const del = wrap.querySelector('[data-del]');
  if (del) del.addEventListener('click', async () => {
    if (!confirm('الدفعة هتتنقل للسلة، وتقدر ترجعها من تبويب «السلة» في أي وقت. تكمّل؟')) return;
    try {
      const res = await store.deletePayment(p.id);
      close();
      toast(res && res.hardDeleted ? 'اتحذفت نهائيًا — السلة لسه مش مفعّلة على قاعدة البيانات' : 'اتنقلت للسلة');
      render();
    } catch (e) {
      toast('مقدرناش نحذف الدفعة. جرّب تاني.');
    }
  });
}

function openExpenseSheet(e) {
  const isNew = !e;
  const dateVal = e && e.date ? String(e.date).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const existing = e && e.receiptPath ? store.receiptUrl(e.receiptPath) : '';
  const fields =
    '<label class="field"><span>اسم المصروف</span><input name="title" required value="' + esc(e ? e.title : '') + '" placeholder="مثال: صيانة الأسانسير"></label>' +
    '<label class="field"><span>المبلغ</span><div class="money-input"><input name="amount" type="number" min="1" step="1" required value="' + esc(e ? e.amount : '') + '"><span>ج.م</span></div></label>' +
    '<label class="field"><span>التاريخ</span><input name="date" type="date" value="' + dateVal + '"><span class="hint">الشهر بيتحدد من التاريخ</span></label>' +
    '<div class="field"><span>صورة الوصل (اختياري)</span>' +
      '<div class="rcpt">' +
        '<div class="rcpt-shot' + (existing ? '' : ' empty') + '" id="rcptShot">' +
          (existing ? '<img src="' + esc(existing) + '" alt="صورة الوصل">' : '<span>مفيش صورة</span>') +
        '</div>' +
        '<div class="rcpt-acts">' +
          '<label class="btn sm ghost rcpt-pick"><span id="rcptPickTxt">' + (existing ? 'تغيير الصورة' : 'إضافة صورة') + '</span>' +
            '<input type="file" id="rcptFile" accept="image/*" hidden></label>' +
          '<button type="button" class="btn sm danger" id="rcptClear"' + (existing ? '' : ' hidden') + '>مسح الصورة</button>' +
        '</div>' +
      '</div>' +
      '<span class="hint">صورة الفاتورة أو الوصل. بتتصغّر قبل الرفع، وبتظهر للجيران جنب المصروف.</span>' +
    '</div>';
  const actions = '<div class="sheet-actions">' +
    (isNew ? '' : '<button type="button" class="btn danger" data-del aria-label="حذف">' + ICON.trash + '</button>') +
    '<button class="btn primary" type="submit">حفظ</button></div>';

  /* حالة الصورة داخل النافذة */
  let pickedFile = null;
  let dropExisting = false;

  const { wrap, close } = openSheet('<h3>' + (isNew ? 'إضافة مصروف' : 'تعديل مصروف') + '</h3>', fields, actions, async (fd) => {
    const date = new Date(String(fd.get('date') || new Date().toISOString().slice(0, 10)) + 'T12:00:00');
    const data = {
      title: String(fd.get('title') || '').trim(),
      amount: Number(fd.get('amount')),
      date: date.toISOString(),
      month: monthKey(date)
    };
    if (data.title.length < 2) throw new Error('اكتب اسم المصروف');
    if (!(data.amount > 0)) throw new Error('اكتب مبلغ صحيح');

    const oldPath = e && e.receiptPath ? e.receiptPath : null;
    let newPath = oldPath;

    if (pickedFile) {
      /* الصورة الأول، وبعدين المصروف. لو الرفع فشل، مفيش حفظ خالص. */
      let blob;
      try {
        blob = await downscaleReceipt(pickedFile);
      } catch (err) {
        throw new Error(err && err.message ? err.message : 'مقدرناش نجهّز الصورة');
      }
      try {
        newPath = await store.uploadReceipt(blob);
      } catch (err) {
        throw new Error('الصورة مرفعتش — المصروف ماتحفظش. جرّب تاني.');
      }
    } else if (dropExisting) {
      newPath = null;
    }

    /* بنبعت العمود بس لو الصورة اتلمست أو كانت موجودة أصلًا،
       عشان حفظ مصروف من غير صورة يشتغل حتى لو قاعدة البيانات لسه مفيهاش العمود */
    if (pickedFile || dropExisting || oldPath) data.receiptPath = newPath;

    try {
      if (isNew) await store.addExpense(data);
      else await store.updateExpense(e.id, data);
    } catch (err) {
      if (pickedFile && newPath && newPath !== oldPath) store.deleteReceipt(newPath).catch(() => {});
      throw err;
    }

    if (oldPath && oldPath !== newPath) store.deleteReceipt(oldPath).catch(() => {});
    close();
    toast('تم الحفظ');
    render();
  });

  const fileInput = wrap.querySelector('#rcptFile');
  const shotBox = wrap.querySelector('#rcptShot');
  const clearBtn = wrap.querySelector('#rcptClear');
  const pickTxt = wrap.querySelector('#rcptPickTxt');

  const paint = (src) => {
    if (src) {
      shotBox.classList.remove('empty');
      shotBox.innerHTML = '<img src="' + esc(src) + '" alt="صورة الوصل">';
      clearBtn.hidden = false;
      pickTxt.textContent = 'تغيير الصورة';
    } else {
      shotBox.classList.add('empty');
      shotBox.innerHTML = '<span>مفيش صورة</span>';
      clearBtn.hidden = true;
      pickTxt.textContent = 'إضافة صورة';
    }
  };

  fileInput.addEventListener('change', () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    if (!/^image\//.test(String(f.type || ''))) {
      toast('اختار صورة');
      fileInput.value = '';
      return;
    }
    pickedFile = f;
    dropExisting = false;
    paint(URL.createObjectURL(f));
  });

  clearBtn.addEventListener('click', () => {
    pickedFile = null;
    fileInput.value = '';
    dropExisting = !!(e && e.receiptPath);
    paint('');
  });

  const del = wrap.querySelector('[data-del]');
  if (del) del.addEventListener('click', async () => {
    if (!confirm('المصروف هيتنقل للسلة، وتقدر ترجعه من تبويب «السلة» في أي وقت. تكمّل؟')) return;
    try {
      const res = await store.deleteExpense(e.id);
      close();
      toast(res && res.hardDeleted ? 'اتحذف نهائيًا — السلة لسه مش مفعّلة على قاعدة البيانات' : 'اتنقل للسلة');
      render();
    } catch (err) {
      toast('مقدرناش نحذف المصروف. جرّب تاني.');
    }
  });
}

/* ============================================================
   المشاركة: كود QR بلينك التطبيق
   ============================================================ */
async function screenShare() {
  if (!requireAdmin()) return;
  const url = location.href.split('#')[0];
  mount(
    adminBar('لينك التطبيق') +
    '<main class="body">' +
      '<div class="card qr-card">' +
        '<div class="qr-box" id="qrBox"></div>' +
        '<div class="center"><b style="font-size:15px">امسح الكود بالموبايل</b>' +
        '<p class="hint">هيفتح التطبيق على طول، ومنه يثبّتوه على الشاشة الرئيسية.</p></div>' +
        '<div class="copy-row"><code>' + esc(url) + '</code>' +
        '<button type="button" class="btn sm ghost" data-copy="' + esc(url) + '">نسخ</button></div>' +
      '</div>' +
      '<div class="card flat">' +
        '<div class="sm" style="font-weight:700;margin-bottom:4px">إزاي يثبتوه</div>' +
        '<ol class="steps-list" style="font-size:13.5px;margin:0">' +
          '<li>أندرويد: يفتحوا اللينك في Chrome، بعدها قائمة النقط ← «إضافة إلى الشاشة الرئيسية».</li>' +
          '<li>آيفون: يفتحوا اللينك في Safari، بعدها زرار المشاركة ← «إضافة إلى الشاشة الرئيسية».</li>' +
        '</ol>' +
      '</div>' +
      '<p class="hint">الكود بيتولد من اللينك اللي التطبيق شغال عليه دلوقتي، فبيتغير لوحده لو النشر اتغيّر.</p>' +
    '</main>' +
    adminTabs('share'),
    () => {
      bindAdminChrome();
      drawQR(app.querySelector('#qrBox'), url);
    }
  );
}

/* ============================================================
   السلة: المحذوفات والاسترجاع
   ============================================================ */
function trashRow(kind, item) {
  const isPay = kind === 'payment';
  const title = isPay ? item.name : item.title;
  const m = METHOD_META[item.method];
  const meta = isPay
    ? 'الدور ' + esc(item.floor) + (m ? ' · ' + m.label : '') + ' · ' + shortDate(item.date)
    : shortDate(item.date);
  return '<div class="trash-item">' +
    '<div class="ti-top">' +
      '<div class="ti-main"><b>' + esc(title) + '</b><small>' + meta + '</small></div>' +
      '<div class="ti-amt">' + money(item.amount) + '</div>' +
    '</div>' +
    (item.deletedAt ? '<div class="ti-deleted">اتحذفت ' + shortDate(item.deletedAt) + '</div>' : '') +
    '<div class="ti-actions">' +
      '<button type="button" class="btn sm ghost" data-restore="' + kind + ':' + esc(item.id) + '">' + ICON.restore + ' استرجاع</button>' +
      '<button type="button" class="btn sm danger" data-purge="' + kind + ':' + esc(item.id) + '">' + ICON.trash + ' حذف نهائي</button>' +
    '</div>' +
  '</div>';
}

async function downloadBackup() {
  try {
    const data = await store.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'molak-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('تم تنزيل النسخة');
  } catch (e) {
    toast('مقدرناش نعمل النسخة');
  }
}

async function screenTrash() {
  if (!requireAdmin()) return;
  mount(adminBar('السلة') + '<main class="body"><p class="hint">بيتحمّل…</p></main>' + adminTabs('trash'), bindAdminChrome);

  let supported = true;
  let failed = false;
  let payments = [];
  let expenses = [];

  try {
    supported = await store.hasTrash();
    if (supported) {
      const [p, e] = await Promise.all([store.listPayments(true), store.listExpenses(true)]);
      payments = p.filter(x => x.deletedAt);
      expenses = e.filter(x => x.deletedAt);
    }
  } catch (err) {
    failed = true;
  }

  const backupCard =
    '<div class="card">' +
      '<div class="sm" style="font-weight:700">نسخة احتياطية كاملة</div>' +
      '<p class="hint" style="text-align:right;margin:6px 0 12px">بتنزّل ملف فيه كل الدفعات والمصروفات — حتى اللي في السلة — تحتفظ بيه بره الموبايل.</p>' +
      '<button class="btn ghost" id="backupBtn">' + ICON.download + ' نزّل نسخة كاملة (JSON)</button>' +
    '</div>';

  const mountSimple = extra => mount(
    adminBar('السلة') + '<main class="body">' + backupCard + extra + '</main>' + adminTabs('trash'),
    () => {
      bindAdminChrome();
      app.querySelector('#backupBtn').addEventListener('click', downloadBackup);
    }
  );

  if (!supported) {
    mountSimple('<div class="note">السلة محتاجة تفعيل على قاعدة البيانات. نفّذ أوامر SQL اللي في <span dir="ltr">supabase-schema.sql</span> مرة واحدة من SQL Editor في Supabase، وبعدها ارجع للشاشة دي.</div>' +
      '<p class="hint">لحد ما تتفعّل، أي حذف بيتم نهائي على طول.</p>');
    return;
  }

  if (failed) {
    mountSimple('<div class="err-msg">' + ICON.info + '<div>مش قادرين نقرا المحذوفات دلوقتي. جرّب تحديث الصفحة.</div></div>');
    return;
  }

  const empty = !payments.length && !expenses.length;

  mount(
    adminBar('السلة') +
    '<main class="body">' +
      backupCard +
      (empty
        ? '<div class="empty">' + ICON.trash +
            '<div class="sm" style="font-weight:700;color:var(--ink)">مفيش حاجة محذوفة</div>' +
            '<div>أي دفعة أو مصروف تمسحه هيظهر هنا، وتقدر ترجعه بضغطة.</div></div>'
        : (payments.length
            ? '<h2 class="sec">دفعات محذوفة (' + payments.length + ')</h2><div class="trash-list">' + payments.map(x => trashRow('payment', x)).join('') + '</div>'
            : '') +
          (expenses.length
            ? '<h2 class="sec">مصروفات محذوفة (' + expenses.length + ')</h2><div class="trash-list">' + expenses.map(x => trashRow('expense', x)).join('') + '</div>'
            : '')) +
      '<p class="hint">الحذف من الشاشات التانية مش نهائي: بينقل هنا، وتقدر ترجعه في أي وقت. «حذف نهائي» بيمسحها خالص.</p>' +
    '</main>' +
    adminTabs('trash'),
    () => {
      bindAdminChrome();
      app.querySelector('#backupBtn').addEventListener('click', downloadBackup);

      app.querySelectorAll('[data-restore]').forEach(btn => btn.addEventListener('click', async () => {
        const parts = btn.dataset.restore.split(':');
        const kind = parts[0];
        const id = parts.slice(1).join(':');
        btn.disabled = true;
        try {
          if (kind === 'payment') await store.restorePayment(id);
          else await store.restoreExpense(id);
          toast('تم الاسترجاع');
          render();
        } catch (e) {
          btn.disabled = false;
          toast('مقدرناش نرجّعها. جرّب تاني.');
        }
      }));

      app.querySelectorAll('[data-purge]').forEach(btn => btn.addEventListener('click', async () => {
        const parts = btn.dataset.purge.split(':');
        const kind = parts[0];
        const id = parts.slice(1).join(':');
        if (!confirm('حذف نهائي؟ مش هينفع ترجعها تاني.')) return;
        btn.disabled = true;
        try {
          if (kind === 'payment') await store.purgePayment(id);
          else {
            const gone = expenses.find(x => String(x.id) === id);
            await store.purgeExpense(id);
            if (gone && gone.receiptPath) store.deleteReceipt(gone.receiptPath).catch(() => {});
          }
          toast('اتحذفت نهائيًا');
          render();
        } catch (e) {
          btn.disabled = false;
          toast('مقدرناش نحذفها. جرّب تاني.');
        }
      }));
    }
  );
}

/* ============================================================
   التشغيل
   ============================================================ */

(async function boot() {
  try {
    S.settings = await store.getSettings();
  } catch (e) {
    S.settings = Object.assign({}, DEFAULT_SETTINGS);
    toast('مش قادرين نوصل للبيانات');
  }
  document.addEventListener('click', onDocClick);
  window.addEventListener('hashchange', render);
  if (!location.hash) location.replace('#/welcome');
  render();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
