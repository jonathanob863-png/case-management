# Security Architecture Review — Team Operations Portal

**Review Date:** 4 April 2026  
**Reviewer:** Platform Security Audit  
**Classification:** INTERNAL — CONFIDENTIAL

---

## 1. Executive Summary

This document provides a comprehensive security architecture review of the Team Operations Portal. The platform handles sensitive intelligence data including executive PII, financial investigations, compliance records, and GDPR-regulated information. The review covers authentication, authorisation, data protection, input validation, dependency management, and infrastructure hardening.

**Overall Assessment:** The platform has a solid security foundation with Helmet.js, rate limiting, parameterised queries, and JWT-based authentication. Several areas require attention for production deployment, particularly around dynamic SQL construction, dependency vulnerabilities, and enhanced access controls for the Executive Intelligence module.

---

## 2. Authentication & Session Management

| Control | Status | Details |
|---------|--------|---------|
| OAuth 2.0 (Manus) | Implemented | Primary auth via `/api/oauth/callback` |
| Local Auth (Email/Password) | Implemented | Optional, gated by `LOCAL_AUTH_ENABLED` |
| JWT Session Cookies | Implemented | Signed with `JWT_SECRET` env var |
| Cookie Security | Implemented | `httpOnly: true`, `sameSite: none`, `secure` based on request |
| Session Expiry | Implemented | Configurable via JWT expiry |
| Password Reset Flow | Implemented | Token-based forgot/reset password |
| API Key Auth | Implemented | Bearer token middleware for programmatic access |
| Rate Limiting (Auth) | Implemented | 20 requests / 15 minutes per IP |

### Recommendations
- **R-AUTH-01:** Enforce `sameSite: strict` in production to prevent CSRF attacks. Current `none` setting is required for cross-origin OAuth but should be tightened post-deployment.
- **R-AUTH-02:** Implement session revocation on password change — currently sessions persist after password reset.
- **R-AUTH-03:** Add MFA/2FA support for admin accounts accessing Executive Intelligence and compliance modules.
- **R-AUTH-04:** Implement account lockout after 5 failed login attempts (currently only rate-limited).

---

## 3. Authorisation & Access Control

| Control | Status | Details |
|---------|--------|---------|
| Role-Based Access (RBAC) | Implemented | `admin` / `user` roles in user table |
| Protected Procedures | Implemented | 853 protected procedures vs 12 public |
| Admin-Only Procedures | Implemented | `adminProcedure` middleware |
| Manager-Level Checks | Implemented | Role checks in analyst scheduling, GDPR gating |
| API Key Scopes | Implemented | Granular scope-based API key permissions |

### Recommendations
- **R-AUTHZ-01:** Implement row-level security for Executive Intelligence data — currently any authenticated user can access all executive profiles. Add company-level access controls.
- **R-AUTHZ-02:** Add audit logging for all admin actions (user role changes, data exports, approval decisions).
- **R-AUTHZ-03:** Implement data classification labels (PUBLIC, INTERNAL, CONFIDENTIAL, RESTRICTED) and enforce access based on user clearance level.
- **R-AUTHZ-04:** Add IP allowlisting for admin endpoints in production.

---

## 4. Input Validation & SQL Injection Prevention

| Control | Status | Details |
|---------|--------|---------|
| Zod Schema Validation | Implemented | 2,169 validation rules across all routers |
| Parameterised Queries | Mostly Implemented | All user inputs passed via `?` placeholders |
| Dynamic SQL Construction | Risk Area | 10+ routers use dynamic `SET` clause construction |

### Dynamic SQL Risk Analysis

The following pattern is used across multiple routers for UPDATE operations:

```typescript
// Pattern found in execIntel.ts, entityRegister.ts, customDashboard.ts, etc.
const sets: string[] = [];
const vals: any[] = [];
if (input.name) { sets.push("name = ?"); vals.push(input.name); }
// ...
await conn.execute(`UPDATE table SET ${sets.join(", ")} WHERE id = ?`, vals);
```

**Assessment:** This pattern is **safe** because column names are hardcoded strings, not user input. The `sets` array only contains pre-defined column references, and all values are parameterised. However, it should be refactored for clarity and maintainability.

### Recommendations
- **R-SQL-01:** Create a shared `buildUpdateQuery()` utility that validates column names against an allowlist to prevent future developers from accidentally introducing injection vectors.
- **R-SQL-02:** Migrate to Drizzle ORM for all database operations to eliminate raw SQL entirely.
- **R-SQL-03:** Add SQL query logging in development mode for audit trail.

