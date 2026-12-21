"use client";

import { useState, useTransition } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type { LeadStatus } from "@/generated/prisma/enums";
import { LEAD_STATUS_LABELS } from "@/modules/leads/labels";
import { addNoteToLead, archiveLeadAndReturn, setLeadAssignee, setLeadStatus } from "../actions";

const statusOptions = Object.entries(LEAD_STATUS_LABELS).map(([value, label]) => ({ value, label }));
const UNASSIGNED = "unassigned";

/*
 * Each control shows the new value straight away and puts it back if the
 * server refuses. The page passes a `key` built from the saved value, so a
 * control starts fresh whenever the data is refreshed.
 */

export function LeadStatusControl({
  leadId,
  status,
  canChange,
}: {
  leadId: string;
  status: LeadStatus;
  canChange: boolean;
}) {
  const [value, setValue] = useState<string>(status);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={2}>
      <Selector
        label="Status"
        options={statusOptions}
        value={value}
        isDisabled={!canChange}
        disabledMessage="Your role can't change the status."
        isLoading={isPending}
        onChange={(next) => {
          if (!next || next === value) return;
          const previous = value;
          setValue(next);
          setError(null);
          startTransition(async () => {
            const result = await setLeadStatus(leadId, next);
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

export function LeadAssigneeControl({
  leadId,
  assigneeId,
  options,
  canChange,
}: {
  leadId: string;
  assigneeId: string | null;
  options: Array<{ id: string; name: string }>;
  canChange: boolean;
}) {
  const [value, setValue] = useState(assigneeId ?? UNASSIGNED);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={2}>
      <Selector
        label="Assigned to"
        options={[
          { value: UNASSIGNED, label: "Unassigned" },
          ...options.map((u) => ({ value: u.id, label: u.name })),
        ]}
        value={value}
        isDisabled={!canChange}
        disabledMessage="Your role can't assign leads."
        isLoading={isPending}
        onChange={(next) => {
          if (!next || next === value) return;
          const previous = value;
          setValue(next);
          setError(null);
          startTransition(async () => {
            const result = await setLeadAssignee(leadId, next === UNASSIGNED ? null : next);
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

export function LeadNoteForm({ leadId }: { leadId: string }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <form
      aria-label="Add a note"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await addNoteToLead(leadId, body);
          if (result.ok) setBody("");
          else setError(result.message);
        });
      }}
    >
      <VStack gap={2}>
        <TextArea
          label="Add a note"
          isLabelHidden
          value={body}
          onChange={setBody}
          rows={3}
          maxLength={5000}
          placeholder="Call summary, next steps, anything the team should know"
        />
        {error && <Banner status="error" title={error} />}
        <HStack hAlign="end">
          <Button
            type="submit"
            label="Save note"
            variant="secondary"
            isLoading={isPending}
            isDisabled={!body.trim()}
          />
        </HStack>
      </VStack>
    </form>
  );
}

export function ArchiveLeadButton({ leadId }: { leadId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={2}>
      <Button label="Archive lead" variant="secondary" onClick={() => setIsOpen(true)} />
      <AlertDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title="Archive this lead?"
        description="It will no longer appear in lists or on the dashboard. Its details and history are kept."
        actionLabel="Archive lead"
        isActionLoading={isPending}
        onAction={() =>
          startTransition(async () => {
            // On success the action redirects to the lead list.
            const result = await archiveLeadAndReturn(leadId);
            if (!result.ok) {
              setIsOpen(false);
              setError(result.message);
            }
          })
        }
      />
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}
