# Devpost submission draft

## Tagline

Show it once. Approve the rules. Replay it with proof.

## Inspiration

Operations teams repeat high-value workflows across inboxes, finance tools, CRMs, and internal systems. Traditional macros break when the process changes, while unconstrained agents are difficult to trust around consequential actions. We wanted an automation model that combines AI understanding with deterministic execution and human authority.

## What it does

Ops Mirror records a human demonstration, turns it into a readable workflow, and replays it locally. Codex reviews the recording, generalizes fields and rules, and strengthens approval and verification steps. The runner executes only the reviewed specification, pauses before high-value financial writes, and records evidence for every action.

The included invoice demo mirrors a process from Vendor Inbox to Ledger. A €1,840 invoice automatically stops at a €1,000 approval gate; after approval, Ops Mirror creates the expense, archives the source, verifies both results, and displays an audit timeline.

## How we built it

We built Ops Mirror with Codex and GPT-5.6 as an installable Codex plugin plus a dependency-free local Node.js application. The plugin contains a reusable skill for compiling, validating, and repairing workflows. The application includes a guided recorder, workflow schema, fail-closed execution engine, approval state machine, local persistence, dashboard, and automated test suite.

The product intentionally does not require an OpenAI API key. Existing Codex access performs the reasoning and writes the workflow; deterministic local code performs repeat execution.

## Challenges

The central design challenge was separating AI judgment from repeatable execution. We created a small structured WorkflowSpec, restricted conditions to data rather than executable code, enforced an app allowlist, and required verification after mutations. We also designed recording events around business meaning instead of fragile screen coordinates.

## Accomplishments

- Working record → compile → approve → replay experience.
- Codex-native plugin requiring no runtime API key.
- Human approval before consequential financial actions.
- Audit evidence and postcondition verification.
- Dependency-free local runtime with automated tests.

## What we learned

AI automation becomes easier to trust when the model produces an artifact people can inspect instead of directly controlling every repeated action. Codex is especially useful as the bridge between an imperfect human demonstration and a precise, testable playbook.

## What is next

Next we would add a Playwright browser recorder, encrypted secrets, signed workflow versions, team approval policies, and adapters for common operational systems. The same architecture can support customer support, sales operations, onboarding, procurement, and compliance evidence collection.
