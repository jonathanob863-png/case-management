# Cost ScoreCard Dashboard — Standard Operating Procedure

**Version:** 1.0  
**Effective Date:** April 2026  
**Owner:** Operations Manager  
**Review Cycle:** Quarterly

---

## 1. Purpose

The Cost ScoreCard Dashboard provides real-time cost-per-product analysis across all regions, enabling leadership to track operational efficiency, compare regional performance, and prepare Quarterly Business Review (QBR) packs. All data is automatically calculated from completed cases — no manual entry is required.

## 2. Scope

Applicable to operations managers, team leads, finance stakeholders, and senior leadership who require visibility into service delivery costs and performance metrics.

## 3. Data Sources

The ScoreCard pulls data automatically from:

| Source | Data |
|--------|------|
| **Cases** | Completed cases with hours, product type, region, and completion dates |
| **Team Members** | Analyst hourly rates by region |
| **Case Templates** | Product type classification and projected hours |

No manual data entry is required. Metrics update automatically as cases are completed through the review workflow.

## 4. Dashboard Tabs

### 4.1 Overview Tab

Displays per-region KPI cards with:
- Total products completed this week
- Week-over-week change percentage
- Breakdown by pillar (Intel, Protective Intel, Investigations)
- Monitoring service counts
- High-priority completion metrics

### 4.2 Cost Analysis Tab

Shows cost-per-product breakdown by region:

| Column | Calculation |
|--------|-------------|
| Product | Service product name from case template |
| Count | Number of completed cases for this product |
| Avg AHC | Average Actual Hours to Complete |
| Avg Rate | Average analyst hourly rate for this product |
| Cost per Product | Avg AHC × Avg Rate |
| Total Cost | Cost per Product × Count |

Regional cost tiles show total cost, total hours, and average cost per case for each region.

### 4.3 Pillars Tab

Breaks down metrics by operational pillar:
- **Intelligence** — threat assessment, monitoring, open source research
- **Protective Intelligence** — executive protection, travel security
- **Investigations** — due diligence, fraud, compliance investigations

### 4.4 Trends Tab

12-week rolling charts showing:
- Weekly completion counts by region
- Weekly hours logged by region
- Trend lines for identifying capacity issues

### 4.5 QBR Tab

Monthly aggregated data for Quarterly Business Reviews:
- Product-level cost breakdown with regional splits
- Team cost analysis
- Month-over-month comparisons
- Exportable data for presentation packs

## 5. Cost Calculation Logic

| Product Code | Calculation Method |
|-------------|-------------------|
| PT (Potential Threat) | All services in PT template — avg AHC × avg analyst rate |
| PII | All services across PII templates — avg AHC × avg hourly rate |
| ORP | All services in ORP Cadence template — avg AHC × avg hourly rate |
| DOI | All services in DOI template — avg AHC × avg hourly rate |
| Online Inv | All services in Online Investigation template — avg AHC × avg hourly rate |
| 360 Mon | All 360 services — total cost × number of supported program members per region |
| Intel Mon | All services in Intel Monitoring template — avg AHC × hourly analyst rate |
| IR | All services in IR template — avg AHC × avg hourly rate |

## 6. Regional Structure

The dashboard supports four regions:

- **AMER** — Americas
- **LATAM** — Latin America
- **EMEA** — Europe, Middle East, and Africa
- **APAC** — Asia Pacific

Each region's metrics are calculated independently and aggregated for global totals.

## 7. Targets and Variance

Managers can set weekly targets for key metrics:
1. Navigate to the ScoreCard dashboard
2. Targets are stored per metric, per region
3. Variance indicators show performance against targets (green = on/above target, red = below)

## 8. Export and Reporting

- Click **Export** to download the current view as CSV
- QBR data can be exported for presentation preparation
- Weekly ScoreCard data feeds into the Automated Report Builder for weekly ops reports

## 9. Related Documents

- [Review Workflow SOP](review-workflow.md)
- [Analyst Workflow SOP](analyst-workflow.md)
- [Hours Capacity SOP](hours-capacity.md)
- [Automated Reports SOP](automated-reports.md)
