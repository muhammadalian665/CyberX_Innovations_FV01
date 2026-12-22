"use client";

import { useState, useTransition } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { ClientStatus } from "@/generated/prisma/enums";
import type { ActionResult } from "@/lib/errors";
import { CLIENT_STATUS_LABELS } from "@/modules/clients/labels";
import type { ContactInput } from "@/modules/clients/schema";
import {
  addClientContact,
  archiveClientAndReturn,
  changeClientStatus,
  deleteClientContact,
  makePrimaryContact,
  saveClientContact,
  saveClientDetails,
} from "../actions";

type Failure = Extract<ActionResult, { ok: false }>;

const fieldStatus = (error: Failure | null, key: string) =>
  error?.fields?.[key] ? ({ type: "error", message: error.fields[key][0] } as const) : undefined;

const notGiven = (
  <Text color="secondary" type="supporting">
    Not given
  </Text>
);

type ClientDetails = {
  id: string;
  companyName: string;
  primaryEmail: string;
  phone: string | null;
  website: string | null;
};

/** The client's details, switching to a form for people who may edit them. */
export function ClientDetailsEditor({ client, canEdit }: { client: ClientDetails; canEdit: boolean }) {
  const [isEditing, setIsEditing] = useState(false);
  const [values, setValues] = useState({
    companyName: client.companyName,
    primaryEmail: client.primaryEmail,
    phone: client.phone ?? "",
    website: client.website ?? "",
  });
  const [error, setError] = useState<Failure | null>(null);
  const [isPending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  if (!isEditing) {
    return (
      <VStack gap={4}>
        <MetadataList>
          <MetadataListItem label="Main email">
            <Link href={`mailto:${client.primaryEmail}`}>{client.primaryEmail}</Link>
          </MetadataListItem>
          <MetadataListItem label="Phone">
            {client.phone ? <Link href={`tel:${client.phone}`}>{client.phone}</Link> : notGiven}
          </MetadataListItem>
          <MetadataListItem label="Website">
            {client.website ? (
              <Link href={client.website}>{client.website.replace(/^https?:\/\//, "")}</Link>
            ) : (
              notGiven
            )}
          </MetadataListItem>
        </MetadataList>
        {canEdit && (
          <HStack>
            <Button label="Edit details" variant="secondary" onClick={() => setIsEditing(true)} />
          </HStack>
        )}
      </VStack>
    );
  }

  return (
    <form
      aria-label="Client details"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await saveClientDetails(client.id, values);
          if (result.ok) setIsEditing(false);
          else setError(result);
        });
      }}
    >
      <VStack gap={4}>
        {error && <Banner status="error" title={error.message} />}
        <Grid columns={{ minWidth: 220, max: 2, repeat: "fit" }} gap={4}>
          <TextInput
            label="Company name"
            value={values.companyName}
            onChange={set("companyName")}
            isRequired
            status={fieldStatus(error, "companyName")}
          />
          <TextInput
            label="Main email"
            type="email"
            value={values.primaryEmail}
            onChange={set("primaryEmail")}
            isRequired
            status={fieldStatus(error, "primaryEmail")}
          />
          <TextInput
            label="Phone"
            type="tel"
            value={values.phone}
            onChange={set("phone")}
            isOptional
            status={fieldStatus(error, "phone")}
          />
          <TextInput
            label="Website"
            value={values.website}
            onChange={set("website")}
            placeholder="example.com"
            isOptional
            status={fieldStatus(error, "website")}
          />
        </Grid>
        <HStack gap={2} hAlign="end">
          <Button label="Cancel" variant="ghost" onClick={() => setIsEditing(false)} />
          <Button type="submit" label="Save details" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}

const statusOptions = Object.entries(CLIENT_STATUS_LABELS).map(([value, label]) => ({ value, label }));

