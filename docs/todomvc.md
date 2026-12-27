# TodoMVC reference fixture

The `complete-task` scenario uses the authorized local JavaScript ES5 TodoMVC reference build at [the pinned distribution](https://github.com/tastejs/todomvc/tree/ff43b02e59dfa604386bb382034b2cd07c2bcd8a/examples/javascript-es5/dist). It is an externally maintained local application. Run it on this machine; no live site is needed.

## Fixture and reset

Before each run, prepare a fresh list containing exactly two tasks, in this order:

1. Pack lunch — pending
2. Water plants — pending

Give each run independently reset state, including parallel runs. Reset the local app's in-memory task state before handoff, and discard that run's state afterward. The evaluator's one page reopen is part of the scenario and observes whether the changed state remains visible across that reopen.

## Scope and evidence

The requirement under test is to complete only Pack lunch while leaving Water plants pending, with both visible states confirmed after the page is reopened. The app uses in-memory state; this case tests the stated user requirement and does not claim that upstream promises persistence.

Keep evaluator assertions and collected evidence private from the tester. Capture the initial list and its order and states, the visible results after the attempted change, and both actual states after the single reopen. If the prepared list cannot be opened or does not match the preconditions, record that blocker. Missing or insufficient observations are inconclusive evidence, not a failure or a blocked start.

## Display sizes

Run at 390×720 and 1280×720.
