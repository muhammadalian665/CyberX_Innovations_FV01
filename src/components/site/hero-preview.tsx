import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

/**
 * Hero visual: an illustrative preview of the kind of business system we build
 * (a sales pipeline and delivery dashboard). It is labelled as sample data and
 * hidden from assistive tech, so it is never read as real company figures.
 */
const pipeline = [
  { stage: "New enquiries", value: 82 },
  { stage: "Qualified", value: 56 },
  { stage: "Proposal sent", value: 34 },
  { stage: "Won", value: 21 },
];

const leads = [
  { name: "Retail business", need: "E-commerce rebuild", badge: "Qualified", variant: "blue" as const },
  { name: "Logistics company", need: "Fleet CRM", badge: "Proposal", variant: "purple" as const },
  { name: "Healthcare clinic", need: "Patient booking app", badge: "Won", variant: "green" as const },
];

export function HeroPreview() {
  return (
    <VStack gap={3} aria-hidden>
      <Card elevation="high" padding={5}>
        <VStack gap={4}>
          <HStack justify="between" align="center">
            <Text weight="semibold">Sales pipeline</Text>
            <Badge label="Sample data" />
          </HStack>
          <VStack gap={3}>
            {pipeline.map((p) => (
              <ProgressBar key={p.stage} label={p.stage} value={p.value} hasValueLabel />
            ))}
          </VStack>
          <Divider />
          <List density="compact" edge="flush">
            {leads.map((l) => (
              <ListItem
                key={l.name}
                label={l.name}
                description={l.need}
                startContent={<Avatar name={l.name} size="sm" shape="rounded" tooltip={false} />}
                endContent={<Badge label={l.badge} variant={l.variant} />}
              />
            ))}
          </List>
        </VStack>
      </Card>
      <Grid columns={2} gap={3}>
        <Card elevation="med" padding={4}>
          <VStack gap={2}>
            <Text type="supporting" color="secondary">
              Delivery
            </Text>
            <ProgressBar label="Sprint 4 of 6" value={67} variant="success" hasValueLabel />
          </VStack>
        </Card>
        <Card elevation="med" padding={4}>
          <VStack gap={2}>
            <Text type="supporting" color="secondary">
              Campaign
            </Text>
            <ProgressBar label="Leads vs target" value={74} hasValueLabel />
          </VStack>
        </Card>
      </Grid>
    </VStack>
  );
}
