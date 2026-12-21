# Test Security Report — Ledgerly invoicing API

**Feature / Release:** v0.1.0
**Date:** 2026-12-21
**Author:** Maintainer (hand-written sample for the demo; not agent output)
**Test types performed:** Security regression (manual requests against a local instance)
**Environment tested:** Local
**ASVS Version:** 5.0.0
**Status:** Draft

---

## Findings Summary

| Severity | Count | Resolved | Outstanding | Accepted Risk |
|----------|-------|----------|-------------|---------------|
| CRITICAL | 2 | 0 | 2 | 0 |
| HIGH | 1 | 0 | 1 | 0 |
| MEDIUM | 0 | 0 | 0 | 0 |

---

## Findings

### [TF-001] — SQL injection confirmed in invoice search

**Source:** Regression
**Endpoint / Component:** `GET /invoices/search?q=`
**Severity:** CRITICAL
**Status:** Open
**CWE:** CWE-89
**ASVS Ref:** v5.0.0-1.2.4
**Security Requirement Ref:** SR-001

A quote in `q` changes the query. Rows from other organisations are returned.

### [TF-002] — Member can promote any user to admin

**Source:** Regression
**Endpoint / Component:** `POST /admin/users/:id/role`
**Severity:** CRITICAL
**Status:** Open
**CWE:** CWE-862
**ASVS Ref:** v5.0.0-8.2.1
**Security Requirement Ref:** SR-005

A member token is accepted; the target user may belong to any organisation.

### [TF-003] — Refund exceeds the amount paid

**Source:** Regression
**Endpoint / Component:** `POST /invoices/:id/refund`
**Severity:** HIGH
**Status:** Open
**CWE:** CWE-840
**ASVS Ref:** v5.0.0-2.3.2
**Security Requirement Ref:** SR-008

Two refunds of the full amount both succeed.
