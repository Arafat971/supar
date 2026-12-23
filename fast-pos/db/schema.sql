-- FAST POS online database (Supabase / PostgreSQL). Run once on a project made only for FAST POS.
-- Every table has row level security and no policy, so nobody can read or write a table directly.
-- The functions at the bottom are the only way in, and each one first checks who is asking:
--   shop owner  signed in with email       auth.uid()
--   till        a random key made when the device was linked; only its hash is stored here
--   platform    a row in platform_admins

create table public.platform (
  id boolean primary key default true check (id),
  price_month integer not null default 0 check (price_month >= 0),  -- halalas; 0 = not set yet
  price_year integer not null default 0 check (price_year >= 0),
  trial_days integer not null default 14 check (trial_days between 0 and 365),
  contact text not null default ''
);
insert into public.platform default values;

create table public.platform_admins (user_id uuid primary key references auth.users on delete cascade);

create table public.shops (
  id uuid primary key,
  owner uuid not null references auth.users on delete restrict,
  name text not null check (length(name) between 1 and 80),
  plan text not null default 'trial' check (plan in ('trial', 'paid')),
  ends_at timestamptz not null,
  blocked boolean not null default false,
  seq bigint not null default 0,       -- goes up by one with every changed record
  tills integer not null default 0,    -- last till number given out; never reused
  created_at timestamptz not null default now()
);
create index on public.shops (owner);

create table public.tills (
  shop_id uuid not null references public.shops on delete cascade,
  n integer not null,
  key_hash text not null unique,
  label text not null default '',
  linked_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (shop_id, n)
);

-- One row for each product, sale, customer and so on, as the app keeps it on the device.
create table public.records (
  shop_id uuid not null references public.shops on delete cascade,
  store text not null check (store in ('meta', 'products', 'customers', 'sales', 'returns', 'purchases', 'expenses', 'registers', 'staff', 'suppliers', 'counts', 'offers', 'zdocs')),
  id text not null check (length(id) between 1 and 80),
  v bigint not null,
  data jsonb,                          -- null = deleted
  till integer not null,
  at timestamptz not null default now(),
  primary key (shop_id, store, id)
);
create index on public.records (shop_id, v);

create table public.payments (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.shops on delete cascade,
  months integer not null,
  amount integer not null default 0,
  note text not null default '',
  ends_at timestamptz not null,
  by_user uuid not null,
  at timestamptz not null default now()
);
create index on public.payments (shop_id);

alter table public.platform enable row level security;
alter table public.platform_admins enable row level security;
alter table public.shops enable row level security;
alter table public.tills enable row level security;
alter table public.records enable row level security;
alter table public.payments enable row level security;
revoke all on public.platform, public.platform_admins, public.shops, public.tills, public.records, public.payments from anon, authenticated;

/* ---------- helpers: not callable from outside ---------- */
create function public.fp_hash(k text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(k, 'UTF8')), 'hex') $$;
create function public.fp_ms(t timestamptz) returns bigint language sql immutable set search_path = '' as $$ select floor(extract(epoch from t) * 1000)::bigint $$;
create function public.fp_user() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign_in' using errcode = '28000'; end if;
  return auth.uid();
end $$;
create function public.fp_admin() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.platform_admins where user_id = auth.uid()) then raise exception 'not_admin' using errcode = '42501'; end if;
  return auth.uid();
end $$;
create function public.fp_owned(s uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shops where id = s and owner = public.fp_user()) then raise exception 'not_yours' using errcode = '42501'; end if;
end $$;
create function public.fp_state(s public.shops) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'plan', s.plan, 'ends', public.fp_ms(s.ends_at), 'blocked', s.blocked, 'now', public.fp_ms(now()),
    'open', not s.blocked and now() < s.ends_at + interval '3 days') $$;

/* ---------- everyone ---------- */
create function public.platform_info() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('month', price_month, 'year', price_year, 'trial', trial_days, 'contact', contact) from public.platform $$;

/* ---------- shop owner ---------- */
create function public.my_account() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.fp_user();
begin
  return jsonb_build_object('admin', exists (select 1 from public.platform_admins where user_id = u), 'platform', public.platform_info(),
    'shops', coalesce((select jsonb_agg(public.fp_state(s) || jsonb_build_object('id', s.id, 'tills', coalesce((select jsonb_agg(jsonb_build_object('n', t.n, 'label', t.label, 'seen', public.fp_ms(t.seen_at)) order by t.n)
      from public.tills t where t.shop_id = s.id and t.removed_at is null), '[]'::jsonb)) order by s.created_at) from public.shops s where s.owner = u), '[]'::jsonb));
