"use client";

import { useState, useTransition } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { DealStage } from "@/generated/prisma/enums";
import type { ActionResult } from "@/lib/errors";
import { DEAL_STAGE_LABELS, OPEN_DEAL_STAGES } from "@/modules/deals/labels";
import { archiveDealAndReturn, markDealLost, markDealWon, moveDealToStage } from "../actions";
import { EditDealForm, type DealChoices, type DealValues } from "../deal-fields";

type Failure = Extract<ActionResult, { ok: false }>;

/** Runs an action, keeping its pending state and showing its error, if any. */
function useAction() {
  const [error, setError] = useState<Failure | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>, onDone?: () => void) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      if (result.ok) onDone?.();
      else setError(result);
    });
  return { error, isPending, run };
}

const stageOptions = OPEN_DEAL_STAGES.map((value) => ({ value, label: DEAL_STAGE_LABELS[value] }));

/** Moves an open deal, closes it as won or lost, or reopens a closed one. */
export function DealStageControls({ dealId, stage }: { dealId: string; stage: DealStage }) {
  const [closing, setClosing] = useState<"won" | "lost" | null>(null);
  const [wonValue, setWonValue] = useState("");
  const [reason, setReason] = useState("");
  const { error, isPending, run } = useAction();
  const isOpen = (OPEN_DEAL_STAGES as readonly string[]).includes(stage);

  if (closing === "won") {
    return (
      <form
        aria-label="Mark as won"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => markDealWon(dealId, wonValue));
        }}
      >
        <VStack gap={3}>
          <TextInput
            label="Agreed value"
            description="What the client agreed to pay. This, not the estimate, counts as won business."
            inputMode="decimal"
            value={wonValue}
            onChange={setWonValue}
            isRequired
            status={error ? { type: "error", message: error.fields?.form?.[0] ?? error.message } : undefined}
          />
          <HStack gap={2} hAlign="end">
            <Button label="Cancel" variant="ghost" onClick={() => setClosing(null)} />
            <Button type="submit" label="Mark as won" variant="primary" isLoading={isPending} />
          </HStack>
        </VStack>
      </form>
    );
  }

  if (closing === "lost") {
    return (
      <form
        aria-label="Mark as lost"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => markDealLost(dealId, reason));
        }}
      >
        <VStack gap={3}>
          {error && <Banner status="error" title={error.fields?.form?.[0] ?? error.message} />}
          <TextArea
            label="Why was it lost?"
            value={reason}
            onChange={setReason}
            rows={3}
            maxLength={500}
            isOptional
          />
          <HStack gap={2} hAlign="end">
            <Button label="Cancel" variant="ghost" onClick={() => setClosing(null)} />
            <Button type="submit" label="Mark as lost" variant="primary" isLoading={isPending} />
          </HStack>
        </VStack>
      </form>
    );
  }

  return (
    <VStack gap={3}>
      <Selector
        label={isOpen ? "Stage" : "Reopen at stage"}
        options={stageOptions}
        value={isOpen ? stage : undefined}
        placeholder="Choose a stage"
        isLoading={isPending}
        onChange={(next) => {
          if (!next || next === stage) return;
          run(() => moveDealToStage(dealId, next));
        }}
      />
      {isOpen && (
        <HStack gap={2} wrap="wrap">
          <Button label="Mark as won" variant="secondary" onClick={() => setClosing("won")} />
          <Button label="Mark as lost" variant="secondary" onClick={() => setClosing("lost")} />
        </HStack>
      )}
      {error && <Banner status="error" title={error.message} />}
    </VStack>
  );
}

export function DealDetails({
  dealId,
  canEdit,
  choices,
  values,
  summary,
}: {
  dealId: string;
  canEdit: boolean;
  choices: DealChoices;
  values: DealValues;
  summary: { estimated: string; won: string | null; owner: string; expectedClose: string; opened: string };
}) {
  const [isEditing, setIsEditing] = useState(false);
  if (isEditing) {
    return (
      <EditDealForm dealId={dealId} choices={choices} initial={values} onDone={() => setIsEditing(false)} />
    );
  }
  return (
    <VStack gap={4}>
      <MetadataList>
        <MetadataListItem label="Estimated value">{summary.estimated}</MetadataListItem>
        {summary.won && <MetadataListItem label="Agreed value">{summary.won}</MetadataListItem>}
        <MetadataListItem label="Owner">{summary.owner}</MetadataListItem>
        <MetadataListItem label="Expected close">{summary.expectedClose}</MetadataListItem>
        <MetadataListItem label="Opened">{summary.opened}</MetadataListItem>
      </MetadataList>
      {canEdit && (
        <HStack>
          <Button label="Edit details" variant="secondary" onClick={() => setIsEditing(true)} />
        </HStack>
      )}
    </VStack>
  );
}

export function ArchiveDealButton({ dealId, title }: { dealId: string; title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const { error, isPending, run } = useAction();
  return (
    <VStack gap={2}>
      <Button label="Archive deal" variant="secondary" onClick={() => setIsOpen(true)} />
      <AlertDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={`Archive ${title}?`}
        description="The deal leaves the pipeline and its totals. Its notes and history are kept."
        actionLabel="Archive deal"
        isActionLoading={isPending}
        onAction={() =>
          run(
            () => archiveDealAndReturn(dealId),
            () => setIsOpen(false),
          )
        }
      />
      {error && <Banner status="error" title={error.message} />}
    </VStack>
  );
}
