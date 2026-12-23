import { Button } from "@astryxdesign/core/Button";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { site } from "@/config/site";
import { Band } from "./band";

/** The closing call to action shared by the public pages: an ultramarine field that runs into the footer. */
export function ContactCta({
  title = "Tell us what you're working on",
  body = "Share a few details about your project and we'll reply by email with next steps.",
  href = "/contact",
}: {
  title?: string;
  body?: string;
  href?: string;
}) {
  return (
    <Band tone="brand">
      <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={8} align="end">
        <VStack gap={4}>
          <Heading level={2} type="display-2" textWrap="balance">
            {title}
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            {body}
          </Text>
        </VStack>
        <HStack gap={5} wrap="wrap" vAlign="center" justify="end">
          <Button href={href} label="Start a project" variant="primary" size="lg" />
          <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>
        </HStack>
      </Grid>
    </Band>
  );
}
