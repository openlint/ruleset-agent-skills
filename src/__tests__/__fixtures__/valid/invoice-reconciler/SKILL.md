---
name: invoice-reconciler
description: Reconciles supplier invoices against purchase orders and flags mismatches. Use when the user asks to match invoices, check a bill against a PO, or explain why a payment is on hold.
license: Apache-2.0
compatibility: Needs Python 3.11 and network access to the accounting API.
metadata:
  author: example
  version: "1.0"
allowed-tools: Bash(python:*) Read
---

# Invoice reconciler

1. Load the invoice and its purchase order.
2. Compare line items; see [matching rules](references/matching.md).
3. Report each mismatch with the amount and the line.

Read the API key from `ACCOUNTING_API_KEY`; never write it into a file.
