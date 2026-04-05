/**
 * trainingPlan.ts
 * Backend router for automated training plan generation.
 * Pulls SOPs by toolKey, auto-schedules across Mon-Fri 8hr days with 1hr break.
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc.js";
import { getDb } from "../db.js";
import { trainingPlans, trainingPlanDays, sops } from "../../drizzle/schema.js";
import { eq, and, inArray, desc, isNull } from "drizzle-orm";

// Available tool keys that map to SOPs
const TOOL_KEYS = [
  "orp", "ddrs_individual", "ddrs_entity", "ddrs_affiliations", "ddrs_human_rights",
  "ir", "ra", "fcr", "crypto", "monitoring", "razor", "case_management",
  "watchlist", "scorecard", "hours", "recap", "writing_style", "video_review",
  "analyst_routines", "intel_monitoring", "training_development",
] as const;

// Core SOPs that every trainee should get (foundational)
const CORE_TOOL_KEYS = ["analyst_routines", "writing_style", "case_management"];

interface ScheduleBlock {
  startTime: string;
  endTime: string;
  duration: number;
  type: "training" | "break" | "briefing" | "practice" | "assessment";
  title: string;
  sopId: number | null;
  sopTitle: string | null;
  description: string;
  completed: boolean;
}

function addMinutes(timeStr: string, mins: number): string {
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + mins;
  const newH = Math.floor(total / 60);
  const newM = total % 60;
  return `${String(newH).padStart(2, "0")}:${String(newM).padStart(2, "0")}`;
}

function getDayLabel(dayNumber: number, date: Date): string {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return `${days[date.getUTCDay()]} — Day ${dayNumber}`;
}

/**
 * Auto-generate a training schedule.
 * - Day 1 always starts with a briefing block + core SOPs (analyst routines, writing style)
 * - Remaining days fill with tool-specific SOPs
 * - Each day: 9:00-13:00 (4hrs training), 13:00-14:00 (break), 14:00-17:00 (3hrs training)
 * - Last day ends with an assessment block
 */
