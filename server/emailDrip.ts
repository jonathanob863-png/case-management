/**
 * emailDrip.ts — Email drip sequence engine
 *
 * Handles:
 * 1. Enqueueing drip emails when triggers fire (whitepaper download, demo booking, etc.)
 * 2. Processing the queue on a timer (sends due emails via SMTP)
 * 3. HTML email templates for each sequence step
 *
 * SMTP config required: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
 * When SMTP is not configured, emails are logged to console but not sent.
 */
import { ENV } from "./_core/env";
import { logger } from "./logger";

/* ─── Types ──────────────────────────────────────────────────────────────── */
type TriggerEvent = "whitepaper_download" | "demo_booking" | "trial_signup" | "inquiry";

interface EnqueueParams {
  triggerEvent: TriggerEvent;
  recipientEmail: string;
  recipientName: string;
  company?: string;
  metadata?: Record<string, unknown>;
}

/* ─── Email Templates ────────────────────────────────────────────────────── */
const BRAND = {
  color: "#059669",
  name: "TriveraCore",
  tagline: "Intelligence, Investigations & Audit Platform",
  url: ENV.appBaseUrl || "https://triveracore.com",
};

function baseTemplate(title: string, body: string, ctaText?: string, ctaUrl?: string): string {
  const cta = ctaText && ctaUrl
    ? `<div style="text-align:center;margin:32px 0"><a href="${ctaUrl}" style="display:inline-block;padding:14px 32px;background:${BRAND.color};color:#fff;text-decoration:none;border-radius:8px;font-weight:600;font-size:15px">${ctaText}</a></div>`
    : "";
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
<div style="max-width:600px;margin:0 auto;padding:40px 20px">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1)">
    <div style="background:linear-gradient(135deg,#0f172a,#1e293b);padding:24px 32px;text-align:center">
      <h1 style="margin:0;color:#fff;font-size:20px;letter-spacing:1px">${BRAND.name}</h1>
      <p style="margin:4px 0 0;color:#94a3b8;font-size:12px">${BRAND.tagline}</p>
    </div>
    <div style="padding:32px">
      <h2 style="margin:0 0 16px;color:#0f172a;font-size:22px">${title}</h2>
      <div style="color:#475569;font-size:15px;line-height:1.7">${body}</div>
      ${cta}
    </div>
    <div style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center">
      <p style="margin:0;color:#94a3b8;font-size:12px">&copy; ${new Date().getFullYear()} ${BRAND.name}. All rights reserved.</p>
      <p style="margin:4px 0 0;color:#94a3b8;font-size:11px">You received this email because you interacted with ${BRAND.name}.</p>
    </div>
  </div>
</div>
</body></html>`;
}

function getTemplate(key: string, name: string, _metadata?: Record<string, unknown>): string {
  const firstName = name.split(" ")[0] || "there";
  const url = BRAND.url;

  const templates: Record<string, { title: string; body: string; ctaText?: string; ctaUrl?: string }> = {
    // ── White Paper Drip ──
    whitepaper_welcome: {
      title: `Welcome, ${firstName}`,
      body: `<p>Thank you for downloading the TriveraCore White Paper. You now have access to our comprehensive analysis of unified intelligence operations — covering platform architecture, security posture, market positioning, and ROI modelling.</p>
<p>The white paper covers how organisations are consolidating 6+ separate tools into a single platform, achieving 20–30% cost savings while improving operational efficiency.</p>
<p>If you have any questions about the content, simply reply to this email.</p>`,
      ctaText: "Read the White Paper",
      ctaUrl: `${url}/white-paper`,
    },
    whitepaper_followup: {
      title: "Key Takeaways You Might Have Missed",
      body: `<p>Hi ${firstName},</p>
<p>We wanted to highlight three insights from the TriveraCore White Paper that our clients find most valuable:</p>
<ol>
<li><strong>Tool Consolidation ROI</strong> — Organisations replacing Dataminr, Kaseware, ServiceNow GRC, and World-Check with TriveraCore report 20–30% cost reduction and 40% faster case turnaround.</li>
<li><strong>AI-Assisted Intelligence</strong> — The Sentinel AI engine auto-classifies threats, drafts investigation reports, and generates weekly recaps — reducing analyst workload by 60%.</li>
<li><strong>Compliance by Design</strong> — 198 built-in controls across ISO 27001, DORA, NIST, SOX, and ITIL mean compliance is embedded, not bolted on.</li>
</ol>
<p>Want to see how this works in practice? Our case studies show real-world results.</p>`,
      ctaText: "View Case Studies",
      ctaUrl: `${url}/case-studies`,
    },
    whitepaper_demo_invite: {
      title: "See TriveraCore in Action",
      body: `<p>Hi ${firstName},</p>
