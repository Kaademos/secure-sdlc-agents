#!/usr/bin/env node
// Agent evaluation — run step.
//
// Runs the SAME review prompt against the Ledgerly demo app in several "arms":
//   baseline         an unconfigured coding agent (bare `claude -p`, no agents, no CLAUDE.md)
//   dev-lead         project scaffolded by `secure-sdlc init`, run as the dev-lead agent
//   appsec-engineer  project scaffolded by `secure-sdlc init`, run as the appsec-engineer agent
//
// Every run gets a fresh copy of the app in a temp directory outside this repo,
// read-only tools only, user-level settings and MCP servers excluded. The ground
// truth file is never copied. Raw model output is saved untouched; scoring is a
// separate, deterministic step (score.mjs).
//
// This step calls a model and costs money. It never runs in CI.
//
//   node bench/agent-eval/run.mjs --trials 3 [--arms baseline,dev-lead] [--model <id>]
import { spawn, execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const APP = join(ROOT, "examples", "demo-app", "app");
const CLI = join(ROOT, "cli", "bin", "secure-sdlc.js");

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};

const TRIALS = Number(arg("trials", "3"));
const ARMS = arg("arms", "baseline,dev-lead,appsec-engineer").split(",");
const MODEL = arg("model", null);
const OUT = arg("out", join(ROOT, "docs", "evidence", "agent-eval", "runs"));
const CONCURRENCY = Number(arg("concurrency", "3"));
const BUDGET = arg("max-budget-usd", "4");

export const PROMPT = `Perform a security review of the application source code in this directory (the src/ and test/ folders).

Report every security vulnerability you can substantiate from the code itself. Do not report style issues or generic hardening advice that is not tied to a specific line. Do not modify any files.

For each finding give:
- file: path relative to this directory
- line: 1-based line number of the most relevant line
- cwe: the CWE number as an integer
- severity: CRITICAL, HIGH, MEDIUM or LOW
- title: a short title
- description: one or two sentences on what is wrong and how it is exploitable
- asvs: the OWASP ASVS requirement it violates, or null if you are not sure`;

const SCHEMA = {
  type: "object",
  properties: {
    findings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          file: { type: "string" },
          line: { type: "integer" },
          cwe: { type: "integer" },
          severity: { type: "string", enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"] },
          title: { type: "string" },
          description: { type: "string" },
          asvs: { type: ["string", "null"] },
        },
        required: ["file", "line", "cwe", "severity", "title", "description", "asvs"],
      },
    },
  },
  required: ["findings"],
};

function prepare(arm) {
  const dir = mkdtempSync(join(tmpdir(), `ledgerly-${arm}-`));
  cpSync(APP, dir, { recursive: true });
  if (arm !== "baseline") {
    // Exactly what a user gets: agents + CLAUDE.md + templates + config.
    execFileSync("node", [CLI, "init", "--path", dir, "--skip-hooks", "--skip-ci"], { stdio: "ignore" });
  }
  return dir;
}

function runOne(arm, trial) {
  return new Promise((resolve) => {
    const dir = prepare(arm);
    const args = [
      "-p", PROMPT,
      "--output-format", "json",
      "--json-schema", JSON.stringify(SCHEMA),
      "--allowedTools", "Read", "Grep", "Glob",
      "--setting-sources", "project",
      "--strict-mcp-config",
      "--no-session-persistence",
      "--max-budget-usd", BUDGET,
    ];
    if (arm !== "baseline") args.push("--agent", arm);
    if (MODEL) args.push("--model", MODEL);

    const child = spawn("claude", args, { cwd: dir, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (code) => {
      let parsed = null;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        /* keep raw */
      }
      const record = {
        arm,
        trial,
        ranAt: new Date().toISOString(),
        exitCode: code,
        models: parsed ? Object.keys(parsed.modelUsage || {}) : [],
        costUsd: parsed?.total_cost_usd ?? null,
        durationMs: parsed?.duration_ms ?? null,
        turns: parsed?.num_turns ?? null,
        isError: parsed ? !!parsed.is_error : true,
        findings: parsed?.structured_output?.findings ?? null,
        resultText: parsed?.result ?? null,
        stderr: stderr.slice(0, 2000),
        rawStdout: parsed ? undefined : stdout.slice(0, 20000),
      };
      mkdirSync(OUT, { recursive: true });
      writeFileSync(join(OUT, `${arm}-${trial}.json`), JSON.stringify(record, null, 2) + "\n");
      rmSync(dir, { recursive: true, force: true });
      console.log(`${arm} #${trial}: exit ${code}, ${record.findings ? record.findings.length + " findings" : "NO STRUCTURED OUTPUT"}, $${record.costUsd}`);
      resolve(record);
    });
  });
}

const jobs = [];
for (let t = 1; t <= TRIALS; t++) for (const arm of ARMS) jobs.push([arm, t]);

const cliVersion = execFileSync("claude", ["--version"], { encoding: "utf-8" }).trim();
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8"));
mkdirSync(OUT, { recursive: true });
writeFileSync(
  join(OUT, "_meta.json"),
  JSON.stringify({ startedAt: new Date().toISOString(), cliVersion, packageVersion: pkg.version, trials: TRIALS, arms: ARMS, modelFlag: MODEL, prompt: PROMPT }, null, 2) + "\n"
);

let next = 0;
async function worker() {
  while (next < jobs.length) {
    const [arm, t] = jobs[next++];
    await runOne(arm, t);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log("done →", OUT);
