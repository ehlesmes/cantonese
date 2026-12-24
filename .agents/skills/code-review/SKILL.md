---
name: code-review
description: >-
  Review a commit, diff, or PR using a 4-step empirically validated workflow
  with a dedicated code-reviewer subagent. Use when the user asks for a code
  review of commits, diffs, or branches.
---

# Code Review

Run this review in a `code-reviewer` subagent (define it with
`enable_write_tools: true` if not already defined in this conversation, using the
steps and validation rules below).

## Steps

1. **Problem & scope** — Look at the commit and see what problem it's trying to
   solve. Validate the problem is real and well scoped.
2. **Approach & design** — See if the approach (design / high level) is
   appropriate, or if there's a better approach.
3. **Implementation** — Look at the code: does it implement the idea correctly
   and elegantly? Could it be implemented better?
4. **Readability & craft** — Look at readability, idiomatic code, and best
   practices.

## Empirical Validation

- Validate each step (problems and suggested alternatives) by running actual
  code when possible—running tests or writing missing tests—not just abstractly
  reasoning over code.
- Clean up any temporary probe files or edits made during validation before
  reporting back, unless asked to keep them.
- Every final issue and suggestion must be empirically validated, or explicitly
  called out as **unvalidated** if validation is not possible.
