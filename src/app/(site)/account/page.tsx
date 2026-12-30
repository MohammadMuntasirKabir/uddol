import { AccountView } from "@/components/account-view";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("account");

// No-JS fallback. Rendered as raw HTML inside <noscript> so the markup is only parsed when
// scripting is off, and React never tries to hydrate JSX children inside a noscript element.
const NO_SCRIPT_FALLBACK = `
  <section class="wrap py-14 md:py-20">
    <div class="max-w-xl">
      <p class="eyebrow text-clay">Your account</p>
      <h1 class="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
        Sign in to your account.
      </h1>
      <p class="mt-4 text-[15px] leading-relaxed text-ink-soft">
        The account dashboard checks your session and loads your profile, bookings and saved
        travellers in the browser. Turn JavaScript on to continue, or sign in again.
      </p>
      <div class="mt-7 flex flex-wrap gap-3">
        <a href="/auth/login" class="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-ink px-6 text-[14px] font-bold text-paper">
          Sign in
        </a>
        <a href="/" class="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line-strong px-6 text-[14px] font-bold text-ink">
          Back to home
        </a>
      </div>
      <p class="mt-6 text-[13px] text-ink-soft">
        Need help?
        <a href="/help" class="font-semibold text-ink underline decoration-marigold-deep decoration-2 underline-offset-4">
          Visit the help centre
        </a>
        .
      </p>
    </div>
  </section>
`;

export default function AccountPage() {
  return (
    <>
      <noscript dangerouslySetInnerHTML={{ __html: NO_SCRIPT_FALLBACK }} />
      <AccountView />
    </>
  );
}
