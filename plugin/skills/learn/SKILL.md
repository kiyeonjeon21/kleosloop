---
name: learn
description: "Turn measured results, feedback and experiment outcomes into evidence-backed marketing knowledge with confidence and scope. Use only when the user invokes /kleosloop:learn."
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:followup), AskUserQuestion
---

Evaluate experiments (in code), then extract learnings from the collected metrics and feedback of all campaigns.
Each learning keeps its evidence, scope, confidence and limitations; a single post is never more than an observation.

- PHASE: `learn`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
