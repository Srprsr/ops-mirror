const state = {
  invoices: [],
  workflow: null,
  recording: null,
  runs: [],
  selectedInvoice: null,
  recordingActive: false,
  recordingEvents: [],
  ledgerPrepared: false,
  currentRun: null
};

const elements = {
  recordButton: document.querySelector("#record-button"),
  recordingBanner: document.querySelector("#recording-banner"),
  eventCount: document.querySelector("#event-count"),
  invoiceList: document.querySelector("#invoice-list"),
  invoiceDetail: document.querySelector("#invoice-detail"),
  ledgerForm: document.querySelector("#ledger-form"),
  ledgerVendor: document.querySelector("#ledger-vendor"),
  ledgerAmount: document.querySelector("#ledger-amount"),
  ledgerDue: document.querySelector("#ledger-due"),
  ledgerCategory: document.querySelector("#ledger-category"),
  prepareButton: document.querySelector("#prepare-button"),
  createButton: document.querySelector("#create-button"),
  traceEvents: document.querySelector("#trace-events"),
  traceHint: document.querySelector("#trace-hint"),
  workflowCanvas: document.querySelector("#workflow-canvas"),
  workflowName: document.querySelector("#workflow-name"),
  workflowDescription: document.querySelector("#workflow-description"),
  reviewBadge: document.querySelector("#review-badge"),
  compileButton: document.querySelector("#compile-button"),
  copyPromptButton: document.querySelector("#copy-prompt-button"),
  replayInvoice: document.querySelector("#replay-invoice"),
  runButton: document.querySelector("#run-button"),
  emptyRun: document.querySelector("#empty-run"),
  runView: document.querySelector("#run-view"),
  runStatus: document.querySelector("#run-status"),
  runTitle: document.querySelector("#run-title"),
  runSubtitle: document.querySelector("#run-subtitle"),
  proofCount: document.querySelector("#proof-count"),
  timeline: document.querySelector("#timeline"),
  approvalModal: document.querySelector("#approval-modal"),
  approvalVendor: document.querySelector("#approval-vendor"),
  approvalAmount: document.querySelector("#approval-amount"),
  approvalCopy: document.querySelector("#approval-copy"),
  approveButton: document.querySelector("#approve-button"),
  rejectButton: document.querySelector("#reject-button"),
  refreshButton: document.querySelector("#refresh-button"),
  toastRegion: document.querySelector("#toast-region"),
  metricActions: document.querySelector("#metric-actions"),
  metricGates: document.querySelector("#metric-gates"),
  metricChecks: document.querySelector("#metric-checks")
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function money(value, currency = "EUR") {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0
  }).format(value);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers ?? {}) }
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? `Request failed: ${response.status}`);
  return body;
}

function toast(message, type = "success") {
  const node = document.createElement("div");
  node.className = `toast ${type === "error" ? "error" : ""}`;
  node.textContent = message;
  elements.toastRegion.append(node);
  setTimeout(() => node.remove(), 3200);
}

function recordEvent(event) {
  if (!state.recordingActive) return;
  state.recordingEvents.push({ ...event, at: new Date().toISOString() });
  renderTrace();
}

function resetLedger() {
  state.ledgerPrepared = false;
  elements.ledgerVendor.value = "";
  elements.ledgerAmount.value = "";
  elements.ledgerDue.value = "";
  elements.ledgerCategory.value = "";
  elements.prepareButton.disabled = !state.selectedInvoice;
  elements.createButton.disabled = true;
}

function selectInvoice(invoice, shouldRecord = true) {
  state.selectedInvoice = invoice;
  resetLedger();
  if (shouldRecord) recordEvent({ kind: "open_invoice", invoiceId: invoice.id, app: "Vendor Inbox" });
  renderInvoices();
  renderInvoiceDetail();
}

function renderInvoices() {
  elements.invoiceList.innerHTML = state.invoices.map((invoice) => `
    <button class="invoice-row ${state.selectedInvoice?.id === invoice.id ? "selected" : ""}" type="button" data-invoice="${escapeHtml(invoice.id)}">
      <span class="vendor-avatar">${escapeHtml(invoice.vendor.split(" ").map((word) => word[0]).join("").slice(0, 2))}</span>
      <span><strong>${escapeHtml(invoice.vendor)}</strong><small>${escapeHtml(invoice.id)} · due ${escapeHtml(invoice.dueDate.slice(5))}</small></span>
      <b>${escapeHtml(money(invoice.amount, invoice.currency))}</b>
    </button>
  `).join("");
  elements.invoiceList.querySelectorAll("[data-invoice]").forEach((button) => {
    button.addEventListener("click", () => selectInvoice(state.invoices.find((invoice) => invoice.id === button.dataset.invoice)));
  });
}

