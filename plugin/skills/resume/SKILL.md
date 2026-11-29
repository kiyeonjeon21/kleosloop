---
name: resume
description: "Continue the latest unfinished campaign from where it stopped, reusing its plan, content and drafts that already passed. Use only when the user invokes /kleosloop:resume."
argument-hint: '[--campaign ID]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Continue a campaign from its stored state: phases whose results exist are skipped, and drafts that already passed the gate are re-checked deterministically instead of being reviewed again.

- PHASE: `resume`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