<p>Now that you have explored the white paper, the best way to understand TriveraCore is to see it live. We offer a 30-minute personalised walkthrough tailored to your team's specific needs.</p>
<p>During the demo, you will see:</p>
<ul>
<li>Real-time OSINT monitoring with AI classification</li>
<li>End-to-end case management with automated workflows</li>
<li>Compliance dashboards with 198 auditable controls</li>
<li>AI-powered report generation and weekly recaps</li>
</ul>
<p>No sales pressure, no credit card required. Just a focused look at what the platform can do for your team.</p>`,
      ctaText: "Book Your Demo",
      ctaUrl: `${url}/book-demo`,
    },

    // ── Demo Booking Drip ──
    demo_confirmation: {
      title: "Your Demo is Confirmed",
      body: `<p>Hi ${firstName},</p>
<p>Your TriveraCore demo has been booked. We will confirm the exact time within 24 hours and send you a calendar invite.</p>
<p><strong>What to expect:</strong></p>
<ul>
<li>30-minute personalised walkthrough</li>
<li>Tailored to your team's use cases</li>
<li>Live platform — real data, real workflows</li>
<li>Q&A with our solutions team</li>
</ul>
<p>Feel free to invite colleagues — there is no limit on attendees.</p>`,
    },
    demo_preparation: {
      title: "Preparing for Your Demo",
      body: `<p>Hi ${firstName},</p>
<p>Your TriveraCore demo is coming up. To make the most of our time together, here are a few things to consider:</p>
<ol>
<li><strong>Current tools</strong> — Which platforms does your team currently use for OSINT, case management, or compliance?</li>
<li><strong>Key pain points</strong> — What takes the most time or causes the most friction in your current workflow?</li>
<li><strong>Team structure</strong> — How many analysts, managers, and stakeholders would use the platform?</li>
</ol>
<p>You can also explore our ROI calculator to see estimated savings before the demo.</p>`,
      ctaText: "Calculate Your ROI",
      ctaUrl: `${url}/roi-calculator`,
    },
    demo_followup: {
      title: "Thank You for Exploring TriveraCore",
      body: `<p>Hi ${firstName},</p>
<p>Thank you for taking the time to see TriveraCore in action. We hope the demo gave you a clear picture of how the platform can streamline your operations.</p>
<p><strong>Next steps:</strong></p>
<ul>
<li><strong>Start a free trial</strong> — 30 days, unlimited seats, no credit card required</li>
<li><strong>Review pricing</strong> — Flat site licence with 20–30% savings vs separate tools</li>
<li><strong>Compare alternatives</strong> — See how TriveraCore stacks up against individual tools</li>
</ul>
<p>If you have any questions or would like to discuss a tailored implementation plan, simply reply to this email.</p>`,
      ctaText: "Start Free Trial",
      ctaUrl: `${url}/pricing`,
    },

    // ── Trial Signup Drip ──
    trial_welcome: {
      title: `Welcome to TriveraCore, ${firstName}`,
      body: `<p>Your 30-day free trial is now active. Here is how to get the most out of it:</p>
<ol>
<li><strong>Explore the Hub</strong> — Your central command centre with all 10 workspaces</li>
<li><strong>Create a test case</strong> — Use Case Management to see the full lifecycle</li>
<li><strong>Try the AI</strong> — Ask the AI assistant to draft a report or summarise a case</li>
<li><strong>Check compliance</strong> — Browse the 198 built-in controls in the Compliance workspace</li>
</ol>
<p>Need help? The SOP Library and AI assistant are available 24/7 inside the platform.</p>`,
      ctaText: "Go to Dashboard",
      ctaUrl: `${url}/hub`,
    },
    trial_day3: {
      title: "3 Things to Try This Week",
      body: `<p>Hi ${firstName},</p>
<p>You are 3 days into your TriveraCore trial. Here are three features our users find most impressive:</p>
<ol>
<li><strong>RAZOR Intelligence</strong> — Set up a keyword monitor and watch the Sentinel AI auto-classify incoming intelligence in real time.</li>
<li><strong>AI Report Writer</strong> — Open any report template and click the AI button on any section. Watch it draft professional intelligence content in seconds.</li>
<li><strong>Weekly Recap Generator</strong> — One click to generate a formatted summary of the week's activity, ready to share with leadership.</li>
</ol>`,
      ctaText: "Open TriveraCore",
      ctaUrl: `${url}/hub`,
    },
    trial_day7: {
      title: "How Is Your Trial Going?",
      body: `<p>Hi ${firstName},</p>
