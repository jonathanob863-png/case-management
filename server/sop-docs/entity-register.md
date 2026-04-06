# Entity Register — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations — Investigations Team
**Last Reviewed:** Q1 2026
**Classification:** Internal Use Only
**Applies To:** All analysts managing subject and entity records

---

## 1. Purpose

The Entity Register is the central record of all subjects, organisations, locations, vessels, vehicles, and digital assets of intelligence interest. It links entities across all modules — Case Management, RAZOR, DDRS, ORP, and the Watchlist — providing a single authoritative view of each subject's risk profile and associated intelligence.

---

## 2. Entity Types

| Type | Use |
|---|---|
| Person | Individual subjects of investigation, persons of concern, or persons of interest |
| Organisation | Companies, NGOs, criminal groups, or other entities |
| Location | Premises, addresses, or geographic areas of interest |
| Vessel | Ships, aircraft, or other vessels |
| Vehicle | Registered vehicles of interest |
| Domain | Websites, email domains, or digital infrastructure |
| Other | Any entity not fitting the above categories |

---

## 3. Creating an Entity Record

1. Navigate to **Entity Register** in the sidebar
2. Click **New Entity**
3. Complete mandatory fields:
   - Name (full legal name or primary identifier)
   - Entity Type
   - Risk Level
4. Complete optional fields where available:
   - Aliases (all known alternative names)
   - Nationality / Country of Registration
   - Date of Birth / Incorporation
   - Summary (2–4 sentences; factual, no speculation)
5. Link to related records:
   - Case IDs (comma-separated)
   - RAZOR Entry IDs
   - ORP IDs
   - Due Diligence IDs
6. Set Watchlist Status (Active / Inactive / Cleared)
7. Save

---

## 4. Linking Entities to Cases

When opening a new case:
1. Search the Entity Register for the subject before creating a new record
2. If the subject exists, link the case ID to the existing entity record
3. If the subject does not exist, create a new entity record and link it
4. Never create duplicate entity records — always search first

---

## 5. Risk Level Definitions

| Level | Meaning |
|---|---|
| UNKNOWN | Insufficient information to assess |
| LOW | No significant risk indicators |
| MEDIUM | Some risk indicators; monitoring warranted |
| HIGH | Significant risk indicators; active monitoring required |
| CRITICAL | Immediate risk; escalation required |

---

## 6. Watchlist Status

- **Active** — Entity is currently being monitored; RAZOR and monitoring searches should include this entity
- **Inactive** — Entity is not currently monitored but record is retained
- **Cleared** — Entity has been assessed and cleared; record retained for audit purposes

---

## 7. Quality Standards

- All entries must be factual and evidence-based
- Do not include speculation or unverified information
- Search for existing records before creating new ones to prevent duplicates
- Risk levels must be reviewed and approved by a senior analyst
- Aliases must be comprehensive — include all known names, screen names, and identifiers
