# Design contrasting personas

Use this task when the question is how people approach the same goal. Read the [persona format](suite-format.md#persona) and start from the [reading-list draft](../examples/reading-list/README.md).

1. Keep the scenario, starting point, role, fixture baseline and success criteria fixed. Compare what the personas notice, how they choose an action, and how they recover when a choice is unclear.
2. Describe behavior a reviewer could distinguish in browser evidence, without scripting a click sequence, inventing permissions or revealing the evaluator's checks. Use domain familiarity rather than stereotypes.
3. Read the two tester briefs side by side. Ask what each reader would do when the first action is unclear. If the answers are the same, revise the behavior before comparing runs.

## Accept: Same goal, different approach

Keep the [occasional reader](../examples/reading-list/personas/occasional-reader.md), who reads labels and backs out when unsure. Add `personas/frequent-reader.md` to the draft:

```md
---
version: 1
id: frequent-reader
---
# Frequent reader

## Experience

Organizes saved articles into shelves regularly.

## Expectations

Expects familiar article actions to be available from the list.

## Behavior

Checks the article's action menu first. If it is unclear, inspects the article details for another option before going back.
```

Both readers still want to move Paper Comets to Weekend without changing other articles. The contrast is visible in where they look and how they recover. Use these two personas in the [controlled comparison](controlled-experiment.md).

## Reject: New label, same behavior

Replace only the frequent reader's Behavior text with the following. The engine accepts the document, but a reviewer should reject the comparison: the title and familiarity changed, yet the action choice and recovery are identical to the occasional reader's.

```text
Reads action labels before choosing an option. If a choice is unclear, returns to the saved list and looks for another route.
```
