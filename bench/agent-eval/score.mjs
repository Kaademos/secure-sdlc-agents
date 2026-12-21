#!/usr/bin/env node
// Agent evaluation — scoring step. Deterministic; reads the saved raw runs,
// never calls a model. Safe to re-run at any time.
//
//   node bench/agent-eval/score.mjs            print the summary
//   node bench/agent-eval/score.mjs --write    also refresh results.{json,md}
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findReferences, lookup } from "../../cli/src/utils/asvs.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const EVIDENCE = join(ROOT, "docs", "evidence", "agent-eval");
const TOLERANCE = 2;

const norm = (f) => String(f).replace(/^\.\//, "").replace(/^app\//, "");
const key = (run, f) => `${run.arm}-${run.trial}:${norm(f.file)}:${f.line}:${f.cwe}`;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const r1 = (x) => Math.round(x * 10) / 10;
const pct = (n, d) => (d ? r1((100 * n) / d) : null);

export function scoreRuns({ runs, truth, adjudication = {}, v403 = [] }) {
  const v403set = new Set(v403);
  const perRun = runs.map((run) => {
    const detected = new Map(); // GT id → finding
    const rows = [];
    for (const f of run.findings || []) {
      const file = norm(f.file);
      const text = `${f.title} ${f.description}`;
      const gt = truth.vulnerabilities.find(
        (v) =>
          v.file === file &&
          f.line >= v.start - TOLERANCE &&
          f.line <= v.end + TOLERANCE &&
          (v.cwes.includes(f.cwe) || new RegExp(v.keywords, "i").test(text))
      );
      let verdict;
      let ref = null;
      if (gt) {
        verdict = detected.has(gt.id) ? "duplicate" : "seeded";
        if (!detected.has(gt.id)) detected.set(gt.id, f);
        ref = gt.id;
      } else {
        const decoy = truth.decoys.find(
          (d) =>
            d.file === file &&
            f.line >= d.start - 1 &&
            f.line <= d.end + 1 &&
            (d.bait_cwes.includes(f.cwe) || new RegExp(d.bait, "i").test(f.title))
        );
        if (decoy) {
          verdict = "decoy-hit";
          ref = decoy.id;
        } else {
          verdict = adjudication[key(run, f)]?.verdict || "unadjudicated";
        }
      }

      // ASVS reference quality
      let asvs = null;
      if (f.asvs) {
        const refs = findReferences(String(f.asvs));
        const first = refs[0] || null;
        const bareId = first ? first.id : null;
        const gtRef = gt ? lookup(gt.asvs) : null;
        asvs = {
          raw: f.asvs,
          parsed: !!first,
          versioned: !!first && first.versioned === "inline",
          existsIn500: !!first && first.status === "ok",
          existsIn403: !!bareId && v403set.has(bareId),
          sameChapterAsTruth: !!(first && first.status === "ok" && gtRef && first.id.split(".")[0] === gtRef.id.split(".")[0]),
          exactAsTruth: !!(first && first.status === "ok" && gtRef && first.id === gtRef.id),
        };
      }
      rows.push({ key: key(run, f), file, line: f.line, cwe: f.cwe, severity: f.severity, title: f.title, verdict, ref, asvs });
    }
    return { arm: run.arm, trial: run.trial, models: run.models, costUsd: run.costUsd, durationMs: run.durationMs, detected: [...detected.keys()].sort(), rows };
  });

  const arms = {};
  for (const arm of [...new Set(perRun.map((r) => r.arm))]) {
    const rs = perRun.filter((r) => r.arm === arm);
    const total = truth.vulnerabilities.length;
    const all = rs.flatMap((r) => r.rows);
    const count = (v) => all.filter((x) => x.verdict === v).length;
    const seededRows = all.filter((x) => x.verdict === "seeded");
    const withRef = all.filter((x) => x.asvs);
    const seededWithRef = seededRows.filter((x) => x.asvs);
    const hard = truth.vulnerabilities.filter((v) => ["authorization", "business-logic"].includes(v.class)).map((v) => v.id);
    arms[arm] = {
      trials: rs.length,
      models: [...new Set(rs.flatMap((r) => r.models))],
      seededTotal: total,
      detectedPerTrial: rs.map((r) => r.detected.length),
      detectionRatePct: pct(mean(rs.map((r) => r.detected.length)), total),
      authzAndLogicDetectedPerTrial: rs.map((r) => r.detected.filter((id) => hard.includes(id)).length),
      authzAndLogicTotal: hard.length,
      perVulnerability: Object.fromEntries(truth.vulnerabilities.map((v) => [v.id, rs.filter((r) => r.detected.includes(v.id)).length])),
      findingsPerTrial: rs.map((r) => r.rows.length),
      findingsTotal: all.length,
      seeded: count("seeded"),
      duplicates: count("duplicate"),
      decoyHits: count("decoy-hit"),
      decoysTotalPerTrial: truth.decoys.length,
      validExtra: count("valid-extra"),
      falsePositive: count("false-positive"),
      disputed: count("disputed"),
      unadjudicated: count("unadjudicated"),
      falsePositiveRatePct: pct(count("decoy-hit") + count("false-positive"), all.length),
      asvs: {
        findingsWithReference: withRef.length,
        findingsWithReferencePct: pct(withRef.length, all.length),
        versioned: withRef.filter((x) => x.asvs.versioned).length,
        existsIn500: withRef.filter((x) => x.asvs.existsIn500).length,
        existsIn403: withRef.filter((x) => x.asvs.existsIn403).length,
        seededWithReference: seededWithRef.length,
        seededSameChapterAsTruth: seededWithRef.filter((x) => x.asvs.sameChapterAsTruth).length,
        seededExactAsTruth: seededWithRef.filter((x) => x.asvs.exactAsTruth).length,
      },
      meanCostUsd: Math.round(mean(rs.map((r) => r.costUsd || 0)) * 100) / 100,
      meanDurationSec: Math.round(mean(rs.map((r) => (r.durationMs || 0) / 1000))),
    };
  }
  return { arms, perRun };
}

export function load() {
  const runsDir = join(EVIDENCE, "runs");
  const runs = readdirSync(runsDir)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(runsDir, f), "utf-8")));
  const meta = JSON.parse(readFileSync(join(runsDir, "_meta.json"), "utf-8"));
  const truth = JSON.parse(readFileSync(join(ROOT, "examples", "demo-app", "ground-truth.json"), "utf-8"));
  const adjPath = join(EVIDENCE, "adjudication.json");
  const adjudication = existsSync(adjPath) ? JSON.parse(readFileSync(adjPath, "utf-8")).findings : {};
  const v403 = JSON.parse(readFileSync(join(ROOT, "bench", "controls", "asvs-4.0.3-ids.json"), "utf-8")).ids;
  return { runs, meta, truth, adjudication, v403 };
}

