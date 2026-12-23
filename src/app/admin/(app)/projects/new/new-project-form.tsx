"use client";

import { useActionState, useState, type ComponentProps } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { MultiSelector } from "@astryxdesign/core/MultiSelector";
import { Selector } from "@astryxdesign/core/Selector";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { DOMAIN_LABELS } from "@/modules/leads/labels";
import { PRIORITY_LABELS } from "@/modules/projects/labels";
import { createProjectFromForm, type FormState } from "../actions";

/** DateInput takes a YYYY-MM-DD value; an empty field is undefined. */
const asDay = (value: string) => (value || undefined) as ComponentProps<typeof DateInput>["value"];
type Choice = { id: string; label: string };

export function NewProjectForm({
  clients,
  people,
  defaultClientId,
}: {
  clients: Choice[];
  people: Choice[];
  defaultClientId: string;
}) {
  const [state, formAction, isPending] = useActionState<FormState, FormData>(
    createProjectFromForm,
    undefined,
  );
  const [clientId, setClientId] = useState(defaultClientId);
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const fields = state?.error?.fields ?? {};
  const status = (key: string) =>
    fields[key] ? ({ type: "error", message: fields[key][0] } as const) : undefined;

  return (
    <form action={formAction} aria-label="New project">
      <VStack gap={5}>
        {state?.error && <Banner status="error" title={state.error.message} />}
        <Grid columns={{ minWidth: 240, max: 2, repeat: "fit" }} gap={4}>
          <Selector
            label="Client"
            htmlName="clientId"
            options={clients.map((c) => ({ value: c.id, label: c.label }))}
            value={clientId || undefined}
            onChange={(v) => setClientId(v ?? "")}
            hasSearch
            isRequired
            status={fields.form ? { type: "error", message: "Choose a client" } : undefined}
          />
          <TextInput
            label="Project name"
            htmlName="name"
            value={name}
            onChange={setName}
            isRequired
            status={status("name")}
          />
          <Selector
            label="Practice"
            htmlName="domain"
            options={Object.entries(DOMAIN_LABELS).map(([value, label]) => ({ value, label }))}
            value={domain || undefined}
            onChange={(v) => setDomain(v ?? "")}
            isRequired
            status={status("domain")}
          />
          <Selector
            label="Priority"
            htmlName="priority"
            options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label }))}
            value={priority}
            onChange={(v) => setPriority(v ?? "MEDIUM")}
          />
          <DateInput
            label="Start date"
            value={asDay(startDate)}
            onChange={(v) => setStartDate(v ?? "")}
            isOptional
          />
          <DateInput
            label="Due date"
            value={asDay(dueDate)}
            onChange={(v) => setDueDate(v ?? "")}
            isOptional
            status={fields.dueDate ? { type: "error", message: fields.dueDate[0] } : undefined}
          />
        </Grid>
        <input type="hidden" name="startDate" value={startDate} />
        <input type="hidden" name="dueDate" value={dueDate} />
        <MultiSelector
          label="Team"
          htmlName="memberIds"
          options={people.map((p) => ({ value: p.id, label: p.label }))}
          value={memberIds}
          onChange={setMemberIds}
          hasSearch
          isOptional
          placeholder="You're added automatically"
        />
        <TextArea
          label="Description"
          htmlName="description"
          value={description}
          onChange={setDescription}
          rows={4}
          maxLength={5000}
          isOptional
          status={status("description")}
        />
        <HStack gap={3} hAlign="end" vAlign="center">
          <Link href="/admin/projects">Cancel</Link>
          <Button type="submit" label="Create project" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
