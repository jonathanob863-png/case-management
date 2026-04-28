// TriveraCore Intelligence Operations Training Programme
// Curriculum Data — All Tracks, Modules, Quizzes, and Practice Assignments
// Generated from SOPs and Working Instructions — April 2026

import { gdprModules, gdprAssignments, gdprTrack } from "./gdpr-curriculum";

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type TrainingModule = {
  id: string;
  weekNumber: number;
  moduleNumber: number;
  title: string;
  estimatedMinutes: number;
  content: string; // Markdown
  quiz: QuizQuestion[];
  videoUrl?: string; // Optional CDN video URL for this module
};

export type PracticeAssignment = {
  id: string;
  weekNumber: number;
  title: string;
  scenarioType: string;
  brief: string; // Markdown
  gradingRubric: string; // Markdown
};

export type TrainingTrack = {
  id: string;
  name: string;
  durationWeeks: number;
  description: string;
  targetAudience: string;
  moduleIds: string[];
  assignmentIds: string[];
};

// ─────────────────────────────────────────────────────────────────────────────
// MODULE CONTENT
// ─────────────────────────────────────────────────────────────────────────────

export const modules: TrainingModule[] = [

  // ═══════════════════════════════════════════════════════════════════
  // WEEK 1 — FOUNDATIONS OF INTELLIGENCE OPERATIONS
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w1m1",
    weekNumber: 1,
    moduleNumber: 1,
    title: "What is Intelligence? The Intelligence Cycle",
    estimatedMinutes: 45,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/overview_5ccbe22f.mp4",
    content: `
# Module 1.1 — What is Intelligence? The Intelligence Cycle

## Learning Objectives
By the end of this module you will be able to:
- Define intelligence and distinguish it from raw data and information
- Describe the six phases of the intelligence cycle
- Explain why each phase matters in an operational context

---

## 1. Intelligence vs. Data vs. Information

Most people use the words data, information, and intelligence interchangeably. In professional intelligence operations, they mean very different things.

| Term | Definition | Example |
|------|-----------|---------|
| **Data** | Raw, unprocessed facts | "John Smith, DOB 1982, Company Director" |
| **Information** | Data that has been organised or contextualised | "John Smith is a director of three companies, two of which were dissolved" |
| **Intelligence** | Information that has been analysed, assessed, and is actionable | "John Smith presents a medium risk of financial misconduct based on his directorship history, adverse media, and a potential sanctions match — recommend enhanced due diligence before contract award" |

Intelligence is the end product of a deliberate analytical process. It answers the question *"so what?"* — it tells the decision-maker what to do with the information.

---

## 2. The Intelligence Cycle

The intelligence cycle is the framework that governs how intelligence is produced. It has six phases:

### Phase 1 — Direction (Planning & Requirements)
The intelligence process begins with a requirement. Someone needs to know something in order to make a decision. The analyst's first task is to understand:
- What exactly is being asked?
- Why is it being asked? What decision will it inform?
- What is the time constraint?
- What level of confidence is required?

A poorly defined requirement produces poor intelligence. Always clarify the requirement before starting work.

### Phase 2 — Collection
Once the requirement is clear, the analyst identifies and collects relevant information from available sources. Sources are broadly categorised as:

| Source Type | Abbreviation | Examples |
|-------------|-------------|---------|
| Open Source Intelligence | OSINT | News, social media, company registers, court records |
| Human Intelligence | HUMINT | Interviews, witness accounts |
| Signals Intelligence | SIGINT | Communications data (requires legal authority) |
| Financial Intelligence | FININT | Transaction records, financial filings |
| Imagery Intelligence | IMINT | Satellite imagery, CCTV, photographs |

In most corporate intelligence roles, OSINT and FININT are the primary collection methods.

### Phase 3 — Processing
Raw collected information is organised, translated (if necessary), and prepared for analysis. This includes:
- Deduplicating sources
- Verifying that sources are accessible and reliable
- Organising information chronologically or thematically
- Flagging gaps in the collection

### Phase 4 — Analysis
This is the core of the intelligence function. The analyst evaluates the collected information, identifies patterns and connections, assesses reliability and credibility, and draws conclusions. Key analytical techniques include:
- **Source evaluation** (is this source reliable? is this information credible?)
- **Pattern of life analysis** (what is normal behaviour for this subject?)
- **Link analysis** (who is connected to whom, and how?)
- **Timeline reconstruction** (what happened, in what order?)
- **Risk matrix assessment** (likelihood × impact)

### Phase 5 — Dissemination
The intelligence product is delivered to the requester in a format appropriate to their needs. This may be:
- A written report (ORP, IR, Due Diligence, RA)
- A verbal briefing
- A dashboard update
- An alert or escalation

The format must match the audience. A technical analyst needs detail; a senior executive needs a one-page summary with clear recommendations.

### Phase 6 — Feedback
The requester reviews the product and provides feedback. Did it answer the question? Was the format appropriate? Was it delivered on time? This feedback improves future intelligence production.

---

## 3. The Analyst's Mindset

Effective intelligence analysts share certain habits of mind:

**Intellectual honesty** — you must be willing to follow the evidence wherever it leads, even if it contradicts your initial hypothesis. Confirmation bias (seeking evidence that supports what you already believe) is the most common analytical failure.

**Source scepticism** — never accept a single source as definitive. Apply the **3-source rule**: a finding should be corroborated by at least three independent sources before it is presented as established fact.

**Proportionality** — the depth of your analysis should match the significance of the decision it will inform. A routine vendor check does not require the same depth as a formal investigation.

**Clarity of expression** — intelligence is only useful if the reader understands it. Write in plain language. Avoid jargon. State your conclusions clearly and support them with evidence.

---

## 4. Key Principles

- **Intelligence is not investigation** — intelligence informs decisions; it does not replace legal or HR processes.
- **Intelligence is not surveillance** — all collection must be lawful, proportionate, and documented.
- **Intelligence has a shelf life** — information becomes stale. Always note the date of each check and reassess if significant time has passed.
- **Intelligence requires judgment** — tools and databases are aids to analysis, not substitutes for it.
    `,
    quiz: [
      {
        id: "w1m1q1",
        question: "Which of the following best describes 'intelligence' in a professional context?",
        options: [
          "Any information collected about a subject",
          "Raw data gathered from open sources",
          "Analysed, assessed information that is actionable and answers 'so what?'",
          "A database search result"
        ],
        correctIndex: 2,
        explanation: "Intelligence is the end product of a deliberate analytical process. It goes beyond data and information by providing analysis, assessment, and actionable conclusions."
      },
      {
        id: "w1m1q2",
        question: "What is the first phase of the intelligence cycle?",
        options: ["Collection", "Analysis", "Direction (Planning & Requirements)", "Dissemination"],
        correctIndex: 2,
        explanation: "Direction comes first. The intelligence process must begin with a clearly defined requirement — understanding what is being asked, why, and by when."
      },
      {
        id: "w1m1q3",
        question: "The '3-source rule' means that:",
        options: [
          "You must use exactly three databases for every search",
          "A finding should be corroborated by at least three independent sources before being presented as established fact",
          "You must interview three witnesses before writing a report",
          "All reports require three reviewers"
        ],
        correctIndex: 1,
        explanation: "The 3-source rule is a corroboration standard. Single-source findings are presented as unverified; three independent sources provide sufficient confidence to present a finding as established."
      },
      {
        id: "w1m1q4",
        question: "Which analytical failure involves seeking evidence that supports what you already believe?",
        options: ["Source scepticism", "Confirmation bias", "Proportionality error", "Collection gap"],
        correctIndex: 1,
        explanation: "Confirmation bias is the most common analytical failure. Analysts must be willing to follow evidence wherever it leads, even if it contradicts their initial hypothesis."
      },
      {
        id: "w1m1q5",
        question: "OSINT stands for:",
        options: [
          "Operational Security Intelligence Network Technology",
          "Open Source Intelligence",
          "Online Search and Investigation Toolkit",
          "Organised Source Intelligence Network"
        ],
        correctIndex: 1,
        explanation: "OSINT — Open Source Intelligence — refers to intelligence gathered from publicly available sources including news, social media, company registers, court records, and other open sources."
      }
    ]
  },

  {
    id: "w1m2",
    weekNumber: 1,
    moduleNumber: 2,
    title: "Legal & Ethical Framework — GDPR, Lawful Basis, and Data Minimisation",
    estimatedMinutes: 50,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/gdpr_compliance_fbcc8927.mp4",
    content: `
# Module 1.2 — Legal & Ethical Framework

## Learning Objectives
- Understand the legal obligations that govern intelligence collection on individuals
- Identify when GDPR applies and which lawful basis is appropriate
- Apply the data minimisation principle in practice
- Know when to stop, escalate, or refuse a collection task

---

## 1. Why Legal Compliance Matters in Intelligence Work

Intelligence analysts work with personal data every day. Without a clear legal framework, this work can expose the organisation — and the analyst personally — to significant legal, regulatory, and reputational risk.

The key principle is this: **the fact that information is publicly available does not mean you are legally permitted to collect, process, or retain it for any purpose.**

---

## 2. GDPR — The Core Framework

The General Data Protection Regulation (GDPR) applies whenever you process personal data about individuals in the EU/EEA. Even if your organisation is based outside the EU, GDPR applies if the subject of your research is in the EU/EEA.

**Personal data** is any information that can identify a living individual — directly (name, email) or indirectly (IP address, location data, job title combined with employer).

### The Six Lawful Bases

You must identify a lawful basis before processing personal data. The most relevant bases for intelligence work are:

| Lawful Basis | When It Applies | Key Condition |
|-------------|----------------|--------------|
| **Legitimate Interests** | Most corporate intelligence work | Must be balanced against the individual's rights; document the LIA |
| **Legal Obligation** | Regulatory compliance, sanctions screening | The law requires you to process the data |
| **Vital Interests** | Imminent threat to life | Rarely applicable in corporate intelligence |
| **Contract** | Pre-contractual due diligence | Subject is party to a contract or negotiation |
| **Consent** | Subject has explicitly agreed | Rarely practical in intelligence contexts |
| **Public Task** | Public authority functions | Applies to law enforcement, not corporate teams |

**Legitimate Interests Assessment (LIA):** When using legitimate interests as your lawful basis, you must document:
1. The purpose of the processing (what are you trying to achieve?)
2. The necessity test (is processing this data necessary to achieve that purpose?)
3. The balancing test (do the individual's privacy rights override your legitimate interest?)

---

## 3. Data Minimisation

Data minimisation means collecting and retaining only the personal data that is necessary for the stated purpose. In practice:

- Do not collect data "just in case" it might be useful later
- Do not retain data beyond the retention period
- Do not include personal data in a report that is not relevant to the risk assessment
- If you collect data that turns out to be irrelevant, delete it

**Example:** If you are assessing a vendor's financial risk, you need their company registration, financial filings, and sanctions status. You do not need the personal social media profiles of every employee.

---

## 4. The GDPR Gate in Practice

Before beginning research on a named individual, you must complete the GDPR compliance gate:

1. **Document the lawful basis** — which of the six bases applies, and why?
2. **State the purpose** — what specific risk are you assessing?
3. **State the retention period** — how long will this data be held?
4. **Confirm proportionality** — is the level of research proportionate to the risk?
5. **Get sign-off** — a manager or supervisor must confirm the gate before research begins

**Never begin research on a named individual without completing this gate.**

---

## 5. When to Stop or Escalate

Stop immediately and escalate to your manager if:
- You discover the subject has made a Subject Access Request (SAR) — escalate to the DPO
- The research reveals information that may be subject to legal privilege
- You are asked to collect data that has no clear lawful basis
- The requester is asking for more data than is necessary for the stated purpose
- You discover the subject may be a victim of a crime (data breach, fraud, stalking)

---

## 6. Ethical Standards

Beyond legal compliance, intelligence analysts are bound by ethical standards:

- **Do not create fake accounts** or personas to access information
- **Do not access private systems** without authorisation
- **Do not attempt to use exposed credentials** found in data breaches
- **Do not access dark web content** without specific authorisation and appropriate tooling
- **Do not share intelligence products** outside the authorised distribution list
- **Do not use intelligence for personal purposes** — all collection must be for a documented business purpose
    `,
    quiz: [
      {
        id: "w1m2q1",
        question: "GDPR applies to your intelligence work when:",
        options: [
          "Only when your organisation is based in the EU",
          "Whenever you process personal data about individuals in the EU/EEA, regardless of where your organisation is based",
          "Only when the subject has given consent",
          "Only when you are collecting financial data"
        ],
        correctIndex: 1,
        explanation: "GDPR applies based on where the data subject is located, not where the organisation is based. If the subject is in the EU/EEA, GDPR applies."
      },
      {
        id: "w1m2q2",
        question: "Which lawful basis is most commonly used for corporate intelligence and due diligence work?",
        options: ["Consent", "Vital Interests", "Legitimate Interests", "Public Task"],
        correctIndex: 2,
        explanation: "Legitimate Interests is the most commonly applicable basis for corporate intelligence work. It requires a documented Legitimate Interests Assessment (LIA) balancing the organisation's purpose against the individual's privacy rights."
      },
      {
        id: "w1m2q3",
        question: "Data minimisation means:",
        options: [
          "Using the smallest possible database for your searches",
          "Collecting and retaining only personal data that is necessary for the stated purpose",
          "Minimising the number of analysts who have access to data",
          "Reducing the file size of reports"
        ],
        correctIndex: 1,
        explanation: "Data minimisation is a core GDPR principle. You must only collect what is necessary for the specific, documented purpose — not 'just in case' it might be useful."
      },
      {
        id: "w1m2q4",
        question: "If a subject makes a Subject Access Request (SAR) during your research, you should:",
        options: [
          "Continue the research and ignore the SAR",
          "Delete all data you have collected and close the case",
          "Stop immediately and escalate to the Data Protection Officer (DPO)",
          "Complete the research first, then inform the DPO"
        ],
        correctIndex: 2,
        explanation: "A Subject Access Request triggers specific legal obligations. Stop the research immediately and escalate to the DPO, who will manage the response within the statutory timeframe."
      },
      {
        id: "w1m2q5",
        question: "Which of the following is an ethical violation in intelligence work?",
        options: [
          "Using publicly available company registration records",
          "Creating a fake social media account to access a subject's private profile",
          "Searching Google News for adverse media",
          "Documenting your lawful basis before starting research"
        ],
        correctIndex: 1,
        explanation: "Creating fake accounts or personas to access information is an ethical violation and potentially illegal. All collection must use legitimate, authorised methods."
      }
    ]
  },

  {
    id: "w1m3",
    weekNumber: 1,
    moduleNumber: 3,
    title: "Source Evaluation — Reliability, Credibility, and the 3-Source Rule",
    estimatedMinutes: 40,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/razor_54ef3403.mp4",
    content: `
# Module 1.3 — Source Evaluation

## Learning Objectives
- Apply the NATO source and information reliability grading system
- Distinguish between source reliability and information credibility
- Apply the 3-source rule in practice
- Identify common source quality pitfalls

---

## 1. Why Source Evaluation Matters

An intelligence product is only as good as its sources. A report built on unreliable or uncorroborated sources can lead to wrong decisions, legal challenges, and reputational damage. Source evaluation is not optional — it is a core professional discipline.

---

## 2. The NATO Grading System

The NATO intelligence grading system provides a standardised way to assess sources and information. It uses a two-character code: a letter for source reliability and a number for information credibility.

### Source Reliability (A–F)

| Grade | Reliability | Description |
|-------|------------|-------------|
| **A** | Completely Reliable | No doubt about authenticity, trustworthiness, and competence. History of complete reliability. |
| **B** | Usually Reliable | Minor doubt. History of mostly reliable information. |
| **C** | Fairly Reliable | Doubt. Provided valid information in the past. |
| **D** | Not Usually Reliable | Significant doubt. Provided invalid information in the past. |
| **E** | Unreliable | Lacking in authenticity, trustworthiness, and competence. History of invalid information. |
| **F** | Reliability Cannot Be Judged | No basis for evaluating the reliability of the source. |

### Information Credibility (1–6)

| Grade | Credibility | Description |
|-------|------------|-------------|
| **1** | Confirmed | Confirmed by other independent sources. Logical. Consistent with other information. |
| **2** | Probably True | Not confirmed. Logical. Consistent with other information. |
| **3** | Possibly True | Not confirmed. Reasonably logical. Agrees with some other information. |
| **4** | Doubtful | Not confirmed. Possible but illogical. No other information on the subject. |
| **5** | Improbable | Not confirmed. Illogical. Contradicted by other information. |
| **6** | Truth Cannot Be Judged | No basis for evaluating the validity of the information. |

**In practice:** Most corporate intelligence reports use a simplified version — Confirmed / Unconfirmed / Unverifiable — but the underlying principle is the same.

---

## 3. The 3-Source Rule

A finding should be corroborated by at least **three independent sources** before it is presented as an established fact in a report.

**Independent** means the sources do not derive from the same original source. Three news articles that all cite the same court document are not three independent sources — they are one source (the court document) reported three times.

**How to apply it:**
1. Identify your primary source (the original record, document, or statement)
2. Find at least two corroborating sources that independently confirm the same fact
3. If you cannot find corroboration, present the finding as **unconfirmed** with the single source cited
4. Never present an unconfirmed finding as established fact

---

## 4. Common Source Quality Pitfalls

**Wikipedia** — useful for background context only. Never cite Wikipedia as a primary source. Use it to identify primary sources (the references at the bottom of the article).

**Social media posts** — treat as unconfirmed unless corroborated. Accounts can be fake, hacked, or satirical. Verify the account is genuine before treating it as a source.

**Anonymous tips or allegations** — document them but do not present them as fact. They may be useful to direct further research.

**AI-generated content** — AI tools can produce plausible-sounding but factually incorrect information. Always verify AI-generated content against primary sources.

**Single news article** — a single news report, even from a reputable outlet, is one source. It may be based on a single source itself. Seek the primary source (court documents, regulatory filings, official statements).

**Paywalled or inaccessible sources** — if you cannot access and verify a source, you cannot cite it. Note it as "reported but unverified."

---

## 5. Documenting Sources

Every factual claim in an intelligence report must have a source citation. Include:
- The source name (publication, database, official register)
- The URL or reference number
- The date you accessed it
- The date of the original publication or filing

**Example:** *"According to Companies House filing CH-12345678 (accessed 12 April 2026), the company was incorporated on 3 January 2019."*
    `,
    quiz: [
      {
        id: "w1m3q1",
        question: "In the NATO grading system, what does a grade of 'A1' indicate?",
        options: [
          "The source is anonymous and the information is unconfirmed",
          "The source is completely reliable and the information is confirmed by independent sources",
          "The source is usually reliable and the information is probably true",
          "The source reliability and information credibility cannot be judged"
        ],
        correctIndex: 1,
        explanation: "A = Completely Reliable source, 1 = Confirmed information. A1 is the highest possible grading — the source has a history of complete reliability and the information has been independently confirmed."
      },
      {
        id: "w1m3q2",
        question: "Three news articles that all cite the same court document are:",
        options: [
          "Three independent sources that satisfy the 3-source rule",
          "One source (the court document) reported three times — not independent corroboration",
          "Sufficient to present a finding as confirmed",
          "More reliable than a single primary source"
        ],
        correctIndex: 1,
        explanation: "Independence is key to the 3-source rule. Sources that all derive from the same original document are not independent — they are one source reported multiple times."
      },
      {
        id: "w1m3q3",
        question: "When can you cite Wikipedia as a primary source in an intelligence report?",
        options: [
          "When the Wikipedia article has been recently updated",
          "When the subject matter is not controversial",
          "Never — Wikipedia is only useful for identifying primary sources",
          "When no other source is available"
        ],
        correctIndex: 2,
        explanation: "Wikipedia is not a reliable primary source. Use it to find primary sources (the references section), then cite those primary sources directly."
      },
      {
        id: "w1m3q4",
        question: "If you cannot find corroboration for a finding, you should:",
        options: [
          "Omit the finding from the report entirely",
          "Present it as an established fact to avoid weakening the report",
          "Present it as unconfirmed with the single source cited",
          "Ask the requester to confirm it"
        ],
        correctIndex: 2,
        explanation: "Unconfirmed findings must be presented as such. Transparency about the strength of evidence is a core professional standard. Presenting unconfirmed findings as fact is an analytical failure."
      },
      {
        id: "w1m3q5",
        question: "When citing a source in a report, you should include:",
        options: [
          "Only the URL",
          "The source name, URL or reference, date accessed, and date of original publication",
          "Only the date you accessed it",
          "The source name only"
        ],
        correctIndex: 1,
        explanation: "Complete source citations include all four elements: source name, URL/reference number, access date, and original publication date. This allows reviewers to verify the source and assess whether it remains current."
      }
    ]
  },

  {
    id: "w1m4",
    weekNumber: 1,
    moduleNumber: 4,
    title: "Case Management — Workflow, Documentation, and SLA Standards",
    estimatedMinutes: 35,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/cms_b3e2725d.mp4",
    content: `
# Module 1.4 — Case Management: Workflow, Documentation, and SLA Standards

## Learning Objectives
- Understand the end-to-end case lifecycle from intake to archive
- Apply documentation standards at each stage
- Manage SLAs and escalate appropriately when at risk of breach
- Understand the quality assurance (QC) process

---

## 1. The Case Lifecycle

Every intelligence task — whether a due diligence report, investigation, monitoring assignment, or risk assessment — should be managed as a case. A case provides:
- A single record of all work done
- An audit trail for compliance and legal purposes
- A mechanism for tracking progress against SLAs
- A structured handover point between analysts

### Lifecycle Stages

| Stage | Description |
|-------|-------------|
| **New** | Case created, not yet assigned or started |
| **Assigned** | Analyst assigned, GDPR gate complete |
| **In Progress** | Active research underway |
| **Drafting** | Research complete, report being written |
| **QC Review** | Report submitted for quality check |
| **Delivered** | Report delivered to requester |
| **Completed** | Requester has confirmed receipt |
| **Archived** | Case closed and moved to archive |

---

## 2. Documentation Standards

Every case must contain:

**Minimum required documentation:**
- Subject name and identifiers
- Service type and requester details
- GDPR lawful basis (for cases involving named individuals)
- Assigned analyst name and date of assignment
- At least one progress note before closing
- Actual hours worked (AHC)
- Final output (report link, document, or summary)

**Notes discipline:** Add a note every time you take a significant action — starting research, encountering a blocker, completing a section, requesting information. Notes create the audit trail.

---

## 3. SLA Management

| Service Type | Standard SLA | High Priority SLA |
|-------------|-------------|------------------|
| Online Risk Profile (ORP) | 5 business days | 48 hours |
| Investigation Report (IR) | 10 business days | 72 hours |
| Due Diligence (Due Diligence) | 5 business days | 48 hours |
| Financial Crime (FinCrime) | 7 business days | 72 hours |
| Risk Assessment (RA) | 7 business days | 72 hours |
| GDPR DSAR | 30 calendar days (statutory) | 30 calendar days |

**SLA clock starts** when the case is assigned to an analyst (not when the request is submitted).

**SLA breach protocol:**
1. If you are at risk of breaching an SLA, notify your manager immediately — do not wait until the deadline passes
2. Document the reason for the delay in the case notes
3. Agree a revised delivery date with the requester
4. If the delay is caused by a third party (e.g., waiting for a document), note this clearly

---

## 4. Quality Assurance (QC)

All reports rated Medium risk or above require peer review before delivery.

**QC checklist:**
- Every factual claim has a source citation
- Risk rating is consistent with the findings
- No unverified speculation presented as fact
- GDPR lawful basis is documented
- Report is written in plain language, free of jargon
- Conclusions are clear and directly supported by the evidence
- Recommendations are specific and actionable

**QC sign-off:** The reviewing analyst adds a note to the case confirming QC is complete and the report is approved for delivery.

---

## 5. Escalation

Escalate to your manager or supervisor if:
- Research reveals potential criminal activity
- A subject makes a Subject Access Request
- You are approaching an SLA breach
- The requester is asking for research outside the agreed scope
- A finding has significant legal, regulatory, or reputational implications
- You are uncertain whether a collection method is lawful

**Escalation is not a failure** — it is a professional responsibility. Escalating early is always better than escalating after the fact.
    `,
    quiz: [
      {
        id: "w1m4q1",
        question: "When does the SLA clock start for a case?",
        options: [
          "When the service request is submitted by the requester",
          "When the case is created in the system",
          "When the case is assigned to an analyst",
          "When the analyst begins active research"
        ],
        correctIndex: 2,
        explanation: "The SLA clock starts when the case is assigned to an analyst. This is the point at which the analyst takes responsibility for delivery within the agreed timeframe."
      },
      {
        id: "w1m4q2",
        question: "Which of the following is NOT required documentation for every case?",
        options: [
          "GDPR lawful basis (for cases involving named individuals)",
          "At least one progress note before closing",
          "A photograph of the subject",
          "Actual hours worked (AHC)"
        ],
        correctIndex: 2,
        explanation: "A photograph of the subject is not a required case documentation element. Required elements include GDPR basis, progress notes, AHC hours, and the final output."
      },
      {
        id: "w1m4q3",
        question: "If you are at risk of breaching an SLA, you should:",
        options: [
          "Wait until the deadline passes and then explain",
          "Notify your manager immediately, document the reason, and agree a revised date with the requester",
          "Submit an incomplete report to meet the deadline",
          "Close the case and open a new one with a later deadline"
        ],
        correctIndex: 1,
        explanation: "Early notification of SLA risk is a professional standard. Managers need time to manage requester expectations and allocate additional resource if needed."
      },
      {
        id: "w1m4q4",
        question: "Which reports require peer review (QC) before delivery?",
        options: [
          "All reports, regardless of risk rating",
          "Only reports rated Critical",
          "All reports rated Medium risk or above",
          "Only Investigation Reports (IR)"
        ],
        correctIndex: 2,
        explanation: "All reports rated Medium risk or above require peer review. Low-risk reports may be delivered without peer review, but a self-review checklist must still be completed."
      },
      {
        id: "w1m4q5",
        question: "Escalating a case to your manager is:",
        options: [
          "A sign of failure and should be avoided",
          "Only appropriate when you have completely exhausted all options",
          "A professional responsibility — escalating early is always better than escalating after the fact",
          "Only required when the SLA has already been breached"
        ],
        correctIndex: 2,
        explanation: "Escalation is a professional responsibility, not a failure. Analysts are expected to escalate early when they encounter blockers, legal uncertainty, or significant findings."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // WEEK 2 — CORE REPORTS: ORP AND Due Diligence
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w2m1",
    weekNumber: 2,
    moduleNumber: 1,
    title: "Online Risk Profile (ORP) — Methodology and Structure",
    estimatedMinutes: 60,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/orp_08c6e704.mp4",
    content: `
# Module 2.1 — Online Risk Profile (ORP)

## Learning Objectives
- Define the purpose and scope of an ORP
- Execute each research phase in the correct sequence
- Apply the ORP risk rating framework
- Write clear, evidence-based conclusions and recommendations

---

## 1. What is an ORP?

An Online Risk Profile (ORP) is an intelligence product that maps and assesses an individual's or entity's digital footprint, online presence, and associated risk indicators. It answers the question: *"What does this person's online presence tell us about their risk profile?"*

An ORP is appropriate when:
- A subject requires a focused digital footprint assessment
- Reputational risk from online content needs to be quantified
- A monitoring alert has identified significant online activity requiring formal assessment
- A subject is being assessed for a public-facing or sensitive role

---

## 2. Required Information Before Starting

Before opening an ORP, you must have:
- Full name (and all known aliases, usernames, maiden names)
- Date of birth (for disambiguation — there may be multiple people with the same name)
- Known email addresses (for breach and account searches)
- Known social media handles (for platform-specific searches)
- Requester name and stated purpose (for GDPR lawful basis)
- Deadline / SLA (standard: 3–5 business days)

**GDPR gate:** Complete the GDPR compliance gate before starting. Document the lawful basis, purpose, and retention period.

---

## 3. Research Phases

### Phase 1 — Surface Web Search
Search the subject's full name across multiple search engines (Google, Bing, DuckDuckGo). Use advanced search operators:
- \`"Full Name"\` — exact phrase search
- \`"Full Name" site:linkedin.com\` — platform-specific search
- \`"Full Name" fraud OR scam OR arrest\` — adverse indicator search
- \`"Full Name" -site:linkedin.com\` — exclude a platform to find other results

Review a minimum of five pages of results. Note all relevant results with URL, date, and a brief summary of the content.

### Phase 2 — Social Media Profiling
Search all major platforms: LinkedIn, X/Twitter, Facebook, Instagram, TikTok, YouTube.

For each active profile, document:
- Username and display name
- Account creation date (if visible)
- Follower/connection count
- Posting frequency and content themes
- Any content that presents reputational, legal, or security risk
- Any accounts that appear to be impersonating the subject

Check for deactivated or deleted accounts using Wayback Machine or cached search results.

### Phase 3 — Data Breach and Credential Exposure
Search known email addresses in breach databases. For each breach found, document:
- The service or platform affected
- The date of the breach
- The types of data exposed (email, password, PII, financial data)
- The risk level of the exposure

**Important:** Do not attempt to access or use any exposed credentials. Document the breach as an indicator only.

### Phase 4 — Dark Web Indicators
Check whether the subject's email, username, or PII appears in dark web paste sites or forums. Use authorised OSINT tools only. Do not access dark web content directly without specific authorisation and appropriate tooling.

### Phase 5 — News and Media Search
Search news databases for the subject's name. Review results from the last three years minimum (five years for high-risk subjects). For each adverse result, note:
- The headline and publication
- The date
- The nature of the adverse coverage (legal, regulatory, reputational)
- Whether the coverage is verified reporting or unverified allegations

### Phase 6 — Domain and Infrastructure Check
Search for domains registered in the subject's name using WHOIS and domain registration databases. Identify any websites operated by the subject. Check for domains that appear to be impersonating the subject.

---

## 4. Risk Rating Framework

| Rating | Criteria |
|--------|---------|
| **Low** | Minimal online presence, no adverse findings, no breach exposure |
| **Medium** | Moderate online presence, minor adverse content, or limited breach exposure |
| **High** | Significant adverse content, active controversy, multiple breach exposures, or dark web indicators |
| **Critical** | Active criminal investigation, confirmed fraud/scam activity, or significant credential compromise |

The risk rating must be directly supported by the findings. Do not assign a rating that is not justified by the evidence.

---

## 5. Conclusions and Recommendations

The conclusions section must:
1. Summarise the key digital risk indicators found
2. State the overall risk rating with justification
3. Provide specific, actionable recommendations

**Good recommendation example:** *"Enhanced monitoring of the subject's social media accounts is recommended given the identified pattern of reputational risk content. A review in 90 days is suggested."*

**Poor recommendation example:** *"Further investigation may be warranted."* (Too vague — what investigation? By whom? By when?)

---

## 6. Quality Standards

Before submitting for QC review:
- Every factual claim has a source citation with URL and access date
- Risk rating is directly supported by the findings
- No unverified speculation is presented as fact
- GDPR lawful basis is documented
- All known subject identifiers have been searched
- Negative results (searches that returned no relevant results) are documented
    `,
    quiz: [
      {
        id: "w2m1q1",
        question: "Before starting an ORP on a named individual, you must:",
        options: [
          "Complete the GDPR compliance gate, documenting lawful basis, purpose, and retention period",
          "Obtain the subject's consent",
          "Complete at least three social media searches",
          "Confirm the subject is not a public figure"
        ],
        correctIndex: 0,
        explanation: "The GDPR compliance gate must be completed before any research on a named individual begins. This documents the lawful basis, purpose, and retention period — without which the research is unlawful."
      },
      {
        id: "w2m1q2",
        question: "When searching social media for a subject, you should:",
        options: [
          "Only search LinkedIn, as it is the most professional platform",
          "Search all major platforms and document username, follower count, content themes, and any risk-relevant content",
          "Only search platforms where the subject has been confirmed active",
          "Focus exclusively on adverse content and ignore neutral posts"
        ],
        correctIndex: 1,
        explanation: "A comprehensive social media search covers all major platforms. Document all active profiles systematically — the absence of a profile on a platform is also a finding worth noting."
      },
      {
        id: "w2m1q3",
        question: "You find a data breach record showing the subject's email and password were exposed. You should:",
        options: [
          "Attempt to log in to verify the credentials are genuine",
          "Document the breach as an indicator (service, date, data types exposed) without attempting to use the credentials",
          "Ignore it — breach data is not admissible in a report",
          "Contact the subject to inform them"
        ],
        correctIndex: 1,
        explanation: "Breach data is a legitimate intelligence indicator. Document the breach details as evidence of risk exposure. Never attempt to access or use exposed credentials — this would be illegal."
      },
      {
        id: "w2m1q4",
        question: "A subject has significant adverse media coverage from a single news article published 6 years ago. The appropriate risk rating is:",
        options: [
          "Critical — any adverse media is a critical risk",
          "High — adverse media always means high risk",
          "Determined by the nature of the coverage, the age of the article, and whether it is corroborated — not automatically High",
          "Low — old articles are not relevant"
        ],
        correctIndex: 2,
        explanation: "Risk ratings must be proportionate and evidence-based. A single old article may be Low or Medium depending on the nature of the coverage, whether it was corroborated, and whether there are any more recent indicators."
      },
      {
        id: "w2m1q5",
        question: "Which of the following is a good ORP recommendation?",
        options: [
          "Further investigation may be warranted",
          "The subject presents a risk",
          "Enhanced monitoring of the subject's social media accounts is recommended for 90 days given the identified pattern of reputational risk content",
          "The requester should be cautious"
        ],
        correctIndex: 2,
        explanation: "Good recommendations are specific, actionable, and time-bound. Vague recommendations ('further investigation may be warranted') do not help the decision-maker take action."
      }
    ]
  },

  {
    id: "w2m2",
    weekNumber: 2,
    moduleNumber: 2,
    title: "Due Diligence Report (Due Diligence) — Corporate Structure, Sanctions, and Risk Assessment",
    estimatedMinutes: 65,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/financial_inv_a900018d.mp4",
    content: `
# Module 2.2 — Due Diligence Report (Due Diligence)

## Learning Objectives
- Understand the purpose and scope of a DDRS
- Execute sanctions screening correctly and handle potential matches
- Map corporate structures and identify Ultimate Beneficial Owners (UBOs)
- Assess financial health and adverse media in context
- Apply the DDRS risk rating framework

---

## 1. What is a DDRS?

A Due Diligence Report (DDRS) is a structured intelligence product used to assess the background, risk profile, and suitability of a third party, vendor, individual, or business entity. It is produced when a decision-maker requires an evidence-based risk assessment before entering into a commercial, contractual, or operational relationship.

A DDRS answers: *"Is this organisation or individual who they say they are, and do they present an acceptable level of risk?"*

---

## 2. When to Raise a Due Diligence

Raise a DDRS when:
- A new vendor, supplier, or third-party partner is being onboarded
- A high-value contract or procurement decision is pending
- A person of interest is being considered for a senior or sensitive role
- An existing relationship is being renewed and a periodic review is due
- A red flag or adverse indicator has been identified during routine monitoring

---

## 3. Sanctions Screening — The Most Critical Step

Sanctions screening must be completed before any other research. If a confirmed sanctions hit is found, **stop the report immediately** and escalate to the Compliance team and line manager.

**Sanctions lists to check:**
- OFAC SDN List (US)
- UN Consolidated Sanctions List
- EU Consolidated Sanctions List
- HM Treasury Financial Sanctions List (UK)
- PEP (Politically Exposed Person) databases

**Recording results:** For each list checked, record:
- The date of the check
- The database name and version/date
- The result: Clear / Potential Match / Confirmed Hit
- If a potential match: document the disambiguation process and your conclusion

**Potential match protocol:** A potential match occurs when the name is similar but not identical to a sanctioned entity. You must document:
1. The name on the sanctions list
2. The name of your subject
3. The differences (date of birth, nationality, address)
4. Your conclusion (same person / different person / cannot determine)

If you cannot determine whether a potential match is the same person as your subject, escalate to Compliance.

---

## 4. Corporate Structure and UBO Mapping

For entity subjects, you must identify the Ultimate Beneficial Owner (UBO) — any individual who owns or controls 25% or more of the entity.

**Research steps:**
1. Obtain the corporate structure chart from the relevant company register
2. Identify all directors, shareholders, and officers
3. Trace ownership chains to identify UBOs
4. Check each UBO against sanctions lists and adverse media
5. Note any complex or opaque ownership structures (shell companies, nominee directors, bearer shares)
6. Identify any Politically Exposed Persons (PEPs) in the ownership chain

**Red flags in corporate structure:**
- Multiple layers of holding companies with no apparent business purpose
- Registered in high-risk or secrecy jurisdictions (BVI, Cayman Islands, Panama)
- Nominee directors with no apparent connection to the business
- Frequent changes in directors or shareholders
- Mismatch between stated business activity and actual operations

---

## 5. Financial Health Assessment

Review the last three years of filed accounts. Assess:
- Revenue trends (growing, stable, declining)
- Profit/loss position
- Significant liabilities or contingent liabilities
- Cash flow position
- Any County Court Judgements (CCJs), insolvency proceedings, or bankruptcy filings

**Context matters:** A loss-making company is not automatically a risk — many legitimate businesses operate at a loss during growth phases. Assess the financial position in the context of the industry and the company's stated strategy.

---

## 6. Adverse Media Assessment

Search for the subject in combination with risk-relevant terms: fraud, corruption, bribery, money laundering, regulatory action, litigation, data breach, scandal.

For each adverse result, assess:
- **Verified or alleged?** Court documents and regulatory notices are verified. News reports may be based on allegations.
- **Historical or current?** A 10-year-old regulatory fine may be less relevant than a current investigation.
- **Resolved or ongoing?** Has the matter been concluded? What was the outcome?
- **Material or minor?** A minor regulatory breach is different from a conviction for fraud.

---

## 7. Risk Rating Framework

| Rating | Criteria |
|--------|---------|
| **Low** | No adverse findings. Clean sanctions, no adverse media, stable financials, transparent ownership |
| **Medium** | Minor adverse findings. Historical adverse media, minor regulatory action, or complex but explainable ownership |
| **High** | Significant adverse findings. Active adverse media, regulatory action, complex opaque ownership, or financial instability |
| **Critical** | Confirmed sanctions hit, active criminal investigation, or confirmed fraud/corruption |

---

## 8. Conclusions and Recommendations

State clearly:
1. Whether the subject is who they claim to be (identity verification)
2. The overall risk rating with justification
3. Whether the relationship is recommended, recommended with conditions, or not recommended
4. Any specific conditions or enhanced monitoring requirements

**Example:** *"Subject presents a Medium risk rating. The adverse media finding from 2021 relates to a regulatory fine that has since been paid and the matter closed. Recommend proceeding with the relationship subject to annual review and enhanced monitoring of regulatory databases."*
    `,
    quiz: [
      {
        id: "w2m2q1",
        question: "When should you complete sanctions screening in a Due Diligence?",
        options: [
          "After completing all other research sections",
          "Before any other research — it is the most critical step",
          "Only if the subject is from a high-risk jurisdiction",
          "Only for entity subjects, not individuals"
        ],
        correctIndex: 1,
        explanation: "Sanctions screening must be completed first. If a confirmed sanctions hit is found, the report must stop immediately and be escalated. Continuing research on a sanctioned entity could itself be a compliance violation."
      },
      {
        id: "w2m2q2",
        question: "A UBO (Ultimate Beneficial Owner) is defined as:",
        options: [
          "The CEO of the company",
          "Any individual who owns or controls 25% or more of the entity",
          "The registered director of the company",
          "The largest creditor of the company"
        ],
        correctIndex: 1,
        explanation: "A UBO is any individual who ultimately owns or controls 25% or more of an entity. Identifying UBOs is critical because complex ownership structures are sometimes used to obscure the true controller of a business."
      },
      {
        id: "w2m2q3",
        question: "You find a potential sanctions match — the name is similar but not identical to your subject. You should:",
        options: [
          "Treat it as a confirmed hit and stop the report",
          "Ignore it — it is not an exact match",
          "Document the potential match, conduct a disambiguation process, and escalate to Compliance if you cannot determine whether it is the same person",
          "Ask the requester to confirm the subject's identity"
        ],
        correctIndex: 2,
        explanation: "Potential matches must be taken seriously. Document the disambiguation process (comparing DOB, nationality, address) and your conclusion. If you cannot determine whether it is the same person, escalate to Compliance."
      },
      {
        id: "w2m2q4",
        question: "A company has been loss-making for three years. This means:",
        options: [
          "It is automatically a High risk",
          "The relationship should be declined",
          "The financial position should be assessed in context — many legitimate businesses operate at a loss during growth phases",
          "No further financial assessment is needed"
        ],
        correctIndex: 2,
        explanation: "Context is essential in financial assessment. A loss-making position is not automatically a risk indicator. Assess the trend, the industry context, and the company's stated strategy before drawing conclusions."
      },
      {
        id: "w2m2q5",
        question: "Which of the following is a red flag in a corporate ownership structure?",
        options: [
          "A company with a single director who is also the sole shareholder",
          "Multiple layers of holding companies in secrecy jurisdictions with no apparent business purpose",
          "A company that has changed its registered address once in five years",
          "A company with three independent directors"
        ],
        correctIndex: 1,
        explanation: "Multiple layers of holding companies in secrecy jurisdictions (BVI, Cayman Islands, Panama) with no apparent business purpose is a classic red flag for opacity and potential misuse of corporate structures."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // WEEK 3 — INVESTIGATION REPORTS AND RISK ASSESSMENTS
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w3m1",
    weekNumber: 3,
    moduleNumber: 1,
    title: "Investigation Report (IR) — Scope, Evidence, and Findings",
    estimatedMinutes: 70,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/reports_b0f95803.mp4",
    content: `
# Module 3.1 — Investigation Report (IR)

## Learning Objectives
- Define when an IR is appropriate and when it is not
- Write a clear, legally defensible scope statement
- Apply forensically sound evidence collection principles
- Distinguish between confirmed facts, reasonable inferences, and unverified allegations
- Structure findings and conclusions for legal and management audiences

---

## 1. What is an Investigation Report?

An Investigation Report (IR) is the formal record of a completed or ongoing investigation. It documents the scope, methodology, findings, evidence, and conclusions of an investigation into an incident, allegation, or area of concern.

An IR is the primary deliverable for complex cases requiring a structured, defensible record — particularly where legal, compliance, or regulatory proceedings may follow.

---

## 2. When to Raise an IR

Raise an IR when:
- A serious incident (fraud, data breach, misconduct, threat) requires formal documentation
- Legal, compliance, or regulatory proceedings may follow
- A client has commissioned a formal investigation
- An internal matter requires a documented, defensible record

**Do NOT raise an IR for:**
- Routine monitoring alerts (use Monitoring Escalation)
- Standard due diligence checks (use Due Diligence)
- Informal enquiries that do not meet the threshold for formal investigation

---

## 3. Defining the Scope

The scope statement is the most important section of an IR. A poorly defined scope leads to:
- Scope creep (the investigation expands beyond what was agreed)
- Missed findings (the investigation is too narrow)
- Legal challenges (the investigation did not cover what was alleged)

A good scope statement includes:
1. **What is being investigated** — the specific allegation, incident, or area of concern
2. **Who is involved** — the subjects of the investigation (named or described by role)
3. **The time period** — the date range covered by the investigation
4. **What is explicitly out of scope** — what the investigation will not cover
5. **Any limitations** — unavailable evidence, uncooperative parties, jurisdictional constraints

**The scope must be approved in writing by the Senior Reviewer before any research begins.**

---

## 4. Evidence Collection Principles

Evidence collection in an investigation must be:

**Lawful** — you must have a legal basis to collect and retain each piece of evidence.

**Forensically sound** — where possible, collect evidence in a way that preserves its integrity. Do not alter, annotate, or edit original evidence. Work from copies.

**Documented** — every piece of evidence must be logged in the Evidence Register:
- Description of the evidence
- Source (where it came from)
- Date collected
- Chain of custody (who has had access to it)

**Proportionate** — collect only the evidence necessary to address the scope. Do not collect evidence about matters outside the scope.

**Preserved** — if legal proceedings are anticipated, apply a legal hold to all relevant data. This means the data must not be deleted, modified, or moved until the legal hold is lifted.

---

## 5. Fact, Inference, and Allegation

The most important analytical discipline in an IR is distinguishing between:

| Type | Definition | Example |
|------|-----------|---------|
| **Confirmed Fact** | Directly evidenced by a primary source | "CCTV footage shows the subject entering the server room at 23:47 on 12 March" |
| **Reasonable Inference** | A logical conclusion drawn from confirmed facts | "The subject's access to the server room at this time is inconsistent with their stated working hours" |
| **Unverified Allegation** | A claim made by a party that has not been independently verified | "The complainant alleges the subject removed documents from the server room" |

**Never present an inference as a confirmed fact.** Never present an allegation as a finding. Use precise language:
- "The evidence confirms..." (fact)
- "The evidence suggests..." (inference)
- "It is alleged that..." (allegation, unverified)

---

## 6. Structuring Findings

Each finding should be presented as:
1. **The finding** — what happened, in plain language
2. **The evidence** — what evidence supports this finding, with citations
3. **The significance** — why this finding matters to the investigation
4. **Exculpatory evidence** — any evidence that contradicts or mitigates the finding

Exculpatory evidence must be included. Omitting evidence that contradicts your findings is a serious analytical and ethical failure.

---

## 7. Conclusions and Recommendations

The conclusions section should:
1. Summarise the key findings
2. State whether the allegation or incident is substantiated, partially substantiated, or unsubstantiated
3. Identify any systemic issues or vulnerabilities that the investigation has revealed
4. Provide specific recommendations for remediation, prevention, or further action

**Avoid:** Recommending disciplinary action or legal proceedings directly — this is a decision for HR, Legal, or management, not the investigator. State the findings and let the decision-makers draw their own conclusions.
    `,
    quiz: [
      {
        id: "w3m1q1",
        question: "The scope statement of an IR must be approved by:",
        options: [
          "The requester only",
          "The Senior Reviewer, in writing, before any research begins",
          "The analyst conducting the investigation",
          "The subject of the investigation"
        ],
        correctIndex: 1,
        explanation: "The scope must be approved in writing by the Senior Reviewer before research begins. This protects the investigation from scope creep and ensures the methodology is defensible."
      },
      {
        id: "w3m1q2",
        question: "Which statement correctly uses the fact/inference/allegation distinction?",
        options: [
          "'The subject committed fraud' (based on a witness statement)",
          "'CCTV confirms the subject entered the building at 23:47' (confirmed fact)",
          "'The subject probably took the documents' (presented as a confirmed finding)",
          "'It is a fact that the subject is guilty' (based on an allegation)"
        ],
        correctIndex: 1,
        explanation: "CCTV footage is a primary source that directly evidences a fact. The other options either present inferences or allegations as facts, which is an analytical failure."
      },
      {
        id: "w3m1q3",
        question: "Exculpatory evidence in an IR is:",
        options: [
          "Evidence that confirms the subject's guilt",
          "Evidence that is too sensitive to include in the report",
          "Evidence that contradicts or mitigates the findings — it must be included",
          "Evidence collected outside the scope of the investigation"
        ],
        correctIndex: 2,
        explanation: "Exculpatory evidence must always be included. Omitting evidence that contradicts your findings is a serious analytical and ethical failure that can undermine the investigation's credibility."
      },
      {
        id: "w3m1q4",
        question: "An IR should recommend:",
        options: [
          "Specific disciplinary action against named individuals",
          "Criminal prosecution of the subject",
          "Specific remediation actions and systemic improvements, leaving disciplinary/legal decisions to HR and Legal",
          "Immediate termination of the subject's employment"
        ],
        correctIndex: 2,
        explanation: "Investigators report findings and recommend remediation. Disciplinary action and legal proceedings are decisions for HR, Legal, and management — not the investigator. Overstepping this boundary can compromise the investigation."
      },
      {
        id: "w3m1q5",
        question: "A legal hold means:",
        options: [
          "The investigation has been paused pending legal review",
          "All relevant data must not be deleted, modified, or moved until the hold is lifted",
          "The report is classified as legally privileged",
          "The subject has obtained a court injunction"
        ],
        correctIndex: 1,
        explanation: "A legal hold preserves evidence for potential legal proceedings. Once a legal hold is applied, the data must be preserved exactly as it is — any modification or deletion could constitute obstruction."
      }
    ]
  },

  {
    id: "w3m2",
    weekNumber: 3,
    moduleNumber: 2,
    title: "Risk Assessment (RA) — Threat Identification, Likelihood, Impact, and Controls",
    estimatedMinutes: 60,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/country_risk_f74f1429.mp4",
    content: `
# Module 3.2 — Risk Assessment (RA)

## Learning Objectives
- Understand the purpose and structure of a formal Risk Assessment
- Apply systematic threat identification techniques
- Score risks using likelihood and impact matrices
- Develop proportionate, specific mitigation recommendations

---

## 1. What is a Risk Assessment?

A Risk Assessment (RA) is a structured evaluation of the risks associated with an event, project, operation, third party, or area of concern. It identifies threats and vulnerabilities, assesses likelihood and impact, and recommends controls to mitigate identified risks.

An RA is not a prediction — it is a structured analysis of what could go wrong and how likely and serious that would be.

---

## 2. Threat Identification

The first step is to identify all potential threats. A common failure is to identify threats too narrowly — focusing only on the most obvious risks and missing less obvious but potentially more significant ones.

Use a structured approach to threat identification:

| Threat Category | Examples |
|----------------|---------|
| **Physical** | Theft, violence, unauthorised access, natural disaster, fire |
| **Cyber** | Data breach, ransomware, phishing, insider threat, supply chain attack |
| **Reputational** | Adverse media, social media, misinformation, association with controversy |
| **Regulatory** | Non-compliance, regulatory action, sanctions, licensing failure |
| **Operational** | Supply chain failure, key person dependency, process failure, system outage |
| **Financial** | Fraud, financial loss, market risk, counterparty default |

For each threat, identify:
- The **threat actor** — who or what could cause this threat?
- The **attack vector** — how could the threat materialise?
- The **target** — what asset, process, or person is at risk?

---

## 3. Vulnerability Assessment

For each identified threat, assess the vulnerabilities that could be exploited. Consider:
- What existing controls are in place?
- Are those controls adequate and tested?
- Are there gaps in current controls?
- What is the maturity of existing controls (ad hoc / documented / tested / optimised)?

---

## 4. Likelihood and Impact Scoring

Score each risk using standardised scales:

**Likelihood:**
| Score | Level | Description |
|-------|-------|-------------|
| 5 | Almost Certain | Expected to occur in most circumstances |
| 4 | Likely | Will probably occur in most circumstances |
| 3 | Possible | Might occur at some time |
| 2 | Unlikely | Could occur at some time |
| 1 | Rare | May only occur in exceptional circumstances |

**Impact:**
| Score | Level | Description |
|-------|-------|-------------|
| 5 | Catastrophic | Existential threat; severe regulatory action; major financial loss |
| 4 | Major | Significant disruption; serious regulatory action; significant financial loss |
| 3 | Moderate | Moderate disruption; regulatory attention; moderate financial loss |
| 2 | Minor | Minor disruption; minor regulatory attention; minor financial loss |
| 1 | Negligible | Minimal impact; no regulatory consequence |

**Risk Score = Likelihood × Impact**

| Score | Risk Level |
|-------|-----------|
| 20–25 | Critical |
| 12–19 | High |
| 6–11 | Medium |
| 1–5 | Low |

---

## 5. Mitigation Recommendations

For each risk, recommend controls that are:
- **Specific** — exactly what should be done
- **Proportionate** — the cost and effort of the control should be proportionate to the risk score
- **Assigned** — who is responsible for implementing the control?
- **Time-bound** — by when should the control be implemented?

**Control types:**
- **Preventive** — reduces the likelihood of the threat occurring (e.g., access controls, training)
- **Detective** — identifies when a threat has occurred (e.g., monitoring, audits)
- **Corrective** — reduces the impact after a threat has occurred (e.g., incident response plan, insurance)

---

## 6. Residual Risk

After applying controls, assess the **residual risk** — the risk that remains after controls are in place. The residual risk is what the organisation is accepting. If the residual risk is still unacceptably high, additional controls are needed or the activity should be reconsidered.
    `,
    quiz: [
      {
        id: "w3m2q1",
        question: "A risk score of 4 (Likely) × 5 (Catastrophic) = 20. This is classified as:",
        options: ["Low", "Medium", "High", "Critical"],
        correctIndex: 3,
        explanation: "A score of 20 falls in the Critical range (20–25). This risk requires immediate attention and robust controls."
      },
      {
        id: "w3m2q2",
        question: "A preventive control is one that:",
        options: [
          "Identifies when a threat has occurred",
          "Reduces the impact after a threat has occurred",
          "Reduces the likelihood of the threat occurring",
          "Documents the risk for audit purposes"
        ],
        correctIndex: 2,
        explanation: "Preventive controls reduce likelihood (e.g., access controls, training). Detective controls identify occurrences. Corrective controls reduce impact after the fact."
      },
      {
        id: "w3m2q3",
        question: "Residual risk is:",
        options: [
          "The risk before any controls are applied",
          "The risk that remains after controls are in place",
          "The risk that has been fully mitigated",
          "The risk that has been transferred to an insurer"
        ],
        correctIndex: 1,
        explanation: "Residual risk is what remains after controls are applied. It represents the risk the organisation is accepting. If residual risk is still unacceptably high, additional controls are needed."
      },
      {
        id: "w3m2q4",
        question: "When identifying threats for a Risk Assessment, you should:",
        options: [
          "Focus only on the most obvious and likely threats",
          "Use a structured approach covering physical, cyber, reputational, regulatory, operational, and financial threat categories",
          "Only consider threats that have occurred previously",
          "Limit the threat list to five items to keep the report concise"
        ],
        correctIndex: 1,
        explanation: "A structured, comprehensive threat identification process is essential. Focusing only on obvious threats is a common failure that leaves significant risks unaddressed."
      },
      {
        id: "w3m2q5",
        question: "A good mitigation recommendation is:",
        options: [
          "'Improve security'",
          "'Consider implementing additional controls'",
          "'Implement multi-factor authentication on all remote access systems by 30 June, assigned to the IT Security team'",
          "'The risk should be monitored'"
        ],
        correctIndex: 2,
        explanation: "Good recommendations are specific (what exactly), assigned (who), and time-bound (by when). Vague recommendations cannot be actioned or tracked."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // WEEK 3 MODULE 3 — INTEL HUB: UNIFIED INTELLIGENCE OPERATIONS
  // ═══════════════════════════════════════════════════════════════════
  {
    id: "w3m3",
    weekNumber: 3,
    moduleNumber: 3,
    title: "Intel Hub: Unified Intelligence Operations",
    estimatedMinutes: 45,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/intel_hub_overview.mp4",
    content: `
# Module 3.3 — Intel Hub: Unified Intelligence Operations

## Learning Objectives
By the end of this module you will be able to:
- Navigate the Intel Hub full-screen map interface
- Use all four data layers effectively
- Conduct proximity alert monitoring for executive protection
- Upload and manage bulk location sets
- Interpret the country risk choropleth layer

---

## 1. What Is Intel Hub?
Intel Hub is TriveraCore's unified intelligence operations centre. It consolidates four previously separate tools into a single full-screen Google Maps interface:

| Replaced Tool | What It Did |
|--------------|-------------|
| Geo Intel Map | RAZOR pins on a basic map |
| Location Monitor | Table of monitored locations, no map |
| Intel Registers | Entity/country/subject tabs, no map |
| MonitorCore | 3D globe with RAZOR and choropleth |

**Why this matters:** Intelligence work requires spatial context. Seeing a RAZOR incident, a monitored location, and a high-risk country on the same map simultaneously enables faster, more accurate threat assessment.

---

## 2. The Four Data Layers

Toggle each layer using the Layer Controls panel on the left:

| Layer | Colour | Data Source |
|-------|--------|-------------|
| RAZOR Incidents | Red/Orange/Yellow/Green | RAZOR monitoring entries |
| Monitored Locations | Blue | Location Monitor |
| Uploaded Locations | Cyan | Bulk-uploaded CSV/Excel sets |
| Country Risk Choropleth | Red→Green gradient | Country Risk Register |

**Severity colours for RAZOR pins:**
- Red = Critical
- Orange = High
- Yellow = Medium
- Green = Low

---

## 3. Pin Clustering
When zoomed out, nearby pins group into numbered clusters. The cluster colour reflects the highest severity within it. Click any cluster to zoom in and expand it into individual pins.

---

## 4. Drill-Down Panel
Click any pin to open the Drill-Down Panel on the right, showing:
- Full incident title and description
- Severity, layer type, and region
- Timestamp and source
- Link to the full RAZOR entry

**Deep-Link:** RAZOR escalation notifications include a direct link that opens Intel Hub with that incident pre-selected and the map centred on it.

---

## 5. Proximity Alerts and Radius Rings
The Monitored Locations layer supports proximity monitoring:

1. Click any blue location pin
2. The Drill-Down Panel opens
3. Use the **Radius slider** (1–100 km) to draw a ring
4. RAZOR incidents inside the ring are highlighted

**Standard thresholds:**
- Executive Protection: 25 km
- Site Security: 10 km
- Regional Monitoring: 100 km

---

## 6. Bulk Location Upload
Upload CSV or Excel files of locations to plot as a named set:

**Required columns:** name, lat, lng
**Optional columns:** type, country, riskLevel, notes

**Steps:**
1. Click Upload Locations in the left panel
2. Drag and drop your file
3. Review the parsed preview
4. Enter a Set Name (e.g. "Client Sites — EMEA Q2 2026")
5. Click Save to Database or Plot Only

Saved sets persist between sessions and appear in the Saved Location Sets panel.

---

## 7. Country Risk Choropleth
Countries are shaded by their risk score from the Country Risk Register:
- Dark Red = Extreme risk (80–100)
- Orange = High risk (60–79)
- Yellow = Medium risk (40–59)
- Green = Low risk (0–39)

Hover for a tooltip. Click a country to open its full risk profile in the Drill-Down Panel.

---

## 8. Operational Use Cases

**Executive Protection:**
Upload executive residence and office locations. Set 25 km proximity rings. Any new RAZOR incident within range triggers an alert.

**Client Site Assessment:**
Upload client sites from CSV. Enable the choropleth. Identify sites in high/extreme risk countries. Cross-reference with active RAZOR incidents.

**Regional Threat Briefing:**
Filter the RAZOR feed to a specific region. Enable the choropleth for visual context. Export a PDF snapshot for client briefings.
    `,
    quiz: [
      {
        id: "w3m3q1",
        question: "Intel Hub replaces which four separate tools?",
        options: [
          "RAZOR Bot, SOP Bot, Scorecard, and Reports Dashboard",
          "Geo Intel Map, Location Monitor, Intel Registers, and MonitorCore",
          "Case Management, Hours Capacity, Schedule, and Team Workload",
          "Risk Assessment, Compliance Tracker, Entity Register, and Subject Monitoring"
        ],
        correctIndex: 1,
        explanation: "Intel Hub consolidates Geo Intel Map, Location Monitor, Intel Registers, and MonitorCore into a single full-screen map interface."
      },
      {
        id: "w3m3q2",
        question: "A RAZOR incident pin is shown in orange. What severity does this indicate?",
        options: ["Critical", "High", "Medium", "Low"],
        correctIndex: 1,
        explanation: "Orange pins indicate High severity. Red = Critical, Yellow = Medium, Green = Low."
      },
      {
        id: "w3m3q3",
        question: "When conducting executive protection monitoring, what is the recommended proximity ring radius?",
        options: ["5 km", "10 km", "25 km", "100 km"],
        correctIndex: 2,
        explanation: "The standard threshold for Executive Protection is 25 km. Site Security uses 10 km and Regional Monitoring uses 100 km."
      },
      {
        id: "w3m3q4",
        question: "A client wants to upload 200 office locations to plot on the Intel Hub map. What is the correct approach?",
        options: [
          "Manually add each location one by one in the Location Monitor",
          "Use the Bulk Location Upload feature with a CSV file containing name, lat, lng columns",
          "Email the locations to the system administrator",
          "Use the RAZOR Bot to import the locations"
        ],
        correctIndex: 1,
        explanation: "Bulk Location Upload accepts CSV or Excel files. Required columns are name, lat, and lng. The set can be named and saved to the database for reuse."
      },
      {
        id: "w3m3q5",
        question: "What does a dark red country on the choropleth layer indicate?",
        options: [
          "The country has no data in the Country Risk Register",
          "The country has a low risk score (0-39)",
          "The country has an extreme risk score (80-100)",
          "The country has active RAZOR incidents only"
        ],
        correctIndex: 2,
        explanation: "Dark red indicates extreme risk (score 80-100) in the Country Risk Register choropleth. Green indicates low risk (0-39)."
      }
    ]
  },
    // ═══════════════════════════════════════════════════════════════════
  // WEEK 4 — MONITORING, OSINT, AND OPERATIONAL EXCELLENCE
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w4m1",
    weekNumber: 4,
    moduleNumber: 1,
    title: "Monitoring Operations — Boolean Search, Hit Classification, and Escalation",
    estimatedMinutes: 50,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/monitoring_4de57736.mp4",
    content: `
# Module 4.1 — Monitoring Operations

## Learning Objectives
- Construct effective boolean search queries
- Apply the hit classification framework
- Manage a monitoring search library
- Know when and how to escalate a monitoring finding

---

## 1. The Purpose of Monitoring

Monitoring is the ongoing collection and review of information about a subject, topic, or threat. Unlike a one-time report, monitoring is continuous — it provides early warning of emerging risks.

Monitoring is appropriate when:
- A subject requires ongoing observation (person, organisation, location, keyword)
- A threat landscape needs to be tracked over time
- An active case requires ongoing intelligence collection
- A client has requested continuous coverage

---

## 2. Boolean Search Query Construction

Effective monitoring depends on well-constructed search queries. Boolean logic allows you to control what results are returned.

**Core operators:**
- \`AND\` — narrows results: \`"John Smith" AND fraud\`
- \`OR\` — broadens results: \`"data breach" OR "cyber attack"\`
- \`NOT\` — excludes results: \`"security" NOT "home security"\`
- \`""\` — exact phrase: \`"insider threat"\`
- \`*\` — wildcard: \`phish*\` (matches phishing, phished, phisher)

**Building a query:**
1. Start with the core subject identifier (name, organisation, keyword)
2. Add risk-relevant terms using AND
3. Use OR to capture variants (aliases, abbreviations, common misspellings)
4. Use NOT to exclude irrelevant noise
5. Test the query before adding it to the library

**Example:** \`("Acme Corp" OR "Acme Corporation") AND (fraud OR "money laundering" OR "regulatory action" OR lawsuit)\`

---

## 3. Hit Classification

When a monitoring search returns a result, classify it before taking action:

| Classification | Description | Action |
|---------------|-------------|--------|
| **Critical** | Imminent threat to safety or security | Escalate immediately to supervisor and RAZOR |
| **High** | Significant threat requiring investigation | Create a case within 4 hours |
| **Medium** | Potential threat requiring monitoring | Log and review at next shift |
| **Low** | Background noise or false positive | Log and dismiss |

**The 3-source rule applies to monitoring hits:** Before escalating a finding, verify it against at least two additional independent sources. A single news article is not sufficient to escalate.

---

## 4. Documenting Negative Results

Documenting that a search returned no relevant results is as important as documenting hits. Negative results:
- Demonstrate that the monitoring is active and being executed
- Provide an audit trail for compliance purposes
- Establish a baseline against which future hits can be assessed

Log negative results with the date, search name, and a note confirming no relevant results were found.

---

## 5. Search Library Maintenance

A monitoring search library must be actively maintained:
- Review all searches quarterly
- Deactivate searches that are no longer relevant
- Update queries when the threat landscape changes
- Add new searches when new subjects or threats are identified

---

## 6. Platform-Specific Guidelines

| Platform | Key Rules |
|----------|----------|
| Social Media | Public posts only. Never create fake accounts. |
| Dark Web | Use approved tooling only. Document all access. |
| Company Registers | Publicly available — no restrictions. |
| News/Media | Verify before acting on single-source reports. |
| Satellite/Imagery | Document collection purpose and date. |
    `,
    quiz: [
      {
        id: "w4m1q1",
        question: "The boolean query '\"Acme Corp\" AND (fraud OR corruption)' will return results that:",
        options: [
          "Mention Acme Corp OR fraud OR corruption",
          "Mention Acme Corp AND either fraud or corruption",
          "Mention Acme Corp but NOT fraud or corruption",
          "Mention fraud and corruption but not Acme Corp"
        ],
        correctIndex: 1,
        explanation: "AND narrows results — both conditions must be met. OR broadens results — either condition can be met. This query returns results mentioning Acme Corp AND at least one of fraud or corruption."
      },
      {
        id: "w4m1q2",
        question: "A monitoring search returns a news article suggesting a subject may be under criminal investigation. Before escalating, you should:",
        options: [
          "Escalate immediately based on the single article",
          "Verify the finding against at least two additional independent sources before escalating",
          "Wait for the investigation to be confirmed before taking any action",
          "Inform the subject of the finding"
        ],
        correctIndex: 1,
        explanation: "The 3-source rule applies to monitoring hits. A single news article is insufficient to escalate — verify against at least two additional independent sources first."
      },
      {
        id: "w4m1q3",
        question: "Why is documenting negative monitoring results important?",
        options: [
          "It is not important — only hits need to be documented",
          "It demonstrates active monitoring, provides an audit trail, and establishes a baseline",
          "It is required only for compliance audits",
          "It helps the system learn which searches are ineffective"
        ],
        correctIndex: 1,
        explanation: "Negative results are as important as hits. They demonstrate the monitoring is active, provide an audit trail, and establish a baseline against which future hits can be assessed."
      },
      {
        id: "w4m1q4",
        question: "A monitoring hit classified as 'Critical' requires:",
        options: [
          "Logging and review at the next shift",
          "Creating a case within 4 hours",
          "Immediate escalation to supervisor and RAZOR",
          "Verification against three sources before any action"
        ],
        correctIndex: 2,
        explanation: "Critical hits — imminent threats to safety or security — require immediate escalation. Do not wait to verify against additional sources before escalating a Critical hit."
      },
      {
        id: "w4m1q5",
        question: "How often should a monitoring search library be reviewed?",
        options: [
          "Daily",
          "Monthly",
          "Quarterly",
          "Annually"
        ],
        correctIndex: 2,
        explanation: "Monitoring search libraries should be reviewed quarterly. Searches that are no longer relevant should be deactivated, and queries should be updated when the threat landscape changes."
      }
    ]
  },

  {
    id: "w4m2",
    weekNumber: 4,
    moduleNumber: 2,
    title: "Report Writing — Clarity, Structure, and Analytical Standards",
    estimatedMinutes: 45,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/automated_reports_917e9693.mp4",
    content: `
# Module 4.2 — Report Writing: Clarity, Structure, and Analytical Standards

## Learning Objectives
- Apply the principles of clear, professional intelligence writing
- Structure reports for different audiences (technical, management, executive)
- Avoid the most common writing failures in intelligence reports
- Use hedging language appropriately to convey confidence levels

---

## 1. The Purpose of an Intelligence Report

An intelligence report is a communication tool. Its purpose is to transfer your analytical conclusions to the reader in a way that enables them to make a decision. If the reader cannot understand your report, or cannot act on it, the report has failed — regardless of the quality of the underlying analysis.

---

## 2. Audience Awareness

Before writing, identify your audience:

| Audience | Needs | Format |
|---------|-------|--------|
| **Technical analyst** | Full methodology, all sources, detailed findings | Long-form with appendices |
| **Manager/SOM** | Key findings, risk rating, recommended actions | Executive summary + key findings |
| **Senior executive** | Bottom line up front, risk rating, one recommendation | One-page summary |
| **Legal/Compliance** | Defensible methodology, full evidence citations, chain of custody | Formal report with evidence register |

Write for your audience. A report written for a technical analyst will overwhelm a senior executive. A one-page summary will frustrate a lawyer who needs the full evidence trail.

---

## 3. Structure

A well-structured intelligence report follows a consistent pattern:

1. **Classification and metadata** — classification level, date, analyst name, case reference
2. **Executive Summary** — bottom line up front: what is the risk rating and what should the reader do?
3. **Subject Information** — who or what is being assessed
4. **Scope and Methodology** — what was investigated and how
5. **Findings** — the evidence, organised by theme or chronology
6. **Risk Rating / Assessment** — the overall conclusion with justification
7. **Recommendations** — specific, actionable, assigned, time-bound
8. **Sources** — full citation list
9. **Appendices** — supporting evidence, screenshots, evidence register

---

## 4. Writing Principles

**Bottom line up front (BLUF):** State your conclusion first, then support it with evidence. Do not make the reader wade through all the evidence before revealing the conclusion.

**Plain language:** Write in plain English. Avoid jargon, acronyms (without explanation), and unnecessarily complex sentence structures. If a 12-year-old cannot understand the sentence, rewrite it.

**Active voice:** "The subject was convicted of fraud in 2019" (passive) vs. "A court convicted the subject of fraud in 2019" (active). Active voice is clearer and more precise.

**Precision:** Use precise language. "The subject has a criminal record" is imprecise. "The subject was convicted of fraud by the Crown Court in March 2019 and sentenced to 18 months' imprisonment, suspended for two years" is precise.

---

## 5. Hedging Language and Confidence Levels

Not all findings are equally certain. Use hedging language to convey your confidence level:

| Confidence | Language |
|-----------|---------|
| **High** | "The evidence confirms...", "It is established that..." |
| **Medium** | "The evidence suggests...", "It is likely that...", "Available information indicates..." |
| **Low** | "It is possible that...", "Unconfirmed reporting suggests...", "It is alleged that..." |

Never use high-confidence language for a low-confidence finding. Never use low-confidence language for a confirmed fact.

---

## 6. Common Writing Failures

**Presenting inference as fact:** "The subject committed fraud" (not established) vs. "The evidence suggests the subject may have been involved in fraudulent activity" (appropriate hedging).

**Vague recommendations:** "Further investigation is recommended" tells the reader nothing. Who should investigate? What should they investigate? By when?

**Unsourced claims:** Every factual claim must have a citation. "The subject has a history of regulatory violations" — source?

**Burying the lead:** Putting the most important finding on page 8 of a 10-page report. Put it in the executive summary.

**Confirmation bias in writing:** Only including evidence that supports your conclusion and omitting contradictory evidence. This is both an analytical and ethical failure.
    `,
    quiz: [
      {
        id: "w4m2q1",
        question: "BLUF (Bottom Line Up Front) means:",
        options: [
          "Starting the report with the methodology section",
          "Stating your conclusion first, then supporting it with evidence",
          "Putting the most detailed findings at the bottom of the report",
          "Writing a brief summary at the end of the report"
        ],
        correctIndex: 1,
        explanation: "BLUF means the reader gets the key conclusion immediately — the risk rating and recommended action — before reading the supporting evidence. This is especially important for senior audiences who may not read the full report."
      },
      {
        id: "w4m2q2",
        question: "Which sentence uses appropriate hedging language for an unconfirmed finding?",
        options: [
          "'The subject committed fraud in 2019.'",
          "'It is established that the subject committed fraud.'",
          "'Unconfirmed reporting suggests the subject may have been involved in fraudulent activity in 2019.'",
          "'The subject is a fraudster.'"
        ],
        correctIndex: 2,
        explanation: "Unconfirmed findings must use low-confidence hedging language ('unconfirmed reporting suggests', 'it is alleged that', 'it is possible that'). Presenting unconfirmed findings as facts is a serious analytical failure."
      },
      {
        id: "w4m2q3",
        question: "A report written for a senior executive should:",
        options: [
          "Include full methodology, all sources, and detailed findings",
          "Be a one-page summary with the risk rating and one clear recommendation, bottom line up front",
          "Include an evidence register and chain of custody documentation",
          "Contain all appendices and supporting evidence"
        ],
        correctIndex: 1,
        explanation: "Senior executives need the bottom line — risk rating and recommended action — in a concise format. Full methodology and evidence detail belongs in the technical version of the report."
      },
      {
        id: "w4m2q4",
        question: "Which of the following is an example of a precise, well-written finding?",
        options: [
          "'The subject has a criminal record.'",
          "'The subject has been in trouble with the law.'",
          "'A court convicted the subject of fraud in March 2019 and sentenced them to 18 months' imprisonment, suspended for two years (Source: Crown Court records, accessed 10 April 2026).'",
          "'The subject may have committed a crime at some point.'"
        ],
        correctIndex: 2,
        explanation: "Precise findings include the specific offence, the court, the date, the sentence, and the source citation. Vague statements like 'has a criminal record' are imprecise and cannot be verified."
      },
      {
        id: "w4m2q5",
        question: "Omitting evidence that contradicts your conclusions is:",
        options: [
          "Acceptable if the contradictory evidence is from a low-reliability source",
          "A standard practice to keep reports concise",
          "Both an analytical and ethical failure",
          "Required when the evidence is subject to legal privilege"
        ],
        correctIndex: 2,
        explanation: "Omitting contradictory evidence (exculpatory evidence) is a serious failure. It produces a biased report, undermines the credibility of the analysis, and can expose the organisation to legal challenge."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // WEEKS 5–8 — ADVANCED INTELLIGENCE (8 and 12 week tracks)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w5m1",
    weekNumber: 5,
    moduleNumber: 1,
    title: "Financial Crime Intelligence — Typologies, Red Flags, and Investigation Methodology",
    estimatedMinutes: 65,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/financial_inv_a900018d.mp4",
    content: `
# Module 5.1 — Financial Crime Intelligence

## Learning Objectives
- Identify the main financial crime typologies relevant to intelligence work
- Recognise red flags for money laundering, fraud, and bribery
- Apply a structured financial crime investigation methodology
- Understand the regulatory reporting obligations

---

## 1. Financial Crime Typologies

Financial crime is not a single offence — it is a category covering a range of criminal activities that involve the financial system. The main typologies relevant to intelligence work are:

### Money Laundering
The process of making criminally obtained funds appear legitimate. It typically occurs in three stages:
1. **Placement** — introducing criminal funds into the financial system (cash deposits, currency exchange)
2. **Layering** — obscuring the trail through complex transactions (wire transfers, shell companies, cryptocurrency)
3. **Integration** — the funds re-enter the legitimate economy appearing clean (property purchase, investment)

### Fraud
Dishonest deception for financial gain. Common types include:
- **Invoice fraud** — fake or manipulated invoices submitted for payment
- **Identity fraud** — using another person's identity to obtain credit or assets
- **Procurement fraud** — manipulation of purchasing processes for personal gain
- **Investment fraud** — false representations to induce investment

### Bribery and Corruption
Offering, giving, receiving, or soliciting something of value to influence an action. Key indicators include:
- Payments to third parties in high-risk jurisdictions without clear business purpose
- Unusually high agent commissions
- Payments that do not match the stated service

### Sanctions Evasion
Deliberately circumventing financial sanctions through:
- Using front companies or nominees to disguise the true beneficial owner
- Routing transactions through non-sanctioned jurisdictions
- Using cryptocurrency to move value outside the traditional financial system

---

## 2. Red Flags

Red flags are indicators that warrant further investigation. They are not proof of wrongdoing — they are signals that require explanation.

**Structural red flags:**
- Complex ownership structures with no apparent business purpose
- Registered in high-risk or secrecy jurisdictions
- Frequent changes in directors, shareholders, or registered address
- Mismatch between stated business activity and actual transactions

**Transactional red flags:**
- Transactions inconsistent with the stated business purpose
- Round-number transactions (e.g., exactly £10,000, £50,000)
- Rapid movement of funds through multiple accounts
- Transactions to or from high-risk jurisdictions
- Payments to individuals rather than businesses for business services

**Behavioural red flags:**
- Reluctance to provide documentation or explanation
- Inconsistencies between stated and verified information
- Unusual urgency to complete transactions
- Requests to bypass normal due diligence processes

---

## 3. Investigation Methodology

A financial crime investigation follows the same core methodology as any intelligence investigation, with additional focus on:

1. **Transaction mapping** — trace the flow of funds from source to destination
2. **Entity mapping** — identify all entities involved in the transaction chain
3. **Typology matching** — does the pattern match a known financial crime typology?
4. **Regulatory check** — are any entities subject to regulatory action or sanctions?
5. **Adverse media** — has the financial crime been reported or alleged publicly?

---

## 4. Regulatory Reporting Obligations

If your investigation identifies a suspicion of money laundering or terrorist financing, you may have a legal obligation to submit a Suspicious Activity Report (SAR) to the relevant Financial Intelligence Unit (FIU). This obligation varies by jurisdiction and by the regulated status of your organisation. Always escalate to Compliance before submitting or deciding not to submit a SAR.

**Tipping off:** Once a SAR has been submitted or is being considered, you must not inform the subject that they are under suspicion. Tipping off is a criminal offence in most jurisdictions.
    `,
    quiz: [
      {
        id: "w5m1q1",
        question: "The three stages of money laundering are:",
        options: [
          "Collection, Transfer, Withdrawal",
          "Placement, Layering, Integration",
          "Deposit, Movement, Extraction",
          "Concealment, Transfer, Recovery"
        ],
        correctIndex: 1,
        explanation: "Placement (introducing funds into the financial system), Layering (obscuring the trail), and Integration (re-entering the legitimate economy) are the three classic stages of money laundering."
      },
      {
        id: "w5m1q2",
        question: "A red flag in financial crime intelligence is:",
        options: [
          "Proof that a crime has been committed",
          "An indicator that warrants further investigation — not proof of wrongdoing",
          "A confirmed sanctions hit",
          "A regulatory enforcement notice"
        ],
        correctIndex: 1,
        explanation: "Red flags are indicators that require explanation, not proof of wrongdoing. They direct further investigation — the analyst must determine whether there is an innocent explanation or whether the red flag is evidence of criminal activity."
      },
      {
        id: "w5m1q3",
        question: "Tipping off means:",
        options: [
          "Providing an anonymous tip to law enforcement",
          "Informing a subject that they are under suspicion after a SAR has been submitted or is being considered",
          "Sharing intelligence with a third party without authorisation",
          "Escalating a finding to the Compliance team"
        ],
        correctIndex: 1,
        explanation: "Tipping off is informing a subject that they are under suspicion after a SAR has been submitted or is being considered. It is a criminal offence in most jurisdictions and can compromise law enforcement investigations."
      },
      {
        id: "w5m1q4",
        question: "Round-number transactions (e.g., exactly £10,000) are a red flag because:",
        options: [
          "They are always evidence of money laundering",
          "Legitimate transactions are always for odd amounts",
          "They may indicate structuring — deliberately keeping transactions below reporting thresholds",
          "They are prohibited by banking regulations"
        ],
        correctIndex: 2,
        explanation: "Round-number transactions can indicate structuring (also known as 'smurfing') — deliberately keeping transactions below reporting thresholds to avoid triggering automatic reports. This is itself a financial crime."
      },
      {
        id: "w5m1q5",
        question: "If your investigation identifies a suspicion of money laundering, you should:",
        options: [
          "Immediately inform the subject so they can explain",
          "Submit a SAR yourself without consulting anyone",
          "Escalate to Compliance before submitting or deciding not to submit a SAR",
          "Close the case — financial crime is outside the scope of intelligence work"
        ],
        correctIndex: 2,
        explanation: "Always escalate to Compliance before taking action on a potential SAR. The decision to submit (or not submit) a SAR has significant legal implications and must be made by authorised personnel."
      }
    ]
  },

  {
    id: "w5m2",
    weekNumber: 5,
    moduleNumber: 2,
    title: "Cryptocurrency Intelligence — Blockchain Analysis and Wallet Tracing",
    estimatedMinutes: 60,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/entity_register_ce49d307.mp4",
    content: `
# Module 5.2 — Cryptocurrency Intelligence

## Learning Objectives
- Understand the basics of blockchain technology relevant to intelligence work
- Apply wallet tracing methodology
- Identify risk indicators in cryptocurrency transactions
- Know the limits of cryptocurrency intelligence

---

## 1. Why Cryptocurrency Intelligence Matters

Cryptocurrency is increasingly used in financial crime — for money laundering, ransomware payments, sanctions evasion, and fraud. Intelligence analysts need to understand the basics of blockchain analysis to assess cryptocurrency-related risk.

---

## 2. Blockchain Basics

A blockchain is a public, distributed ledger that records all transactions on a cryptocurrency network. Key concepts:

- **Wallet address** — a unique identifier (like a bank account number) used to send and receive cryptocurrency
- **Transaction** — a transfer of cryptocurrency from one wallet to another, permanently recorded on the blockchain
- **Public key** — the wallet address (visible to everyone)
- **Private key** — the password that controls the wallet (never visible)
- **Block explorer** — a public tool that allows anyone to view all transactions on a blockchain (e.g., Etherscan for Ethereum, Blockchain.com for Bitcoin)

**Key difference from traditional finance:** Blockchain transactions are pseudonymous (not anonymous). The wallet addresses are public, but the identity of the wallet owner is not automatically known. Intelligence work involves linking wallet addresses to real-world identities.

---

## 3. Wallet Tracing Methodology

1. **Identify the starting wallet** — the wallet address associated with the subject or transaction of interest
2. **Map incoming and outgoing transactions** — use a block explorer to trace all transactions to and from the wallet
3. **Identify exchange interactions** — when cryptocurrency moves to a regulated exchange, the exchange may have KYC (Know Your Customer) data linking the wallet to a real identity
4. **Identify mixing or tumbling** — mixing services deliberately obscure the transaction trail. Their use is a significant red flag.
5. **Risk score the wallet** — commercial blockchain analytics tools provide risk scores based on the wallet's transaction history and connections to known illicit addresses
6. **Document the chain** — map the full transaction chain from source to destination

---

## 4. Risk Indicators

| Indicator | Significance |
|-----------|-------------|
| Transactions with known darknet markets | High risk |
| Use of mixing/tumbling services | High risk |
| Transactions with sanctioned addresses | Critical |
| Rapid movement through multiple wallets | Medium-High risk |
| Large transactions with no apparent business purpose | Medium risk |
| Transactions with high-risk exchanges (no KYC) | Medium-High risk |

---

## 5. Limits of Cryptocurrency Intelligence

- **Pseudonymity** — wallet addresses are public but owners are not automatically identifiable without additional intelligence
- **Mixing services** — deliberately obscure transaction trails and may defeat tracing
- **Privacy coins** (Monero, Zcash) — designed to be untraceable; blockchain analysis is significantly limited
- **Jurisdiction** — cryptocurrency operates across borders; legal authority to compel exchange data varies by jurisdiction
- **Volatility** — cryptocurrency values change rapidly; document the value at the time of the transaction, not at the time of the report
    `,
    quiz: [
      {
        id: "w5m2q1",
        question: "Blockchain transactions are best described as:",
        options: [
          "Completely anonymous — no one can trace them",
          "Pseudonymous — wallet addresses are public but owner identities are not automatically known",
          "Fully identified — all transactions are linked to real-world identities",
          "Private — only the parties to a transaction can see it"
        ],
        correctIndex: 1,
        explanation: "Blockchain transactions are pseudonymous. The wallet addresses and transaction amounts are publicly visible on the blockchain, but the real-world identity of the wallet owner is not automatically known — intelligence work involves linking addresses to identities."
      },
      {
        id: "w5m2q2",
        question: "A mixing or tumbling service is significant in cryptocurrency intelligence because:",
        options: [
          "It converts cryptocurrency to cash",
          "It deliberately obscures the transaction trail — its use is a significant red flag",
          "It is a regulated exchange that holds KYC data",
          "It converts one cryptocurrency to another"
        ],
        correctIndex: 1,
        explanation: "Mixing services pool transactions from multiple users to obscure the trail between sender and recipient. Their use is a significant red flag because they are primarily used to evade detection."
      },
      {
        id: "w5m2q3",
        question: "When documenting the value of a cryptocurrency transaction, you should record:",
        options: [
          "The current market value at the time of writing the report",
          "The value at the time of the transaction, not at the time of the report",
          "The highest value the cryptocurrency has ever reached",
          "The average value over the past 30 days"
        ],
        correctIndex: 1,
        explanation: "Cryptocurrency values are highly volatile. Always document the value at the time of the transaction — this is the economically relevant figure. The current value at the time of the report may be significantly different."
      },
      {
        id: "w5m2q4",
        question: "A block explorer is:",
        options: [
          "A tool for mining cryptocurrency",
          "A public tool that allows anyone to view all transactions on a blockchain",
          "A private database held by cryptocurrency exchanges",
          "A law enforcement tool for tracing criminal transactions"
        ],
        correctIndex: 1,
        explanation: "Block explorers (e.g., Etherscan, Blockchain.com) are public tools that allow anyone to view the full transaction history of any wallet address on the blockchain. They are the starting point for cryptocurrency intelligence."
      },
      {
        id: "w5m2q5",
        question: "Privacy coins (Monero, Zcash) present a challenge for cryptocurrency intelligence because:",
        options: [
          "They are illegal in all jurisdictions",
          "They are designed to be untraceable — blockchain analysis is significantly limited",
          "They require a special licence to analyse",
          "They are only used by legitimate businesses"
        ],
        correctIndex: 1,
        explanation: "Privacy coins use cryptographic techniques to obscure transaction details. Unlike Bitcoin or Ethereum, the transaction graph is not publicly visible, making blockchain analysis significantly more difficult."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // WEEKS 6–8 — ADVANCED MODULES
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w6m1",
    weekNumber: 6,
    moduleNumber: 1,
    title: "OSINT Tradecraft — Advanced Search Techniques and Source Validation",
    estimatedMinutes: 55,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/subject_monitoring_330de728.mp4",
    content: `
# Module 6.1 — OSINT Tradecraft

## Learning Objectives
- Apply advanced search operators across multiple platforms
- Use OSINT frameworks and tools systematically
- Validate sources and assess information reliability
- Maintain operational security during OSINT collection

---

## 1. Advanced Search Operators

Beyond basic boolean operators, search engines support a range of advanced operators:

| Operator | Function | Example |
|----------|---------|---------|
| \`site:\` | Restrict to a specific domain | \`site:linkedin.com "John Smith"\` |
| \`filetype:\` | Search for specific file types | \`"Acme Corp" filetype:pdf\` |
| \`intitle:\` | Search page titles | \`intitle:"John Smith" fraud\` |
| \`inurl:\` | Search URLs | \`inurl:acmecorp.com\` |
| \`cache:\` | View cached version of a page | \`cache:acmecorp.com\` |
| \`before:\` / \`after:\` | Date-restricted search | \`"John Smith" fraud after:2022-01-01\` |
| \`-\` | Exclude a term | \`"John Smith" -"John Smith Jr"\` |

---

## 2. The OSINT Framework

OSINT collection should follow a structured framework:

1. **Define the collection objective** — what specific information are you trying to find?
2. **Identify potential sources** — where might this information exist?
3. **Prioritise sources** — which sources are most likely to have reliable, relevant information?
4. **Execute collection** — systematically work through each source
5. **Validate findings** — apply the 3-source rule
6. **Document** — record every source accessed, whether or not it produced relevant results

---

## 3. Key OSINT Source Categories

**Corporate and financial records:**
- Companies House (UK), SEC EDGAR (US), OpenCorporates (global)
- Commercial credit databases
- UBO registers (where available)

**Legal and regulatory records:**
- Court records (PACER in US, CourtServe in UK)
- Regulatory enforcement databases (FCA, SEC, FTC, ICO)
- Insolvency registers

**Geospatial and imagery:**
- Google Maps, Google Earth, Bing Maps
- Sentinel Hub (satellite imagery)
- Overpass Turbo (OpenStreetMap data)

**People and identity:**
- LinkedIn, professional directories
- Electoral registers (where publicly available)
- Obituaries and genealogy databases (for historical research)

---

## 4. Operational Security (OPSEC)

When conducting OSINT collection, your digital footprint can alert the subject that they are being researched. Apply OPSEC principles:

- Use a dedicated research browser profile (not your personal browser)
- Do not log into personal accounts during research sessions
- Be aware that some websites log visitor IP addresses and may alert the subject
- Use a VPN or isolated research environment for sensitive collections
- Do not visit the subject's personal social media profiles from accounts that can be linked to you or your organisation

---

## 5. The Wayback Machine and Cached Content

Subjects sometimes delete online content when they become aware of scrutiny. The Wayback Machine (web.archive.org) and Google Cache preserve historical versions of web pages.

Use these tools to:
- Recover deleted content
- Establish when content was first published
- Compare current and historical versions of a website or profile
- Document content that has since been removed
    `,
    quiz: [
      {
        id: "w6m1q1",
        question: "The search operator 'site:linkedin.com \"John Smith\"' will:",
        options: [
          "Search all websites for John Smith and LinkedIn",
          "Search only LinkedIn for pages containing 'John Smith'",
          "Exclude LinkedIn from the search results",
          "Search LinkedIn for all employees named John"
        ],
        correctIndex: 1,
        explanation: "The site: operator restricts results to a specific domain. Combined with the exact phrase search, this query returns only LinkedIn pages containing the exact phrase 'John Smith'."
      },
      {
        id: "w6m1q2",
        question: "Operational Security (OPSEC) in OSINT collection means:",
        options: [
          "Keeping your investigation secret from your manager",
          "Using encryption for all report files",
          "Managing your digital footprint to avoid alerting the subject that they are being researched",
          "Obtaining legal authorisation before collecting any data"
        ],
        correctIndex: 2,
        explanation: "OPSEC in OSINT means being aware that your collection activities can leave a digital footprint. Visiting a subject's LinkedIn profile from your personal account, for example, may alert them that they are being researched."
      },
      {
        id: "w6m1q3",
        question: "The Wayback Machine is useful for:",
        options: [
          "Translating foreign language content",
          "Recovering deleted web content and comparing historical versions of websites",
          "Accessing dark web content safely",
          "Verifying the identity of social media account holders"
        ],
        correctIndex: 1,
        explanation: "The Wayback Machine (web.archive.org) archives historical versions of websites. It is invaluable for recovering content that has been deleted and for establishing when content was first published."
      },
      {
        id: "w6m1q4",
        question: "The search operator 'filetype:pdf \"Acme Corp\"' will return:",
        options: [
          "All web pages mentioning Acme Corp",
          "PDF documents containing the phrase 'Acme Corp'",
          "PDF files from the Acme Corp website only",
          "Images of Acme Corp documents"
        ],
        correctIndex: 1,
        explanation: "The filetype: operator restricts results to a specific file type. This query returns PDF documents containing the exact phrase 'Acme Corp' — useful for finding annual reports, legal filings, and other formal documents."
      },
      {
        id: "w6m1q5",
        question: "PACER and CourtServe are examples of:",
        options: [
          "Social media monitoring tools",
          "Cryptocurrency blockchain explorers",
          "Court records databases",
          "Corporate registry databases"
        ],
        correctIndex: 2,
        explanation: "PACER (US) and CourtServe (UK) are court records databases that provide access to civil and criminal court filings. They are primary sources for legal history research."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // WEEKS 9–12 — OPERATIONAL EXCELLENCE (12 week track only)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "w9m1",
    weekNumber: 9,
    moduleNumber: 1,
    title: "Analytical Techniques — Link Analysis, Timeline Reconstruction, and Pattern of Life",
    estimatedMinutes: 60,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/exec_summary_8baf09a5.mp4",
    content: `
# Module 9.1 — Advanced Analytical Techniques

## Learning Objectives
- Apply link analysis to map relationships between entities
- Construct defensible investigation timelines
- Use pattern of life analysis to identify anomalies
- Apply structured analytical techniques to reduce bias

---

## 1. Link Analysis

Link analysis maps the relationships between entities (people, organisations, locations, events, financial accounts). It is used to:
- Identify connections between subjects that are not immediately obvious
- Map networks of associates, shell companies, or financial flows
- Identify key nodes (entities with many connections) in a network

**How to build a link chart:**
1. Start with the primary subject at the centre
2. Add all directly connected entities (associates, companies, accounts)
3. Add second-degree connections (connections of connections)
4. Note the nature of each connection (director, shareholder, family member, business partner)
5. Identify any entities that appear in multiple parts of the network (key nodes)

**Key question:** Are the connections between entities explainable by legitimate business or personal relationships, or do they suggest coordination for an improper purpose?

---

## 2. Timeline Reconstruction

A timeline is a chronological record of events relevant to an investigation. It is used to:
- Establish the sequence of events
- Identify gaps in the evidence
- Test whether a subject's account of events is consistent with the evidence
- Identify patterns (e.g., transactions that always occur on the same day of the month)

**Building a defensible timeline:**
- Every entry must have a source citation
- Note the source's reliability alongside each entry
- Distinguish between events that are confirmed and those that are alleged or inferred
- Use consistent time formats (UTC for international investigations)
- Identify gaps explicitly — "No evidence of activity between X and Y dates"

---

## 3. Pattern of Life Analysis

Pattern of life analysis establishes what is normal behaviour for a subject, so that anomalies can be identified. It is used in:
- Monitoring operations (what is the subject's normal online activity?)
- Fraud investigations (what is the normal pattern of transactions?)
- Threat assessment (what is the normal pattern of movement for a person of interest?)

**Steps:**
1. Establish the baseline — what is normal for this subject?
2. Identify deviations from the baseline
3. Assess whether deviations have an innocent explanation
4. Escalate significant, unexplained deviations

---

## 4. Structured Analytical Techniques (SATs)

SATs are methods designed to reduce cognitive bias in analysis. Key techniques:

**Analysis of Competing Hypotheses (ACH):**
1. Identify all plausible hypotheses (explanations for the evidence)
2. List the key evidence
3. For each piece of evidence, assess whether it is consistent or inconsistent with each hypothesis
4. The hypothesis that is most consistent with the evidence (and least inconsistent) is the most likely explanation

**Devil's Advocate:**
Deliberately argue the opposite of your current conclusion. What evidence would support the alternative hypothesis? This technique is particularly useful for challenging confirmation bias.

**Key Assumptions Check:**
List all the assumptions underlying your analysis. For each assumption, ask: what if this assumption is wrong? How would that change your conclusions?
    `,
    quiz: [
      {
        id: "w9m1q1",
        question: "In link analysis, a 'key node' is:",
        options: [
          "The primary subject of the investigation",
          "An entity with many connections that appears in multiple parts of the network",
          "A confirmed criminal associate",
          "The most recent connection identified"
        ],
        correctIndex: 1,
        explanation: "Key nodes are entities with many connections — they appear in multiple parts of the network and may be central to coordinating or facilitating the activity being investigated."
      },
      {
        id: "w9m1q2",
        question: "Pattern of life analysis is used to:",
        options: [
          "Predict future criminal activity",
          "Establish what is normal behaviour for a subject so that anomalies can be identified",
          "Map financial transaction flows",
          "Identify sanctions matches"
        ],
        correctIndex: 1,
        explanation: "Pattern of life analysis establishes a baseline of normal behaviour. Deviations from this baseline are potential indicators of interest — though they must be assessed for innocent explanations before drawing conclusions."
      },
      {
        id: "w9m1q3",
        question: "Analysis of Competing Hypotheses (ACH) is designed to:",
        options: [
          "Confirm the analyst's initial hypothesis",
          "Reduce cognitive bias by systematically testing all plausible explanations against the evidence",
          "Speed up the analysis process",
          "Identify the most complex explanation for the evidence"
        ],
        correctIndex: 1,
        explanation: "ACH is a structured analytical technique designed to reduce confirmation bias. By systematically testing all plausible hypotheses against the evidence, it helps analysts avoid anchoring on their initial conclusion."
      },
      {
        id: "w9m1q4",
        question: "When building an investigation timeline, gaps in the evidence should be:",
        options: [
          "Filled with reasonable inferences to maintain narrative flow",
          "Omitted to keep the timeline concise",
          "Identified explicitly — 'No evidence of activity between X and Y dates'",
          "Treated as evidence that nothing happened during that period"
        ],
        correctIndex: 2,
        explanation: "Gaps must be explicitly identified. They may represent missing evidence that needs to be sought, or they may be significant in themselves (e.g., a subject who normally communicates daily going silent for a week)."
      },
      {
        id: "w9m1q5",
        question: "The Devil's Advocate technique involves:",
        options: [
          "Interviewing hostile witnesses",
          "Deliberately arguing the opposite of your current conclusion to challenge your assumptions",
          "Presenting the worst-case scenario to the requester",
          "Assigning the most difficult cases to the most experienced analyst"
        ],
        correctIndex: 1,
        explanation: "The Devil's Advocate technique deliberately challenges the analyst's current conclusion by arguing the opposite. This is a powerful tool for identifying confirmation bias and testing the strength of the evidence."
      }
    ]
  },

  {
    id: "w10m1",
    weekNumber: 10,
    moduleNumber: 1,
    title: "Stakeholder Management — Briefing, Communication, and Managing Expectations",
    estimatedMinutes: 45,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/hub_c9e57f99.mp4",
    content: `
# Module 10.1 — Stakeholder Management

## Learning Objectives
- Identify and manage different stakeholder types
- Deliver effective intelligence briefings
- Manage requester expectations throughout the intelligence cycle
- Handle difficult stakeholder situations professionally

---

## 1. Understanding Your Stakeholders

In intelligence operations, you will work with multiple stakeholder types, each with different needs, priorities, and levels of intelligence literacy:

| Stakeholder | Needs | Communication Style |
|------------|-------|-------------------|
| **Requester** | Timely, actionable intelligence that answers their specific question | Regular updates, clear conclusions, practical recommendations |
| **Manager/SOM** | Operational oversight, quality assurance, risk escalation | Concise status updates, early warning of issues |
| **Legal/Compliance** | Defensible methodology, documented lawful basis, evidence trail | Formal, precise, fully documented |
| **Senior Executive** | Strategic insight, risk rating, one clear recommendation | One-page summary, BLUF, no jargon |
| **External Client** | Value for money, timely delivery, professional output | Formal reports, regular status calls |

---

## 2. Managing Expectations

The most common source of stakeholder dissatisfaction is unmet expectations. Manage expectations proactively:

**At intake:**
- Confirm the exact question being asked
- Confirm the SLA and what will be delivered
- Flag any limitations (e.g., "We may not be able to find financial data if the company is not registered in a jurisdiction with public filings")

**During the work:**
- Provide regular progress updates — do not go silent
- Flag blockers early — do not wait until the deadline to say you cannot deliver
- If the scope needs to change, discuss and agree it before expanding or contracting the work

**At delivery:**
- Confirm the requester has received and understood the output
- Offer to brief the requester verbally if the report is complex
- Ask for feedback — this improves future work

---

## 3. Delivering an Intelligence Briefing

A verbal briefing is often more effective than a written report for senior audiences. Structure:

1. **Bottom line up front** — state the risk rating and key recommendation in the first 30 seconds
2. **Key findings** — the three to five most important findings, with brief supporting evidence
3. **Confidence level** — how confident are you in the findings?
4. **Limitations** — what could not be determined and why?
5. **Recommended next steps** — what should the audience do with this intelligence?
6. **Questions** — invite questions and answer them precisely

---

## 4. Handling Difficult Situations

**The requester disagrees with your findings:** Explain your methodology and evidence. If they have additional information that changes the picture, incorporate it. Do not change your findings simply because the requester wants a different answer.

**The requester asks for more than was agreed:** Discuss the scope change formally. Additional work requires additional time and may affect the SLA.

**The findings are sensitive or unwelcome:** Deliver difficult findings professionally and without editorialising. Your job is to report what the evidence shows, not to manage the requester's reaction to it.

**The requester asks you to omit a finding:** This is a serious situation. Omitting material findings from an intelligence report is an ethical violation. Escalate to your manager if a requester pressures you to alter or omit findings.
    `,
    quiz: [
      {
        id: "w10m1q1",
        question: "When should you inform a requester that you are at risk of missing an SLA?",
        options: [
          "After the SLA has been missed",
          "On the day of the deadline",
          "As soon as you identify the risk — do not wait",
          "Only if the delay is more than 48 hours"
        ],
        correctIndex: 2,
        explanation: "Early warning of SLA risk is a professional standard. Requesters need time to manage their own stakeholders and expectations. Informing them after the deadline has passed is too late."
      },
      {
        id: "w10m1q2",
        question: "A requester asks you to omit a finding from your report because it reflects badly on their team. You should:",
        options: [
          "Omit the finding to maintain a good working relationship",
          "Include a softened version of the finding",
          "Refuse to omit the finding and escalate to your manager if the requester continues to pressure you",
          "Omit the finding but note it in your personal records"
        ],
        correctIndex: 2,
        explanation: "Omitting material findings is an ethical violation. Intelligence reports must reflect the evidence. If a requester pressures you to alter or omit findings, escalate to your manager immediately."
      },
      {
        id: "w10m1q3",
        question: "When delivering an intelligence briefing to a senior executive, you should:",
        options: [
          "Present all findings in chronological order with full source citations",
          "State the risk rating and key recommendation in the first 30 seconds, then cover key findings",
          "Begin with the methodology to establish credibility",
          "Present all findings equally without prioritising"
        ],
        correctIndex: 1,
        explanation: "Senior executives need the bottom line immediately. State the risk rating and recommendation first, then cover the key findings. Detailed methodology and evidence belong in the written report, not the verbal briefing."
      },
      {
        id: "w10m1q4",
        question: "A requester disagrees with your risk rating. You should:",
        options: [
          "Change the rating to match their preference",
          "Explain your methodology and evidence; incorporate any additional information they provide; do not change findings simply because the requester wants a different answer",
          "Escalate to your manager to resolve the disagreement",
          "Issue two versions of the report — one with your rating and one with theirs"
        ],
        correctIndex: 1,
        explanation: "Analytical independence is a core professional standard. Explain your reasoning clearly. If the requester has additional information that genuinely changes the picture, incorporate it. But do not change findings to please the requester."
      },
      {
        id: "w10m1q5",
        question: "At the intake stage of a new request, you should:",
        options: [
          "Begin research immediately to meet the SLA",
          "Confirm the exact question, the SLA, what will be delivered, and flag any known limitations",
          "Ask the requester to provide all the information you will need",
          "Confirm only the deadline — the scope can be defined later"
        ],
        correctIndex: 1,
        explanation: "Expectation management starts at intake. Confirming the exact question, deliverable, SLA, and known limitations prevents misunderstandings and scope disputes later in the process."
      }
    ]
  },

  {
    id: "w11m1",
    weekNumber: 11,
    moduleNumber: 1,
    title: "Quality Assurance and Peer Review — Standards, Process, and Feedback",
    estimatedMinutes: 40,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/scorecard_91948318.mp4",
    content: `
# Module 11.1 — Quality Assurance and Peer Review

## Learning Objectives
- Apply the QC checklist systematically
- Conduct an effective peer review
- Give and receive analytical feedback professionally
- Understand the role of QA in maintaining intelligence standards

---

## 1. Why QA Matters

Intelligence products inform decisions. A report with errors, unsourced claims, or analytical failures can lead to wrong decisions with significant consequences. Quality assurance is the process that catches errors before they reach the requester.

QA is not about finding fault — it is about ensuring the product meets the professional standard required.

---

## 2. The QC Checklist

Before submitting any report for peer review, complete a self-review against this checklist:

**Evidence and sourcing:**
- [ ] Every factual claim has a source citation
- [ ] Sources are cited with URL/reference and access date
- [ ] No Wikipedia or other non-primary sources cited as primary
- [ ] The 3-source rule has been applied to all key findings

**Analysis:**
- [ ] Risk rating is directly supported by the findings
- [ ] Confirmed facts, reasonable inferences, and unverified allegations are clearly distinguished
- [ ] No unverified speculation is presented as fact
- [ ] Exculpatory evidence is included
- [ ] No confirmation bias — contradictory evidence has been considered

**Compliance:**
- [ ] GDPR lawful basis is documented (for reports involving named individuals)
- [ ] Classification level is assigned
- [ ] Data minimisation principle has been applied

**Writing:**
- [ ] Executive summary states the risk rating and key recommendation clearly
- [ ] Report is written in plain language
- [ ] No unexplained jargon or acronyms
- [ ] Recommendations are specific, assigned, and time-bound

---

## 3. Conducting a Peer Review

When reviewing another analyst's work:

1. **Read the executive summary first** — does it clearly state the risk rating and recommendation?
2. **Check the key findings** — are they supported by the evidence cited?
3. **Spot-check sources** — access at least three cited sources to verify they say what the report claims
4. **Check the risk rating** — is it proportionate to the findings?
5. **Check for missing evidence** — is there anything obvious that should have been searched but was not?
6. **Check the recommendations** — are they specific, assigned, and time-bound?

---

## 4. Giving Feedback

Effective feedback is:
- **Specific** — "The risk rating is not supported by the evidence in section 3" rather than "The risk rating seems wrong"
- **Evidence-based** — refer to specific sections, findings, or sources
- **Constructive** — suggest how to fix the issue, not just that it is wrong
- **Timely** — provide feedback promptly so the analyst can revise before the SLA

---

## 5. Receiving Feedback

- Do not take feedback personally — it is about the product, not the person
- Ask for clarification if feedback is unclear
- Do not argue against feedback without evidence — if you disagree, explain why with reference to the evidence
- Thank the reviewer — peer review improves the product and your own analytical skills
    `,
    quiz: [
      {
        id: "w11m1q1",
        question: "The purpose of QA in intelligence work is:",
        options: [
          "To find fault with the analyst's work",
          "To ensure the product meets the professional standard required before reaching the requester",
          "To add additional findings to the report",
          "To reduce the length of reports"
        ],
        correctIndex: 1,
        explanation: "QA is about quality, not fault-finding. Its purpose is to catch errors, unsourced claims, and analytical failures before they reach the requester and inform decisions."
      },
      {
        id: "w11m1q2",
        question: "When conducting a peer review, you should spot-check sources by:",
        options: [
          "Trusting that the analyst has cited them correctly",
          "Accessing at least three cited sources to verify they say what the report claims",
          "Checking only the most important sources",
          "Reviewing the source list for completeness only"
        ],
        correctIndex: 1,
        explanation: "Spot-checking sources is essential. Analysts sometimes misread or misrepresent sources — spot-checking catches these errors before they reach the requester."
      },
      {
        id: "w11m1q3",
        question: "Effective peer review feedback is:",
        options: [
          "General — 'This report needs more work'",
          "Specific, evidence-based, constructive, and timely",
          "Delivered verbally only to avoid creating a paper trail",
          "Limited to grammar and spelling"
        ],
        correctIndex: 1,
        explanation: "Effective feedback is specific (which section, which finding), evidence-based (why is it wrong), constructive (how to fix it), and timely (so the analyst can revise before the SLA)."
      },
      {
        id: "w11m1q4",
        question: "If you disagree with peer review feedback, you should:",
        options: [
          "Ignore it and submit the report as is",
          "Accept it without question",
          "Explain why you disagree with reference to the evidence, and discuss with the reviewer",
          "Escalate to your manager immediately"
        ],
        correctIndex: 2,
        explanation: "Analytical disagreements are healthy and should be resolved through evidence-based discussion. If you have evidence that supports your original position, present it. If the reviewer has a valid point, incorporate it."
      },
      {
        id: "w11m1q5",
        question: "Which of the following should be checked in the compliance section of the QC checklist?",
        options: [
          "Whether the report is the right length",
          "Whether the GDPR lawful basis is documented for reports involving named individuals",
          "Whether the analyst has worked the correct number of hours",
          "Whether the report has been formatted correctly"
        ],
        correctIndex: 1,
        explanation: "The GDPR lawful basis must be documented before any research on named individuals begins. The QC checklist verifies this has been done — without it, the research may be unlawful."
      }
    ]
  },

  {
    id: "w12m1",
    weekNumber: 12,
    moduleNumber: 1,
    title: "Operational Excellence — Continuous Improvement, Metrics, and Professional Development",
    estimatedMinutes: 40,
    videoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663363847833/aTi6B8eQvGuGcomgDCQVGo/overview_5ccbe22f.mp4",
    content: `
# Module 12.1 — Operational Excellence

## Learning Objectives
- Understand the role of metrics in intelligence operations
- Apply continuous improvement principles to your work
- Plan your professional development as an intelligence analyst
- Understand the career pathways in intelligence operations

---

## 1. Measuring Intelligence Operations

Effective intelligence operations are measurable. Key metrics include:

| Metric | What it Measures |
|--------|----------------|
| **SLA compliance rate** | % of cases delivered on time |
| **QC pass rate** | % of reports passing peer review first time |
| **Requester satisfaction** | Feedback scores from requesters |
| **Average handling time (AHT)** | Average hours per case type |
| **Escalation rate** | % of cases requiring escalation |
| **Source diversity** | Average number of source types per report |

These metrics are not just management tools — they are professional development tools. Tracking your own performance against these metrics helps you identify where to improve.

---

## 2. Continuous Improvement

The intelligence profession is constantly evolving. New threats, new tools, new regulations, and new analytical techniques emerge regularly. Continuous improvement means:

- **After-action reviews** — after every significant case, ask: what went well? What could have been done better? What would I do differently next time?
- **Staying current** — read intelligence and security industry publications, follow regulatory developments, and update your knowledge of OSINT tools and techniques
- **Learning from peers** — peer review is a two-way learning process. The reviewer learns as much as the analyst being reviewed.
- **Seeking feedback** — proactively ask requesters and managers for feedback on your work

---

## 3. Professional Development Pathways

Intelligence operations offers multiple career pathways:

| Pathway | Focus |
|---------|-------|
| **Senior Analyst** | Deep subject matter expertise (FinCrime, Cyber, Geopolitical) |
| **Investigations Lead** | Complex, multi-strand investigations management |
| **Intelligence Manager** | Team leadership, quality assurance, stakeholder management |
| **Compliance Intelligence** | Regulatory compliance, sanctions, AML |
| **Threat Intelligence** | Cyber threat, physical security, geopolitical risk |

Professional certifications relevant to intelligence work:
- **ACFE CFE** (Certified Fraud Examiner)
- **CAMS** (Certified Anti-Money Laundering Specialist)
- **OSCP** (Offensive Security Certified Professional — for cyber-adjacent roles)
- **ICA Diploma** (International Compliance Association)
- **CTIA** (Certified Threat Intelligence Analyst)

---

## 4. The Professional Standard

Intelligence analysts are trusted with sensitive information and significant responsibility. The professional standard requires:

- **Integrity** — report what the evidence shows, not what the requester wants to hear
- **Objectivity** — follow the evidence, not your assumptions
- **Confidentiality** — protect the information you handle and the people you investigate
- **Accountability** — own your work, your errors, and your development
- **Continuous learning** — the threat landscape and the profession never stand still

Completing this training programme is the beginning of your professional development, not the end.
    `,
    quiz: [
      {
        id: "w12m1q1",
        question: "The QC pass rate metric measures:",
        options: [
          "The percentage of cases delivered on time",
          "The percentage of reports passing peer review first time",
          "The average number of sources per report",
          "The percentage of cases requiring escalation"
        ],
        correctIndex: 1,
        explanation: "QC pass rate measures the percentage of reports that pass peer review without requiring revision. A high QC pass rate indicates strong self-review discipline and analytical quality."
      },
      {
        id: "w12m1q2",
        question: "An after-action review should be conducted:",
        options: [
          "Only after cases that went wrong",
          "Only for cases rated Critical",
          "After every significant case — to identify what went well and what could be improved",
          "Only when requested by a manager"
        ],
        correctIndex: 2,
        explanation: "After-action reviews are a continuous improvement tool. They should be conducted after every significant case — learning from successes is as important as learning from failures."
      },
      {
        id: "w12m1q3",
        question: "The CAMS certification is relevant to analysts specialising in:",
        options: [
          "Cyber threat intelligence",
          "Anti-money laundering and financial crime compliance",
          "Geopolitical risk assessment",
          "Digital forensics"
        ],
        correctIndex: 1,
        explanation: "CAMS (Certified Anti-Money Laundering Specialist) is the leading professional certification for AML and financial crime compliance professionals."
      },
      {
        id: "w12m1q4",
        question: "Completing this training programme means:",
        options: [
          "You are now fully qualified and no further development is needed",
          "You have met the minimum standard for intelligence work",
          "You have completed the foundation of your professional development — continuous learning is required throughout your career",
          "You are ready to work independently without supervision"
        ],
        correctIndex: 2,
        explanation: "Training is the beginning, not the end. The intelligence profession requires continuous learning — new threats, tools, regulations, and techniques emerge constantly. Professional development is a career-long commitment."
      },
      {
        id: "w12m1q5",
        question: "Which of the following best describes the professional standard for intelligence analysts?",
        options: [
          "Deliver what the requester wants, on time",
          "Integrity, objectivity, confidentiality, accountability, and continuous learning",
          "Speed and efficiency above all else",
          "Compliance with legal requirements only"
        ],
        correctIndex: 1,
        explanation: "The professional standard encompasses integrity (report what the evidence shows), objectivity (follow the evidence), confidentiality (protect sensitive information), accountability (own your work), and continuous learning (the profession never stands still)."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // GDPR & DATA PROTECTION COMPLIANCE MODULES
  // ═══════════════════════════════════════════════════════════════════
  ...gdprModules,
];

// ─────────────────────────────────────────────────────────────────────────────
// PRACTICE ASSIGNMENTS
// ─────────────────────────────────────────────────────────────────────────────

export const practiceAssignments: PracticeAssignment[] = [
  {
    id: "pa-w1",
    weekNumber: 1,
    title: "Week 1 Assignment — Intelligence Cycle Application",
    scenarioType: "Foundations",
    brief: `
# Week 1 Practice Assignment — Intelligence Cycle Application

**Time allowed:** 2 hours  
**Submission format:** Written report (500–800 words)

---

## Scenario

You have received the following request from a colleague in the Procurement team:

> *"We are about to sign a £2M contract with a new IT services provider, Nexus Digital Solutions Ltd. I've heard some rumours that the company's founder has had some issues in the past but I can't find anything specific. Can you look into it? We need to sign by end of next week."*

---

## Your Task

You are NOT required to conduct actual research for this assignment. Instead, you must demonstrate your understanding of the intelligence cycle by writing a structured response that covers:

**Part 1 — Requirements Clarification (100–150 words)**
Before starting any work, what questions would you ask the requester to clarify the requirement? List at least five specific questions and explain why each one matters.

**Part 2 — Collection Plan (150–200 words)**
Based on the information provided, outline your collection plan:
- What sources would you use?
- What specific information are you trying to find?
- What are the known limitations of your collection?

**Part 3 — GDPR Compliance Gate (100–150 words)**
The request involves research on a named individual (the founder). What steps must you take before beginning research? What lawful basis would you document, and why?

**Part 4 — Output Planning (150–200 words)**
- What type of report would you produce (ORP, Due Diligence, IR, RA)?
- What would the executive summary of your report look like?
- What SLA would you apply, and why?

---

## Grading Rubric

| Criterion | Weight | Description |
|-----------|--------|-------------|
| Requirements clarification | 25% | Questions are specific, relevant, and demonstrate understanding of the intelligence cycle |
| Collection plan | 25% | Sources are appropriate, plan is systematic, limitations are identified |
| GDPR compliance | 25% | Correct lawful basis identified, compliance steps are complete and accurate |
| Output planning | 25% | Report type is appropriate, executive summary structure is correct, SLA is justified |
    `,
    gradingRubric: `
## Grading Rubric — Week 1 Assignment

### Part 1 — Requirements Clarification (25 points)
- **Excellent (23–25):** Five or more specific, relevant questions that demonstrate deep understanding of the intelligence cycle. Questions address: exact scope, time period, decision being made, existing information, and constraints.
- **Good (18–22):** Four or five relevant questions, most are specific and well-justified.
- **Satisfactory (13–17):** Three or four questions, some are vague or not well-justified.
- **Needs Improvement (0–12):** Fewer than three questions, or questions are generic and not specific to the scenario.

### Part 2 — Collection Plan (25 points)
- **Excellent (23–25):** Comprehensive source list (corporate registers, adverse media, social media, court records, sanctions lists). Clear collection objectives. Limitations identified (e.g., private company may have limited public filings).
- **Good (18–22):** Good source list with most key sources included. Objectives are clear. Some limitations identified.
- **Satisfactory (13–17):** Basic source list. Objectives are present but vague. Few limitations identified.
- **Needs Improvement (0–12):** Incomplete source list, no clear objectives, no limitations identified.

### Part 3 — GDPR Compliance (25 points)
- **Excellent (23–25):** Correct lawful basis (Legitimate Interests) identified with justification. All compliance steps covered: purpose, necessity, balancing test, retention period, manager sign-off.
- **Good (18–22):** Correct lawful basis with partial justification. Most compliance steps covered.
- **Satisfactory (13–17):** Lawful basis identified but not well-justified. Some compliance steps missing.
- **Needs Improvement (0–12):** Incorrect lawful basis or compliance steps missing or incorrect.

### Part 4 — Output Planning (25 points)
- **Excellent (23–25):** Appropriate report type (Due Diligence for entity + ORP for individual, or combined). Executive summary structure is correct (risk rating, key findings, recommendation). SLA is appropriate and justified.
- **Good (18–22):** Appropriate report type. Executive summary mostly correct. SLA is reasonable.
- **Satisfactory (13–17):** Report type is acceptable. Executive summary is incomplete. SLA is present but not justified.
- **Needs Improvement (0–12):** Inappropriate report type, or executive summary and SLA are missing or incorrect.
    `
  },
  {
    id: "pa-w2",
    weekNumber: 2,
    title: "Week 2 Assignment — ORP and Due Diligence Methodology",
    scenarioType: "Core Reports",
    brief: `
# Week 2 Practice Assignment — ORP and Due Diligence Methodology

**Time allowed:** 3 hours  
**Submission format:** Structured report (800–1,200 words)

---

## Scenario

You have been assigned the following case:

**Case Reference:** CMS-2026-0042  
**Service Type:** Due Diligence (DDRS) + Online Risk Profile (ORP)  
**Subject:** Meridian Consulting Group Ltd and its founder, Marcus Holt  
**Requester:** Legal Team  
**Purpose:** Pre-contract due diligence before awarding a £500K advisory contract  
**SLA:** 5 business days  

**Background provided by requester:**
- Meridian Consulting Group Ltd is a UK-registered management consultancy
- Founded in 2018 by Marcus Holt, who serves as CEO and sole director
- The company has no website but has been recommended by a mutual contact
- Marcus Holt previously worked at a major financial institution (name not
 provided)
- The company has no public financial statements available

## Your Task

Produce a combined DDRS + ORP report for Meridian Consulting Group Ltd and Marcus Holt. Your report must:

1. **Structure your findings** using the standard DDRS and ORP report formats
2. **Assess corporate integrity** — directorship history, filing compliance, adverse media
3. **Profile the individual** — professional background, public presence, reputational flags
4. **Apply the risk rating framework** — assign a risk rating with justification
5. **Make a clear recommendation** — proceed / proceed with conditions / do not proceed
6. **Cite your sources** — list all sources consulted, noting any gaps

**Submission format:** Combined report (1,200–1,800 words) with separate DDRS and ORP sections, executive summary, and recommendation.

**Assessment criteria:**
- Accuracy and completeness of corporate and individual research
- Quality of risk rating justification
- Clarity of recommendation
- Correct application of GDPR principles to the research conducted
- Professional report structure and language
`,
    gradingRubric: `
## Grading Rubric — Week 2 Assignment

### Corporate Research (30 points)
- **Excellent (27–30):** Company structure, filing history, directorship, and adverse media thoroughly researched and accurately reported.
- **Good (21–26):** Most corporate details present. Minor gaps in adverse media or filing history.
- **Satisfactory (15–20):** Basic company details present but research is shallow or incomplete.
- **Needs Improvement (0–14):** Significant gaps in corporate research or factual errors.

### Individual Profiling (25 points)
- **Excellent (23–25):** Full professional background, public presence, and reputational flags identified and assessed.
- **Good (18–22):** Most individual details present. Minor gaps in professional history or public presence.
- **Satisfactory (13–17):** Basic profile present but lacks depth or misses key reputational indicators.
- **Needs Improvement (0–12):** Individual profile is superficial or contains errors.

### Risk Rating & Recommendation (25 points)
- **Excellent (23–25):** Risk rating clearly justified with specific evidence. Recommendation is unambiguous and actionable.
- **Good (18–22):** Risk rating appropriate. Recommendation present but could be more specific.
- **Satisfactory (13–17):** Risk rating assigned but justification is weak. Recommendation is vague.
- **Needs Improvement (0–12):** No risk rating, or rating is unjustified. Recommendation absent or unclear.

### GDPR Compliance (10 points)
- **Excellent (9–10):** GDPR principles correctly applied throughout. Lawful basis and data minimisation evident.
- **Good (7–8):** GDPR principles mostly applied. Minor omissions.
- **Satisfactory (5–6):** GDPR awareness present but inconsistently applied.
- **Needs Improvement (0–4):** No evidence of GDPR consideration.

### Report Structure & Professionalism (10 points)
- **Excellent (9–10):** Professional language, correct format, clear headings, sources cited.
- **Good (7–8):** Mostly professional. Minor formatting issues.
- **Satisfactory (5–6):** Acceptable structure but language or formatting needs improvement.
- **Needs Improvement (0–4):** Poor structure, unprofessional language, or missing sections.
    `,
  },
  ...gdprAssignments,
];


// ─────────────────────────────────────────────────────────────────────────────
// TRAINING TRACKS
// ─────────────────────────────────────────────────────────────────────────────

export const tracks: TrainingTrack[] = [
  {
    id: "4-week",
    name: "4-Week Accelerated Track",
    durationWeeks: 4,
    description: "Fast-track programme covering core intelligence operations skills — report writing, GDPR compliance, and essential research methods. Ideal for experienced analysts transitioning into intelligence roles.",
    targetAudience: "Experienced professionals with prior research or analysis background",
    moduleIds: ["w1m1", "w1m2", "w1m3", "w1m4", "w2m1", "w2m2", "w3m1", "w3m2", "w4m1", "w4m2"],
    assignmentIds: ["pa-w1", "pa-w2"],
  },
  {
    id: "8-week",
    name: "8-Week Standard Track",
    durationWeeks: 8,
    description: "Comprehensive training covering all core intelligence operations skills, advanced research techniques, and specialised report types. Suitable for new analysts with some research experience.",
    targetAudience: "New analysts with basic research skills",
    moduleIds: ["w1m1", "w1m2", "w1m3", "w1m4", "w2m1", "w2m2", "w3m1", "w3m2", "w4m1", "w4m2", "w5m1", "w5m2", "w6m1"],
    assignmentIds: ["pa-w1", "pa-w2"],
  },
  {
    id: "12-week",
    name: "12-Week Foundation Track",
    durationWeeks: 12,
    description: "Full foundation programme covering all intelligence operations skills from first principles, including advanced specialisations, compliance frameworks, and operational workflows. Designed for complete beginners.",
    targetAudience: "Complete beginners with no prior intelligence or research experience",
    moduleIds: ["w1m1", "w1m2", "w1m3", "w1m4", "w2m1", "w2m2", "w3m1", "w3m2", "w4m1", "w4m2", "w5m1", "w5m2", "w6m1", "w9m1", "w10m1", "w11m1", "w12m1"],
    assignmentIds: ["pa-w1", "pa-w2"],
  },
  gdprTrack,
];

// Build a curriculum object keyed by track ID for easy lookup
export const curriculum = {
  "4-week": {
    title: tracks[0].name,
    description: tracks[0].description,
    totalWeeks: tracks[0].durationWeeks,
    weeks: [
      {
        weekNumber: 1,
        title: "Week 1 — Foundations of Intelligence Operations",
        modules: modules.filter(m => m.id.startsWith("w1")),
      },
      {
        weekNumber: 2,
        title: "Week 2 — Core Report Types",
        modules: modules.filter(m => m.id.startsWith("w2")),
      },
      {
        weekNumber: 3,
        title: "Week 3 — Advanced Research & Monitoring",
        modules: modules.filter(m => m.id.startsWith("w3")),
      },
      {
        weekNumber: 4,
        title: "Week 4 — Specialised Reports & Quality Control",
        modules: modules.filter(m => m.id.startsWith("w4")),
      },
    ],
  },
  "8-week": {
    title: tracks[1].name,
    description: tracks[1].description,
    totalWeeks: tracks[1].durationWeeks,
    weeks: [
      {
        weekNumber: 1,
        title: "Week 1 — Foundations of Intelligence Operations",
        modules: modules.filter(m => m.id.startsWith("w1")),
      },
      {
        weekNumber: 2,
        title: "Week 2 — Core Report Types",
        modules: modules.filter(m => m.id.startsWith("w2")),
      },
      {
        weekNumber: 3,
        title: "Week 3 — Advanced Research & Monitoring",
        modules: modules.filter(m => m.id.startsWith("w3")),
      },
      {
        weekNumber: 4,
        title: "Week 4 — Specialised Reports & Quality Control",
        modules: modules.filter(m => m.id.startsWith("w4")),
      },
      {
        weekNumber: 5,
        title: "Week 5 — Financial Crime & Crypto Intelligence",
        modules: modules.filter(m => m.id.startsWith("w5")),
      },
      {
        weekNumber: 6,
        title: "Week 6 — Risk Assessment & Geopolitical Intelligence",
        modules: modules.filter(m => m.id.startsWith("w6")),
      },
      {
        weekNumber: 7,
        title: "Week 7 — Consolidation & Practice",
        modules: [],
      },
      {
        weekNumber: 8,
        title: "Week 8 — Final Assessment",
        modules: [],
      },
    ],
  },
  "12-week": {
    title: tracks[2].name,
    description: tracks[2].description,
    totalWeeks: tracks[2].durationWeeks,
    weeks: [
      {
        weekNumber: 1,
        title: "Week 1 — Foundations of Intelligence Operations",
        modules: modules.filter(m => m.id.startsWith("w1")),
      },
      {
        weekNumber: 2,
        title: "Week 2 — Core Report Types",
        modules: modules.filter(m => m.id.startsWith("w2")),
      },
      {
        weekNumber: 3,
        title: "Week 3 — Advanced Research & Monitoring",
        modules: modules.filter(m => m.id.startsWith("w3")),
      },
      {
        weekNumber: 4,
        title: "Week 4 — Specialised Reports & Quality Control",
        modules: modules.filter(m => m.id.startsWith("w4")),
      },
      {
        weekNumber: 5,
        title: "Week 5 — Financial Crime & Crypto Intelligence",
        modules: modules.filter(m => m.id.startsWith("w5")),
      },
      {
        weekNumber: 6,
        title: "Week 6 — Risk Assessment & Geopolitical Intelligence",
        modules: modules.filter(m => m.id.startsWith("w6")),
      },
      {
        weekNumber: 7,
        title: "Week 7 — Consolidation & Practice I",
        modules: [],
      },
      {
        weekNumber: 8,
        title: "Week 8 — Consolidation & Practice II",
        modules: [],
      },
      {
        weekNumber: 9,
        title: "Week 9 — Advanced Compliance & Frameworks",
        modules: modules.filter(m => m.id.startsWith("w9")),
      },
      {
        weekNumber: 10,
        title: "Week 10 — Operational Workflows & Case Management",
        modules: modules.filter(m => m.id.startsWith("w10")),
      },
      {
        weekNumber: 11,
        title: "Week 11 — Quality Assurance & Stakeholder Management",
        modules: modules.filter(m => m.id.startsWith("w11")),
      },
      {
        weekNumber: 12,
        title: "Week 12 — Final Assessment & Certification",
        modules: modules.filter(m => m.id.startsWith("w12")),
      },
    ],
  },
  "gdpr": {
    title: gdprTrack.name,
    description: gdprTrack.description,
    totalWeeks: gdprTrack.durationWeeks,
    weeks: [
      {
        weekNumber: 1,
        title: "Week 1 — GDPR Foundations & Lawful Basis",
        modules: modules.filter(m => m.id === "gdpr-m1" || m.id === "gdpr-m2"),
      },
      {
        weekNumber: 2,
        title: "Week 2 — Data Subject Rights & Breach Notification",
        modules: modules.filter(m => m.id === "gdpr-m3" || m.id === "gdpr-m4"),
      },
      {
        weekNumber: 3,
        title: "Week 3 — DPIAs & International Transfers",
        modules: modules.filter(m => m.id === "gdpr-m5" || m.id === "gdpr-m6"),
      },
      {
        weekNumber: 4,
        title: "Week 4 — Practice Assignment & Assessment",
        modules: [],
      },
    ],
  },
};
