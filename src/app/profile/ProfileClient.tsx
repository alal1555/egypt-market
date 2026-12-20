"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { User, Mail, Phone, Shield, Crown, Calendar, Wallet, Gift, CheckCircle } from "lucide-react";
import {
  formatAkedlyChannels,
  sendAkedlyOtpViaProxy,
  verifyAkedlyOtpViaProxy,
} from "@/lib/akedly-client";
import {
  AD_POST_PRICE_EGP,
  EMAIL_VERIFY_BONUS_FREE_AUCTIONS,
  FREE_LISTINGS_PROMO,
  WELCOME_BALANCE_EGP,
  WalletProfile,
  adsRemainingFromBalance,
  grantEmailVerificationBonus,
  isBalanceExpired,
  normalizeEgyptPhone,
} from "@/lib/wallet";
import { getAccessToken } from "@/lib/auth-client";
import { normalizeSupabaseProjectUrl } from "@/lib/supabase-url";
import { useTranslation } from "@/i18n/LocaleProvider";
import ProfileAccountTools from "@/components/ProfileAccountTools";
import { formatLocaleDate } from "@/lib/format-date";

const supabaseUrl = normalizeSupabaseProjectUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

function authErrorMessage(body: Record<string, unknown>, status: number): string {
  const msg =
    (body.msg as string) ||
    (body.message as string) ||
    (body.error_description as string) ||
    (typeof body.error === "string" ? body.error : undefined);
  return msg || `Request failed (${status})`;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(
          () => reject(new DOMException("Request timed out", "TimeoutError")),
          ms,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Direct REST call — avoids supabase-js updateUser hanging while SMS hook runs */
async function updateAuthUser(
  accessToken: string,
  body: Record<string, unknown>,
): Promise<void> {
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });

  const resBody = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new Error(authErrorMessage(resBody, response.status));
  }
}

type GrantWelcomeResult = {
  ok?: boolean;
  error?: string;
  free_ads_remaining?: number;
  free_auctions_remaining?: number;
  balance?: number;
  balance_expires_at?: string | null;
  already_granted?: boolean;
};

