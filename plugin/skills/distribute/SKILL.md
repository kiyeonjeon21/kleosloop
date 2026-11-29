---
name: distribute
description: "Show the approved-content package, record your approval of exact content by hash, publish approved GitHub items with the GitHub CLI, and record publications you made yourself. Use only when the user invokes /kleosloop:distribute."
argument-hint: '[--campaign ID] [--record <deliverable> <url>]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Read, AskUserQuestion
---

Assisted distribution: nothing is published without your approval of the exact content, and only GitHub is published by kleosloop.
Every other channel gets a manual publishing package that you post yourself.

- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure distribute`
