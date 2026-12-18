-- Run once in Supabase SQL Editor. Contains public market prices only.
begin;
create table if not exists public.tokenpilot_price_snapshots (
  id bigint generated always as identity primary key,
  fetched_at timestamptz not null default now(),
  rates jsonb not null check (jsonb_typeof(rates) = 'object'),
  source text not null default 'https://models.dev/api.json'
);
alter table public.tokenpilot_price_snapshots enable row level security;
revoke all on public.tokenpilot_price_snapshots from public, anon, authenticated;
grant select on public.tokenpilot_price_snapshots to anon, authenticated;
grant select,insert on public.tokenpilot_price_snapshots to service_role;
grant usage on sequence public.tokenpilot_price_snapshots_id_seq to service_role;
drop policy if exists read_prices on public.tokenpilot_price_snapshots;
create policy read_prices on public.tokenpilot_price_snapshots
for select to anon, authenticated using (true);
commit;
