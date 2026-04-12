import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error("Missing DATABASE_URL"); process.exit(1); }

const FINCRIME_REPORTS = [
  {
    reportRef: "FC-2026-001",
    caseName: "Apex Holdings — Layered Wire Transfers",
    subjectName: "Apex Holdings Ltd",
    subjectType: "Entity",
    investigator: "Sarah Chen",
    region: "EMEA",
    category: "Money Laundering",
    riskRating: "High",
    workflowStatus: "sme_review",
    isHighPriority: true,
    execSummary: "Apex Holdings Ltd, a UK-registered shell company, has been identified as a conduit for layered wire transfers totalling approximately $4.2M over 18 months. Funds originated from multiple high-risk jurisdictions (UAE, Cyprus, BVI) and were rapidly moved through a network of 7 intermediary accounts before consolidating in a Swiss private bank. The transaction pattern exhibits classic layering typologies including rapid fund movement, round-tripping, and structuring below reporting thresholds.",
    subjectEntityOverview: "Apex Holdings Ltd was incorporated in England & Wales in 2023 (Company No. 14892301). The sole director is Dmitri Volkov, a Russian national with a correspondence address in Nicosia, Cyprus. The company's stated business activity is 'management consultancy' but has no visible employees, website, or operational presence. UBO analysis reveals a complex ownership chain through BVI and Cayman entities.",
    transactionTimeline: "**Phase 1 (Jan–Mar 2025):** Initial deposits of $1.1M from three UAE-based companies via SWIFT transfers. All three source entities share a registered agent in Dubai.\n\n**Phase 2 (Apr–Jul 2025):** Funds split across 4 UK intermediary accounts, each receiving between $200K–$350K. Transfers executed within 24–48 hours of receipt.\n\n**Phase 3 (Aug–Nov 2025):** Consolidated transfers to Credit Suisse Geneva account held by Apex Consulting AG (Swiss entity with matching UBO). Total outflow: $3.8M after fees.",
    sourceOfFundsAnalysis: "The declared source of funds is 'consulting fees' from the three UAE entities. However, none of these entities have verifiable business operations. Two are less than 12 months old. The third was recently struck off the Dubai registry. No invoices, contracts, or service agreements have been produced despite multiple requests.",
    findingsTypologies: "**Typology Match:** ML-003 (Trade-Based Layering), ML-007 (Shell Company Network)\n\n**Key Findings:**\n1. Classic layering through multiple jurisdictions with no commercial rationale\n2. Shell company network with opaque UBO structure\n3. Rapid fund movement inconsistent with legitimate consulting\n4. Source entities lack operational substance\n5. Round-tripping pattern between UK and Swiss entities with matching beneficial ownership",
    recommendations: "1. File Suspicious Activity Report (SAR) with NCA citing ML indicators\n2. Escalate to MLRO for enhanced due diligence on all connected entities\n3. Freeze remaining account balances pending investigation\n4. Request mutual legal assistance from Swiss authorities regarding Geneva account\n5. Cross-reference Dmitri Volkov against PEP and sanctions databases",
    doneExecSummary: true,
    doneSubjectOverview: true,
    doneTransactionTimeline: true,
    doneSourceOfFunds: true,
    doneFindingsTypologies: true,
    doneRecommendations: true,
  },
  {
    reportRef: "FC-2026-002",
    caseName: "Rivera Import/Export — Trade-Based ML",
    subjectName: "Carlos Rivera",
    subjectType: "Individual",
    investigator: "James Mitchell",
    region: "LATAM",
    category: "Money Laundering",
    riskRating: "Critical",
    workflowStatus: "analyst_draft",
    isHighPriority: true,
    execSummary: "Carlos Rivera, operating through Rivera Import/Export S.A. (Panama), is suspected of trade-based money laundering involving over-invoiced textile shipments between Colombia and Panama. Discrepancies between declared customs values and market prices suggest approximately $6.8M in illicit value transfer over 24 months. The scheme leverages free trade zone exemptions and correspondent banking relationships.",
    subjectEntityOverview: "Carlos Rivera (DOB: 1978-03-15) is a Panamanian national with dual Colombian citizenship. He is the sole owner and director of Rivera Import/Export S.A., registered in the Colón Free Trade Zone since 2019. The company imports textiles from Medellín-based suppliers and re-exports to Caribbean markets.",
    doneExecSummary: true,
    doneSubjectOverview: true,
  },
  {
    reportRef: "FC-2026-003",
    caseName: "Greenfield Capital — Insider Trading Ring",
    subjectName: "Greenfield Capital Partners",
    subjectType: "Entity",
    investigator: "Priya Sharma",
    region: "APAC",
    category: "Insider Trading",
    riskRating: "High",
    workflowStatus: "finalized",
    isHighPriority: false,
    execSummary: "Investigation into Greenfield Capital Partners (Singapore) revealed a coordinated insider trading ring involving three portfolio managers who traded ahead of material non-public information obtained from a compliance officer at a major Singaporean bank. Profits estimated at SGD 2.3M across 14 trades over 8 months. Pattern analysis shows trades consistently placed 1–3 days before public announcements.",
    subjectEntityOverview: "Greenfield Capital Partners Pte Ltd is a Singapore-registered fund management company (UEN: 202012345K) with AUM of approximately SGD 450M. The firm manages three equity funds focused on ASEAN markets.",
    transactionTimeline: "14 suspicious trades identified between March 2025 and October 2025, all in SGX-listed securities. Each trade preceded a material announcement (earnings, M&A, regulatory action) by 1–3 business days. Average return per trade: 12.4%, significantly above market benchmark.",
    findingsTypologies: "**Typology Match:** IT-001 (Front-Running), IT-004 (Information Leakage Network)\n\n**Key Findings:**\n1. Statistical impossibility of consistent pre-announcement trading (p < 0.001)\n2. Communication records show encrypted messaging between subjects and bank compliance officer\n3. Profits laundered through personal accounts at three different banks\n4. Pattern consistent with organised insider trading ring rather than individual opportunism",
    recommendations: "1. Refer to MAS Enforcement Division under Securities and Futures Act\n2. Coordinate with SGX surveillance team for trading halt consideration\n3. Preserve all electronic communications and trading records\n4. Consider parallel civil recovery action for disgorgement of profits",
    doneExecSummary: true,
    doneSubjectOverview: true,
    doneTransactionTimeline: true,
    doneFindingsTypologies: true,
    doneRecommendations: true,
  },
];

