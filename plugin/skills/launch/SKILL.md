---
name: launch
description: "Run the whole preparation loop for a campaign, from product context to an approved-content package, and stop before anything is published. Use only when the user invokes /kleosloop:launch."
argument-hint: '"<campaign goal, for example Release v0.1.0>" [--channels a,b] [--notes FILE] [--no-research]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *), Workflow(kleosloop:campaign), AskUserQuestion
---

Run the inner loop for a new campaign: product context (if missing), research, positioning, plan, source content, channel drafts, independent review and judge, bounded revision, and the approved-content package.
This is draft-only: it stops at the publishing approval gate and publishes nothing.
If ARGUMENTS has no goal, ask the user what the campaign is for and stop.
If the user mentions release notes in a file, pass it with `--notes <path>`.

- PHASE: `launch`
- STATE: `${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs`
- ARGUMENTS: $ARGUMENTS

Preflight facts:

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs preflight`

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs procedure`
