# Changelog

All notable changes to this project will be documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [1.4.0] — 2026-12-21

Repositioning, and the evidence to back it. No new agents. The project is now described as
**developer-first security workflows for AI-assisted software development**: advisory AI
agents that draft reviewable evidence, and deterministic checks that enforce. AI-generated
guidance complements human expertise and deterministic controls; it does not replace them.

Measuring the existing controls found defects in them. Those are fixed here and listed
under **Fixed**, with before-and-after figures in `docs/evidence/`.

### Added
- **`secure-sdlc demo`** — a two-minute, fully local demonstration (no API key, no network, no model) against Ledgerly, a deliberately vulnerable invoicing API bundled in `examples/demo-app/`. Shows the pre-commit hook refusing a credential, the ASVS check catching an invented and an out-of-date reference, and the release gate blocking on open CRITICAL findings.
- **`secure-sdlc asvs verify [paths]`** and **`secure-sdlc asvs show <id>`** — deterministic OWASP ASVS **5.0.0** reference checking against a bundled copy of the official requirement list (345 requirements; `cli/src/data/asvs-5.0.0.json`, © OWASP Foundation, CC BY-SA 4.0, text unmodified). Fails on a requirement that does not exist or on another ASVS version; `--strict` also fails on references that do not state their version; `--json` for machines. Prints the official requirement text beside every reference so a reviewer can check the mapping.
- **Release gate: ASVS check, `--json`, `--block-on`** — `secure-sdlc gate` now blocks on invalid ASVS references in the release artefacts, emits a machine-readable result with `--json`, and can block on open HIGH findings with `--block-on critical,high` (default remains CRITICAL only).
- **Evidence** (`docs/evidence/`, `bench/`):
  - *Enforced controls benchmark* (`npm run bench:controls`) — detection and false-positive rates for the pre-commit hook, the gate's open-finding detection, and the ASVS check, on labelled samples. Deterministic; runs in seconds.
  - *Agent comparison* (`npm run bench:agents`, `bench:agents:score`) — `dev-lead` and `appsec-engineer` against an unconfigured coding agent on the demo app, three runs per arm, raw model outputs committed, deterministic scoring against ground truth. Result: every arm found all 16 seeded vulnerabilities with no false positives — **configuration did not improve detection on this target**. It did change ASVS traceability: 0 of 45 unconfigured references pointed at the right ASVS 5.0.0 chapter, against 76 of 79 configured.
  - `test/evidence.test.js` fails if any committed figure — including those quoted in the README — no longer matches what the code and saved runs produce.
- **Documentation** — `docs/quickstart.md` (five-minute onboarding), `docs/advisory-vs-enforced.md` (what is AI output and what can block, per component, with bypasses), `docs/limitations.md` (failure cases and what is unmeasured), `docs/asvs.md` (reference format and what the check does and does not prove).
- **Tests** — `test/asvs.test.js`, `test/gate.test.js`, `test/evidence.test.js`; guards that the CI workflow pins the CLI to the package version, that the lockfile version matches, and that no description claims to replace security expertise. 54 tests, up from 23.

### Changed
- **Positioning** in `README.md`, `package.json`, the plugin manifests, the CLI and the MCP package. The README's "4-Minute Problem" section is removed: it implied the agents catch what an unconfigured assistant misses, which the measurements do not support.
- **ASVS references are versioned everywhere** — `v5.0.0-<chapter>.<section>.<requirement>`, the form the standard recommends — across agents, templates, stack profiles, skills and examples. A test now fails the build on any invalid or unversioned reference in the repository.
- **Agent prompts** — `product-manager` lists the ASVS 5.0.0 chapters (it still listed the 4.0 ones) and is told to leave a mapping empty rather than guess; all eight agents carry a short statement that their output is advisory, to be reviewed, and not an enforcement decision. `CLAUDE.md` gains the matching orchestration rule.
- **CI workflow template** (`secure-sdlc-gate.yml`) — adds an ASVS reference step; the release-gate job now runs `secure-sdlc gate --block-on critical,high --json` (the same check as local) instead of an inline script that only tested for file existence; the CLI is pinned to an exact version; workflow inputs are passed through `env:` rather than interpolated into shell.
- **MCP `sdlc_release_gate`** is described as what it is — an advisory draft of the sign-off — and instructs the model to run the real gate and quote it. MCP server version 1.1.0.
- **`secure-sdlc init`** prints what is enforced and what is advisory, and its next steps start with `demo` and `asvs verify`.

