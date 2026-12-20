-- FUN PLACE production data model (Supabase / PostgreSQL)
-- Apply with Supabase SQL editor after creating a project. No payment card data is stored.
create extension if not exists pgcrypto;

create type public.app_role as enum ('admin','manager','staff','customer');
create type public.order_status as enum ('pending','processing','ready','completed','cancelled','refunded');
create type public.booking_status as enum ('pending','confirmed','cancelled','completed');
create type public.payment_status as enum ('unpaid','pending','authorized','paid','failed','refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '', phone text, locale text not null default 'en' check(locale in ('en','ar')),
  role public.app_role not null default 'customer', loyalty_points integer not null default 0 check(loyalty_points >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.addresses (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.profiles(id) on delete cascade,
 label text not null default 'Home', recipient text not null, phone text not null, address_line text not null,
 city text not null default 'Jeddah', district text, postal_code text, is_default boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.categories (
 id uuid primary key default gen_random_uuid(), slug text unique not null,
 name_en text not null, name_ar text not null default '', sort_order integer not null default 0, active boolean not null default true
);
create table public.products (
 id uuid primary key default gen_random_uuid(), category_id uuid references public.categories(id) on delete set null,
 slug text unique not null, name_en text not null, name_ar text not null default '', description_en text not null default '', description_ar text not null default '',
 price_sar numeric(10,2) not null check(price_sar >= 0), compare_at_sar numeric(10,2) check(compare_at_sar >= 0),
 sku text unique, stock_quantity integer not null default 0 check(stock_quantity >= 0), track_stock boolean not null default true,
 featured boolean not null default false, active boolean not null default true, sort_order integer not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.product_images (
 id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
 storage_path text not null, alt_en text not null default '', alt_ar text not null default '', sort_order integer not null default 0
);
create table public.product_variants (
 id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
 name_en text not null, name_ar text not null default '', sku text unique, price_delta_sar numeric(10,2) not null default 0,
 stock_quantity integer not null default 0 check(stock_quantity >= 0), active boolean not null default true
);
create table public.coupons (
 id uuid primary key default gen_random_uuid(), code text unique not null, discount_type text not null check(discount_type in ('percent','fixed')),
 discount_value numeric(10,2) not null check(discount_value > 0), minimum_sar numeric(10,2) not null default 0,
 starts_at timestamptz, ends_at timestamptz, usage_limit integer, used_count integer not null default 0,
 active boolean not null default true, created_at timestamptz not null default now()
);
create table public.orders (
 id uuid primary key default gen_random_uuid(), order_number text unique not null default ('FP-'||upper(substr(encode(gen_random_bytes(8),'hex'),1,10))),
 customer_id uuid references public.profiles(id) on delete set null, guest_name text, guest_email text, guest_phone text not null,
 delivery_address jsonb, status public.order_status not null default 'pending', subtotal_sar numeric(10,2) not null check(subtotal_sar >= 0),
 discount_sar numeric(10,2) not null default 0 check(discount_sar >= 0), delivery_sar numeric(10,2) not null default 0 check(delivery_sar >= 0),
 total_sar numeric(10,2) not null check(total_sar >= 0), currency text not null default 'SAR' check(currency='SAR'),
 coupon_id uuid references public.coupons(id) on delete set null, payment_method text not null default 'cash',
 payment_status public.payment_status not null default 'unpaid', gateway text, gateway_transaction_id text,
 idempotency_key text unique, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.order_items (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
 product_id uuid references public.products(id) on delete set null, product_name jsonb not null,
 variant_id uuid references public.product_variants(id) on delete set null, sku text,
 quantity integer not null check(quantity > 0), unit_price_sar numeric(10,2) not null check(unit_price_sar >= 0), line_total_sar numeric(10,2) not null check(line_total_sar >= 0)
);
create table public.payment_events (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
 provider text not null, provider_reference text, event_type text not null, status public.payment_status not null,
 amount_sar numeric(10,2) not null, safe_payload jsonb not null default '{}', created_at timestamptz not null default now()
); -- Never store PAN/CVV or raw card data.
create table public.play_sessions (
 id uuid primary key default gen_random_uuid(), starts_at timestamptz not null, ends_at timestamptz not null,
 capacity integer not null check(capacity > 0), child_price_sar numeric(10,2) not null check(child_price_sar >= 0),
 adult_price_sar numeric(10,2) not null check(adult_price_sar >= 0), active boolean not null default true,
 check(ends_at > starts_at), unique(starts_at)
);
create table public.bookings (
 id uuid primary key default gen_random_uuid(), reference text unique not null default ('BK-'||upper(substr(encode(gen_random_bytes(6),'hex'),1,8))),
 customer_id uuid references public.profiles(id) on delete set null, session_id uuid references public.play_sessions(id) on delete restrict,
 type text not null default 'play' check(type in ('play','birthday')), guest_name text not null, guest_email text, guest_phone text not null,
 child_count integer not null default 1 check(child_count >= 0), adult_count integer not null default 0 check(adult_count >= 0),
 status public.booking_status not null default 'pending', total_sar numeric(10,2) not null check(total_sar >= 0),
 notes text, qr_token_hash text unique, checked_in_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.wishlists (
 customer_id uuid not null references public.profiles(id) on delete cascade, product_id uuid not null references public.products(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(customer_id,product_id)
);
create table public.loyalty_ledger (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.profiles(id) on delete cascade,
 order_id uuid references public.orders(id) on delete set null, points_delta integer not null, reason text not null, created_at timestamptz not null default now()
);
create table public.site_settings (
 key text primary key, value jsonb not null default '{}', updated_by uuid references public.profiles(id) on delete set null, updated_at timestamptz not null default now()
);
create table public.pages (
 id uuid primary key default gen_random_uuid(), slug text unique not null, title_en text not null, title_ar text not null default '',
 body_en jsonb not null default '[]', body_ar jsonb not null default '[]', published boolean not null default false,
 seo_title_en text, seo_title_ar text, seo_description_en text, seo_description_ar text, updated_at timestamptz not null default now()
);
create table public.media_assets (
 id uuid primary key default gen_random_uuid(), storage_path text not null, mime_type text not null, alt_en text default '', alt_ar text default '',
 uploaded_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now()
);
create table public.staff_permissions (
 user_id uuid not null references public.profiles(id) on delete cascade, permission text not null,
 primary key(user_id,permission)
);
create table public.audit_log (
 id bigint generated always as identity primary key, actor_id uuid references public.profiles(id) on delete set null,
 action text not null, table_name text not null, record_id text, created_at timestamptz not null default now()
);

create index orders_customer_created_idx on public.orders(customer_id,created_at desc);
create index bookings_customer_created_idx on public.bookings(customer_id,created_at desc);
create index bookings_session_status_idx on public.bookings(session_id,status);
create index products_active_category_idx on public.products(active,category_id,sort_order);
create index payment_events_order_idx on public.payment_events(order_id,created_at desc);

-- Role helpers. Role changes must only be granted to trusted operators via server-side admin flow.
create or replace function public.current_role() returns public.app_role language sql stable security definer set search_path=public
as $$ select role from public.profiles where id=auth.uid() $$;
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path=public
as $$ select coalesce(public.current_role() in ('admin','manager','staff'),false) $$;
create or replace function public.can_manage() returns boolean language sql stable security definer set search_path=public
as $$ select coalesce(public.current_role() in ('admin','manager'),false) $$;

-- First-admin bootstrap allow-list is private and only editable by a trusted database operator.
-- Add a verified owner's email to this table before their first signup; never expose it through client APIs.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.admin_bootstrap_allowlist (
  email text primary key,
  created_at timestamptz not null default now()
);
revoke all on table private.admin_bootstrap_allowlist from public, anon, authenticated;

-- Create profile only from trusted auth.users insert trigger; client cannot set role.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public,private
as $$
declare assigned_role public.app_role := 'customer';
begin
  if exists (select 1 from private.admin_bootstrap_allowlist a where a.email=lower(coalesce(new.email,''))) then
    assigned_role := 'admin';
  end if;
  insert into public.profiles(id,full_name,phone,locale,role)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.phone,coalesce(new.raw_user_meta_data->>'locale','en'),assigned_role);
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_events enable row level security;
alter table public.play_sessions enable row level security;
alter table public.bookings enable row level security;
alter table public.wishlists enable row level security;
alter table public.loyalty_ledger enable row level security;
alter table public.site_settings enable row level security;
alter table public.pages enable row level security;
alter table public.media_assets enable row level security;
alter table public.staff_permissions enable row level security;
alter table public.audit_log enable row level security;

create policy "profile self or staff read" on public.profiles for select using (id=auth.uid() or public.is_staff());
-- A trigger below prevents customer-side privilege escalation even if the profile update policy is used.
create policy "profile self update safe fields" on public.profiles for update using(id=auth.uid() or public.can_manage()) with check(id=auth.uid() or public.can_manage());
create or replace function public.protect_profile_role() returns trigger language plpgsql security definer set search_path=public
as $$ begin if auth.uid() is not null and old.role is distinct from new.role and public.current_role() <> 'admin' then raise exception 'Only an admin can change roles'; end if; return new; end $$;
create trigger protect_profile_role before update on public.profiles for each row execute procedure public.protect_profile_role();
create policy "categories public read active" on public.categories for select using(active or public.is_staff());
create policy "products public read active" on public.products for select using(active or public.is_staff());
create policy "product images public read" on public.product_images for select using(exists(select 1 from public.products p where p.id=product_id and (p.active or public.is_staff())));
create policy "variants public read active" on public.product_variants for select using(active or public.is_staff());
create policy "catalog manage" on public.categories for all using(public.can_manage()) with check(public.can_manage());
create policy "products manage" on public.products for all using(public.can_manage()) with check(public.can_manage());
create policy "product images manage" on public.product_images for all using(public.can_manage()) with check(public.can_manage());
create policy "variants manage" on public.product_variants for all using(public.can_manage()) with check(public.can_manage());
create policy "sessions public active read" on public.play_sessions for select using(active or public.is_staff());
create policy "sessions manager write" on public.play_sessions for all using(public.can_manage()) with check(public.can_manage());
create policy "pages published read" on public.pages for select using(published or public.can_manage());
create policy "pages manage" on public.pages for all using(public.can_manage()) with check(public.can_manage());
create policy "site settings public read" on public.site_settings for select using(key in ('theme','homepage','navigation','public_contact','translations','booking_open') or public.is_staff());
create policy "settings manager write" on public.site_settings for all using(public.can_manage()) with check(public.can_manage());
create policy "address owner read" on public.addresses for select using(customer_id=auth.uid() or public.is_staff());
create policy "address owner insert" on public.addresses for insert with check(customer_id=auth.uid());
create policy "address owner update" on public.addresses for update using(customer_id=auth.uid() or public.can_manage()) with check(customer_id=auth.uid() or public.can_manage());
create policy "address owner delete" on public.addresses for delete using(customer_id=auth.uid() or public.can_manage());
create policy "orders own or staff read" on public.orders for select using(customer_id=auth.uid() or public.is_staff());
create policy "orders manager update" on public.orders for update using(public.can_manage()) with check(public.can_manage());
-- Order creation / inventory decrement / price validation must go through a trusted Edge Function or RPC, not direct browser writes.
create policy "order items owner staff read" on public.order_items for select using(exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_staff())));
create policy "bookings own staff read" on public.bookings for select using(customer_id=auth.uid() or public.is_staff());
-- Booking inserts are exclusively through create-booking Edge Function + create_booking_secure RPC.
create policy "bookings manager update" on public.bookings for update using(public.can_manage()) with check(public.can_manage());
-- Customer cancellations should be a dedicated RPC with ownership and cutoff-time validation, not arbitrary row updates.
create policy "wishlists own access" on public.wishlists for all using(customer_id=auth.uid()) with check(customer_id=auth.uid());
create policy "loyalty owner staff read" on public.loyalty_ledger for select using(customer_id=auth.uid() or public.is_staff());
create policy "staff permissions self or admin read" on public.staff_permissions for select using(user_id=auth.uid() or public.current_role()='admin');
create policy "staff permissions admin manage" on public.staff_permissions for all using(public.current_role()='admin') with check(public.current_role()='admin');
create policy "media public read" on public.media_assets for select using(true);
create policy "media manager write" on public.media_assets for all using(public.can_manage()) with check(public.can_manage());
create policy "coupons only active read" on public.coupons for select using(active or public.is_staff());
create policy "coupons manager manage" on public.coupons for all using(public.can_manage()) with check(public.can_manage());
create policy "payment events staff only" on public.payment_events for select using(public.is_staff());
create policy "audit staff read" on public.audit_log for select using(public.can_manage());

-- Storage buckets: create `product-images` (public read) and `private-documents` (private) in Supabase Storage.
-- Configure bucket policies so only manager/admin can upload/delete product imagery; use signed URLs for private docs.

-- Trusted transactional checkout RPCs. Edge Functions validate identity/input and call these
-- using the service-role key held only in Supabase's server environment.
create or replace function public.create_order_secure(
 p_customer_id uuid, p_guest_name text, p_guest_phone text, p_guest_email text,
 p_delivery_address jsonb, p_items jsonb, p_idempotency_key text default null
) returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare
 v_order public.orders%rowtype; v_item jsonb; v_product public.products%rowtype;
 v_variant public.product_variants%rowtype; v_product_id uuid; v_variant_id uuid; v_qty integer;
 v_unit numeric(10,2); v_subtotal numeric(10,2):=0; v_line numeric(10,2);
begin
 if p_idempotency_key is not null then
   select * into v_order from public.orders where idempotency_key=p_idempotency_key;
   if found then return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'total_sar',v_order.total_sar,'status',v_order.status); end if;
 end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Invalid items'; end if;
 -- Product rows are locked while stock is checked/decremented, preventing oversell.
 for v_item in select value from jsonb_array_elements(p_items) loop
   v_product_id := (v_item->>'product_id')::uuid; v_qty := (v_item->>'quantity')::integer;
   if v_qty<1 or v_qty>50 then raise exception 'Invalid quantity'; end if;
   select * into v_product from public.products where id=v_product_id and active=true for update;
   if not found then raise exception 'Product unavailable'; end if;
   v_unit := v_product.price_sar; v_variant_id := nullif(v_item->>'variant_id','')::uuid;
   if v_variant_id is not null then
     select * into v_variant from public.product_variants where id=v_variant_id and product_id=v_product.id and active=true for update;
     if not found then raise exception 'Variant unavailable'; end if;
     if v_variant.stock_quantity<v_qty then raise exception 'Insufficient stock for %',v_product.name_en; end if;
     v_unit := v_unit+v_variant.price_delta_sar;
     update public.product_variants set stock_quantity=stock_quantity-v_qty where id=v_variant.id;
   elsif v_product.track_stock then
     if v_product.stock_quantity<v_qty then raise exception 'Insufficient stock for %',v_product.name_en; end if;
     update public.products set stock_quantity=stock_quantity-v_qty,updated_at=now() where id=v_product.id;
   end if;
   v_line := v_unit*v_qty; v_subtotal := v_subtotal+v_line;
 end loop;
 insert into public.orders(customer_id,guest_name,guest_email,guest_phone,delivery_address,status,subtotal_sar,total_sar,payment_method,payment_status,idempotency_key)
 values(p_customer_id,nullif(trim(p_guest_name),''),nullif(trim(p_guest_email),''),trim(p_guest_phone),p_delivery_address,'pending',v_subtotal,v_subtotal,'cash_on_delivery','unpaid',p_idempotency_key)
 returning * into v_order;
 for v_item in select value from jsonb_array_elements(p_items) loop
   v_product_id := (v_item->>'product_id')::uuid; v_qty := (v_item->>'quantity')::integer;
   select * into v_product from public.products where id=v_product_id;
   v_variant_id := nullif(v_item->>'variant_id','')::uuid; v_unit := v_product.price_sar;
   if v_variant_id is not null then select * into v_variant from public.product_variants where id=v_variant_id; v_unit:=v_unit+v_variant.price_delta_sar; end if;
   insert into public.order_items(order_id,product_id,product_name,variant_id,sku,quantity,unit_price_sar,line_total_sar)
   values(v_order.id,v_product.id,jsonb_build_object('en',v_product.name_en,'ar',v_product.name_ar),v_variant_id,coalesce(v_variant.sku,v_product.sku),v_qty,v_unit,v_unit*v_qty);
 end loop;
 return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'total_sar',v_order.total_sar,'status',v_order.status,'created_at',v_order.created_at);
end $$;
revoke all on function public.create_order_secure(uuid,text,text,text,jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function public.create_order_secure(uuid,text,text,text,jsonb,jsonb,text) to service_role;

create or replace function public.create_booking_secure(
 p_customer_id uuid,p_session_id uuid,p_guest_name text,p_guest_phone text,p_guest_email text,
 p_child_count integer,p_adult_count integer,p_notes text default null
) returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare
 v_session public.play_sessions%rowtype; v_used integer; v_total numeric(10,2); v_booking public.bookings%rowtype;
 v_token text:=encode(gen_random_bytes(24),'hex');
begin
 if p_child_count<0 or p_adult_count<0 or p_child_count+p_adult_count<1 then raise exception 'Invalid party size'; end if;
 if coalesce((select (value->>'enabled')::boolean from public.site_settings where key='booking_open'),true)=false then raise exception 'Bookings are temporarily closed'; end if;
 select * into v_session from public.play_sessions where id=p_session_id and active=true and starts_at>now() for update;
 if not found then raise exception 'Session unavailable'; end if;
 select coalesce(sum(child_count+adult_count),0) into v_used from public.bookings where session_id=p_session_id and status in ('pending','confirmed');
 if v_used+p_child_count+p_adult_count>v_session.capacity then raise exception 'Session at capacity'; end if;
 v_total := p_child_count*v_session.child_price_sar+p_adult_count*v_session.adult_price_sar;
 insert into public.bookings(customer_id,session_id,guest_name,guest_phone,guest_email,child_count,adult_count,total_sar,status,qr_token_hash,notes)
 values(p_customer_id,p_session_id,trim(p_guest_name),trim(p_guest_phone),nullif(trim(p_guest_email),''),p_child_count,p_adult_count,v_total,'confirmed',encode(digest(v_token,'sha256'),'hex'),left(p_notes,1000))
 returning * into v_booking;
 return jsonb_build_object('id',v_booking.id,'reference',v_booking.reference,'status',v_booking.status,'total_sar',v_booking.total_sar,'starts_at',v_session.starts_at,'qr_token',v_token);
end $$;
revoke all on function public.create_booking_secure(uuid,uuid,text,text,text,integer,integer,text) from public, anon, authenticated;
grant execute on function public.create_booking_secure(uuid,uuid,text,text,text,integer,integer,text) to service_role;

-- Editable F&B catalogue separated from retail products.
create table public.menu_items (
 id uuid primary key default gen_random_uuid(), category text not null,
 name_en text not null, name_ar text not null default '', description_en text not null default '', description_ar text not null default '',
 price_sar numeric(10,2) not null check(price_sar>=0), image_path text, emoji text not null default '🍴',
 active boolean not null default true, sort_order integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.menu_items enable row level security;
create policy "menu public read active" on public.menu_items for select using(active or public.is_staff());
create policy "menu manager manage" on public.menu_items for all using(public.can_manage()) with check(public.can_manage());

-- Optional initial 31-day session schedule (daily at 10, 12, 14, 16, 18, 20 KSA time).
-- Operators can edit capacity/prices/availability in play_sessions; repeat this query with an
-- updated date horizon from a scheduled job to roll the calendar forward.
insert into public.play_sessions(starts_at,ends_at,capacity,child_price_sar,adult_price_sar)
select starts_at,starts_at+interval '90 minutes',40,45,15
from (
 select ((ksa_today+d.day_offset)::timestamp+t.slot_time) at time zone 'Asia/Riyadh' as starts_at
 from (select (now() at time zone 'Asia/Riyadh')::date as ksa_today) today
 cross join generate_series(0,30) as d(day_offset)
 cross join unnest(array[time '10:00',time '12:00',time '14:00',time '16:00',time '18:00',time '20:00']) as t(slot_time)
) slots
where starts_at>now()
on conflict(starts_at) do nothing;

-- Least-privilege status mutations for staff; prices/payment/refund fields stay protected.
create or replace function public.staff_update_order_status(p_order_number text,p_status public.order_status)
returns boolean language plpgsql security definer set search_path=public
as $$ declare r public.app_role; begin
 r:=public.current_role(); if r not in ('admin','manager','staff') then raise exception 'Forbidden'; end if;
 if r='staff' and p_status='refunded' then raise exception 'Only a manager can refund'; end if;
 update public.orders set status=p_status,updated_at=now() where order_number=p_order_number;
 if not found then raise exception 'Order not found'; end if;
 insert into public.audit_log(actor_id,action,table_name,record_id) values(auth.uid(),'status:'||p_status,'orders',p_order_number);
 return true;
end $$;
revoke all on function public.staff_update_order_status(text,public.order_status) from public,anon;
grant execute on function public.staff_update_order_status(text,public.order_status) to authenticated;

create or replace function public.staff_update_booking_status(p_reference text,p_status public.booking_status)
returns boolean language plpgsql security definer set search_path=public
as $$ declare r public.app_role; begin
 r:=public.current_role(); if r not in ('admin','manager','staff') then raise exception 'Forbidden'; end if;
 update public.bookings set status=p_status,updated_at=now() where reference=p_reference;
 if not found then raise exception 'Booking not found'; end if;
 insert into public.audit_log(actor_id,action,table_name,record_id) values(auth.uid(),'status:'||p_status,'bookings',p_reference);
 return true;
end $$;
revoke all on function public.staff_update_booking_status(text,public.booking_status) from public,anon;
grant execute on function public.staff_update_booking_status(text,public.booking_status) to authenticated;

-- Starter content: editable by managers in Dashboard → Products / Content.
insert into public.categories(slug,name_en,name_ar,sort_order) values
 ('playground','Playground','منطقة اللعب',1),('snacks','Snacks','وجبات خفيفة',2),('fresh-juice','Fresh Juice','عصائر طازجة',3),
 ('frozen-juice','Frozen Juice','عصائر مثلجة',4),('party','Party','حفلات',5),('ice-cream','Ice Cream','آيس كريم',6)
on conflict(slug) do nothing;
insert into public.products(category_id,slug,name_en,name_ar,description_en,description_ar,price_sar,stock_quantity,featured,active,sort_order)
select c.id,x.slug,x.name_en,x.name_ar,x.desc_en,x.desc_ar,x.price,x.stock,x.featured,true,x.sort_order
from (values
 ('frozen-juice','rainbow-juice-cup','Rainbow Juice Cup','كوب عصير قوس قزح','A colorful, fruity favorite made for little smiles.','مشروب فاكهي ملون يرسم الابتسامة.',16,42,true,1),
 ('playground','mini-play-pass','Mini Play Pass','تذكرة لعب صغيرة','One joyful play session for children aged 2–12.','جلسة لعب ممتعة للأطفال من عمر ٢ إلى ١٢ سنة.',45,120,true,2),
 ('snacks','cloud-popcorn','Cloud Popcorn','فشار كلاود','Freshly popped, light, and perfectly crunchy.','فشار طازج وخفيف ومقرمش.',12,60,true,3),
 ('fresh-juice','berry-blast-smoothie','Berry Blast Smoothie','سموذي التوت','Real berries blended fresh to order.','توت طازج ممزوج عند الطلب.',22,25,false,4),
 ('playground','little-explorer-socks','Little Explorer Socks','جوارب المستكشف الصغير','Grippy, comfy socks for safe indoor adventures.','جوارب مريحة وآمنة للمغامرات الداخلية.',18,80,false,5),
 ('snacks','golden-fries','Golden Fries','بطاطس ذهبية','Golden, crispy fries with a choice of dip.','بطاطس ذهبية مقرمشة مع صلصة اختيارية.',14,35,true,6),
 ('party','party-celebration-pack','Party Celebration Pack','باقة الاحتفال','A celebration starter with decorations and treats.','باقة احتفال مع زينة وحلويات.',299,15,false,7),
 ('ice-cream','vanilla-swirl','Vanilla Swirl','آيس كريم فانيلا','Creamy vanilla soft serve with colorful sprinkles.','آيس كريم فانيلا كريمي مع حبيبات ملونة.',14,30,false,8)
) as x(cat,slug,name_en,name_ar,desc_en,desc_ar,price,stock,featured,sort_order)
join public.categories c on c.slug=x.cat
on conflict(slug) do nothing;
insert into public.menu_items(category,name_en,name_ar,description_en,description_ar,price_sar,emoji,active,sort_order) values
 ('Frozen Juice','Frozen Strawberry','فراولة مثلجة','A frosty strawberry treat.','حلوى فراولة مثلجة.',16,'🍓',true,1),
 ('Fresh Juice','Fresh Orange Juice','عصير برتقال طازج','Freshly squeezed orange juice.','عصير برتقال طازج.',18,'🍊',true,2),
 ('Coffee','Caramel Latte','لاتيه كراميل','Espresso with steamed milk and caramel.','إسبريسو مع الحليب والكراميل.',19,'☕',true,3),
 ('French Fries','Crispy Fries','بطاطس مقرمشة','Golden crispy fries.','بطاطس ذهبية مقرمشة.',14,'🍟',true,4),
 ('Popcorn','Rainbow Popcorn','فشار قوس قزح','Freshly popped popcorn.','فشار طازج.',12,'🍿',true,5),
 ('Ice Cream','Chocolate Ice Cream','آيس كريم شوكولاتة','Chocolate soft serve.','آيس كريم شوكولاتة.',14,'🍦',true,6)
;

-- Link prepared food/drink orders to the independently managed menu.
alter table public.order_items add column if not exists menu_item_id uuid references public.menu_items(id) on delete set null;

-- Replace the initial retail-only RPC with one supporting the F&B menu as well.
create or replace function public.create_order_secure(
 p_customer_id uuid, p_guest_name text, p_guest_phone text, p_guest_email text,
 p_delivery_address jsonb, p_items jsonb, p_coupon_code text default null, p_idempotency_key text default null
) returns jsonb language plpgsql security definer set search_path=public,extensions
as $$
declare
 v_order public.orders%rowtype; v_item jsonb; v_product public.products%rowtype; v_menu public.menu_items%rowtype;
 v_variant public.product_variants%rowtype; v_product_id uuid; v_menu_id uuid; v_variant_id uuid; v_qty integer;
 v_unit numeric(10,2); v_subtotal numeric(10,2):=0; v_discount numeric(10,2):=0; v_coupon public.coupons%rowtype;
begin
 if p_idempotency_key is not null then
   select * into v_order from public.orders where idempotency_key=p_idempotency_key;
   if found then return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'total_sar',v_order.total_sar,'status',v_order.status); end if;
 end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Invalid items'; end if;
 for v_item in select value from jsonb_array_elements(p_items) loop
   v_qty := (v_item->>'quantity')::integer;
   if v_qty<1 or v_qty>50 then raise exception 'Invalid quantity'; end if;
   v_menu_id := nullif(v_item->>'menu_item_id','')::uuid; v_variant_id := nullif(v_item->>'variant_id','')::uuid;
   if v_menu_id is not null then
     select * into v_menu from public.menu_items where id=v_menu_id and active=true for update;
     if not found then raise exception 'Menu item unavailable'; end if;
     v_unit:=v_menu.price_sar;
   else
     v_product_id := nullif(v_item->>'product_id','')::uuid;
     if v_product_id is null then raise exception 'Cart item is invalid'; end if;
     select * into v_product from public.products where id=v_product_id and active=true for update;
     if not found then raise exception 'Product unavailable'; end if;
     v_unit:=v_product.price_sar;
     if v_variant_id is not null then
       select * into v_variant from public.product_variants where id=v_variant_id and product_id=v_product.id and active=true for update;
       if not found or v_variant.stock_quantity<v_qty then raise exception 'Variant unavailable or out of stock'; end if;
       v_unit:=v_unit+v_variant.price_delta_sar;
       update public.product_variants set stock_quantity=stock_quantity-v_qty where id=v_variant.id;
     elsif v_product.track_stock then
       if v_product.stock_quantity<v_qty then raise exception 'Insufficient stock for %',v_product.name_en; end if;
       update public.products set stock_quantity=stock_quantity-v_qty,updated_at=now() where id=v_product.id;
     end if;
   end if;
   v_subtotal:=v_subtotal+v_unit*v_qty;
 end loop;
 if nullif(trim(p_coupon_code),'') is not null then
   select * into v_coupon from public.coupons where upper(code)=upper(trim(p_coupon_code)) and active=true
     and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>=now()) for update;
   if not found then raise exception 'Coupon is invalid or expired'; end if;
   if v_subtotal<v_coupon.minimum_sar then raise exception 'Order does not meet coupon minimum'; end if;
   if v_coupon.usage_limit is not null and v_coupon.used_count>=v_coupon.usage_limit then raise exception 'Coupon usage limit reached'; end if;
   v_discount:=case when v_coupon.discount_type='percent' then round(v_subtotal*v_coupon.discount_value/100,2) else least(v_coupon.discount_value,v_subtotal) end;
 end if;
 insert into public.orders(customer_id,guest_name,guest_email,guest_phone,delivery_address,status,subtotal_sar,discount_sar,total_sar,coupon_id,payment_method,payment_status,idempotency_key)
 values(p_customer_id,nullif(trim(p_guest_name),''),nullif(trim(p_guest_email),''),trim(p_guest_phone),p_delivery_address,'pending',v_subtotal,v_discount,v_subtotal-v_discount,v_coupon.id,'cash_on_delivery','unpaid',p_idempotency_key) returning * into v_order;
 if v_coupon.id is not null then update public.coupons set used_count=used_count+1 where id=v_coupon.id; end if;
 for v_item in select value from jsonb_array_elements(p_items) loop
   v_qty:=(v_item->>'quantity')::integer;v_menu_id:=nullif(v_item->>'menu_item_id','')::uuid;v_variant_id:=nullif(v_item->>'variant_id','')::uuid;
   if v_menu_id is not null then
     select * into v_menu from public.menu_items where id=v_menu_id;v_unit:=v_menu.price_sar;
     insert into public.order_items(order_id,menu_item_id,product_name,quantity,unit_price_sar,line_total_sar)
     values(v_order.id,v_menu.id,jsonb_build_object('en',v_menu.name_en,'ar',v_menu.name_ar),v_qty,v_unit,v_unit*v_qty);
   else
     v_product_id:=(v_item->>'product_id')::uuid;select * into v_product from public.products where id=v_product_id;v_unit:=v_product.price_sar;v_variant:=null;
     if v_variant_id is not null then select * into v_variant from public.product_variants where id=v_variant_id;v_unit:=v_unit+v_variant.price_delta_sar; end if;
     insert into public.order_items(order_id,product_id,product_name,variant_id,sku,quantity,unit_price_sar,line_total_sar)
     values(v_order.id,v_product.id,jsonb_build_object('en',v_product.name_en,'ar',v_product.name_ar),v_variant_id,coalesce(v_variant.sku,v_product.sku),v_qty,v_unit,v_unit*v_qty);
   end if;
 end loop;
 return jsonb_build_object('id',v_order.id,'order_number',v_order.order_number,'total_sar',v_order.total_sar,'status',v_order.status,'created_at',v_order.created_at);
end $$;
revoke all on function public.create_order_secure(uuid,text,text,text,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.create_order_secure(uuid,text,text,text,jsonb,jsonb,text,text) to service_role;
insert into public.coupons(code,discount_type,discount_value,active)
values('PLAY10','percent',10,true)
on conflict(code) do nothing;

create table public.party_requests (
 id uuid primary key default gen_random_uuid(), reference text unique not null default ('PTY-'||upper(substr(encode(gen_random_bytes(6),'hex'),1,8))),
 customer_id uuid references public.profiles(id) on delete set null, guest_name text not null, guest_phone text not null,
 guest_email text, requested_date date not null, child_count integer not null check(child_count between 1 and 50),
 notes text not null default '', status public.booking_status not null default 'pending',
 estimated_total_sar numeric(10,2) not null default 299 check(estimated_total_sar>=0), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.party_requests enable row level security;
create policy "party requests owner staff read" on public.party_requests for select using(customer_id=auth.uid() or public.is_staff());
create policy "party requests manager update" on public.party_requests for update using(public.can_manage()) with check(public.can_manage());

-- Public party-request intake is server mediated, and the request is explicitly unpaid.
create or replace function public.staff_update_booking_status(p_reference text,p_status public.booking_status)
returns boolean language plpgsql security definer set search_path=public
as $$ declare r public.app_role; begin
 r:=public.current_role(); if r not in ('admin','manager','staff') then raise exception 'Forbidden'; end if;
 update public.bookings set status=p_status,updated_at=now() where reference=p_reference;
 if not found then update public.party_requests set status=p_status,updated_at=now() where reference=p_reference; end if;
 if not found then raise exception 'Booking not found'; end if;
 insert into public.audit_log(actor_id,action,table_name,record_id) values(auth.uid(),'status:'||p_status,'bookings',p_reference);
 return true;
end $$;
revoke all on function public.staff_update_booking_status(text,public.booking_status) from public,anon;
grant execute on function public.staff_update_booking_status(text,public.booking_status) to authenticated;
insert into public.site_settings(key,value) values('booking_open','{"enabled":true}'::jsonb)
on conflict(key) do nothing;
alter table public.bookings add column if not exists checked_in_at timestamptz;

-- Public brand/product imagery bucket (uploads restricted to logged-in managers/admins).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('funplace-media','funplace-media',true,2097152,array['image/png','image/jpeg','image/webp'])
on conflict(id) do update set public=true,file_size_limit=2097152,allowed_mime_types=array['image/png','image/jpeg','image/webp'];
create policy "funplace media public read" on storage.objects for select using(bucket_id='funplace-media');
create policy "funplace media manager upload" on storage.objects for insert with check(bucket_id='funplace-media' and public.can_manage());
create policy "funplace media manager update" on storage.objects for update using(bucket_id='funplace-media' and public.can_manage()) with check(bucket_id='funplace-media' and public.can_manage());
create policy "funplace media manager delete" on storage.objects for delete using(bucket_id='funplace-media' and public.can_manage());
