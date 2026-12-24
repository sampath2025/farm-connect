const BY_NAME: [RegExp, string][] = [
    [/onion/i, "🧅"],
    [/potato/i, "🥔"],
    [/tomato/i, "🍅"],
    [/brinjal/i, "🍆"],
    [/chill/i, "🌶️"],
    [/sweet corn|maize/i, "🌽"],
    [/carrot/i, "🥕"],
    [/cabbage|spinach|fenugreek/i, "🥬"],
    [/cauliflower/i, "🥦"],
    [/gourd/i, "🥒"],
    [/okra|bean/i, "🫛"],
    [/mango/i, "🥭"],
    [/banana/i, "🍌"],
    [/papaya|guava|custard/i, "🍈"],
    [/watermelon/i, "🍉"],
    [/lemon/i, "🍋"],
    [/turmeric/i, "🫚"],
    [/rice|jowar/i, "🌾"],
    [/gram/i, "🫘"],
];
const BY_CATEGORY: Record<string, string> = { vegetable: "🥬", fruit: "🍎", herb: "🌿", grain: "🌾" };

/** The drawing shown for produce that has no photo, or whose photo didn't load. */
export function produceEmoji(name: string, category?: string): string {
    return BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ?? BY_CATEGORY[category ?? ""] ?? "🌱";
}
