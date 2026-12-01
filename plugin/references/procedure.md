# kleosloop procedure

Follow these steps exactly.
The skill above gives you the PHASE, the STATE script path and the ARGUMENTS.
Do not do any phase's work yourself: the workflow and its agents do it.
Do not write or edit files in `.kleosloop/` yourself, and do not publish, post or send anything.

## 1. Prepare the run

Pass ARGUMENTS to the STATE script exactly as given (after any rewriting the skill above asks for), inside a quoted heredoc so no shell expansion touches the user's text:

```
node <STATE> prepare <PHASE> <<'KLEOSLOOP_ARGS'
<ARGUMENTS, copied verbatim>
KLEOSLOOP_ARGS
```

Do not parse ARGUMENTS yourself: the STATE script does, so flags are always read the same way.
Supported flags, for reference when the user asks: `--channels a,b`, `--campaign ID`, `--no-research`, `--research`, `--refresh` (init), `--recreate` (create), `--notes FILE` (release notes inside the project), `--metric [deliverable:]name=value` (measure, repeatable), `--window TEXT`, `--max-iterations N`, `--max-stalled N`, `--max-agents N`, `--max-parallel N`, `--max-artifacts N`, `--max-publications N`, `--model ROLE=MODEL` (repeatable).

If the command exits with an error, show its message to the user and stop.
Otherwise its output is one line of JSON with `workflow`, `args`, `campaignId` and `phase`.
For engage and measure, `collected` says what was collected from official APIs; show its `notes` to the user.

## 2. Start the workflow

Call the Workflow tool with `name` set to the `workflow` value and `args` set to the `args` object, unchanged (it only holds the run id).
The plugin hook loads the prepared run context from disk; do not add anything to `args`.

If the Workflow tool is not available, tell the user that kleosloop needs Claude Code dynamic workflows: enable "Dynamic workflows" in `/config`, and that headless runs need `Workflow(kleosloop:campaign)` and `Workflow(kleosloop:followup)` in their allowed tools. Then stop. Do not run the phases by hand.
If the call is denied, show the reason and stop.

Tell the user in one line that the run started, with its run id and campaign id, and that `/workflows` shows live progress.

## 3. Report

When the workflow completes, the plugin has already stored its result in `.kleosloop/`.
Report it to the user from the returned value, without running any command:

- the status, the termination reason and the detail;
- for each artifact: its state (passed, failed, blocked, draft) and, if it did not pass, its reasons;
- `packaged`: which drafts are in the approved-content package, and that nothing has been published;
- `summary.plan.excludedChannels` when the plan left out a channel the user asked for, with the planner's reason;
- notable `decisions`: `repoIssues`, `unverifiedFacts`, `disputedFacts`, `contextIssues`, `unsourcedFindings`, `demotedPillars`, `planIssues`, `injectionWarnings`, `skipped`, `droppedReferences`, `learnings`, `experiments`, `assumptionRecommendations`, when present;
- `summary.openQuestions` after init, so the user can answer them with `/kleosloop:init <answers>`;
- `nextSteps`;
- where the evidence is: the files in `.kleosloop/` (for example `product.json`, and the campaign folder with its plan, drafts, reviews, verdicts and package); `/kleosloop:status` gives a summary.

Only if `recorded` is false, store the result with the returned JSON on stdin:

```
node <STATE> finish <runId> <<'KLEOSLOOP_RESULT'
<the returned JSON>
KLEOSLOOP_RESULT
```

The completion notice may show characters such as `>` and `&` as HTML entities (`&gt;`, `&amp;`); that is only how the notice is displayed.

Never claim more than the result shows.
A passed quality gate means the content is fit to publish; it does not predict marketing results.
If nothing passed, say so plainly: there is nothing to publish.
