---
version: 1
id: cancel-order
---
# Cancel the correct order

## Objective

You changed your mind about order UX-1042. Cancel it and make sure the shop shows it as canceled. Keep your other orders unchanged.

## Starting point

Begin on the account's order history page with the test customer already signed in.

## Preconditions

- The isolated test account has two synthetic, cancellable orders, UX-1042 and UX-1043, with similar item descriptions. Both start with a Pending status.
- The test environment creates a fresh copy of both orders for every run.

## Constraints

- Use the shop's browser interface.
- Updates are limited to order UX-1042. You may view the other order while identifying the correct one.
