import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { firstParam } from "@/components/auth/next-url";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("forgotPassword");

type ForgotPasswordPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const params = await searchParams;
  return <ForgotPasswordForm initialEmail={firstParam(params.email)} />;
}