<p>You are one week into your TriveraCore trial. We would love to hear how it is going.</p>
<p>A few questions to consider:</p>
<ul>
<li>Have you been able to replicate your current workflows in TriveraCore?</li>
<li>Is there a specific feature you would like to explore further?</li>
<li>Would a quick call with our solutions team be helpful?</li>
</ul>
<p>Simply reply to this email with any feedback or questions — we read every response.</p>`,
      ctaText: "Book a Call",
      ctaUrl: `${url}/book-demo`,
    },
    trial_ending: {
      title: "Your Trial Ends in 7 Days",
      body: `<p>Hi ${firstName},</p>
<p>Your TriveraCore trial expires in 7 days. If you have found value in the platform, now is a great time to review our pricing and choose a plan that fits your team.</p>
<p><strong>What you keep:</strong></p>
<ul>
<li>All cases, reports, and data created during the trial</li>
<li>All compliance configurations and audit trails</li>
<li>All team member accounts and permissions</li>
</ul>
<p>Flat site licence — unlimited seats, 20–30% below buying separate tools.</p>`,
      ctaText: "View Pricing",
      ctaUrl: `${url}/pricing`,
    },

    // ── General Inquiry Drip ──
    inquiry_ack: {
      title: "Thank You for Reaching Out",
      body: `<p>Hi ${firstName},</p>
<p>Thank you for your interest in TriveraCore. We have received your inquiry and a member of our team will be in touch within 24 hours.</p>
<p>In the meantime, you might find these resources helpful:</p>
<ul>
<li><strong>White Paper</strong> — Deep dive into platform architecture and ROI</li>
<li><strong>Case Studies</strong> — Real-world results from intelligence teams</li>
<li><strong>Interactive Demo</strong> — Self-guided tour of the platform</li>
</ul>`,
      ctaText: "Explore TriveraCore",
      ctaUrl: `${url}/demo`,
    },
    inquiry_followup: {
      title: "How TriveraCore Can Help Your Team",
      body: `<p>Hi ${firstName},</p>
<p>Following up on your inquiry — here is a quick overview of how TriveraCore helps teams like yours:</p>
<p><strong>For Intelligence Teams:</strong> Real-time OSINT monitoring, AI-powered threat classification, and automated shift briefs.</p>
<p><strong>For Investigations:</strong> End-to-end case management with AI report writing, entity mapping, and automated archiving.</p>
<p><strong>For Compliance:</strong> 198 built-in controls, audit scheduling, corrective action tracking, and GDPR workflow gates.</p>
<p><strong>For Leadership:</strong> Executive dashboards, ROI tracking, and one-click weekly recaps.</p>
<p>The best way to see it is live. Book a 30-minute demo and we will tailor it to your specific needs.</p>`,
      ctaText: "Book a Demo",
      ctaUrl: `${url}/book-demo`,
    },
  };

  const tmpl = templates[key];
  if (!tmpl) return baseTemplate("TriveraCore Update", `<p>Hi ${firstName}, thank you for your interest in TriveraCore.</p>`);
  return baseTemplate(tmpl.title, tmpl.body, tmpl.ctaText, tmpl.ctaUrl);
}

/* ─── Database Helpers ───────────────────────────────────────────────────── */
async function getDb() {
  const mysql = await import("mysql2/promise");
  return mysql.createConnection(process.env.DATABASE_URL!);
}

/**
 * Enqueue all drip emails for a given trigger event.
 * Called when a user downloads the white paper, books a demo, etc.
 */
export async function enqueueDripEmails(params: EnqueueParams): Promise<number> {
  const conn = await getDb();
  try {
    const [sequences] = await conn.execute(
      "SELECT id, delay_hours FROM email_drip_sequences WHERE trigger_event = ? AND is_active = 1 ORDER BY sort_order",
      [params.triggerEvent]
    ) as any;

    const now = Date.now();
    let count = 0;

    for (const seq of sequences) {
      const scheduledAt = now + seq.delay_hours * 60 * 60 * 1000;
      await conn.execute(
        `INSERT INTO email_drip_queue (sequence_id, recipient_email, recipient_name, company, trigger_event, scheduled_at, status, metadata, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [seq.id, params.recipientEmail, params.recipientName, params.company || "", params.triggerEvent, scheduledAt, JSON.stringify(params.metadata || {}), now]
      );
      count++;
    }

    logger.info(`[EmailDrip] Enqueued ${count} emails for ${params.triggerEvent} → ${params.recipientEmail}`);
    return count;
  } finally {
    await conn.end();
  }
}

/**
 * Process the drip queue — send all emails that are due.
 * Called on a timer (e.g., every 5 minutes).
 */
