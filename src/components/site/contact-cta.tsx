import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "./band";

/** The closing call to action shared by the public pages. */
export function ContactCta({
  title = "Tell us what you're working on",
  body = "Share a few details about your project and we'll get back to you with next steps.",
  href = "/contact",
  secondary = { href: "/services", label: "Browse services" },
}: {
  title?: string;
  body?: string;
  href?: string;
  secondary?: { href: string; label: string } | null;
}) {
  return (
    <Band>
      <Card variant="blue" padding={10} elevation="high">
        <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={6} align="center">
          <VStack gap={3}>
            <Heading level={2} type="display-2">
              {title}
            </Heading>
            <Text type="large" color="secondary">
              {body}
            </Text>
          </VStack>
          <HStack gap={3} wrap="wrap" justify="end" vAlign="center">
            <Button href={href} label="Start a project" variant="primary" size="lg" />
            {secondary && <Link href={secondary.href}>{secondary.label}</Link>}
          </HStack>
        </Grid>
      </Card>
    </Band>
  );
}
