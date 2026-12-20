/** Columns safe to return on public listing queries. seller_phone is intentionally omitted. */
export const PUBLIC_AD_SELECT =
  "id,user_id,title,price,location,description,category_slug,attributes,images,status,created_at,expires_at,marked_sold_at,view_count,listing_type,auction_bid_increment,auction_reserve_price,auction_duration_hours,auction_ends_at,auction_status,auction_current_bid,auction_winner_id,auction_bid_count";

export const PUBLIC_AD_SELECT_REST = PUBLIC_AD_SELECT;
