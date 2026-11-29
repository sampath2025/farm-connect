/**
 * Restaurant orders run on a next-morning route, like Ninjacart and Udaan: farmers harvest
 * overnight against the orders placed before the cut-off, and the route delivers in the morning.
 * All dates are calendar days in India (IST, UTC+5:30, no daylight saving).
 */

export const CUTOFF_HOUR_IST = 22;
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** The IST calendar date of an instant, as YYYY-MM-DD. */
export function istDate(at: Date): string {
    return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

/** The instant the cut-off falls for a delivery date: 10 pm IST the evening before. */
export function cutoffFor(deliveryDate: string): Date {
    const evening = addDays(deliveryDate, -1);
    const hh = String(CUTOFF_HOUR_IST).padStart(2, "0");
    return new Date(`${evening}T${hh}:00:00+05:30`);
}

/** The morning a restaurant order placed now is delivered: tomorrow before the cut-off, otherwise the day after. */
export function nextRouteDate(now: Date): string {
    const tomorrow = addDays(istDate(now), 1);
    return now < cutoffFor(tomorrow) ? tomorrow : addDays(tomorrow, 1);
}

const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "Tomorrow", "Today" or a short date, for a YYYY-MM-DD delivery date seen at `now`. */
export function describeDeliveryDate(deliveryDate: string, now = new Date()): string {
    const today = istDate(now);
    if (deliveryDate === today) return "today";
    if (deliveryDate === addDays(today, 1)) return "tomorrow";
    return dayFormat.format(new Date(`${deliveryDate}T00:00:00Z`));
}
