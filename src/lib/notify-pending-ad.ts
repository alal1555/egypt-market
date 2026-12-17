/** Fire-and-forget admin email when an ad enters pending review. */

export function notifyAdminPendingAd(accessToken: string, adId: string): void {
  if (!accessToken || !adId) return;

  void fetch("/api/admin/notify-pending-ad", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ adId }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => {
    // Non-blocking — posting should succeed even if email fails
  });
}
