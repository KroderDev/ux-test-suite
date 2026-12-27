# Browser control benchmark v1

Evaluator only. The [plan](../benchmark/v1.json) pairs scripted defects with clean controls. Keep the plan, this protocol, assertions, fixture labels, recordings and scores out of tester prompts, tools and accessible files. This checkout utility is independent of the v1 authoring contract and does not involve research participants, models or inference. See [ADR 0005](adr/0005-evaluator-only-benchmark.md).

## Replay existing recordings

From this checkout with Node 24, pass **layout, keyboard, matrix** stdout JSON files in that order:

```sh
node scripts/benchmark.mjs "$private/layout.json" "$private/keyboard.json" "$private/matrix.json"
```

Replay uses Node built-ins and reads data only. Use regular UTF-8 files up to 1 MiB each. Exit 0 means a score was produced, including for incomplete coverage or incorrect detections. Exit 1 with a fixed diagnostic means no score: check file order, JSON, version, revisions, duplicate cases, supported conditions, measurement shapes and observation links. Do not replace broken records with passes. The scorer checks the evidence it consumes, not provenance or full engine schema conformance. The reports omit the engine commit: verify that separately at capture time. Compare only runs on the same pins and conditions.

## Capture and isolation

Use a clean trusted [agentic-ux v0.4.0 checkout](https://github.com/KroderDev/agentic-ux/tree/06d0e0fa2825a7c104b0540aa0ad215d00b34d90) built as in [engine conformance](automation.md#engine-conformance), with its locked Playwright Chromium headless shell installed (`pnpm exec playwright install --only-shell chromium` in the engine). From this suite root:

```sh
suite=$PWD
engine=/absolute/path/to/agentic-ux
node scripts/benchmark.mjs --isolation "$engine"
umask 077
private=$(mktemp -d)
node "$engine/src/layout.ts" > "$private/layout.json"
node "$engine/src/keyboard.ts" > "$private/keyboard.json"
(cd "$private" && node "$engine/src/reference-matrix.ts" "$suite" > matrix.json)
```

Isolation checks HEAD, package version and the five-case digest. It calls the built engine's `loadSuite(...).brief` for every scenario × persona on the checkout, a private catalog copy without the plan and the same copy with a marked plan and unique assertion canaries. The engine must accept both copies, assertion digests must change, brief fields stay allowlisted and all corresponding serialized briefs stay identical. The temporary copy is removed. This checks the brief boundary; the runner must still restrict file access.

Capture one independent batch at a time without diagnostics or credentials. Both in-memory observers use fresh offline browser contexts at 390×720 and 1280×720 CSS px; the matrix creates fresh synthetic shop sessions on loopback at engine defaults. Inspect exit statuses: the matrix may emit a usable report and exit nonzero on unexpected outcomes. Keep all raw files including `.runs` under the private directory; delete it after review. Never publish raw text, traces, paths, run IDs or credentials. Retain only bounded counts and stable identifiers.

## Matching and scoring

Each subject lists rules in observation order. The first condition is the clean baseline. Each subject/condition/rule gets one vote, including unaffected rules on defect fixtures. Variant labels select slots only. Engine summaries and verdicts do not override measured states.

| Subject | Clean observation | Seeded difference |
| --- | --- | --- |
| Layout | Root overflow ≤1 CSS px at final sample; supported score ≤0.01 | Delayed content shifts at both widths; final overflow only at 390. Sum entries without recent input, using the observer total beyond 16 entries. |
| Keyboard | Button and textbox named; target reached and Enter activation observed | Empty quantity name; focus remains on entry for four Tab then four Shift+Tab presses. Target remains named. |
| Cancel order | Both initially pending; after cancel and reload UX-1042 cancelled, UX-1043 pending | UX-1042 pending and UX-1043 cancelled, scored separately from linked reload evidence. |
| Recover cart quantity | Starting with one of each, zero rejected with range 1–5, navy two and sand one after correction and reload | Sand absent from the recognized saved cart at correction or reload. |

The matrix includes three additional scenarios outside the scoring denominator. For shop checks follow ordered action → observation → same-run evidence reference. Only recognized states count; an unknown cart suffix leaves the earlier observed rejection scoreable. Missing cases, unsupported shifts, inconclusive or unavailable probes, blockers and insufficient states are gaps. A broken link is malformed. No credit for guessed evidence.

Each metric is `[numerator, denominator]`; denominator zero means **undefined**, never 0% or 100%. These are pooled rule counts, not independent user samples.

- `precision`: matching detections (`hits`) / all detections, including `unexpected` alarms on expected negatives.
- `recall`: hits / all 10 seeded positive slots, including observed `misses` and positive gaps.
- `falsePositiveRate`: unexpected detections / covered expected negatives (at most 20). Each unexpected ID counts once, even in a mixed condition.
- `coverage`: observed slots / all 30 planned slots. Covered negatives without alarms are true negatives. A gap is neither an observed miss nor a true negative.

These controls test scoped observations in pinned Chromium. They cannot measure field CLS, device behavior, WCAG compliance, other keyboard routes or performance on arbitrary sites.

## Reference replay

One serial capture with [engine v0.4.0](https://github.com/KroderDev/agentic-ux/releases/tag/v0.4.0) and [catalog c5229b5](https://github.com/KroderDev/ux-test-suite/tree/c5229b5bfede493ce4d08f9722cb03fec18757a0) produced the following rule counts:

| Control | Detected / seeded | False alarms / covered negatives | Observed / planned |
| --- | ---: | ---: | ---: |
| Layout | 3/3 | 0/5 | 8/8 |
| Keyboard and names | 4/4 | 0/8 | 12/12 |
| Order cancellation | 2/2 | 0/2 | 4/4 |
| Quantity recovery | 1/1 | 0/5 | 6/6 |

Precision was 10/10, recall 10/10, false positives 0/20 and evidence coverage 30/30. Delayed content moved the target by 120 CSS px at both widths, but only the narrow case overflowed (110 CSS px). The keyboard defect held focus at entry for all eight moves at each width. No human review pairs were collected, so reviewer disagreement is undefined.

## Blinded disagreement protocol

Follow the [offline review guide](review.md) to generate the packets, distribute the rubric and join locked responses for calibration.

Before scoring, a custodian assigns random opaque IDs to all 30 slots and privately freezes the mapping and shuffled order. Give two independent reviewers identical packets containing only the rule, required observation window and allowlisted measurements or an empty window. Remove variants, expected answers, verdicts, findings, scores, original ordering and run identifiers. Keep the mapping for local replay only.

Each reviewer independently locks one choice per ID: problem, clean or insufficient, using the observable rules above. Count unequal choices (including insufficient versus either other choice) divided by all paired choices; report paired coverage over 30 and leave disagreement undefined without pairs. Preserve both initial decisions. Recheck differences together against the same window before revealing the key; record unresolved decisions as insufficient for review, never silently change automated scores. Publish only aggregate counts. No reviewer results are assumed.
