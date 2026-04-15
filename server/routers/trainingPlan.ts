/**
 * trainingPlan.ts
 * Backend router for automated training plan generation.
 * Supports 4/8/12 week templates with progressive lifecycle:
 * Learn → Practice → Work → Audit → Review → Sign-off
 * Each day: 9:00-17:00 (8hrs), 13:00-14:00 (1hr break)
 */

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc.js";
import { getDb } from "../db.js";
import { trainingPlans, trainingPlanDays, sops } from "../../drizzle/schema.js";
import { eq, and, inArray, desc, isNull } from "drizzle-orm";

// Available tool keys that map to SOPs — dynamically loaded from DB at runtime
// This static list is kept as a type reference and fallback
const TOOL_KEYS = [
  // Reports
  "orp", "orp_guide", "ddrs_individual", "ddrs_entity", "ddrs_affiliations", "ddrs_human_rights",
  "ddrs_legacy", "ir", "ir_writing_standards", "ra", "fcr", "crypto_report", "crypto_report_legacy",
  "online_risk_profile", "automated_report_builder", "report_export", "report_template_engine",
  "reports_dashboard", "monthly_report_pipeline", "weekly_report_pipeline", "recap",
  // Compliance
  "compliance_vault", "compliance_calendar", "soc2", "dora", "mca_rcsa", "gdpr_breach",
  "gdpr_dpia", "gdpr_compliance", "gdpr_compliance_gate", "gdpr_dashboard", "pii_removal",
  "audit_frameworks", "iso_27009", "iso_audit_tracker", "data_classification", "identity_governance",
  "regulatory_monitor",
  // Intelligence
  "razor", "razor_analyst_guide", "country_risk", "country_risk_register", "entity_register",
  "entity_register_legacy", "entity_graph", "exec_intel", "exec_summary", "exec_summary_dashboard",
  "watchlist", "stream_view", "location_monitor", "saved_snapshots", "intel_hub_overview",
  "intel_hub_location", "intel_hub_alerts",
  // Investigations
  "case_management", "case_management_system", "case_intake_triage", "case_workflow",
  "fincrime", "crypto_investigations", "financial_investigations", "hr_investigations",
  "supply_chain", "background_investigations", "digital_forensics", "osint_automation",
  "video_review", "kyc_aml",
  // Monitoring
  "intel_monitoring", "intel_collection", "subject_monitoring", "monitoring_searches",
  "monitoring_sources", "notification_rules", "periodic_reviews", "detection_engine",
  "threat_intel_feed",
  // Administration
  "admin_console", "tenant_admin", "domain_management", "mcp_security", "system_health",
  "api_keys", "job_monitor", "security_log", "bulk_upload", "workspace_integrations",
  "activity_log", "notifications",
  // Analyst Operations
  "analyst_routines", "analyst_queue", "analyst_schedules", "analyst_workflow",
  "manager_approval", "review_workflow", "search_builder", "workflow_stages",
  // Team Management
  "hours", "hours_capacity", "scorecard", "scorecard_dashboard", "scorecard_metrics_guide",
  "cost_scorecard", "team_analytics", "jml_tracker", "schedule_pto_guide", "projects",
  // AI & Automation
  "ai_assistant", "agentic_pipeline", "ai_governance", "custom_dashboard",
  // Training & Development
  "training_development", "writing_style", "lms", "sop_bot", "platform_overview", "global_search",
  // Service Management
  "service_requests", "service_request_portal", "requester_portal", "stakeholder_portal",
] as const;

// Core SOPs that every trainee should get (foundational)
const CORE_TOOL_KEYS = ["analyst_routines", "writing_style", "case_management", "platform_overview"];

// Region timezone offsets for display
const REGION_TIMEZONES: Record<string, { label: string; tz: string; offset: number }> = {
  "emea": { label: "EMEA (London)", tz: "Europe/London", offset: 0 },
  "apac": { label: "APAC (Singapore)", tz: "Asia/Singapore", offset: 8 },
  "amer": { label: "Americas (New York)", tz: "America/New_York", offset: -5 },
  "latam": { label: "LATAM (São Paulo)", tz: "America/Sao_Paulo", offset: -3 },
};

