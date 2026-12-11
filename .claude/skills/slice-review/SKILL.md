---
name: slice-review
description: Review a finished DocChat slice for bugs, rule breaks, reuse and refactors, and check its D-lines. Use after /slice-build, before starting the next slice.
argument-hint: "S<n>"
---

# Review slice $ARGUMENTS

1. Scope: run `git diff` against the commit before the slice (or the working tree if nothing is committed). Read docs/slices/$ARGUMENTS.md.
2. Correctness: run the `code-review` skill at medium on the diff (S6: high, over the whole repo).
3. Rules: check the diff line by line against .claude/rules/ (security, rag, testing). Any break counts as a finding.
4. Quality: run the `simplify` skill for reuse, duplication and simplification. Look for repeated code across slices, helpers that belong in packages/shared, and naming or structure drift from slice-build.
5. Gate: list each slice D-line as ✅ with evidence or ❌ with the reason.
6. Report findings ranked by severity. Fix only after the user says so, in a separate commit (`refactor(S<n>): …` / `fix(S<n>): …`).
7. Add review takeaways (a real bug caught, a rule that worked) to docs/AI_WORKFLOW.md under "Review catches".
