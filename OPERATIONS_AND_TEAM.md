## Operations & Team

| Module | Path | Description |
|---|---|---|
| **T&D Dashboard** | `/td-dashboard` | Training & development overview with weekly recap generation |
| **Team Workload** | `/team-workload` | Per-person task distribution with capacity indicators |
| **Hours Capacity** | `/hours-capacity` | Weekly hours logging with approval workflow and running totals |
| **Schedule** | `/cms/schedule` | Analyst shift grid with month selector and region filter |
| **Scorecard** | `/scorecard` | Regional KPIs with anomaly detection, trend charts, and CSV import |
| **Project Dashboard** | `/projects` | Kanban and Gantt views for project management |
| **Automated Reports** | `/automated-reports` | Report generation with approval pipeline and email delivery |
| **Ops Health Dashboard** | `/ops-health` | 9-tab infrastructure dashboard (see below) |

### Ops Health Dashboard

The Ops Health Dashboard (`/ops-health`) provides real-time infrastructure monitoring across 9 tabs and 33+ tRPC procedures:

| Tab | Features |
|---|---|
| **Health Score** | Composite 0–100 score (4 dimensions: response time, slow queries, error rate, alert status), letter grade A–F, hourly history chart with 1d–30d range selector, anomaly [...] |
| **Response Time** | Per-endpoint p50/p95/p99 latency, global stats, latency history ring buffer with purge, configurable alert thresholds (per-role overrides), breach tracking |
| **Slow Queries** | Live slow query ring buffer, AI-powered index suggestions with auto-apply toggle, query pattern analysis, alert configuration |
| **Safety Guardrails** | Built-in + custom guardrail rules, guardrail tester, audit log, guardrail history |
| **Canary Deployments** | Canary status tracking, rollback controls, deployment history |
| **Circuit Breakers** | LLM circuit breaker state, failure tracking, manual reset |
| **Compliance Digest** | Compliance framework status summary, scheduled digest emails |
| **Audit Log** | Full audit trail of all ops health actions |
| **Index Suggestions** | Database index recommendations with priority scoring, one-click apply, auto-apply scheduler (5-minute cycle for high-priority suggestions) |

**Anomaly Detection** — The hourly snapshot scheduler compares each new health score against the previous snapshot. If the score drops by 15 or more points, the system automatically notifies the configured shift handover notify-emails list and creates an Ops Health anomaly record for review.

**Email Digest** — Configurable daily or weekly HTML email summarising the composite health score, top 5 slowest endpoints, and active alerts. Sent to the shift handover notify-emails list at 07:00 UTC by default.

**PDF Report** — On-demand downloadable report combining the health score card, 7-day score trend table, anomaly history, and index suggestions. Opens in a print-ready HTML window for Save as PDF or direct download.
