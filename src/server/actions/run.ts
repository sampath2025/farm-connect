import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { DomainError } from "../errors";

/** Runs a server action body and turns expected failures into a message the UI can show. */
export async function run<T>(body: () => Promise<T>): Promise<ActionResult<T>> {
    try {
        return { ok: true, data: await body() };
    } catch (error) {
        // Let Next.js handle redirect() and notFound() from inside the action.
        unstable_rethrow(error);
        if (error instanceof DomainError) return { ok: false, error: error.message };
        if (error instanceof ZodError) return { ok: false, error: error.issues[0]?.message ?? "Please check the form." };
        console.error(error);
        return { ok: false, error: "Something went wrong. Please try again." };
    }
}
