import type { DomainSlug } from "@/config/site";

/**
 * Service practice copy: the single source for the homepage cards, /services
 * and /services/[slug]. Default content until the CRM content module manages
 * it. Describes what the team does and how; no stats, clients or guarantees.
 */
export type ServiceArea = {
  slug: DomainSlug;
  key: "DEVELOPMENT" | "GROWTH_SALES" | "MARKETING";
  name: string;
  /** Page heading on /services/[slug]. */
  title: string;
  /** Short promise used on cards and section headings. */
  headline: string;
  summary: string;
  intro: string;
  metaDescription: string;
  offerings: ReadonlyArray<{ title: string; body: string }>;
  approach: ReadonlyArray<{ title: string; body: string }>;
  tools: ReadonlyArray<string>;
  faqs: ReadonlyArray<{ q: string; a: string }>;
};

export const serviceAreas: ReadonlyArray<ServiceArea> = [
  {
    slug: "development",
    key: "DEVELOPMENT",
    name: "Development",
    title: "Software development",
    headline: "Software that runs your business",
    summary:
      "Web applications, SaaS products and internal systems, designed around how your business actually works and built to stay secure and maintainable as you grow.",
    intro:
      "We design and build web applications, SaaS products and the internal systems that hold a business together: customer portals, CRMs, dashboards and the integrations between them. Everything is version-controlled, tested and documented, so the next developer can pick it up.",
    metaDescription:
      "Custom software, web applications, SaaS products, CRM and ERP systems, APIs and business automation from CyberX Innovations.",
    offerings: [
      {
        title: "Custom software development",
        body: "Software built around your processes, instead of a team working around an off-the-shelf tool.",
      },
      {
        title: "Web application development",
        body: "Fast, accessible web apps for customers and staff, from portals and booking systems to dashboards.",
      },
      {
        title: "SaaS product development",
        body: "From first version to subscription product: accounts, roles, billing and the admin tools to run it.",
      },
      {
        title: "CRM and ERP systems",
        body: "Customers, sales, projects and operations in one system, shaped to how your team works.",
      },
      {
        title: "API development and integration",
        body: "Connect your website, CRM, payment provider and other tools so data moves without copy and paste.",
      },
      {
        title: "Database and system architecture",
        body: "Data models, hosting and infrastructure chosen for your scale and budget, and documented.",
      },
      {
        title: "E-commerce development",
        body: "Online stores with product management, payments and order handling that suit your catalogue.",
      },
      {
        title: "Business automation",
        body: "Hand the repetitive work to software: reports, notifications, data entry and approvals.",
      },
    ],
    approach: [
      {
        title: "Discovery and scope",
        body: "We map the workflow the software has to support and agree what the first release must do.",
      },
      {
        title: "Design and architecture",
        body: "Screens, data model and technical approach are agreed before development starts.",
      },
      {
        title: "Build in short iterations",
        body: "You review working software regularly and can change direction early, while it is still cheap to.",
      },
      {
        title: "Launch and support",
        body: "We release with monitoring and documentation, then maintain and improve the system.",
      },
    ],
    tools: [
      "Next.js",
      "React",
      "Node.js",
      "TypeScript",
      "Laravel",
      "MySQL",
      "PostgreSQL",
      "REST & GraphQL APIs",
      "AWS",
      "Shopify",
    ],
    faqs: [
      {
        q: "How much does a software project cost?",
        a: "It depends on the scope. After a discovery call we send a written proposal with scope, milestones, timeline and cost, so you know the price before any work starts.",
      },
      {
        q: "Can you work on a system we already have?",
        a: "Yes. We start by reviewing the code and hosting, then agree with you what to fix, improve or rebuild first.",
      },
      {
        q: "Who owns the code?",
        a: "You do. Source code, accounts and documentation are handed over to you, so you are never locked in.",
      },
      {
        q: "Do you support the software after launch?",
        a: "Yes. Maintenance, monitoring and improvements can continue after launch, as agreed in the proposal.",
      },
    ],
  },
  {
    slug: "growth-sales",
    key: "GROWTH_SALES",
    name: "Growth & Sales",
    title: "Growth and sales",
    headline: "A sales process you can measure",
    summary:
      "We work out who to sell to and how to reach them, then put the CRM, funnels and routines in place that turn interest into signed work.",
    intro:
      "We help you decide who to sell to and how to reach them, then set up the CRM, pipeline stages and follow-up routines that turn interest into signed work. The aim is a sales process your own team can run and measure.",
    metaDescription:
      "Sales strategy, business development, lead generation, sales funnels, CRM implementation and sales automation from CyberX Innovations.",
    offerings: [
      {
        title: "Business development",
        body: "Find the markets, partners and customer segments worth your team's time, and how to approach them.",
      },
      {
        title: "Sales strategy",
        body: "Define your ideal customer, your offer and the steps from first contact to a signed agreement.",
      },
      {
        title: "Lead generation",
        body: "Build a steady flow of qualified enquiries from outreach, referrals and inbound channels.",
      },
      {
        title: "Sales funnel development",
        body: "Design the journey from first visit to booked call, with a clear next step at every stage.",
      },
      {
        title: "CRM implementation",
        body: "A CRM your team will actually use, with pipeline stages, owners and follow-up reminders.",
      },
      {
        title: "Process optimisation",
        body: "Find where deals stall and fix the hand-offs between marketing, sales and delivery.",
      },
      {
        title: "Conversion optimisation",
        body: "Improve landing pages, forms and follow-up so more visitors turn into enquiries.",
      },
      {
        title: "Sales automation",
        body: "Automate follow-ups, reminders and reports so no lead is forgotten.",
      },
    ],
    approach: [
      {
        title: "Audit",
        body: "We look at where customers come from today, how enquiries are handled and where they are lost.",
      },
      {
        title: "Plan",
        body: "Target customers, channels and pipeline stages are agreed, with the numbers we will track.",
      },
      {
        title: "Set up",
        body: "CRM, funnels, templates and automations are put in place, and your team is trained to use them.",
      },
      {
        title: "Review and improve",
        body: "We review the pipeline with you and change what isn't working.",
      },
    ],
    tools: ["HubSpot", "Custom CRM systems", "Google Analytics 4", "Email automation"],
    faqs: [
      {
        q: "Do we need a CRM before we start?",
        a: "No. If you already use one we work with it; if not, we help you choose or build one that fits your sales process.",
      },
      {
        q: "How do you measure progress?",
        a: "We agree the numbers that matter at the start, such as qualified leads, response time and win rate, and report against them.",
      },
      {
        q: "Will our team be able to run the process without you?",
        a: "That is the goal. Each set-up comes with documentation and training for the people who will use it.",
      },
    ],
  },
  {
    slug: "marketing",
    key: "MARKETING",
    name: "Marketing",
    title: "Digital marketing",
    headline: "Marketing judged on enquiries, not impressions",
    summary:
      "Search, social, paid media and content planned together and reported against the leads and revenue they produce.",
    intro:
      "We plan search, social, paid media and content together, so every channel works towards the same goal. Campaigns are tracked from first click to enquiry, and reporting focuses on the leads and sales they produce.",
    metaDescription:
      "SEO, social media marketing, paid advertising, content strategy, brand development and marketing analytics from CyberX Innovations.",
    offerings: [
      {
        title: "Search engine optimisation",
        body: "Technical fixes, content and local search work that help the right customers find you.",
      },
      {
        title: "Social media marketing",
        body: "Planned, consistent content that builds trust with the people you want to reach.",
      },
      {
        title: "Paid advertising",
        body: "Search and social campaigns with tracking in place, so you can see what each enquiry costs.",
      },
      {
        title: "Content strategy",
        body: "Articles, case studies and guides planned around the questions your customers ask.",
      },
      {
        title: "Brand development",
        body: "A clear message and a consistent look across your website, social profiles and sales material.",
      },
      {
        title: "Performance marketing",
        body: "Campaigns managed against cost per lead and return on spend, and adjusted as results come in.",
      },
      {
        title: "Marketing automation",
        body: "Email sequences that keep in touch with leads until they are ready to buy.",
      },
      {
        title: "Marketing analytics",
        body: "Tracking and dashboards that connect marketing activity to enquiries and revenue.",
      },
    ],
    approach: [
      {
        title: "Research",
        body: "We study your market, competitors and current channels to find the best opportunities.",
      },
      {
        title: "Strategy",
        body: "Channels, messages, budget and targets are agreed in a written plan.",
      },
      {
        title: "Launch",
        body: "Campaigns and content go live with tracking in place from the first day.",
      },
      {
        title: "Measure and optimise",
        body: "We report on enquiries and cost per lead, and move budget to what works.",
      },
    ],
    tools: ["Google Ads", "Meta Ads", "Google Analytics 4", "HubSpot"],
    faqs: [
      {
        q: "How long does SEO take to show results?",
        a: "Usually months rather than weeks, depending on your competition and the current state of your website. We agree the measures and reporting schedule with you at the start.",
      },
      {
        q: "Can you work alongside our own marketing team?",
        a: "Yes. We can run campaigns end to end, or support your team with strategy, set-up and reporting.",
      },
      {
        q: "Which channels should we use?",
        a: "The ones your customers already use. The research step shows where they are and what it costs to reach them, and the plan follows from that.",
      },
    ],
  },
];

export function getServiceArea(slug: string): ServiceArea | undefined {
  return serviceAreas.find((a) => a.slug === slug);
}
