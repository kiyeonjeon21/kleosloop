---
name: research
description: "Research the market, competitors, audience pain points, communities and channels, with a source for every finding. Research only: nothing is published. Use only when the user invokes /kleosloop:research."
argument-hint: '"[research question or target market]"'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Research the market for the product: competitors, audience pain points, communities and their self-promotion rules, channels and keywords.
Every finding keeps its source URL and date; findings without a source are excluded from evidence. Nothing is published.

- PHASE: `research`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
