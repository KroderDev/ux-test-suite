# Contributing

Keep suite cases browser-observable, user-centered, and based on synthetic data. Follow [AGENTS.md](AGENTS.md) and the [draft suite format](skills/author-ux-scenarios/references/suite-format.md). Keep evaluator assertions withheld from tester materials, reset each run's fixtures independently, and preserve stable IDs and references.

Use the project contribution skills listed in [docs/skills.md](docs/skills.md), verifying their checksums with `sha256sum -c .agents/skills.sha256`. These project skills support repository work; `skills/author-ux-scenarios/` is the separately published authoring skill for drafting suite inputs.

For behavior or validation changes, use red-green-refactor. Keep solutions KISS and code, tests, and configuration comment-free. Document consequential decisions as sequentially numbered ADRs in `docs/adr/`; never rewrite an accepted ADR to reflect a new decision.

## Before requesting review

- [ ] Check every added or changed scenario, assertion, persona, and experiment against the format reference.
- [ ] Confirm data is synthetic, fixtures reset independently, IDs are stable, and all references resolve.
- [ ] Confirm withheld assertions are not included in tester materials.
- [ ] For behavior or validation changes, demonstrate the red-green-refactor cycle.
- [ ] With Node 24, run `npm ci --ignore-scripts --no-audit --no-fund`, `node --test` and `node scripts/validate.mjs`.
- [ ] Review `git diff --check` and the complete diff.
- [ ] Use a Conventional Commit-style PR title; PRs are squash-merged. See [repository automation](docs/automation.md) for release PR checks.
