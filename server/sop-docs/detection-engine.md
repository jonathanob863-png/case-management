# Detection Engine — Standard Operating Procedure
**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only

---

### 1. Purpose
The Detection Engine is TriveraCore's automated fraud and financial crime detection system. It provides a library of detection rules derived from the FLAME Fraud Framework (211 rules, 81 threat paths) and the AML Alert Engine (7 transaction monitoring patterns). The module enables security teams to manage detection rules, track threat paths, respond to alerts, and use AI to generate new rules and analyse emerging threats. It serves as the central nervous system for proactive threat identification across AML, fraud, cyber, sanctions, insider threat, and compliance domains.

---

### 2. Scope
This SOP applies to all personnel responsible for financial crime detection, alert triage, and threat intelligence analysis, including Security Analysts, Senior Analysts, and the Compliance team.

---

### 3. Roles and Responsibilities
| Role | Responsibility |
| --- | --- |
| **Security Analyst** | - Monitor the Detection Engine dashboard for new alerts.<br>- Triage alerts and update status (investigating, escalated, false positive, resolved).<br>- Document resolution notes for closed alerts. |
| **Senior Analyst** | - Review and approve AI-generated detection rules before activation.<br>- Conduct threat path analysis for emerging fraud patterns.<br>- Escalate critical alerts to the MLRO or management. |
| **Compliance Officer** | - Ensure detection rules align with regulatory requirements.<br>- Review framework cross-mappings for audit readiness.<br>- Approve changes to rule severity and thresholds. |
| **Admin** | - Create, enable/disable, and manage detection rules.<br>- Generate new rules using the AI rule generator.<br>- Configure alert thresholds and response playbooks. |

---

### 4. Working Instructions

#### 4.1 Accessing the Module
1. Log in to the TriveraCore platform.
2. Navigate to the main dashboard.
3. Click on **Detection Engine** in the left-hand navigation menu under the Investigations workspace (URL: `/detection-engine`).

#### 4.2 Dashboard Overview
The dashboard displays four key metrics:
- **Active Rules**: Number of enabled detection rules out of total rules.
- **Threat Paths**: Total number of mapped threat paths.
- **New Alerts**: Alerts in "new" status requiring triage.
- **Critical Alerts**: High-priority alerts requiring immediate attention.

Below the metrics, you will find:
- **Rules by Category**: Breakdown of rules across AML, Fraud, Cyber, Sanctions, Insider, and Compliance categories.
- **Intelligence Sources**: Summary of the frameworks powering the detection engine (FLAME, AML Alert Engine, OSINT/Cyber Intel).

#### 4.3 Managing Detection Rules
1. Navigate to the **Detection Rules** tab.
2. Use the filters to search by category (AML, Fraud, Cyber, etc.) or severity (critical, high, medium, low).
3. Click on a rule to expand its details, including:
   - Detection logic and thresholds
   - Data source requirements
   - Regulatory framework reference
   - False positive guidance
   - Response playbook
4. Use the **Enable/Disable** toggle to activate or deactivate a rule.
5. Only Admin users can modify rule status.

#### 4.4 Threat Path Analysis
1. Navigate to the **Threat Paths** tab.
2. Browse threat paths by category (BEC, Synthetic Identity, Account Takeover, Wire Fraud, etc.).
3. Each threat path includes:
   - Description of the attack vector
   - Attack stages (numbered sequence)
   - Detection points where the attack can be identified
   - Countermeasures to mitigate the threat
4. Use threat paths to inform investigation strategies and detection rule development.

#### 4.5 Alert Triage and Response
1. Navigate to the **Alerts** tab.
2. New alerts appear with status "new" — these require immediate triage.
3. Click on an alert to view details: subject name, summary, evidence, and linked detection rule.
4. Update the alert status:
   - **Investigating**: Analyst is actively reviewing the alert.
   - **Escalated**: Alert has been escalated to senior management or MLRO.
   - **False Positive**: Alert has been determined to be a false positive — document the reason.
   - **Resolved**: Investigation is complete — document the resolution.
5. Add resolution notes to create an audit trail.

#### 4.6 AI Rule Generation
1. Click the **Generate Rule** button in the header.
2. Select the rule category (AML, Fraud, Cyber, Sanctions, Insider, Compliance).
3. Describe the fraud/crime scenario you want to detect (minimum 10 characters).
4. The AI will generate a structured detection rule including:
   - Title and severity
   - Detection logic and thresholds
   - Data source requirements
   - Framework reference
   - False positive guidance
   - Response playbook
5. **Important**: Always review AI-generated rules before deploying. Verify thresholds and logic against real-world data.

#### 4.7 AI Threat Analysis
1. Click the **AI Threat Analysis** button in the header.
2. Describe the threat or suspicious activity (minimum 10 characters).
3. Optionally provide additional context.
4. The AI will analyse the threat and provide:
   - Threat classification and mapped patterns
   - Risk rating (1-10)
   - Recommended detection rules
   - Response recommendations
   - MITRE ATT&CK and FLAME framework cross-mappings

---

### 5. Detection Rule Categories
| Category | Description | Example Rules |
| --- | --- | --- |
| **AML** | Anti-money laundering transaction monitoring | Deposit spike detection, structuring alerts, dormant account reactivation, rapid fund movement |
| **Fraud** | Fraud detection across financial services | BEC detection, synthetic identity patterns, account takeover indicators |
| **Cyber** | Cybersecurity threat detection | Unauthorised access patterns, data exfiltration indicators |
| **Sanctions** | Sanctions screening and compliance | Real-time sanctions list matching, PEP screening alerts |
| **Insider** | Insider threat detection | Unusual data access patterns, privilege escalation |
| **Compliance** | Regulatory compliance monitoring | KYC/CDD expiry alerts, regulatory deadline tracking |

---

### 6. Security and Compliance
- All write operations (create rules, update alerts, toggle rules) require **Admin** role access.
- Read-only access is available to all authenticated users.
- All detection rule IDs use UUID format to prevent enumeration.
- AI-generated rules must be reviewed by a qualified analyst before activation.
- Alert resolution notes create an immutable audit trail.
- All SQL queries use parameterised inputs to prevent injection attacks.

---

### 7. Troubleshooting
| Issue | Resolution |
| --- | --- |
| No alerts appearing | Check that detection rules are enabled. Alerts are generated when rules are triggered. |
| AI rule generation returns error | Ensure the scenario description is at least 10 characters. The AI service may be temporarily unavailable — try again. |
| Cannot toggle a rule | Verify you have Admin role access. Contact the system administrator if needed. |
| Dashboard metrics not updating | Refresh the page. Metrics are calculated in real-time from the database. |
