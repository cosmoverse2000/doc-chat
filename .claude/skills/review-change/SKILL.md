---
name: review-change
description: Review a finished DocChat change (feature or bug fix) for bugs, rule breaks and reuse, and check its D-lines. Use after build-change and the user's commit.
argument-hint: "<name of the plan>"
---

# Review: $ARGUMENTS

1. Scope: `git diff` against the commit before the change (or the working tree if uncommitted). Re-read the approved plan.
2. Correctness: run the `code-review` skill at medium on the diff.
3. Rules: check the diff line by line against .claude/rules/ (security, rag, testing, structure). Any break is a finding.
4. Quality: run the `simplify` skill for reuse, duplication and simplification. Look for helpers that belong in packages/shared and structure drift.
5. Producers and consumers: for any changed shared schema or API shape, read every place that produces and consumes it.
6. Gate: list each D-line as done with evidence, or not done with the reason.
7. Report findings ranked by severity. Fix only after the user says so, in a separate commit.
