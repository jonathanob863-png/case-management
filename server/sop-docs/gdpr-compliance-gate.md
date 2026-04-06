# GDPR Compliance Gate — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts processing EU/UK personal data
**Tool Key:** gdpr_compliance_gate
**SOP Type:** sop
**Estimated Minutes:** 30
---
## 1. Purpose
The GDPR Compliance Gate ensures that all cases and service requests involving EU/UK personal data are assessed for data protection compliance before research begins. This SOP defines when the gate applies, how to complete the compliance check, and the data retention requirements that follow.
---
## 2. Scope
This SOP applies to all cases and service requests where the subject or data involves individuals or entities within the EU/UK, or where EU/UK personal data may be processed.
---
## 3. Roles and Responsibilities
| Role | Responsibility |
|------|---------------|
| Analyst | Complete the GDPR compliance gate before starting research. Document the legal basis for processing. |
| Senior Analyst / SME | Review GDPR gate decisions for complex cases. Approve processing where legitimate interest applies. |
| Manager / RTL | Oversee GDPR compliance across the team. Escalate data protection concerns to the DPO. |
| Data Protection Officer | Final authority on GDPR compliance decisions. Review escalated cases. |
---
## 4. When the GDPR Gate Applies
The GDPR gate is triggered automatically when:
- The case service type is ORP, IR, DDRS, or Monitoring
- The subject's jurisdiction is within the EU/EEA or UK
- The service request originates from an EU/UK client
- The case involves processing personal data of EU/UK residents

The system displays a **GDPR Compliance Required** banner on the case detail page until the gate is completed.
---
## 5. Completing the GDPR Gate
### 5.1 Accessing the Gate
1. Open the case from the **Cases** module.
2. The GDPR gate panel appears at the top of the case detail page.
3. Click **Begin GDPR Assessment** to start.

### 5.2 Assessment Steps
1. **Confirm Data Subject Jurisdiction** — Select the subject's country/region from the dropdown.
2. **Select Legal Basis** — Choose the applicable legal basis for processing:
   - Legitimate Interest (most common for due diligence)
   - Contractual Necessity
   - Legal Obligation
   - Consent
3. **Document Purpose** — Briefly describe why personal data processing is necessary.
4. **Data Minimisation Check** — Confirm that only necessary data will be collected.
5. **Retention Period** — Select the applicable retention period (default: 12 months).
6. Click **Confirm GDPR Compliance** to complete the gate.

### 5.3 After Completion
- The case status advances from `requested` to `gdpr_confirmed` automatically.
- A timestamped audit log entry is created.
- The analyst can now proceed with research.
---
## 6. Data Retention Requirements
| Data Category | Retention Period | Action After Expiry |
|---------------|-----------------|---------------------|
| Subject personal data | 12 months from case closure | Auto-flagged for deletion review |
| Research notes | 12 months from case closure | Archived then purged |
| Final reports | 36 months from delivery | Archived to cold storage |
| GDPR gate records | 60 months | Retained for audit purposes |
---
## 7. Regional Considerations
| Region | Additional Requirements |
|--------|----------------------|
| EU/EEA | Standard GDPR applies. Cross-border transfer rules for non-EU storage. |
| UK | UK GDPR applies post-Brexit. Adequacy decision covers EU transfers. |
| Switzerland | FADP applies. Similar to GDPR but separate legal framework. |
---
## 8. Troubleshooting
| Issue | Resolution |
|-------|-----------|
| GDPR gate not appearing | Check the subject jurisdiction field is set correctly |
| Cannot proceed past gate | Ensure all required fields are completed |
| Need to change legal basis | Re-open the GDPR gate from the case actions menu |
---
## 9. Related SOPs
- Case Management SOP
- Data Classification SOP
- Requester Portal SOP
