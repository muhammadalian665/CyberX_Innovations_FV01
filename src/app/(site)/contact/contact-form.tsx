"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Grid } from "@astryxdesign/core/Grid";
import { Link } from "@astryxdesign/core/Link";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { domains, site } from "@/config/site";
import { BUDGET_OPTIONS, DOMAIN_OPTIONS, contactSchema, fieldErrors } from "@/modules/leads/contact-schema";
import { submitContact } from "./actions";

type Fields = {
  name: string;
  email: string;
  company: string;
  phone: string;
  domain: string;
  budget: string;
  message: string;
  consent: boolean;
};

const EMPTY: Fields = {
  name: "",
  email: "",
  company: "",
  phone: "",
  domain: "",
  budget: "",
  message: "",
  consent: false,
};

const domainOptions = DOMAIN_OPTIONS.map((d) => ({ value: d.value, label: d.label }));
const budgetOptions = BUDGET_OPTIONS.map((b) => ({ value: b, label: b }));

// False while the server-rendered form is still waiting for JavaScript, true once it is interactive.
const subscribeToNothing = () => () => {};
const useIsHydrated = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

// The practice a visitor came from (/contact?service=marketing), read once the form is interactive.
const readServiceParam = () => new URLSearchParams(window.location.search).get("service");
const useServiceFromUrl = () => useSyncExternalStore(subscribeToNothing, readServiceParam, () => null);

export function ContactForm() {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const serviceParam = useServiceFromUrl();
  const domain = fields.domain || (domains.find((d) => d.slug === serviceParam)?.key ?? "");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [honeypot, setHoneypot] = useState("");
  const startedAt = useRef(0);
  const isHydrated = useIsHydrated();

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const set =
    <K extends keyof Fields>(key: K) =>
    (value: Fields[K]) => {
      setFields((f) => ({ ...f, [key]: value }));
      if (errors[key])
        setErrors((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
    };

  const status = (key: keyof Fields) =>
    errors[key] ? ({ type: "error", message: errors[key][0] } as const) : undefined;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const payload = {
      ...fields,
      domain,
      budget: fields.budget || undefined,
      website: honeypot,
      startedAt: startedAt.current || Date.now(),
    };
    const check = contactSchema.safeParse(payload);
    if (!check.success) {
      const f = fieldErrors(check.error);
      setErrors(f);
      setFormError("Please check the highlighted fields.");
      return;
    }
    startTransition(async () => {
      const res = await submitContact(payload as Parameters<typeof submitContact>[0]);
      if (res.ok) {
        setSent(true);
        setFields(EMPTY);
        setErrors({});
      } else {
        setErrors(res.fields ?? {});
        setFormError(res.message);
      }
    });
  }

  if (sent) {
    return (
      <Banner status="success" title="Thanks, your message has been sent.">
        <VStack gap={3}>
          <Text>We&apos;ve received your enquiry and a member of the team will be in touch by email.</Text>
          <Button label="Send another message" variant="secondary" onClick={() => setSent(false)} />
        </VStack>
      </Banner>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Project enquiry">
      <VStack gap={5}>
        {formError && <Banner status="error" title={formError} />}

        <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
          <TextInput
            label="Full name"
            value={fields.name}
            onChange={set("name")}
            isRequired
            autoComplete="name"
            status={status("name")}
          />
          <TextInput
            label="Business email"
            type="email"
            value={fields.email}
            onChange={set("email")}
            isRequired
            autoComplete="email"
            inputMode="email"
            status={status("email")}
          />
          <TextInput
            label="Company"
            value={fields.company}
            onChange={set("company")}
            isOptional
            autoComplete="organization"
            status={status("company")}
          />
          <TextInput
            label="Phone"
            type="tel"
            value={fields.phone}
            onChange={set("phone")}
            isOptional
            autoComplete="tel"
            inputMode="tel"
            status={status("phone")}
          />
        </Grid>

        <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
          <Selector
            label="Service needed"
            options={domainOptions}
            value={domain || undefined}
            onChange={(v) => set("domain")(v ?? "")}
            isRequired
            status={status("domain")}
          />
          <Selector
            label="Budget range"
            options={budgetOptions}
            value={fields.budget || undefined}
            onChange={(v) => set("budget")(v ?? "")}
            isOptional
            status={status("budget")}
          />
        </Grid>

        <TextArea
          label="Project details"
          description="What are you trying to achieve, and by when?"
          value={fields.message}
          onChange={set("message")}
          rows={6}
          maxLength={5000}
          isRequired
          status={status("message")}
        />

        <VStack gap={1}>
          <CheckboxInput
            label="I agree that CyberX Innovations may store these details to reply to my enquiry."
            value={fields.consent}
            onChange={(v) => set("consent")(v)}
            status={status("consent")}
          />
          <Text type="supporting" color="secondary">
            Read how we handle your data in our <Link href="/privacy">privacy policy</Link>.
          </Text>
        </VStack>

        {/* Honeypot for bots: hidden from people and assistive technology. */}
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="sr-only"
        />

        <VStack gap={2}>
          {/* Until the form is interactive a click would submit it natively and lose what was typed. */}
          <Button
            type={isHydrated ? "submit" : "button"}
            label="Send enquiry"
            variant="primary"
            size="lg"
            isLoading={isPending}
            isDisabled={!isHydrated}
          />
          <Text type="supporting" color="secondary">
            Prefer email? Write to <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>
          </Text>
        </VStack>
      </VStack>
    </form>
  );
}
