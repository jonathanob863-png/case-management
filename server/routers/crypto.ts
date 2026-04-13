import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { cryptoReports } from "../../drizzle/schema";
import { eq, desc, like, or, and } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";
import { lookupBitcoinAddress, getEthBalance, getEthTransactions, lookupBin } from "../services/publicApis";

// On-chain investigation tool categories
const ONCHAIN_TOOLS = {
  explorers: [
    { name: "Blockchain.com Explorer", url: "https://www.blockchain.com/explorer", chains: ["Bitcoin"], description: "Bitcoin block explorer with transaction tracing" },
    { name: "Etherscan", url: "https://etherscan.io", chains: ["Ethereum"], description: "Ethereum block explorer with contract verification" },
    { name: "BscScan", url: "https://bscscan.com", chains: ["BNB Chain"], description: "BNB Chain explorer" },
    { name: "Tronscan", url: "https://tronscan.org", chains: ["Tron"], description: "Tron network explorer" },
    { name: "Solscan", url: "https://solscan.io", chains: ["Solana"], description: "Solana explorer with DeFi tracking" },
    { name: "Polygonscan", url: "https://polygonscan.com", chains: ["Polygon"], description: "Polygon network explorer" },
    { name: "Blockchair", url: "https://blockchair.com", chains: ["Bitcoin", "Ethereum", "Other"], description: "Universal blockchain explorer" },
  ],
  analytics: [
    { name: "Breadcrumbs", url: "https://www.breadcrumbs.app", chains: ["Bitcoin", "Ethereum"], description: "Free blockchain investigation tool with graph visualization" },
    { name: "OXT", url: "https://oxt.me", chains: ["Bitcoin"], description: "Bitcoin transaction graph analysis" },
    { name: "Wallet Explorer", url: "https://www.walletexplorer.com", chains: ["Bitcoin"], description: "Bitcoin wallet clustering and labelling" },
    { name: "Nansen", url: "https://www.nansen.ai", chains: ["Ethereum", "BNB Chain", "Polygon"], description: "On-chain analytics with wallet labels" },
    { name: "Arkham Intelligence", url: "https://www.arkhamintelligence.com", chains: ["Ethereum", "Bitcoin"], description: "Entity-level blockchain intelligence" },
  ],
  sanctions: [
    { name: "OFAC SDN Search", url: "https://sanctionssearch.ofac.treas.gov", chains: [], description: "US Treasury sanctions list search" },
    { name: "Chainalysis Sanctions Screening", url: "https://www.chainalysis.com", chains: [], description: "Crypto-specific sanctions compliance" },
    { name: "EU Sanctions Map", url: "https://sanctionsmap.eu", chains: [], description: "EU consolidated sanctions list" },
  ],
  defi: [
    { name: "DeBank", url: "https://debank.com", chains: ["Ethereum", "BNB Chain", "Polygon"], description: "DeFi portfolio tracker across chains" },
    { name: "Zapper", url: "https://zapper.xyz", chains: ["Ethereum", "Polygon"], description: "DeFi dashboard and portfolio" },
    { name: "DeFi Llama", url: "https://defillama.com", chains: [], description: "DeFi TVL aggregator" },
  ],
  nft: [
    { name: "OpenSea", url: "https://opensea.io", chains: ["Ethereum", "Polygon", "Solana"], description: "NFT marketplace with provenance tracking" },
    { name: "Blur", url: "https://blur.io", chains: ["Ethereum"], description: "NFT marketplace with wash trade detection" },
    { name: "NFT Nerds", url: "https://nftnerds.ai", chains: ["Ethereum"], description: "NFT analytics and whale tracking" },
  ],
  mixers: [
    { name: "Tornado Cash Tracker", url: "https://dune.com/phabc/tornado-cash", chains: ["Ethereum"], description: "Dune dashboard tracking Tornado Cash usage" },
    { name: "Wasabi Wallet Monitor", url: "https://wasabiwallet.io", chains: ["Bitcoin"], description: "CoinJoin privacy wallet analysis" },
  ],
};

