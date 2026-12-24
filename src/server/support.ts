import { and, count, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { supportMessages } from "@/db/schema";
import { DomainError } from "./errors";
import { SUPPORT_TOPICS } from "@/lib/support-topics";

export const supportInputSchema = z.object({
    name: z.string().trim().min(2, "Enter your name.").max(80),
    email: z.email("Enter an email we can answer.").trim().toLowerCase().max(200),
    topic: z.enum(SUPPORT_TOPICS.map((t) => t.value) as [string, ...string[]], "Pick what this is about."),
    message: z.string().trim().min(10, "Tell us a little more, at least 10 letters.").max(2000, "Keep it under 2,000 letters."),
});

const HOUR = 60 * 60 * 1000;
export const MESSAGES_PER_HOUR = 3;
/** Across everyone, so a script can't fill the table. */
export const MESSAGES_PER_DAY = 200;

export async function sendSupportMessage(db: Database, input: z.input<typeof supportInputSchema>, userId: string | null, now = new Date()) {
    const data = supportInputSchema.parse(input);
    const [[mine], [all]] = await Promise.all([
        db
            .select({ n: count() })
            .from(supportMessages)
            .where(and(eq(supportMessages.email, data.email), gt(supportMessages.createdAt, new Date(now.getTime() - HOUR)))),
        db.select({ n: count() }).from(supportMessages).where(gt(supportMessages.createdAt, new Date(now.getTime() - 24 * HOUR))),
    ]);
    if (mine.n >= MESSAGES_PER_HOUR || all.n >= MESSAGES_PER_DAY) {
        throw new DomainError("too_many", "We already have your messages. Please wait an hour before sending another.");
    }
    await db.insert(supportMessages).values({ ...data, userId, createdAt: now });
}

/** Messages nobody has dealt with yet, newest first. */
export async function getOpenMessages(db: Database) {
    return db.select().from(supportMessages).where(isNull(supportMessages.handledAt)).orderBy(desc(supportMessages.createdAt)).limit(100);
}

export async function markMessageHandled(db: Database, messageId: string, now = new Date()) {
    await db.update(supportMessages).set({ handledAt: now }).where(eq(supportMessages.id, messageId));
}
