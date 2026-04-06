# Workflow Stages — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts and managers working with case workflows
**Tool Key:** workflow_stages
**SOP Type:** sop
**Estimated Minutes:** 45
---
## 1. Purpose
TriveraCore uses service-type-specific workflow stages to track case progress through defined phases. This SOP documents each workflow, the auto-advance triggers, and how to use the Kanban stream view.
---
## 2. Scope
Applies to all cases with an assigned service type. Each service type has its own workflow pipeline.
---
## 3. Workflow Configurations
### 3.1 ORP (Online Risk Profile)
| Stage | Description |
|-------|-------------|
| requested | Service request received |
| gdpr_confirmed | GDPR compliance gate completed |
| assigned | Analyst assigned to the case |
| research | Open-source research in progress |
| drafting | Report being written |
| qc | Quality control review |
| delivered | Report delivered to requester |

### 3.2 IR (Intelligence Report)
| Stage | Description |
|-------|-------------|
| requested | Service request received |
| gdpr_confirmed | GDPR compliance gate completed |
| assigned | Analyst assigned |
| scoping | Defining research scope and parameters |
| research | Active intelligence gathering |
| analysis | Analysing findings and drawing conclusions |
| drafting | Writing the report |
| qc | Quality control review |
| delivered | Report delivered |

### 3.3 DDRS (Due Diligence Research Service)
| Stage | Description |
|-------|-------------|
| requested | Service request received |
| gdpr_confirmed | GDPR compliance gate completed |
| assigned | Analyst assigned |
| research | Background research |
| sanctions_check | Sanctions and PEP screening |
| adverse_media | Adverse media review |
| drafting | Report drafting |
| qc | Quality control |
| delivered | Report delivered |

### 3.4 FinCrime (Financial Crime)
requested → assigned → transaction_analysis → entity_mapping → sanctions_check → drafting → qc → delivered

### 3.5 Crypto
requested → assigned → wallet_tracing → exchange_analysis → risk_scoring → drafting → qc → delivered

### 3.6 RA (Risk Assessment)
requested → assigned → threat_assessment → vulnerability_review → risk_matrix → recommendations → qc → delivered

### 3.7 Monitoring
requested → gdpr_confirmed → assigned → search_setup → active_monitoring → alert_review → escalation → closed

### 3.8 GDPR (Data Subject Requests)
received → identity_verified → assigned → data_search → review → response_drafted → delivered

### 3.9 AdHoc
requested → assigned → in_progress → review → delivered
---
## 4. Auto-Advance Triggers
The system automatically advances the workflow stage when certain actions occur:

| Trigger | Stage Transition |
|---------|-----------------|
| Analyst assigned to case | → `assigned` |
| Report launched (template created) | → next stage after `assigned` |
| Case status set to `in_progress` | → next stage after `assigned` |
| Report submitted for QC review | → `qc` |
| Case status set to `completed` | → `delivered` or `closed` |

Auto-advance only moves forward — it never moves a case backward in the workflow.
---
## 5. Manual Stage Advancement
1. Open the case detail page.
2. The current workflow stage is shown in the stage progress bar.
3. Click on a future stage to manually advance.
4. Confirm the stage change in the dialog.
---
## 6. Stream View (Kanban)
The Stream View provides a Kanban-style board showing cases by workflow stage:
1. Navigate to **Cases → Stream View**.
2. Select the service type to view.
3. Cases appear as cards in their current stage column.
4. Drag and drop cards between columns to change stages.
5. Filter by analyst, region, or priority using the toolbar.
---
## 7. Related SOPs
- Case Management SOP
- Case Workflow SOP
- Stream View SOP
