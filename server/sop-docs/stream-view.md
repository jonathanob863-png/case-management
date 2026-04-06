# Stream View — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Analysts and managers using the Kanban case board
**Tool Key:** stream_view
**SOP Type:** sop
**Estimated Minutes:** 20
---
## 1. Purpose
Stream View provides a Kanban-style board for visualising cases by their workflow stage. It enables drag-and-drop stage transitions, real-time filtering, and at-a-glance workload assessment.
---
## 2. Scope
Available to all authenticated users with access to the Cases module.
---
## 3. Accessing Stream View
1. Navigate to **Cases** from the sidebar.
2. Click the **Stream View** tab (next to Table View).
3. Select a **Service Type** from the dropdown to load the corresponding workflow columns.
---
## 4. Using the Board
### 4.1 Card Layout
Each case card displays:
- Case reference (e.g., CS-2026-0042)
- Case title
- Assigned analyst
- Priority badge (colour-coded)
- Due date indicator

### 4.2 Drag and Drop
- Drag a case card from one column to another to change its workflow stage.
- The system prompts for confirmation before applying the change.
- Stage transitions are logged in the audit trail.

### 4.3 Filtering
| Filter | Options |
|--------|---------|
| Analyst | Filter by assigned analyst |
| Region | EMEA, APAC, Americas |
| Priority | Low, Medium, High, Critical |
| Date range | Filter by due date or creation date |
---
## 5. Best Practices
- Review the board at the start of each shift to assess workload.
- Use the board during stand-up meetings for status updates.
- Keep cards moving — stale cards in early stages indicate bottlenecks.
---
## 6. Related SOPs
- Workflow Stages SOP
- Case Management SOP
