/**
 * What may not appear in a listing or a farm's name. The full rules are on /terms; this catches the
 * plain cases before anyone sees them, and people can report the rest.
 */
export const LISTING_RULES = [
    "Sell only food you grew or handled yourself, and that is safe to eat.",
    "Describe it truthfully: the right produce, weight, price and harvest day.",
    "No alcohol, tobacco, drugs, weapons, live animals or anything else that isn't fresh produce or grain.",
    "No insults, threats, sexual content, or attacks on any person or group.",
    "No phone numbers, emails or links. Orders stay inside FarmConnect.",
] as const;

const CONTACT = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|co\.in|shop|app|xyz)\b|[\w.+-]+@[\w-]+)/i;
// Ten or more digits, however they are spaced: a phone number, never a weight or a price.
const PHONE = /(?:\d[\s().+-]*){10,}/;

const NOT_PRODUCE = ["alcohol", "whisky", "whiskey", "vodka", "beer", "toddy", "tobacco", "cigarette", "cigarettes", "gutka", "ganja", "cannabis", "marijuana", "cocaine", "heroin", "opium", "gun", "guns", "pistol", "rifle", "explosive", "explosives"];
const ABUSE = ["fuck", "fucking", "fucker", "shit", "bitch", "bastard", "asshole", "cunt", "slut", "whore", "rape", "porn", "sex", "nude", "chutiya", "madarchod", "bhenchod", "behenchod", "randi", "gandu", "harami", "lanja", "dengu"];
const wordList = (words: string[]) => new RegExp(`(^|[^a-z])(${words.join("|")})(?![a-z])`, "i");
const NOT_PRODUCE_WORDS = wordList(NOT_PRODUCE);
const ABUSE_WORDS = wordList(ABUSE);

/** A plain sentence saying what to change, or null when the text is fine. */
export function checkListingText(text: string): string | null {
    if (CONTACT.test(text) || PHONE.test(text)) return "Please leave out phone numbers, emails and links. Buyers order inside FarmConnect.";
    if (ABUSE_WORDS.test(text)) return "That wording isn't allowed on FarmConnect. Please describe the produce instead.";
    if (NOT_PRODUCE_WORDS.test(text)) return "FarmConnect is only for fresh produce and grain, so this can't be listed.";
    return null;
}
