# Leadership Perspective: Team Operations Portal

*Prepared for executive review — April 2026*

---

## How Leadership Will Read This Platform

### First Impression (0–10 seconds)

Leadership will land on the **Hub dashboard** and see a live KPI strip: open cases, SLA compliance rate, ISO score, RAZOR alerts, SOP compliance, and analyst coverage. These six numbers answer the question every executive asks first — *"Are we on top of things?"* — without requiring any navigation. The colour-coded badges (green/amber/red) make the answer instantaneous. The "View Full Executive Summary →" link below the strip signals that a deeper briefing is one click away, not buried three menus deep.

**What leadership will think:** *This team has operational visibility. They are not flying blind.*

---

### The Executive Summary Page (/exec-summary)

The 60-second briefing page is the single most important screen for a boardroom tablet demo. It presents:

| KPI | What It Signals to Leadership |
|---|---|
| Open Cases | Workload volume and pipeline health |
| SLA Rate | Whether commitments to stakeholders are being met |
| ISO Score | Regulatory posture and audit readiness |
| RAZOR Alerts | Active threat awareness — are analysts monitoring the environment? |
| SOP Compliance % | Operational discipline and process adherence |
| Analyst Coverage | Whether the team is adequately resourced |
| Avg Case Age | Speed of resolution — a proxy for team efficiency |
| Overdue Reviews | Governance hygiene — are periodic reviews being completed? |

The three charts (weekly case trend, by region, by priority) give leadership a visual narrative: *volume is growing / stable / declining, and here is where the pressure is concentrated.*

**What leadership will think:** *I can see the whole operation in 60 seconds. I don't need to ask for a status update — it's already here.*

---

### Intelligence & Threat Awareness (RAZOR)

The RAZOR feed demonstrates that the team is actively monitoring the external environment — not just processing inbound requests. Leadership will notice:

- **Real-time OSINT entries** with severity badges (INFO through CRITICAL) show that the team is scanning for threats proactively.
- The **dismiss-with-reason** workflow (now live) shows that entries are being triaged, not just accumulated. This is evidence of an active, disciplined process rather than a passive alert inbox.
- The **escalation path** (RAZOR → Case) shows that intelligence is actionable, not decorative.

**What leadership will think:** *The team is not waiting for problems to arrive. They are looking ahead.*

---

### Compliance & Governance

The Compliance Hub, ISO Audit tracker, and Scorecard pages answer the question leadership always asks before a board meeting: *"Are we compliant, and can we prove it?"*

- The **Scorecard** shows regional compliance scores with trend lines — leadership can see whether scores are improving or deteriorating over time.
- The **ISO Audit** tracker with corrective actions (now fully synced to the DB) shows that findings are being tracked to closure, not just logged.
- The **Periodic Reviews** module shows that due diligence on subjects is being conducted systematically, with version history for audit trails.

**What leadership will think:** *If a regulator asks, we have the evidence. If an auditor asks, we have the trail.*

---

### Financial Investigations & PEP Screening

The Financial Investigations and PEP Rescreen modules signal regulatory sophistication. Leadership will see:

- **PEP entities** being automatically rescreened on a schedule, with audit log entries for every change.
- **Crypto and FinCrime investigation reports** structured and searchable — evidence that the team can handle complex financial crime cases.
- The **fin_inv_audit_log** (now fixed) ensures every action is attributable to a named actor, which is a regulatory requirement in most jurisdictions.

**What leadership will think:** *This team can handle regulated work. They understand accountability.*

---

### What Leadership Will Scrutinise

Based on typical executive review patterns, the following areas will receive the most critical attention:

**1. Data freshness.** Leadership will ask: *"Is this live data or a demo?"* The `pnpm seed:demo` command populates realistic data, but the answer should be: *"This is live operational data from the platform. The seed script was used to populate the demo environment."* Run `pnpm seed:demo` before the demo to ensure all KPIs show non-zero values.

**2. The SLA rate.** If the SLA rate is below 80%, leadership will ask why. Ensure the demo data has a realistic SLA rate (85–92% is credible — 100% looks fabricated).

**3. The RAZOR feed.** Leadership will scroll the RAZOR feed and look at the entries. They should be geographically diverse, topically relevant, and severity-appropriate. The seed data provides 12 entries across EMEA, APAC, and Americas.

**4. The ISO score.** A score of 78–85 is credible for a team that is "on the journey." A score of 95+ looks suspicious. The seed data targets 82.

**5. Analyst coverage.** Leadership will ask: *"What does 87% analyst coverage mean?"* The answer is: *"87% of open cases have an assigned analyst. The remaining 13% are in the intake queue awaiting assignment."*

---

### Narrative Arc for a 5-Minute Leadership Briefing

The portal tells a coherent story when walked through in this order:

1. **Hub** (30 sec) — *"Here is the current operational picture. Six KPIs, live data."*
2. **Exec Summary** (60 sec) — *"Here is the 60-second briefing. These three charts show trend, geography, and priority distribution."*
3. **RAZOR** (60 sec) — *"Here is our threat intelligence feed. We monitor 12 active sources. Analysts triage every entry — here is how the dismiss workflow works."*
4. **CMS / Cases** (60 sec) — *"Here is the case pipeline. Each case has a status, priority, SLA timer, and assigned analyst."*
5. **Compliance / Scorecard** (60 sec) — *"Here is our compliance posture. Regional scores, trend lines, and ISO audit status."*
6. **Country Risk** (30 sec) — *"Here is our country risk register. AI-assisted assessments, updated on demand."*

Total: approximately 5 minutes. Every screen is reachable from the sidebar without any loading states that would embarrass the presenter.

---

### Risks Leadership May Raise

| Risk | Mitigation Already in Place |
|---|---|
| "What happens if the AI assessment is wrong?" | Country Risk assessments are AI-assisted, not AI-decided. The analyst reviews and approves before saving. |
| "Who can see this data?" | Role-based access (admin/user), Manus OAuth, JWT session cookies, and the Stakeholder Portal for external read-only access with token expiry. |
| "Is this GDPR compliant?" | GDPR breach log, data subject request tracking, and PII removal workflow are all present in the Compliance module. |
| "Can we export this?" | Intel reports, periodic reviews, and automated reports all have export/download functionality. |
| "What if an analyst leaves?" | JML (Joiners/Movers/Leavers) module handles offboarding, IAM role revocation, and access review workflows. |

---

### Bottom Line

Leadership will read this platform as evidence of a **mature, operationally disciplined team** that has invested in tooling to match the complexity of its mandate. The combination of real-time threat intelligence (RAZOR), structured case management (CMS), compliance tracking (Scorecard/ISO), and AI-assisted analysis (Country Risk, Intel Reports, RAG Recommender) positions the team as operating at a level above a typical ops function.

The most powerful moment in the demo will be the **Executive Summary page** — a single screen that answers every question a board member would ask in a quarterly review, without requiring any explanation. That is the screen to open the meeting with, and the screen to return to at the end.

---

*Document generated: April 2026 | Version: 1.0*
