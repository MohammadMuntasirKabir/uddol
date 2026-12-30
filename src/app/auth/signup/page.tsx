import { firstParam } from "@/components/auth/next-url";
import { SignupForm } from "@/components/auth/signup-form";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("signup");

type SignupPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  return <SignupForm next={firstParam(params.next)} />;
}
