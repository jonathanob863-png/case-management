# Monitoring Searches — Standard Operating Procedure

**Version:** 1.0
**Owner:** Security Operations
**Last Reviewed:** Q2 2026
**Classification:** Internal Use Only
**Applies To:** All analysts using the Monitoring Searches module
**Tool Key:** monitoring
**SOP Type:** sop
**Estimated Minutes:** 30

---

## 1. Purpose

The Monitoring Searches module in TriveraCore enables analysts to create, manage, and track ongoing open source intelligence (OSINT) searches against subjects, entities, and topics of interest. Unlike one-off research conducted during report production, monitoring searches run continuously and alert analysts when new relevant information is identified. This SOP defines how to create and manage monitoring searches effectively.

---

## 2. Scope

This SOP applies to all analysts who create or manage monitoring searches within TriveraCore.

---

## 3. Process Steps

### 3.1 Creating a Monitoring Search

1. Navigate to the **Monitoring Searches** module from the sidebar menu.
2. Click **+ New Search**.
3. Complete the search configuration:
   - **Search Name** (required) — descriptive name (e.g., "John Smith — Adverse Media Monitoring").
   - **Subject** — the individual, entity, or topic being monitored.
   - **Keywords** — specific search terms. Use multiple keywords for comprehensive coverage. Include known aliases, associated entities, and relevant terms.
   - **Source Categories** — select which source types to monitor (news, regulatory, social media, corporate filings, court records).
   - **Regions** — geographic focus areas.
   - **Language** — language filters for results.
   - **Frequency** — how often the search runs (continuous, daily, weekly).
   - **Linked Case** — the CMS case this search supports.
4. Click **Save and Activate**.

### 3.2 Managing Active Searches

The Monitoring Searches dashboard shows all active searches with:
- Search name and subject.
- Last run date and next scheduled run.
- Number of new results since last review.
- Status indicator (active, paused, expired).

### 3.3 Reviewing Results

1. Click on a search to view its results.
2. New results are highlighted and sorted by relevance.
3. For each result, review the source, content, and relevance.
4. Mark results as: **Relevant** (flag for action), **Noted** (logged for reference), or **Dismissed** (not relevant).
5. Relevant results can be escalated to a RAZOR item or added to the linked case.

### 3.4 Tuning Searches

If a search generates too many irrelevant results or misses relevant information:
1. Open the search configuration.
2. Adjust keywords — add exclusion terms to reduce noise, add synonyms to improve coverage.
3. Adjust source categories or regions to focus the search.
4. Save the updated configuration.

### 3.5 Deactivating a Search

When monitoring is no longer required:
1. Open the search.
2. Click **Deactivate**.
3. Add a note explaining why monitoring is being stopped.
4. The search is archived for audit purposes.

---

## 4. Quality Standards

- Every monitoring search must be linked to a case or operational requirement.
- Results must be reviewed within 24 hours of generation.
- Search configurations must be reviewed and tuned at least monthly.
- Deactivation decisions must be documented.

---

## 5. Common Pitfalls

- Setting keywords too broadly — generates excessive noise and causes alert fatigue.
- Setting keywords too narrowly — misses relevant intelligence.
- Not reviewing results promptly — time-sensitive intelligence loses value.
- Not tuning searches over time — the intelligence landscape changes; searches must adapt.
- Running duplicate searches — check existing searches before creating new ones.

---

## 6. Related Documents

- SOP: Intel Monitoring
- SOP: RAZOR Intelligence
- SOP: Watchlist Management
- SOP: Case Management

---

## 7. Revision History

| Version | Date | Changes | Prepared By |
|---------|------|---------|-------------|
| 1.0 | Q2 2026 | Initial creation for TriveraCore platform | Security Operations |
