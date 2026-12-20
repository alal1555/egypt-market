-- Hide seller_phone from direct table reads.
-- Run AFTER the app version that stops selecting seller_phone is deployed.
-- Running this while production still uses select=* will break listing queries.
-- INSERT/UPDATE ... RETURNING * also fails after this revoke. Posting must request
-- only granted columns, e.g. POST /rest/v1/ads?select=id.

revoke select on table public.ads from anon, authenticated;

grant select (
  id,
  user_id,
  title,
  price,
  location,
  description,
  category_slug,
  attributes,
  images,
  status,
  created_at,
  expires_at,
  marked_sold_at,
  view_count,
  moderation_note,
  moderation_note_at,
  listing_type,
  auction_bid_increment,
  auction_reserve_price,
  auction_duration_hours,
  auction_ends_at,
  auction_status,
  auction_current_bid,
  auction_winner_id,
  auction_bid_count,
  auction_verification_code
) on table public.ads to anon, authenticated;

create or replace function public.get_ad_seller_phone(p_ad_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text;
  v_owner uuid;
  v_status text;
  v_sold timestamptz;
  v_expires timestamptz;
begin
  if auth.uid() is null then
    raise exception 'login_required';
  end if;

  select seller_phone, user_id, status, marked_sold_at, expires_at
    into v_phone, v_owner, v_status, v_sold, v_expires
  from public.ads
  where id = p_ad_id;

  if not found then
    return null;
  end if;

  if v_owner = auth.uid() or public.is_admin() then
    return v_phone;
  end if;

  if v_status = 'active'
     and v_sold is null
     and (v_expires is null or v_expires > now()) then
    return v_phone;
  end if;

  return null;
end;
$$;

revoke all on function public.get_ad_seller_phone(uuid) from public;
grant execute on function public.get_ad_seller_phone(uuid) to authenticated;
