import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth-page-shell";
import { ResetPasswordForm } from "@/components/password-reset-forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Choose a new password · FarmConnect" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
    const { token, error } = await searchParams;
    return (
        <AuthPageShell title="Choose a new password" subtitle="Pick something you don't use anywhere else">
            <ResetPasswordForm token={token ?? null} invalid={Boolean(error)} />
        </AuthPageShell>
    );
}
