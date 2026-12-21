import { join, resolve } from "path";
import { existsSync } from "fs";
import chalk from "chalk";
import { lookup, verifyPaths, DEFAULT_VERSION, SUPPORTED_VERSIONS } from "../utils/asvs.js";

const snippet = (text, n = 96) => (text.length > n ? text.slice(0, n - 1).trimEnd() + "…" : text);

/**
 * secure-sdlc asvs verify [paths...]
 *
 * ENFORCED control (deterministic, no model): exits 1 if any ASVS reference
 * names a requirement that does not exist in the bundled, version-pinned index.
 */
export async function verify(paths, options) {
  const projectRoot = resolve(options.path || process.cwd());
  const targets = paths.length ? paths.map((p) => resolve(projectRoot, p)) : [join(projectRoot, "docs")];

  const result = verifyPaths(targets, { strict: !!options.strict, cwd: projectRoot });

  if (options.json) {
    console.log(JSON.stringify({ tool: "secure-sdlc asvs verify", strict: !!options.strict, ...result }, null, 2));
    process.exitCode = result.ok ? 0 : 1;
    return;
  }

  console.log(chalk.bold(`\nASVS reference check — OWASP ASVS ${DEFAULT_VERSION}`));
  console.log(chalk.dim("Deterministic check against the bundled requirement index. No model involved.\n"));

  for (const m of result.missing) console.log(chalk.red(`  ✗ path not found: ${m}`));

  if (!result.references.length && !result.missing.length) {
    console.log(chalk.yellow(`  ~ No ASVS references found in ${result.files.length} file(s).`));
    console.log(chalk.dim("    Requirements are expected to cite ASVS as e.g. v5.0.0-8.2.2\n"));
    process.exit(0);
  }

  let currentFile = null;
  for (const r of result.references) {
    if (r.file !== currentFile) {
      currentFile = r.file;
      console.log(chalk.bold(`  ${currentFile}`));
    }
    const where = chalk.dim(`:${r.line}`.padEnd(6));
    if (r.status === "unknown-id") {
      console.log(`    ${chalk.red("✗")} ${where} ${chalk.red(r.raw.padEnd(16))} no such requirement in ASVS ${r.version}`);
    } else if (r.status === "unsupported-version") {
      console.log(
        `    ${chalk.red("✗")} ${where} ${chalk.red(r.raw.padEnd(16))} ASVS ${r.version} is not supported ` +
          `(supported: ${SUPPORTED_VERSIONS.join(", ")}) — requirement IDs changed between versions`
      );
    } else {
      const mark = r.versioned === "none" ? chalk.yellow("~") : chalk.green("✓");
      const note = r.versioned === "none" ? chalk.yellow(" [unversioned]") : "";
      console.log(
        `    ${mark} ${where} ${r.ref.padEnd(16)} ${chalk.dim(`L${r.level} ${r.section} — ${snippet(r.text)}`)}${note}`
      );
    }
  }

  const okCount = result.references.length - result.problems.length;
  console.log();
  console.log(
    `  ${result.references.length} reference(s) in ${result.files.length} file(s): ` +
      `${chalk.green(okCount + " resolved")}, ` +
      `${(result.problems.length ? chalk.red : chalk.dim)(result.problems.length + " invalid")}, ` +
      `${(result.unversioned.length ? chalk.yellow : chalk.dim)(result.unversioned.length + " unversioned")}`
  );

  if (result.unversioned.length) {
    console.log(
      chalk.dim(
        `\n  Unversioned references were resolved against ASVS ${DEFAULT_VERSION}. Pin them: write ` +
          `v${DEFAULT_VERSION}-X.Y.Z,\n  or declare "**ASVS Version:** ${DEFAULT_VERSION}" once in the document.` +
          (options.strict ? "" : " (--strict makes this an error.)")
      )
    );
  }

  console.log(
    chalk.dim(
      "\n  A resolved reference proves the requirement exists — not that it is the right one\n" +
        "  for the claim beside it. Read the official text above against each requirement.\n"
    )
  );

  if (!result.ok) {
    console.log(chalk.bold.red("  FAIL — fix the references marked ✗" + (options.strict && result.unversioned.length ? " and pin the unversioned ones" : "") + "\n"));
    process.exit(1);
  }
  console.log(chalk.bold.green("  PASS\n"));
}

/** secure-sdlc asvs show <id> — print the official text of one requirement. */
export async function show(id, options) {
  const hit = lookup(id);
  if (options.json) {
    console.log(JSON.stringify(hit, null, 2));
    process.exitCode = hit ? 0 : 1;
    return;
  }
  if (!hit) {
    console.log(chalk.red(`\n  No requirement "${id}" in OWASP ASVS ${DEFAULT_VERSION}.\n`));
    process.exit(1);
  }
  console.log(`\n  ${chalk.bold(hit.ref)}  ${chalk.dim(`Level ${hit.level}`)}`);
  console.log(chalk.dim(`  ${hit.chapter} › ${hit.section}\n`));
  console.log(`  ${hit.text}\n`);
  console.log(chalk.dim(`  Source: OWASP ASVS ${hit.version} (CC BY-SA 4.0)\n`));
}

export default { verify, show };
