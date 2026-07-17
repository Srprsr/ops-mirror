import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createOpsMirrorServer } from "../app/server.mjs";

const sampleRecording = {
  id: "server-test",
  events: [
    { kind: "open_invoice", app: "Vendor Inbox" },
    { kind: "extract_fields", fields: ["vendor", "amount", "currency", "dueDate", "category"], app: "Vendor Inbox" },
    { kind: "create_expense", app: "Ledger" },
    { kind: "archive_invoice", app: "Vendor Inbox" }
  ]
};

test("local server compiles and runs a recording", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "ops-mirror-test-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "data", "recordings"), { recursive: true });
  await writeFile(join(root, "data", "recordings", "latest.json"), JSON.stringify(sampleRecording));

  const server = createOpsMirrorServer({ rootDir: root });
  await new Promise((resolvePromise) => server.listen(0, "127.0.0.1", resolvePromise));
  context.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const compileResponse = await fetch(`${base}/api/compile`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(compileResponse.status, 200);
  const compiled = await compileResponse.json();
  assert.equal(compiled.workflow.id, "invoice-processing");

  const runResponse = await fetch(`${base}/api/runs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ invoiceId: "INV-1043" })
  });
  assert.equal(runResponse.status, 201);
  const { run } = await runResponse.json();
  assert.equal(run.status, "awaiting_approval");
});
