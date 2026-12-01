-- MiniPlay : scores des mini-jeux du menu numérique des restaurants (classement du jour et records).
create table if not exists public.miniplay_scores (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  is_demo boolean not null default false,
  game text not null,
  nickname text not null,
  score int not null check (score >= 0 and score <= 10000000),
  level int not null default 1,
  day date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now()
);
create index if not exists miniplay_scores_board_idx on public.miniplay_scores (project_id, is_demo, game, day, score desc);
create index if not exists miniplay_scores_records_idx on public.miniplay_scores (project_id, is_demo, game, score desc);
alter table public.miniplay_scores enable row level security;
-- Aucune politique : seul le serveur (clé de service) lit et écrit cette table.
