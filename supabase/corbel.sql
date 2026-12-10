-- =====================================================================
--  MEHRE LAMS · numbers for the admin dashboard
--  Run this ONCE in Supabase > SQL Editor (after schema.sql). Safe to re-run.
--  Admins only. All days and months are in Pakistan time.
-- =====================================================================
create or replace function public.admin_corbel()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'Asia/Karachi';
  nowl timestamp := now() at time zone tz;
  yr int := extract(year from nowl)::int;
  m_start timestamp := date_trunc('month', nowl);
  p_start timestamp := date_trunc('month', nowl) - interval '1 month';
  d30 date := nowl::date - 29;
  d60 date := nowl::date - 59;
  d10 date := nowl::date - 9;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select jsonb_build_object(
    'year', yr,
    'month', extract(month from nowl)::int - 1,
    -- revenue and orders per month, this year and last
    'monthly', coalesce((select jsonb_agg(x) from (
        select extract(year from created_at at time zone tz)::int as y,
               extract(month from created_at at time zone tz)::int as m,
               sum(total) as revenue, count(*) as orders
        from public.orders
        where status <> 'cancelled' and extract(year from created_at at time zone tz) >= yr - 1
        group by 1, 2) x), '[]'::jsonb),
    -- units sold this month and last
    'units_cur', (select coalesce(sum(oi.qty),0) from public.order_items oi join public.orders o on o.id = oi.order_id
                  where o.status <> 'cancelled' and (o.created_at at time zone tz) >= m_start),
    'units_prev', (select coalesce(sum(oi.qty),0) from public.order_items oi join public.orders o on o.id = oi.order_id
                  where o.status <> 'cancelled' and (o.created_at at time zone tz) >= p_start and (o.created_at at time zone tz) < m_start),
    -- value of orders still to deliver, and how much of it was placed this month / last month
    'active_total', (select coalesce(sum(total),0) from public.orders where status in ('pending','confirmed','shipped')),
    'active_cur', (select coalesce(sum(total),0) from public.orders where status in ('pending','confirmed','shipped') and (created_at at time zone tz) >= m_start),
    'active_prev', (select coalesce(sum(total),0) from public.orders where status in ('pending','confirmed','shipped') and (created_at at time zone tz) >= p_start and (created_at at time zone tz) < m_start),
    -- visitors (distinct sessions) this month and last
    'visitors_cur', (select count(distinct session) from public.page_views where (created_at at time zone tz) >= m_start),
    'visitors_prev', (select count(distinct session) from public.page_views where (created_at at time zone tz) >= p_start and (created_at at time zone tz) < m_start),
    -- visits by weekday (Mon=1) and day-part (0: 12-8a, 1: 8a-12p, 2: 12-4p, 3: 4p-12a), last 30 days
    'heat', coalesce((select jsonb_agg(x) from (
        select dow, part, count(distinct (session, d)) as visits from (
          select session, extract(isodow from t)::int as dow, t::date as d,
                 case when extract(hour from t) < 8 then 0 when extract(hour from t) < 12 then 1 when extract(hour from t) < 16 then 2 else 3 end as part
          from (select session, created_at at time zone tz as t from public.page_views) v
          where t::date >= d30) h
        group by dow, part) x), '[]'::jsonb),
    -- visitors by device, last 30 days, and the 30 days before
    'devices', coalesce((select jsonb_agg(x) from (
        select coalesce(device_type,'unknown') as device, count(distinct session) as visitors from public.page_views
        where (created_at at time zone tz)::date >= d30 group by 1 order by 2 desc) x), '[]'::jsonb),
    'visitors_30', (select count(distinct session) from public.page_views where (created_at at time zone tz)::date >= d30),
    'visitors_30_prev', (select count(distinct session) from public.page_views where (created_at at time zone tz)::date between d60 and d30 - 1),
    -- last ten days: orders and visitors per day
    'daily10', (select jsonb_agg(jsonb_build_object('orders', coalesce(o.n,0), 'visitors', coalesce(v.n,0)) order by g.day)
        from generate_series(d10, nowl::date, interval '1 day') as g(day)
        left join (select (created_at at time zone tz)::date as day, count(*) as n from public.orders where status <> 'cancelled' group by 1) o on o.day = g.day::date
        left join (select (created_at at time zone tz)::date as day, count(distinct session) as n from public.page_views group by 1) v on v.day = g.day::date)
  ) into result;
  return result;
end $$;
revoke execute on function public.admin_corbel() from public, anon;
grant execute on function public.admin_corbel() to authenticated;
