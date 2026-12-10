-- =====================================================================
--  MEHRE LAMS — Supabase schema, security rules (RLS) and functions
--  Paste this whole file into: Supabase Dashboard > SQL Editor > Run
--  Safe to re-run.
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- admins ---------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- products -------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'General',
  collection text not null default '',
  description text not null default '',
  price numeric(12,2) not null check (price >= 0),
  sale_price numeric(12,2) check (sale_price >= 0),
  images text[] not null default '{}',
  sizes text[] not null default '{}',
  colors text[] not null default '{}',
  stock boolean not null default true,
  badge text,
  status text not null default 'active' check (status in ('active','draft')),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- discount codes -------------------------------------------
create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  type text not null default 'percent' check (type in ('percent','fixed')),
  value numeric(12,2) not null check (value > 0),
  min_subtotal numeric(12,2) not null default 0,
  usage_limit int,
  used int not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- orders ---------------------------------------------------
create sequence if not exists public.order_number_seq start 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number int not null unique default nextval('public.order_number_seq'),
  status text not null default 'pending'
    check (status in ('pending','confirmed','shipped','delivered','cancelled')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending','paid','refunded')),
  customer_name text not null,
  phone text not null,
  city text not null,
  address text not null,
  notes text not null default '',
  subtotal numeric(12,2) not null,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  discount_code text,
  ip text,
  country text,
  device_type text,
  browser text,
  os text,
  user_agent text,
  referrer text,
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_ip_idx on public.orders (ip, created_at);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  image text,
  size text,
  color text,
  qty int not null check (qty > 0),
  price numeric(12,2) not null
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------- visitors / page views ------------------------------------
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  session text not null,
  path text not null,
  ip text,
  country text,
  device_type text,
  browser text,
  os text,
  referrer text,
  created_at timestamptz not null default now()
);
create index if not exists page_views_created_idx on public.page_views (created_at desc);
create index if not exists page_views_session_idx on public.page_views (session, created_at desc);

-- ---------- updated_at trigger ---------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders for each row execute function public.touch_updated_at();

-- =====================================================================
--  ROW LEVEL SECURITY — who can do what
-- =====================================================================
alter table public.admins          enable row level security;
alter table public.products        enable row level security;
alter table public.discount_codes  enable row level security;
alter table public.orders          enable row level security;
alter table public.order_items     enable row level security;
alter table public.page_views      enable row level security;

-- admins: a signed-in user may only see their own row. Nobody can write
-- from the app; add admins by hand in the SQL editor (see SUPABASE_SETUP.md).
drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins for select to authenticated using (user_id = auth.uid());

-- products: the public can read ACTIVE products only. Admins can do everything.
drop policy if exists "public reads active products" on public.products;
create policy "public reads active products" on public.products for select to anon, authenticated
  using (status = 'active' or public.is_admin());
drop policy if exists "admins write products" on public.products;
create policy "admins write products" on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- orders, items, discount codes, page views: admins ONLY.
-- Customers never touch these tables directly; they go through the
-- place_order / check_discount / track_view functions below.
drop policy if exists "admins all orders" on public.orders;
create policy "admins all orders" on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins all order_items" on public.order_items;
create policy "admins all order_items" on public.order_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins all discount_codes" on public.discount_codes;
create policy "admins all discount_codes" on public.discount_codes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins read page_views" on public.page_views;
create policy "admins read page_views" on public.page_views for select to authenticated using (public.is_admin());

-- =====================================================================
--  HELPERS: read the visitor's real IP / country from the request
-- =====================================================================
create or replace function public.req_header(h text) returns text
language sql stable as $$
  select nullif(
    (coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json) ->> lower(h), '');
$$;

create or replace function public.client_ip() returns text
language sql stable as $$
  select nullif(trim(split_part(
    coalesce(public.req_header('cf-connecting-ip'), public.req_header('x-forwarded-for'), ''), ',', 1)), '');
$$;

create or replace function public.client_country() returns text
language sql stable as $$
  select case when upper(coalesce(public.req_header('cf-ipcountry'), '')) ~ '^[A-Z]{2}$'
              and upper(public.req_header('cf-ipcountry')) not in ('XX','T1')
              then upper(public.req_header('cf-ipcountry')) end;
$$;

-- =====================================================================
--  PUBLIC FUNCTIONS (callable by visitors)
-- =====================================================================

