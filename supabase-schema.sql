-- ============================================================
-- اتحاد الملاك — جداول قاعدة البيانات (Supabase)
-- شغّل الملف ده مرة واحدة من SQL Editor في مشروعك على supabase.com
-- وبعدها حط رابط المشروع والمفتاح العام في js/config.js
-- ============================================================

-- إعدادات العمارة: صف واحد بس رقمه 1
create table if not exists settings (
  id integer primary key,
  "buildingName" text,
  "monthlyAmount" numeric,
  "instapayLink" text,
  "instapayName" text,
  "vodafoneNumber" text,
  pin text
);

-- الدفعات
create table if not exists payments (
  id text primary key,
  name text not null,
  floor integer,
  amount numeric not null,
  method text not null check (method in ('instapay','vodafone','cash')),
  date timestamptz not null,
  month text
);

-- المصروفات
create table if not exists expenses (
  id text primary key,
  title text not null,
  amount numeric not null,
  date timestamptz not null,
  month text
);

create index if not exists payments_month_idx on payments (month);
create index if not exists expenses_month_idx on expenses (month);

-- ------------------------------------------------------------
-- الصلاحيات
-- التطبيق بيكلم القاعدة بالمفتاح العام (anon) من غير تسجيل دخول،
-- فالجداول لازم تكون مفتوحة للمفتاح ده. ده معناه إن أي حد يعرف
-- الرابط والمفتاح يقدر يقرا ويكتب. لو عايز تحكم أقوى، استخدم
-- Supabase Auth بعدين واقفل السياسات على المستخدمين المسجلين.
-- ------------------------------------------------------------
alter table settings enable row level security;
alter table payments enable row level security;
alter table expenses enable row level security;

drop policy if exists "anon all settings" on settings;
create policy "anon all settings" on settings for all to anon using (true) with check (true);

drop policy if exists "anon all payments" on payments;
create policy "anon all payments" on payments for all to anon using (true) with check (true);

drop policy if exists "anon all expenses" on expenses;
create policy "anon all expenses" on expenses for all to anon using (true) with check (true);
