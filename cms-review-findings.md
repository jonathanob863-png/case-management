# CMS Deep Review — Findings & Fixes

## Phase 1: Case Dashboard, Case Creation, Templates, SLA

### Backend (server/routers/cms.ts)

#### Issues Found:

1. **Stats query ignores soft-deleted cases** — Line 482-490: `cases.stats` query does NOT filter by `isNull(cases.deletedAt)`, so deleted cases are counted in dashboard stats. This inflates numbers.

2. **Stage transition rawQuery double-destructure risk** — Line 317: `const prevTransitions = await rawQuery(...)` then `(prevTransitions as any)?.[0]?.[0]` — rawQuery already returns rows, so `[0][0]` is accessing a column of the first row, not the first row. This could silently fail to calculate duration.

3. **Archive copies incomplete fields** — Line 387-405: The archive mutation copies case data but doesn't copy `serviceType`, `workflowStage`, `startedAt`, or `dueDate` to the archive record. These are important for historical analysis.

4. **Case creation fire-and-forget queries case 3 times** — Lines 160, 184, 228: Three separate `db.select().from(cases).where(eq(cases.caseRef, caseRef))` calls for AI triage, sanctions screening, and corporate lookup. Should query once and share.

5. **Mention regex too restrictive** — Line 572: `/@([\w.\-]+(?:\s[\w.\-]+)?)/g` only matches 1-2 word names. Names like "John Van Der Berg" would only match "John Van".

### Frontend (CmsDashboard.tsx) — To review next

### Fixes Applied:
- [x] Fix stats query to filter deleted cases
- [x] Fix stage transition rawQuery access pattern
- [x] Consolidate fire-and-forget case queries into single lookup
- [x] Improve mention regex for multi-word names (up to 5 words)
- [ ] Add missing fields to archive copy (serviceType, workflowStage, startedAt, dueDate)

## Phase 1b: caseToReport.ts

6. **Workflow stage mismatch** — `caseToReport.create` sets `workflowStage = 'report_drafting'` but `shared/workflowConfig.ts` uses `drafting`. WorkflowProgressBar shows "Not started" after report creation.
- [x] Fixed: Changed to `workflowStage = 'drafting'`

## Phase 2: CmsDashboard.tsx Frontend Review

- [x] Reviewed — no critical issues found. Case creation, AI triage, expanded detail, linked reports all working.

## Phase 3: AnalystQueue.tsx

- [x] Reviewed — clean workflow, proper report type detection, linked reports dialog, search builder integration. No issues.

## Phase 4: CaseStream.tsx (Kanban)

- [x] Reviewed — proper stage grouping from shared workflowConfig, advance/set-stage mutations, overdue highlighting. No issues.

## Phase 5: Notification Rules — SLA Breach Gap

7. **case_sla_breach trigger not implemented** — listed in RULE_TRIGGERS but had no switch case in evaluateRules, and no event type in the enum.
- [x] Fixed: Added `case_sla_breached` event type and implemented the trigger handler with optional priority filtering.

## Phase 6: SLA Escalation & Cadence Scheduler — rawQuery Destructure Bugs

8. **2nd-tier SLA escalation rawQuery destructure** — Line 818: `recentEscResult?.[0]` treated rawQuery result as `[rows]` instead of `rows`.
- [x] Fixed: Changed to direct `rawQuery()` result.

9. **Cadence Work Scheduler rawQuery destructure** — Line 899: `const [dueSchedules] = await rawQuery(...)` double-destructured.
- [x] Fixed: Changed to `const dueSchedules = await rawQuery(...)`.

## Phase 7: Service Requests, ReviewWorkflow — To review next