async function grantWelcomeCredits(accessToken: string): Promise<GrantWelcomeResult> {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/grant_welcome_credits`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
    },
    body: "{}",
    signal: AbortSignal.timeout(15_000),
  });

  const resBody = (await response.json().catch(() => ({}))) as GrantWelcomeResult & Record<string, unknown>;
  if (!response.ok) {
    throw new Error(authErrorMessage(resBody, response.status));
  }
  if (resBody.ok === false && resBody.error) {
    throw new Error(String(resBody.error));
  }
  return resBody;
}

function isValidEgyptPhone(input: string): boolean {
  return /^\+20(10|11|12|15)\d{8}$/.test(normalizeEgyptPhone(input));
}

export default function ProfileClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState("user");
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
  });
  const [wallet, setWallet] = useState<WalletProfile | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpPhone, setOtpPhone] = useState("");
  const [transactionReqId, setTransactionReqId] = useState("");
  const [deliveryChannels, setDeliveryChannels] = useState<string[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [verifyTone, setVerifyTone] = useState<"success" | "error" | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [emailMessage, setEmailMessage] = useState<string | null>(null);
  const { t, locale } = useTranslation();

  const emailConfirmed = Boolean(user?.email_confirmed_at);

  const loadWallet = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("free_ads_remaining, free_auctions_remaining, balance, balance_expires_at, phone_verified, email_verification_bonus_granted, welcome_credits_granted")
      .eq("id", userId)
      .maybeSingle();
    if (data) setWallet(data as WalletProfile);
  };

  useEffect(() => {
    let active = true;
    let settled = false;

    const finish = (authUser: any | null) => {
      if (!active || settled) return;
      settled = true;
      window.clearTimeout(timeout);

      if (authUser) {
        setUser(authUser);
        setFormData({
          fullName: authUser.user_metadata?.full_name || "",
          phone: authUser.user_metadata?.phone_number || "",
          email: authUser.email || "",
        });
        if (authUser.created_at) {
          setMemberSince(authUser.created_at);
        }
        supabase
          .from("profiles")
          .select("role, free_ads_remaining, free_auctions_remaining, balance, balance_expires_at, phone_verified, email_verification_bonus_granted, welcome_credits_granted")
          .eq("id", authUser.id)
          .maybeSingle()
          .then(({ data: profile }) => {
            if (active && profile) {
              if (profile.role) setRole(profile.role);
              setWallet({
                free_ads_remaining: profile.free_ads_remaining ?? 0,
                free_auctions_remaining: profile.free_auctions_remaining ?? 0,
                balance: Number(profile.balance ?? 0),
                balance_expires_at: profile.balance_expires_at,
                phone_verified: profile.phone_verified ?? false,
                email_verification_bonus_granted: profile.email_verification_bonus_granted ?? false,
                welcome_credits_granted: profile.welcome_credits_granted ?? false,
              });
              if (authUser.email_confirmed_at && !profile.email_verification_bonus_granted) {
                void getAccessToken()
                  .then((token) => grantEmailVerificationBonus(token))
                  .then((granted) => {
                    if (!granted.ok && granted.error === "email_not_verified") return;
                    if (granted.free_ads_remaining != null || granted.free_auctions_remaining != null) {
                      setWallet((prev) =>
                        prev
                          ? {
                              ...prev,
                              free_ads_remaining: granted.free_ads_remaining ?? prev.free_ads_remaining,
                              free_auctions_remaining:
                                granted.free_auctions_remaining ?? prev.free_auctions_remaining,
                              email_verification_bonus_granted: true,
                            }
                          : prev,
                      );
                    }
                  })
                  .catch(() => undefined);
              }
            }
            if (active) setLoading(false);
          });
      } else {
        setLoading(false);
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      finish(session?.user ?? null);
    });

    const timeout = window.setTimeout(() => {
      if (active && !settled) {
        setLoadError(t("profile.sessionTimeout"));
        setLoading(false);
      }
    }, 5000);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.clearTimeout(timeout);
    };
  }, []);

  const handleResendEmail = async () => {
    if (!user?.email) return;
    setResendingEmail(true);
    setEmailMessage(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: user.email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?type=email`,
        },
      });
      if (error) throw error;
      setEmailMessage(t("profile.emailResent"));
    } catch (err) {
      setEmailMessage(err instanceof Error ? err.message : t("profile.emailResendFailed"));
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        alert(t("profile.sessionExpired"));
        return;
      }

      await updateAuthUser(session.access_token, {
        data: {
          full_name: formData.fullName,
          phone_number: formData.phone,
        },
      });
      alert(t("profile.profileUpdated"));
    } catch (err) {
      alert(err instanceof Error ? err.message : t("profile.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handlePhoneChange = (value: string) => {
    setFormData({ ...formData, phone: value });
    if (otpSent && value.trim() !== otpPhone) {
      setOtpSent(false);
      setOtpCode("");
      setOtpPhone("");
      setTransactionReqId("");
      setDeliveryChannels([]);
      setVerifyMessage(t("profile.phoneChanged"));
      setVerifyTone("error");
    }
  };

  const handleSendOtp = async () => {
    setVerifyMessage(null);
    setVerifyTone(null);

    if (!isValidEgyptPhone(formData.phone)) {
      setVerifyMessage(t("profile.invalidPhoneShort"));
      setVerifyTone("error");
      return;
    }

    setVerifying(true);
    try {
      const { data: { session } } = await withTimeout(supabase.auth.getSession(), 8_000);
      if (!session?.access_token) {
        setVerifyMessage(t("profile.sessionExpired"));
        setVerifyTone("error");
        return;
      }

      const sent = await sendAkedlyOtpViaProxy(session.access_token, formData.phone);

      setOtpSent(true);
      setOtpPhone(formData.phone.trim());
      setTransactionReqId(sent.transactionReqID);
      setDeliveryChannels(sent.channels);
      setVerifyMessage(
        t("profile.codeSentVia", {
          phone: formData.phone.trim(),
          channel: formatAkedlyChannels(sent.channels),
        }),
      );
      setVerifyTone("success");
    } catch (err) {
      if (err instanceof DOMException && err.name === "TimeoutError") {
        setVerifyMessage(t("profile.otpTimeout"));
      } else if (err instanceof Error && err.message.includes("akedly_not_configured")) {
        setVerifyMessage(t("profile.akedlyNotConfigured"));
      } else {
        const message = err instanceof Error ? err.message : t("profile.sendCodeFailed");
        setVerifyMessage(message);
      }
      setVerifyTone("error");
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyOtp = async () => {
    setVerifyMessage(null);
    setVerifyTone(null);
    const code = otpCode.replace(/\D/g, "");
    if (code.length < 4) {
      setVerifyMessage(t("profile.invalidOtp"));
      setVerifyTone("error");
      return;
    }

    setVerifying(true);
    const safetyTimer = window.setTimeout(() => setVerifying(false), 30_000);
    try {
      const accessToken = await getAccessToken();
      if (!transactionReqId) {
        setVerifyMessage(t("profile.resendCode"));
        setVerifyTone("error");
        return;
      }

      await verifyAkedlyOtpViaProxy(accessToken, transactionReqId, code);

      await updateAuthUser(accessToken, {
        data: { phone_number: formData.phone.trim() },
      });

      const granted = await grantWelcomeCredits(accessToken);
      setWallet((prev) => ({
        free_ads_remaining: prev?.free_ads_remaining ?? 0,
        free_auctions_remaining: prev?.free_auctions_remaining ?? 0,
        email_verification_bonus_granted: prev?.email_verification_bonus_granted ?? false,
        balance: Number(granted.balance ?? prev?.balance ?? 0),
        balance_expires_at: granted.balance_expires_at ?? prev?.balance_expires_at ?? null,
        phone_verified: true,
        welcome_credits_granted: true,
      }));

      setOtpSent(false);
      setOtpCode("");
      setOtpPhone("");
      setTransactionReqId("");
      setDeliveryChannels([]);
      setVerifyMessage(
        t("profile.phoneVerified", {
          amount: WELCOME_BALANCE_EGP,
        }),
      );
      setVerifyTone("success");
    } catch (err) {
      if (err instanceof DOMException && err.name === "TimeoutError") {
        setVerifyMessage(t("profile.verifyTimeout"));
      } else {
        const message = err instanceof Error ? err.message : t("profile.verifyFailed");
        setVerifyMessage(message);
      }
      setVerifyTone("error");
    } finally {
      window.clearTimeout(safetyTimer);
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#FF6321]" />
        <p className="text-gray-500 text-sm">{t("profile.loading")}</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl shadow-lg border">
        <h2 className="text-2xl font-bold mb-4">{t("profile.errorTitle")}</h2>
        <p className="text-gray-500 mb-6">{loadError}</p>
        <Link href="/login" className="bg-[#FF6321] text-white px-6 py-3 rounded-xl font-bold">
          {t("profile.goToLogin")}
        </Link>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-3xl shadow-lg border">
        <h2 className="text-2xl font-bold mb-4">{t("profile.signInTitle")}</h2>
        <p className="text-gray-500 mb-6">{t("profile.signInHint")}</p>
        <Link href="/login" prefetch={false} className="bg-[#FF6321] text-white px-6 py-3 rounded-xl font-bold">
          {t("nav.login")}
        </Link>
      </div>
    );
  }

  const roleLabel =
    role === "super" ? t("profile.roleSuper") : role === "admin" ? t("profile.roleAdmin") : t("profile.roleMember");

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 min-h-[50vh]">
      <div className="bg-white rounded-3xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-[#FF6321] to-orange-400 px-8 py-10 text-white">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-2xl font-black uppercase">
              {formData.fullName?.[0] || formData.email?.[0] || "?"}
            </div>
            <div>
              <h1 className="text-2xl font-black">{formData.fullName || t("profile.yourProfile")}</h1>
              <p className="text-orange-100 text-sm mt-1">{formData.email}</p>
            </div>
          </div>
        </div>

        <div className="px-8 py-6 border-b bg-gray-50 flex flex-wrap gap-4 text-sm">
          <span className="inline-flex items-center gap-2 font-bold text-gray-700 bg-white px-3 py-1.5 rounded-full border">
            {role === "super" ? (
              <Crown size={16} className="text-amber-600" />
            ) : role === "admin" ? (
              <Shield size={16} className="text-[#FF6321]" />
            ) : (
              <User size={16} />
            )}
            {roleLabel}
          </span>
          {memberSince && (
            <span className="inline-flex items-center gap-2 text-gray-500">
              <Calendar size={16} />
              {t("profile.memberSince", { date: formatLocaleDate(memberSince, locale) })}
            </span>
          )}
        </div>

        {/* Wallet */}
        <div className="px-8 py-6 border-b bg-white">
          <h2 className="flex items-center gap-2 font-black text-gray-900 mb-4">
            <Wallet size={20} className="text-[#FF6321]" />
            {t("profile.walletTitle")}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
            {FREE_LISTINGS_PROMO ? (
              <>
                <div className="p-4 rounded-xl bg-orange-50 border border-orange-100">
                  <p className="text-xs font-bold text-gray-500 uppercase">{t("profile.freeAds")}</p>
                  <p className="text-lg font-black text-[#FF6321] mt-1">{t("profile.freePromoIncluded")}</p>
                </div>
                <div className="p-4 rounded-xl bg-orange-50 border border-orange-100">
                  <p className="text-xs font-bold text-gray-500 uppercase">{t("profile.freeAuctions")}</p>
                  <p className="text-lg font-black text-[#FF6321] mt-1">{t("profile.freePromoIncluded")}</p>
                </div>
                <p className="text-xs text-gray-500 sm:col-span-2 lg:col-span-3">{t("postAd.freePromo")}</p>
              </>
            ) : (
              <>
                <div className="p-4 rounded-xl bg-orange-50 border border-orange-100">
                  <p className="text-xs font-bold text-gray-500 uppercase">{t("profile.freeAds")}</p>
                  <p className="text-2xl font-black text-[#FF6321]">{wallet?.free_ads_remaining ?? 0}</p>
                  {!wallet?.phone_verified && (
                    <p className="text-[10px] text-gray-400 mt-1">{t("profile.starterPack")}</p>
                  )}
                </div>
                {wallet?.email_verification_bonus_granted ? (
                  <div className="p-4 rounded-xl bg-orange-50 border border-orange-100">
                    <p className="text-xs font-bold text-gray-500 uppercase">{t("profile.freeAuctions")}</p>
                    <p className="text-2xl font-black text-[#FF6321]">{wallet.free_auctions_remaining ?? 0}</p>
                  </div>
                ) : null}
                {wallet?.phone_verified ? (
                  <div className="p-4 rounded-xl bg-orange-50 border border-orange-100">
                    <p className="text-xs font-bold text-gray-500 uppercase">{t("profile.walletBalance")}</p>
                    <p className="text-2xl font-black text-[#FF6321]">
                      {wallet.balance} {t("common.egp")}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {t("profile.walletAdsHint", {
                        count: adsRemainingFromBalance(
                          wallet.balance,
                          isBalanceExpired(wallet.balance_expires_at),
                        ),
                        price: AD_POST_PRICE_EGP,
                      })}
                    </p>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-gray-50 border sm:col-span-3">
                    <p className="text-xs font-bold text-gray-500 uppercase">{t("profile.walletBalance")}</p>
                    <p className="text-lg font-black text-gray-700 mt-1">
                      {t("profile.unlockBalance", { amount: WELCOME_BALANCE_EGP })}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {t("profile.perAdAfterFree", { price: AD_POST_PRICE_EGP })}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {!emailConfirmed && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 mb-4">
              <p className="flex items-center gap-2 font-bold text-blue-900 mb-2">
                <Mail size={18} />
                {t("profile.emailVerifyTitle")}
              </p>
              <p className="text-sm text-blue-800 mb-3">
                {FREE_LISTINGS_PROMO
                  ? t("profile.emailUnlockDescPromo")
                  : t("profile.emailUnlockDesc", {
                      bonusFreeAuctions: EMAIL_VERIFY_BONUS_FREE_AUCTIONS,
                    })}
              </p>
              <button
                type="button"
                onClick={handleResendEmail}
                disabled={resendingEmail}
                className="px-4 py-2 rounded-xl bg-[#FF6321] text-white text-sm font-bold hover:bg-[#e85a1e] disabled:opacity-60"
              >
                {resendingEmail ? t("profile.sending") : t("profile.resendEmail")}
              </button>
              {emailMessage ? <p className="text-xs text-blue-800 mt-2">{emailMessage}</p> : null}
            </div>
          )}

          {!FREE_LISTINGS_PROMO && !wallet?.phone_verified && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <p className="flex items-center gap-2 font-bold text-amber-900 mb-2">
                <Gift size={18} />
                {t("profile.unlockTitle", { amount: WELCOME_BALANCE_EGP })}
              </p>
              <p className="text-sm text-amber-800 mb-4">
                {t("profile.phoneUnlockDesc", { amount: WELCOME_BALANCE_EGP })}
              </p>
              <div className="space-y-3">
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full p-3 border rounded-xl text-sm bg-white"
                />
                {formData.phone.trim() && isValidEgyptPhone(formData.phone) ? (
                  <p className="text-sm text-amber-900">
                    {t("profile.otpWillSend")}{" "}
                    <span className="font-bold">{formData.phone.trim()}</span>
                  </p>
                ) : formData.phone.trim() ? (
                  <p className="text-sm text-red-600">
                    {t("profile.invalidPhone")}
                  </p>
                ) : null}

                {!otpSent ? (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={verifying || !isValidEgyptPhone(formData.phone)}
                    className="w-full py-2.5 rounded-xl bg-[#FF6321] text-white font-bold text-sm hover:bg-[#e85a1e] disabled:opacity-60"
                  >
                    {verifying ? t("profile.sending") : t("profile.sendCode")}
                  </button>
                ) : (
                  <>
                    <p className="text-xs text-amber-800">
                      {t("profile.codeSentVia", {
                        phone: otpPhone,
                        channel: formatAkedlyChannels(deliveryChannels),
                      })}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder={t("profile.smsCode")}
                        className="flex-1 p-3 border rounded-xl text-sm bg-white"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={verifying || otpCode.replace(/\D/g, "").length < 4}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {verifying ? t("profile.verifying") : t("profile.verify")}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setOtpPhone("");
                        setTransactionReqId("");
                        setDeliveryChannels([]);
                        setVerifyMessage(null);
                        setVerifyTone(null);
                      }}
                      className="text-xs text-amber-700 hover:text-[#FF6321] underline"
                    >
                      {t("profile.changeNumber")}
                    </button>
                  </>
                )}

                {verifyMessage && (
                  <p
                    className={`text-sm font-medium ${
                      verifyTone === "success" ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {verifyMessage}
                  </p>
                )}
              </div>
            </div>
          )}

          {!FREE_LISTINGS_PROMO && wallet?.phone_verified && wallet.balance_expires_at && (
            <p className="text-xs text-gray-500 mt-3 flex items-center gap-1">
              <CheckCircle size={14} className="text-emerald-500" />
              {t("profile.balanceValidUntil", {
                date: formatLocaleDate(wallet.balance_expires_at, locale),
              })}
              {isBalanceExpired(wallet.balance_expires_at) && ` ${t("profile.expired")}`}
            </p>
          )}

          {!FREE_LISTINGS_PROMO && (
            <p className="text-xs text-gray-400 mt-3">{t("profile.topUpSoon")}</p>
          )}
        </div>

        <form onSubmit={handleSave} className="p-8 space-y-6">
          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
              <User size={16} /> {t("auth.fullName")}
            </label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              placeholder={t("profile.fullNamePlaceholder")}
              className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#FF6321]"
              required
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
              <Phone size={16} /> {t("auth.phone")}
            </label>
            {wallet?.phone_verified || FREE_LISTINGS_PROMO ? (
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#FF6321]"
                required
              />
            ) : (
              <p className="text-sm text-gray-500 p-3 border border-gray-100 rounded-xl bg-gray-50">
                {t("profile.verifyPhoneHint")}
              </p>
            )}
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-gray-700 mb-2">
              <Mail size={16} /> {t("auth.email")}
            </label>
            <input
              type="email"
              value={formData.email}
              disabled
              className="w-full p-3 border border-gray-200 rounded-xl bg-gray-50 text-gray-500 cursor-not-allowed"
            />
            <p className="text-xs text-gray-400 mt-1">{t("profile.emailLocked")}</p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#FF6321] text-white font-bold py-3 rounded-xl hover:bg-[#e85a1e] transition-colors disabled:opacity-60"
          >
            {saving ? t("profile.saving") : t("profile.saveChanges")}
          </button>
        </form>

        <div className="px-8 pb-8 flex flex-wrap gap-3">
          <Link href="/my-ads" prefetch={false} className="text-sm font-bold text-[#FF6321] hover:underline">
            {t("profile.myAdsLink")}
          </Link>
          <Link href="/favorites" prefetch={false} className="text-sm font-bold text-gray-600 hover:text-[#FF6321]">
            {t("profile.favoritesLink")}
          </Link>
          <Link href="/messages" prefetch={false} className="text-sm font-bold text-gray-600 hover:text-[#FF6321]">
            {t("profile.messagesLink")}
          </Link>
          <Link href="/notifications" prefetch={false} className="text-sm font-bold text-gray-600 hover:text-[#FF6321]">
            {t("profile.notificationsLink")}
          </Link>
        </div>

        <ProfileAccountTools email={formData.email} />
      </div>
    </div>
  );
}