### Fixed
- **40 of the repository's 110 ASVS references pointed at the wrong requirement.** The 4.0→5.0 migration in 1.2.0 produced IDs that exist in 5.0.0 but mean something else — e.g. `V3.5.2` (a CORS requirement) for rate limiting, `V4.1.1` (Content-Type) for security headers, `V14.1.1` (data classification) for encryption at rest, and most of the file-upload example. Each was corrected by reading the official requirement text. Requirements with no ASVS 5.0.0 equivalent now say so.
- **Pre-commit hook missed most of what its own patterns targeted** — it blocked 9 of 26 synthetic secrets; now 18 of 26. The private-key pattern began with `-----` and was parsed by `grep` as an option, so it never matched; `\x27` and `\s` inside bracket expressions were literal characters, so single-quoted values never matched and `[^:@\s]` excluded the letter "s"; key names were matched case-sensitively; unquoted `.env`-style values were ignored. The test/example-file exemption also never applied (missing `-E`), blocking fixtures it was meant to allow.
- **Release gate could pass an open CRITICAL finding** — a status of "Unresolved" or "unmitigated" contains "resolved"/"mitigated" and was read as closed. Negations are now recognised.
- **Release gate could not pass a clean report** — any line containing "CRITICAL" counted as an open finding, including the summary table of a correctly filled template (false alarms on 17 of 42 clean samples; now 1 of 42). Findings are now parsed by block, table and count.
- **Release gate blocked on an untouched optional template** — `init` copies the optional `infra-security-review.md`; left blank, it made every release NO-GO. It is now a warning.
- **`secure-sdlc gate --json` / `asvs verify --json` output could be truncated** when piped (process exited before stdout flushed).
- **MCP `sdlc_release_gate` silently omitted the sign-off template** — it still asked for `release-sign-off`, renamed in 1.3.2.
- **`security-champion` cited a non-existent "ASVS L2 minimum of 12"** for bcrypt cost; **`security-requirements.md` template** listed ASVS 4.0 chapter numbers.
- **`package-lock.json` version** was left at 1.3.1 through the 1.3.2 release.

### Notes
- The gate is stricter in one way that can turn a previous GO into NO-GO: an ASVS reference that does not exist in 5.0.0 now blocks. Run `secure-sdlc asvs verify docs/` to see them.
- `examples/demo-app/app/` is intentionally vulnerable. Code scanning on this repository will raise alerts for it; that is expected.

---

## [1.3.2] — 2026-07-30

### Fixed
- **`secure-sdlc install-mcp` crashed on every invocation** — `cli/src/commands/install-mcp.js` imported `homedir` from `"path"` instead of `"os"`, which Node's ESM loader rejects as an unknown named export (`SyntaxError: The requested module 'path' does not provide an export named 'homedir'`), killing the process before any `--tool` target could run. Found by driving the CLI end-to-end from a fresh clone as a new user would. Fixed the import; verified `cursor`, `claude-code`, `windsurf`, and `all` targets all complete without error, including the `homedir()`-dependent config write.
- **RELEASE-phase artefact never detected as present** — `docs/templates/release-sign-off.md` was copied verbatim by `secure-sdlc init`, but `status.js` and `phase-detect.js` (and `init`'s own generated `secure-sdlc.yaml` artefact map) all expected `docs/release-security-sign-off.md`. `secure-sdlc status` and phase detection would therefore report RELEASE as not-started forever, even after `release-manager` fully completed the sign-off doc. Renamed the template to `docs/templates/release-security-sign-off.md` to match every consumer of that path (the `release-manager` and `cloud-platform-engineer` agent instructions, `CLAUDE.md`, and the `warp-workflows/` scripts already used the `-security-` name — only the template file and the README's template table were out of step). Updated the README template table to match.
- **`secure-sdlc init` never wired up the Claude Code agents it tells you to use** — `init`'s own printed "Next steps" say to run `claude --agent product-manager "..."` immediately, but `init` only ever scaffolded `docs/`, hooks, CI, and `secure-sdlc.yaml` — never `.claude/agents/`. Claude Code does not error on an unrecognised `--agent` name; it silently falls back to a plain, non-specialist session, so a project set up only via the CLI quick-start got quietly degraded output with no indication anything was missing. `init` now copies `.claude/agents/*.md` and `CLAUDE.md` into the project by default (skips any file that already exists, same as the template copy); pass `--skip-agents` to opt out. Verified end-to-end: `claude --agent product-manager` now returns the specialised persona right after a bare `secure-sdlc init`, with no manual copy step.
- **`pre-push`'s "Security Artefact Gate" only checked that artefact files existed, not whether they'd been filled in** — pushing to `main` with six completely blank templates reported a clean "Pre-push checks passed." `secure-sdlc gate` already detects blank templates correctly and blocks; the hook did not. Added a bash `is_blank_template()` helper mirroring `gate.js`'s heuristic and applied it to both the warning-tier (any protected branch) and blocking-tier (`main`/`master`) artefact checks, so an unfilled template is now treated the same as a missing file.
- **`pre-push`'s "Open Finding Check" threw a bash arithmetic/unbound-variable error on a genuinely clean report** — found while verifying the fix above. `COUNT=$(grep -icE 'CRITICAL' "$doc" | tr -d ' ' || echo "0")` assumed `grep -c` prints nothing on zero matches, but it always prints `0` and merely exits 1 — under `pipefail` that made the `|| echo "0"` fallback *also* fire, doubling the value onto two lines (`"0\n0"`) and breaking the `$(( COUNT - RESOLVED ))` arithmetic below it. This didn't block the push, but it printed a confusing raw shell error in the middle of otherwise-clean output for the common case of a report with zero CRITICAL mentions. Fixed by neutralising grep's exit status before the pipe (`{ grep ... || true; } | tr -d ' '`) instead of after it.
- **MCP server's `serverInfo.version` was a hardcoded literal `"1.0.0"`**, independent of `mcp/package.json`'s own version field — harmless today since both happened to read `1.0.0`, but would silently drift the next time `mcp/package.json` is bumped. Now read from `mcp/package.json` at startup.

