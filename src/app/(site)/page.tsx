import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { Photo } from "@/components/site/photo";
import { ContactCta } from "@/components/site/contact-cta";
import { OrganizationJsonLd } from "@/components/site/structured-data";
import { domains } from "@/config/site";
import { differentiators, hero, process, technologies } from "@/content/home";
import { serviceAreas } from "@/content/services";

/** Lower-cases a list item mid-sentence, leaving acronyms such as SaaS, CRM and SEO as they are. */
const sentenceCase = (t: string) => (/^[A-Z][a-z]+(\s|$)/.test(t) ? t[0]!.toLowerCase() + t.slice(1) : t);

export default function HomePage() {
  return (
    <>
      <OrganizationJsonLd />
      <Hero />
      <Process />
      <Principles />
      <ContactCta />
    </>
  );
}

/**
 * The page's one bold moment: the three practices as verbs, set large in the
 * expanded cut, each row leading to its practice.
 */
function Hero() {
  return (
    <Band tone="brand" padding={10}>
      <VStack gap={10}>
        <Grid columns={{ minWidth: 340, max: 2, repeat: "fit" }} gap={10} align="center">
          <VStack gap={5}>
            <Heading level={1} type="display-2" textWrap="balance">
              {hero.headline}
            </Heading>
            <Text type="large" color="secondary" textWrap="pretty">
              {hero.sub}
            </Text>
          </VStack>
          <Photo name="codeScreen" ratio={4 / 3} priority />
        </Grid>

        <VStack gap={0}>
          <Divider />
          {serviceAreas.map((area) => {
            const verb = domains.find((d) => d.slug === area.slug)?.short ?? area.name;
            return (
              <VStack key={area.slug} gap={0}>
                <Grid columns={{ minWidth: 280, max: 2, repeat: "fit" }} gap={4} align="center">
                  <VStack paddingBlock={5}>
                    <Text type="display-1">{verb}</Text>
                  </VStack>
                  <VStack gap={1} paddingBlock={5}>
                    <Link href={`/services/${area.slug}`}>{area.name}</Link>
                    <Text color="secondary" textWrap="pretty">
                      {area.offerings
                        .slice(0, 4)
                        .map((o, i) => (i > 0 ? sentenceCase(o.title) : o.title))
                        .join(", ")}
                      .
                    </Text>
                  </VStack>
                </Grid>
                <Divider />
              </VStack>
            );
          })}
        </VStack>

        <HStack>
          <Button href="/contact" label="Start a project" variant="primary" size="lg" />
        </HStack>
      </VStack>
    </Band>
  );
}

/** A real sequence, so it is numbered: from the first call to support after launch. */
function Process() {
  return (
    <Band>
      <VStack gap={8}>
        <VStack gap={3} maxWidth={720}>
          <Heading level={2} type="display-3">
            How a project runs
          </Heading>
          <Text type="large" color="secondary" textWrap="pretty">
            The same five steps for software, sales and marketing work, so you always know what happens next.
          </Text>
        </VStack>
        <Grid columns={{ minWidth: 190, max: 5, repeat: "fit" }} gap={6}>
          {process.map((step, i) => (
            <VStack key={step.title} gap={3}>
              <Divider />
              <Text type="large" weight="semibold" color="accent" hasTabularNumbers>
                {i + 1}
              </Text>
              <Heading level={3}>{step.title}</Heading>
              <Text color="secondary" textWrap="pretty">
                {step.body}
              </Text>
            </VStack>
          ))}
        </Grid>
      </VStack>
    </Band>
  );
}

function Principles() {
  return (
    <Band variant="section" dividers={["top", "bottom"]}>
      <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={10} align="start">
        <VStack gap={4}>
          <Heading level={2} type="display-3" textWrap="balance">
            One partner instead of three agencies
          </Heading>
          <Text color="secondary" textWrap="pretty">
            Most businesses hire a developer, a sales consultant and a marketing agency separately, then spend
            months getting them to agree. We do all three, and hold ourselves to a few rules.
          </Text>
          <Text type="supporting" color="secondary" textWrap="pretty">
            Tools we work with include {technologies.slice(0, -1).join(", ")} and {technologies.at(-1)}.
          </Text>
          <Photo name="officeLounge" ratio={3 / 2} />
        </VStack>
        <VStack gap={0}>
          {differentiators.map((d, i) => (
            <VStack key={d.title} gap={2} paddingBlock={4}>
              {i > 0 && <Divider />}
              <Heading level={3}>{d.title}</Heading>
              <Text color="secondary" textWrap="pretty">
                {d.body}
              </Text>
            </VStack>
          ))}
        </VStack>
      </Grid>
    </Band>
  );
}
