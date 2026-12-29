# Quickstart: exercise the installed CLI

Use Node 24 on a POSIX system with Chromium's operating-system dependencies. You need a trusted checkout of this suite and the official `agentic-ux-0.9.0.tgz` and `SHA256SUMS` assets from the [agentic-ux v0.9.0 release](https://github.com/KroderDev/agentic-ux/releases/tag/v0.9.0).

## Install in an empty project

Start in an empty directory outside both checkouts. Download the two release assets into that directory under their original names, then run:

```sh
node --version
digest=4345b8ba4face35c69bc71789eaa8a431a256319d91138c14d5981ad38d26d3d
printf '%s  %s\n' "$digest" agentic-ux-0.9.0.tgz > release-check.sha256 &&
  cmp release-check.sha256 SHA256SUMS &&
  sha256sum --check --strict release-check.sha256
```

Continue only if Node reports `v24.x` and the archive reports `OK`. The commands compare the release manifest with the digest pinned in this checkout, then verify the archive using GNU `sha256sum`.

```sh
npm init -y
npm install --ignore-scripts --no-audit --no-fund ./agentic-ux-0.9.0.tgz
./node_modules/.bin/playwright install --only-shell chromium
```

Setup can require network access for npm dependencies and the Chromium download. Run the exercise as the same user, with the same browser cache location. No provider account, credentials, or external model setup is needed.

## Run the exercise

Still in the consumer project, set `suite` to the absolute path to your trusted suite checkout:

```sh
suite=/absolute/path/to/ux-test-suite
node "$suite/scripts/quickstart.mjs" "$(pwd -P)/node_modules/.bin/agentic-ux"
```

Success checks the installed CLI's version, a suite validation response with `"valid": true`, and the counts, identities and budgets of [all four plans](cancellation-experiments.md) (12, 1, 4 and 4 attempts). Only the one-attempt smoke plan executes, with the synthetic `mock` binding. The exercise matches the experiment ID and suite revision in the JSON, Markdown and HTML reports to the smoke plan. It also checks the batch and requires one verified pass against the held-out evaluator criteria, with evidence from the initial state and both recorded steps. Incomplete evidence stays unverified and fails the exercise. The withheld assertions belong to evaluation, not the tester brief.

The script executes that smoke plan twice, in separate directories:

- `run` and `diagnose` exercise the original policy and version 1 diagnosis. Expect one `finish`, a pass after reload and no conflicting stops. The [stop review](stop-review.md) strips the observation window and joins two blank ballots.
- `verify` requires persistence. Its version 2 diagnosis must show the tester's final reload confirming that only the target order was cancelled. `findings` must return an empty list for this clean smoke. The [persistence review](persistence-review.md) checks the new observation window with two blank ballots.

In both reviews, zero paired judgments means agreement is unknown. To measure agreement, follow the private handoff procedure with two independent reviewers.

The script starts trusted synthetic servers on dedicated loopback ports. It grants `app` access to one origin at a time. Both the [reading list](local-app.md) (v1) and the [book finder](book-finder.md) (v2) must pass, show an observed postcondition failure, then pass again (exits 0, 1, 0). The book finder must complete all five actions, even in the broken case. An unverified result does not count as the expected failure.

`visual` receives two separate loopback grants per comparison and the same book finder journey. Each view is 720 pixels high. The script expects:

| Candidate vs working baseline | 390 pixels wide | 1280 pixels wide | Exit |
| --- | --- | --- | --- |
| Fresh working instance | Identical | Identical | 0 |
| Restyled | Changed | Identical | 1 |
| Broken | Unavailable | Unavailable | 3 |

A pixel change alone does not establish a usability defect. A failed journey makes the comparison unavailable; the pixel count must be `null`. The check uses in-memory captures and reports no images.

`explore` uses one unordered list of allowed choices against five fresh [save flows](../examples/save-flow). The script checks the outcome, step count, whether the browser reloaded and the exit code together:

| Control | Outcome | Steps | Reload | Exit |
| --- | --- | ---: | --- | ---: |
| Working | Pass | 2 | Yes | 0 |
| Branch | Pass | 3 | Yes | 0 |
| Transient save | Failure | 2 | Yes | 1 |
| Already saved | Unverified | 0 | No | 3 |
| Wrong item changed | Failure | 2 | No | 1 |

The script runs the CLI in a fresh private temporary directory and passes the checkout and config paths by absolute path. It accepts only regular artifact files of at most 1 MiB and rejects symbolic links in their paths. Each command runs in its own POSIX process group, with a 30-second deadline (100 seconds for the smoke run, 150 seconds per visual comparison). On completion, timeout, SIGINT or SIGTERM, the script stops processes still in the command's group before removing the temporary directory. Processes that deliberately leave the group are outside this cleanup. The script also closes its local servers and prints check summaries rather than raw evidence. Exit 0 means all checks passed; a failed or interrupted check exits 1.

## Troubleshooting and limits

- If checksum verification fails, stop and obtain the archive and manifest again from the official release. For a missing executable or version mismatch, check the install command and pass the absolute path to that project's `node_modules/.bin/agentic-ux`.
- If the app check cannot verify the interaction, confirm the local Playwright command installed Chromium's headless shell for the current user, any `PLAYWRIGHT_BROWSERS_PATH` matches the installation, the host has Chromium's system libraries, and loopback connections are available. The deliberately broken route must report an observed failure, not a browser or startup error.
- If the durable smoke fails, check that the release and suite versions match. A version 1 diagnosis cannot substitute for the required version 2 confirmation. An initial saved marker cannot prove that an exploration action caused a change.
- Use a writable `TMPDIR` outside the suite and consumer install directories. Report the failing check and exit code without including raw evidence.

This checks one release's installation and synthetic behavior. It does not evaluate real shopping flows, model quality, persona differences, or other engine versions. The [source conformance exercise](automation.md#engine-conformance) remains a separate v0.4.0 contract check.

The repository's local quickstart tests use a stand-in CLI. The [installed CLI job](automation.md#installed-cli) exercises the release archive in Chromium. Two clean builds of [engine commit `acc86c7`](https://github.com/KroderDev/agentic-ux/commit/acc86c7d528f57e8fe6252e036e46ca20edbca12) produced byte-identical archives with the digest above.
