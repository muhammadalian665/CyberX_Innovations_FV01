import type { ReactNode } from "react";
import { Layout } from "@astryxdesign/core/Layout";
import { Section } from "@astryxdesign/core/Section";
import { VStack } from "@astryxdesign/core/VStack";
import { LightTheme } from "@/app/providers";

/**
 * One full-width page band with a centred 1200px content column.
 * Every public page is built from bands, so widths and vertical rhythm stay the same site-wide.
 * Vertical space is the Section's padding plus an inner stack's, because a marketing page needs
 * more air than the largest single spacing step (10).
 */
export function Band({
  children,
  variant = "transparent",
  tone = "dark",
  padding = 10,
  dividers,
}: {
  children: ReactNode;
  variant?: "section" | "transparent" | "muted";
  tone?: "dark" | "light";
  padding?: 6 | 8 | 10;
  dividers?: Array<"top" | "bottom">;
}) {
  const band = (
    <Section
      variant={tone === "light" ? "section" : variant}
      paddingBlock={padding}
      paddingInline={0}
      dividers={dividers}
    >
      <Layout
        height="auto"
        contentWidth={1200}
        content={
          <VStack paddingBlock={padding} paddingInline={4}>
            {children}
          </VStack>
        }
      />
    </Section>
  );
  return tone === "light" ? <LightTheme>{band}</LightTheme> : band;
}