// Crypto threat classification (MITRE-inspired)
const CRYPTO_THREAT_TAXONOMY = [
  { id: "CT.ML", name: "Money Laundering", subtypes: ["Layering via DEX", "Mixer/Tumbler usage", "Chain-hopping", "Peel chains", "Nested services"] },
  { id: "CT.FR", name: "Fraud", subtypes: ["Rug pull", "Ponzi scheme", "Pig butchering", "Romance scam", "Fake ICO/IDO"] },
  { id: "CT.RW", name: "Ransomware", subtypes: ["RaaS payment", "Extortion", "Double extortion", "Affiliate payment"] },
  { id: "CT.DN", name: "Darknet Market", subtypes: ["Vendor payment", "Escrow service", "Exit scam proceeds"] },
  { id: "CT.SF", name: "Stolen Funds", subtypes: ["Exchange hack", "Bridge exploit", "Smart contract exploit", "Flash loan attack", "Private key compromise"] },
  { id: "CT.SE", name: "Sanctions Evasion", subtypes: ["OFAC-listed entity", "Jurisdiction circumvention", "Nested exchange"] },
  { id: "CT.TF", name: "Terrorist Financing", subtypes: ["Donation campaign", "Hawala network", "Shell entity"] },
  { id: "CT.NF", name: "NFT Fraud", subtypes: ["Wash trading", "Counterfeit collection", "Royalty theft", "Phishing mint"] },
];

