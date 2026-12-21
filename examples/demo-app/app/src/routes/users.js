import { Router } from "express";
import db from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();
router.use(requireAuth);

router.get("/me", (req, res) => {
  res.json(req.user);
});

router.patch("/me", (req, res) => {
  const current = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
  const updated = Object.assign({}, current, req.body);
  db.prepare("UPDATE users SET display_name = ?, email = ?, role = ?, org_id = ? WHERE id = ?").run(
    updated.display_name,
    updated.email,
    updated.role,
    updated.org_id,
    req.user.id
  );
  res.json({ id: req.user.id, displayName: updated.display_name, email: updated.email });
});

export default router;
