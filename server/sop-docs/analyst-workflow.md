# TriveraCore Analyst Workflow SOP

**Version:** 1.0  
**Owner:** Intelligence Operations  
**Applies to:** All TriveraCore Analysts  
**Last Updated:** April 2026

---

## 1. Purpose

This SOP defines the end-to-end workflow for TriveraCore analysts — from receiving a new service request through to delivering a completed output to the requester. It covers all service types: ORP, IR, DDRS, FinCrime, Crypto, Risk Assessment, Subject Monitoring, Location Monitor, GDPR DSAR, and Ad-Hoc.

---

## 2. Scope

This SOP applies to all analysts with access to the TriveraCore Analyst portal. Managers and SOMs follow the separate Manager Approval Process SOP for approval and oversight actions.

---

## 3. Workflow Overview

```
Requester submits → Manager approves → Analyst assigned → Case created → Research → QC → Delivered
```

Each step is tracked in the **Case Stream** (Kanban view) and the **Case Management** dashboard.

---

## 4. Step-by-Step Analyst Process

### Step 1 — Receive Assignment Notification

When a service request is approved by a manager, TriveraCore automatically:
- Creates a case in **Case Management** linked to the service request
- Sends a workspace notification (Slack/Teams/Google Chat) to the assigned analyst
- Sets the initial workflow stage based on service type (e.g. ORP → "Assigned")

**Analyst action:** Log into TriveraCore → navigate to **Case Management** → locate the new case (status: New, assigned to you).

---

### Step 2 — Review the Service Request

Before starting work, review the full service request:
1. Go to **Service Requests** → find the approved request linked to your case
2. Confirm: subject name, service type, requester team, GDPR lawful basis (if applicable), any special instructions in the request notes
3. If anything is unclear, add a comment on the service request to ask the requester or manager

---

### Step 3 — GDPR Confirmation (where applicable)

For ORP, IR, Due Diligence, and Subject Monitoring requests involving named individuals:
1. Confirm the GDPR lawful basis is documented on the service request (completed by manager at approval)
2. If the subject is in the EU/EEA, ensure the purpose, retention period, and data minimisation principle are noted
3. Do **not** begin research on a named individual until GDPR confirmation is complete
4. Advance the workflow stage to **"GDPR Confirmed"** in Case Stream or Case Management

---

### Step 4 — Set Up Your Case

In **Case Management**:
1. Open the case → expand the detail view
2. Set the **Service Type** field to match the request type (ORP, IR, Due Diligence, etc.)
3. Set the initial **Workflow Stage** (the progress bar will appear)
4. Log your estimated hours in the **PHC** (Projected Hours to Complete) field
5. Add a note confirming you have reviewed the request and are commencing work

---

### Step 5 — Conduct Research

Follow the service-type-specific research protocol:

| Service Type | Key Research Steps |
|---|---|
| **ORP** | Open source search (name, aliases, social media, news, corporate records, court records) |
| **IR** | Scoping → evidence gathering → timeline construction → entity mapping |
| **DDRS** | Corporate records → sanctions screening → adverse media → PEP check → UBO mapping |
| **FinCrime** | Transaction pattern analysis → entity mapping → sanctions check → typology identification |
| **Crypto** | Wallet tracing → exchange identification → risk scoring → on-chain flow analysis |
| **RA** | Threat landscape → vulnerability review → risk matrix → mitigation recommendations |
| **Monitoring** | Configure monitoring searches → set alert thresholds → begin live monitoring |
| **LocationMonitor** | Configure monitored locations → set proximity radius → activate live alerts |
| **GDPR DSAR** | Data search across all systems → review → redact → prepare response package |

Use the **SOP Bot** to retrieve tool-specific SOPs (e.g. RAZOR, Monitoring Searches, DDRS research protocol).

---

### Step 6 — Update Workflow Stage

As you progress through research, update the workflow stage in **Case Stream** or **Case Management**:
- Click the case in Case Stream → use the **Advance** button or the stage selector (···)
- Or open the case in Case Management → the workflow progress bar shows the current stage; click a stage to jump to it

Keep the stage current — managers use this to monitor progress and identify blockers.

---

### Step 7 — Log Hours

At the end of each work session:
1. Go to **Hours Capacity** → **Log Hours** tab
2. Select the case and log actual hours worked (AHC — Actual Hours to Complete)
3. This feeds into the weekly capacity view and scorecard metrics

---

### Step 8 — Draft the Output

When research is complete:
1. Use the appropriate report tool (ORP Builder, IR Builder, DDRS Builder, etc.) accessible from the **Hub** or the relevant tool page
2. Draft the report following the standard template for the service type
3. Use the **AI Assist** panel in Case Management to generate a draft summary, recommended next actions, or draft communications
4. Save the draft and advance the workflow stage to **"Drafting"**

---

### Step 9 — QC Review

Before delivering:
1. Advance the workflow stage to **"QC Review"**
2. Assign the **Reviewer** field in the case to the reviewing analyst or manager
3. The reviewer checks: accuracy, completeness, GDPR compliance, formatting, and source quality
4. If changes are required, the reviewer adds a note and the analyst revises
5. Once QC is passed, the reviewer adds a note confirming sign-off

---

### Step 10 — Deliver the Output

1. Finalise the report and export (PDF, Google Docs, or DOCX as required)
2. Upload the completed report to the case as a note or link
3. Advance the workflow stage to **"Delivered"**
4. Update the case status to **"Completed"** in Case Management
5. Log final AHC hours
6. TriveraCore will automatically notify the requester via workspace notification

---

### Step 11 — Archive the Case

Once delivery is confirmed:
1. In Case Management, click **Archive** on the completed case
2. The case moves to the archive with a timestamp and week key for reporting
3. The case data feeds into the weekly Scorecard and Report Builder

---

## 5. Escalation Protocol

Escalate to your manager or SOM if:
- The subject cannot be identified with confidence
- Research reveals information that may require legal review (e.g. potential criminal activity, data breach)
- The requester is asking for research outside the agreed scope
- You are approaching the SLA deadline and cannot complete on time
- A proximity alert or RAZOR critical alert is triggered during monitoring

To escalate from Case Management: click **Escalate to RAZOR** on the case, or add an escalation note and notify your manager via workspace message.

---

## 6. SLA Reference

| Service Type | Standard SLA | High Priority SLA |
|---|---|---|
| ORP | 5 business days | 48 hours |
| IR | 10 business days | 72 hours |
| Due Diligence | 5 business days | 48 hours |
| FinCrime | 7 business days | 72 hours |
| Crypto | 5 business days | 48 hours |
| RA | 7 business days | 72 hours |
| GDPR DSAR | 30 calendar days (statutory) | 30 calendar days |
| Ad-Hoc | As agreed | As agreed |

---

## 7. Quality Standards

- All research must be sourced and referenced
- No fabricated or unverified information in reports
- GDPR lawful basis must be documented before research on named individuals
- All cases must have at least one note before closing
- AHC hours must be logged within 24 hours of completing work

---

## 8. Related SOPs

- Manager Approval Process SOP
- GDPR Compliance Gate SOP
- RAZOR Intelligence SOP
- Case Management SOP
- Hours Capacity SOP
- TriveraCore Platform User Guide