// Pre-built template definitions
const PLAN_TEMPLATES: Record<string, {
  label: string;
  weeks: number;
  days: number;
  roleLevel: string;
  description: string;
  phases: { name: string; weeks: [number, number]; focus: string }[];
}> = {
  "4_week_analyst": {
    label: "4-Week Analyst",
    weeks: 4,
    days: 20,
    roleLevel: "analyst",
    description: "Standard analyst onboarding. Covers core SOPs, report writing, and basic tools.",
    phases: [
      { name: "Foundation", weeks: [1, 1], focus: "SOP reading + platform orientation" },
      { name: "Guided Practice", weeks: [2, 2], focus: "Practice reports with trainer support" },
      { name: "Independent Work", weeks: [3, 3], focus: "Independent reports + trainer audit" },
      { name: "Assessment", weeks: [4, 4], focus: "Final assessment + competency sign-off" },
    ],
  },
  "8_week_senior": {
    label: "8-Week Senior Analyst",
    weeks: 8,
    days: 40,
    roleLevel: "senior_analyst",
    description: "Senior analyst programme. All report types, advanced tools, quality review training.",
    phases: [
      { name: "Foundation", weeks: [1, 2], focus: "Core SOPs + platform mastery" },
      { name: "Guided Practice", weeks: [3, 4], focus: "Practice all report types with trainer" },
      { name: "Independent Work", weeks: [5, 6], focus: "Independent work + quality audits" },
      { name: "Advanced & Review", weeks: [7, 8], focus: "Advanced tools + reviewer training + sign-off" },
    ],
  },
  "12_week_lead": {
    label: "12-Week Lead / Supervisor",
    weeks: 12,
    days: 60,
    roleLevel: "lead",
    description: "Lead/supervisor programme. Full tool suite, review/audit skills, team management.",
    phases: [
      { name: "Foundation", weeks: [1, 2], focus: "Core SOPs + platform mastery" },
      { name: "Report Mastery", weeks: [3, 4], focus: "All report types with guided practice" },
      { name: "Independent Delivery", weeks: [5, 6], focus: "Independent work + quality audits" },
      { name: "Review Skills", weeks: [7, 8], focus: "Learn to review/audit others' work" },
      { name: "Team Management", weeks: [9, 10], focus: "Case management, workload, scheduling" },
      { name: "Assessment & Sign-off", weeks: [11, 12], focus: "Final assessments + competency sign-off" },
    ],
  },
};

interface ScheduleBlock {
  startTime: string;
  endTime: string;
  duration: number;
  type: "training" | "break" | "briefing" | "practice" | "audit" | "review" | "assessment" | "independent_work";
  title: string;
  sopId: number | null;
  sopTitle: string | null;
  description: string;
  completed: boolean;
  signedOff?: boolean;
  signedOffBy?: string | null;
  assignedTo?: "trainee" | "trainer" | "supervisor";
}

