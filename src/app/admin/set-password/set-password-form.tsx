"use client";

import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";
import { checkSetPasswordLink, setPasswordFromLink, type LinkInfo, type SetPasswordState } from "./actions";

// The token arrives after "#", which never reaches the server's logs. It is read once the page is interactive.
const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
const useLinkToken = () => useSyncExternalStore(subscribeToHash, readToken, () => null);

export function SetPasswordForm() {
  const token = useLinkToken();
  const [info, setInfo] = useState<LinkInfo | "checking">("checking");

  useEffect(() => {
    if (token === null) return;
    let isCurrent = true;
    const check = token ? checkSetPasswordLink(token) : Promise.resolve(null);
    check.then((result) => isCurrent && setInfo(result)).catch(() => isCurrent && setInfo(null));
    return () => {
      isCurrent = false;
    };
  }, [token]);

  if (token === null || info === "checking") return <Skeleton height={220} />;
  if (!info) {
    return (
      <VStack gap={4}>
        <Banner
          status="error"
          title="This link has expired or has already been used"
          description="Ask an administrator to create a new one for you."
        />
        <Link href="/admin/login">Go to sign in</Link>
      </VStack>
    );
  }
  return <PasswordFields token={token} info={info} />;
}

function PasswordFields({ token, info }: { token: string; info: NonNullable<LinkInfo> }) {
  const [state, formAction, isPending] = useActionState<SetPasswordState, FormData>(
    setPasswordFromLink,
    undefined,
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const fieldStatus = (key: string) =>
    state?.fields?.[key] ? ({ type: "error", message: state.fields[key] } as const) : undefined;

  return (
    <form action={formAction} aria-label="Set your password">
      <VStack gap={4}>
        <Text color="secondary">
          {info.purpose === "INVITE" ? "Welcome" : "Hello"}, {info.name}. Choose a password for {info.email}.
        </Text>
        {state?.error && <Banner status="error" title={state.error} />}
        <input type="hidden" name="token" value={token} />
        <TextInput
          label="New password"
          description={`At least ${MIN_PASSWORD_LENGTH} characters. A short sentence works well.`}
          htmlName="password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          isRequired
          status={fieldStatus("password")}
        />
        <TextInput
          label="Confirm password"
          htmlName="confirm"
          type="password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          isRequired
          status={fieldStatus("confirm")}
        />
        <Button
          type="submit"
          label="Set password"
          variant="primary"
          size="lg"
          width="100%"
          isLoading={isPending}
        />
      </VStack>
    </form>
  );
}
