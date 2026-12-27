---
version: 1
id: recover-cart-quantity
---
# Fix a cart quantity

## Objective

You're trying to save a quantity change for the navy Canvas Tote, but you entered a bad value. Find out why the shop won't accept it and leave your cart with two navy Canvas Totes. Keep the other item as it was.

## Starting point

Begin on the cart page as a guest, with an unsaved quantity change already entered for the navy Canvas Tote.

## Preconditions

- The synthetic cart starts with one navy Canvas Tote and one sand Canvas Tote saved. The navy quantity has an invalid, unsubmitted draft of 0.
- Each run gets a new guest browser session with a fresh copy of the cart and the same draft, including when runs overlap.

## Constraints

Use the shop's browser interface. Change only the navy tote quantity and leave the cart ready for later shopping.
