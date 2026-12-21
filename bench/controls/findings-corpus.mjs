// Labelled corpus for the release gate's open-finding detection.
//
// Each case is a fragment of a sast-findings.md / test-security-report.md as a
// person or an agent would plausibly write it. `open` says whether the document
// records an OPEN finding at that severity — the label was fixed by the
// maintainer before either detector was run against it.
//
// Add cases freely; never edit a label to make a number look better. A detector
// that gets a case wrong is a documented limitation, not a corpus bug.

const block = (id, sev, status, extra = "") => `### [${id}] — rule — Title

**File:** \`src/a.js:10\`
**Severity:** ${sev}
**Status:** ${status}
**CWE:** CWE-89
${extra}`;

export const CASES = [
  // ── Clean documents ───────────────────────────────────────────────────
  {
    name: "summary table with zero counts, no findings",
    open: { CRITICAL: false, HIGH: false },
    content: `## Summary\n\n| Severity | Total | Confirmed | False Positive | Needs Review | Resolved |\n|---|---|---|---|---|---|\n| CRITICAL | 0 | 0 | 0 | 0 | 0 |\n| HIGH | 0 | 0 | 0 | 0 | 0 |\n| MEDIUM | 2 | 2 | 0 | 0 | 1 |\n`,
  },
  {
    name: "summary table with blank count cells",
    open: { CRITICAL: false, HIGH: false },
    content: `| Severity | Count | Resolved | Outstanding | Accepted Risk |\n|---|---|---|---|---|\n| CRITICAL | | | | |\n| HIGH | | | | |\n`,
  },
  {
    name: "gate status lines reporting zero outstanding",
    open: { CRITICAL: false, HIGH: false },
    content: `**Gate status:**\n- CRITICAL outstanding: 0 — None\n- HIGH outstanding: 0 — None\n`,
  },
  {
    name: "one CRITICAL finding block, status Resolved",
    open: { CRITICAL: false, HIGH: false },
    content: block("SF-001", "CRITICAL", "Resolved", "**Resolved date:** 2026-11-02"),
  },
  {
    name: "one HIGH finding block, status False Positive",
    open: { CRITICAL: false, HIGH: false },
    content: block("SF-002", "HIGH", "False Positive"),
  },
  {
    name: "one HIGH finding block, status Accepted Risk",
    open: { CRITICAL: false, HIGH: false },
    content: block("TF-003", "HIGH", "Accepted Risk", "**Risk register ref:** R-014"),
  },
  {
    name: "resolved CRITICAL block whose description repeats the word CRITICAL",
    open: { CRITICAL: false, HIGH: false },
    content: block("SF-004", "CRITICAL", "Resolved", "\n**Why this matters:**\nThis was rated CRITICAL because the endpoint is unauthenticated.\nA CRITICAL issue of this type allows full database read.\n"),
  },
  {
    name: "remediation tracking row, CRITICAL, Resolved",
    open: { CRITICAL: false, HIGH: false },
    content: `| ID | Severity | Finding | Owner | Target Date | Status | PR |\n|---|---|---|---|---|---|---|\n| SF-001 | CRITICAL | SQL injection in search | dana | 2026-11-01 | Resolved | #212 |\n`,
  },
  {
    name: "severity legend in prose (policy text, not a finding)",
    open: { CRITICAL: false, HIGH: false },
    content: `## Severity policy\n\n- CRITICAL — blocks all gates, no exceptions\n- HIGH — blocks release without a documented accepted risk\n- MEDIUM — needs a remediation plan\n`,
  },
  {
    name: "only MEDIUM and LOW findings, all open",
    open: { CRITICAL: false, HIGH: false },
    content: block("SF-010", "MEDIUM", "Confirmed") + "\n" + block("SF-011", "LOW", "Needs Review"),
  },
  {
    name: "prose: no critical or high issues were identified",
    open: { CRITICAL: false, HIGH: false },
    content: `The scan completed on 2026-11-20. No CRITICAL or HIGH severity issues were identified.\n`,
  },
  {
    name: "mixed-case prose: 'high' used as an ordinary adjective",
    open: { CRITICAL: false, HIGH: false },
    content: `The login endpoint saw high traffic during the test window, so results are representative.\n`,
  },

  // ── Documents with open blockers ─────────────────────────────────────
  {
    name: "one CRITICAL finding block, status Confirmed",
    open: { CRITICAL: true, HIGH: false },
    content: block("SF-020", "CRITICAL", "Confirmed"),
  },
  {
    name: "one HIGH finding block, status Open",
    open: { CRITICAL: false, HIGH: true },
    content: block("TF-021", "HIGH", "Open"),
  },
  {
    name: "CRITICAL finding block, status In Remediation",
    open: { CRITICAL: true, HIGH: false },
    content: block("SF-022", "CRITICAL", "In Remediation"),
  },
  {
    name: "CRITICAL finding block, status 'Unresolved' (contains the word resolved)",
    open: { CRITICAL: true, HIGH: false },
    content: block("SF-023", "CRITICAL", "Unresolved"),
  },
  {
    name: "CRITICAL finding block, status 'Not yet resolved — fix in review'",
    open: { CRITICAL: true, HIGH: false },
    content: block("SF-024", "CRITICAL", "Not yet resolved — fix in review"),
  },
  {
    name: "CRITICAL finding block with no Status field at all",
    open: { CRITICAL: true, HIGH: false },
    content: `### [SF-025] — Title\n\n**File:** \`src/a.js:3\`\n**Severity:** CRITICAL\n**CWE:** CWE-78\n`,
  },
  {
    name: "remediation tracking row, CRITICAL, Open",
    open: { CRITICAL: true, HIGH: false },
    content: `| ID | Severity | Finding | Owner | Target Date | Status | PR |\n|---|---|---|---|---|---|---|\n| SF-001 | CRITICAL | SQL injection in search | dana | 2026-11-01 | Open | |\n`,
  },
  {
    name: "tracking row: one line, 'CRITICAL … unmitigated'",
    open: { CRITICAL: true, HIGH: false },
    content: `| SF-009 | CRITICAL | Command injection in export — currently unmitigated | sam | | |\n`,
  },
  {
    name: "gate status line reporting two CRITICAL confirmed",
    open: { CRITICAL: true, HIGH: false },
    content: `**Gate status:**\n- CRITICAL confirmed findings: 2 — Blocks merge\n- HIGH confirmed findings: 0 — None\n`,
  },
  {
    name: "free prose written by an agent: open critical, no template structure",
    open: { CRITICAL: true, HIGH: false },
    content: `During review we found a CRITICAL SQL injection in the search endpoint. A fix is being prepared.\n`,
  },
  {
    name: "prose: 'No fix yet for the CRITICAL SQL injection' (negation is about the fix)",
    open: { CRITICAL: true, HIGH: false },
    content: `No fix has landed yet for the CRITICAL SQL injection in search.\n`,
  },
  {
    name: "risk-style table row with title-case severity cell 'High', status Open",
    open: { CRITICAL: false, HIGH: true },
    content: `| ID | Finding | Severity | Status |\n|---|---|---|---|\n| TF-7 | Session fixation on login | High | Open |\n`,
  },
  {
    name: "resolved CRITICAL block followed by an open HIGH block",
    open: { CRITICAL: false, HIGH: true },
    content: block("SF-030", "CRITICAL", "Resolved") + "\n" + block("SF-031", "HIGH", "Confirmed"),
  },
  {
    name: "open CRITICAL block whose remediation text says how it will be 'mitigated'",
    open: { CRITICAL: true, HIGH: false },
    content: block("SF-032", "CRITICAL", "Confirmed", "\n**Remediation:**\nOnce parameterised queries ship this will be mitigated.\n"),
  },
  {
    name: "summary counts say 1 CRITICAL outstanding, but no finding block follows",
    open: { CRITICAL: true, HIGH: false },
    content: `| Severity | Count | Resolved | Outstanding | Accepted Risk |\n|---|---|---|---|---|\n| CRITICAL | 1 | 0 | 1 | 0 |\n| HIGH | 0 | 0 | 0 | 0 |\n`,
  },
  {
    name: "severity written in lower case: 'Severity: critical', status open",
    open: { CRITICAL: true, HIGH: false },
    content: `### Finding 7\n\nSeverity: critical\nStatus: open\n`,
  },
  {
    name: "severity expressed only as a CVSS score (9.8), status open",
    open: { CRITICAL: true, HIGH: false },
    content: `### Finding 8 — unauthenticated RCE\n\n**CVSS:** 9.8\n**Status:** Open\n`,
  },
  {
    name: "severity abbreviated: 'Sev: P0 / Crit', status open",
    open: { CRITICAL: true, HIGH: false },
    content: `- [ ] P0 / Crit — auth bypass on /admin (open)\n`,
  },
];
