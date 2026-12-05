-- SmartHire AI schema
-- Run this in the Supabase SQL editor (or `supabase db push`).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  target_role text,
  show_on_leaderboard boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Resume + job description analyses
-- ---------------------------------------------------------------
create table if not exists public.resume_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  file_name text,
  resume_text text not null,
  job_title text not null,
  company text,
  job_description text not null,
  match_score int check (match_score between 0 and 100),
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists resume_analyses_user_idx on public.resume_analyses (user_id, created_at desc);

-- ---------------------------------------------------------------
-- Interviews
-- ---------------------------------------------------------------
create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  analysis_id uuid references public.resume_analyses (id) on delete set null,
  role text not null,
  company text,
  job_description text,
  experience_level text not null default 'mid',
  interview_type text not null default 'mixed' check (interview_type in ('technical', 'behavioral', 'mixed')),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  include_coding boolean not null default false,
  plan jsonb not null default '{}'::jsonb,
  status text not null default 'ready' check (status in ('ready', 'in_progress', 'completed')),
  overall_score int,
  skill_scores jsonb,
  summary jsonb,
  integrity_score int,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists interviews_user_idx on public.interviews (user_id, created_at desc);
create index if not exists interviews_analysis_idx on public.interviews (analysis_id);

-- One row per spoken/typed message in the interview
create table if not exists public.interview_turns (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  seq int not null,
  speaker text not null check (speaker in ('interviewer', 'candidate')),
  content text not null,
  question_index int not null default 0,
  is_follow_up boolean not null default false,
  evaluation jsonb,
  created_at timestamptz not null default now()
);
create index if not exists interview_turns_idx on public.interview_turns (interview_id, seq);
create index if not exists interview_turns_user_idx on public.interview_turns (user_id);

create table if not exists public.coding_submissions (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  language text not null,
  code text not null,
  score int,
  review jsonb,
  created_at timestamptz not null default now()
);
create index if not exists coding_submissions_idx on public.coding_submissions (interview_id, created_at desc);
create index if not exists coding_submissions_user_idx on public.coding_submissions (user_id);

create table if not exists public.proctor_events (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('tab_hidden', 'fullscreen_exit', 'no_face', 'multiple_faces', 'paste')),
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists proctor_events_idx on public.proctor_events (interview_id, created_at);
create index if not exists proctor_events_user_idx on public.proctor_events (user_id);

-- ---------------------------------------------------------------
-- Row level security: every user sees only their own rows
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.resume_analyses enable row level security;
alter table public.interviews enable row level security;
alter table public.interview_turns enable row level security;
alter table public.coding_submissions enable row level security;
alter table public.proctor_events enable row level security;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['resume_analyses', 'interviews', 'interview_turns', 'coding_submissions', 'proctor_events'] loop
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Leaderboard: public aggregate, only for users who opted in
-- ---------------------------------------------------------------
create or replace function public.get_leaderboard(limit_count int default 50)
returns table (
  user_id uuid,
  full_name text,
  avatar_url text,
  avg_score numeric,
  best_score int,
  interviews_completed bigint
)
language sql
security definer
set search_path = public
stable
as $$
  select
    p.id,
    coalesce(p.full_name, 'Anonymous'),
    p.avatar_url,
    round(avg(i.overall_score)::numeric, 1),
    max(i.overall_score),
    count(i.id)
  from public.profiles p
  join public.interviews i on i.user_id = p.id
  where p.show_on_leaderboard
    and i.status = 'completed'
    and i.overall_score is not null
  group by p.id
  having count(i.id) >= 1
  order by avg(i.overall_score) desc, count(i.id) desc
  limit least(greatest(limit_count, 1), 100);
$$;

-- Intentionally callable by signed-in users: returns only names and aggregate scores.
revoke all on function public.get_leaderboard(int) from public, anon;
grant execute on function public.get_leaderboard(int) to authenticated;
