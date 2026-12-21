import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { domains } from "@/config/site";
import { differentiators, domainBands, hero, process } from "@/content/home";

export default function HomePage() {
  return (
    <>
      <Hero />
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
      <VStack gap={8} paddingBlock={10}>
        <VStack gap={5} maxWidth={880}>
          <Heading level={1} type="display-1" textWrap="balance">
            {hero.headline}
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            {hero.sub}
          </Text>
        </VStack>
        <HStack gap={3} wrap="wrap">
          <Button href="/contact" label="Start a project" variant="primary" size="lg" />
          <Button href="/services" label="View our services" variant="secondary" size="lg" />
        </HStack>
        <Divider />
        <Grid columns={{ minWidth: 220, max: 3, repeat: "fit" }} gap={6}>
          {domains.map((d, i) => (
            <VStack key={d.slug} gap={1}>
              <Link href={`/services/${d.slug}`} weight="semibold" color="primary">
                {d.name}
              </Link>
              <Text color="secondary">{domainBands[i].title}</Text>
            </VStack>
          ))}
        </Grid>
      </VStack>
    </Band>
  );
}

function Services() {
  return (
    <Band tone="light">
      <VStack gap={8}>
        <VStack gap={3} maxWidth={720}>
          <Heading level={2} type="display-2">
            What we do
          </Heading>
          <Text type="large" color="secondary">
            Three practices that work as one team: we build the product, help you sell it, and bring the right customers to it.
          </Text>
        </VStack>
        {domainBands.map((band, i) => (
          <VStack key={band.slug} gap={6}>
            <Divider />
            <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={8}>
              <VStack gap={3}>
                <Text type="label" color="accent">
                  {domains[i].name}
                </Text>
                <Heading level={3}>{band.title}</Heading>
                <Text color="secondary">{band.body}</Text>
                <Link href={`/services/${band.slug}`}>Explore {domains[i].name.toLowerCase()} services</Link>
              </VStack>
              <List hasDividers density="compact">
                {band.services.map((s) => (
                  <ListItem key={s} label={s} />
                ))}
              </List>
            </Grid>
          </VStack>
        ))}
      </VStack>
    </Band>
  );
}

function WhyUs() {
  return (
    <Band>
      <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={10}>
        <VStack gap={3}>
          <Heading level={2} type="display-2">
            Why CyberX
          </Heading>
          <Text type="large" color="secondary">
            Most businesses hire a developer, a sales consultant and a marketing agency separately, then spend months
            getting them to agree. We bring all three under one roof.
          </Text>
        </VStack>
        <Grid columns={{ minWidth: 240, max: 2, repeat: "fit" }} gap={6}>
          {differentiators.map((d) => (
            <VStack key={d.title} gap={2}>
              <Heading level={3}>{d.title}</Heading>
              <Text color="secondary">{d.body}</Text>
            </VStack>
          ))}
        </Grid>
      </Grid>
    </Band>
  );
}

function Process() {
  return (
    <Band variant="muted" dividers={["top", "bottom"]}>
      <VStack gap={8}>
        <VStack gap={3} maxWidth={720}>
          <Heading level={2} type="display-2">
            How we work
          </Heading>
          <Text type="large" color="secondary">
            Every engagement follows the same five stages, so you always know what happens next.
          </Text>
        </VStack>
        <Grid columns={{ minWidth: 180, max: 5, repeat: "fit" }} gap={6}>
          {process.map((p, i) => (
            <VStack key={p.title} gap={2}>
              <Text type="label" color="accent" hasTabularNumbers>
                Step {i + 1}
              </Text>
              <Heading level={3}>{p.title}</Heading>
              <Text color="secondary">{p.body}</Text>
            </VStack>
          ))}
        </Grid>
      </VStack>
    </Band>
  );
}

function ContactCta() {
  return (
    <Band>
      <HStack justify="between" align="center" wrap="wrap" gap={6}>
        <VStack gap={2} maxWidth={720}>
          <Heading level={2} type="display-2">
            Tell us what you&apos;re working on
          </Heading>
          <Text type="large" color="secondary">
            Share a few details about your project and we&apos;ll get back to you.
          </Text>
        </VStack>
        <Button href="/contact" label="Start a project" variant="primary" size="lg" />
      </HStack>
    </Band>
  );
}
