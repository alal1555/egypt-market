"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getAccessToken, signOutSafely } from "@/lib/auth-client";
import { useTranslation } from "@/i18n/LocaleProvider";

async function updatePassword(accessToken: string, password: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: anonKey || "",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { msg?: string; message?: string };
    throw new Error(body.msg || body.message || "password_update_failed");
  }
}

export default function ProfileAccountTools({ email }: { email: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);
    setPasswordError(null);
    if (newPassword.length < 6) {
      setPasswordError(t("profile.passwordTooShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t("profile.passwordMismatch"));
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
      if (error) {
        setPasswordError(t("profile.currentPasswordWrong"));
        return;
      }
      const token = await getAccessToken();
      await updatePassword(token, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage(t("profile.passwordChanged"));
    } catch {
      setPasswordError(t("profile.passwordChangeFailed"));
    } finally {
      setSavingPassword(false);
    }
  };

  const deleteAccount = async () => {
    setDeleteError(null);
    if (deleteText.trim() !== "DELETE") {
      setDeleteError(t("profile.deleteConfirmMismatch"));
      return;
    }
    setDeleting(true);
    try {
      const token = await getAccessToken();
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setDeleteError(body.error === "admin_account" ? t("profile.deleteAdminBlocked") : t("profile.deleteFailed"));
        return;
      }
      await signOutSafely();
      router.push("/");
    } catch {
      setDeleteError(t("profile.deleteFailed"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="px-8 py-6 border-t space-y-8">
      <form onSubmit={changePassword} className="space-y-3">
        <h2 className="flex items-center gap-2 font-black text-gray-900">
          <KeyRound size={18} className="text-[#FF6321]" />
          {t("profile.changePassword")}
        </h2>
        <input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder={t("profile.currentPassword")}
          className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#FF6321]"
          required
        />
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder={t("profile.newPassword")}
          className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#FF6321]"
          required
        />
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder={t("profile.confirmPassword")}
          className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-[#FF6321]"
          required
        />
        {passwordError ? <p className="text-sm text-red-600">{passwordError}</p> : null}
        {passwordMessage ? <p className="text-sm text-emerald-700">{passwordMessage}</p> : null}
        <button
          type="submit"
          disabled={savingPassword}
          className="w-full border border-gray-200 font-bold py-3 rounded-xl hover:border-[#FF6321] hover:text-[#FF6321] disabled:opacity-60"
        >
          {savingPassword ? t("profile.saving") : t("profile.changePassword")}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 font-black text-red-700">
          <Trash2 size={18} />
          {t("profile.deleteAccount")}
        </h2>
        <p className="text-sm text-gray-600">{t("profile.deleteAccountHint")}</p>
        <input
          type="text"
          value={deleteText}
          onChange={(e) => setDeleteText(e.target.value)}
          placeholder={t("profile.deleteConfirmPlaceholder")}
          className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-red-300"
        />
        {deleteError ? <p className="text-sm text-red-600">{deleteError}</p> : null}
        <button
          type="button"
          onClick={() => void deleteAccount()}
          disabled={deleting}
          className="w-full bg-red-600 text-white font-bold py-3 rounded-xl hover:bg-red-700 disabled:opacity-60"
        >
          {deleting ? t("profile.deletingAccount") : t("profile.deleteAccount")}
        </button>
      </div>
    </div>
  );
}
