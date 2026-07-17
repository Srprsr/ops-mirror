#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(scriptDir, "..", "..", "..");
const recordingPath = resolve(pluginRoot, "data", "recordings", "latest.json");
const workflowPath = resolve(pluginRoot, "data", "workflows", "invoice-processing.json");

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function usage() {
  console.log(`Ops Mirror CLI

Commands:
  inspect                         Summarize the latest recording
  compile [recording] [workflow] Generate a safe local baseline
  validate [workflow]            Validate a workflow file
  run-demo [invoice] [--approve] Execute the invoice demo
  serve [port]                    Start the local dashboard`);
}

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  if (["help", "--help", "-h"].includes(command)) return usage();

  if (command === "inspect") {
    const recording = await readJson(args[0] ? resolve(args[0]) : recordingPath);
    const summary = {
      id: recording.id,
      name: recording.name,
      eventCount: recording.events.length,
      apps: [...new Set(recording.events.map((event) => event.app).filter(Boolean))],
      actions: recording.events.map((event) => event.kind),
      fields: [...new Set(recording.events.flatMap((event) => event.fields ?? (event.field ? [event.field] : [])))]
    };
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  if (command === "compile") {
    const { compileRecording, validateWorkflow } = await import(resolve(pluginRoot, "app", "lib", "compiler.mjs"));
    const input = args[0] ? resolve(args[0]) : recordingPath;
    const output = args[1] ? resolve(args[1]) : workflowPath;
    const workflow = compileRecording(await readJson(input));
    const errors = validateWorkflow(workflow);
    if (errors.length) throw new Error(errors.join("\n"));
    await writeJson(output, workflow);
    console.log(`Compiled ${workflow.steps.length} steps to ${output}`);
    return;
  }

  if (command === "validate") {
    const { validateWorkflow } = await import(resolve(pluginRoot, "app", "lib", "compiler.mjs"));
    const input = args[0] ? resolve(args[0]) : workflowPath;
    const workflow = await readJson(input);
    const errors = validateWorkflow(workflow);
    if (errors.length) {
      console.error(errors.map((error) => `- ${error}`).join("\n"));
      process.exitCode = 1;
      return;
    }
    console.log(`Valid workflow: ${workflow.name} (${workflow.steps.length} steps)`);
    return;
  }

  if (command === "run-demo") {
    const invoiceId = args.find((arg) => !arg.startsWith("--")) ?? "INV-1043";
    const approve = args.includes("--approve");
    const { getDemoInvoice } = await import(resolve(pluginRoot, "app", "lib", "seed.mjs"));
    const { startRun, resumeRun } = await import(resolve(pluginRoot, "app", "lib", "executor.mjs"));
    const workflow = await readJson(workflowPath);
    const invoice = getDemoInvoice(invoiceId);
    if (!invoice) throw new Error(`Unknown demo invoice: ${invoiceId}`);
    let run = startRun(workflow, invoice, { id: `cli-${Date.now()}` });
    if (approve && run.status === "awaiting_approval") run = resumeRun(workflow, run, "approve");
    console.log(JSON.stringify({
      id: run.id,
      status: run.status,
      approval: run.pendingApproval,
      activities: run.activities,
      ledgerRecords: run.workspace.ledgerRecords
    }, null, 2));
    return;
  }

  if (command === "serve") {
    const { startServer } = await import(resolve(pluginRoot, "app", "server.mjs"));
    await startServer({ rootDir: pluginRoot, port: args[0] ? Number(args[0]) : undefined });
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(`Ops Mirror error: ${error.message}`);
  process.exitCode = 1;
});
