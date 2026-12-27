-- CHAT -Pay only. Apply to a NEW Supabase project, not the existing FUN PLACE project.
-- No card numbers, CVV, Twilio auth tokens or Stripe secret keys are stored here.
create extension if not exists pgcrypto;

create table public.chatpay_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance_minor bigint not null default 0 check (balance_minor >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chatpay_call_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null unique,
  provider_call_sid text unique,
  to_e164 text not null,
  from_e164 text not null,
  amount_minor integer not null check (amount_minor > 0),
  status text not null check (status in ('authorized', 'queued', 'completed', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chatpay_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null unique,
  provider_session_id text unique,
  provider_payment_intent_id text,
  kind text not null check (kind in ('wallet_topup', 'package')),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null default 'usd' check (currency = 'usd'),
  status text not null check (status in ('pending', 'processing', 'succeeded', 'failed')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chatpay_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reference text not null unique,
  kind text not null check (kind in ('call', 'call_refund', 'payment')),
  amount_minor bigint not null,
  balance_after_minor bigint not null,
  status text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index chatpay_calls_user_created_idx on public.chatpay_call_records(user_id, created_at desc);
create index chatpay_payments_user_created_idx on public.chatpay_payments(user_id, created_at desc);
create index chatpay_ledger_user_created_idx on public.chatpay_ledger(user_id, created_at desc);

alter table public.chatpay_wallets enable row level security;
alter table public.chatpay_call_records enable row level security;
alter table public.chatpay_payments enable row level security;
alter table public.chatpay_ledger enable row level security;

-- Clients can read only their own records. All writes go through the service-role RPCs below.
create policy "chatpay wallet own read" on public.chatpay_wallets for select to authenticated using (auth.uid() = user_id);
create policy "chatpay calls own read" on public.chatpay_call_records for select to authenticated using (auth.uid() = user_id);
create policy "chatpay payments own read" on public.chatpay_payments for select to authenticated using (auth.uid() = user_id);
create policy "chatpay ledger own read" on public.chatpay_ledger for select to authenticated using (auth.uid() = user_id);

revoke insert, update, delete on public.chatpay_wallets, public.chatpay_call_records, public.chatpay_payments, public.chatpay_ledger from anon, authenticated;
grant select on public.chatpay_wallets, public.chatpay_call_records, public.chatpay_payments, public.chatpay_ledger to authenticated;
grant all on public.chatpay_wallets, public.chatpay_call_records, public.chatpay_payments, public.chatpay_ledger to service_role;

-- Authorize and debit a call atomically. The service role calls this only after
-- verifying the user's Supabase access token and the server-side destination rate.
create or replace function public.chatpay_authorize_call(
  p_user_id uuid,
  p_idempotency_key text,
  p_to_e164 text,
  p_from_e164 text,
  p_amount_minor integer
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_call public.chatpay_call_records%rowtype;
  v_balance bigint;
begin
  if p_user_id is null or p_idempotency_key is null or length(p_idempotency_key) < 8
     or p_to_e164 is null or p_from_e164 is null or p_amount_minor is null or p_amount_minor <= 0 then
    raise exception 'invalid_call_request';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_idempotency_key));
  select * into v_call from public.chatpay_call_records where idempotency_key = p_idempotency_key;
  if found then
    if v_call.user_id <> p_user_id then raise exception 'idempotency_conflict'; end if;
    return jsonb_build_object(
      'call_id', v_call.id, 'status', v_call.status, 'provider_call_sid', v_call.provider_call_sid,
      'balance_after_minor', coalesce((select balance_minor from public.chatpay_wallets where user_id = p_user_id), 0),
      'created', false
    );
  end if;

  insert into public.chatpay_wallets(user_id) values (p_user_id) on conflict (user_id) do nothing;
  select balance_minor into v_balance from public.chatpay_wallets where user_id = p_user_id for update;
  if v_balance < p_amount_minor then raise exception 'insufficient_funds'; end if;
  update public.chatpay_wallets
    set balance_minor = balance_minor - p_amount_minor, updated_at = now()
    where user_id = p_user_id returning balance_minor into v_balance;

  insert into public.chatpay_call_records(user_id, idempotency_key, to_e164, from_e164, amount_minor, status)
    values (p_user_id, p_idempotency_key, p_to_e164, p_from_e164, p_amount_minor, 'authorized')
    returning * into v_call;
  insert into public.chatpay_ledger(user_id, reference, kind, amount_minor, balance_after_minor, status, metadata)
    values (p_user_id, 'call:' || p_idempotency_key, 'call', -p_amount_minor, v_balance, 'pending',
      jsonb_build_object('destination', p_to_e164));

  return jsonb_build_object(
    'call_id', v_call.id, 'status', v_call.status, 'provider_call_sid', null,
    'balance_after_minor', v_balance, 'created', true
  );
end;
$$;

-- Complete or fail a call. A refund is allowed only for an explicit provider rejection;
-- ambiguous network outcomes remain flagged for reconciliation instead of auto-refunding.
create or replace function public.chatpay_settle_call(
  p_user_id uuid,
  p_idempotency_key text,
  p_provider_call_sid text,
  p_status text,
  p_refund boolean default false
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_call public.chatpay_call_records%rowtype;
  v_balance bigint;
  v_next_status text;
begin
  if p_user_id is null or p_idempotency_key is null or p_status not in ('authorized', 'queued', 'completed', 'failed', 'refunded') then
    raise exception 'invalid_call_settlement';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_idempotency_key));
  select * into v_call from public.chatpay_call_records
    where user_id = p_user_id and idempotency_key = p_idempotency_key for update;
  if not found then raise exception 'call_not_found'; end if;
  if v_call.status in ('completed', 'refunded') then
    return jsonb_build_object('call_id', v_call.id, 'status', v_call.status,
      'provider_call_sid', v_call.provider_call_sid,
      'balance_after_minor', coalesce((select balance_minor from public.chatpay_wallets where user_id = p_user_id), 0));
  end if;

  v_next_status := case p_status
    when 'failed' then case when p_refund then 'refunded' else 'failed' end
    when 'refunded' then 'refunded'
    else p_status
  end;

  if v_next_status = 'refunded' and v_call.status in ('authorized', 'queued') then
    insert into public.chatpay_wallets(user_id) values (p_user_id) on conflict (user_id) do nothing;
    select balance_minor into v_balance from public.chatpay_wallets where user_id = p_user_id for update;
    update public.chatpay_wallets set balance_minor = balance_minor + v_call.amount_minor, updated_at = now()
      where user_id = p_user_id returning balance_minor into v_balance;
    insert into public.chatpay_ledger(user_id, reference, kind, amount_minor, balance_after_minor, status, metadata)
      values (p_user_id, 'call-refund:' || p_idempotency_key, 'call_refund', v_call.amount_minor, v_balance, 'completed',
        jsonb_build_object('reason', 'provider_rejection'));
  else
    select balance_minor into v_balance from public.chatpay_wallets where user_id = p_user_id;
  end if;

  update public.chatpay_call_records
    set provider_call_sid = coalesce(p_provider_call_sid, provider_call_sid), status = v_next_status, updated_at = now()
    where id = v_call.id;
  update public.chatpay_ledger set status = case when v_next_status = 'refunded' then 'refunded' else v_next_status end
    where reference = 'call:' || p_idempotency_key;

  return jsonb_build_object('call_id', v_call.id, 'status', v_next_status,
    'provider_call_sid', coalesce(p_provider_call_sid, v_call.provider_call_sid), 'balance_after_minor', v_balance);
end;
$$;

create or replace function public.chatpay_create_payment(
  p_user_id uuid,
  p_idempotency_key text,
  p_kind text,
  p_amount_minor integer,
  p_currency text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_payment public.chatpay_payments%rowtype;
begin
  if p_user_id is null or p_idempotency_key is null or length(p_idempotency_key) < 8
     or p_kind not in ('wallet_topup', 'package') or p_amount_minor is null or p_amount_minor <= 0
     or p_currency <> 'usd' then
    raise exception 'invalid_payment_request';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_idempotency_key));
  select * into v_payment from public.chatpay_payments where idempotency_key = p_idempotency_key;
  if found then
    if v_payment.user_id <> p_user_id then raise exception 'idempotency_conflict'; end if;
    return jsonb_build_object('id', v_payment.id, 'status', v_payment.status,
      'provider_session_id', v_payment.provider_session_id, 'created', false);
  end if;
  insert into public.chatpay_payments(user_id, idempotency_key, kind, amount_minor, currency)
    values (p_user_id, p_idempotency_key, p_kind, p_amount_minor, p_currency)
    returning * into v_payment;
  return jsonb_build_object('id', v_payment.id, 'status', v_payment.status,
    'provider_session_id', null, 'created', true);
end;
$$;

create or replace function public.chatpay_attach_payment(p_payment_id uuid, p_provider_session_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_payment public.chatpay_payments%rowtype;
begin
  if p_payment_id is null or p_provider_session_id is null then raise exception 'invalid_payment_attachment'; end if;
  update public.chatpay_payments set provider_session_id = p_provider_session_id, updated_at = now()
    where id = p_payment_id and provider_session_id is null returning * into v_payment;
  if not found then raise exception 'payment_attachment_conflict'; end if;
  return jsonb_build_object('id', v_payment.id, 'status', v_payment.status, 'provider_session_id', v_payment.provider_session_id);
end;
$$;

create or replace function public.chatpay_fail_payment(p_payment_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_payment public.chatpay_payments%rowtype;
begin
  if p_payment_id is null then raise exception 'invalid_payment'; end if;
  update public.chatpay_payments
    set status = 'failed', metadata = metadata || jsonb_build_object('failure_reason', left(coalesce(p_reason, 'unknown'), 200)), updated_at = now()
    where id = p_payment_id and status = 'pending' returning * into v_payment;
  if not found then
    select * into v_payment from public.chatpay_payments where id = p_payment_id;
  end if;
  if not found then raise exception 'payment_not_found'; end if;
  return jsonb_build_object('id', v_payment.id, 'status', v_payment.status);
end;
$$;

-- Stripe's signed webhook calls this function. The session ID, not browser metadata,
-- determines the payment and user. A successful payment credits the wallet exactly once.
create or replace function public.chatpay_complete_payment(
  p_provider_session_id text,
  p_provider_payment_intent_id text,
  p_status text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_payment public.chatpay_payments%rowtype;
  v_balance bigint;
begin
  if p_provider_session_id is null or p_status not in ('processing', 'succeeded', 'failed') then
    raise exception 'invalid_payment_settlement';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_provider_session_id));
  select * into v_payment from public.chatpay_payments where provider_session_id = p_provider_session_id for update;
  if not found then raise exception 'payment_not_found'; end if;
  if v_payment.status in ('succeeded', 'failed') then
    return jsonb_build_object('id', v_payment.id, 'status', v_payment.status,
      'balance_after_minor', coalesce((select balance_minor from public.chatpay_wallets where user_id = v_payment.user_id), 0));
  end if;

  if p_status = 'succeeded' then
    insert into public.chatpay_wallets(user_id) values (v_payment.user_id) on conflict (user_id) do nothing;
    select balance_minor into v_balance from public.chatpay_wallets where user_id = v_payment.user_id for update;
    update public.chatpay_wallets set balance_minor = balance_minor + v_payment.amount_minor, updated_at = now()
      where user_id = v_payment.user_id returning balance_minor into v_balance;
    update public.chatpay_payments set status = 'succeeded',
      provider_payment_intent_id = coalesce(p_provider_payment_intent_id, provider_payment_intent_id), updated_at = now()
      where id = v_payment.id;
    insert into public.chatpay_ledger(user_id, reference, kind, amount_minor, balance_after_minor, status, metadata)
      values (v_payment.user_id, 'payment:' || p_provider_session_id, 'payment', v_payment.amount_minor, v_balance, 'completed',
        jsonb_build_object('provider_session_id', p_provider_session_id)) on conflict (reference) do nothing;
  elsif p_status = 'failed' then
    update public.chatpay_payments set status = 'failed', updated_at = now() where id = v_payment.id;
    select balance_minor into v_balance from public.chatpay_wallets where user_id = v_payment.user_id;
  else
    update public.chatpay_payments set status = 'processing', updated_at = now() where id = v_payment.id;
    select balance_minor into v_balance from public.chatpay_wallets where user_id = v_payment.user_id;
  end if;

  return jsonb_build_object('id', v_payment.id, 'status', p_status, 'balance_after_minor', coalesce(v_balance, 0));
end;
$$;

revoke all on function public.chatpay_authorize_call(uuid, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.chatpay_settle_call(uuid, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.chatpay_create_payment(uuid, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.chatpay_attach_payment(uuid, text) from public, anon, authenticated;
revoke all on function public.chatpay_fail_payment(uuid, text) from public, anon, authenticated;
revoke all on function public.chatpay_complete_payment(text, text, text) from public, anon, authenticated;
grant execute on function public.chatpay_authorize_call(uuid, text, text, text, integer) to service_role;
grant execute on function public.chatpay_settle_call(uuid, text, text, text, boolean) to service_role;
grant execute on function public.chatpay_create_payment(uuid, text, text, integer, text) to service_role;
grant execute on function public.chatpay_attach_payment(uuid, text) to service_role;
grant execute on function public.chatpay_fail_payment(uuid, text) to service_role;
grant execute on function public.chatpay_complete_payment(text, text, text) to service_role;
