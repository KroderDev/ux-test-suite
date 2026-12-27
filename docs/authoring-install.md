# Install and update `author-ux-scenarios`

The package is the repository-authored [`skills/author-ux-scenarios/`](../skills/author-ux-scenarios/) subtree of [KroderDev/ux-test-suite](https://github.com/KroderDev/ux-test-suite), as described in [ADR 0001](adr/0001-separate-suite-and-authoring-skill.md). The reading-list example is invented for this package. Do not copy the source repository's `.agents/skills/`: those are separate [development instructions](skills.md). The repository does not declare an open-source license; this guide grants no license.

## Review and install

1. Use a local checkout of the source repository. Select and review the exact commit that contains the package you want, including the worked example. If you start from a release tag, resolve it to the full commit SHA and use that SHA below, not a branch or tag. Check the repository owner and revision against the reviewed source. Record the repository URL, full commit SHA, subtree path and subtree object ID in the consuming project's provenance notes. The engine pin below identifies the validator, not the source of the skill.

   ```sh
   source=/absolute/path/to/ux-test-suite
   revision=REPLACE_WITH_REVIEWED_FULL_COMMIT_SHA
   skill_path=skills/author-ux-scenarios

   git -C "$source" rev-parse --verify "$revision^{commit}"
   git -C "$source" rev-parse "$revision:$skill_path"
   git -C "$source" ls-tree -r "$revision" -- "$skill_path"
   ```

2. Check that the resolved commit matches your recorded SHA. Review every file at that commit before enabling the skill. Expect only regular, non-executable UTF-8 Markdown and YAML: `SKILL.md`, `references/suite-format.md`, and the [worked example](../skills/author-ux-scenarios/examples/reading-list/README.md) with its four inputs. Reject symlinks, unexpected files, links to material outside the package, or instructions to install software or access secrets. Export only the reviewed subtree to a fresh staging folder so local edits cannot enter the installation:

   ```sh
   staging=$(mktemp -d)
   git -C "$source" archive "$revision" "$skill_path" > "$staging/authoring.tar"
   tar -xf "$staging/authoring.tar" -C "$staging"
   ```

3. Copy just the extracted `author-ux-scenarios` directory to your agent's project-local skill location, for example `<project>/.agents/skills/author-ux-scenarios/`. Preserve the directory structure and check that the agent discovers the installed `SKILL.md` and resolves the bundled format and example links. The temporary archive can be discarded; there is no installer to run and no runtime dependency for authoring.
4. In the project, use the installed skill to create a draft from its worked example. Keep the suite root, installed skill, and fixture checklist with the author/coordinator. At execution the tester gets only the assigned brief and prepared browser; the evaluator gets the assertions and collected evidence.

## Update

Resolve the candidate release to a full SHA and inspect its entire subtree diff, for example `git diff "$old_revision" "$new_revision" -- skills/author-ux-scenarios` in the source checkout. Repeat the inventory, content and compatibility review, then stage a fresh export. Replace the old installed directory as a unit, rather than merging files into it. Confirm that the agent discovers the replacement and that the example still validates on the intended engine. Record the new SHA and subtree object ID together so the previous version remains recoverable.

## Verified compatibility

The package targets **draft suite format v1**. The standalone exercise checks the installed package in an empty temporary project outside the source checkout using Node.js 24. With the explicit built engine path, it calls the real validation and planning CLI, checks that mutating evaluator-only content leaves the tester brief unchanged, and expects rejection of a broken scenario reference. CI runs that mode offline against [agentic-ux v0.4.0 at `06d0e0fa2825a7c104b0540aa0ad215d00b34d90`](https://github.com/KroderDev/agentic-ux/tree/06d0e0fa2825a7c104b0540aa0ad215d00b34d90). See [engine conformance](automation.md#engine-conformance) for the commands. Other versions are unverified. This checks the authored documents and brief boundary; it does not provision a reading app or run a browser or model.
