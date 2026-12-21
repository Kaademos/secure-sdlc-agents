// Release gate: the finding parser's decisions, and the gate end to end.
// The gate is an enforced control — it must fail closed, and it must not
// block a clean, properly filled report.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, cpSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { scanFindings, isClosed } from "../cli/src/utils/findings.js";
import { evaluateGate, REQUIRED_ARTEFACTS } from "../cli/src/commands/gate.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(ROOT, "cli", "bin", "secure-sdlc.js");
const demoDocs = join(ROOT, "examples", "demo-app", "docs");
const depsInstalled = existsSync(join(ROOT, "node_modules", "commander"));

const sev = (content) => [...new Set(scanFindings(content).open.map((o) => o.severity))].sort();

test("isClosed understands negation", () => {
  for (const s of ["Resolved", "Mitigated in #42", "False Positive", "Accepted Risk", "closed"]) assert.equal(isClosed(s), true, s);
  // Regression: the pre-1.4.0 gate matched /resolved/ inside "unresolved" and
  // treated an open CRITICAL as closed — a fail-open in the release gate.
  for (const s of ["Unresolved", "not resolved", "Not yet mitigated", "partially fixed", "to be closed", "Open", "Confirmed"]) {
    assert.equal(isClosed(s), false, s);
  }
});

test("an open CRITICAL finding block is detected; a resolved one is not", () => {
  const block = (status) => `### [SF-001] — x\n\n**Severity:** CRITICAL\n**Status:** ${status}\n`;
  assert.deepEqual(sev(block("Confirmed")), ["CRITICAL"]);
  assert.deepEqual(sev(block("Unresolved")), ["CRITICAL"]);
  assert.deepEqual(sev(block("Resolved")), []);
  assert.deepEqual(sev("### [SF-002] — x\n\n**Severity:** CRITICAL\n"), ["CRITICAL"], "no Status field fails closed");
});

test("a clean, filled summary table does not raise a false alarm", () => {
  const table = "| Severity | Total | Confirmed | False Positive | Needs Review | Resolved |\n|---|---|---|---|---|---|\n| CRITICAL | 0 | 0 | 0 | 0 | 0 |\n| HIGH | 0 | 0 | 0 | 0 | 0 |\n";
  assert.deepEqual(sev(table), []);
  assert.deepEqual(sev("- CRITICAL outstanding: 0 — None\n- HIGH outstanding: 0 — None\n"), []);
  assert.deepEqual(sev("No CRITICAL or HIGH severity issues were identified.\n"), []);
});

test("an Outstanding count above zero is an open finding", () => {
  const table = "| Severity | Count | Resolved | Outstanding | Accepted Risk |\n|---|---|---|---|---|\n| CRITICAL | 1 | 0 | 1 | 0 |\n";
  assert.deepEqual(sev(table), ["CRITICAL"]);
  assert.deepEqual(sev("- HIGH confirmed findings: 2 — Blocks release\n"), ["HIGH"]);
});

function project(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "secure-sdlc-gate-"));
  mkdirSync(join(dir, "docs"), { recursive: true });
  for (const [rel, content] of Object.entries(files)) writeFileSync(join(dir, rel), content);
  return dir;
}

const CLEAN = {
  "docs/security-requirements.md": "# Requirements\n\n**ASVS Version:** 5.0.0\n\n| SR-001 | No IDOR | v5.0.0-8.2.2 | MUST |\n",
  "docs/risk-register.md": "# Risks\n\n| R-001 | Cross-tenant access | Open |\n",
  "docs/threat-model.md": "# Threat model\n\nSTRIDE over the API.\n",
  "docs/sast-findings.md": "# SAST\n\n| Severity | Total | Confirmed | False Positive | Needs Review | Resolved |\n|---|---|---|---|---|---|\n| CRITICAL | 1 | 1 | 0 | 0 | 1 |\n\n### [SF-001] — SQL injection\n\n**Severity:** CRITICAL\n**Status:** Resolved\n",
  "docs/test-security-report.md": "# Test report\n\nNo CRITICAL or HIGH severity issues were identified.\n",
};

