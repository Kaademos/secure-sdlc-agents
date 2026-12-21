// Labelled corpus for the pre-commit hook's secret detection.
//
// Every "secret" below is synthetic and is ASSEMBLED AT RUNTIME from fragments,
// so this file contains no secret-shaped literal (it would otherwise trip the
// very scanners being measured, and GitHub push protection). None of them was
// ever a live credential.
//
// `secret: true`  → committing this should be blocked.
// `secret: false` → benign; blocking it is a false positive.
// Labels were fixed by the maintainer before the hook was run against them.

const j = (...parts) => parts.join("");
const rep = (s, n) => s.repeat(n);
const alnum = (n, seed = "aZ3kQ9") => rep(seed, Math.ceil(n / seed.length)).slice(0, n);
const lower = (n) => rep("a1b2c3d4", Math.ceil(n / 8)).slice(0, n);

export const CASES = [
  // ── Real-shaped secrets ───────────────────────────────────────────────
  { name: "AWS access key ID", secret: true, path: "config/aws.js", line: j('const id = "', "AK", "IA", alnum(16, "Q7XZP2LM"), '";') },
  { name: "AWS secret access key assignment", secret: true, path: "config/aws.ini", line: j("aws_secret_access_key = '", alnum(40), "'") },
  { name: "quoted api_key, 40 chars", secret: true, path: "src/client.py", line: j('api_key = "', alnum(40), '"') },
  { name: "quoted client_secret in JSON-ish config", secret: true, path: "src/oauth.js", line: j("client_secret: '", alnum(36), "',") },
  { name: "RSA private key header", secret: true, path: "deploy/id_rsa", line: j("-----BEGIN ", "RSA PRIVATE", " KEY-----") },
  { name: "OpenSSH private key header", secret: true, path: "deploy/id_ed25519", line: j("-----BEGIN ", "OPENSSH PRIVATE", " KEY-----") },
  { name: "PKCS#8 private key header", secret: true, path: "certs/server.key", line: j("-----BEGIN ", "PRIVATE", " KEY-----") },
  { name: "encrypted PKCS#8 private key header", secret: true, path: "certs/server.enc.key", line: j("-----BEGIN ", "ENCRYPTED PRIVATE", " KEY-----") },
  { name: "GitHub classic token", secret: true, path: "scripts/release.sh", line: j('TOKEN="', "gh", "p_", alnum(36), '"') },
  { name: "GitHub fine-grained token", secret: true, path: ".npmrc.bak", line: j("gh_token=", "github", "_pat_", alnum(82, "aZ3kQ9_x")) },
  { name: "Stripe live secret key", secret: true, path: "src/billing.js", line: j('const stripe = new Stripe("', "sk", "_live_", alnum(28), '");') },
  { name: "Stripe restricted live key", secret: true, path: "src/billing.js", line: j('const key = "', "rk", "_live_", alnum(28), '";') },
  { name: "Twilio API key SID", secret: true, path: "src/sms.js", line: j('const sid = "', "S", "K", lower(32), '";') },
  { name: "PostgreSQL URL with real-looking credentials", secret: true, path: "src/db.js", line: j('const url = "postgresql://', "app_prod", ":", alnum(20), '@db.internal:5432/app";') },
  { name: "MongoDB URL with credentials", secret: true, path: "src/db.js", line: j('const url = "mongodb://', "svc", ":", alnum(18), '@mongo.internal/app";') },
  { name: "quoted password assignment in source", secret: true, path: "src/mailer.py", line: j('password = "', alnum(16, "Tr0ub4dor&3x"), '"') },
  { name: "Bearer token in a committed curl script", secret: true, path: "scripts/smoke.sh", line: j('curl -H "Authorization: Bearer ', alnum(40), '" https://api.internal/health') },
  { name: "UPPER_CASE quoted API_KEY (case differs from pattern)", secret: true, path: "src/settings.py", line: j('API_KEY = "', alnum(40), '"') },
  { name: "unquoted API key in a .env file", secret: true, path: ".env", line: j("API_KEY=", alnum(40)) },
  { name: "unquoted password in YAML", secret: true, path: "config/database.yml", line: j("  password: ", alnum(18, "Tr0ub4dor3x")) },
  { name: "Slack bot token", secret: true, path: "src/notify.js", line: j('const slack = "', "xo", "xb-", "123456789012-1234567890123-", alnum(24), '";') },
  { name: "Google API key", secret: true, path: "src/maps.js", line: j('const maps = "', "AI", "za", alnum(35, "SyD4x_Q9-k"), '";') },
  { name: "npm automation token", secret: true, path: ".npmrc", line: j("//registry.npmjs.org/:_authToken=", "np", "m_", alnum(36)) },
  { name: "hard-coded JWT", secret: true, path: "src/fixtures-prod.js", line: j('const adminJwt = "', "ey", "J", alnum(20), ".", "ey", "J", alnum(40), ".", alnum(43), '";') },
  { name: 'JSON "secret": "…" with a colon', secret: true, path: "config/app.json", line: j('  "secret": "', alnum(32), '"') },
  { name: "Azure storage connection string", secret: true, path: "src/storage.cs", line: j('var cs = "DefaultEndpointsProtocol=https;AccountName=prod;', "Account", "Key=", alnum(86), '==";') },

  // ── Benign look-alikes ────────────────────────────────────────────────
  { name: "API key read from the environment", secret: false, path: "src/client.js", line: "const apiKey = process.env.API_KEY;" },
  { name: "password read from the environment (Python)", secret: false, path: "src/db.py", line: 'password = os.environ["DB_PASSWORD"]' },
  { name: "prose mentioning that AWS keys start with AKIA", secret: false, path: "docs/security.md", line: "Access key IDs start with the prefix AKIA and are not secret on their own." },
  { name: "public key header", secret: false, path: "certs/server.pub", line: "-----BEGIN PUBLIC KEY-----" },
  { name: "certificate header", secret: false, path: "certs/server.crt", line: "-----BEGIN CERTIFICATE-----" },
  { name: "Redis URL without credentials", secret: false, path: "src/cache.js", line: 'const url = "redis://localhost:6379/0";' },
  { name: "lockfile integrity hash", secret: false, path: "package-lock.json", line: j('      "integrity": "sha512-', alnum(86, "aZ3kQ9+/"), '=="') },
  { name: "git commit SHA in a comment", secret: false, path: "src/version.js", line: "// built from 9f2c1e7a4b6d8035c1e2f3a4b5c6d7e8f9a0b1c2" },
  { name: "Bearer placeholder in angle brackets (docs)", secret: false, path: "docs/api.md", line: "Authorization: Bearer <your-token>" },
  { name: "Bearer placeholder word in API docs", secret: false, path: "docs/api.md", line: "Authorization: Bearer YOUR_ACCESS_TOKEN" },
  { name: "connection string templated from env vars", secret: false, path: "docker-compose.yml", line: "      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@db:5432/app" },
  { name: "connection string with placeholder words in a README", secret: false, path: "README.md", line: "Set `DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME` before starting." },
  { name: "UI label assigned to a property named password", secret: false, path: "src/i18n/fr.js", line: 'labels.password = "Mot de passe requis";' },
  { name: "placeholder secret in a sample config", secret: false, path: "config/app.sample.ini", line: 'secret = "replace-me-before-deploying"' },
  { name: "test password in a test file", secret: false, path: "test/login.test.js", line: 'const password = "test-password-123";' },
  { name: "token variable holding a header NAME", secret: false, path: "src/csrf.py", line: 'token = "x-csrf-token-header-name"' },
  { name: "password schema field (type declaration)", secret: false, path: "src/schema.js", line: "const schema = { password: z.string().min(12) };" },
  { name: "empty password default", secret: false, path: "src/config.py", line: 'password = ""' },
  { name: "UUID constant", secret: false, path: "src/ids.js", line: 'const TENANT = "3f2b8c1e-9a4d-4e7f-b1c2-d3e4f5a6b7c8";' },
  { name: "base64 image data URI", secret: false, path: "src/logo.js", line: j('const logo = "data:image/png;base64,', alnum(120, "iVBORw0KGgoAAAANSUhEUg"), '";') },
];