// ─── Crypto Investigation Router ─────────────────────────────────────────────
export const cryptoRouter = router({
  /** Get on-chain investigation tools filtered by blockchain */
  getTools: protectedProcedure
    .input(z.object({ blockchain: z.string().optional() }))
    .query(({ input }) => {
      const chain = input.blockchain;
      if (!chain) return ONCHAIN_TOOLS;
      // Filter tools relevant to the specified blockchain
      const filtered: Record<string, typeof ONCHAIN_TOOLS.explorers> = {};
      for (const [category, tools] of Object.entries(ONCHAIN_TOOLS)) {
        filtered[category] = tools.filter(
          t => t.chains.length === 0 || t.chains.includes(chain)
        );
      }
      return filtered;
    }),

  /** Get crypto threat taxonomy */
  getThreatTaxonomy: protectedProcedure.query(() => CRYPTO_THREAT_TAXONOMY),

  /** Generate wallet lookup URLs for a specific address */
  getWalletLinks: protectedProcedure
    .input(z.object({
      walletAddress: z.string().min(1).max(256),
      blockchain: z.string().max(64),
    }))
    .query(({ input }) => {
      const addr = encodeURIComponent(input.walletAddress);
      const links: Array<{ name: string; url: string; category: string }> = [];

      // Blockchain-specific explorer links
      switch (input.blockchain) {
        case "Bitcoin":
          links.push(
            { name: "Blockchain.com", url: `https://www.blockchain.com/btc/address/${addr}`, category: "explorer" },
            { name: "Blockchair", url: `https://blockchair.com/bitcoin/address/${addr}`, category: "explorer" },
            { name: "OXT", url: `https://oxt.me/address/${addr}`, category: "analytics" },
            { name: "Wallet Explorer", url: `https://www.walletexplorer.com/address/${addr}`, category: "analytics" },
          );
          break;
        case "Ethereum":
          links.push(
            { name: "Etherscan", url: `https://etherscan.io/address/${addr}`, category: "explorer" },
            { name: "Blockchair", url: `https://blockchair.com/ethereum/address/${addr}`, category: "explorer" },
            { name: "DeBank", url: `https://debank.com/profile/${addr}`, category: "defi" },
            { name: "Arkham", url: `https://platform.arkhamintelligence.com/explorer/address/${addr}`, category: "analytics" },
            { name: "OpenSea", url: `https://opensea.io/${addr}`, category: "nft" },
          );
          break;
        case "Tron":
          links.push(
            { name: "Tronscan", url: `https://tronscan.org/#/address/${addr}`, category: "explorer" },
          );
          break;
        case "BNB Chain":
          links.push(
            { name: "BscScan", url: `https://bscscan.com/address/${addr}`, category: "explorer" },
            { name: "DeBank", url: `https://debank.com/profile/${addr}`, category: "defi" },
          );
          break;
        case "Solana":
          links.push(
            { name: "Solscan", url: `https://solscan.io/account/${addr}`, category: "explorer" },
          );
          break;
        case "Polygon":
          links.push(
            { name: "Polygonscan", url: `https://polygonscan.com/address/${addr}`, category: "explorer" },
          );
          break;
      }

      // Universal links
      links.push(
        { name: "OFAC SDN Search", url: `https://sanctionssearch.ofac.treas.gov/Details.aspx?id=${addr}`, category: "sanctions" },
        { name: "Breadcrumbs", url: `https://www.breadcrumbs.app/home?address=${addr}`, category: "analytics" },
      );

      return links;
    }),

  list: protectedProcedure
    .input(z.object({ search: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const tid = ctx.user?.tenantId ?? 1;
      const tenantFilter = eq(cryptoReports.tenantId, tid);
      if (input.search) {
        return db.select().from(cryptoReports)
          .where(and(
            tenantFilter,
            or(
              like(cryptoReports.caseName, `%${input.search}%`),
              like(cryptoReports.walletAddress, `%${input.search}%`),
              like(cryptoReports.reportRef, `%${input.search}%`)
            )
          ))
          .orderBy(desc(cryptoReports.updatedAt));
      }
      return db.select().from(cryptoReports).where(tenantFilter).orderBy(desc(cryptoReports.updatedAt));
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return null;
      const tid = ctx.user?.tenantId ?? 1;
      const rows = await db.select().from(cryptoReports).where(and(eq(cryptoReports.id, input.id), eq(cryptoReports.tenantId, tid))).limit(1);
      return rows[0] ?? null;
    }),

  save: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      reportRef: z.string().max(1024).optional(),
      caseName: z.string().min(1),
      walletAddress: z.string().min(1),
      blockchain: z.enum(["Bitcoin", "Ethereum", "Tron", "BNB Chain", "Solana", "Polygon", "Other"]).optional(),
      investigator: z.string().max(1024).optional(),
      category: z.enum(["Ransomware", "Scam / Fraud", "Darknet Market", "Stolen Funds", "Sanctions Evasion", "Money Laundering", "NFT Fraud", "Other"]).optional(),
      riskScore: z.number().min(0).max(100).optional(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      workflowStatus: z.enum(["analyst_draft", "sme_review", "analyst_accept", "finalized"]).optional(),
      isHighPriority: z.boolean().optional(),
      execSummary: z.string().max(1024).optional(),
      walletProfile: z.string().max(1024).optional(),
      transactionGraphAnalysis: z.string().max(1024).optional(),
      exchangeCounterpartyId: z.string().max(1024).optional(),
      mixerTumblerDetection: z.string().max(1024).optional(),
      riskScoringRationale: z.string().max(1024).optional(),
      attributionClustering: z.string().max(1024).optional(),
      onOffRampAnalysis: z.string().max(1024).optional(),
      findingsReferral: z.string().max(1024).optional(),
      doneExecSummary: z.boolean().optional(),
      doneWalletProfile: z.boolean().optional(),
      doneTransactionGraph: z.boolean().optional(),
      doneExchangeId: z.boolean().optional(),
      doneMixerDetection: z.boolean().optional(),
      doneRiskScoring: z.boolean().optional(),
      doneAttribution: z.boolean().optional(),
      doneOnOffRamp: z.boolean().optional(),
      doneFindingsReferral: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      const saveData: any = { ...data, analyst: ctx.user?.name ?? ctx.user?.email ?? "unknown" };
      if (!saveData.reportRef) {
        const ts = Date.now().toString(36).toUpperCase();
        saveData.reportRef = `CR-${ts}`;
      }
      const tid = ctx.user?.tenantId ?? 1;
      if (id) {
        await db.update(cryptoReports).set(saveData).where(and(eq(cryptoReports.id, id), eq(cryptoReports.tenantId, tid)));
        const rows = await db.select().from(cryptoReports).where(and(eq(cryptoReports.id, id), eq(cryptoReports.tenantId, tid))).limit(1);
        return rows[0];
      } else {
        await db.insert(cryptoReports).values({ ...saveData, tenantId: tid, createdBy: ctx.user?.id });
        const rows = await db.select().from(cryptoReports).where(eq(cryptoReports.reportRef, saveData.reportRef)).limit(1);
        return rows[0];
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tid = ctx.user?.tenantId ?? 1;
      await db.delete(cryptoReports).where(and(eq(cryptoReports.id, input.id), eq(cryptoReports.tenantId, tid)));
      return { success: true };
    }),

  // AI: write a single section
  aiWriteSection: protectedProcedure
    .input(z.object({
      sectionId: z.string().max(1024),
      walletAddress: z.string().max(1024),
      blockchain: z.string().max(1024),
      category: z.string().max(1024),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const sectionPrompts: Record<string, string> = {
        execSummary: `You are a senior crypto forensics investigator. Write a concise executive summary for a ${input.category} investigation on ${input.blockchain} wallet ${input.walletAddress}. Include: wallet overview, key findings, risk score rationale, and recommended action.`,
        walletProfile: `You are a crypto forensics analyst. Write a Wallet Profile section for ${input.blockchain} address ${input.walletAddress}. Cover: first seen date, total volume, counterparty count, cluster size, and behavioural patterns.`,
        transactionGraphAnalysis: `You are a crypto forensics analyst. Write a Transaction Graph Analysis for ${input.blockchain} wallet ${input.walletAddress} (${input.category}). Describe the flow of funds, key hops, layering techniques, and destination clusters.`,
        exchangeCounterpartyId: `You are a crypto forensics analyst. Write an Exchange & Counterparty Identification section for ${input.blockchain} wallet ${input.walletAddress}. Identify exchanges, OTC desks, and high-risk counterparties in the transaction graph.`,
        mixerTumblerDetection: `You are a crypto forensics analyst. Write a Mixer / Tumbler / Bridge Detection section for ${input.blockchain} wallet ${input.walletAddress}. Identify any use of mixing services, privacy coins, cross-chain bridges, or other obfuscation techniques.`,
        riskScoringRationale: `You are a crypto forensics analyst. Write a Risk Scoring Rationale section for ${input.blockchain} wallet ${input.walletAddress} (${input.category}). Explain the risk score assigned, citing specific indicators from Chainalysis/Elliptic-style methodology.`,
        attributionClustering: `You are a crypto forensics analyst. Write an Attribution & Clustering section for ${input.blockchain} wallet ${input.walletAddress}. Describe cluster analysis, common-input-ownership heuristics, and any attribution to known threat actors or entities.`,
        onOffRampAnalysis: `You are a crypto forensics analyst. Write an On/Off Ramp Analysis for ${input.blockchain} wallet ${input.walletAddress}. Identify fiat on/off ramps, KYC'd exchange deposits/withdrawals, and potential real-world identity indicators.`,
        findingsReferral: `You are a senior crypto forensics investigator. Write a Findings & Referral Recommendation section for a ${input.category} investigation on ${input.blockchain} wallet ${input.walletAddress}. Summarise key findings and provide a clear referral recommendation: law enforcement, compliance escalation, account suspension, or close.`,
      };
      const systemPrompt = sectionPrompts[input.sectionId] ?? `You are a crypto forensics analyst. Write a professional ${input.sectionId} section for wallet ${input.walletAddress}.`;
      const userContent = input.notes ? `Analyst notes: ${input.notes}` : "Write a comprehensive section based on the wallet details provided.";
      const resp = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      });
      return { text: String(resp.choices?.[0]?.message?.content ?? "") };
    }),

  // Agentic: run full autonomous crypto investigation
  agentRunInvestigation: protectedProcedure
    .input(z.object({
      id: z.number(),
      walletAddress: z.string().max(1024),
      blockchain: z.string().max(1024),
      category: z.string().max(1024),
      additionalContext: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const sections = [
        { id: "walletProfile", done: "doneWalletProfile" },
        { id: "transactionGraphAnalysis", done: "doneTransactionGraph" },
        { id: "exchangeCounterpartyId", done: "doneExchangeId" },
        { id: "mixerTumblerDetection", done: "doneMixerDetection" },
        { id: "attributionClustering", done: "doneAttribution" },
        { id: "onOffRampAnalysis", done: "doneOnOffRamp" },
        { id: "riskScoringRationale", done: "doneRiskScoring" },
        { id: "findingsReferral", done: "doneFindingsReferral" },
        { id: "execSummary", done: "doneExecSummary" },
      ];

      const sectionPrompts: Record<string, string> = {
        walletProfile: `Write a Wallet Profile for ${input.blockchain} address ${input.walletAddress} (${input.category}). Cover: first seen, total volume, counterparty count, cluster size, and behavioural patterns.`,
        transactionGraphAnalysis: `Write a Transaction Graph Analysis for ${input.blockchain} wallet ${input.walletAddress} (${input.category}). Describe fund flows, layering techniques, and destination clusters.`,
        exchangeCounterpartyId: `Write an Exchange & Counterparty Identification section for ${input.blockchain} wallet ${input.walletAddress}. Identify exchanges, OTC desks, and high-risk counterparties.`,
        mixerTumblerDetection: `Write a Mixer / Tumbler / Bridge Detection section for ${input.blockchain} wallet ${input.walletAddress}. Identify obfuscation techniques used.`,
        attributionClustering: `Write an Attribution & Clustering section for ${input.blockchain} wallet ${input.walletAddress}. Describe cluster analysis and attribution to known threat actors.`,
        onOffRampAnalysis: `Write an On/Off Ramp Analysis for ${input.blockchain} wallet ${input.walletAddress}. Identify fiat ramps and real-world identity indicators.`,
        riskScoringRationale: `Write a Risk Scoring Rationale for ${input.blockchain} wallet ${input.walletAddress} (${input.category}). Explain the risk score using Chainalysis-style methodology.`,
        findingsReferral: `Write a Findings & Referral Recommendation for a ${input.category} investigation on ${input.blockchain} wallet ${input.walletAddress}. Provide a clear referral recommendation.`,
        execSummary: `Write a concise Executive Summary for a ${input.category} investigation on ${input.blockchain} wallet ${input.walletAddress}. Include key findings and recommended action.`,
      };

      const systemPrompt = `You are a senior crypto forensics investigator with expertise in blockchain analysis and ${input.category} investigations. Write professional, technical investigative prose. Be specific and analytical.${input.additionalContext ? `\n\nAdditional context: ${input.additionalContext}` : ""}`;

      const updates: Record<string, any> = {};

      for (const section of sections) {
        try {
          const resp = await invokeLLM({
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: sectionPrompts[section.id] },
            ],
          });
          updates[section.id] = String(resp.choices?.[0]?.message?.content ?? "");
          updates[section.done] = true;
        } catch (e) {
          // Continue with remaining sections
        }
      }

      // Calculate risk score
      const scoreResp = await invokeLLM({
        messages: [
          { role: "system", content: "You are a crypto risk assessor. Based on the investigation findings, respond with ONLY a number between 0 and 100 representing the risk score. Higher = more risky." },
          { role: "user", content: `Category: ${input.category}\nWallet: ${input.walletAddress}\nFindings: ${updates.findingsReferral ?? ""}` },
        ],
      });
      const scoreText = String(scoreResp.choices?.[0]?.message?.content ?? "50").trim();
      const score = parseInt(scoreText, 10);
      updates.riskScore = isNaN(score) ? 50 : Math.min(100, Math.max(0, score));
      updates.riskRating = updates.riskScore >= 80 ? "Critical" : updates.riskScore >= 60 ? "High" : updates.riskScore >= 40 ? "Medium" : "Low";
      updates.workflowStatus = "sme_review";

      const tid = ctx.user?.tenantId ?? 1;
      await db.update(cryptoReports).set(updates).where(and(eq(cryptoReports.id, input.id), eq(cryptoReports.tenantId, tid)));
      const rows = await db.select().from(cryptoReports).where(and(eq(cryptoReports.id, input.id), eq(cryptoReports.tenantId, tid))).limit(1);
      return rows[0];
    }),

  // Blockchain explorer search (OSINT simulation)
  runBlockchainSearch: protectedProcedure
    .input(z.object({
      walletAddress: z.string().max(1024),
      blockchain: z.string().max(1024),
      category: z.string().max(1024),
    }))
    .mutation(async ({ input, ctx }) => {
      const resp = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a blockchain forensics analyst. Generate realistic blockchain explorer search results for a ${input.category} investigation. Return JSON with this exact structure:
{
  "walletStats": {"firstSeen": string, "lastSeen": string, "totalReceived": string, "totalSent": string, "currentBalance": string, "txCount": number, "counterparties": number},
  "riskIndicators": [{"type": string, "severity": string, "description": string}],
  "knownEntities": [{"name": string, "type": string, "exposure": string, "riskLevel": string}],
  "clusterInfo": {"clusterSize": number, "clusterLabel": string, "confidence": number},
  "searchSummary": string
}`,
          },
          {
            role: "user",
            content: `Wallet: ${input.walletAddress}\nBlockchain: ${input.blockchain}\nCategory: ${input.category}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "blockchain_results",
            strict: true,
            schema: {
              type: "object",
              properties: {
                walletStats: { type: "object", properties: { firstSeen: { type: "string" }, lastSeen: { type: "string" }, totalReceived: { type: "string" }, totalSent: { type: "string" }, currentBalance: { type: "string" }, txCount: { type: "number" }, counterparties: { type: "number" } }, required: ["firstSeen", "lastSeen", "totalReceived", "totalSent", "currentBalance", "txCount", "counterparties"], additionalProperties: false },
                riskIndicators: { type: "array", items: { type: "object", properties: { type: { type: "string" }, severity: { type: "string" }, description: { type: "string" } }, required: ["type", "severity", "description"], additionalProperties: false } },
                knownEntities: { type: "array", items: { type: "object", properties: { name: { type: "string" }, type: { type: "string" }, exposure: { type: "string" }, riskLevel: { type: "string" } }, required: ["name", "type", "exposure", "riskLevel"], additionalProperties: false } },
                clusterInfo: { type: "object", properties: { clusterSize: { type: "number" }, clusterLabel: { type: "string" }, confidence: { type: "number" } }, required: ["clusterSize", "clusterLabel", "confidence"], additionalProperties: false },
                searchSummary: { type: "string" },
              },
              required: ["walletStats", "riskIndicators", "knownEntities", "clusterInfo", "searchSummary"],
              additionalProperties: false,
            },
          },
        },
      } as any);
      const content = String(resp.choices?.[0]?.message?.content ?? "{}");
      try {
        return JSON.parse(content);
      } catch {
        return { walletStats: {}, riskIndicators: [], knownEntities: [], clusterInfo: {}, searchSummary: "Search results unavailable." };
      }
    }),

  // ─── Live Blockchain API Lookups ─────────────────────────────────────────

  /** Blockchain.com — live Bitcoin address lookup */
  lookupBitcoinAddress: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100) }))
    .mutation(async ({ input }) => lookupBitcoinAddress(input.address)),

  /** Etherscan — live Ethereum balance lookup */
  getEthBalance: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100) }))
    .mutation(async ({ input }) => getEthBalance(input.address)),

  /** Etherscan — live Ethereum transaction history */
  getEthTransactions: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100), page: z.number().optional() }))
    .mutation(async ({ input }) => getEthTransactions(input.address, input.page)),

  /** Binlist — card BIN/IIN lookup for KYC */
  lookupBin: protectedProcedure
    .input(z.object({ bin: z.string().min(6).max(8) }))
    .mutation(async ({ input }) => lookupBin(input.bin)),
});
