-- New tables only. Existing pricing snapshots and AI reservations are untouched.
begin;
create table if not exists public.tokenpilot_public_reports (
  id uuid primary key,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 60000),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists tokenpilot_reports_expiry on public.tokenpilot_public_reports (expires_at);
create table if not exists public.tokenpilot_report_quota (
  visitor text not null,
  day date not null,
  quantity integer not null check (quantity > 0),
  primary key (visitor, day)
);
alter table public.tokenpilot_public_reports enable row level security;
alter table public.tokenpilot_report_quota enable row level security;
revoke all on public.tokenpilot_public_reports, public.tokenpilot_report_quota from public, anon, authenticated;
grant select on public.tokenpilot_public_reports to service_role;

create or replace function public.save_tokenpilot_report(p_id uuid, p_snapshot jsonb, p_visitor text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'UTC')::date;
begin
  if p_id is null or p_visitor is null or p_visitor !~ '^[a-f0-9]{64}$'
     or p_snapshot is null or jsonb_typeof(p_snapshot) <> 'object'
     or octet_length(p_snapshot::text) > 60000 then
    raise exception 'invalid report';
  end if;
  -- Serialize all report writes so the limits hold across server instances.
  perform pg_catalog.pg_advisory_xact_lock(72510422);
  delete from public.tokenpilot_public_reports where expires_at <= now();
  delete from public.tokenpilot_report_quota where day < v_day - 1;
  if coalesce((select quantity from public.tokenpilot_report_quota where visitor = p_visitor and day = v_day), 0) >= 10
     or coalesce((select quantity from public.tokenpilot_report_quota where visitor = 'all' and day = v_day), 0) >= 100 then
    return jsonb_build_object('status', 'limited');
  end if;
  insert into public.tokenpilot_public_reports(id, snapshot) values (p_id, p_snapshot);
  insert into public.tokenpilot_report_quota(visitor, day, quantity)
    values (p_visitor, v_day, 1), ('all', v_day, 1)
    on conflict(visitor, day) do update set quantity = public.tokenpilot_report_quota.quantity + 1;
  return jsonb_build_object('status', 'ok', 'id', p_id);
end;
$$;
revoke all on function public.save_tokenpilot_report(uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.save_tokenpilot_report(uuid, jsonb, text) to service_role;
commit;
