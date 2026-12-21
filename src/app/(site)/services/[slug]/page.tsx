import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BreadcrumbItem, Breadcrumbs } from "@astryxdesign/core/Breadcrumbs";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { Faq } from "@/components/site/faq";
import { SiteIcon } from "@/components/site/site-icon";
import { site } from "@/config/site";
import { getServiceArea, serviceAreas } from "@/content/services";

export function generateStaticParams() {
  return serviceAreas.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/services/[slug]">): Promise<Metadata> {
  const area = getServiceArea((await params).slug);
  if (!area) return {};
  return {
    title: area.title,
    description: area.metaDescription,
    alternates: { canonical: `/services/${area.slug}` },
  };
}

export default async function ServiceAreaPage({ params }: PageProps<"/services/[slug]">) {
  const area = getServiceArea((await params).slug);
  if (!area) notFound();
  const others = serviceAreas.filter((a) => a.slug !== area.slug);
  const contactHref = `/contact?service=${area.slug}`;

  return (
    <Band>
      <VStack gap={8}>
        <Breadcrumbs>
          <BreadcrumbItem href="/services">Services</BreadcrumbItem>
          <BreadcrumbItem>{area.name}</BreadcrumbItem>
        </Breadcrumbs>

        <Grid columns={{ minWidth: 320, max: 2, repeat: "fit" }} gap={10} align="start">
          <VStack gap={10}>
            <VStack gap={4}>
              <HStack gap={3} vAlign="center">
                <SiteIcon name={area.slug} size="lg" />
                <Text type="label" color="accent">
                  {area.name}
                </Text>
              </HStack>
              <Heading level={1} type="display-1" textWrap="balance">
                {area.title}
              </Heading>
              <Text type="large" color="secondary" textWrap="pretty">
                {area.intro}
              </Text>
            </VStack>

            <VStack gap={4}>
              <Heading level={2}>What we do</Heading>
              <List edge="flush" hasDividers>
                {area.offerings.map((o) => (
                  <ListItem
                    key={o.title}
                    label={<Text weight="semibold">{o.title}</Text>}
                    description={
                      <Text type="supporting" color="secondary">
                        {o.body}
                      </Text>
                    }
                    startContent={<SiteIcon name="check" size="sm" />}
                  />
                ))}
              </List>
            </VStack>

            <VStack gap={5}>
              <Heading level={2}>How we work</Heading>
              {area.approach.map((step, i) => (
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
            </VStack>

            <VStack gap={4}>
              <Heading level={2}>Tools and platforms</Heading>
              <HStack gap={2} wrap="wrap">
                {area.tools.map((t) => (
                  <Token key={t} label={t} />
                ))}
              </HStack>
            </VStack>

            <VStack gap={4}>
              <Heading level={2}>Questions</Heading>
              <Faq items={area.faqs} />
            </VStack>
          </VStack>

          <VStack gap={4} className="sticky top-8 self-start">
            <Card padding={6} elevation="med">
              <VStack gap={4}>
                <Heading level={2}>Start a project</Heading>
                <Text color="secondary">
                  Tell us what you need and we&apos;ll reply by email to arrange a first call.
                </Text>
                <Button href={contactHref} label="Start a project" variant="primary" size="lg" width="100%" />
                <Divider />
                <VStack gap={1}>
                  <Text type="supporting" color="secondary">
                    Prefer email?
                  </Text>
                  <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>
                </VStack>
              </VStack>
            </Card>
            <Card padding={6} variant="muted">
              <VStack gap={3}>
                <Text type="label" color="secondary">
                  Other practices
                </Text>
                {others.map((o) => (
                  <VStack key={o.slug} gap={1}>
                    <Link href={`/services/${o.slug}`}>{o.name}</Link>
                    <Text type="supporting" color="secondary">
                      {o.headline}
                    </Text>
                  </VStack>
                ))}
              </VStack>
            </Card>
          </VStack>
        </Grid>
      </VStack>
    </Band>
  );
}
