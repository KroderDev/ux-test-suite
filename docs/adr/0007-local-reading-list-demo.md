# Provide a loopback-only reading-list app check example

**Status** Proposed

## Context

The planned `agentic-ux app` command needs a small, runnable app example that demonstrates an observable success and a deliberately unmet postcondition. Static suite examples do not provide an actual UI to exercise, while a remotely hosted fixture would add deployment, reset and network dependencies. The app must use synthetic data and stay within a tightly defined local boundary.

## Decision

Provide a dependency-free Node server under `examples/reading-list/`, binding only to ephemeral `127.0.0.1`. It serves only GET requests at `/` and `/broken`, with no write API or external resources. The two independent configs check the same heading and button interaction; the working route changes its heading and the broken route intentionally does not. Export a start/close function for HTTP tests and later installation checks, and print the exact origin when invoked directly.

## Consequences

Authors and evaluators can run a browser-visible control locally without changing the suite format or exposing withheld suite assertions. The JSON configs remain independent inputs and identify no scripts or arbitrary URLs. Testers can see the UI outcomes, and the broken route offers an explicit postcondition failure. This example proves only the local app check flow; the coordinator must confirm final installation details for the engine command. No persistent state, telemetry or remotely reachable service is introduced.
