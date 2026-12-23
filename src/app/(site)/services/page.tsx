import type { Metadata } from "next";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { ContactCta } from "@/components/site/contact-cta";
import { Photo } from "@/components/site/photo";
import { domains } from "@/config/site";
import { practicePhotos } from "@/content/photos";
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
          <Heading level={1} type="display-2" textWrap="balance">
            Build, sell and market with one team
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            We work across three practices. Use one, or combine them: the same team can build your product,
            set up how you sell it and bring customers to it.
          </Text>
        </VStack>
      </Band>

      <Band padding={6}>
        <VStack gap={0}>
          {serviceAreas.map((area) => (
            <VStack key={area.slug} gap={0}>
              <Divider />
              <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={10} align="start">
                <VStack gap={4} paddingBlock={10}>
                  <Text type="display-1" color="accent">
                    {domains.find((d) => d.slug === area.slug)?.short}
                  </Text>
                  <Heading level={2} type="display-3">
                    {area.name}
                  </Heading>
                  <Text type="large" textWrap="pretty">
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
                    <Button
                      href={`/contact?service=${area.slug}`}
                      label="Start a project"
                      variant="secondary"
                    />
                  </HStack>
                  <Photo name={practicePhotos[area.slug]} />
                </VStack>
                <Grid columns={{ minWidth: 220, max: 2, repeat: "fit" }} gap={6} className="lg:pt-16">
                  {area.offerings.map((o) => (
                    <VStack key={o.title} gap={1}>
                      <Text weight="semibold">{o.title}</Text>
                      <Text type="supporting" color="secondary" textWrap="pretty">
                        {o.body}
                      </Text>
                    </VStack>
                  ))}
                </Grid>
              </Grid>
            </VStack>
          ))}
          <Divider />
        </VStack>
      </Band>

      <ContactCta
        title="Not sure where to start?"
        body="Tell us about the problem you want to solve and we'll suggest which practice, or which mix, fits."
      />
    </>
  );
}
