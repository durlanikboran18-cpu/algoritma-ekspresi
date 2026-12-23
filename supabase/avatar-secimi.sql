-- =========================================================
-- Avatar seçimi (kurulum.sql'den sonra bir kez çalıştırılır)
-- Yalnızca ekleme yapar: mevcut kayıtlar ve eski fonksiyonlar değişmez.
-- =========================================================

-- Seçilen avatarın numarası (0-11). Boşsa site isme göre bir avatar gösterir.
alter table public.yolcular
  add column if not exists avatar smallint check (avatar between 0 and 11);

-- Avatar seçerek kayıt
create or replace function public.yolcu_kayit_avatar(p_ad text, p_soyad text, p_cinsiyet text, p_avatar integer)
returns public.yolcular
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.yolcular;
begin
  r := public.yolcu_kayit(p_ad, p_soyad, p_cinsiyet);
  update public.yolcular set avatar = p_avatar where id = r.id returning * into r;
  return r;
end;
$$;

-- Kayıtlı yolcunun avatarını değiştirmesi
create or replace function public.yolcu_avatar_sec(p_id uuid, p_avatar integer)
returns public.yolcular
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.yolcular;
begin
  update public.yolcular set avatar = p_avatar where id = p_id returning * into r;
  if r.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  return r;
end;
$$;

revoke all on function public.yolcu_kayit_avatar(text, text, text, integer) from public;
revoke all on function public.yolcu_avatar_sec(uuid, integer) from public;
grant execute on function public.yolcu_kayit_avatar(text, text, text, integer) to anon, authenticated;
grant execute on function public.yolcu_avatar_sec(uuid, integer) to anon, authenticated;

-- API'nin yeni sütun ve fonksiyonları hemen görmesi için
notify pgrst, 'reload schema';
