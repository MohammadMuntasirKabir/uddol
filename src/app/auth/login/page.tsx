import { LoginForm } from "@/components/auth/login-form";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("login");

export default function LoginPage() {
  return <LoginForm />;
}