export function ClientStatusControl({
  clientId,
  status,
  canChange,
}: {
  clientId: string;
  status: ClientStatus;
  canChange: boolean;
}) {
  const [value, setValue] = useState<string>(status);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={2}>
      <Selector
        label="Status"
        description="Inactive clients stay on record, e.g. once a project has ended."
        options={statusOptions}
        value={value}
        isDisabled={!canChange}
        disabledMessage="Your role can't change clients."
        isLoading={isPending}
        onChange={(next) => {
          if (!next || next === value) return;
          const previous = value;
          setValue(next);
          setError(null);
          startTransition(async () => {
            const result = await changeClientStatus(clientId, next);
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

export function ArchiveClientButton({ clientId, companyName }: { clientId: string; companyName: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={2}>
      <Button label="Archive client" variant="secondary" onClick={() => setIsOpen(true)} />
      <AlertDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={`Archive ${companyName}?`}
        description="The client will no longer appear in lists. Its details, contacts and history are kept."
        actionLabel="Archive client"
        isActionLoading={isPending}
        onAction={() =>
          startTransition(async () => {
            // On success the action redirects to the client list.
            const result = await archiveClientAndReturn(clientId);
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

export type ContactRowData = {
  id: string;
  name: string;
  title: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
};

export function ContactsPanel({
  clientId,
  contacts,
  canEdit,
}: {
  clientId: string;
  contacts: ContactRowData[];
  canEdit: boolean;
}) {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <VStack gap={4}>
      {contacts.length === 0 && <Text color="secondary">No contacts yet.</Text>}
      {contacts.map((contact, i) => (
        <VStack key={contact.id} gap={4}>
          {i > 0 && <Divider />}
          <ContactRow contact={contact} canEdit={canEdit} />
        </VStack>
      ))}
      {canEdit &&
        (isAdding ? (
          <>
            {contacts.length > 0 && <Divider />}
            <ContactForm
              label="Add contact"
              onSave={(input) => addClientContact(clientId, input)}
              onDone={() => setIsAdding(false)}
            />
          </>
        ) : (
          <HStack>
            <Button label="Add a contact" variant="secondary" onClick={() => setIsAdding(true)} />
          </HStack>
        ))}
    </VStack>
  );
}

function ContactRow({ contact, canEdit }: { contact: ContactRowData; canEdit: boolean }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      setError(null);
      const result = await action();
      setIsConfirming(false);
      if (!result.ok) setError(result.message);
    });

  if (isEditing) {
    return (
      <ContactForm
        label="Save contact"
        initial={contact}
        onSave={(input) => saveClientContact(contact.id, input)}
        onDone={() => setIsEditing(false)}
      />
    );
  }

  return (
    <VStack gap={2}>
      <HStack gap={3} hAlign="between" vAlign="start" wrap="wrap">
        <VStack gap={0.5}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text weight="semibold">{contact.name}</Text>
            {contact.isPrimary && (
              <Text type="supporting" color="accent">
                Primary contact
              </Text>
            )}
          </HStack>
          {contact.title && (
            <Text type="supporting" color="secondary">
              {contact.title}
            </Text>
          )}
          <HStack gap={4} wrap="wrap">
            {contact.email && <Link href={`mailto:${contact.email}`}>{contact.email}</Link>}
            {contact.phone && <Link href={`tel:${contact.phone}`}>{contact.phone}</Link>}
          </HStack>
        </VStack>
        {canEdit && (
          <HStack gap={1} wrap="wrap">
            {!contact.isPrimary && (
              <Button
                label="Make primary"
                variant="ghost"
                size="sm"
                isLoading={isPending}
                onClick={() => run(() => makePrimaryContact(contact.id))}
              />
            )}
            <Button label="Edit" variant="ghost" size="sm" onClick={() => setIsEditing(true)} />
            <Button label="Remove" variant="ghost" size="sm" onClick={() => setIsConfirming(true)} />
          </HStack>
        )}
      </HStack>
      {error && <Banner status="error" title={error} />}
      <AlertDialog
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        title={`Remove ${contact.name}?`}
        description="They will no longer be listed as a contact for this client. Notes and history are kept."
        actionLabel="Remove contact"
        isActionLoading={isPending}
        onAction={() => run(() => deleteClientContact(contact.id))}
      />
    </VStack>
  );
}

function ContactForm({
  label,
  initial,
  onSave,
  onDone,
}: {
  label: string;
  initial?: ContactRowData;
  onSave: (input: ContactInput) => Promise<ActionResult>;
  onDone: () => void;
}) {
  const [values, setValues] = useState({
    name: initial?.name ?? "",
    title: initial?.title ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
  });
  const [error, setError] = useState<Failure | null>(null);
  const [isPending, startTransition] = useTransition();
  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));

  return (
    <form
      aria-label={label}
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await onSave(values);
          if (result.ok) onDone();
          else setError(result);
        });
      }}
    >
      <VStack gap={3}>
        {error && <Banner status="error" title={error.message} />}
        <Grid columns={{ minWidth: 200, max: 2, repeat: "fit" }} gap={3}>
          <TextInput
            label="Name"
            value={values.name}
            onChange={set("name")}
            isRequired
            status={fieldStatus(error, "name")}
          />
          <TextInput
            label="Job title"
            value={values.title}
            onChange={set("title")}
            isOptional
            status={fieldStatus(error, "title")}
          />
          <TextInput
            label="Email"
            type="email"
            value={values.email}
            onChange={set("email")}
            isOptional
            status={fieldStatus(error, "email")}
          />
          <TextInput
            label="Phone"
            type="tel"
            value={values.phone}
            onChange={set("phone")}
            isOptional
            status={fieldStatus(error, "phone")}
          />
        </Grid>
        <HStack gap={2} hAlign="end">
          <Button label="Cancel" variant="ghost" onClick={onDone} />
          <Button type="submit" label={label} variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
