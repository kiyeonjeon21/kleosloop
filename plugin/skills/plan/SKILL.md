---
name: plan
description: "Plan a new campaign: a measurable objective, prioritized channels, deliverables, measurement and optional experiments. Use only when the user invokes /kleosloop:plan."
argument-hint: '"<campaign goal>" [--channels a,b]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Plan a new campaign for the goal in ARGUMENTS: one measurable objective, the channels that fit (and why others are left out), deliverables, UTM-tracked links, a measurement plan and optional single-variable experiments.
If ARGUMENTS has no goal, ask the user for one and stop.

- PHASE: `plan`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
