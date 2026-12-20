-- ============================================================
-- اتحاد الملاك — تأمين قاعدة البيانات
-- شغّل الكتلة دي مرة واحدة من SQL Editor في Supabase،
-- وبعد ما تكون عملت حساب الإدارة (Authentication → Users → Add user).
--
-- ✏️ قبل ما تشغّلها: غيّر الإيميل اللي تحت (سطر ADMIN@EXAMPLE.COM)
--     لإيميل حساب الإدارة بتاعك، بنفس الحروف.
-- ============================================================

-- 1) جدول الإداريين: مين بس يقدر يقرا ويكتب كل حاجة
create table if not exists public.admins (
  uid uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;   -- مفيش أي سياسة = محدش يوصلها من التطبيق

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.uid = auth.uid());
$$;

-- 2) سجّل حساب الإدارة كإداري (غيّر الإيميل هنا)
insert into public.admins (uid)
select id from auth.users where lower(email) = lower('ADMIN@EXAMPLE.COM')
on conflict do nothing;

-- 3) مفتاح الدفعة يتولّد في القاعدة، مش في التطبيق
alter table public.payments alter column id set default gen_random_uuid()::text;

-- حد أقصى معقول للقيم اللي جاية من غير حساب (بيمنع صفوف عبثية)
alter table public.payments drop constraint if exists payments_sane;
alter table public.payments add constraint payments_sane
  check (amount > 0 and amount < 1000000 and char_length(name) between 2 and 80) not valid;

-- 4) اقفل الجداول التلاتة
alter table public.settings enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "anon all settings" on public.settings;
drop policy if exists "anon all payments" on public.payments;
drop policy if exists "anon all expenses" on public.expenses;
drop policy if exists "admin all settings" on public.settings;
drop policy if exists "admin all payments" on public.payments;
drop policy if exists "admin all expenses" on public.expenses;
drop policy if exists "anon read expenses" on public.expenses;
drop policy if exists "anon insert payments" on public.payments;
drop policy if exists "anon read public settings" on public.settings;

-- 5) الإدارة (حساب مسجل في admins): كل حاجة
create policy "admin all settings" on public.settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin all payments" on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admin all expenses" on public.expenses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- 6) الزوار (من غير حساب): يقراوا المصروفات، ويضيفوا دفعة، وبس
create policy "anon read expenses" on public.expenses for select to anon
  using ("deletedAt" is null);
create policy "anon insert payments" on public.payments for insert to anon
  with check (true);
create policy "anon read public settings" on public.settings for select to anon
  using (id = 1);

-- 7) صلاحيات الأعمدة: الزائر مش شايف الـPIN، ومش بيحدد مفتاح الدفعة
revoke all on public.settings from anon;
grant select (id, "buildingName", "monthlyAmount", "instapayLink", "instapayName", "vodafoneNumber")
  on public.settings to anon;

revoke all on public.payments from anon;
grant insert (name, floor, amount, method, date, month) on public.payments to anon;

revoke all on public.expenses from anon;
grant select (id, title, amount, date, month, "deletedAt") on public.expenses to anon;

grant all on public.settings to authenticated;
grant all on public.payments to authenticated;
grant all on public.expenses to authenticated;

-- 8) عدد الدفعات الشهري للزوار: رقم بس، من غير أسماء ولا مبالغ
create or replace view public.payment_counts as
  select month, count(*)::int as count
  from public.payments
  where "deletedAt" is null
  group by month;
grant select on public.payment_counts to anon, authenticated;
