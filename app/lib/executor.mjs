import { validateWorkflow } from "./compiler.mjs";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function timestamp(now) {
  return typeof now === "function" ? now() : new Date().toISOString();
}

export function evaluateCondition(condition, variables) {
  const actual = variables[condition.field];
  switch (condition.operator) {
    case "greater_than": return actual > condition.value;
    case "greater_than_or_equal": return actual >= condition.value;
    case "equals": return actual === condition.value;
    case "not_equals": return actual !== condition.value;
    default: throw new Error(`Unsupported condition operator: ${condition.operator}`);
  }
}

function appendActivity(run, step, status, detail, now) {
  run.activities.push({
    stepId: step.id,
    label: step.label,
    status,
    detail,
    at: timestamp(now)
  });
}

function executeStep(workflow, run, step, now) {
  const allowedApps = new Set(workflow.safety.allowedApps);
  if (step.app && !allowedApps.has(step.app)) throw new Error(`App is not allowlisted: ${step.app}`);

  switch (step.type) {
    case "select_record":
      run.context.selectedRecord = run.input.id;
      appendActivity(run, step, "verified", `Selected ${run.input.id}.`, now);
      break;
    case "extract": {
      const value = run.input[step.field];
      if (value === undefined || value === null || value === "") throw new Error(`Missing input field: ${step.field}`);
      run.context.variables[step.field] = value;
      appendActivity(run, step, "verified", `Captured ${step.field}.`, now);
      break;
    }
    case "create_record": {
      const fields = Object.fromEntries(step.fields.map((field) => [field, run.context.variables[field]]));
      const record = {
        id: `EXP-${run.input.id.replace(/\D/g, "")}`,
        invoiceId: run.input.id,
        ...fields,
        status: "saved"
      };
      run.workspace.ledgerRecords.push(record);
      appendActivity(run, step, "verified", `Created ${record.id} in ${step.app}.`, now);
      break;
    }
    case "update_record":
      run.workspace.sourceStatus = step.change.value;
      appendActivity(run, step, "verified", `Set ${step.change.field} to ${step.change.value}.`, now);
      break;
    case "verify": {
      const results = step.checks.map((check) => {
        if (check === "ledger_record_created") return run.workspace.ledgerRecords.some((record) => record.invoiceId === run.input.id);
        if (check === "source_archived") return run.workspace.sourceStatus === "archived";
        throw new Error(`Unsupported verification check: ${check}`);
      });
      if (results.some((result) => !result)) throw new Error("One or more postconditions failed.");
      appendActivity(run, step, "verified", `Passed ${results.length} postconditions.`, now);
      break;
    }
    default:
      throw new Error(`Unsupported executable step: ${step.type}`);
  }
}

function advance(workflow, run, now) {
  while (run.cursor < workflow.steps.length) {
    const step = workflow.steps[run.cursor];
    try {
      if (step.type === "approval") {
        const needed = evaluateCondition(step.condition, run.context.variables);
        if (needed) {
          run.status = "awaiting_approval";
          run.pendingApproval = {
            stepId: step.id,
            reason: step.reason,
            amount: run.context.variables.amount,
            currency: run.context.variables.currency ?? run.input.currency
          };
          appendActivity(run, step, "waiting", step.reason, now);
          return run;
        }
        appendActivity(run, step, "skipped", "Approval threshold not reached.", now);
      } else {
        executeStep(workflow, run, step, now);
      }
      run.cursor += 1;
    } catch (error) {
      run.status = "failed";
      run.error = { stepId: step.id, message: error.message };
      appendActivity(run, step, "failed", error.message, now);
      run.finishedAt = timestamp(now);
      return run;
    }
  }
  run.status = "completed";
  run.pendingApproval = null;
  run.finishedAt = timestamp(now);
  return run;
}

export function startRun(workflow, input, options = {}) {
  const errors = validateWorkflow(workflow);
  if (errors.length) throw new Error(errors.join(" "));
  for (const field of workflow.inputs.required) {
    if (input[field] === undefined || input[field] === null || input[field] === "") {
      throw new Error(`Input is missing required field: ${field}`);
    }
  }
  const startedAt = timestamp(options.now);
  const run = {
    id: options.id ?? `run-${Date.now()}`,
    workflowId: workflow.id,
    status: "running",
    startedAt,
    finishedAt: null,
    cursor: 0,
    input: clone(input),
    context: { selectedRecord: null, variables: {} },
    workspace: { ledgerRecords: [], sourceStatus: input.status ?? "new" },
    activities: [],
    pendingApproval: null,
    error: null
  };
  return advance(workflow, run, options.now);
}

export function resumeRun(workflow, existingRun, decision, options = {}) {
  const run = clone(existingRun);
  if (run.status !== "awaiting_approval" || !run.pendingApproval) {
    throw new Error("Run is not awaiting approval.");
  }
  if (!['approve', 'reject'].includes(decision)) throw new Error("Decision must be approve or reject.");

  const step = workflow.steps[run.cursor];
  run.activities = run.activities.filter((activity) => !(activity.stepId === step.id && activity.status === "waiting"));
  appendActivity(run, step, decision === "approve" ? "approved" : "rejected", `Human decision: ${decision}.`, options.now);
  run.pendingApproval = null;
  if (decision === "reject") {
    run.status = "rejected";
    run.finishedAt = timestamp(options.now);
    return run;
  }
  run.status = "running";
  run.cursor += 1;
  return advance(workflow, run, options.now);
}
