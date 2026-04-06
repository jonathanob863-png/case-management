# Training and Development — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All team members, trainers, and managers involved in analyst development
**Tool Key:** training_development
**SOP Type:** sop
**Estimated Minutes:** 60

---

## 1. Purpose

This SOP defines the training and development framework for analysts within the Security Operations team. It covers the onboarding of new analysts, ongoing professional development, and the use of TriveraCore's Training Centre to manage and track training plans. The training curriculum is powered by the SOPs and Working Instructions (WIs) maintained in the portal — the same documents used as operational reference also serve as the training material.

---

## 2. Scope

This SOP applies to all team members involved in training: new analysts being onboarded, existing analysts completing development modules, trainers and mentors supporting trainees, and managers overseeing the training programme.

---

## 3. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| Trainee | Complete assigned training modules. Follow the training plan schedule. Ask questions and seek clarification. Complete assessments. |
| Trainer / Mentor | Support the trainee through their training plan. Provide guidance and feedback. Conduct practical demonstrations. Sign off completed modules. |
| Manager / RTL | Create training plans. Assign trainers. Monitor progress. Approve training completion. |

---

## 4. Training Plan Structure

### 4.1 Automated Plan Generation

Training plans are automatically generated in TriveraCore based on the following inputs:

| Input | Description |
|-------|-------------|
| Trainee Name | The analyst being trained |
| Role / Level | Analyst, Senior Analyst, or Specialist |
| Tools / Modules | Which platform tools the trainee needs to learn (ORP, Due Diligence, IR, RA, etc.) |
| Trainer / Mentor | Who is supporting the trainee |
| Plan Duration | Number of weeks (default: 1 week = 5 days) |
| Start Date | When the training begins (must be a Monday) |

### 4.2 Schedule Structure

Training plans follow a standard working week:
- **Monday to Friday** — 5 working days per week.
- **8 hours per day** — 09:00 to 17:00.
- **1 hour lunch break** — 12:00 to 13:00.
- **7 productive hours per day** — split across training activities.

### 4.3 Daily Schedule Template

| Time | Duration | Activity |
|------|----------|----------|
| 09:00 – 09:30 | 30 min | Morning briefing with trainer — review previous day, set objectives |
| 09:30 – 12:00 | 2.5 hrs | Training Block 1 — SOP/WI study and guided practice |
| 12:00 – 13:00 | 1 hr | Lunch break |
| 13:00 – 15:00 | 2 hrs | Training Block 2 — Practical exercises and tool walkthroughs |
| 15:00 – 15:15 | 15 min | Afternoon break |
| 15:15 – 16:30 | 1.25 hrs | Training Block 3 — Independent practice or assessment |
| 16:30 – 17:00 | 30 min | End of day debrief with trainer — review progress, Q&A |

### 4.4 How the System Builds the Plan

When a manager creates a training plan, the system:
1. Retrieves all SOPs and WIs linked to the selected tools/modules.
2. Calculates the total estimated training time based on the `estimatedMinutes` field of each SOP/WI.
3. Distributes the SOPs/WIs across the available training days, respecting the daily schedule structure.
4. Assigns foundational SOPs first (Analyst Routines, Writing Style Guide) before tool-specific SOPs.
5. Groups related SOPs together (e.g., all Due Diligence types on the same day or consecutive days).
6. Creates a day-by-day schedule with specific SOPs/WIs assigned to each training block.

---

## 5. Training Phases

### 5.1 Phase 1 — Foundation (Days 1–2)

All new analysts begin with foundational training regardless of their assigned tools:

**Day 1:**
- Platform orientation — navigating TriveraCore, understanding the dashboard, sidebar, and modules.
- SOP: Analyst Routines — daily, weekly, and monthly routines.
- Guide: Writing Style and Language Standards — writing standards, analytical language, source credibility.
- SOP: Case Management — how cases are created, assigned, tracked, and closed.

**Day 2:**
- SOP: Intel Monitoring — monitoring routines, alert triage, escalation procedures.
- WI: Video Review (if applicable to role).
- Platform tools walkthrough — hours tracking, PTO calendar, scorecard, weekly recap.

### 5.2 Phase 2 — Tool-Specific Training (Days 3–5+)

After the foundation phase, training focuses on the specific tools the analyst will use:

**Report Tools (assigned based on role):**
- SOP: Online Risk Profile (ORP) — typically the first report tool taught.
- SOP: DDRS Individual — due diligence on individuals.
- SOP: DDRS Entity — due diligence on companies.
- SOP: DDRS Affiliations — affiliation mapping.
- SOP: DDRS Human Rights — human rights due diligence.
- SOP: Investigation Report (IR) — formal investigations.
- SOP: Risk Assessment (RA) — travel and event risk assessments.
- SOP: Financial Crime Report (FCR) — financial crime assessments.
- SOP: Crypto Report — cryptocurrency investigations.

**Each tool-specific training day follows this pattern:**
1. Read the SOP/WI for the tool (morning block).
2. Trainer demonstrates the tool in TriveraCore with a sample case (mid-morning).
3. Trainee completes a practice exercise using the tool (afternoon block 1).
4. Trainer reviews the practice output and provides feedback (afternoon block 2).
5. Trainee completes a second practice exercise independently (if time permits).

### 5.3 Phase 3 — Supervised Practice (Week 2+)

After completing the SOP-based training:
- Trainee works on real cases under supervision.
- All reports are reviewed by the trainer before submission.
- Trainer provides detailed feedback on each report.
- Trainee is gradually given more independence as competence is demonstrated.

---

## 6. Progress Tracking

### 6.1 Module Completion

Each SOP/WI in the training plan is tracked as a module:
- **Not Started** — the trainee has not begun this module.
- **In Progress** — the trainee is currently working through this module.
- **Completed** — the trainee has finished the module and it has been signed off by the trainer.

### 6.2 Assessment

At the end of each tool-specific training module, the trainee completes a practical assessment:
- Produce a sample report using the tool with a provided brief.
- The trainer reviews the sample report against the SOP quality standards.
- The trainer provides written feedback and a pass/fail assessment.
- If the trainee fails, they repeat the practical exercise before moving to the next module.

### 6.3 Training Completion

A training plan is marked as complete when:
- All assigned modules are marked as "Completed".
- All practical assessments have been passed.
- The trainer has signed off the training plan.
- The manager has approved the training completion.

---

## 7. Ongoing Development

### 7.1 Continuous Learning

After initial training is complete:
- Analysts are expected to review updated SOPs/WIs when new versions are published.
- Quarterly skills assessments may be conducted to identify development needs.
- Analysts can request additional training on tools they do not currently use.
- Cross-training opportunities are available to broaden skills across different report types.

### 7.2 Senior Analyst Development

For analysts progressing to Senior Analyst:
- Complete all tool-specific SOPs (not just those assigned to their role).
- Demonstrate competence in reviewing reports produced by other analysts.
- Complete the reviewer training module.
- Shadow a Senior Analyst for a minimum of 2 weeks.

---

## 8. Common Pitfalls

- Rushing through SOPs without understanding the content — training is about competence, not speed.
- Not asking questions during training — trainers expect questions and prefer to address misunderstandings early.
- Skipping the Writing Style Guide — poor writing quality is the most common issue in new analyst reports.
- Not completing practice exercises — reading the SOP alone is not sufficient; practical application is essential.
- Trainers not providing written feedback — verbal feedback is forgotten; written feedback creates a development record.

---

## 9. Related Documents

- All SOPs and WIs in the TriveraCore SOP library (these form the training curriculum).
- SOP: Analyst Routines
- Guide: Writing Style and Language Standards

---

## 10. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
