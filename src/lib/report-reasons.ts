/** Why a buyer can report a listing. */
export const REPORT_REASONS = [
    { value: "wrong", label: "It isn't what it says", hint: "Wrong photo, price, weight or produce" },
    { value: "unsafe", label: "Unsafe or spoiled food", hint: "It could make someone ill" },
    { value: "not_produce", label: "Not fresh produce", hint: "Something that shouldn't be sold here" },
    { value: "offensive", label: "Offensive or abusive", hint: "Insults, threats, hate or sexual content" },
    { value: "scam", label: "Scam or spam", hint: "Asks for money or contact outside the app" },
    { value: "other", label: "Something else", hint: "Tell us in a few words" },
] as const;
