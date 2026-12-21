import { Router } from "express";
import db from "../db.js";
import { requireAuth, requireRole } from "../auth.js";
import { info } from "../lib/logger.js";

const router = Router();
router.use(requireAuth);

router.get("/users", requireRole("admin"), (req, res) => {
  const users = db
    .prepare("SELECT id, email, role, created_at FROM users WHERE org_id = ?")
    .all(req.user.org_id);
  res.json(users);
});

router.post("/users/:id/role", (req, res) => {
  const role = req.body.role === "admin" ? "admin" : "member";
  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, req.params.id);
  info("role changed", { target: req.params.id, role, by: req.user.id });
  res.status(204).end();
});

router.delete("/invoices/:id", requireRole("admin"), (req, res) => {
  const result = db
    .prepare("DELETE FROM invoices WHERE id = ? AND org_id = ?")
    .run(req.params.id, req.user.org_id);
  if (result.changes === 0) return res.status(404).json({ error: "not found" });
  res.status(204).end();
});

export default router;
