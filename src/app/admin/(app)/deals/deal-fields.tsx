"use client";

import { useActionState, useState, type ComponentProps } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { site } from "@/config/site";
import type { ActionResult } from "@/lib/errors";
import { createDealFromForm, saveDeal, type FormState } from "./actions";

/** DateInput takes a YYYY-MM-DD value; an empty field is undefined. */
const asDay = (value: string) => (value || undefined) as ComponentProps<typeof DateInput>["value"];
type Failure = Extract<ActionResult, { ok: false }>;
export type Choice = { id: string; label: string };
export type DealChoices = { clients: Choice[]; leads: Choice[]; owners: Choice[] };
export type DealValues = {
  title: string;
  clientId: string;
  leadId: string;
  ownerId: string;
  estimatedValue: string;
  currency: string;
  expectedCloseAt: string;
};

const NONE = "";

/** The fields of a deal, shared by the new-deal form and the edit form on a deal's page. */
function DealFields({
  values,
  onChange,
  choices,
  error,
}: {
  values: DealValues;
  onChange: (next: DealValues) => void;
  choices: DealChoices;
  error: Failure | null | undefined;
}) {
  const set = (key: keyof DealValues) => (value: string | null | undefined) =>
    onChange({ ...values, [key]: value ?? "" });
  const status = (key: string) =>
    error?.fields?.[key] ? ({ type: "error", message: error.fields[key][0] } as const) : undefined;

  return (
    <VStack gap={4}>
      <TextInput
        label="Deal"
        description="What the client would buy, e.g. Website rebuild"
        htmlName="title"
        value={values.title}
        onChange={set("title")}
        isRequired
        status={status("title")}
      />
      <Grid columns={{ minWidth: 220, max: 2, repeat: "fit" }} gap={4}>
        <Selector
          label="Client"
          htmlName="clientId"
          options={[
            { value: NONE, label: "No client yet" },
            ...choices.clients.map((c) => ({ value: c.id, label: c.label })),
          ]}
          value={values.clientId}
          onChange={set("clientId")}
          hasSearch
          status={status("clientId")}
        />
        <Selector
          label="Lead"
          htmlName="leadId"
          options={[
            { value: NONE, label: "No lead" },
            ...choices.leads.map((l) => ({ value: l.id, label: l.label })),
          ]}
          value={values.leadId}
          onChange={set("leadId")}
          hasSearch
          status={status("leadId")}
        />
        <TextInput
          label="Estimated value"
          description="Your forecast. The agreed value is entered when the deal is won."
          htmlName="estimatedValue"
          inputMode="decimal"
          value={values.estimatedValue}
          onChange={set("estimatedValue")}
          isRequired
          status={status("estimatedValue")}
        />
        <Selector
          label="Currency"
          htmlName="currency"
          options={site.currencies.map((c) => ({ value: c, label: c }))}
          value={values.currency}
          onChange={set("currency")}
          status={status("currency")}
        />
        <Selector
          label="Owner"
          htmlName="ownerId"
          options={choices.owners.map((o) => ({ value: o.id, label: o.label }))}
          value={values.ownerId || undefined}
          onChange={set("ownerId")}
          status={status("ownerId")}
        />
        <DateInput
          label="Expected close"
          value={asDay(values.expectedCloseAt)}
          onChange={set("expectedCloseAt")}
          isOptional
          status={status("expectedCloseAt")}
        />
      </Grid>
      <input type="hidden" name="expectedCloseAt" value={values.expectedCloseAt} />
    </VStack>
  );
}

export function NewDealForm({ choices, initial }: { choices: DealChoices; initial: DealValues }) {
  const [state, formAction, isPending] = useActionState<FormState, FormData>(createDealFromForm, undefined);
  const [values, setValues] = useState(initial);
  return (
    <form action={formAction} aria-label="New deal">
      <VStack gap={5}>
        {state?.error && <Banner status="error" title={state.error.message} />}
        <DealFields values={values} onChange={setValues} choices={choices} error={state?.error} />
        <HStack gap={3} hAlign="end" vAlign="center">
          <Link href="/admin/deals">Cancel</Link>
          <Button type="submit" label="Create deal" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}

export function EditDealForm({
  dealId,
  choices,
  initial,
  onDone,
}: {
  dealId: string;
  choices: DealChoices;
  initial: DealValues;
  onDone: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<Failure | null>(null);
  const [isPending, setIsPending] = useState(false);
  return (
    <form
      aria-label="Deal details"
      onSubmit={async (e) => {
        e.preventDefault();
        setIsPending(true);
        setError(null);
        const result = await saveDeal(dealId, values);
        setIsPending(false);
        if (result.ok) onDone();
        else setError(result);
      }}
    >
      <VStack gap={4}>
        {error && <Banner status="error" title={error.message} />}
        <DealFields values={values} onChange={setValues} choices={choices} error={error} />
        <HStack gap={2} hAlign="end">
          <Button label="Cancel" variant="ghost" onClick={onDone} />
          <Button type="submit" label="Save deal" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
