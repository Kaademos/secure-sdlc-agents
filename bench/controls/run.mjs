#!/usr/bin/env node
// Benchmark for the ENFORCED (deterministic) controls. No model, no network:
// it runs in a few seconds and gives the same numbers on every machine.
//
//   node bench/controls/run.mjs            print results
//   node bench/controls/run.mjs --write    also refresh docs/evidence/controls-benchmark.{json,md}
//
// test/evidence.test.js re-runs this and fails if the committed numbers no
// longer match the code — published rates cannot silently go stale.
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CASES as SECRET_CASES } from "./secrets-corpus.mjs";
import { CASES as FINDING_CASES } from "./findings-corpus.mjs";
import { scanFindings, scanFindingsLegacy } from "../../cli/src/utils/findings.js";
import { loadAsvs, findReferences } from "../../cli/src/utils/asvs.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);

// ── 1. pre-commit hook: secret detection ───────────────────────────────────
function benchSecrets() {
  const repo = mkdtempSync(join(tmpdir(), "sdlc-bench-secrets-"));
  const git = (...args) => spawnSync("git", args, { cwd: repo, encoding: "utf-8" });
  git("init", "-q");
  const hook = join(ROOT, "hooks", "pre-commit");
  const rows = [];
  try {
    for (const c of SECRET_CASES) {
      const abs = join(repo, c.path);
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, c.line + "\n");
      git("add", "-f", c.path);
      const res = spawnSync("bash", [hook], { cwd: repo, encoding: "utf-8" });
      rows.push({ name: c.name, secret: c.secret, blocked: res.status !== 0 });
      git("rm", "-q", "--cached", "-f", c.path);
      rmSync(abs, { force: true });
    }
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
  const secrets = rows.filter((r) => r.secret);
  const benign = rows.filter((r) => !r.secret);
  const tp = secrets.filter((r) => r.blocked);
  const fp = benign.filter((r) => r.blocked);
  return {
    control: "hooks/pre-commit — secret detection",
    cases: rows.length,
    secrets: secrets.length,
    benign: benign.length,
    detected: tp.length,
    missed: secrets.filter((r) => !r.blocked).map((r) => r.name),
    falsePositives: fp.map((r) => r.name),
    detectionRatePct: pct(tp.length, secrets.length),
    falsePositiveRatePct: pct(fp.length, benign.length),
  };
}

// ── 2. release gate: open-finding detection ────────────────────────────────
function benchFindings() {
  const score = (scan) => {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    const wrong = [];
    for (const c of FINDING_CASES) {
      const { open } = scan(c.content);
      for (const sev of ["CRITICAL", "HIGH"]) {
        const predicted = open.some((o) => o.severity === sev);
        const actual = c.open[sev];
        if (predicted && actual) tp++;
        else if (predicted && !actual) { fp++; wrong.push(`false alarm (${sev}): ${c.name}`); }
        else if (!predicted && actual) { fn++; wrong.push(`MISSED (${sev}): ${c.name}`); }
        else tn++;
      }
    }
    return {
      labels: tp + fp + fn + tn,
      openLabels: tp + fn,
      closedLabels: fp + tn,
      detected: tp,
      missed: fn,
      falseAlarms: fp,
      detectionRatePct: pct(tp, tp + fn),
      falsePositiveRatePct: pct(fp, fp + tn),
      wrong,
    };
  };
  return {
    control: "secure-sdlc gate — open CRITICAL/HIGH finding detection",
    cases: FINDING_CASES.length,
    current: score(scanFindings),
    legacy_pre_1_4_0: score(scanFindingsLegacy),
  };
}

// ── 3. ASVS reference verification ─────────────────────────────────────────
function benchAsvs() {
  const v5 = loadAsvs("5.0.0");
  const v5ids = Object.keys(v5.requirements);
  const v4ids = JSON.parse(readFileSync(join(HERE, "asvs-4.0.3-ids.json"), "utf-8")).ids;

  const resolve = (text) => findReferences(text);
  const validResolved = v5ids.filter((id) => resolve(`v5.0.0-${id.slice(1)}`)[0]?.status === "ok").length;

  // A stale ASVS 4.0.3 ID written WITHOUT a version ("V2.1.1"): does the check catch it?
  const staleCaught = v4ids.filter((id) => resolve(id)[0]?.status !== "ok").length;
  // The same ID written WITH its version ("v4.0.3-2.1.1"): always caught.
  const staleVersionedCaught = v4ids.filter((id) => resolve(`v4.0.3-${id.slice(1)}`)[0]?.status === "unsupported-version").length;

  return {
    control: "secure-sdlc asvs verify — reference existence",
    asvsVersion: "5.0.0",
    requirements: v5ids.length,
    validReferencesResolved: validResolved,
    validReferencesResolvedPct: pct(validResolved, v5ids.length),
    staleV403Ids: v4ids.length,
    staleUnversionedCaught: staleCaught,
    staleUnversionedCaughtPct: pct(staleCaught, v4ids.length),
    staleUnversionedPassedSilently: v4ids.length - staleCaught,
    staleUnversionedPassedSilentlyPct: pct(v4ids.length - staleCaught, v4ids.length),
    staleVersionedCaught: staleVersionedCaught,
    staleVersionedCaughtPct: pct(staleVersionedCaught, v4ids.length),
  };
}