end $$;

-- The app chooses the id, so a repeated request after a lost answer does not make a second shop.
create function public.create_shop(shop uuid, shop_name text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.fp_user(); have integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(u::text, 0));
  if exists (select 1 from public.shops where id = shop and owner = u) then return; end if;
  select count(*) into have from public.shops where owner = u;
  if have >= 10 then raise exception 'too_many_shops'; end if;
  -- One free trial for each account. Later shops start when they are paid for.
  insert into public.shops (id, owner, name, ends_at) select shop, u, left(trim(shop_name), 80), now() + case when have = 0 then make_interval(days => trial_days) else interval '0' end from public.platform;
end $$;

create function public.link_till(shop uuid, label text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); num integer; s public.shops;
begin
  perform public.fp_owned(shop);
  update public.shops set tills = tills + 1 where id = shop returning * into s; num := s.tills;
  insert into public.tills (shop_id, n, key_hash, label) values (shop, num, public.fp_hash(k), left(coalesce(label, ''), 60));
  return public.fp_state(s) || jsonb_build_object('key', k, 'till', num);
end $$;

create function public.remove_till(shop uuid, num integer) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.fp_owned(shop);
  update public.tills set removed_at = now() where shop_id = shop and n = num and removed_at is null;
end $$;

/* ---------- a linked till ---------- */
create function public.fp_till(k text) returns public.tills language plpgsql security definer set search_path = '' as $$
declare t public.tills;
begin
  update public.tills set seen_at = now() where key_hash = public.fp_hash(k) and removed_at is null returning * into t;
  if t.shop_id is null then raise exception 'removed' using errcode = '28000'; end if;
  return t;
end $$;

