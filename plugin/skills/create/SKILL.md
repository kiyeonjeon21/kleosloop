---
name: create
description: "Write the source content of the latest campaign and a platform-native draft for each planned deliverable, optionally only for some channels. Use only when the user invokes /kleosloop:create."
argument-hint: '"[channels, for example LinkedIn, X, Reddit]" [--campaign ID] [--recreate]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Write the campaign's source content and one draft per planned deliverable.
ARGUMENTS may name channels, for example `LinkedIn, X, Reddit`; only their deliverables are written.
The drafts are checked against the channel rules; run /kleosloop:review to send them through the quality gate.

- PHASE: `create`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
