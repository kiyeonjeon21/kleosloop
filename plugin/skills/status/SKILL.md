---
name: status
description: "Show what kleosloop knows: product context, campaigns, the latest gate results, the package and its approvals, publications, metrics, learnings and what needs re-checking. Use only when the user invokes /kleosloop:status."
argument-hint: '[campaign id]'
disable-model-invocation: true
allowed-tools: Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs *)
---

Show the user the kleosloop status below, as it is.
If ARGUMENTS names a campaign id, run `node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs status <campaign id>` and show that instead.
For the channel capability matrix, run `node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs capabilities`.
Do not change anything.

- ARGUMENTS: $ARGUMENTS

!`node ${CLAUDE_PLUGIN_ROOT}/scripts/state.mjs status`
