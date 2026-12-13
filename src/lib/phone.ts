/**
 * Indian mobile numbers, the only kind FarmConnect delivers to. People type them many ways
 * ("98480 12345", "+91-9848012345", "09848012345"), so every number is stored as +91 and 10 digits,
 * which is what lets a number typed at sign-in recovery match the one saved at checkout.
 */
export function normalizeIndianMobile(input: unknown): string | null {
    if (typeof input !== "string") return null;
    let digits = input.replace(/[\s\-().]/g, "");
    if (digits.startsWith("+")) digits = digits.slice(1);
    if (!/^\d+$/.test(digits)) return null;
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    // Indian mobile numbers are 10 digits and start with 6, 7, 8 or 9.
    if (!/^[6-9]\d{9}$/.test(digits)) return null;
    return `+91${digits}`;
}

/** "+919848012345" → "98480 12345", the way people read their own number. */
export function formatIndianMobile(stored: string | null | undefined) {
    const n = normalizeIndianMobile(stored ?? "");
    return n ? `${n.slice(3, 8)} ${n.slice(8)}` : "";
}

/** The recovery box takes an email or a phone number; an @ means email. */
export function looksLikeEmail(input: string) {
    return input.includes("@");
}
