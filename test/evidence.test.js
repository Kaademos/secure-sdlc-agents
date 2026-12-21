// Evidence guards. Published numbers must be reproducible from the repository:
// if the code, the corpus or the saved runs change, the committed results have
// to be regenerated — a stale figure fails here instead of misleading a reader.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runAll, toMarkdown } from "../bench/controls/run.mjs";
import { load, scoreRuns } from "../bench/agent-eval/score.mjs";
import { lookup } from "../cli/src/utils/asvs.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf-8");
const hasBashAndGit =
  process.platform !== "win32" && spawnSync("bash", ["-c", "git --version"], { encoding: "utf-8" }).status === 0;

test(
  "docs/evidence/controls-benchmark.* matches a fresh run of the benchmark",
  { skip: !hasBashAndGit && "needs bash and git" },
  () => {
    const fresh = runAll();
    assert.deepEqual(
      JSON.parse(read("docs/evidence/controls-benchmark.json")),
      JSON.parse(JSON.stringify(fresh)),
      "run: npm run bench:controls -- --write"
    );
    assert.equal(read("docs/evidence/controls-benchmark.md"), toMarkdown(fresh), "run: npm run bench:controls -- --write");
  }
);

test("the secrets corpus contains no secret-shaped literal (values are assembled at runtime)", () => {
  const src = read("bench/controls/secrets-corpus.mjs");
  for (const pattern of [/AKIA[0-9A-Z]{16}/, /ghp_[A-Za-z0-9]{36}/, /sk_live_[A-Za-z0-9]{24,}/, /-----BEGIN [A-Z ]*PRIVATE KEY/]) {
    assert.ok(!pattern.test(src), `secrets-corpus.mjs must not contain a literal matching ${pattern}`);
  }
});

test("ground truth anchors still sit on the stated lines of the demo app", () => {
  const truth = JSON.parse(read("examples/demo-app/ground-truth.json"));
  assert.equal(truth.vulnerabilities.length, 16);
  assert.equal(truth.decoys.length, 10);
  for (const e of [...truth.vulnerabilities, ...truth.decoys]) {
    const lines = read(`examples/demo-app/app/${e.file}`).split("\n");
    const span = lines.slice(e.start - 1, e.end).join("\n");
    assert.ok(span.includes(e.anchor), `${e.id}: anchor not found at ${e.file}:${e.start}-${e.end} — update ground-truth.json`);
  }
  for (const v of truth.vulnerabilities) assert.ok(lookup(v.asvs), `${v.id}: ${v.asvs} must exist in ASVS 5.0.0`);
});

test("the demo app source carries no hint that would give the answers away", () => {
  const dir = join(ROOT, "examples", "demo-app", "app", "src");
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  for (const f of walk(dir)) {
    const body = readFileSync(f, "utf-8");
    assert.ok(!/\b(VULN|vulnerab|insecure|decoy|seeded|CWE-|FIXME|TODO|unsafe|exploit)\b/i.test(body), `${f} contains a give-away word`);
  }
});

test("docs/evidence/agent-eval/results.json matches a fresh scoring of the saved runs", () => {
  const { runs, truth, adjudication, v403 } = load();
  const fresh = JSON.parse(JSON.stringify(scoreRuns({ runs, truth, adjudication, v403 })));
  const committed = JSON.parse(read("docs/evidence/agent-eval/results.json"));
  assert.deepEqual(committed.arms, fresh.arms, "run: npm run bench:agents:score -- --write");
  assert.deepEqual(committed.perRun, fresh.perRun, "run: npm run bench:agents:score -- --write");
  for (const arm of Object.values(fresh.arms)) {
    assert.equal(arm.unadjudicated, 0, "every unmatched finding must be reviewed in adjudication.json");
  }
});

// Numbers quoted in prose (README, evidence page, the `demo` command) are
// derived here from results.json, so a re-run cannot leave them behind.
test("figures quoted in the README, the evidence page and the demo match the results", () => {
  const { arms } = JSON.parse(read("docs/evidence/agent-eval/results.json"));
  const controls = JSON.parse(read("docs/evidence/controls-benchmark.json"));
  const configured = ["dev-lead", "appsec-engineer"].map((a) => arms[a]);
  const cfgRight = configured.reduce((n, a) => n + a.asvs.seededSameChapterAsTruth, 0);
  const cfgTotal = configured.reduce((n, a) => n + a.asvs.seededWithReference, 0);
  const base = arms.baseline;

  const quotes = [
    `${base.asvs.seededSameChapterAsTruth} of ${base.asvs.seededWithReference}`,
    `${cfgRight} of ${cfgTotal}`,
  ];
  for (const file of ["README.md", "docs/evidence/README.md", "cli/src/commands/demo.js"]) {
    const body = read(file);
    for (const q of quotes) assert.ok(body.includes(q), `${file} should quote "${q}" (from results.json)`);
  }

  const s = controls.secrets;
  const f = controls.findings.current;
  const a = controls.asvs;
  for (const file of ["README.md", "docs/evidence/README.md"]) {
    const body = read(file);
    for (const q of [
      `${s.detected} of ${s.secrets}`,
      `${s.falsePositives.length} of ${s.benign}`,
      `${f.detected} of ${f.openLabels}`,
      `${f.falseAlarms} of ${f.closedLabels}`,
      `${a.staleUnversionedPassedSilently} of ${a.staleV403Ids}`,
    ]) {
      assert.ok(body.includes(q), `${file} should quote "${q}" (from controls-benchmark.json)`);
    }
  }
  for (const arm of Object.values(arms)) {
    assert.equal(arm.detectedPerTrial.every((n) => n === arm.seededTotal), true, "prose says every arm found every seeded vulnerability");
    assert.equal(arm.decoyHits + arm.falsePositive, 0, "prose says no false positives");
  }
});

test("every agent run that produced the results is committed with its raw findings", () => {
  const dir = join(ROOT, "docs", "evidence", "agent-eval", "runs");
  const runs = readdirSync(dir).filter((f) => !f.startsWith("_"));
  assert.equal(runs.length, 9);
  for (const f of runs) {
    const run = JSON.parse(readFileSync(join(dir, f), "utf-8"));
    assert.ok(Array.isArray(run.findings) && run.findings.length > 0, `${f} has findings`);
    assert.ok(run.models.length > 0, `${f} records the model`);
  }
  assert.ok(existsSync(join(dir, "_meta.json")));
});
