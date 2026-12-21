// ASVS reference verification: the bundled index is intact, references parse
// and resolve correctly, and everything this repository ships cites ASVS 5.0.0
// with a version, using IDs that exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { loadAsvs, lookup, findReferences, verifyPaths, SUPPORTED_VERSIONS } from "../cli/src/utils/asvs.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(ROOT, "cli", "bin", "secure-sdlc.js");
const depsInstalled = existsSync(join(ROOT, "node_modules", "commander"));

test("bundled ASVS 5.0.0 index is complete and attributed", () => {
  const index = loadAsvs("5.0.0");
  assert.equal(index.version, "5.0.0");
  assert.equal(Object.keys(index.requirements).length, 345, "ASVS 5.0.0 has 345 requirements");
  assert.equal(index.count, 345);
  assert.equal(Object.keys(index.chapters).length, 17, "ASVS 5.0.0 has 17 chapters");
  assert.match(index.license, /CC BY-SA 4\.0/, "the data file must carry its licence");
  for (const [id, req] of Object.entries(index.requirements)) {
    assert.match(id, /^V\d+\.\d+\.\d+$/);
    assert.ok([1, 2, 3].includes(req.level), `${id} level`);
    assert.ok(req.text.length > 20, `${id} text`);
  }
  assert.deepEqual(SUPPORTED_VERSIONS, ["5.0.0"]);
  assert.equal(loadAsvs("4.0.3"), null, "no index is bundled for 4.0.3");
});

test("lookup accepts bare, numeric and versioned IDs", () => {
  for (const id of ["V8.2.2", "8.2.2", "v5.0.0-8.2.2"]) {
    const hit = lookup(id);
    assert.equal(hit.ref, "v5.0.0-8.2.2");
    assert.equal(hit.chapter, "Authorization");
    assert.match(hit.text, /IDOR/);
  }
  assert.equal(lookup("V99.9.9"), null);
  assert.equal(lookup("v4.0.3-2.1.1"), null, "other versions are not resolved");
});

test("findReferences classifies versioned, bare, unknown and wrong-version references", () => {
  const refs = findReferences(
    ["ok v5.0.0-1.2.4", "bare V1.2.5", "invented v5.0.0-8.9.9", "stale v4.0.3-2.1.1", "release v1.2.3 is not a reference"].join("\n")
  );
  assert.deepEqual(
    refs.map((r) => [r.raw, r.status, r.versioned, r.line]),
    [
      ["v5.0.0-1.2.4", "ok", "inline", 1],
      ["V1.2.5", "ok", "none", 2],
      ["v5.0.0-8.9.9", "unknown-id", "inline", 3],
      ["v4.0.3-2.1.1", "unsupported-version", "inline", 4],
    ]
  );
});

test("a document-level declaration versions its bare references", () => {
  const refs = findReferences("**ASVS Version:** 5.0.0\n\n| SR-1 | x | V8.2.2 |\n");
  assert.equal(refs.length, 1);
  assert.equal(refs[0].versioned, "document");
});

test("opt-out markers skip a line or a whole file", () => {
  assert.equal(findReferences("V99.9.9 <!-- asvs-ignore -->\nV8.2.2").length, 1);
  assert.equal(findReferences("<!-- asvs-verify: off -->\nV99.9.9").length, 0);
});

// The repository is its own first user: every agent prompt, template, stack
// profile, skill and example must pass the strict check it asks users to run.
test("every ASVS reference shipped in this repository exists in 5.0.0 and is versioned", () => {
  const targets = [".claude/agents", "stacks", "skills", "examples", "docs", ".github", "README.md", "CLAUDE.md", "mcp/README.md"]
    .map((p) => join(ROOT, p))
    .filter(existsSync);
  const result = verifyPaths(targets, { strict: true, cwd: ROOT });
  const describe = (r) => `${r.file}:${r.line} ${r.raw} (${r.status}, ${r.versioned})`;
  assert.deepEqual(result.problems.map(describe), [], "invalid ASVS references");
  assert.deepEqual(result.unversioned.map(describe), [], "unversioned ASVS references");
  assert.ok(result.references.length > 100, `expected >100 references, found ${result.references.length}`);
});

test("templates use the versioned placeholder and ASVS 5.0 chapter numbers", () => {
  const dir = join(ROOT, "docs", "templates");
  for (const f of readdirSync(dir)) {
    const body = readFileSync(join(dir, f), "utf-8");
    assert.ok(!body.includes("[V.X.Y.Z]"), `${f} still has the unversioned placeholder`);
    assert.ok(!/\| Authentication \| V2 \|/.test(body), `${f} still lists ASVS 4.0 chapter numbers`);
  }
});

test("CLI: asvs verify fails on an invalid reference and passes on a valid one", { skip: !depsInstalled && "deps not installed" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "secure-sdlc-asvs-"));
  try {
    writeFileSync(join(dir, "bad.md"), "| SR-1 | x | v5.0.0-8.9.9 |\n");
    writeFileSync(join(dir, "good.md"), "| SR-1 | x | v5.0.0-8.2.2 |\n");
    writeFileSync(join(dir, "bare.md"), "| SR-1 | x | V8.2.2 |\n");

    const bad = spawnSync("node", [bin, "asvs", "verify", "bad.md", "--json", "--path", dir], { encoding: "utf-8" });
    assert.equal(bad.status, 1);
    const parsed = JSON.parse(bad.stdout);
    assert.equal(parsed.ok, false);
    assert.equal(parsed.problems[0].raw, "v5.0.0-8.9.9");

    assert.equal(spawnSync("node", [bin, "asvs", "verify", "good.md", "--strict", "--path", dir]).status, 0);
    assert.equal(spawnSync("node", [bin, "asvs", "verify", "bare.md", "--path", dir]).status, 0, "bare refs pass by default");
    assert.equal(spawnSync("node", [bin, "asvs", "verify", "bare.md", "--strict", "--path", dir]).status, 1, "bare refs fail --strict");
    assert.equal(spawnSync("node", [bin, "asvs", "verify", "missing.md", "--path", dir]).status, 1, "a missing path is an error");

    const show = JSON.parse(execFileSync("node", [bin, "asvs", "show", "V1.2.4", "--json"], { encoding: "utf-8" }));
    assert.equal(show.ref, "v5.0.0-1.2.4");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
