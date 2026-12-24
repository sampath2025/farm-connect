"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { SUPPORT_TOPICS } from "@/lib/support-topics";
import { sendSupportMessageAction } from "@/server/actions/support";
import { cn } from "@/lib/utils";

export function ContactForm({ name, email, topic }: { name: string; email: string; topic: string }) {
    const [form, setForm] = useState({ name, email, topic, message: "", website: "" });
    const [sent, setSent] = useState(false);
    const [pending, startTransition] = useTransition();
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });

    if (sent) {
        return (
            <div role="status" className="rounded-3xl border bg-card p-6">
                <CheckCircle2 aria-hidden className="h-8 w-8 text-primary" />
                <p className="mt-3 text-lg font-semibold">We have your message</p>
                <p className="text-muted-foreground">We&apos;ll answer at {form.email}.</p>
            </div>
        );
    }
    return (
        <form
            className="space-y-5 rounded-3xl border bg-card p-5 sm:p-6"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await sendSupportMessageAction(form);
                    if (!result.ok) return void toast.error(result.error);
                    setSent(true);
                });
            }}
        >
            <Field label="What is it about?">
                <select className={inputClass} value={form.topic} onChange={set("topic")} required>
                    <option value="" disabled>
                        Choose one
                    </option>
                    {SUPPORT_TOPICS.map((t) => (
                        <option key={t.value} value={t.value}>
                            {t.label}
                        </option>
                    ))}
                </select>
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Your name">
                    <input className={inputClass} value={form.name} onChange={set("name")} required minLength={2} maxLength={80} autoComplete="name" />
                </Field>
                <Field label="Your email">
                    <input className={inputClass} type="email" value={form.email} onChange={set("email")} required maxLength={200} autoComplete="email" autoCapitalize="none" />
                </Field>
            </div>
            <Field label="Your message" hint="For an order, add its number. Never send your PIN or recovery code.">
                <textarea className={cn(inputClass, "h-auto py-3")} rows={5} value={form.message} onChange={set("message")} required minLength={10} maxLength={2000} />
            </Field>
            {/* Hidden from people; scripts that fill every box give themselves away. */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label>
                    Website
                    <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
                </label>
            </div>
            <Button type="submit" disabled={pending} className="h-12 w-full text-base sm:w-auto">
                {pending ? "Sending…" : "Send message"}
            </Button>
        </form>
    );
}
