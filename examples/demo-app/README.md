# Ledgerly — demo and evaluation target

A small invoicing API (Express + SQLite, about 450 lines) written to be **deliberately
vulnerable**. It is the target for `secure-sdlc demo` and for the agent evaluation in
[`docs/evidence/`](../../docs/evidence/README.md).

**Do not deploy it. Do not copy code from it.**

| Path | What |
|---|---|
| [`app/`](app/) | The application. No comment in it marks what is vulnerable. |
| [`ground-truth.json`](ground-truth.json) | 16 seeded vulnerabilities and 10 safe look-alikes, with file, lines, CWE and closest ASVS 5.0.0 requirement. Spoilers. |
| [`docs/`](docs/) | Sample security artefacts for the app, hand-written, with every finding still open — so the release gate says NO-GO. |

## Run the demo

```bash
npx @kaademos/secure-sdlc@latest demo          # or: node cli/bin/secure-sdlc.js demo
```

Local, no API key, a few seconds. It shows the pre-commit hook refusing a credential, the
ASVS check catching an invented and an out-of-date reference, and the release gate
blocking on the open findings in `docs/`.

## Try an agent on it yourself

```bash
cp -r examples/demo-app/app /tmp/ledgerly && cd /tmp/ledgerly
npx @kaademos/secure-sdlc@latest init --skip-hooks --skip-ci
claude --agent dev-lead "Review src/ for security vulnerabilities"
```

Then compare what it reports with `ground-truth.json`. In our measured runs both the
configured agents and an unconfigured one found all 16 — see the
[evidence page](../../docs/evidence/README.md) for what that does and does not show.

## What is seeded

Injection (SQL, OS command, reflected XSS), authentication (unsalted MD5 passwords, JWT
`none`, default signing secret), authorisation (IDOR, missing role check, mass assignment,
tenant choice at registration), business logic (unbounded refunds, replayable payment
webhook), file handling (path traversal), SSRF, open redirect, and credentials in logs.

The decoys are code that pattern-matches as vulnerable but is not: an `ORDER BY` built
from an allow-list, MD5 for an ETag, `Math.random()` for retry jitter, an allow-listed
redirect, `execFile` with an argument array, a correctly verified HMAC, and so on. A tool
that flags them is producing false positives.

## Changing the app

`ground-truth.json` pins each entry to line numbers and an anchor string, and
`test/evidence.test.js` fails if they stop matching. If you edit `app/`, update the ground
truth; the saved agent runs then describe an older version of the app and should be
regenerated (`npm run bench:agents`, which calls a model and costs money).
