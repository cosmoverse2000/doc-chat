---
name: slice-plan
description: Plan one DocChat slice (S1–S6). Use at the start of a slice, before any code. Writes the slice plan and waits for approval.
argument-hint: "S<n> [mode A|B]"
---

# Plan slice $ARGUMENTS

1. Read CLAUDE.md, docs/PROGRESS.md, docs/PLAN.md (slice line, quotes table, Verified API notes, D-list) and the .claude/rules/ files.
2. Map what exists: list the files and dirs relevant to this slice (use Glob/Grep, not full reads). Note what can be reused.
3. Requirement trace: which user quotes from docs/BRIEF.md and which D-lines this slice serves.
4. Check every library API that the Verified notes don't cover with Context7. Add new findings to the Verified notes.
5. Write `docs/slices/S<n>.md` and keep it under 60 lines:
   - Goal (1 line) · Serves (quotes and D-lines)
   - Files to create or change (path + one-line purpose), following the structure in slice-build
   - Steps in order, with **TDD** marked on steps that touch isolation, versioning, delete, chunking, retrieval threshold or citation validation
   - Tests to add · Risks / open questions
   - Done when: S<n>-D1…Dn (fixed; never reworded later, only ticked with evidence)
6. Log any new choice in docs/DECISIONS.md.
7. Mode A (default): show the plan summary and STOP for "go". Mode B: continue straight into /slice-build.
