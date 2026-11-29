---
name: position
description: "Define the ideal customer profile, USP, positioning, messaging pillars backed by product facts, and objections. Use only when the user invokes /kleosloop:position."
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Define the positioning: ideal customer profile, unique selling proposition, positioning statement, messaging pillars, narrative, differentiation and objections.
A pillar without supporting public facts becomes a hypothesis to test.

- PHASE: `position`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
