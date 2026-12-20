"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Search, Compass, Heart, Shield, Crown, LayoutGrid, PlusCircle, User, Bell, MessageCircle } from "lucide-react";
import { HOME_REFRESH_EVENT } from "@/lib/home";
import { useTranslation } from "@/i18n/LocaleProvider";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import AdminPendingBadge from "@/components/AdminPendingBadge";
import { usePendingAdsCount } from "@/hooks/usePendingAdsCount";
import { useUnreadModerationNotesCount } from "@/hooks/useUnreadModerationNotesCount";
import { useUnreadNotificationsCount } from "@/hooks/useUnreadNotificationsCount";
import { useAuthSession } from "@/hooks/useAuthSession";
import { navigateSearchQuery } from "@/lib/search-navigation";

function NavbarContent() {
  const [textInput, setTextInput] = useState(""); 
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const { user, userRole, loggingOut, logout } = useAuthSession();
  const isAdmin = userRole === "admin" || userRole === "super";
  const pendingAdsCount = usePendingAdsCount(userRole);
  const moderationNotesCount = useUnreadModerationNotesCount(user?.id);
  const unreadNotifications = useUnreadNotificationsCount(user?.id);

  // Sync the search input with the URL 'q' parameter
  useEffect(() => {
    setTextInput(searchParams.get("q") || "");
  }, [searchParams]);

  const handleLogout = async () => {
    if (loggingOut) return;
    await logout();
    router.push("/");
    router.refresh();
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitted = String(new FormData(e.currentTarget).get("q") || textInput).trim();
    const href = submitted ? `/search?q=${encodeURIComponent(submitted)}` : "/search";
    if (pathname === "/search") navigateSearchQuery(href);
    else router.push(href);
  };

  return (
    <nav className="fixed top-0 left-0 right-0 border-b border-gray-100 bg-white z-50 w-full m-0">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 md:gap-4 px-3 md:px-4 h-14 md:h-16 overflow-visible">
        
        {/* LOGO */}
        <Link
          href="/"
          onClick={() => {
            if (pathname === "/") {
              window.dispatchEvent(new Event(HOME_REFRESH_EVENT));
            }
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex items-center hover:opacity-90 transition-opacity shrink-0 h-full py-1"
        >
          <img
            src="/logo-nav.png"
            alt="Yaddii Logo"
            className="h-10 md:h-12 w-auto object-contain object-left"
          />
        </Link>

        {/* DESKTOP SEARCH BAR */}
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-xs relative items-center hidden md:flex">
          <input
            type="text"
            name="q"
            placeholder={t("nav.searchPlaceholder")}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="w-full bg-gray-50 text-gray-700 pl-4 pr-10 py-1.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#FF6321] text-sm transition"
          />
          <button type="submit" className="absolute right-3 text-gray-400 hover:text-[#FF6321]">
            <Search size={16} />
          </button>
        </form>

        {/* DESKTOP ACTIONS TRAY */}
        <div className="hidden md:flex items-center gap-3 md:gap-4 shrink-0">
          <LanguageSwitcher />
          <Link href="/search" className="p-1.5 flex items-center gap-1 text-sm font-bold text-gray-600 hover:text-[#FF6321] transition-colors">
            <Compass size={18} />
            <span>{t("nav.explore")}</span>
          </Link>

          {user ? (
            <div className="flex items-center gap-4">
              {isAdmin && (
                <Link
                  href="/admin/dashboard"
                  aria-label={
                    pendingAdsCount > 0
                      ? t("nav.pendingAdsBadge", { count: pendingAdsCount })
                      : undefined
                  }
                  className={`relative font-bold px-3 py-1.5 rounded-xl transition text-xs ${
                    userRole === "super"
                      ? "text-amber-700 bg-amber-50 border border-amber-200"
                      : "text-[#FF6321] bg-orange-50"
                  }`}
                >
                  <span className="relative inline-flex items-center gap-1.5 pe-1">
                    {userRole === "super" ? <Crown size={14} /> : <Shield size={14} />}
                    <span>{userRole === "super" ? t("nav.supremeAdmin") : t("nav.adminPanel")}</span>
                    <AdminPendingBadge count={pendingAdsCount} className="-top-2.5 -end-0" />
                  </span>
                </Link>
              )}

              <Link href="/favorites" className="p-1.5 text-gray-600 hover:text-red-500 font-bold text-sm flex items-center gap-1">
                <Heart size={18} />
                <span>{t("nav.favorites")}</span>
              </Link>

              <Link
                href="/my-ads"
                aria-label={
                  moderationNotesCount > 0
                    ? t("nav.moderationNotesBadge", { count: moderationNotesCount })
                    : undefined
                }
                className="relative p-1.5 text-gray-600 hover:text-[#FF6321] font-bold text-sm flex items-center gap-1"
              >
                <span className="relative inline-flex items-center gap-1 pe-0.5">
                  <LayoutGrid size={18} />
                  <span>{t("nav.myAds")}</span>
                  <AdminPendingBadge
                    count={moderationNotesCount}
                    toneClass="bg-amber-500"
                    className="-top-2 -end-3"
                  />
                </span>
              </Link>

              <Link href="/messages" prefetch={false} className="p-1.5 text-gray-600 hover:text-[#FF6321]" aria-label={t("nav.messages")}>
                <MessageCircle size={18} />
              </Link>
              <Link
                href="/notifications"
                prefetch={false}
                aria-label={unreadNotifications > 0 ? t("nav.notificationsBadge", { count: unreadNotifications }) : t("nav.notifications")}
                className="relative p-1.5 text-gray-600 hover:text-[#FF6321]"
              >
                <Bell size={18} />
                <AdminPendingBadge count={unreadNotifications} className="-top-1 -end-1" />
              </Link>
              <Link href="/profile" prefetch={false} className="p-1.5 text-gray-600 hover:text-[#FF6321] font-bold text-sm flex items-center gap-1">
                <User size={18} />
                <span>{t("nav.profile")}</span>
              </Link>
          
              <Link href="/post-ad" className="text-sm font-bold text-white bg-[#FF6321] hover:bg-[#e85a1e] transition-colors whitespace-nowrap flex items-center gap-1.5 px-4 py-2 rounded-xl shadow-sm">
                <PlusCircle size={16} />
                <span>{t("nav.postAdFree")}</span>
              </Link>
              
              <button 
                onClick={handleLogout}
                disabled={loggingOut}
                className="text-xs font-bold text-gray-400 hover:text-red-500 transition-colors border border-gray-100 px-2.5 py-1.5 rounded-xl disabled:opacity-60"
              >
                {t("nav.logout")}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link href="/post-ad" className="text-sm font-bold text-white bg-[#FF6321] hover:bg-[#e85a1e] transition-colors whitespace-nowrap flex items-center gap-1.5 px-4 py-2 rounded-xl shadow-sm">
                <PlusCircle size={16} />
                <span>{t("nav.postAdFree")}</span>
              </Link>
              <Link href="/login" className="text-sm font-bold text-gray-600 hover:text-[#FF6321] px-2 py-1">
                {t("nav.login")}
              </Link>
              <Link href="/signup" className="rounded-xl bg-[#FF6321] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#e85a1e] transition-all">
                {t("nav.signUp")}
              </Link>
            </div>
          )}
        </div>

        {/* MOBILE AUTH BUTTONS */}
        <div className="md:hidden flex items-center gap-2 shrink-0">
          <LanguageSwitcher compact />
          {user && isAdmin && (
            <Link
              href="/admin/dashboard"
              aria-label={
                pendingAdsCount > 0
                  ? t("nav.pendingAdsBadge", { count: pendingAdsCount })
                  : t("nav.admin")
              }
              className={`relative p-2 rounded-xl border ${
                userRole === "super"
                  ? "text-amber-700 bg-amber-50 border-amber-200"
                  : "text-[#FF6321] bg-orange-50 border-orange-100"
              }`}
            >
              {userRole === "super" ? <Crown size={18} /> : <Shield size={18} />}
              <AdminPendingBadge count={pendingAdsCount} className="-top-1 -end-1" />
            </Link>
          )}
          {user ? (
            <>
              <Link
                href="/notifications"
                prefetch={false}
                aria-label={unreadNotifications > 0 ? t("nav.notificationsBadge", { count: unreadNotifications }) : t("nav.notifications")}
                className="relative p-2 text-gray-600 border border-gray-200 rounded-xl bg-white"
              >
                <Bell size={16} />
                <AdminPendingBadge count={unreadNotifications} className="-top-1 -end-1" />
              </Link>
              <Link
                href="/profile"
                prefetch={false}
                className="text-xs font-bold text-gray-600 border border-gray-200 px-3 py-1.5 rounded-xl bg-white hover:text-[#FF6321] transition-colors"
              >
                {t("nav.profile")}
              </Link>
              <button 
                onClick={handleLogout}
                disabled={loggingOut}
                className="text-xs font-bold text-gray-500 border border-gray-200 px-3 py-1.5 rounded-xl bg-white hover:text-red-500 transition-colors disabled:opacity-60"
              >
                {t("nav.logout")}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-xs font-bold text-gray-600 border border-gray-200 px-3 py-1.5 rounded-xl bg-white hover:text-[#FF6321] transition-colors"
              >
                {t("nav.login")}
              </Link>
              <Link
                href="/signup"
                className="text-xs font-bold text-white bg-[#FF6321] px-3 py-1.5 rounded-xl shadow-sm hover:bg-[#e85a1e] transition-colors whitespace-nowrap"
              >
                {t("nav.signUp")}
              </Link>
            </>
          )}
        </div>
      </div>

      {/* MOBILE SEARCH BAR */}
      <form onSubmit={handleSearchSubmit} className="md:hidden px-3 pb-2.5 border-t border-gray-50">
        <div className="relative">
          <input
            type="search"
            name="q"
            placeholder={t("nav.searchPlaceholderMobile")}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            className="w-full bg-gray-50 text-gray-700 pl-4 pr-10 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#FF6321] text-sm transition"
          />
          <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#FF6321]">
            <Search size={18} />
          </button>
        </div>
      </form>
    </nav>
  );
}

export default function Navbar() {
  return (
    <Suspense fallback={<nav className="h-16 bg-white w-full border-b" />}>
      <NavbarContent />
    </Suspense>
  );
}