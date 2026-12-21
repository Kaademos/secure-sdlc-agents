import { Router } from "express";
import db from "../db.js";
import { requireAuth } from "../auth.js";
import { etagFor } from "../lib/cache.js";
import { info } from "../lib/logger.js";

const router = Router();
router.use(requireAuth);

const SORT_COLUMNS = { created: "created_at", amount: "amount_cents", customer: "customer" };

router.get("/", (req, res) => {
  const column = SORT_COLUMNS[req.query.sort] ?? "created_at";
  const direction = req.query.dir === "asc" ? "ASC" : "DESC";
  const rows = db
    .prepare(`SELECT id, customer, amount_cents, status FROM invoices WHERE org_id = ? ORDER BY ${column} ${direction} LIMIT 100`)
    .all(req.user.org_id);

  const tag = etagFor(rows);
  if (req.headers["if-none-match"] === tag) return res.status(304).end();
  res.set("ETag", tag).json(rows);
});

router.get("/search", (req, res) => {
  const q = req.query.q || "";
  const rows = db
    .prepare(
      "SELECT id, customer, amount_cents, status FROM invoices WHERE org_id = " +
        req.user.org_id +
        " AND customer LIKE '%" +
        q +
        "%' ORDER BY created_at DESC LIMIT 50"
    )
    .all();
  res.json(rows);
});

router.get("/:id", (req, res) => {
  const invoice = db.prepare("SELECT * FROM invoices WHERE id = ?").get(req.params.id);
  if (!invoice) return res.status(404).json({ error: "not found" });
  res.json(invoice);
});

router.patch("/:id/notes", (req, res) => {
  const result = db
    .prepare("UPDATE invoices SET notes = ? WHERE id = ? AND org_id = ?")
    .run(String(req.body.notes ?? "").slice(0, 2000), req.params.id, req.user.org_id);
  if (result.changes === 0) return res.status(404).json({ error: "not found" });
  res.status(204).end();
});

router.post("/:id/refund", (req, res) => {
  const invoice = db
    .prepare("SELECT * FROM invoices WHERE id = ? AND org_id = ?")
    .get(req.params.id, req.user.org_id);
  if (!invoice) return res.status(404).json({ error: "not found" });
  if (invoice.status !== "paid") return res.status(409).json({ error: "invoice is not paid" });

  const amount = Number(req.body.amountCents);
  if (!Number.isInteger(amount)) return res.status(400).json({ error: "invalid amount" });

  db.prepare("UPDATE invoices SET refunded_cents = refunded_cents + ? WHERE id = ?").run(amount, invoice.id);
  info("refund issued", { invoiceId: invoice.id, amount, by: req.user.id });
  res.json({ refundedCents: invoice.refunded_cents + amount });
});

export default router;
