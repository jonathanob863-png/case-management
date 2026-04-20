/**
 * seedOnboardingQuizzes.ts
 *
 * Seeds the training_quizzes table with all onboarding program quizzes.
 * Each quiz maps to a training task that previously linked to Google Forms.
 * Idempotent — uses INSERT IGNORE with a unique slug in the description field.
 *
 * Quiz format follows the existing trainingQuiz router schema:
 *   { id, question, type, options?, correctAnswer, explanation?, points }
 */
import { rawQuery, rawExecute } from "../rawDb.js";
import { logger } from "../logger";

interface QuizQuestion {
  id: number;
  question: string;
  type: "multiple_choice" | "true_false" | "short_answer";
  options?: string[];
  correctAnswer: string;
  explanation?: string;
  points: number;
}

interface OnboardingQuiz {
  slug: string;           // unique identifier matching training task name
  title: string;
  description: string;
  category: "sop_knowledge" | "tool_proficiency" | "process_compliance" | "scenario_based";
  week: number;
  day: number;
  questions: QuizQuestion[];
  passingScore: number;
  timeLimitMinutes: number;
}

// ─── QUIZ DEFINITIONS ─────────────────────────────────────────────────────────

const ONBOARDING_QUIZZES: OnboardingQuiz[] = [
  // ── WEEK 1 ────────────────────────────────────────────────────────────────
  {
    slug: "sureview-overview-logging-basics",
    title: "SureView Overview & Logging Basics",
    description: "Week 1 Day 1 — Create training services in SureView, select categories, topics, facilitation methods, naming formats.",
    category: "tool_proficiency",
    week: 1, day: 1,
    passingScore: 70, timeLimitMinutes: 15,
    questions: [
      { id: 1, question: "What is the primary purpose of SureView in the team's workflow?", type: "multiple_choice", options: ["Email management", "Service logging and case tracking", "Video conferencing", "Document storage"], correctAnswer: "Service logging and case tracking", explanation: "SureView is the team's primary tool for logging services, tracking cases, and managing operational data.", points: 1 },
      { id: 2, question: "When creating a new service entry in SureView, which field must be selected first?", type: "multiple_choice", options: ["Investigator name", "Category", "Due date", "Priority level"], correctAnswer: "Category", explanation: "The category determines the available topics and facilitation methods for the service entry.", points: 1 },
      { id: 3, question: "True or False: Service entries in SureView can be edited after submission.", type: "true_false", correctAnswer: "True", explanation: "Entries can be updated until they are finalized/closed.", points: 1 },
      { id: 4, question: "What naming format should be used for service entries?", type: "multiple_choice", options: ["Free text with no convention", "Date-Category-Subject format", "Sequential numbering only", "Analyst initials only"], correctAnswer: "Date-Category-Subject format", explanation: "The standard naming convention ensures consistency and searchability across the team.", points: 1 },
      { id: 5, question: "Which facilitation method is used for knowledge transfer sessions?", type: "multiple_choice", options: ["Self-paced", "Instructor-led", "Peer review", "Automated"], correctAnswer: "Instructor-led", explanation: "Knowledge transfer sessions are facilitated by an instructor to ensure proper understanding.", points: 1 },
    ],
  },
  {
    slug: "team-pillars-overview",
    title: "Team Pillars Overview",
    description: "Week 1 Day 2 — Understand the team pillars and how they interconnect.",
    category: "sop_knowledge",
    week: 1, day: 2,
    passingScore: 70, timeLimitMinutes: 10,
    questions: [
      { id: 1, question: "How many core pillars does the team operate under?", type: "multiple_choice", options: ["3", "4", "5", "6"], correctAnswer: "5", explanation: "The team operates under 5 core pillars that cover all operational areas.", points: 1 },
      { id: 2, question: "True or False: Each pillar operates independently with no cross-functional dependencies.", type: "true_false", correctAnswer: "False", explanation: "The pillars are interconnected and rely on each other for comprehensive operations.", points: 1 },
      { id: 3, question: "Which pillar is responsible for proactive threat identification?", type: "multiple_choice", options: ["Investigations", "Intelligence & Analytics", "Protective Intelligence", "Due Diligence"], correctAnswer: "Intelligence & Analytics", explanation: "Intelligence & Analytics handles proactive threat identification through monitoring and analysis.", points: 1 },
      { id: 4, question: "What is the relationship between the Intelligence and Investigations pillars?", type: "short_answer", correctAnswer: "Intelligence feeds into investigations", explanation: "Intelligence gathering informs and supports investigation activities.", points: 2 },
    ],
  },
  {
    slug: "threat-management-product-security",
    title: "Threat Management & Product Security",
    description: "Week 1 Day 2 — Threat Management scope, investigation types, team intelligence products and report workflows.",
    category: "sop_knowledge",
    week: 1, day: 2,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What is the primary scope of Threat Management?", type: "multiple_choice", options: ["IT security only", "Physical and personnel threat assessment and mitigation", "Financial fraud detection", "Supply chain management"], correctAnswer: "Physical and personnel threat assessment and mitigation", explanation: "Threat Management covers physical security threats and personnel safety.", points: 1 },
      { id: 2, question: "Which investigation type requires the highest level of confidentiality?", type: "multiple_choice", options: ["Routine background checks", "Executive threat assessments", "Vendor audits", "Training exercises"], correctAnswer: "Executive threat assessments", explanation: "Executive threat assessments involve sensitive personal information and require the highest confidentiality.", points: 1 },
      { id: 3, question: "True or False: All threat reports must be reviewed by a senior analyst before distribution.", type: "true_false", correctAnswer: "True", explanation: "Quality control requires senior review before any threat report is distributed.", points: 1 },
      { id: 4, question: "What is the standard turnaround time for a routine threat assessment?", type: "multiple_choice", options: ["24 hours", "48 hours", "72 hours", "1 week"], correctAnswer: "48 hours", explanation: "Standard turnaround for routine assessments is 48 hours unless marked urgent.", points: 1 },
      { id: 5, question: "Name two types of intelligence products the team produces.", type: "short_answer", correctAnswer: "Threat assessments and intelligence briefs", explanation: "The team produces various products including threat assessments, intelligence briefs, event scrubs, and periodic reviews.", points: 2 },
    ],
  },
  {
    slug: "gdpr-impact-on-operations",
    title: "GDPR Impact on Operations",
    description: "Week 1 Day 2 — GDPR scope, impacted team products, legal approval, video retention requirements.",
    category: "process_compliance",
    week: 1, day: 2,
    passingScore: 80, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "What does GDPR stand for?", type: "multiple_choice", options: ["General Data Protection Regulation", "Global Data Privacy Rules", "General Digital Privacy Regulation", "Government Data Protection Requirements"], correctAnswer: "General Data Protection Regulation", explanation: "GDPR is the European Union's General Data Protection Regulation.", points: 1 },
      { id: 2, question: "Which team products are most impacted by GDPR?", type: "multiple_choice", options: ["Training materials only", "All products involving personal data", "Only external reports", "Financial reports"], correctAnswer: "All products involving personal data", explanation: "Any product that processes, stores, or transmits personal data is subject to GDPR.", points: 1 },
      { id: 3, question: "What is the maximum video retention period under GDPR guidelines?", type: "multiple_choice", options: ["30 days", "60 days", "90 days", "No fixed limit — depends on purpose"], correctAnswer: "No fixed limit — depends on purpose", explanation: "Retention periods are determined by the lawful purpose; data must be deleted when no longer needed.", points: 1 },
      { id: 4, question: "True or False: Legal approval is required before processing personal data in investigations.", type: "true_false", correctAnswer: "True", explanation: "Legal must approve data processing activities to ensure GDPR compliance.", points: 1 },
      { id: 5, question: "What is a Data Protection Impact Assessment (DPIA)?", type: "short_answer", correctAnswer: "An assessment to identify and minimize data protection risks", explanation: "A DPIA evaluates the necessity and proportionality of data processing and identifies risks to individuals.", points: 2 },
      { id: 6, question: "Under GDPR, what right allows individuals to request deletion of their personal data?", type: "multiple_choice", options: ["Right to access", "Right to erasure", "Right to portability", "Right to object"], correctAnswer: "Right to erasure", explanation: "The right to erasure (right to be forgotten) allows individuals to request deletion of their data.", points: 1 },
    ],
  },
  {
    slug: "protective-intelligence-products-processes",
    title: "Protective Intelligence Products & Processes",
    description: "Week 1 Day 3 — Protective Intelligence products, ORP, PII Removal, Badge Requests, report processes.",
    category: "sop_knowledge",
    week: 1, day: 3,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What does ORP stand for?", type: "multiple_choice", options: ["Operational Risk Profile", "Online Risk Profile", "Organizational Review Process", "Operational Response Plan"], correctAnswer: "Online Risk Profile", explanation: "ORP stands for Online Risk Profile — a key protective intelligence product.", points: 1 },
      { id: 2, question: "What is the purpose of PII Removal?", type: "multiple_choice", options: ["Deleting old reports", "Removing personal identifiable information from public sources", "Archiving completed cases", "Cleaning database records"], correctAnswer: "Removing personal identifiable information from public sources", explanation: "PII Removal protects individuals by removing their personal information from publicly accessible sources.", points: 1 },
      { id: 3, question: "True or False: Badge requests require manager approval before processing.", type: "true_false", correctAnswer: "True", explanation: "All badge requests must be approved by the requesting manager before the team processes them.", points: 1 },
      { id: 4, question: "Which report type is used for executive protection assessments?", type: "multiple_choice", options: ["ORP", "ERA", "TRA", "Due Diligence"], correctAnswer: "ORP", explanation: "Online Risk Profiles are the primary tool for executive protection assessments.", points: 1 },
      { id: 5, question: "What is the standard workflow for a protective intelligence request?", type: "short_answer", correctAnswer: "Intake, research, analysis, report, review, delivery", explanation: "The standard workflow follows: intake → research → analysis → report writing → peer review → delivery.", points: 2 },
    ],
  },
  {
    slug: "intelligence-analytics-overview",
    title: "Intelligence & Analytics Overview",
    description: "Week 1 Day 3 — Event Scrubs, ERA, TRA, OSINT, Periodic Reviews, Intel Monitoring.",
    category: "sop_knowledge",
    week: 1, day: 3,
    passingScore: 70, timeLimitMinutes: 15,
    questions: [
      { id: 1, question: "What is an Event Scrub?", type: "multiple_choice", options: ["Cleaning event data", "Pre-event threat assessment of a location or venue", "Post-event report", "Event cancellation process"], correctAnswer: "Pre-event threat assessment of a location or venue", explanation: "Event Scrubs assess threats to a specific location or venue before an event takes place.", points: 1 },
      { id: 2, question: "What does ERA stand for?", type: "multiple_choice", options: ["Event Risk Assessment", "Executive Review Analysis", "Emergency Response Action", "External Research Audit"], correctAnswer: "Event Risk Assessment", explanation: "ERA stands for Event Risk Assessment.", points: 1 },
      { id: 3, question: "True or False: OSINT refers to intelligence gathered from publicly available sources.", type: "true_false", correctAnswer: "True", explanation: "OSINT (Open Source Intelligence) is derived from publicly available information.", points: 1 },
      { id: 4, question: "How often are Periodic Reviews typically conducted?", type: "multiple_choice", options: ["Daily", "Weekly", "Monthly", "Quarterly"], correctAnswer: "Quarterly", explanation: "Periodic Reviews are typically conducted on a quarterly basis to reassess ongoing threats.", points: 1 },
      { id: 5, question: "What is the primary purpose of Intel Monitoring?", type: "short_answer", correctAnswer: "Real-time threat detection and alerting", explanation: "Intel Monitoring provides continuous surveillance of threat indicators for timely alerting.", points: 2 },
    ],
  },
  {
    slug: "due-diligence-overview",
    title: "Due Diligence Overview",
    description: "Week 1 Day 3 — Due Diligence Individual, Entity, HRSA, Affiliation Reports.",
    category: "sop_knowledge",
    week: 1, day: 3,
    passingScore: 70, timeLimitMinutes: 15,
    questions: [
      { id: 1, question: "What are the four types of Due Diligence reports?", type: "multiple_choice", options: ["Individual, Entity, HRSA, Affiliation", "Basic, Standard, Enhanced, Premium", "Internal, External, Combined, Summary", "Level 1, Level 2, Level 3, Level 4"], correctAnswer: "Individual, Entity, HRSA, Affiliation", explanation: "The team produces Individual, Entity, HRSA (Human Rights Specialized Analysis), and Affiliation reports.", points: 1 },
      { id: 2, question: "What does HRSA stand for in the context of Due Diligence?", type: "multiple_choice", options: ["Human Resources Safety Assessment", "Human Rights Specialized Analysis", "High Risk Subject Assessment", "Historical Research & Source Analysis"], correctAnswer: "Human Rights Specialized Analysis", explanation: "HRSA stands for Human Rights Specialized Analysis.", points: 1 },
      { id: 3, question: "True or False: Due Diligence Entity reports focus on individual persons.", type: "true_false", correctAnswer: "False", explanation: "Entity reports focus on organizations and companies, not individuals.", points: 1 },
      { id: 4, question: "What is the purpose of an Affiliation Report?", type: "short_answer", correctAnswer: "To map and analyze connections between individuals and organizations", explanation: "Affiliation Reports identify and analyze the network of connections between subjects.", points: 2 },
    ],
  },
  {
    slug: "counterterrorism-doi-overview",
    title: "Counterterrorism & DOI Overview",
    description: "Week 1 Day 3 — CT-DOI team purpose, DOI list management, intelligence products.",
    category: "sop_knowledge",
    week: 1, day: 3,
    passingScore: 70, timeLimitMinutes: 15,
    questions: [
      { id: 1, question: "What does DOI stand for?", type: "multiple_choice", options: ["Department of Intelligence", "Designation of Interest", "Division of Investigations", "Database of Individuals"], correctAnswer: "Designation of Interest", explanation: "DOI stands for Designation of Interest.", points: 1 },
      { id: 2, question: "What is the primary purpose of the DOI list?", type: "multiple_choice", options: ["Employee directory", "Tracking individuals who pose potential threats", "Vendor management", "Training roster"], correctAnswer: "Tracking individuals who pose potential threats", explanation: "The DOI list tracks individuals designated as potential threats requiring monitoring.", points: 1 },
      { id: 3, question: "True or False: DOI list entries are reviewed periodically for relevance.", type: "true_false", correctAnswer: "True", explanation: "Regular reviews ensure the DOI list remains current and relevant.", points: 1 },
      { id: 4, question: "What triggers a new DOI designation?", type: "short_answer", correctAnswer: "Credible threat information or concerning behavior patterns", explanation: "New designations are triggered by credible intelligence indicating potential threats.", points: 2 },
    ],
  },
  {
    slug: "communication-channels-protocols",
    title: "Communication Channels & Protocols",
    description: "Week 1 Day 4 — Team communication channels, email protocols.",
    category: "process_compliance",
    week: 1, day: 4,
    passingScore: 70, timeLimitMinutes: 15,
    questions: [
      { id: 1, question: "Which communication channel should be used for urgent operational alerts?", type: "multiple_choice", options: ["Email", "Instant messaging platform", "Shared drive comment", "Weekly meeting"], correctAnswer: "Instant messaging platform", explanation: "Urgent alerts require real-time communication via the instant messaging platform.", points: 1 },
      { id: 2, question: "True or False: Sensitive case information can be shared via any team communication channel.", type: "true_false", correctAnswer: "False", explanation: "Sensitive information must only be shared through approved secure channels.", points: 1 },
      { id: 3, question: "What is the expected response time for urgent messages during business hours?", type: "multiple_choice", options: ["5 minutes", "15 minutes", "30 minutes", "1 hour"], correctAnswer: "15 minutes", explanation: "Urgent messages during business hours should be acknowledged within 15 minutes.", points: 1 },
      { id: 4, question: "When should email be used instead of instant messaging?", type: "short_answer", correctAnswer: "For formal communications, documentation, and non-urgent matters", explanation: "Email is appropriate for formal, documented, and non-time-sensitive communications.", points: 2 },
    ],
  },
  {
    slug: "sureview-deep-dive-analyst-logging",
    title: "SureView Deep Dive (Analyst Logging)",
    description: "Week 1 Day 4 — Create and manage service entries in SureView for all product types.",
    category: "tool_proficiency",
    week: 1, day: 4,
    passingScore: 75, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "How do you create a new service entry for a Due Diligence request?", type: "multiple_choice", options: ["Select 'New Case' → Due Diligence category", "Select 'New Service' → Due Diligence category → select report type", "Email the request to the system", "Use the quick-add shortcut"], correctAnswer: "Select 'New Service' → Due Diligence category → select report type", explanation: "The correct workflow starts with New Service, then selecting the appropriate category and report type.", points: 1 },
      { id: 2, question: "True or False: Each product type has its own set of required fields in SureView.", type: "true_false", correctAnswer: "True", explanation: "Different product types require different information to be captured.", points: 1 },
      { id: 3, question: "What happens when a service entry is marked as 'Complete'?", type: "multiple_choice", options: ["It is deleted", "It moves to the completed queue and cannot be edited", "It triggers a notification to the requester", "It is archived after 30 days"], correctAnswer: "It triggers a notification to the requester", explanation: "Completing a service entry notifies the original requester that their request has been fulfilled.", points: 1 },
      { id: 4, question: "How should time tracking be recorded in SureView?", type: "short_answer", correctAnswer: "Log actual hours spent on each service entry", explanation: "Accurate time tracking is essential for workload management and reporting.", points: 2 },
    ],
  },
  {
    slug: "slas-quality-standards",
    title: "SLAs and Quality Standards",
    description: "Week 1 Day 4 — SLAs for each team product, quality benchmarks, escalation procedures.",
    category: "process_compliance",
    week: 1, day: 4,
    passingScore: 80, timeLimitMinutes: 15,
    questions: [
      { id: 1, question: "What does SLA stand for?", type: "multiple_choice", options: ["Service Level Agreement", "Standard Legal Assessment", "System Logging Application", "Security Level Authorization"], correctAnswer: "Service Level Agreement", explanation: "SLA stands for Service Level Agreement — the agreed turnaround times for each product.", points: 1 },
      { id: 2, question: "What is the SLA for a standard Due Diligence Individual report?", type: "multiple_choice", options: ["24 hours", "3 business days", "5 business days", "10 business days"], correctAnswer: "5 business days", explanation: "Standard Due Diligence Individual reports have a 5 business day SLA.", points: 1 },
      { id: 3, question: "True or False: SLA breaches must be escalated to the team lead immediately.", type: "true_false", correctAnswer: "True", explanation: "Any SLA breach requires immediate escalation to ensure timely resolution.", points: 1 },
      { id: 4, question: "What quality check must be performed before delivering any report?", type: "multiple_choice", options: ["Spell check only", "Peer review and manager sign-off", "Automated scan", "Client preview"], correctAnswer: "Peer review and manager sign-off", explanation: "All reports require peer review and manager approval before delivery.", points: 1 },
      { id: 5, question: "What is the escalation path when an SLA is at risk of being breached?", type: "short_answer", correctAnswer: "Notify team lead, request resource reallocation, communicate with requester", explanation: "The escalation path involves notifying leadership, reallocating resources, and proactive communication.", points: 2 },
    ],
  },
  {
    slug: "intel-monitoring-introduction",
    title: "Intel Monitoring Introduction",
    description: "Week 1 Day 4 — Intel Monitoring purpose, tools, news feeds, alert systems, escalation procedures.",
    category: "sop_knowledge",
    week: 1, day: 4,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What is the primary objective of Intel Monitoring?", type: "multiple_choice", options: ["Social media management", "Real-time threat detection and situational awareness", "Employee performance tracking", "IT system monitoring"], correctAnswer: "Real-time threat detection and situational awareness", explanation: "Intel Monitoring provides continuous threat detection and maintains situational awareness.", points: 1 },
      { id: 2, question: "Which types of sources are monitored?", type: "multiple_choice", options: ["Only news websites", "News, social media, government alerts, and specialized feeds", "Only internal databases", "Only email communications"], correctAnswer: "News, social media, government alerts, and specialized feeds", explanation: "Monitoring covers multiple source types for comprehensive threat awareness.", points: 1 },
      { id: 3, question: "True or False: All monitoring alerts require immediate escalation.", type: "true_false", correctAnswer: "False", explanation: "Alerts are triaged by severity — only high-priority alerts require immediate escalation.", points: 1 },
      { id: 4, question: "What is the first step when a potential threat is identified during monitoring?", type: "multiple_choice", options: ["Ignore it if low severity", "Verify the source and assess credibility", "Immediately notify all stakeholders", "Create a full report"], correctAnswer: "Verify the source and assess credibility", explanation: "Source verification and credibility assessment is always the first step.", points: 1 },
    ],
  },
  {
    slug: "intel-monitoring-alert-event-scrub-tool-training",
    title: "Intel Monitoring: Alert & Event Scrub Tool Training",
    description: "Week 1 Day 5 — Navigate monitoring tools for real-time alert detection and event scrub workflows.",
    category: "tool_proficiency",
    week: 1, day: 5,
    passingScore: 75, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What is the correct sequence for processing a monitoring alert?", type: "multiple_choice", options: ["Escalate → Verify → Document", "Detect → Verify → Triage → Document → Escalate (if needed)", "Document → Verify → Close", "Ignore → Review later"], correctAnswer: "Detect → Verify → Triage → Document → Escalate (if needed)", explanation: "The standard alert processing workflow ensures proper handling at each stage.", points: 1 },
      { id: 2, question: "True or False: Event scrubs should be completed at least 48 hours before the event.", type: "true_false", correctAnswer: "True", explanation: "Event scrubs need sufficient lead time for proper threat assessment and mitigation planning.", points: 1 },
      { id: 3, question: "What information must be included in an event scrub report?", type: "multiple_choice", options: ["Only the event name and date", "Location, date, threat landscape, nearby incidents, and risk rating", "Just the risk rating", "Only previous incident history"], correctAnswer: "Location, date, threat landscape, nearby incidents, and risk rating", explanation: "A comprehensive event scrub covers all relevant threat factors for the location and timeframe.", points: 1 },
      { id: 4, question: "How should conflicting threat information from multiple sources be handled?", type: "short_answer", correctAnswer: "Cross-reference sources, assess credibility, and document discrepancies", explanation: "Conflicting information requires careful cross-referencing and credibility assessment.", points: 2 },
    ],
  },
  {
    slug: "weekly-knowledge-check-week-1",
    title: "Weekly Knowledge Check — Week 1",
    description: "Week 1 Day 5 — Comprehensive Week 1 review covering all topics.",
    category: "sop_knowledge",
    week: 1, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "Which tool is used for service logging and case tracking?", type: "multiple_choice", options: ["Excel", "SureView", "Outlook", "SharePoint"], correctAnswer: "SureView", points: 1 },
      { id: 2, question: "True or False: GDPR applies only to EU citizens' data.", type: "true_false", correctAnswer: "False", explanation: "GDPR applies to anyone whose data is processed within the EU, regardless of citizenship.", points: 1 },
      { id: 3, question: "What are the four types of Due Diligence reports?", type: "short_answer", correctAnswer: "Individual, Entity, HRSA, Affiliation", points: 2 },
      { id: 4, question: "What is the first step when processing a monitoring alert?", type: "multiple_choice", options: ["Escalate immediately", "Verify the source", "Create a report", "Notify the team lead"], correctAnswer: "Verify the source", points: 1 },
      { id: 5, question: "What does ORP stand for?", type: "multiple_choice", options: ["Online Risk Profile", "Operational Response Plan", "Organizational Review Process", "Ongoing Risk Protocol"], correctAnswer: "Online Risk Profile", points: 1 },
      { id: 6, question: "True or False: All reports require peer review before delivery.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 7, question: "What is the standard SLA for a Due Diligence Individual report?", type: "multiple_choice", options: ["24 hours", "3 days", "5 business days", "10 days"], correctAnswer: "5 business days", points: 1 },
      { id: 8, question: "Name two communication channels used by the team.", type: "short_answer", correctAnswer: "Instant messaging and email", points: 2 },
    ],
  },

  // ── WEEK 2 ────────────────────────────────────────────────────────────────
  {
    slug: "periodic-review-overview",
    title: "Periodic Review Overview",
    description: "Week 2 Day 1 — Periodic Review process, templates, and quality standards.",
    category: "sop_knowledge",
    week: 2, day: 1,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What is the purpose of a Periodic Review?", type: "multiple_choice", options: ["Annual employee evaluation", "Reassessment of ongoing threats and subjects at regular intervals", "Monthly budget review", "System maintenance check"], correctAnswer: "Reassessment of ongoing threats and subjects at regular intervals", explanation: "Periodic Reviews reassess existing subjects to determine if threat levels have changed.", points: 1 },
      { id: 2, question: "How often are standard Periodic Reviews conducted?", type: "multiple_choice", options: ["Monthly", "Quarterly", "Annually", "As needed"], correctAnswer: "Quarterly", explanation: "Standard Periodic Reviews follow a quarterly cycle.", points: 1 },
      { id: 3, question: "True or False: A Periodic Review can result in a subject being removed from monitoring.", type: "true_false", correctAnswer: "True", explanation: "If the review determines the threat has diminished, the subject may be removed.", points: 1 },
      { id: 4, question: "What template should be used for Periodic Reviews?", type: "short_answer", correctAnswer: "The standard Periodic Review template", explanation: "All reviews must use the approved template to ensure consistency.", points: 2 },
    ],
  },
  {
    slug: "event-scrub-deep-dive",
    title: "Event Scrub Deep Dive",
    description: "Week 2 Day 2 — Event scrub workflows, threat categorization, and reporting standards.",
    category: "sop_knowledge",
    week: 2, day: 2,
    passingScore: 75, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What radius should be assessed around an event venue?", type: "multiple_choice", options: ["500 meters", "1 kilometer", "5 kilometers", "Depends on the event type and threat landscape"], correctAnswer: "Depends on the event type and threat landscape", explanation: "The assessment radius varies based on event size, type, and local threat conditions.", points: 1 },
      { id: 2, question: "Which threat categories are assessed in an event scrub?", type: "multiple_choice", options: ["Only terrorism", "Terrorism, crime, civil unrest, natural disasters, and health risks", "Only physical threats", "Only weather-related risks"], correctAnswer: "Terrorism, crime, civil unrest, natural disasters, and health risks", explanation: "Event scrubs assess all relevant threat categories comprehensively.", points: 1 },
      { id: 3, question: "True or False: Historical incident data should be included in event scrubs.", type: "true_false", correctAnswer: "True", explanation: "Historical data provides context for current threat assessment.", points: 1 },
      { id: 4, question: "What risk rating scale is used for event scrubs?", type: "multiple_choice", options: ["1-5", "Low/Medium/High", "Green/Amber/Red", "1-10"], correctAnswer: "Low/Medium/High", explanation: "The standard Low/Medium/High scale is used for event risk ratings.", points: 1 },
    ],
  },
  {
    slug: "threat-assessment-ta-overview",
    title: "Threat Assessment (TA) Overview",
    description: "Week 2 Day 3 — TA processes, risk frameworks, and reporting requirements.",
    category: "sop_knowledge",
    week: 2, day: 3,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What is the primary purpose of a Threat Assessment?", type: "multiple_choice", options: ["To document past incidents", "To evaluate the nature and severity of a potential threat", "To assign blame", "To create training materials"], correctAnswer: "To evaluate the nature and severity of a potential threat", explanation: "Threat Assessments evaluate potential threats to determine appropriate responses.", points: 1 },
      { id: 2, question: "Which risk framework is used for Threat Assessments?", type: "multiple_choice", options: ["NIST only", "ISO 31000 only", "A combination of established frameworks adapted for the team", "No specific framework"], correctAnswer: "A combination of established frameworks adapted for the team", explanation: "The team uses adapted frameworks that combine best practices from multiple standards.", points: 1 },
      { id: 3, question: "True or False: Threat Assessments should include recommended mitigation measures.", type: "true_false", correctAnswer: "True", explanation: "All TAs must include actionable mitigation recommendations.", points: 1 },
      { id: 4, question: "What factors determine threat severity?", type: "short_answer", correctAnswer: "Intent, capability, opportunity, and vulnerability", explanation: "Threat severity is assessed based on the subject's intent, capability, opportunity, and target vulnerability.", points: 2 },
    ],
  },
  {
    slug: "week-2-practical-assessment",
    title: "Week 2 Practical Assessment",
    description: "Week 2 Day 5 — Combined assessment: Intel Monitoring, Event Scrubs, Periodic Reviews, Threat Assessment.",
    category: "scenario_based",
    week: 2, day: 5,
    passingScore: 75, timeLimitMinutes: 45,
    questions: [
      { id: 1, question: "During monitoring, you detect a social media post threatening violence near a company facility. What is your first action?", type: "multiple_choice", options: ["Post a response on social media", "Verify the source credibility and assess the threat level", "Immediately evacuate the facility", "Ignore it as likely a hoax"], correctAnswer: "Verify the source credibility and assess the threat level", points: 1 },
      { id: 2, question: "You are conducting an event scrub and find conflicting crime data from two sources. How do you proceed?", type: "short_answer", correctAnswer: "Cross-reference with additional sources, document discrepancies, and use the most credible data", points: 2 },
      { id: 3, question: "A Periodic Review reveals that a previously low-risk subject has made recent threatening statements. What action should you take?", type: "multiple_choice", options: ["Keep the same risk rating", "Escalate to the team lead and recommend upgrading the risk level", "Remove the subject from monitoring", "Wait for the next review cycle"], correctAnswer: "Escalate to the team lead and recommend upgrading the risk level", points: 1 },
      { id: 4, question: "True or False: A threat assessment can be completed without consulting historical data.", type: "true_false", correctAnswer: "False", explanation: "Historical data is essential for comprehensive threat assessment.", points: 1 },
      { id: 5, question: "Describe the key differences between an Event Scrub and a Threat Assessment.", type: "short_answer", correctAnswer: "Event Scrubs focus on location-based threats for specific events; Threat Assessments evaluate threats from specific subjects or situations", points: 3 },
    ],
  },

  // ── WEEK 3 ────────────────────────────────────────────────────────────────
  {
    slug: "understanding-era-process-workflow",
    title: "Understanding ERA Process & Workflow",
    description: "Week 3 Day 1 — Event Risk Assessment process, templates, risk matrices, approval workflows.",
    category: "sop_knowledge",
    week: 3, day: 1,
    passingScore: 75, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What does ERA stand for?", type: "multiple_choice", options: ["Event Risk Assessment", "Executive Review Analysis", "Emergency Response Action", "External Research Audit"], correctAnswer: "Event Risk Assessment", points: 1 },
      { id: 2, question: "What is the standard risk matrix used in ERAs?", type: "multiple_choice", options: ["2x2", "3x3", "5x5 (likelihood × impact)", "10-point scale"], correctAnswer: "5x5 (likelihood × impact)", explanation: "ERAs use a 5x5 matrix combining likelihood and impact for risk scoring.", points: 1 },
      { id: 3, question: "True or False: ERAs must be approved by a senior analyst before delivery.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 4, question: "What factors are assessed in the 'likelihood' dimension of the risk matrix?", type: "short_answer", correctAnswer: "Historical frequency, current threat indicators, and intelligence reporting", points: 2 },
    ],
  },
  {
    slug: "understanding-tra-process-workflow",
    title: "Understanding TRA Process & Workflow",
    description: "Week 3 Day 3 — Travel Risk Assessment process, regional threat landscapes, reporting standards.",
    category: "sop_knowledge",
    week: 3, day: 3,
    passingScore: 75, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What does TRA stand for?", type: "multiple_choice", options: ["Travel Risk Assessment", "Threat Response Action", "Training Review Analysis", "Technical Risk Audit"], correctAnswer: "Travel Risk Assessment", points: 1 },
      { id: 2, question: "What is the minimum lead time for a standard TRA request?", type: "multiple_choice", options: ["24 hours", "48 hours", "5 business days", "2 weeks"], correctAnswer: "5 business days", explanation: "Standard TRAs require 5 business days for thorough research and analysis.", points: 1 },
      { id: 3, question: "True or False: TRAs should include transportation risk between destinations.", type: "true_false", correctAnswer: "True", explanation: "TRAs must assess risks for all transit points, not just the destination.", points: 1 },
      { id: 4, question: "What sources should be consulted for regional threat landscapes?", type: "short_answer", correctAnswer: "Government travel advisories, intelligence feeds, local news, and historical incident data", points: 2 },
    ],
  },
  {
    slug: "era-tra-combined-assessment",
    title: "ERA/TRA Combined Assessment",
    description: "Week 3 Day 5 — Combined assessment covering ERA and TRA processes, quality standards, workflows.",
    category: "scenario_based",
    week: 3, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "A company executive is attending a conference in a high-risk country. Should you produce an ERA, TRA, or both?", type: "multiple_choice", options: ["ERA only", "TRA only", "Both ERA and TRA", "Neither — just a briefing"], correctAnswer: "Both ERA and TRA", explanation: "The event requires an ERA and the travel requires a TRA.", points: 1 },
      { id: 2, question: "True or False: ERA and TRA reports can share the same risk matrix format.", type: "true_false", correctAnswer: "True", explanation: "Both use the standard 5x5 risk matrix.", points: 1 },
      { id: 3, question: "What additional considerations apply to a TRA for a conflict zone?", type: "short_answer", correctAnswer: "Evacuation routes, medical facilities, communication plans, and security escort requirements", points: 2 },
      { id: 4, question: "How should you handle a last-minute ERA request with less than 24 hours notice?", type: "multiple_choice", options: ["Decline the request", "Produce an abbreviated assessment and clearly note limitations", "Copy a previous ERA for a similar location", "Escalate to management and await instructions"], correctAnswer: "Produce an abbreviated assessment and clearly note limitations", points: 1 },
    ],
  },

  // ── WEEK 4 ────────────────────────────────────────────────────────────────
  {
    slug: "360-monitoring-overview",
    title: "360 Monitoring Overview",
    description: "Week 4 Day 1 — 360 Monitoring processes, tools, integration with intelligence workflows.",
    category: "tool_proficiency",
    week: 4, day: 1,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What does '360 Monitoring' refer to?", type: "multiple_choice", options: ["Monitoring from all angles and sources simultaneously", "Monitoring only during 360 days of the year", "A specific software tool", "Monitoring in 360-degree camera views"], correctAnswer: "Monitoring from all angles and sources simultaneously", explanation: "360 Monitoring provides comprehensive coverage across all intelligence sources.", points: 1 },
      { id: 2, question: "True or False: 360 Monitoring integrates with the team's existing intelligence workflows.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 3, question: "What is the primary advantage of 360 Monitoring over traditional monitoring?", type: "short_answer", correctAnswer: "Comprehensive multi-source coverage that reduces blind spots", points: 2 },
      { id: 4, question: "How should 360 Monitoring findings be documented?", type: "multiple_choice", options: ["Verbal briefing only", "Standardized log entries with timestamps and source references", "Personal notes", "Weekly summary email"], correctAnswer: "Standardized log entries with timestamps and source references", points: 1 },
    ],
  },
  {
    slug: "week-4-combined-assessment",
    title: "Week 4 Combined Assessment",
    description: "Week 4 Day 5 — Assessment covering ERA, TRA, and 360 Monitoring.",
    category: "scenario_based",
    week: 4, day: 5,
    passingScore: 75, timeLimitMinutes: 35,
    questions: [
      { id: 1, question: "You are monitoring and detect an earthquake near a company office. What is your immediate action?", type: "multiple_choice", options: ["Wait for official reports", "Verify the event, assess impact on personnel, and escalate per protocol", "Post on social media", "Send an email to the team"], correctAnswer: "Verify the event, assess impact on personnel, and escalate per protocol", points: 1 },
      { id: 2, question: "True or False: ERA findings should inform 360 Monitoring focus areas.", type: "true_false", correctAnswer: "True", explanation: "ERA findings help prioritize monitoring focus for upcoming events.", points: 1 },
      { id: 3, question: "Describe how ERA, TRA, and 360 Monitoring work together for a major corporate event.", type: "short_answer", correctAnswer: "ERA assesses event-specific risks, TRA covers travel risks for attendees, and 360 Monitoring provides real-time situational awareness before and during the event", points: 3 },
      { id: 4, question: "What is the correct escalation path for a critical finding during 360 Monitoring?", type: "multiple_choice", options: ["Email the team lead", "Immediate verbal notification to on-duty manager, followed by written documentation", "Log it and review at end of shift", "Wait for the next team meeting"], correctAnswer: "Immediate verbal notification to on-duty manager, followed by written documentation", points: 1 },
    ],
  },

  // ── WEEK 5 ────────────────────────────────────────────────────────────────
  {
    slug: "osint-techniques-overview",
    title: "OSINT Techniques Overview (Optional)",
    description: "Week 5 Day 1 — Open Source Intelligence techniques, tools, ethical considerations, research methodologies.",
    category: "tool_proficiency",
    week: 5, day: 1,
    passingScore: 65, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What does OSINT stand for?", type: "multiple_choice", options: ["Open Source Intelligence", "Operational Security Intelligence", "Online System Integration", "Organized Source Information Network"], correctAnswer: "Open Source Intelligence", points: 1 },
      { id: 2, question: "True or False: OSINT research has no ethical boundaries since the information is publicly available.", type: "true_false", correctAnswer: "False", explanation: "OSINT research must follow ethical guidelines and legal requirements.", points: 1 },
      { id: 3, question: "Which of the following is NOT a valid OSINT source?", type: "multiple_choice", options: ["Social media profiles", "Government databases", "Hacked private databases", "News archives"], correctAnswer: "Hacked private databases", explanation: "Using illegally obtained data is not ethical or legal OSINT.", points: 1 },
      { id: 4, question: "What is the first step in an OSINT research methodology?", type: "multiple_choice", options: ["Start searching immediately", "Define the research objective and scope", "Create social media accounts", "Contact the subject directly"], correctAnswer: "Define the research objective and scope", points: 1 },
    ],
  },
  {
    slug: "potential-threats-pt-research-process",
    title: "Potential Threats (PT) Research Process",
    description: "Week 5 Day 1 — PT research, threat assessment criteria, documentation standards.",
    category: "sop_knowledge",
    week: 5, day: 1,
    passingScore: 75, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What triggers a Potential Threat (PT) research request?", type: "multiple_choice", options: ["Random selection", "Reported concerning behavior or credible threat information", "Annual review cycle", "New employee onboarding"], correctAnswer: "Reported concerning behavior or credible threat information", points: 1 },
      { id: 2, question: "What criteria are used to assess a potential threat?", type: "multiple_choice", options: ["Only criminal history", "Intent, capability, history, and proximity", "Social media activity only", "Employment status"], correctAnswer: "Intent, capability, history, and proximity", explanation: "PT assessment evaluates multiple factors to determine threat level.", points: 1 },
      { id: 3, question: "True or False: PT research findings must be documented even if no threat is identified.", type: "true_false", correctAnswer: "True", explanation: "All research must be documented for audit trail and future reference.", points: 1 },
      { id: 4, question: "What is the recommended structure for a PT research report?", type: "short_answer", correctAnswer: "Subject identification, background research, threat indicators, risk assessment, and recommendations", points: 2 },
    ],
  },
  {
    slug: "week-5-assessment",
    title: "Week 5 Assessment",
    description: "Week 5 Day 5 — Assessment: OSINT, PT Research, Live Monitoring.",
    category: "scenario_based",
    week: 5, day: 5,
    passingScore: 75, timeLimitMinutes: 35,
    questions: [
      { id: 1, question: "During OSINT research, you find a subject's private medical records posted online. Should you use this information?", type: "multiple_choice", options: ["Yes, it's publicly available", "No, it may be illegally obtained and raises ethical concerns", "Yes, but only internally", "Only if the subject is high-risk"], correctAnswer: "No, it may be illegally obtained and raises ethical concerns", points: 1 },
      { id: 2, question: "True or False: PT research should include the subject's social media activity.", type: "true_false", correctAnswer: "True", explanation: "Social media is a key OSINT source for PT research.", points: 1 },
      { id: 3, question: "You identify a potential threat during live monitoring. The subject has made explicit threats and has a history of violence. What risk level would you assign?", type: "multiple_choice", options: ["Low", "Medium", "High", "Critical"], correctAnswer: "High", explanation: "Explicit threats combined with a history of violence indicate a high risk level.", points: 1 },
      { id: 4, question: "Describe the relationship between OSINT techniques and PT research.", type: "short_answer", correctAnswer: "OSINT provides the research methodology and tools used to gather information for PT assessments", points: 2 },
    ],
  },

  // ── WEEK 6 ────────────────────────────────────────────────────────────────
  {
    slug: "video-review-vr-process-standards",
    title: "Video Review (VR) Process & Standards",
    description: "Week 6 Day 1 — VR workflow, CCTV platforms, evidence handling, report writing, chain of custody.",
    category: "sop_knowledge",
    week: 6, day: 1,
    passingScore: 80, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What is the primary purpose of a Video Review?", type: "multiple_choice", options: ["Entertainment", "Documenting and analyzing CCTV footage for investigations", "Testing camera equipment", "Training new analysts"], correctAnswer: "Documenting and analyzing CCTV footage for investigations", points: 1 },
      { id: 2, question: "What is chain of custody in the context of video evidence?", type: "multiple_choice", options: ["The order cameras are installed", "A documented trail showing who handled the evidence and when", "The video storage location", "The camera manufacturer's warranty"], correctAnswer: "A documented trail showing who handled the evidence and when", explanation: "Chain of custody ensures evidence integrity for legal proceedings.", points: 1 },
      { id: 3, question: "True or False: Video evidence can be enhanced or modified for clarity in reports.", type: "true_false", correctAnswer: "False", explanation: "Original evidence must never be modified; enhanced copies must be clearly marked as such.", points: 1 },
      { id: 4, question: "What must be included in a VR report?", type: "short_answer", correctAnswer: "Timeline of events, subject descriptions, camera identifiers, timestamps, and findings", points: 2 },
    ],
  },
  {
    slug: "investigation-report-ir-process-standards",
    title: "Investigation Report (IR) Process & Standards",
    description: "Week 6 Day 2 — IR workflow, investigation methodology, evidence documentation, report structure.",
    category: "sop_knowledge",
    week: 6, day: 2,
    passingScore: 80, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What is the standard structure of an Investigation Report?", type: "multiple_choice", options: ["Free-form narrative", "Executive summary, background, methodology, findings, conclusions, recommendations", "Bullet points only", "Timeline only"], correctAnswer: "Executive summary, background, methodology, findings, conclusions, recommendations", points: 1 },
      { id: 2, question: "True or False: Investigation Reports must include all evidence reviewed, even if not relevant to findings.", type: "true_false", correctAnswer: "False", explanation: "Reports should include relevant evidence; irrelevant items are noted in the methodology section.", points: 1 },
      { id: 3, question: "What is the difference between findings and conclusions in an IR?", type: "short_answer", correctAnswer: "Findings are factual observations from the investigation; conclusions are analytical judgments drawn from the findings", points: 2 },
      { id: 4, question: "Who must review an IR before it is finalized?", type: "multiple_choice", options: ["The original requester", "A peer analyst and the team lead", "Only the team lead", "No review required"], correctAnswer: "A peer analyst and the team lead", points: 1 },
    ],
  },
  {
    slug: "lis-overview-tabletop-introduction",
    title: "LIS Overview & Tabletop Introduction",
    description: "Week 6 Day 3 — Location Intelligence Services overview, tabletop methodology, crisis response protocols.",
    category: "sop_knowledge",
    week: 6, day: 3,
    passingScore: 70, timeLimitMinutes: 20,
    questions: [
      { id: 1, question: "What does LIS stand for?", type: "multiple_choice", options: ["Location Intelligence Services", "Legal Investigation Support", "Logistics Information System", "Local Incident Summary"], correctAnswer: "Location Intelligence Services", points: 1 },
      { id: 2, question: "What is the purpose of a tabletop exercise?", type: "multiple_choice", options: ["Physical fitness training", "Testing crisis response procedures in a simulated scenario", "Furniture arrangement", "Budget planning"], correctAnswer: "Testing crisis response procedures in a simulated scenario", points: 1 },
      { id: 3, question: "True or False: Tabletop exercises should include participants from multiple departments.", type: "true_false", correctAnswer: "True", explanation: "Cross-functional participation ensures comprehensive crisis response testing.", points: 1 },
      { id: 4, question: "What is the key output of a tabletop exercise?", type: "short_answer", correctAnswer: "An after-action report with identified gaps and improvement recommendations", points: 2 },
    ],
  },
  {
    slug: "week-6-assessment",
    title: "Week 6 Assessment",
    description: "Week 6 Day 5 — Assessment: VR, IR, LIS.",
    category: "scenario_based",
    week: 6, day: 5,
    passingScore: 75, timeLimitMinutes: 35,
    questions: [
      { id: 1, question: "You are reviewing CCTV footage and notice the timestamp is 3 hours ahead of the incident time. What should you do?", type: "multiple_choice", options: ["Adjust the footage", "Document the time discrepancy and note the offset in your report", "Ignore it", "Request new footage"], correctAnswer: "Document the time discrepancy and note the offset in your report", points: 1 },
      { id: 2, question: "True or False: An IR can be based solely on video evidence without witness statements.", type: "true_false", correctAnswer: "True", explanation: "While witness statements add value, an IR can be based on available evidence.", points: 1 },
      { id: 3, question: "During a tabletop exercise, a participant suggests an action that violates company policy. How do you handle this?", type: "short_answer", correctAnswer: "Note it as a learning point, explain the correct procedure, and include it in the after-action report", points: 2 },
      { id: 4, question: "What distinguishes a VR from an IR?", type: "multiple_choice", options: ["VR focuses on video evidence analysis; IR covers the full investigation including interviews and document review", "They are the same thing", "VR is for external use; IR is internal only", "VR is shorter than IR"], correctAnswer: "VR focuses on video evidence analysis; IR covers the full investigation including interviews and document review", points: 1 },
    ],
  },
  {
    slug: "week-7-assessment",
    title: "Week 7 Assessment",
    description: "Week 7 Day 5 — VR/IR and LIS knowledge check.",
    category: "scenario_based",
    week: 7, day: 5,
    passingScore: 75, timeLimitMinutes: 35,
    questions: [
      { id: 1, question: "What is the correct procedure for handling video evidence that may be used in legal proceedings?", type: "multiple_choice", options: ["Store it on your personal drive", "Maintain strict chain of custody documentation and store in approved evidence system", "Share it via email", "Keep a copy on USB"], correctAnswer: "Maintain strict chain of custody documentation and store in approved evidence system", points: 1 },
      { id: 2, question: "True or False: Advanced VR techniques include frame-by-frame analysis and image enhancement.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 3, question: "In an IR, how should conflicting witness statements be handled?", type: "short_answer", correctAnswer: "Document all statements, note discrepancies, and use corroborating evidence to determine the most accurate account", points: 2 },
      { id: 4, question: "What improvements from Week 6 should be reflected in Week 7 VR/IR work?", type: "short_answer", correctAnswer: "More detailed analysis, better report structure, improved evidence documentation, and faster turnaround", points: 2 },
    ],
  },

  // ── WEEK 8 ────────────────────────────────────────────────────────────────
  {
    slug: "due-diligence-individual-report-process-standards",
    title: "Due Diligence Individual Report: Process & Standards",
    description: "Week 8 Day 1 — Due Diligence Individual methodology, research sources, compliance screening, report structure.",
    category: "sop_knowledge",
    week: 8, day: 1,
    passingScore: 80, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "What is the primary purpose of a Due Diligence Individual report?", type: "multiple_choice", options: ["Background check for employment", "Comprehensive assessment of an individual's background, associations, and risk factors", "Credit check", "Medical screening"], correctAnswer: "Comprehensive assessment of an individual's background, associations, and risk factors", points: 1 },
      { id: 2, question: "Which compliance databases must be checked?", type: "multiple_choice", options: ["Only local databases", "Sanctions lists, PEP databases, adverse media, and court records", "Social media only", "Only government databases"], correctAnswer: "Sanctions lists, PEP databases, adverse media, and court records", explanation: "Comprehensive screening requires checking multiple compliance databases.", points: 1 },
      { id: 3, question: "True or False: A Due Diligence Individual report should include the subject's social media presence.", type: "true_false", correctAnswer: "True", explanation: "Social media analysis is a standard component of individual due diligence.", points: 1 },
      { id: 4, question: "What is the standard report structure for a Due Diligence Individual?", type: "short_answer", correctAnswer: "Executive summary, subject identification, compliance screening, background research, risk assessment, and recommendations", points: 2 },
      { id: 5, question: "What does PEP stand for in compliance screening?", type: "multiple_choice", options: ["Personal Employment Profile", "Politically Exposed Person", "Public Entity Profile", "Priority Evaluation Process"], correctAnswer: "Politically Exposed Person", points: 1 },
    ],
  },
  {
    slug: "week-8-assessment",
    title: "Week 8 Assessment",
    description: "Week 8 Day 5 — Due Diligence Individual knowledge check.",
    category: "scenario_based",
    week: 8, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "You find that a subject appears on a sanctions list but the name is common. How do you proceed?", type: "multiple_choice", options: ["Report it as a match", "Ignore it", "Conduct additional verification using date of birth, nationality, and other identifiers", "Ask the subject directly"], correctAnswer: "Conduct additional verification using date of birth, nationality, and other identifiers", points: 1 },
      { id: 2, question: "True or False: Negative findings (no adverse information) should still be documented.", type: "true_false", correctAnswer: "True", explanation: "Documenting negative findings demonstrates thorough research.", points: 1 },
      { id: 3, question: "What is the difference between a standard and enhanced Due Diligence Individual report?", type: "short_answer", correctAnswer: "Enhanced due diligence includes deeper research, additional source checks, and more detailed analysis for higher-risk subjects", points: 2 },
      { id: 4, question: "How should you handle information that suggests the subject may be involved in illegal activity?", type: "multiple_choice", options: ["Include it in the report without verification", "Verify the information, document sources, and escalate to the team lead", "Ignore it if not directly relevant", "Contact law enforcement immediately"], correctAnswer: "Verify the information, document sources, and escalate to the team lead", points: 1 },
    ],
  },

  // ── WEEK 9 ────────────────────────────────────────────────────────────────
  {
    slug: "due-diligence-entity-report-process-standards",
    title: "Due Diligence Entity Report: Process & Standards",
    description: "Week 9 Day 1 — Due Diligence Entity methodology, corporate research, beneficial ownership, compliance screening.",
    category: "sop_knowledge",
    week: 9, day: 1,
    passingScore: 80, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "What is the primary focus of a Due Diligence Entity report?", type: "multiple_choice", options: ["Individual background checks", "Comprehensive assessment of a company or organization's background, structure, and risk factors", "Financial auditing", "IT security assessment"], correctAnswer: "Comprehensive assessment of a company or organization's background, structure, and risk factors", points: 1 },
      { id: 2, question: "What is beneficial ownership?", type: "multiple_choice", options: ["The company's CEO", "The individual(s) who ultimately own or control an entity", "The registered agent", "The majority shareholder only"], correctAnswer: "The individual(s) who ultimately own or control an entity", explanation: "Beneficial ownership identifies the real people behind corporate structures.", points: 1 },
      { id: 3, question: "True or False: Entity due diligence should include analysis of the company's supply chain.", type: "true_false", correctAnswer: "True", explanation: "Supply chain analysis can reveal hidden risks and associations.", points: 1 },
      { id: 4, question: "What corporate registries should be checked during entity due diligence?", type: "short_answer", correctAnswer: "Local corporate registries, international databases, and beneficial ownership registers", points: 2 },
    ],
  },
  {
    slug: "week-9-assessment",
    title: "Week 9 Assessment",
    description: "Week 9 Day 5 — Due Diligence Entity knowledge check.",
    category: "scenario_based",
    week: 9, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "You discover that an entity has a complex ownership structure with multiple shell companies. What should you do?", type: "multiple_choice", options: ["Report only the top-level entity", "Map the full ownership structure and identify ultimate beneficial owners", "Ignore the complexity", "Only report what's in public registries"], correctAnswer: "Map the full ownership structure and identify ultimate beneficial owners", points: 1 },
      { id: 2, question: "True or False: Entity due diligence should include checking for litigation history.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 3, question: "How do you assess the risk of a newly incorporated entity with limited public information?", type: "short_answer", correctAnswer: "Flag the limited information as a risk factor, research the directors and officers, check associated entities, and recommend enhanced monitoring", points: 2 },
    ],
  },

  // ── WEEK 10 ───────────────────────────────────────────────────────────────
  {
    slug: "due-diligence-hrsa-process-standards",
    title: "Due Diligence HRSA: Process & Standards",
    description: "Week 10 Day 1 — Human Rights Specialized Analysis methodology, UN Guiding Principles, enhanced screening.",
    category: "sop_knowledge",
    week: 10, day: 1,
    passingScore: 80, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "What does HRSA stand for?", type: "multiple_choice", options: ["Human Resources Safety Assessment", "Human Rights Specialized Analysis", "High Risk Subject Assessment", "Historical Research & Source Analysis"], correctAnswer: "Human Rights Specialized Analysis", points: 1 },
      { id: 2, question: "Which framework guides HRSA methodology?", type: "multiple_choice", options: ["ISO 27001", "UN Guiding Principles on Business and Human Rights", "NIST Cybersecurity Framework", "Basel III"], correctAnswer: "UN Guiding Principles on Business and Human Rights", explanation: "The UN Guiding Principles provide the framework for human rights due diligence.", points: 1 },
      { id: 3, question: "True or False: HRSA reports should assess both direct and indirect human rights impacts.", type: "true_false", correctAnswer: "True", explanation: "Both direct operations and supply chain impacts must be assessed.", points: 1 },
      { id: 4, question: "What additional sources are consulted for HRSA beyond standard due diligence?", type: "short_answer", correctAnswer: "NGO reports, human rights databases, labor rights organizations, and country-specific human rights assessments", points: 2 },
    ],
  },
  {
    slug: "week-10-assessment",
    title: "Week 10 Assessment",
    description: "Week 10 Day 5 — Due Diligence HRSA knowledge check.",
    category: "scenario_based",
    week: 10, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "An entity operates in a country with known forced labor issues. How does this affect your HRSA?", type: "multiple_choice", options: ["No impact", "Flag as high-risk and conduct enhanced screening of labor practices", "Only mention it briefly", "Recommend immediate termination of the relationship"], correctAnswer: "Flag as high-risk and conduct enhanced screening of labor practices", points: 1 },
      { id: 2, question: "True or False: HRSA findings can influence the overall risk rating of an entity due diligence report.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 3, question: "What is the difference between HRSA and standard entity due diligence?", type: "short_answer", correctAnswer: "HRSA specifically focuses on human rights impacts and uses specialized frameworks like the UN Guiding Principles, while standard entity DD covers broader business risks", points: 2 },
    ],
  },

  // ── WEEK 11 ───────────────────────────────────────────────────────────────
  {
    slug: "understanding-affiliation-report-process",
    title: "Understanding Affiliation Report Process",
    description: "Week 11 Day 1 — Affiliation Report purpose, scope, research methodology, network analysis.",
    category: "sop_knowledge",
    week: 11, day: 1,
    passingScore: 75, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What is the primary purpose of an Affiliation Report?", type: "multiple_choice", options: ["Checking club memberships", "Mapping and analyzing the network of connections between a subject and other individuals or entities", "Verifying employment history", "Credit scoring"], correctAnswer: "Mapping and analyzing the network of connections between a subject and other individuals or entities", points: 1 },
      { id: 2, question: "What types of affiliations should be investigated?", type: "multiple_choice", options: ["Only business affiliations", "Business, political, social, familial, and organizational affiliations", "Only family connections", "Only criminal associations"], correctAnswer: "Business, political, social, familial, and organizational affiliations", points: 1 },
      { id: 3, question: "True or False: Network visualization tools should be used to present affiliation findings.", type: "true_false", correctAnswer: "True", explanation: "Visual network maps help stakeholders understand complex relationships.", points: 1 },
      { id: 4, question: "How should indirect affiliations (connections through intermediaries) be documented?", type: "short_answer", correctAnswer: "Document the chain of connections, note the strength of each link, and assess the overall significance", points: 2 },
    ],
  },
  {
    slug: "week-11-assessment",
    title: "Week 11 Assessment",
    description: "Week 11 Day 5 — Due Diligence Affiliation Report knowledge check.",
    category: "scenario_based",
    week: 11, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "You discover that a subject has an indirect connection to a sanctioned entity through two intermediaries. How do you report this?", type: "multiple_choice", options: ["Ignore it — too indirect", "Document the full chain of connections and assess the significance", "Report only the direct connection", "Escalate without documenting"], correctAnswer: "Document the full chain of connections and assess the significance", points: 1 },
      { id: 2, question: "True or False: Affiliation Reports should include historical affiliations that are no longer active.", type: "true_false", correctAnswer: "True", explanation: "Historical affiliations provide context and may indicate ongoing risk.", points: 1 },
      { id: 3, question: "What makes an Affiliation Report different from a standard Due Diligence Individual report?", type: "short_answer", correctAnswer: "Affiliation Reports focus specifically on mapping and analyzing the subject's network of relationships, while individual DD covers broader background and compliance screening", points: 2 },
    ],
  },

  // ── WEEK 12 ───────────────────────────────────────────────────────────────
  {
    slug: "understanding-orp-process",
    title: "Understanding ORP Process",
    description: "Week 12 Day 1 — Online Risk Profile purpose, research methodology, social media analysis, risk scoring.",
    category: "sop_knowledge",
    week: 12, day: 1,
    passingScore: 75, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What is the primary purpose of an Online Risk Profile (ORP)?", type: "multiple_choice", options: ["Social media marketing", "Assessing an individual's online presence for potential risks and vulnerabilities", "Website security audit", "SEO optimization"], correctAnswer: "Assessing an individual's online presence for potential risks and vulnerabilities", points: 1 },
      { id: 2, question: "Which platforms should be checked during an ORP?", type: "multiple_choice", options: ["Only LinkedIn", "All major social media platforms, professional networks, forums, and public databases", "Only Facebook and Twitter", "Only professional networks"], correctAnswer: "All major social media platforms, professional networks, forums, and public databases", points: 1 },
      { id: 3, question: "True or False: ORP findings can be used to recommend personal security measures for executives.", type: "true_false", correctAnswer: "True", explanation: "ORPs identify vulnerabilities that inform protective intelligence recommendations.", points: 1 },
      { id: 4, question: "What risk factors are assessed in an ORP?", type: "short_answer", correctAnswer: "Personal information exposure, location data, family information, routine patterns, and potential for social engineering", points: 2 },
    ],
  },
  {
    slug: "week-12-assessment",
    title: "Week 12 Assessment",
    description: "Week 12 Day 5 — ORP knowledge check.",
    category: "scenario_based",
    week: 12, day: 5,
    passingScore: 75, timeLimitMinutes: 30,
    questions: [
      { id: 1, question: "During an ORP, you find that an executive's home address is publicly visible on a real estate listing. What do you recommend?", type: "multiple_choice", options: ["Ignore it — it's public information", "Document the finding and recommend removal or obfuscation of the listing", "Contact the real estate agent directly", "Only note it if the executive is high-risk"], correctAnswer: "Document the finding and recommend removal or obfuscation of the listing", points: 1 },
      { id: 2, question: "True or False: An ORP should include analysis of the subject's family members' online presence.", type: "true_false", correctAnswer: "True", explanation: "Family members' online presence can create vulnerabilities for the primary subject.", points: 1 },
      { id: 3, question: "How do you prioritize ORP findings for remediation?", type: "short_answer", correctAnswer: "Prioritize by risk severity — immediate threats first, then high-exposure items, then general recommendations", points: 2 },
    ],
  },

  // ── WEEK 13 ───────────────────────────────────────────────────────────────
  {
    slug: "pii-removal-process-overview",
    title: "PII Removal Process Overview",
    description: "Week 13 Day 1 — PII Removal purpose, legal requirements, identification methods, removal workflows.",
    category: "sop_knowledge",
    week: 13, day: 1,
    passingScore: 80, timeLimitMinutes: 25,
    questions: [
      { id: 1, question: "What does PII stand for?", type: "multiple_choice", options: ["Personal Information Index", "Personally Identifiable Information", "Private Intelligence Indicator", "Public Information Interface"], correctAnswer: "Personally Identifiable Information", points: 1 },
      { id: 2, question: "What is the primary goal of PII Removal?", type: "multiple_choice", options: ["Deleting old files", "Removing an individual's personal information from publicly accessible sources to reduce risk", "Cleaning databases", "Archiving records"], correctAnswer: "Removing an individual's personal information from publicly accessible sources to reduce risk", points: 1 },
      { id: 3, question: "True or False: PII Removal is a one-time process that doesn't require follow-up.", type: "true_false", correctAnswer: "False", explanation: "PII can reappear on new sites; periodic monitoring and re-removal is necessary.", points: 1 },
      { id: 4, question: "What types of PII are typically targeted for removal?", type: "short_answer", correctAnswer: "Home addresses, phone numbers, email addresses, family member names, and financial information", points: 2 },
      { id: 5, question: "What legal basis supports PII removal requests?", type: "multiple_choice", options: ["No legal basis exists", "GDPR right to erasure, CCPA opt-out rights, and data broker regulations", "Only court orders", "Only company policy"], correctAnswer: "GDPR right to erasure, CCPA opt-out rights, and data broker regulations", points: 1 },
    ],
  },
  {
    slug: "final-program-assessment",
    title: "Final Program Assessment",
    description: "Week 13 Day 4 — Comprehensive final assessment covering all 13 weeks of training.",
    category: "scenario_based",
    week: 13, day: 4,
    passingScore: 80, timeLimitMinutes: 60,
    questions: [
      { id: 1, question: "What is the correct escalation path for a critical threat identified during monitoring?", type: "multiple_choice", options: ["Email the team", "Immediate verbal notification to on-duty manager, followed by written documentation", "Log it for the next shift", "Post in the team chat"], correctAnswer: "Immediate verbal notification to on-duty manager, followed by written documentation", points: 1 },
      { id: 2, question: "True or False: All intelligence products must go through quality review before delivery.", type: "true_false", correctAnswer: "True", points: 1 },
      { id: 3, question: "Describe the key components of a comprehensive Due Diligence Individual report.", type: "short_answer", correctAnswer: "Executive summary, subject identification, compliance screening, background research, social media analysis, risk assessment, and recommendations", points: 3 },
      { id: 4, question: "What distinguishes an ERA from a TRA?", type: "multiple_choice", options: ["ERA focuses on events at specific locations; TRA focuses on travel between locations", "They are identical", "ERA is for executives only", "TRA is only for international travel"], correctAnswer: "ERA focuses on events at specific locations; TRA focuses on travel between locations", points: 1 },
      { id: 5, question: "You are conducting an ORP and find the subject's daily routine posted on a fitness tracking app. What is the risk and recommendation?", type: "short_answer", correctAnswer: "The risk is predictable movement patterns that could be exploited; recommend disabling public sharing and adjusting privacy settings", points: 2 },
      { id: 6, question: "What GDPR principle requires that personal data be kept no longer than necessary?", type: "multiple_choice", options: ["Purpose limitation", "Storage limitation", "Data minimization", "Accuracy"], correctAnswer: "Storage limitation", points: 1 },
      { id: 7, question: "True or False: OSINT research can include accessing password-protected forums if the registration is free.", type: "true_false", correctAnswer: "True", explanation: "Free public registration does not make the content private, but ethical guidelines should still be followed.", points: 1 },
      { id: 8, question: "What is the relationship between PII Removal and ORP?", type: "short_answer", correctAnswer: "ORP identifies exposed PII and vulnerabilities; PII Removal addresses those findings by removing the exposed information from public sources", points: 2 },
      { id: 9, question: "Name the four criteria used to assess threat severity.", type: "short_answer", correctAnswer: "Intent, capability, opportunity, and vulnerability", points: 2 },
      { id: 10, question: "What is the most important principle when handling evidence in an investigation?", type: "multiple_choice", options: ["Speed of collection", "Maintaining chain of custody", "Volume of evidence", "Digital format preference"], correctAnswer: "Maintaining chain of custody", points: 1 },
    ],
  },
];

