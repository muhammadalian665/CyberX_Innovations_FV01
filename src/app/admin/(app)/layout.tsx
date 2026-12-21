import type { Metadata } from "next";
import { AppShell } from "@astryxdesign/core/AppShell";
import { getCurrentUser } from "@/modules/auth/dal";
import { CrmNav } from "./crm-nav";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s | CyberX CRM" },
  robots: { index: false, follow: false },
};

/**
 * The CRM frame. Pages check the session themselves (requireUser), inside
 * their own Suspense boundaries; the layout only starts the user lookup and
 * lets the navigation stream it in, so the frame never waits for it.
 */
export default function CrmLayout({ children }: LayoutProps<"/admin">) {
  const userPromise = getCurrentUser();
  return (
    <AppShell sideNav={<CrmNav userPromise={userPromise} />} contentPadding={6} variant="surface">
      {children}
    </AppShell>
  );
}
