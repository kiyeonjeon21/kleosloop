---
name: review
description: "Send the latest campaign's drafts through deterministic channel checks, an independent reviewer and an independent judge, revising only failing drafts, and package what passes. Use only when the user invokes /kleosloop:review."
argument-hint: '[--campaign ID] [--max-iterations N]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Run the quality loop on the campaign's latest drafts: deterministic channel checks, an independent review, an independent judge, and bounded revision of only the drafts that failed.
Drafts that pass go into the approved-content package. Nothing is published.

- PHASE: `review`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