const CRYPTO_REPORTS = [
  {
    reportRef: "CR-2026-001",
    caseName: "DarkVault Ransomware — BTC Tracing",
    walletAddress: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
    blockchain: "Bitcoin",
    investigator: "Alex Novak",
    category: "Ransomware",
    riskScore: 92,
    riskRating: "Critical",
    workflowStatus: "sme_review",
    isHighPriority: true,
    execSummary: "Tracing investigation into Bitcoin wallet bc1qxy2k...0wlh linked to the DarkVault ransomware group. This wallet received 47.3 BTC ($3.1M at time of receipt) in ransom payments from 12 identified victims across healthcare and financial services sectors. Funds were subsequently split through a peel chain of 23 intermediate wallets before consolidating at a known exchange deposit address on Binance.",
    walletProfile: "**Primary Wallet:** bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh\n- First seen: 2025-06-14\n- Total received: 47.3 BTC\n- Total sent: 47.28 BTC\n- Current balance: 0.02 BTC\n- Transaction count: 89\n- Cluster size: 23 addresses (peel chain)\n- Risk labels: Ransomware, Darknet, Mixer\n\nThe wallet exhibits typical ransomware collection patterns: multiple small-to-medium inflows from victim wallets, followed by rapid outflows through a peel chain designed to obscure the trail.",
    transactionGraphAnalysis: "**Hop 1:** Primary wallet → 5 intermediate wallets (equal splits of ~9.4 BTC each)\n**Hop 2:** Each intermediate wallet → 2-3 sub-wallets via peel chain\n**Hop 3:** Sub-wallets → Wasabi Wallet CoinJoin (detected via equal-output pattern)\n**Hop 4:** Post-mix outputs → Binance hot wallet deposit addresses\n\nTotal hops from victim to exchange: 4-6. Time from receipt to exchange deposit: 48-72 hours.",
    mixerTumblerDetection: "CoinJoin activity detected at Hop 3 using Wasabi Wallet. Identified by:\n1. Equal-output transaction pattern (0.1 BTC denominations)\n2. Known Wasabi coordinator address participation\n3. Timing analysis showing batch processing every 4 hours\n\nDespite mixing, 68% of funds were successfully traced through the CoinJoin using amount correlation and timing analysis.",
    riskScoringRationale: "Risk Score: 92/100 (Critical)\n- Direct ransomware association: +40\n- Mixer/tumbler usage: +20\n- Multiple darknet interactions: +15\n- Rapid fund movement pattern: +10\n- Exchange deposit (potential cash-out): +7",
    findingsReferral: "1. Submit blockchain intelligence package to FBI IC3 and Europol EC3\n2. Request Binance freeze on identified deposit addresses via law enforcement portal\n3. Coordinate with victim organisations for formal complaints\n4. Flag all 23 cluster addresses in Chainalysis Reactor for ongoing monitoring",
    doneExecSummary: true,
    doneWalletProfile: true,
    doneTransactionGraph: true,
    doneMixerDetection: true,
    doneRiskScoring: true,
    doneFindingsReferral: true,
  },
  {
    reportRef: "CR-2026-002",
    caseName: "PhishSwap DEX Exploit — ETH Tracing",
    walletAddress: "0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18",
    blockchain: "Ethereum",
    investigator: "Maria Santos",
    category: "Stolen Funds",
    riskScore: 85,
    riskRating: "High",
    workflowStatus: "analyst_draft",
    isHighPriority: true,
    execSummary: "Investigation into Ethereum wallet 0x742d35...2bD18 which received approximately 1,200 ETH ($3.6M) from the PhishSwap DEX exploit on 2025-11-02. The attacker exploited a reentrancy vulnerability in the liquidity pool contract. Funds were subsequently bridged to Arbitrum and Polygon before partial conversion to USDT via multiple DEX aggregators.",
    walletProfile: "**Primary Wallet:** 0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18\n- First seen: 2025-11-02 (day of exploit)\n- Chain: Ethereum mainnet\n- Total received: 1,247.8 ETH + 450K USDC\n- Funded by: Tornado Cash (initial gas)\n- Risk labels: Exploit, Bridge User, Tornado Cash",
    doneExecSummary: true,
    doneWalletProfile: true,
  },
  {
    reportRef: "CR-2026-003",
    caseName: "SilkRoad 2.0 Vendor — Multi-Chain Analysis",
    walletAddress: "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7",
    blockchain: "Tron",
    investigator: "Alex Novak",
    category: "Darknet Market",
    riskScore: 78,
    riskRating: "High",
    workflowStatus: "finalized",
    isHighPriority: false,
    execSummary: "Multi-chain investigation into Tron wallet TLa2f6V...YjU7 linked to a high-volume vendor on SilkRoad 2.0 darknet marketplace. The vendor, operating under the alias 'PharmKing', processed approximately $890K in USDT-TRC20 payments over 6 months. Cross-chain analysis revealed additional BTC and ETH wallets controlled by the same entity, bringing total estimated proceeds to $1.4M.",
    walletProfile: "**Primary Wallet:** TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7\n- Chain: Tron (TRC-20)\n- Primary asset: USDT\n- Total received: 891,240 USDT\n- Transaction count: 2,847\n- Average transaction: $313 USDT\n- Pattern: High-frequency, low-value (consistent with retail darknet sales)",
    transactionGraphAnalysis: "Vendor receives USDT from marketplace escrow contract → splits to 3 consolidation wallets → converts to TRX → bridges to BSC → swaps to BNB → deposits at KuCoin.\n\nCross-chain links identified:\n- BTC: bc1q9h5...3kf (128 transactions, 4.2 BTC)\n- ETH: 0x8f3a...91d (67 transactions, 89 ETH)\n\nAll three chains show correlated activity timing (within 2-hour windows).",
    findingsReferral: "1. Submit to DEA and Europol Darknet Team\n2. Request KuCoin account freeze via law enforcement channel\n3. Flag all identified cross-chain addresses for monitoring\n4. Coordinate with Tron Foundation for address labelling",
    doneExecSummary: true,
    doneWalletProfile: true,
    doneTransactionGraph: true,
    doneFindingsReferral: true,
  },
];

