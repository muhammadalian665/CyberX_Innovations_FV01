import type { ReactNode } from "react";
import { Layout } from "@astryxdesign/core/Layout";
import { Section } from "@astryxdesign/core/Section";
import { VStack } from "@astryxdesign/core/VStack";
import { BrandTheme } from "@/app/providers";

/**
 * One full-width page band with a centred 1200px content column.
 * Every public page is built from bands, so widths and vertical rhythm stay the same site-wide.
 * Vertical space is the Section's padding plus an inner stack's, because a marketing page needs
 * more air than the largest single spacing step (10).
 *
 * tone="paper" is the working surface; tone="brand" is a deep ultramarine field, used sparingly
 * (hero, closing call to action, footer).
 */
export function Band({
  children,
  variant = "transparent",
  tone = "paper",
  padding = 10,
  dividers,
}: {
  children: ReactNode;
  variant?: "section" | "transparent" | "muted";
  tone?: "paper" | "brand";
  padding?: 6 | 8 | 10;
  dividers?: Array<"top" | "bottom">;
}) {
  const band = (
    <Section
      variant={variant}
      className={tone === "brand" ? "bg-body text-primary" : undefined}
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
  return tone === "brand" ? <BrandTheme>{band}</BrandTheme> : band;
}
