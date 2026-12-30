import { SignupForm } from "@/components/auth/signup-form";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("signup");

export default function SignupPage() {
  return <SignupForm />;
}
