import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { formatMoney } from "@/modules/deals/labels";
import type { DealCard } from "@/modules/deals/queries";
import { DealStageLabel } from "./deals-board";

/** The Deals card on a client's or a lead's page. Won deals show the agreed value; the rest show the estimate. */
export function LinkedDeals({
  deals,
  newHref,
  empty,
}: {
  deals: DealCard[];
  newHref: string | null;
  empty: string;
}) {
  return (
    <Card padding={6}>
      <VStack gap={4}>
        <HStack gap={3} hAlign="between" vAlign="center">
          <Heading level={2}>Deals</Heading>
          {newHref && <Button href={newHref} label="New deal" variant="secondary" />}
        </HStack>
        {deals.length === 0 && <Text color="secondary">{empty}</Text>}
        {deals.map((d, i) => (
          <VStack key={d.id} gap={3}>
            {i > 0 && <Divider />}
            <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
              <VStack gap={0.5}>
                <Link href={`/admin/deals/${d.id}`}>{d.title}</Link>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {d.wonValue
                    ? `Agreed ${formatMoney(d.wonValue, d.currency)}`
                    : `Estimated ${formatMoney(d.estimatedValue, d.currency)}`}
                </Text>
              </VStack>
              <DealStageLabel stage={d.stage} />
            </HStack>
          </VStack>
        ))}
      </VStack>
    </Card>
  );
}
