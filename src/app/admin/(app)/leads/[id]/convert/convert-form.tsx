"use client";

import { useActionState, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { convertLeadFromForm, type FormState } from "../../../clients/actions";

type Choice = { id: string; label: string };

export function ConvertLeadForm({
  leadId,
  defaultCompany,
  clients,
  suggested,
  canCreate,
  canLink,
}: {
  leadId: string;
  defaultCompany: string;
  clients: Choice[];
  /** An existing client with the lead's email, offered first to avoid a duplicate. */
  suggested: Choice | null;
  canCreate: boolean;
  canLink: boolean;
}) {
  const [state, formAction, isPending] = useActionState<FormState, FormData>(
    convertLeadFromForm.bind(null, leadId),
    undefined,
  );
  const [mode, setMode] = useState<"new" | "existing">(
    suggested && canLink ? "existing" : canCreate ? "new" : "existing",
  );
  const [companyName, setCompanyName] = useState(defaultCompany);
  const [clientId, setClientId] = useState(suggested?.id ?? "");
  const fields = state?.error?.fields ?? {};
  const companyError = fields.form?.[0] ?? fields.companyName?.[0];

  return (
    <form action={formAction} aria-label="Convert lead">
      <VStack gap={5}>
        {state?.error && <Banner status="error" title={state.error.message} />}
        <RadioList
          label="Where should this lead go?"
          value={mode}
          onChange={(v) => setMode(v as "new" | "existing")}
        >
          <RadioListItem
            value="new"
            label="Create a new client"
            description="Uses the lead's email and phone. The person becomes the main contact."
            isDisabled={!canCreate}
          />
          <RadioListItem
            value="existing"
            label="Add to an existing client"
            description={
              suggested
                ? `A client with the same email already exists: ${suggested.label}.`
                : "The person is added as a contact if they aren't one already."
            }
            isDisabled={!canLink || clients.length === 0}
          />
        </RadioList>
        <input type="hidden" name="mode" value={mode} />

        {mode === "new" ? (
          <TextInput
            label="Company name"
            htmlName="companyName"
            value={companyName}
            onChange={setCompanyName}
            isRequired
            status={companyError ? { type: "error", message: companyError } : undefined}
          />
        ) : (
          <Selector
            label="Client"
            htmlName="clientId"
            options={clients.map((c) => ({ value: c.id, label: c.label }))}
            value={clientId || undefined}
            onChange={(v) => setClientId(v ?? "")}
            hasSearch
            isRequired
            status={fields.clientId ? { type: "error", message: "Choose a client" } : undefined}
          />
        )}

        <HStack gap={3} hAlign="end" vAlign="center">
          <Link href={`/admin/leads/${leadId}`}>Cancel</Link>
          <Button type="submit" label="Convert to client" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
