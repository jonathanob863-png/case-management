# Global Search — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All platform users
**Tool Key:** global_search
**SOP Type:** sop
**Estimated Minutes:** 15
---
## 1. Purpose
Global Search provides a unified search experience across all data sources in TriveraCore — cases, RAZOR entries, SOPs, reports, entities, service requests, and watchlist entries. This SOP explains how to use the search effectively.
---
## 2. Scope
Available to all authenticated users. Search results are filtered by tenant and user permissions.
---
## 3. Accessing Global Search
| Method | Action |
|--------|--------|
| Keyboard shortcut | Press **Cmd+K** (Mac) or **Ctrl+K** (Windows/Linux) |
| Click trigger | Click the **Search portal...** button in the sidebar header |
---
## 4. How Search Works
### 4.1 Search Sources
Global Search queries the following data sources simultaneously:

| Source | Fields Searched | Result Type |
|--------|----------------|-------------|
| Cases | Title, case reference, description | `case` |
| RAZOR Intelligence | Title, description, indicators | `razor` |
| SOPs & Working Instructions | Title, content, tags, category | `sop` |
| IR Reports | Title, case reference | `ir_report` |
| Due Diligence Reports | Title, case reference, sub-type | `ddrs_report` |
| Online Risk Profiles | Subject name, case reference | `orp` |
| Service Requests | Title, requester, description | `service_request` |
| Entities | Name, jurisdiction, type | `entity` |
| Watchlist Entries | Name, aliases, identifiers | `watchlist` |
| HR Investigations | Subject, case reference | `hr_investigation` |

### 4.2 Relevance Scoring
Results are ranked by relevance using a weighted scoring system:
- Title matches score higher than body/description matches
- Exact phrase matches score higher than partial matches
- Recent items receive a slight recency boost

### 4.3 Using Search
1. Open the search modal (Cmd+K or click the trigger).
2. Type at least 2 characters to begin searching.
3. Results appear grouped by type with colour-coded icons.
4. Click a result to navigate directly to that item.
5. Press **Escape** to close the search modal.
---
## 5. Tips for Effective Searching
- Use specific terms: "Due Diligence Smith" rather than just "Smith"
- Search by case reference: "CS-2026-0042"
- Search by entity name for cross-referencing
- Results update in real-time as you type (with 300ms debounce)
---
## 6. Troubleshooting
| Issue | Resolution |
|-------|-----------|
| No results found | Try fewer or different keywords. Check spelling. |
| Missing expected results | The item may be in a different tenant or soft-deleted. |
| Search is slow | Large datasets may take a moment. Results are limited to top matches per source. |
---
## 7. Related SOPs
- Case Management SOP
- RAZOR Intelligence SOP
- SOP Bot SOP