function generateSchedule(
  sopList: { id: number; title: string; toolKey: string | null; estimatedMinutes: number }[],
  totalDays: number,
  startDate: Date,
): { dayNumber: number; date: Date; dayLabel: string; blocks: ScheduleBlock[] }[] {
  const schedule: { dayNumber: number; date: Date; dayLabel: string; blocks: ScheduleBlock[] }[] = [];

  // Separate core SOPs from tool-specific SOPs
  const coreSops = sopList.filter(s => CORE_TOOL_KEYS.includes(s.toolKey || ""));
  const toolSops = sopList.filter(s => !CORE_TOOL_KEYS.includes(s.toolKey || ""));

  // Build a queue of all SOP items to schedule
  const sopQueue: typeof sopList = [...coreSops, ...toolSops];

  let sopIdx = 0;

  for (let day = 1; day <= totalDays; day++) {
    const dayDate = new Date(startDate);
    // Skip weekends: add extra days for Sat/Sun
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

    const blocks: ScheduleBlock[] = [];

    // Day 1: Start with a briefing
    if (day === 1) {
      blocks.push({
        startTime: "09:00",
        endTime: "09:30",
        duration: 30,
        type: "briefing",
        title: "Welcome & Orientation Briefing",
        sopId: null,
        sopTitle: null,
        description: "Introduction to TriveraCore platform, team structure, and training plan overview. Meet your trainer and review the week's schedule.",
        completed: false,
      });
    } else {
      // Other days: start with a brief check-in
      blocks.push({
        startTime: "09:00",
        endTime: "09:15",
        duration: 15,
        type: "briefing",
        title: "Morning Check-in",
        sopId: null,
        sopTitle: null,
        description: "Review previous day's progress, address questions, and outline today's objectives.",
        completed: false,
      });
    }

    // Calculate available training minutes for the day
    const morningStart = day === 1 ? "09:30" : "09:15";
    const morningEnd = "13:00";
    const afternoonStart = "14:00";
    let afternoonEnd = "17:00";

    // Last day: reserve 1hr for assessment
    if (day === totalDays) {
      afternoonEnd = "16:00";
    }

    // Fill morning block (until 13:00)
    let currentTime = morningStart;
    while (currentTime < morningEnd && sopIdx < sopQueue.length) {
      const sop = sopQueue[sopIdx];
      const availableMins = timeToMinutes(morningEnd) - timeToMinutes(currentTime);
      const sopMins = Math.min(sop.estimatedMinutes || 60, availableMins);

      if (sopMins < 15) break; // Not enough time for a meaningful block

      const endTime = addMinutes(currentTime, sopMins);
      blocks.push({
        startTime: currentTime,
        endTime,
        duration: sopMins,
        type: "training",
        title: sop.title.replace(/ — Standard Operating Procedure.*/, "").replace(/ — Working Instruction.*/, "").replace(/ — Guide.*/, ""),
        sopId: sop.id,
        sopTitle: sop.title,
        description: `Study and complete: ${sop.title}. Read the SOP/WI, follow the step-by-step procedures, and practice in the platform.`,
        completed: false,
      });
      currentTime = endTime;

      // If we used the full SOP time, move to next SOP
      if (sopMins >= (sop.estimatedMinutes || 60)) {
        sopIdx++;
      } else {
        // Partial — we'll continue this SOP after break
        sopQueue[sopIdx] = { ...sop, estimatedMinutes: (sop.estimatedMinutes || 60) - sopMins };
      }
    }

    // Lunch break
    blocks.push({
      startTime: "13:00",
      endTime: "14:00",
      duration: 60,
      type: "break",
      title: "Lunch Break",
      sopId: null,
      sopTitle: null,
      description: "One hour lunch break.",
      completed: false,
    });

    // Fill afternoon block
    currentTime = afternoonStart;
    while (currentTime < afternoonEnd && sopIdx < sopQueue.length) {
      const sop = sopQueue[sopIdx];
      const availableMins = timeToMinutes(afternoonEnd) - timeToMinutes(currentTime);
      const sopMins = Math.min(sop.estimatedMinutes || 60, availableMins);

      if (sopMins < 15) break;

      const endTime = addMinutes(currentTime, sopMins);

      // Alternate between training and practice blocks
      blocks.push({
        startTime: currentTime,
        endTime,
        duration: sopMins,
        type: "training",
        title: sop.title.replace(/ — Standard Operating Procedure.*/, "").replace(/ — Working Instruction.*/, "").replace(/ — Guide.*/, ""),
        sopId: sop.id,
        sopTitle: sop.title,
        description: `Study and complete: ${sop.title}. Read the SOP/WI, follow the step-by-step procedures, and practice in the platform.`,
        completed: false,
      });
      currentTime = endTime;

      if (sopMins >= (sop.estimatedMinutes || 60)) {
        sopIdx++;
      } else {
        sopQueue[sopIdx] = { ...sop, estimatedMinutes: (sop.estimatedMinutes || 60) - sopMins };
      }
    }

    // If we've run out of SOPs but have time left, add practice blocks
    if (sopIdx >= sopQueue.length && currentTime < afternoonEnd) {
      blocks.push({
        startTime: currentTime,
        endTime: afternoonEnd,
        duration: timeToMinutes(afternoonEnd) - timeToMinutes(currentTime),
        type: "practice",
        title: "Guided Practice Session",
        sopId: null,
        sopTitle: null,
        description: "Practice using the platform tools covered so far. Work through sample cases and reports with trainer support.",
        completed: false,
      });
    }

    // Last day: assessment block
    if (day === totalDays) {
      blocks.push({
        startTime: "16:00",
        endTime: "17:00",
        duration: 60,
        type: "assessment",
        title: "Training Assessment & Sign-Off",
        sopId: null,
        sopTitle: null,
        description: "Complete the training assessment. Review all covered SOPs/WIs, demonstrate competency in key tools, and receive trainer sign-off.",
        completed: false,
      });
    }

    schedule.push({
      dayNumber: day,
      date: dayDate,
      dayLabel: getDayLabel(day, dayDate),
      blocks,
    });
  }

  return schedule;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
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
      estimatedMinutes: sops.estimatedMinutes,
    }).from(sops).where(isNull(sops.deletedAt));

    // Group by toolKey
    const toolMap = new Map<string, { count: number; totalMinutes: number; titles: string[] }>();
    for (const s of allSops) {
      if (!s.toolKey) continue;
      const existing = toolMap.get(s.toolKey) || { count: 0, totalMinutes: 0, titles: [] };
      existing.count++;
      existing.totalMinutes += s.estimatedMinutes || 60;
      existing.titles.push(s.title);
      toolMap.set(s.toolKey, existing);
    }

    return Array.from(toolMap.entries()).map(([key, val]) => ({
      toolKey: key,
      label: key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
      sopCount: val.count,
      totalMinutes: val.totalMinutes,
      sopTitles: val.titles,
    }));
  }),

  /** Create a training plan and auto-generate the schedule */
  create: protectedProcedure
    .input(z.object({
      traineeName: z.string().min(1),
      trainerName: z.string().min(1),
      roleLevel: z.string().default("analyst"),
      startDate: z.string(), // ISO date string
      totalDays: z.number().min(1).max(20).default(5),
      hoursPerDay: z.number().default(8),
      breakMinutes: z.number().default(60),
      selectedTools: z.array(z.string()).min(1),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();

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

      // Parse start date — use noon UTC to avoid timezone shifting
      const [yyyy, mm, dd] = input.startDate.split("-").map(Number);
      const startDate = new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
      // Ensure it's a weekday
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
        input.totalDays,
        startDate,
      );

      // Insert the plan
      const [result] = await db.insert(trainingPlans).values({
        traineeName: input.traineeName,
        trainerName: input.trainerName,
        roleLevel: input.roleLevel,
        startDate,
        totalDays: input.totalDays,
        hoursPerDay: input.hoursPerDay,
        breakMinutes: input.breakMinutes,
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
      if (!day) throw new Error("Day not found");

      const blocks = day.scheduleBlocks as ScheduleBlock[];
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
