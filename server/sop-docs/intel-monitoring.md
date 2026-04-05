# Intel Monitoring — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts responsible for intelligence monitoring duties
**Tool Key:** intel_monitoring
**SOP Type:** sop
**Estimated Minutes:** 45

---

## 1. Purpose

Intel Monitoring is the systematic, ongoing surveillance of open source intelligence (OSINT) channels to identify emerging threats, risks, and developments relevant to the organisation and its interests. This SOP defines the process for conducting daily monitoring, triaging alerts, escalating significant findings, and documenting intelligence in TriveraCore using the Monitoring Searches and RAZOR Intelligence modules.

---

## 2. Scope

This SOP applies to all analysts assigned to intelligence monitoring duties. It covers daily monitoring routines, alert triage, escalation procedures, and documentation requirements.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Monitoring Analyst | Conduct daily monitoring checks. Triage alerts. Document findings. Escalate significant intelligence. |
| Senior Analyst / SME | Review escalated items. Validate threat assessments. Approve RAZOR publications. |
| Manager / RTL | Oversee monitoring coverage. Ensure shift handovers are complete. Manage monitoring priorities. |

---

## 4. Daily Monitoring Routine

### 4.1 Start of Shift

1. Log in to TriveraCore and check the **Monitoring Searches** dashboard.
2. Review any overnight alerts or flagged items from the previous shift.
3. Check the shift handover notes for any ongoing situations or priority items.
4. Review the current monitoring priority list — this defines the subjects, regions, and topics that require active monitoring.

### 4.2 Source Checks

Conduct systematic checks across the following source categories:

**Tier 1 — Check Every 2 Hours:**
- Major news agencies (Reuters, AP, BBC, Al Jazeera).
- Government advisories (FCDO, State Department, relevant national security agencies).
- Social media monitoring feeds (configured alerts for priority subjects and regions).

**Tier 2 — Check Every 4 Hours:**
- Regional and local news sources for priority regions.
- Industry-specific news and publications.
- Regulatory announcements and enforcement actions.
- Sanctions list updates (OFAC, EU, UN, HMT).

**Tier 3 — Check Daily:**
- Academic and research publications.
- Think tank reports and analysis.
- NGO reports (Amnesty International, Human Rights Watch, Transparency International).
- Dark web monitoring feeds (if authorised and configured).

### 4.3 Alert Triage

For each alert or finding, assess using the following triage framework:

| Priority | Criteria | Action |
|----------|----------|--------|
| Critical | Imminent threat to life, active incident, or major security event | Immediate verbal escalation to Manager. Create RAZOR alert. |
| High | Significant threat development, sanctions update affecting current subjects, major adverse media | Escalate to Senior Analyst within 1 hour. Create RAZOR intelligence item. |
| Medium | Notable development, emerging trend, or background intelligence relevant to current cases | Document in Monitoring Searches. Flag for daily briefing. |
| Low | General background intelligence, no immediate action required | Log in Monitoring Searches for reference. |

### 4.4 End of Shift

1. Complete the shift handover notes documenting any ongoing situations, pending escalations, and priority items for the next shift.
2. Ensure all findings are logged in TriveraCore.
3. Brief the incoming analyst on any active situations.

---

## 5. Using Monitoring Searches in TriveraCore

### 5.1 Creating a Monitoring Search

1. Navigate to the **Monitoring Searches** module from the sidebar menu.
2. Click **+ New Search**.
3. Enter the search parameters: subject name, keywords, regions, date range.
4. Select the sources to monitor.
5. Set the monitoring frequency (continuous, daily, weekly).
6. Save the search. The system will automatically flag new results matching the criteria.

### 5.2 Reviewing Results

1. Open the Monitoring Searches dashboard to see all active searches and their latest results.
2. Review each flagged result for relevance and significance.
3. For relevant results, click to expand and read the full content.
4. Mark results as reviewed, escalated, or dismissed.

### 5.3 Escalating to RAZOR

When a monitoring finding meets the threshold for a RAZOR intelligence item:
1. Click the **Escalate to RAZOR** button on the monitoring result.
2. The system creates a new RAZOR intelligence item pre-populated with the monitoring data.
3. Complete the RAZOR item with your assessment and recommendations.
4. Submit for Senior Analyst review.

---

## 6. Using RAZOR Intelligence in TriveraCore

### 6.1 Creating a RAZOR Item

1. Navigate to the **RAZOR Intelligence** module from the sidebar menu.
2. Click **+ New Intelligence Item**.
3. Enter the intelligence details: title, summary, threat category, region, risk level.
4. Add the full intelligence assessment in the body section.
5. Attach any supporting evidence or source material.
6. Set the distribution list (who should receive this intelligence).
7. Submit for review.

### 6.2 RAZOR Categories

| Category | Description |
|----------|-------------|
| Terrorism | Terrorist activity, plots, arrests, propaganda |
| Civil Unrest | Protests, strikes, political instability |
| Crime | Organised crime, kidnapping, extortion, cybercrime |
| Geopolitical | Political developments, sanctions, regulatory changes |
| Health | Disease outbreaks, pandemics, health emergencies |
| Natural Disaster | Earthquakes, floods, hurricanes, wildfires |
| Cyber | Cyber attacks, data breaches, vulnerabilities |
| Reputational | Adverse media, misinformation, brand threats |

---

## 7. Escalation Procedures

| Situation | Action |
|-----------|--------|
| Active security incident | Immediate verbal escalation to Manager. Create Critical RAZOR alert. |
| Threat to personnel | Immediate verbal escalation. Notify security team. |
| Sanctions list update affecting current subjects | Escalate to relevant case analyst and Senior Analyst within 1 hour. |
| Major adverse media about a current subject | Escalate to relevant case analyst within 2 hours. |
| Emerging trend requiring strategic assessment | Flag for weekly intelligence briefing. |

---

## 8. Quality Standards

- All monitoring findings must be logged in TriveraCore — do not rely on memory or personal notes.
- Source attribution is mandatory for all intelligence items.
- Triage assessments must be consistent with the priority framework in Section 4.3.
- RAZOR items must include an analytical assessment, not just a summary of the source material.
- Shift handover notes must be complete and actionable.

---

## 9. Common Pitfalls

- Alert fatigue — too many low-priority alerts can cause analysts to miss significant items. Regularly review and tune monitoring parameters.
- Not documenting negative findings — if a priority subject has no new intelligence, note this in the daily log.
- Delayed escalation — critical and high-priority items must be escalated immediately, not held for the daily briefing.
- Over-reliance on automated alerts — automated systems miss context; manual source checks remain essential.
- Not completing shift handovers — incomplete handovers create intelligence gaps.

---

## 10. Related Documents

- SOP: RAZOR Intelligence
- SOP: Analyst Routines
- SOP: Case Management
- Guide: Writing Style and Language Standards

---

## 11. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