function renderInvoiceDetail() {
  const invoice = state.selectedInvoice;
  if (!invoice) {
    elements.invoiceDetail.innerHTML = "<p>Select an invoice to demonstrate the process.</p>";
    return;
  }
  elements.invoiceDetail.innerHTML = `
    <div class="detail-grid">
      <span><small>Invoice</small><b>${escapeHtml(invoice.id)}</b></span>
      <span><small>Category</small><b>${escapeHtml(invoice.category)}</b></span>
      <span><small>Amount</small><b>${escapeHtml(money(invoice.amount, invoice.currency))}</b></span>
      <span><small>Due date</small><b>${escapeHtml(invoice.dueDate)}</b></span>
    </div>
    <div class="detail-actions">
      <button class="mini-button" id="capture-button" type="button">Capture invoice fields</button>
      <button class="mini-button" id="archive-button" type="button">Archive source</button>
    </div>
  `;
  document.querySelector("#capture-button").addEventListener("click", () => {
    recordEvent({
      kind: "extract_fields",
      fields: ["vendor", "amount", "currency", "dueDate", "category"],
      app: "Vendor Inbox"
    });
    toast("Invoice fields captured in the trace.");
  });
  document.querySelector("#archive-button").addEventListener("click", () => {
    recordEvent({ kind: "archive_invoice", invoiceId: invoice.id, app: "Vendor Inbox" });
    toast("Source archival added to the trace.");
  });
}

function prepareLedger() {
  const invoice = state.selectedInvoice;
  if (!invoice) return;
  state.ledgerPrepared = true;
  elements.ledgerVendor.value = invoice.vendor;
  elements.ledgerAmount.value = `${invoice.amount} ${invoice.currency}`;
  elements.ledgerDue.value = invoice.dueDate;
  elements.ledgerCategory.value = invoice.category;
  elements.createButton.disabled = false;
  recordEvent({ kind: "switch_app", app: "Ledger" });
  for (const field of ["vendor", "amount", "currency", "dueDate", "category"]) {
    recordEvent({ kind: "fill_field", field, source: field, app: "Ledger" });
  }
  toast("Ledger fields prepared from the captured invoice.");
}

function renderTrace() {
  const events = state.recordingEvents.length ? state.recordingEvents : (state.recording?.events ?? []);
  elements.eventCount.textContent = `${state.recordingEvents.length} action${state.recordingEvents.length === 1 ? "" : "s"}`;
  elements.traceHint.textContent = state.recordingActive
    ? "Actions are stored locally"
    : events.length ? "Most recent local recording" : "Start recording to create a fresh trace";
  elements.traceEvents.innerHTML = events.length
    ? events.map((event, index) => `<span class="trace-chip">${index + 1}. ${escapeHtml(event.kind.replaceAll("_", " "))}</span>`).join("")
    : '<span class="trace-empty">No actions recorded yet.</span>';
}

async function toggleRecording() {
  if (!state.recordingActive) {
    state.recordingActive = true;
    state.recordingEvents = [];
    state.selectedInvoice = null;
    resetLedger();
    renderInvoices();
    renderInvoiceDetail();
    elements.recordButton.classList.add("recording");
    elements.recordButton.querySelector("span:last-child").textContent = "Stop and save";
    elements.recordingBanner.classList.remove("hidden");
    renderTrace();
    toast("Recorder started. Demonstrate the workflow once.");
    return;
  }

  if (state.recordingEvents.length < 3) {
    toast("Demonstrate at least three meaningful actions before stopping.", "error");
    return;
  }
  try {
    const { recording } = await api("/api/recordings", {
      method: "POST",
      body: JSON.stringify({ name: "Process a supplier invoice", events: state.recordingEvents })
    });
    state.recording = recording;
    state.recordingActive = false;
    elements.recordButton.classList.remove("recording");
    elements.recordButton.querySelector("span:last-child").textContent = "Start recording";
    elements.recordingBanner.classList.add("hidden");
    renderMetrics();
    renderTrace();
    toast("Recording saved locally. It is ready for Codex review.");
  } catch (error) {
    toast(error.message, "error");
  }
}

function stepDetail(step) {
  if (step.type === "extract") return step.field;
  if (step.type === "approval") return `${step.condition.field} > ${step.condition.value}`;
  if (step.type === "verify") return `${step.checks.length} postconditions`;
  if (step.app) return step.app;
  return step.source ?? "Local runner";
}

function renderWorkflow() {
  const workflow = state.workflow;
  if (!workflow) {
    elements.workflowCanvas.innerHTML = '<p class="trace-empty">Record and compile a workflow first.</p>';
    return;
  }
  elements.workflowName.textContent = workflow.name;
  elements.workflowDescription.textContent = workflow.description;
  const reviewed = workflow.codexReview?.status === "reviewed";
  elements.reviewBadge.textContent = reviewed ? "Codex-reviewed" : "Ready for Codex review";
  elements.reviewBadge.classList.toggle("pending", !reviewed);
  elements.workflowCanvas.innerHTML = workflow.steps.map((step, index) => `
    <article class="workflow-step ${escapeHtml(step.type)}">
      <span class="step-number">${String(index + 1).padStart(2, "0")}</span>
      <div><strong>${escapeHtml(step.label)}</strong><small>${escapeHtml(stepDetail(step))}</small></div>
      <span class="step-type">${escapeHtml(step.type.replaceAll("_", " "))}</span>
    </article>
  `).join("");
}

