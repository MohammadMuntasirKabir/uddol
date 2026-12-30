import { AccountView } from "@/components/account-view";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("account");

export default function AccountPage() {
  return <AccountView />;
}