-- Records changed after `since`, oldest change first, about 2 MB at a time. Signed e-invoices are only kept, not sent to other tills.
create function public.till_pull(till_key text, since bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.tills := public.fp_till(till_key); s public.shops; got jsonb; upto bigint;
begin
  select * into s from public.shops where id = t.shop_id for share;
  if s.blocked then return public.fp_state(s) || jsonb_build_object('rows', '[]'::jsonb, 'seq', since, 'more', false); end if;
  with a as (select r.store, r.id, r.v, r.data, sum(coalesce(pg_column_size(r.data), 0)) over (order by r.v) as size from (select * from public.records r where r.shop_id = t.shop_id and r.v > since and r.store <> 'zdocs' order by r.v limit 500) r),
    b as (select * from a where size <= 2000000 or v = (select min(v) from a))
  select coalesce(jsonb_agg(jsonb_build_object('store', store, 'id', id, 'data', data, 'del', data is null) order by v), '[]'::jsonb), max(v) into got, upto from b;
  if upto is null or not exists (select 1 from public.records r where r.shop_id = t.shop_id and r.v > upto and r.store <> 'zdocs') then upto := s.seq; end if;
  return public.fp_state(s) || jsonb_build_object('rows', got, 'seq', upto, 'more', upto < s.seq);
end $$;

-- Accepted only when the till has already seen everything, so a change from another till is never overwritten unseen.
create function public.till_push(till_key text, since bigint, changes jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.tills := public.fp_till(till_key); s public.shops; c jsonb; n bigint;
begin
  select * into s from public.shops where id = t.shop_id for update;
  if not (public.fp_state(s) ->> 'open')::boolean then return public.fp_state(s) || jsonb_build_object('refused', true); end if;
  if s.seq <> since then return public.fp_state(s) || jsonb_build_object('retry', true); end if;
  if jsonb_typeof(changes) <> 'array' or jsonb_array_length(changes) > 500 or pg_column_size(changes) > 8000000 then raise exception 'too_much'; end if;
  n := s.seq;
  for c in select * from jsonb_array_elements(changes) loop
    n := n + 1;
    if jsonb_typeof(c -> 'data') = 'object' and (c -> 'data' ->> 'id') is distinct from (c ->> 'id') then raise exception 'bad_record'; end if;
    insert into public.records (shop_id, store, id, v, data, till) values (t.shop_id, c ->> 'store', c ->> 'id', n, nullif(c -> 'data', 'null'::jsonb), t.n)
      on conflict (shop_id, store, id) do update set v = excluded.v, data = excluded.data, till = excluded.till, at = now();
  end loop;
  update public.shops set seq = n, name = coalesce((select left(nullif(trim(x -> 'data' ->> 'name'), ''), 80) from jsonb_array_elements(changes) x where x ->> 'store' = 'meta' and x ->> 'id' = 'shop' limit 1), name) where id = s.id returning * into s;
  return public.fp_state(s) || jsonb_build_object('seq', n);
end $$;

/* ---------- platform admin ---------- */
create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.fp_admin();
  return jsonb_build_object('platform', public.platform_info(), 'paid_30', (select coalesce(sum(amount), 0) from public.payments where at > now() - interval '30 days'),
    'bytes', pg_database_size(current_database()),
    'shops', coalesce((select jsonb_agg(public.fp_state(s) || jsonb_build_object('id', s.id, 'email', (select u.email from auth.users u where u.id = s.owner), 'created', public.fp_ms(s.created_at),
        'tills', (select count(*) from public.tills t where t.shop_id = s.id and t.removed_at is null), 'seen', (select public.fp_ms(max(t.seen_at)) from public.tills t where t.shop_id = s.id),
        'sales_30', (select count(*) from public.records r where r.shop_id = s.id and r.store = 'sales' and r.at > now() - interval '30 days' and r.data ->> 'type' = 'sale' and (r.data ->> 'ts')::bigint > public.fp_ms(now() - interval '30 days')),
        'payments', coalesce((select jsonb_agg(jsonb_build_object('at', public.fp_ms(p.at), 'months', p.months, 'amount', p.amount, 'note', p.note, 'ends', public.fp_ms(p.ends_at)) order by p.at desc) from public.payments p where p.shop_id = s.id), '[]'::jsonb))
      order by s.created_at desc) from public.shops s), '[]'::jsonb));
end $$;

create function public.admin_extend(shop uuid, add_months integer, paid integer, memo text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.fp_admin(); e timestamptz;
begin
  if add_months not between 1 and 36 or paid < 0 then raise exception 'bad_value'; end if;
  update public.shops set ends_at = greatest(ends_at, now()) + make_interval(months => add_months), plan = 'paid' where id = shop returning ends_at into e;
  if e is null then raise exception 'no_shop'; end if;
  insert into public.payments (shop_id, months, amount, note, ends_at, by_user) values (shop, add_months, paid, left(coalesce(memo, ''), 200), e, u);
end $$;

create function public.admin_shop(shop uuid, new_end timestamptz, is_blocked boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public.fp_admin(); old public.shops;
begin
  select * into old from public.shops where id = shop for update;
  if old.id is null then raise exception 'no_shop'; end if;
  update public.shops set ends_at = coalesce(new_end, ends_at), blocked = coalesce(is_blocked, blocked) where id = shop;
  if new_end is distinct from null and new_end <> old.ends_at then insert into public.payments (shop_id, months, note, ends_at, by_user) values (shop, 0, 'end date changed', new_end, u); end if;
end $$;

create function public.admin_platform(month integer, year integer, trial integer, contact_to text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.fp_admin();
  update public.platform set price_month = month, price_year = year, trial_days = trial, contact = left(trim(contact_to), 60) where id;
end $$;

/* ---------- who may call what ---------- */
revoke execute on function public.fp_hash(text), public.fp_ms(timestamptz), public.fp_user(), public.fp_admin(), public.fp_owned(uuid), public.fp_state(public.shops), public.fp_till(text),
  public.platform_info(), public.my_account(), public.create_shop(uuid, text), public.link_till(uuid, text), public.remove_till(uuid, integer), public.till_pull(text, bigint), public.till_push(text, bigint, jsonb),
  public.admin_overview(), public.admin_extend(uuid, integer, integer, text), public.admin_shop(uuid, timestamptz, boolean), public.admin_platform(integer, integer, integer, text) from public, anon, authenticated;
grant execute on function public.platform_info(), public.till_pull(text, bigint), public.till_push(text, bigint, jsonb) to anon, authenticated;
grant execute on function public.my_account(), public.create_shop(uuid, text), public.link_till(uuid, text), public.remove_till(uuid, integer),
  public.admin_overview(), public.admin_extend(uuid, integer, integer, text), public.admin_shop(uuid, timestamptz, boolean), public.admin_platform(integer, integer, integer, text) to authenticated;

-- After the owner of FAST POS has signed up in the app, make that account the platform admin:
--   insert into public.platform_admins select id from auth.users where email = 'owner@example.com';
