import type { Metadata } from "next";
import { Button } from "@astryxdesign/core/Button";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { ContactCta } from "@/components/site/contact-cta";
import { SiteIcon } from "@/components/site/site-icon";
import { serviceAreas } from "@/content/services";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Software development, growth and sales, and digital marketing from one team. See what CyberX Innovations does in each practice.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <Band>
        <VStack gap={4} maxWidth={760}>
          <Text type="label" color="accent">
            Services
          </Text>
          <Heading level={1} type="display-1" textWrap="balance">
            Build, sell and market with one team
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            We work across three practices. Use one, or combine them: the same team can build your product,
            set up how you sell it and bring customers to it.
          </Text>
        </VStack>
      </Band>

      {serviceAreas.map((area, i) => (
        <Band key={area.slug} tone={i % 2 === 0 ? "light" : "dark"}>
          <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={10} align="start">
            <VStack gap={4}>
              <HStack gap={3} vAlign="center">
                <SiteIcon name={area.slug} size="lg" />
                <Text type="label" color="secondary" hasTabularNumbers>
                  {String(i + 1).padStart(2, "0")}
                </Text>
              </HStack>
              <Heading level={2} type="display-2">
                {area.name}
              </Heading>
              <Text type="large" weight="semibold">
                {area.headline}
              </Text>
              <Text color="secondary" textWrap="pretty">
                {area.summary}
              </Text>
              <HStack gap={3} wrap="wrap">
                <Button
                  href={`/services/${area.slug}`}
                  label={`Explore ${area.name.toLowerCase()}`}
                  variant="primary"
                />
                <Button href={`/contact?service=${area.slug}`} label="Start a project" variant="secondary" />
              </HStack>
            </VStack>
            <Grid columns={{ minWidth: 220, max: 2, repeat: "fit" }} gap={6}>
              {area.offerings.map((o) => (
                <HStack key={o.title} gap={3} vAlign="start">
                  <SiteIcon name="check" size="sm" />
                  <VStack gap={1}>
                    <Text weight="semibold">{o.title}</Text>
                    <Text type="supporting" color="secondary">
                      {o.body}
                    </Text>
                  </VStack>
                </HStack>
              ))}
            </Grid>
          </Grid>
        </Band>
      ))}

      <ContactCta
        title="Not sure where to start?"
        body="Tell us about the problem you want to solve and we'll suggest which practice, or which mix, fits."
        secondary={null}
      />
    </>
  );
}
