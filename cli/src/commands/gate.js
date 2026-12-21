import { existsSync, readFileSync } from "fs";
import { join, resolve } from "path";
import chalk from "chalk";
import { printBanner } from "../utils/banner.js";
import { scanFindings } from "../utils/findings.js";
import { findReferences, verifyPaths, DEFAULT_VERSION } from "../utils/asvs.js";

// The release gate is an ENFORCED control: plain file and text checks, no model,
// same answer every run. It verifies that evidence exists, is not a blank
// template, cites real ASVS requirements, and records no open blocking finding.
// It does NOT judge whether the evidence is correct or complete — see
// docs/advisory-vs-enforced.md and docs/limitations.md.

export const REQUIRED_ARTEFACTS = [
  { path: "docs/security-requirements.md", agent: "product-manager", phase: "PLAN", required: true },
  { path: "docs/risk-register.md",          agent: "grc-analyst",       phase: "PLAN", required: true },
  { path: "docs/threat-model.md",           agent: "appsec-engineer",   phase: "DESIGN", required: true },
  { path: "docs/infra-security-review.md",  agent: "cloud-platform-engineer", phase: "DESIGN", required: false },
  { path: "docs/sast-findings.md",          agent: "appsec-engineer",   phase: "BUILD", required: true },
  { path: "docs/test-security-report.md",   agent: "appsec-engineer",   phase: "TEST",  required: true },
];

const FINDING_DOCS = ["docs/sast-findings.md", "docs/test-security-report.md"];

export function isTemplate(content) {
  return (
    content.includes("[Feature Name]") ||
    content.includes("[YYYY-MM-DD]") ||
    (content.includes("[Brief description") && content.length < 2000)
  );
}

function parseBlockOn(value) {
  const levels = String(value || "critical")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const bad = levels.filter((l) => !["CRITICAL", "HIGH"].includes(l));
  if (bad.length) throw new Error(`--block-on accepts "critical" and/or "high" (got: ${bad.join(", ")})`);
  return levels;
}

/**
 * Pure evaluation of the gate — no output, no process.exit. Exported so the
 * demo, the benchmark and the tests exercise exactly what the CLI enforces.
 */
export function evaluateGate(projectRoot, { blockOn = ["CRITICAL"] } = {}) {
  const blockers = [];
  const warnings = [];
  const passed = [];
  const add = (list, check, message, extra = {}) => list.push({ check, message, ...extra });

  // 1. Artefacts exist and are not blank templates.
  const filled = [];
  for (const artefact of REQUIRED_ARTEFACTS) {
    const abs = join(projectRoot, artefact.path);
    const owner = `${artefact.agent} — ${artefact.phase} phase`;
    if (!existsSync(abs)) {
      const msg = `MISSING: ${artefact.path} (${owner})`;
      if (artefact.required) add(blockers, "artefact", msg, { file: artefact.path });
      else add(warnings, "artefact", `${msg} [optional]`, { file: artefact.path });
      continue;
    }
    if (isTemplate(readFileSync(abs, "utf-8"))) {
      // `init` copies every template, so an optional artefact that nobody needed
      // is still on disk as a blank template. That is not a reason to block.
      const msg = `TEMPLATE UNFILLED: ${artefact.path} — appears to be the blank template`;
      if (artefact.required) add(blockers, "artefact", msg, { file: artefact.path });
      else add(warnings, "artefact", `${msg} [optional]`, { file: artefact.path });
      continue;
    }
    filled.push(artefact.path);
    add(passed, "artefact", artefact.path, { file: artefact.path });
  }

  // 2. Every ASVS reference in the filled artefacts names a real requirement.
  const asvs = verifyPaths(
    filled.map((p) => join(projectRoot, p)),
    { cwd: projectRoot }
  );
  for (const r of asvs.problems) {
    const why =
      r.status === "unknown-id"
        ? `no such requirement in ASVS ${r.version}`
        : `ASVS ${r.version} is not supported — requirement IDs changed between versions`;
    add(blockers, "asvs", `INVALID ASVS REFERENCE: ${r.raw} in ${r.file}:${r.line} — ${why}`, {
      file: r.file,
      line: r.line,
    });
  }
  if (asvs.unversioned.length) {
    add(
      warnings,
      "asvs",
      `${asvs.unversioned.length} unversioned ASVS reference(s) — write v${DEFAULT_VERSION}-X.Y.Z or declare the ASVS version in the document`
    );
  }
  const reqPath = "docs/security-requirements.md";
  if (filled.includes(reqPath)) {
    const refs = findReferences(readFileSync(join(projectRoot, reqPath), "utf-8"));
    if (!refs.length) add(warnings, "asvs", `${reqPath} cites no ASVS requirement — requirements are not traceable`, { file: reqPath });
  }
  if (!asvs.problems.length && asvs.references.length) {
    add(passed, "asvs", `${asvs.references.length} ASVS reference(s) resolve against ASVS ${DEFAULT_VERSION}`);
  }

  // 3. No open blocking finding recorded in the finding documents.
  for (const rel of FINDING_DOCS) {
    const abs = join(projectRoot, rel);
    if (!existsSync(abs) || !filled.includes(rel)) continue;
    const { open } = scanFindings(readFileSync(abs, "utf-8"));
    if (!open.length) {
      add(passed, "findings", `No open CRITICAL/HIGH finding recorded in ${rel}`, { file: rel });
      continue;
    }
    for (const sev of ["CRITICAL", "HIGH"]) {
      const hits = open.filter((o) => o.severity === sev).sort((a, b) => a.line - b.line);
      if (!hits.length) continue;
      const lines = hits.map((h) => h.line).join(", ");
      const msg = `OPEN ${sev}: ${hits.length} possible open ${sev} finding(s) in ${rel} (line ${lines}) — confirm status`;
      add(blockOn.includes(sev) ? blockers : warnings, "findings", msg, { file: rel, lines: hits.map((h) => h.line) });
    }
  }

  return { decision: blockers.length ? "NO-GO" : "GO", blockers, warnings, passed, blockOn, asvsVersion: DEFAULT_VERSION };
}