test("gate: GO on complete, clean evidence", () => {
  const dir = project(CLEAN);
  try {
    const r = evaluateGate(dir);
    assert.equal(r.decision, "GO", JSON.stringify(r.blockers));
    assert.ok(r.warnings.some((w) => /infra-security-review/.test(w.message)), "optional artefact is a warning");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("gate: NO-GO when a required artefact is missing or still a blank template", () => {
  const dir = project(CLEAN);
  try {
    rmSync(join(dir, "docs", "threat-model.md"));
    writeFileSync(join(dir, "docs", "risk-register.md"), readFileSync(join(ROOT, "docs", "templates", "risk-register.md"), "utf-8"));
    const r = evaluateGate(dir);
    assert.equal(r.decision, "NO-GO");
    assert.ok(r.blockers.some((b) => /MISSING: docs\/threat-model\.md/.test(b.message)));
    assert.ok(r.blockers.some((b) => /TEMPLATE UNFILLED: docs\/risk-register\.md/.test(b.message)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("gate: a blank template of an OPTIONAL artefact warns but does not block", () => {
  // `init` copies every template, including the optional infra review. Before
  // 1.4.0 that untouched optional file made every release NO-GO.
  const dir = project(CLEAN);
  try {
    writeFileSync(
      join(dir, "docs", "infra-security-review.md"),
      readFileSync(join(ROOT, "docs", "templates", "infra-security-review.md"), "utf-8")
    );
    const r = evaluateGate(dir);
    assert.equal(r.decision, "GO", JSON.stringify(r.blockers));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("gate: NO-GO on an ASVS reference that does not exist", () => {
  const dir = project({ ...CLEAN, "docs/security-requirements.md": "# Requirements\n\n| SR-001 | x | v5.0.0-8.9.9 |\n| SR-002 | y | v4.0.3-2.1.1 |\n" });
  try {
    const r = evaluateGate(dir);
    assert.equal(r.decision, "NO-GO");
    assert.equal(r.blockers.filter((b) => b.check === "asvs").length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("gate: open HIGH warns by default and blocks with blockOn high", () => {
  const dir = project({ ...CLEAN, "docs/test-security-report.md": "# Test report\n\n### [TF-001] — x\n\n**Severity:** HIGH\n**Status:** Open\n" });
  try {
    assert.equal(evaluateGate(dir).decision, "GO");
    assert.equal(evaluateGate(dir, { blockOn: ["CRITICAL", "HIGH"] }).decision, "NO-GO");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("gate: the demo app's own evidence is complete and blocks on open CRITICAL findings", () => {
  const dir = project();
  try {
    cpSync(demoDocs, join(dir, "docs"), { recursive: true });
    const r = evaluateGate(dir);
    assert.equal(r.decision, "NO-GO");
    assert.ok(r.blockers.every((b) => b.check === "findings"), "only open findings block — the evidence itself is complete");
    for (const a of REQUIRED_ARTEFACTS.filter((x) => x.required)) {
      assert.ok(r.passed.some((p) => p.file === a.path), `${a.path} should pass the artefact check`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI: gate --json is valid JSON and the exit code follows the decision", { skip: !depsInstalled && "deps not installed" }, () => {
  const dir = project(CLEAN);
  try {
    const go = spawnSync("node", [bin, "gate", "v1.0.0", "--json", "--path", dir], { encoding: "utf-8" });
    assert.equal(go.status, 0, go.stdout + go.stderr);
    const parsed = JSON.parse(go.stdout);
    assert.equal(parsed.decision, "GO");
    assert.equal(parsed.enforcement, "deterministic");
    assert.equal(parsed.release, "v1.0.0");

    rmSync(join(dir, "docs", "sast-findings.md"));
    const nogo = spawnSync("node", [bin, "gate", "v1.0.0", "--json", "--path", dir], { encoding: "utf-8" });
    assert.equal(nogo.status, 1);
    assert.equal(JSON.parse(nogo.stdout).decision, "NO-GO");

    const bad = spawnSync("node", [bin, "gate", "v1.0.0", "--block-on", "medium", "--path", dir], { encoding: "utf-8" });
    assert.equal(bad.status, 2, "an unknown --block-on level is a usage error");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
