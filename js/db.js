/* ============================================================
   طبقة البيانات
   ------------------------------------------------------------
   كل الشاشات بتكلم store واحد بنفس الدوال. النهارده التنفيذ
   محلي (localStorage)، وبكرة Supabase من غير ما نلمس شاشة.
   ============================================================ */
'use strict';

const BWA_KEY = 'bwa.v1';
const SESSION_KEY = 'bwa.session';
const DEFAULT_PIN = '1234';

/* جلسة الإدارة بتتحفظ على الجهاز، فمش بيسأل تاني كل مرة */
function loadSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}
function saveSession(s) {
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
}

const DEFAULT_SETTINGS = {
  buildingName: 'برج رقم ٩',
  monthlyAmount: '',
  instapayLink: '01099997724',     // عنوان إنستاباي أو لينك الدفع الكامل
  instapayName: 'علاء الدين كمال',     // اسم المستلم اللي يظهر جنب العنوان
  vodafoneNumber: '01099997724',   // رقم محفظة فودافون كاش
  pin: DEFAULT_PIN
};

function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function monthOf(iso) {
  if (!iso) return '';
  if (typeof iso === 'string' && /^\d{4}-\d{2}/.test(iso)) return iso.slice(0, 7);
  const d = new Date(iso);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

/* ---------------- صورة الوصل: تصغير قبل الرفع ---------------- */
const RECEIPT_MAX_EDGE = 1600;   // أطول ضلع في الصورة بعد التصغير
const RECEIPT_QUALITY = 0.85;    // جودة JPEG — كفاية لقراءة مبلغ في وصل

function receiptBucketName() {
  const cfg = window.BWA_CONFIG || {};
  return cfg.receiptBucket || 'receipts';
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('الصورة مش مقروءة — جرّب صورة JPG أو PNG')); };
    img.src = url;
  });
}

/* بيرجّع Blob صغير (JPEG) جاهز للرفع، أو بيرمي خطأ واضح */
async function downscaleReceipt(file) {
  if (!file) throw new Error('مفيش صورة مختارة');
  if (!/^image\//.test(String(file.type || ''))) throw new Error('الملف ده مش صورة');
  const img = await loadImageFromFile(file);
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (!w || !h) throw new Error('الصورة مش مقروءة — جرّب صورة JPG أو PNG');
  const scale = Math.min(1, RECEIPT_MAX_EDGE / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('المتصفح مش قادر يجهّز الصورة');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', RECEIPT_QUALITY));
  if (!blob) throw new Error('مقدرناش نجهّز الصورة — جرّب صورة تانية');
  return blob;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ''));
    fr.onerror = () => reject(new Error('مقدرناش نقرا الصورة'));
    fr.readAsDataURL(blob);
  });
}

/* ---------------- تخزين محلي ---------------- */
class LocalStore {
  constructor() {
    this._load();
  }

