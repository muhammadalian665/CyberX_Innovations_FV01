import Image from "next/image";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { domains, site } from "@/config/site";
import { Band } from "./band";
import logoWhite from "../../../public/brand/logo-white.png";

const columns = [
  { title: "Services", links: domains.map((d) => ({ href: `/services/${d.slug}`, label: d.name })) },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/work", label: "Work" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms and conditions" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer>
      <Band variant="muted" padding={8} dividers={["top"]}>
        <VStack gap={8}>
          <Grid columns={{ minWidth: 180, max: 4, repeat: "fit" }} gap={8}>
            <VStack gap={3}>
              <Image src={logoWhite} alt="CyberX Innovations" height={34} />
              <Text color="secondary">{site.tagline}</Text>
              <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>
            </VStack>
            {columns.map((col) => (
              <VStack key={col.title} gap={3} as="nav" aria-label={col.title}>
                <Text type="label" color="secondary">
                  {col.title}
                </Text>
                <VStack gap={2}>
                  {col.links.map((l) => (
                    <Link key={l.href} href={l.href} color="primary">
                      {l.label}
                    </Link>
                  ))}
                </VStack>
              </VStack>
            ))}
          </Grid>
          <Divider />
          <HStack justify="between" wrap="wrap" gap={2}>
            <Text type="supporting" color="secondary">
              © {site.name}. All rights reserved.
            </Text>
            <Text type="supporting" color="secondary">
              {site.domain}
            </Text>
          </HStack>
        </VStack>
      </Band>
    </footer>
  );
}
