# Crypto Report (CR) — Standard Operating Procedure & Working Instructions

**Version:** 2.0  
**Owner:** Security Operations — Digital Assets Intelligence Team  
**Last Reviewed:** Q1 2026  
**Classification:** Confidential  
**Applies To:** All analysts producing Crypto / Blockchain Investigation Reports

---

## 1. Purpose

A Crypto Report (CR) is a specialised intelligence product that traces, analyses, and documents cryptocurrency transactions and blockchain activity. It is used to identify the flow of digital assets, attribute wallet addresses to known entities, identify illicit activity, and support financial crime investigations, due diligence, and regulatory compliance.

---

## 2. When to Raise a Crypto Report

Raise a CR when:
- A subject is suspected of using cryptocurrency for illicit purposes
- A Financial Crime Report (FCR) involves cryptocurrency transactions
- A wallet address or transaction hash has been identified in an investigation
- A client requires a blockchain tracing report for legal or compliance purposes
- A cryptocurrency exchange or custodian has provided transaction data for investigation
- Ransomware, fraud, or darknet market activity involving cryptocurrency has been identified

---

## 3. Required Information Before Starting

| Field | Required | Notes |
|-------|----------|-------|
| Case reference number | ✅ | Must be linked to an active CMS case or FCR |
| Wallet address(es) | ✅ | Starting point for blockchain tracing |
| Blockchain / network | ✅ | Bitcoin, Ethereum, Tron, etc. |
| Transaction hash(es) | Recommended | For specific transaction tracing |
| Subject name (if known) | Recommended | For attribution analysis |
| Date range | Recommended | Focus the tracing scope |
| Requester name & purpose | ✅ | For GDPR and legal basis documentation |
| Senior reviewer | ✅ | Must be assigned before starting |

---

## 4. Step-by-Step Completion Guide

### Step 1 — Open the Report
1. Navigate to **Reports Dashboard → New Report → Crypto Report (CR)**.
2. Link to the relevant CMS case or FCR.
3. Enter all known wallet addresses and transaction hashes.
4. Select the blockchain network(s) involved.
5. Set classification to **Confidential** minimum.
6. Assign the Senior Reviewer.

### Step 2 — Initial Wallet Assessment
1. For each wallet address:
   - Record the wallet address in full
   - Identify the blockchain network
   - Note the wallet creation date (first transaction)
   - Record the current balance
   - Note the total transaction volume (in and out)
   - Note the number of transactions
2. Check the wallet against known illicit wallet databases (Chainalysis, Elliptic, or equivalent).
3. Note any risk flags: darknet market association, mixer/tumbler use, sanctions exposure.

### Step 3 — Transaction Tracing
1. Export the full transaction history for each wallet.
2. For each significant transaction record:
   - Transaction hash
   - Date and time (UTC)
   - Sending wallet address
   - Receiving wallet address
   - Amount and cryptocurrency
   - USD equivalent at time of transaction
   - Block number and confirmation count
3. Identify the direction of funds: **incoming** (deposits) and **outgoing** (withdrawals).
4. Trace the source of funds: follow the money backwards to identify the origin.
5. Trace the destination of funds: follow the money forwards to identify where it went.
6. Flag any transactions involving:
   - Known exchange deposit addresses
   - Mixer or tumbler services
   - Darknet market addresses
   - Sanctioned entities or wallets
   - High-risk jurisdictions

### Step 4 — Blockchain Network Analysis
1. Map the transaction network: identify all wallets that have transacted with the subject wallet.
2. Identify clusters of wallets that appear to be controlled by the same entity (common input ownership heuristic).
3. Note any patterns: structuring (breaking large amounts into smaller transactions), layering (multiple hops to obscure origin), or consolidation.
4. Identify any cross-chain activity (funds moved between different blockchains via bridges or wrapped tokens).

### Step 5 — Exchange & Custodian Attribution
1. Identify any transactions to or from known cryptocurrency exchanges.
2. Note the exchange name, deposit/withdrawal address, and transaction details.
3. If the subject has accounts at identified exchanges, note this for potential legal process (subpoena, court order, voluntary disclosure request).
4. Do not contact exchanges directly without authorisation from Legal.

### Step 6 — Sanctions & Watchlist Check
1. Check all identified wallet addresses against:
   - OFAC SDN List (cryptocurrency addresses)
   - EU Consolidated Sanctions List
   - HM Treasury Financial Sanctions List
   - UN Consolidated Sanctions List
2. Check any identified exchange accounts against the same lists.
3. If a sanctions hit is confirmed, **stop immediately** and escalate to Compliance and Legal.

### Step 7 — Illicit Activity Assessment
1. Assess whether the blockchain activity is consistent with:
   - Money laundering (placement, layering, integration)
   - Fraud (romance scam, investment fraud, phishing)
   - Ransomware payment
   - Darknet market activity
   - Sanctions evasion
   - Other financial crime
