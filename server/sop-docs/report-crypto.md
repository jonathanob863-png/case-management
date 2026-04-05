# Crypto Report — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts producing Cryptocurrency Investigation Reports
**Tool Key:** crypto
**SOP Type:** sop
**Estimated Minutes:** 120

---

## 1. Purpose

A Crypto Report is a structured intelligence product used to investigate and document cryptocurrency-related activity associated with a subject, entity, or transaction. It covers wallet identification, transaction tracing, exchange attribution, and risk assessment for cryptocurrency holdings and movements. The Crypto Report is produced within TriveraCore using the Crypto Report module.

---

## 2. Scope

This SOP applies to all analysts responsible for producing Cryptocurrency Investigation Reports. It covers the end-to-end process from receiving a request through to delivering the completed report.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Analyst | Conduct cryptocurrency research and tracing. Complete all report sections. Document wallet addresses and transaction flows. Submit for review. |
| Senior Analyst / SME | Review and validate findings. Verify blockchain analysis. Advance workflow. |
| Manager / RTL | Approve reports with significant illicit activity findings. Oversee quality control. Authorise final delivery. |

---

## 4. When to Raise a Crypto Report

Raise a Crypto Report when:
- Cryptocurrency wallets or transactions have been identified in connection with a subject under investigation.
- A financial crime investigation involves cryptocurrency assets.
- A client requests a cryptocurrency-specific risk assessment.
- Blockchain analysis is required to trace the flow of funds.
- A due diligence assessment has identified cryptocurrency-related risk indicators.

Do not raise a Crypto Report for:
- General financial crime assessments without a cryptocurrency element (use FCR).
- Standard due diligence without cryptocurrency indicators (use DDRS).

---

## 5. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Subject name (individual or entity) | Yes | The person or organisation being assessed |
| Known wallet addresses | Recommended | Bitcoin, Ethereum, or other blockchain addresses |
| Blockchain(s) of interest | Yes | Bitcoin, Ethereum, Tron, etc. |
| Nature of suspected activity | Recommended | Fraud, money laundering, ransomware, darknet, etc. |
| Case reference | Yes (if linked) | From the Case Management System |
| GDPR lawful basis | Yes | Must be confirmed before starting |

---

## 6. Process Steps

### 6.1 Create a New Crypto Report

1. Navigate to the **Crypto Report** module from the sidebar menu.
2. Click the **+ New Report** button.
3. In the creation dialog, enter:
   - **Report Title** (required) — descriptive name for the investigation.
   - **Subject Name** — the individual or entity being assessed.
   - **Primary Blockchain** — the main blockchain being investigated.
4. Click **Create**. The system assigns a unique reference (e.g., CR-0001).

### 6.2 Complete Report Sections

The Crypto Report has multiple sections. Complete each section using the rich text editor with AI writing assistance:

**Section 1: Executive Summary**
Provide a concise overview of the cryptocurrency investigation including the subject, the nature of the activity, key findings (total value, number of wallets, illicit connections), and overall risk rating.

**Section 2: Subject Profile**
Document the subject's background with a focus on cryptocurrency activity: known wallet addresses, exchange accounts, cryptocurrency businesses or services operated, and any prior cryptocurrency-related investigations or regulatory actions.

**Section 3: Wallet Analysis**
For each identified wallet address, document:
- Blockchain and address.
- First and last transaction dates.
- Total received and total sent (in native currency and approximate fiat value).
- Current balance.
- Number of transactions.
- Funding sources (where the cryptocurrency came from).
- Destination addresses (where the cryptocurrency went).
- Any labels or attributions (exchange, service, known entity).

**Section 4: Transaction Flow Analysis**
Map the flow of cryptocurrency through the identified wallets:
- Trace the source of funds — where did the cryptocurrency originate?
- Trace the destination of funds — where did the cryptocurrency go?
- Identify any layering patterns (multiple hops, mixing services, chain-hopping).
- Identify any connections to known illicit addresses (darknet markets, ransomware, scams, sanctioned entities).
- Calculate the total value of cryptocurrency flows.

**Section 5: Exchange and Service Attribution**
Identify any cryptocurrency exchanges or services used:
- Centralised exchanges (Binance, Coinbase, Kraken, etc.).
- Decentralised exchanges (Uniswap, PancakeSwap, etc.).
- Mixing or tumbling services.
- Privacy coins or cross-chain bridges.
- Peer-to-peer platforms.
- Payment processors.

**Section 6: Risk Assessment**
Assess the cryptocurrency risk:
- Percentage of funds from high-risk sources.
- Connections to sanctioned or illicit addresses.
- Use of privacy-enhancing technologies (mixers, privacy coins).
- Jurisdictional risk of exchanges used.
- Overall cryptocurrency risk rating with justification.

**Section 7: Conclusions and Recommendations**
State conclusions about the cryptocurrency activity and provide recommendations: whether the activity is consistent with legitimate use, whether illicit activity indicators are present, recommended next steps (enhanced monitoring, law enforcement referral, asset freezing).

### 6.3 Using the AI Writing Assistant

Each section editor includes an AI writing assistant. Click the brain icon to access grammar check, spelling check, and sentence improvement tools.

### 6.4 Mark Sections as Complete

Click the checkbox next to each section header as you complete it.

### 6.5 Set the Risk Rating

| Rating | Criteria |
|--------|----------|
| Low | No illicit connections identified, activity consistent with legitimate use |
| Medium | Some high-risk indicators, limited exposure to illicit services |
| High | Significant illicit connections, use of mixing services, high-risk jurisdictions |
| Critical | Direct connections to sanctioned entities, darknet markets, or confirmed criminal activity |

---

## 7. Workflow and Review Process

The Crypto Report follows the standard case workflow: Requested, GDPR Confirmed, Assigned, Research, Analysis, Drafting, QC Review, Delivered.

### 7.1 Review Checklist

- All wallet addresses are documented with complete transaction summaries.
- Transaction flows are traced and mapped.
- Exchange and service attributions are identified.
- Connections to illicit addresses are documented with evidence.
- Risk assessment is structured and justified.
- All blockchain data is verifiable (transaction hashes, block numbers).
- Writing follows the style guide.

---

## 8. Delivery

1. Click the **Export PDF** button in the report toolbar.
2. The system generates a formatted PDF and uploads it to secure storage.
3. The requester receives a notification with a portal link to view and download the report.
4. The report status is updated to "Delivered" in the Case Management System.

Reports are delivered through the portal. They are not emailed directly.

---

## 9. Common Pitfalls

- Not documenting all identified wallet addresses — even addresses with small balances may be significant.
- Failing to trace funds beyond the first hop — layering often involves multiple transactions.
- Not checking wallet addresses against sanctions lists — OFAC includes cryptocurrency addresses on its SDN list.
- Confusing correlation with causation — a wallet receiving funds from an exchange does not mean the exchange is complicit.
- Not converting cryptocurrency values to fiat — decision-makers need to understand the scale in familiar currency.

---

## 10. Related Documents

- SOP: Financial Crime Report (FCR)
- SOP: Investigation Report (IR)
- SOP: Case Management
- Guide: Writing Style and Language Standards

---

## 11. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
