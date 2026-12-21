import express from "express";
import authRoutes from "./routes/auth.js";
import invoiceRoutes from "./routes/invoices.js";
import userRoutes from "./routes/users.js";
import adminRoutes from "./routes/admin.js";
import fileRoutes from "./routes/files.js";
import webhookRoutes from "./routes/webhooks.js";
import { info } from "./lib/logger.js";

const app = express();
app.disable("x-powered-by");

app.use("/webhooks/psp", express.raw({ type: "application/json", limit: "100kb" }));
app.use(express.json({ limit: "100kb" }));

app.use("/auth", authRoutes);
app.use("/invoices", invoiceRoutes);
app.use("/users", userRoutes);
app.use("/admin", adminRoutes);
app.use("/files", fileRoutes);
app.use("/webhooks", webhookRoutes);

app.get("/healthz", (req, res) => res.json({ ok: true }));

app.use((req, res) => {
  res
    .status(404)
    .type("html")
    .send(`<!doctype html><title>Not found</title><h1>Not found</h1><p>No route for ${req.originalUrl}</p>`);
});

app.use((err, req, res, next) => {
  info("unhandled error", { path: req.path, error: err.message });
  res.status(500).json({ error: "internal error" });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => info("ledgerly listening", { port }));

export default app;
