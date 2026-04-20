# Agent Security Scanning — Standard Operating Procedure

**Version:** 1.0  
**Owner:** Security Operations  
**Last Reviewed:** Q2 2026  
**Classification:** Internal Use Only  
**SOP Type:** sop  
**Estimated Minutes:** 30  
**Tool Key:** mcp-security

---

### 1. Purpose

This SOP defines the process for scanning TriveraCore's AI agent components — including agentic pipelines, MCP server configurations, agent skills, and the platform assistant — for security vulnerabilities such as prompt injections, tool poisoning, toxic flows, and malware payloads. The procedure uses Snyk Agent Scan (snyk/agent-scan), an open-source security scanner purpose-built for AI agent ecosystems.

---

### 2. Scope

This SOP applies to all personnel responsible for AI security, platform engineering, and DevSecOps. It covers both ad-hoc manual scans and integration into CI/CD pipelines.

---

### 3. Roles and Responsibilities

| Role | Responsibility |
| --- | --- |
| **Platform Engineer** | Run agent scans during development and before deployments. Remediate findings rated High or Critical. |
| **Security Analyst** | Review scan reports, triage findings, and escalate unresolved issues to the Security Lead. |
| **Security Lead / Admin** | Approve risk acceptances for Medium/Low findings. Maintain the Snyk API token and scan schedule. |
| **DevOps** | Integrate agent scanning into CI/CD pipelines. Ensure scans run on every PR that modifies agent skills or MCP configurations. |

---

### 4. Prerequisites

| Requirement | Details |
| --- | --- |
| **Snyk Account** | Free account at [snyk.io](https://snyk.io). API token from Account Settings → API Token. |
| **uv (Python)** | Install via `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| **Environment Variable** | `export SNYK_TOKEN=your-api-token-here` |

---

### 5. Working Instructions

#### 5.1 Full Machine Scan (MCP Servers + Agent Skills)

```bash
# Scan all auto-discovered MCP configs and agent skills
uvx snyk-agent-scan@latest --skills
```

This auto-discovers configurations for Claude Code/Desktop, Cursor, Windsurf, Gemini CLI, VS Code, and other supported agents.

#### 5.2 Targeted Skill Scan

```bash
# Scan a specific skill file
uvx snyk-agent-scan@latest --skills ~/path/to/SKILL.md

# Scan a directory of skills
uvx snyk-agent-scan@latest --skills ~/.claude/skills
```

#### 5.3 MCP Configuration Scan

```bash
# Scan a specific MCP config
uvx snyk-agent-scan@latest ~/.vscode/mcp.json
```

#### 5.4 JSON Output for CI Integration

```bash
# Output results in JSON for automated processing
uvx snyk-agent-scan@latest --skills --json > agent-scan-results.json
```

#### 5.5 Inspect Mode (No Verification)

```bash
# Print tool descriptions without running security checks
uvx snyk-agent-scan@latest inspect
```

---

### 6. Detected Security Risks

Agent Scan detects 15+ distinct security risk categories:

| Category | Risk Type | Severity |
| --- | --- | --- |
| **MCP Servers** | Prompt Injection | Critical |
| **MCP Servers** | Tool Poisoning | Critical |
| **MCP Servers** | Tool Shadowing | High |
| **MCP Servers** | Toxic Flows | High |
| **Agent Skills** | Prompt Injection | Critical |
| **Agent Skills** | Malware Payloads | Critical |
| **Agent Skills** | Untrusted Content | High |
| **Agent Skills** | Credential Handling | High |
| **Agent Skills** | Hardcoded Secrets | Medium |

---

### 7. Remediation Workflow

1. **Critical/High findings:** Remediate immediately. Block deployment until resolved. Create a case in the Case Management System.
2. **Medium findings:** Remediate within 5 business days. Log in the MCP Security module's audit trail.
3. **Low findings:** Review and accept risk or remediate within the next sprint. Document risk acceptance in the MCP Security module.
4. **False positives:** Document in the scan results and flag for exclusion in future scans using `--storage-file`.

---

### 8. Recommended Scan Schedule

| Trigger | Scope |
| --- | --- |
| **Every PR** (CI/CD) | Changed agent skills and MCP configs only |
| **Weekly** (scheduled) | Full machine scan with `--skills` flag |
| **Before deployment** | Full scan of all production agent components |
| **After adding new MCP server** | Targeted scan of the new configuration |

---

### 9. References

- [snyk/agent-scan on GitHub](https://github.com/snyk/agent-scan) — Apache 2.0 licensed
- [Agent Scan Technical Report](https://github.com/snyk/agent-scan/blob/main/docs/skills-report.md) — Emerging threats in the agent skill ecosystem
- [MCP Security Notification: Tool Poisoning Attacks](https://github.com/snyk/agent-scan#further-reading)
- TriveraCore MCP Security Module — `/mcp-security` in the platform dashboard
