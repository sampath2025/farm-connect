import { demoAccountFor } from "@/lib/demo";
import { APP_NAME } from "@/lib/brand";

/** One email the app sends: a PIN reset link or an email check link. */
export type Email = { to: string; subject: string; text: string };

export type SendEmail = (email: Email) => Promise<void>;

/**
 * Emails go out through Resend (https://resend.com) when RESEND_API_KEY is set, from EMAIL_FROM.
 * Without a key, nothing is sent: in development the message is printed to the terminal so the link
 * can still be opened, and in production a warning is logged. The sign-in page reads `emailEnabled()`
 * to say plainly when reset emails aren't switched on yet.
 */
export function emailEnabled(env: Record<string, string | undefined> = process.env) {
    return Boolean(env.RESEND_API_KEY?.trim());
}

const DEFAULT_FROM = `${APP_NAME} <onboarding@resend.dev>`;

export const sendEmail: SendEmail = async (email) => {
    // The shared demo accounts use example.com addresses that nobody reads.
    if (demoAccountFor(email.to)) return;

    const key = process.env.RESEND_API_KEY?.trim();
    if (!key) {
        if (process.env.NODE_ENV !== "production") {
            console.info(`[email] To: ${email.to}\nSubject: ${email.subject}\n\n${email.text}`);
        } else {
            console.warn(`[email] RESEND_API_KEY is not set, so "${email.subject}" was not sent.`);
        }
        return;
    }

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            from: process.env.EMAIL_FROM?.trim() || DEFAULT_FROM,
            to: [email.to],
            subject: email.subject,
            text: email.text,
        }),
    });
    if (!response.ok) {
        // Logged without the body, which holds the link.
        console.error(`[email] Resend refused "${email.subject}" with status ${response.status}.`);
    }
};

/** Names the address it went to, so the same email answers "which email did I sign up with?". */
export function resetPasswordEmail(name: string, url: string, email: string): Omit<Email, "to"> {
    return {
        subject: `Reset your ${APP_NAME} PIN`,
        text: [
            `Hi ${name},`,
            "",
            `You sign in to ${APP_NAME} with this email address: ${email}`,
            "",
            `Someone asked to reset the PIN for your ${APP_NAME} account. To choose a new one, open this link within the next hour:`,
            "",
            url,
            "",
            "If it wasn't you, ignore this email and your PIN stays the same.",
            "",
            APP_NAME,
        ].join("\n"),
    };
}

export function verifyEmailEmail(name: string, url: string): Omit<Email, "to"> {
    return {
        subject: `Confirm your email for ${APP_NAME}`,
        text: [
            `Hi ${name},`,
            "",
            `Welcome to ${APP_NAME}. Please confirm this is your email address by opening this link within the next 24 hours:`,
            "",
            url,
            "",
            "If you didn't create an account, ignore this email.",
            "",
            APP_NAME,
        ].join("\n"),
    };
}
