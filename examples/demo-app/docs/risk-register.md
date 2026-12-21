# Risk Register — Ledgerly invoicing API

**Date:** 2026-12-21
**Owner:** Maintainer (hand-written sample for the demo; not agent output)
**ASVS Version:** 5.0.0

| Risk ID | Risk | Category | Likelihood | Impact | Rating | Owner | Status | Source |
|---------|------|----------|-----------|--------|--------|-------|--------|--------|
| R-001 | Cross-tenant data access through missing organisation scoping | Authorisation | Likely | Severe | Critical | dev-lead | Open | SF-008, SF-011, SF-012 |
| R-002 | Privilege escalation to admin through role assignment | Authorisation | Likely | Severe | Critical | dev-lead | Open | SF-010, SF-011 |
| R-003 | Database compromise through SQL injection | Injection | Likely | Severe | Critical | dev-lead | Open | SF-007 |
| R-004 | Server compromise through command injection in PDF export | Injection | Possible | Severe | Critical | dev-lead | Open | SF-013 |
| R-005 | Account takeover through weak password storage and token verification | Authentication | Possible | Severe | Critical | dev-lead | Open | SF-001, SF-002, SF-003 |
| R-006 | Financial loss through unbounded refunds and replayed payment events | Business logic | Possible | Major | Major | product-manager | Open | SF-009, SF-014 |
| R-007 | Internal network exposure through server-side request forgery | Network | Possible | Major | Major | cloud-platform-engineer | Open | SF-015 |
| R-008 | Credential disclosure through application logs | Logging | Likely | Major | Major | dev-lead | Open | SF-005 |
| R-009 | No multi-factor authentication in first release | Authentication | Possible | Moderate | Moderate | product-manager | Accepted until 2027-03-01 | SR out of scope |

## Control mapping

| Risk ID | ASVS Ref | SOC 2 |
|---------|----------|-------|
| R-001 | v5.0.0-8.2.2 | CC6.1 |
| R-002 | v5.0.0-8.2.1, v5.0.0-15.3.3 | CC6.1, CC6.3 |
| R-003 | v5.0.0-1.2.4 | CC7.1 |
| R-004 | v5.0.0-1.2.5 | CC7.1 |
| R-005 | v5.0.0-11.4.2, v5.0.0-9.1.2, v5.0.0-13.3.1 | CC6.1 |
| R-006 | v5.0.0-2.3.2, v5.0.0-2.3.4 | CC7.2 |
| R-007 | v5.0.0-1.3.6 | CC6.6 |
| R-008 | v5.0.0-16.2.5 | CC6.7 |
