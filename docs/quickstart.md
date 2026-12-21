<!-- asvs-verify: off -->
<!-- (this page shows an invalid ASVS reference on purpose, in sample output) -->
# Quickstart — five minutes

From nothing to: hooks installed, a first AI-drafted requirements document, that document
checked by a deterministic tool, and a clear view of what the release gate still wants.

You need Node.js 18+, git, and — for step 3 only — an AI coding tool you already use.
No account, no API key and no network access are needed for anything else.

Each step is marked **Enforced** (deterministic; its exit code means something) or
**Advisory** (AI-generated; read it critically).

---

## 0. See it work first (optional, ~10 seconds)

```bash
npx @kaademos/secure-sdlc@latest demo
```

Runs the enforced checks against a bundled, deliberately vulnerable app. Nothing is
written outside a temporary directory. If this fails, stop and
[open an issue](https://github.com/Kaademos/secure-sdlc-agents/issues) with the output.

## 1. Install into your project — Enforced (~5 seconds)

```bash
cd your-project
npx @kaademos/secure-sdlc@latest init
```

**What it creates** (it never overwrites an existing file):

| Path | What | Kind |
|---|---|---|
| `docs/*.md` | Eight blank artefact templates | Reference |
| `.claude/agents/`, `CLAUDE.md` | The eight agent prompts | Advisory |
| `.git/hooks/pre-commit`, `pre-push` | Secret and artefact checks | Enforced |
| `.github/workflows/secure-sdlc-gate.yml` | CI checks | Enforced, once required by branch protection |
| `secure-sdlc.yaml` | ASVS level and frameworks, read by the agents | Config |

Skip parts with `--skip-hooks`, `--skip-ci`, `--skip-agents`. Add `--cursor` for Cursor.

**If it goes wrong:** "Not a git repo — skipping hook installation" means you ran it
outside a repository; run `git init` first, or accept no hooks.

## 2. Look at where you are — Enforced (~1 second)

```bash
npx @kaademos/secure-sdlc@latest status
```

Every phase shows `NOT STARTED`, with each artefact marked `(template — not filled)`.
That is correct: a blank template is not evidence, and the tool can tell the difference.

## 3. Draft security requirements — Advisory (~1–2 minutes)

```bash
claude --agent product-manager \
  "Define security requirements for <your feature>. Stack: <your stack>. ASVS L2."
```

In Cursor or another MCP host, use `sdlc_plan_feature` instead (`secure-sdlc install-mcp`).

The agent writes `docs/security-requirements.md`. **Read it.** Check in particular that:

- the requirements are about *your* feature, not a generic checklist;
- each acceptance criterion is something you could actually test;
- nothing important to you is missing — the agent only knows what you told it.

## 4. Check the draft's ASVS references — Enforced (~1 second)

```bash
npx @kaademos/secure-sdlc@latest asvs verify docs/
```

Every reference is resolved against the official ASVS 5.0.0 requirement list and printed
with its official text:

```text
✓ :31   v5.0.0-8.2.2   L1 General Authorization Design — Verify that the application ensures that data-specific access is restricted…
✗ :35   v5.0.0-8.9.9   no such requirement in ASVS 5.0.0
```

A `✗` means the agent cited something that does not exist: fix it or delete it. A `✓`
means the requirement exists — now read its text against the requirement beside it and
confirm it is the right one. That second check is yours; no tool can do it.

## 5. Ask the gate what it still needs — Enforced (~1 second)

```bash
npx @kaademos/secure-sdlc@latest gate v0.1.0
```

Expect `NO-GO`, with a list of the artefacts still missing. That list is your remaining
work for this feature, in order: risk register, threat model, findings, test report.
`secure-sdlc status` names the agent for each.

---

## What you have after five minutes

- A commit containing a recognisable credential is refused locally.
- A push to `main` without a threat model and findings document is refused locally.
- A pull request runs secret scanning, SAST, dependency and IaC checks, and the ASVS
  reference check — once you make those checks required in branch protection.
- A first requirements document, traceable to ASVS 5.0.0, that a tool has checked for
  invented references and that you have read.

## What you do not have

- Assurance that the requirements are complete or the code is secure. See
  [limitations](limitations.md).
- Enforcement, until the CI checks are **required** in your branch protection settings.
  Hooks alone are skipped with `--no-verify`.

## Next

- [Advisory and enforced: which is which](advisory-vs-enforced.md)
- [What has been measured](evidence/README.md)
- [ASVS 5.0.0 references](asvs.md)
- [Worked examples](../examples/)
