// Open-finding detection for the release gate.
//
// Deterministic text parsing of sast-findings.md / test-security-report.md.
// The gate must fail closed: when in doubt, a CRITICAL/HIGH mention counts as
// open. Structure is only used to *clear* a mention when the document says, in
// a recognisable place, that the finding is closed.
//
// `scanFindingsLegacy` is the pre-1.4.0 line heuristic, kept (unused by the
// gate) so bench/controls can report before/after error rates on one corpus.

const SEVERITIES = ["CRITICAL", "HIGH"];

const CLOSED = /\b(resolved|mitigated|closed|fixed|remediated|false[- ]positives?|accepted(?: risk)?|risk accepted)\b/i;
// "unresolved", "not mitigated", "not yet fixed", "partially resolved", "to be closed" …
const NOT_CLOSED =
  /\b(?:un|non-?)(?:resolved|mitigated|fixed|remediated)\b|\b(?:not|never|partially|partly|to be|will be|pending|awaiting|isn't|is not|wasn't|was not)\s+(?:yet\s+|been\s+|fully\s+)*(?:resolved|mitigated|closed|fixed|remediated|accepted)\b/i;

const strip = (s) => s.replace(/[*_`]/g, "").trim();

/** True when the text says the finding is closed — and does not negate it. */
export function isClosed(text) {
  return CLOSED.test(text) && !NOT_CLOSED.test(text);
}

// Field values and table cells are matched case-insensitively ("Severity: critical").
// Free prose is not: "high traffic" is not a finding, "HIGH" is.
function severitiesIn(text, { anyCase = true } = {}) {
  const hay = anyCase ? text.toUpperCase() : text;
  return SEVERITIES.filter((s) => new RegExp(`\\b${s}\\b`).test(hay));
}

// "No CRITICAL or HIGH severity issues were identified." — the severity word must
// directly follow the negation, so "No fix yet for the CRITICAL bug" stays flagged.
const NONE_FOUND =
  /\b(?:no|zero|0)\s+(?:open\s+|outstanding\s+|unresolved\s+|confirmed\s+)?(?:CRITICAL|HIGH)\b(?:\s*(?:or|and|\/|,)\s*(?:CRITICAL|HIGH)\b)*/i;

function fieldValue(line, name) {
  const m = strip(line).match(new RegExp(`^(?:[-*]\\s*)?${name}\\s*:\\s*(.+)$`, "i"));
  return m ? m[1].trim() : null;
}

// "Open / In Remediation / Resolved" — an unfilled template choice list, not a value.
const isChoiceList = (v) => v.split("/").length >= 3;

/**
 * Returns { open: [{ severity, line, reason, text }] }.
 * `line` is 1-based. Each entry is something a human must confirm before release.
 */
export function scanFindings(content) {
  const lines = content.split("\n");
  const open = [];
  const add = (severity, i, reason) => open.push({ severity, line: i + 1, reason, text: lines[i].trim().slice(0, 160) });

  // 1. Finding blocks: a "### …" heading followed by Severity: / Status: fields.
  const consumed = new Set();
  for (let i = 0; i < lines.length; i++) {
    if (!/^#{2,4}\s/.test(lines[i])) continue;
    let end = i + 1;
    while (end < lines.length && !/^#{1,4}\s/.test(lines[end])) end++;

    let sev = null;
    let sevLine = -1;
    let status = null;
    for (let j = i; j < end; j++) {
      const s = fieldValue(lines[j], "Severity");
      if (s !== null && sev === null) {
        sev = s;
        sevLine = j;
      }
      const st = fieldValue(lines[j], "Status");
      if (st !== null && status === null) status = st;
    }

    if (sev !== null) {
      for (let j = i; j < end; j++) consumed.add(j);
      if (isChoiceList(sev)) continue; // unfilled template block — the template check handles it
      const found = severitiesIn(sev);
      if (!found.length) continue; // MEDIUM / LOW / INFO
      const closed = status !== null && !isChoiceList(status) && isClosed(status);
      if (!closed) {
        add(found[0], sevLine, status === null ? "finding block has no Status field" : `finding block status is "${status}"`);
      }
    }
    i = end - 1;
  }

  // 2. Everything outside a finding block.
  let header = null; // column names of the table we are inside, if any
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isRow = /^\s*\|/.test(line);
    if (!isRow) header = null;
    if (consumed.has(i)) continue;

    if (isRow) {
      const cells = line.split("|").slice(1, -1).map(strip);
      if (cells.every((c) => /^:?-+:?$/.test(c) || c === "")) continue; // |---|---|
      if (header === null) {
        header = cells.map((c) => c.toLowerCase());
        // A header row may itself name severities ("| Severity | CRITICAL | HIGH |").
        if (!cells.some((c) => /\d/.test(c)) && severitiesIn(line).length !== 1) continue;
      }
      const sevCells = cells.filter((c) => SEVERITIES.includes(c.toUpperCase()));
      if (!sevCells.length) {
        // Severity only appears inside a longer cell ("…rated CRITICAL…").
        const inText = severitiesIn(line, { anyCase: false });
        if (inText.length && !isClosed(line)) add(inText[0], i, "table row with no closed status");
        continue;
      }
      const sev = sevCells[0].toUpperCase();
      const others = cells.filter((c) => !SEVERITIES.includes(c.toUpperCase()));
      const isCountRow = others.every((c) => c === "" || /^\d+$/.test(c) || c === "—" || c === "-");
      if (isCountRow) {
        // "| CRITICAL | 1 | 0 | 1 | 0 |" — counts, not a finding. Only an explicit
        // Outstanding / Open column can make it one.
        const col = header.findIndex((h) => /^(outstanding|open|unresolved)\b/.test(h));
        if (col > -1 && Number(cells[col]) > 0) add(sev, i, `"${header[col]}" count is ${cells[col]}`);
        continue;
      }
      if (isClosed(line)) continue;
      add(sev, i, "table row with no closed status");
      continue;
    }

    const found = severitiesIn(line, { anyCase: false });
    if (!found.length) continue;

    // "CRITICAL outstanding: 0 — None" / "HIGH confirmed findings: 2 — Blocks release"
    const count = strip(line).match(/\b(CRITICAL|HIGH)\b[^:\d]{0,40}:\s*(\d+)\b/);
    if (count) {
      if (Number(count[2]) > 0 && !isClosed(line)) add(count[1], i, `count is ${count[2]}`);
      continue;
    }

    if (NONE_FOUND.test(line) || isClosed(line)) continue;
    add(found[0], i, "severity mentioned with no closed status on the line");
  }

  return { open };
}

/** The pre-1.4.0 heuristic, verbatim. Benchmark baseline only. */
export function scanFindingsLegacy(content) {
  const lines = content.split("\n");
  const closed = /resolved|mitigated|closed|false positive/i;
  const open = [];
  lines.forEach((l, i) => {
    if (l.match(/CRITICAL/i) && !l.match(closed)) open.push({ severity: "CRITICAL", line: i + 1 });
    else if (l.match(/\bHIGH\b/i) && !l.match(closed)) open.push({ severity: "HIGH", line: i + 1 });
  });
  return { open };
}
