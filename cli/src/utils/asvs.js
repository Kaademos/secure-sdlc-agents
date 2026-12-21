// OWASP ASVS reference checking.
//
// Deterministic: no network, no model. Given text, find every ASVS requirement
// reference and resolve it against the bundled, version-pinned requirement index.
// This is what turns "the agent cited an ASVS control" (advisory, may be
// hallucinated) into "the cited control exists in ASVS 5.0.0 and here is its
// official text" (checkable by a machine, reviewable by a human).
//
// What this can prove:   the requirement ID exists in the named ASVS version.
// What it cannot prove:  that the requirement is the *right* one for the claim
//                        next to it. That needs a human — so every result carries
//                        the official text, to make that review a glance.
import { readFileSync, readdirSync, statSync, existsSync } from "fs";
import { join, dirname, relative } from "path";
import { fileURLToPath } from "url";

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

/** ASVS versions with a bundled requirement index. */
export const SUPPORTED_VERSIONS = ["5.0.0"];
export const DEFAULT_VERSION = "5.0.0";

const cache = new Map();

/** Load the bundled index for an ASVS version, or null if it is not bundled. */
export function loadAsvs(version = DEFAULT_VERSION) {
  if (!SUPPORTED_VERSIONS.includes(version)) return null;
  if (!cache.has(version)) {
    cache.set(version, JSON.parse(readFileSync(join(DATA_DIR, `asvs-${version}.json`), "utf-8")));
  }
  return cache.get(version);
}

/** Look up one requirement. `id` may be "V1.2.5", "1.2.5" or "v5.0.0-1.2.5". */
export function lookup(id, version = DEFAULT_VERSION) {
  const m = String(id).trim().match(/^(?:v(\d+\.\d+\.\d+)-)?V?(\d{1,2}\.\d{1,2}\.\d{1,2})$/i);
  if (!m) return null;
  const ver = m[1] || version;
  const index = loadAsvs(ver);
  if (!index) return null;
  const key = `V${m[2]}`;
  const req = index.requirements[key];
  if (!req) return null;
  const [chapter, section] = m[2].split(".");
  return {
    id: key,
    version: ver,
    ref: `v${ver}-${m[2]}`,
    level: req.level,
    chapter: index.chapters[`V${chapter}`],
    section: index.sections[`V${chapter}.${section}`],
    text: req.text,
  };
}

// `v5.0.0-1.2.5` — the versioned form the ASVS itself recommends.
const VERSIONED = /\bv(\d+\.\d+\.\d+)-(\d{1,2}\.\d{1,2}\.\d{1,2})\b/gi;
// `V1.2.5` — bare form. Capital V only, so "release v1.2.5" is not a reference.
const BARE = /\bV(\d{1,2}\.\d{1,2}\.\d{1,2})\b/g;
// A document may pin the version once instead of on every reference:
//   **ASVS Version:** 5.0.0      or      <!-- asvs-version: 5.0.0 -->
const DECLARATION = /ASVS[\s-]+Version\**\s*:?\**\s*v?(\d+\.\d+\.\d+)/i;

/** The ASVS version a document declares for its bare references, if any. */
export function declaredVersion(text) {
  const m = text.match(DECLARATION);
  return m ? m[1] : null;
}

/**
 * Find and resolve every ASVS reference in `text`.
 *
 * status:
 *   ok                   — requirement exists in the referenced version
 *   unknown-id           — version is bundled, but no such requirement exists
 *   unsupported-version  — reference names a version with no bundled index
 *                          (e.g. v4.0.3-…); IDs are NOT portable across versions
 * versioned:
 *   inline | document    — the version is stated on the reference / once per file
 *   none                 — bare `V1.2.5` with no declaration; resolved against
 *                          the default version, and reported as unversioned
 */
export function findReferences(text, { file = null } = {}) {
  // Opt-outs, for documents that quote bad references on purpose (migration
  // notes, this project's own limitations page). Explicit and greppable:
  //   <!-- asvs-verify: off -->   anywhere in the file skips the whole file
  //   <!-- asvs-ignore -->        on a line skips that line
  if (/<!--\s*asvs-verify:\s*off\s*-->/i.test(text)) return [];

  const docVersion = declaredVersion(text);
  const out = [];
  const lines = text.split("\n");

  lines.forEach((line, i) => {
    if (/<!--\s*asvs-ignore\s*-->/i.test(line)) return;
    const push = (raw, numeric, version, versioned) => {
      const index = loadAsvs(version);
      let status = "ok";
      let hit = null;
      if (!index) status = "unsupported-version";
      else {
        hit = lookup(`v${version}-${numeric}`);
        if (!hit) status = "unknown-id";
      }
      out.push({
        file,
        line: i + 1,
        raw,
        id: `V${numeric}`,
        version,
        ref: `v${version}-${numeric}`,
        versioned,
        status,
        level: hit ? hit.level : null,
        section: hit ? hit.section : null,
        text: hit ? hit.text : null,
      });
    };

    // Versioned references first; blank them out so the bare pattern cannot
    // re-match their tail (or mistake "V5.0.0" itself for a requirement).
    let rest = line.replace(VERSIONED, (raw, version, numeric) => {
      push(raw, numeric, version, "inline");
      return " ".repeat(raw.length);
    });
    for (const m of rest.matchAll(BARE)) {
      push(m[0], m[1], docVersion || DEFAULT_VERSION, docVersion ? "document" : "none");
    }
  });

  return out;
}

function walk(path, acc) {
  const st = statSync(path);
  if (st.isDirectory()) {
    for (const entry of readdirSync(path).sort()) {
      if (entry === "node_modules" || entry === ".git" || entry === "templates") continue;
      walk(join(path, entry), acc);
    }
  } else if (/\.(md|mdx|markdown|txt)$/i.test(path)) {
    acc.push(path);
  }
  return acc;
}

/**
 * Verify every reference under the given files/directories.
 * Returns { files, references, problems, unversioned, ok }.
 * `strict` additionally treats unversioned references as problems.
 */
export function verifyPaths(paths, { strict = false, cwd = process.cwd() } = {}) {
  const files = [];
  const missing = [];
  for (const p of paths) {
    if (!existsSync(p)) missing.push(p);
    else walk(p, files);
  }

  const references = [];
  for (const f of files) {
    references.push(...findReferences(readFileSync(f, "utf-8"), { file: relative(cwd, f) || f }));
  }

  const problems = references.filter((r) => r.status !== "ok");
  const unversioned = references.filter((r) => r.status === "ok" && r.versioned === "none");

  return {
    asvsVersion: DEFAULT_VERSION,
    files: files.map((f) => relative(cwd, f) || f),
    missing,
    references,
    problems,
    unversioned,
    ok: missing.length === 0 && problems.length === 0 && (!strict || unversioned.length === 0),
  };
}
