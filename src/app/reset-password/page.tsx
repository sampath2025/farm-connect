import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth-page-shell";
import { ResetPasswordForm } from "@/components/password-reset-forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choose a new PIN · FarmConnect" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
    const { token, error } = await searchParams;
    return (
        <AuthPageShell title="Choose a new PIN" subtitle="4 digits you'll remember">
            <ResetPasswordForm token={token ?? null} invalid={Boolean(error)} />
        </AuthPageShell>
    );
}
