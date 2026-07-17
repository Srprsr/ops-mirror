const STEP_TYPES = new Set([
  "select_record",
  "extract",
  "approval",
  "create_record",
  "update_record",
  "verify"
]);

const CONDITION_OPERATORS = new Set([
  "greater_than",
  "greater_than_or_equal",
  "equals",
  "not_equals"
]);

const SENSITIVE_FIELD = /(password|secret|token|credential|card|cvv|iban)/i;

export function validateRecording(recording) {
  const errors = [];
  if (!recording || typeof recording !== "object") errors.push("Recording must be an object.");
  if (!Array.isArray(recording?.events) || recording.events.length === 0) {
    errors.push("Recording must contain at least one event.");
  }
  for (const [index, event] of (recording?.events ?? []).entries()) {
    if (!event || typeof event.kind !== "string") errors.push(`Event ${index + 1} needs a kind.`);
    const fields = event?.fields ?? (event?.field ? [event.field] : []);
    for (const field of fields) {
      if (SENSITIVE_FIELD.test(String(field))) {
        errors.push(`Event ${index + 1} contains a sensitive field name: ${field}.`);
      }
    }
  }
  return errors;
}

export function compileRecording(recording, options = {}) {
  const errors = validateRecording(recording);
  if (errors.length) throw new Error(errors.join(" "));

  const now = options.now ?? new Date().toISOString();
  const extracted = new Set();
  for (const event of recording.events) {
    if (event.kind === "extract_fields") {
      for (const field of event.fields ?? []) extracted.add(field);
    }
    if (event.kind === "fill_field" && event.source) extracted.add(event.source);
  }

  const preferredFields = ["vendor", "amount", "currency", "dueDate", "category"];
  const fields = preferredFields.filter((field) => extracted.has(field));
  if (!fields.length) fields.push("vendor", "amount", "dueDate");

  const steps = [
    {
      id: "select-invoice",
      type: "select_record",
      label: "Select the next unprocessed invoice",
      source: "Vendor Inbox"
    },
    ...fields.map((field) => ({
      id: `extract-${field.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
      type: "extract",
      label: `Capture invoice ${field}`,
      field,
      from: `invoice.${field}`
    })),
    {
      id: "approve-high-value",
      type: "approval",
      label: "Approve high-value invoice",
      condition: {
        field: "amount",
        operator: "greater_than",
        value: options.approvalThreshold ?? 1000
      },
      reason: "Financial write exceeds the delegated approval threshold."
    },
    {
      id: "create-expense",
      type: "create_record",
      label: "Create the expense record",
      app: "Ledger",
      recordType: "expense",
      fields
    },
    {
      id: "archive-invoice",
      type: "update_record",
      label: "Archive the processed invoice",
      app: "Vendor Inbox",
      change: { field: "status", value: "archived" }
    },
    {
      id: "verify-result",
      type: "verify",
      label: "Verify expense and source status",
      checks: ["ledger_record_created", "source_archived"]
    }
  ];

  return {
    version: "1.0",
    id: "invoice-processing",
    name: "Process supplier invoice",
    description: "Capture an invoice, create a ledger expense, and archive the source with approval for high-value writes.",
    trigger: { type: "manual", source: "Vendor Inbox.invoice" },
    inputs: {
      recordType: "invoice",
      required: ["id", ...fields]
    },
    steps,
    safety: {
      allowedApps: ["Vendor Inbox", "Ledger"],
      approvalPolicy: "Pause before financial writes above the configured threshold.",
      failClosed: true
    },
    metadata: {
      compiler: "ops-mirror-local-baseline",
      sourceRecording: recording.id ?? "latest",
      createdAt: now,
      apiRequired: false
    },
    codexReview: {
      status: "pending",
      notes: ["Review generalization, approval policy, and post-write verification."],
      reviewedAt: null
    }
  };
}

export function validateWorkflow(workflow) {
  const errors = [];
  for (const field of ["version", "id", "name", "description", "trigger", "inputs", "steps", "safety", "metadata", "codexReview"]) {
    if (workflow?.[field] === undefined || workflow?.[field] === null) errors.push(`Missing top-level field: ${field}.`);
  }
  if (workflow?.version !== "1.0") errors.push("Workflow version must be 1.0.");
  if (!Array.isArray(workflow?.steps) || workflow.steps.length === 0) errors.push("Workflow needs at least one step.");

  const ids = new Set();
  let firstMutation = -1;
  let lastVerification = -1;
  for (const [index, step] of (workflow?.steps ?? []).entries()) {
    if (!step?.id || typeof step.id !== "string") errors.push(`Step ${index + 1} needs an id.`);
    if (ids.has(step?.id)) errors.push(`Duplicate step id: ${step.id}.`);
    ids.add(step?.id);
    if (!STEP_TYPES.has(step?.type)) errors.push(`Unsupported step type at ${step?.id ?? index + 1}: ${step?.type}.`);
    if (!step?.label) errors.push(`Step ${step?.id ?? index + 1} needs a label.`);
    if (step?.type === "approval") {
      if (!CONDITION_OPERATORS.has(step?.condition?.operator)) errors.push(`Approval ${step.id} has an unsupported operator.`);
      if (!step?.condition?.field) errors.push(`Approval ${step.id} needs a condition field.`);
    }
    if (["create_record", "update_record"].includes(step?.type) && firstMutation === -1) firstMutation = index;
    if (step?.type === "verify") lastVerification = index;
  }

  if (firstMutation >= 0 && lastVerification < firstMutation) {
    errors.push("A verification step must follow state-changing steps.");
  }
  if (!Array.isArray(workflow?.safety?.allowedApps) || workflow.safety.allowedApps.length === 0) {
    errors.push("Safety configuration needs at least one allowed app.");
  }
  if (workflow?.safety?.failClosed !== true) errors.push("Safety configuration must fail closed.");
  return errors;
}
