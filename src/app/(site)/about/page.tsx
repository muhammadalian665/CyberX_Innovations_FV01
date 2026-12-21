import type { Metadata } from "next";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { ContactCta } from "@/components/site/contact-cta";
import { SiteIcon, type SiteIconName } from "@/components/site/site-icon";
import { differentiators, process } from "@/content/home";
import { serviceAreas } from "@/content/services";

export const metadata: Metadata = {
  title: "About",
  description:
    "CyberX Innovations is a technology and growth company: software development, sales and marketing planned by one team.",
  alternates: { canonical: "/about" },
};

const principleIcons: SiteIconName[] = ["team", "shield", "document", "key"];

/*
 * Positioning and working principles only, as stated elsewhere on the site.
 * EDITABLE: add the company story and team here once they're ready to publish.
 */
export default function AboutPage() {
  return (
    <>
      <Band>
        <VStack gap={4} maxWidth={760}>
          <Text type="label" color="accent">
            About
          </Text>
          <Heading level={1} type="display-1" textWrap="balance">
            One team for building, selling and marketing
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            CyberX Innovations is a technology and growth company. We bring software development, sales and
            marketing together, so the product you build and the way you sell it are planned by the same
            people.
          </Text>
        </VStack>
      </Band>

      <Band tone="light">
        <VStack gap={8}>
          <VStack gap={3} maxWidth={720}>
            <Text type="label" color="accent">
              How we operate
            </Text>
            <Heading level={2} type="display-2">
              Principles we hold ourselves to
            </Heading>
          </VStack>
          <Grid columns={{ minWidth: 300, max: 2, repeat: "fit" }} gap={8}>
            {differentiators.map((d, i) => (
              <HStack key={d.title} gap={4} vAlign="start">
                <SiteIcon name={principleIcons[i] ?? "check"} size="lg" />
                <VStack gap={2}>
                  <Heading level={3}>{d.title}</Heading>
                  <Text color="secondary" textWrap="pretty">
                    {d.body}
                  </Text>
                </VStack>
              </HStack>
            ))}
          </Grid>
        </VStack>
      </Band>

      <Band>
        <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={10} align="start">
          <VStack gap={3}>
            <Text type="label" color="accent">
              What we do
            </Text>
            <Heading level={2} type="display-2">
              Three practices that work as one
            </Heading>
            <Text color="secondary" textWrap="pretty">
              Use one practice or combine them. Because one team plans the work, nothing is lost between a
              developer, a sales consultant and a marketing agency.
            </Text>
          </VStack>
          <VStack gap={6}>
            {serviceAreas.map((area) => (
              <HStack key={area.slug} gap={4} vAlign="start">
                <SiteIcon name={area.slug} size="lg" />
                <VStack gap={1}>
                  <Link href={`/services/${area.slug}`}>{area.name}</Link>
                  <Text color="secondary">{area.headline}</Text>
                </VStack>
              </HStack>
            ))}
          </VStack>
        </Grid>
      </Band>

      <Band tone="light">
        <VStack gap={8}>
          <VStack gap={3} maxWidth={720}>
            <Text type="label" color="accent">
              How we work
            </Text>
            <Heading level={2} type="display-2">
              From first call to ongoing support
            </Heading>
          </VStack>
          <Grid columns={{ minWidth: 260, max: 2, repeat: "fit" }} gap={6}>
            {process.map((step, i) => (
              <HStack key={step.title} gap={4} vAlign="start">
                <Text type="large" weight="semibold" color="accent" hasTabularNumbers>
                  {String(i + 1).padStart(2, "0")}
                </Text>
                <VStack gap={1}>
                  <Text weight="semibold">{step.title}</Text>
                  <Text color="secondary">{step.body}</Text>
                </VStack>
              </HStack>
            ))}
          </Grid>
        </VStack>
      </Band>

      <ContactCta />
    </>
  );
}
