# Service Request Portal — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — All Staff

---

## 1. Purpose

The Service Request Portal is the single intake point for all intelligence and investigation requests submitted by external teams or supported business units. It ensures every request is properly documented, GDPR-compliant, assigned to the right analyst, and approved by a manager or SOM before work begins.

---

## 2. Scope

Applicable to:
- **Requesters** — external teams or supported business units submitting requests
- **Analysts** — intelligence team members who receive and action approved requests
- **Managers / SOMs** — approvers who review, assign, and authorise requests

---

## 3. Service Types Available

| Service Type | Category | Subject Required | Creates Case |
|---|---|---|---|
| Subject Monitoring — Individual | Monitoring | Yes | Yes |
| Incident Monitoring | Monitoring | No | Yes |
| Online Risk Profile (ORP) | Reports | Yes | Yes |
| Investigation Report (IR) | Reports | Yes | Yes |
| Due Diligence Research Summary (DDRS) | Reports | Yes | Yes |
| Risk Assessment (ERA/TRA) | Reports | No | Yes |
| Financial Crime Investigation | Reports | Yes | Yes |
| Crypto Investigation | Reports | Yes | Yes |
| Location / Personnel Monitoring | Monitoring | No | No |
| GDPR Data Subject Access Request | Compliance | Yes | No |
| GDPR Right to Erasure | Compliance | Yes | No |
| Other / Ad-hoc Request | Other | No | Yes |

---

## 4. Request Workflow

```
Requester submits → GDPR Gate (if subject involved) → Pending Approval → Manager Review → Approved / Rejected → Case Created (if applicable) → Analyst Actioned → Completed
```

### 4.1 Submission (Requester)

1. Navigate to **TriveraCore Request** portal or click **New Request** from the Hub
2. **Step 1 — Service Type**: Select the appropriate service type from the catalogue
3. **Step 2 — Subject Details**: Enter subject name, type, nationality, and region. If the service type involves a named individual, the GDPR gate activates automatically
4. **Step 3 — GDPR Compliance Gate** (if applicable):
   - Select the **Lawful Basis** for processing (Legitimate Interest, Legal Obligation, etc.)
   - State the **Purpose** of the research clearly and specifically
   - Confirm the **Retention Period** (defaults by region; EU/EEA = 90 days)
   - Check the mandatory confirmation checkbox
5. **Step 4 — Request Details**: Provide all relevant context, urgency, and any specific requirements
6. **Step 5 — Auto-Assign Preview**: Review the suggested analyst (based on capacity and schedule). You may accept or note a preference
7. Click **Submit Request** — you will receive a confirmation with a reference number

### 4.2 Manager / SOM Approval

1. Navigate to **Service Requests** in the sidebar
2. Review requests in the **Pending Approval** tab
3. Click a request to expand the full detail view including GDPR confirmation, subject details, and auto-assign suggestion
4. Options:
   - **Approve** — optionally override the analyst assignment and add notes, then click Approve. A case is automatically created in Case Management if applicable
   - **Reject** — provide a mandatory reason. The requester is notified via workspace integration
5. Approved requests move to **Active** status; the assigned analyst is notified

### 4.3 Analyst Actioning

1. Check the **Active** tab in Service Requests for newly assigned work
2. The linked case (if created) appears in Case Management with the request reference in the description
3. Update the case status as work progresses
4. When complete, mark the case as Completed — the service request status updates to Completed automatically

---

## 5. GDPR Compliance Requirements

All requests involving a named individual **must** complete the GDPR gate before proceeding to approval. The following fields are mandatory:

- **Lawful Basis** — the legal ground for processing personal data
- **Purpose** — specific, documented reason for the research (not generic)
- **Retention Period** — how long the data will be held (regional defaults apply)
- **Confirmation** — the requester must explicitly confirm they have read and accept the GDPR obligations

Requests that bypass or falsify GDPR confirmation are a disciplinary matter and must be escalated to the DPO.

---

## 6. Auto-Assignment Logic

The system suggests the analyst with the **lowest utilisation** for the current week who is:
1. On shift (per the Schedule)
2. Assigned to the relevant region (or Global)

Managers may override this suggestion at approval. The reason for any override should be documented in the manager notes.

---

## 7. Escalation

If a request requires urgent action before the standard approval cycle:
1. Contact the on-duty SOM directly
2. The SOM can approve via the portal on mobile or desktop
3. For P1 incidents, the SOM may verbally authorise and document retrospectively within 2 hours

---

## 8. Notifications

The following workspace notifications are sent automatically:
- **New request submitted** → Manager/SOM channel
- **Request approved** → Analyst + requester channel
- **Request rejected** → Requester channel (with reason)

---

## 9. Audit Trail

Every request is permanently logged with:
- Submission timestamp and requester identity
- GDPR confirmation details (lawful basis, purpose, retention)
- Approval/rejection timestamp and approving manager
- Linked case ID (if applicable)
- All comments and status changes

This log is available for DPO review and regulatory audit.
