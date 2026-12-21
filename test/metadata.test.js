// Metadata guards: the version must be identical across every manifest that
// declares it, and every JSON file we ship must parse. A version drift between
// package.json and the plugin manifests is a common, silent release bug.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJSON = (rel) => JSON.parse(readFileSync(join(ROOT, rel), "utf-8"));

test("version is identical across package.json and plugin manifests", () => {
  const pkg = readJSON("package.json");
  const plugin = readJSON(".claude-plugin/plugin.json");
  const market = readJSON(".claude-plugin/marketplace.json");

  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, "package.json version must be semver");
  assert.equal(plugin.version, pkg.version, "plugin.json version must match package.json");
  assert.equal(
    market.metadata.version,
    pkg.version,
    "marketplace.json metadata.version must match package.json"
  );
  assert.equal(
    market.plugins[0].version,
    pkg.version,
    "marketplace.json plugins[0].version must match package.json"
  );
});

test("every shipped JSON manifest parses", () => {
  const jsonFiles = [
    "package.json",
    "package-lock.json",
    ".claude-plugin/plugin.json",
    ".claude-plugin/marketplace.json",
    "mcp/package.json",
  ];
  for (const rel of jsonFiles) {
    if (!existsSync(join(ROOT, rel))) continue; // lockfile may be absent in some checkouts
    assert.doesNotThrow(() => readJSON(rel), `${rel} must be valid JSON`);
  }
});

test("package.json declares the files needed to ship the agents and profiles", () => {
  const pkg = readJSON("package.json");
  for (const required of [".claude/agents", "stacks", "cli/bin", "cli/src"]) {
    assert.ok(
      pkg.files.includes(required),
      `package.json "files" must include ${required} so npm publishes it`
    );
  }
});

// The CI workflow template pins the CLI it runs. A release that forgets to move
// the pin ships a workflow that installs the previous version's checks.
test("the workflow template pins the CLI to this package version", () => {
  const pkg = readJSON("package.json");
  const workflow = readFileSync(join(ROOT, ".github", "workflows", "secure-sdlc-gate.yml"), "utf-8");
  const m = workflow.match(/SECURE_SDLC_CLI:\s*"@kaademos\/secure-sdlc@([^"]+)"/);
  assert.ok(m, "secure-sdlc-gate.yml must pin SECURE_SDLC_CLI");
  assert.equal(m[1], pkg.version, "bump the pin in .github/workflows/secure-sdlc-gate.yml");
});

test("package-lock.json version matches package.json", () => {
  if (!existsSync(join(ROOT, "package-lock.json"))) return;
  const pkg = readJSON("package.json");
  const lock = readJSON("package-lock.json");
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[""].version, pkg.version);
});

test("the package ships the demo app and the ASVS data the CLI needs", () => {
  const pkg = readJSON("package.json");
  assert.ok(pkg.files.includes("examples/demo-app"), "`secure-sdlc demo` needs examples/demo-app");
  assert.ok(existsSync(join(ROOT, "cli", "src", "data", "asvs-5.0.0.json")));
  assert.ok(existsSync(join(ROOT, "cli", "src", "data", "README.md")), "the ASVS data must ship with its attribution");
});

// Positioning guard. This project supports security practitioners; it does not
// stand in for them. Marketing copy that says otherwise must not come back.
test("no description claims to replace a security team", () => {
  const banned = /no security team (required|needed)|without a security team|replaces? (your|a|the) (appsec|security) (team|engineer)/i;
  const files = ["README.md", "package.json", "mcp/package.json", "mcp/README.md", ".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "cli/bin/secure-sdlc.js"];
  for (const rel of files) {
    const body = readFileSync(join(ROOT, rel), "utf-8");
    assert.ok(!banned.test(body), `${rel} must not claim to replace security expertise`);
  }
  const positioning = "Developer-first security workflows for AI-assisted software development";
  for (const rel of ["README.md", "package.json", ".claude-plugin/plugin.json", ".claude-plugin/marketplace.json"]) {
    assert.ok(readFileSync(join(ROOT, rel), "utf-8").includes(positioning), `${rel} should carry the positioning line`);
  }
});
