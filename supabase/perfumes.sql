-- =====================================================================
--  MEHRE LAMS · perfumes + admin profile
--  Run this ONCE in Supabase > SQL Editor (after schema.sql). Safe to re-run.
--
--  1. Perfumes live in the same `products` table as clothing, so cart, checkout,
--     orders, stock, discount codes and the dashboard numbers all just work.
--     `kind` says which it is, `design` holds the bottle (shape, colours, notes),
--     `size_prices` holds a price per size, e.g. {"50 ml": 6500, "100 ml": 10500}.
--  2. place_order now uses the per-size price (still re-read on the server).
--  3. `profiles` holds each admin's name, photo, role, phone and bio.
--  4. `avatars` is a public storage bucket; an admin can only write inside their own folder.
-- =====================================================================

-- ---------- perfumes -------------------------------------------------
alter table public.products add column if not exists kind text not null default 'apparel';
alter table public.products add column if not exists design jsonb;
alter table public.products add column if not exists size_prices jsonb not null default '{}'::jsonb;
alter table public.products drop constraint if exists products_kind_check;
alter table public.products add constraint products_kind_check check (kind in ('apparel','perfume'));
create index if not exists products_kind_idx on public.products (kind);

-- ---------- size-aware ordering ----------------------------------------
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
    -- a perfume can have its own price per size (50 ml / 100 ml); everything else uses price / sale price
    unit := case
      when (pr.size_prices ->> left(coalesce(it->>'size',''), 20)) is not null then (pr.size_prices ->> left(coalesce(it->>'size',''), 20))::numeric
      when pr.sale_price is not null and pr.sale_price < pr.price then pr.sale_price
      else pr.price end;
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

grant execute on function public.place_order(jsonb, jsonb, text, jsonb) to anon, authenticated;

-- ---------- admin profile --------------------------------------------
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  role_title   text not null default '',
  phone        text not null default '',
  bio          text not null default '',
  store_name   text not null default '',
  avatar_url   text,
  updated_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "admins read own profile" on public.profiles;
create policy "admins read own profile" on public.profiles for select to authenticated
  using (user_id = auth.uid() and public.is_admin());
drop policy if exists "admins add own profile" on public.profiles;
create policy "admins add own profile" on public.profiles for insert to authenticated
  with check (user_id = auth.uid() and public.is_admin());
drop policy if exists "admins edit own profile" on public.profiles;
create policy "admins edit own profile" on public.profiles for update to authenticated
  using (user_id = auth.uid() and public.is_admin()) with check (user_id = auth.uid() and public.is_admin());

-- ---------- profile photos --------------------------------------------
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "public reads avatars" on storage.objects;
create policy "public reads avatars" on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists "admins add own avatar" on storage.objects;
create policy "admins add own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and public.is_admin() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "admins update own avatar" on storage.objects;
create policy "admins update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and public.is_admin() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "admins delete own avatar" on storage.objects;
create policy "admins delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and public.is_admin() and (storage.foldername(name))[1] = auth.uid()::text);