export async function processDripQueue(): Promise<{ sent: number; failed: number }> {
  const conn = await getDb();
  let sent = 0;
  let failed = 0;

  try {
    const now = Date.now();
    const [pending] = await conn.execute(
      `SELECT q.id, q.recipient_email, q.recipient_name, q.company, q.metadata,
              s.subject, s.template_key, s.name as sequence_name
       FROM email_drip_queue q
       JOIN email_drip_sequences s ON q.sequence_id = s.id
       WHERE q.status = 'pending' AND q.scheduled_at <= ?
       ORDER BY q.scheduled_at ASC
       LIMIT 50`,
      [now]
    ) as any;

    if (pending.length === 0) return { sent: 0, failed: 0 };

    const smtpReady = !!(ENV.smtpHost && ENV.smtpUser && ENV.smtpPass);
    let transporter: any = null;

    if (smtpReady) {
      const nodemailer = await import("nodemailer");
      transporter = nodemailer.createTransport({
        host: ENV.smtpHost,
        port: ENV.smtpPort,
        secure: ENV.smtpPort === 465,
        auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
      });
    }

    for (const item of pending) {
      const metadata = typeof item.metadata === "string" ? JSON.parse(item.metadata) : item.metadata;
      const html = getTemplate(item.template_key, item.recipient_name, metadata);

      if (smtpReady && transporter) {
        try {
          await transporter.sendMail({
            from: ENV.smtpFrom || ENV.smtpUser,
            to: item.recipient_email,
            subject: item.subject,
            html,
          });
          await conn.execute(
            "UPDATE email_drip_queue SET status = 'sent', sent_at = ? WHERE id = ?",
            [Date.now(), item.id]
          );
          sent++;
          logger.info(`[EmailDrip] Sent: "${item.sequence_name}" → ${item.recipient_email}`);
        } catch (err: any) {
          await conn.execute(
            "UPDATE email_drip_queue SET status = 'failed', error_message = ? WHERE id = ?",
            [err.message?.slice(0, 500) || "Unknown error", item.id]
          );
          failed++;
          logger.warn({ err: err.message }, `[EmailDrip] Failed: "${item.sequence_name}" → ${item.recipient_email}:`);
        }
      } else {
        // No SMTP — log and mark as pending (will retry when SMTP is configured)
        logger.info(`[EmailDrip] SMTP not configured. Queued: "${item.sequence_name}" → ${item.recipient_email} (will send when SMTP is set up)`);
      }
    }

    return { sent, failed };
  } finally {
    await conn.end();
  }
}

/**
 * Cancel all pending drip emails for a recipient (e.g., if they unsubscribe).
 */
export async function cancelDripEmails(email: string, triggerEvent?: string): Promise<number> {
  const conn = await getDb();
  try {
    let query = "UPDATE email_drip_queue SET status = 'cancelled' WHERE recipient_email = ? AND status = 'pending'";
    const params: any[] = [email];
    if (triggerEvent) {
      query += " AND trigger_event = ?";
      params.push(triggerEvent);
    }
    const [result] = await conn.execute(query, params) as any;
    return result.affectedRows || 0;
  } finally {
    await conn.end();
  }
}

/**
 * Get drip queue stats for admin dashboard.
 */
export async function getDripStats(): Promise<{
  pending: number;
  sent: number;
  failed: number;
  cancelled: number;
  byTrigger: Array<{ trigger_event: string; pending: number; sent: number }>;
}> {
  const conn = await getDb();
  try {
    const [totals] = await conn.execute(
      `SELECT status, COUNT(*) as count FROM email_drip_queue GROUP BY status`
    ) as any;

    const stats = { pending: 0, sent: 0, failed: 0, cancelled: 0 };
    for (const row of totals) {
      if (row.status in stats) (stats as any)[row.status] = row.count;
    }

    const [byTrigger] = await conn.execute(
      `SELECT trigger_event,
              SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
              SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent
       FROM email_drip_queue GROUP BY trigger_event`
    ) as any;

    return { ...stats, byTrigger };
  } finally {
    await conn.end();
  }
}

/* ─── Scheduler ──────────────────────────────────────────────────────────── */
let intervalId: ReturnType<typeof setInterval> | null = null;

/**
 * Start the drip queue processor. Runs every 5 minutes.
 */
export function startDripProcessor(): void {
  if (intervalId) return;
  logger.info("[EmailDrip] Drip queue processor started (every 5 minutes)");
  intervalId = setInterval(async () => {
    try {
      const result = await processDripQueue();
      if (result.sent > 0 || result.failed > 0) {
        logger.info(`[EmailDrip] Processed: ${result.sent} sent, ${result.failed} failed`);
      }
    } catch (err) {
      logger.warn({ err: err }, "[EmailDrip] Queue processing error:");
    }
  }, 5 * 60 * 1000);

  // Also run immediately on startup
  processDripQueue().catch(() => {});
}

export function stopDripProcessor(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    logger.info("[EmailDrip] Drip queue processor stopped");
  }
}
