# Data Classification — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All team members handling data
**Tool Key:** data_classification
**SOP Type:** sop
**Estimated Minutes:** 30
---
## 1. Purpose
This SOP defines how data is classified by sensitivity level, the labelling requirements, handling procedures, and access controls for each classification level.
---
## 2. Scope
Applies to all data created, processed, or stored within TriveraCore.
---
## 3. Classification Levels
| Level | Description | Examples |
|-------|-------------|---------|
| Public | Information approved for public release | Published reports, marketing materials |
| Internal | General business information | Team schedules, process documents, SOPs |
| Confidential | Sensitive business or client information | Case data, investigation reports, client details |
| Restricted | Highly sensitive data requiring strict controls | PII of investigation subjects, financial records, security credentials |
---
## 4. Labelling Requirements
- All documents must carry a classification label in the header or metadata.
- TriveraCore automatically labels case-related data as **Confidential** by default.
- Users can upgrade (but not downgrade without approval) the classification.
---
## 5. Handling Procedures
| Classification | Storage | Sharing | Disposal |
|---------------|---------|---------|----------|
| Public | Any approved system | Unrestricted | Standard deletion |
| Internal | Platform or approved cloud | Within organisation | Standard deletion |
| Confidential | Platform only (encrypted) | Need-to-know basis | Secure deletion with audit log |
| Restricted | Platform only (encrypted, access-logged) | Explicit approval required | Secure deletion with DPO sign-off |
---
## 6. Access Controls
- Access is granted based on role and need-to-know.
- Restricted data requires additional approval from the data owner.
- All access to Confidential and Restricted data is logged.
---
## 7. Related SOPs
- GDPR Compliance SOP
- MCP Security Dashboard SOP
