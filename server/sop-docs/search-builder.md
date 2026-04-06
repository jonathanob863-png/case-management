# Search Builder — Standard Operating Procedure

**Version:** 1.0  
**Effective Date:** April 2026  
**Owner:** Operations Manager  
**Review Cycle:** Quarterly

---

## 1. Purpose

The Search Builder automates the creation and tracking of required research searches for each case. It generates pre-configured search URLs based on the product template, tracks completion status, and ensures all required sources are checked before a report is submitted.

## 2. Scope

Applicable to all analysts conducting open source research, monitoring services, and screening activities.

## 3. How Search Configurations Are Created

Search Builder configurations are created automatically in two ways:

1. **Auto-created from Report Template Launch** — when an analyst clicks "Launch Template" on a monitoring or screening case, the system reads the template's `searchRequirements` field and generates a search set
2. **Manually created** — an analyst can click "Search Builder" on any case to create a custom search configuration

## 4. Search Set Structure

Each search configuration contains:

| Field | Description |
|-------|-------------|
| Case Reference | Links back to the parent case |
| Subject Name | The individual or entity being researched |
| Subject Type | Individual, Company, or Organisation |
| Product Name | The service product driving the search requirements |
| Search Sets | Array of required searches with URLs and status |
| Total Searches | Count of required searches |
| Completed Searches | Count of finished searches |
| Status | Pending, In Progress, Completed |

## 5. Conducting Searches

1. Navigate to the Search Builder for your case (via Analyst Queue or Operations → Search Builder)
2. Each search row shows:
   - **Search Name** (e.g., Google, LinkedIn, Companies House, Sanctions)
   - **Pre-built URL** with the subject name already populated
   - **Status** checkbox
   - **Result** field for recording findings
   - **Notes** field for additional context
3. Click the search name to open it in a new browser tab
4. Record your findings in the Result field
5. Mark the search as complete

## 6. Default Search Sets

When no template-specific search requirements exist, the system generates a default set:

- Google
- Bing
- LinkedIn
- Twitter/X
- Companies House
- Sanctions (OFAC)
- Adverse Media
- Social Media (aggregated)

## 7. Template-Specific Searches

Each product template can define custom search requirements. Common configurations:

| Product Type | Typical Searches |
|-------------|-----------------|
| ORP | Google, LinkedIn, Companies House, Court Records, Adverse Media, Social Media |
| Due Diligence | Google, Bing, LinkedIn, OpenCorporates, Sanctions, PEP, Adverse Media, Offshore Leaks |
| Monitoring | Google Alerts, RSS Feeds, Social Media Monitoring, Adverse Media Alerts |
| FinCrime | Sanctions, PEP, Adverse Media, OpenCorporates, Offshore Leaks, SEC/FCA |
| Crypto | Blockchain Explorer, Dark Web, Data Breaches, IP Lookup |

## 8. Completion and Reporting

- When all searches are marked complete, the configuration status automatically updates to "Completed"
- Search results feed into the associated report sections
- Incomplete search configurations will flag during report review

## 9. Cross-Browser Functionality

All search URLs are designed to work across different browsers. Searches can be conducted from any device with internet access, making the Search Builder portable and platform-independent.

## 10. Related Documents

- [Analyst Queue SOP](analyst-queue.md)
- [Report Templates SOP](report-templates.md)
- [Monitoring Searches SOP](monitoring-searches.md)
- [RAZOR Intelligence SOP](razor-intelligence.md)
