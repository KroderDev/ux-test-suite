---
version: 1
id: update-email-preferences
---
# Change marketing email preferences

## Objective

Turn off marketing emails while continuing to receive order updates.

## Starting point

Begin on the signed-in test shopper's email preferences page.

## Preconditions

- The isolated synthetic shopper starts with marketing emails and order updates enabled.
- Each run gets a fresh signed-in browser session and independently reset preference state, including when runs overlap.

## Constraints

Use the shop's browser interface. Change only the marketing email preference and leave order updates enabled.
