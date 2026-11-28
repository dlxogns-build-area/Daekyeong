-- =====================================================================
-- T & D House · Supabase 스키마
-- Supabase 대시보드 → SQL Editor 에서 이 파일 전체를 붙여 실행하세요.
-- (여러 번 실행해도 안전하도록 작성했습니다.)
-- =====================================================================

create extension if not exists "pgcrypto";

-- 1) 사랑해 핑 ------------------------------------------------
create table if not exists public.love_pings (
  id          uuid primary key default gen_random_uuid(),
  sender      text not null,                 -- '태훈' | '대경'
  receiver    text not null,                 -- '태훈' | '대경'
  message     text default '사랑해 ❤️',
  created_at  timestamptz not null default now()
);
-- 사랑해 / 응원 스탬프 종류 ('love' | 'cheer:endure' | 'cheer:shake' | 'cheer:miss')
alter table public.love_pings add column if not exists kind text not null default 'love';

create index if not exists love_pings_created_idx on public.love_pings (created_at desc);
create index if not exists love_pings_receiver_idx on public.love_pings (receiver, created_at desc);

-- 2) 푸시 구독 ------------------------------------------------
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_name   text not null unique,          -- '태훈' | '대경'
  subscription jsonb not null,               -- PushSubscription.toJSON()
  updated_at  timestamptz not null default now()
);

-- 2-1) 지금 뭐해? 상태 ------------------------------------------
create table if not exists public.couple_status (
  user_name   text primary key,              -- '태훈' | '대경'
  status_key  text not null,                 -- going | work | game | rest | sleep | home
  emoji       text,
  label       text,
  updated_at  timestamptz not null default now()
);

-- 3) 쪽지 ------------------------------------------------------
create table if not exists public.couple_notes (
  id          uuid primary key default gen_random_uuid(),
  sender      text not null,                 -- 쓴 사람
  content     text not null check (char_length(content) between 1 and 300),
  created_at  timestamptz not null default now()
);
create index if not exists couple_notes_created_idx on public.couple_notes (created_at desc);

-- 4) RLS: 둘만 쓰는 앱이라 anon 키로 읽고/쓰되 삭제·수정은 막습니다.
alter table public.love_pings        enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.couple_status    enable row level security;
alter table public.couple_notes      enable row level security;

drop policy if exists "read love_pings"   on public.love_pings;
drop policy if exists "write love_pings"  on public.love_pings;
create policy "read love_pings"  on public.love_pings  for select to anon, authenticated using (true);
create policy "write love_pings" on public.love_pings  for insert to anon, authenticated with check (true);

drop policy if exists "read push_subs"    on public.push_subscriptions;
drop policy if exists "write push_subs"   on public.push_subscriptions;
drop policy if exists "update push_subs"  on public.push_subscriptions;
create policy "read push_subs"   on public.push_subscriptions for select to anon, authenticated using (true);
create policy "write push_subs"  on public.push_subscriptions for insert to anon, authenticated with check (true);
create policy "update push_subs" on public.push_subscriptions for update to anon, authenticated using (true) with check (true);

drop policy if exists "read couple_status"  on public.couple_status;
drop policy if exists "write couple_status" on public.couple_status;
drop policy if exists "update couple_status" on public.couple_status;
create policy "read couple_status"   on public.couple_status for select to anon, authenticated using (true);
create policy "write couple_status"  on public.couple_status for insert to anon, authenticated with check (true);
create policy "update couple_status" on public.couple_status for update to anon, authenticated using (true) with check (true);

drop policy if exists "read couple_notes"  on public.couple_notes;
drop policy if exists "write couple_notes" on public.couple_notes;
create policy "read couple_notes"  on public.couple_notes for select to anon, authenticated using (true);
create policy "write couple_notes" on public.couple_notes for insert to anon, authenticated with check (true);

-- 5) Realtime 활성화 ------------------------------------------
do $$
begin
  begin
    alter publication supabase_realtime add table public.love_pings;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.couple_notes;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.couple_status;
  exception when duplicate_object then null;
  end;
end $$;

-- 6) 확인용 ---------------------------------------------------
-- select count(*) from public.love_pings;
-- select * from public.push_subscriptions;
