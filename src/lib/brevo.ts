/** Brevo transactional email — server only. */

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

export function isBrevoConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY?.trim());
}

export function getAdminNotifyEmail(): string {
  return (
    process.env.ADMIN_NOTIFY_EMAIL?.trim() ||
    "alal1555@hotmail.com"
  );
}

export function getBrevoSender(): { name: string; email: string } {
  return {
    name: process.env.BREVO_SENDER_NAME?.trim() || "Yaddii",
    email: process.env.BREVO_SENDER_EMAIL?.trim() || "noreply@yaddii.com",
  };
}

type SendBrevoEmailInput = {
  to: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
};

export async function sendBrevoEmail(input: SendBrevoEmailInput): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("brevo_not_configured");
  }

  const res = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      sender: getBrevoSender(),
      to: [{ email: input.to }],
      subject: input.subject,
      htmlContent: input.htmlContent,
      textContent: input.textContent,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`brevo_send_failed:${res.status}:${body.slice(0, 200)}`);
  }
}
