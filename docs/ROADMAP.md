# Roadmap

Every item is built end to end (database → service → UI → tests), committed separately and pushed once it's verified.

| Phase | Item | Status |
|---|---|---|
| 0 | Discovery & technical audit | Done |
| 1 | Architecture, database design, design system docs | Done (this commit) |
| 2 | Next.js scaffold, lint/typecheck, CI | Pending |
| 2 | Prisma + MySQL, env validation, seed | Pending |
| 2 | Design tokens + base UI components | Pending |
| 2 | Auth (sessions, Argon2id, lockout) + RBAC | Pending |
| 3 | Site layout, navigation, footer, 404 | Pending |
| 3 | Home page | Pending |
| 3 | About, Services hub, domain & service pages | Pending |
| 3 | Contact inquiry → Lead (+ spam protection, email alert) | Pending |
| 3 | Portfolio & case studies | Pending |
| 3 | Legal pages, cookie consent, SEO (sitemap, robots, OG, JSON-LD) | Pending |
| 4 | CRM dashboard | Pending |
| 4 | Leads (table, Kanban, notes, history, follow-ups) | Pending |
| 4 | Clients + lead conversion | Pending |
| 4 | Projects, milestones, tasks | Pending |
| 4 | Deals / sales pipeline | Pending |
| 4 | Content management | Pending |
| 4 | Users & roles, audit log | Pending |
| 4 | Reports + CSV export | Pending |
| 5 | End-to-end journeys between the website and the CRM | Pending |
| 6 | Security, performance, accessibility, SEO hardening | Pending |
| 7 | Hostinger deployment + production verification | Pending |

## Open items from the owner
- [ ] Hostinger hPanel: Node.js option and versions, SSH access, MySQL version, resource limits.
- [ ] SMTP mailbox for lead email alerts (for example `noreply@cyberxinnovations.tech`).
- [ ] Real company content: projects, team, contact details. Until it arrives, everything stays a marked placeholder.
