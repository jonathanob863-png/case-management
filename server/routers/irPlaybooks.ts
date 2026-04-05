/**
 * Incident Response Playbook Templates Router
 * Pre-built playbook templates with MITRE ATT&CK mapping
 * Inspired by SOC_DOCUMENTATIONS, Incident-Response-Playbooks, AFIR
 * Self-contained — no external dependencies
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { TRPCError } from "@trpc/server";

// Pre-built IR Playbook Templates
const IR_PLAYBOOK_TEMPLATES = [
  {
    id: "pb-phishing",
    title: "Phishing Incident Response",
    category: "Email Security",
    severity: "medium",
    mitreMapping: ["T1566.001", "T1566.002", "T1534"],
    estimatedTime: "2-4 hours",
    description: "Structured response for phishing attacks including spear-phishing, business email compromise, and credential harvesting.",
    phases: [
      { phase: "Detection", steps: ["Identify phishing indicators (suspicious sender, URL, attachment)", "Check email gateway logs for delivery scope", "Determine number of recipients who received the email", "Check if any recipients clicked links or opened attachments"] },
      { phase: "Containment", steps: ["Block sender domain/IP at email gateway", "Quarantine the phishing email from all mailboxes", "Disable compromised accounts if credentials were entered", "Block malicious URLs at proxy/firewall"] },
      { phase: "Eradication", steps: ["Reset passwords for affected accounts", "Revoke active sessions and tokens", "Remove any malware delivered via attachment", "Update email filtering rules"] },
      { phase: "Recovery", steps: ["Re-enable accounts with new credentials", "Monitor for follow-up phishing attempts", "Verify no lateral movement occurred", "Restore any modified data"] },
      { phase: "Lessons Learned", steps: ["Document timeline and impact", "Update phishing awareness training", "Review email security controls", "File incident report and update playbook"] },
    ],
  },
  {
    id: "pb-ransomware",
    title: "Ransomware Incident Response",
    category: "Malware",
    severity: "critical",
    mitreMapping: ["T1486", "T1490", "T1027", "T1059"],
    estimatedTime: "24-72 hours",
    description: "Critical response playbook for ransomware attacks including containment, evidence preservation, and recovery procedures.",
    phases: [
      { phase: "Detection", steps: ["Identify ransomware variant and encryption method", "Determine initial infection vector", "Map affected systems and data scope", "Preserve forensic evidence (memory dumps, disk images)"] },
      { phase: "Containment", steps: ["Isolate affected systems from network immediately", "Disable shared drives and network shares", "Block C2 communication at firewall", "Preserve unaffected backups (air-gap if possible)"] },
      { phase: "Eradication", steps: ["Remove ransomware from all affected systems", "Patch vulnerability used for initial access", "Scan all systems for persistence mechanisms", "Reset all potentially compromised credentials"] },
      { phase: "Recovery", steps: ["Restore from clean backups (verify integrity first)", "Rebuild systems that cannot be cleaned", "Gradually reconnect systems with monitoring", "Verify data integrity post-restoration"] },
      { phase: "Lessons Learned", steps: ["Document full attack timeline and IOCs", "Review backup and recovery procedures", "Assess need for endpoint detection improvements", "Report to relevant authorities (ICO, law enforcement)"] },
    ],
  },
  {
    id: "pb-data-breach",
    title: "Data Breach Response",
    category: "Data Protection",
    severity: "critical",
    mitreMapping: ["T1530", "T1567", "T1048"],
    estimatedTime: "48-96 hours",
    description: "GDPR-compliant data breach response including notification timelines, impact assessment, and regulatory reporting.",
    phases: [
      { phase: "Detection", steps: ["Identify type of data exposed (PII, financial, health)", "Determine breach vector and timeline", "Assess number of affected data subjects", "Preserve evidence and access logs"] },
      { phase: "Containment", steps: ["Close the breach vector immediately", "Revoke compromised access credentials", "Isolate affected databases/systems", "Engage legal counsel and DPO"] },
      { phase: "Assessment", steps: ["Classify data types affected against GDPR categories", "Determine if breach is reportable (72-hour ICO deadline)", "Assess risk to data subjects' rights and freedoms", "Prepare Data Protection Impact Assessment (DPIA)"] },
      { phase: "Notification", steps: ["Notify ICO within 72 hours if required", "Prepare data subject notification letters", "Notify affected individuals without undue delay", "Coordinate with PR/comms for public statement if needed"] },
      { phase: "Recovery", steps: ["Implement additional security controls", "Monitor for misuse of exposed data", "Offer identity protection services if appropriate", "Update data processing records and privacy notices"] },
    ],
  },
  {
    id: "pb-insider-threat",
    title: "Insider Threat Response",
    category: "Personnel Security",
    severity: "high",
    mitreMapping: ["T1078", "T1213", "T1052"],
    estimatedTime: "1-2 weeks",
    description: "Response playbook for suspected insider threats including data exfiltration, sabotage, and policy violations.",
    phases: [
      { phase: "Detection", steps: ["Review DLP alerts and access anomalies", "Analyse user behaviour analytics (UBA) flags", "Check for unusual data access patterns or downloads", "Cross-reference with HR reports or whistleblower tips"] },
      { phase: "Investigation", steps: ["Preserve digital evidence (email, file access, USB logs)", "Coordinate with HR and Legal before confrontation", "Review access logs for scope of data accessed", "Document chain of custody for all evidence"] },
      { phase: "Containment", steps: ["Restrict access to sensitive systems (without alerting subject)", "Monitor communications if legally authorised", "Secure physical access points", "Preserve backup of subject's workstation"] },
      { phase: "Resolution", steps: ["Coordinate with HR for disciplinary action", "Revoke all access upon termination/suspension", "Conduct exit interview with security focus", "Assess need for law enforcement referral"] },
      { phase: "Prevention", steps: ["Review and tighten access controls (least privilege)", "Enhance monitoring for similar patterns", "Update insider threat training programme", "Review separation of duties controls"] },
    ],
  },
  {
    id: "pb-ddos",
    title: "DDoS Attack Response",
    category: "Network Security",
    severity: "high",
    mitreMapping: ["T1498", "T1499"],
    estimatedTime: "4-12 hours",
    description: "Response playbook for distributed denial-of-service attacks including traffic analysis, mitigation, and service restoration.",
    phases: [
      { phase: "Detection", steps: ["Identify attack type (volumetric, protocol, application layer)", "Analyse traffic patterns and source IPs", "Determine affected services and impact scope", "Activate DDoS monitoring dashboards"] },
      { phase: "Mitigation", steps: ["Enable DDoS protection services (CDN, scrubbing)", "Implement rate limiting and geo-blocking", "Null-route attack traffic at ISP level if needed", "Scale infrastructure to absorb residual traffic"] },
      { phase: "Communication", steps: ["Notify stakeholders of service degradation", "Update status page with incident details", "Coordinate with ISP and hosting provider", "Prepare customer communication if needed"] },
      { phase: "Recovery", steps: ["Gradually remove mitigation filters", "Monitor for attack resumption", "Verify all services are fully operational", "Review and optimise DDoS protection configuration"] },
      { phase: "Post-Incident", steps: ["Document attack vectors and timeline", "Assess effectiveness of mitigation measures", "Update DDoS response procedures", "Consider additional DDoS protection investments"] },
    ],
  },
  {
    id: "pb-account-compromise",
    title: "Account Compromise Response",
    category: "Identity Security",
    severity: "high",
    mitreMapping: ["T1078", "T1110", "T1556"],
    estimatedTime: "2-8 hours",
    description: "Response playbook for compromised user accounts including credential stuffing, brute force, and session hijacking.",
    phases: [
      { phase: "Detection", steps: ["Identify compromised account(s) from alerts", "Review login history for anomalous access", "Check for impossible travel or unusual geolocations", "Determine if MFA was bypassed"] },
      { phase: "Containment", steps: ["Force password reset on affected accounts", "Revoke all active sessions and tokens", "Enable MFA if not already active", "Block suspicious source IPs"] },
      { phase: "Investigation", steps: ["Review account activity during compromise window", "Check for data access, email forwarding rules, or API keys", "Identify if lateral movement occurred", "Assess if other accounts used same credentials"] },
      { phase: "Recovery", steps: ["Restore account with verified clean credentials", "Remove any unauthorised changes (forwarding rules, delegates)", "Re-enable account with enhanced monitoring", "Notify user of compromise and required actions"] },
      { phase: "Prevention", steps: ["Enforce MFA across all accounts", "Implement credential monitoring (breach databases)", "Review password policy and complexity requirements", "Deploy conditional access policies"] },
    ],
  },
  {
    id: "pb-supply-chain",
    title: "Supply Chain Attack Response",
    category: "Third-Party Risk",
    severity: "critical",
    mitreMapping: ["T1195", "T1199"],
    estimatedTime: "1-4 weeks",
    description: "Response playbook for supply chain compromises including vendor software, hardware, and service provider attacks.",
    phases: [
      { phase: "Detection", steps: ["Identify compromised vendor/software component", "Determine scope of deployment across organisation", "Check for indicators of compromise (IOCs) from vendor advisory", "Assess data flow between vendor and internal systems"] },
      { phase: "Containment", steps: ["Isolate systems running compromised vendor software", "Block vendor network access at firewall", "Disable automated updates from compromised source", "Activate alternative vendor/service if available"] },
      { phase: "Assessment", steps: ["Map all vendor touchpoints and data sharing", "Review vendor security assessment and SLA", "Coordinate with vendor's incident response team", "Assess regulatory notification requirements"] },
      { phase: "Remediation", steps: ["Apply vendor-provided patches when available", "Replace compromised components if no patch available", "Review and update vendor risk assessment", "Implement additional monitoring for vendor connections"] },
      { phase: "Governance", steps: ["Update third-party risk management framework", "Review vendor contracts for security requirements", "Enhance vendor security assessment process", "Document lessons learned and update playbook"] },
    ],
  },
  {
    id: "pb-physical-security",
    title: "Physical Security Incident Response",
    category: "Physical Security",
    severity: "high",
    mitreMapping: ["T1200"],
    estimatedTime: "4-24 hours",
    description: "Response playbook for physical security incidents including unauthorised access, tailgating, and device theft.",
    phases: [
      { phase: "Detection", steps: ["Identify physical security breach type", "Review CCTV footage and access logs", "Determine affected areas and assets", "Assess immediate safety risks"] },
      { phase: "Response", steps: ["Secure the affected area", "Notify security team and building management", "Preserve physical evidence", "Account for all personnel in affected area"] },
      { phase: "Investigation", steps: ["Review access control logs for anomalies", "Interview witnesses and security personnel", "Assess if any devices or data were compromised", "Coordinate with law enforcement if needed"] },
      { phase: "Recovery", steps: ["Replace compromised access credentials (badges, keys)", "Repair or replace damaged security infrastructure", "Remote-wipe stolen devices if applicable", "Restore normal access controls"] },
      { phase: "Prevention", steps: ["Review and update physical access policies", "Enhance surveillance in vulnerable areas", "Conduct security awareness training", "Audit visitor management procedures"] },
    ],
  },
];

export const irPlaybooksRouter = router({
  /** List all available playbook templates */
  listTemplates: protectedProcedure.query(() => {
    return IR_PLAYBOOK_TEMPLATES.map(pb => ({
      id: pb.id,
      title: pb.title,
      category: pb.category,
      severity: pb.severity,
      mitreMapping: pb.mitreMapping,
      estimatedTime: pb.estimatedTime,
      description: pb.description,
      phaseCount: pb.phases.length,
      totalSteps: pb.phases.reduce((sum, p) => sum + p.steps.length, 0),
    }));
  }),

  /** Get full playbook template by ID */
  getTemplate: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(({ input }) => {
      const pb = IR_PLAYBOOK_TEMPLATES.find(t => t.id === input.id);
      if (!pb) throw new TRPCError({ code: "NOT_FOUND", message: "Playbook template not found" });
      return pb;
    }),

  /** Activate a playbook for a specific incident — creates a tracked instance */
  activate: protectedProcedure
    .input(z.object({
      templateId: z.string(),
      incidentTitle: z.string().min(1).max(500),
      incidentRef: z.string().max(100).optional(),
      assignedTo: z.string().max(255).optional(),
      notes: z.string().max(5000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const template = IR_PLAYBOOK_TEMPLATES.find(t => t.id === input.templateId);
      if (!template) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      // Create step tracking — all steps start as "pending"
      const stepTracking = template.phases.map(phase => ({
        phase: phase.phase,
        steps: phase.steps.map(step => ({
          step,
          status: "pending" as const,
          completedBy: null as string | null,
          completedAt: null as string | null,
          notes: null as string | null,
        })),
      }));

      try {
        await rawExecute(
          `INSERT INTO ir_playbook_instances (template_id, incident_title, incident_ref, severity, assigned_to, activated_by, status, step_tracking, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, NOW())`,
          [
            input.templateId,
            input.incidentTitle,
            input.incidentRef || null,
            template.severity,
            input.assignedTo || null,
            ctx.user.openId,
            JSON.stringify(stepTracking),
            input.notes || null,
          ]
        );
        return { success: true, templateTitle: template.title };
      } catch (err: any) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Failed to activate playbook: ${err.message}` });
      }
    }),

  /** List active playbook instances */
  listActive: protectedProcedure
    .input(z.object({ status: z.enum(["active", "completed", "all"]).optional() }))
    .query(async ({ input }) => {
      try {
        let sql = `SELECT id, template_id, incident_title, incident_ref, severity, assigned_to, activated_by, status, created_at FROM ir_playbook_instances`;
        const params: any[] = [];
        if (input.status && input.status !== "all") {
          sql += ` WHERE status = ?`;
          params.push(input.status);
        }
        sql += ` ORDER BY created_at DESC LIMIT 50`;
        return await rawQuery(sql, params);
      } catch {
        return [];
      }
    }),

  /** Update step status in an active playbook */
  updateStep: protectedProcedure
    .input(z.object({
      instanceId: z.number(),
      phaseIndex: z.number(),
      stepIndex: z.number(),
      status: z.enum(["pending", "in_progress", "completed", "skipped"]),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT step_tracking FROM ir_playbook_instances WHERE id = ?`,
        [input.instanceId]
      ) as any[];
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });

      const tracking = JSON.parse(rows[0].step_tracking);
      if (!tracking[input.phaseIndex]?.steps[input.stepIndex]) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid phase/step index" });
      }

      tracking[input.phaseIndex].steps[input.stepIndex] = {
        ...tracking[input.phaseIndex].steps[input.stepIndex],
        status: input.status,
        completedBy: input.status === "completed" ? ctx.user.openId : null,
        completedAt: input.status === "completed" ? new Date().toISOString() : null,
        notes: input.notes || tracking[input.phaseIndex].steps[input.stepIndex].notes,
      };

      // Check if all steps are completed
      const allComplete = tracking.every((phase: any) =>
        phase.steps.every((s: any) => s.status === "completed" || s.status === "skipped")
      );

      await rawExecute(
        `UPDATE ir_playbook_instances SET step_tracking = ?, status = ? WHERE id = ?`,
        [JSON.stringify(tracking), allComplete ? "completed" : "active", input.instanceId]
      );

      return { success: true, allComplete };
    }),
});
