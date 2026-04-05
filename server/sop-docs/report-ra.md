# Risk Assessment (TRA / ERA) — Standard Operating Procedure

**Version:** 3.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Travel Risk Assessments and Event Risk Assessments
**Tool Key:** ra
**SOP Type:** sop
**Estimated Minutes:** 150

---

## 1. Purpose

A Risk Assessment (RA) is an intelligence product that evaluates the security and safety risks associated with travel to a specific location or attendance at a specific event. It provides decision-makers with an evidence-based assessment of threats, vulnerabilities, and recommended mitigations. The RA module in TriveraCore supports two assessment types: Travel Risk Assessment (TRA) and Event Risk Assessment (ERA).

---

## 2. Scope

This SOP applies to all analysts responsible for producing Travel Risk Assessments and Event Risk Assessments. It covers the end-to-end process from receiving a request through to delivering the completed assessment.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Conduct risk research for the destination or event. Complete all assessment sections. Assign risk ratings. Submit for review. |
| Senior Analyst / SME | Review and validate risk ratings and recommendations. Provide feedback. Advance workflow. |
| Manager / RTL | Approve high-risk assessments. Oversee quality control. Authorise final delivery. |

---

## 4. When to Raise a Risk Assessment

### 4.1 Travel Risk Assessment (TRA)

Raise a TRA when:
- An employee or contractor is travelling to a location classified as Medium risk or above.
- Travel involves a country or region with active security concerns (conflict, civil unrest, terrorism, crime).
- A traveller has specific vulnerabilities (high-profile individual, sensitive role, medical conditions).
- A new travel destination is being assessed for the first time.
- A periodic review of an existing travel destination is due.

### 4.2 Event Risk Assessment (ERA)

Raise an ERA when:
- The organisation is hosting, sponsoring, or attending a public or private event.
- An event involves high-profile attendees or sensitive topics.
- An event is located in a high-risk area or during a period of elevated threat.
- A large gathering requires security planning and risk mitigation.

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Destination / event location | Yes | Specific city, venue, or region |
| Travel dates / event dates | Yes | For time-specific threat assessment |
| Traveller / attendee details | Recommended | Number of people, roles, vulnerabilities |
| Purpose of travel / event | Yes | Business meeting, conference, site visit, etc. |
| Accommodation details | Recommended | Hotel name and address if known |
| Transportation arrangements | Recommended | Flights, ground transport |
| Case reference | Yes (if linked) | From the Case Management System |

---

## 6. Process Steps

### 6.1 Create a New Risk Assessment

1. Navigate to the **Risk Assessment** module from the sidebar menu.
2. Click the **+ New Assessment** button.
3. In the creation dialog, enter:
   - **Assessment Title** (required) — descriptive name (e.g., "TRA — Lagos, Nigeria — Q2 2026").
   - **Assessment Type** — select TRA or ERA.
   - **Destination / Location** — specific city or venue.
   - **Dates** — travel or event dates.
4. Click **Create**. The system assigns a unique reference (e.g., RA-0001).

### 6.2 Complete Assessment Sections

Complete each section using the rich text editor with AI writing assistance:

**Section 1: Executive Summary**
Provide a concise overview of the assessment including the destination or event, the overall risk rating, key threats identified, and high-level recommendations. This section should enable a decision-maker to understand the risk picture without reading the full report.

**Section 2: Country / Location Profile**
Document the destination's background: geographic and demographic overview, political situation and stability, economic conditions, cultural considerations and sensitivities, recent significant events, and entry requirements (visa, vaccination, customs).

**Section 3: Security Environment**
Assess the current security situation across the following categories:
- **Terrorism** — current threat level, recent attacks, known groups operating in the area, targeting patterns.
- **Crime** — violent crime rates, property crime, organised crime, areas to avoid, common scams targeting travellers.
- **Civil Unrest** — protest activity, political tensions, upcoming elections or anniversaries that may trigger unrest.
- **Conflict** — active armed conflicts, military operations, border tensions.
- **Kidnapping and Extortion** — prevalence, targeting of foreign nationals, ransom trends.

**Section 4: Health and Environmental Risks**
Assess health and environmental factors: disease prevalence and vaccination requirements, healthcare infrastructure and quality, natural disaster risk (earthquakes, flooding, hurricanes, wildfires), climate and weather conditions for the travel period, and food and water safety.

**Section 5: Transportation and Infrastructure**
Assess transportation risks: road safety and driving conditions, public transport safety and reliability, airport security and procedures, recommended transportation providers, and areas to avoid and safe routes.

**Section 6: Accommodation Assessment**
If accommodation details are known: hotel security features (CCTV, access control, security personnel), neighbourhood safety assessment, proximity to hospitals, embassies, and safe havens, and fire safety and emergency procedures.

