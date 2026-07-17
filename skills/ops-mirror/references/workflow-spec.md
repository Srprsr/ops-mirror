# Ops Mirror Workflow Specification

Use this schema when reviewing or repairing files under `data/workflows/`.

## Required top-level fields

- `version`: Schema version. Use `1.0`.
- `id`, `name`, `description`: Stable workflow identity and human-readable purpose.
- `trigger`: Object with `type` and `source`.
- `inputs`: Object with `recordType` and `required` field names.
- `steps`: Ordered array of executable steps.
- `safety`: Domain allowlist and approval policy.
- `metadata`: Compiler and source recording information.
- `codexReview`: Review status, notes, and optional timestamp.

## Step types

- `select_record`: Select one input record.
- `extract`: Copy explicitly named fields into workflow variables.
- `approval`: Stop when a structured condition matches.
- `create_record`: Create a record in the simulated target system.
- `update_record`: Apply an explicit state change to the source record.
- `verify`: Check required postconditions and fail closed.

Every step requires a stable `id`, a `type`, and a concise `label`.

## Approval conditions

Represent conditions as data, never executable code:

```json
{
  "field": "amount",
  "operator": "greater_than",
  "value": 1000
}
```

Supported operators are `greater_than`, `greater_than_or_equal`, `equals`, and `not_equals`.

## Safety invariants

1. Keep execution limited to `safety.allowedApps`.
2. Require approval before financial writes above the configured threshold.
3. Keep verification after external state changes.
4. Fail closed on unknown step types, operators, or missing inputs.
5. Do not store passwords, session tokens, payment credentials, or unredacted sensitive text.
6. Never remove an approval or verification merely to make a failing run pass.
