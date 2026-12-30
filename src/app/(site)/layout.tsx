import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { skipLinkClass } from "@/components/ui/styles";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className={skipLinkClass}>
        Skip to main content
      </a>
      <SiteHeader />
      <main
        id="main"
        tabIndex={-1}
        className="flex-1 scroll-mt-[70px] focus:outline-none"
      >
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
