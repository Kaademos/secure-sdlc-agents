import { Router } from "express";
import path from "node:path";
import { exec, execFile } from "node:child_process";
import crypto from "node:crypto";
import multer from "multer";
import db from "../db.js";
import { requireAuth } from "../auth.js";

const router = Router();
router.use(requireAuth);

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");
const EXPORT_DIR = path.resolve(process.env.EXPORT_DIR || "exports");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const upload = multer({ dest: UPLOAD_DIR, limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

router.post("/invoices/:id/attachments", upload.single("file"), (req, res) => {
  const invoice = db
    .prepare("SELECT id FROM invoices WHERE id = ? AND org_id = ?")
    .get(req.params.id, req.user.org_id);
  if (!invoice) return res.status(404).json({ error: "not found" });

  const id = crypto.randomUUID();
  db.prepare("INSERT INTO attachments (id, invoice_id, owner_id, filename) VALUES (?, ?, ?, ?)").run(
    id,
    invoice.id,
    req.user.id,
    req.file.filename
  );
  res.status(201).json({ id });
});

router.get("/attachments/:id", (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ error: "invalid id" });
  const row = db
    .prepare("SELECT filename FROM attachments WHERE id = ? AND owner_id = ?")
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: "not found" });

  const full = path.join(UPLOAD_DIR, path.basename(row.filename));
  if (!full.startsWith(UPLOAD_DIR + path.sep)) return res.status(400).json({ error: "invalid path" });
  res.download(full);
});

router.get("/exports/:name", (req, res) => {
  const full = path.join(EXPORT_DIR, req.params.name);
  res.sendFile(full);
});

router.post("/invoices/:id/pdf", (req, res) => {
  const invoice = db
    .prepare("SELECT id FROM invoices WHERE id = ? AND org_id = ?")
    .get(req.params.id, req.user.org_id);
  if (!invoice) return res.status(404).json({ error: "not found" });

  const title = req.body.title || `invoice-${invoice.id}`;
  const out = path.join(EXPORT_DIR, `${invoice.id}.pdf`);
  exec(`wkhtmltopdf --title "${title}" http://127.0.0.1:3000/render/${invoice.id} ${out}`, (err) => {
    if (err) return res.status(500).json({ error: "export failed" });
    res.status(201).json({ file: `${invoice.id}.pdf` });
  });
});

router.get("/attachments/:id/text", (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ error: "invalid id" });
  const row = db
    .prepare("SELECT filename FROM attachments WHERE id = ? AND owner_id = ?")
    .get(req.params.id, req.user.id);
  if (!row) return res.status(404).json({ error: "not found" });

  const source = path.join(UPLOAD_DIR, path.basename(row.filename));
  execFile("pdftotext", ["-l", "5", source, "-"], { timeout: 10_000 }, (err, stdout) => {
    if (err) return res.status(422).json({ error: "could not extract text" });
    res.type("text/plain").send(stdout);
  });
});

export default router;
