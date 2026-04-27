import { useState, useMemo, useEffect } from "react";
import { useRegions } from "@/hooks/useRegions";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { QuizModal } from "@/components/QuizModal";
import { STALE_STATIC } from "../lib/queryConfig";

// ─── DESIGN TOKENS (matches source CSS variables) ─────────────────────────────
const C = {
  blue: "#1877f2", grn: "#28a745", org: "#d39e00", red: "#dc3545", pur: "#7b1fa2",
  g50: "#f8f9fa", g100: "#f0f2f5", g200: "#e5e7eb", g300: "#ddd", g400: "#999",
  g500: "#6b6b6b", g600: "#4a4a4a", g700: "#333", g800: "#1d1d1d",
};

// ─── 13-WEEK TRAINING DATA ────────────────────────────────────────────────────
interface TrainingTask { n: string; m: number; t: "Q" | "R" | "M"; o: string; q?: string; p?: string[]; d?: string; }
interface TrainingDay { day: number; tasks: TrainingTask[]; }
interface TrainingWeek { w: number; ph: string; tp: string; d: Record<number, TrainingTask[]>; }

const WEEKS: TrainingWeek[] = [
  { w: 1, ph: "Orientation & Foundations", tp: "Orientation / Setup / Team Overview", d: {
    1: [
      { n: "Welcome & Portal Orientation", m: 60, t: "M", o: "Introduction to the team, portal, and 13-week training program overview." },
      { n: "Systems & Tools Access", m: 60, t: "R", o: "Set up Outlook, Chrome bookmarks, shared drives, Workplace groups, hardware ordering, Power LMS.", p: ["Have you set up and organized your Outlook email?", "Did you access the team shared inbox?", "Have you synced your Chrome bookmarks?", "Did you request access to all necessary shared Google Drives?"] },
      { n: "SureView Overview & Logging Basics", m: 30, t: "Q", o: "Create training services in SureView, select categories, topics, facilitation methods, naming formats.", q: "https://forms.gle/vsQUizZDruqwj2666" },
    ],
    2: [
      { n: "Team Pillars Overview", m: 15, t: "Q", o: "Understand the team pillars and how they interconnect.", q: "https://forms.gle/k2pyur8xfguS7AAj6" },
      { n: "Threat Management & Product Security", m: 30, t: "Q", o: "Threat Management scope, investigation types, team intelligence products and report workflows.", q: "https://forms.gle/ZUiTsqCy3rp9FPSG6" },
      { n: "GDPR Impact on Operations", m: 60, t: "Q", o: "GDPR scope, impacted team products, LOD role, legal approval, video retention requirements.", q: "https://forms.gle/rGEUgggsyLUfyPcr8" },
      { n: "Organisation Mandatory Training", m: 210, t: "R", o: "Complete all organisation mandatory training videos.", p: ["What training videos have been assigned?", "Current status?", "Any access issues?"] },
    ],
    3: [
      { n: "Protective Intelligence Products & Processes", m: 60, t: "Q", o: "Protective Intelligence products, ORP, PII Removal, Badge Requests, report processes.", q: "https://forms.gle/4sVx8w6D3aeWbQ5RA" },
      { n: "Intelligence & Analytics Overview", m: 30, t: "Q", o: "Intel & Analytics: Event Scrubs, ERA, TRA, OSINT, Periodic Reviews, Intel Monitoring.", q: "https://forms.gle/71uxC2VD9JXYMjE9A" },
      { n: "Due Diligence Overview", m: 30, t: "Q", o: "Due Diligence: Due Diligence Individual, Entity, HRSA, Affiliation Reports.", q: "https://forms.gle/L4pjgmKJqsVfcjV28" },
      { n: "Counterterrorism & DOI Overview", m: 30, t: "Q", o: "CT-DOI team purpose, DOI list management, intelligence products.", q: "https://forms.gle/fhD2Z15NbuT2Njwv7" },
    ],
    4: [
      { n: "Communication Channels & Protocols", m: 30, t: "Q", o: "Team communication channels: Butterfly, MatterMost, Workplace, email protocols.", q: "https://forms.gle/f4PqJ5THLpRwfh2w9" },
      { n: "SureView Deep Dive (Analyst Logging)", m: 60, t: "Q", o: "Create and manage service entries in SureView for all product types.", q: "https://forms.gle/QKqaFnRY3b5nPWtV6" },
      { n: "SLAs and Quality Standards", m: 30, t: "Q", o: "SLAs for each team product, quality benchmarks, escalation procedures.", q: "https://forms.gle/ky4PjD55c4Y5GxXK6" },
      { n: "Intel Monitoring Introduction", m: 60, t: "Q", o: "Intel Monitoring purpose, tools, news feeds, alert systems, escalation procedures.", q: "https://forms.gle/RqAqvaxVDVxGqkB76" },
    ],
    5: [
      { n: "Intel Monitoring: Alert & Event Scrub Tool Training", m: 90, t: "Q", o: "Navigate monitoring tools for real-time alert detection and event scrub workflows.", q: "https://forms.gle/x7H3rh3yVzh6QcXj8" },
      { n: "Intel Monitoring: Practice Scrubs", m: 120, t: "R", o: "Perform practice event scrubs under guidance.", p: ["What challenges during practice scrubs?", "How confident with monitoring tools?"] },
      { n: "Weekly Knowledge Check — Week 1", m: 30, t: "Q", o: "Comprehensive Week 1 review covering all topics.", q: "https://forms.gle/Week1Review" },
    ],
  }},
  { w: 2, ph: "Intel Monitoring & Analysis", tp: "Intel Monitoring / Periodic Review / Event Scrub / TA", d: {
    1: [
      { n: "Intel Monitoring: Live Shadowing", m: 120, t: "R", o: "Shadow a senior analyst during live monitoring.", p: ["What did you observe during live monitoring?", "How did analyst handle alerts?", "What would you do differently?"] },
      { n: "Periodic Review Overview", m: 60, t: "Q", o: "Periodic Review process, templates, and quality standards.", q: "https://forms.gle/PeriodicReview1" },
    ],
    2: [
      { n: "Event Scrub Deep Dive", m: 90, t: "Q", o: "Event scrub workflows, threat categorization, and reporting standards.", q: "https://forms.gle/EventScrub1" },
      { n: "Event Scrub: Practice Assessment", m: 120, t: "R", o: "Complete practice event scrub assessments.", p: ["How did you approach the scrub?", "What resources did you use?"] },
    ],
    3: [
      { n: "Threat Assessment (TA) Overview", m: 60, t: "Q", o: "TA processes, risk frameworks, and reporting requirements.", q: "https://forms.gle/ThreatAssess1" },
      { n: "TA Practice: Scenario-Based Exercise", m: 120, t: "R", o: "Work through TA practice scenarios.", p: ["How did you evaluate threat scenarios?", "What frameworks did you apply?"] },
    ],
    4: [
      { n: "Intel Monitoring: Assisted Live Session", m: 180, t: "R", o: "Conduct monitoring with coach support.", p: ["How did you handle alerts?", "What decisions did you make independently?"] },
      { n: "Periodic Review Practice", m: 90, t: "R", o: "Complete a practice periodic review.", p: ["How did you approach the review?", "What research tools did you use?"] },
    ],
    5: [
      { n: "Week 2 Practical Assessment", m: 120, t: "Q", o: "Combined assessment: Intel Monitoring, Event Scrubs, Periodic Reviews, Threat Assessment.", q: "https://forms.gle/Week2Assessment" },
      { n: "Walkthrough & Q&A with SME", m: 60, t: "M", o: "Review Week 2 topics, address questions with Subject Matter Expert." },
    ],
  }},
  { w: 3, ph: "ERA / TRA Training", tp: "ERA / TRA", d: {
    1: [
      { n: "Understanding ERA Process & Workflow", m: 60, t: "Q", o: "Event Risk Assessment process, templates, risk matrices, approval workflows.", q: "https://forms.gle/ERA1" },
      { n: "ERA Walkthrough with SME", m: 45, t: "M", o: "Walk through ERA examples with Subject Matter Expert." },
      { n: "ERA Practice Assessment #1", m: 120, t: "R", o: "Complete first ERA practice assessment.", p: ["How did you approach risk assessment?", "What risk factors identified?"] },
    ],
    2: [
      { n: "ERA Practice Assessment #2", m: 180, t: "R", o: "Second ERA practice with increased complexity.", p: ["How did this differ from the first?", "What new challenges arose?"] },
      { n: "ERA Review & Feedback Session", m: 60, t: "M", o: "Review ERA practice submissions, receive feedback." },
    ],
    3: [
      { n: "Understanding TRA Process & Workflow", m: 60, t: "Q", o: "Travel Risk Assessment process, regional threat landscapes, reporting standards.", q: "https://forms.gle/TRA1" },
      { n: "TRA Walkthrough with SME", m: 45, t: "M", o: "Walk through TRA examples with Subject Matter Expert." },
      { n: "TRA Practice Assessment #1", m: 120, t: "R", o: "Complete first TRA practice assessment.", p: ["How did you approach travel risk assessment?", "What regional factors considered?"] },
    ],
    4: [
      { n: "TRA Practice Assessment #2", m: 180, t: "R", o: "Second TRA with more complex scenario.", p: ["What was more complex?", "How did you handle ambiguous threat info?"] },
      { n: "TRA Review & Feedback", m: 60, t: "M", o: "Review TRA submissions, receive feedback." },
    ],
    5: [
      { n: "ERA/TRA Combined Assessment", m: 120, t: "Q", o: "Combined assessment covering ERA and TRA processes, quality standards, workflows.", q: "https://forms.gle/ERATRA_Assessment" },
      { n: "Walkthrough & Q&A with SME", m: 60, t: "M", o: "Review Week 3 topics with SME." },
    ],
  }},
  { w: 4, ph: "ERA/TRA + 360 Monitoring", tp: "ERA/TRA + 360 Monitoring", d: {
    1: [
      { n: "360 Monitoring Overview", m: 60, t: "Q", o: "360 Monitoring processes, tools, integration with intelligence workflows.", q: "https://forms.gle/360Mon1" },
      { n: "ERA/TRA Continued Practice", m: 120, t: "R", o: "Continue ERA/TRA practice with coach feedback.", p: ["What improvements based on prior feedback?", "Any remaining gaps?"] },
    ],
    2: [
      { n: "360 Monitoring: Tool Training & Practice", m: 180, t: "R", o: "Hands-on practice with 360 Monitoring tools and workflows.", p: ["Which tools did you practice with?", "What challenges encountered?"] },
      { n: "ERA/TRA Assessment with Feedback", m: 90, t: "R", o: "Submit ERA/TRA work for review.", p: ["How does this compare to earlier work?", "What improvements are you seeing?"] },
    ],
    3: [{ n: "360 Monitoring: Live Practice (Shadowing)", m: 180, t: "R", o: "Shadow senior analyst during 360 Monitoring operations.", p: ["What did you observe?", "How were priorities handled?"] }],
    4: [
      { n: "360 Monitoring: Assisted Live Session", m: 180, t: "R", o: "Conduct 360 Monitoring with coach support.", p: ["How did you handle monitoring independently?", "Where did you need guidance?"] },
      { n: "ERA/TRA Final Practice", m: 90, t: "R", o: "Final ERA/TRA practice before assessment.", p: ["How confident are you?", "Any remaining questions?"] },
    ],
    5: [
      { n: "Week 4 Combined Assessment", m: 120, t: "Q", o: "Assessment covering ERA, TRA, and 360 Monitoring.", q: "https://forms.gle/Week4Assessment" },
      { n: "Walkthrough & Q&A", m: 60, t: "M", o: "Review with SME." },
    ],
  }},
  { w: 5, ph: "OSINT & Live Operations", tp: "OSINT (Optional) / Potential Threats / Live Monitorings", d: {
    1: [
      { n: "OSINT Techniques Overview (Optional)", m: 60, t: "Q", o: "Open Source Intelligence techniques, tools, ethical considerations, research methodologies.", q: "https://forms.gle/OSINT1" },
      { n: "Potential Threats (PT) Research Process", m: 90, t: "Q", o: "PT/BOLO research, Aegis platform, threat assessment criteria, documentation standards.", q: "https://forms.gle/PT1" },
    ],
    2: [
      { n: "PT Practice Assessment #1", m: 180, t: "R", o: "Complete first PT research practice.", p: ["How did you approach PT research?", "What tools used?", "What risk factors identified?"] },
      { n: "PT Review & Feedback", m: 60, t: "M", o: "Review PT submission with trainer." },
    ],
    3: [
      { n: "PT Practice Assessment #2", m: 180, t: "R", o: "Second PT research with more complex scenario.", p: ["What was different?", "How did you improve?"] },
      { n: "Live Monitoring: Independent Session #1", m: 90, t: "R", o: "First independent live monitoring with coach on standby.", p: ["How did you handle independent session?", "What alerts processed?"] },
    ],
    4: [
      { n: "Live Monitoring: Independent Session #2", m: 180, t: "R", o: "Second independent live monitoring session.", p: ["How did you improve from yesterday?", "Any challenging alerts?"] },
      { n: "PT Final Practice & Review", m: 90, t: "R", o: "Final PT practice.", p: ["How confident with PT research?", "Remaining questions?"] },
    ],
    5: [
      { n: "Week 5 Assessment", m: 120, t: "Q", o: "Assessment: OSINT, PT Research, Live Monitoring.", q: "https://forms.gle/Week5Assessment" },
      { n: "Walkthrough & Q&A", m: 60, t: "M", o: "Review with SME." },
    ],
  }},
  { w: 6, ph: "IR/VR + LIS", tp: "IR/VR + LIS Tabletop Exercise + Drill", d: {
    1: [
      { n: "Video Review (VR) Process & Standards", m: 60, t: "Q", o: "VR workflow, CCTV platforms, evidence handling, report writing, chain of custody.", q: "https://forms.gle/VR1" },
      { n: "VR Walkthrough with SME", m: 45, t: "M", o: "Walk through VR examples with SME." },
      { n: "VR Practice Assessment #1", m: 120, t: "R", o: "Complete first VR practice.", p: ["How did you approach the video review?", "What details captured?"] },
    ],
    2: [
      { n: "Investigation Report (IR) Process & Standards", m: 60, t: "Q", o: "IR workflow, investigation methodology, evidence documentation, report structure.", q: "https://forms.gle/IR1" },
      { n: "IR Walkthrough with SME", m: 45, t: "M", o: "Walk through IR examples with SME." },
      { n: "IR Practice Assessment #1", m: 120, t: "R", o: "Complete first IR practice.", p: ["How did you structure the report?", "What evidence gathered?"] },
    ],
    3: [
      { n: "LIS Overview & Tabletop Introduction", m: 60, t: "Q", o: "Location Intelligence Services overview, tabletop methodology, crisis response protocols.", q: "https://forms.gle/LIS1" },
      { n: "LIS Tabletop Exercise #1", m: 180, t: "R", o: "Participate in first LIS tabletop exercise.", p: ["How did you respond during tabletop?", "What decisions made?"] },
    ],
    4: [
      { n: "VR/IR Practice Assessment #2", m: 180, t: "R", o: "Combined VR/IR practice with complex scenarios.", p: ["How did you improve from earlier?", "New challenges?"] },
      { n: "LIS Drill Preparation", m: 60, t: "M", o: "Prepare for LIS drill — review procedures and roles." },
    ],
    5: [
      { n: "Week 6 Assessment", m: 120, t: "Q", o: "Assessment: VR, IR, LIS.", q: "https://forms.gle/Week6Assessment" },
      { n: "Walkthrough & Q&A", m: 60, t: "M", o: "Review with SME." },
    ],
  }},
  { w: 7, ph: "VR/IR Mastery", tp: "VR/IR Mastery + LIS Drill", d: {
    1: [{ n: "VR/IR Assessment #3", m: 210, t: "R", o: "Advanced VR/IR practice.", p: ["What improvements from Week 6?", "Confidence level?"] }],
    2: [{ n: "VR/IR Assessment #3 (Cont'd)", m: 300, t: "R", o: "Continue VR/IR #3.", p: ["Progress?", "Challenges?"] }],
    3: [
      { n: "VR/IR #3 Review & Feedback", m: 60, t: "M", o: "Review submission." },
      { n: "LIS Drill #1", m: 180, t: "R", o: "Full LIS drill exercise.", p: ["How did you perform in the drill?", "What would you do differently?"] },
    ],
    4: [
      { n: "VR/IR Assessment #4", m: 210, t: "R", o: "Final VR/IR practice.", p: ["How has your approach evolved?", "Remaining gaps?"] },
    ],
    5: [
      { n: "Week 7 Assessment", m: 120, t: "Q", o: "VR/IR and LIS knowledge check.", q: "https://forms.gle/Week7Assessment" },
      { n: "Walkthrough & Q&A", m: 60, t: "M", o: "Review with SME." },
    ],
  }},
  { w: 8, ph: "Due Diligence Individual", tp: "Due Diligence Individual Report", d: {
    1: [
      { n: "Due Diligence Individual Report: Process & Standards", m: 90, t: "Q", o: "Due Diligence Individual methodology, research sources, compliance screening, report structure.", q: "https://forms.gle/DDRS_Ind1" },
      { n: "Due Diligence Walkthrough with SME", m: 45, t: "M", o: "Walk through Due Diligence Individual examples." },
      { n: "Assessment: Due Diligence Individual #1", m: 120, t: "R", o: "Start first Due Diligence Individual report.", p: ["How did you approach individual profiling?", "What sources used?"] },
    ],
    2: [{ n: "Assessment: Due Diligence Individual #1 (Cont'd)", m: 300, t: "R", o: "Continue Due Diligence Individual #1.", p: ["Progress?", "Challenges with compliance screening?"] }],
    3: [
      { n: "Due Diligence Individual #1 Review & Feedback", m: 60, t: "M", o: "Review submission." },
      { n: "Assessment: Due Diligence Individual #2", m: 210, t: "R", o: "Start second Due Diligence Individual.", p: ["Applying feedback?", "Improvements?"] },
    ],
    4: [{ n: "Assessment: Due Diligence Individual #2 (Cont'd)", m: 300, t: "R", o: "Finalize Due Diligence Individual #2.", p: ["Improvements from #1?", "Confidence?"] }],
    5: [
      { n: "Due Diligence Individual #2 Review", m: 60, t: "M", o: "Review and feedback." },
      { n: "Week 8 Assessment", m: 120, t: "Q", o: "Due Diligence Individual knowledge check.", q: "https://forms.gle/Week8Assessment" },
    ],
  }},
  { w: 9, ph: "Due Diligence Entity", tp: "Due Diligence Entity Report", d: {
    1: [
      { n: "Due Diligence Entity Report: Process & Standards", m: 90, t: "Q", o: "Due Diligence Entity methodology, corporate research, beneficial ownership, compliance screening.", q: "https://forms.gle/DDRS_Ent1" },
      { n: "Entity Report Walkthrough with SME", m: 45, t: "M", o: "Walk through Due Diligence Entity examples." },
      { n: "Assessment: Due Diligence Entity #1", m: 120, t: "R", o: "Start first Due Diligence Entity report.", p: ["How did you approach corporate research?", "What sources used?"] },
    ],
    2: [{ n: "Assessment: Due Diligence Entity #1 (Cont'd)", m: 300, t: "R", o: "Continue Due Diligence Entity #1.", p: ["Progress?", "Challenges with entity structure?"] }],
    3: [
      { n: "Due Diligence Entity #1 Review & Feedback", m: 60, t: "M", o: "Review submission." },
      { n: "Assessment: Due Diligence Entity #2", m: 210, t: "R", o: "Start second Due Diligence Entity.", p: ["Applying feedback?", "Improvements?"] },
    ],
    4: [{ n: "Assessment: Due Diligence Entity #2 (Cont'd)", m: 300, t: "R", o: "Finalize Due Diligence Entity #2.", p: ["Improvements from #1?", "Confidence?"] }],
    5: [
      { n: "Due Diligence Entity #2 Review", m: 60, t: "M", o: "Review and feedback." },
      { n: "Week 9 Assessment", m: 120, t: "Q", o: "Due Diligence Entity knowledge check.", q: "https://forms.gle/Week9Assessment" },
    ],
  }},
  { w: 10, ph: "Due Diligence HRSA", tp: "Due Diligence HRSA Report", d: {
    1: [
      { n: "Due Diligence HRSA: Process & Standards", m: 90, t: "Q", o: "Human Rights Specialized Analysis methodology, UN Guiding Principles, enhanced screening.", q: "https://forms.gle/HRSA1" },
      { n: "HRSA Walkthrough with SME", m: 45, t: "M", o: "Walk through HRSA examples." },
      { n: "Assessment: Due Diligence HRSA #1", m: 120, t: "R", o: "Start first HRSA.", p: ["How did you approach human rights research?", "What sources used?"] },
    ],
    2: [{ n: "Assessment: Due Diligence HRSA #1 (Cont'd)", m: 300, t: "R", o: "Continue HRSA #1.", p: ["Progress?", "Challenges with enhanced screening?"] }],
    3: [
      { n: "Due Diligence HRSA #1 Review & Feedback", m: 60, t: "M", o: "Review HRSA submission." },
      { n: "Assessment: Due Diligence HRSA #2", m: 210, t: "R", o: "Start second HRSA.", p: ["Applying feedback?", "Improvements?"] },
    ],
    4: [{ n: "Assessment: Due Diligence HRSA #2 (Cont'd)", m: 300, t: "R", o: "Finalize HRSA #2.", p: ["Improvements from #1?", "Confidence?"] }],
    5: [
      { n: "Due Diligence HRSA #2 Review", m: 60, t: "M", o: "Review and feedback." },
      { n: "Week 10 Assessment", m: 120, t: "Q", o: "Due Diligence HRSA knowledge check.", q: "https://forms.gle/Week10Assessment" },
    ],
  }},
  { w: 11, ph: "Due Diligence Affiliation Report", tp: "Due Diligence Affiliation Report", d: {
    1: [
      { n: "Understanding Affiliation Report Process", m: 90, t: "Q", o: "Affiliation Report purpose, scope, research methodology, network analysis.", q: "https://forms.gle/Affiliation1" },
      { n: "Walkthrough & Q&A with SME", m: 45, t: "M", o: "Walk through Affiliation Report examples." },
      { n: "Assessment: Affiliation Report #1", m: 120, t: "R", o: "Start first Affiliation Report.", p: ["How did you approach network analysis?", "What research tools used?"] },
    ],
    2: [{ n: "Assessment: Affiliation Report #1 (Cont'd)", m: 300, t: "R", o: "Continue Affiliation Report #1.", p: ["Progress?", "Challenges with network analysis?"] }],
    3: [
      { n: "Affiliation Report #1 Review & Feedback", m: 60, t: "M", o: "Review submission." },
      { n: "Assessment: Affiliation Report #2", m: 210, t: "R", o: "Start second Affiliation Report.", p: ["How are you applying feedback?", "Improvements?"] },
    ],
    4: [{ n: "Assessment: Affiliation Report #2 (Cont'd)", m: 300, t: "R", o: "Finalize Affiliation Report #2.", p: ["Improvements from #1?", "Confidence?"] }],
    5: [
      { n: "Affiliation Report #2 Review", m: 60, t: "M", o: "Review and feedback." },
      { n: "Week 11 Assessment", m: 120, t: "Q", o: "Due Diligence Affiliation Report knowledge check.", q: "https://forms.gle/Week11Assessment" },
    ],
  }},
  { w: 12, ph: "ORP", tp: "ORP", d: {
    1: [
      { n: "Understanding ORP Process", m: 90, t: "Q", o: "Online Risk Profile purpose, research methodology, social media analysis, risk scoring.", q: "https://forms.gle/ORP1" },
      { n: "Walkthrough & Q&A with SME", m: 45, t: "M", o: "Walk through ORP examples." },
      { n: "Assessment: ORP #1", m: 120, t: "R", o: "Start first ORP assessment.", p: ["How did you approach online research?", "What platforms analyzed?"] },
    ],
    2: [{ n: "Assessment: ORP #1 (Cont'd)", m: 300, t: "R", o: "Continue ORP #1.", p: ["Progress?", "Challenges with social media analysis?"] }],
    3: [
      { n: "ORP #1 Review & Feedback", m: 60, t: "M", o: "Review ORP submission." },
      { n: "Assessment: ORP #2", m: 210, t: "R", o: "Start second ORP.", p: ["Applying feedback?", "Improvements?"] },
    ],
    4: [{ n: "Assessment: ORP #2 (Cont'd)", m: 300, t: "R", o: "Finalize ORP #2.", p: ["Improvements from #1?", "Confidence?"] }],
    5: [
      { n: "ORP #2 Review", m: 60, t: "M", o: "Review and feedback." },
      { n: "Week 12 Assessment", m: 120, t: "Q", o: "ORP knowledge check.", q: "https://forms.gle/Week12Assessment" },
    ],
  }},
  { w: 13, ph: "ORP + PII Removal", tp: "ORP + PII Removal", d: {
    1: [
      { n: "PII Removal Process Overview", m: 60, t: "Q", o: "PII Removal purpose, legal requirements, identification methods, removal workflows.", q: "https://forms.gle/PII1" },
      { n: "PII Removal Walkthrough with SME", m: 45, t: "M", o: "Walk through PII Removal examples." },
      { n: "Assessment: ORP #3", m: 150, t: "R", o: "Third ORP practice for mastery.", p: ["How has your ORP process improved?", "Any remaining areas of difficulty?"] },
    ],
    2: [
      { n: "PII Removal Practice #1", m: 180, t: "R", o: "Complete first PII Removal practice.", p: ["How did you identify PII elements?", "What removal tools used?"] },
      { n: "ORP Final Practice", m: 120, t: "R", o: "Final ORP practice before sign-off.", p: ["How confident are you with ORP?", "Remaining questions?"] },
    ],
    3: [
      { n: "PII Removal Practice #2", m: 180, t: "R", o: "Second PII Removal practice.", p: ["Improvements from first practice?", "Confidence level?"] },
      { n: "PII Removal Review & Feedback", m: 60, t: "M", o: "Review PII submissions." },
    ],
    4: [
      { n: "Final Program Assessment", m: 180, t: "Q", o: "Comprehensive final assessment covering all 13 weeks of training.", q: "https://forms.gle/FinalAssessment" },
      { n: "Portfolio Review & Feedback", m: 90, t: "M", o: "Review full portfolio of work with T&D team." },
    ],
    5: [
      { n: "Training Graduation & Sign-Off", m: 60, t: "M", o: "Formal training completion sign-off and graduation." },
      { n: "Transition Planning", m: 60, t: "M", o: "Discuss transition to production work, team assignments, and ongoing development." },
      { n: "Final Reflection & Feedback", m: 30, t: "R", o: "Complete final program reflection and feedback survey.", p: ["What was the most valuable part of the 13-week program?", "What would you change about the training?", "How prepared do you feel for production work?"] },
    ],
  }},
];

