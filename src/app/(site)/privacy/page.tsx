import type { Metadata } from "next";
import { Link } from "@astryxdesign/core/Link";
import { Bullets, LegalPage, P } from "@/components/site/legal-page";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "What personal information CyberX Innovations collects through this website, why, and your choices.",
  alternates: { canonical: "/privacy" },
};

/*
 * Describes what the site actually does today. Update it when data handling
 * changes (for example, adding analytics). EDITABLE: add the company's
 * registered name and address once confirmed.
 */
export default function PrivacyPage() {
  const email = <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>;

  return (
    <LegalPage
      title="Privacy policy"
      updated="22 December 2026"
      intro={
        <>
          This policy explains what personal information {site.name} (&quot;we&quot;) collects through{" "}
          {site.domain}, why we collect it and what you can ask us to do with it. Questions are welcome at{" "}
          {email}.
        </>
      }
      sections={[
        {
          heading: "What we collect",
          body: (
            <Bullets
              items={[
                "When you send an enquiry: your name and email address, and if you choose to give them, your company, phone number, the service you're interested in, your budget range and your message.",
                "When you visit the site: like any web server, our hosting records technical details such as your IP address, browser and the pages requested.",
                "To stop automated spam we limit how many enquiries can come from one address in an hour. For this we store only a scrambled (hashed) form of your IP address, never the address itself, and we delete those records regularly.",
              ]}
            />
          ),
        },
        {
          heading: "How we use it",
          body: (
            <Bullets
              items={[
                "To reply to your enquiry, discuss your project and prepare a proposal.",
                "To keep a record of enquiries and our conversations in our customer relationship management (CRM) system, which only our team can open.",
                "To protect the site against spam and abuse.",
                "We don't sell your information and we don't use it for advertising.",
              ]}
            />
          ),
        },
        {
          heading: "Who can see it",
          body: (
            <Bullets
              items={[
                "Members of our team who handle enquiries.",
                "Our hosting provider, Hostinger, which stores the website and its database for us.",
                "The email service we use to notify our team about new enquiries.",
                "Authorities, where the law requires us to share it.",
              ]}
            />
          ),
        },
        {
          heading: "Cookies",
          body: (
            <P>
              The public website doesn&apos;t use analytics, advertising or tracking cookies. Our team&apos;s
              CRM uses one strictly necessary cookie to keep staff signed in; it is never set for visitors.
            </P>
          ),
        },
        {
          heading: "How long we keep it",
          body: (
            <P>
              We keep enquiries for as long as we need them to reply, to work with you if you become a client
              and to keep reasonable business records. You can ask us to delete your enquiry at any time.
            </P>
          ),
        },
        {
          heading: "Your choices",
          body: (
            <P>
              You can ask for a copy of the information we hold about you, ask us to correct it or ask us to
              delete it by writing to {email}. We may need to confirm your identity first. Depending on where
              you live, data protection law may give you further rights.
            </P>
          ),
        },
        {
          heading: "Security",
          body: (
            <P>
              The site is served over an encrypted connection. Only our team can open the CRM, each person
              with their own account, and passwords are stored using strong one-way hashing.
            </P>
          ),
        },
        {
          heading: "Changes to this policy",
          body: (
            <P>When the way we handle information changes, we update this page and the date at the top.</P>
          ),
        },
      ]}
    />
  );
}
