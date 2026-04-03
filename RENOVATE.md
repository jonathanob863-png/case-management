# Renovate Bot — Activation Guide

Renovate Bot keeps dependencies continuously patched by opening PRs automatically. The `renovate.json` config in this repository is already committed and ready to activate.

## Activation Steps

1. **Install the Renovate GitHub App**
   Visit [github.com/apps/renovate](https://github.com/apps/renovate) and click **Install**.

2. **Grant repository access**
   Select this repository (or "All repositories") when prompted.

3. **That's it** — Renovate will open an onboarding PR within minutes to confirm the config, then begin managing dependencies.

## What Renovate Does

| Update type | Behaviour |
|---|---|
| **Patch** (e.g. `1.2.3 → 1.2.4`) | Auto-merged if CI passes (audit + type-check + tests + build) |
| **Minor** (e.g. `1.2.x → 1.3.0`) | Batched into a weekly PR on Mondays — requires manual review |
| **Major** (e.g. `1.x → 2.0.0`) | Individual PR, never auto-merged — requires manual review |
| **Security** (Dependabot alerts) | Opened immediately regardless of schedule |

## Config Summary (`renovate.json`)

```json
{
  "extends": ["config:recommended"],
  "automerge": true,
  "automergeType": "pr",
  "automergeStrategy": "squash",
  "schedule": ["every weekend"],
  "packageRules": [
    { "matchUpdateTypes": ["patch"], "automerge": true },
    { "matchUpdateTypes": ["minor", "major"], "automerge": false, "groupName": "minor-and-major" }
  ]
}
```

## CI Integration

Auto-merge only triggers after **all three CI jobs pass**:
1. `Audit, Type-check & Test` — security audit + TS check + vitest suite
2. `Build check` — production Vite + esbuild build
3. `Health smoke test` — live `/api/health` endpoint check (main branch only)

## Manual Override

To prevent Renovate from touching a specific dependency, add it to `ignoreDeps` in `renovate.json`:

```json
{
  "ignoreDeps": ["some-package"]
}
```
