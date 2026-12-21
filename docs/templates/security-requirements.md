# Security Requirements — [Feature Name]

**Feature:** [Brief description of what is being built]
**Date:** [YYYY-MM-DD]
**Author:** Product Manager Agent + [Human reviewer]
**ASVS Version:** 5.0.0
**ASVS Target Level:** L1 / L2 / L3
**Status:** Draft / Review / Approved

---

## Actors

List every actor that interacts with this feature:

| Actor | Type | Trust Level | Notes |
|-------|------|------------|-------|
| [e.g. Authenticated user] | Human | Low | Standard registered user |
| [e.g. Admin] | Human | Medium | Internal staff with elevated access |
| [e.g. Payment service] | System | High | Third-party integration via API key |

---

## Security Requirements

| ID | Requirement | ASVS Ref | Priority | Acceptance Criteria | Status |
|----|-------------|----------|----------|---------------------|--------|
| SR-001 | [Requirement text] | v5.0.0-[X.Y.Z] | MUST / SHOULD / MAY | [Testable criterion] | Open |
| SR-002 | | | | | |
| SR-003 | | | | | |

**Priority definitions:**
- MUST — non-negotiable; feature cannot ship without this
- SHOULD — strong preference; requires documented justification to defer
- MAY — nice to have; defer if time-constrained

**ASVS 5.0.0 chapters by topic** (ASVS 4.0 chapter numbers are different — do not reuse them):

| Topic | ASVS 5.0.0 chapter |
|-------|--------------------|
| Output encoding, injection, sanitisation | V1 |
| Input validation, business logic, anti-automation | V2 |
| Browser security (cookies, CSP, CORS, CSRF) | V3 |
| API and web service | V4 |
| File handling | V5 |
| Authentication | V6 |
| Session management | V7 |
| Authorisation | V8 |
| Self-contained tokens (JWT) | V9 |
| OAuth and OIDC | V10 |
| Cryptography | V11 |
| Secure communication (TLS) | V12 |
| Configuration and secrets | V13 |
| Data protection | V14 |
| Secure coding, dependencies | V15 |
| Logging and error handling | V16 |

Write each reference in versioned form — `v5.0.0-8.2.2` — and check the document with
`secure-sdlc asvs verify docs/`. Look a requirement up with `secure-sdlc asvs show v5.0.0-8.2.2`.

---

## Privacy Requirements

- [ ] Data minimisation: only the following fields are collected: [list fields]
- [ ] Retention period defined: data retained for [X days/years], then [deleted/anonymised]
- [ ] Legal basis documented: [Consent / Contract / Legitimate interest / Legal obligation]
- [ ] User consent mechanism required: Yes / No — [reasoning]
- [ ] Data subject rights supported: access, rectification, erasure, portability

---

## Data Classification

| Data Element | Classification | Storage Location | Encryption Required | Access Control |
|---|---|---|---|---|
| [e.g. Password hash] | Confidential | Users DB | At rest + in transit | Auth users only |
| [e.g. Email address] | PII | Users DB | At rest + in transit | Owner + admin |
| [e.g. Session token] | Confidential | Redis | In transit | Owner only |

---

## Integration Security

List any third-party services, APIs, or systems this feature calls:

| Integration | Purpose | Auth method | Data shared | Risk notes |
|---|---|---|---|---|
| [Service name] | [Why] | [API key / OAuth / mTLS] | [What data] | [Any concerns] |

---

## Out of Scope

Document any ASVS controls explicitly deferred and the justification:

| ASVS Ref | Control | Reason deferred | Review date |
|----------|---------|----------------|-------------|
| | | | |

---

## Sign-off

| Role | Name | Date | Status |
|------|------|------|--------|
| Product Manager | | | Approved / Pending |
| AppSec Engineer | | | Approved / Pending |
| Engineering Lead | | | Approved / Pending |
