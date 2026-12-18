
-- TokenPilot AI security
-- Monetary amounts are stored in integer microdollars.
-- $1 = 1,000,000 microdollars.

create table if not exists public.ai_daily_budget (
    budget_date date primary key,
    reserved_microusd bigint not null default 0,
    request_count bigint not null default 0,

    check (
        reserved_microusd >= 0
        and reserved_microusd <= 5000000
    )
);

create table if not exists public.ai_rate_limits (
    ip_hash text not null,
    window_type text not null,
    window_start timestamptz not null,
    request_count integer not null default 0,

    primary key (
        ip_hash,
        window_type,
        window_start
    ),

    check (window_type in ('minute', 'day')),
    check (request_count >= 0)
);

alter table public.ai_daily_budget
enable row level security;

alter table public.ai_rate_limits
enable row level security;

revoke all on public.ai_daily_budget
from anon, authenticated;

revoke all on public.ai_rate_limits
from anon, authenticated;


create or replace function public.reserve_ai_request(
    p_ip_hash text,
    p_cost_microusd bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_now timestamptz := now();

    v_day date :=
        (v_now at time zone 'UTC')::date;

    v_minute timestamptz :=
        date_trunc('minute', v_now);

    v_day_start timestamptz :=
        date_trunc('day', v_now, 'UTC');

    v_minute_count integer;
    v_day_count integer;
    v_reserved bigint;

    v_budget_limit constant bigint := 5000000;
begin

    if p_ip_hash is null
       or p_ip_hash !~ '^[a-f0-9]{64}$'
       or p_cost_microusd is null
       or p_cost_microusd <= 0
       or p_cost_microusd > v_budget_limit
    then
        return jsonb_build_object(
            'allowed', false,
            'reason', 'INVALID_RESERVATION'
        );
    end if;

    -- Serialize budget reservations across instances.
    perform pg_catalog.pg_advisory_xact_lock(72510421);

    select coalesce((
        select request_count
        from public.ai_rate_limits
        where ip_hash = p_ip_hash
          and window_type = 'minute'
          and window_start = v_minute
    ), 0)
    into v_minute_count;

    if v_minute_count >= 5 then
        return jsonb_build_object(
            'allowed', false,
            'reason', 'MINUTE_LIMIT'
        );
    end if;

    select coalesce((
        select request_count
        from public.ai_rate_limits
        where ip_hash = p_ip_hash
          and window_type = 'day'
          and window_start = v_day_start
    ), 0)
    into v_day_count;

    if v_day_count >= 30 then
        return jsonb_build_object(
            'allowed', false,
            'reason', 'DAILY_IP_LIMIT'
        );
    end if;

    select coalesce((
        select reserved_microusd
        from public.ai_daily_budget
        where budget_date = v_day
    ), 0)
    into v_reserved;

    if v_reserved + p_cost_microusd > v_budget_limit then
        return jsonb_build_object(
            'allowed', false,
            'reason', 'GLOBAL_BUDGET_LIMIT'
        );
    end if;

    insert into public.ai_rate_limits (
        ip_hash,
        window_type,
        window_start,
        request_count
    )
    values (
        p_ip_hash,
        'minute',
        v_minute,
        1
    )
    on conflict (
        ip_hash,
        window_type,
        window_start
    )
    do update set
        request_count =
            public.ai_rate_limits.request_count + 1;

    insert into public.ai_rate_limits (
        ip_hash,
        window_type,
        window_start,
        request_count
    )
    values (
        p_ip_hash,
        'day',
        v_day_start,
        1
    )
    on conflict (
        ip_hash,
        window_type,
        window_start
    )
    do update set
        request_count =
            public.ai_rate_limits.request_count + 1;

    insert into public.ai_daily_budget (
        budget_date,
        reserved_microusd,
        request_count
    )
    values (
        v_day,
        p_cost_microusd,
        1
    )
    on conflict (budget_date)
    do update set
        reserved_microusd =
            public.ai_daily_budget.reserved_microusd
            + p_cost_microusd,

        request_count =
            public.ai_daily_budget.request_count + 1;

    return jsonb_build_object(
        'allowed', true,
        'reason', 'OK',
        'remaining_microusd',
        v_budget_limit - v_reserved - p_cost_microusd
    );

end;
$$;

revoke all on function
public.reserve_ai_request(text, bigint)
from public, anon, authenticated;

grant execute on function
public.reserve_ai_request(text, bigint)
to service_role;
