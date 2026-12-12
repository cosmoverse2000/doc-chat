---
name: plan-change
description: Plan any DocChat feature or bug fix before touching code. Use at the start of every change; writes the plan in chat and waits for approval.
argument-hint: "<what to build or fix>"
---

# Plan: $ARGUMENTS

1. Read AGENTS.md, .claude/rules/ and docs/DECISIONS.md (plus docs/HLD.md and docs/LLD.md for the area).
2. Map what exists: list the files and dirs involved (Glob/Grep, not full reads). Note what can be reused.
3. Bug: reproduce it and find the root cause first (superpowers:systematic-debugging). Do not plan a fix for a guess.
4. Check every library API not already used in the code with Context7 (or the official docs).
5. Write the plan in chat, under 40 lines:
   - Goal (1 line) · Rules it touches (security, rag, testing, structure)
   - Files to create or change (path + one-line purpose)
   - Steps in order, with **TDD** marked on steps that touch isolation, versioning, delete, chunking, retrieval threshold or citation validation
   - Tests to add · Risks / open questions
   - Done when: D1…Dn (fixed; never reworded later, only ticked with evidence; a new need is a new line marked `added: why`)
6. Log any new design choice in docs/DECISIONS.md.
7. STOP and wait for "go".
