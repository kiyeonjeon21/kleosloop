---
name: optimize
description: "Plan how the next campaign should change from accumulated knowledge: messaging, channels, formats, timing, CTAs, experiments and product issues. Use only when the user invokes /kleosloop:optimize."
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:followup), AskUserQuestion
---

Recommend the next campaign and experiments from the stored learnings, metrics and feedback, and name product problems that limit marketing.
Feature requests are written as engineering requirements in `.kleosloop/handoff/`; nothing changes the product or its backlog.

- PHASE: `optimize`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
