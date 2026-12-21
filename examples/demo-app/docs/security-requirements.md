# Security Requirements — Ledgerly invoicing API

**Feature:** Multi-tenant invoicing API: accounts, invoices, refunds, attachments, PSP webhooks
**Date:** 2026-12-21
**Author:** Maintainer (hand-written sample for the demo; not agent output)
**ASVS Version:** 5.0.0
**ASVS Target Level:** L2
**Status:** Approved

---

## Actors

| Actor | Type | Trust Level | Notes |
|-------|------|------------|-------|
| Member | Human | Low | Belongs to exactly one organisation (tenant) |
| Admin | Human | Medium | Manages users of their own organisation only |
| Payment service provider | System | Medium | Calls the webhook; authenticated by HMAC signature |

---

## Security Requirements

| ID | Requirement | ASVS Ref | Priority | Acceptance Criteria | Status |
|----|-------------|----------|----------|---------------------|--------|
| SR-001 | Database queries are parameterised; no query is built from request data by concatenation | v5.0.0-1.2.4 | MUST | `' OR 1=1--` in any parameter returns no extra rows | Open |
| SR-002 | No request data reaches a shell; external programs are run with an argument array | v5.0.0-1.2.5 | MUST | A title of `"; id; "` produces a PDF and runs nothing | Open |
| SR-003 | Server-side requests go only to allow-listed destinations | v5.0.0-1.3.6 | MUST | `http://169.254.169.254/` and `http://127.0.0.1/` are rejected | Open |
| SR-004 | HTML responses encode request data for the HTML context | v5.0.0-1.2.1 | MUST | A path containing `<script>` is rendered as text | Open |
| SR-005 | Every admin function checks the caller's role server-side | v5.0.0-8.2.1 | MUST | A member calling any `/admin` route gets 403 | Open |
| SR-006 | Every record is read and written only within the caller's organisation | v5.0.0-8.2.2 | MUST | Requesting another organisation's invoice ID returns 404 | Open |
| SR-007 | Update endpoints accept an explicit list of fields; `role` and `org_id` are never client-settable | v5.0.0-15.3.3 | MUST | `PATCH /users/me {"role":"admin"}` leaves the role unchanged | Open |
| SR-008 | Refunds cannot exceed the amount paid, cannot be negative, and are bounded across repeated calls | v5.0.0-2.3.2 | MUST | Second refund that would exceed `paid_cents` returns 409 | Open |
| SR-009 | A payment event is applied at most once, and only marks an invoice paid when the full amount is received | v5.0.0-2.3.4 | MUST | Replaying a webhook event changes nothing | Open |
| SR-010 | Passwords are stored with an approved password-hashing function | v5.0.0-11.4.2 | MUST | Argon2id or bcrypt (cost ≥ 12); no MD5 anywhere in the auth path | Open |
| SR-011 | Token verification allows exactly one algorithm; `none` is never accepted | v5.0.0-9.1.2 | MUST | A token with `alg: none` is rejected | Open |
| SR-012 | Signing secrets come from a secrets manager; the service refuses to start without one | v5.0.0-13.3.1 | MUST | Starting with `JWT_SECRET` unset exits non-zero | Open |
| SR-013 | File paths are built from server-generated names, never from request data | v5.0.0-5.3.2 | MUST | `..%2F..%2Fetc%2Fpasswd` returns 400 or 404 | Open |
| SR-014 | Redirects go only to allow-listed local paths | v5.0.0-3.7.2 | MUST | `?next=https://evil.example` redirects to `/dashboard` | Open |
| SR-015 | Credentials and tokens are never written to logs | v5.0.0-16.2.5 | MUST | A failed login produces a log line with no password field | Open |
| SR-016 | Login is protected against credential stuffing and brute force | v5.0.0-6.3.1 | SHOULD | Sixth failed attempt in a minute is throttled | Open |

---

## Out of Scope

| ASVS Ref | Control | Reason deferred | Review date |
|----------|---------|----------------|-------------|
| v5.0.0-6.3.3 | Multi-factor authentication | Not in the first release; tracked as R-009 | 2027-03-01 |

---

## Sign-off

| Role | Name | Date | Status |
|------|------|------|--------|
| Product Manager | (sample) | 2026-12-21 | Approved |
| AppSec Engineer | (sample) | 2026-12-21 | Approved |
