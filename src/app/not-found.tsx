import type { Metadata } from "next";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { SiteShell } from "@/components/site/site-shell";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <SiteShell>
      <Band>
        <VStack gap={5} paddingBlock={10} maxWidth={720}>
          <Text type="label" color="accent">
            Error 404
          </Text>
          <Heading level={1} type="display-2">
            We couldn&apos;t find that page
          </Heading>
          <Text type="large" color="secondary">
            The link may be out of date, or the page may have moved.
          </Text>
          <HStack gap={3} wrap="wrap">
            <Button href="/" label="Go to homepage" variant="primary" size="lg" />
            <Button href="/contact" label="Contact us" variant="secondary" size="lg" />
          </HStack>
        </VStack>
      </Band>
    </SiteShell>
  );
}
