-- =========================================================
-- Algoritma Ekspresi · Supabase kurulumu
-- Supabase panelinde: SQL Editor → New query → bu dosyayı yapıştır → Run
-- =========================================================

-- 1) Yolcular (kayıt olan kullanıcılar)
create table if not exists public.yolcular (
  id             uuid primary key default gen_random_uuid(),
  ad             text not null check (char_length(ad) between 1 and 30),
  soyad          text not null check (char_length(soyad) between 1 and 30),
  cinsiyet       text not null check (cinsiyet in ('erkek', 'kadin')),
  bilet_no       serial,
  kayit_tarihi   timestamptz not null default now(),
  son_giris      timestamptz not null default now(),
  giris_sayisi   integer not null default 1
);

create unique index if not exists yolcular_ad_soyad_uniq
  on public.yolcular (lower(ad), lower(soyad));

-- 2) Giriş kayıtları (her kayıt ve giriş bir satır)
create table if not exists public.girisler (
  id        bigint generated always as identity primary key,
  yolcu_id  uuid not null references public.yolcular(id) on delete cascade,
  tur       text not null check (tur in ('kayit', 'giris')),
  tarih     timestamptz not null default now()
);

-- 3) Güvenlik: tablolar yalnızca aşağıdaki fonksiyonlarla değiştirilebilir
alter table public.yolcular enable row level security;
alter table public.girisler enable row level security;

-- Sitedeki "Hattın Yolcuları" listesi için isimler okunabilir
drop policy if exists "yolcular herkese okunur" on public.yolcular;
create policy "yolcular herkese okunur"
  on public.yolcular for select
  to anon, authenticated
  using (true);
-- girisler tablosuna site üzerinden erişim yok; yalnızca Supabase panelinden görülür.

-- 4) Kayıt fonksiyonu
create or replace function public.yolcu_kayit(p_ad text, p_soyad text, p_cinsiyet text)
returns public.yolcular
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.yolcular;
begin
  if exists (
    select 1 from public.yolcular
    where lower(ad) = lower(trim(p_ad)) and lower(soyad) = lower(trim(p_soyad))
  ) then
    raise exception 'EXISTS' using errcode = 'P0001';
  end if;

  insert into public.yolcular (ad, soyad, cinsiyet)
  values (trim(p_ad), trim(p_soyad), p_cinsiyet)
  returning * into r;

  insert into public.girisler (yolcu_id, tur) values (r.id, 'kayit');
  return r;
end;
$$;

-- 5) Giriş fonksiyonu
create or replace function public.yolcu_giris(p_ad text, p_soyad text)
returns public.yolcular
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.yolcular;
begin
  update public.yolcular
     set son_giris = now(), giris_sayisi = giris_sayisi + 1
   where lower(ad) = lower(trim(p_ad)) and lower(soyad) = lower(trim(p_soyad))
  returning * into r;

  if r.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;

  insert into public.girisler (yolcu_id, tur) values (r.id, 'giris');
  return r;
end;
$$;

revoke all on function public.yolcu_kayit(text, text, text) from public;
revoke all on function public.yolcu_giris(text, text) from public;
grant execute on function public.yolcu_kayit(text, text, text) to anon, authenticated;
grant execute on function public.yolcu_giris(text, text) to anon, authenticated;

-- 6) Panelde kolay okumak için: kim, ne zaman girdi?
create or replace view public.giris_raporu
with (security_invoker = true) as
select g.tarih, g.tur, y.ad, y.soyad, y.cinsiyet, y.bilet_no, y.giris_sayisi
from public.girisler g
join public.yolcular y on y.id = g.yolcu_id
order by g.tarih desc;

revoke all on public.giris_raporu from anon, authenticated;
