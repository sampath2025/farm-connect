import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth-page-shell";
import { ForgotPasswordForm } from "@/components/password-reset-forms";
import { emailEnabled } from "@/server/email";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Forgot PIN or email · FarmConnect" };

export default function ForgotPasswordPage() {
    return (
        <AuthPageShell title="Forgot your PIN or email?" subtitle="Use your email or the mobile number you gave at checkout">
            <ForgotPasswordForm emailOn={emailEnabled()} />
        </AuthPageShell>
    );
}
