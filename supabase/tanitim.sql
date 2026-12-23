-- =========================================================
-- Kendini tanıtma yazısı (avatar-secimi.sql'den sonra bir kez çalıştırılır)
-- Yalnızca ekleme yapar: mevcut kayıtlar ve eski fonksiyonlar değişmez.
-- =========================================================

-- Yolcunun kendini tanıttığı yazı. Boş olabilir; "Hattın Yolcuları" listesinde herkese görünür.
alter table public.yolcular
  add column if not exists tanitim text check (char_length(tanitim) <= 300);

-- Avatar ve tanıtım yazısıyla kayıt
create or replace function public.yolcu_kayit_profil(p_ad text, p_soyad text, p_cinsiyet text, p_avatar integer, p_tanitim text)
returns public.yolcular
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.yolcular;
begin
  r := public.yolcu_kayit(p_ad, p_soyad, p_cinsiyet);
  update public.yolcular
     set avatar = p_avatar, tanitim = nullif(trim(p_tanitim), '')
   where id = r.id returning * into r;
  return r;
end;
$$;

-- Kayıtlı yolcunun avatarını ve tanıtım yazısını değiştirmesi
create or replace function public.yolcu_profil_guncelle(p_id uuid, p_avatar integer, p_tanitim text)
returns public.yolcular
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.yolcular;
begin
  update public.yolcular
     set avatar = p_avatar, tanitim = nullif(trim(p_tanitim), '')
   where id = p_id returning * into r;
  if r.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  return r;
end;
$$;

revoke all on function public.yolcu_kayit_profil(text, text, text, integer, text) from public;
revoke all on function public.yolcu_profil_guncelle(uuid, integer, text) from public;
grant execute on function public.yolcu_kayit_profil(text, text, text, integer, text) to anon, authenticated;
grant execute on function public.yolcu_profil_guncelle(uuid, integer, text) to anon, authenticated;

-- API'nin yeni sütun ve fonksiyonları hemen görmesi için
notify pgrst, 'reload schema';
