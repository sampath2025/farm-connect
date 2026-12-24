import type { Metadata } from "next";
import Link from "next/link";
import { AuthPageShell } from "@/components/auth-page-shell";
import { EmailResetForm, NoCodeHelp, RecoveryCodeForm } from "@/components/password-reset-forms";
import { emailEnabled } from "@/server/email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Forgot your PIN · FarmConnect" };

export default function ForgotPasswordPage() {
    return (
        <AuthPageShell title="Choose a new PIN" subtitle="Use the recovery code from when you signed up">
            <div className="flex w-full max-w-md flex-col items-center gap-5">
                <RecoveryCodeForm />
                {emailEnabled() ? <EmailResetForm /> : <NoCodeHelp />}
                <Link href="/login" className="flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">
                    Back to sign in
                </Link>
            </div>
        </AuthPageShell>
    );
}
