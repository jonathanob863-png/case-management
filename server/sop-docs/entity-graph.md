# Entity Graph — Standard Operating Procedure
**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** Analysts conducting entity relationship analysis
**Tool Key:** entity_graph
**SOP Type:** sop
**Estimated Minutes:** 35
---
## 1. Purpose
The Entity Graph provides visual relationship mapping between entities, enabling network analysis, link charts, entity connection discovery, and risk propagation visualisation.
---
## 2. Scope
Available to all analysts working on cases that involve multiple related entities.
---
## 3. Key Concepts
| Concept | Description |
|---------|-------------|
| Node | An entity (person, company, address, etc.) represented as a circle on the graph |
| Edge | A relationship between two nodes (ownership, directorship, family, etc.) |
| Cluster | A group of closely connected nodes |
| Risk Score | Aggregate risk calculated from connected entities |
---
## 4. Building an Entity Graph
### 4.1 From a Case
1. Open a case and navigate to the **Entity Graph** tab.
2. The system auto-populates nodes from case subjects and related entities.
3. Click **+ Add Entity** to add additional nodes.
4. Draw connections by clicking one node then another.
5. Select the relationship type from the dropdown.

### 4.2 Standalone Graph
1. Navigate to **Entity Graph** from the sidebar.
2. Click **+ New Graph**.
3. Add entities manually or import from the Entity Register.
4. Build relationships between nodes.
---
## 5. Relationship Types
| Type | Description |
|------|-------------|
| Ownership | Shareholding or beneficial ownership |
| Directorship | Board or officer position |
| Family | Family relationship (spouse, parent, sibling) |
| Business Associate | Professional relationship |
| Financial | Financial transaction or account linkage |
| Address | Shared address or registered office |
---
## 6. Risk Propagation
- High-risk entities propagate risk to connected nodes.
- The propagation strength decreases with each degree of separation.
- Risk scores are colour-coded: green (low), amber (medium), red (high).
---
## 7. Exporting
- Export the graph as a PNG image for reports.
- Export the data as CSV for further analysis.
- Include the graph in case reports via the report template engine.
---
## 8. Related SOPs
- Entity Register SOP
- Case Management SOP
