---
name: engage
description: "Collect public comments on the campaign's recorded publications through official APIs, find themes, questions, pain points and feature requests, and draft replies that are never sent. Use only when the user invokes /kleosloop:engage."
argument-hint: '[--campaign ID]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:followup), AskUserQuestion
---

Collect public feedback on the campaign's recorded publications (Hacker News and GitHub discussions are read through their official APIs) and analyze it.
Reply drafts are for the user to send or not; kleosloop never sends replies, comments or messages.

- PHASE: `engage`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
