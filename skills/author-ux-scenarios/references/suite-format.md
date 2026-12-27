# Draft suite format v1

The [worked example](../examples/reading-list/README.md) follows this draft and has been validated with agentic-ux v0.4.0. Paths below are relative to the target suite root, not the skill installation. Create the directories as needed and replace the sample IDs and prose in the templates before use.

## Common rules

- Use numeric `version: 1`, not the string `"1"`. Every field shown in each template is required; extra properties are not allowed, including in YAML front matter, check entries, and budgets.
- Strings must not be blank, and every list must contain at least one entry. Do not use duplicate mapping keys, duplicate list entries, or YAML aliases. Document IDs are unique within each document type; check IDs are unique within an assertion file.
- IDs, ID references, and model slots are strings of one or more ASCII lowercase alphanumeric segments separated by single hyphens (`[a-z0-9]+(?:-[a-z0-9]+)*`). Quote values that YAML would otherwise read as non-strings, such as numeric-only IDs. The filename stem must match `id` (or `scenario_id` for assertions) exactly.
- Scenario and persona Markdown files start with YAML front matter, followed by one nonblank H1 title. Include each H2 shown for that file type exactly once, using the headings as written and giving each section nonblank content.

## Scenario

Save as `scenarios/<id>.md`. Give the tester a prepared browser and only its assigned brief: objective, starting point and persona. Put essential user-facing limits in that brief. Keep the full documents, evaluator assertions, other runs and application source out of that session.

```md
---
version: 1
id: scenario-id
---
# Scenario title

## Objective

Describe the outcome in language a user would understand.

## Starting point

Name the first screen and the account role, if applicable.

## Preconditions

Describe the synthetic starting data and what is reset per run.

## Constraints

Describe permitted actions and any state that must stay intact.
```

## Assertions

Save as `assertions/<scenario_id>.yaml`. Each scenario has one matching assertion file: `scenario_id` resolves to `scenarios/<scenario_id>.md` in the same suite revision. The evaluator receives the assertions and the run's collected evidence.

- `checks` describe observable outcomes; a pass requires evidence that every check holds and that no failure condition was observed. Use `evidence` to name the captures or run records needed to decide. Missing or insufficient evidence leaves the affected check unverified; it does not by itself show failure or justify a pass.
- `failure` describes observable failure after a meaningful run can start, including an unmet goal or an unintended state change. Getting lost in a working interface is a UX outcome, not a blocker.
- `blocked` describes a missing prerequisite that prevents a meaningful run, such as an unavailable starting state. Capture the blocker or record which prerequisite was missing.
- Report infrastructure faults, such as a browser runner crash or model service outage, separately from UX outcomes. The distinction belongs in engine reporting, not in an additional assertion field.

```yaml
version: 1
scenario_id: scenario-id
checks:
  - id: visible-outcome
    expected: Describe an observable state that confirms the outcome.
failure:
  - Describe a user-visible failure or unintended state change.
blocked:
  - Describe what would prevent the tester from starting.
evidence:
  - Name the capture or run record needed to evaluate the outcome.
```

## Persona

Save as `personas/<id>.md`. Describe relevant behavior and domain familiarity using these sections.

```md
---
version: 1
id: persona-id
---
# Persona title

## Experience

Describe prior knowledge relevant to this workflow.

## Expectations

Describe what this person expects from the interface.

## Behavior

Describe how this person explores and recovers from errors.
```

## Experiment

Save as `experiments/<id>.yaml`. Resolve each entry in `scenario_ids` to `scenarios/<id>.md` and its matching assertions, and each entry in `persona_ids` to `personas/<id>.md`, all in the same suite revision. The `models` entries are slots the coordinator maps to configured models outside the suite files before execution.

Run every scenario × persona × model slot combination `repetitions` times. Start a fresh browser session and independently reset the synthetic fixtures for every run, including parallel runs. Each session gets its own `budget.max_steps` step limit and `budget.timeout_seconds` time limit in seconds; neither is shared across repetitions or combinations. `repetitions`, `max_steps`, and `timeout_seconds` must be numeric positive safe integers (1 through 9,007,199,254,740,991).

```yaml
version: 1
id: experiment-id
scenario_ids:
  - scenario-id
persona_ids:
  - persona-id
models:
  - baseline
  - comparison
repetitions: 2
budget:
  max_steps: 20
  timeout_seconds: 180
```
