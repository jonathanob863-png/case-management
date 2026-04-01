# RAZOR Intelligence — Standard Operating Procedure

**Version:** 1.4  
**Owner:** Security Operations  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only

---

## 1. Purpose

This SOP governs the operation of the RAZOR Intelligence platform, including the Central Command feed, OSINT monitor management, threat classification, escalation workflows, shift brief generation, and the RAZOR AI assistant. It ensures that intelligence activities are conducted lawfully, proportionately, and in compliance with GDPR and applicable data protection legislation.

---

## 2. Scope

Applicable to all analysts and supervisors with access to RAZOR Intelligence. Covers all intelligence collection, processing, analysis, and dissemination activities.

---

## 3. Roles & Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Monitor feeds, classify threats, manage watchlist, generate shift briefs |
| Senior Analyst | Validate AI threat classifications, approve escalations |
| Supervisor | Shift brief approval, escalation oversight, compliance review |
| RAZOR AI | Automated threat classification, pattern analysis (advisory only) |

---

## 4. Central Command — Working Instructions

### 4.1 Feed Management
1. Review the Central Command feed at the start of each shift.
2. Assess each entry for relevance, credibility, and threat level.
3. Use the **AI Classify** button to obtain an AI-assisted threat assessment.
4. Validate the AI classification — do not rely solely on AI output.
5. Escalate entries meeting the escalation threshold (see Section 5).

### 4.2 OSINT Collection Standards
- Only collect information from publicly available sources.
- Do not access private accounts, closed groups, or non-public data without legal authority.
- Document the source URL, collection date, and collector for every piece of intelligence.
- Apply the **3-source rule**: corroborate significant intelligence with at least 3 independent sources before acting.

### 4.3 Monitor Management
1. Review all 9 monitor feeds at least twice per shift.
2. Flag anomalous activity immediately using the escalation function.
3. Update monitor descriptions and search parameters quarterly or when the threat landscape changes.

---

## 5. Escalation Procedure

### 5.1 Escalation Thresholds
Escalate immediately when an entry meets any of the following criteria:
- **Critical** threat level as classified by AI or analyst
- Involves a named individual with credible threat to safety
- Indicates an imminent or ongoing security incident
- Requires law enforcement notification

### 5.2 Escalation Steps
1. Click **Escalate** on the relevant feed entry.
2. The system will create a linked Case Management entry automatically.
3. Notify the on-call supervisor immediately.
4. Document the escalation rationale in the RAZOR entry.
5. If law enforcement notification is required, escalate to the supervisor and Legal immediately.

---

## 6. Shift Brief — Working Instructions

### 6.1 Generating a Shift Brief
1. At the end of each shift, navigate to **Shift Brief**.
2. Click **Generate AI Shift Brief**.
3. The AI will summarise the shift's key intelligence, escalations, and watchlist activity.
4. Review and edit the brief — ensure accuracy and remove any unverified claims.
5. Supervisor must approve before distribution.
6. Distribute via the approved channel (email / Slack / Google Slides export).

### 6.2 Shift Brief Standards
- Briefs must be factual, concise, and free of speculation.
- Classify the brief appropriately (Internal / Restricted / Confidential).
- Retain all shift briefs for a minimum of 12 months.

---

## 7. RAZOR AI — Working Instructions

### 7.1 AI Threat Classifier
- **Purpose:** Provides an initial threat assessment for feed entries.
- **Use:** Click **AI Classify** on any feed entry. Review the threat type, severity, and recommended action.
- **Limitation:** The classifier is trained on historical patterns. Novel threats may be misclassified. Always apply human judgement.

### 7.2 AI Pattern Analyser
- **Purpose:** Identifies emerging patterns across the last 72 hours of intelligence.
- **Use:** Click **Run Pattern Analysis** in the Central Command view.
- **Output:** Returns identified patterns, threat trends, and recommended focus areas.
- **Frequency:** Run at the start of each shift and after any significant escalation.

---

## 8. Watchlist Management

1. Add subjects to the watchlist only with supervisor approval.
2. Document the justification for each watchlist entry.
3. Review all watchlist entries monthly — remove entries where the threat has passed.
4. **GDPR:** Watchlist entries involving personal data must have a documented lawful basis for processing.

---

## 9. GDPR & Legal Compliance

- All intelligence collection must have a documented lawful basis.
- Personal data collected must be proportionate to the threat being assessed.
- Do not retain personal data beyond the necessity period.
- Any intelligence sharing with third parties (including law enforcement) must be approved by Legal.
- Covert monitoring of individuals requires explicit legal authority.

---

## 10. Data Retention

| Data Type | Retention Period |
|-----------|-----------------|
| Feed entries | 6 months |
| Shift briefs | 12 months |
| Escalation records | 7 years |
| Watchlist entries | Duration of threat + 6 months |

---

## 11. Related Documents

- Case Management SOP
- GDPR Data Processing Register
- Escalation Matrix
- Law Enforcement Disclosure Policy

---

*For queries about this SOP, contact the Security Operations team.*
