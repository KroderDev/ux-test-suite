# ADR 0010: Book finder journey controls

**Status:** Accepted

## Context

The suite needs a reproducible version 2 app journey with a keyboard focus transition, viewport scroll, and a same-origin navigation. It also needs an observed failure after all actions and a narrow-screen visual change that does not change the functional result. Each run must use synthetic data and an independently started fixture.

## Decision

Add a separate book finder fixture and use one journey config with three independently started variants. The matching search reveals a link below the fold; a real anchor leads to the details page. `broken` changes only the final heading, so the evaluator reaches the final observation and reports a failure rather than an interrupted journey. `restyled` changes only the details banner below 600 CSS pixels, so it provides a visual comparison without breaking the journey.

Extending the [version 1 reading list](0007-local-reading-list-demo.md) would reuse its theme, but combining a two-page journey with its single-page heading change would make both examples harder to read. A separate static fixture is small enough to keep both examples focused. Native controls and inline code avoid a build step, application state outside the page, and external requests.

## Consequences

Authors and testers use the same journey file and only substitute the origin for each run. No version 1 files or suite schemas require migration. HTTP/config tests check the served routes, isolated fixtures, expected headings and journey contract; the [book finder guide](../book-finder.md) describes the browser checks. The evaluator's functional outcome alone cannot identify the visual variant.
