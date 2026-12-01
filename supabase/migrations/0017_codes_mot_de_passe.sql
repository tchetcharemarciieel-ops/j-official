-- Mot de passe oublié par code à 6 chiffres envoyé par e-mail.
-- Seule une empreinte du code (HMAC avec un secret du serveur) est conservée, jamais le code lui-même.
create table if not exists public.password_reset_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  verified_at timestamptz,
  token_hash text,
  token_expires_at timestamptz,
  used_at timestamptz,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists password_reset_codes_email_idx on public.password_reset_codes (email, created_at desc);
create index if not exists password_reset_codes_ip_idx on public.password_reset_codes (ip, created_at desc);
alter table public.password_reset_codes enable row level security;
-- Aucune politique : seul le serveur (clé de service) lit et écrit cette table.

-- Retrouve un compte par e-mail (réservé au serveur).
create or replace function public.find_user_id_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = auth, public
as $$
  select id from auth.users where lower(email) = lower(p_email) and deleted_at is null limit 1;
$$;
revoke all on function public.find_user_id_by_email(text) from public, anon, authenticated;
grant execute on function public.find_user_id_by_email(text) to service_role;
