import type { Metadata } from "next";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "@/components/site/band";
import { site } from "@/config/site";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Tell CyberX Innovations about your software, sales or marketing project. Share a few details and we'll be in touch.",
  alternates: { canonical: "/contact" },
};

const steps = [
  {
    title: "We review your enquiry",
    body: "Someone from the team reads every message and checks how we can help.",
  },
  {
    title: "We arrange a call",
    body: "A short conversation to understand your goals, timeline and constraints.",
  },
  {
    title: "You receive a proposal",
    body: "Scope, approach, timeline and cost in writing, with no obligation.",
  },
];

export default function ContactPage() {
  return (
    <Band>
      <Grid columns={{ minWidth: 340, max: 2, repeat: "fit" }} gap={10} align="start">
        <VStack gap={6}>
          <VStack gap={3}>
            <Text type="label" color="accent">
              Contact
            </Text>
            <Heading level={1} type="display-2">
              Start a project
            </Heading>
            <Text type="large" color="secondary">
              Tell us what you&apos;re building or what you want to improve. The more detail you share, the
              more useful our first conversation will be.
            </Text>
          </VStack>
          <Divider />
          <VStack gap={4}>
            <Heading level={2}>What happens next</Heading>
            {steps.map((s, i) => (
              <VStack key={s.title} gap={1}>
                <Text weight="semibold">
                  {i + 1}. {s.title}
                </Text>
                <Text color="secondary">{s.body}</Text>
              </VStack>
            ))}
          </VStack>
          <Divider />
          <VStack gap={1}>
            <Text color="secondary">Email</Text>
            <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>
          </VStack>
        </VStack>
        <Card padding={6} elevation="med">
          <ContactForm />
        </Card>
      </Grid>
    </Band>
  );
}
