import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { NoAccess } from "@/components/admin/no-access";
import { formatDay } from "@/lib/format";
import { can } from "@/lib/rbac";
import { requireUser } from "@/modules/auth/dal";
import { DEAL_STAGE_LABELS, formatMoney } from "@/modules/deals/labels";
import { getPipeline, parseDealFilters, type DealCard, type MoneyTotal } from "@/modules/deals/queries";
import { DealStageLabel, DealsFilterBar, MoveDealSelector } from "./deals-board";

export const metadata: Metadata = { title: "Deals" };

export default function DealsPage({ searchParams }: PageProps<"/admin/deals">) {
  return (
    <Suspense fallback={<Skeleton height={520} />}>
      <Pipeline searchParams={searchParams} />
    </Suspense>
  );
}

const money = (totals: MoneyTotal[], none: string) =>
  totals.length ? totals.map((t) => formatMoney(t.amount, t.currency)).join(", ") : none;

async function Pipeline({ searchParams }: { searchParams: PageProps<"/admin/deals">["searchParams"] }) {
  const user = await requireUser();
  if (!can(user.role, "deal.view")) return <NoAccess />;
  const filters = parseDealFilters(await searchParams);
  const { stages, openEstimated, wonThisYear, closed } = await getPipeline(user, filters);
  const canMove = can(user.role, "deal.update");
  const openCount = stages.reduce((sum, s) => sum + s.deals.length, 0);

  const tiles = [
    {
      label: "Open pipeline",
      value: money(openEstimated, "0"),
      hint: `Estimated value of ${openCount === 1 ? "1 open deal" : `${openCount} open deals`}. A forecast, not revenue.`,
    },
    {
      label: `Won in ${new Date().getUTCFullYear()}`,
      value: money(wonThisYear, "0"),
      hint: "The value agreed on deals marked as won this year.",
    },
  ];

  return (
    <VStack gap={6}>
      <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
        <Heading level={1}>Deals</Heading>
        {can(user.role, "deal.create") && (
          <Button href="/admin/deals/new" label="New deal" variant="primary" />
        )}
      </HStack>

      <Grid columns={{ minWidth: 240, max: 2, repeat: "fit" }} gap={4}>
        {tiles.map((t) => (
          <Card key={t.label} padding={5}>
            <VStack gap={2}>
              <Text type="supporting" color="secondary">
                {t.label}
              </Text>
              <Text type="display-3" hasTabularNumbers>
                {t.value}
              </Text>
              <Text type="supporting" color="secondary">
                {t.hint}
              </Text>
            </VStack>
          </Card>
        ))}
      </Grid>

      <DealsFilterBar key={`${filters.mine}|${filters.q ?? ""}`} mine={filters.mine} q={filters.q} />

      <Grid columns={1} gap={4} align="start" className="lg:grid-cols-3">
        {stages.map((column) => (
          <Card key={column.stage} padding={5}>
            <VStack gap={4}>
              <VStack gap={1}>
                <HStack gap={2} hAlign="between" vAlign="center">
                  <Heading level={2}>{DEAL_STAGE_LABELS[column.stage]}</Heading>
                  <Text color="secondary" hasTabularNumbers>
                    {column.deals.length}
                  </Text>
                </HStack>
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {money(column.totals, "No deals at this stage")}
                </Text>
              </VStack>
              {column.deals.map((deal) => (
                <VStack key={deal.id} gap={3}>
                  <Divider />
                  <DealSummary deal={deal} />
                  {canMove && <MoveDealSelector dealId={deal.id} title={deal.title} stage={deal.stage} />}
                </VStack>
              ))}
            </VStack>
          </Card>
        ))}
      </Grid>

      <VStack gap={3}>
        <Heading level={2}>Recently closed</Heading>
        <Card padding={5}>
          {closed.length === 0 ? (
            <Text color="secondary">Deals marked as won or lost appear here.</Text>
          ) : (
            <VStack gap={3}>
              {closed.map((deal, i) => (
                <VStack key={deal.id} gap={3}>
                  {i > 0 && <Divider />}
                  <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
                    <VStack gap={0.5}>
                      <Link href={`/admin/deals/${deal.id}`}>{deal.title}</Link>
                      <Text type="supporting" color="secondary">
                        {deal.party}
                        {deal.closedAt ? `, closed ${formatDay(deal.closedAt)}` : ""}
                      </Text>
                    </VStack>
                    <HStack gap={4} vAlign="center">
                      {deal.wonValue && (
                        <Text hasTabularNumbers>{formatMoney(deal.wonValue, deal.currency)}</Text>
                      )}
                      <DealStageLabel stage={deal.stage} />
                    </HStack>
                  </HStack>
                </VStack>
              ))}
            </VStack>
          )}
        </Card>
      </VStack>
    </VStack>
  );
}

function DealSummary({ deal }: { deal: DealCard }) {
  const details = [
    deal.owner ?? "No owner",
    deal.expectedCloseAt ? `closes ${formatDay(deal.expectedCloseAt)}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <VStack gap={1}>
      <Link href={`/admin/deals/${deal.id}`}>{deal.title}</Link>
      <Text type="supporting" color="secondary">
        {deal.party}
      </Text>
      <Text weight="semibold" hasTabularNumbers>
        {formatMoney(deal.estimatedValue, deal.currency)}
      </Text>
      <Text type="supporting" color="secondary">
        {details}
      </Text>
    </VStack>
  );
}