// ─── SEED FUNCTION ────────────────────────────────────────────────────────────

export async function seedOnboardingQuizzes(): Promise<{ seeded: number; skipped: number }> {
  let seeded = 0;
  let skipped = 0;

  for (const quiz of ONBOARDING_QUIZZES) {
    // Check if quiz already exists by slug (stored in description prefix)
    const existing = await rawQuery<{ id: number }>(
      `SELECT id FROM training_quizzes WHERE title = ? AND description LIKE ? LIMIT 1`,
      [quiz.title, `${quiz.description.substring(0, 20)}%`]
    );

    if (existing.length > 0) {
      skipped++;
      continue;
    }

    await rawExecute(
      `INSERT INTO training_quizzes (title, description, category, questions, passingScore, timeLimitMinutes, allowRetake, maxAttempts, status, createdBy)
       VALUES (?,?,?,?,?,?,1,3,'active',NULL)`,
      [
        quiz.title,
        quiz.description,
        quiz.category,
        JSON.stringify(quiz.questions),
        quiz.passingScore,
        quiz.timeLimitMinutes,
      ]
    );
    seeded++;
  }

  logger.info(`[SeedOnboardingQuizzes] Seeded ${seeded}, skipped ${skipped} (already exist).`);
  return { seeded, skipped };
}

/** Export the quiz definitions for use in the frontend mapping */
export { ONBOARDING_QUIZZES };
export type { OnboardingQuiz };
