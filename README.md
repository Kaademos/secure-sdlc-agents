<!-- asvs-verify: off -->
<!-- (this page quotes invalid ASVS references on purpose, in the demo output) -->
[![CircleCI](https://dl.circleci.com/status-badge/img/gh/Kaademos/secure-sdlc-agents/tree/main.svg?style=svg)](https://dl.circleci.com/status-badge/redirect/gh/Kaademos/secure-sdlc-agents/tree/main)
[![npm version](https://img.shields.io/npm/v/@kaademos/secure-sdlc?logo=npm)](https://www.npmjs.com/package/@kaademos/secure-sdlc)
[![node](https://img.shields.io/node/v/@kaademos/secure-sdlc)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
![OWASP ASVS](https://img.shields.io/badge/OWASP-ASVS%205.0.0-orange)
![Works With](https://img.shields.io/badge/Works%20With-Claude%20%7C%20Cursor%20%7C%20Windsurf%20%7C%20Warp-brightgreen)

# Secure SDLC Agents

**Developer-first security workflows for AI-assisted software development.**
Translate security requirements into practical guardrails, reviewable evidence and
repeatable verification.

This project has two halves, and it keeps them apart on purpose:

- **Advisory — AI agents.** Eight specialist prompts (requirements, threat modelling, code
  and IaC review, compliance, release sign-off) that draft security artefacts for a person
  to review. Their output is a starting point. It can be wrong.
- **Enforced — deterministic checks.** Git hooks, a CI workflow, a release gate and an
  OWASP ASVS 5.0.0 reference verifier. They call no model, need no API key, give the same
  answer on every run, and are the only things here that block anything.

AI-generated guidance complements human security expertise and deterministic controls. It
does not replace either, and nothing in this repository is built on the assumption that it
could.

```bash
npx @kaademos/secure-sdlc@latest demo     # two minutes, local, no API key
```

---

## Two-minute demo

`secure-sdlc demo` runs the enforced checks against **Ledgerly**, a small invoicing API
with 16 seeded vulnerabilities that ships in [`examples/demo-app/`](examples/demo-app/).
No model, no network, no account — the output is the same on every machine:

```text
2. A developer commits a live payment key                         ENFORCED
   │   ✗ CRITICAL SECRET DETECTED — pattern: sk_live_[A-Za-z0-9]{24,}...
   → Commit rejected by the pre-commit hook. The key never entered history.

3. A requirements draft cites ASVS controls that do not exist     ENFORCED
   ✗ docs/security-requirements.md:31  v5.0.0-8.9.9  — no such requirement in ASVS 5.0.0
   ✗ docs/security-requirements.md:35  v4.0.3-2.4.1  — ASVS 4.0.3 IDs are not valid in 5.0.0
   → FAIL. Both bad references caught before anyone relied on them.

4. Someone tries to release it (secure-sdlc gate v0.1.0)          ENFORCED
   ✓ 62 ASVS reference(s) resolve against ASVS 5.0.0
   ✗ OPEN CRITICAL: 6 possible open CRITICAL finding(s) in docs/sast-findings.md
   → NO-GO. The evidence is complete, and it records open CRITICAL findings.

5. Where the AI agents fit                                        ADVISORY
```

The run takes a few seconds; reading it takes about two minutes. Step 5 tells you how to
point an agent at the same app yourself.

## Five-minute onboarding

```bash
cd your-project
npx @kaademos/secure-sdlc@latest init            # docs templates, agents, hooks, CI workflow, config
claude --agent product-manager "Define security requirements for <your feature>"   # advisory draft
npx @kaademos/secure-sdlc@latest asvs verify docs/   # enforced: every ASVS reference is real
npx @kaademos/secure-sdlc@latest status              # where you are; what the gate still needs
```

The only step that takes more than a second is the agent run. Step-by-step, with what to
expect at each point and what to do when it goes wrong: **[docs/quickstart.md](docs/quickstart.md)**.

| To evaluate it you need | |
|---|---|
| One command to install | `npx @kaademos/secure-sdlc@latest init` (Node.js 18+) |
| A cloud account | No |
| An AI API key | Not for the enforced checks. The agents run inside the AI tool you already use (Claude Code, Cursor, …) on its own account |
| Network access | Not after install; checks run locally. Suitable for private codebases |
| CI integration | GitHub Actions workflow, copied by `init` |
| Machine-readable output | `secure-sdlc gate --json`, `secure-sdlc asvs verify --json`; SARIF from CodeQL and Checkov in the workflow |
| Versioned releases | npm, SemVer, [CHANGELOG](CHANGELOG.md) |

---

## Advisory and enforced: which is which

| | Advisory | Enforced |
|---|---|---|
| What | The 8 agents, the MCP `sdlc_*` tools, the Cursor rules | `pre-commit` and `pre-push` hooks, the CI workflow, `secure-sdlc gate`, `secure-sdlc asvs verify` |
| Produced by | A language model following a prompt | Plain code and standard scanners (Gitleaks, CodeQL, Checkov, `npm audit`) |
| Same answer every run | No | Yes |
| Can block a commit, merge or release | **No** | **Yes** |
| Can be wrong by | Missing things, inventing things, citing the wrong control | Missing what its rules do not cover; false alarms |
| What it is for | Drafting evidence faster and more consistently, for review | Refusing to proceed when evidence is missing, invalid, or records an open blocker |
| Who is accountable | The human who reviews and signs | The human who reviews and signs |

The enforced checks verify that evidence **exists, is filled in, cites real requirements
and records no open blocker**. They do not verify that the evidence is **correct** — that a
threat model found the real threats, or that a finding marked "Resolved" was fixed. That
judgement stays with a qualified person. Full breakdown, including how each control can be
bypassed: **[docs/advisory-vs-enforced.md](docs/advisory-vs-enforced.md)**.

---

## Evidence

Every number below is reproducible from this repository, and the test suite fails if a
committed result drifts from the code. Method, raw outputs and caveats:
**[docs/evidence/](docs/evidence/README.md)**.

### Agents compared with an unconfigured coding agent

Same review prompt, same model, same demo app, three runs each: an unconfigured agent, and
the `dev-lead` and `appsec-engineer` agents in a project set up by `secure-sdlc init`.

| | Unconfigured agent | `dev-lead` | `appsec-engineer` |
|---|---|---|---|
| Seeded vulnerabilities found (of 16), each run | 16, 16, 16 | 16, 16, 16 | 16, 16, 16 |
| Safe look-alikes wrongly flagged (of 10 per run) | 0 | 0 | 0 |
| ASVS references that state a version | 0 of 49 | 49 of 49 | 36 of 36 |
| ASVS references pointing at the right ASVS 5.0.0 chapter | 0 of 45 | 43 of 45 | 33 of 34 |

**Configuring the agents did not improve vulnerability detection on this app.** A current
model, simply asked to review 450 lines of code, found everything we seeded and flagged
nothing that was safe. The benchmark is saturated, so it cannot show a detection benefit —
and we do not claim one.

What configuration changed is **traceability**. The unconfigured agent cited ASVS 4.0-era
IDs with no version: 0 of 45 pointed at the right ASVS 5.0.0 chapter, yet two-thirds of
them are also valid 5.0.0 IDs for some unrelated requirement, so they *look* fine. The
configured agents cited versioned 5.0.0 requirements, 76 of 79 in the right chapter, and
left the field empty when unsure. That is the difference between evidence a reviewer can
check and evidence that only resembles it.

### Enforced controls: detection and false-positive rates

Measured on small, hand-labelled sample sets in [`bench/controls/`](bench/controls/). They
show where each control works and where it does not; they are not a forecast for your code.

| Control | Detected | False positives | Samples |
|---|---|---|---|
| `pre-commit` hook, secret detection | 18 of 26 synthetic secrets (69.2%) | 4 of 20 benign look-alikes (20%) | 46 |
| Release gate, open CRITICAL/HIGH detection | 16 of 18 open findings (88.9%) | 1 of 42 clean/closed (2.4%) | 60 labels |
| ASVS check, invalid ID in a versioned reference | 286 of 286 stale 4.0.3 IDs (100%) | 0 of 345 valid IDs | 631 |
| ASVS check, stale 4.0.3 ID written **without** a version | 135 of 286 — **151 of 286 pass silently** | — | 286 |

Measuring is how the first two rows got their current values: before this release the hook
blocked 9 of 26 (private-key headers never matched at all, because of a regex bug) and the
gate raised a false alarm on 17 of 42 clean samples, including the summary table of every
correctly filled report. Both are fixed; the old numbers are kept in the evidence page.

The hook is a fast first line, not a secret scanner — which is why the CI workflow also
runs Gitleaks.

---

## OWASP ASVS 5.0.0

Requirements are anchored to **OWASP ASVS 5.0.0** (released May 2025). ASVS 5.0 renumbered
every chapter, so an ID means nothing without its version: authentication was `V2` in 4.0
and is `V6` in 5.0. This project therefore:

- writes every reference in the versioned form the standard recommends —
  `v5.0.0-<chapter>.<section>.<requirement>`, e.g. `v5.0.0-8.2.2`;
- bundles the official 5.0.0 requirement list (345 requirements, CC BY-SA 4.0, unmodified);
- checks references against it, deterministically:

```bash
secure-sdlc asvs verify docs/ --strict    # exit 1 on an invented, stale or unversioned reference
secure-sdlc asvs show v5.0.0-8.2.2        # print the official requirement text
```

`verify` prints the official text beside each reference, because a check can prove that a
requirement *exists* but only a reader can tell whether it is the *right* one. Details and
the reference grammar: **[docs/asvs.md](docs/asvs.md)**.

---

## Limitations

Read **[docs/limitations.md](docs/limitations.md)** before relying on any of this. In short:

- **The agents can be wrong, and nothing stops them being wrong.** They miss issues, and
  they state mistaken things confidently. Their output needs review by someone qualified.
- **Our own benchmark cannot show that the agents find more vulnerabilities** than an
  unconfigured model. It is one small app, one model, three runs, and every arm scored 100%.
- **The gate checks that evidence exists, not that it is true.** A document that says
  "Resolved" passes whether or not anything was fixed. A finding nobody wrote down is
  invisible to it.
- **The pre-commit hook misses about a third of our secret samples** and blocks one in five
  benign look-alikes. Git hooks are also trivially skipped with `--no-verify`; only the CI
  checks are enforcement in any strict sense, and only if branch protection requires them.
- **A valid ASVS reference is not a correct one.** From 1.2.0 until this release, 40 of
  this repository's own 110 ASVS references existed in 5.0.0 but pointed at the wrong
  requirement. An existence check passes every one of them.
- **Not covered at all:** runtime protection, dynamic testing, dependency reachability,
  business-logic testing of a running system, or anything about your production environment.

This is not a substitute for an AppSec engineer, a GRC practitioner or a penetration test.
If guidance in an agent file is wrong or out of date, please
[open an issue](.github/ISSUE_TEMPLATE/guidance-correction.md).

---

## What is in the box

| What | Kind | Notes |
|---|---|---|
| **8 specialist agents** | Advisory | AppSec, Product Manager, GRC Analyst, Cloud/Platform, Dev Lead, Release Manager, Security Champion, AI Security Engineer |
| **MCP server** | Advisory | The same prompts as `sdlc_*` tools for Cursor, Windsurf, Zed, Continue and other MCP hosts |
| **Cursor rules** | Advisory | Security context in Cursor sessions |
| **CLI** (`secure-sdlc`) | Enforced | `init`, `status`, `gate`, `asvs verify`, `demo`; plus `kickoff` and `review`, which only print prompts |
| **Git hooks** | Enforced | `pre-commit` secret patterns; `pre-push` artefact check on protected branches |
| **GitHub Actions workflow** | Enforced | Artefact gate, ASVS reference check, Gitleaks, CodeQL, Checkov, dependency audit, release gate |
| **Stack profiles** | Reference | Next.js, FastAPI, Django, Express, Rails, Go, Spring Boot |
| **Document templates** | Reference | 8 templates, one per phase artefact |
| **Worked examples** | Reference | 5 feature walkthroughs and the Ledgerly demo app |

## Agents

All advisory. Each one drafts a document or a review for a person to check.

| Agent | Drafts | When to invoke |
|---|---|---|
| [`product-manager`](.claude/agents/product-manager.md) | Security requirements mapped to ASVS 5.0.0 | Start of every feature |
| [`appsec-engineer`](.claude/agents/appsec-engineer.md) | Threat models, SAST/DAST triage | Design, Build, Test |
| [`grc-analyst`](.claude/agents/grc-analyst.md) | Compliance mapping, risk register, audit evidence | Plan through Release |
| [`cloud-platform-engineer`](.claude/agents/cloud-platform-engineer.md) | IaC and secrets-handling review | Design, Build, Release |
| [`dev-lead`](.claude/agents/dev-lead.md) | Secure-coding and dependency review of a change | Every PR |
| [`release-manager`](.claude/agents/release-manager.md) | Release sign-off and a go/no-go recommendation | Pre-release |
| [`security-champion`](.claude/agents/security-champion.md) | Quick answers and lightweight review | Any time |
| [`ai-security-engineer`](.claude/agents/ai-security-engineer.md) | Review of features that call a model: prompt injection, agentic risk | Any feature using AI/LLMs |

```
What are you working on?
│
├── Starting a new feature?
│   ├── product-manager  →  "Define security requirements for X using ASVS L2"
│   └── grc-analyst      →  "Initialise risk register, map to SOC2 / GDPR / PCI-DSS"
│
├── Designing the architecture?
│   ├── appsec-engineer          →  "Threat model this design using STRIDE"
│   ├── cloud-platform-engineer  →  "Review IaC for this feature"
│   └── ai-security-engineer     →  "Security review — feature calls an LLM"
│
├── Writing or merging code?
│   ├── dev-lead         →  "Review PR #N for secure coding issues and dependency risks"
│   └── appsec-engineer  →  "Triage SAST findings for PR #N"
│
├── Quick security question (any phase)?
│   └── security-champion  →  "Is this pattern / library safe? Context: ..."
│
└── Ready to ship?
    ├── secure-sdlc gate vX.Y.Z   (enforced)
    └── release-manager  →  "Run pre-release security checklist for vX.Y.Z"   (advisory draft of the sign-off)
```

---

## Install options

### Option 0 — Claude Code Plugin Marketplace

```bash
/plugin marketplace add Kaademos/secure-sdlc-agents

/plugin install secure-sdlc-agents@secure-sdlc-agents
```

All 8 agents are available in your session. This installs the advisory half only; for the
enforced checks (hooks, gate, ASVS verification) use the CLI below.

---

### Option A — Git clone (zero dependencies)

```bash
git clone https://github.com/Kaademos/secure-sdlc-agents.git
cp -r secure-sdlc-agents/.claude /your/project/
cp secure-sdlc-agents/CLAUDE.md /your/project/
cp -r secure-sdlc-agents/docs/templates /your/project/docs/
```

Then use agents directly:

```bash
cd /your/project
claude --agent product-manager "Define security requirements for [your feature]"
```

### Option B — CLI tool (recommended for teams)

Published on npm as **`@kaademos/secure-sdlc`**. Requires **Node.js 18+**.

**Global install** (command is still `secure-sdlc`):

```bash
npm install -g @kaademos/secure-sdlc
secure-sdlc --version
secure-sdlc init
```

**No global install** (uses npx; pin an exact version in CI, e.g. `@1.4.0`):

```bash
npx @kaademos/secure-sdlc@latest init
```

**After install — useful commands:**

```bash
secure-sdlc paths              # print PACKAGE_ROOT and MCP server path (for Cursor MCP JSON)
secure-sdlc init --cursor      # scaffold project + .cursor/mcp.json pointing at bundled MCP
secure-sdlc install-mcp        # merge MCP server into ~/.cursor/mcp.json (and other tools)
secure-sdlc kickoff            # interactive feature wizard
secure-sdlc status
secure-sdlc demo               # two-minute local demonstration
```

**Develop / run from a git clone** (no npm publish needed):

```bash
cd /path/to/secure-sdlc-agents
npm install
node cli/bin/secure-sdlc.js init
# or: npm run sdlc -- init
```

### Option C — Cursor / Windsurf / Other MCP tools

1. Get the absolute path to `mcp/src/server.js`:

- **If you installed the CLI from npm:** run `secure-sdlc paths` and copy `MCP_SERVER`.
- **If you use a git clone:** run `npm install` at the repo root (installs MCP SDK for the bundled server), then use  
  `/absolute/path/to/secure-sdlc-agents/mcp/src/server.js`.

2. Add to your MCP config:

**Cursor** (`~/.cursor/mcp.json` or `.cursor/mcp.json` in project):
```json
{
  "mcpServers": {
    "secure-sdlc": {
      "command": "node",
      "args": ["/absolute/path/from-secure-sdlc-paths/mcp/src/server.js"]
    }
  }
}
```

**Claude Code:**
```bash
claude mcp add secure-sdlc -- node /absolute/path/to/secure-sdlc-agents/mcp/src/server.js
```

**Or install for all tools at once:**
```bash
node cli/bin/secure-sdlc.js install-mcp --tool all
```

3. Copy the Cursor rules for automatic security context:
```bash
cp -r .cursor /your/project/
```

4. Use the `sdlc_*` tools in any chat:
```
Use sdlc_plan_feature to define security requirements for a new payment checkout feature.
Stack is Next.js + Stripe + PostgreSQL. ASVS L2. Compliance: PCI-DSS, SOC2.
```

---

## The lifecycle — phase by phase

```
PLAN        product-manager (ASVS requirements)
            + grc-analyst (risk register, compliance mapping)
                    ↓
DESIGN      appsec-engineer (STRIDE threat model)
            + cloud-platform-engineer (IaC review)
            + ai-security-engineer (if AI/LLM features)
            + grc-analyst (compliance gate)
                    ↓
BUILD       dev-lead (PR review, SCA) — on every PR
            + appsec-engineer (SAST triage)
            + cloud-platform-engineer (secrets, pipeline)
            + security-champion (quick questions any time)
                    ↓
TEST        appsec-engineer (DAST, pentest)
            + dev-lead (regression)
            + grc-analyst (audit evidence collection)
                    ↓
RELEASE     release-manager (go/no-go)
            + grc-analyst (compliance attestation)
            + cloud-platform-engineer (production hardening)
```

**Severity policy** (what the agents are told, and what a reviewer should hold them to):
- **CRITICAL** — blocks all gates, no exceptions
- **HIGH** — blocks Build→Test and Test→Release without documented accepted risk
- **MEDIUM** — requires remediation plan or accepted risk before release
- **LOW** — tracked in risk register, does not block

**What is actually enforced:** `secure-sdlc gate` blocks on an open CRITICAL finding by
default, and on HIGH too with `--block-on critical,high` (the CI workflow template uses
that). MEDIUM and LOW are never enforced by a tool — they are policy for people. The
`gates:` block in `secure-sdlc.yaml` is read by the agents, not by the CLI.

---
## MCP tools reference

When using the MCP server (Cursor, Windsurf, etc.), these tools are available. Every one
returns a prompt for your AI tool to act on — all of it is **advisory**:

| Tool | What it does |
|---|---|
| `sdlc_plan_feature` | ASVS 5.0.0 requirements + risk register for a new feature |
| `sdlc_threat_model` | STRIDE (+ LINDDUN) threat model |
| `sdlc_review_pr` | Security review a PR — dev-lead + appsec-engineer |
| `sdlc_review_infra` | IaC security review (Terraform, Helm, K8s, etc.) |
| `sdlc_triage_sast` | Triage SAST findings from any tool |
| `sdlc_release_gate` | Draft the release sign-off and a go/no-go *recommendation* (the enforced gate is `secure-sdlc gate`) |
| `sdlc_check_compliance` | Map controls to SOC 2, ISO 27001, GDPR, PCI DSS, etc. |
| `sdlc_init_project` | Scaffold Secure SDLC structure in a project |
| `sdlc_security_champion` | Quick security Q&A and lightweight code review |
| `sdlc_ai_security_review` | Security review for AI/LLM features |

---

## CLI commands reference

```bash
# Enforced — deterministic, no model, exit code means something
secure-sdlc demo                    # Two-minute local demonstration on the bundled vulnerable app
secure-sdlc init                    # Scaffold docs, agents, hooks, CI workflow, config
secure-sdlc init --cursor           # …and Cursor MCP config and rules
secure-sdlc status                  # Current SDLC phase; which artefacts are present and filled
secure-sdlc asvs verify [paths]     # Every ASVS reference exists in 5.0.0   (--strict, --json)
secure-sdlc asvs show <id>          # Official text of one requirement
secure-sdlc gate v1.2.0             # Release gate: GO / NO-GO   (--block-on critical,high, --json)

# Helpers — print prompts for your AI tool; they check nothing themselves
secure-sdlc kickoff                 # Interactive wizard that prints the agent commands for a new feature
secure-sdlc review [file]           # Prints a ready-to-paste review prompt
secure-sdlc install-mcp             # Register the MCP server with Cursor / Claude Code / Windsurf
secure-sdlc paths                   # Package root and MCP server path
```

Exit codes: `0` pass / GO, `1` fail / NO-GO, `2` usage error.

---

## Git hooks

Included in `hooks/`, installed by `secure-sdlc init`:

- **`pre-commit`** — blocks on high-confidence secret patterns; warns on lock-file drift and
  a few code anti-patterns. [Measured](docs/evidence/controls-benchmark.md): it catches most
  but not all secret formats.
- **`pre-push`** — on protected branches, blocks if `threat-model.md` or `sast-findings.md`
  is missing or still a blank template; warns about possible open CRITICAL findings.

Hooks run on the developer's machine and are skipped by `--no-verify`. Treat them as fast
feedback. The CI workflow is the enforcement point.

```bash
bash /path/to/secure-sdlc-agents/hooks/install.sh    # or: secure-sdlc init
```

---

## GitHub Actions

`.github/workflows/secure-sdlc-gate.yml` (copied by `init`) runs only deterministic tools.
No job calls a model and no AI API key is needed:

- **Artefact gate** — blocks PRs to main/master if required security docs are missing or blank
- **ASVS reference check** — `secure-sdlc asvs verify docs --strict`
- **Secret scanning** (Gitleaks)
- **Dependency audit** (npm audit, pip-audit)
- **IaC scanning** (Checkov — Terraform, K8s, Docker; reports, does not fail the job)
- **SAST** (CodeQL — JavaScript/TypeScript, Python, Ruby, Go, Java/Kotlin)
- **Release gate** — `secure-sdlc gate <version> --block-on critical,high --json` on `workflow_dispatch`

These only enforce anything if branch protection makes them required checks.

---

## Stack profiles

Deep, framework-specific security guidance in `stacks/`:

| Stack | Profile |
|---|---|
| Next.js | [`stacks/nextjs.md`](stacks/nextjs.md) — Server Actions, API routes, CSP, CORS |
| FastAPI | [`stacks/fastapi.md`](stacks/fastapi.md) — Depends() auth, Pydantic, CORS, rate limiting |
| Django | [`stacks/django.md`](stacks/django.md) — CSRF, strong params, ORM injection, production settings |
| Express.js | [`stacks/express.md`](stacks/express.md) — helmet, rate limiting, CSRF, Zod validation |
| Ruby on Rails | [`stacks/rails.md`](stacks/rails.md) — Brakeman, Pundit, strong parameters, credentials |
| Go (net/http, Gin, Echo, Fiber) | [`stacks/golang.md`](stacks/golang.md) — html/template XSS, database/sql & GORM injection, CORS, gosec/govulncheck |
| Spring Boot (Java/Kotlin) | [`stacks/spring-boot.md`](stacks/spring-boot.md) — Actuator exposure, `@EnableMethodSecurity`, JPQL & SpEL injection, mass assignment |

---

## Warp terminal workflows

In `warp-workflows/` — import into Warp for one-click SDLC automation:

| Workflow | Trigger |
|---|---|
| Feature Kickoff | Start a new feature with requirements + risk register |
| PR Security Review | dev-lead + appsec review on a PR |
| Threat Model | STRIDE threat model on an architecture |
| Release Gate | Full pre-release security gate |
| SDLC Status | Check which phases are complete |

---

## Document templates

`docs/templates/` contains pre-formatted templates for every artefact:

| Template | Produced by | Phase |
|---|---|---|
| `security-requirements.md` | product-manager | Plan |
| `risk-register.md` | grc-analyst | Plan → ongoing |
| `threat-model.md` | appsec-engineer | Design |
| `infra-security-review.md` | cloud-platform-engineer | Design |
| `sast-findings.md` | appsec-engineer + dev-lead | Build |
| `test-security-report.md` | appsec-engineer | Test |
| `release-security-sign-off.md` | release-manager | Release |
| `compliance-attestation.md` | grc-analyst | Release |

---

## Worked examples

| Example | Feature type | Key security lessons |
|---|---|---|
| [`01-login-feature/`](examples/01-login-feature/) | Auth flow (bcrypt, MFA, sessions) | JWT alg:none, hardcoded secrets, cost factor |
| [`02-api-endpoint/`](examples/02-api-endpoint/) | Public REST API | IDOR via UUID path param, IAM over-privilege |
| [`03-file-upload/`](examples/03-file-upload/) | File upload to S3 | SVG XSS, magic byte validation, public bucket |
| [`04-oauth-flow/`](examples/04-oauth-flow/) | OAuth 2.0 / OIDC social login | redirect_uri exact match, PKCE, state vs nonce, ID-token validation |
| [`05-payment-processing/`](examples/05-payment-processing/) | Card checkout (hosted page) | PCI DSS SAQ A scoping, webhook signature, idempotency, amount tampering |

---

## Project configuration

`secure-sdlc init` writes `secure-sdlc.yaml`:

```yaml
project:
  name: "my-app"
  stack: "Next.js + PostgreSQL"

security:
  asvs_level: L2
  frameworks: [SOC2, GDPR]
```

The agents read this file for the ASVS level and compliance frameworks. The CLI does not
read its `gates:` block — pass `--block-on` to `secure-sdlc gate` instead.

---

## Frequently asked questions

**Where do I put my OpenAI or Anthropic API key?**
Nowhere. This project makes no model calls. The enforced checks are local code. The agents
are prompts that run inside the AI tool you already use, on that tool's account and billing.

**Do the agents run in CI?**
No. The CI workflow runs deterministic tools only. Agents run where a developer can read
and correct what they produce.

**Do I fill in the templates by hand?**
The agents draft them into `docs/`. You review and correct the drafts — that review is the
point, not an optional extra.

**Can I rely on a GO from the release gate?**
A GO means the evidence exists, is filled in, cites real ASVS requirements and records no
open blocker. It says nothing about whether that evidence is right. Someone accountable
still reads it and signs.

**Will it use many tokens?**
The agent prompts and templates are large. In our measured review runs on a 450-line app,
a single run cost roughly $0.30–0.40 with or without the agents.

**Can I customise the templates?**
Yes. `init` copies them into `docs/`; edit them freely. Keep the placeholders
(`[Feature Name]`, `[YYYY-MM-DD]`) in unfilled templates — the gate uses them to tell a
blank template from a real document.

---

## Prerequisites

- Node.js 18+ for the CLI and MCP server
- git and bash for the hooks (macOS, Linux, WSL, Git Bash)
- For the agents: [Claude Code](https://docs.anthropic.com/en/docs/claude-code), or any
  MCP-compatible AI tool for the `sdlc_*` tools

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The most useful contributions right now are
evidence, not features:

- Labelled samples for `bench/controls/` — especially ones the controls get wrong
- A harder evaluation target than Ledgerly, so the agent comparison is no longer saturated
- Corrections to ASVS mappings in stack profiles and examples
- Reports of where an agent gave wrong guidance on real code

---

## Related

- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [OWASP Top 10 for LLMs 2025](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
- [NIST SSDF](https://csrc.nist.gov/projects/ssdf)
- [Model Context Protocol](https://modelcontextprotocol.io)
- [Claude Code documentation](https://docs.anthropic.com/en/docs/claude-code)

---

## Licence

MIT — see [LICENSE](LICENSE). The bundled ASVS requirement list in `cli/src/data/` is © The OWASP
Foundation, CC BY-SA 4.0 — see [`cli/src/data/README.md`](cli/src/data/README.md).