-- Validate a discount code against a subtotal (does not use it up).
create or replace function public.check_discount(p_code text, p_subtotal numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare dc public.discount_codes%rowtype; amt numeric;
begin
  select * into dc from public.discount_codes where code = upper(trim(coalesce(p_code,'')));
  if not found or not dc.active
     or (dc.expires_at is not null and dc.expires_at < now())
     or (dc.usage_limit is not null and dc.used >= dc.usage_limit) then
    return jsonb_build_object('valid', false, 'message', 'That discount code is not valid.');
  end if;
  if p_subtotal < dc.min_subtotal then
    return jsonb_build_object('valid', false, 'message', 'Spend at least Rs ' || dc.min_subtotal::int || ' to use this code.');
  end if;
  amt := case when dc.type = 'percent' then round(p_subtotal * dc.value / 100) else least(dc.value, p_subtotal) end;
  return jsonb_build_object('valid', true, 'code', dc.code, 'type', dc.type, 'value', dc.value, 'amount', amt,
                            'message', 'Code applied.');
end $$;

-- Place an order. Prices are re-read from the products table, so the
-- browser can never send a fake price. IP, country and browser info are
-- stored with the order.
create or replace function public.place_order(
  p_customer jsonb, p_items jsonb, p_code text default null, p_device jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(coalesce(p_customer->>'name',''));
  v_phone text := trim(coalesce(p_customer->>'phone',''));
  v_city text := trim(coalesce(p_customer->>'city',''));
  v_addr text := trim(coalesce(p_customer->>'address',''));
  v_notes text := left(trim(coalesce(p_customer->>'notes','')), 1000);
  v_ip text := public.client_ip();
  it jsonb; pr public.products%rowtype; q int; unit numeric;
  v_sub numeric := 0; v_disc numeric := 0; v_total numeric;
  dc public.discount_codes%rowtype; lines jsonb := '[]'::jsonb; oid uuid; num int;
begin
  if length(v_name) < 2 or length(v_phone) < 7 or length(v_city) < 2 or length(v_addr) < 8 then
    raise exception 'WAH:Please complete all delivery details.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'WAH:Your bag is empty.';
  end if;
  -- anti-spam: max 5 orders per IP per hour
  if v_ip is not null and (select count(*) from public.orders where ip = v_ip and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'WAH:Too many orders from your network. Please contact us on WhatsApp.';
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    q := greatest(1, least(99, coalesce((it->>'qty')::int, 1)));
    select * into pr from public.products where id = (it->>'product_id')::uuid and status = 'active';
    if not found or not pr.stock then
      raise exception 'WAH:An item in your bag is no longer available.';
    end if;
    unit := case when pr.sale_price is not null and pr.sale_price < pr.price then pr.sale_price else pr.price end;
    v_sub := v_sub + unit * q;
    lines := lines || jsonb_build_object('product_id', pr.id, 'name', pr.name, 'image', pr.images[1],
      'size', left(coalesce(it->>'size',''), 20), 'color', left(coalesce(it->>'color',''), 30), 'qty', q, 'price', unit);
  end loop;

  if p_code is not null and trim(p_code) <> '' then
    select * into dc from public.discount_codes where code = upper(trim(p_code)) for update;
    if not found or not dc.active
       or (dc.expires_at is not null and dc.expires_at < now())
       or (dc.usage_limit is not null and dc.used >= dc.usage_limit) then
      raise exception 'WAH:That discount code is not valid.';
    end if;
    if v_sub < dc.min_subtotal then
      raise exception 'WAH:Spend at least Rs % to use this code.', dc.min_subtotal::int;
    end if;
    v_disc := case when dc.type = 'percent' then round(v_sub * dc.value / 100) else least(dc.value, v_sub) end;
    update public.discount_codes set used = used + 1 where id = dc.id;
  end if;
  v_total := v_sub - v_disc;

  insert into public.orders (customer_name, phone, city, address, notes, subtotal, discount, total, discount_code,
                             ip, country, device_type, browser, os, user_agent, referrer)
  values (v_name, v_phone, v_city, v_addr, v_notes, v_sub, v_disc, v_total, case when v_disc > 0 then dc.code end,
          v_ip, public.client_country(),
          left(p_device->>'device_type', 20), left(p_device->>'browser', 40), left(p_device->>'os', 40),
          left(public.req_header('user-agent'), 400), left(p_device->>'referrer', 300))
  returning id, number into oid, num;

  insert into public.order_items (order_id, product_id, name, image, size, color, qty, price)
  select oid, (l->>'product_id')::uuid, l->>'name', l->>'image', l->>'size', l->>'color',
         (l->>'qty')::int, (l->>'price')::numeric
  from jsonb_array_elements(lines) l;

  return jsonb_build_object('id', oid, 'number', num, 'subtotal', v_sub, 'discount', v_disc, 'total', v_total);
end $$;

-- Record a page view (used for visitor charts, countries and devices).
create or replace function public.track_view(p_session text, p_path text, p_device jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_session is null or length(p_session) < 8 or length(p_session) > 64 then return; end if;
  insert into public.page_views (session, path, ip, country, device_type, browser, os, referrer)
  values (p_session, left(coalesce(p_path,'#/'), 200), public.client_ip(), public.client_country(),
          left(p_device->>'device_type', 20), left(p_device->>'browser', 40), left(p_device->>'os', 40),
          left(p_device->>'referrer', 300));
end $$;

grant execute on function public.check_discount(text, numeric) to anon, authenticated;
grant execute on function public.place_order(jsonb, jsonb, text, jsonb) to anon, authenticated;
grant execute on function public.track_view(text, text, jsonb) to anon, authenticated;

-- =====================================================================
--  ADMIN FUNCTION: one call powers the dashboard (admins only)
-- =====================================================================
create or replace function public.admin_dashboard(p_days int default 30)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'Asia/Karachi';
  d int := greatest(1, least(365, coalesce(p_days, 30)));
  today date := (now() at time zone tz)::date;
  since date := (now() at time zone tz)::date - (greatest(1, least(365, coalesce(p_days, 30))) - 1);
  prev_since date := (now() at time zone tz)::date - 2 * (greatest(1, least(365, coalesce(p_days, 30))) - 1) - 1;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  select jsonb_build_object(
    'daily', (
      select jsonb_agg(jsonb_build_object('day', g.day, 'orders', coalesce(o.orders,0), 'revenue', coalesce(o.revenue,0),
                                          'visitors', coalesce(v.visitors,0), 'views', coalesce(v.views,0)) order by g.day)
      from generate_series(since, today, interval '1 day') as g(day)
      left join (select (created_at at time zone tz)::date as day, count(*) as orders, sum(total) as revenue
                 from public.orders where status <> 'cancelled' and (created_at at time zone tz)::date >= since group by 1) o on o.day = g.day::date
      left join (select (created_at at time zone tz)::date as day, count(distinct session) as visitors, count(*) as views
                 from public.page_views where (created_at at time zone tz)::date >= since group by 1) v on v.day = g.day::date
    ),
    'totals', jsonb_build_object(
      'orders',  (select count(*) from public.orders where status <> 'cancelled' and (created_at at time zone tz)::date >= since),
      'revenue', (select coalesce(sum(total),0) from public.orders where status <> 'cancelled' and (created_at at time zone tz)::date >= since),
      'visitors',(select count(distinct session) from public.page_views where (created_at at time zone tz)::date >= since),
      'prev_orders',  (select count(*) from public.orders where status <> 'cancelled' and (created_at at time zone tz)::date between prev_since and since - 1),
      'prev_revenue', (select coalesce(sum(total),0) from public.orders where status <> 'cancelled' and (created_at at time zone tz)::date between prev_since and since - 1),
      'prev_visitors',(select count(distinct session) from public.page_views where (created_at at time zone tz)::date between prev_since and since - 1)
    ),
    'countries', coalesce((select jsonb_agg(x) from (
        select coalesce(country,'??') as country, count(distinct session) as visitors from public.page_views
        where (created_at at time zone tz)::date >= since group by 1 order by 2 desc limit 8) x), '[]'::jsonb),
    'devices', coalesce((select jsonb_agg(x) from (
        select coalesce(device_type,'unknown') as device, count(distinct session) as visitors from public.page_views
        where (created_at at time zone tz)::date >= since group by 1 order by 2 desc) x), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(x) from (
        select case when path like '#/product/%' then '#/product/*' else path end as path, count(*) as views from public.page_views
        where (created_at at time zone tz)::date >= since group by 1 order by 2 desc limit 8) x), '[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(x) from (
        select oi.name, sum(oi.qty)::int as qty, sum(oi.qty * oi.price) as revenue
        from public.order_items oi join public.orders o on o.id = oi.order_id
        where o.status <> 'cancelled' and (o.created_at at time zone tz)::date >= since
        group by oi.name order by 3 desc limit 5) x), '[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke execute on function public.admin_dashboard(int) from public, anon;
grant execute on function public.admin_dashboard(int) to authenticated;

-- =====================================================================
--  REALTIME: lets the dashboard hear about new orders instantly
-- =====================================================================
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null; end $$;

-- =====================================================================
--  STORAGE: public bucket for product photos, only admins may change it
-- =====================================================================
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "public reads product images" on storage.objects;
create policy "public reads product images" on storage.objects for select
  using (bucket_id = 'product-images');
drop policy if exists "admins upload product images" on storage.objects;
create policy "admins upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "admins update product images" on storage.objects;
create policy "admins update product images" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "admins delete product images" on storage.objects;
create policy "admins delete product images" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