2. Note the evidence supporting each assessment.
3. Calculate the total value of suspected illicit transactions.

### Step 8 — AI Section Writer
1. Use **Generate with AI** to produce a structured draft for each section.
2. **Critically review all AI-generated content** — crypto reports may be used in legal proceedings.
3. Every factual claim must be supported by blockchain evidence (transaction hashes, block explorers).
4. Do not include any AI-generated content that cannot be verified.

### Step 9 — Risk Rating
| Rating | Criteria |
|--------|----------|
| **Low** | Cryptocurrency activity present but no illicit indicators. Standard monitoring recommended. |
| **Medium** | Some illicit indicators (mixer use, high-risk exchange). Enhanced monitoring required. |
| **High** | Strong illicit indicators, darknet market exposure, or sanctions proximity. Escalate to FCR. |
| **Critical** | Confirmed sanctions hit, confirmed illicit activity, or significant financial crime. Immediate escalation. |

### Step 10 — Conclusions & Recommendations
1. Summarise the key blockchain findings.
2. State the overall risk rating with justification.
3. Provide specific recommendations:
   - Account closure or restriction
   - SAR filing (coordinate with FCR if applicable)
   - Law enforcement referral
   - Legal process to obtain exchange KYC data
   - Enhanced monitoring of identified wallets

---

## 5. Required Fields Checklist

- [ ] Case reference number linked
- [ ] All wallet addresses recorded and assessed
- [ ] Blockchain network(s) identified
- [ ] Full transaction history exported and reviewed
- [ ] Source of funds traced
- [ ] Destination of funds traced
- [ ] Transaction network mapped
- [ ] Sanctions and watchlist checks completed
- [ ] Exchange attribution identified
- [ ] Illicit activity assessment completed
- [ ] Total value of suspicious transactions calculated
- [ ] Risk rating assigned with justification
- [ ] Conclusions and recommendations written
- [ ] All blockchain evidence cited (transaction hashes, block explorer links)
- [ ] Classification assigned (minimum Confidential)
- [ ] Analyst name and date recorded
- [ ] Senior Reviewer assigned

---

## 6. Quality Assurance

### 6.1 Self-Review
- Every transaction cited must have a verifiable transaction hash
- Risk rating must be consistent with the findings
- Sanctions check must be documented with date and result

### 6.2 Senior Review (Mandatory for all CRs)
- Senior Reviewer verifies blockchain evidence
- Confirms risk rating is appropriate
- Reviews recommendations
- Signs off before distribution

### 6.3 Compliance Review (Required for High and Critical)
All High and Critical CRs must be reviewed by Compliance before any external action.

---

## 7. Tools & Resources

| Tool | Purpose |
|------|---------|
| Blockchain explorers (Etherscan, Blockchain.com, Tronscan) | Transaction verification |
| Chainalysis / Elliptic | Wallet risk scoring and attribution |
| OFAC SDN List (crypto addresses) | Sanctions screening |
| Monitoring Searches (portal) | OSINT on wallet addresses and subjects |
| Crypto Report tool (portal) | Automated blockchain search integration |

---

## 8. GDPR Compliance

- **Lawful Basis:** Crypto investigations typically rely on legal obligation (AML legislation) or legitimate interests. Document the basis.
- **Pseudonymous Data:** Blockchain addresses are pseudonymous, not anonymous. When linked to an identified individual, full GDPR obligations apply.
- **Data Minimisation:** Include only blockchain data relevant to the investigation.
- **Retention:** CRs retained for 7 years, then securely deleted.
- **Subject Rights:** CRs are typically exempt from subject access requests under AML legislation. Escalate any requests to Legal and DPO immediately.

---

## 9. Escalation Paths

| Situation | Action |
|-----------|--------|
| Confirmed sanctions hit on wallet | Stop immediately. Escalate to Compliance and Legal. |
| Ransomware payment identified | Escalate to Legal and consider law enforcement referral |
| Darknet market activity confirmed | Escalate to Senior Analyst and Compliance |
| Law enforcement referral required | Obtain Legal and Director approval before any referral |
| Exchange KYC data required | Obtain Legal approval before any legal process request |

---

## 10. Turnaround Times & SLAs

| Priority | SLA |
|----------|-----|
| Standard | 5 business days |
| Urgent | 2 business days (requires line manager approval) |
| Legal deadline | As directed by Legal |

---

## 11. Related Documents

- Financial Crime Report (FCR) SOP
- Investigation Report (IR) SOP
- Due Diligence Report (DDRS) SOP
- SAR Filing Procedure
- Tipping-Off Policy
- AML Policy
- Sanctions Screening Policy
- GDPR Data Processing Register

---

*For queries about this SOP, contact the Security Operations team.*
