/**
 * tagGovernanceReport.ts
 *
 * Scheduled endpoint for tag governance weekly report.
 * POST /api/scheduled/tag-governance-report
 *
 * Called by the Manus scheduled task agent to generate and email
 * a weekly tag governance compliance summary to the project owner.
 */
import { Router } from "express";
import { rawQuery } from "./rawDb";
import { notifyOwner } from "./_core/notification";

export const tagGovernanceReportRouter = Router();

tagGovernanceReportRouter.post("/", async (req, res) => {
  try {
    const minTags = req.body?.minTags ?? 3;

    // Fetch all active SOPs
    const allSops = (await rawQuery(
      `SELECT id, title, category, tags FROM sops WHERE deletedAt IS NULL`
    )) as Array<{ id: number; title: string; category: string | null; tags: string | null }>;

    const totalSops = allSops.length;
    let compliantCount = 0;
    let nonCompliantCount = 0;
    const nonCompliantSops: Array<{ id: number; title: string; category: string; tagCount: number }> = [];
    const categoryStats: Record<string, { total: number; compliant: number }> = {};

    // Collect all unique tags
    const allTagsSet = new Set<string>();

    for (const sop of allSops) {
      const tags = sop.tags
        ? sop.tags.split(",").map(t => t.trim()).filter(Boolean)
        : [];
      tags.forEach(t => allTagsSet.add(t.toLowerCase()));
      const cat = sop.category || "Uncategorised";
      if (!categoryStats[cat]) categoryStats[cat] = { total: 0, compliant: 0 };
      categoryStats[cat].total++;

      if (tags.length >= minTags) {
        compliantCount++;
        categoryStats[cat].compliant++;
      } else {
        nonCompliantCount++;
        nonCompliantSops.push({
          id: sop.id,
          title: sop.title,
          category: cat,
          tagCount: tags.length,
        });
      }
    }

    const complianceRate = totalSops > 0 ? Math.round((compliantCount / totalSops) * 100) : 100;
    const uniqueTagCount = allTagsSet.size;
    const avgTagsPerSop = totalSops > 0
      ? (allSops.reduce((sum, s) => sum + (s.tags ? s.tags.split(",").map(t => t.trim()).filter(Boolean).length : 0), 0) / totalSops).toFixed(1)
      : "0";

    // Build HTML email content
    const categoryRows = Object.entries(categoryStats)
      .sort((a, b) => b[1].total - a[1].total)
      .map(([cat, stats]) => {
        const rate = stats.total > 0 ? Math.round((stats.compliant / stats.total) * 100) : 100;
        return `<tr><td>${cat}</td><td>${stats.total}</td><td>${stats.compliant}</td><td>${rate}%</td></tr>`;
      })
      .join("");

    const nonCompliantRows = nonCompliantSops
      .slice(0, 20)
      .map(s => `<tr><td>${s.title}</td><td>${s.category}</td><td>${s.tagCount}</td><td>${minTags - s.tagCount} needed</td></tr>`)
      .join("");

    const html = `
<h2>Weekly Tag Governance Report</h2>
<p style="color:#666;font-size:12px;">Generated: ${new Date().toUTCString()} | Minimum tags threshold: ${minTags}</p>

<table style="border-collapse:collapse;width:100%;margin:16px 0;">
  <tr>
    <td style="padding:12px;text-align:center;background:#f0f9ff;border:1px solid #ddd;width:25%;">
      <div style="font-size:28px;font-weight:bold;color:${complianceRate >= 80 ? '#059669' : complianceRate >= 60 ? '#d97706' : '#dc2626'};">${complianceRate}%</div>
      <div style="font-size:11px;color:#666;">Compliance Rate</div>
    </td>
    <td style="padding:12px;text-align:center;background:#f0f9ff;border:1px solid #ddd;width:25%;">
      <div style="font-size:28px;font-weight:bold;color:#1e3a5f;">${totalSops}</div>
      <div style="font-size:11px;color:#666;">Total SOPs</div>
    </td>
    <td style="padding:12px;text-align:center;background:#f0f9ff;border:1px solid #ddd;width:25%;">
      <div style="font-size:28px;font-weight:bold;color:#1e3a5f;">${uniqueTagCount}</div>
      <div style="font-size:11px;color:#666;">Unique Tags</div>
    </td>
    <td style="padding:12px;text-align:center;background:#f0f9ff;border:1px solid #ddd;width:25%;">
      <div style="font-size:28px;font-weight:bold;color:#1e3a5f;">${avgTagsPerSop}</div>
      <div style="font-size:11px;color:#666;">Avg Tags/SOP</div>
    </td>
  </tr>
</table>

<h3 style="color:#1e3a5f;border-bottom:1px solid #ddd;padding-bottom:4px;">Category Compliance</h3>
<table style="border-collapse:collapse;width:100%;font-size:12px;">
  <thead><tr style="background:#f0f4f8;">
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">Category</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Total</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Compliant</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Rate</th>
  </tr></thead>
  <tbody>${categoryRows}</tbody>
</table>

${nonCompliantCount > 0 ? `
<h3 style="color:#dc2626;border-bottom:1px solid #ddd;padding-bottom:4px;margin-top:20px;">
  Non-Compliant SOPs (${nonCompliantCount}${nonCompliantCount > 20 ? `, showing top 20` : ""})
</h3>
<table style="border-collapse:collapse;width:100%;font-size:12px;">
  <thead><tr style="background:#fef2f2;">
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">SOP Title</th>
    <th style="text-align:left;padding:6px 8px;border-bottom:2px solid #ddd;">Category</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Current Tags</th>
    <th style="text-align:right;padding:6px 8px;border-bottom:2px solid #ddd;">Action</th>
  </tr></thead>
  <tbody>${nonCompliantRows}</tbody>
</table>
` : `<p style="color:#059669;font-weight:bold;margin-top:16px;">All SOPs meet the minimum tag threshold. No action required.</p>`}

<p style="color:#999;font-size:10px;margin-top:24px;border-top:1px solid #eee;padding-top:8px;">
  This report is auto-generated weekly by TriveraCore Tag Governance. 
  Visit the Tag Analytics dashboard for full details and to manage tags.
</p>`;

    const sent = await notifyOwner({
      title: `Tag Governance Weekly Report — ${complianceRate}% Compliance`,
      content: html,
    });

    res.json({
      success: true,
      notificationSent: sent,
      summary: {
        complianceRate,
        totalSops,
        compliantCount,
        nonCompliantCount,
        uniqueTagCount,
        avgTagsPerSop,
      },
    });
  } catch (err: any) {
    console.error("[TagGovernanceReport] Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate report" });
  }
});
