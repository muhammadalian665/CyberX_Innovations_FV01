"use client";

import { useActionState, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { changePassword, type ChangePasswordState } from "./actions";

export function ChangePasswordForm() {
  const [state, formAction, isPending] = useActionState<ChangePasswordState, FormData>(changePassword, {
    status: "idle",
  });
  const [round, setRound] = useState(0);

  if (state.status === "saved") {
    return (
      <VStack gap={3}>
        <Banner
          status="success"
          title="Password changed"
          description="Your other devices have been signed out. This one stays signed in."
        />
        <HStack>
          <Button label="Change it again" variant="secondary" onClick={() => setRound((r) => r + 1)} />
        </HStack>
      </VStack>
    );
  }
  return <Fields key={round} state={state} formAction={formAction} isPending={isPending} />;
}

function Fields({
  state,
  formAction,
  isPending,
}: {
  state: ChangePasswordState;
  formAction: (formData: FormData) => void;
  isPending: boolean;
}) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const fields = state.status === "error" ? (state.fields ?? {}) : {};
  const status = (key: string) =>
    fields[key] ? ({ type: "error", message: fields[key] } as const) : undefined;

  return (
    <form action={formAction} aria-label="Change your password">
      <VStack gap={4}>
        {state.status === "error" && <Banner status="error" title={state.message} />}
        <TextInput
          label="Current password"
          htmlName="current"
          type="password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
          isRequired
        />
        <TextInput
          label="New password"
          description={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          htmlName="password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          isRequired
          status={status("password")}
        />
        <TextInput
          label="Confirm new password"
          htmlName="confirm"
          type="password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          isRequired
          status={status("confirm")}
        />
        <HStack hAlign="end">
          <Button type="submit" label="Change password" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
