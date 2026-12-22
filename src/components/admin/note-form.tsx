"use client";

import { useState, useTransition } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type { ActionResult } from "@/lib/errors";

/**
 * Adds a note to a CRM record. `save` is a server action already bound to the
 * record (for example `addNoteToLead.bind(null, lead.id)`).
 */
export function NoteForm({ save }: { save: (body: string) => Promise<ActionResult> }) {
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
          const result = await save(body);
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
