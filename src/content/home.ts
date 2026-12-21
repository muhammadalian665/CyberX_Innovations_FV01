/**
 * Homepage copy. This is the default content until the CRM content module
 * moves it into PageContent. No fabricated stats, clients or testimonials.
 */
export const hero = {
  headline: "Software, sales and marketing for businesses that plan to grow.",
  sub: "CyberX Innovations is a technology and growth company. We build custom software and business systems, then help you sell and market what you offer, with one team accountable for the result.",
};

export const domainBands = [
  {
    slug: "development",
    title: "Software that runs your business",
    body: "Web applications, SaaS products and internal systems, designed around how your business actually works and built to stay secure and maintainable as you grow.",
    services: [
      "Custom software development",
      "Web application development",
      "SaaS product development",
      "CRM and ERP systems",
      "API development and integration",
      "Database and system architecture",
      "E-commerce development",
      "Business automation",
    ],
  },
  {
    slug: "growth-sales",
    title: "A sales process you can measure",
    body: "We work out who to sell to and how to reach them, then put the CRM, funnels and routines in place that turn interest into signed work.",
    services: [
      "Business development",
      "Sales strategy",
      "Lead generation",
      "Sales funnel development",
      "CRM implementation",
      "Process optimisation",
      "Conversion optimisation",
      "Sales automation",
    ],
  },
  {
    slug: "marketing",
    title: "Marketing judged on enquiries, not impressions",
    body: "Search, social, paid media and content planned together and reported against the leads and revenue they produce.",
    services: [
      "Search engine optimisation",
      "Social media marketing",
      "Paid advertising",
      "Content strategy",
      "Brand development",
      "Performance marketing",
      "Marketing automation",
      "Marketing analytics",
    ],
  },
] as const;

export const differentiators = [
  {
    title: "One team from product to pipeline",
    body: "The people building your software also understand how it will be sold and marketed. Nothing gets lost between agencies.",
  },
  {
    title: "Engineering standards on everything",
    body: "Version control, testing, code review and written documentation are part of every engagement.",
  },
  {
    title: "Agreed measures of success",
    body: "Before work starts we agree what success looks like (leads, conversion, revenue or uptime) and report against it.",
  },
  {
    title: "You own the work",
    body: "Source code, accounts, data and documentation are yours. No lock-in.",
  },
];

export const process = [
  { title: "Discovery", body: "We learn how your business runs, who your customers are and where the bottleneck is." },
  { title: "Proposal", body: "Scope, approach, timeline and cost in writing, with clear deliverables." },
  { title: "Delivery", body: "Work ships in short iterations you can review, test and give feedback on." },
  { title: "Launch", body: "Release with monitoring, training and handover documentation." },
  { title: "Support", body: "Ongoing maintenance, reporting and improvement once you're live." },
];

/** Tools and platforms the team works with (capabilities, not partnerships). Editable. */
export const technologies = [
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
  "HubSpot",
  "Google Ads",
  "Meta Ads",
  "Google Analytics 4",
];
