-- Prestataires de paiement : activation et mode (test / production) réglés par l'administrateur.
-- Lecture et écriture uniquement par le serveur (clé de service) : aucune politique RLS.
create table if not exists public.payment_provider_settings (
  provider text primary key check (provider in ('saspay', 'feexpay', 'zingopay')),
  enabled boolean not null default false,
  mode text not null default 'test' check (mode in ('test', 'live')),
  updated_at timestamptz not null default now()
);
alter table public.payment_provider_settings enable row level security;

-- SasPay est déjà en service : il reste actif. FeexPay et Zingo Pay démarrent désactivés.
insert into public.payment_provider_settings (provider, enabled, mode) values
  ('saspay', true, 'live'),
  ('feexpay', false, 'test'),
  ('zingopay', false, 'test')
on conflict (provider) do nothing;
