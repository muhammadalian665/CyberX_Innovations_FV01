"use client";

import { useActionState, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { createClientFromForm, type FormState } from "../actions";

export function NewClientForm() {
  const [state, formAction, isPending] = useActionState<FormState, FormData>(createClientFromForm, undefined);
  const [values, setValues] = useState({
    companyName: "",
    primaryEmail: "",
    phone: "",
    website: "",
    contactName: "",
    contactTitle: "",
    contactEmail: "",
    contactPhone: "",
  });
  const set = (key: keyof typeof values) => (value: string) => setValues((v) => ({ ...v, [key]: value }));
  // Errors come back keyed by part and field, e.g. "client.phone" or "contact.phone".
  const fields = state?.error?.fields ?? {};
  const status = (key: string) =>
    fields[key] ? ({ type: "error", message: fields[key][0] } as const) : undefined;

  return (
    <form action={formAction} aria-label="Add a client">
      <VStack gap={6}>
        {state?.error && <Banner status="error" title={state.error.message} />}

        <VStack gap={4}>
          <Heading level={2}>Company</Heading>
          <Grid columns={{ minWidth: 240, max: 2, repeat: "fit" }} gap={4}>
            <TextInput
              label="Company name"
              htmlName="companyName"
              value={values.companyName}
              onChange={set("companyName")}
              isRequired
              status={status("client.companyName")}
            />
            <TextInput
              label="Main email"
              description="Where invoices and project updates go."
              htmlName="primaryEmail"
              type="email"
              value={values.primaryEmail}
              onChange={set("primaryEmail")}
              isRequired
              status={status("client.primaryEmail")}
            />
            <TextInput
              label="Phone"
              htmlName="phone"
              type="tel"
              value={values.phone}
              onChange={set("phone")}
              isOptional
              status={status("client.phone")}
            />
            <TextInput
              label="Website"
              htmlName="website"
              value={values.website}
              onChange={set("website")}
              placeholder="example.com"
              isOptional
              status={status("client.website")}
            />
          </Grid>
        </VStack>

        <Divider />

        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2}>Main contact</Heading>
            <Text type="supporting" color="secondary">
              Optional. The person you deal with day to day; you can add more contacts later.
            </Text>
          </VStack>
          <Grid columns={{ minWidth: 240, max: 2, repeat: "fit" }} gap={4}>
            <TextInput
              label="Name"
              htmlName="contactName"
              value={values.contactName}
              onChange={set("contactName")}
              isOptional
              status={status("contact.name")}
            />
            <TextInput
              label="Job title"
              htmlName="contactTitle"
              value={values.contactTitle}
              onChange={set("contactTitle")}
              isOptional
              status={status("contact.title")}
            />
            <TextInput
              label="Email"
              description="Leave empty to use the main email."
              htmlName="contactEmail"
              type="email"
              value={values.contactEmail}
              onChange={set("contactEmail")}
              isOptional
              status={status("contact.email")}
            />
            <TextInput
              label="Phone"
              htmlName="contactPhone"
              type="tel"
              value={values.contactPhone}
              onChange={set("contactPhone")}
              isOptional
              status={status("contact.phone")}
            />
          </Grid>
        </VStack>

        <HStack gap={3} hAlign="end" vAlign="center">
          <Link href="/admin/clients">Cancel</Link>
          <Button type="submit" label="Add client" variant="primary" isLoading={isPending} />
        </HStack>
      </VStack>
    </form>
  );
}
