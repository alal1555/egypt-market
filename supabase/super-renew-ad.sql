-- Super admin: extend any active listing's visibility without charging the seller's wallet.
-- Run once in Supabase SQL Editor (after schema.sql / is_super(), ad-expiry.sql, auction.sql).

create or replace function public.super_renew_ad(
  p_ad_id uuid,
  p_live_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ad public.ads%rowtype;
  v_hours int;
  v_new_ends timestamptz;
  v_new_expires timestamptz;
begin
  if not public.is_super() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_live_days is null or p_live_days < 1 or p_live_days > 365 then
    return jsonb_build_object('ok', false, 'error', 'invalid_live_days');
  end if;

  select * into v_ad from public.ads where id = p_ad_id for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'ad_not_found');
  end if;

  if v_ad.status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'ad_not_active');
  end if;

  if coalesce(v_ad.listing_type, 'fixed') = 'auction'
     and v_ad.auction_status = 'live'
     and v_ad.auction_ends_at is not null
  then
    v_hours := coalesce(v_ad.auction_duration_hours, 24);
    if v_hours not in (12, 24, 48, 72) then
      v_hours := 24;
    end if;
    v_new_ends := greatest(v_ad.auction_ends_at, now()) + (v_hours * interval '1 hour');
    update public.ads
    set
      auction_ends_at = v_new_ends,
      expires_at = v_new_ends
    where id = p_ad_id;

    return jsonb_build_object(
      'ok', true,
      'expires_at', v_new_ends,
      'auction_ends_at', v_new_ends
    );
  end if;

  v_new_expires := greatest(coalesce(v_ad.expires_at, now()), now())
    + (p_live_days || ' days')::interval;

  update public.ads
  set expires_at = v_new_expires
  where id = p_ad_id;

  return jsonb_build_object(
    'ok', true,
    'expires_at', v_new_expires
  );
end;
$$;

revoke all on function public.super_renew_ad(uuid, integer) from public;
grant execute on function public.super_renew_ad(uuid, integer) to authenticated;

notify pgrst, 'reload schema';