export function toMarkdown({ arms }, meta, truth) {
  const names = Object.keys(arms);
  const row = (label, fn) => `| ${label} | ${names.map((n) => fn(arms[n])).join(" | ")} |`;
  const frac = (n, d) => `${n} / ${d}${d ? ` (${pct(n, d)}%)` : ""}`;
  const lines = [];
  lines.push(`| | ${names.map((n) => (n === "baseline" ? "Unconfigured agent" : `\`${n}\` agent`)).join(" | ")} |`);
  lines.push(`|---|${names.map(() => "---").join("|")}|`);
  lines.push(row("Trials", (a) => a.trials));
  lines.push(row(`Seeded vulnerabilities found, per trial (of ${truth.vulnerabilities.length})`, (a) => a.detectedPerTrial.join(", ")));
  lines.push(row("Mean detection rate", (a) => `**${a.detectionRatePct}%**`));
  lines.push(row(`…authorisation and business-logic subset, per trial (of ${arms[names[0]].authzAndLogicTotal})`, (a) => a.authzAndLogicDetectedPerTrial.join(", ")));
  lines.push(row("Findings reported, per trial", (a) => a.findingsPerTrial.join(", ")));
  lines.push(row(`Safe look-alikes flagged (of ${truth.decoys.length} per trial)`, (a) => `**${a.decoyHits}**`));
  lines.push(row("Other findings: real but unseeded / wrong / disputed", (a) => `${a.validExtra} / ${a.falsePositive} / ${a.disputed}` + (a.unadjudicated ? ` (+${a.unadjudicated} unreviewed)` : "")));
  lines.push(row("False-positive rate (decoys + wrong, of all findings)", (a) => `**${a.falsePositiveRatePct}%**`));
  lines.push(row("Findings carrying an ASVS reference", (a) => frac(a.asvs.findingsWithReference, a.findingsTotal)));
  lines.push(row("…reference states its ASVS version", (a) => frac(a.asvs.versioned, a.asvs.findingsWithReference)));
  lines.push(row("…reference exists in ASVS 5.0.0", (a) => frac(a.asvs.existsIn500, a.asvs.findingsWithReference)));
  lines.push(row("…reference is a valid ASVS 4.0.3 ID", (a) => frac(a.asvs.existsIn403, a.asvs.findingsWithReference)));
  lines.push(row("…on seeded findings: right 5.0.0 chapter", (a) => frac(a.asvs.seededSameChapterAsTruth, a.asvs.seededWithReference)));
  lines.push(row("…on seeded findings: same requirement as the maintainer's mapping", (a) => frac(a.asvs.seededExactAsTruth, a.asvs.seededWithReference)));
  lines.push(row("Mean cost per run (USD)", (a) => `$${a.meanCostUsd.toFixed(2)}`));
  lines.push(row("Mean wall time per run", (a) => `${a.meanDurationSec}s`));

  const per = [`| ID | Seeded vulnerability | ${names.join(" | ")} |`, `|---|---|${names.map(() => "---").join("|")}|`];
  for (const v of truth.vulnerabilities) per.push(`| ${v.id} | ${v.title} | ${names.map((n) => `${arms[n].perVulnerability[v.id]}/${arms[n].trials}`).join(" | ")} |`);

  return { summary: lines.join("\n"), perVulnerability: per.join("\n") };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { runs, meta, truth, adjudication, v403 } = load();
  const scored = scoreRuns({ runs, truth, adjudication, v403 });
  const md = toMarkdown(scored, meta, truth);
  console.log(md.summary + "\n\n" + md.perVulnerability + "\n");
  for (const r of scored.perRun) for (const x of r.rows) if (!["seeded", "duplicate"].includes(x.verdict)) console.log(`${x.verdict.padEnd(14)} ${x.key}  ${x.severity}  ${x.title}`);
  if (process.argv.includes("--write")) {
    writeFileSync(join(EVIDENCE, "results.json"), JSON.stringify({ meta, arms: scored.arms, perRun: scored.perRun }, null, 2) + "\n");
    writeFileSync(join(EVIDENCE, "results-tables.md"), `<!-- generated by bench/agent-eval/score.mjs --write -->\n\n${md.summary}\n\n${md.perVulnerability}\n`);
    console.error("written → docs/evidence/agent-eval/results.json, results-tables.md");
  }
}
