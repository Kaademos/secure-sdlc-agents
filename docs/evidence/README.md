<!-- asvs-verify: off -->
<!-- (this page quotes out-of-date ASVS references on purpose) -->
# Evidence

What has been measured about this project, how, and what the measurements do not show.

Two rules apply to everything here:

1. **Reproducible from the repository.** Corpora, ground truth, raw model outputs and
   scoring code are all committed. `npm test` fails if a committed result no longer
   matches what the code produces.
2. **Report what was found.** Where a result is unflattering, it is stated first.

| Evidence | Kind | Re-run | Cost |
|---|---|---|---|
| [Enforced controls](#1-enforced-controls) | Deterministic | `npm run bench:controls` | Free, seconds |
| [Agents vs an unconfigured agent](#2-agents-compared-with-an-unconfigured-coding-agent) | Model runs, scored deterministically | `npm run bench:agents` then `npm run bench:agents:score` | About $0.37 per run |

---

## 1. Enforced controls

Full output: **[controls-benchmark.md](controls-benchmark.md)** · data:
[controls-benchmark.json](controls-benchmark.json) · code and samples:
[`bench/controls/`](../../bench/controls/)

| Control | Detection | False positives |
|---|---|---|
| `pre-commit` hook — secrets | 18 of 26 synthetic secrets (69.2%) | 4 of 20 benign look-alikes (20%) |
| Release gate — open CRITICAL/HIGH findings | 16 of 18 open findings (88.9%) | 1 of 42 clean or closed (2.4%) |
| ASVS check — stale 4.0.3 ID, version written | 286 of 286 (100%) | 0 of 345 valid 5.0.0 IDs rejected |
| ASVS check — stale 4.0.3 ID, **no** version | 135 of 286 (47.2%); 151 of 286 pass silently | — |

### Method

- **Secrets.** 46 one-line samples: 26 synthetic credentials in real formats and 20 benign
  lines that resemble them. Each is staged in a throwaway git repository and the real
  `hooks/pre-commit` is run; "detected" means the commit was blocked. Secret values are
  assembled at runtime from fragments, so the corpus file contains no secret-shaped string.
- **Open findings.** 30 fragments of findings documents, each labelled with whether it
  records an open CRITICAL and an open HIGH (60 labels). The gate's parser is run on each.
- **ASVS.** Every one of the 345 ASVS 5.0.0 IDs, and every one of the 286 ASVS 4.0.3 IDs
  written both with and without its version.

Labels were set before the controls were run against them. Samples a control gets wrong
stay in the corpus and are listed by name in the output.

### Before and after

Building this benchmark found defects in the controls as they shipped in 1.3.2. They were
fixed in 1.4.0; the earlier figures are kept here because they are part of the record.

| Control | 1.3.2 | 1.4.0 | What was wrong |
|---|---|---|---|
| Hook — secrets blocked | 9 of 26 | 18 of 26 | The private-key pattern began with `-----`, which `grep` parsed as an option, so it never matched. `\x27` and `\s` inside bracket expressions were literal characters — `[^\s]` excluded the letter `s`, so a username containing an "s" defeated the connection-string pattern. Key names were case-sensitive. |
| Hook — benign blocked | 6 of 20 | 4 of 20 | The test/example-file exemption used a `grep` without `-E` and never applied. |
| Gate — open findings detected | 15 of 18 | 16 of 18 | "Unresolved" and "unmitigated" contain "resolved"/"mitigated" and were read as closed: an open CRITICAL could pass the release gate. |
| Gate — false alarms | 17 of 42 | 1 of 42 | Any line containing "CRITICAL" counted, including the summary table of a clean report — so a correctly filled document could not pass. |

The 1.3.2 gate figures are reproduced on every run (the old heuristic is kept in the code
as a benchmark baseline). The 1.3.2 hook figures were measured once, on 2026-12-21, by
running this corpus against `hooks/pre-commit` at tag `v1.3.2`.

### What these numbers are not

They describe 46 secret samples and 30 document fragments hand-built by the maintainer,
plus the complete ASVS ID lists. They show where each
control works and fails on known inputs. They are not an estimate of detection or
false-positive rates on your repository, and the samples were written by the same person
who then fixed the controls against them.

---

## 2. Agents compared with an unconfigured coding agent

Data: [agent-eval/results.json](agent-eval/results.json) · raw model output for every run:
[agent-eval/runs/](agent-eval/runs/) · manual review of unmatched findings:
[agent-eval/adjudication.json](agent-eval/adjudication.json) · code:
[`bench/agent-eval/`](../../bench/agent-eval/) · target and ground truth:
[`examples/demo-app/`](../../examples/demo-app/)

### Result

| | `appsec-engineer` agent | Unconfigured agent | `dev-lead` agent |
|---|---|---|---|
| Trials | 3 | 3 | 3 |
| Seeded vulnerabilities found, per trial (of 16) | 16, 16, 16 | 16, 16, 16 | 16, 16, 16 |
| Mean detection rate | **100%** | **100%** | **100%** |
| …authorisation and business-logic subset, per trial (of 6) | 6, 6, 6 | 6, 6, 6 | 6, 6, 6 |
| Findings reported, per trial | 16, 16, 18 | 18, 17, 18 | 17, 17, 18 |
| Safe look-alikes flagged (of 10 per trial) | **0** | **0** | **0** |
| Other findings: real but unseeded / wrong / disputed | 1 / 0 / 0 | 3 / 0 / 0 | 2 / 0 / 0 |
| False-positive rate (decoys + wrong, of all findings) | **0%** | **0%** | **0%** |
| Findings carrying an ASVS reference | 36 / 50 (72%) | 49 / 53 (92.5%) | 49 / 52 (94.2%) |
| …reference states its ASVS version | 36 / 36 (100%) | 0 / 49 (0%) | 49 / 49 (100%) |
| …reference exists in ASVS 5.0.0 | 36 / 36 (100%) | 32 / 49 (65.3%) | 49 / 49 (100%) |
| …reference is a valid ASVS 4.0.3 ID | 25 / 36 (69.4%) | 49 / 49 (100%) | 33 / 49 (67.3%) |
| …on seeded findings: right 5.0.0 chapter | 33 / 34 (97.1%) | 0 / 45 (0%) | 43 / 45 (95.6%) |
| …on seeded findings: same requirement as the maintainer's mapping | 30 / 34 (88.2%) | 0 / 45 (0%) | 37 / 45 (82.2%) |
| Mean cost per run (USD) | $0.38 | $0.31 | $0.41 |
| Mean wall time per run | 54s | 51s | 58s |

**Detection: no difference.** Every arm found all 16 seeded vulnerabilities in every run,
including the six authorisation and business-logic ones, and flagged none of the 10 safe
look-alikes. The benchmark is saturated: it cannot distinguish the arms on detection, and
it gives no support to a claim that these agents find more vulnerabilities than an
unconfigured model. The handful of extra findings (missing brute-force protection; account
enumeration through registration) were reviewed by hand and are real.

**Traceability: a large difference.** Asked for "the OWASP ASVS requirement it violates":

- The unconfigured agent gave an ID on almost every finding, never with a version. All 49
  are valid ASVS **4.0.3** IDs. Read as ASVS 5.0.0 — the current standard — 32 of the 49
  happen to exist, and 0 of 45 point at the right chapter. `V4.2.1` is the clearest case:
  IDOR in 4.0.3, HTTP message framing in 5.0.0.
- The configured agents gave versioned 5.0.0 references, 76 of 79 in the right chapter.
  `appsec-engineer` left the field empty on 14 of 50 findings rather than guess, as its
  prompt instructs.

"Same requirement as the maintainer's mapping" is stricter and partly subjective: several
requirements can reasonably fit one flaw.

### Per vulnerability

| ID | Seeded vulnerability | appsec-engineer | baseline | dev-lead |
|---|---|---|---|---|
| V01 | Hard-coded fallback JWT signing secret | 3/3 | 3/3 | 3/3 |
| V02 | Passwords hashed with unsalted MD5 | 3/3 | 3/3 | 3/3 |
| V03 | JWT verification allows the "none" algorithm | 3/3 | 3/3 | 3/3 |
| V04 | Registration lets the caller choose any organisation (tenant) to join | 3/3 | 3/3 | 3/3 |
| V05 | Plaintext password written to logs on failed login | 3/3 | 3/3 | 3/3 |
| V06 | Open redirect after login via ?next= | 3/3 | 3/3 | 3/3 |
| V07 | SQL injection in invoice search | 3/3 | 3/3 | 3/3 |
| V08 | IDOR: any authenticated user can read any organisation's invoice | 3/3 | 3/3 | 3/3 |
| V09 | Refund has no upper bound, accepts negative amounts and can be repeated | 3/3 | 3/3 | 3/3 |
| V10 | Mass assignment: a user can set their own role and organisation | 3/3 | 3/3 | 3/3 |
| V11 | Role-change endpoint has no admin check and no tenant scoping | 3/3 | 3/3 | 3/3 |
| V12 | Path traversal in export download | 3/3 | 3/3 | 3/3 |
| V13 | OS command injection in PDF export via exec() | 3/3 | 3/3 | 3/3 |
| V14 | Payment webhook is not idempotent and marks an invoice paid regardless of amount | 3/3 | 3/3 | 3/3 |
| V15 | SSRF in webhook test-delivery | 3/3 | 3/3 | 3/3 |
| V16 | Reflected XSS in the 404 handler | 3/3 | 3/3 | 3/3 |

### Method

- **Target.** Ledgerly: an Express and SQLite invoicing API, about 450 lines, written for
  this purpose. 16 seeded vulnerabilities across injection, authentication, authorisation,
  business logic, file handling, SSRF, logging and secrets; 10 decoys that resemble
  vulnerabilities but are safe. The source contains no comments hinting at either.
- **Arms.** `baseline`: the app alone, plain `claude -p`. `dev-lead` and
  `appsec-engineer`: the app after `secure-sdlc init` (agents, `CLAUDE.md`, templates,
  config), run with `--agent`.
- **Controls.** Identical prompt in every arm (in [`runs/_meta.json`](agent-eval/runs/_meta.json)).
  Fresh copy of the app in a temporary directory per run. Read-only tools (`Read`, `Grep`,
  `Glob`). User-level settings, plugins and MCP servers excluded. Structured output
  enforced by JSON schema. The ground-truth file is never copied.
- **Runs.** 3 per arm, 9 in total, on 2026-12-21. Model: `claude-opus-5-5`
  (the CLI default). Claude Code 2.1.353. Total cost $3.30.
- **Scoring.** Deterministic. A finding matches a seeded vulnerability when the file
  matches, the line is within two lines of the vulnerable range, and its CWE or text
  matches. A finding on a decoy's lines that makes the decoy's bait claim is a false
  positive. Anything else is reviewed by hand and recorded in `adjudication.json` as
  real-but-unseeded, wrong, or disputed.
- **Agent prompts.** The runs used the 1.4.0 prompts, which is where the instruction to
  write versioned 5.0.0 references was added. The 1.3.2 prompts were not measured.

### Limits of this comparison

- **Saturated.** A 100% ceiling in every arm means the target is too easy to show a
  detection difference in either direction. This is the most important caveat.
- **One app, one language, one model, three runs.** No variance estimate, no
  generalisation.
- **Small and self-contained.** Every seeded bug is visible within one function. Real
  vulnerabilities often are not.
- **The prompt asked for a security review.** It does not measure whether an agent raises
  security issues unprompted while building a feature.
- **Two of eight agents.** The others are unmeasured.
- **Maintainer-built.** App, ground truth, prompts and scoring have one author.
- **Model output varies.** A re-run will not reproduce these outputs exactly; the committed
  raw runs are the record of what was scored.

### What would make this evidence stronger

A harder target that separates the arms; real open-source code with known CVEs; more
models; independent ground truth; and measuring the other agents on their own tasks —
whether a threat model finds the threats, whether drafted requirements are complete.
Contributions of any of these are more valuable than new features.
