import { cpSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "fs";
import { spawnSync } from "child_process";
import { tmpdir } from "os";
import { join } from "path";
import chalk from "chalk";
import { getPackageRoot } from "../utils/package-root.js";
import { evaluateGate } from "./gate.js";
import { verifyPaths, DEFAULT_VERSION } from "../utils/asvs.js";

// secure-sdlc demo
//
// A two-minute, fully local demonstration against Ledgerly — a small,
// deliberately vulnerable invoicing API that ships with this package.
// Nothing here calls a model or the network: every step is one of the
// ENFORCED controls doing its job, so the output is the same on every machine.
// The final step shows how to run the ADVISORY (AI) half yourself.

const ROOT = getPackageRoot();
const DEMO = join(ROOT, "examples", "demo-app");

const enforced = chalk.bgGreen.black(" ENFORCED ") + chalk.dim(" deterministic · no model · blocks");
const advisory = chalk.bgYellow.black(" ADVISORY ") + chalk.dim(" AI-generated · needs human review · never blocks");

function step(n, title, tag) {
  console.log("\n" + chalk.bold(`${n}. ${title}`));
  console.log("   " + tag + "\n");
}
const say = (text) => text.split("\n").forEach((l) => console.log("   " + l));
const indent = (text, max = 14) => {
  const lines = text.replace(/\n+$/, "").split("\n");
  lines.slice(0, max).forEach((l) => console.log(chalk.dim("   │ ") + l));
  if (lines.length > max) console.log(chalk.dim(`   │ … ${lines.length - max} more line(s)`));
};

export default async function demo(options) {
  if (!existsSync(join(DEMO, "app"))) {
    console.error(chalk.red(`Demo app not found at ${DEMO}. Reinstall the package or run from a git clone.`));
    process.exit(1);
  }

  const started = Date.now();
  const dir = mkdtempSync(join(tmpdir(), "secure-sdlc-demo-"));
  const cli = join(ROOT, "cli", "bin", "secure-sdlc.js");
  const git = (...args) => spawnSync("git", args, { cwd: dir, encoding: "utf-8" });

  console.log(chalk.bold.cyan("\nSecure SDLC — two-minute demo"));
  say(chalk.dim("Target: Ledgerly, a small invoicing API with 16 seeded vulnerabilities."));
  say(chalk.dim("Everything below runs locally: no API key, no network, no model."));
  say(chalk.dim(`Working copy: ${dir}`));

  try {
    cpSync(join(DEMO, "app"), dir, { recursive: true });
    const hasGit = git("init", "-q").status === 0;
    git("config", "user.email", "demo@example.invalid");
    git("config", "user.name", "Demo");

    // ── 1 ────────────────────────────────────────────────────────────────
    step(1, "Scaffold the project (secure-sdlc init)", enforced);
    const init = spawnSync("node", [cli, "init", "--path", dir, "--skip-ci"], { encoding: "utf-8" });
    if (init.status !== 0) throw new Error(`init failed:\n${init.stdout}${init.stderr}`);
    say("Created: docs/ templates, .claude/agents/, CLAUDE.md, secure-sdlc.yaml" + (hasGit ? ", git hooks" : ""));

    // ── 2 ────────────────────────────────────────────────────────────────
    step(2, "A developer commits a live payment key", enforced);
    const hook = join(dir, ".git", "hooks", "pre-commit");
    if (hasGit && existsSync(hook)) {
      // Assembled at runtime: a synthetic value in the shape of a provider key.
      const fake = ["sk", "live", "51Demo" + "0".repeat(10) + "NotARealKey" + "9".repeat(6)].join("_");
      mkdirSync(join(dir, "src", "config"), { recursive: true });
      writeFileSync(join(dir, "src", "config", "payments.js"), `export const PAYMENT_KEY = "${fake}";\n`);
      git("add", "src/config/payments.js");
      const commit = git("commit", "-m", "add payment config");
      const out = (commit.stdout + commit.stderr).replace(/\x1b\[[0-9;]*m/g, "");
      indent(out.split("\n").filter((l) => /Secret Detection|SECRET DETECTED|Match context|BLOCKED/.test(l)).join("\n"));
      say(
        commit.status !== 0
          ? chalk.green("→ Commit rejected by the pre-commit hook. The key never entered history.")
          : chalk.red("→ Unexpected: the commit was not rejected.")
      );
      git("reset", "-q");
      rmSync(join(dir, "src", "config"), { recursive: true, force: true });
    } else {
      say(chalk.yellow("Skipped: git (with bash hooks) is not available on this machine."));
    }

    // ── 3 ────────────────────────────────────────────────────────────────
    step(3, "A requirements draft cites ASVS controls that do not exist", enforced);
    const good = readFileSync(join(DEMO, "docs", "security-requirements.md"), "utf-8");
    // Two classic model mistakes: an invented ID, and an ASVS 4.0 ID.
    const draft = good.replace("v5.0.0-8.2.2", "v5.0.0-8.9.9").replace("v5.0.0-11.4.2", "v4.0.3-2.4.1");
    const reqPath = join(dir, "docs", "security-requirements.md");
    writeFileSync(reqPath, draft);
    let check = verifyPaths([reqPath], { strict: true, cwd: dir });
    say(`secure-sdlc asvs verify docs/ --strict   ${chalk.dim(`(${check.references.length} references)`)}`);
    for (const p of check.problems) {
      const why = p.status === "unknown-id" ? `no such requirement in ASVS ${p.version}` : `ASVS ${p.version} IDs are not valid in ${DEFAULT_VERSION}`;
      console.log(chalk.red(`   ✗ ${p.file}:${p.line}  ${p.raw}  — ${why}`));
    }
    say(check.ok ? chalk.red("→ Unexpected: draft passed.") : chalk.green("→ FAIL. Both bad references caught before anyone relied on them."));

    writeFileSync(reqPath, good);
    check = verifyPaths([reqPath], { strict: true, cwd: dir });
    say(`\nAfter correction: ${check.references.length} references, ${check.problems.length} invalid. Each resolves to official text a reviewer can read:`);
    for (const r of check.references.slice(4, 7)) {
      console.log(chalk.dim(`   ✓ ${r.ref.padEnd(14)} L${r.level} ${r.text.slice(0, 92)}…`));
    }

    // ── 4 ────────────────────────────────────────────────────────────────
    step(4, "Someone tries to release it (secure-sdlc gate v0.1.0)", enforced);
    cpSync(join(DEMO, "docs"), join(dir, "docs"), { recursive: true });
    const result = evaluateGate(dir);
    for (const p of result.passed.filter((x) => x.check !== "findings")) console.log(chalk.green(`   ✓ ${p.message}`));
    for (const b of result.blockers) console.log(chalk.red(`   ✗ ${b.message}`));
    say(
      result.decision === "NO-GO"
        ? chalk.green(`→ ${result.decision}. The evidence is complete, and it records open CRITICAL findings — so the release is blocked.`)
        : chalk.red(`→ Unexpected decision: ${result.decision}`)
    );

    // ── 5 ────────────────────────────────────────────────────────────────
    step(5, "Where the AI agents fit", advisory);
    say("The four steps above never called a model. The agents draft the evidence those");
    say("checks then verify: requirements, threat model, code review. To run one on this app:\n");
    say(chalk.cyan(`  cd ${options.keep ? dir : "<a copy of examples/demo-app/app>"}`));
    say(chalk.cyan('  claude --agent dev-lead "Review src/ for security vulnerabilities"'));
    say("\nMeasured on this same app (3 runs per arm, one model, December 2026):");
    say("  · The dev-lead and appsec-engineer agents found 16 of 16 seeded vulnerabilities.");
    say("  · So did an unconfigured agent. Configuration did not improve detection here.");
    say("  · What changed: ASVS references. Unconfigured, 0 of 45 pointed at the right");
    say("    ASVS 5.0.0 chapter; configured, 76 of 79 did.");
    say(chalk.dim("  Method, raw outputs and limits: docs/evidence/ in the repository."));

    const secs = Math.max(1, Math.round((Date.now() - started) / 1000));
    console.log("\n" + chalk.bold(`Done in ${secs}s.`) + chalk.dim(" Next: secure-sdlc init in your own project — docs/quickstart.md\n"));
  } finally {
    if (options.keep) console.log(chalk.dim(`Demo project kept at ${dir}\n`));
    else rmSync(dir, { recursive: true, force: true });
  }
}
