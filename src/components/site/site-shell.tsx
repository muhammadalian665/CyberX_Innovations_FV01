import type { ReactNode } from "react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/**
 * Public site frame: sticky top navigation that collapses into a drawer on
 * small screens, the page content, then the footer.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <AppShell height="auto" variant="surface" topNav={<SiteHeader />}>
        {children}
      </AppShell>
      {/* Outside the main landmark so it stays the page's contentinfo landmark. */}
      <SiteFooter />
    </>
  );
}
