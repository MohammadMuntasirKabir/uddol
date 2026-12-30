import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("resetPassword");

function ResetFallback() {
  return (
    <div
      className="w-full max-w-[440px] py-6 lg:py-0"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading password reset…</span>
      <div className="h-8 w-40 rounded-full bg-paper-deep" />
      <div className="mt-4 h-12 w-72 max-w-full rounded-xl bg-paper-deep" />
      <div className="mt-6 h-40 w-full animate-pulse rounded-2xl border border-line bg-paper-soft motion-reduce:animate-none" />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetFallback />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