function renderMetrics() {
  const events = state.recording?.events ?? [];
  const steps = state.workflow?.steps ?? [];
  elements.metricActions.textContent = events.length;
  elements.metricGates.textContent = steps.filter((step) => step.type === "approval").length;
  elements.metricChecks.textContent = steps.filter((step) => step.type === "verify").reduce((sum, step) => sum + step.checks.length, 0);
}

function renderReplayOptions() {
  elements.replayInvoice.innerHTML = state.invoices.map((invoice, index) => `
    <option value="${escapeHtml(invoice.id)}" ${index === 1 ? "selected" : ""}>${escapeHtml(invoice.id)} · ${escapeHtml(invoice.vendor)} · ${escapeHtml(money(invoice.amount, invoice.currency))}</option>
  `).join("");
}

function renderRun() {
  const run = state.currentRun;
  if (!run) {
    elements.emptyRun.classList.remove("hidden");
    elements.runView.classList.add("hidden");
    return;
  }
  elements.emptyRun.classList.add("hidden");
  elements.runView.classList.remove("hidden");
  elements.runStatus.className = `run-status ${run.status}`;
  elements.runStatus.textContent = run.status.replaceAll("_", " ");
  elements.runTitle.textContent = `${run.input.id} · ${run.input.vendor}`;
  elements.runSubtitle.textContent = `${money(run.input.amount, run.input.currency)} · ${run.workflowId}`;
  elements.proofCount.textContent = run.activities.length;
  elements.timeline.innerHTML = run.activities.map((activity) => `
    <article class="timeline-item ${escapeHtml(activity.status)}">
      <span class="timeline-state">${["failed", "rejected"].includes(activity.status) ? "!" : activity.status === "waiting" ? "…" : "✓"}</span>
      <strong>${escapeHtml(activity.label)}</strong>
      <small>${escapeHtml(activity.detail)}</small>
    </article>
  `).join("");

  if (run.status === "awaiting_approval") {
    elements.approvalVendor.textContent = run.input.vendor;
    elements.approvalAmount.textContent = money(run.pendingApproval.amount, run.pendingApproval.currency);
    elements.approvalCopy.textContent = run.pendingApproval.reason;
    elements.approvalModal.classList.remove("hidden");
  } else {
    elements.approvalModal.classList.add("hidden");
  }
}

async function compileBaseline() {
  elements.compileButton.disabled = true;
  elements.compileButton.textContent = "Compiling…";
  try {
    const { workflow } = await api("/api/compile", { method: "POST", body: "{}" });
    state.workflow = workflow;
    renderWorkflow();
    renderMetrics();
    toast("Safe baseline compiled. Ask $ops-mirror to review it with Codex.");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    elements.compileButton.disabled = false;
    elements.compileButton.textContent = "Compile baseline";
  }
}

async function copyCodexPrompt() {
  const prompt = "Use $ops-mirror to compile my latest recorded workflow, preserve approval gates, and validate the result.";
  try {
    await navigator.clipboard.writeText(prompt);
    toast("Codex prompt copied.");
  } catch {
    toast(prompt);
  }
}

async function startReplay() {
  elements.runButton.disabled = true;
  elements.runButton.textContent = "Replaying…";
  try {
    const { run } = await api("/api/runs", {
      method: "POST",
      body: JSON.stringify({ invoiceId: elements.replayInvoice.value })
    });
    state.currentRun = run;
    renderRun();
  } catch (error) {
    toast(error.message, "error");
  } finally {
    elements.runButton.disabled = false;
    elements.runButton.textContent = "▶ Replay workflow";
  }
}

async function decide(decision) {
  try {
    const { run } = await api(`/api/runs/${state.currentRun.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision })
    });
    state.currentRun = run;
    renderRun();
    toast(decision === "approve" ? "Approved. Replay completed with evidence." : "Run rejected safely.");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function bootstrap(showToast = false) {
  try {
    const data = await api("/api/bootstrap");
    state.invoices = data.invoices;
    state.workflow = data.workflow;
    state.recording = data.recording;
    state.runs = data.runs;
    state.selectedInvoice = state.selectedInvoice ?? state.invoices[0];
    renderInvoices();
    renderInvoiceDetail();
    resetLedger();
    renderTrace();
    renderWorkflow();
    renderMetrics();
    renderReplayOptions();
    if (showToast) toast("Local project state refreshed.");
  } catch (error) {
    toast(error.message, "error");
  }
}

elements.recordButton.addEventListener("click", toggleRecording);
elements.prepareButton.addEventListener("click", prepareLedger);
elements.ledgerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!state.ledgerPrepared) return;
  recordEvent({ kind: "create_expense", invoiceId: state.selectedInvoice.id, app: "Ledger" });
  toast("Expense creation added to the demonstration.");
});
elements.compileButton.addEventListener("click", compileBaseline);
elements.copyPromptButton.addEventListener("click", copyCodexPrompt);
elements.runButton.addEventListener("click", startReplay);
elements.approveButton.addEventListener("click", () => decide("approve"));
elements.rejectButton.addEventListener("click", () => decide("reject"));
elements.refreshButton.addEventListener("click", () => bootstrap(true));

bootstrap();
