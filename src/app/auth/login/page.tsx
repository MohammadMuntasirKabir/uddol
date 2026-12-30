import { LoginForm } from "@/components/auth/login-form";
import { firstParam } from "@/components/auth/next-url";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("login");

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = firstParam(params.next);
  const email = firstParam(params.email);
  return <LoginForm next={next} initialEmail={email} />;
}
