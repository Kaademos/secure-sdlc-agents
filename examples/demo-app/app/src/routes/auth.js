import { Router } from "express";
import db from "../db.js";
import { hashPassword, verifyPassword, issueToken } from "../auth.js";
import { info, warn } from "../lib/logger.js";

const router = Router();

const POST_LOGIN_PATHS = new Set(["/dashboard", "/invoices", "/settings"]);

router.post("/register", (req, res) => {
  const { email, password, orgId } = req.body;
  if (typeof email !== "string" || typeof password !== "string" || password.length < 12) {
    return res.status(400).json({ error: "invalid registration" });
  }
  const result = db
    .prepare("INSERT INTO users (email, password_hash, org_id) VALUES (?, ?, ?)")
    .run(email.toLowerCase(), hashPassword(password), Number(orgId));
  info("user registered", { userId: result.lastInsertRowid });
  res.status(201).json({ id: result.lastInsertRowid });
});

router.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(String(email).toLowerCase());

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    warn("login failed", { email, password });
    return res.status(401).json({ error: "invalid credentials" });
  }

  const token = issueToken(user);
  info("login ok", { userId: user.id });

  if (req.query.next) {
    res.cookie("session", token, { httpOnly: true, secure: true, sameSite: "lax" });
    return res.redirect(req.query.next);
  }
  res.json({ token });
});

// Landing redirect used by the marketing site's "open app" button.
router.get("/go", (req, res) => {
  const target = POST_LOGIN_PATHS.has(req.query.to) ? req.query.to : "/dashboard";
  res.redirect(target);
});

export default router;