---

## 5. Cross-Site Scripting (XSS) Prevention

| Control | Status | Details |
|---------|--------|---------|
| React Auto-Escaping | Implemented | JSX auto-escapes all rendered content |
| Content Security Policy | Implemented | Helmet CSP in production mode |
| `dangerouslySetInnerHTML` | Not Used | No instances found |
| Markdown Rendering | Risk Area | `Streamdown` component renders markdown — ensure sanitisation |

### Recommendations
- **R-XSS-01:** Audit all `Streamdown` usage to ensure markdown rendering sanitises HTML tags.
- **R-XSS-02:** Enable CSP in development mode with report-only to catch violations early.
- **R-XSS-03:** Add `X-Content-Type-Options: nosniff` header (already handled by Helmet default).

---

## 6. Cross-Site Request Forgery (CSRF)

| Control | Status | Details |
|---------|--------|---------|
| SameSite Cookie | Partial | Set to `none` (required for OAuth) |
| CSRF Token | Not Implemented | tRPC uses POST for mutations, reducing risk |
| Origin Validation | Not Implemented | Should validate `Origin` header |

### Recommendations
- **R-CSRF-01:** Add `Origin` header validation middleware for all mutation endpoints.
- **R-CSRF-02:** Implement CSRF token for non-tRPC endpoints (file uploads, OAuth callbacks).
- **R-CSRF-03:** Switch to `sameSite: lax` in production after OAuth flow is confirmed working.

---

## 7. Data Protection & Encryption

| Control | Status | Details |
|---------|--------|---------|
| HTTPS/TLS | Enforced | Via Manus platform reverse proxy |
| Database Encryption at Rest | Platform-Managed | TiDB Cloud encryption |
| PII Data Handling | Implemented | GDPR gating, PII gap analysis tracking |
| Data Retention Policies | Partial | GDPR retention configured per region |
| Backup & Recovery | Platform-Managed | TiDB Cloud automated backups |

### Recommendations
- **R-DATA-01:** Implement field-level encryption for highly sensitive PII (executive home addresses, phone numbers, financial records) using AES-256.
- **R-DATA-02:** Add data masking for non-admin users viewing executive PII (show last 4 chars only).
- **R-DATA-03:** Implement automated data purging based on retention policies — currently manual.
- **R-DATA-04:** Add data export controls — restrict bulk CSV/Excel exports of executive intelligence data to admin users only.

---

## 8. API Security

| Control | Status | Details |
|---------|--------|---------|
| Rate Limiting (API) | Implemented | 300 requests / minute per IP |
| Rate Limiting (Auth) | Implemented | 20 requests / 15 minutes per IP |
| Request Size Limits | Implemented | 50MB body limit |
| API Key Management | Implemented | Scoped API keys with CRUD |
| Error Handling | Implemented | Structured tRPC error responses |

### Recommendations
- **R-API-01:** Reduce body size limit from 50MB to 10MB for non-file-upload endpoints.
- **R-API-02:** Implement per-user rate limiting in addition to per-IP (prevents abuse from shared IPs).
- **R-API-03:** Add request logging with correlation IDs for incident investigation.
- **R-API-04:** Implement API versioning headers for backward compatibility.

---

## 9. Dependency Management

| Vulnerability | Severity | Package | Status |
|---------------|----------|---------|--------|
| Prototype Pollution | High | `xlsx` v0.18.5 | **Action Required** |
| ReDoS | High | `xlsx` v0.18.5 | **Action Required** |

### Recommendations
- **R-DEP-01:** Replace `xlsx` with `exceljs` or `sheetjs-ce` (community edition) which has active security patches.
- **R-DEP-02:** Set up automated dependency scanning (Dependabot/Snyk) in CI/CD pipeline.
- **R-DEP-03:** Pin all dependency versions and review updates monthly.
- **R-DEP-04:** Run `pnpm audit` as part of pre-deployment checks.

---

## 10. Infrastructure Security

| Control | Status | Details |
|---------|--------|---------|
| Helmet.js | Implemented | Security headers configured |
| Trust Proxy | Implemented | `trust proxy: 1` for reverse proxy |
| Environment Variables | Implemented | Secrets managed via platform |
| `.env` Files | Not Committed | `.gitignore` excludes `.env*` |
| Error Stack Traces | Risk Area | May leak in production |

