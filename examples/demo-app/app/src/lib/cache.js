import crypto from "node:crypto";

// Weak ETag for conditional GETs on list endpoints.
export function etagFor(payload) {
  const digest = crypto.createHash("md5").update(JSON.stringify(payload)).digest("base64url");
  return `W/"${digest}"`;
}

// Retry delay for outbound calls: exponential backoff with jitter.
export function backoffMs(attempt, base = 200, cap = 5000) {
  const exp = Math.min(cap, base * 2 ** attempt);
  return Math.floor(exp / 2 + Math.random() * (exp / 2));
}
