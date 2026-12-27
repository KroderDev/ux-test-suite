# Offline blinded review

Custodian only. Use Node 24 in this checkout and the three synthetic captures from [the benchmark protocol](benchmark.md#capture-and-isolation). The review tool needs no engine, browser, model or network. Keep the checkout, evidence and all review files away from testers. See [ADR 0006](adr/0006-blinded-review.md).

## Prepare before scoring

Predeclare independent batches, reviewers and a deletion date. Use one trusted private local directory per capture outside the checkout. Set `private` to its absolute path. It must contain `layout.json`, `keyboard.json` and `matrix.json`. Use regular UTF-8 JSON files up to 1 MiB each, no symlinks, concurrent writers or shared storage. Use a distinct positive safe integer for each batch; copying or relabelling a capture does not make a repeat.

```sh
umask 077
review="$private/review"
node scripts/review.mjs prepare 1 "$private" "$review"
```

The command validates the captures and creates a new private directory (0700, files 0600). Freeze its contents and the original captures. Keep `key.json` strictly custodian-only: it holds the batch, capture digest and private mapping. Random UUIDs sorted by value shuffle all 30 windows, including gaps. Give both reviewers identical copies of `packet.json` and **only the rubric below**. Separately give one reviewer a copy of `left.json` and the other a copy of `right.json`. Use separate offline workspaces with no access to each other, the checkout, key, raw inputs or results. Do not identify reviewers in files.

## Reviewer rubric — copy this section only

Work independently. Read `packet.json` in order. Match each `id` to the same ID in your response file. In a local plain-text editor replace the `null` beside that ID with exactly one quoted choice: `"problem"`, `"clean"` or `"insufficient"`. Leave the leading token, IDs and punctuation intact. Save as UTF-8 JSON. Do not add notes. Lock and return your original file privately before discussing any window.

Use only that window. Mark `"clean"` for the observation described below, `"problem"` for an observed contradiction, and `"insufficient"` for a null window, ambiguity or too little evidence. A blank response (`null`) is a missing vote. Never guess from another window.

| Rule | What to look for |
| --- | --- |
| Root overflow | Final `overflowPx` is at most 1 CSS pixel. |
| Shift total | `shiftTotal` excluding recent input is at most 0.01. |
| Button or textbox name | The inspected control has an accessible name (`named` is true). Judge each separately. |
| Focus and Enter | Starting at entry, `focus` lists destinations after up to four Tab then four Shift+Tab presses. Reaching `target` with `enterActivated` true is clean. Staying on `entry` for all eight moves is a problem. Other incomplete routes are insufficient. |
| Selected order | From pending, cancelling the selected order leaves it cancelled after reload. |
| Other order | From pending, the other order stays pending after reload. |
| Zero submission | Submitting zero shows the 1–5 range message (`rangeMessage` is true). |
| Edited line | Starting at one, correcting to two shows two both when saved and after reload. |
| Other line | Starting at one, it stays at one both when saved and after reload. `"absent"` means the line is missing in an observed cart. |

## Join locked responses

Preserve both initial returns read-only as `left-locked.json` and `right-locked.json` in the private capture directory. Before revealing the key, recheck differences together against the same packet. Record reconciliation separately and mark unresolved differences insufficient there. Never edit the initial votes or automated results.

```sh
node scripts/review.mjs join "$private" "$review" "$private/left-locked.json" "$private/right-locked.json" "$private/batch.json"
node "$calibration/src/calibration.ts" "$private/batch.json"
```

Set `calibration` to a reviewed local **agentic-ux v0.5.0** checkout for the second command. Join rebuilds the key and packet from the captures and frozen IDs. Each response is `[token, rows]`, with a separate SHA-256 token over the key, packet and assigned side. Each row is `[id, choice]`. Duplicate or foreign IDs, malformed choices, swapped or reused sides, mismatched captures and altered packets fail. Both commands in `review.mjs` are silent on success and exit 1 with a fixed diagnostic on failure. They refuse existing output destinations. Discard any partial output after a failure.

The compact private export contains `batch`, the unmodified `score` and `reviews` triples `[slot, left, right]`. Missing rows and null votes omit the pair; explicit insufficient choices count. Two blank templates give zero pairs. Count unequal initial choices over paired votes, paired votes over 30, and leave disagreement undefined without pairs. Evidence gaps stay gaps even with two votes. Calibration compares automation only with observed, agreed, decisive pairs. Unknown costs remain omitted.

Tokens catch accidental mix-ups, not deliberate forgery. They cannot prove capture provenance, what a reviewer saw, independent locking or human authorship. Verify revisions and custody separately. Keep synthetic exercises separate and label them synthetic, never as human agreement. No human results are assumed. Do not upload files. Report only aggregate counts; delete all copies, responses, keys, captures and exports after review according to the retention plan.

## Reference replay with blank responses

We prepared and joined three independent Chromium capture sets from the v0.4.0 browser controls, with 30 windows per set. We left both response files blank and ran the [calibration command](https://github.com/KroderDev/agentic-ux/blob/v0.5.0/docs/calibration.md) on the three exports. The automated scores matched the original scores: 30/30 precision, 30/30 recall, 0/60 false positives and 90/90 evidence coverage. Paired reviewer coverage was 0/90. Reviewer disagreement and agreement with humans are unknown. This replay checks that unanswered ballots preserve evidence and scores without creating votes.
