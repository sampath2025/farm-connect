import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth-page-shell";
import { ForgotPasswordForm } from "@/components/password-reset-forms";
import { emailEnabled } from "@/server/email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Forgot password · FarmConnect" };

export default function ForgotPasswordPage() {
    return (
        <AuthPageShell title="Forgot your password?" subtitle="We'll email you a link to choose a new one">
            <ForgotPasswordForm emailOn={emailEnabled()} />
        </AuthPageShell>
    );
}
