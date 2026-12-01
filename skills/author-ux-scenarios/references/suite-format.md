# Draft suite format v1

Use lowercase, hyphenated IDs. Match each filename stem to its `id`, or to `scenario_id` for assertion files. Put the scenario and assertions in separate files with the same stem.

## Scenario

Save as `scenarios/<id>.md`. Keep the goal, starting point, preconditions, and constraints in the scenario.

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

Save as `assertions/<scenario_id>.yaml`. All `checks` must hold for a pass. Use `failure` for observable failure after the scenario can start, and `blocked` for a missing prerequisite that prevents a meaningful run. Record infrastructure faults separately in the engine. An absent observation leaves the related check unverified.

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

Save as `experiments/<id>.yaml`. Resolve scenario and persona IDs to files in the suite. Model names are slots that the environment maps to configured models. Apply positive integer repetitions and budgets per scenario, persona, and model combination. Each repetition uses a fresh session and initial state.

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
