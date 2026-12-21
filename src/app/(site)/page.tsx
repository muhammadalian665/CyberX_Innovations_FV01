import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { ContactCta } from "@/components/site/contact-cta";
import { HeroPreview } from "@/components/site/hero-preview";
import { SiteIcon, type SiteIconName } from "@/components/site/site-icon";
import { OrganizationJsonLd } from "@/components/site/structured-data";
import { domains } from "@/config/site";
import { differentiators, hero, process, technologies } from "@/content/home";
import { serviceAreas } from "@/content/services";

const whyIcons: SiteIconName[] = ["team", "shield", "document", "key"];

export default function HomePage() {
  return (
    <>
      <OrganizationJsonLd />
      <Hero />
      <Technologies />
      <Services />
      <WhyUs />
      <Process />
      <ContactCta />
    </>
  );
}

function Hero() {
  return (
    <Band padding={10}>
      <Grid columns={{ minWidth: 380, max: 2, repeat: "fit" }} gap={10} align="center">
        <VStack gap={6}>
          <HStack gap={2} wrap="wrap">
            {domains.map((d) => (
              <Token key={d.slug} label={d.name} href={`/services/${d.slug}`} size="sm" />
            ))}
          </HStack>
          <Heading level={1} type="display-1" textWrap="balance">
            {hero.headline}
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            {hero.sub}
          </Text>
          <HStack gap={3} wrap="wrap">
            <Button href="/contact" label="Start a project" variant="primary" size="lg" />
            <Button href="/services" label="View our services" variant="secondary" size="lg" />
          </HStack>
        </VStack>
        <HeroPreview />
      </Grid>
    </Band>
  );
}

function Technologies() {
  return (
    <Band variant="muted" padding={6} dividers={["top", "bottom"]}>
      <VStack gap={4}>
        <Text type="label" color="secondary">
          Technologies and platforms we work with
        </Text>
        <HStack gap={2} wrap="wrap">
          {technologies.map((t) => (
            <Token key={t} label={t} />
          ))}
        </HStack>
      </VStack>
    </Band>
  );
}

function Services() {
  return (
    <Band tone="light">
      <VStack gap={8}>
        <VStack gap={3} maxWidth={720}>
          <Text type="label" color="accent">
            Services
          </Text>
          <Heading level={2} type="display-2">
            Three practices, one team
          </Heading>
          <Text type="large" color="secondary">
            We build the product, help you sell it, and bring the right customers to it.
          </Text>
        </VStack>
        <Grid columns={{ minWidth: 300, max: 3, repeat: "fit" }} gap={4}>
          {serviceAreas.map((area) => (
            <ClickableCard
              key={area.slug}
              label={`${area.name} services`}
              href={`/services/${area.slug}`}
              padding={6}
              elevation="low"
            >
              <VStack gap={4}>
                <SiteIcon name={area.slug} size="lg" />
                <VStack gap={2}>
                  <Heading level={3}>{area.name}</Heading>
                  <Text color="secondary">{area.summary}</Text>
                </VStack>
                <Divider />
                <List density="compact" edge="flush">
                  {area.offerings.slice(0, 5).map((o) => (
                    <ListItem
                      key={o.title}
                      label={o.title}
                      startContent={<SiteIcon name="check" size="sm" />}
                    />
                  ))}
                </List>
                <Text color="accent" weight="semibold">
                  Explore {area.name.toLowerCase()} →
                </Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>
      </VStack>
    </Band>
  );
}

function WhyUs() {
  return (
    <Band>
      <VStack gap={8}>
        <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={8} align="end">
          <VStack gap={3}>
            <Text type="label" color="accent">
              Why CyberX
            </Text>
            <Heading level={2} type="display-2">
              One partner instead of three agencies
            </Heading>
          </VStack>
          <Text type="large" color="secondary">
            Most businesses hire a developer, a sales consultant and a marketing agency separately, then spend
            months getting them to agree. We bring all three under one roof.
          </Text>
        </Grid>
        <Grid columns={{ minWidth: 240, max: 4, repeat: "fit" }} gap={4}>
          {differentiators.map((d, i) => (
            <Card key={d.title} padding={5} variant="muted">
              <VStack gap={3}>
                <SiteIcon name={whyIcons[i]} size="lg" />
                <Heading level={3}>{d.title}</Heading>
                <Text color="secondary">{d.body}</Text>
              </VStack>
            </Card>
          ))}
        </Grid>
      </VStack>
    </Band>
  );
}

function Process() {
  return (
    <Band tone="light">
      <VStack gap={8}>
        <VStack gap={3} maxWidth={720}>
          <Text type="label" color="accent">
            How we work
          </Text>
          <Heading level={2} type="display-2">
            A clear path from first call to launch
          </Heading>
        </VStack>
        <Grid columns={{ minWidth: 200, max: 5, repeat: "fit" }} gap={4}>
          {process.map((p, i) => (
            <Card key={p.title} padding={5} elevation="low">
              <VStack gap={3}>
                <Text type="display-3" color="accent" hasTabularNumbers>
                  {String(i + 1).padStart(2, "0")}
                </Text>
                <Heading level={3}>{p.title}</Heading>
                <Text color="secondary">{p.body}</Text>
              </VStack>
            </Card>
          ))}
        </Grid>
      </VStack>
    </Band>
  );
}