**Section 7: Risk Matrix**
Provide a structured risk matrix scoring each category by Likelihood and Impact:

| Score | Likelihood | Impact |
|-------|-----------|--------|
| 1 | Rare (less than 10%) | Negligible — minimal impact |
| 2 | Unlikely (10–30%) | Minor — limited impact |
| 3 | Possible (30–50%) | Moderate — significant impact |
| 4 | Likely (50–70%) | Major — serious impact |
| 5 | Almost Certain (over 70%) | Catastrophic — severe harm |

Risk Score = Likelihood x Impact. Ratings: 1–4 Low, 5–9 Medium, 10–14 High, 15–25 Critical.

**Section 8: Security Recommendations**
Provide specific, actionable security recommendations:
- Pre-travel preparations (registration with embassy, emergency contacts, insurance).
- Personal security measures (situational awareness, communication protocols, emergency procedures).
- Accommodation security (room selection, safe usage, emergency exits).
- Transportation security (approved providers, route planning, vehicle checks).
- Communication security (device security, VPN usage, information sharing protocols).
- Emergency procedures (rally points, evacuation routes, emergency contacts).

**Section 9: Conclusions**
Summarise the overall risk assessment and provide a clear recommendation: proceed with standard precautions, proceed with enhanced security measures, proceed with significant security support, or recommend postponement / cancellation.

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant. Click the brain icon to access grammar check, spelling check, and sentence improvement tools.

### 6.4 Mark Sections as Complete

Click the checkbox next to each section header as you complete it.

### 6.5 Set the Overall Risk Rating

| Rating | Criteria |
|--------|----------|
| Low | Minimal security concerns, standard precautions sufficient |
| Medium | Some security concerns, enhanced awareness required |
| High | Significant security concerns, specific mitigations required |
| Critical | Severe security environment, travel not recommended without significant security support |

---

## 7. Workflow and Review Process

The RA follows the standard case workflow: Requested, Assigned, Research, Drafting, QC Review, Delivered.

### 7.1 Review Checklist

- All sections are complete with substantive content.
- Risk ratings are justified by the evidence presented.
- Recommendations are specific, actionable, and proportionate to the risk level.
- Sources are cited (government travel advisories, news sources, security databases).
- Information is current — all data points should be dated.
- Writing follows the style guide.

---

## 8. Delivery

1. Click the **Export PDF** button in the assessment toolbar.
2. The system generates a formatted PDF and uploads it to secure storage.
3. The requester receives a notification with a portal link to view and download the assessment.
4. The assessment status is updated to "Delivered" in the Case Management System.

Reports are delivered through the portal. They are not emailed directly.

---

## 9. OSINT Sources for Risk Assessments

| Category | Sources |
|----------|---------|
| Government Advisories | FCDO (UK), State Department (US), DFAT (Australia), GAC (Canada) |
| Security Intelligence | Control Risks, International SOS, Global Guardian |
| News and Media | Google News, Reuters, BBC, Al Jazeera, local media |
| Health | WHO, CDC, ECDC, local health ministry |
| Crime Statistics | UNODC, local police statistics, OSAC reports |
| Natural Disasters | USGS (earthquakes), NOAA (weather), GDACS (disasters) |

---

## 10. Escalation Paths

| Situation | Action |
|-----------|--------|
| Critical risk identified | Escalate to Senior Analyst and relevant stakeholder immediately |
| Active conflict or terrorism threat | Recommend postponement and escalate to Manager |
| Traveller has specific vulnerabilities | Coordinate with close protection or security team |
| Risk cannot be mitigated to acceptable level | Escalate to Director for acceptance or rejection decision |

---

## 11. Common Pitfalls

- Relying on outdated information — security situations change rapidly; always verify currency of data.
- Providing generic recommendations — recommendations should be specific to the destination, dates, and traveller profile.
- Not considering the specific traveller profile — a high-profile executive faces different risks than a junior analyst.
- Failing to assess the route from airport to hotel — this is often the highest-risk period of travel.
- Not including emergency contact information and procedures.
- Copying risk ratings from previous assessments without reassessing — each assessment must reflect current conditions.

---

## 12. Related Documents

- SOP: RAZOR Intelligence
- SOP: Intel Monitoring
- SOP: Case Management
- Guide: Writing Style and Language Standards

---

## 13. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q1 2025 | Initial creation | Security Operations |
| 2.0 | Q4 2025 | Updated for TriveraCore platform | Security Operations |
| 3.0 | Q2 2026 | Revised to reflect current portal workflow, added ERA guidance, updated OSINT sources | Security Operations |