### Recommendations
- **R-INFRA-01:** Ensure error stack traces are stripped in production responses.
- **R-INFRA-02:** Implement health check endpoint with authentication for monitoring.
- **R-INFRA-03:** Add request timeout middleware (30s default) to prevent slow-loris attacks.
- **R-INFRA-04:** Configure `Strict-Transport-Security` header with `max-age=31536000; includeSubDomains`.

---

## 11. Executive Intelligence Module — Special Considerations

The Executive Intelligence module handles the most sensitive data on the platform. Additional security controls are required:

| Concern | Recommendation | Priority |
|---------|---------------|----------|
| PII Storage | Encrypt executive PII at field level | Critical |
| Access Logging | Log all access to executive profiles | Critical |
| Data Export | Restrict exports to admin + approval workflow | High |
| Search Queries | Sanitise and log all automated search queries | High |
| Approval Workflow | Require dual approval for extended monitoring | High |
| Report Distribution | Encrypt reports in transit, add watermarks | Medium |
| Dark Web Monitoring | Isolate dark web data from main database | Medium |
| Retention | Auto-purge monitoring entries after retention period | Medium |

---

## 12. GDPR Compliance Security Controls

| Control | Status | Details |
|---------|--------|---------|
| GDPR Case Gating | Implemented | Tick-box restricts to approved analysts |
| Approved Analyst Registry | Implemented | Region-based analyst approval |
| Manager Approval Workflow | Implemented | Legal approval before GDPR case proceeds |
| Self-Reporting Tool | Implemented | Analysts can report GDPR incidents |
| Data Subject Rights | Partial | Need automated SAR (Subject Access Request) handling |
| Right to Erasure | Not Implemented | Manual process currently |

### Recommendations
- **R-GDPR-01:** Implement automated Subject Access Request (SAR) handling — generate data export for a specific individual across all tables.
- **R-GDPR-02:** Build right-to-erasure workflow — cascade delete across all tables for a given data subject.
- **R-GDPR-03:** Add consent management for executive monitoring — track explicit consent with timestamps.
- **R-GDPR-04:** Implement data processing agreements (DPA) tracking in the compliance module.

---

## 13. Security Hardening Checklist

### Immediate (Before Production)
- [ ] Replace `xlsx` package to resolve 2 high-severity vulnerabilities
- [ ] Enable CSP in production with strict directives
- [ ] Implement field-level encryption for executive PII
- [ ] Add access logging for Executive Intelligence module
- [ ] Strip error stack traces in production
- [ ] Reduce body size limit for non-upload endpoints

### Short-Term (Within 30 Days)
- [ ] Implement MFA for admin accounts
- [ ] Add CSRF token validation for non-tRPC endpoints
- [ ] Set up automated dependency scanning
- [ ] Implement per-user rate limiting
- [ ] Add request correlation IDs and structured logging
- [ ] Build automated SAR handling

### Medium-Term (Within 90 Days)
- [ ] Migrate all raw SQL to Drizzle ORM
- [ ] Implement row-level security for multi-tenant data
- [ ] Add IP allowlisting for admin endpoints
- [ ] Build data classification and clearance system
- [ ] Implement dual-approval for extended monitoring
- [ ] Add report watermarking and encryption

---

## 14. Compliance Framework Alignment

| Framework | Coverage | Notes |
|-----------|----------|-------|
| NIST CSF | Partial | Identify, Protect, Detect covered; Respond, Recover need work |
| ISO 27001 | Partial | Access control (A.9), cryptography (A.10) need enhancement |
| SOX | N/A | Not applicable unless financial reporting involved |
| GDPR | Partial | Data protection, breach notification, consent management needed |
| EU AI Act | Implemented | AI Governance Dashboard covers model registry, bias audits |

---

## 15. Conclusion

The Team Operations Portal has a strong security foundation with industry-standard controls (Helmet, rate limiting, JWT auth, parameterised queries, RBAC). The primary areas requiring immediate attention are:

1. **Dependency vulnerabilities** — the `xlsx` package has 2 high-severity issues
2. **Executive Intelligence PII protection** — field-level encryption needed for the most sensitive data
3. **Access logging** — comprehensive audit trail for compliance-sensitive operations
4. **CSRF protection** — Origin header validation for mutation endpoints

The platform is suitable for internal deployment with the immediate hardening items addressed. Production deployment to external clients requires completion of the short-term and medium-term items.

---

*This review follows OWASP Top 10 (2021), NIST Cybersecurity Framework, and ISO 27001 control mapping.*
