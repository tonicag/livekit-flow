/**
 * Workflow CRUD routes.
 */

import { Router, type Request, type Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { listWorkflows, getWorkflow, saveWorkflow, deleteWorkflow } from "../lib/storage.js";

export const workflowsRouter = Router();

// List all workflows
workflowsRouter.get("/", async (_req: Request, res: Response) => {
  const workflows = await listWorkflows();
  res.json(workflows);
});

// Get a single workflow
workflowsRouter.get("/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const workflow = await getWorkflow(id);
  if (!workflow) {
    res.status(404).json({ error: "Workflow not found" });
    return;
  }
  res.json(workflow);
});

// Create a new workflow
workflowsRouter.post("/", async (req: Request, res: Response) => {
  const workflow = req.body;
  if (!workflow.id) {
    workflow.id = `workflow_${uuidv4()}`;
  }
  if (!workflow.version) {
    workflow.version = "1.0";
  }
  await saveWorkflow(workflow);
  res.status(201).json(workflow);
});

// Update a workflow
workflowsRouter.put("/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const existing = await getWorkflow(id);
  if (!existing) {
    res.status(404).json({ error: "Workflow not found" });
    return;
  }
  const workflow = { ...req.body, id };
  await saveWorkflow(workflow);
  res.json(workflow);
});

// Delete a workflow
workflowsRouter.delete("/:id", async (req: Request, res: Response) => {
  const deleted = await deleteWorkflow(req.params.id as string);
  if (!deleted) {
    res.status(404).json({ error: "Workflow not found" });
    return;
  }
  res.status(204).send();
});
