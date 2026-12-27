# Quickstart: exercise the installed CLI

Use Node 24 on a POSIX system with Chromium's operating-system dependencies. You need a trusted checkout of this suite and the official `agentic-ux-0.7.0.tgz` and `SHA256SUMS` assets from the [agentic-ux v0.7.0 release](https://github.com/KroderDev/agentic-ux/releases/tag/v0.7.0).

## Install in an empty project

Start in an empty directory outside both checkouts. Download the two release assets into that directory under their original names, then run:

```sh
node --version
digest=421bb410152a463f897a5df2badf822b00938cacb1e61c2002e20840e8bf8346
printf '%s  %s\n' "$digest" agentic-ux-0.7.0.tgz > release-check.sha256 &&
  cmp release-check.sha256 SHA256SUMS &&
  sha256sum --check --strict release-check.sha256
```

Continue only if Node reports `v24.x` and the archive reports `OK`. The commands compare the release manifest with the digest pinned in this checkout, then verify the archive using GNU `sha256sum`.

```sh
npm init -y
npm install --ignore-scripts --no-audit --no-fund ./agentic-ux-0.7.0.tgz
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

The exercise also starts the [loopback reading-list demo](local-app.md) and calls `app` with the working, broken and working configs in that order. It expects pass (exit 0), an observed postcondition failure (exit 1), and pass (exit 0) again. All three must have observed the starting condition, activation and the postcondition check. An unverified result does not count as the expected failure.

The script runs the CLI in a fresh private temporary directory and passes the checkout and config paths by absolute path. It accepts only regular artifact files of at most 1 MiB and rejects symbolic links in their paths. Each command runs in its own POSIX process group, with a 30-second deadline (100 seconds for the smoke run). On completion, timeout, SIGINT or SIGTERM, the script stops processes still in the command's group before removing the temporary directory. Processes that deliberately leave the group are outside this cleanup. The script also closes its local server and prints check summaries rather than raw evidence. Exit 0 means all checks passed; a failed or interrupted check exits 1.

## Troubleshooting and limits

- If checksum verification fails, stop and obtain the archive and manifest again from the official release. For a missing executable or version mismatch, check the install command and pass the absolute path to that project's `node_modules/.bin/agentic-ux`.
- If the app check cannot verify the interaction, confirm the local Playwright command installed Chromium's headless shell for the current user, any `PLAYWRIGHT_BROWSERS_PATH` matches the installation, the host has Chromium's system libraries, and loopback connections are available. The deliberately broken route must report an observed failure, not a browser or startup error.
- Use a writable `TMPDIR` outside the suite and consumer install directories. Report the failing check and exit code without including raw evidence.

This checks one release's installation and synthetic behavior. It does not evaluate real shopping flows, model quality, persona differences, or other engine versions. The [source conformance exercise](automation.md#engine-conformance) remains a separate v0.4.0 contract check.

The repository's local quickstart tests use a stand-in CLI. The [installed CLI job](automation.md#installed-cli) exercises the release archive in Chromium. Two clean builds of [engine commit `91d9619`](https://github.com/KroderDev/agentic-ux/commit/91d96196b4957615e64655306fe7fac7d9d40f32) produced byte-identical archives with the digest above.
