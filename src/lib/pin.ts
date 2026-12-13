/** Accounts sign in with a 4-digit PIN. The shared demo accounts keep their longer password. */
export const PIN_LENGTH = 4;

export function isPin(value: unknown): value is string {
    return typeof value === "string" && /^\d{4}$/.test(value);
}

export const PIN_MAX_TRIES = 5;
export const PIN_LOCK_MINUTES = 15;
