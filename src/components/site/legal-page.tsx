import type { ReactNode } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Band } from "./band";

export type LegalSection = { heading: string; body: ReactNode };

/** A long-form text page (privacy policy, terms) set in one readable column. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: ReactNode;
  sections: LegalSection[];
}) {
  return (
    <Band>
      <VStack gap={8} maxWidth={760}>
        <VStack gap={3}>
          <Text type="label" color="accent">
            Legal
          </Text>
          <Heading level={1} type="display-2">
            {title}
          </Heading>
          <Text color="secondary">Last updated {updated}</Text>
        </VStack>
        <Text type="large" textWrap="pretty">
          {intro}
        </Text>
        {sections.map((s) => (
          <VStack key={s.heading} gap={3}>
            <Heading level={2}>{s.heading}</Heading>
            {s.body}
          </VStack>
        ))}
      </VStack>
    </Band>
  );
}

/** Body paragraph for a legal section. */
export function P({ children }: { children: ReactNode }) {
  return <Text textWrap="pretty">{children}</Text>;
}

/** Bulleted list for a legal section. */
export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <List listStyle="disc" density="compact" edge="flush">
      {items.map((item, i) => (
        <ListItem key={i} label={<Text textWrap="pretty">{item}</Text>} />
      ))}
    </List>
  );
}
