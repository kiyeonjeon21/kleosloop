---
name: measure
description: "Collect campaign metrics from official APIs and from numbers the user provides, and analyze them with their sources and limits. Use only when the user invokes /kleosloop:measure."
argument-hint: '"[window, for example last 7 days]" [--metric deliverable:name=value ...] [--campaign ID]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:followup), AskUserQuestion
---

Collect what can be measured for the campaign (GitHub and Hacker News through official APIs, other channels from numbers the user gives with `--metric`), record each metric with its source, window and limits, and analyze it.
If the user mentions numbers in words (for example "the LinkedIn post had 1200 impressions"), rewrite them as `--metric <deliverable>:<metric>=<number>` flags before passing ARGUMENTS on; use deliverable ids from /kleosloop:status.

- PHASE: `measure`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
