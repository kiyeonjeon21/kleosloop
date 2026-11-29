---
name: adapt
description: "Re-adapt the latest campaign's source content into fresh channel drafts, for example after editing source.json. Use only when the user invokes /kleosloop:adapt."
argument-hint: '[channels] [--campaign ID]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Write new versions of the channel drafts from the campaign's current source content.
ARGUMENTS may name channels, for example `LinkedIn, X`; only their deliverables are rewritten.

- PHASE: `adapt`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
