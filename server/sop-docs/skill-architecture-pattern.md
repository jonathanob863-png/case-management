# Skill Architecture Pattern — Standard for TriveraCore Skill Definitions

**Category:** Engineering Standards  
**Version:** 1.0  
**Source:** Adapted from K-Dense-AI/scientific-agent-skills (Apache 2.0)

---

## Purpose

This document defines the standard metadata schema for all TriveraCore skills — reusable, composable units of domain knowledge that can be invoked by AI agents, the SOP Bot, and automated workflows. The pattern is adapted from the YAML-first architecture used by the scientific-agent-skills project, which structures each skill as a self-contained directory with explicit metadata, prerequisites, and validation criteria.

---

## Skill Directory Structure

Each skill lives in its own directory under the relevant module:

```
skills/
  {skill-slug}/
    SKILL.yaml          ← Metadata manifest (required)
    SKILL.md            ← Human-readable instructions (required)
    examples/           ← Example inputs/outputs (optional)
    tests/              ← Validation test cases (optional)
```

---

## SKILL.yaml Schema

```yaml
# ─── Identity ────────────────────────────────────────────────────────────────
name: "Analysing Indicators of Compromise"
slug: "analysing-indicators-of-compromise"
version: "1.0.0"

# ─── Classification ──────────────────────────────────────────────────────────
domain: "cybersecurity"                    # Top-level domain
subdomain: "threat-intelligence"           # Specific area within domain
category: "analysis"                       # Functional category
tags:
  - ioc
  - malware
  - threat-hunting
  - siem

# ─── Difficulty & Prerequisites ──────────────────────────────────────────────
difficulty: "intermediate"                 # beginner | intermediate | advanced | expert
prerequisites:
  - "basic-network-security"
  - "log-analysis-fundamentals"

# ─── Framework Mappings ──────────────────────────────────────────────────────
frameworks:
  mitre_attack:
    tactics:
      - "TA0043"    # Reconnaissance
      - "TA0001"    # Initial Access
    techniques:
      - "T1566"     # Phishing
      - "T1190"     # Exploit Public-Facing Application
  nist_csf:
    functions:
      - "DE.CM"     # Detect → Continuous Monitoring
      - "RS.AN"     # Respond → Analysis
  iso_27001:
    controls:
      - "A.12.4"    # Logging and Monitoring

# ─── Execution ───────────────────────────────────────────────────────────────
estimated_duration: "15-30 minutes"
tools_required:
  - "VirusTotal"
  - "AbuseIPDB"
  - "Shodan"
outputs:
  - type: "report"
    format: "markdown"
    description: "IOC analysis report with risk scoring"
  - type: "ioc_list"
    format: "json"
    description: "Structured list of confirmed IOCs"

# ─── Quality ─────────────────────────────────────────────────────────────────
validation:
  success_criteria:
    - "All IOCs classified by type (IP, domain, hash, URL)"
    - "Risk score assigned to each IOC (1-10)"
    - "At least one external source cross-referenced per IOC"
  failure_modes:
    - "Incomplete IOC extraction"
    - "False positive rate > 20%"
```

---

## Integration Points

### SOP Bot
When a user asks the SOP Bot about a cybersecurity topic, the bot queries the `cybersec_skills` table (which stores the 754 Anthropic skills) and matches by subdomain, tags, and framework mappings. The SKILL.yaml metadata enables precise retrieval.

### Search Builder
The `tools_required` field in each skill maps directly to the OSINT Tool Registry (`osint_tool_registry` table). When an analyst selects a skill, the system can pre-populate the Search Builder with the required tools.

### Training Plans
The `difficulty` and `prerequisites` fields feed into the Training & Development module, enabling automated skill-gap analysis and learning path generation.

### Automated Workflows (xyOps)
Skills with well-defined `outputs` and `validation.success_criteria` can be orchestrated as xyOps jobs, with the validation criteria used as automated quality gates.

---

## Naming Conventions

| Field | Convention | Example |
|-------|-----------|---------|
| `slug` | lowercase-kebab-case | `analysing-indicators-of-compromise` |
| `domain` | lowercase single word | `cybersecurity` |
| `subdomain` | lowercase-kebab-case | `threat-intelligence` |
| `tags` | lowercase, no spaces | `ioc`, `malware`, `threat-hunting` |
| `difficulty` | enum | `beginner`, `intermediate`, `advanced`, `expert` |

---

## Migration Path

Existing SOPs in TriveraCore can be progressively enriched with SKILL.yaml metadata:

1. **Phase 1 (Current):** Cybersecurity skills from Anthropic are stored in `cybersec_skills` with subdomain, tags, and framework mappings.
2. **Phase 2:** Add SKILL.yaml manifests to existing SOP documents, starting with investigation and compliance SOPs.
3. **Phase 3:** Build a skill composer UI that lets analysts chain skills into multi-step workflows.

---

## References

- [K-Dense-AI/scientific-agent-skills](https://github.com/K-Dense-AI/scientific-agent-skills) — Original architecture pattern (Apache 2.0)
- [Anthropic-Cybersecurity-Skills](https://github.com/mukul975/Anthropic-Cybersecurity-Skills) — 754 cybersecurity skills with MITRE ATT&CK mappings
- [claude-code-best-practice](https://github.com/shanraisshan/claude-code-best-practice) — Agent coding patterns and skill decomposition
