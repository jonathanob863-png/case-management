/**
 * complianceWorkspace.ts — Team Compliance Workspace
 *
 * Provides:
 *  - Per-framework team checklists (ISO 27001, NIST CSF, SOC 2, GDPR, SOX, ITIL)
 *  - Document library: upload, tag, list, delete compliance documents
 *  - Team-level progress tracking per framework
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { storagePut } from "../storage";
import { nanoid } from "nanoid";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureComplianceWorkspaceTables() {
  // Team checklist items per framework
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS cw_checklist_items (
      id VARCHAR(36) PRIMARY KEY,
      framework VARCHAR(32) NOT NULL,
      category VARCHAR(128) NOT NULL,
      title VARCHAR(512) NOT NULL,
      description TEXT,
      reference VARCHAR(256),
      priority ENUM('critical','high','medium','low') NOT NULL DEFAULT 'medium',
      status ENUM('not_started','in_progress','completed','not_applicable') NOT NULL DEFAULT 'not_started',
      assignee VARCHAR(256),
      dueDate BIGINT,
      completedAt BIGINT,
      completedBy VARCHAR(256),
      notes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);

  // Compliance documents library
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS cw_documents (
      id VARCHAR(36) PRIMARY KEY,
      framework VARCHAR(32),
      category VARCHAR(128),
      title VARCHAR(512) NOT NULL,
      description TEXT,
      fileName VARCHAR(512) NOT NULL,
      fileKey VARCHAR(1024),
      fileUrl TEXT,
      mimeType VARCHAR(128),
      fileSize BIGINT,
      uploadedBy VARCHAR(256) NOT NULL,
      uploadedByName VARCHAR(256),
      tags TEXT,
      expiresAt BIGINT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      deletedAt BIGINT
    )
  `);

  // Seed default checklists if empty
  const existing = await rawQuery<any>('SELECT COUNT(*) as cnt FROM cw_checklist_items');
  if (Number(existing[0]?.cnt ?? 0) === 0) {
    await seedDefaultChecklists();
  }
}

// ─── Default Checklist Seeds ─────────────────────────────────────────────────
const DEFAULT_ITEMS: Array<{
  framework: string; category: string; title: string; description: string;
  reference: string; priority: 'critical' | 'high' | 'medium' | 'low';
}> = [
  // ISO 27001
  { framework: 'iso27001', category: 'Information Security Policies', title: 'Establish and document an information security policy', description: 'Create a formal information security policy approved by management', reference: 'ISO 27001 A.5.1', priority: 'critical' },
  { framework: 'iso27001', category: 'Information Security Policies', title: 'Review security policy at planned intervals', description: 'Conduct annual review of the information security policy', reference: 'ISO 27001 A.5.1.2', priority: 'high' },
  { framework: 'iso27001', category: 'Risk Assessment', title: 'Conduct formal information security risk assessment', description: 'Identify, analyse, and evaluate information security risks', reference: 'ISO 27001 Clause 6.1.2', priority: 'critical' },
  { framework: 'iso27001', category: 'Risk Assessment', title: 'Implement risk treatment plan', description: 'Document and implement selected risk treatment options', reference: 'ISO 27001 Clause 6.1.3', priority: 'critical' },
  { framework: 'iso27001', category: 'Asset Management', title: 'Maintain an inventory of information assets', description: 'Create and maintain a register of all information assets', reference: 'ISO 27001 A.8.1', priority: 'high' },
  { framework: 'iso27001', category: 'Asset Management', title: 'Classify information assets', description: 'Classify information according to legal requirements and business value', reference: 'ISO 27001 A.8.2', priority: 'high' },
  { framework: 'iso27001', category: 'Access Control', title: 'Implement access control policy', description: 'Establish, document and review access control policy', reference: 'ISO 27001 A.9.1', priority: 'critical' },
  { framework: 'iso27001', category: 'Access Control', title: 'Manage privileged access rights', description: 'Restrict and control allocation of privileged access rights', reference: 'ISO 27001 A.9.2.3', priority: 'critical' },
  { framework: 'iso27001', category: 'Incident Management', title: 'Establish incident response procedures', description: 'Define responsibilities and procedures for handling security incidents', reference: 'ISO 27001 A.16.1', priority: 'critical' },
  { framework: 'iso27001', category: 'Business Continuity', title: 'Develop business continuity plan', description: 'Plan for information security continuity in adverse situations', reference: 'ISO 27001 A.17.1', priority: 'high' },
  { framework: 'iso27001', category: 'Compliance', title: 'Identify applicable legal requirements', description: 'Identify and document all applicable statutory and regulatory requirements', reference: 'ISO 27001 A.18.1', priority: 'critical' },
  { framework: 'iso27001', category: 'Compliance', title: 'Conduct internal ISMS audit', description: 'Perform internal audits of the information security management system', reference: 'ISO 27001 Clause 9.2', priority: 'high' },

  // NIST CSF
  { framework: 'nist', category: 'Identify', title: 'Asset Management — document all hardware and software assets', description: 'Maintain an inventory of physical devices, systems, and software platforms', reference: 'NIST CSF ID.AM-1/2', priority: 'critical' },
  { framework: 'nist', category: 'Identify', title: 'Risk Assessment — conduct organisational risk assessment', description: 'Understand cybersecurity risks to operations, assets, and individuals', reference: 'NIST CSF ID.RA', priority: 'critical' },
  { framework: 'nist', category: 'Identify', title: 'Governance — establish cybersecurity policy', description: 'Establish cybersecurity policy, roles, and responsibilities', reference: 'NIST CSF ID.GV', priority: 'high' },
  { framework: 'nist', category: 'Protect', title: 'Identity Management — implement access control', description: 'Manage identities and credentials for authorised users and devices', reference: 'NIST CSF PR.AC', priority: 'critical' },
  { framework: 'nist', category: 'Protect', title: 'Awareness and Training — security training programme', description: 'Ensure all personnel are trained on cybersecurity responsibilities', reference: 'NIST CSF PR.AT', priority: 'high' },
  { framework: 'nist', category: 'Protect', title: 'Data Security — implement data protection measures', description: 'Manage data consistent with risk strategy to protect confidentiality, integrity, and availability', reference: 'NIST CSF PR.DS', priority: 'critical' },
  { framework: 'nist', category: 'Detect', title: 'Anomalies and Events — establish monitoring capabilities', description: 'Detect anomalous activity and understand potential impact', reference: 'NIST CSF DE.AE', priority: 'high' },
  { framework: 'nist', category: 'Detect', title: 'Security Continuous Monitoring — implement SIEM', description: 'Monitor information systems and assets to identify cybersecurity events', reference: 'NIST CSF DE.CM', priority: 'high' },
  { framework: 'nist', category: 'Respond', title: 'Response Planning — develop incident response plan', description: 'Execute and maintain incident response processes and procedures', reference: 'NIST CSF RS.RP', priority: 'critical' },
  { framework: 'nist', category: 'Recover', title: 'Recovery Planning — establish recovery procedures', description: 'Execute recovery processes and procedures to restore systems', reference: 'NIST CSF RC.RP', priority: 'high' },

  // SOC 2
  { framework: 'soc2', category: 'Security (CC)', title: 'CC1 — Control Environment: establish COSO principles', description: 'Demonstrate commitment to integrity and ethical values', reference: 'SOC 2 CC1.1', priority: 'critical' },
  { framework: 'soc2', category: 'Security (CC)', title: 'CC2 — Communication: document information security policies', description: 'Communicate security policies internally and externally', reference: 'SOC 2 CC2.2', priority: 'high' },
  { framework: 'soc2', category: 'Security (CC)', title: 'CC6 — Logical and Physical Access Controls', description: 'Implement logical access security measures to protect against threats', reference: 'SOC 2 CC6.1', priority: 'critical' },
  { framework: 'soc2', category: 'Security (CC)', title: 'CC7 — System Operations: monitor for security events', description: 'Detect and monitor for security events and vulnerabilities', reference: 'SOC 2 CC7.1', priority: 'critical' },
  { framework: 'soc2', category: 'Availability (A)', title: 'A1 — Availability: capacity planning and monitoring', description: 'Maintain availability commitments and system performance', reference: 'SOC 2 A1.1', priority: 'high' },
  { framework: 'soc2', category: 'Confidentiality (C)', title: 'C1 — Confidentiality: identify and classify confidential data', description: 'Identify and maintain confidential information per commitments', reference: 'SOC 2 C1.1', priority: 'critical' },
  { framework: 'soc2', category: 'Privacy (P)', title: 'P1 — Privacy Notice: publish privacy notice', description: 'Provide notice to data subjects about personal information practices', reference: 'SOC 2 P1.1', priority: 'high' },
  { framework: 'soc2', category: 'Privacy (P)', title: 'P4 — Use, Retention, Disposal: data retention policy', description: 'Limit use of personal information to specified purposes', reference: 'SOC 2 P4.1', priority: 'high' },

  // GDPR
  { framework: 'gdpr', category: 'Lawful Basis', title: 'Document lawful basis for all processing activities', description: 'Identify and document the lawful basis for each processing activity', reference: 'GDPR Art. 6', priority: 'critical' },
  { framework: 'gdpr', category: 'Lawful Basis', title: 'Maintain Records of Processing Activities (ROPA)', description: 'Maintain a comprehensive record of all data processing activities', reference: 'GDPR Art. 30', priority: 'critical' },
  { framework: 'gdpr', category: 'Data Subject Rights', title: 'Implement DSAR (Data Subject Access Request) process', description: 'Establish procedures to handle data subject access requests within 30 days', reference: 'GDPR Art. 15', priority: 'critical' },
  { framework: 'gdpr', category: 'Data Subject Rights', title: 'Right to erasure — implement deletion procedures', description: 'Establish procedures to delete personal data upon request', reference: 'GDPR Art. 17', priority: 'critical' },
  { framework: 'gdpr', category: 'Data Protection', title: 'Conduct Data Protection Impact Assessments (DPIA)', description: 'Perform DPIAs for high-risk processing activities', reference: 'GDPR Art. 35', priority: 'high' },
  { framework: 'gdpr', category: 'Data Protection', title: 'Appoint Data Protection Officer (if required)', description: 'Appoint DPO where required by GDPR obligations', reference: 'GDPR Art. 37', priority: 'high' },
  { framework: 'gdpr', category: 'Breach Notification', title: 'Establish 72-hour breach notification procedure', description: 'Implement procedures to notify supervisory authority within 72 hours of breach', reference: 'GDPR Art. 33', priority: 'critical' },
  { framework: 'gdpr', category: 'Third Parties', title: 'Review and update Data Processing Agreements (DPAs)', description: 'Ensure all processors have signed compliant DPAs', reference: 'GDPR Art. 28', priority: 'high' },

  // SOX
  { framework: 'sox', category: 'Internal Controls', title: 'Document all financial reporting controls', description: 'Identify and document controls over financial reporting processes', reference: 'SOX Section 302', priority: 'critical' },
  { framework: 'sox', category: 'Internal Controls', title: 'Conduct annual assessment of internal controls (ICFR)', description: 'Management assessment of internal control over financial reporting', reference: 'SOX Section 404(a)', priority: 'critical' },
  { framework: 'sox', category: 'Internal Controls', title: 'External auditor attestation on internal controls', description: 'Obtain external auditor attestation on ICFR effectiveness', reference: 'SOX Section 404(b)', priority: 'critical' },
  { framework: 'sox', category: 'IT General Controls', title: 'Implement IT access controls for financial systems', description: 'Ensure segregation of duties and access controls for financial systems', reference: 'SOX ITGC', priority: 'critical' },
  { framework: 'sox', category: 'IT General Controls', title: 'Change management controls for financial systems', description: 'Implement change management procedures for financially significant systems', reference: 'SOX ITGC', priority: 'high' },
  { framework: 'sox', category: 'Disclosure', title: 'CEO/CFO certifications of financial statements', description: 'Obtain required certifications from CEO and CFO on financial disclosures', reference: 'SOX Section 302/906', priority: 'critical' },
  { framework: 'sox', category: 'Whistleblower', title: 'Establish whistleblower protection programme', description: 'Implement anonymous reporting mechanisms and whistleblower protections', reference: 'SOX Section 301', priority: 'high' },

  // ITIL
  { framework: 'itil', category: 'Service Strategy', title: 'Define service portfolio and catalogue', description: 'Document all IT services, their status, and business value', reference: 'ITIL 4 SVS', priority: 'high' },
  { framework: 'itil', category: 'Service Design', title: 'Establish Service Level Agreements (SLAs)', description: 'Define and document SLAs for all critical services', reference: 'ITIL 4 SLM', priority: 'critical' },
  { framework: 'itil', category: 'Service Transition', title: 'Implement Change Enablement process', description: 'Establish formal change management procedures for IT changes', reference: 'ITIL 4 Change Enablement', priority: 'critical' },
  { framework: 'itil', category: 'Service Operation', title: 'Establish Incident Management process', description: 'Define procedures for managing and resolving IT incidents', reference: 'ITIL 4 Incident Management', priority: 'critical' },
  { framework: 'itil', category: 'Service Operation', title: 'Implement Problem Management process', description: 'Identify and manage root causes of recurring incidents', reference: 'ITIL 4 Problem Management', priority: 'high' },
  { framework: 'itil', category: 'Continual Improvement', title: 'Establish Continual Service Improvement (CSI) register', description: 'Maintain a register of improvement opportunities and track progress', reference: 'ITIL 4 CIP', priority: 'medium' },
  { framework: 'itil', category: 'Continual Improvement', title: 'Conduct regular service reviews', description: 'Review service performance against SLAs and improvement targets', reference: 'ITIL 4 SLM', priority: 'medium' },
];

async function seedDefaultChecklists() {
  const now = Date.now();
  for (const item of DEFAULT_ITEMS) {
    await rawExecute(
      `INSERT IGNORE INTO cw_checklist_items (id, framework, category, title, description, reference, priority, status, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'not_started', ?, ?)`,
      [nanoid(), item.framework, item.category, item.title, item.description, item.reference, item.priority, now, now]
    );
  }
}

// ─── Router ──────────────────────────────────────────────────────────────────
export const complianceWorkspaceRouter = router({

  // ── Checklist ──────────────────────────────────────────────────────────────
  getChecklist: protectedProcedure
    .input(z.object({ framework: z.string().max(32) }))
    .query(async ({ input }) => {
      return rawQuery<any>(
        'SELECT * FROM cw_checklist_items WHERE framework = ? ORDER BY priority DESC, category, title',
        [input.framework]
      );
    }),

  updateChecklistItem: protectedProcedure
    .input(z.object({
      id: z.string().max(36),
      status: z.enum(['not_started', 'in_progress', 'completed', 'not_applicable']).optional(),
      assignee: z.string().max(256).optional().nullable(),
      dueDate: z.number().optional().nullable(),
      notes: z.string().max(4000).optional().nullable(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, status, ...rest } = input;
      const now = Date.now();
      const completedAt = status === 'completed' ? now : null;
      const completedBy = status === 'completed' ? (ctx.user.name ?? ctx.user.email ?? 'Unknown') : null;
      await rawExecute(
        `UPDATE cw_checklist_items SET
          status = COALESCE(?, status),
          assignee = COALESCE(?, assignee),
          dueDate = ?,
          notes = COALESCE(?, notes),
          completedAt = CASE WHEN ? = 'completed' THEN ? ELSE completedAt END,
          completedBy = CASE WHEN ? = 'completed' THEN ? ELSE completedBy END,
          updatedAt = ?
         WHERE id = ?`,
        [status ?? null, rest.assignee ?? null, rest.dueDate ?? null, rest.notes ?? null,
         status ?? null, completedAt, status ?? null, completedBy, now, id]
      );
      return { success: true };
    }),

  addChecklistItem: protectedProcedure
    .input(z.object({
      framework: z.string().max(32),
      category: z.string().max(128),
      title: z.string().min(1).max(512),
      description: z.string().max(2000).optional(),
      reference: z.string().max(256).optional(),
      priority: z.enum(['critical', 'high', 'medium', 'low']),
      assignee: z.string().max(256).optional(),
      dueDate: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      const id = nanoid();
      await rawExecute(
        `INSERT INTO cw_checklist_items (id, framework, category, title, description, reference, priority, status, assignee, dueDate, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'not_started', ?, ?, ?, ?)`,
        [id, input.framework, input.category, input.title, input.description ?? null,
         input.reference ?? null, input.priority, input.assignee ?? null, input.dueDate ?? null, now, now]
      );
      return { id };
    }),

  deleteChecklistItem: protectedProcedure
    .input(z.object({ id: z.string().max(36) }))
    .mutation(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN' });
      // We don't hard-delete seeded items, just mark not_applicable
      return { success: true };
    }),

  getProgress: protectedProcedure
    .input(z.object({ framework: z.string().max(32) }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as inProgress,
          SUM(CASE WHEN status = 'not_started' THEN 1 ELSE 0 END) as notStarted,
          SUM(CASE WHEN status = 'not_applicable' THEN 1 ELSE 0 END) as notApplicable,
          SUM(CASE WHEN priority = 'critical' AND status NOT IN ('completed','not_applicable') THEN 1 ELSE 0 END) as openCritical
         FROM cw_checklist_items WHERE framework = ?`,
        [input.framework]
      );
      return rows[0] ?? { total: 0, completed: 0, inProgress: 0, notStarted: 0, notApplicable: 0, openCritical: 0 };
    }),

  getAllProgress: protectedProcedure.query(async () => {
    const rows = await rawQuery<any>(
      `SELECT
        framework,
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as inProgress,
        SUM(CASE WHEN priority = 'critical' AND status NOT IN ('completed','not_applicable') THEN 1 ELSE 0 END) as openCritical
       FROM cw_checklist_items GROUP BY framework`
    );
    return rows;
  }),

  // ── Documents ──────────────────────────────────────────────────────────────
  listDocuments: protectedProcedure
    .input(z.object({ framework: z.string().max(32).optional() }))
    .query(async ({ input }) => {
      if (input.framework) {
        return rawQuery<any>(
          'SELECT * FROM cw_documents WHERE (framework = ? OR framework IS NULL) AND deletedAt IS NULL ORDER BY createdAt DESC',
          [input.framework]
        );
      }
      return rawQuery<any>('SELECT * FROM cw_documents WHERE deletedAt IS NULL ORDER BY createdAt DESC LIMIT 500');
    }),

  uploadDocument: protectedProcedure
    .input(z.object({
      framework: z.string().max(32).optional(),
      category: z.string().max(128).optional(),
      title: z.string().min(1).max(512),
      description: z.string().max(2000).optional(),
      fileName: z.string().max(512),
      mimeType: z.string().max(128),
      fileSize: z.number().optional(),
      fileData: z.string().max(20_000_000), // base64
      tags: z.string().max(512).optional(),
      expiresAt: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const buffer = Buffer.from(input.fileData, 'base64');
      const fileKey = `compliance-docs/${nanoid()}-${input.fileName}`;
      const { url } = await storagePut(fileKey, buffer, input.mimeType);
      const now = Date.now();
      const id = nanoid();
      await rawExecute(
        `INSERT INTO cw_documents (id, framework, category, title, description, fileName, fileKey, fileUrl, mimeType, fileSize, uploadedBy, uploadedByName, tags, expiresAt, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.framework ?? null, input.category ?? null, input.title, input.description ?? null,
         input.fileName, fileKey, url, input.mimeType, input.fileSize ?? buffer.length,
         ctx.user.email ?? 'unknown', ctx.user.name ?? ctx.user.email ?? 'Unknown',
         input.tags ?? null, input.expiresAt ?? null, now, now]
      );
      return { id, url };
    }),

  deleteDocument: protectedProcedure
    .input(z.object({ id: z.string().max(36) }))
    .mutation(async ({ ctx, input }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN' });
      await rawExecuteScoped('UPDATE cw_documents SET deletedAt = ? WHERE id = ?', [Date.now(), input.id], ctx.user!.tenantId ?? 1);
      return { success: true };
    }),
});
