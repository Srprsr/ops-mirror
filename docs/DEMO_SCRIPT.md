# Three-minute demo script

## 0:00–0:20 — The problem

“Operations teams still choose between brittle macros and autonomous agents they cannot safely trust. Ops Mirror learns a process from one demonstration, then replays a reviewed workflow with human authority intact.”

Show the dashboard and the “0 API keys needed” metric.

## 0:20–1:05 — Demonstrate once

Start recording. Open `INV-1042`, capture its fields, prepare the Ledger entry, create the expense, archive the invoice, and stop. Point to the live action trace.

Say: “The recorder captures meaningful business actions, not mouse coordinates.”

## 1:05–1:35 — Compile with Codex

Select **Compile baseline**, then show the Codex task using `$ops-mirror` to review the recording. Return to the dashboard and refresh.

Point out the editable steps, €1,000 approval condition, allowlisted apps, and post-write verification.

Say: “Codex handles understanding and generalization. The runner remains deterministic, inspectable, and local.”

## 1:35–2:30 — Replay with control

Choose `INV-1043` for €1,840 and replay. Show execution pausing before the Ledger write. Approve it, then show the completed timeline and verified outcomes.

Briefly replay or mention `INV-1042` completes without approval because it is below the threshold.

## 2:30–3:00 — Why it matters

Show the README architecture and tests.

“Ops Mirror makes automation teachable by operators, reviewable by teams, and safe around consequential actions. Show it once. Approve the rules. Replay it with proof.”
