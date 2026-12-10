-- تغيير صورة الطالب بعد التسجيل (صفحة الطالب + لوحة المعلم + لوحة الأدمن)
-- يتشغّل مرة واحدة: Supabase -> SQL Editor -> الصق الكود ده -> Run
-- بعد ما يتشغّل، زرار «غيّر الصورة» بيظهر لوحده في الصفحات التلاتة.
create or replace function public.student_set_photo(p_code text, p_photo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c  text := upper(btrim(coalesce(p_code, '')));
  ph text := coalesce(p_photo, '');
begin
  if length(c) <> 6 then
    return jsonb_build_object('ok', false, 'error', 'الكود غلط');
  end if;
  if ph <> '' and ph !~ '^data:image/(jpeg|png|webp);base64,' then
    return jsonb_build_object('ok', false, 'error', 'صيغة الصورة مش مدعومة');
  end if;
  if length(ph) > 300000 then
    return jsonb_build_object('ok', false, 'error', 'الصورة كبيرة');
  end if;
  update public.students set photo = ph where code = c;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'مفيش طالب بالكود ده');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.student_set_photo(text, text) to anon;
