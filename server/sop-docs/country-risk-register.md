# Country Risk Register — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations — Intelligence Team
**Last Reviewed:** Q1 2026
**Classification:** Internal Use Only
**Applies To:** All analysts maintaining country risk profiles

---

## 1. Purpose

The Country Risk Register is the authoritative record of risk ratings and threat assessments for all countries of operational interest. It feeds directly into Event Risk Assessments (ERA) and Travel Risk Assessments (TRA), ensuring that report authors begin from a consistent, up-to-date baseline rather than drafting from scratch.

---

## 2. When to Use

- Before creating or updating an ERA or TRA — check the register for the destination country first
- When a RAZOR intelligence entry is created for a new country — consider whether the register entry needs updating
- On a scheduled basis (monthly for HIGH/CRITICAL countries, quarterly for others)
- Following a significant incident in a country that may change its risk rating

---

## 3. Risk Rating Scale

| Rating | Meaning |
|---|---|
| LOW | Stable environment; standard precautions sufficient |
| MEDIUM | Elevated risks in specific areas or contexts; heightened awareness required |
| HIGH | Significant threats present; enhanced security measures required |
| CRITICAL | Extreme risk; travel/operations require senior approval and specialist support |
| UNASSESSED | No current assessment; do not use as basis for operational decisions |

---

## 4. Creating a New Country Entry

1. Navigate to **Country Risk Register** in the sidebar
2. Click **Add Country**
3. Complete all mandatory fields:
   - Country Name (use official UN name)
   - Risk Rating
   - Threat Summary (2–4 sentences maximum; factual, no speculation)
4. Complete optional fields where information is available:
   - Political Stability
   - Security Environment
   - Crime Level
   - Health Risks
   - Travel Advisory (reference official government advisory level)
   - Key Threats (comma-separated)
   - Last Reviewed Date
5. Click **Save**

---

## 5. Updating an Existing Entry

1. Locate the country in the register (use search or filter by rating)
2. Click the entry to open the detail view
3. Update the relevant fields
4. Update the **Last Reviewed** date to today
5. If the risk rating has changed, note the reason in the Threat Summary
6. Save

---

## 6. AI Auto-Population

The register supports AI-assisted drafting:

1. Open an existing entry or create a new one
2. Click **AI Draft** to generate a threat summary and risk assessment based on the country name
3. Review all AI-generated content critically — do not publish without analyst review
4. Correct any inaccuracies before saving
5. AI drafts are a starting point only; analyst judgement takes precedence

---

## 7. Linking to ERA/TRA Reports

When creating a Risk Assessment report:

1. Open the report in the Risk Assessment module
2. Click **Auto-Populate from Country Register**
3. The system will pull the current risk rating, threat summary, and relevant RAZOR entries for the destination country
4. Review the pre-populated content and expand with event-specific details
5. All auto-populated content must be reviewed and approved by the report author before submission

---

## 8. Review Schedule

| Rating | Review Frequency |
|---|---|
| CRITICAL | Monthly |
| HIGH | Monthly |
| MEDIUM | Quarterly |
| LOW | Bi-annually |
| UNASSESSED | As required |

---

## 9. Quality Standards

- All entries must be factual and evidence-based
- Do not include speculation or unverified information
- Threat summaries should be concise (2–4 sentences) and actionable
- Risk ratings must be consistent with the scale defined in Section 3
- Entries must be reviewed and approved by a senior analyst before being used in formal reports

---

## 10. Common Errors

- **Using AI-generated content without review** — AI drafts must always be reviewed by an analyst
- **Outdated entries** — Check the Last Reviewed date; entries older than the review schedule should be refreshed
- **Inconsistent rating** — Ensure the rating reflects the current situation, not a historical one
- **Missing key threats** — The Key Threats field should capture the primary risk categories driving the rating
