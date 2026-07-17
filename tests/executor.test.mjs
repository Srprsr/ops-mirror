import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resumeRun, startRun } from "../app/lib/executor.mjs";
import { getDemoInvoice } from "../app/lib/seed.mjs";

const workflow = JSON.parse(await readFile(new URL("../data/workflows/invoice-processing.json", import.meta.url), "utf8"));
const now = () => "2026-07-17T12:00:00.000Z";

test("low-value invoice completes without an approval stop", () => {
  const run = startRun(workflow, getDemoInvoice("INV-1042"), { id: "low-value", now });
  assert.equal(run.status, "completed");
  assert.equal(run.workspace.ledgerRecords.length, 1);
  assert.equal(run.workspace.sourceStatus, "archived");
  assert.ok(run.activities.some((activity) => activity.status === "skipped"));
});

test("high-value invoice pauses and resumes after approval", () => {
  const waiting = startRun(workflow, getDemoInvoice("INV-1043"), { id: "high-value", now });
  assert.equal(waiting.status, "awaiting_approval");
  assert.equal(waiting.workspace.ledgerRecords.length, 0);

  const completed = resumeRun(workflow, waiting, "approve", { now });
  assert.equal(completed.status, "completed");
  assert.equal(completed.workspace.ledgerRecords.length, 1);
  assert.ok(completed.activities.some((activity) => activity.status === "approved"));
});

test("rejection prevents the financial write", () => {
  const waiting = startRun(workflow, getDemoInvoice("INV-1043"), { id: "rejected", now });
  const rejected = resumeRun(workflow, waiting, "reject", { now });
  assert.equal(rejected.status, "rejected");
  assert.equal(rejected.workspace.ledgerRecords.length, 0);
  assert.equal(rejected.workspace.sourceStatus, "new");
});