// ─── SOM DATA ─────────────────────────────────────────────────────────────────
interface SomTask { n: string; pri: "week1" | "month1" | "ongoing"; link?: string; note?: string; rg?: string; }
interface SomCategory { cat: string; tasks: SomTask[]; }

const SOM_DATA: SomCategory[] = [
  { cat: "Dashboards & Reporting", tasks: [
    { n: "LOD Dashboard: Recap Dashboards & Exception Reports", pri: "week1", link: "https://sms-amer.thefacebook.com/#/dashboard" },
    { n: "LOD Dashboard: Lead Completed Dashboard", pri: "week1", link: "https://sms-amer.thefacebook.com/#/dashboard" },
    { n: "LOD Dashboard: Global Work Distribution", pri: "month1", link: "https://sms-amer.thefacebook.com/#/dashboard" },
    { n: "LOD Dashboard: Analyst Workload", pri: "month1", link: "https://sms-amer.thefacebook.com/#/dashboard" },
  ]},
  { cat: "Quality & Audits", tasks: [
    { n: "CCN Audit", pri: "month1" },
    { n: "PRT Guidelines", pri: "week1" },
    { n: "LOD PRT Assessments", pri: "month1" },
    { n: "Ensure Product Review Forms Submitted", pri: "ongoing", note: "Show how to check if PRT form was completed and follow up." },
    { n: "ORP Audit", pri: "ongoing" },
    { n: "RiScs Audit", pri: "ongoing" },
    { n: "TIS Audit", pri: "ongoing" },
    { n: "Monitoring Hub Audit", pri: "ongoing", note: "Show how to maintain the Monitoring hub and individual monitorings." },
    { n: "Missing Region Audit SMS", pri: "ongoing", note: "Show how to audit SMS cases for a Missing Region." },
    { n: "Scorecard Process", pri: "month1" },
  ]},
  { cat: "Scheduling & Work Planning", tasks: [
    { n: "Add External Edits into the ERT", pri: "month1" },
    { n: "Assign Work for the Week Ahead", pri: "week1" },
    { n: "Weekly Assignment Sheet", pri: "week1" },
    { n: "Review Assignments Due & Adjust", pri: "week1" },
    { n: "Creating SMS Schedules for Monitoring", pri: "month1" },
    { n: "Review Daily Calendar & Log in SureView", pri: "week1", note: "Show how to log all LOD tasks in SMS." },
    { n: "Forecast & Update Weekly Assignments", pri: "ongoing", note: "Show how to forecast and plan workflow." },
    { n: "Work Planning (Day to Week Perspective)", pri: "month1", note: "Go over routine and current practice." },
    { n: "Update the PRT", pri: "ongoing" },
    { n: "Oops Task Follow Up & Update RTLs", pri: "ongoing" },
  ]},
  { cat: "LIS & Monitoring Operations", tasks: [
    { n: "Daily LIS Assignments & Verify Tools", pri: "week1" },
    { n: "LIS Overview", pri: "week1" },
    { n: "Maintain Monitoring Requests", pri: "month1" },
    { n: "Monitoring Tracker Updated", pri: "ongoing", note: "Show how to update Active Monitorings Tracker." },
    { n: "Manage Global Recap", pri: "month1" },
  ]},
  { cat: "Escalations & Triaging", tasks: [
    { n: "Triaging Escalations to PS", pri: "month1" },
    { n: "Triaging ICR Requests", pri: "ongoing" },
    { n: "Triaging Intel Requests/Escalations", pri: "ongoing" },
    { n: "Extend Due Dates in SMS Scheduling Tool", pri: "month1", note: "Show how to extend due dates and contact requesters if needed." },
  ]},
  { cat: "Automation & Tracking", tasks: [
    { n: "Acknowledgement of Butterfly Bots", pri: "month1" },
    { n: "Acknowledgement Tracker", pri: "month1" },
    { n: "Threat Tracker", pri: "week1" },
    { n: "LPR BOLO Hit", pri: "week1" },
  ]},
  { cat: "Daily Routine", tasks: [
    { n: "Check in with All Analysts (In-Person or VC)", pri: "week1", note: "Show daily routine at start of shift." },
  ]},
];

