/**
 * The buyer's view of an order's journey: placed, confirmed, on the way, delivered. Built from the
 * order's status events so each step shows when it happened. Pure, so it can be tested on its own.
 */
import { addDays, istDate } from "./delivery-date";

export type TimelineStatus = "pending" | "confirmed" | "out_for_delivery" | "delivered" | "cancelled";

export type TimelineInput = {
    status: TimelineStatus;
    buyerType: "restaurant" | "household";
    createdAt: Date;
    deliveryDate: string | null;
    deliverySlot: { startsAt: Date; endsAt: Date } | null;
    events: { status: TimelineStatus; at: Date }[];
};

export type StepState = "done" | "current" | "upcoming" | "cancelled";

export type TimelineStep = {
    key: TimelineStatus;
    label: string;
    detail: string;
    state: StepState;
    /** When this step happened, if it has and the time is known. */
    at?: Date;
};

export type Timeline = {
    headline: string;
    subline: string;
    steps: TimelineStep[];
    /** Share of the journey done, 0 to 1, for a compact progress bar. */
    progress: number;
    /** Still moving, so the page is worth refreshing. */
    live: boolean;
    late: boolean;
};

const FLOW = ["pending", "confirmed", "out_for_delivery", "delivered"] as const;

const STEP_TEXT: Record<(typeof FLOW)[number], { label: string; detail: string }> = {
    pending: { label: "Order placed", detail: "Sent to the farms." },
    confirmed: { label: "Confirmed", detail: "Farmers are harvesting and packing it." },
    out_for_delivery: { label: "On the way", detail: "Picked up from the farms. Keep your delivery code ready." },
    delivered: { label: "Delivered", detail: "Handed over with your delivery code." },
};

// How full the compact bar is at each step: a sliver once placed, full once delivered.
const PROGRESS = [0.1, 0.4, 0.75, 1];

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "8:42 am", in India time. */
export function formatTime(at: Date): string {
    return timeFormat.format(at).toLowerCase();
}

/** "today", "tomorrow", "yesterday" or "Wed, 2 Dec" for a YYYY-MM-DD date seen at `now`. */
export function dayWord(date: string, now: Date): string {
    const today = istDate(now);
    if (date === today) return "today";
    if (date === addDays(today, 1)) return "tomorrow";
    if (date === addDays(today, -1)) return "yesterday";
    return dayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** "7:00 to 10:00 am" or "11:00 am to 1:00 pm" for a slot. */
export function slotWindow(slot: { startsAt: Date; endsAt: Date }): string {
    const start = formatTime(slot.startsAt);
    const end = formatTime(slot.endsAt);
    const [startTime, startHalf] = start.split(" ");
    const [, endHalf] = end.split(" ");
    return startHalf === endHalf ? `${startTime} to ${end}` : `${start} to ${end}`;
}

/** When each status first happened, from the order's events. */
function firstTimes(events: TimelineInput["events"]) {
    const times = new Map<TimelineStatus, Date>();
    for (const event of [...events].sort((a, b) => a.at.getTime() - b.at.getTime())) {
        if (!times.has(event.status)) times.set(event.status, event.at);
    }
    return times;
}

export function buildTimeline(order: TimelineInput, now = new Date()): Timeline {
    const times = firstTimes(order.events);
    if (!times.has("pending")) times.set("pending", order.createdAt);

    const cancelled = order.status === "cancelled";
    // How far it got: for a cancelled order, the last step it reached before the cancel.
    const reached = cancelled
        ? Math.max(0, ...FLOW.map((step, index) => (times.has(step) ? index : 0)))
        : FLOW.indexOf(order.status as (typeof FLOW)[number]);

    const steps: TimelineStep[] = FLOW.slice(0, cancelled ? reached + 1 : FLOW.length).map((key, index) => ({
        key,
        ...STEP_TEXT[key],
        state: index < reached ? "done" : index === reached ? (key === "delivered" || cancelled ? "done" : "current") : "upcoming",
        at: index <= reached ? times.get(key) : undefined,
    }));
    if (cancelled) {
        steps.push({
            key: "cancelled",
            label: "Cancelled",
            detail: "This order won't be delivered. Stock went back to the farms.",
            state: "cancelled",
            at: times.get("cancelled"),
        });
    }

    const day = order.deliveryDate ? dayWord(order.deliveryDate, now) : null;
    const window = order.deliverySlot ? slotWindow(order.deliverySlot) : null;
    const dueBy = order.deliverySlot?.endsAt;
    const late = !cancelled && order.status !== "delivered" && !!dueBy && now > dueBy;

    let headline: string;
    let subline: string;
    if (cancelled) {
        const at = times.get("cancelled");
        headline = "Cancelled";
        subline = at ? `Cancelled ${dayWord(istDate(at), now)} at ${formatTime(at)}.` : "This order was cancelled.";
    } else if (order.status === "delivered") {
        const at = times.get("delivered");
        headline = at ? `Delivered ${dayWord(istDate(at), now)} at ${formatTime(at)}` : "Delivered";
        subline = "Thanks for buying straight from the farms.";
    } else {
        const when = window ? `${day ?? "soon"}, ${window}` : day ? (day === "today" ? "this morning" : `${day} morning`) : "on the next morning route";
        headline = `Arriving ${when}`;
        subline = late
            ? "Running a little late. Your delivery partner is still on the way."
            : order.status === "out_for_delivery"
              ? "On the way from the farms. Have your delivery code ready."
              : order.status === "confirmed"
                ? "Confirmed. Farmers are packing your order."
                : "Waiting for the farms to confirm.";
    }

    return {
        headline,
        subline,
        steps,
        progress: cancelled ? 0 : PROGRESS[reached],
        live: !cancelled && order.status !== "delivered",
        late,
    };
}
