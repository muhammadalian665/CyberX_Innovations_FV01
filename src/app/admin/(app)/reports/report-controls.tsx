"use client";

import { useTransition, type AnchorHTMLAttributes } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { PERIODS, type PeriodKey } from "@/modules/reports/period";

const periodOptions = Object.entries(PERIODS).map(([value, label]) => ({ value, label }));

export function PeriodSelect({ period }: { period: PeriodKey }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <Selector
      label="Period"
      options={periodOptions}
      value={period}
      isLoading={isPending}
      width={200}
      onChange={(next) => {
        if (!next || next === period) return;
        startTransition(() => router.push(`/admin/reports?period=${next}`));
      }}
    />
  );
}

/**
 * A plain anchor: the app's links go through the Next.js router, which would
 * prefetch the export and run it before anyone asks for the file.
 */
function DownloadAnchor(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} download />;
}

export function DownloadButton({ href, label }: { href: string; label: string }) {
  return <Button href={href} as={DownloadAnchor} label={label} variant="secondary" />;
}
