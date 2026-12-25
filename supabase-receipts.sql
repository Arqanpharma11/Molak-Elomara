-- ============================================================
-- اتحاد الملاك — صور الوصولات (Supabase Storage)
-- شغّل الملف ده مرة واحدة من SQL Editor، بعد supabase-security.sql
-- (محتاج تكون عامل حساب الإدارة ومسجّله في جدول admins).
-- ============================================================

-- 1) كل مصروف بيقدر يشيل مسار صورة الوصل بتاعته
alter table public.expenses add column if not exists "receiptPath" text;

-- 2) الزوار (الجيران) يشوفوا مسار الصورة جنب باقي بيانات المصروف.
--    لستة الأعمدة دي هي نفسها اللي كانت مسموحة، وزيادة عليها "receiptPath" بس.
grant select (id, title, amount, date, month, "deletedAt", "receiptPath") on public.expenses to anon;

-- 3) باكت الصور: القراءة باللينك المباشر (الجيران من غير حساب)، والرفع للإدارة بس.
--    الحد الأقصى 5 ميجا، وأنواع الصور المعروفة بس.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- 4) سياسات الرفع والتعديل والمسح: حساب الإدارة بس
drop policy if exists "receipts admin insert" on storage.objects;
drop policy if exists "receipts admin update" on storage.objects;
drop policy if exists "receipts admin delete" on storage.objects;

create policy "receipts admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_admin());

create policy "receipts admin update" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and public.is_admin())
  with check (bucket_id = 'receipts' and public.is_admin());

create policy "receipts admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and public.is_admin());

-- ملحوظة مقصودة: مفيش أي سياسة قراءة على الباكت.
-- الباكت «عام» يعني الصورة بتتفتح باللينك المباشر بتاعها بس (اللينك فيه اسم عشوائي
-- مش سهل يتخمّن)، ومحدش يقدر يعمل قايمة بكل الصور أو يشوف صور مصروفات مش منشورة.
