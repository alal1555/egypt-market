/** Ask the server to email the seller after approval or an admin note. */
export function notifySellerAdEvent(
  accessToken: string,
  adId: string,
  kind: "approved" | "note",
): void {
  void fetch("/api/admin/notify-seller-ad", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ adId, kind }),
  }).catch(() => undefined);
}