// ─── COMPETENCY AREAS ─────────────────────────────────────────────────────────
const COMP_AREAS = [
  { name: "Intel Monitoring", weeks: [1, 2], icon: "🔍" },
  { name: "Event Scrubs", weeks: [2], icon: "📋" },
  { name: "ERA", weeks: [3, 4], icon: "⚠️" },
  { name: "TRA", weeks: [3, 4], icon: "✈️" },
  { name: "OSINT", weeks: [5], icon: "🌐" },
  { name: "Potential Threats", weeks: [5], icon: "🎯" },
  { name: "Video Review", weeks: [6, 7], icon: "🎥" },
  { name: "Investigation Report", weeks: [6, 7], icon: "📝" },
  { name: "LIS", weeks: [6, 7], icon: "📍" },
  { name: "Due Diligence Individual", weeks: [8], icon: "👤" },
  { name: "Due Diligence Entity", weeks: [9], icon: "🏢" },
  { name: "Due Diligence HRSA", weeks: [10], icon: "🤝" },
  { name: "Affiliation Report", weeks: [11], icon: "🔗" },
  { name: "ORP", weeks: [12, 13], icon: "🛡️" },
  { name: "PII Removal", weeks: [13], icon: "🔒" },
];

// ─── ANALYST NOTEBOOKS ────────────────────────────────────────────────────────
const ANALYST_NOTEBOOKS = [
  "Proofpoint NotebookLM", "Travel & Event Risk Assessment NotebookLM", "Threat Assessment NotebookLM",
  "Event Scrub NotebookLM", "Periodic Review NotebookLM", "Video Review & Investigation Report NotebookLM",
  "Threat Profile NotebookLM", "Organization of Interest NotebookLM", "Online Risk Profile (ORP) NotebookLM",
  "Crisis Activation Team (CAT) Calls NotebookLM", "Live Incident Support (LIS) NotebookLM",
  "Event Scrub NotebookLM", "PII Removal & 360 Privacy NotebookLM", "Due Diligence NotebookLM",
];
const SOM_NOTEBOOKS = [
  "NotebookLM for LOD Guide", "Operations SOPs NotebookLM", "Intelligence Products NotebookLM",
  "Operational Plan Template Guidance and Checklists",
];
const ALL_NOTEBOOKS = ["Blind Monitoring Training", "Investigative Mindset Training"];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function getAllTasks() {
  const tasks: { week: number; day: number; idx: number; task: TrainingTask }[] = [];
  WEEKS.forEach(wk => {
    Object.entries(wk.d).forEach(([dayStr, dayTasks]) => {
      dayTasks.forEach((task, idx) => tasks.push({ week: wk.w, day: Number(dayStr), idx, task }));
    });
  });
  return tasks;
}