function addMinutes(timeStr: string, mins: number): string {
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + mins;
  const newH = Math.floor(total / 60);
  const newM = total % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function getDayLabel(dayNumber: number, date: Date): string {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${days[date.getUTCDay()]} — Day ${dayNumber}`;
}

function getWeekNumber(dayNumber: number): number {
  return Math.ceil(dayNumber / 5);
}

/**
 * Determine the phase for a given day based on template
 */
function getPhaseForDay(dayNumber: number, templateKey: string): { name: string; focus: string } {
  const template = PLAN_TEMPLATES[templateKey];
  if (!template) return { name: "Training", focus: "General training" };
  const weekNum = getWeekNumber(dayNumber);
  for (const phase of template.phases) {
    if (weekNum >= phase.weeks[0] && weekNum <= phase.weeks[1]) {
      return { name: phase.name, focus: phase.focus };
    }
  }
  return { name: "Training", focus: "General training" };
}

/**
 * Auto-generate a multi-week training schedule with progressive lifecycle.
 * 
 * Phase structure:
 * - Foundation: SOP reading + orientation
 * - Guided Practice: Practice reports with trainer support
 * - Independent Work: Complete reports independently + trainer audits
 * - Review Skills: Learn to review/audit (lead track)
 * - Assessment: Final competency checks + sign-off
 * 
 * Weekly structure:
 * - Monday: SOP/training blocks
 * - Tuesday-Thursday: Practice/work blocks
 * - Friday: Weekly review session (PM) + audit of week's work
 */
function generateSchedule(
  sopList: { id: number; title: string; toolKey: string | null; estimatedMinutes: number }[],
  totalDays: number,
  startDate: Date,
  templateKey: string,
): { dayNumber: number; date: Date; dayLabel: string; weekNumber: number; phase: string; blocks: ScheduleBlock[] }[] {
  const schedule: { dayNumber: number; date: Date; dayLabel: string; weekNumber: number; phase: string; blocks: ScheduleBlock[] }[] = [];

  // Separate core SOPs from tool-specific SOPs
  const coreSops = sopList.filter(s => CORE_TOOL_KEYS.includes(s.toolKey || ""));
  const toolSops = sopList.filter(s => !CORE_TOOL_KEYS.includes(s.toolKey || ""));

  // Build a queue of all SOP items to schedule
  const sopQueue: typeof sopList = [...coreSops, ...toolSops];
  let sopIdx = 0;

  // Track which SOPs have been read (for practice/work blocks)
  const readSopIds: number[] = [];

  for (let day = 1; day <= totalDays; day++) {
    const dayDate = new Date(startDate);
    // Skip weekends
    let daysToAdd = day - 1;
    const tempDate = new Date(startDate);
    let addedDays = 0;
    while (addedDays < daysToAdd) {
      tempDate.setUTCDate(tempDate.getUTCDate() + 1);
      if (tempDate.getUTCDay() !== 0 && tempDate.getUTCDay() !== 6) {
        addedDays++;
      }
    }
    dayDate.setTime(tempDate.getTime());

    const weekNum = getWeekNumber(day);
    const dayOfWeek = ((day - 1) % 5) + 1; // 1=Mon, 5=Fri
    const phase = getPhaseForDay(day, templateKey);
    const blocks: ScheduleBlock[] = [];

    // === MORNING BRIEFING ===
    if (day === 1) {
      blocks.push({
        startTime: "09:00", endTime: "09:45", duration: 45,
        type: "briefing", title: "Welcome & Orientation Briefing",
        sopId: null, sopTitle: null, assignedTo: "trainer",
        description: "Introduction to TriveraCore platform, team structure, and training plan overview. Meet your trainer, review the full training schedule, and set expectations for the programme.",
        completed: false,
      });
    } else if (dayOfWeek === 1) {
      // Monday: weekly kick-off
      blocks.push({
        startTime: "09:00", endTime: "09:30", duration: 30,
        type: "briefing", title: `Week ${weekNum} Kick-off`,
        sopId: null, sopTitle: null, assignedTo: "trainer",
        description: `Review Week ${weekNum} objectives (${phase.name}: ${phase.focus}). Discuss targets, address questions from previous week, and outline this week's deliverables.`,
        completed: false,
      });
    } else {
      blocks.push({
        startTime: "09:00", endTime: "09:15", duration: 15,
        type: "briefing", title: "Morning Check-in",
        sopId: null, sopTitle: null, assignedTo: "trainer",
        description: "Review previous day's progress, address questions, and outline today's objectives.",
        completed: false,
      });
    }

    // === DETERMINE DAY TYPE BASED ON PHASE ===
    const morningStart = day === 1 ? "09:45" : (dayOfWeek === 1 ? "09:30" : "09:15");
    const morningEnd = "13:00";
    const afternoonStart = "14:00";
    let afternoonEnd = "17:00";

    // Friday afternoon: always reserve time for weekly review + audit
    const isFriday = dayOfWeek === 5;
    if (isFriday) {
      afternoonEnd = "15:00"; // Reserve 15:00-17:00 for review + audit
    }

    // === FILL MORNING BLOCKS ===
    let currentTime = morningStart;

    if (phase.name === "Foundation" || phase.name === "Report Mastery") {
      // SOP reading blocks
      while (currentTime < morningEnd && sopIdx < sopQueue.length) {
        const sop = sopQueue[sopIdx];
        const availableMins = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
        const sopMins = Math.min(sop.estimatedMinutes || 60, availableMins);
        if (sopMins < 15) break;

        const endTime = addMinutes(currentTime, sopMins);
        blocks.push({
          startTime: currentTime, endTime, duration: sopMins,
          type: "training",
          title: sop.title.replace(/ — Standard Operating Procedure.*/, "").replace(/ — Working Instruction.*/, "").replace(/ — Guide.*/, ""),
          sopId: sop.id, sopTitle: sop.title, assignedTo: "trainee",
          description: `Study and complete: ${sop.title}. Read the SOP/WI, follow the step-by-step procedures, and familiarise yourself with the platform module.`,
          completed: false,
        });
        currentTime = endTime;
        readSopIds.push(sop.id);

        if (sopMins >= (sop.estimatedMinutes || 60)) {
          sopIdx++;
        } else {
          sopQueue[sopIdx] = { ...sop, estimatedMinutes: (sop.estimatedMinutes || 60) - sopMins };
        }
      }

      // If SOPs exhausted, fill with guided practice
      if (currentTime < morningEnd) {
        const remaining = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
        if (remaining >= 15) {
          blocks.push({
            startTime: currentTime, endTime: morningEnd, duration: remaining,
            type: "practice", title: "Guided Practice — Platform Exploration",
            sopId: null, sopTitle: null, assignedTo: "trainee",
            description: "Practice using the platform tools covered so far. Navigate the modules, create test entries, and ask your trainer questions.",
            completed: false,
          });
        }
      }
    } else if (phase.name === "Guided Practice") {
      // Practice blocks with trainer support
      const practiceTime = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
      if (practiceTime >= 15) {
        const practiceSop = readSopIds.length > 0 ? sopList.find(s => s.id === readSopIds[(day - 1) % readSopIds.length]) : null;
        blocks.push({
          startTime: currentTime, endTime: morningEnd, duration: practiceTime,
          type: "practice",
          title: practiceSop ? `Practice: ${practiceSop.title.replace(/ — .*/, "")}` : "Guided Practice Session",
          sopId: practiceSop?.id || null, sopTitle: practiceSop?.title || null, assignedTo: "trainee",
          description: practiceSop
            ? `Complete a practice ${practiceSop.title.replace(/ — .*/, "")} report with trainer support. Follow the SOP step-by-step and submit for trainer review.`
            : "Practice using the platform tools covered so far. Work through sample cases and reports with trainer support.",
          completed: false,
        });
      }
    } else if (phase.name === "Independent Work" || phase.name === "Independent Delivery") {
      // Independent work blocks
      const workTime = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
      if (workTime >= 15) {
        const workSop = readSopIds.length > 0 ? sopList.find(s => s.id === readSopIds[(day - 1) % readSopIds.length]) : null;
        blocks.push({
          startTime: currentTime, endTime: morningEnd, duration: workTime,
          type: "independent_work",
          title: workSop ? `Independent: ${workSop.title.replace(/ — .*/, "")}` : "Independent Work",
          sopId: workSop?.id || null, sopTitle: workSop?.title || null, assignedTo: "trainee",
          description: workSop
            ? `Complete an independent ${workSop.title.replace(/ — .*/, "")} report without trainer assistance. Submit for quality audit when complete.`
            : "Complete assigned reports independently. Submit all work for quality audit.",
          completed: false,
        });
      }
    } else if (phase.name === "Review Skills") {
      // Learn to review others' work
      const reviewTime = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
      if (reviewTime >= 15) {
        blocks.push({
          startTime: currentTime, endTime: morningEnd, duration: reviewTime,
          type: "training", title: "Review & Audit Skills Training",
          sopId: null, sopTitle: null, assignedTo: "trainee",
          description: "Learn the quality review process: how to audit reports, check OSINT sources, verify findings, and provide constructive feedback. Shadow your supervisor during live reviews.",
          completed: false,
        });
      }
    } else if (phase.name === "Team Management") {
      const mgmtTime = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
      if (mgmtTime >= 15) {
        blocks.push({
          startTime: currentTime, endTime: morningEnd, duration: mgmtTime,
          type: "training", title: "Team Management & Operations",
          sopId: null, sopTitle: null, assignedTo: "trainee",
          description: "Learn case management, workload distribution, scheduling, SLA monitoring, and team performance tracking. Practice using the CMS admin tools.",
          completed: false,
        });
      }
    } else if (phase.name === "Assessment" || phase.name === "Assessment & Sign-off") {
      // Assessment blocks
      const assessTime = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
      if (assessTime >= 15) {
        blocks.push({
          startTime: currentTime, endTime: morningEnd, duration: assessTime,
          type: "assessment", title: "Competency Assessment",
          sopId: null, sopTitle: null, assignedTo: "trainee",
          description: "Complete the competency assessment for all covered modules. Demonstrate proficiency in report writing, tool usage, and platform navigation.",
          completed: false, signedOff: false, signedOffBy: null,
        });
      }
    } else {
      // Fallback: continue with SOP reading or practice
      while (currentTime < morningEnd && sopIdx < sopQueue.length) {
        const sop = sopQueue[sopIdx];
        const availableMins = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
        const sopMins = Math.min(sop.estimatedMinutes || 60, availableMins);
        if (sopMins < 15) break;
        const endTime = addMinutes(currentTime, sopMins);
        blocks.push({
          startTime: currentTime, endTime, duration: sopMins,
          type: "training",
          title: sop.title.replace(/ — Standard Operating Procedure.*/, "").replace(/ — Working Instruction.*/, "").replace(/ — Guide.*/, ""),
          sopId: sop.id, sopTitle: sop.title, assignedTo: "trainee",
          description: `Study and complete: ${sop.title}.`,
          completed: false,
        });
        currentTime = endTime;
        readSopIds.push(sop.id);
        if (sopMins >= (sop.estimatedMinutes || 60)) { sopIdx++; } else {
          sopQueue[sopIdx] = { ...sop, estimatedMinutes: (sop.estimatedMinutes || 60) - sopMins };
        }
      }
    }

    // === LUNCH BREAK ===
    blocks.push({
      startTime: "13:00", endTime: "14:00", duration: 60,
      type: "break", title: "Lunch Break",
      sopId: null, sopTitle: null, assignedTo: "trainee",
      description: "One hour lunch break.",
      completed: false,
    });

    // === AFTERNOON BLOCKS ===
    currentTime = afternoonStart;

    if (phase.name === "Foundation" || phase.name === "Report Mastery") {
      // Afternoon: continue SOP reading or guided practice
      while (currentTime < afternoonEnd && sopIdx < sopQueue.length) {
        const sop = sopQueue[sopIdx];
        const availableMins = timeToMinutes(afternoonEnd) - timeToMinutes(currentTime);
        const sopMins = Math.min(sop.estimatedMinutes || 60, availableMins);
        if (sopMins < 15) break;
        const endTime = addMinutes(currentTime, sopMins);
        blocks.push({
          startTime: currentTime, endTime, duration: sopMins,
          type: "training",
          title: sop.title.replace(/ — Standard Operating Procedure.*/, "").replace(/ — Working Instruction.*/, "").replace(/ — Guide.*/, ""),
          sopId: sop.id, sopTitle: sop.title, assignedTo: "trainee",
          description: `Study and complete: ${sop.title}. Read the SOP/WI, follow the step-by-step procedures, and practice in the platform.`,
          completed: false,
        });
        currentTime = endTime;
        readSopIds.push(sop.id);
        if (sopMins >= (sop.estimatedMinutes || 60)) { sopIdx++; } else {
          sopQueue[sopIdx] = { ...sop, estimatedMinutes: (sop.estimatedMinutes || 60) - sopMins };
        }
      }
      // Fill remaining with practice
      if (currentTime < afternoonEnd) {
        const remaining = timeToMinutes(afternoonEnd) - timeToMinutes(currentTime);
        if (remaining >= 15) {
          blocks.push({
            startTime: currentTime, endTime: afternoonEnd, duration: remaining,
            type: "practice", title: "Guided Practice Session",
            sopId: null, sopTitle: null, assignedTo: "trainee",
            description: "Practice using the platform tools covered so far. Work through sample cases and reports with trainer support.",
            completed: false,
          });
        }
      }
    } else if (phase.name === "Guided Practice") {
      // Afternoon: more practice + trainer walkthrough
      const practiceTime = timeToMinutes(afternoonEnd) - timeToMinutes(currentTime);
      if (practiceTime >= 15) {
        blocks.push({
          startTime: currentTime, endTime: afternoonEnd, duration: practiceTime,
          type: "practice", title: "Trainer-Led Practice & Walkthrough",
          sopId: null, sopTitle: null, assignedTo: "trainee",
          description: "Continue practice sessions with trainer guidance. Complete sample reports, review output together, and receive real-time feedback on quality and process adherence.",
          completed: false,
        });
      }
    } else if (phase.name === "Independent Work" || phase.name === "Independent Delivery") {
      // Afternoon: independent work + audit block
      const workEnd = addMinutes(afternoonStart, timeToMinutes(afternoonEnd) - timeToMinutes(afternoonStart) - 45);
      const workTime = timeToMinutes(workEnd) - timeToMinutes(currentTime);
      if (workTime >= 15) {
        blocks.push({
          startTime: currentTime, endTime: workEnd, duration: workTime,
          type: "independent_work", title: "Independent Report Completion",
          sopId: null, sopTitle: null, assignedTo: "trainee",
          description: "Continue independent report work. Complete assigned reports and submit for quality audit.",
          completed: false,
        });
      }
      // Daily audit block (trainer reviews trainee's work)
      if (!isFriday) {
        blocks.push({
          startTime: workEnd, endTime: afternoonEnd, duration: 45,
          type: "audit", title: "Quality Audit — Trainer Review",
          sopId: null, sopTitle: null, assignedTo: "trainer",
          description: "Trainer reviews trainee's completed work against the quality checklist. Check OSINT source coverage, writing quality, risk assessment accuracy, and SOP compliance. Provide written feedback.",
          completed: false, signedOff: false, signedOffBy: null,
        });
      }
    } else if (phase.name === "Review Skills") {
      const reviewEnd = addMinutes(afternoonStart, 90);
      blocks.push({
        startTime: currentTime, endTime: reviewEnd, duration: 90,
        type: "practice", title: "Practice: Peer Review Exercise",
        sopId: null, sopTitle: null, assignedTo: "trainee",
        description: "Review sample reports using the quality checklist. Identify gaps, suggest improvements, and write review feedback. Compare your review with the trainer's review.",
        completed: false,
      });
      blocks.push({
        startTime: reviewEnd, endTime: afternoonEnd, duration: timeToMinutes(afternoonEnd) - timeToMinutes(reviewEnd),
        type: "audit", title: "Trainer Audit of Review Quality",
        sopId: null, sopTitle: null, assignedTo: "trainer",
        description: "Trainer evaluates the trainee's review quality. Assess whether they identified the correct gaps, provided constructive feedback, and followed the review process.",
        completed: false, signedOff: false, signedOffBy: null,
      });
    } else if (phase.name === "Team Management") {
      blocks.push({
        startTime: currentTime, endTime: afternoonEnd, duration: timeToMinutes(afternoonEnd) - timeToMinutes(currentTime),
        type: "practice", title: "CMS & Operations Practice",
        sopId: null, sopTitle: null, assignedTo: "trainee",
        description: "Practice case management operations: create cases, assign analysts, manage SLAs, generate weekly recaps, and review team workload distribution.",
        completed: false,
      });
    } else if (phase.name === "Assessment" || phase.name === "Assessment & Sign-off") {
      // Assessment afternoon: supervisor review + sign-off
      const assessEnd = addMinutes(afternoonStart, 90);
      blocks.push({
        startTime: currentTime, endTime: assessEnd, duration: 90,
        type: "assessment", title: "Practical Assessment — Live Report",
        sopId: null, sopTitle: null, assignedTo: "trainee",
        description: "Complete a timed live report under assessment conditions. Demonstrate end-to-end competency from case intake to report delivery.",
        completed: false, signedOff: false, signedOffBy: null,
      });
      blocks.push({
        startTime: assessEnd, endTime: afternoonEnd, duration: timeToMinutes(afternoonEnd) - timeToMinutes(assessEnd),
        type: "review", title: "Supervisor Sign-off & Feedback",
        sopId: null, sopTitle: null, assignedTo: "supervisor",
        description: "Supervisor reviews all assessment results, provides final feedback, and signs off on competency for each module. Discuss development areas and next steps.",
        completed: false, signedOff: false, signedOffBy: null,
      });
    } else {
      // Fallback
      const remaining = timeToMinutes(afternoonEnd) - timeToMinutes(currentTime);
      if (remaining >= 15) {
        blocks.push({
          startTime: currentTime, endTime: afternoonEnd, duration: remaining,
          type: "practice", title: "Practice Session",
          sopId: null, sopTitle: null, assignedTo: "trainee",
          description: "Continue practicing with platform tools and completing assigned work.",
          completed: false,
        });
      }
    }

    // === FRIDAY AFTERNOON: WEEKLY REVIEW + AUDIT ===
    if (isFriday) {
      blocks.push({
        startTime: "15:00", endTime: "15:45", duration: 45,
        type: "audit", title: `Week ${weekNum} Quality Audit`,
        sopId: null, sopTitle: null, assignedTo: "trainer",
        description: `Trainer conducts a comprehensive quality audit of all work completed during Week ${weekNum}. Review all submitted reports, check SOP compliance, verify OSINT coverage, and assess writing quality. Document findings and areas for improvement.`,
        completed: false, signedOff: false, signedOffBy: null,
      });
      blocks.push({
        startTime: "15:45", endTime: "16:30", duration: 45,
        type: "review", title: `Week ${weekNum} Review — 1:1 with Supervisor`,
        sopId: null, sopTitle: null, assignedTo: "supervisor",
        description: `Weekly 1:1 review session. Discuss Week ${weekNum} progress, audit findings, areas of strength, and development needs. Set objectives for next week. Review overall training plan progress.`,
        completed: false,
      });
      blocks.push({
        startTime: "16:30", endTime: "17:00", duration: 30,
        type: "briefing", title: "Week Wrap-up & Self-Reflection",
        sopId: null, sopTitle: null, assignedTo: "trainee",
        description: "Complete the weekly self-reflection form. Note what went well, what was challenging, and what you want to focus on next week. Update your training log.",
        completed: false,
      });
    }

    // === LAST DAY: FINAL ASSESSMENT + SIGN-OFF ===
    if (day === totalDays && phase.name !== "Assessment" && phase.name !== "Assessment & Sign-off") {
      // Replace last afternoon block with assessment
      const lastNonBreak = blocks.findIndex(b => b.startTime === afternoonStart || (timeToMinutes(b.startTime) >= timeToMinutes(afternoonStart) && b.type !== "break"));
      if (lastNonBreak >= 0) {
        blocks.splice(lastNonBreak, blocks.length - lastNonBreak);
      }
      blocks.push({
        startTime: "14:00", endTime: "15:30", duration: 90,
        type: "assessment", title: "Final Competency Assessment",
        sopId: null, sopTitle: null, assignedTo: "trainee",
        description: "Complete the final competency assessment covering all trained modules. Demonstrate proficiency in report writing, platform navigation, and operational procedures.",
        completed: false, signedOff: false, signedOffBy: null,
      });
      blocks.push({
        startTime: "15:30", endTime: "16:30", duration: 60,
        type: "review", title: "Final Review & Competency Sign-off",
        sopId: null, sopTitle: null, assignedTo: "supervisor",
        description: "Supervisor conducts final review of all training progress. Sign off on each module competency (Competent / Not Yet Competent). Discuss post-training development plan and ongoing support.",
        completed: false, signedOff: false, signedOffBy: null,
      });
      blocks.push({
        startTime: "16:30", endTime: "17:00", duration: 30,
        type: "briefing", title: "Training Completion & Handover",
        sopId: null, sopTitle: null, assignedTo: "trainer",
        description: "Formal training completion. Hand over to operational team, set up ongoing mentoring schedule, and celebrate the achievement.",
        completed: false,
      });
    }

    schedule.push({
      dayNumber: day,
      date: dayDate,
      dayLabel: getDayLabel(day, dayDate),
      weekNumber: weekNum,
      phase: phase.name,
      blocks,
    });
  }

  return schedule;
}

