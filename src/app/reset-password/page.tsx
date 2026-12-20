"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { resolveRecoveryAccessToken, signOutSafely, withTimeout } from "@/lib/auth-client";
import { useTranslation } from "@/i18n/LocaleProvider";

import { normalizeSupabaseProjectUrl } from "@/lib/supabase-url";

const supabaseUrl = normalizeSupabaseProjectUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

async function updatePasswordWithToken(accessToken: string, password: string) {
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseAnonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.msg || body.message || body.error_description || "Failed to update password.");
  }
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const accessTokenRef = useRef<string | null>(null);
  const initStartedRef = useRef(false);

  useEffect(() => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;

    void (async () => {
      try {
        const recoveryToken = await resolveRecoveryAccessToken();
        if (recoveryToken) {
          accessTokenRef.current = recoveryToken;
          setReady(true);
          return;
        }

        const { data } = await withTimeout(supabase.auth.getSession(), 8_000);
        if (data.session?.access_token) {
          accessTokenRef.current = data.session.access_token;
          setReady(true);
        } else {
          setError(t("resetPassword.invalidLink"));
        }
      } catch {
        setError(t("resetPassword.invalidLink"));
      }
    })();
  }, [t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 6) {
      setFormError(t("resetPassword.passwordMin"));
      return;
    }

    if (password !== confirmPassword) {
      setFormError(t("resetPassword.passwordMismatch"));
      return;
    }

    const token = accessTokenRef.current;
    if (!token) {
      setFormError(t("resetPassword.sessionExpired"));
      return;
    }

    setLoading(true);
    setFormError(null);

    try {
      await withTimeout(updatePasswordWithToken(token, password), 15_000, t("resetPassword.updateFailed"));
      setDone(true);
      await signOutSafely();
      router.push("/login?reset=1");
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("resetPassword.updateFailed");
      setFormError(message);
      setLoading(false);
    }
  };

  if (error && !ready) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100 text-center space-y-4">
          <h1 className="text-2xl font-black">{t("resetPassword.linkExpired")}</h1>
          <p className="text-sm text-gray-600">{error}</p>
          <Link href="/forgot-password" className="inline-block text-sm font-bold text-[#FF6321] hover:underline">
            {t("resetPassword.requestNew")}
          </Link>
        </div>
      </main>
    );
  }

  if (done) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100 text-center space-y-4">
          <h1 className="text-2xl font-black">{t("resetPassword.updated")}</h1>
          <Link href="/login?reset=1" className="inline-block text-sm font-bold text-[#FF6321] hover:underline">
            {t("forgotPassword.backToLogin")}
          </Link>
        </div>
      </main>
    );
  }

  if (!ready) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="text-gray-500">{t("common.loading")}</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100">
        <h1 className="text-2xl font-black text-center mb-2">{t("resetPassword.title")}</h1>
        <p className="text-sm text-gray-500 text-center mb-6">{t("resetPassword.subtitle")}</p>

        {formError ? (
          <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
            <p>{formError}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">{t("resetPassword.newPassword")}</label>
            <input
              type="password"
              className="w-full p-3 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-[#FF6321]"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">{t("resetPassword.confirmPassword")}</label>
            <input
              type="password"
              className="w-full p-3 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-[#FF6321]"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#FF6321] text-white font-bold py-3 rounded-lg hover:bg-[#e85a1e] transition-colors disabled:opacity-60"
          >
            {loading ? t("resetPassword.updating") : t("resetPassword.updateButton")}
          </button>
        </form>
      </div>
    </main>
  );
}
