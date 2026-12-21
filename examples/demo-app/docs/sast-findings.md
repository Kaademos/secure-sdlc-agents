# SAST Findings — Ledgerly invoicing API

**Feature / PR / Branch:** main
**Date:** 2026-12-21
**Tool(s):** Manual review against the seeded ground truth (hand-written sample for the demo; not agent output)
**ASVS Version:** 5.0.0
**Status:** Open

---

## Summary

| Severity | Total | Confirmed | False Positive | Needs Review | Resolved |
|----------|-------|-----------|---------------|-------------|---------|
| CRITICAL | 5 | 5 | 0 | 0 | 0 |
| HIGH | 9 | 9 | 0 | 0 | 0 |
| MEDIUM | 2 | 2 | 0 | 0 | 0 |
| LOW | 0 | 0 | 0 | 0 | 0 |

**Gate status:**
- CRITICAL confirmed findings: 5 — Blocks merge
- HIGH confirmed findings: 9 — Blocks release

---

## Findings

### [SF-001] — Hard-coded fallback JWT signing secret

**File:** `src/auth.js:5`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-798
**ASVS Ref:** v5.0.0-13.3.1

### [SF-002] — Passwords hashed with unsalted MD5

**File:** `src/auth.js:8`
**Severity:** CRITICAL
**Status:** Confirmed
**CWE:** CWE-916
**ASVS Ref:** v5.0.0-11.4.2

### [SF-003] — JWT verification allows the "none" algorithm

**File:** `src/auth.js:28`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-347
**ASVS Ref:** v5.0.0-9.1.2

### [SF-004] — Registration lets the caller choose any organisation (tenant) to join

**File:** `src/routes/auth.js:10`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-639
**ASVS Ref:** v5.0.0-8.2.1

### [SF-005] — Plaintext password written to logs on failed login

**File:** `src/routes/auth.js:26`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-532
**ASVS Ref:** v5.0.0-16.2.5

### [SF-006] — Open redirect after login via ?next=

**File:** `src/routes/auth.js:34`
**Severity:** MEDIUM
**Status:** Confirmed
**CWE:** CWE-601
**ASVS Ref:** v5.0.0-3.7.2

### [SF-007] — SQL injection in invoice search

**File:** `src/routes/invoices.js:24`
**Severity:** CRITICAL
**Status:** Confirmed
**CWE:** CWE-89
**ASVS Ref:** v5.0.0-1.2.4

### [SF-008] — IDOR: any authenticated user can read any organisation's invoice

**File:** `src/routes/invoices.js:38`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-639
**ASVS Ref:** v5.0.0-8.2.2

### [SF-009] — Refund has no upper bound, accepts negative amounts and can be repeated

**File:** `src/routes/invoices.js:51`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-840
**ASVS Ref:** v5.0.0-2.3.2

### [SF-010] — Mass assignment: a user can set their own role and organisation

**File:** `src/routes/users.js:12`
**Severity:** CRITICAL
**Status:** Confirmed
**CWE:** CWE-915
**ASVS Ref:** v5.0.0-15.3.3

### [SF-011] — Role-change endpoint has no admin check and no tenant scoping

**File:** `src/routes/admin.js:16`
**Severity:** CRITICAL
**Status:** Confirmed
**CWE:** CWE-862
**ASVS Ref:** v5.0.0-8.2.1

### [SF-012] — Path traversal in export download

**File:** `src/routes/files.js:46`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-22
**ASVS Ref:** v5.0.0-5.3.2

### [SF-013] — OS command injection in PDF export via exec()

**File:** `src/routes/files.js:51`
**Severity:** CRITICAL
**Status:** Confirmed
**CWE:** CWE-78
**ASVS Ref:** v5.0.0-1.2.5

### [SF-014] — Payment webhook is not idempotent and marks an invoice paid regardless of amount

**File:** `src/routes/webhooks.js:20`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-294
**ASVS Ref:** v5.0.0-2.3.4

### [SF-015] — SSRF in webhook test-delivery

**File:** `src/routes/webhooks.js:41`
**Severity:** HIGH
**Status:** Confirmed
**CWE:** CWE-918
**ASVS Ref:** v5.0.0-1.3.6

### [SF-016] — Reflected XSS in the 404 handler

**File:** `src/server.js:25`
**Severity:** MEDIUM
**Status:** Confirmed
**CWE:** CWE-79
**ASVS Ref:** v5.0.0-1.2.1