export function runAll() {
  return { secrets: benchSecrets(), findings: benchFindings(), asvs: benchAsvs() };
}

export function toMarkdown(r) {
  const list = (items) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- none");
  const s = r.secrets, f = r.findings, a = r.asvs;
  return `<!-- asvs-verify: off -->
<!-- (this page quotes out-of-date ASVS references on purpose) -->
# Enforced controls — measured error rates

Generated by \`npm run bench:controls -- --write\`. Deterministic: no model, no network,
same numbers on every run. \`test/evidence.test.js\` fails if this file drifts from the code.

These numbers describe **the labelled samples in \`bench/controls/\`**, which the maintainer
wrote. They are small and hand-built; they show where each control works and where it
does not. They are not an estimate of performance on your codebase.

## 1. Pre-commit hook — secret detection

Each sample is staged in a throwaway git repository and the real \`hooks/pre-commit\` is run.

| | |
|---|---|
| Samples | ${s.cases} (${s.secrets} synthetic secrets, ${s.benign} benign look-alikes) |
| Secrets blocked | **${s.detected} / ${s.secrets} (${s.detectionRatePct}%)** |
| Benign samples blocked (false positives) | **${s.falsePositives.length} / ${s.benign} (${s.falsePositiveRatePct}%)** |

Secrets it did **not** block:

${list(s.missed)}

Benign samples it blocked:

${list(s.falsePositives)}

The hook is a fast first line, not a secret scanner. The CI workflow runs Gitleaks for
that reason; keep it enabled.

## 2. Release gate — open CRITICAL/HIGH finding detection

Each sample is a fragment of a findings document; the label says whether it records an
open CRITICAL and/or an open HIGH finding (${f.current.labels} labels over ${f.cases} samples).

| Detector | Open findings detected | Missed | False alarms on closed/clean |
|---|---|---|---|
| Current parser | **${f.current.detected} / ${f.current.openLabels} (${f.current.detectionRatePct}%)** | ${f.current.missed} | **${f.current.falseAlarms} / ${f.current.closedLabels} (${f.current.falsePositiveRatePct}%)** |
| Pre-1.4.0 line heuristic | ${f.legacy_pre_1_4_0.detected} / ${f.legacy_pre_1_4_0.openLabels} (${f.legacy_pre_1_4_0.detectionRatePct}%) | ${f.legacy_pre_1_4_0.missed} | ${f.legacy_pre_1_4_0.falseAlarms} / ${f.legacy_pre_1_4_0.closedLabels} (${f.legacy_pre_1_4_0.falsePositiveRatePct}%) |

Current parser — every wrong answer:

${list(f.current.wrong)}

Pre-1.4.0 heuristic — every wrong answer:

${list(f.legacy_pre_1_4_0.wrong)}

A miss here means a release gate that says GO with an open blocker on file. The gate
reads what the document says; it cannot know about a finding nobody wrote down.

## 3. ASVS reference check

| | |
|---|---|
| ASVS ${a.asvsVersion} requirements that resolve | ${a.validReferencesResolved} / ${a.requirements} (${a.validReferencesResolvedPct}%) |
| Stale ASVS 4.0.3 IDs caught when the version is written (\`v4.0.3-2.1.1\`) | ${a.staleVersionedCaught} / ${a.staleV403Ids} (${a.staleVersionedCaughtPct}%) |
| Stale ASVS 4.0.3 IDs caught when written bare (\`V2.1.1\`) | **${a.staleUnversionedCaught} / ${a.staleV403Ids} (${a.staleUnversionedCaughtPct}%)** |
| …which therefore pass silently | **${a.staleUnversionedPassedSilently} / ${a.staleV403Ids} (${a.staleUnversionedPassedSilentlyPct}%)** |

More than half of the ASVS 4.0.3 requirement IDs are also valid IDs in 5.0.0 — for a
different requirement. An existence check cannot tell them apart. This is why references
must carry their version, why \`--strict\` rejects bare ones, and why the command prints
the official requirement text next to each reference for a person to read.
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = runAll();
  console.log(toMarkdown(results));
  if (process.argv.includes("--write")) {
    const out = join(ROOT, "docs", "evidence");
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, "controls-benchmark.json"), JSON.stringify(results, null, 2) + "\n");
    writeFileSync(join(out, "controls-benchmark.md"), toMarkdown(results));
    console.error("written → docs/evidence/controls-benchmark.{json,md}");
  }
}
