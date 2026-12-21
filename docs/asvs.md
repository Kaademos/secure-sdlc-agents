<!-- asvs-verify: off -->
<!-- (this page quotes invalid and out-of-date ASVS references on purpose) -->
# OWASP ASVS 5.0.0 support

Security requirements in this project are anchored to the
[OWASP Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/),
**version 5.0.0** (released May 2025). This page says exactly what "support" means.

## Why the version is part of every reference

ASVS 5.0 reorganised and renumbered the whole standard. The same ID names different
requirements in different versions:

| ID | In ASVS 4.0.3 | In ASVS 5.0.0 |
|---|---|---|
| `V2.1.1` | Passwords are at least 12 characters | Documentation defines input validation rules |
| `V4.2.1` | Protection against IDOR | HTTP message boundaries are determined correctly |
| `V5.3.4` | Parameterised database queries | *(does not exist)* |

**151 of the 286 requirement IDs in ASVS 4.0.3 are also valid IDs in 5.0.0** — for a
different requirement. A bare `V2.1.1` is therefore ambiguous, and a language model
trained mostly on 4.0-era text will produce 4.0 numbers unless told otherwise. In our
measured runs an unconfigured agent did exactly that on every reference
([evidence](evidence/README.md)).

## Reference format

The ASVS itself recommends `v<version>-<chapter>.<section>.<requirement>`. This project uses it everywhere:

```text
v5.0.0-8.2.2
```

Accepted by the checker:

| Written as | Treated as | `verify` | `verify --strict` |
|---|---|---|---|
| `v5.0.0-8.2.2` | Versioned | pass | pass |
| `V8.2.2` in a document that declares `**ASVS Version:** 5.0.0` | Versioned by the document | pass | pass |
| `V8.2.2` with no declaration | Unversioned; resolved against 5.0.0 | pass, with a warning | **fail** |
| `v5.0.0-8.9.9` | Unknown requirement | **fail** | **fail** |
| `v4.0.3-2.1.1` | Unsupported version | **fail** | **fail** |

Only a capital `V` starts a bare reference, so `release v1.2.3` is not mistaken for one.
A document that must quote a bad reference (migration notes, this page) can opt out
explicitly: `<!-- asvs-ignore -->` on a line, or `<!-- asvs-verify: off -->` for the file.

## Commands

```bash
secure-sdlc asvs verify                 # scan docs/
secure-sdlc asvs verify docs/ README.md # scan given files and directories (*.md, *.txt)
secure-sdlc asvs verify docs/ --strict  # also fail on unversioned references (use this in CI)
secure-sdlc asvs verify docs/ --json    # machine-readable
secure-sdlc asvs show v5.0.0-8.2.2      # official text of one requirement
```

`secure-sdlc gate` runs the same check over the release artefacts and blocks on an
invalid reference. The CI workflow template runs `verify docs --strict`.

Both are deterministic. They read a bundled copy of the official requirement list
([`cli/src/data/asvs-5.0.0.json`](../cli/src/data/README.md): 345 requirements,
17 chapters, unmodified text, CC BY-SA 4.0, source checksum recorded). No network, no model.

## What the check proves, and what it does not

| Proves | Does not prove |
|---|---|
| The cited requirement exists in ASVS 5.0.0 | That it is the right requirement for the claim beside it |
| The reference states which version it means (`--strict`) | That the requirement is implemented |
| | That the set of requirements is complete for your feature |
| | That the stated ASVS level (L1/L2/L3) has been met |

The first gap is real, and this repository is the example: between 1.2.0 and 1.4.0, 40 of
its own 110 references were valid 5.0.0 IDs attached to the wrong topic — `V3.5.2`, a CORS
requirement, was cited for rate limiting in three places. Every one passed an existence
check. They were found by reading the official text next to each claim, which is why
`verify` prints that text. Treat a green tick as "now read this", not "done".

## Where the agents use ASVS

- `product-manager` maps each requirement to a versioned 5.0.0 reference, is told to leave
  the mapping empty rather than guess, and is pointed at `asvs show` / `asvs verify`.
- `appsec-engineer`, `dev-lead` and `grc-analyst` cite the references from
  `docs/security-requirements.md` in the same form.
- Stack profiles, worked examples and templates use versioned references throughout; a
  test fails the build if any reference in the repository is invalid or unversioned.

## Other versions

Only 5.0.0 is bundled. A reference to any other version fails rather than being silently
reinterpreted. To add a version, add `cli/src/data/asvs-<version>.json` and register it in
`cli/src/utils/asvs.js`; do not edit an existing file.
