"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Heart, EyeOff, Clock, CheckCircle, MapPin, CalendarClock, Gavel } from "lucide-react"; 
import { supabase } from "@/lib/supabase";
import { getListingDisplayStatus, type ListingDisplayStatus } from "@/constants/adPricing";
import {
  formatAuctionCountdown,
  getDisplayPrice,
  isAuctionListing,
  isAuctionLive,
  type AuctionAdFields,
} from "@/constants/auction";
import { useTranslation } from "@/i18n/LocaleProvider";
import {
  formatAttributeValue,
  getAttributeLabelForKey,
  localizedAttributeLabel,
} from "@/i18n/catalog";
import SoldStampOverlay from "@/components/SoldStampOverlay";
import AdViewCount from "@/components/AdViewCount";
import ListingPhoto from "@/components/ListingPhoto";

interface AdProps extends AuctionAdFields {
  id: string;
  title: string;
  price: string;
  location: string;
  category: string;
  imageUrl?: string;
  specs?: Record<string, any>;
  makeName?: string | null;
  modelName?: string | null;
  postedDate?: string;
  currentUserId?: string | null; 
  status?: string; 
  expires_at?: string | null;
  marked_sold_at?: string | null;
  showStatus?: boolean;
  view_count?: number | null;
}

export default function AdCard({ 
  id, title, price, location, imageUrl, specs = {}, postedDate,
  makeName, modelName, currentUserId: propUserId, status = "active", expires_at, marked_sold_at,
  showStatus = false,
  view_count,
  category = "",
  listing_type,
  auction_current_bid,
  auction_bid_count,
  auction_ends_at,
  auction_status,
}: AdProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { t, locale } = useTranslation();

  const auction = isAuctionListing({ listing_type });
  const liveAuction = auction && isAuctionLive({ listing_type, auction_status, auction_ends_at });
  const displayAmount = auction
    ? getDisplayPrice({
        listing_type,
        price: Number(price),
        auction_current_bid: auction_current_bid ?? null,
      })
    : Number(price);

  useEffect(() => {
    if (!liveAuction || !auction_ends_at) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [liveAuction, auction_ends_at]);

  useEffect(() => {
    if (propUserId) { setUserId(propUserId); return; }
    async function fetchLocalUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) setUserId(session.user.id);
    }
    fetchLocalUser();
  }, [propUserId]);

  useEffect(() => {
    if (!userId) { setIsFavorited(false); return; }
    async function checkFavoriteStatus() {
      const { data } = await supabase.from("favorites").select("id").eq("user_id", userId).eq("ad_id", id).maybeSingle();
      setIsFavorited(!!data);
    }
    checkFavoriteStatus();
  }, [id, userId]);

  const handleFavoriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    let activeUserId = userId;
    if (!activeUserId) {
      const { data: { session } } = await supabase.auth.getSession();
      activeUserId = session?.user?.id || null;
    }
    if (!activeUserId) { alert(t("common.loginToFavorite")); return; }
    if (loading) return;
    setLoading(true);

    if (isFavorited) {
      const { error } = await supabase.from("favorites").delete().eq("user_id", activeUserId).eq("ad_id", id);
      if (!error) setIsFavorited(false);
    } else {
      const { error } = await supabase.from("favorites").insert({ user_id: activeUserId, ad_id: id });
      if (!error) setIsFavorited(true);
    }
    setLoading(false);
  };

  const statusConfig: Record<ListingDisplayStatus, { label: string, color: string, icon: React.ReactNode }> = {
    pending: { label: t("adStatus.pending"), color: "bg-amber-500", icon: <Clock size={11} /> },
    active: { label: t("adStatus.live"), color: "bg-emerald-500", icon: <CheckCircle size={11} /> },
    expired: { label: t("adStatus.expired"), color: "bg-gray-500", icon: <CalendarClock size={11} /> },
    banned: { label: t("adStatus.banned"), color: "bg-red-600", icon: <EyeOff size={11} /> }
  };

  const displayStatus = showStatus ? getListingDisplayStatus({ status, expires_at }) : null;
  const isExpiredListing = displayStatus === "expired";
  const isMarkedSold = Boolean(marked_sold_at);

  const displayImage = imageUrl || "";

  const cardInner = (
      <div className="group flex flex-col w-full overflow-hidden rounded-xl bg-white shadow-sm border border-gray-100 hover:shadow-md transition-all duration-300 relative">
        
        <button onClick={handleFavoriteClick} disabled={loading} className="absolute top-3 right-3 z-10 bg-white/80 backdrop-blur-sm p-2 rounded-full shadow-sm hover:bg-white transition text-gray-500 focus:outline-none">
          <Heart size={18} className={`transition-colors duration-200 ${isFavorited ? "fill-red-500 text-red-500" : "text-gray-600 hover:text-red-500"}`} />
        </button>

        {(displayStatus || auction) && (
          <div className="absolute top-3 left-3 z-10 flex flex-col gap-1 items-start">
            {displayStatus && statusConfig[displayStatus] && (
              <div
                className={`px-2 py-1 rounded text-[10px] font-bold text-white flex items-center gap-1 ${statusConfig[displayStatus].color}`}
              >
                {statusConfig[displayStatus].icon} {statusConfig[displayStatus].label}
              </div>
            )}
            {auction && (
              <div className="px-2 py-1 rounded text-[10px] font-bold text-white bg-[#FF6321] flex items-center gap-1">
                <Gavel size={11} /> {t("auction.cardBadge")}
              </div>
            )}
          </div>
        )}

        <div className="relative h-48 w-full overflow-hidden bg-gray-50 flex-shrink-0">
          <ListingPhoto src={displayImage} alt={title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
          {isMarkedSold ? <SoldStampOverlay size="card" /> : null}
        </div>
        
        {/* Added 'flex flex-col flex-grow' to push footer to the bottom */}
        <div className="p-4 flex flex-col flex-grow">
          {(makeName || modelName) && (
            <div className="text-[10px] font-black text-[#FF6321] uppercase tracking-wider mb-1">
              {makeName} {modelName}
            </div>
          )}

          <h3 className="text-lg font-bold mb-1 truncate text-gray-900">{title}</h3>
          
          {/* This section grows to fill space, pushing price to the bottom */}
          <div className="flex-grow">
            <p className="font-black text-xl mb-1 text-[#FF6321]">
              {displayAmount.toLocaleString()} {t("common.egp")}
            </p>
            {auction && (
              <p className="text-[10px] font-bold text-gray-500 uppercase mb-2">
                {(auction_bid_count ?? 0) > 0 ? t("auction.currentBid") : t("auction.startingPrice")}
                {liveAuction && auction_ends_at && (
                  <span className="mx-1">·</span>
                )}
                {liveAuction && auction_ends_at && (
                  <span className="font-mono text-orange-700">
                    {formatAuctionCountdown(auction_ends_at, nowMs)}
                  </span>
                )}
              </p>
            )}
            
            {specs && Object.keys(specs).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {Object.entries(specs).map(([key, value]) => {
                  const technicalKeys = ['make_id', 'model_id', 'cat_id', 'sub_cat_id', 'user_id', 'id', 'created_at', 'status'];
                  if (technicalKeys.includes(key) || !value) return null;

                  const enLabel = category ? getAttributeLabelForKey(category, key) : key.replace(/_/g, " ");
                  const label = localizedAttributeLabel(enLabel, locale);
                  const displayVal = formatAttributeValue(value, locale, t, key);

                  return (
                    <span key={key} className="bg-gray-100 text-gray-600 text-[10px] font-bold px-2 py-1 rounded-md">
                      {label}: {displayVal}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
          
          {/* Footer container with mt-auto */}
          <div className="flex justify-between items-center text-gray-500 text-xs mt-4 gap-2">
            <span className="flex items-center gap-1 min-w-0 truncate"><MapPin size={12} className="shrink-0" /> {location}</span>
            <span className="flex items-center gap-2 shrink-0">
              <AdViewCount count={view_count} />
              {postedDate ? <span>{postedDate}</span> : null}
            </span>
          </div>
        </div>
      </div>
  );

  if (isExpiredListing) {
    return <div className="flex h-full opacity-90 cursor-default">{cardInner}</div>;
  }

  return (
    <Link href={`/product/${id}`} className="flex h-full">
      {cardInner}
    </Link>
  );
}