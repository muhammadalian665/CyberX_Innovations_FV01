"use client";

import { useActionState, useState, useTransition } from "react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Selector } from "@astryxdesign/core/Selector";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { RoleKey } from "@/generated/prisma/enums";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/rbac";
import {
  addTeamMember,
  makePasswordResetLink,
  saveTeamMember,
  setTeamMemberStatus,
  type AddMemberState,
} from "./actions";

const roleOption = (role: RoleKey) => ({
  value: role,
  label: ROLE_LABELS[role],
  description: ROLE_DESCRIPTIONS[role],
});

/** A one-time link with a copy button. It is shown only once, so the person adding someone must pass it on. */
export function CopyLink({ link, label }: { link: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <HStack gap={2} vAlign="end" wrap="wrap">
      <TextInput label={label} value={link} onChange={() => {}} isReadOnly width="100%" />
      <Button
        label={copied ? "Copied" : "Copy link"}
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        }}
      />
    </HStack>
  );
}

export function AddMemberForm({ grantableRoles }: { grantableRoles: RoleKey[] }) {
  const [state, formAction, isPending] = useActionState<AddMemberState, FormData>(addTeamMember, {
    status: "idle",
  });
  const [round, setRound] = useState(0);

  if (state.status === "created") {
    return (
      <VStack gap={4}>
        <Banner status="success" title={`${state.name} has been added`}>
          <Text>
            Send them this link to set their password. It works once, for 72 hours.
            {state.emailed ? " We've also emailed it to them." : ""}
          </Text>
        </Banner>
        <CopyLink link={state.link} label="Set-password link" />
        <Button label="Add another person" variant="secondary" onClick={() => setRound((r) => r + 1)} />
      </VStack>
    );
  }
  return (
    <MemberFields
      key={round}
      grantableRoles={grantableRoles}
      state={state}
      formAction={formAction}
      isPending={isPending}
    />
  );
}

function MemberFields({
  grantableRoles,
  state,
  formAction,
  isPending,
}: {
  grantableRoles: RoleKey[];
  state: AddMemberState;
  formAction: (formData: FormData) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("");
  const errors = state.status === "error" ? (state.fields ?? {}) : {};
  const status = (key: string) =>
    errors[key] ? ({ type: "error", message: errors[key][0] } as const) : undefined;

  return (
    <form action={formAction} aria-label="Add a team member">
      <VStack gap={4}>
        {state.status === "error" && <Banner status="error" title={state.message} />}
        <TextInput
          label="Name"
          htmlName="name"
          value={name}
          onChange={setName}
          isRequired
          status={status("name")}
        />
        <TextInput
          label="Work email"
          htmlName="email"
          type="email"
          value={email}
          onChange={setEmail}
          isRequired
          status={status("email")}
        />
        <Selector
          label="Role"
          htmlName="role"
          options={grantableRoles.map(roleOption)}
          value={role || undefined}
          onChange={(v) => setRole(v ?? "")}
          isRequired
          status={status("role")}
        />
        <Button type="submit" label="Add and create link" variant="primary" isLoading={isPending} />
      </VStack>
    </form>
  );
}

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastSignIn: string;
};

export function TeamTable({ rows }: { rows: TeamRow[] }) {
  return (
    <Table
      data={rows}
      idKey="id"
      hasHover
      columns={[
        {
          key: "name",
          header: "Name",
          renderCell: (row) => (
            <VStack gap={0.5}>
              <Link href={`/admin/team/${row.id}`}>{row.name}</Link>
              <Text type="supporting" color="secondary">
                {row.email}
              </Text>
            </VStack>
          ),
        },
        { key: "role", header: "Role" },
        {
          key: "isActive",
          header: "Status",
          renderCell: (row) => <ActiveLabel isActive={row.isActive} />,
        },
        { key: "lastSignIn", header: "Last sign-in" },
      ]}
      emptyState={<EmptyState title="No team members yet" isCompact />}
    />
  );
}

export function ActiveLabel({ isActive }: { isActive: boolean }) {
  const label = isActive ? "Active" : "Deactivated";
  return (
    <HStack gap={2} vAlign="center">
      <StatusDot variant={isActive ? "success" : "neutral"} label={`Status: ${label}`} />
      <Text>{label}</Text>
    </HStack>
  );
}

export function MemberForm({
  userId,
  name: savedName,
  role: savedRole,
  roleOptions,
  canEdit,
  isSelf,
}: {
  userId: string;
  name: string;
  role: RoleKey;
  roleOptions: RoleKey[];
  canEdit: boolean;
  isSelf: boolean;
}) {
  const [name, setName] = useState(savedName);
  const [role, setRole] = useState<string>(savedRole);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const changed = name.trim() !== savedName || role !== savedRole;

  return (
    <form
      aria-label="Team member details"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const result = await saveTeamMember(userId, { name, role });
          setMessage(result.ok ? { ok: true, text: "Changes saved." } : { ok: false, text: result.message });
        });
      }}
    >
      <VStack gap={4}>
        {message && <Banner status={message.ok ? "success" : "error"} title={message.text} />}
        <TextInput label="Name" value={name} onChange={setName} isDisabled={!canEdit} isRequired />
        <Selector
          label="Role"
          options={roleOptions.map(roleOption)}
          value={role}
          onChange={(v) => v && setRole(v)}
          isDisabled={!canEdit || isSelf}
          disabledMessage={isSelf ? "You can't change your own role." : "Only a super admin can change this."}
        />
        {canEdit && (
          <HStack hAlign="end">
            <Button
              type="submit"
              label="Save changes"
              variant="primary"
              isLoading={isPending}
              isDisabled={!changed}
            />
          </HStack>
        )}
      </VStack>
    </form>
  );
}

export function ResetLinkButton({ userId }: { userId: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <VStack gap={3}>
      <Button
        label="Create password reset link"
        variant="secondary"
        isLoading={isPending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await makePasswordResetLink(userId);
            if (result.ok) setLink(result.data.link);
            else setError(result.message);
          })
        }
      />
      {error && <Banner status="error" title={error} />}
      {link && (
        <VStack gap={2}>
          <Text type="supporting" color="secondary">
            Send this link to them. It works once, for 24 hours, and replaces any earlier link.
          </Text>
          <CopyLink link={link} label="Password reset link" />
        </VStack>
      )}
    </VStack>
  );
}

export function MemberStatusButton({
  userId,
  name,
  isActive,
}: {
  userId: string;
  name: string;
  isActive: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const apply = (next: boolean) =>
    startTransition(async () => {
      setError(null);
      const result = await setTeamMemberStatus(userId, next);
      setIsOpen(false);
      if (!result.ok) setError(result.message);
    });

  return (
    <VStack gap={2}>
      {isActive ? (
        <>
          <Button label="Deactivate account" variant="secondary" onClick={() => setIsOpen(true)} />
          <AlertDialog
            isOpen={isOpen}
            onOpenChange={setIsOpen}
            title={`Deactivate ${name}?`}
            description="They will be signed out straight away and won't be able to sign in. Their leads, notes and history stay as they are. You can reactivate the account later."
            actionLabel="Deactivate"
            isActionLoading={isPending}
            onAction={() => apply(false)}
          />
        </>
      ) : (
        <Button
          label="Reactivate account"
          variant="secondary"
          isLoading={isPending}
          onClick={() => apply(true)}
        />
      )}
      {error && <Banner status="error" title={error} />}
    </VStack>
  );
}
