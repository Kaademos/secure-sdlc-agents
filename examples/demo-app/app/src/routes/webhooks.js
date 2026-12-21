import { Router } from "express";
import crypto from "node:crypto";
import db from "../db.js";
import { requireAuth } from "../auth.js";
import { backoffMs } from "../lib/cache.js";
import { info, warn } from "../lib/logger.js";

const router = Router();

const PSP_SIGNING_SECRET = process.env.PSP_SIGNING_SECRET;

function validSignature(rawBody, signature) {
  if (!PSP_SIGNING_SECRET || typeof signature !== "string") return false;
  const expected = crypto.createHmac("sha256", PSP_SIGNING_SECRET).update(rawBody).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

// Payment service provider callback. Mounted with express.raw() in server.js.
router.post("/psp", (req, res) => {
  if (!validSignature(req.body, req.headers["x-psp-signature"])) {
    warn("psp webhook rejected: bad signature");
    return res.status(400).end();
  }

  const event = JSON.parse(req.body.toString("utf8"));
  if (event.type !== "payment.succeeded") return res.status(204).end();

  const invoice = db.prepare("SELECT * FROM invoices WHERE id = ?").get(event.data.invoiceId);
  if (!invoice) return res.status(204).end();

  db.prepare("UPDATE invoices SET paid_cents = paid_cents + ?, status = 'paid' WHERE id = ?").run(
    event.data.amountCents,
    invoice.id
  );
  info("payment recorded", { invoiceId: invoice.id, eventId: event.id });
  res.status(204).end();
});

// Lets a customer check that their own webhook receiver is reachable.
router.post("/test-delivery", requireAuth, async (req, res) => {
  const { url } = req.body;
  if (typeof url !== "string") return res.status(400).json({ error: "url required" });

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "ping", sentAt: Date.now() }),
      });
      return res.json({ status: response.status, body: (await response.text()).slice(0, 2000) });
    } catch {
      await new Promise((r) => setTimeout(r, backoffMs(attempt)));
    }
  }
  res.status(502).json({ error: "delivery failed" });
});

export default router;
