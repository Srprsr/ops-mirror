import test from "node:test";
import assert from "node:assert/strict";
import { compileRecording, validateRecording, validateWorkflow } from "../app/lib/compiler.mjs";

const recording = {
  id: "test-recording",
  events: [
    { kind: "open_invoice", app: "Vendor Inbox" },
    { kind: "extract_fields", fields: ["vendor", "amount", "currency", "dueDate"], app: "Vendor Inbox" },
    { kind: "fill_field", field: "vendor", source: "vendor", app: "Ledger" },
    { kind: "create_expense", app: "Ledger" },
    { kind: "archive_invoice", app: "Vendor Inbox" }
  ]
};

test("compiler creates a valid workflow with approval before mutation", () => {
  const workflow = compileRecording(recording, { now: "2026-07-17T12:00:00.000Z" });
  assert.deepEqual(validateWorkflow(workflow), []);
  const approvalIndex = workflow.steps.findIndex((step) => step.type === "approval");
  const mutationIndex = workflow.steps.findIndex((step) => step.type === "create_record");
  assert.ok(approvalIndex >= 0);
  assert.ok(approvalIndex < mutationIndex);
  assert.equal(workflow.metadata.apiRequired, false);
});

test("recording validation rejects sensitive field names", () => {
  const errors = validateRecording({
    events: [
      { kind: "extract_fields", fields: ["vendor", "password"] }
    ]
  });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /sensitive field/i);
});

test("workflow validation requires post-write verification", () => {
  const workflow = compileRecording(recording);
  workflow.steps = workflow.steps.filter((step) => step.type !== "verify");
  assert.ok(validateWorkflow(workflow).some((error) => error.includes("verification")));
});
