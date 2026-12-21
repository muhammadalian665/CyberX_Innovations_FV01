"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Layout } from "@astryxdesign/core/Layout";
import { Section } from "@astryxdesign/core/Section";
import {
  TopNav,
  TopNavHeading,
  TopNavItem,
  TopNavMegaMenu,
  TopNavMegaMenuItem,
} from "@astryxdesign/core/TopNav";
import { ChartBarIcon, CodeBracketIcon, MegaphoneIcon, Squares2X2Icon } from "@heroicons/react/24/outline";
import { domains } from "@/config/site";
import logoWhite from "../../../public/brand/logo-white.png";

const domainIcons = {
  development: <CodeBracketIcon />,
  "growth-sales": <ChartBarIcon />,
  marketing: <MegaphoneIcon />,
} as const;

const domainBlurbs = {
  development: "Custom software, web apps, SaaS, CRM/ERP and integrations",
  "growth-sales": "Sales strategy, lead generation, funnels and CRM rollout",
  marketing: "SEO, paid media, content and brand, measured on pipeline",
} as const;

export function SiteHeader() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Section variant="transparent" padding={0} paddingInline={4} dividers={["bottom"]}>
      <Layout
        height="auto"
        contentWidth={1200}
        content={
          <TopNav
            label="Main"
            heading={
              <TopNavHeading
                headingHref="/"
                logoLabel="CyberX Innovations home"
                logo={<Image src={logoWhite} alt="" height={30} priority />}
              />
            }
            startContent={
              <>
                <TopNavMegaMenu
                  label="Services"
                  items={
                    <>
                      {domains.map((d) => (
                        <TopNavMegaMenuItem
                          key={d.slug}
                          title={d.name}
                          description={domainBlurbs[d.slug]}
                          icon={domainIcons[d.slug]}
                          href={`/services/${d.slug}`}
                        />
                      ))}
                      <TopNavMegaMenuItem
                        title="All services"
                        description="Compare the three practices side by side"
                        icon={<Squares2X2Icon />}
                        href="/services"
                      />
                    </>
                  }
                />
                <TopNavItem label="Work" href="/work" isSelected={isActive("/work")} />
                <TopNavItem label="About" href="/about" isSelected={isActive("/about")} />
                <TopNavItem label="Contact" href="/contact" isSelected={isActive("/contact")} />
              </>
            }
            endContent={<Button href="/contact" label="Start a project" variant="primary" />}
          />
        }
      />
    </Section>
  );
}
