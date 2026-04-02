# Hours Capacity Management — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal — Managers / SOMs

---

## 1. Purpose

The Hours Capacity view provides real-time visibility into analyst availability versus actual hours logged, enabling managers to make informed decisions on workload distribution, hiring needs, and SLA commitments.

---

## 2. Scope

Applicable to Managers and SOMs. Analysts may view their own capacity data but cannot edit others' records.

---

## 3. Key Concepts

| Term | Definition |
|---|---|
| **Available Hours** | Total contracted hours for the week, minus PTO and public holidays |
| **Logged Hours** | Actual hours recorded against cases and tasks for the week |
| **Utilisation %** | Logged Hours ÷ Available Hours × 100 |
| **Capacity Snapshot** | A weekly record of available vs. logged hours per analyst |

---

## 4. Setting Weekly Capacity

1. Navigate to **Hours & Capacity** in the sidebar
2. Select the relevant week using the week picker
3. Click **Set Capacity** for each analyst
4. Enter **Available Hours** (default: 40h for full-time; adjust for PTO, part-time, or public holidays)
5. Click **Save** — the capacity record is created for that week

Capacity records feed directly into the auto-assign logic in the Service Request Portal.

---

## 5. Logging Hours Against Cases

Analysts log hours directly from the Case Management view:
1. Open a case
2. Click **Log Hours**
3. Enter hours worked and a brief description
4. Click **Save**

Hours are aggregated weekly and reflected in the capacity view.

---

## 6. Interpreting Utilisation

| Utilisation % | Status | Action |
|---|---|---|
| 0–50% | Under-utilised | Review workload distribution; consider additional assignments |
| 51–80% | Healthy | No action required |
| 81–95% | Near capacity | Monitor closely; avoid new high-priority assignments |
| 96–100%+ | At/over capacity | Do not assign new work without removing existing tasks |

---

## 7. Capacity Snapshots

Managers can save a weekly snapshot to preserve a point-in-time record of team capacity. Snapshots are used in:
- Weekly Ops Reports
- QBR Pack generation
- Trend analysis over time

---

## 8. Integration with Auto-Assign

When a Service Request is submitted, the auto-assign engine queries the current week's capacity data and selects the analyst with the lowest utilisation who is also on shift. Keeping capacity data current is therefore critical to accurate auto-assignment.

---

## 9. Escalation

If an analyst's utilisation exceeds 100% for two consecutive weeks, escalate to the Team Lead for workload review and potential resource request.
