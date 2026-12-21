## Description

[What does this PR change?]

---

## Type of change

- [ ] Evidence: benchmark sample, evaluation, or corrected mapping
- [ ] Enforced check (hook, gate, ASVS verification, CI workflow)
- [ ] Agent update
- [ ] New document template
- [ ] New example walkthrough
- [ ] Bug fix / correction to existing content
- [ ] Documentation improvement

---

## Security guidance changes

If this PR changes security guidance in any agent file, please note:

**What was changed and why:**
[Brief explanation]

**Standard or reference supporting the change (if applicable):**
[e.g. OWASP ASVS v5.0.0-11.4.2, NIST SP 800-63B, CIS Benchmark]

---

## Checklist

- [ ] Agent `description` frontmatter accurately reflects when the agent should be invoked
- [ ] Any new security guidance is accurate and references a credible standard
- [ ] Templates use `[PLACEHOLDER]` format for fields that need to be filled in
- [ ] Example walkthroughs reflect realistic outputs, not aspirational ones
- [ ] No sensitive data, real credentials, or internal system details in examples
- [ ] `npm run ci` passes
- [ ] ASVS references are versioned (`v5.0.0-X.Y.Z`) and were read against the official text
- [ ] No new capability claim without a measurement; affected figures refreshed (`npm run bench:controls -- --write`)
- [ ] Anything that blocks is deterministic; anything AI-generated is labelled advisory
- [ ] New or changed limitations are recorded in `docs/limitations.md`
