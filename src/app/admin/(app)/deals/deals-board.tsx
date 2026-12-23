"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { StatusLabel } from "@/components/admin/status-label";
import type { DealStage } from "@/generated/prisma/enums";
import { DEAL_STAGE_LABELS, DEAL_STAGE_TONES, OPEN_DEAL_STAGES } from "@/modules/deals/labels";
import { moveDealToStage } from "./actions";

export function DealStageLabel({ stage }: { stage: DealStage }) {
  return <StatusLabel label={DEAL_STAGE_LABELS[stage]} tone={DEAL_STAGE_TONES[stage]} />;
}

const ownerOptions = [
  { value: "all", label: "Everyone's deals" },
  { value: "me", label: "My deals" },
];

export function DealsFilterBar({ mine, q }: { mine: boolean; q?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(q ?? "");
  const go = (next: { mine: boolean; q?: string }) => {
    const params = new URLSearchParams();
    if (next.mine) params.set("owner", "me");
    if (next.q) params.set("q", next.q);
    const search = params.toString();
    startTransition(() => router.push(search ? `/admin/deals?${search}` : "/admin/deals"));
  };

  return (
    <form
      role="search"
      aria-label="Filter deals"
      onSubmit={(e) => {
        e.preventDefault();
        go({ mine, q: query.trim() || undefined });
      }}
    >
      <HStack gap={3} wrap="wrap" vAlign="end">
        <TextInput
          label="Search"
          type="search"
          value={query}
          onChange={setQuery}
          placeholder="Deal, client or lead"
          width={280}
        />
        <Selector
          label="Owner"
          options={ownerOptions}
          value={mine ? "me" : "all"}
          onChange={(v) => go({ mine: v === "me", q })}
          width={200}
        />
        <Button type="submit" label="Search" variant="secondary" isLoading={isPending} />
        {(mine || q) && <Link href="/admin/deals">Clear filters</Link>}
      </HStack>
    </form>
  );
}

const stageOptions = OPEN_DEAL_STAGES.map((value) => ({ value, label: DEAL_STAGE_LABELS[value] }));

/** Moves a deal to another open stage straight from the board. Winning or losing happens on the deal's page, where the agreed value is entered. */
export function MoveDealSelector({
  dealId,
  title,
  stage,
}: {
  dealId: string;
  title: string;
  stage: DealStage;
}) {
  const [value, setValue] = useState<string>(stage);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={2}>
      <Selector
        label={`Stage of ${title}`}
        isLabelHidden
        size="sm"
        options={stageOptions}
        value={value}
        isLoading={isPending}
        onChange={(next) => {
          if (!next || next === value) return;
          const previous = value;
          setValue(next);
          startTransition(async () => {
            setError(null);
            const result = await moveDealToStage(dealId, next);
            if (!result.ok) {
              setValue(previous);
              setError(result.message);
            }
          });
        }}
      />
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}
