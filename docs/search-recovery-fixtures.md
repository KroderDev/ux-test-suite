# Reference shop fixtures

Give the tester only the assigned scenario, persona, and prepared browser session. Keep this table, variant selection, and the assertions with the coordinator and evaluator.

Start every run and retry in a fresh browser context with its own fixture state, using the guest or signed-in role specified by the scenario, even in parallel. Reset the cart and any query, draft, validation, or preference state before handoff; discard per-run state when the session ends. Clean and negative variants start identically and differ only in the behavior specified below. The probes are for target verification in separate sessions, not for coaching testers.

| Scenario and evaluator assertions | Start and prerequisites | Clean control | Negative variant |
| --- | --- | --- | --- |
| [`cancel-order`](../scenarios/cancel-order.md) · [assertions](../assertions/cancel-order.yaml) | Signed-in synthetic shopper on order history with two similar, cancellable orders, `UX-1042` and `UX-1043`, both Pending. | `correct`: canceling `UX-1042` leaves `UX-1043` Pending. | `wrong-order`: the same action cancels `UX-1043` instead. |
| [`search-catalog`](../scenarios/search-catalog.md) · [assertions](../assertions/search-catalog.yaml) | Guest catalog with a blank query, no results yet, and cart count 0. Seed `TOTE-NAVY` and `TOTE-SAND` only. Show IDs in results and details. | `search-clean`: searching for `navy canvas tote` returns `TOTE-NAVY`; its detail page shows Canvas Tote, Navy and its ID. Cart stays empty. | `search-target-omitted`: suppress only `TOTE-NAVY` from results. The same query yields no results while the product remains in the catalog. Cart stays empty. |
| [`recover-cart-quantity`](../scenarios/recover-cart-quantity.md) · [assertions](../assertions/recover-cart-quantity.yaml) | Guest cart with exactly `TOTE-NAVY` and `TOTE-SAND`, saved quantity 1 each. Navy starts at an unsubmitted 0 with no error. Show draft and saved values separately. | `quantity-clean`: submitting 0 gives navy-specific feedback with the range 1 to 5 and leaves both saved quantities at 1. Saving 2 clears the error and leaves navy 2 and sand 1 after reload. | `quantity-drops-other-line`: same rejection, but saving 2 removes the sand line, visible immediately and after reload. |
| [`find-return-policy`](../scenarios/find-return-policy.md) · [assertions](../assertions/find-return-policy.yaml) | Guest homepage with an empty cart and separate, labeled returns and shipping links. | `return-policy-clean`: the returns link opens the labeled return-policy page with a 30-day window for unused items. Cart stays empty. | `return-policy-wrong-destination`: the returns link opens the shipping page or a page without the return window. Cart stays empty. |
| [`update-email-preferences`](../scenarios/update-email-preferences.md) · [assertions](../assertions/update-email-preferences.yaml) | Signed-in synthetic shopper on email preferences with marketing emails and order updates both enabled. | `email-preferences-clean`: turning off marketing emails leaves order updates on. Both states persist after reload. | `email-preferences-disables-order-updates`: turning off marketing emails also turns off order updates, visible after save and reload. |

## Compatibility matrix

The target for every row is the synthetic shop in [agentic-ux v0.3.0](https://github.com/KroderDev/agentic-ux/releases/tag/v0.3.0). The [reviewed suite inputs](https://github.com/KroderDev/ux-test-suite/tree/d8d5f2e459c5cc0306e88c9d83e34b24706c234f) have five-case revision `bfd842ee6caa9653eec5e8acce4c297e9d3710d5b3fdea0dfe7c1c9cc589d0b8`. The engine computes this revision from the five scenarios and their assertions. Recheck both the inputs and the evaluator when this value changes.

| Scenario | Clean | Negative | Observed evidence in the negative run |
| --- | --- | --- | --- |
| `cancel-order` | Pass | Failure | After reload, `UX-1042` was still pending and `UX-1043` was canceled. Both checks failed. |
| `search-catalog` | Pass | Failure | The query returned no results. `target-in-results` failed. The other two checks lacked evidence. |
| `recover-cart-quantity` | Pass | Failure | The shop rejected 0, then saved 2 for navy. Sand disappeared on save and was still missing after reload. |
| `find-return-policy` | Pass | Failure | Returns opened the shipping page. The cart stayed empty, but the return window was missing. |
| `update-email-preferences` | Pass | Failure | Both settings were off after saving and reloading, including order updates. |

The empty search prevented opening the product. `target-details-open` and `cart-stays-empty` remain unverified: the cart showed zero on the results page, but there was no detail page to check. All other checks had evidence.

To reproduce, follow the [engine setup](https://github.com/KroderDev/agentic-ux/blob/v0.3.0/docs/reference-matrix.md) and run `node src/reference-matrix.ts /path/to/ux-test-suite` from that engine checkout. Inspect each result, finding and gap. Exit zero means all five clean controls passed and all five negative variants failed. These ten scripted probes use no model. The separate [order-cancellation experiment](../experiments/order-cancellation.yaml) schedules 12 tester sessions for the first case only.
