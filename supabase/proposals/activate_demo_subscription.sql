-- Demo plan activation. The catalog matches src/data/subscriptionPlans.js.
-- No payment is collected. Existing subscription history is retained.
create or replace function public.trackreview_activate_demo_subscription(
  p_plan_id text, p_request_key uuid
) returns uuid
language plpgsql
volatile
as $$
declare
  v_user uuid := auth.uid();
  v_plan record;
  v_active public.subscriptions;
  v_previous public.credit_transactions;
  v_rank integer;
  v_id uuid;
  v_now timestamptz := now();
  v_key text := 'demo-plan:' || p_request_key::text;
begin
  select * into v_plan from (values
    ('artist_free', 'artist', 'هنرمند رایگان', 0, 0, 0),
    ('artist_starter', 'artist', 'هنرمند شروع', 249000, 1, 1),
    ('artist_pro', 'artist', 'هنرمند حرفه‌ای', 499000, 3, 2),
    ('artist_studio', 'artist', 'هنرمند استودیو', 899000, 6, 3),
    ('expert_free', 'expert', 'متخصص رایگان', 0, 0, 0),
    ('expert_pro', 'expert', 'متخصص حرفه‌ای', 199000, 0, 1),
    ('expert_studio', 'expert', 'متخصص استودیو', 399000, 0, 2)
  ) as catalog(id, role, name, price, credits, rank)
  where id = p_plan_id;
  if not found or p_request_key is null or v_user is null then
    raise exception 'Invalid demo plan request';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = v_user and account_status = 'active'
      and v_plan.role = any(available_roles)
  ) then raise exception 'Workspace unavailable'; end if;

  -- Serialize activations for this user and role.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':' || v_plan.role, 0));
  select * into v_previous from public.credit_transactions where idempotency_key = v_key;
  if found then
    if v_previous.user_id <> v_user or v_previous.role is distinct from v_plan.role
      or v_previous.plan_id is distinct from p_plan_id or v_previous.subscription is null then
      raise exception 'Demo request conflict';
    end if;
    return v_previous.subscription;
  end if;

  select * into v_active from public.subscriptions
    where user_id = v_user and role = v_plan.role and status = 'active'
    for update;
  if found then
    if v_active.expires_at is null or v_active.expires_at <= v_now then
      update public.subscriptions set status = 'expired', updated = v_now where id = v_active.id;
    else
      -- Ensuring the free plan never replaces an existing paid plan.
      if v_plan.rank = 0 then return v_active.id; end if;
      v_rank := case v_active.plan_id
        when 'artist_free' then 0 when 'expert_free' then 0
        when 'artist_starter' then 1 when 'expert_pro' then 1
        when 'artist_pro' then 2 when 'expert_studio' then 2
        when 'artist_studio' then 3 else null end;
      if v_rank is null then raise exception 'Unknown current plan'; end if;
      if v_plan.rank <= v_rank then raise exception 'Only upgrades are available'; end if;
      update public.subscriptions set status = 'cancelled', updated = v_now where id = v_active.id;
    end if;
  end if;

  insert into public.subscriptions (
    user_id, role, plan_id, plan_name, status, credits_total, credits_remaining,
    monthly_project_credits, price_toman, started_at, expires_at, is_demo
  ) values (
    v_user, v_plan.role, v_plan.id, v_plan.name, 'active', v_plan.credits, v_plan.credits,
    v_plan.credits, v_plan.price, v_now, v_now + interval '30 days', true
  ) returning id into v_id;

  insert into public.credit_transactions (
    user_id, subscription, type, amount, description, idempotency_key,
    role, plan_id, amount_toman, is_demo
  ) values (
    v_user, v_id, 'allocation', v_plan.credits,
    case when v_plan.rank = 0 then 'فعال‌سازی پلن رایگان' else 'پرداخت آزمایشی پلن ' || v_plan.name end,
    v_key, v_plan.role, v_plan.id, v_plan.price, true
  );
  return v_id;
end;
$$;
