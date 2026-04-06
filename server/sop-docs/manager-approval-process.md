# TriveraCore Manager Approval Process SOP

**Version:** 1.0  
**Owner:** Intelligence Operations  
**Applies to:** Managers, SOMs, and Admins with approval authority  
**Last Updated:** April 2026

---

## 1. Purpose

This SOP defines the approval workflow for service requests submitted through the TriveraCore Request portal. It covers GDPR compliance gating, analyst assignment, approval/rejection decisions, and oversight of active cases.

---

## 2. Scope

This SOP applies to all managers, SOMs, and admins with access to the TriveraCore Command portal. Analysts follow the separate Analyst Workflow SOP for case execution.

---

## 3. Approval Workflow Overview

```
Requester submits → GDPR gate (auto) → Pending approval → Manager reviews → Approve/Reject → Case created (if approved)
```

All pending requests appear in the **Service Requests** approval queue.

---

## 4. Step-by-Step Manager Process

### Step 1 — Receive Notification

When a new service request is submitted:
- TriveraCore sends a workspace notification (Slack/Teams/Google Chat) to the manager channel
- The request appears in **Service Requests** → **Pending Approval** tab
- If the request involves a named individual, the GDPR gate is automatically applied (requester must confirm lawful basis, purpose, retention period)

**Manager action:** Log into TriveraCore Command → navigate to **Service Requests** → review pending requests.

---

### Step 2 — Review the Service Request

For each pending request, review:
1. **Service type** — ORP, IR, Due Diligence, FinCrime, Crypto, RA, Monitoring, Location Monitor, GDPR DSAR, Ad-Hoc
2. **Subject details** — name, type (individual/entity), nationality, region
3. **Requester details** — name, email, team
4. **Request specifics** — scope, urgency, any special instructions
5. **GDPR compliance status** — if the request involves a named individual, confirm the GDPR lawful basis, purpose, and retention period are documented

---

### Step 3 — GDPR Compliance Check

For ORP, IR, DDRS, and Subject Monitoring requests involving named individuals:
1. Confirm the requester has completed the GDPR gate (lawful basis, purpose, retention period)
2. If the subject is in the EU/EEA, verify the lawful basis is one of: Consent, Contract, Legal Obligation, Vital Interests, Public Task, Legitimate Interests
3. If the GDPR gate is incomplete or the lawful basis is unclear, **reject** the request with a note explaining the gap
4. Do **not** approve research on a named individual without a documented GDPR lawful basis

---

### Step 4 — Analyst Assignment

TriveraCore provides an **auto-assign suggestion** based on:
- Current analyst capacity (weekly hours available vs. used)
- Analyst schedule (on-shift vs. off-shift)
- Regional alignment (EMEA, APAC, AMER)
- Workload distribution (lowest utilisation % ranked first)

**Manager action:**
1. Click **View Auto-Assign Suggestion** on the request detail
2. Review the suggested analyst and the reason (e.g. "Lowest utilisation: 45% capacity used, on-shift EMEA")
3. Accept the suggestion, or override by selecting a different analyst from the dropdown
4. If overriding, add a note explaining the reason (e.g. "Subject matter expert for crypto investigations")

---

### Step 5 — Approve or Reject

#### To Approve:
1. Click **Approve** on the request detail
2. Add optional manager notes (e.g. "Urgent — prioritise over other cases")
3. TriveraCore will:
   - Create a case in **Case Management** linked to the service request
   - Assign the case to the selected analyst
   - Send a workspace notification to the analyst
   - Set the initial workflow stage based on service type
   - Notify the requester via email (if configured)

#### To Reject:
1. Click **Reject** on the request detail
2. **Mandatory:** Add rejection notes explaining why (e.g. "Insufficient lawful basis for GDPR", "Out of scope for intelligence team", "Duplicate request")
3. TriveraCore will:
   - Mark the request as **Rejected**
   - Send a workspace notification to the requester
   - Log the rejection in the audit trail

---

### Step 6 — Monitor Active Cases

Once approved, the case moves to **Active** status in Service Requests and appears in **Case Management**.

**Manager oversight:**
1. Use **Case Stream** (Kanban view) to see all cases by workflow stage
2. Identify blockers — cases stuck in one stage for >3 days
3. Review the **Scorecard Dashboard** weekly to track:
   - Completion rate by analyst
   - Average time per stage
   - Overdue cases
   - QC pass/fail rate
4. Use **Hours Capacity** to monitor analyst workload and prevent overallocation

---

### Step 7 — Override Analyst Assignment (if needed)

If an analyst is overloaded or unavailable:
1. Go to **Case Management** → open the case
2. Click **Edit** → change the **Analyst** field
3. Add a note explaining the reassignment
4. TriveraCore will notify the new analyst via workspace message

---

### Step 8 — Escalation Handling

If an analyst escalates a case:
1. The case will have an **Escalation** note in the activity log
2. Review the escalation reason (e.g. "Subject cannot be identified", "Potential legal issue", "SLA breach imminent")
3. Take action:
   - Reassign to a senior analyst or SME
   - Extend the SLA deadline
   - Escalate to RAZOR for intelligence-led monitoring
   - Refer to legal/compliance if required
4. Add a manager note confirming the action taken

---

### Step 9 — QC Review (optional)

For high-priority or sensitive cases:
1. Assign yourself or a senior analyst as the **Reviewer** in the case
2. When the analyst advances the workflow stage to **"QC Review"**, review the draft output
3. Check: accuracy, completeness, GDPR compliance, formatting, source quality
4. Add a note with QC feedback or sign-off
5. If changes are required, the analyst revises and resubmits for QC

---

### Step 10 — Delivery Confirmation

When the analyst marks the case as **"Delivered"**:
1. Confirm the requester has received the output
2. If the requester has questions or requests revisions, add a note and reassign the case to the analyst
3. Once confirmed, archive the case in **Case Management**

---

## 5. Approval SLA

| Request Type | Approval SLA |
|---|---|
| Standard | 24 hours |
| High Priority | 4 hours |
| GDPR DSAR | 48 hours (statutory clock starts on approval) |

---

## 6. Rejection Reasons (Reference)

Common rejection reasons:
- **GDPR non-compliance** — lawful basis missing or insufficient
- **Out of scope** — request does not align with intelligence team remit
- **Duplicate request** — same subject/scope already in progress
- **Insufficient detail** — requester has not provided enough information to scope the work
- **Resource constraints** — team at capacity, requester advised to resubmit in [timeframe]

---

## 7. Quality Standards

- All approvals must have a documented analyst assignment
- All rejections must have a mandatory rejection note
- GDPR lawful basis must be confirmed before approving research on named individuals
- Approval SLA must be met (24h standard, 4h high priority)
- Managers must review the Scorecard Dashboard weekly

---

## 8. Related SOPs

- Analyst Workflow SOP
- GDPR Compliance Gate SOP
- Service Request Submission SOP (for requesters)
- Hours Capacity SOP
- Case Management SOP
- TriveraCore Platform User Guide
