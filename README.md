# Ops Mirror

**Show it once. Approve the rules. Replay it with proof.**

Ops Mirror turns a demonstrated back-office process into a readable, deterministic workflow. Codex reviews and generalizes the recording; the local runner executes it with human approval gates and an audit trail. The prototype requires no OpenAI API key and sends no operational data to an external service.

## Why it exists

Traditional robotic process automation is brittle and difficult for operators to inspect. Fully autonomous agents can be hard to trust around financial or irreversible actions. Ops Mirror separates the two jobs:

- Codex understands the demonstration and writes an editable playbook.
- A deterministic local engine executes only the reviewed steps.
- Consequential actions stop for explicit human approval.
- Verification steps and evidence make outcomes reviewable.

## Run the demo

Requirements: Node.js 20 or newer. There are no npm dependencies.

```powershell
npm start
```

Open `http://127.0.0.1:4173`.

Recommended flow:

1. Select **Start recording**.
2. Open `INV-1042`, capture its fields, prepare the ledger entry, create the expense, and archive the source.
3. Stop and save the recording.
4. Select **Compile baseline**.
5. In Codex, ask: `Use $ops-mirror to compile my latest recorded workflow.`
6. Refresh the dashboard and replay `INV-1043`.
7. Approve the €1,840 checkpoint and inspect the evidence timeline.

For a terminal-only demonstration:

```powershell
npm run demo
```

## Install as a Codex plugin

The plugin manifest lives at `.codex-plugin/plugin.json`, and its skill lives under `skills/ops-mirror/`. Add this folder to a local Codex marketplace or copy it into the plugin source used by your marketplace, install `ops-mirror`, then start a new Codex task so the skill is discovered.

The skill supports these prompts:

- `Use $ops-mirror to compile my latest recorded workflow.`
- `Use $ops-mirror to validate the invoice workflow.`
- `Use $ops-mirror to repair the latest failed run without weakening approvals.`

## Commands

```text
npm start                    Start the dashboard
npm test                     Run the test suite
npm run demo                 Run and approve a high-value CLI example
npm run validate:workflow    Validate the saved workflow
```

The skill CLI also supports `inspect`, `compile`, `validate`, `run-demo`, and `serve`.

## Architecture

```text
Guided recorder -> local recording JSON -> Codex skill review
       -> editable WorkflowSpec -> deterministic runner
       -> approval checkpoint -> verification -> audit evidence
```

- `app/public/`: Polished recording, workflow, and audit interface.
- `app/lib/compiler.mjs`: Conservative local baseline compiler and validators.
- `app/lib/executor.mjs`: Fail-closed workflow engine and approval state machine.
- `app/server.mjs`: Dependency-free local HTTP server and persistence.
- `skills/ops-mirror/`: Codex-native compilation and repair instructions.
- `data/`: Example recording, reviewed workflow, and local run evidence.

## How Codex contributed

The project was designed and implemented with Codex using GPT-5.6 during OpenAI Build Week. Codex helped turn the product thesis into a working state machine, designed the workflow schema, implemented the dashboard and local server, wrote safety invariants and tests, and prepared the submission materials.

Key human product decisions were to keep runtime execution deterministic, make the workflow inspectable, require approval before high-value financial writes, and make the prototype useful without requiring an API key.

## Safety model

- App allowlist enforced before state-changing steps.
- Structured conditions rather than executable expressions.
- Approval before high-value financial writes.
- Verification after external state changes.
- Unknown actions and operators fail closed.
- Sensitive field names are rejected during compilation.
- Repair guidance forbids removing safeguards merely to pass a run.

This prototype uses simulated Inbox and Ledger systems. It does not connect to real financial accounts.

## Testing

The tests cover compilation, sensitive-field rejection, approval ordering, low-value execution, high-value approval, rejection behavior, and the local HTTP API.

```powershell
npm test
npm run validate:workflow
```

## License

MIT
