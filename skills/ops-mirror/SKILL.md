---
name: ops-mirror
description: Record, compile, validate, replay, and repair local Ops Mirror workflows. Use when a user wants to turn a demonstrated business process into an editable workflow, review the latest recording, add human approval gates, run the invoice-processing demo, validate workflow JSON, inspect audit evidence, or repair a failed Ops Mirror run without an OpenAI API key.
---

# Ops Mirror

Convert captured actions into a readable workflow while keeping execution deterministic and consequential actions reviewable. Use the local compiler for a baseline, then apply Codex judgment to generalize the demonstration and strengthen safety checks.

## Locate the project

Treat the plugin root as three directories above this skill directory. Resolve paths from the skill directory instead of assuming the current working directory.

The CLI is `scripts/ops_mirror.mjs` inside this skill. Run it with Node.js 20 or newer.

## Compile a recording

1. Run `node scripts/ops_mirror.mjs inspect` to summarize `data/recordings/latest.json`.
2. Read the latest recording and `references/workflow-spec.md`.
3. Run `node scripts/ops_mirror.mjs compile` to generate a conservative baseline workflow.
4. Read the generated workflow. Generalize only values supported by the recording or user instructions.
5. Preserve or strengthen approval gates before external writes, sending, deletion, purchases, or financial actions.
6. Set `codexReview.status` to `reviewed`, record concise `notes`, and set `reviewedAt` to the current ISO timestamp.
7. Run `node scripts/ops_mirror.mjs validate` and fix every error before reporting success.

Never convert secrets, credentials, payment data, or free-form sensitive text into workflow variables. Redact them from recordings instead.

## Run the local demo

- Start the dashboard with `node scripts/ops_mirror.mjs serve`.
- Exercise the CLI with `node scripts/ops_mirror.mjs run-demo INV-1043 --approve`.
- Treat a run that stops at `awaiting_approval` as expected behavior, not a failure.
- Do not bypass approval by editing run state directly.

## Repair a failed run

1. Inspect the newest JSON file under `data/runs/` and identify the first failed verification.
2. Read the referenced workflow and change the smallest possible step.
3. Preserve step IDs when practical so audit history stays comparable.
4. Do not weaken approval conditions or remove verification to make a run pass.
5. Validate the workflow and rerun the failing example.

## Validate changes

Run these commands from the plugin root:

```text
npm test
npm run validate:workflow
```

Use `references/workflow-spec.md` when editing workflow JSON or explaining the safety model.
