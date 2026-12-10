# MEHRE LAMS — Supabase + Admin dashboard setup

## 1. Create the project
1. Go to https://supabase.com → **New project**.
2. **Project Settings → API**: copy the *Project URL* and the *anon public* key.
3. Copy `.env.example` to `.env` and paste them in:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
   (Only the **anon** key goes in the website. Never put the `service_role` key in this project.)

## 2. Create the tables, rules and functions
Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, press **Run**.
It is safe to run again. It creates everything below, turns on security, enables Realtime for orders,
and creates the public `product-images` storage bucket.

## 3. Create your admin login
1. **Authentication → Users → Add user** → enter your email + a strong password (tick *Auto confirm*).
2. In the **SQL Editor** run (use your email):
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```
   Only people in `admins` can see orders or use the dashboard. Add a second admin the same way.
3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up" so nobody else can create accounts.

## 4. Run it
```
npm install
npm run dev
```
Store: `http://localhost:5173/#/`  ·  Dashboard: `http://localhost:5173/#/admin/`

When you deploy (Vercel/Netlify), add the same two `VITE_...` variables in the host's settings.

## 5. Using the dashboard
| Page | What it does |
|---|---|
| Home | Sales, orders, visitors, average order, live count; sales/orders/visitor charts; recent orders; top products |
| Orders | Every order with status tabs + search. Click one for the full order page (items, totals, customer, **IP, country, device, browser, OS, where they came from**), change order/payment status, internal note, call/WhatsApp, print, delete |
| Products | Add / edit / delete products, upload photos (first = cover), sizes, colors, price + sale price, stock, draft/active, category, collection, badge |
| Discounts | Create percent or fixed codes with minimum spend, usage limit, expiry, on/off. Customers enter them at checkout |
| Analytics | Live visitors (country, page, device), visitors + page views per day, countries, devices, top pages |

**Order sound:** the speaker button in the top bar turns the new-order chime on/off. It plays on every admin page.
Browsers only allow sound after you have clicked once on the page, so click anywhere after opening the dashboard.
It also asks permission for a desktop notification, which fires when the dashboard tab is in the background.
(The tab must stay open; a closed browser cannot play sound.)

## 6. The security rules (what schema.sql enforces)
Row Level Security is ON for every table.

| Table | Visitors (not signed in) | Admins (in `admins`) |
|---|---|---|
| `products` | Read **active** products only | Read / add / edit / delete all |
| `orders`, `order_items` | **No access at all** | Everything |
| `discount_codes` | **No access** (can only test a code through `check_discount`) | Everything |
| `page_views` | **No access** (can only log via `track_view`) | Read |
| `admins` | None | A signed-in user can read only their own row; nobody can write from the app |
| Storage `product-images` | Read (images are public) | Upload / replace / delete |

Visitors can only do three things, through functions:
- `place_order(...)` — re-reads prices from `products` (a customer cannot fake a price), checks stock and discount code,
  limits **5 orders per IP per hour**, and saves IP, country, device, browser and OS with the order.
- `check_discount(code, subtotal)` — says whether a code works and how much it takes off.
- `track_view(...)` — records a page view for the visitor charts.

`admin_dashboard(days)` (all the dashboard numbers) refuses to run for anyone who is not an admin.

## 7. Good to know
- **Country / IP** are read on the server from the request headers Supabase adds (`cf-connecting-ip`, `cf-ipcountry`).
  They work on hosted Supabase projects; on a local Supabase they stay empty ("Unknown").
- **Live visitors** use Supabase Realtime Presence. A visitor counts while their tab is open on the store.
- A visitor = one browser (stored id in localStorage), so the same person returning counts once per day.
- Checkout still opens WhatsApp with the order message, now including the order number, discount and total —
  and the order is saved in your dashboard before WhatsApp opens.
- If a product is deleted, old orders keep its name, price and photo.
- Day totals use Pakistan time (Asia/Karachi). Change `tz` in `admin_dashboard` if you need another zone.

## Admin dashboard numbers (one extra step)

The admin dashboard (revenue, visits, conversion, heatmap) reads its totals from one function.
In Supabase open **SQL Editor**, paste the contents of `supabase/corbel.sql` and press **Run**. It is safe to run again.
Until you do, the dashboard shows a red note at the top and the totals stay empty. Orders, products and discounts work either way.
