# Online Risk Profile (ORP) — Standard Operating Procedure & Working Instructions

**Version:** 2.0  
**Owner:** Security Operations — Digital Intelligence Team  
**Last Reviewed:** Q1 2026  
**Classification:** Internal Use Only  
**Applies To:** All analysts producing Online Risk Profiles

---

## 1. Purpose

An Online Risk Profile (ORP) is an intelligence product that maps and assesses an individual's or entity's digital footprint, online presence, and associated risk indicators. It is used to understand reputational exposure, identify potential threats, and support informed decision-making about online risk.

---

## 2. When to Raise an ORP

Raise an ORP when:
- A subject requires a focused digital footprint assessment
- Reputational risk from online content needs to be quantified
- A DDRS requires supplementary digital intelligence
- A monitoring alert has identified significant online activity requiring formal assessment
- A subject is being assessed for a public-facing or sensitive role
- A client requests an assessment of their own digital exposure

---

## 3. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Full name | ✅ | All known aliases and usernames |
| Date of birth | ✅ if individual | For disambiguation |
| Known email addresses | Recommended | For breach and account searches |
| Known social media handles | Recommended | For platform-specific searches |
| Known phone numbers | Optional | For reverse lookup searches |
| Requester name & purpose | ✅ | GDPR lawful basis |
| Deadline / SLA | ✅ | Standard 3 business days |

---

## 4. Step-by-Step Completion Guide

### Step 1 — Open the Report
1. Navigate to **Reports Dashboard → New Report → Online Risk Profile (ORP)**.
2. Enter all known subject identifiers in the Subject Information panel.
3. Set classification to **Confidential** for named individuals.
4. Set the due date (standard SLA: 3 business days).

### Step 2 — Surface Web Search
1. Search the subject's full name in Google, Bing, and DuckDuckGo.
2. Use advanced operators: `"Full Name" site:linkedin.com`, `"Full Name" -site:linkedin.com`, `"Full Name" fraud OR scam OR arrest`.
3. Review the first 5 pages of results minimum.
4. Note all relevant results with URL, date, and summary.
5. Take screenshots of significant findings.

### Step 3 — Social Media Profiling
1. Search all major platforms: LinkedIn, X/Twitter, Facebook, Instagram, TikTok, YouTube.
2. For each active profile: note username, follower count, posting frequency, and content themes.
3. Identify any content that presents reputational, legal, or security risk.
4. Note any accounts that appear to be impersonating the subject.
5. Check for deactivated or deleted accounts using Wayback Machine / cached results.

### Step 4 — Data Breach & Credential Exposure
1. Search known email addresses in HaveIBeenPwned.
2. Search email addresses and usernames in Dehashed (via the portal's Monitoring Searches).
3. Note any breaches: service name, date, data types exposed.
4. Assess the risk level of each breach (credentials, PII, financial data).
5. Do not attempt to access or use any exposed credentials.

### Step 5 — Dark Web Indicators
1. Check if the subject's email, username, or PII appears in dark web paste sites (Pastebin, Ghostbin).
2. Note any references to the subject on dark web forums (use authorised OSINT tools only).
3. Do not access dark web content directly without authorisation and appropriate tooling.
4. Document any indicators found with source and date.

### Step 6 — News & Media Search
1. Search news databases (Google News, LexisNexis, Factiva) for the subject.
2. Review results from the last 3 years minimum.
3. Note any adverse coverage: legal issues, controversy, regulatory action, reputational incidents.
4. Assess whether coverage is verified reporting or unverified allegations.

### Step 7 — Domain & Infrastructure Check
1. Search for domains registered in the subject's name (WHOIS, DomainTools).
2. Identify any websites operated by the subject.
3. Check for any domains that appear to be impersonating the subject or their organisation.
4. Note any associated IP addresses or hosting infrastructure if relevant.

### Step 8 — AI Section Writer
1. Click **Generate with AI** to produce a structured draft narrative for each section.
2. Review all AI-generated content against your source material.
3. Add source citations for every factual claim.
4. Correct any inaccuracies before finalising.

### Step 9 — Risk Rating
| Rating | Criteria |
|--------|----------|
| **Low** | Minimal online presence, no adverse findings, no breach exposure. |
| **Medium** | Moderate online presence, minor adverse content, or limited breach exposure. |
| **High** | Significant adverse content, active controversy, multiple breach exposures, or dark web indicators. |
| **Critical** | Active criminal investigation, confirmed fraud/scam activity, or significant credential compromise. |

### Step 10 — Conclusions & Recommendations
1. Summarise the key digital risk indicators found.
2. State the overall risk rating with justification.
3. Provide specific, actionable recommendations (e.g., enhanced monitoring, content removal request, security awareness).

---

## 5. Required Fields Checklist

- [ ] All known subject identifiers recorded
- [ ] Surface web search completed (minimum 5 pages)
- [ ] Social media profiles identified and assessed
- [ ] Data breach check completed for all known emails
- [ ] Dark web indicators checked
- [ ] News and media search completed
- [ ] Domain and infrastructure check completed
- [ ] Risk rating assigned with justification
- [ ] Conclusions and recommendations written
- [ ] All sources cited with URLs and access dates
- [ ] GDPR lawful basis documented
- [ ] Classification assigned
- [ ] Analyst name and date recorded

---

## 6. Quality Assurance

### 6.1 Self-Review
- Verify every factual claim has a source citation
- Confirm risk rating is consistent with findings
- Check no unverified speculation is presented as fact

### 6.2 Peer Review
Required for all **Medium** and above rated ORPs:
- Second analyst verifies source citations
- Confirms risk rating is appropriate
- Signs off in the case record

---

## 7. GDPR Compliance

- **Lawful Basis:** Document the lawful basis before starting. ORPs on individuals require legitimate interests assessment or explicit consent.
- **Data Minimisation:** Include only data relevant to the stated risk assessment purpose.
- **Accuracy:** All data must be current. Note the date of each check.
- **Retention:** ORPs retained for 3 years, then securely deleted.
- **Subject Rights:** Escalate any subject access requests to the DPO immediately.

---

## 8. Escalation Paths

| Situation | Action |
|-----------|--------|
| Active criminal investigation found | Escalate to Senior Analyst and Legal |
| Confirmed impersonation / fraud | Escalate to client and consider law enforcement referral |
| Significant credential compromise | Escalate to client's security team immediately |
| Subject requests access to report | Escalate to DPO immediately |

---

## 9. Turnaround Times & SLAs

| Priority | SLA |
|----------|-----|
| Standard | 3 business days |
| Urgent | 1 business day (requires line manager approval) |

---

## 10. Related Documents

- Due Diligence Report (DDRS) SOP
- Monitoring Searches SOP
- GDPR Data Processing Register
- Data Retention Policy

---

*For queries about this SOP, contact the Security Operations team.*