export default async function gate(version, options) {
  const projectRoot = resolve(options.path || process.cwd());

  let blockOn;
  try {
    blockOn = parseBlockOn(options.blockOn);
  } catch (err) {
    console.error(chalk.red(err.message));
    process.exit(2);
  }

  const result = evaluateGate(projectRoot, { blockOn });

  if (options.json) {
    console.log(
      JSON.stringify(
        {
          tool: "secure-sdlc gate",
          release: version,
          project: projectRoot,
          enforcement: "deterministic",
          ...result,
          scope:
            "Checks that evidence exists, is not a blank template, cites real ASVS requirements, and records no open blocking finding. Does not assess whether the evidence is correct.",
        },
        null,
        2
      )
    );
    process.exitCode = result.decision === "GO" ? 0 : 1;
    return;
  }

  printBanner();
  console.log(chalk.bold(`Pre-Release Security Gate — ${version}`));
  console.log(chalk.dim("Enforced control: deterministic file checks, no model involved."));
  console.log(chalk.dim(`Project: ${projectRoot}\n`));

  const section = (title, check) => {
    console.log(chalk.bold(`${title}\n`));
    const rows = [
      ...result.passed.filter((x) => x.check === check).map((x) => chalk.green(`  ✓ ${x.message}`)),
      ...result.warnings.filter((x) => x.check === check).map((x) => chalk.yellow(`  ~ ${x.message}`)),
      ...result.blockers.filter((x) => x.check === check).map((x) => chalk.red(`  ✗ ${x.message}`)),
    ];
    console.log(rows.length ? rows.join("\n") : chalk.dim("  (nothing to check yet)"));
    console.log();
  };

  section("1. Evidence present and filled in", "artefact");
  section(`2. ASVS ${DEFAULT_VERSION} references resolve`, "asvs");
  section(`3. No open finding at blocking severity (${blockOn.join(", ")})`, "findings");

  console.log(chalk.bold("Gate Decision\n"));

  if (result.decision === "GO") {
    console.log(chalk.bold.green("✅ GO — all enforced criteria met\n"));
    if (result.warnings.length) {
      console.log(chalk.yellow("Warnings (review before deploying):"));
      result.warnings.forEach((w) => console.log(chalk.dim(`  • ${w.message}`)));
      console.log();
    }
    console.log(
      chalk.dim(
        "GO means the evidence exists and records no open blocker. It does not mean the\n" +
          "evidence is correct: a qualified human still reviews and signs the release.\n"
      )
    );
    console.log(chalk.dim("Draft the sign-off for that review (advisory, AI-generated):"));
    console.log(chalk.dim(`  claude --agent release-manager "Run pre-release security checklist for ${version}"`));
    console.log(chalk.dim(`  # OR: sdlc_release_gate({ version: "${version}", docs_path: "${projectRoot}/docs" })`));
  } else {
    console.log(chalk.bold.red("🚫 NO-GO — the following must be resolved:\n"));
    result.blockers.forEach((b, i) => console.log(chalk.red(`  ${i + 1}. ${b.message}`)));
    if (result.warnings.length) {
      console.log(chalk.yellow("\nAdditional warnings:"));
      result.warnings.forEach((w) => console.log(chalk.dim(`  • ${w.message}`)));
    }
    console.log(chalk.dim("\nFor each blocker: resolve it, then re-run: secure-sdlc gate " + version));
    process.exit(1);
  }
}
