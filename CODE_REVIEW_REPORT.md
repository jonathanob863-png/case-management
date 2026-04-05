# Code Review & Breaking Points Report

**Date:** 5 April 2026  
**Scope:** Full platform audit — 78 server routers, 68k lines of frontend, 84 DB tables, 234 tests

---

## Executive Summary

The platform is functionally comprehensive with 234 passing tests and zero TypeScript compilation errors. Three critical SQL injection vulnerabilities and one event-loop blocking issue were **fixed** during this review. The remaining findings are categorised below by severity.

---

## FIXED During This Review

| Issue | File(s) | Fix Applied |
|-------|---------|-------------|
| **SQL Injection** — `reportType` interpolated directly into WHERE clause | `automatedReports.ts:20` | Converted to parameterised query with `?` placeholder |
| **SQL Injection** — `input.limit` interpolated into LIMIT clause | `financialInvestigations.ts:1052` | Converted to parameterised query, added limit to params array |
| **SQL Injection** — `input.limit` interpolated into LIMIT clause | `jml.ts:82` | Converted to parameterised query |
| **Event-loop blocking** — `execSync` blocks Node.js during Google Slides export | `razor.ts:510-596` | Converted to `promisify(exec)` for async execution |

---

## CRITICAL — Must Fix Before Production

### 1. No Database Indexes (84 tables, 0 indexes)

**Impact:** Query performance degrades exponentially as data grows. Tables like `cases`, `osint_entries`, `gdpr_breach_register`, and `screening_results` will become slow past ~10k rows.

**Recommendation:** Add indexes on:
- `cases`: `(status)`, `(analyst)`, `(region)`, `(createdAt)`, `(caseRef)`
- `osint_entries`: `(severity)`, `(created_at)`, `(category)`, `(region)`
- `service_requests`: `(status)`, `(created_at)`
- All tables with `tenantId`: `(tenantId)` as first column in composite indexes
- All tables with `createdAt` or `created_at`: index for date-range queries

### 2. No Database Transactions

**Impact:** Multi-step mutations (e.g., case creation + auto-sanctions + auto-corporate lookup + activity log) can partially fail, leaving data in an inconsistent state.

**Files affected:** `cms.ts` (case creation with 3 side-effects), `caseWorkflow.ts` (report creation + section population), `entityGraph.ts` (node + edge creation), `financialInvestigations.ts` (report + screening results)

**Recommendation:** Wrap multi-step mutations in `START TRANSACTION` / `COMMIT` / `ROLLBACK` blocks using `getRawConn()`.

### 3. Tenant Isolation Gaps

**Impact:** 64 of 78 routers do not filter by `tenantId`. In a multi-tenant deployment, users could see data from other organisations.

**Current state:** Only 14 routers use `tenantId` filtering (mainly RAZOR, CMS, and a few others). The remaining 64 routers query without tenant scoping.

**Recommendation:** Add `tenantId` filtering to all data queries. Use a middleware or base procedure that automatically injects `ctx.user.tenantId` into all queries.

---

## HIGH — Should Fix Soon

### 4. Unbounded SELECT * Queries (20+ instances)

**Impact:** Queries without LIMIT can return entire tables, causing memory spikes and slow responses as data grows.

**Files affected:** `aiGovernance.ts`, `attestation.ts`, `backgroundInvestigations.ts`, `complianceVault.ts`, `complianceWorkspace.ts`, `gdprBreach.ts`, `gdprCompliance.ts`, `hrInvestigations.ts`

**Recommendation:** Add `LIMIT 500` (or paginated queries) to all list endpoints. Implement cursor-based pagination for large datasets.

### 5. Silent Error Swallowing (11 instances)

**Impact:** `catch {}` blocks hide failures, making debugging difficult. Failed database updates, JSON parsing errors, and network failures are silently ignored.

**Files affected:** `aiAnalysts.ts:218,221`, `cms.ts:42,145`, `financialInvestigations.ts:1146`, `gdprBreach.ts:32`, `ragRecommender.ts:69,221,281`, `subjectMonitoring.ts:69,117`

**Recommendation:** Replace `catch {}` with `catch (e) { console.error("context:", e); }` at minimum. For critical operations, re-throw or return error state.

### 6. Missing Loading States (4 pages)

**Impact:** Pages with data queries but no loading indicators show blank/broken UI while data loads.

**Pages affected:** `BackgroundInvestigations.tsx`, `FinancialIntelligence.tsx`, `PlatformDocs.tsx`, `SubjectMonitoring.tsx`

