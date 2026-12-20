/* ============================================================
   طبقة البيانات
   ------------------------------------------------------------
   كل الشاشات بتكلم store واحد بنفس الدوال. النهارده التنفيذ
   محلي (localStorage)، وبكرة Supabase من غير ما نلمس شاشة.
   ============================================================ */
'use strict';

const BWA_KEY = 'bwa.v1';
const DEFAULT_PIN = '1234';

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
      settings: t.settings || 'settings'
    };
  }

  async _req(path, opts) {
    opts = opts || {};
    const headers = {
      apikey: this.key,
      Authorization: 'Bearer ' + this.key,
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
      throw err;
    }
    if (res.status === 204 || !text) return null;
    try { return JSON.parse(text); } catch (e) { return null; }
  }

  /* نقل بيانات الموبايل للسحابة مرة واحدة بس، عشان محدش يفقد دفعاته */
  async migrateLocal() {
    try {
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
        /* الإعدادات اللي على السحابة هي الأصل: بنكمّلها بس لو فاضية،
           وعمرنا ما بنستبدل PIN متسجل على السحابة بـ PIN قديم من الموبايل. */
        const cloud = await this.getSettings();
        const patch = {};
        ['buildingName', 'instapayLink', 'instapayName', 'vodafoneNumber'].forEach(k => {
          const cv = cloud[k];
          const empty = cv === undefined || cv === null || String(cv).trim() === '';
          if (empty && ls[k] !== undefined && ls[k] !== null && ls[k] !== '') patch[k] = ls[k];
        });
        const cloudAmount = cloud.monthlyAmount;
        const amountEmpty = cloudAmount === undefined || cloudAmount === null || cloudAmount === '' || Number(cloudAmount) === 0;
        if (amountEmpty && ls.monthlyAmount !== undefined && ls.monthlyAmount !== null && ls.monthlyAmount !== '' && Number(ls.monthlyAmount) > 0) {
          patch.monthlyAmount = ls.monthlyAmount;
        }
        const cloudPin = String(cloud.pin || '');
        const localPin = String(ls.pin || '');
        if ((cloudPin === '' || cloudPin === DEFAULT_PIN) && /^\d{4,6}$/.test(localPin)) patch.pin = localPin;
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
    const rows = await this._req(this.tables.settings + '?id=eq.1&select=*');
    const row = rows && rows[0];
    if (!row) {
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
    return Object.assign({}, DEFAULT_SETTINGS, clean);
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
    const row = Object.assign({ id: uid(), date: new Date().toISOString() }, p);
    row.month = row.month || monthOf(row.date);
    const out = await this._req(this.tables.payments, { method: 'POST', body: row });
    return (out && out[0]) || row;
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
    const base = this.tables.expenses + '?select=*&order=date.desc';
    const trash = await this.hasTrash();
    const rows = await this._req(includeDeleted || !trash ? base : base + '&deletedAt=is.null');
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

window.BWA = { createStore, DEFAULT_SETTINGS, DEFAULT_PIN, monthOf };
