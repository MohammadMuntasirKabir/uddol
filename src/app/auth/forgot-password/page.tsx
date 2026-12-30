import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("forgotPassword");

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
