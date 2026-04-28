// TriveraCore GDPR & Data Protection Training Course
// Standalone compliance track — 6 modules with scenario-based assessments
// April 2026

import type { TrainingModule, PracticeAssignment, TrainingTrack } from "./curriculum";

// ─────────────────────────────────────────────────────────────────────────────
// GDPR MODULE CONTENT
// ─────────────────────────────────────────────────────────────────────────────

export const gdprModules: TrainingModule[] = [

  // ═══════════════════════════════════════════════════════════════════
  // MODULE 1 — GDPR FOUNDATIONS & KEY PRINCIPLES
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "gdpr-m1",
    weekNumber: 1,
    moduleNumber: 1,
    title: "GDPR Foundations — Scope, Definitions, and Key Principles",
    estimatedMinutes: 45,
    content: `
# Module 1 — GDPR Foundations

## Learning Objectives
- Understand the territorial scope of the GDPR and when it applies
- Define personal data, special category data, and processing
- Explain the seven key principles of data processing
- Identify the roles of data controller, data processor, and data subject

---

## 1. What is the GDPR?

The General Data Protection Regulation (EU) 2016/679 came into force on 25 May 2018. It replaced the 1995 Data Protection Directive and established a single, directly applicable data protection framework across all EU/EEA member states. The UK retained an equivalent framework through the UK GDPR and the Data Protection Act 2018 after Brexit.

**Territorial scope (Article 3):**
The GDPR applies to:
- Any organisation established in the EU/EEA that processes personal data, regardless of where the processing takes place
- Any organisation outside the EU/EEA that offers goods or services to, or monitors the behaviour of, individuals in the EU/EEA

This means a UK-based intelligence firm conducting due diligence on EU nationals must comply with both UK GDPR and EU GDPR.

---

## 2. Key Definitions

| Term | Definition |
|------|-----------|
| **Personal data** | Any information relating to an identified or identifiable natural person (the data subject). This includes names, identification numbers, location data, online identifiers, and factors specific to physical, physiological, genetic, mental, economic, cultural, or social identity. |
| **Special category data** | Personal data revealing racial or ethnic origin, political opinions, religious or philosophical beliefs, trade union membership, genetic data, biometric data, health data, or data concerning sex life or sexual orientation. Subject to additional protections under Article 9. |
| **Processing** | Any operation performed on personal data — collection, recording, organisation, structuring, storage, adaptation, alteration, retrieval, consultation, use, disclosure, dissemination, alignment, combination, restriction, erasure, or destruction. |
| **Data controller** | The entity that determines the purposes and means of processing personal data. |
| **Data processor** | The entity that processes personal data on behalf of the controller. |
| **Data subject** | The identified or identifiable natural person to whom the personal data relates. |

---

## 3. The Seven Key Principles (Article 5)

All processing of personal data must comply with these principles:

### Principle 1 — Lawfulness, Fairness, and Transparency
Processing must have a lawful basis (Article 6), must be fair to the data subject, and must be transparent — the data subject must be informed about how their data is being used.

### Principle 2 — Purpose Limitation
Personal data must be collected for specified, explicit, and legitimate purposes and not further processed in a manner incompatible with those purposes.

### Principle 3 — Data Minimisation
Personal data must be adequate, relevant, and limited to what is necessary in relation to the purposes for which it is processed. In intelligence work, this means collecting only the information required to answer the intelligence requirement — not everything available.

### Principle 4 — Accuracy
Personal data must be accurate and, where necessary, kept up to date. Inaccurate data must be erased or rectified without delay.

### Principle 5 — Storage Limitation
Personal data must be kept in a form that permits identification of data subjects for no longer than is necessary. Retention periods must be defined and enforced.

### Principle 6 — Integrity and Confidentiality (Security)
Personal data must be processed in a manner that ensures appropriate security, including protection against unauthorised or unlawful processing, accidental loss, destruction, or damage.

### Principle 7 — Accountability
The controller must be able to demonstrate compliance with all of the above principles. This is the documentation requirement — you must be able to prove you are compliant, not just claim it.

---

## 4. Roles in Intelligence Operations

In a typical intelligence engagement:

| Role | Who | Responsibility |
|------|-----|---------------|
| **Data Controller** | The client commissioning the intelligence report | Determines the purpose (why the research is needed) and the means (what type of report) |
| **Data Processor** | The intelligence firm conducting the research | Processes personal data on behalf of the controller, following their instructions |
| **Data Subject** | The individual being researched | Has rights under GDPR including access, rectification, erasure, and objection |

**Important:** Even when acting as a processor, the intelligence firm has independent obligations under GDPR — particularly around security, breach notification, and record-keeping.

---

## 5. When Does GDPR Apply to Intelligence Work?

GDPR applies whenever you process personal data about a living individual. In practice, this means:

- **Applies:** Researching a named individual for a due diligence report, collecting social media data, accessing court records about a person, building a profile of a company director
- **Does not apply:** Researching a company entity (unless you process data about identifiable individuals connected to it), analysing publicly available aggregate statistics, researching deceased individuals (though some jurisdictions extend protections)

**Rule of thumb:** If your research involves a living, identifiable person, GDPR applies.
    `,
    quiz: [
      {
        id: "gdpr-m1q1",
        question: "Scenario: Your firm, based in London, is asked to conduct due diligence on a German national who is a director of a company registered in Singapore. Which data protection regime(s) apply?",
        options: [
          "Only Singapore's PDPA, because the company is registered there",
          "Only UK GDPR, because the firm is based in London",
          "Both UK GDPR (firm is UK-established) and EU GDPR (subject is an EU national and the research may involve monitoring their behaviour)",
          "No data protection law applies because the research is about a corporate entity"
        ],
        correctIndex: 2,
        explanation: "The UK firm must comply with UK GDPR as a UK-established organisation. EU GDPR also applies because the research involves processing personal data of an EU-resident individual. The fact that the company is in Singapore is irrelevant — GDPR follows the data subject."
      },
      {
        id: "gdpr-m1q2",
        question: "Scenario: During a due diligence check, you discover that the subject has a criminal conviction for fraud. Under GDPR, this information is classified as:",
        options: [
          "Ordinary personal data that can be freely processed",
          "Special category data under Article 9",
          "Criminal offence data under Article 10, requiring specific legal authority to process",
          "Not personal data because it is a matter of public record"
        ],
        correctIndex: 2,
        explanation: "Criminal conviction data falls under Article 10 of the GDPR, which requires specific legal authority (not just a lawful basis under Article 6) to process. In the UK, this is governed by Schedule 1 of the Data Protection Act 2018. It is NOT special category data (Article 9), though it has similar additional protections."
      },
      {
        id: "gdpr-m1q3",
        question: "Scenario: A client asks you to 'find out everything you can' about a potential business partner. Which GDPR principle is most directly violated by this instruction?",
        options: [
          "Accuracy — you cannot guarantee all findings will be accurate",
          "Data minimisation — 'everything you can' exceeds what is necessary for the stated purpose",
          "Storage limitation — you would need to retain the data indefinitely",
          "Integrity and confidentiality — broad research increases security risk"
        ],
        correctIndex: 1,
        explanation: "The instruction to 'find out everything' directly violates the data minimisation principle (Article 5(1)(c)). You must collect only data that is adequate, relevant, and limited to what is necessary. The correct response is to clarify the specific intelligence requirement before beginning any research."
      },
      {
        id: "gdpr-m1q4",
        question: "Scenario: Your team completes a due diligence report and stores it on a shared drive with no access controls. Six months later, a data breach is discovered. Which GDPR principle was violated from the outset?",
        options: [
          "Purpose limitation — the report should not have been stored at all",
          "Accuracy — the report may have become outdated",
          "Integrity and confidentiality — personal data was not stored with appropriate security measures",
          "Transparency — the data subject was not informed about the storage"
        ],
        correctIndex: 2,
        explanation: "Storing personal data on a shared drive without access controls violates the integrity and confidentiality principle (Article 5(1)(f)). Personal data must be processed with appropriate technical and organisational security measures. The lack of access controls was a violation from the moment the data was stored, not just when the breach was discovered."
      },
      {
        id: "gdpr-m1q5",
        question: "Which of the following is NOT personal data under GDPR?",
        options: [
          "An IP address linked to a user session",
          "A company's registered office address",
          "A photograph of an identifiable individual",
          "An employee ID number that can be linked to a named person"
        ],
        correctIndex: 1,
        explanation: "A company's registered office address is corporate data, not personal data, because a company is not a natural person. IP addresses, photographs of identifiable individuals, and employee ID numbers that can be linked to named persons are all personal data under GDPR."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // MODULE 2 — LAWFUL BASIS FOR PROCESSING
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "gdpr-m2",
    weekNumber: 1,
    moduleNumber: 2,
    title: "Lawful Basis for Processing — Choosing and Documenting the Right Basis",
    estimatedMinutes: 50,
    content: `
# Module 2 — Lawful Basis for Processing

## Learning Objectives
- Identify and explain the six lawful bases under Article 6
- Determine which lawful basis applies to common intelligence operations
- Conduct and document a Legitimate Interests Assessment (LIA)
- Understand when consent is and is not appropriate for intelligence work

---

## 1. The Six Lawful Bases (Article 6)

Every processing operation must have one (and only one) lawful basis. The six bases are:

| Basis | Article | When It Applies |
|-------|---------|----------------|
| **Consent** | 6(1)(a) | The data subject has given clear, informed, specific, and freely given consent |
| **Contract** | 6(1)(b) | Processing is necessary for the performance of a contract with the data subject |
| **Legal obligation** | 6(1)(c) | Processing is necessary to comply with a legal obligation (e.g., anti-money laundering) |
| **Vital interests** | 6(1)(d) | Processing is necessary to protect someone's life |
| **Public task** | 6(1)(e) | Processing is necessary for a task carried out in the public interest or official authority |
| **Legitimate interests** | 6(1)(f) | Processing is necessary for legitimate interests pursued by the controller or a third party, provided those interests are not overridden by the data subject's rights |

---

## 2. Lawful Basis in Intelligence Operations

In corporate intelligence work, the most commonly used lawful bases are:

### Legitimate Interests (Article 6(1)(f))
This is the primary lawful basis for most intelligence and due diligence work. The client has a legitimate interest in understanding the risks associated with a potential business partner, employee, or counterparty.

**The three-part test:**
1. **Purpose test:** Is there a legitimate interest? (e.g., preventing fraud, protecting commercial interests, regulatory compliance)
2. **Necessity test:** Is the processing necessary to achieve that interest? Could the purpose be achieved with less intrusive means?
3. **Balancing test:** Do the data subject's interests, rights, and freedoms override the legitimate interest?

### Legal Obligation (Article 6(1)(c))
Used when the research is required by law — for example, anti-money laundering (AML) customer due diligence under the Money Laundering Regulations 2017, or sanctions screening required by OFSI.

### Consent (Article 6(1)(a))
Rarely appropriate for intelligence work because:
- Consent must be freely given — a job applicant or business partner may feel pressured
- Consent can be withdrawn at any time — this would require you to stop processing and delete data mid-investigation
- Consent requires full transparency about what you will do with the data — this may compromise the investigation

**Rule:** Do not rely on consent for intelligence operations unless there is no alternative and the subject genuinely has a free choice.

---

## 3. Conducting a Legitimate Interests Assessment (LIA)

A LIA must be documented before processing begins. It should cover:

**Step 1 — Identify the legitimate interest**
- What is the purpose of the research?
- Who benefits from it? (The client, the public, the organisation)
- Is the interest recognised in law or industry practice?

**Step 2 — Assess necessity**
- Is the processing actually necessary to achieve the purpose?
- Could you achieve the same result with less data or less intrusive methods?
- Are you collecting only what is needed (data minimisation)?

**Step 3 — Balance against the data subject's rights**
- What is the nature of the data? (Ordinary vs. special category)
- What is the relationship between the controller and the data subject?
- Would the data subject reasonably expect this processing?
- What is the potential impact on the data subject? (Could it cause harm, distress, or discrimination?)
- What safeguards are in place? (Access controls, retention limits, anonymisation)

**Step 4 — Document the outcome**
Record the assessment, the decision, and the reasoning. This is required by the accountability principle.

---

## 4. Practical Examples

| Scenario | Lawful Basis | Reasoning |
|----------|-------------|-----------|
| Pre-employment screening of a job candidate | Legitimate interests | Employer has a legitimate interest in verifying candidate suitability; candidate would reasonably expect background checks |
| AML customer due diligence for a regulated firm | Legal obligation | Required by the Money Laundering Regulations 2017 |
| Investigating a whistleblower complaint about a senior executive | Legitimate interests | Organisation has a legitimate interest in investigating misconduct; balancing test must consider the executive's rights |
| Monitoring an employee's social media for brand risk | Legitimate interests (with caution) | Must demonstrate necessity and proportionality; employee's reasonable expectation of privacy is high |
| Researching a subject at the request of their ex-spouse | No valid basis | Personal vendettas are not legitimate interests; this request should be refused |
    `,
    quiz: [
      {
        id: "gdpr-m2q1",
        question: "Scenario: A regulated bank asks you to conduct enhanced due diligence on a Politically Exposed Person (PEP) as part of their AML obligations. Which lawful basis is most appropriate?",
        options: [
          "Consent — the PEP should agree to the checks",
          "Legitimate interests — the bank wants to protect its reputation",
          "Legal obligation — the bank is required by the Money Laundering Regulations to conduct EDD on PEPs",
          "Public task — AML is in the public interest"
        ],
        correctIndex: 2,
        explanation: "When a regulated firm is legally required to conduct enhanced due diligence on PEPs under the Money Laundering Regulations 2017, the correct lawful basis is legal obligation (Article 6(1)(c)). While legitimate interests could also apply, legal obligation is more specific and appropriate when there is a clear statutory requirement."
      },
      {
        id: "gdpr-m2q2",
        question: "Scenario: A private equity firm asks you to conduct due diligence on the founders of a startup they are considering acquiring. There is no legal requirement for this research. Which lawful basis applies, and what must you do before starting?",
        options: [
          "Consent — you must obtain consent from the founders before researching them",
          "Legitimate interests — you must conduct and document a Legitimate Interests Assessment (LIA) before processing begins",
          "Contract — the research is necessary for the acquisition contract",
          "Public task — M&A activity is in the public interest"
        ],
        correctIndex: 1,
        explanation: "This is a classic legitimate interests scenario. The PE firm has a legitimate interest in understanding the risk profile of founders before a major investment. A LIA must be documented before processing begins, covering the purpose test, necessity test, and balancing test."
      },
      {
        id: "gdpr-m2q3",
        question: "Scenario: During a LIA for a pre-employment screening, you determine that the role is a junior administrative position with no access to sensitive data or finances. The client wants a full deep-dive investigation including social media analysis. What should you advise?",
        options: [
          "Proceed as requested — the client is the data controller and determines the scope",
          "Refuse the engagement entirely — pre-employment screening is not permitted under GDPR",
          "Advise that a full deep-dive fails the necessity and proportionality tests for a junior role; recommend a proportionate basic check instead",
          "Proceed but obtain consent from the candidate first"
        ],
        correctIndex: 2,
        explanation: "The LIA balancing test requires proportionality. A full deep-dive investigation on a junior administrative candidate with no access to sensitive systems is disproportionate. The correct advice is to recommend a level of screening proportionate to the role's risk profile. As a processor, you have an obligation to flag disproportionate requests."
      },
      {
        id: "gdpr-m2q4",
        question: "Scenario: A client asks you to investigate their former business partner who they believe defrauded them. They want you to monitor the subject's social media, track their movements, and identify their assets. Which aspect of this request is most problematic under GDPR?",
        options: [
          "Identifying assets — financial data is always special category data",
          "Social media monitoring — public posts cannot be processed under GDPR",
          "Tracking movements — this constitutes surveillance and is likely disproportionate to the stated purpose, failing the necessity test",
          "The entire request is fine because fraud investigation is always a legitimate interest"
        ],
        correctIndex: 2,
        explanation: "While investigating suspected fraud can be a legitimate interest, tracking a person's movements constitutes surveillance and is highly intrusive. It is likely to fail the necessity and proportionality tests in a LIA. Social media monitoring of public posts and asset identification may be proportionate, but physical surveillance almost certainly requires law enforcement involvement."
      },
      {
        id: "gdpr-m2q5",
        question: "Why is consent generally NOT appropriate as a lawful basis for intelligence and due diligence work?",
        options: [
          "Because consent is not a valid lawful basis under GDPR",
          "Because the data subject might refuse, and there is no alternative basis",
          "Because consent must be freely given (subjects may feel pressured), can be withdrawn at any time (disrupting investigations), and requires full transparency (which may compromise the work)",
          "Because consent only applies to marketing activities"
        ],
        correctIndex: 2,
        explanation: "Consent is problematic for intelligence work for three reasons: (1) it must be freely given — subjects in a business or employment relationship may feel coerced; (2) it can be withdrawn at any time — requiring you to stop and delete mid-investigation; (3) it requires full transparency — which may alert the subject and compromise the investigation."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // MODULE 3 — DATA SUBJECT RIGHTS & DSARs
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "gdpr-m3",
    weekNumber: 2,
    moduleNumber: 1,
    title: "Data Subject Rights — Access Requests, Rectification, Erasure, and Exemptions",
    estimatedMinutes: 50,
    content: `
# Module 3 — Data Subject Rights & DSARs

## Learning Objectives
- List and explain the eight data subject rights under GDPR
- Process a Data Subject Access Request (DSAR) correctly
- Identify when exemptions apply to intelligence and investigation work
- Handle conflicting obligations (e.g., DSAR vs. ongoing investigation)

---

## 1. The Eight Data Subject Rights

| Right | Article | Description |
|-------|---------|-------------|
| **Right to be informed** | 13–14 | The right to know how personal data is being used (privacy notices) |
| **Right of access** | 15 | The right to obtain a copy of personal data being processed (DSAR) |
| **Right to rectification** | 16 | The right to have inaccurate personal data corrected |
| **Right to erasure** | 17 | The right to have personal data deleted ('right to be forgotten') |
| **Right to restrict processing** | 18 | The right to limit how personal data is used |
| **Right to data portability** | 20 | The right to receive personal data in a structured, machine-readable format |
| **Right to object** | 21 | The right to object to processing based on legitimate interests or public task |
| **Rights related to automated decision-making** | 22 | The right not to be subject to decisions based solely on automated processing |

---

## 2. Data Subject Access Requests (DSARs)

A DSAR is a request by an individual to obtain a copy of the personal data an organisation holds about them. Key rules:

**Timeline:** You must respond within one calendar month. This can be extended by a further two months for complex or numerous requests, but you must inform the data subject within the first month.

**Format:** The response must be in a commonly used electronic format (unless the request was made in writing). You must provide:
- Confirmation that you are processing their data
- A copy of the personal data
- Information about the purposes, categories, recipients, retention periods, and the source of the data

**Cost:** DSARs are free. You may charge a reasonable fee only if the request is manifestly unfounded or excessive.

**Verification:** You must verify the identity of the requester before disclosing any data. Do not disclose personal data to someone who cannot prove they are the data subject (or their authorised representative).

---

## 3. Exemptions Relevant to Intelligence Work

Several exemptions may apply when processing DSARs in an intelligence context:

### Crime and Taxation Exemption (Schedule 2, Part 1, DPA 2018)
Personal data processed for the prevention or detection of crime, or the apprehension or prosecution of offenders, is exempt from the right of access if complying with the DSAR would prejudice those purposes.

### Legal Professional Privilege
Data subject to legal professional privilege (communications between a client and their lawyer for the purpose of obtaining legal advice) is exempt from disclosure.

### Third-Party Data
If responding to a DSAR would involve disclosing personal data about another individual, you must consider whether it is reasonable to disclose without the third party's consent. You may redact third-party data.

### Confidential References
References given in confidence for employment, education, or training purposes are exempt from the right of access.

---

## 4. Handling DSARs During Active Investigations

**Scenario:** You are conducting an investigation into suspected fraud. The subject of the investigation submits a DSAR. What do you do?

**Step 1:** Acknowledge the request within one month.

**Step 2:** Assess whether the crime prevention exemption applies. If disclosing the data would prejudice the investigation (e.g., alert the subject to the scope of the investigation), you may withhold some or all of the data under the exemption.

**Step 3:** Document your reasoning. The exemption must be applied on a case-by-case, document-by-document basis — you cannot apply a blanket exemption to the entire investigation file.

**Step 4:** Disclose any data that is not covered by an exemption. Redact third-party data and privileged material.

**Step 5:** Inform the data subject of their right to complain to the ICO if they are dissatisfied with the response.

**Important:** The exemption does not mean you can ignore the DSAR. You must still process it, assess each document, and respond within the statutory timeframe.
    `,
    quiz: [
      {
        id: "gdpr-m3q1",
        question: "Scenario: You receive a DSAR from the subject of an active fraud investigation. The investigation has identified evidence of money laundering. What is the correct approach?",
        options: [
          "Ignore the DSAR — subjects of investigations have no data rights",
          "Disclose the entire investigation file to comply with the DSAR",
          "Acknowledge the DSAR, assess each document for the crime prevention exemption, disclose non-exempt data with third-party redactions, and document your reasoning",
          "Forward the DSAR to law enforcement and take no further action"
        ],
        correctIndex: 2,
        explanation: "You must process the DSAR properly. The crime prevention exemption may apply to some documents if disclosure would prejudice the investigation, but it must be assessed document by document. Non-exempt data must still be disclosed, with third-party data redacted. All reasoning must be documented."
      },
      {
        id: "gdpr-m3q2",
        question: "Scenario: A data subject submits a DSAR on 15 March. Your team is busy with other work. What is the latest date by which you must respond?",
        options: [
          "15 April (one calendar month)",
          "14 April (30 days)",
          "15 May (two calendar months, because you are busy)",
          "No deadline — you respond when resources are available"
        ],
        correctIndex: 0,
        explanation: "The statutory deadline is one calendar month from receipt — 15 April. Being busy is not grounds for extension. You may extend by a further two months only if the request is complex or you have received a large number of requests, and you must inform the data subject within the first month."
      },
      {
        id: "gdpr-m3q3",
        question: "Scenario: A former employee submits a DSAR. Your investigation file contains emails between the employee and three colleagues. How should you handle the colleagues' data?",
        options: [
          "Disclose everything — the employee has a right to all data about them",
          "Refuse the entire DSAR — it involves third-party data",
          "Redact the colleagues' personal data unless it is reasonable to disclose without their consent, considering whether the colleagues would expect disclosure",
          "Ask the colleagues for consent before disclosing anything"
        ],
        correctIndex: 2,
        explanation: "When a DSAR response would involve disclosing third-party personal data, you must assess whether it is reasonable to disclose without the third party's consent. Factors include whether the third party would expect the disclosure and whether they have refused consent. Redaction is the standard approach."
      },
      {
        id: "gdpr-m3q4",
        question: "Scenario: A data subject exercises their right to erasure ('right to be forgotten') regarding a due diligence report your firm completed six months ago. Must you delete the report?",
        options: [
          "Yes — the right to erasure is absolute and must always be complied with",
          "No — you may retain the data if it is necessary for the establishment, exercise, or defence of legal claims, or if you have a legal obligation to retain it",
          "Yes — but only after the client confirms they no longer need it",
          "No — the right to erasure does not apply to corporate intelligence reports"
        ],
        correctIndex: 1,
        explanation: "The right to erasure is not absolute. Article 17(3) provides exemptions, including where processing is necessary for the establishment, exercise, or defence of legal claims, or for compliance with a legal obligation. A due diligence report may need to be retained for legal defence or regulatory compliance purposes."
      },
      {
        id: "gdpr-m3q5",
        question: "Scenario: Someone claiming to be a data subject calls your office and verbally requests all data you hold about them. They refuse to provide any identification. What should you do?",
        options: [
          "Comply immediately — verbal DSARs are valid and you cannot delay",
          "Refuse the request — DSARs must be in writing",
          "Acknowledge the request but explain that you must verify their identity before disclosing any personal data, and request reasonable proof of identity",
          "Disclose the data but only over the phone, not in writing"
        ],
        correctIndex: 2,
        explanation: "DSARs can be made verbally — there is no requirement for them to be in writing. However, you must verify the identity of the requester before disclosing any personal data. If you have reasonable doubts about the identity of the person making the request, you may request additional information to confirm their identity."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // MODULE 4 — BREACH NOTIFICATION & INCIDENT RESPONSE
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "gdpr-m4",
    weekNumber: 2,
    moduleNumber: 2,
    title: "Data Breach Notification — Detection, Assessment, and Reporting Obligations",
    estimatedMinutes: 45,
    content: `
# Module 4 — Data Breach Notification & Incident Response

## Learning Objectives
- Define a personal data breach under GDPR
- Explain the 72-hour notification obligation to the supervisory authority
- Determine when data subjects must be notified
- Follow a structured breach response procedure

---

## 1. What is a Personal Data Breach?

Article 4(12) defines a personal data breach as:

> A breach of security leading to the accidental or unlawful destruction, loss, alteration, unauthorised disclosure of, or access to, personal data transmitted, stored, or otherwise processed.

**Three types of breach:**

| Type | Description | Example |
|------|-------------|---------|
| **Confidentiality breach** | Unauthorised or accidental disclosure of, or access to, personal data | An intelligence report emailed to the wrong recipient |
| **Integrity breach** | Unauthorised or accidental alteration of personal data | A database record modified by an unauthorised user |
| **Availability breach** | Accidental or unauthorised loss of access to, or destruction of, personal data | Ransomware encrypting a case management database |

**Important:** A breach does not require malicious intent. Accidentally emailing a report to the wrong person is a breach. Losing an unencrypted USB drive is a breach. A system outage that prevents access to personal data is a breach.

---

## 2. The 72-Hour Notification Rule (Article 33)

When a personal data breach occurs, the data controller must notify the supervisory authority (the ICO in the UK) **without undue delay and, where feasible, not later than 72 hours** after becoming aware of the breach.

**When is notification required?**
Notification is required unless the breach is unlikely to result in a risk to the rights and freedoms of natural persons.

**What must the notification include?**
- The nature of the breach (categories and approximate number of data subjects and records affected)
- The name and contact details of the DPO or other contact point
- The likely consequences of the breach
- The measures taken or proposed to address the breach, including mitigation

**What if you are a data processor?**
If you are acting as a processor and discover a breach, you must notify the data controller without undue delay. The controller is then responsible for notifying the ICO.

---

## 3. Notifying Data Subjects (Article 34)

Data subjects must be notified when the breach is likely to result in a **high risk** to their rights and freedoms.

**High risk factors include:**
- The breach involves special category data or criminal offence data
- The breach could lead to identity theft, financial loss, or reputational damage
- The breach involves a large number of individuals
- The breach involves vulnerable individuals

**Notification to data subjects is NOT required if:**
- The data was encrypted or otherwise rendered unintelligible to unauthorised persons
- The controller has taken subsequent measures that ensure the high risk is no longer likely to materialise
- Notification would involve disproportionate effort (in which case, a public communication must be made)

---

## 4. Breach Response Procedure

### Step 1 — Contain
Immediately contain the breach. Stop the data loss, revoke access, isolate affected systems.

### Step 2 — Assess
Determine: What data was affected? How many individuals? What is the likely impact? Is the data encrypted?

### Step 3 — Record
Document the breach in your breach register, regardless of whether it is reportable. The breach register must include the facts of the breach, its effects, and the remedial action taken.

### Step 4 — Report (if required)
If the breach is likely to result in a risk to individuals, notify the ICO within 72 hours. If you cannot provide all information within 72 hours, provide what you can and supplement later.

### Step 5 — Notify data subjects (if required)
If the breach is likely to result in a high risk to individuals, notify them directly with clear, plain language explaining what happened, what data was affected, and what they should do.

### Step 6 — Review
After the breach is resolved, conduct a post-incident review. What went wrong? What can be improved? Update policies and procedures as necessary.
    `,
    quiz: [
      {
        id: "gdpr-m4q1",
        question: "Scenario: An analyst accidentally emails a completed due diligence report containing personal data about a company director to the wrong client. The email is recalled within 10 minutes, but the recipient confirms they opened and read the attachment. Is this a personal data breach?",
        options: [
          "No — the email was recalled, so no breach occurred",
          "No — the report only contains publicly available information",
          "Yes — this is a confidentiality breach (unauthorised disclosure of personal data), regardless of the recall attempt or the public nature of some of the data",
          "Only if the recipient saves or forwards the attachment"
        ],
        correctIndex: 2,
        explanation: "This is a confidentiality breach — personal data was disclosed to an unauthorised recipient. The fact that the email was recalled is irrelevant because the recipient confirmed they read the attachment. The public availability of some data does not change the classification — the report as a whole contains personal data that was disclosed without authorisation."
      },
      {
        id: "gdpr-m4q2",
        question: "Scenario: Your firm discovers a data breach at 2pm on Friday. The 72-hour notification deadline would fall on Monday at 2pm. However, Monday is a bank holiday. When must you notify the ICO?",
        options: [
          "Tuesday at 2pm — bank holidays extend the deadline",
          "Monday at 2pm — the 72-hour deadline is absolute and does not account for weekends or holidays",
          "Within 72 hours where feasible; if you cannot meet the deadline, provide what information you can and explain the delay",
          "You have 30 days from discovery, not 72 hours"
        ],
        correctIndex: 2,
        explanation: "Article 33 says 'without undue delay and, where feasible, not later than 72 hours.' The word 'feasible' provides some flexibility. If you cannot provide all information within 72 hours, you should provide what you can and supplement later. The ICO guidance acknowledges that the 72-hour clock is not always achievable but expects organisations to act without undue delay."
      },
      {
        id: "gdpr-m4q3",
        question: "Scenario: A ransomware attack encrypts your case management database. You have verified backups and restore the system within 4 hours with no data loss. No data was exfiltrated. Must you notify the ICO?",
        options: [
          "Yes — all ransomware attacks must be reported to the ICO",
          "No — since data was restored from backup with no loss or exfiltration, the breach is unlikely to result in a risk to individuals, so notification is not required (but it must still be recorded in the breach register)",
          "Only if the system was down for more than 24 hours",
          "Only if the ransomware demanded payment"
        ],
        correctIndex: 1,
        explanation: "If the data was restored quickly from backup, no data was exfiltrated, and the breach is unlikely to result in a risk to individuals' rights and freedoms, notification to the ICO is not required. However, the breach MUST still be recorded in the internal breach register as required by Article 33(5)."
      },
      {
        id: "gdpr-m4q4",
        question: "Scenario: Your firm is acting as a data processor for a client. You discover that a former employee accessed client investigation files after their access should have been revoked. Who must notify the ICO?",
        options: [
          "Your firm, because you discovered the breach",
          "The former employee, because they caused the breach",
          "Your firm must notify the client (data controller) without undue delay; the client is then responsible for notifying the ICO if required",
          "No one — internal access issues are not data breaches"
        ],
        correctIndex: 2,
        explanation: "As a data processor, your obligation is to notify the data controller (your client) without undue delay. The controller then assesses whether the breach needs to be reported to the ICO. Unauthorised access by a former employee is a personal data breach — it is an unauthorised disclosure/access to personal data."
      },
      {
        id: "gdpr-m4q5",
        question: "Scenario: A breach involves the disclosure of special category data (health records) of 500 individuals. The data was not encrypted. Must you notify the affected individuals?",
        options: [
          "No — only the ICO needs to be notified",
          "Yes — the breach involves special category data of a large number of individuals and the data was not encrypted, creating a high risk to their rights and freedoms",
          "Only if the individuals specifically request notification",
          "Only if the media reports the breach"
        ],
        correctIndex: 1,
        explanation: "Article 34 requires notification to data subjects when the breach is likely to result in a high risk to their rights and freedoms. Unencrypted special category data (health records) affecting 500 individuals clearly meets the high-risk threshold. The individuals must be notified directly in clear, plain language."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // MODULE 5 — DATA PROTECTION IMPACT ASSESSMENTS (DPIAs)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "gdpr-m5",
    weekNumber: 3,
    moduleNumber: 1,
    title: "Data Protection Impact Assessments — When, How, and What to Document",
    estimatedMinutes: 45,
    content: `
# Module 5 — Data Protection Impact Assessments (DPIAs)

## Learning Objectives
- Understand when a DPIA is legally required
- Follow the structured DPIA process
- Identify high-risk processing activities in intelligence operations
- Document a DPIA that satisfies regulatory requirements

---

## 1. What is a DPIA?

A Data Protection Impact Assessment (DPIA) is a process designed to help you systematically analyse, identify, and minimise the data protection risks of a project or processing activity. It is required by Article 35 of the GDPR.

A DPIA is not a one-off compliance exercise — it is a living document that should be reviewed and updated as the processing activity evolves.

---

## 2. When is a DPIA Required?

A DPIA is mandatory when processing is **likely to result in a high risk** to the rights and freedoms of individuals. Article 35(3) specifically requires a DPIA for:

- **Systematic and extensive profiling** with significant effects on individuals
- **Large-scale processing of special category data** or criminal offence data
- **Systematic monitoring of a publicly accessible area** on a large scale

The ICO has published a list of processing activities that always require a DPIA. In intelligence operations, the following commonly trigger the requirement:

| Activity | Why It Triggers a DPIA |
|----------|----------------------|
| Systematic background screening of job applicants | Profiling with significant effects on individuals (employment decisions) |
| Large-scale due diligence programmes | Systematic evaluation of personal aspects of natural persons |
| Ongoing subject monitoring (e.g., adverse media alerts) | Systematic monitoring of data subjects |
| Processing criminal offence data at scale | Large-scale processing of Article 10 data |
| Cross-border intelligence gathering | Processing involving data transfers and multiple jurisdictions |

**When in doubt, do a DPIA.** The ICO recommends conducting a DPIA for any major new processing activity, even if it is not strictly required.

---

## 3. The DPIA Process

### Step 1 — Describe the Processing
- What personal data will be processed?
- What is the purpose?
- Who will have access?
- How long will data be retained?
- What technology or systems will be used?

### Step 2 — Assess Necessity and Proportionality
- Is the processing necessary to achieve the purpose?
- Could the purpose be achieved with less data or less intrusive methods?
- What is the lawful basis?
- How will data subjects be informed?

### Step 3 — Identify and Assess Risks
For each risk, assess:
- **Likelihood** (remote, possible, probable)
- **Severity** (minimal, significant, severe)
- **Overall risk level** (low, medium, high)

Common risks in intelligence operations:
- Inaccurate data leading to wrong conclusions about an individual
- Excessive data collection beyond what is necessary
- Unauthorised access to investigation files
- Data retained longer than necessary
- Cross-border transfers without adequate safeguards

### Step 4 — Identify Measures to Mitigate Risks
For each identified risk, document the mitigation measure:

| Risk | Mitigation |
|------|-----------|
| Inaccurate data | Multi-source verification, 3-source rule, analyst review |
| Excessive collection | Data minimisation checklist, scope agreement with client |
| Unauthorised access | Role-based access controls, audit logging |
| Over-retention | Automated retention schedules, periodic review |
| Cross-border transfers | Standard Contractual Clauses, adequacy decisions |

### Step 5 — Consult the DPO
If your organisation has a Data Protection Officer, they must be consulted during the DPIA process. Their advice and your response must be documented.

### Step 6 — Document and Review
The completed DPIA must be documented and kept under review. It should be updated when the processing activity changes significantly.

---

## 4. Prior Consultation (Article 36)

If, after completing a DPIA, the residual risk remains high despite mitigation measures, you must consult the supervisory authority (ICO) before proceeding with the processing. This is known as **prior consultation** and is relatively rare in practice — it indicates that the processing carries risks that cannot be adequately mitigated.
    `,
    quiz: [
      {
        id: "gdpr-m5q1",
        question: "Scenario: Your firm is launching a new service that will systematically screen all employees of client organisations against sanctions lists, PEP databases, and adverse media sources. Is a DPIA required?",
        options: [
          "No — sanctions screening is a legal requirement and therefore exempt from DPIAs",
          "Yes — this involves systematic and extensive profiling of individuals with potentially significant effects on them (employment consequences)",
          "Only if the screening involves special category data",
          "Only if more than 1,000 individuals will be screened"
        ],
        correctIndex: 1,
        explanation: "Systematic screening of employees against multiple databases constitutes systematic and extensive profiling with potentially significant effects (employment decisions, reputational impact). This triggers the DPIA requirement under Article 35(3)(a). The fact that sanctions screening may be legally required does not exempt it from the DPIA requirement."
      },
      {
        id: "gdpr-m5q2",
        question: "Scenario: You complete a DPIA for a new monitoring service. Despite implementing all reasonable mitigation measures, the residual risk to data subjects remains high. What must you do?",
        options: [
          "Proceed anyway — the DPIA is just a documentation exercise",
          "Abandon the project — high residual risk means the processing cannot proceed",
          "Consult the ICO under Article 36 (prior consultation) before proceeding with the processing",
          "Reduce the scope until the risk is acceptable, even if it makes the service ineffective"
        ],
        correctIndex: 2,
        explanation: "Article 36 requires prior consultation with the supervisory authority when a DPIA indicates that the processing would result in a high risk in the absence of measures taken by the controller to mitigate the risk. If the residual risk remains high after mitigation, you must consult the ICO before proceeding."
      },
      {
        id: "gdpr-m5q3",
        question: "Scenario: Your firm has been conducting pre-employment screening for 5 years using the same process. A new analyst asks whether a DPIA was ever completed. You cannot find one. What should you do?",
        options: [
          "Nothing — DPIAs are only required for new processing activities",
          "Conduct a DPIA now, even though the processing is not new — the GDPR requires DPIAs for high-risk processing regardless of when it started",
          "Wait until the ICO asks for one during an audit",
          "Document that the processing predates the GDPR and is therefore exempt"
        ],
        correctIndex: 1,
        explanation: "The GDPR requires DPIAs for high-risk processing activities regardless of when they started. Pre-employment screening is likely high-risk (systematic profiling with significant effects). The absence of a DPIA is a compliance gap that should be addressed immediately. There is no exemption for processing that predates the GDPR."
      },
      {
        id: "gdpr-m5q4",
        question: "During a DPIA, which of the following is NOT a required element?",
        options: [
          "A systematic description of the processing operations and their purposes",
          "An assessment of the necessity and proportionality of the processing",
          "A cost-benefit analysis comparing the financial value of the processing to the cost of compliance",
          "An assessment of the risks to the rights and freedoms of data subjects and the measures to address those risks"
        ],
        correctIndex: 2,
        explanation: "Article 35(7) specifies that a DPIA must contain: (a) a systematic description of the processing and purposes, (b) an assessment of necessity and proportionality, (c) an assessment of risks to data subjects, and (d) measures to address those risks. A financial cost-benefit analysis is NOT a required element of a DPIA."
      },
      {
        id: "gdpr-m5q5",
        question: "Scenario: Your firm processes criminal offence data for 50 clients as part of standard due diligence. Each client engagement involves 1-5 individuals. Does this constitute 'large-scale' processing requiring a DPIA?",
        options: [
          "No — each individual engagement is small-scale",
          "Yes — when viewed across all clients, the firm is processing criminal offence data on a large scale (aggregate volume matters, not individual engagement size)",
          "Only if the data is stored in a single database",
          "Only if the processing is automated"
        ],
        correctIndex: 1,
        explanation: "The GDPR considers the aggregate scale of processing, not individual engagements. If your firm processes criminal offence data across 50 clients involving potentially hundreds of individuals, this constitutes large-scale processing of Article 10 data, triggering the DPIA requirement. The EDPB guidelines confirm that scale should be assessed at the controller/processor level."
      }
    ]
  },

  // ═══════════════════════════════════════════════════════════════════
  // MODULE 6 — INTERNATIONAL TRANSFERS & COMPLIANCE FRAMEWORKS
  // ═══════════════════════════════════════════════════════════════════

  {
    id: "gdpr-m6",
    weekNumber: 3,
    moduleNumber: 2,
    title: "International Data Transfers — Adequacy, SCCs, and Transfer Impact Assessments",
    estimatedMinutes: 50,
    content: `
# Module 6 — International Data Transfers & Compliance Frameworks

## Learning Objectives
- Understand the GDPR restrictions on international data transfers
- Identify the available transfer mechanisms (adequacy, SCCs, BCRs, derogations)
- Conduct a Transfer Impact Assessment (TIA)
- Apply transfer rules to common intelligence operation scenarios

---

## 1. The Transfer Restriction

Chapter V of the GDPR restricts the transfer of personal data to countries outside the EU/EEA (or, under UK GDPR, outside the UK) unless adequate safeguards are in place.

**What counts as a transfer?**
A transfer occurs when personal data is:
- Sent to a recipient in a third country (e.g., emailing a report to a US-based client)
- Stored on servers located in a third country (e.g., using a US-based cloud provider)
- Accessed remotely from a third country (e.g., an analyst in India accessing a UK database)

---

## 2. Transfer Mechanisms

### Adequacy Decisions (Article 45)
The European Commission (or UK Secretary of State) may determine that a third country provides an adequate level of data protection. Transfers to adequate countries do not require additional safeguards.

**Current EU adequacy decisions include:** Andorra, Argentina, Canada (commercial organisations), Faroe Islands, Guernsey, Israel, Isle of Man, Japan, Jersey, New Zealand, Republic of Korea, Switzerland, United Kingdom, Uruguay, and the United States (under the EU-US Data Privacy Framework).

**UK adequacy decisions** are maintained separately by the UK government.

### Standard Contractual Clauses (SCCs) — Article 46(2)(c)
SCCs are pre-approved contractual terms that the data exporter and data importer sign to ensure adequate protection. They are the most commonly used transfer mechanism in practice.

**Key requirements:**
- Use the current version of SCCs (EU: June 2021 version; UK: International Data Transfer Agreement or UK Addendum)
- Complete all modules relevant to your transfer scenario
- Conduct a Transfer Impact Assessment (TIA) to verify that the SCCs can be complied with in practice

### Binding Corporate Rules (BCRs) — Article 47
BCRs are internal rules adopted by multinational groups to allow intra-group transfers. They require approval from a supervisory authority and are typically used by large organisations.

### Derogations (Article 49)
In the absence of an adequacy decision or appropriate safeguards, transfers may be made under specific derogations:
- Explicit consent of the data subject (informed of risks)
- Necessary for the performance of a contract
- Necessary for important reasons of public interest
- Necessary for the establishment, exercise, or defence of legal claims
- Necessary to protect vital interests

**Derogations are intended for occasional, non-repetitive transfers.** They should not be used as the primary basis for systematic transfers.

---

## 3. Transfer Impact Assessments (TIAs)

A TIA is required when using SCCs. It assesses whether the laws and practices of the destination country provide an adequate level of protection.

**TIA steps:**
1. **Map the transfer:** What data, to whom, where, and why?
2. **Assess the destination country's legal framework:** Does it have data protection laws? Are there government surveillance powers that could override the SCCs?
3. **Assess practical effectiveness:** Can the SCCs actually be enforced in the destination country?
4. **Identify supplementary measures:** If the destination country's laws undermine the SCCs, what additional technical, contractual, or organisational measures can be implemented? (e.g., encryption, pseudonymisation, contractual commitments to challenge government access requests)
5. **Document and review:** Record the assessment and review it periodically or when circumstances change.

---

## 4. Common Intelligence Operation Scenarios

| Scenario | Transfer Mechanism |
|----------|-------------------|
| UK firm sends due diligence report to a US client | SCCs + TIA (or rely on UK-US data bridge if applicable) |
| UK firm uses a cloud provider with servers in the EU | No transfer mechanism needed (EU is adequate under UK GDPR) |
| UK firm's analyst in India accesses UK case database remotely | SCCs + TIA (remote access from India constitutes a transfer) |
| UK firm shares intelligence with an EU law enforcement agency | Adequacy decision (EU is adequate) + specific law enforcement cooperation frameworks |
| UK firm receives data from an EU client for processing | The EU client must ensure a valid transfer mechanism is in place (UK has EU adequacy) |

---

## 5. Practical Compliance Checklist

Before any international transfer:
1. Identify the destination country
2. Check for an adequacy decision
3. If no adequacy decision, implement SCCs (or BCRs if available)
4. Conduct a TIA
5. Implement supplementary measures if needed
6. Document everything
7. Review periodically
    `,
    quiz: [
      {
        id: "gdpr-m6q1",
        question: "Scenario: Your UK-based firm needs to send a completed investigation report to a client in Brazil. Brazil does not have a UK adequacy decision. What is the most appropriate transfer mechanism?",
        options: [
          "No mechanism needed — investigation reports are exempt from transfer restrictions",
          "Standard Contractual Clauses (SCCs) with a Transfer Impact Assessment, plus supplementary measures if the TIA identifies risks",
          "Obtain consent from the data subjects mentioned in the report",
          "Rely on the 'legal claims' derogation for every transfer"
        ],
        correctIndex: 1,
        explanation: "Without an adequacy decision, SCCs are the most appropriate mechanism for systematic transfers. A TIA must be conducted to assess whether Brazilian law provides adequate protection and whether supplementary measures are needed. Consent from data subjects in an investigation report is impractical, and the legal claims derogation is for occasional transfers only."
      },
      {
        id: "gdpr-m6q2",
        question: "Scenario: Your firm uses a US-based cloud provider to store case management data. The provider's servers are in the US. The EU-US Data Privacy Framework is in place. Do you need SCCs?",
        options: [
          "Yes — SCCs are always required for US transfers regardless of adequacy",
          "No — if the US provider is certified under the EU-US Data Privacy Framework, the adequacy decision covers the transfer and no additional mechanism is needed",
          "Only if the data includes special category data",
          "Only if the provider has more than 500 employees"
        ],
        correctIndex: 1,
        explanation: "The EU-US Data Privacy Framework provides an adequacy decision for transfers to US organisations that are certified under the framework. If your cloud provider is certified, the adequacy decision is sufficient and SCCs are not required. However, you should verify the provider's certification status and ensure it covers the relevant processing activities."
      },
      {
        id: "gdpr-m6q3",
        question: "Scenario: During a TIA for a transfer to a country with broad government surveillance powers, you determine that the SCCs cannot be effectively enforced. What should you do?",
        options: [
          "Proceed with the transfer anyway — the SCCs provide sufficient legal protection",
          "Implement supplementary measures (e.g., strong encryption where the keys remain with the exporter) to ensure effective protection; if no supplementary measures can address the risk, suspend the transfer",
          "Switch to the consent derogation instead",
          "Ask the destination country's government for assurances"
        ],
        correctIndex: 1,
        explanation: "If a TIA reveals that SCCs cannot be effectively enforced due to the destination country's legal framework, you must implement supplementary measures to bridge the gap. If no supplementary measures can ensure effective protection (e.g., the government can compel decryption), the transfer must be suspended. This was established by the Schrems II judgment."
      },
      {
        id: "gdpr-m6q4",
        question: "Scenario: An analyst based in your firm's Mumbai office needs to access the UK case management system to conduct research on a UK client engagement. Does this constitute an international data transfer?",
        options: [
          "No — the data stays on UK servers, so there is no transfer",
          "Yes — remote access from India to personal data stored in the UK constitutes a transfer to India, and appropriate safeguards must be in place",
          "Only if the analyst downloads the data to a local device",
          "Only if the analyst is not a direct employee of the UK firm"
        ],
        correctIndex: 1,
        explanation: "Remote access from a third country to personal data stored in the UK/EU constitutes a data transfer. The fact that the data remains on UK servers does not prevent it from being a transfer — the data is being made available to a person in India. Appropriate safeguards (typically SCCs for intra-group transfers, or BCRs) must be in place."
      },
      {
        id: "gdpr-m6q5",
        question: "Which of the following is NOT a valid transfer mechanism under GDPR Chapter V?",
        options: [
          "An adequacy decision by the European Commission",
          "Standard Contractual Clauses approved by the European Commission",
          "A mutual non-disclosure agreement between the exporter and importer",
          "Binding Corporate Rules approved by a supervisory authority"
        ],
        correctIndex: 2,
        explanation: "A mutual NDA is not a recognised transfer mechanism under GDPR Chapter V. Valid mechanisms include adequacy decisions (Article 45), SCCs (Article 46(2)(c)), BCRs (Article 47), and specific derogations (Article 49). An NDA may be part of a broader contractual arrangement but does not on its own satisfy the GDPR transfer requirements."
      }
    ]
  },
];


// ─────────────────────────────────────────────────────────────────────────────
// GDPR PRACTICE ASSIGNMENT
// ─────────────────────────────────────────────────────────────────────────────

export const gdprAssignments: PracticeAssignment[] = [
  {
    id: "pa-gdpr",
    weekNumber: 1,
    title: "GDPR Compliance Assessment — Intelligence Operations Scenario",
    scenarioType: "GDPR Compliance",
    brief: `
# GDPR Practice Assignment — Compliance Assessment

**Time allowed:** 2 hours  
**Submission format:** Written assessment (800–1,200 words)

---

## Scenario

Your firm has been engaged by a multinational financial services company (headquartered in Frankfurt, with offices in London, New York, and Mumbai) to conduct enhanced due diligence on a potential acquisition target — a fintech startup based in Tel Aviv.

The engagement requires:
1. Background research on the startup's three co-founders (two Israeli nationals, one US national)
2. Analysis of the startup's regulatory compliance history
3. Review of adverse media and litigation involving the founders
4. Assessment of the startup's data handling practices (they process EU customer financial data)

Your firm will use analysts in London and Mumbai. Reports will be delivered to the client's Frankfurt headquarters and shared with their New York legal team.

---

## Your Task

Produce a GDPR compliance assessment covering:

**Part 1 — Lawful Basis Analysis (200–300 words)**
- Identify the appropriate lawful basis for processing personal data about each of the three founders
- Explain your reasoning, including any differences based on nationality or data type
- Document any additional legal requirements (e.g., Article 10 for criminal offence data)

**Part 2 — International Transfer Mapping (200–300 words)**
- Map all international data transfers involved in this engagement
- Identify the appropriate transfer mechanism for each transfer
- Note any transfers that require a TIA

**Part 3 — DPIA Screening (200–300 words)**
- Assess whether a DPIA is required for this engagement
- If yes, identify the key risks and proposed mitigations
- If no, explain why not

**Part 4 — Data Subject Rights (100–200 words)**
- Explain how you would handle a DSAR from one of the founders during the engagement
- Identify any applicable exemptions
    `,
    gradingRubric: `
## Grading Rubric — GDPR Practice Assignment

### Part 1 — Lawful Basis Analysis (30 points)
- **Excellent (27–30):** Correct lawful basis identified for each founder with clear reasoning. Differences based on data type (ordinary vs. criminal offence) correctly identified. Article 10 requirements noted.
- **Good (21–26):** Mostly correct analysis. Minor gaps in reasoning or missed nuances.
- **Satisfactory (15–20):** Basic understanding demonstrated but analysis is incomplete or contains errors.
- **Needs Improvement (0–14):** Incorrect lawful basis or fundamental misunderstanding of GDPR requirements.

### Part 2 — International Transfer Mapping (30 points)
- **Excellent (27–30):** All transfers correctly identified (UK→India, UK→Germany, UK→US, Israel→UK). Correct mechanisms assigned. TIA requirements noted for India and potentially US transfers.
- **Good (21–26):** Most transfers identified. Mechanisms mostly correct. Some gaps in TIA analysis.
- **Satisfactory (15–20):** Some transfers identified but mapping is incomplete. Mechanisms partially correct.
- **Needs Improvement (0–14):** Significant transfers missed or incorrect mechanisms assigned.

### Part 3 — DPIA Screening (25 points)
- **Excellent (23–25):** Correctly identifies that a DPIA is required (systematic profiling, criminal offence data, cross-border processing). Key risks and mitigations clearly articulated.
- **Good (18–22):** DPIA requirement correctly identified. Risks identified but mitigations could be more specific.
- **Satisfactory (13–17):** DPIA requirement identified but reasoning is weak or risks are not well-articulated.
- **Needs Improvement (0–12):** DPIA requirement not identified or fundamentally misunderstood.

### Part 4 — Data Subject Rights (15 points)
- **Excellent (14–15):** DSAR handling correctly described. Crime prevention and legal claims exemptions identified and correctly applied.
- **Good (11–13):** DSAR process mostly correct. Some exemptions identified.
- **Satisfactory (8–10):** Basic DSAR awareness but handling process is incomplete.
- **Needs Improvement (0–7):** DSAR handling incorrect or exemptions misunderstood.
    `,
  },
  {
    id: "pa-gdpr-dpia",
    weekNumber: 3,
    title: "GDPR Practice Assignment 2 — Data Protection Impact Assessment",
    scenarioType: "DPIA",
    brief: `
# GDPR Practice Assignment 2 — Data Protection Impact Assessment (DPIA)

**Time allowed:** 3 hours  
**Submission format:** Structured DPIA document (1,200–1,800 words)

---

## Scenario

Your intelligence firm has been contracted by a global pharmaceutical company to conduct a 12-month enhanced monitoring programme on 45 senior executives at a competitor company. The client suspects the competitor is engaged in industrial espionage targeting their proprietary drug formulations.

The monitoring programme will involve:
1. **Continuous social media monitoring** of all 45 subjects across LinkedIn, Twitter/X, Facebook, Instagram, and Telegram
2. **Adverse media screening** using automated NLP tools that flag articles mentioning any subject
3. **Corporate registry monitoring** across 12 jurisdictions (UK, Germany, France, Netherlands, Switzerland, US, Singapore, Hong Kong, Japan, Australia, Brazil, UAE)
4. **Dark web monitoring** for any leaked credentials, data, or communications linked to the subjects
5. **Network analysis** mapping professional and personal connections between the 45 subjects and known threat actors

The subjects include:
- 28 EU/EEA nationals (German, French, Dutch, Italian, Spanish)
- 8 UK nationals
- 5 US nationals
- 2 Singapore nationals
- 2 Japanese nationals

Your firm's analysts are based in London (12 analysts), Mumbai (6 analysts), and Manila (4 analysts). All data will be stored on AWS servers in Ireland (eu-west-1) with a disaster recovery copy in the US (us-east-1).

---

## Your Task

Produce a complete DPIA document following ICO guidance. Your DPIA must include:

**Part 1 — DPIA Screening & Necessity (200–300 words)**
- Explain why a DPIA is required for this processing activity
- Reference the specific DPIA screening criteria that are triggered (systematic monitoring, large scale, vulnerable data, new technologies, etc.)
- Identify the data controller(s) and data processor(s) in this arrangement

**Part 2 — Processing Description (200–300 words)**
- Describe the nature, scope, context, and purposes of the processing
- List all categories of personal data that will be processed (ordinary, special category, criminal offence)
- Identify all data sources and recipients
- State the retention period and deletion policy

**Part 3 — Necessity & Proportionality Assessment (200–300 words)**
- Assess whether the processing is necessary and proportionate to the stated purpose
- Identify the lawful basis for processing under Article 6
- Address any Article 9 (special category) or Article 10 (criminal offence) considerations
- Explain how data minimisation will be achieved when monitoring 45 individuals continuously

**Part 4 — Risk Assessment & Mitigation (300–400 words)**
- Identify at least 6 specific risks to data subjects' rights and freedoms
- For each risk, assess the likelihood (low/medium/high) and severity (low/medium/high)
- Propose specific mitigation measures for each risk
- Present your risk assessment in a structured table format

**Part 5 — International Transfer Assessment (200–300 words)**
- Map all international data transfers (UK→India, UK→Philippines, EU→US DR copy)
- Identify the appropriate transfer mechanism for each transfer
- Note any transfers requiring a Transfer Impact Assessment (TIA)
- Address the Schrems II implications for the US disaster recovery copy

---

## Grading Rubric

| Criterion | Weight | Description |
|-----------|--------|-------------|
| DPIA screening & necessity | 15% | Correct identification of screening criteria and controller/processor roles |
| Processing description | 20% | Complete and accurate description of all processing activities |
| Necessity & proportionality | 20% | Correct lawful basis, proportionality analysis, and data minimisation approach |
| Risk assessment & mitigation | 30% | Comprehensive risk identification with appropriate mitigations |
| International transfers | 15% | Correct transfer mapping with appropriate mechanisms |
    `,
    gradingRubric: `
## Grading Rubric — DPIA Practice Assignment

### Part 1 — DPIA Screening & Necessity (15 points)
- **Excellent (14–15):** All relevant screening criteria correctly identified (systematic monitoring of publicly accessible areas, large-scale profiling, evaluation/scoring, innovative technology use). Controller/processor relationship clearly defined with correct reasoning.
- **Good (11–13):** Most screening criteria identified. Controller/processor roles mostly correct.
- **Satisfactory (8–10):** Some screening criteria identified but analysis is incomplete.
- **Needs Improvement (0–7):** Screening criteria not identified or fundamentally misunderstood.

### Part 2 — Processing Description (20 points)
- **Excellent (18–20):** Comprehensive description covering all five monitoring activities. All data categories correctly classified (social media = ordinary + potentially special category; dark web = potentially criminal offence data; network analysis = profiling). Sources, recipients, retention, and deletion clearly stated.
- **Good (15–17):** Most processing activities described. Data categories mostly correct. Minor gaps in sources/retention.
- **Satisfactory (11–14):** Basic description but missing key processing activities or data categories.
- **Needs Improvement (0–10):** Incomplete or inaccurate processing description.

### Part 3 — Necessity & Proportionality (20 points)
- **Excellent (18–20):** Legitimate interests correctly identified as lawful basis with full balancing test. Article 9 considerations addressed (political opinions from social media, health data if discovered). Article 10 addressed for dark web monitoring. Data minimisation strategy is specific and practical (e.g., keyword filtering, tiered access, automated redaction of irrelevant data).
- **Good (15–17):** Correct lawful basis with reasonable balancing test. Most special category considerations addressed. Data minimisation approach present but could be more specific.
- **Satisfactory (11–14):** Lawful basis identified but balancing test is weak. Some special category considerations missing.
- **Needs Improvement (0–10):** Incorrect lawful basis or no proportionality analysis.

### Part 4 — Risk Assessment & Mitigation (30 points)
- **Excellent (27–30):** Six or more specific, well-articulated risks identified. Risks include: function creep, excessive data collection, inaccurate profiling, unauthorised access, data breach during international transfer, chilling effect on subjects' freedom of expression. Likelihood and severity assessments are reasonable. Mitigations are specific, practical, and proportionate (not generic).
- **Good (22–26):** Five or six risks identified with reasonable assessments. Mitigations are mostly specific.
- **Satisfactory (16–21):** Three or four risks identified. Some assessments are vague. Mitigations are generic.
- **Needs Improvement (0–15):** Fewer than three risks, or risks are generic and not specific to the scenario.

### Part 5 — International Transfers (15 points)
- **Excellent (14–15):** All transfers correctly mapped. UK→India requires SCCs + TIA. UK→Philippines requires SCCs + TIA. EU→US DR requires SCCs + supplementary measures (encryption at rest, no US government access to keys). Schrems II implications correctly addressed.
- **Good (11–13):** Most transfers identified with correct mechanisms. Schrems II partially addressed.
- **Satisfactory (8–10):** Some transfers identified but mechanisms are incomplete or incorrect.
- **Needs Improvement (0–7):** Transfers not mapped or mechanisms fundamentally incorrect.
    `,
  },
];


// ─────────────────────────────────────────────────────────────────────────────
// GDPR TRAINING TRACK
// ─────────────────────────────────────────────────────────────────────────────

export const gdprTrack: TrainingTrack = {
  id: "gdpr",
  name: "GDPR & Data Protection Compliance",
  durationWeeks: 4,
  description: "Focused compliance course covering GDPR foundations, lawful basis, data subject rights, breach notification, DPIAs, and international transfers. Scenario-based assessments drawn from real intelligence operations contexts.",
  targetAudience: "All intelligence analysts, compliance officers, and data protection leads",
  moduleIds: ["gdpr-m1", "gdpr-m2", "gdpr-m3", "gdpr-m4", "gdpr-m5", "gdpr-m6"],
  assignmentIds: ["pa-gdpr", "pa-gdpr-dpia"],
};
