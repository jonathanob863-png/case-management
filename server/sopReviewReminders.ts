/**
 * sopReviewReminders.ts
 *
 * Scheduled endpoint for SOP review reminder notifications.
 * POST /api/scheduled/sop-review-reminders
 *
 * Called by the Manus scheduled task agent to check for SOPs with
 * upcoming or overdue review dates and notify the project owner.
 */
import { Router } from "express";
import { rawQuery } from "./rawDb";
import { notifyOwner } from "./_core/notification";

export const sopReviewRemindersRouter = Router();

interface SopRow {
  id: number;
  title: string;
  category: string | null;
  nextReviewDate: string | Date | null;
  reviewCycle: string | null;
  reviewAssignedTo: string | null;
}

sopReviewRemindersRouter.post("/", async (req, res) => {
  try {
    const warningDays = req.body?.warningDays ?? 7;

    // Fetch all SOPs with a nextReviewDate set
    const sops = (await rawQuery(
      `SELECT id, title, category, nextReviewDate, reviewCycle, reviewAssignedTo 
       FROM sops 
       WHERE deletedAt IS NULL AND nextReviewDate IS NOT NULL`
    )) as SopRow[];

    const now = new Date();
    const warningThreshold = new Date(now.getTime() + warningDays * 24 * 60 * 60 * 1000);

    const overdue: Array<{ id: number; title: string; category: string; assignedTo: string; daysOverdue: number }> = [];
    const upcoming: Array<{ id: number; title: string; category: string; assignedTo: string; daysUntilDue: number }> = [];

    for (const sop of sops) {
      if (!sop.nextReviewDate) continue;
      const reviewDate = new Date(sop.nextReviewDate);
      const cat = sop.category || "Uncategorised";
      const assignedTo = sop.reviewAssignedTo || "Unassigned";

      if (reviewDate < now) {
        const daysOverdue = Math.floor((now.getTime() - reviewDate.getTime()) / (24 * 60 * 60 * 1000));
        overdue.push({ id: sop.id, title: sop.title, category: cat, assignedTo, daysOverdue });
      } else if (reviewDate <= warningThreshold) {
        const daysUntilDue = Math.ceil((reviewDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
        upcoming.push({ id: sop.id, title: sop.title, category: cat, assignedTo, daysUntilDue });
      }
    }

    // Sort: overdue by most overdue first, upcoming by soonest first
    overdue.sort((a, b) => b.daysOverdue - a.daysOverdue);
    upcoming.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    const totalAlerts = overdue.length + upcoming.length;

    if (totalAlerts === 0) {
      res.json({
        success: true,
        notificationSent: false,
        message: "No SOPs due for review within the warning window",
        summary: { overdue: 0, upcoming: 0, totalChecked: sops.length },
      });
      return;
    }

    // Build HTML notification
    const overdueRows = overdue
      .slice(0, 15)
      .map(s => `<tr><td style="padding:4px 8px;">${s.title}</td><td style="padding:4px 8px;">${s.category}</td><td style="padding:4px 8px;">${s.assignedTo}</td><td style="padding:4px 8px;color:#dc2626;font-weight:bold;">${s.daysOverdue} days overdue</td></tr>`)
      .join("");

    const upcomingRows = upcoming
      .slice(0, 15)
      .map(s => `<tr><td style="padding:4px 8px;">${s.title}</td><td style="padding:4px 8px;">${s.category}</td><td style="padding:4px 8px;">${s.assignedTo}</td><td style="padding:4px 8px;color:#d97706;">${s.daysUntilDue} day${s.daysUntilDue === 1 ? "" : "s"}</td></tr>`)
      .join("");

    const html = `
<h2>SOP Review Reminders</h2>
<p style="color:#666;font-size:12px;">Generated: ${now.toUTCString()} | Warning window: ${warningDays} days</p>

<table style="border-collapse:collapse;width:100%;margin:16px 0;">
  <tr>
    <td style="padding:12px;text-align:center;background:#fef2f2;border:1px solid #ddd;width:33%;">
      <div style="font-size:28px;font-weight:bold;color:#dc2626;">${overdue.length}</div>
      <div style="font-size:11px;color:#666;">Overdue</div>
    </td>
    <td style="padding:12px;text-align:center;background:#fffbeb;border:1px solid #ddd;width:33%;">
      <div style="font-size:28px;font-weight:bold;color:#d97706;">${upcoming.length}</div>
      <div style="font-size:11px;color:#666;">Due Within ${warningDays} Days</div>
    </td>
    <td style="padding:12px;text-align:center;background:#f0f9ff;border:1px solid #ddd;width:33%;">
      <div style="font-size:28px;font-weight:bold;color:#1e3a5f;">${sops.length}</div>
      <div style="font-size:11px;color:#666;">Total with Review Date</div>
    </td>
  </tr>
</table>

${overdue.length > 0 ? `
<h3 style="color:#dc2626;border-bottom:1px solid #fecaca;padding-bottom:4px;">Overdue Reviews (${overdue.length}${overdue.length > 15 ? ", showing top 15" : ""})</h3>
<table style="border-collapse:collapse;width:100%;font-size:12px;">
  <thead><tr style="background:#fef2f2;">
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">SOP Title</th>
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">Category</th>
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">Assigned To</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Status</th>
  </tr></thead>
  <tbody>${overdueRows}</tbody>
</table>
` : ""}

${upcoming.length > 0 ? `
<h3 style="color:#d97706;border-bottom:1px solid #fde68a;padding-bottom:4px;margin-top:20px;">Upcoming Reviews (${upcoming.length}${upcoming.length > 15 ? ", showing top 15" : ""})</h3>
<table style="border-collapse:collapse;width:100%;font-size:12px;">
  <thead><tr style="background:#fffbeb;">
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">SOP Title</th>
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">Category</th>
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">Assigned To</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Days Until Due</th>
  </tr></thead>
  <tbody>${upcomingRows}</tbody>
</table>
` : ""}

<p style="color:#999;font-size:10px;margin-top:24px;border-top:1px solid #eee;padding-top:8px;">
  This reminder is auto-generated by TriveraCore SOP Review Management.
  Visit the SOP Bot to update review dates or reassign reviewers.
</p>`;

    const title = overdue.length > 0
      ? `SOP Review Alert: ${overdue.length} Overdue, ${upcoming.length} Due Soon`
      : `SOP Review Reminder: ${upcoming.length} Due Within ${warningDays} Days`;

    const sent = await notifyOwner({ title, content: html });

    res.json({
      success: true,
      notificationSent: sent,
      summary: {
        overdue: overdue.length,
        upcoming: upcoming.length,
        totalChecked: sops.length,
        warningDays,
      },
    });
  } catch (err: any) {
    console.error("[SopReviewReminders] Error:", err);
    res.status(500).json({ error: err.message || "Failed to check review reminders" });
  }
});
