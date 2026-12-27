# Study keyboard navigation at two viewport widths

Personas describe the shopper's knowledge, expectations, and behavior. Keyboard modality, viewport, and device settings describe the session. Record those conditions in the study protocol and run notes outside the declared [v1 suite inputs](../skills/author-ux-scenarios/references/suite-format.md). Before adding machine-readable fields, write a new numbered ADR and coordinate the engine schema, validation, examples, and authoring guidance as described in [ADR 0002](adr/0002-evolve-suite-contract-compatibly.md).

## Plan the comparison

Use the same [cancel-order task](../scenarios/cancel-order.md) and [first-time shopper persona](../personas/novice-shopper.md) in both conditions. Ask whether the shopper can cancel the intended order using only the keyboard, and what friction appears when only viewport width changes.

| Condition | Browser viewport (CSS pixels) | Input |
| --- | --- | --- |
| Wide | 1280 × 720 | Keyboard only |
| Narrow | 390 × 720 | Keyboard only |

Keep the suite revision, app build, browser and OS, zoom, device settings, model configuration, and per-run budget fixed (for example, 20 steps and 180 seconds). Plan two repetitions per condition, alternating which condition goes first across the two pairs. For each run, start a fresh browser session on signed-in order history with the same initial focus setup and a fresh, isolated copy of the two Pending synthetic orders. Share no account state or run history, even between parallel runs. Give the tester the same task and persona each time; keep the [assertions](../assertions/cancel-order.yaml) with the evaluator.

## Check the setup before running

This is a study design. The pinned engine v0.1.0 validates and plans only; it does not execute these conditions. An execution adapter must be able to set and verify the fixed viewport, send browser key input (such as Tab, Shift+Tab, Enter, Space, and Escape), enforce keyboard-only interaction, and capture key actions, focus behavior, and visible outcomes. Do not bypass keyboard navigation with pointer or touch actions, direct focus changes, or scripted activation. If the adapter cannot enforce or verify a condition, report it as unsupported and name the missing capability. Do not substitute clicks or count it as an application failure.

## Compare the evidence

Per condition, report visible focus order and indicators, any unreachable controls or focus traps encountered, and the final status of both orders. Apply the same assertions in both conditions. Missing evidence leaves a check unverified; record missing starting fixtures and runner faults separately from observed UX failures.

This comparison can show what happened on this task in the tested browser at those widths. A narrow viewport does not simulate a physical phone, touch input, mobile browser or OS behavior, or assistive technology such as a screen reader. The study does not establish how people using those setups would fare or certify accessibility.
