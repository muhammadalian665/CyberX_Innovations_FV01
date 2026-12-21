import type { Metadata } from "next";
import { Link } from "@astryxdesign/core/Link";
import { Bullets, LegalPage, P } from "@/components/site/legal-page";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Terms and conditions",
  description: "The terms that apply when you use the CyberX Innovations website.",
  alternates: { canonical: "/terms" },
};

/*
 * Website terms of use. Client engagements are governed by their own written
 * proposals and contracts. EDITABLE: have these reviewed, and add the
 * governing law once the company's jurisdiction is confirmed.
 */
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms and conditions"
      updated="22 December 2026"
      intro={
        <>
          These terms apply when you use {site.domain}. By using the site you accept them. If you have a
          question about them, write to <Link href={`mailto:${site.contactEmail}`}>{site.contactEmail}</Link>.
        </>
      }
      sections={[
        {
          heading: "Information on this site",
          body: (
            <P>
              The site describes our services in general terms. It isn&apos;t an offer: the scope, price and
              timeline of any project are set out in a written proposal and agreed before work starts.
            </P>
          ),
        },
        {
          heading: "Using the site",
          body: (
            <Bullets
              items={[
                "Use the site and its forms only for genuine enquiries.",
                "Don't try to break, overload or gain unauthorised access to the site, its forms or its systems.",
                "Don't send spam, malicious code or content that is unlawful or infringes anyone's rights.",
              ]}
            />
          ),
        },
        {
          heading: "Our content",
          body: (
            <P>
              The text, design and logo on this site belong to {site.name}. You&apos;re welcome to link to any
              page and to quote short passages with credit, but please ask before copying anything more.
            </P>
          ),
        },
        {
          heading: "Links to other websites",
          body: (
            <P>
              Where we link to other websites, we do so for convenience. We aren&apos;t responsible for their
              content or how they handle your information.
            </P>
          ),
        },
        {
          heading: "Availability and liability",
          body: (
            <P>
              We work to keep the site accurate and available, but we provide it as it is and can&apos;t
              promise it will always be error-free or uninterrupted. As far as the law allows, we aren&apos;t
              liable for losses that come from using the site or relying on its general information.
            </P>
          ),
        },
        {
          heading: "Privacy",
          body: (
            <P>
              How we handle personal information is explained in our{" "}
              <Link href="/privacy">privacy policy</Link>.
            </P>
          ),
        },
        {
          heading: "Changes to these terms",
          body: (
            <P>We may update these terms from time to time; the date at the top shows the latest version.</P>
          ),
        },
      ]}
    />
  );
}
