<!-- asvs-verify: off -->
<!-- (this page quotes invalid ASVS references on purpose) -->
# Limitations and failure cases

What this project does not do, where it is known to fail, and what has not been tested.
If you find a failure that is not listed here, that is a bug in this page —
[please report it](https://github.com/Kaademos/secure-sdlc-agents/issues).

## What it is not

- **Not a replacement for security expertise.** It drafts and checks paperwork around
  security work. It does not do the work of an AppSec engineer, a GRC practitioner or a
  penetration tester, and it cannot tell you when you need one.
- **Not a scanner.** It ships no SAST, DAST, SCA or secret-scanning engine of its own. The
  CI workflow wires up existing ones (CodeQL, Checkov, Gitleaks, `npm audit`).
- **Not a compliance attestation.** An AI-drafted control mapping is not audit evidence
  until a qualified person has verified every line against reality.
- **Not runtime protection.** Nothing here observes a running system.

## The agents (advisory)

### What we measured, and what it does not show

On the bundled demo app, with one model, three runs per arm
([details](evidence/README.md)):

- The `dev-lead` and `appsec-engineer` agents found all 16 seeded vulnerabilities and
  flagged none of the 10 safe look-alikes.
- **So did an unconfigured agent given the same prompt.** Every arm scored 100%.

The benchmark is saturated. It shows the agents are not worse than no configuration at
finding these bugs; it cannot show they are better, and we do not claim they are. A
detection benefit, if there is one, would need a harder target to appear.

The measured difference was in ASVS references: the configured agents cited versioned
ASVS 5.0.0 requirements in the right chapter 76 times out of 79; the unconfigured agent 0
times out of 45.

### What was not measured

- **Any agent other than `dev-lead` and `appsec-engineer`.** The other six have never been
  evaluated against ground truth. Their output quality is unknown.
- **Any task other than reviewing existing code.** Threat-model quality, requirements
  completeness, IaC review and compliance mapping are unmeasured.
- **Any model other than the one in the runs**, any larger or messier codebase, any
  language other than JavaScript.
- **The MCP path.** The same prompts delivered through Cursor or another host may behave
  differently; untested.
- **Vulnerabilities that span many files, depend on configuration or deployment, or need
  domain knowledge.** The demo app's bugs are each visible within one function.
- **Variance.** Three runs is enough to see a ceiling, not to estimate a rate.

### Failure modes to expect

- **Missed issues.** A review that reports nothing has not shown there is nothing.
- **Confident errors.** Wrong guidance is delivered in the same tone as right guidance.
- **Plausible but wrong control references.** See the ASVS section below.
- **Checklist output.** Requirements that would fit any application, and none of yours.
- **Scope blindness.** An agent sees the files and description it is given. It does not
  know about the service you did not mention.
- **Prompt injection.** Agents read your repository. Text in a file, a dependency or an
  issue can try to steer them. Run them with read-only tools when reviewing untrusted code.
- **Silent fallback.** `claude --agent <name>` with a name that is not installed runs a
  plain session without complaint. If `.claude/agents/` is missing, you are not using
  these agents.
- **Drift.** Prompts encode guidance as of their last edit. Standards and attacks move.

## The enforced checks

### Pre-commit secret detection

[Measured](evidence/controls-benchmark.md) on 46 hand-built samples:

- **Blocks 18 of 26 synthetic secrets.** It misses, among others: Slack, Google and npm
  tokens, Stripe restricted keys, JWTs, Azure connection strings, unquoted YAML passwords,
  and JSON `"secret": "…"` values.
- **Blocks 4 of 20 benign look-alikes**, such as `Authorization: Bearer YOUR_ACCESS_TOKEN`
  in API docs and `USER:PASSWORD@HOST` placeholders.
- Scans only the staged diff, only by regular expression, with no entropy analysis.
- Skipped entirely by `git commit --no-verify`.

Before 1.4.0 it was worse than documented: it caught 9 of 26, because three patterns were
broken (a private-key pattern that `grep` parsed as an option and never matched; character
classes that excluded the letter `s`). Measuring it is how that was found. Keep a real
secret scanner behind it — the CI workflow runs Gitleaks.

### Release gate

- **It reads documents; it does not know facts.** A finding marked "Resolved" passes
  whether or not it was fixed. A finding nobody recorded does not exist for the gate.
- **It can be satisfied with nonsense.** Any text without the template placeholders counts
  as a filled artefact. The gate checks that evidence exists, not that it is good.
- **Open-finding detection is text parsing.** [Measured](evidence/controls-benchmark.md):
  it missed 2 of 18 open-finding samples — a severity given only as a CVSS score, and one
  abbreviated as "P0 / Crit" — and raised 1 false alarm in 42, on a severity legend written
  in prose. Documents that do not follow the template are the risk.
- **HIGH does not block by default.** Only CRITICAL does, unless you pass
  `--block-on critical,high`. The CI workflow template passes it; the bare CLI does not.
- **MEDIUM and LOW are never enforced**, whatever the policy text says.
- **It does not read `secure-sdlc.yaml`.**
- **The blank-template test is three marker strings.** Delete `[Feature Name]` and
  `[YYYY-MM-DD]` from an otherwise empty template and it passes.

### ASVS reference check

- **Existence is not correctness.** `V3.5.2` exists in ASVS 5.0.0; it is about CORS
  preflight, and this repository cited it for rate limiting. From 1.2.0 until 1.4.0, 40 of
  the repository's 110 references had this problem and every one passed an existence check.
- **Unversioned stale references pass about half the time.** 151 of 286 ASVS 4.0.3 IDs are
  also valid 5.0.0 IDs for a different requirement. Without `--strict`, a 4.0-era reference
  written as a bare `V2.1.1` is accepted. Use `--strict` in CI.
- **It does not check coverage.** A requirements document citing three controls passes as
  easily as one citing thirty. Nothing checks that an ASVS level has been met.
- **Only ASVS 5.0.0 is bundled.**
- **Mappings in this repository are the maintainer's judgement,** corrected in 1.4.0 by
  reading each requirement, not reviewed by OWASP or a second person.

### Hooks and CI in general

- Local hooks are advisory in practice: one flag skips them.
- CI checks enforce nothing until they are required checks in branch protection.
- In the shipped workflow, CodeQL and Checkov report but do not fail the job, the
  dependency audit fails only on CRITICAL advisories in direct npm dependencies, and
  `pip-audit` never fails.
- Three artefact checks (pre-push, CI, CLI gate) have three different scopes. See
  [advisory and enforced](advisory-vs-enforced.md).
- Hooks need bash. On Windows they need Git Bash or WSL.

## The evidence itself

- **The benchmarks are small and written by the maintainer.** The same person wrote the
  demo app, its ground truth, the labelled samples and the tools being measured. The
  figures show where controls fail on known cases; they are not independent validation.
- **The demo app is not a real application.** It is 450 lines written to contain bugs.
  Real code has more context, more noise and subtler faults.
- **Agent results are not repeatable to the digit.** Model output varies between runs and
  between model versions. The raw outputs of the reported runs are committed; a re-run
  will differ.
- **No real-world usage data.** There is no evidence yet about how this performs in a
  team: whether reviews get better, whether the gate is respected or routed around,
  whether the false-positive rates above are tolerable in practice.

## Not covered at all

Dynamic testing · fuzzing · dependency reachability · container image scanning · runtime
detection · cloud posture of a live account · authentication and authorisation testing of
a running system · anything about people and process.
