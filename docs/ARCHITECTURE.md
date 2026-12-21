# Architecture

## 1. Overview
There is one deployable **modular monolith**: a Next.js application that serves
- the **public website** (`/`, `/services/...`, `/work/...`, `/contact`, ...), and
- the **CRM** (`/admin/...`), which is protected by session auth and role-based access control (RBAC).

Both share one MySQL database through Prisma. We don't use microservices, separate API servers, Redis or queues. The hosting doesn't need them or provide them.

```
Browser ──HTTPS──► Hostinger (Node.js app: Next.js server)
                       ├─ Public pages (SSG/ISR, server components)
                       ├─ /admin (dynamic, session-protected)
                       ├─ Server Actions + Route Handlers (/api/*)
                       │     └─ modules/*/service.ts  (business rules)
                       │            └─ Prisma ──► MySQL (Hostinger)
                       └─ Mailer (SMTP, Hostinger mailbox; optional)
```

## 2. Technology decisions
| Choice | Why it fits this project and this host |
|---|---|
| **Next.js (App Router)** | One codebase serves both the SEO-critical website and the CRM. Server rendering and ISR mean pages load fast with very little client JavaScript. Hostinger Business supports Node.js apps. |
| **TypeScript (strict)** | Types are shared from the database through the services to the UI, which catches bugs at build time in a long-lived business system. |
| **MySQL** | Included in the hosting plan. It's relational, and CRM data (leads → clients → projects → tasks) is relational. |
| **Prisma** | Versioned migrations, transactions and type-safe queries. Its parameterised queries prevent SQL injection. Its connection pooling suits shared-host limits. |
| **Zod** | Each schema is defined once and used for client-side form validation, server-side validation and type inference. |
| **Tailwind CSS + custom tokens** | Design tokens are under our control, with no theme lock-in. Unused CSS is removed at build time (small CSS output). |
| **Motion (Framer) / CSS** | Used only for meaningful motion, and it respects `prefers-reduced-motion`. GSAP gets added only if a specific scene needs it. |
| **Custom session auth + Argon2id** (`@node-rs/argon2`, prebuilt binaries) | No paid identity provider. Sessions are stored in the database, so they can be revoked. This gives full control for RBAC and audit logging. |
| **Nodemailer (SMTP)** | Free. Sends through a Hostinger mailbox. If SMTP isn't configured, the app logs a warning and sends nothing. |
| **Vitest + Playwright** | Fast unit and integration tests, plus real-browser end-to-end and accessibility tests. Both run in GitHub Actions. |

## 3. Source layout (planned)
```
src/
  app/
    (public)/              website routes
    admin/                 CRM routes (layout enforces session)
    api/                   route handlers (webhooks, CSV export)
  modules/<name>/
    schema.ts              Zod input schemas
    service.ts             business rules, transactions, activity/audit writes
    repo.ts                Prisma queries
    policy.ts              permission checks
  components/              ui/ (design system), site/, admin/
  lib/                     auth, rbac, env, logger, errors, rate-limit, mailer
prisma/                    schema.prisma, migrations/, seed.ts
tests/                     unit/, integration/, e2e/
```
**Rules**
- UI code never calls Prisma directly. It always goes through a `service`.
- Every mutation runs `policy` → `schema.parse` → `service` (in a transaction if it touches more than one table) → activity/audit write.
- Errors are typed (`AppError`). Users see safe messages, and logs keep the details.
- All environment variables are validated at boot (`lib/env.ts`). The app refuses to start if a required one is missing.

## 4. Rendering strategy
| Area | Strategy | Reason |
|---|---|---|
| Marketing pages | Static + ISR, revalidated when content is edited in the CRM | Fast, cheap on shared CPU, and good for SEO |
| Case studies, services | ISR by slug | Content is managed in the CRM |
| `/admin` | Dynamic, no cache | Private, real-time data |

## 5. Cross-cutting concerns
- **Rate limiting:** a sliding window stored in a MySQL table (there's no Redis). It applies to the contact form, login and password reset.
- **Logging:** structured JSON lines written to stdout, which ends up in Hostinger's app log. No PII is logged beyond IDs.
- **Uploads:** stored outside `public/` in `storage/`. The type is validated by magic bytes, files are re-encoded with sharp at upload time, and they're served through a route.
- **Email alerts:** sent when a new lead arrives, to admins and sales managers, plus an optional acknowledgement to the visitor. Sending is best effort, so a failed email never makes the lead submission fail.

## 6. Known constraints
- Shared hosting has limits on memory and processes, so we avoid any heavy work during requests (images are processed when uploaded, not when served).
- The Hostinger Node.js version, SSH access and limits still need to be checked in hPanel before deployment. See the open items in ROADMAP.md.
