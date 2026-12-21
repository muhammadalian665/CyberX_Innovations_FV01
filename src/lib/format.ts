import { site } from "@/config/site";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: site.timeZone,
});

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: site.timeZone,
});

/** "22 Dec 2026", in the team's time zone. */
export function formatDate(date: Date): string {
  return dateFormat.format(date);
}

/** "22 Dec 2026, 14:05", in the team's time zone. */
export function formatDateTime(date: Date): string {
  return dateTimeFormat.format(date);
}