function calcStats(progress: Record<string, string>) {
  const all = getAllTasks();
  const total = all.length;
  const done = all.filter(({ week, day, idx }) => progress[`${week}-${day}-${idx}`] === "completed").length;
  const quizzes = all.filter(({ task }) => task.t === "Q").length;
  const quizDone = all.filter(({ week, day, idx, task }) => task.t === "Q" && progress[`${week}-${day}-${idx}`] === "completed").length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  // current week
  let curWk = 1;
  for (let w = 13; w >= 1; w--) {
    const wkTasks = all.filter(t => t.week === w);
    const wkDone = wkTasks.filter(({ week, day, idx }) => progress[`${week}-${day}-${idx}`] === "completed").length;
    if (wkDone > 0) { curWk = w; break; }
  }
  return { total, done, pct, quizzes, quizDone, curWk };
}

type TabId = "manage" | "training" | "som" | "calendar" | "eod" | "competency" | "review" | "notebooks" | "stakeholder" | "help";

const TABS: { id: TabId; label: string }[] = [
  { id: "manage", label: "👥 Manage" },
  { id: "training", label: "📚 Training" },
  { id: "som", label: "🎯 SOM" },
  { id: "calendar", label: "📅 Calendar" },
  { id: "eod", label: "📧 EOD" },
  { id: "competency", label: "🏆 Competency" },
  { id: "review", label: "🔄 Review" },
  { id: "notebooks", label: "📓 Notebooks" },
  { id: "stakeholder", label: "👔 Stakeholder" },
  { id: "help", label: "❓ Help" },
];