async function seed() {
  const conn = await mysql.createConnection(DATABASE_URL);
  console.log("Connected to database");

  // Seed FinCrime reports
  for (const r of FINCRIME_REPORTS) {
    const cols = Object.keys(r);
    const placeholders = cols.map(() => "?").join(", ");
    const sql = `INSERT IGNORE INTO fincrime_reports (${cols.join(", ")}, createdAt, updatedAt) VALUES (${placeholders}, ${Date.now()}, ${Date.now()})`;
    await conn.execute(sql, Object.values(r));
    console.log(`  Seeded FinCrime: ${r.reportRef} — ${r.caseName}`);
  }

  // Seed Crypto reports
  for (const r of CRYPTO_REPORTS) {
    const cols = Object.keys(r);
    const placeholders = cols.map(() => "?").join(", ");
    const sql = `INSERT IGNORE INTO crypto_reports (${cols.join(", ")}, createdAt, updatedAt) VALUES (${placeholders}, ${Date.now()}, ${Date.now()})`;
    await conn.execute(sql, Object.values(r));
    console.log(`  Seeded Crypto: ${r.reportRef} — ${r.caseName}`);
  }

  console.log(`\nDone: ${FINCRIME_REPORTS.length} FinCrime + ${CRYPTO_REPORTS.length} Crypto reports seeded`);
  await conn.end();
}

seed().catch(e => { console.error(e); process.exit(1); });
