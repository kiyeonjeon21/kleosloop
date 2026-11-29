---
name: init
description: "Build the product, brand and audience context for marketing from this repository (or from what the user says) and store it in .kleosloop/. Use only when the user invokes /kleosloop:init."
argument-hint: '"[what the product is for, goals, budget, constraints]" [--refresh]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Analyze the product and store its marketing context in `.kleosloop/` (product.json with sourced facts, brand.json, audience.json).
In a git repository it reads the README, docs, release notes and history; otherwise it works from what the user says.
Facts from private code or unreleased work are kept internal and never used in public content.

- PHASE: `init`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
