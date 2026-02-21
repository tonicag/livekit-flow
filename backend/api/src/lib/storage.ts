/**
 * File-based JSON storage for workflows.
 * Reads/writes workflow JSON files from the workflows/ directory.
 */

import { readdir, readFile, writeFile, unlink, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { existsSync } from "node:fs";

const WORKFLOWS_DIR = join(import.meta.dirname, "../../../../workflows");

async function ensureDir(): Promise<void> {
  if (!existsSync(WORKFLOWS_DIR)) {
    await mkdir(WORKFLOWS_DIR, { recursive: true });
  }
}

export interface WorkflowSummary {
  id: string;
  name: string;
}

export async function listWorkflows(): Promise<WorkflowSummary[]> {
  await ensureDir();
  const files = await readdir(WORKFLOWS_DIR);
  const workflows: WorkflowSummary[] = [];

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const content = await readFile(join(WORKFLOWS_DIR, file), "utf-8");
      const data = JSON.parse(content);
      workflows.push({ id: data.id, name: data.name || file });
    } catch {
      // skip invalid files
    }
  }

  return workflows;
}

export async function getWorkflow(id: string): Promise<Record<string, unknown> | null> {
  await ensureDir();
  const filePath = join(WORKFLOWS_DIR, `${id}.json`);
  try {
    const content = await readFile(filePath, "utf-8");
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export async function saveWorkflow(workflow: Record<string, unknown>): Promise<void> {
  await ensureDir();
  const id = workflow.id as string;
  if (!id) throw new Error("Workflow must have an id");
  const filePath = join(WORKFLOWS_DIR, `${id}.json`);
  await writeFile(filePath, JSON.stringify(workflow, null, 2), "utf-8");
}

export async function deleteWorkflow(id: string): Promise<boolean> {
  await ensureDir();
  const filePath = join(WORKFLOWS_DIR, `${id}.json`);
  try {
    await unlink(filePath);
    return true;
  } catch {
    return false;
  }
}
