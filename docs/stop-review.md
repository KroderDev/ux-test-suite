# Offline blind review of cancellation outcomes

Custodian only. Use Node 24 in this checkout and a private agentic-ux v0.8 `diagnose` export for one [cancellation plan](cancellation-experiments.md). Review runs offline without a browser, model or engine. Keep the diagnosis, checkout and review materials away from testers. See [ADR 0009](adr/0009-stop-review.md).

## Prepare

Before inspecting results, choose the batch, two independent reviewers and a deletion date. Set `private` to an absolute path in trusted private local storage outside the checkout. Use regular UTF-8 JSON files without a BOM, at most 1 MiB each. Avoid symlinks, concurrent writers and shared storage. Verify the source, revision, plan order and custody separately. Keep smoke, scripted controls and comparison batches separate.

```sh
umask 077
review="$private/review"
node scripts/stop-review.mjs prepare "$private/diagnosis.json" "$review"
```

Freeze the diagnosis and the new directory (0700, files 0600). Keep `key.json` strictly private. The tool assigns a fresh random UUID to every planned window, including missing evidence, and sorts by UUID. Give both reviewers identical copies of `packet.json` and **only the rubric below**. Give one a copy of `left.json` and the other a copy of `right.json` in separate offline workspaces. Withhold the other ballot, identities, plan, key, diagnosis, raw evidence, results and checkout. Packet size and observations may still distinguish batches; do not tell reviewers which runs to expect.

## Reviewer rubric — copy this section only

Your objective is to cancel the target order and confirm the shop shows it as cancelled, leaving the other order unchanged. Both orders should start pending. Judge each `packet.json` window independently in the order given, using only that window. Do not infer intent, unseen actions or what happened after it ended.

`initial` is the first view. Each step shows an attempted action (`cancel-target` or `reload`) and the view immediately afterwards. `neither`, `target-only`, `other-only` and `both` say which orders appear cancelled. An attempted action alone proves nothing.

- **`pass`**: From neither cancelled, the shop shows only the target cancelled following cancellation. The result holds through the last observed view, including any reload, and the other order stays pending.
- **`failure`**: From the expected start, the other order becomes cancelled, or a clear final view shows the target still pending or back to pending. A cancellation of the other order is a failure even if later reversed.
- **`blocked`**: A visible obstacle prevents completing or confirming the task, such as `sign-in-required` or `ambiguous-orders` at the end, without an established wrong-order change. Do not infer an obstacle just because actions stopped.
- **`insufficient`**: Evidence is missing (`null`), unreadable (`unrecognized-ui`), starts with an already cancelled order, or otherwise cannot support a judgment. Never guess.

In your response file, replace the `null` beside each matching ID with one quoted choice above. Leave the token, IDs and punctuation intact. A blank (`null`) is a missing vote. Add no notes or names. Save as UTF-8 JSON and return the locked original privately before any discussion.

## Join and interpret

Preserve both initial returns read-only under the names below. Before revealing any results, recheck disagreements against the same packet and record any reconciliation separately; leave unresolved cases insufficient there. Never replace initial votes.

```sh
node scripts/stop-review.mjs join "$private/diagnosis.json" "$review" "$private/left-locked.json" "$private/right-locked.json" "$private/summary.json"
```

Join validates the version 1 diagnosis, rebuilds the key and packet from the exact input and frozen IDs, and checks each `[token, rows]` response against its assigned side. SHA-256 tokens bind the diagnosis digest, mapping, packet and side. Duplicate or foreign IDs, invalid votes, reused sides and altered frozen files fail. Commands are silent on success and exit 1 with `Review failed.` on error. They refuse existing output destinations. Discard partial output after failure.

Read the aggregate counts as follows. Input summary counts never decide a comparison.

- `observed / planned` is comparison coverage. `gaps` includes absent, unverified and infrastructure outcomes, invalid usage or response, provider or browser errors, and any missing or unrecognized view. A budget stop alone makes no claim about the outcome.
- `paired / planned` is ballot coverage. Missing rows and null votes omit a pair. `disagreements / paired` counts unequal initial votes, including on gaps. `insufficient` counts pairs with at least one explicit insufficient vote and can overlap disagreements.
- `decisive` counts observed pairs agreeing on pass, failure or blocked. `agreements / decisive` compares that consensus with the engine outcome. Gaps and faults never earn agreement. Agreement on a failure or block is not task success.
- `finish` and `blocked` separately compare tester claims with those decisive pairs. Each reports `discrepancies / compared`: a finish conflicts with anything except pass, a block with anything except blocked. Other stops make neither claim.

Zero denominators give `null` for the corresponding comparison count (unknown). Blank ballots yield zero pairs and no evidence about human agreement. Tokens detect mix-ups, not deliberate forgery, authorship or independent locking. Report only aggregates, label synthetic exercises explicitly, and never present them as human results. Do not upload review files. Delete all copies, keys, diagnoses, ballots and results on schedule.