export const trainingPlanRouter = router({
  /** List all training plans */
  list: protectedProcedure.query(async () => {
    const db = await getDb();
    return db.select().from(trainingPlans).orderBy(desc(trainingPlans.createdAt));
  }),

  /** Get a single training plan with its days */
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      const [plan] = await db.select().from(trainingPlans).where(eq(trainingPlans.id, input.id));
      if (!plan) return null;
      const days = await db.select().from(trainingPlanDays)
        .where(eq(trainingPlanDays.planId, input.id))
        .orderBy(trainingPlanDays.dayNumber);
      return { ...plan, days };
    }),

  /** Get available tool keys with their SOP counts */
  getAvailableTools: protectedProcedure.query(async () => {
    const db = await getDb();
    const allSops = await db.select({
      toolKey: sops.toolKey,
      title: sops.title,
      category: sops.category,
      estimatedMinutes: sops.estimatedMinutes,
    }).from(sops).where(isNull(sops.deletedAt));

    const toolMap = new Map<string, { count: number; totalMinutes: number; titles: string[]; category: string }>();
    for (const s of allSops) {
      if (!s.toolKey) continue;
      const existing = toolMap.get(s.toolKey) || { count: 0, totalMinutes: 0, titles: [] as string[], category: s.category || "General" };
      existing.count++;
      existing.totalMinutes += s.estimatedMinutes || 60;
      existing.titles.push(s.title as string);
      toolMap.set(s.toolKey, existing);
    }

    return Array.from(toolMap.entries()).map(([key, val]) => ({
      toolKey: key,
      label: key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
      category: val.category,
      sopCount: val.count,
      totalMinutes: val.totalMinutes,
      sopTitles: val.titles,
    }));
  }),

  /** Get available plan templates */
  getTemplates: protectedProcedure.query(() => {
    return Object.entries(PLAN_TEMPLATES).map(([key, t]) => ({
      key,
      label: t.label,
      weeks: t.weeks,
      days: t.days,
      roleLevel: t.roleLevel,
      description: t.description,
      phases: t.phases,
    }));
  }),

  /** Get available regions/timezones */
  getRegions: protectedProcedure.query(() => {
    return Object.entries(REGION_TIMEZONES).map(([key, r]) => ({
      key,
      label: r.label,
      tz: r.tz,
      offset: r.offset,
    }));
  }),

  /** Create a training plan and auto-generate the schedule */
  create: protectedProcedure
    .input(z.object({
      traineeName: z.string().min(1),
      trainerName: z.string().min(1),
      roleLevel: z.string().default("analyst"),
      startDate: z.string(), // ISO date string
      templateKey: z.string().default("4_week_analyst"),
      region: z.string().default("emea"),
      selectedTools: z.array(z.string()).min(1),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      const template = PLAN_TEMPLATES[input.templateKey];
      const totalDays = template?.days || 20;

      // Always include core tools
      const allToolsSet = new Set([...CORE_TOOL_KEYS, ...input.selectedTools]);
      const allTools = Array.from(allToolsSet);

      // Fetch all relevant SOPs
      const relevantSops = await db.select({
        id: sops.id,
        title: sops.title,
        toolKey: sops.toolKey,
        estimatedMinutes: sops.estimatedMinutes,
      }).from(sops).where(
        and(
          isNull(sops.deletedAt),
          inArray(sops.toolKey, allTools),
        )
      );

      // Parse start date
      const [yyyy, mm, dd] = input.startDate.split("-").map(Number);
      const startDate = new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
      while (startDate.getUTCDay() === 0 || startDate.getUTCDay() === 6) {
        startDate.setUTCDate(startDate.getUTCDate() + 1);
      }

      // Generate the schedule
      const schedule = generateSchedule(
        relevantSops.map(s => ({
          id: s.id,
          title: s.title,
          toolKey: s.toolKey,
          estimatedMinutes: s.estimatedMinutes || 60,
        })),
        totalDays,
        startDate,
        input.templateKey,
      );

      // Insert the plan
      const [result] = await db.insert(trainingPlans).values({
        traineeName: input.traineeName,
        trainerName: input.trainerName,
        roleLevel: input.roleLevel,
        startDate,
        totalDays,
        hoursPerDay: 8,
        breakMinutes: 60,
        selectedTools: allTools,
        notes: input.notes || null,
        createdBy: ctx.user.id,
      }).$returningId();

      const planId = result.id;

      // Insert the days
      for (const day of schedule) {
        await db.insert(trainingPlanDays).values({
          planId,
          dayNumber: day.dayNumber,
          date: day.date,
          dayLabel: day.dayLabel,
          scheduleBlocks: day.blocks,
        });
      }

      return { id: planId, totalDays: schedule.length, totalSops: relevantSops.length };
    }),

  /** Update a block's completed status */
  updateBlockStatus: protectedProcedure
    .input(z.object({
      dayId: z.number(),
      blockIndex: z.number(),
      completed: z.boolean(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const [day] = await db.select().from(trainingPlanDays).where(eq(trainingPlanDays.id, input.dayId));
      if (!day) throw new TRPCError({ code: 'NOT_FOUND', message: 'Day not found' });

      // ── Progressive lifecycle enforcement ──────────────────────────────
      // Cannot mark a block complete on Day N unless Day N-1 is completed
      if (input.completed && day.dayNumber > 1) {
        const prevDays = await db.select().from(trainingPlanDays)
          .where(and(
            eq(trainingPlanDays.planId, day.planId),
            eq(trainingPlanDays.dayNumber, day.dayNumber - 1),
          ));
        const prevDay = prevDays[0];
        if (prevDay && prevDay.status !== 'completed') {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: `Day ${day.dayNumber - 1} must be completed before progressing to Day ${day.dayNumber}. Complete all non-break blocks on the previous day first.`,
          });
        }
      }

      // Cannot mark a block complete if earlier blocks on the same day are incomplete
      const blocks = day.scheduleBlocks as ScheduleBlock[];
      if (input.completed && input.blockIndex > 0) {
        for (let i = 0; i < input.blockIndex; i++) {
          if (blocks[i].type !== 'break' && !blocks[i].completed) {
            throw new TRPCError({
              code: 'PRECONDITION_FAILED',
              message: `Complete "${blocks[i].title}" before progressing to "${blocks[input.blockIndex]?.title}". Blocks must be completed in sequence.`,
            });
          }
        }
      }

      if (input.blockIndex >= 0 && input.blockIndex < blocks.length) {
        blocks[input.blockIndex].completed = input.completed;
      }

      await db.update(trainingPlanDays).set({
        scheduleBlocks: blocks,
        status: blocks.filter(b => b.type !== "break").every(b => b.completed) ? "completed" : "in_progress",
      }).where(eq(trainingPlanDays.id, input.dayId));

      // Update overall plan progress
      const allDays = await db.select().from(trainingPlanDays).where(eq(trainingPlanDays.planId, day.planId));
      let totalBlocks = 0;
      let completedBlocks = 0;
      for (const d of allDays) {
        const dBlocks = d.scheduleBlocks as ScheduleBlock[];
        for (const b of dBlocks) {
          if (b.type !== "break") {
            totalBlocks++;
            if (b.completed) completedBlocks++;
          }
        }
      }
      const progress = totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;
      await db.update(trainingPlans).set({
        progress,
        status: progress === 100 ? "completed" : "active",
      }).where(eq(trainingPlans.id, day.planId));

      return { success: true, progress };
    }),

  /** Sign off a block (trainer/supervisor) */
  signOffBlock: protectedProcedure
    .input(z.object({
      dayId: z.number(),
      blockIndex: z.number(),
      signedOff: z.boolean(),
      signedOffBy: z.string(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const [day] = await db.select().from(trainingPlanDays).where(eq(trainingPlanDays.id, input.dayId));
      if (!day) throw new TRPCError({ code: 'NOT_FOUND', message: 'Day not found' });

      const blocks = day.scheduleBlocks as ScheduleBlock[];
      if (input.blockIndex >= 0 && input.blockIndex < blocks.length) {
        blocks[input.blockIndex].signedOff = input.signedOff;
        blocks[input.blockIndex].signedOffBy = input.signedOffBy;
        blocks[input.blockIndex].completed = true;
      }

      await db.update(trainingPlanDays).set({
        scheduleBlocks: blocks,
      }).where(eq(trainingPlanDays.id, input.dayId));

      return { success: true };
    }),

  /** Update plan status */
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["draft", "active", "completed", "cancelled"]),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.update(trainingPlans).set({ status: input.status }).where(eq(trainingPlans.id, input.id));
      return { success: true };
    }),

  /** Delete a training plan and its days */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      await db.delete(trainingPlanDays).where(eq(trainingPlanDays.planId, input.id));
      await db.delete(trainingPlans).where(eq(trainingPlans.id, input.id));
      return { success: true };
    }),
});
