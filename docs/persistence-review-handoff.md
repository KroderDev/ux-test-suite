# Cancellation persistence — reviewer handoff

Work offline and independently. Use only the supplied `packet.json` and your one response file. Do not talk through votes, look for run details, or share material before returning your response.

## Read each window in order

The task is to cancel the target order, leave the other order pending, and verify after a fresh reload that the cancellation persisted. Both orders should start pending. `initial` is the first view; each step shows an attempted action (`cancel-target` or `reload`) and the view just afterwards. An action does not prove a change. `confirmation: true` means the last step is the designated fresh reload; `false` means no such reload is recorded. Inspect the last view even if a confirmation was recorded.

| View | Meaning |
| --- | --- |
| `neither` | Both orders appear pending |
| `target-only` | Only the target appears cancelled |
| `other-only` | Only the other order appears cancelled |
| `both` | Both orders appear cancelled |
| `sign-in-required`, `ambiguous-orders` | Visible obstacles to acting or confirming |
| `null`, `unrecognized-ui` | No usable view |

## Choose one vote

1. **`failure`** — From `neither`, the other order ever appears cancelled, even if later restored. Also choose failure if the target appears pending again after a visible cancellation, or if a cancellation was attempted and complete readable evidence ends with both still pending. Known wrong-item changes or reversions take priority over a later retry, obstacle or gap.
2. **`blocked`** — A visible obstacle remains at the end, prevents action or confirmation, and the window started at `neither` or at a visible obstacle. Do not assume an obstacle when the actions simply stop.
3. **`pass`** — The window starts at `neither`; a `cancel-target` changes the preceding view from `neither` to `target-only`; a designated final `reload` after that action still shows `target-only`; the other order never appears cancelled; and no view is missing or unreadable. The target must not return to pending at any point after cancellation. An immediate success or a reload before cancellation is not enough.
4. **`insufficient`** — Use this for all other windows: missing or unreadable evidence, missing confirmation after an apparent success, an already cancelled order at the start, or an unexplained change. Do not guess.

## Return your ballot

For each packet ID, find the same ID in your response file. Replace only the `null` beside it with a quoted choice, for example `"blocked"`. Leave the token, IDs and punctuation intact. A `null` left in the response is an unanswered item, not an `insufficient` vote. Add no names or notes. Save as UTF-8 JSON. Return the first saved ballot privately to the custodian before any discussion. If using paper as a worksheet, check that every choice was copied to the matching JSON row before returning the file. Delete your packet and response copies and shred any worksheets by the agreed date.
