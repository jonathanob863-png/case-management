# Supply Chain & Cargo Theft Investigations — Standard Operating Procedure

## 1. Purpose

This SOP defines the procedures for managing cargo theft, freight fraud, warehouse theft, and supply chain security investigations within TriveraCore. It covers case intake, investigation methodology, evidence handling, recovery tracking, and reporting.

## 2. Scope

Applies to all supply chain security investigations including cargo theft, hijacking, pilferage, freight fraud, counterfeit goods, diversion/misrouting, internal theft, and organised crime affecting supply chains.

## 3. Roles & Responsibilities

| Role | Responsibilities |
|------|-----------------|
| Analyst | Conduct investigations, document evidence, interview witnesses, perform OSINT research |
| Senior Analyst | Review findings, approve investigation plans, manage complex cases |
| Manager | Assign cases, monitor SLAs, liaise with law enforcement, approve reports |
| Admin | Configure search templates, manage team assignments, oversee compliance |

## 4. Case Intake Procedure

1. Navigate to **Supply Chain Investigations** from the sidebar under Compliance
2. Click **New Investigation** to open the case creation form
3. Complete all required fields:
   - **Title**: Descriptive case title (e.g., "Cargo theft on I-95 — electronics shipment")
   - **Incident Type**: Select from Cargo Theft, Warehouse Theft, Freight Fraud, etc.
   - **Severity**: Low / Medium / High / Critical
   - **Region**: AMER / LATAM / EMEA / APAC
   - **Incident Date**: Date the incident occurred or was discovered
   - **Incident Location**: Physical address or GPS coordinates
   - **Route Origin / Destination**: Shipping route details
   - **Carrier Name**: Name of the carrier or freight broker
   - **Estimated Value**: Dollar value of goods at risk
   - **Goods Description**: Detailed description of cargo
4. Click **Create Investigation** — the system auto-generates a case reference number (SC-YYYYMMDD-XXXX)

## 5. Investigation Methodology — The 5 W's Framework

Each case includes a structured 5 W's tab for systematic investigation documentation:

### Who — Persons Involved
Document all persons of interest: suspects, witnesses, drivers, warehouse staff, security personnel, law enforcement contacts, and insurance adjusters.

### What — What Happened
Detailed description of the incident including modus operandi, sequence of events, security measures that were bypassed, and any known patterns.

### When — Timeline
Chronological timeline: when goods were loaded, last known GPS ping, when theft was discovered, when reported, and all subsequent investigation milestones.

### Where — Location Details
Specific locations: loading dock, rest stop, warehouse, route segment, GPS coordinates, CCTV coverage areas, and any known theft hotspots in the area.

### Why — Motivation / Root Cause
Suspected motivation, security gaps exploited, insider knowledge indicators, opportunity factors, and any links to organised crime networks.

## 6. Evidence Management

### Evidence Log
- Document all evidence collected: CCTV footage, GPS tracking data, photographs, shipping documents, bills of lading, delivery receipts, and physical evidence
- Include date/time of collection, collector name, and storage location
- Tag evidence with case reference number

### Chain of Custody
- Record every transfer of evidence between persons
- Include: date/time, from whom, to whom, reason for transfer, condition of evidence
- Maintain unbroken chain for court admissibility

## 7. Search Templates

The platform provides pre-built OSINT search templates for supply chain investigations:

| Template | Purpose |
|----------|---------|
| Cargo Theft Intelligence | NICB, FreightWatch, CargoNet databases |
| Carrier Due Diligence | FMCSA SAFER, MC/DOT verification, insurance checks |
| Warehouse & Facility | Property records, business registration, building permits |
| Route Analysis | DOT road conditions, crime statistics, theft hotspot mapping |
| Insurance Fraud | NICB, state insurance databases, claims history |
| Counterfeit Detection | Customs databases, trademark registries, product authentication |
| Organised Crime | FinCEN, OFAC, Interpol, Europol databases |
| Vehicle & Fleet | VIN checks, fleet registration, GPS tracking providers |

Enter a search term (company name, tracking number, location) and click any search button to open the relevant database in a new tab.

## 8. AI-Powered Tools

### Investigation Plan Generator
- Open a case and navigate to the **AI Tools** tab
- Click **Generate Investigation Plan** to receive a structured plan covering:
  - Evidence collection priorities
  - Interview schedule
  - OSINT research tasks
  - Recovery actions
  - Law enforcement coordination steps

### Findings Report Generator
- After documenting the 5 W's and evidence, click **Generate Findings**
- Produces executive-ready findings with:
  - Root cause analysis
  - Loss assessment
  - Recovery recommendations
  - Prevention measures

## 9. Recovery & Loss Tracking

Each case tracks four financial metrics:
- **Estimated Value**: Initial estimated value of goods
- **Actual Loss**: Confirmed loss after investigation
- **Recovered Value**: Value of goods or funds recovered
- **Insurance Claim**: Amount claimed from insurance

The Dashboard tab aggregates these metrics across all cases by region and incident type.

## 10. Law Enforcement Coordination

- Record **Law Enforcement Reference** numbers in the case overview
- Document **Police Report Numbers** for cross-referencing
- Use the Evidence tab to maintain court-admissible chain of custody records
- Export case files for law enforcement sharing via the case detail view

## 11. Reporting & Metrics

The Dashboard tab provides:
- Total case count with active/closed breakdown
- Estimated losses vs recovered values
- Regional distribution of incidents
- Incident type breakdown
- Recovery rate tracking

## 12. Data Flow

Supply chain investigation data automatically flows into:
- **Cost ScoreCard**: Investigation costs tracked per region
- **Case Stream**: Real-time updates visible to the team
- **Executive Summary**: Aggregated metrics for leadership reporting
- **Weekly/Monthly Reports**: Included in operational reporting

## 13. Escalation Procedures

| Severity | Response Time | Escalation |
|----------|--------------|------------|
| Low | 48 hours | Standard investigation |
| Medium | 24 hours | Senior analyst review |
| High | 4 hours | Manager notification + law enforcement liaison |
| Critical | 1 hour | Immediate manager + executive notification |

## 14. Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-04-04 | System | Initial SOP creation |