**Recommendation:** Add `isLoading` destructuring from `useQuery` and render skeleton/spinner components.

### 7. XSS Risk via dangerouslySetInnerHTML (3 instances)

**Impact:** User-generated content rendered as raw HTML could execute malicious scripts.

**Files affected:** `HelpCentre.tsx:278,342` (renders markdown as HTML), `TrainingCentre.tsx:280` (renders certificate HTML)

**Recommendation:** Use a sanitisation library (DOMPurify) before rendering, or switch to a React markdown renderer like `react-markdown`.

---

## MEDIUM — Improve When Possible

### 8. N+1 Query Patterns in Seed/Bulk Operations

**Impact:** Loops with individual INSERT statements inside (e.g., seeding country risk data, detection engine rules, entity graph nodes) are slow for large batches.

**Files affected:** `aiGovernance.ts`, `attestation.ts`, `caseWorkflow.ts`, `complianceWorkspace.ts`, `countryRisk.ts`, `customDashboard.ts`, `detectionEngine.ts`, `entityGraph.ts`, `execIntel.ts`, `financialInvestigations.ts`

**Recommendation:** Use batch INSERT (`INSERT INTO ... VALUES (...), (...), (...)`) for seed operations. For read operations, use JOINs instead of sequential queries.

### 9. Large Frontend Files

**Impact:** Files over 1000 lines are harder to maintain, slower to parse, and increase bundle size.

| File | Lines |
|------|-------|
| `Razor.tsx` | 2,088 |
| `FinancialInvestigations.tsx` | 1,551 |
| `CmsDashboard.tsx` | 1,525 |
| `MonitoringSearches.tsx` | 1,505 |
| `IsoAuditTracker.tsx` | 1,491 |
| `IntelHub.tsx` | 1,476 |
| `AdminConsole.tsx` | 1,406 |
| `TrainingPortal.tsx` | 1,344 |

**Recommendation:** Extract sub-components into separate files (e.g., `Razor/CentralCommand.tsx`, `Razor/GeoMapView.tsx`, `Razor/ShiftBrief.tsx`).

### 10. Public Procedures Without Rate Limiting

**Impact:** 7 routers expose `publicProcedure` endpoints (no auth required). Without rate limiting, these are vulnerable to abuse.

**Routers affected:** `stakeholderPortal.ts`, `serviceRequests.ts`, `saas.ts`, `regions.ts`, `inquiries.ts`, `icp.ts`, `helpCentre.ts`

**Recommendation:** Add rate limiting middleware (e.g., `express-rate-limit`) on the `/api/trpc` route, or implement per-procedure rate limiting.

---

## LOW — Nice to Have

### 11. Missing Foreign Key Constraints

The schema uses no `references()` constraints. All relationships are maintained by application logic only. If a case is deleted, its notes, reports, and activity logs become orphaned.

### 12. No Soft Delete Consistency

Some tables use `deletedAt` for soft deletes (`background_investigations`, `compliance_documents`, `hr_investigations`) while others use hard deletes. This inconsistency can lead to data loss.

### 13. setTimeout Without Cleanup

Several frontend pages use `setTimeout` without storing refs for cleanup in `useEffect` return functions. This can cause state updates on unmounted components.

---

## Test Coverage Summary

| Area | Status |
|------|--------|
| **Test files** | 18 files, 234 tests, all passing |
| **Router registration** | All 78 routers verified registered |
| **Auth flow** | Login, logout, registration, password reset covered |
| **Data integrity** | Hub live metrics, case-to-report pipeline tested |
| **Coverage gaps** | Individual CRUD operations on most routers not unit-tested (integration-level only) |

---

## Recommendations Priority Matrix

| Priority | Action | Effort | Impact |
|----------|--------|--------|--------|
| **P0** | Add database indexes | 2h | Prevents performance cliff |
| **P0** | Add transactions to multi-step mutations | 4h | Prevents data corruption |
| **P1** | Add tenantId filtering to all routers | 8h | Required for multi-tenant |
| **P1** | Add LIMIT to unbounded queries | 2h | Prevents OOM crashes |
| **P1** | Replace silent catch blocks | 1h | Enables debugging |
| **P2** | Add loading states to 4 pages | 1h | Better UX |
| **P2** | Sanitise dangerouslySetInnerHTML | 1h | Prevents XSS |
| **P2** | Add rate limiting to public endpoints | 2h | Prevents abuse |
| **P3** | Split large frontend files | 4h | Maintainability |
| **P3** | Batch INSERT for seed operations | 3h | Faster seeding |
