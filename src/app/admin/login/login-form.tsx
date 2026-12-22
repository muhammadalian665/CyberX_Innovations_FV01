"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { login, type LoginState } from "./actions";

// The page the visitor was sent here from (/admin/login?next=/admin/leads), read once interactive.
const subscribeToNothing = () => () => {};
const readNext = () => new URLSearchParams(window.location.search).get("next") ?? "";
const useNextParam = () => useSyncExternalStore(subscribeToNothing, readNext, () => "");
// Set by the set-password page after a new password has been saved.
const readPasswordSet = () => new URLSearchParams(window.location.search).get("password") === "set";
const usePasswordJustSet = () => useSyncExternalStore(subscribeToNothing, readPasswordSet, () => false);

/**
 * Posts straight to the server action, so it also works before JavaScript
 * has loaded; the action redirects into the CRM on success.
 */
export function LoginForm() {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(login, undefined);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const next = useNextParam();
  const passwordJustSet = usePasswordJustSet();

  return (
    <form action={formAction} aria-label="Sign in">
      <VStack gap={4}>
        {passwordJustSet && !state?.error && (
          <Banner status="success" title="Your password is set. Sign in with it below." />
        )}
        {state?.error && <Banner status="error" title={state.error} />}
        <TextInput
          label="Email"
          htmlName="email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="username"
          inputMode="email"
          isRequired
          size="lg"
        />
        <TextInput
          label="Password"
          htmlName="password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          isRequired
          size="lg"
        />
        <input type="hidden" name="next" value={next} />
        <Button
          type="submit"
          label="Sign in"
          variant="primary"
          size="lg"
          width="100%"
          isLoading={isPending}
        />
      </VStack>
    </form>
  );
}
