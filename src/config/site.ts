/**
 * Static site configuration. These defaults apply until the CRM Settings
 * module takes over contact details (Phase 4).
 */
export const site = {
  name: "CyberX Innovations",
  shortName: "CyberX",
  domain: "cyberxinnovations.tech",
  url: "https://cyberxinnovations.tech",
  tagline: "Software, sales and marketing for growing businesses.",
  description:
    "CyberX Innovations builds custom software, drives sales growth and runs performance marketing for businesses that want technology and commercial results working together.",
  // EDITABLE PLACEHOLDER: replace with the real public contact email once the mailbox exists.
  contactEmail: "hello@cyberxinnovations.tech",
  // EDITABLE: the team's time zone, used for dates shown in the CRM.
  timeZone: "Asia/Karachi",
  // EDITABLE: currencies deals can be priced in; the first is the default.
  currencies: ["USD", "PKR", "GBP", "EUR", "AED"],
} as const;

export type DomainSlug = "development" | "growth-sales" | "marketing";

export const domains: ReadonlyArray<{
  key: "DEVELOPMENT" | "GROWTH_SALES" | "MARKETING";
  slug: DomainSlug;
  index: string;
  name: string;
  short: string;
  accent: string;
}> = [
  {
    key: "DEVELOPMENT",
    slug: "development",
    index: "01",
    name: "Development",
    short: "Build",
    accent: "var(--color-blue-400)",
  },
  {
    key: "GROWTH_SALES",
    slug: "growth-sales",
    index: "02",
    name: "Growth & Sales",
    short: "Grow",
    accent: "var(--color-signal-lime)",
  },
  {
    key: "MARKETING",
    slug: "marketing",
    index: "03",
    name: "Marketing",
    short: "Reach",
    accent: "var(--color-signal-coral)",
  },
];

export const mainNav = [
  { href: "/services", label: "Services" },
  { href: "/about", label: "About" },
] as const;
