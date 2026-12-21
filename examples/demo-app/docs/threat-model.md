# Threat Model — Ledgerly invoicing API

**Date:** 2026-12-21
**Author:** Maintainer (hand-written sample for the demo; not agent output)
**Method:** STRIDE
**ASVS Version:** 5.0.0

## System

Browser or API client → Express API (JWT bearer auth) → SQLite. The API shells out to
`wkhtmltopdf` and `pdftotext`, stores uploads and exports on local disk, receives signed
webhooks from the payment service provider, and can POST to a customer-supplied URL.

Trust boundaries: internet → API; API → database; API → local shell; API → outbound network;
payment provider → webhook endpoint. Every organisation is a tenant and must be isolated.

## Threats

| ID | STRIDE | Threat | Component | Mitigation | ASVS Ref |
|----|--------|--------|-----------|------------|----------|
| T-001 | Spoofing | Forged token accepted because verification allows `none` or a known default secret | `auth.js` | Single-algorithm allow-list; secret from secrets manager | v5.0.0-9.1.2, v5.0.0-13.3.1 |
| T-002 | Spoofing | Offline cracking of leaked password hashes | `auth.js` | Argon2id or bcrypt | v5.0.0-11.4.2 |
| T-003 | Tampering | SQL injection through search | `routes/invoices.js` | Parameterised queries | v5.0.0-1.2.4 |
| T-004 | Tampering | Command injection through export title | `routes/files.js` | `execFile` with argument array | v5.0.0-1.2.5 |
| T-005 | Tampering | Replayed or under-paid payment event marks an invoice paid | `routes/webhooks.js` | Event-ID idempotency; amount check | v5.0.0-2.3.4 |
| T-006 | Repudiation | Role changes and refunds not attributable | `routes/admin.js` | Log actor, target, outcome | v5.0.0-16.3.3 |
| T-007 | Information disclosure | One tenant reads another tenant's invoices or exports | `routes/invoices.js`, `routes/files.js` | Organisation scoping in every query | v5.0.0-8.2.2 |
| T-008 | Information disclosure | Passwords written to logs | `routes/auth.js` | Never log credentials | v5.0.0-16.2.5 |
| T-009 | Information disclosure | SSRF reaches cloud metadata or internal services | `routes/webhooks.js` | Destination allow-list; block private ranges | v5.0.0-1.3.6 |
| T-010 | Denial of service | Unthrottled login and export endpoints | `routes/auth.js`, `routes/files.js` | Rate limiting | v5.0.0-2.4.1 |
| T-011 | Elevation of privilege | Member sets own role through mass assignment or the unguarded role endpoint | `routes/users.js`, `routes/admin.js` | Field allow-list; role check | v5.0.0-15.3.3, v5.0.0-8.2.1 |
| T-012 | Elevation of privilege | Self-registration into another organisation | `routes/auth.js` | Invitation-based membership | v5.0.0-8.2.1 |
