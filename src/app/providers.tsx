"use client";

import NextLink from "next/link";
import { useEffect, type ReactNode } from "react";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import { defaultThemeSlug, themes } from "@/astryx-themes";

/** App-wide providers: the CyberX theme on paper (light mode), and Next.js routing for every Astryx link. */
export function Providers({ children }: { children: ReactNode }) {
  // Parent effects run after every child's, so this marks the moment the whole page is interactive.
  // End-to-end tests wait for it before clicking controls that need JavaScript.
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  return (
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <LinkProvider component={NextLink}>
        {/* Paints the theme's page colour behind everything, including content outside AppShell. */}
        <VStack className="min-h-dvh bg-body text-primary">{children}</VStack>
      </LinkProvider>
    </Theme>
  );
}

/** A brand field: the theme's dark mode, which is the logo's deep ultramarine rather than black. */
export function BrandTheme({ children }: { children: ReactNode }) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="dark">
      {children}
    </Theme>
  );
}
