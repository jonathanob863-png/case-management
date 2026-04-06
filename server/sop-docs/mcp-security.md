# MCP Security Dashboard — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Security team members and compliance officers
**Tool Key:** mcp_security
**SOP Type:** sop
**Estimated Minutes:** 40
---
## 1. Purpose
The MCP Security Dashboard provides security posture monitoring, vulnerability tracking, threat detection rules, security incident management, compliance scoring, and penetration test tracking.
---
## 2. Scope
Covers all security monitoring and incident management activities within the platform.
---
## 3. Dashboard Overview
The dashboard displays:
| Widget | Description |
|--------|-------------|
| Security Score | Overall security posture score (0-100) |
| Open Vulnerabilities | Count by severity (Critical, High, Medium, Low) |
| Active Threats | Current threat detections and alerts |
| Compliance Score | ISO/GDPR compliance percentage |
| Recent Incidents | Latest security incidents with status |
| Pen Test Status | Upcoming and completed penetration tests |
---
## 4. Vulnerability Management
### 4.1 Logging Vulnerabilities
1. Navigate to **MCP Security → Vulnerabilities**.
2. Click **+ New Vulnerability**.
3. Enter details: title, severity, affected system, description, remediation plan.
4. Assign to the responsible team member.
5. Set the remediation deadline.

### 4.2 Severity Levels
| Severity | SLA for Remediation |
|----------|-------------------|
| Critical | 24 hours |
| High | 7 days |
| Medium | 30 days |
| Low | 90 days |
---
## 5. Threat Detection Rules
- Configure detection rules under **MCP Security → Detection Rules**.
- Rules can trigger on: login anomalies, data export spikes, access pattern changes.
- Alerts are sent via the notification system.
---
## 6. Security Incident Management
1. Create incidents from alerts or manually.
2. Follow the incident lifecycle: Detected → Triaged → Contained → Eradicated → Recovered → Closed.
3. Document lessons learned in the post-incident review.
---
## 7. Related SOPs
- ISO Audit Tracker SOP
- Detection Engine SOP