// ─── STYLES ───────────────────────────────────────────────────────────────────
const s = {
  page: { background: C.g100, minHeight: "100vh", padding: 20, fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', color: C.g800 } as React.CSSProperties,
  nav: { display: "flex", flexWrap: "wrap" as const, gap: 4, marginBottom: 16, background: "var(--card)", borderRadius: 12, padding: 8, boxShadow: "0 1px 3px rgba(0,0,0,.1)" },
  tabBtn: (active: boolean): React.CSSProperties => ({
    padding: "8px 14px", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600,
    background: active ? C.blue : "transparent", color: active ? "white" : C.g600, transition: "all .15s",
  }),
  section: { background: "var(--card)", borderRadius: 12, padding: 20, marginBottom: 16, boxShadow: "0 1px 3px rgba(0,0,0,.08)" } as React.CSSProperties,
  phead: { marginBottom: 16 } as React.CSSProperties,
  h2: { fontSize: 20, fontWeight: 700, marginBottom: 4 } as React.CSSProperties,
  sub: { fontSize: 13, color: C.g500 } as React.CSSProperties,
  pstats: { display: "flex", gap: 16, flexWrap: "wrap" as const, marginTop: 12, marginBottom: 8 },
  pstat: { textAlign: "center" as const, minWidth: 60 },
  statN: (color: string): React.CSSProperties => ({ fontSize: 28, fontWeight: 700, color }),
  statL: { fontSize: 11, color: C.g500, textTransform: "uppercase" as const, letterSpacing: 1 } as React.CSSProperties,
  pbar: { height: 10, background: C.g200, borderRadius: 5, overflow: "hidden", marginBottom: 16 } as React.CSSProperties,
  pfill: (pct: number, color: string): React.CSSProperties => ({ height: "100%", width: `${pct}%`, background: color, borderRadius: 5, transition: "width .4s" }),
  btn: (bg: string, color = "white"): React.CSSProperties => ({ padding: "8px 16px", border: "none", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, background: bg, color, display: "inline-flex", alignItems: "center", gap: 6 }),
  input: { width: "100%", padding: "8px 12px", border: `1px solid ${C.g300}`, borderRadius: 8, fontSize: 13, fontFamily: "inherit" } as React.CSSProperties,
  label: { display: "block", fontSize: 12, fontWeight: 600, color: C.g600, marginBottom: 4 } as React.CSSProperties,
  badge: (color: string): React.CSSProperties => ({ display: "inline-block", padding: "2px 8px", borderRadius: 4, fontSize: 11, fontWeight: 700, background: color + "22", color }),
  taskCard: (done: boolean): React.CSSProperties => ({
    border: `1px solid ${done ? C.grn + "44" : C.g200}`, borderRadius: 8, padding: "10px 14px", marginBottom: 8,
    background: done ? C.grn + "08" : "white", display: "flex", alignItems: "flex-start", gap: 10,
  }),
  checkbox: (done: boolean): React.CSSProperties => ({
    width: 20, height: 20, border: `2px solid ${done ? C.grn : C.g300}`, borderRadius: 4, cursor: "pointer",
    background: done ? C.grn : "transparent", color: "white", display: "flex", alignItems: "center", justifyContent: "center",
    flexShrink: 0, fontSize: 12, marginTop: 2,
  }),
  typeTag: (t: string): React.CSSProperties => ({
    display: "inline-block", padding: "1px 6px", borderRadius: 4, fontSize: 11, fontWeight: 700,
    background: t === "Q" ? C.blue + "22" : t === "R" ? C.pur + "22" : C.org + "22",
    color: t === "Q" ? C.blue : t === "R" ? C.pur : C.org,
  }),
  priTag: (pri: string): React.CSSProperties => ({
    display: "inline-block", padding: "1px 8px", borderRadius: 4, fontSize: 11, fontWeight: 700,
    background: pri === "week1" ? C.red + "22" : pri === "month1" ? C.org + "22" : C.g200,
    color: pri === "week1" ? C.red : pri === "month1" ? C.org : C.g500,
  }),
  emailBox: { background: C.g50, border: `1px solid ${C.g200}`, borderRadius: 8, padding: 16, fontFamily: "monospace", fontSize: 12, whiteSpace: "pre-wrap" as const, lineHeight: 1.6, maxHeight: 400, overflowY: "auto" as const },
  nbItem: { display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderBottom: `1px solid ${C.g100}` } as React.CSSProperties,
  nbLink: { color: C.blue, textDecoration: "none", fontSize: 13, fontWeight: 500, flex: 1 } as React.CSSProperties,
  nbInput: { flex: 2, padding: "4px 8px", border: `1px solid ${C.g200}`, borderRadius: 6, fontSize: 12 } as React.CSSProperties,
  cohortCard: { border: `1px solid ${C.g200}`, borderRadius: 10, padding: 14, background: "var(--card)" } as React.CSSProperties,
  analCard: { background: C.g50, border: `1px solid ${C.g200}`, borderRadius: 8, padding: 14, textAlign: "center" as const },
};

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function Onboarding() {
  const { regions: REGIONS } = useRegions();
  const [activeTab, setActiveTab] = useState<TabId>("manage");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [somPri, setSomPri] = useState("all");
  const [somStat, setSomStat] = useState("all");
  const [somStatus, setSomStatus] = useState<Record<string, string>>({});
  const [taskProgress, setTaskProgress] = useState<Record<string, string>>({});
  const [nbUrls, setNbUrls] = useState<Record<string, string>>({});
  const [customNbs, setCustomNbs] = useState<{ name: string; url: string }[]>([]);
  const [nbName, setNbName] = useState("");
  const [nbUrl, setNbUrl] = useState("");
  const [weekFeedback, setWeekFeedback] = useState("");
  const [addForm, setAddForm] = useState({ name: "", startDate: new Date().toISOString().slice(0, 10), role: "analyst", region: "", coordinator: "", cohort: "", email: "" });
  const [showAdd, setShowAdd] = useState(false);
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [activeQuizId, setActiveQuizId] = useState<number | null>(null);

  // Collect all quiz task titles for batch lookup
  const quizTaskTitles = useMemo(() => {
    const titles: string[] = [];
    WEEKS.forEach(wk => {
      Object.values(wk.d).forEach(dayTasks => {
        dayTasks.forEach(task => { if (task.q) titles.push(task.n); });
      });
    });
    return titles;
  }, []);

  // Batch lookup: quiz title -> quiz ID from backend
  const quizIdsQ = trpc.trainingQuiz.getIdsByTitles.useQuery(
    { titles: quizTaskTitles },
    { enabled: quizTaskTitles.length > 0, staleTime: 5 * 60 * 1000 }
  );
  const quizIdMap = quizIdsQ.data ?? {};

  const openQuiz = (taskName: string) => {
    const id = quizIdMap[taskName];
    if (id) {
      setActiveQuizId(id);
      setQuizModalOpen(true);
    } else {
      toast.error("Quiz not yet available. Please contact your coordinator.");
    }
  };

  const hiresQ = trpc.onboarding.listTrainees.useQuery(undefined, { staleTime: STALE_STATIC });
  const createMut = trpc.onboarding.createTrainee.useMutation({
    onSuccess: () => { hiresQ.refetch(); setShowAdd(false); setAddForm({ name: "", startDate: new Date().toISOString().slice(0, 10), role: "analyst", region: "", coordinator: "", cohort: "", email: "" }); toast.success("Trainee added!"); },
    onError: (e) => toast.error(e.message),
  });

  const hires = (hiresQ.data ?? []) as { id: number; name: string; email?: string | null; region?: string | null; coordinator?: string | null; startDate?: Date | null; currentWeek?: number | null; status?: string | null; notes?: string | null }[];
  const selected = hires.find(h => h.id === selectedId) ?? null;

  // Load progress from DB when trainee selected
  const progressQ = trpc.onboarding.getProgress.useQuery({ traineeId: selectedId ?? 0 }, { staleTime: STALE_STATIC, enabled: !!selectedId });
  useEffect(() => {
    if (!progressQ.data) return;
    const p: Record<string, string> = {};
    progressQ.data.forEach((row: { week: number; day: number; status: string | null }) => {
      // map week-day to all tasks in that day
      const wk = WEEKS.find(w => w.w === row.week);
      if (!wk) return;
      const dayTasks = wk.d[row.day] ?? [];
      dayTasks.forEach((_, idx) => { p[`${row.week}-${row.day}-${idx}`] = row.status ?? "not_started"; });
    });
    setTaskProgress(p);
  }, [progressQ.data]);

  const updateProgressMut = trpc.onboarding.updateProgress.useMutation();

  const stats = useMemo(() => calcStats(taskProgress), [taskProgress]);

  const filteredHires = useMemo(() => hires.filter(h => !search || h.name.toLowerCase().includes(search.toLowerCase())), [hires, search]);

  const toggleTask = (week: number, day: number, idx: number) => {
    const key = `${week}-${day}-${idx}`;
    const cur = taskProgress[key];
    const next = cur === "completed" ? "not_started" : "completed";
    setTaskProgress(prev => ({ ...prev, [key]: next }));
    if (selectedId) {
      const wk = WEEKS.find(w => w.w === week);
      const task = wk?.d[day]?.[idx];
      if (task) updateProgressMut.mutate({ traineeId: selectedId, week, day, taskName: task.n, taskType: task.t === "Q" ? "quiz" : task.t === "R" ? "reflection" : "meeting", status: next as "not_started" | "completed" });
    }
  };

  const toggleSom = (key: string) => {
    setSomStatus(prev => {
      const cur = prev[key] ?? "not-started";
      const next = cur === "not-started" ? "in-progress" : cur === "in-progress" ? "completed" : "not-started";
      return { ...prev, [key]: next };
    });
  };

  const somTasks = useMemo(() => {
    const all: { cat: string; task: SomTask; key: string }[] = [];
    SOM_DATA.forEach(cat => cat.tasks.forEach((task, i) => all.push({ cat: cat.cat, task, key: `${cat.cat}-${i}` })));
    return all.filter(({ task }) => {
      if (somPri !== "all" && task.pri !== somPri) return false;
      const st = somStatus[`${task.n}`] ?? "not-started";
      if (somStat !== "all" && st !== somStat) return false;
      return true;
    });
  }, [somPri, somStat, somStatus]);

  const somTotal = SOM_DATA.reduce((a, c) => a + c.tasks.length, 0);
  const somDone = Object.values(somStatus).filter(v => v === "completed").length;
  const somIP = Object.values(somStatus).filter(v => v === "in-progress").length;

  // EOD email generator
  const eodEmail = useMemo(() => {
    if (!selected) return "Select a trainee first.";
    const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const allT = getAllTasks();
    const todayDone = allT.filter(({ week, day, idx }) => taskProgress[`${week}-${day}-${idx}`] === "completed").slice(-5);
    let email = `Subject: EOD Summary - ${selected.name} - ${today}\n`;
    email += `To: ${selected.coordinator ?? "T&D Coordinator"}\n\n`;
    email += `Hi ${selected.coordinator ?? "Team"},\n\nHere is my end-of-day training summary:\n\n`;
    email += `OVERALL PROGRESS: ${stats.done}/${stats.total} (${stats.pct}%) | Current Week: ${stats.curWk}\n\n`;
    email += `--- TODAY'S COMPLETED TASKS ---\n`;
    if (todayDone.length) todayDone.forEach(({ task }) => { email += `[done] ${task.n} (${task.m} min) [${task.t === "Q" ? "Quiz" : task.t === "R" ? "Reflection" : "Meeting"}]\n`; });
    else email += "(No tasks completed today)\n";
    email += `\nBest regards,\n${selected.name}\n`;
    return email;
  }, [selected, taskProgress, stats]);

  // Calendar data
  const calDays = useMemo(() => {
    if (!selected?.startDate) return [];
    const start = new Date(selected.startDate);
    const days: { date: Date; tasks: TrainingTask[]; week: number; day: number }[] = [];
    WEEKS.forEach(wk => {
      Object.entries(wk.d).forEach(([dayStr, dayTasks]) => {
        const d = new Date(start);
        d.setDate(start.getDate() + (wk.w - 1) * 5 + (Number(dayStr) - 1));
        days.push({ date: d, tasks: dayTasks, week: wk.w, day: Number(dayStr) });
      });
    });
    return days;
  }, [selected]);

  const [calMonth, setCalMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const calGrid = useMemo(() => {
    const year = calMonth.getFullYear(), month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (null | { date: Date; tasks: TrainingTask[] })[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const match = calDays.find(c => c.date.toDateString() === date.toDateString());
      cells.push({ date, tasks: match?.tasks ?? [] });
    }
    return cells;
  }, [calMonth, calDays]);

  // Competency matrix
  const compMatrix = useMemo(() => {
    const allT = getAllTasks();
    return COMP_AREAS.map(area => {
      const areaTasks = allT.filter(({ week }) => area.weeks.includes(week));
      const done = areaTasks.filter(({ week, day, idx }) => taskProgress[`${week}-${day}-${idx}`] === "completed").length;
      const total = areaTasks.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return { ...area, done, total, pct };
    });
  }, [taskProgress]);

  // Stakeholder analytics
  const cohortStats = useMemo(() => {
    const total = hires.length;
    const active = hires.filter(h => h.status === "active").length;
    const completed = hires.filter(h => h.status === "completed").length;
    return { total, active, completed };
  }, [hires]);

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #1877f2, #0055db)", color: "white", borderRadius: 12, padding: "16px 20px", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>🎓 New Hire Onboarding Portal</h1>
          <div style={{ fontSize: 13, opacity: .85, marginTop: 4 }}>13-week Analyst Training Program • 8AM–4PM Daily</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <select
            style={{ padding: "6px 10px", borderRadius: 8, border: "none", fontSize: 13, background: "rgba(255,255,255,.2)", color: "white", cursor: "pointer" }}
            value={selectedId ?? ""}
            onChange={e => setSelectedId(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— Select Trainee —</option>
            {hires.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
          {selected && <span style={{ background: "rgba(255,255,255,.25)", borderRadius: 6, padding: "4px 10px", fontSize: 13, fontWeight: 700 }}>{stats.pct}%</span>}
        </div>
      </div>

      {/* Navigation */}
      <nav style={s.nav}>
        {TABS.map(tab => (
          <button key={tab.id} style={s.tabBtn(activeTab === tab.id)} onClick={() => setActiveTab(tab.id)}>
            {tab.label}
          </button>
        ))}
      </nav>

      {/* ══ MANAGE TAB ══ */}
      {activeTab === "manage" && (
        <div>
          <div style={s.section}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={s.h2}>👥 Trainee Roster</h2>
              <button style={s.btn(C.blue)} onClick={() => setShowAdd(!showAdd)}>➕ Add Trainee</button>
            </div>
            {showAdd && (
              <div style={{ background: C.g50, border: `1px solid ${C.g200}`, borderRadius: 10, padding: 16, marginBottom: 16 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>Add New Trainee</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  {[
                    { label: "Full Name *", key: "name", type: "text", placeholder: "Jane Doe" },
                    { label: "Start Date *", key: "startDate", type: "date", placeholder: "" },
                    { label: "Email", key: "email", type: "email", placeholder: "name@example.com" },
                    { label: "Cohort", key: "cohort", type: "text", placeholder: "e.g. Feb 2026" },
                    { label: "Coordinator", key: "coordinator", type: "text", placeholder: "Coordinator name" },
                  ].map(f => (
                    <div key={f.key}>
                      <label style={s.label}>{f.label}</label>
                      <input style={s.input} type={f.type} placeholder={f.placeholder} value={(addForm as Record<string, string>)[f.key]} onChange={e => setAddForm(prev => ({ ...prev, [f.key]: e.target.value }))} />
                    </div>
                  ))}
                  <div>
                    <label style={s.label}>Role</label>
                    <select style={s.input} value={addForm.role} onChange={e => setAddForm(prev => ({ ...prev, role: e.target.value }))}>
                      <option value="analyst">Analyst</option>
                      <option value="som">SOM (Shift Ops Manager)</option>
                    </select>
                  </div>
                  <div>
                    <label style={s.label}>Region</label>
                    <select style={s.input} value={addForm.region} onChange={e => setAddForm(prev => ({ ...prev, region: e.target.value }))}>
                      <option>AMER</option><option>EMEA</option><option>APAC</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button style={s.btn(C.blue)} onClick={() => { if (!addForm.name) { toast.error("Name required"); return; } createMut.mutate({ name: addForm.name, email: addForm.email || undefined, region: addForm.region, coordinator: addForm.coordinator || undefined, startDate: addForm.startDate ? new Date(addForm.startDate) : undefined }); }}>Save Trainee</button>
                  <button style={s.btn(C.g300, C.g700)} onClick={() => setShowAdd(false)}>Cancel</button>
                </div>
              </div>
            )}
            <div style={{ marginBottom: 12 }}>
              <input style={{ ...s.input, maxWidth: 300 }} placeholder="🔍 Search trainees..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {hiresQ.isLoading ? <div style={{ padding: 20, textAlign: "center", color: C.g500 }}>Loading...</div> : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
                {filteredHires.map(h => {
                  const hStats = calcStats(selectedId === h.id ? taskProgress : {});
                  return (
                    <div key={h.id} style={{ ...s.cohortCard, cursor: "pointer", borderColor: selectedId === h.id ? C.blue : C.g200 }} role="button" tabIndex={0} onClick={() => { setSelectedId(h.id); setActiveTab("training"); }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{h.name}</div>
                          <div style={{ fontSize: 12, color: C.g500 }}>{h.region ?? "—"} • {h.coordinator ?? "—"}</div>
                        </div>
                        <span style={s.badge(h.status === "completed" ? C.grn : h.status === "on_hold" ? C.org : C.blue)}>{h.status ?? "active"}</span>
                      </div>
                      <div style={{ fontSize: 12, color: C.g600, marginBottom: 8 }}>
                        Start: {h.startDate ? new Date(h.startDate).toLocaleDateString() : "—"} • Week {h.currentWeek ?? 1}
                      </div>
                      <div style={s.pbar}><div style={s.pfill(selectedId === h.id ? stats.pct : 0, C.blue)} /></div>
                      <div style={{ fontSize: 12, color: C.g500, textAlign: "right", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span>{selectedId === h.id ? stats.pct : 0}% complete</span>
                        {hStats.pct === 100 && <span style={{ fontSize: 18 }}>🏆</span>}
                      </div>
                    </div>
                  );
                })}
                {filteredHires.length === 0 && <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 40, color: C.g500 }}>No trainees found. Add one above.</div>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ TRAINING TAB ══ */}
      {activeTab === "training" && (
        <div>
          {!selected ? (
            <div style={{ ...s.section, textAlign: "center", padding: 40 }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>👆</div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Select a Trainee</h3>
              <div style={{ color: C.g500, fontSize: 14 }}>Use the dropdown in the header or go to Manage tab to select a trainee.</div>
            </div>
          ) : (
            <div>
              {/* Progress Header */}
              <div style={s.section}>
                <h2 style={s.h2}>📊 Training Progress — {selected.name}</h2>
                <div style={{ fontSize: 13, color: C.g500, marginBottom: 12 }}>13-week Analyst Training Program • 8AM–4PM Daily</div>
                <div style={s.pstats}>
                  <div style={s.pstat}><div style={s.statN(C.blue)}>{stats.total}</div><div style={s.statL}>Total</div></div>
                  <div style={s.pstat}><div style={s.statN(C.grn)}>{stats.done}</div><div style={s.statL}>Done</div></div>
                  <div style={s.pstat}><div style={s.statN(C.pur)}>{stats.quizDone}/{stats.quizzes}</div><div style={s.statL}>Quizzes</div></div>
                  <div style={s.pstat}><div style={s.statN(C.blue)}>{stats.curWk}</div><div style={s.statL}>Week</div></div>
                  <div style={s.pstat}><div style={s.statN(C.org)}>{stats.pct}%</div><div style={s.statL}>Progress</div></div>
                </div>
                <div style={s.pbar}><div style={s.pfill(stats.pct, C.blue)} /></div>
                {/* 13-week timeline */}
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8 }}>
                  {WEEKS.map(wk => {
                    const wkTasks = getAllTasks().filter(t => t.week === wk.w);
                    const wkDone = wkTasks.filter(({ week, day, idx }) => taskProgress[`${week}-${day}-${idx}`] === "completed").length;
                    const wkPct = wkTasks.length > 0 ? Math.round((wkDone / wkTasks.length) * 100) : 0;
                    return (
                      <div key={wk.w} style={{ flex: 1, minWidth: 40, textAlign: "center" }}>
                        <div style={{ fontSize: 10, color: C.g500, marginBottom: 2 }}>W{wk.w}</div>
                        <div style={{ height: 6, background: C.g200, borderRadius: 3, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${wkPct}%`, background: wkPct === 100 ? C.grn : C.blue, borderRadius: 3 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* Weekly task cards */}
              {WEEKS.map(wk => {
                const wkTasks = getAllTasks().filter(t => t.week === wk.w);
                const wkDone = wkTasks.filter(({ week, day, idx }) => taskProgress[`${week}-${day}-${idx}`] === "completed").length;
                return (
                  <div key={wk.w} style={s.section}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <div>
                        <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Week {wk.w}: {wk.ph}</h3>
                        <div style={{ fontSize: 12, color: C.g500 }}>{wk.tp}</div>
                      </div>
                      <span style={s.badge(wkDone === wkTasks.length ? C.grn : C.blue)}>{wkDone}/{wkTasks.length}</span>
                    </div>
                    {Object.entries(wk.d).map(([dayStr, dayTasks]) => (
                      <div key={dayStr} style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: C.g500, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Day {dayStr}</div>
                        {dayTasks.map((task, idx) => {
                          const key = `${wk.w}-${dayStr}-${idx}`;
                          const done = taskProgress[key] === "completed";
                          return (
                            <div key={idx} style={s.taskCard(done)}>
                              <div style={s.checkbox(done)} role="button" tabIndex={0} onClick={() => toggleTask(wk.w, Number(dayStr), idx)}>
                                {done && "✓"}
                              </div>
                              <div style={{ flex: 1 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                  <span style={{ fontWeight: 600, fontSize: 14 }}>{task.n}</span>
                                  <span style={s.typeTag(task.t)}>{task.t === "Q" ? "Quiz" : task.t === "R" ? "Reflect" : "Meeting"}</span>
                                  <span style={{ fontSize: 12, color: C.g500 }}>{task.m}min</span>
                                </div>
                                <div style={{ fontSize: 12, color: C.g600 }}>{task.o}</div>
                                {task.q && <button onClick={() => openQuiz(task.n)} style={{ fontSize: 12, color: C.blue, background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, marginTop: 4, padding: 0, fontFamily: "inherit" }}>{quizIdMap[task.n] ? "📝 Take Quiz →" : "📝 Quiz (coming soon)"}</button>}
                                {task.p && task.p.length > 0 && (
                                  <div style={{ marginTop: 6, padding: "6px 10px", background: C.pur + "11", borderRadius: 6, borderLeft: `3px solid ${C.pur}` }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: C.pur, marginBottom: 4 }}>REFLECTION PROMPTS</div>
                                    {task.p.map((p, pi) => <div key={pi} style={{ fontSize: 12, color: C.g600, marginBottom: 2 }}>• {p}</div>)}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                );
              })}
              {/* Weekly feedback */}
              <div style={s.section}>
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>📝 Weekly Feedback</h3>
                <textarea style={{ ...s.input, minHeight: 80, resize: "vertical" }} placeholder="What would you improve about this week?" value={weekFeedback} onChange={e => setWeekFeedback(e.target.value)} />
                <button style={{ ...s.btn(C.blue), marginTop: 8 }} onClick={() => { toast.success("Feedback saved!"); setWeekFeedback(""); }}>Save Feedback</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══ SOM TAB ══ */}
      {activeTab === "som" && (
        <div>
          <div style={s.section}>
            <h2 style={s.h2}>SOM (Shift Operations Manager) Training Plan</h2>
            <div style={s.sub}>LOD Training Checklist — Trainer-led sign-off</div>
            <div style={s.pstats}>
              <div style={s.pstat}><div style={s.statN(C.blue)}>{somTotal}</div><div style={s.statL}>Total</div></div>
              <div style={s.pstat}><div style={s.statN(C.grn)}>{somDone}</div><div style={s.statL}>Done</div></div>
              <div style={s.pstat}><div style={s.statN(C.org)}>{somIP}</div><div style={s.statL}>In Prog</div></div>
              <div style={s.pstat}><div style={s.statN(C.g400)}>{somTotal - somDone - somIP}</div><div style={s.statL}>Not Started</div></div>
            </div>
            <div style={s.pbar}><div style={s.pfill(somTotal > 0 ? Math.round((somDone / somTotal) * 100) : 0, C.blue)} /></div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
              <div>
                <label style={s.label}>Priority:</label>
                <select style={{ ...s.input, width: "auto" }} value={somPri} onChange={e => setSomPri(e.target.value)}>
                  <option value="all">All</option><option value="week1">Week 1</option><option value="month1">Month 1</option><option value="ongoing">Ongoing</option>
                </select>
              </div>
              <div>
                <label style={s.label}>Status:</label>
                <select style={{ ...s.input, width: "auto" }} value={somStat} onChange={e => setSomStat(e.target.value)}>
                  <option value="all">All</option><option value="not-started">Not Started</option><option value="in-progress">In Progress</option><option value="completed">Completed</option>
                </select>
              </div>
            </div>
          </div>
          {SOM_DATA.map(cat => {
            const catTasks = cat.tasks.filter(task => {
              if (somPri !== "all" && task.pri !== somPri) return false;
              const st = somStatus[task.n] ?? "not-started";
              if (somStat !== "all" && st !== somStat) return false;
              return true;
            });
            if (catTasks.length === 0) return null;
            return (
              <div key={cat.cat} style={s.section}>
                <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>{cat.cat}</h3>
                {catTasks.map((task, i) => {
                  const st = somStatus[task.n] ?? "not-started";
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 0", borderBottom: `1px solid ${C.g100}` }}>
                      <div
                        style={{ ...s.checkbox(st === "completed"), background: st === "completed" ? C.grn : st === "in-progress" ? C.org : "transparent", border: `2px solid ${st === "completed" ? C.grn : st === "in-progress" ? C.org : C.g300}`, cursor: "pointer" }}
                        onClick={() => toggleSom(task.n)}
                      >
                        {st === "completed" ? "✓" : st === "in-progress" ? "~" : ""}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <span style={{ fontWeight: 600, fontSize: 14 }}>{task.n}</span>
                          <span style={s.priTag(task.pri)}>{task.pri === "week1" ? "Week 1" : task.pri === "month1" ? "Month 1" : "Ongoing"}</span>
                        </div>
                        {task.note && <div style={{ fontSize: 12, color: C.g600, fontStyle: "italic" }}>📌 {task.note}</div>}
                        {task.link && <a href={task.link} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: C.blue }}>🔗 Open Resource →</a>}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* ══ CALENDAR TAB ══ */}
      {activeTab === "calendar" && (
        <div style={s.section}>
          <h2 style={s.h2}>📅 Training Calendar</h2>
          <div style={s.sub}>Visual overview of training schedule{selected ? ` for ${selected.name}` : " — select a trainee to see their schedule"}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "16px 0" }}>
            <button style={s.btn(C.g200, C.g700)} onClick={() => setCalMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))}>← Prev</button>
            <span style={{ fontWeight: 700, fontSize: 16 }}>{calMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
            <button style={s.btn(C.g200, C.g700)} onClick={() => setCalMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))}>Next →</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 8 }}>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
              <div key={d} style={{ textAlign: "center", fontSize: 12, fontWeight: 700, color: C.g500, padding: "4px 0" }}>{d}</div>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
            {calGrid.map((cell, i) => {
              if (!cell) return <div key={i} />;
              const isToday = cell.date.toDateString() === new Date().toDateString();
              const hasTasks = cell.tasks.length > 0;
              return (
                <div key={i} style={{ minHeight: 60, padding: 6, borderRadius: 6, background: isToday ? C.blue + "11" : hasTasks ? C.g50 : "transparent", border: `1px solid ${isToday ? C.blue : hasTasks ? C.g200 : "transparent"}` }}>
                  <div style={{ fontSize: 13, fontWeight: isToday ? 700 : 400, color: isToday ? C.blue : C.g700 }}>{cell.date.getDate()}</div>
                  {hasTasks && <div style={{ marginTop: 2 }}>
                    {cell.tasks.slice(0, 2).map((t, ti) => (
                      <div key={ti} style={{ fontSize: 10, color: C.g600, background: t.t === "Q" ? C.blue + "22" : t.t === "R" ? C.pur + "22" : C.org + "22", borderRadius: 3, padding: "1px 4px", marginBottom: 2, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{t.n}</div>
                    ))}
                    {cell.tasks.length > 2 && <div style={{ fontSize: 10, color: C.g500 }}>+{cell.tasks.length - 2} more</div>}
                  </div>}
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 12, color: C.g500 }}>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: C.blue + "22", borderRadius: 2, marginRight: 4 }} />Quiz</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: C.pur + "22", borderRadius: 2, marginRight: 4 }} />Reflection</span>
            <span><span style={{ display: "inline-block", width: 10, height: 10, background: C.org + "22", borderRadius: 2, marginRight: 4 }} />Meeting</span>
          </div>
        </div>
      )}

      {/* ══ EOD TAB ══ */}
      {activeTab === "eod" && (
        <div>
          <div style={s.section}>
            <h2 style={s.h2}>📧 EOD Email & SureView Generator</h2>
            <div style={s.sub}>Auto-generates daily outputs from today's task activity</div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>📧 End-of-Day Summary Email</h3>
            <div style={{ fontSize: 13, color: C.g500, marginBottom: 8 }}>Auto-built from tasks completed, quiz scores, and reflections written today</div>
            <div style={s.emailBox}>{eodEmail}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button style={s.btn(C.blue)} onClick={() => { navigator.clipboard.writeText(eodEmail); toast.success("Email copied!"); }}>📋 Copy Email</button>
              <button style={s.btn(C.g400)} onClick={() => window.print()}>🖨️ Print EOD</button>
              {selected && <button style={s.btn(C.red)} onClick={() => { if (confirm(`Reset all progress for ${selected.name}?`)) { setTaskProgress({}); toast.success("Progress reset!"); } }}>🔄 Reset Progress</button>}
            </div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>📝 SureView Service Entries</h3>
            <div style={{ fontSize: 13, color: C.g500, marginBottom: 8 }}>Pre-formatted SMS entries using correct naming conventions — paste directly into SureView</div>
            {selected ? (
              <div style={s.emailBox}>
                {`Service Title: Required Training - Others\nCategory: Required Training\nTopic: Others\nFacilitation: Live\nNotes: Training session for ${selected.name}`}
              </div>
            ) : <div style={{ color: C.g500, fontSize: 13 }}>Select a trainee first.</div>}
          </div>
        </div>
      )}

      {/* ══ COMPETENCY TAB ══ */}
      {activeTab === "competency" && (
        <div>
          <div style={s.section}>
            <h2 style={s.h2}>🎯 Competency Matrix & Readiness</h2>
            <div style={s.sub}>Skills proficiency per product area, practice assessment rubrics, and transition readiness</div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📊 Competency Matrix</h3>
            {!selected ? <div style={{ color: C.g500, fontSize: 13 }}>Select a trainee first.</div> : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
                {compMatrix.map(area => (
                  <div key={area.name} style={{ border: `1px solid ${C.g200}`, borderRadius: 8, padding: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 20 }}>{area.icon}</span>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>{area.name}</span>
                    </div>
                    <div style={{ ...s.pbar, marginBottom: 4 }}><div style={s.pfill(area.pct, area.pct >= 80 ? C.grn : area.pct >= 50 ? C.org : C.blue)} /></div>
                    <div style={{ fontSize: 12, color: C.g500 }}>{area.done}/{area.total} tasks • {area.pct}%</div>
                    <div style={{ fontSize: 11, color: C.g400, marginTop: 2 }}>Weeks: {area.weeks.join(", ")}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>🚀 Transition Readiness Score</h3>
            {!selected ? <div style={{ color: C.g500, fontSize: 13 }}>Select a trainee first.</div> : (
              <div>
                <div style={{ fontSize: 40, fontWeight: 700, color: stats.pct >= 80 ? C.grn : stats.pct >= 50 ? C.org : C.red }}>{stats.pct}%</div>
                <div style={{ fontSize: 14, color: C.g600, marginTop: 4 }}>
                  {stats.pct >= 80 ? "✅ Ready for transition to production" : stats.pct >= 50 ? "⚠️ On track — continue training" : "❌ Needs additional support"}
                </div>
                <div style={{ ...s.pbar, marginTop: 12 }}><div style={s.pfill(stats.pct, stats.pct >= 80 ? C.grn : stats.pct >= 50 ? C.org : C.red)} /></div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ REVIEW TAB ══ */}
      {activeTab === "review" && (
        <div style={s.section}>
          <h2 style={s.h2}>🔄 Spaced Repetition Review</h2>
          <div style={s.sub}>Previously completed quiz topics resurface at intervals to reinforce long-term retention</div>
          {!selected ? (
            <div style={{ textAlign: "center", padding: 40, color: C.g500 }}>Select a trainee first.</div>
          ) : (
            <div style={{ marginTop: 16 }}>
              {(() => {
                const completedQuizzes = getAllTasks().filter(({ week, day, idx, task }) => task.t === "Q" && taskProgress[`${week}-${day}-${idx}`] === "completed");
                if (completedQuizzes.length === 0) return <div style={{ textAlign: "center", padding: 40 }}><h3>✅ All caught up!</h3><div style={{ color: C.g500, fontSize: 14, marginTop: 8 }}>No topics due for review right now. Complete more quizzes to build your review queue.</div></div>;
                return completedQuizzes.map(({ week, day, idx, task }) => (
                  <div key={`${week}-${day}-${idx}`} style={{ border: `1px solid ${C.g200}`, borderRadius: 8, padding: 14, marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{task.n}</div>
                        <div style={{ fontSize: 12, color: C.g500 }}>Week {week} • Day {day} • {task.m} min</div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        {task.q && <button onClick={() => openQuiz(task.n)} style={s.btn(C.blue)}>{quizIdMap[task.n] ? "📝 Take Quiz" : "📝 Quiz (coming soon)"}</button>}
                        <button style={s.btn(C.grn)} onClick={() => { toggleTask(week, day, idx); toast.success("Marked as reviewed and saved!"); }}>✓ Reviewed</button>
                      </div>
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </div>
      )}

      {/* ══ NOTEBOOKS TAB ══ */}
      {activeTab === "notebooks" && (
        <div>
          <div style={s.section}>
            <h2 style={s.h2}>📓 NotebookLM Resources</h2>
            <div style={s.sub}>AI-powered study notebooks organized by role — click any notebook to open</div>
          </div>
          {[
            { title: "Analyst Notebooks", items: ANALYST_NOTEBOOKS, prefix: "a" },
            { title: "SOM Training Notebooks", items: SOM_NOTEBOOKS, prefix: "s" },
            { title: "All Roles", items: ALL_NOTEBOOKS, prefix: "b" },
          ].map(group => (
            <div key={group.title} style={s.section}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>{group.title}</h3>
              {group.items.map((nb, i) => {
                const key = `${group.prefix}_${i}`;
                const url = nbUrls[key] ?? "";
                return (
                  <div key={i} style={s.nbItem}>
                    <a href={url || "#"} target={url ? "_blank" : undefined} rel="noreferrer" style={{ ...s.nbLink, color: url ? C.blue : C.g400 }} onClick={e => { if (!url) e.preventDefault(); }}>
                      🔗 {nb}
                    </a>
                    <input style={s.nbInput} placeholder="Paste URL here..." value={url} onChange={e => setNbUrls(prev => ({ ...prev, [key]: e.target.value }))} />
                  </div>
                );
              })}
            </div>
          ))}
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Custom Notebooks</h3>
            <div style={{ fontSize: 13, color: C.g500, marginBottom: 12 }}>Add additional notebooks below</div>
            {customNbs.map((nb, i) => (
              <div key={i} style={s.nbItem}>
                <a href={nb.url || "#"} target={nb.url ? "_blank" : undefined} rel="noreferrer" style={{ ...s.nbLink, color: nb.url ? C.blue : C.g400 }}>🔗 {nb.name}</a>
                <span style={{ fontSize: 12, color: C.g500 }}>{nb.url || "No URL"}</span>
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <input style={{ ...s.input, flex: 1, minWidth: 150 }} placeholder="Notebook name" value={nbName} onChange={e => setNbName(e.target.value)} />
              <input style={{ ...s.input, flex: 2, minWidth: 250 }} placeholder="https://notebooklm.google.com/..." value={nbUrl} onChange={e => setNbUrl(e.target.value)} />
              <button style={s.btn(C.blue)} onClick={() => { if (!nbName) { toast.error("Name required"); return; } setCustomNbs(prev => [...prev, { name: nbName, url: nbUrl }]); setNbName(""); setNbUrl(""); toast.success("Notebook added!"); }}>+ Add</button>
            </div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>AI Assistant AI Assistant</h3>
            <div style={{ padding: 20, textAlign: "center" }}>
              <a href="#" target="_blank" rel="noreferrer" style={{ ...s.btn(C.pur), textDecoration: "none", fontSize: 16, padding: "14px 32px" }}>Open AI Assistant</a>
              <p style={{ fontSize: 12, color: C.g600, marginTop: 8 }}>Use AI Assistant for EOD reflections, research questions, and training support</p>
            </div>
          </div>
        </div>
      )}

      {/* ══ STAKEHOLDER TAB ══ */}
      {activeTab === "stakeholder" && (
        <div>
          <div style={s.section}>
            <h2 style={s.h2}>👔 Stakeholder Dashboard</h2>
            <div style={s.sub}>Cross-trainee analytics, at-risk alerts, and weekly reporting</div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>👥 All Trainees</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
              {hires.map(h => (
                <div key={h.id} style={s.cohortCard}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{h.name}</div>
                  <div style={{ fontSize: 12, color: C.g500, marginBottom: 6 }}>{h.region ?? "—"} • Week {h.currentWeek ?? 1}</div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={s.badge(h.status === "completed" ? C.grn : h.status === "on_hold" ? C.org : C.blue)}>{h.status ?? "active"}</span>
                    <span style={{ fontSize: 12, color: C.g500 }}>{h.coordinator ?? "—"}</span>
                  </div>
                </div>
              ))}
              {hires.length === 0 && <div style={{ gridColumn: "1/-1", textAlign: "center", padding: 20, color: C.g500 }}>No trainees yet.</div>}
            </div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📈 Program Analytics</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
              {[
                { title: "Trainees", val: cohortStats.total, color: C.blue },
                { title: "Active", val: cohortStats.active, color: C.grn },
                { title: "Completed", val: cohortStats.completed, color: C.pur },
                { title: "At-Risk", val: 0, color: C.red },
              ].map(stat => (
                <div key={stat.title} style={s.analCard}>
                  <div style={{ fontSize: 12, color: C.g500, marginBottom: 4 }}>{stat.title}</div>
                  <div style={{ fontSize: 32, fontWeight: 700, color: stat.color }}>{stat.val}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>📧 Weekly Stakeholder Report</h3>
            <div style={{ fontSize: 13, color: C.g500, marginBottom: 8 }}>Auto-generated summary for stakeholders — copy and send</div>
            <div style={s.emailBox}>
              {`Subject: Weekly Training Report — ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}\n\nTotal Trainees: ${cohortStats.total}\nActive: ${cohortStats.active}\nCompleted: ${cohortStats.completed}\n\nTrainees:\n${hires.map(h => `• ${h.name} — ${h.region ?? "—"} — Week ${h.currentWeek ?? 1} — ${h.status ?? "active"}`).join("\n")}\n\nGenerated by Onboarding Portal`}
            </div>
            <button style={{ ...s.btn(C.blue), marginTop: 8 }} onClick={() => { const reportText = `Subject: Weekly Training Report — ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}\n\nTotal Trainees: ${cohortStats.total}\nActive: ${cohortStats.active}\nCompleted: ${cohortStats.completed}\n\nTrainees:\n${hires.map((h: any) => `• ${h.name} — ${h.region ?? "—"} — Week ${h.currentWeek ?? 1} — ${h.status ?? "active"}`).join("\n")}\n\nGenerated by Onboarding Portal`; navigator.clipboard.writeText(reportText).then(() => toast.success("Report copied to clipboard!")).catch(() => toast.error("Copy failed — please select and copy manually")); }}>📋 Copy Report</button>
          </div>
        </div>
      )}

      {/* ══ HELP TAB ══ */}
      {activeTab === "help" && (
        <div>
          <div style={s.section}>
            <h2 style={s.h2}>❓ Help — How to Use This Portal</h2>
            <div style={s.sub}>Complete guide for T&D Coordinators, Trainers, and New Hires</div>
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>🚀 Quick Start (5 Steps)</h3>
            {[
              ["1. Add a Trainee", "Go to the Manage tab → click 'Add Trainee' → fill in name, start date, region, and coordinator."],
              ["2. Select a Trainee", "Use the dropdown in the header bar to switch between trainees at any time."],
              ["3. Track Training Progress", "Go to the Training tab → check off tasks as they are completed each day."],
              ["4. Generate EOD Email", "Go to the EOD tab → copy the auto-generated email and send to the coordinator."],
              ["5. Monitor via Stakeholder View", "Go to the Stakeholder tab to see all trainees, analytics, and generate weekly reports."],
            ].map(([title, desc]) => (
              <div key={title} style={{ padding: "12px 0", borderBottom: `1px solid ${C.g100}` }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{title}</div>
                <div style={{ fontSize: 13, color: C.g600 }}>{desc}</div>
              </div>
            ))}
          </div>
          <div style={s.section}>
            <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>📚 Tab Guide</h3>
            {TABS.map(tab => (
              <div key={tab.id} style={{ padding: "10px 0", borderBottom: `1px solid ${C.g100}` }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{tab.label}</div>
                <div style={{ fontSize: 13, color: C.g600 }}>
                  {tab.id === "manage" && "Add and manage trainees. View roster with status, region, and coordinator."}
                  {tab.id === "training" && "13-week daily task checklist. Check off tasks as completed. View progress bars per week."}
                  {tab.id === "som" && "SOM/LOD training checklist with priority filters (Week 1, Month 1, Ongoing) and sign-off workflow."}
                  {tab.id === "calendar" && "Visual calendar showing training tasks mapped to actual dates based on start date."}
                  {tab.id === "eod" && "Auto-generates EOD email and SureView entries from today's completed tasks."}
                  {tab.id === "competency" && "Competency matrix showing proficiency per product area and transition readiness score."}
                  {tab.id === "review" && "Spaced repetition review queue for completed quiz topics."}
                  {tab.id === "notebooks" && "NotebookLM links organized by role. Paste URLs to activate links."}
                  {tab.id === "stakeholder" && "Cross-trainee analytics, at-risk alerts, and weekly stakeholder report generator."}
                  {tab.id === "help" && "This help guide."}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Quiz Modal */}
      <QuizModal
        quizId={activeQuizId}
        open={quizModalOpen}
        onClose={() => { setQuizModalOpen(false); setActiveQuizId(null); }}
        onComplete={(passed, percentage) => {
          if (passed) toast.success(`Quiz passed with ${percentage}%!`);
          else toast.info(`Quiz scored ${percentage}%. Review the feedback and try again.`);
        }}
      />
    </div>
  );
}
