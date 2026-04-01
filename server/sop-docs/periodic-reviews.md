# Periodic Reviews — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations — Intelligence Team
**Last Reviewed:** Q1 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing recurring intelligence reviews

---

## 1. Purpose

Periodic Reviews are structured, recurring intelligence assessments on a country, subject, topic, or incident pattern. Unlike one-off reports, they are designed to be updated at regular intervals, with version history maintained and AI-generated delta analysis highlighting what has changed since the previous review.

---

## 2. Review Types

| Type | Use |
|---|---|
| Country Threat Review | Recurring assessment of a country's threat environment |
| Subject / Entity Review | Recurring monitoring of a person or organisation of interest |
| Topic Intelligence Review | Recurring assessment of a threat topic (e.g. ransomware, insider threat) |
| Incident Pattern Review | Recurring analysis of a recurring incident type or campaign |

---

## 3. Creating a New Review

1. Navigate to **Periodic Reviews** in the sidebar
2. Click **New Review**
3. Complete all fields:
   - Title (descriptive; include subject and review type)
   - Subject (country name, person name, or topic)
   - Review Type
   - Review Frequency (Weekly / Monthly / Quarterly / Ad Hoc)
   - Analyst
4. Click **Create Review**
5. The system will create a blank review with the appropriate section template

---

## 4. Drafting Content

### Manual Drafting
- Click on the review to open the editor
- Complete each section in turn
- Use the word count indicator to keep sections concise
- Save regularly using the **Save** button

### AI-Assisted Drafting
1. Open the review editor
2. Click **AI Draft** to generate initial content for all sections
3. The AI will use:
   - Relevant RAZOR intelligence entries for the subject
   - Country risk register data (for country reviews)
4. Review all AI-generated content critically
5. Correct inaccuracies, add context, and remove speculation before saving

---

## 5. Version Control

### When to Save a Version
- After completing a full review cycle (e.g. monthly update)
- Before making significant changes to the content
- When the review is approved and ready for distribution

### How to Save a Version
1. Complete all edits and click **Save** to save the current content
2. Click **Save Version** to create a permanent snapshot
3. Add a change summary describing what changed in this version
4. The version is now preserved in the version history

### Viewing Previous Versions
1. Click **History** in the review editor toolbar
2. Select a version to view its content
3. Previous versions are read-only

---

## 6. Delta Analysis

The AI Delta Analysis compares the current version with the most recent saved version and identifies:
- What has changed
- What has escalated
- What has de-escalated
- What is new
- What has been resolved

To run a delta analysis:
1. Ensure the previous version has been saved using **Save Version**
2. Update the current content with new intelligence
3. Click **Delta Analysis**
4. Review the output and incorporate key findings into the review

---

## 7. Review Lifecycle

| Status | Meaning |
|---|---|
| Draft | Work in progress; not approved for distribution |
| In Review | Submitted for peer review or senior analyst approval |
| Approved | Approved by senior analyst; ready for distribution |
| Published | Distributed to stakeholders; visible in Stakeholder Portals |

---

## 8. Distribution via Stakeholder Portal

Published reviews can be shared with external stakeholders via the Stakeholder Portal:
1. Set the review status to **Published**
2. Navigate to **Stakeholder Portals**
3. Create or update a portal to include this review
4. Share the portal link with the intended recipient

Only **Published** reviews are visible in Stakeholder Portals.

---

## 9. Quality Standards

- All content must be factual and evidence-based
- AI-generated content must always be reviewed by an analyst before saving
- Delta analysis should be reviewed and key changes incorporated into the review narrative
- Reviews must be approved by a senior analyst before being set to Published status
- Version history must be maintained — save a version at each review cycle
