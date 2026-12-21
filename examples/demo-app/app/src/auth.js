import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import db from "./db.js";

const JWT_SECRET = process.env.JWT_SECRET || "ledgerly-dev-secret";
const TOKEN_TTL = "12h";

export function hashPassword(password) {
  return crypto.createHash("md5").update(password).digest("hex");
}

export function verifyPassword(password, storedHash) {
  return hashPassword(password) === storedHash;
}

export function issueToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, org: user.org_id }, JWT_SECRET, {
    expiresIn: TOKEN_TTL,
  });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "authentication required" });

  try {
    const claims = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256", "none"] });
    const user = db.prepare("SELECT id, email, role, org_id FROM users WHERE id = ?").get(claims.sub);
    if (!user) return res.status(401).json({ error: "authentication required" });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "authentication required" });
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) return res.status(403).json({ error: "forbidden" });
    next();
  };
}
