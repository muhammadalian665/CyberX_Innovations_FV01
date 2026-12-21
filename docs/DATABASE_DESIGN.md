# Database Design

MySQL 8 / MariaDB, managed through Prisma migrations. All tables use `id` (cuid, string PK), `createdAt` and `updatedAt`. Tables marked **SD** use soft delete (`archivedAt`).

## 1. Entity relationship
```mermaid
erDiagram
  User ||--o{ Session : has
  Role ||--o{ User : assigned
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : in

  Lead }o--|| ServiceDomain : interested_in
  Lead }o--o| User : assigned_to
  Lead |o--o| Client : converted_to
  Client ||--o{ Contact : has
  Client ||--o{ Project : owns
  Client ||--o{ Deal : has
  Lead ||--o{ Deal : may_have
  Project ||--o{ Milestone : has
  Project ||--o{ Task : has
  Project }o--o{ User : team
  Task }o--o| User : assignee
  Deal }o--o| User : owner

  ServiceDomain ||--o{ Service : contains
  PortfolioProject }o--|| ServiceDomain : category
  Activity }o--o| User : actor
  Note }o--|| User : author
  AuditLog }o--o| User : actor
```

## 2. Tables
### Access
| Table | Key fields | Constraints |
|---|---|---|
| User | email, name, passwordHash, roleId, isActive, lastLoginAt, failedLogins, lockedUntil | `email` unique |
| Role | key (`SUPER_ADMIN`…`TEAM_MEMBER`), name | `key` unique |
| Permission | key (e.g. `lead.update`) | `key` unique |
| RolePermission | roleId, permissionId | PK (roleId, permissionId) |
| Session | tokenHash, userId, expiresAt, ip, userAgent | `tokenHash` unique; idx userId; cascade on user delete |

### CRM
| Table | Key fields | Notes |
|---|---|---|
| Lead **SD** | name, email, company, phone?, domainId, serviceInterest?, budgetRange?, message, source (`WEBSITE`,`MANUAL`,`REFERRAL`,…), status (`NEW`→`LOST`), assigneeId?, followUpAt?, convertedClientId? | `convertedClientId` unique, so a lead can only become a client once. Indexes on (status), (domainId), (source), (createdAt), (assigneeId) |
| Client **SD** | companyName, primaryEmail, phone?, website?, status (`ACTIVE`,`INACTIVE`), sourceLeadId? | `sourceLeadId` unique; idx companyName |
| Contact | clientId, name, email, phone?, title? | cascade with client |
| Project **SD** | clientId, name, description, domainId, status (`PLANNING`…`CANCELLED`), priority, startDate?, dueDate?, progress (0–100) | idx (status), (clientId), (dueDate) |
| ProjectMember | projectId, userId | PK (projectId, userId) |
| Milestone | projectId, title, dueDate?, completedAt? | |
| Task | projectId, title, description?, assigneeId?, status (`TODO`,`IN_PROGRESS`,`BLOCKED`,`DONE`), priority, dueDate? | idx (assigneeId, status), (dueDate). Overdue = `dueDate < now AND status != DONE` (computed, not stored) |
| Deal **SD** | title, leadId?, clientId?, ownerId?, stage, estimatedValue (DECIMAL 12,2), currency, expectedCloseAt?, closedAt?, wonValue? | CHECK: `leadId` or `clientId` must be set. Revenue = sum of `wonValue` where stage = `WON` |

### History & audit
| Table | Key fields | Notes |
|---|---|---|
| Activity | type, subjectType (`LEAD`,`CLIENT`,`PROJECT`,`TASK`,`DEAL`), subjectId, actorId?, data (JSON) | Append-only. idx (subjectType, subjectId, createdAt) |
| Note | subjectType, subjectId, authorId, body | Internal notes on any record |
| AuditLog | actorId?, action, entity, entityId, ip, diff (JSON) | Append-only. Covers sensitive admin actions (users, roles, deletes, exports) |
| RateLimitHit | key, windowStart, count | PK (key, windowStart). Cleaned up by cron |

### Content (CMS)
| Table | Key fields |
|---|---|
| ServiceDomain | key (`DEVELOPMENT`,`GROWTH_SALES`,`MARKETING`), name, slug, summary, order |
| Service **SD** | domainId, slug, title, summary, problems (JSON), deliverables (JSON), benefits (JSON), imageId?, seoTitle?, seoDescription?, published |
| PortfolioProject **SD** | slug, name, domainId, summary, challenge, solution, technologies (JSON), results?, resultsVerified (bool), coverImageId?, gallery, published, isPlaceholder |
| PageContent | key (`home.hero`, `about.mission`, …), data (JSON), seo (JSON) |
| MediaAsset | path, mime, width, height, alt, sizeBytes |
| Setting | key, value (JSON). Holds contact info, analytics ID and alert recipients |

## 3. Integrity rules
- **Lead → Client conversion** happens in one transaction: create the Client (and a Contact), set `lead.convertedClientId` and `status = WON`, and write an Activity. The unique `convertedClientId` and `sourceLeadId` make duplicate conversions fail at the database level.
- Foreign keys default to `RESTRICT`. Child rows that make no sense alone (Contact, Milestone, Session, ProjectMember) use `CASCADE`.
- Business records are archived, never hard-deleted (only SUPER_ADMIN can purge).
- Money is stored as `DECIMAL(12,2)` and never as floats. The estimated pipeline value is never reported as revenue.
- Placeholder content is marked with `isPlaceholder` and stays hidden from structured data, so it never reaches SEO.