### Added
- **Regression tests** for every fix above. In `test/cli.test.js`: every `cli/src/commands/*.js` module must import cleanly (catches ESM import-time errors like the `homedir` one before they ship); `install-mcp` must complete for every `--tool` target under an isolated `HOME`; every artefact path `status.js`'s `PHASE_ARTEFACTS` checks for must actually exist after a real `init` run (catches template/artefact-path drift like the release sign-off one — `PHASE_ARTEFACTS` is now exported from `status.js` so the test asserts against the real source of truth, not a second hardcoded list that could itself drift); `init` must copy `.claude/agents/` and `CLAUDE.md` by default and skip both under `--skip-agents`; the MCP server must report the version from `mcp/package.json`. In new `test/hooks.test.js`: `hooks/pre-push` is installed into a throwaway repo and run against a real bare remote — asserts a push to `main` is rejected while required artefacts are blank templates, and succeeds with no bash errors once they're genuinely filled in.

---

## [1.3.1] — 2026-07-22

### Security
- **`fast-uri` upgraded to 3.1.4** via an `overrides` entry, clearing two HIGH advisories in the transitive `@modelcontextprotocol/sdk → ajv → fast-uri` chain:
  - [GHSA-4c8g-83qw-93j6](https://github.com/advisories/GHSA-4c8g-83qw-93j6) / CVE-2026-13676 — host confusion via failed IDN canonicalization (fixed in 3.1.3)
  - [GHSA-v2hh-gcrm-f6hx](https://github.com/advisories/GHSA-v2hh-gcrm-f6hx) / CVE-2026-16221 — host confusion via literal backslash authority delimiter (fixed in 3.1.4)

  Reported by @anupamme in #17, which targeted 3.1.3 and so would have left the second advisory open. `overrides` is used rather than a direct dependency because nothing in this codebase imports `fast-uri`; it also keeps the floor in place across future `npm update` runs. Note that `overrides` applies to this repository's own installs (CI, clones, development) — consumers of the published package resolve `fast-uri` through ajv's `^3.0.1` range, which already yields a patched version.

### Added
- **Dependency audit CI** (`.github/workflows/dependency-audit.yml`) — `npm audit` on every PR **and on a weekly schedule**, failing on high/critical while still reporting moderates. The schedule is the part that matters: the `fast-uri` advisories landed against a dependency tree nobody had touched, so there was no PR for a check to attach to. Runs `--package-lock-only`, so no dependency is installed or executed to perform the audit

### Notes
- `@hono/node-server` (GHSA-frvp-7c67-39w9, moderate — `serve-static` path traversal on Windows) remains open and is **not reachable in this project**: the MCP server uses `StdioServerTransport` only and never imports hono or `serve-static`. Patching requires `>=2.0.5`, outside the `^1.19.9` range `@modelcontextprotocol/sdk` declares, so forcing it would risk breaking the SDK for no security benefit. Revisit when the SDK widens its range.

---

## [1.3.0] — 2026-07-22

### Added
- **Spring Boot stack profile** (`stacks/spring-boot.md`) — code-driven security guidance for Spring Boot 3.x / Spring Security 6.x on Java 17+ and Kotlin: Actuator exposure (`/heapdump`, `/env`), filter-chain matcher ordering, `@EnableMethodSecurity`, JPQL/`JdbcTemplate` injection, SpEL injection, mass assignment, Jackson polymorphic deserialisation, Thymeleaf XSS/SSTI, and `allowedOriginPatterns("*")` CORS
- **Spring Boot security notes** in `getStackSecurityNotes()`, so `secure-sdlc init` and `kickoff` no longer fall back to generic guidance on Spring projects
- **Test guard** — every shipped `stacks/*.md` must return stack-specific notes rather than the generic fallback, closing the gap that allowed a detectable stack to ship with no guidance behind it
- **Pull request CI** (`.github/workflows/pr-checks.yml`) — runs the same `npm test` + `npm run test:pack` steps as CircleCI on Node 18/20/22 for every PR **including forks**, which CircleCI skips unless "Build forked pull requests" is enabled. Least-privilege `contents: read` token, actions pinned to full commit SHAs
- **`npm run ci`** — runs the same two commands CircleCI does, so a change that passes locally passes in CI

### Fixed
- **Gradle Spring Boot projects were never detected** — `build.gradle`/`build.gradle.kts` always resolved to `java`, so Kotlin and Gradle-based Spring Boot services could not reach the Spring Boot profile. Detection now reads the Gradle build files and matches the `org.springframework.boot` plugin as well as Maven's `spring-boot-starter-*` artifacts
- **`package-lock.json` version drift** — the lockfile was left at `1.1.0` through the 1.2.0 release because the manifests were bumped by hand; it is now back in step with `package.json`

---

## [1.2.0] — 2026-06-26

### Added
- **Go stack profile** (`stacks/golang.md`) — dense, code-driven security guidance for Go (net/http, Gin, Echo, Fiber): `html/template` XSS, `database/sql`/GORM parameterisation, CORS, security headers, `gosec`/`govulncheck`
- **Go security notes** in `getStackSecurityNotes()` plus a `getStackProfile()` resolver so detected `gin`/`echo`/`fiber` projects map to the `golang` profile and notes
- **Worked example `04-oauth-flow`** — OAuth 2.0 / OIDC social login (authorization-code + PKCE); `redirect_uri` exact matching, `state` vs `nonce`, ID-token validation, anchored to ASVS 5.0 V10 and RFC 9700
- **Worked example `05-payment-processing`** — redirect-based hosted checkout (PCI DSS SAQ A); webhook signature verification, idempotency, server-side amount, reflecting the Jan 2025 SAQ A changes
- **HIPAA, DORA, and FedRAMP** control tables in `compliance-attestation.md` and the GRC agent's control-mapping example
- **Automated test suite** (`test/`, Node built-in runner, zero new dependencies) — guards version sync across manifests, agent frontmatter, and the stack-detection ↔ `stacks/*.md` mapping
- **CI** (`.circleci/config.yml`) — runs the suite on Node 18, 20, and 22 plus an `npm pack` content check
- **Release automation** (CircleCI) — re-tests and publishes to npm on `v*` tags (needs an `NPM_TOKEN` project env var)
- **`CODE_OF_CONDUCT.md`** (Contributor Covenant 2.1), **`.editorconfig`**, npm/CI/Node README badges, and a committed `package-lock.json`

### Changed
- **CodeQL SAST** (`secure-sdlc-gate.yml`) — matrix expanded to `ruby`, `go`, and `java-kotlin`; per-language `build-mode` with toolchain setup so compiled-language scans are reliable on enterprise repos (pure-Java uses `build-mode: none`)
- **ASVS references migrated from 4.0 to 5.0** repo-wide using the official OWASP `mapping_v4.0.3_to_v5.0.0` mapping (stack profiles, examples, agents, templates, skill, PR template)
- **`secure-sdlc init`** only prints a `stacks/<name>.md` pointer when that profile actually ships

### Fixed
- Pre-existing CSRF control mislabel in the Django, Express, Rails, and Go stack profiles (`V14.4.5`/HSTS → real CSRF control `V3.5.1`)
- Broken `stacks/<gin|echo|fiber>.md` reference — Go framework projects now resolve to `stacks/golang.md`

---

## [1.0.2]

---

## [1.1.0] — 2026-04-06

### Added
- **`.claude-plugin/plugin.json`** — Claude Code plugin marketplace manifest; agents now installable with a single `/plugin marketplace add Kaademos/secure-sdlc-agents` command (zero-dependency, no npm, no cloning)
- **`skills/` directory** — 4 SKILL.md files in the agent-skills–compatible format for cross-ecosystem discoverability:
  - `skills/security-and-hardening/` — secure coding, PR review, OWASP Top 10 prevention, severity gating
  - `skills/threat-modeling/` — STRIDE + LINDDUN structured threat model workflow
  - `skills/ai-security/` — OWASP LLM Top 10 2025, prompt injection, excessive agency, output validation
  - `skills/compliance-and-audit/` — risk register, framework mapping (SOC 2, ISO 27001, GDPR, PCI DSS), audit evidence
- **README — "Option 0"** plugin marketplace as the first and fastest install path (before git clone and npm)
- **README — "The 4-Minute Problem"** concrete breach table replacing the generic problem statement — 5 real vulnerabilities a vibe-coded file upload misses, each mapped to the catching agent
- **README — "Who Do You Call?"** ASCII decision tree covering every SDLC moment → correct agent → exact command

### Changed
- **README.md** — title tagline tightened to be specific and direct ("8 AI security specialists. Invoked at the exact phase where each vulnerability would have been caught.")
- **`package.json` `files`** — added `skills/` and `.claude-plugin/` to the npm publish manifest


### Added
- **npm package** `@kaademos/secure-sdlc` (root `package.json`) — global install via `npm install -g @kaademos/secure-sdlc`, `npx @kaademos/secure-sdlc`, semver releases;
- **`secure-sdlc paths`** — prints `PACKAGE_ROOT` and MCP server path after install
- **MCP server** (`mcp/`) — 10 `sdlc_*` tools for Cursor, Windsurf, Zed, Continue, and other MCP hosts
- **CLI** (`cli/`) — `secure-sdlc` commands: `init`, `kickoff`, `status`, `gate`, `review`, `install-mcp`, `paths`
- **Cursor rules** (`.cursor/rules/secure-sdlc.mdc`) — always-on security context and MCP tool triggers
- **GitHub Actions** (`.github/workflows/secure-sdlc-gate.yml`) — artefact gate, Gitleaks, CodeQL, Checkov, dependency audits
- **Git hooks** (`hooks/`) — `pre-commit` (secrets, anti-patterns), `pre-push` (protected-branch checks), `install.sh`
- **Warp workflows** (`warp-workflows/`) — feature kickoff, PR review, threat model, release gate, status
- **Stack profiles** (`stacks/`) — Next.js, FastAPI, Django, Express, Rails, generic Node.js
- **Agents:** `security-champion`, `ai-security-engineer` (OWASP LLM Top 10–aligned)
- `secure-sdlc.yaml` scaffold generated by `secure-sdlc init`

### Changed
- **README.md** — multi-tool setup (Claude Code, CLI, MCP), command references, integration map
- **CLAUDE.md** — extended roster, phase detection, `secure-sdlc.yaml`, stack profiles, AI-feature rule, MCP equivalents

### Fixed
- CLI `init` / `install-mcp` repository root resolution so templates, hooks, and workflows copy from the correct path

### Earlier baseline (same release train)
- Six Secure SDLC sub-agents
- CLAUDE.md orchestrator with full lifecycle phase definitions
- All 8 document templates: security-requirements, risk-register, threat-model,
  infra-security-review, sast-findings, test-security-report, release-sign-off,
  compliance-attestation
- Three worked examples: login feature, REST API endpoint, file upload
- README with honest caveat on agent limitations
- CONTRIBUTING.md, LICENSE, GitHub issue and PR templates

---

## How to read this file

- **Added** — new agents, templates, examples, or features
- **Changed** — updates to existing agent guidance or templates
- **Fixed** — corrections to inaccurate security guidance
- **Deprecated** — content that will be removed in a future version
- **Removed** — content that has been removed
