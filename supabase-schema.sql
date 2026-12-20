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
  month text,
  "deletedAt" timestamptz
);

-- المصروفات
create table if not exists expenses (
  id text primary key,
  title text not null,
  amount numeric not null,
  date timestamptz not null,
  month text,
  "deletedAt" timestamptz
);

create index if not exists payments_month_idx on payments (month);
create index if not exists expenses_month_idx on expenses (month);

-- ------------------------------------------------------------
-- السلة: الحذف بيبقى مش نهائي (العمود ده هو اللي بيخلي السلة تشتغل)
-- لو الجداول موجودة عندك من قبل، الأربع سطور دول هما اللي ناقصين.
-- ------------------------------------------------------------
alter table payments add column if not exists "deletedAt" timestamptz;
alter table expenses add column if not exists "deletedAt" timestamptz;
create index if not exists payments_deleted_idx on payments ("deletedAt");
create index if not exists expenses_deleted_idx on expenses ("deletedAt");

-- ------------------------------------------------------------
-- الصلاحيات (مقفولة افتراضيًا)
-- الجداول بتتقفل على الزوار، وكل وصول بيتحكم فيه من ملف
-- supabase-security.sql — شغّله بعد ما تعمل حساب الإدارة.
-- ------------------------------------------------------------
alter table settings enable row level security;
alter table payments enable row level security;
alter table expenses enable row level security;

drop policy if exists "anon all settings" on settings;
drop policy if exists "anon all payments" on payments;
drop policy if exists "anon all expenses" on expenses;

-- مفيش أي سياسة مفتوحة هنا. شغّل supabase-security.sql بعد كده.
