import { PLATFORM } from "@/config/platform";

// Envoi d'e-mails. Avec RESEND_API_KEY : envoi réel. Sans clé : l'e-mail est
// écrit dans le journal du serveur et gardé dans une boîte de développement,
// lisible uniquement hors production (utile pour les tests de bout en bout).

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const devMailbox: (Mail & { at: Date })[] = [];

export function devMailboxEnabled(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_DEV_MAILBOX === "1";
}

export function readDevMailbox(to: string): (Mail & { at: Date })[] {
  return devMailbox.filter((m) => m.to === to.toLowerCase());
}

export async function sendMail(mail: Mail): Promise<{ delivered: boolean }> {
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || `${PLATFORM.name} <no-reply@${PLATFORM.rootDomain.split(":")[0]}>`,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("[mail] échec d'envoi", response.status);
      return { delivered: false };
    }
    return { delivered: true };
  }
  devMailbox.push({ ...mail, to: mail.to.toLowerCase(), at: new Date() });
  if (devMailbox.length > 200) devMailbox.shift();
  console.info(`[mail simulé] à ${mail.to} — ${mail.subject}\n${mail.text}`);
  return { delivered: false };
}
