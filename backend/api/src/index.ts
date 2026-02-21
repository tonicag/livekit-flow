/**
 * Express API server for workflow management and call dispatch.
 */

import "dotenv/config";
import express from "express";
import cors from "cors";
import { workflowsRouter } from "./routes/workflows.js";
import { callsRouter } from "./routes/calls.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Routes
app.use("/api/workflows", workflowsRouter);
app.use("/api/calls", callsRouter);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});