  _load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(BWA_KEY) || 'null'); } catch (e) { raw = null; }
    const db = raw && typeof raw === 'object' ? raw : {};
    this.db = {
      settings: Object.assign({}, DEFAULT_SETTINGS, db.settings || {}),
      payments: Array.isArray(db.payments) ? db.payments : [],
      expenses: Array.isArray(db.expenses) ? db.expenses : []
    };
  }

  _save() {
    localStorage.setItem(BWA_KEY, JSON.stringify(this.db));
  }

  isAdmin() { return true; }
  adminEmail() { return ''; }
  async signIn() { return { ok: true }; }
  async signOut() { return true; }
  async paymentCount(month) {
    this._load();
    return this.db.payments.filter(p => !p.deletedAt && (p.month || monthOf(p.date)) === month).length;
  }

  async getSettings() {
    this._load();
    return Object.assign({}, this.db.settings);
  }

  async saveSettings(patch) {
    this._load();
    this.db.settings = Object.assign({}, this.db.settings, patch || {});
    this._save();
    return Object.assign({}, this.db.settings);
  }

  async listPayments(includeDeleted) {
    this._load();
    return this.db.payments
      .filter(p => includeDeleted || !p.deletedAt)
      .map(p => Object.assign({}, p))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  async addPayment(p) {
    this._load();
    const row = Object.assign({ id: uid(), date: new Date().toISOString() }, p);
    row.month = row.month || monthOf(row.date);
    this.db.payments.push(row);
    this._save();
    return row;
  }

  async updatePayment(id, patch) {
    this._load();
    const i = this.db.payments.findIndex(p => p.id === id);
    if (i < 0) throw new Error('الدفعة مش موجودة');
    this.db.payments[i] = Object.assign({}, this.db.payments[i], patch);
    this.db.payments[i].month = monthOf(this.db.payments[i].date);
    this._save();
    return Object.assign({}, this.db.payments[i]);
  }

  async deletePayment(id) {
    this._load();
    const i = this.db.payments.findIndex(p => p.id === id);
    if (i < 0) throw new Error('الدفعة مش موجودة');
    this.db.payments[i].deletedAt = new Date().toISOString();
    this._save();
    return Object.assign({}, this.db.payments[i]);
  }

  async restorePayment(id) {
    this._load();
    const i = this.db.payments.findIndex(p => p.id === id);
    if (i < 0) throw new Error('الدفعة مش موجودة');
    this.db.payments[i].deletedAt = null;
    this._save();
    return Object.assign({}, this.db.payments[i]);
  }

  async purgePayment(id) {
    this._load();
    this.db.payments = this.db.payments.filter(p => p.id !== id);
    this._save();
    return true;
  }

  async hasTrash() { return true; }

  async listExpenses(includeDeleted) {
    this._load();
    return this.db.expenses
      .filter(e => includeDeleted || !e.deletedAt)
      .map(e => Object.assign({}, e))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  async addExpense(e) {
    this._load();
    const row = Object.assign({ id: uid(), date: new Date().toISOString() }, e);
    row.month = row.month || monthOf(row.date);
    this.db.expenses.push(row);
    this._save();
    return row;
  }

  async updateExpense(id, patch) {
    this._load();
    const i = this.db.expenses.findIndex(e => e.id === id);
    if (i < 0) throw new Error('المصروف مش موجود');
    this.db.expenses[i] = Object.assign({}, this.db.expenses[i], patch);
    this.db.expenses[i].month = monthOf(this.db.expenses[i].date);
    this._save();
    return Object.assign({}, this.db.expenses[i]);
  }

  async deleteExpense(id) {
    this._load();
    const i = this.db.expenses.findIndex(e => e.id === id);
    if (i < 0) throw new Error('المصروف مش موجود');
    this.db.expenses[i].deletedAt = new Date().toISOString();
    this._save();
    return Object.assign({}, this.db.expenses[i]);
  }

  async restoreExpense(id) {
    this._load();
    const i = this.db.expenses.findIndex(e => e.id === id);
    if (i < 0) throw new Error('المصروف مش موجود');
    this.db.expenses[i].deletedAt = null;
    this._save();
    return Object.assign({}, this.db.expenses[i]);
  }

  async purgeExpense(id) {
    this._load();
    this.db.expenses = this.db.expenses.filter(e => e.id !== id);
    this._save();
    return true;
  }

  /* ---------- صور الوصولات (الوضع المحلي: الصورة بتتحفظ مع المصروف) ---------- */
  receiptUrl(path) { return path || ''; }
  async uploadReceipt(blob) { return await blobToDataUrl(blob); }
  async deleteReceipt() { return true; }

  async exportAll() {
    this._load();
    return {
      exportedAt: new Date().toISOString(),
      mode: 'local',
      settings: this.db.settings,
      payments: this.db.payments.map(p => Object.assign({}, p)),
      expenses: this.db.expenses.map(e => Object.assign({}, e))
    };
  }
}

/* ---------------- Supabase (REST مباشر، من غير أي مكتبات) ---------------- */
class SupabaseStore {
  constructor(cfg) {
    this.url = String(cfg.supabaseUrl || '').replace(/\/+$/, '');
    this.key = cfg.supabaseAnonKey;
    const t = cfg.tables || {};
    this.tables = {
      payments: t.payments || 'payments',
      expenses: t.expenses || 'expenses',
      settings: t.settings || 'settings',
      counts: t.counts || 'payment_counts'
    };
    this.session = loadSession();
  }

  /* ---------- جلسة الإدارة ---------- */
  isAdmin() { return !!(this.session && this.session.access_token); }
  adminEmail() { return (this.session && this.session.email) || ''; }

  _setSession(j, email) {
    this.session = {
      access_token: j.access_token,
      refresh_token: j.refresh_token || (this.session && this.session.refresh_token) || '',
      expires_at: Date.now() + Number(j.expires_in || 3600) * 1000,
      email: email || (j.user && j.user.email) || (this.session && this.session.email) || ''
    };
    saveSession(this.session);
    return this.session;
  }

  signOut() {
    this.session = null;
    saveSession(null);
    return true;
  }

  async signIn(email, password) {
    const r = await fetch(this.url + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: this.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
    });
    const text = await r.text();
    let j = null;
    try { j = text ? JSON.parse(text) : null; } catch (e) { j = null; }
    if (!r.ok || !j || !j.access_token) {
      const msg = (j && (j.error_description || j.msg || j.error)) || ('خطأ ' + r.status);
      const err = new Error(msg);
      err.status = r.status;
      err.code = 'E_LOGIN';
      throw err;
    }
    return this._setSession(j, String(email || '').trim());
  }

  async _refresh() {
    if (!this.session || !this.session.refresh_token) { this.signOut(); return; }
    try {
      const r = await fetch(this.url + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: this.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: this.session.refresh_token })
      });
      if (!r.ok) { this.signOut(); return; }
      const j = await r.json();
      if (!j || !j.access_token) { this.signOut(); return; }
      this._setSession(j);
    } catch (e) { /* الشبكة وقعت: نسيب الجلسة زي ما هي */ }
  }

  async _ensureFresh() {
    if (!this.session) return;
    const exp = Number(this.session.expires_at || 0);
    if (!exp || exp - Date.now() > 60000) return;
    await this._refresh();
  }

  async _req(path, opts) {
    opts = opts || {};
    const asAdmin = !opts.anon;
    if (asAdmin) {
      if (!this.isAdmin()) {
        const e = new Error('محتاج تسجيل دخول الإدارة');
        e.code = 'E_AUTH';
        throw e;
      }
      await this._ensureFresh();
      if (!this.isAdmin()) {
        const e = new Error('محتاج تسجيل دخول الإدارة');
        e.code = 'E_AUTH';
        throw e;
      }
    }
    const token = asAdmin ? this.session.access_token : this.key;
    const headers = {
      apikey: this.key,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      Prefer: opts.prefer || 'return=representation'
    };
    const res = await fetch(this.url + '/rest/v1/' + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
    });
    const text = await res.text();
    if (!res.ok) {
      const err = new Error('قاعدة البيانات رجّعت خطأ ' + res.status + ': ' + text.slice(0, 160));
      err.status = res.status;
      try { const j = JSON.parse(text); err.pg = j && j.code; } catch (e) {}
      if (asAdmin && (res.status === 401 || res.status === 403)) err.code = 'E_AUTH';
      throw err;
    }
    if (res.status === 204 || !text) return null;
    try { return JSON.parse(text); } catch (e) { return null; }
  }

  /* نقل بيانات الموبايل للسحابة مرة واحدة بس، عشان محدش يفقد دفعاته */
  async migrateLocal() {
    try {
      if (!this.isAdmin()) return false;
      if (localStorage.getItem('bwa.migrated') === '1') return false;
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(BWA_KEY) || 'null'); } catch (e) { raw = null; }
      const lp = raw && Array.isArray(raw.payments) ? raw.payments : [];
      const le = raw && Array.isArray(raw.expenses) ? raw.expenses : [];
      const ls = raw && raw.settings ? raw.settings : null;
      if (!lp.length && !le.length && !ls) { localStorage.setItem('bwa.migrated', '1'); return false; }
      const [cp, ce] = await Promise.all([this.listPayments(true), this.listExpenses(true)]);
      if ((cp && cp.length) || (ce && ce.length)) { localStorage.setItem('bwa.migrated', '1'); return false; }
      const trash = await this.hasTrash();
      if (ls) {
        const patch = {};
        ['buildingName', 'monthlyAmount', 'instapayLink', 'instapayName', 'vodafoneNumber', 'pin'].forEach(k => {
          if (ls[k] !== undefined && ls[k] !== null && ls[k] !== '') patch[k] = ls[k];
        });
        if (Object.keys(patch).length) await this.saveSettings(patch);
      }
      const pay = lp.filter(x => trash || !x.deletedAt).map(x => {
        const r = {
          id: x.id || uid(),
          name: String(x.name || ''),
          floor: (x.floor === '' || x.floor === undefined || x.floor === null) ? null : Number(x.floor),
          amount: Number(x.amount) || 0,
          method: x.method || 'cash',
          date: x.date || new Date().toISOString(),
          month: x.month || monthOf(x.date)
        };
        if (trash) r.deletedAt = x.deletedAt || null;
        return r;
      }).filter(x => x.name && x.amount > 0);
      const exp = le.filter(x => trash || !x.deletedAt).map(x => {
        const r = {
          id: x.id || uid(),
          title: String(x.title || ''),
          amount: Number(x.amount) || 0,
          date: x.date || new Date().toISOString(),
          month: x.month || monthOf(x.date)
        };
        if (trash) r.deletedAt = x.deletedAt || null;
        return r;
      }).filter(x => x.title && x.amount > 0);
      if (pay.length) await this._req(this.tables.payments, { method: 'POST', body: pay, prefer: 'resolution=merge-duplicates,return=minimal' });
      if (exp.length) await this._req(this.tables.expenses, { method: 'POST', body: exp, prefer: 'resolution=merge-duplicates,return=minimal' });
      localStorage.setItem('bwa.migrated', '1');
      return true;
    } catch (e) {
      return false;
    }
  }

  async getSettings() {
    const admin = this.isAdmin();
    const PUBLIC_COLS = 'id,buildingName,monthlyAmount,instapayLink,instapayName,vodafoneNumber';
    const rows = await this._req(
      this.tables.settings + '?id=eq.1&select=' + (admin ? '*' : PUBLIC_COLS),
      { anon: !admin }
    );
    const row = rows && rows[0];
    if (!row) {
      if (!admin) return Object.assign({}, DEFAULT_SETTINGS);
      const fresh = Object.assign({}, DEFAULT_SETTINGS);
      await this._req(this.tables.settings, {
        method: 'POST',
        body: Object.assign({ id: 1 }, fresh),
        prefer: 'resolution=merge-duplicates,return=representation'
      });
      return fresh;
    }
    const clean = Object.assign({}, row);
    delete clean.id;
    const out = Object.assign({}, DEFAULT_SETTINGS, clean);
    if (!admin) delete out.pin;
    return out;
  }

  async saveSettings(patch) {
    const current = await this.getSettings();
    const next = Object.assign({}, current, patch || {});
    await this._req(this.tables.settings, {
      method: 'POST',
      body: Object.assign({ id: 1 }, next),
      prefer: 'resolution=merge-duplicates,return=representation'
    });
    return next;
  }

  /* هل عمود السلة (deletedAt) موجود في القاعدة؟ بيتسأل مرة واحدة وبيتكاش */
  async hasTrash() {
    if (!this.isAdmin()) return false;
    if (this._trashOk !== undefined) return this._trashOk;
    try {
      await this._req(this.tables.payments + '?select=id&deletedAt=not.is.null&limit=1');
      this._trashOk = true;
    } catch (e) {
      this._trashOk = e.status !== 400;
    }
    return this._trashOk;
  }

  async listPayments(includeDeleted) {
    const base = this.tables.payments + '?select=*&order=date.desc';
    const trash = await this.hasTrash();
    const rows = await this._req(includeDeleted || !trash ? base : base + '&deletedAt=is.null');
    return (rows || []).map(r => Object.assign({}, r, { month: r.month || monthOf(r.date), deletedAt: r.deletedAt || null }));
  }

  async addPayment(p) {
    const date = p.date || new Date().toISOString();
    const base = {
      name: p.name,
      floor: (p.floor === '' || p.floor === undefined || p.floor === null) ? null : Number(p.floor),
      amount: Number(p.amount),
      method: p.method || 'cash',
      date: date,
      month: p.month || monthOf(date)
    };
    if (this.isAdmin()) {
      const row = Object.assign({ id: uid() }, base);
      const out = await this._req(this.tables.payments, { method: 'POST', body: row });
      return (out && out[0]) || row;
    }
    /* الزائر: إدخال بس — من غير id ومن غير قراءة. القاعدة بتولّد المفتاح. */
    try {
      await this._req(this.tables.payments, { method: 'POST', body: base, anon: true, prefer: 'return=minimal' });
      return Object.assign({ id: 'new-' + uid() }, base);
    } catch (e) {
      /* قاعدة قديمة لسه مفيهاش default للمفتاح: نولّده هنا */
      if (e.pg === '23502' || e.pg === '23514' || e.status === 400) {
        const row = Object.assign({ id: uid() }, base);
        await this._req(this.tables.payments, { method: 'POST', body: row, anon: true, prefer: 'return=minimal' });
        return row;
      }
      throw e;
    }
  }

  async updatePayment(id, patch) {
    const body = Object.assign({}, patch);
    if (body.date) body.month = monthOf(body.date);
    const out = await this._req(this.tables.payments + '?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body });
    return (out && out[0]) || null;
  }

  async deletePayment(id) {
    if (!(await this.hasTrash())) {
      await this._req(this.tables.payments + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
      return { hardDeleted: true };
    }
    const out = await this._req(this.tables.payments + '?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      body: { deletedAt: new Date().toISOString() }
    });
    return (out && out[0]) || { hardDeleted: false };
  }

  async restorePayment(id) {
    const out = await this._req(this.tables.payments + '?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      body: { deletedAt: null }
    });
    return (out && out[0]) || null;
  }

  async purgePayment(id) {
    await this._req(this.tables.payments + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
    return true;
  }

  async listExpenses(includeDeleted) {
    const admin = this.isAdmin();
    const base = this.tables.expenses + '?select=*&order=date.desc';
    const trash = admin ? await this.hasTrash() : false;
    const wantAll = (includeDeleted && admin) || !trash;
    const rows = await this._req(wantAll ? base : base + '&deletedAt=is.null', { anon: !admin });
    return (rows || []).map(r => Object.assign({}, r, { month: r.month || monthOf(r.date), deletedAt: r.deletedAt || null }));
  }

  async addExpense(e) {
    const row = Object.assign({ id: uid(), date: new Date().toISOString() }, e);
    row.month = row.month || monthOf(row.date);
    const out = await this._req(this.tables.expenses, { method: 'POST', body: row });
    return (out && out[0]) || row;
  }

  async updateExpense(id, patch) {
    const body = Object.assign({}, patch);
    if (body.date) body.month = monthOf(body.date);
    const out = await this._req(this.tables.expenses + '?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body });
    return (out && out[0]) || null;
  }

  async deleteExpense(id) {
    if (!(await this.hasTrash())) {
      await this._req(this.tables.expenses + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
      return { hardDeleted: true };
    }
    const out = await this._req(this.tables.expenses + '?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      body: { deletedAt: new Date().toISOString() }
    });
    return (out && out[0]) || { hardDeleted: false };
  }

  async restoreExpense(id) {
    const out = await this._req(this.tables.expenses + '?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      body: { deletedAt: null }
    });
    return (out && out[0]) || null;
  }

  async purgeExpense(id) {
    await this._req(this.tables.expenses + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
    return true;
  }

  /* ---------- صور الوصولات (Supabase Storage) ---------- */
  receiptUrl(path) {
    if (!path) return '';
    if (/^data:/.test(path)) return path;
    return this.url + '/storage/v1/object/public/' + encodeURIComponent(receiptBucketName()) + '/' +
      String(path).split('/').map(encodeURIComponent).join('/');
  }

  async uploadReceipt(blob) {
    if (!this.isAdmin()) {
      const e = new Error('محتاج تسجيل دخول الإدارة');
      e.code = 'E_AUTH';
      throw e;
    }
    await this._ensureFresh();
    if (!this.isAdmin()) {
      const e = new Error('محتاج تسجيل دخول الإدارة');
      e.code = 'E_AUTH';
      throw e;
    }
    const ext = /png/.test(String(blob.type || '')) ? 'png' : 'jpg';
    const path = uid() + '.' + ext;
    const res = await fetch(
      this.url + '/storage/v1/object/' + encodeURIComponent(receiptBucketName()) + '/' + encodeURIComponent(path),
      {
        method: 'POST',
        headers: {
          apikey: this.key,
          Authorization: 'Bearer ' + this.session.access_token,
          'Content-Type': blob.type || 'image/jpeg',
          'cache-control': '3600',
          'x-upsert': 'true'
        },
        body: blob
      }
    );
    const text = await res.text();
    if (!res.ok) {
      const err = new Error('رفع الصورة فشل (' + res.status + '): ' + String(text).slice(0, 160));
      err.status = res.status;
      err.code = 'E_UPLOAD';
      throw err;
    }
    return path;
  }

  async deleteReceipt(path) {
    if (!path || /^data:/.test(path)) return true;
    if (!this.isAdmin()) return false;
    try {
      const res = await fetch(
        this.url + '/storage/v1/object/' + encodeURIComponent(receiptBucketName()) + '/' + encodeURIComponent(path),
        { method: 'DELETE', headers: { apikey: this.key, Authorization: 'Bearer ' + this.session.access_token } }
      );
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  /* عدد الدفعات الشهري للزوار: رقم بس، من غير أسماء ولا مبالغ */
  async paymentCount(month) {
    try {
      const rows = await this._req(
        this.tables.counts + '?select=count&month=eq.' + encodeURIComponent(month),
        { anon: !this.isAdmin() }
      );
      if (Array.isArray(rows)) return rows.length ? (Number(rows[0].count) || 0) : 0;
    } catch (e) { /* العرض لسه مش موجود على القاعدة */ }
    try {
      const pays = await this.listPayments();
      return pays.filter(p => (p.month || monthOf(p.date)) === month).length;
    } catch (e) { return 0; }
  }

  async exportAll() {
    const [settings, payments, expenses] = await Promise.all([this.getSettings(), this.listPayments(true), this.listExpenses(true)]);
    return { exportedAt: new Date().toISOString(), mode: 'supabase', settings, payments, expenses };
  }
}

/* ---------------- الاختيار ---------------- */
function createStore() {
  const cfg = window.BWA_CONFIG || {};
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
    return new SupabaseStore(cfg);
  }
  return new LocalStore();
}

window.BWA = { createStore, DEFAULT_SETTINGS, DEFAULT_PIN, monthOf, downscaleReceipt, receiptBucketName };
