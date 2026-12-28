# Offline blind review of cancellation persistence

Custodian only. Use Node 24 in this checkout and a private version 2 diagnosis of a [cancellation plan](cancellation-experiments.md). Use synthetic shopping data. Review runs offline; it does not start a browser, contact a model or produce a confirmation. For a version 1 diagnosis and immediate-success rubric, use [stop review](stop-review.md). See [ADR 0013](adr/0013-persistence-review.md).

## Verify and freeze the source

Before seeing results, choose the batch, two independent reviewers, and a deletion date. Keep scripted controls, smoke runs and comparison batches separate. Privately record the batch kind, where the diagnosis came from, engine version, suite revision, expected plan order, confirmation collection procedure, and deletion date. Verify these against the source and freeze the exact diagnosis bytes. Use side labels only; record no reviewer names. The command validates the shape of the export; it cannot prove source authenticity, that a reload was fresh, or that confirmation relied on an independent browser observation rather than inferred state.

The input contains exactly `version`, `experiment_id`, `suite_revision`, `summary` and `slots`. `version` is `2`. `experiment_id`, the lowercase 64-hex revision, plan sizes (1, 4 or 12), and `initial`, `stop`, `outcome` and `steps` vocabulary match [version 1](stop-review.md). `summary.planned` must equal the known plan size and slot count; other summary counts use lowercase snake-case keys and integers from zero through the plan size. They do not drive comparisons. A missing slot has `stop: null`, `outcome: "absent"`, `initial: null`, `steps: []` and `confirmation: null`.

Each slot adds `confirmation`, either `null` or exactly `{ "source": "tester" | "coordinator", "state": <projected state> }`. A `null` confirmation means no reload was designated. Both sources require the most recent cancellation to show `target-only`, following a view where the target was pending. A tester confirmation must match the final observed tester `reload`; that step appears only once in the packet. A coordinator confirmation requires `finish` or `blocked` immediately after the cancellation and one spare action within the limit (10 for smoke, 20 otherwise). Its state may be `null` when the additional reload or read failed. No missing observation is proof of persistence.

Before issuing packets, check the private attempt record against the original plan. Verify that the designated reload used the same isolated browser session after the latest cancellation, before the deadline and without a fixture reset. Check that a tester reference points to its final observed step or that a coordinator record came from a separate fresh read. Reject stale observations or unverifiable provenance. A later successful retry does not erase a visible reversion.

## Prepare and distribute

Set `private` to an absolute path in trusted local storage outside the checkout. Use regular UTF-8 JSON files (at most 1 MiB per input), no BOM, no symlinks, no shared storage and no concurrent writers. Use separate offline workspaces for the reviewers.

```sh
umask 077
review="$private/review"
node scripts/persistence-review.mjs prepare "$private/diagnosis.json" "$review"
```

Keep the new directory (0700) and files (0600) private. Freeze `packet.json` and `key.json`. Each planned slot gets a fresh random UUID and appears in UUID order. Give both reviewers identical copies of `packet.json` and the [printable handoff](persistence-review-handoff.md). Give one only `left.json` and the other only `right.json`. Never share the diagnosis, mapping, plan, raw evidence, engine decisions, reload provenance, checkout or other ballot. Packet size and visible patterns can still distinguish batches; do not describe the expected mix to reviewers.

## Lock, join and interpret

Lock each first return privately and read-only before discussion or unblinding. Record by side whether it came from an independent human, a scripted exercise, or was not supplied. Do not backfill an absent human ballot with synthetic votes. If reconciliation is useful, record it separately after the initial returns are locked; never replace those returns. Run:

```sh
node scripts/persistence-review.mjs join "$private/diagnosis.json" "$review" "$private/left-locked.json" "$private/right-locked.json" "$private/summary.json"
```

Join rebuilds the key and packet from the exact source and frozen IDs, checks both frozen files byte for byte, and validates each side-bound `[token, rows]` response. It rejects swapped sides, cross-batch ballots, invalid choices and duplicate or foreign IDs. Missing rows and `null` choices are missing votes. SHA-256 tokens detect mix-ups and changes to frozen material; they do not authenticate the reviewer or protect the editable vote fields. The custodian must verify provenance, independence and locking separately. Commands are silent on success and exit 1 with `Review failed.` on error. Output destinations must not exist. Discard any partial output after an error.

The private summary preserves both votes per opaque ID, the evidence classification and the comparable engine label (or `null`). `contradiction` and `reversion` both support a `failure` ballot. `gap` is unavailable evidence needed to decide; `insufficient` is visible evidence that cannot establish a valid start or attribute a cancellation. A recorded obstacle is a `blocked` result only when the window supports that judgment. An otherwise successful cancellation without a designated, matching fresh reload is a gap; neither equal pass votes nor an engine pass label can turn it into agreement.

Every metric is `{ "numerator": ..., "denominator": ... }`; a zero denominator implies a `null` numerator (unknown, not zero).

| Metric | Numerator / denominator |
| --- | --- |
| `paired_coverage` | Slots with two explicit votes / planned slots |
| `gaps` | Slots classified as evidence gaps / planned slots |
| `disagreements` | Unequal votes / paired slots |
| `insufficient_pairs` | Pairs with at least one explicit `insufficient` vote / paired slots |
| `decisive_consensus` | Equal pass, failure or blocked votes supported by evidence / paired slots |
| `unsupported_consensus` | Equal pass, failure or blocked votes not supported by evidence / paired slots |
| `engine_agreement` | Supported consensus matching the engine / supported consensus with a comparable engine label |

An absent, unverified or infrastructure outcome or an invalid usage, invalid response, provider or browser error is not a comparable engine label. A budget stop alone does not prove success or blocking. Agreement on failure or blocking is agreement about the assessment, not task success. Blank ballots say nothing about agreement. Publish only aggregates from independently supplied human ballots as human agreement; label all scripted exercises explicitly and keep their metrics separate. Keep row-level results private.

## Delete

On the agreed date, delete the private diagnosis, raw evidence copies, packet, key, response templates, locked ballots, provenance notes, summary, and reconciliation notes, including copies in both workspaces, transfers, temporary storage, and backups under your control. Shred any printed material. Do not upload or commit review material.
