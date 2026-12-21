# Advisory and enforced

Two different kinds of thing live in this repository. Mixing them up is the main way a
tool like this causes harm, so this page draws the line precisely.

> **Advisory** — produced by a language model following a prompt. Useful, fast, and
> sometimes wrong. It never blocks anything. A person reviews it.
>
> **Enforced** — produced by ordinary code or a standard scanner. Same input, same answer.
> It can stop a commit, a merge or a release. It calls no model and needs no AI API key.

AI-generated guidance complements human expertise and deterministic controls. It replaces
neither. The enforced checks do not make the advisory output trustworthy; they only refuse
to proceed when the evidence is missing, malformed or records an open blocker.

## The rule

**Nothing an agent says can pass a gate.** An agent may draft a sign-off that says "GO".
That is a recommendation in a document. The gate decision comes from `secure-sdlc gate`,
which reads files and never asks a model. The agents are instructed to run it and quote
its result rather than state their own.

## Every component, classified

### Advisory

| Component | What it produces | How it can be wrong |
|---|---|---|
| `product-manager` agent | Security requirements mapped to ASVS 5.0.0 | Omits requirements you did not mention; maps to a plausible but wrong control |
| `appsec-engineer` agent | Threat models; triage of scanner findings | Misses threats; rates severity wrongly; dismisses a real finding as a false positive |
| `dev-lead` agent | Review of a code change | Misses a vulnerability; flags safe code; suggests a fix that does not fix it |
| `cloud-platform-engineer` agent | IaC and secrets review | Cannot see your real cloud account, only the files it is shown |
| `grc-analyst` agent | Risk register, control mappings, attestation drafts | Asserts a control is satisfied without evidence; maps to the wrong clause |
| `release-manager` agent | Sign-off draft and a go/no-go *recommendation* | Recommends GO on incomplete evidence |
| `security-champion` agent | Quick answers | States outdated or wrong guidance confidently |
| `ai-security-engineer` agent | Review of features that call a model | Same failure modes as any review |
| MCP `sdlc_*` tools | The same prompts, delivered to another AI tool | As above. `sdlc_release_gate` drafts a sign-off; it is **not** the gate |
| Cursor rules, stack profiles, skills | Context and guidance | Guidance can be out of date |
| `secure-sdlc kickoff`, `secure-sdlc review` | A prompt to paste into an AI tool | They check nothing |

None of these can fail a build. All of them are instructed to state what they could not
verify, and to leave an ASVS mapping empty rather than guess.

### Enforced

| Control | Blocks when | Does not check | How it is bypassed |
|---|---|---|---|
| `pre-commit` hook | Staged changes match a secret pattern | Secret formats it has no pattern for ([measured](evidence/controls-benchmark.md): 18 of 26 samples caught) | `git commit --no-verify`; not installing hooks |
| `pre-push` hook | Push to `main`/`master` with `threat-model.md` or `sast-findings.md` missing or blank | Content; other artefacts (warnings only); open findings (warning only) | `git push --no-verify` |
| `secure-sdlc asvs verify` | A reference names a requirement absent from ASVS 5.0.0, or another ASVS version; with `--strict`, any unversioned reference | Whether the requirement fits the claim; whether it is implemented | Not running it; `<!-- asvs-verify: off -->` in the file (visible in review) |
| `secure-sdlc gate` | A required artefact is missing or a blank template; an ASVS reference is invalid; an open CRITICAL finding is recorded (HIGH too with `--block-on critical,high`) | Whether the artefacts are accurate or complete; findings nobody recorded | Not running it; editing a status to "Resolved" |
| CI: artefact gate | PR to `main`/`master` without the four core artefacts, or with blank ones | Content | Not making the check required |
| CI: ASVS reference check | As `asvs verify --strict` | As above | As above |
| CI: Gitleaks | A secret is found in history | What Gitleaks' rules miss | Not making the check required |
| CI: dependency audit | A CRITICAL advisory in a *direct* npm dependency | HIGH and below; transitive dependencies; Python (reported, never fails) | — |
| CI: CodeQL | Never fails the job by itself; uploads alerts to code scanning | — | Enforce via a code-scanning ruleset if you want it blocking |
| CI: Checkov | Never fails the job (`soft_fail`); uploads results | — | Remove `soft_fail` if you want it blocking |
| CI: release gate | As `secure-sdlc gate --block-on critical,high`, on manual dispatch | As above | Releasing without dispatching it |
| `secure-sdlc status` | Never — it only reports | — | — |

"Enforced" describes the mechanism, not a guarantee. Local hooks are skipped with one
flag. CI checks enforce nothing until branch protection makes them **required**. Set that
up; without it this column is advice too.

### Three artefact checks, not one

The same idea — "required documents exist and are not blank" — is implemented three times,
with different scope. Know which one you are relying on:

| | `pre-push` hook | CI artefact gate | `secure-sdlc gate` |
|---|---|---|---|
| Blocks on missing/blank | `threat-model.md`, `sast-findings.md` | + `security-requirements.md`, `risk-register.md` | + `test-security-report.md` |
| Checks ASVS references | No | Yes (separate step) | Yes |
| Checks open findings | Warns | No | Blocks on CRITICAL (HIGH optional) |

### Policy that no tool enforces

Some rules in `CLAUDE.md` and the README are instructions to agents and people only:

- "MEDIUM findings need a remediation plan" and "LOW findings are tracked" — not checked.
- "Every finding is recorded in the risk register" — not checked.
- The `gates:` and `ci:` blocks in `secure-sdlc.yaml` — read by agents, not by the CLI or CI.
- "AI features must be reviewed by `ai-security-engineer`" — not checked.

## What a GO means

`secure-sdlc gate` returning GO means exactly four things:

1. The five required artefacts exist.
2. None of them is still the blank template.
3. Every ASVS reference in them names a real ASVS 5.0.0 requirement.
4. Neither findings document records an open finding at a blocking severity, as far as a
   text parser can tell ([measured](evidence/controls-benchmark.md): it missed 2 of 18
   open-finding samples and raised 1 false alarm in 42).

It does not mean the software is secure, the threat model is right, the findings are
complete, or a fix works. A named person reads the evidence and signs the release. The gate
makes sure there is something to read.

## Machine-readable output

```bash
secure-sdlc gate v1.2.0 --json           # decision, blockers, warnings, passed checks
secure-sdlc asvs verify docs/ --json     # every reference, resolved or not, with file and line
```

Exit codes: `0` pass / GO · `1` fail / NO-GO · `2` usage error.
