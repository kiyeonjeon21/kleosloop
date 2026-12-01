# Architecture

kleosloop is a Claude Code plugin with no runtime dependencies beyond Node.js 20+.
It has no server, database or external service of its own.

## Parts

```text
plugin/
  .claude-plugin/plugin.json   manifest
  skills/<15>/SKILL.md         thin launchers, one per command (/kleosloop:<name>)
  workflows/campaign.js        inner loop: context to approved-content package
  workflows/followup.js        outer loop steps: engage, measure, learn, optimize
  agents/<12>.md               read-only role agents with one job each
  hooks/hooks.json             PreToolUse and PostToolUse, both to scripts/hook.mjs
  scripts/state.mjs            CLI the skills call: prepare, status, package, approve, publish, record
  scripts/memory.mjs           the .kleosloop/ layout, recording and finalizing
  scripts/channels.mjs         GitHub (gh) and Hacker News (read-only API) adapters
  scripts/lib.mjs              files, hashing, redaction, configuration
  references/channels.json     capability matrix and channel rules with sources
  references/*.md              procedures the skills follow
```

The repository root holds the marketplace manifest, docs and tests, which are not installed.

## One run

```text
user: /kleosloop:launch "Release v0.1.0"
  skill (main session)
    1. node state.mjs prepare launch <<ARGS        parses flags, collects repo facts,
                                                     creates the campaign, writes
                                                     .kleosloop/runs/<run>/args.json
                                                     prints {"workflow":..., "args":{"runId"}}
    2. Workflow(kleosloop:campaign, {runId})
         PreToolUse hook: replaces args with args.json (the model copies nothing)
         campaign.js: agent() calls with schemas, gates and loops in code
           each agent's StructuredOutput -> PostToolUse hook -> .kleosloop/ files
         recorder returns the compact report (schema const)
           -> PostToolUse hook -> finalize: report, campaign status, package
    3. skill reports the returned result
```

The workflow script cannot touch files, so every durable write happens in the hook, keyed by the run stamp that each schema enforces as constants (`runId`, `campaignId`, `phase`, `iteration`, and for drafts `artifactId`, `version`, `channel`, `format`).

## Inner loop (campaign.js)

```text
context?  -> product-analyst                         (skipped if product.json exists)
             file sources checked in code; one retry; else those facts cannot be cited
research? -> market-researcher                       (skipped if research exists, or --no-research)
position? -> positioning-strategist                  pillars without public facts become hypotheses
plan      -> campaign-planner                        validated in code; one retry; else invalid_plan
create    -> content-creator                         claims and numbers checked; one retry
adapt     -> channel-specialist per deliverable      in parallel, at most maxParallel at a time
loop, at most maxIterations rounds:
  deterministic checks on every draft               length, links, UTM, brief mode, facts
                                                     (not disputed, source exists),
                                                     numbers, secrets, emails, phones,
                                                     vote solicitation, duplicates
  for drafts that pass the checks:
    reviewer   (fresh context)                       findings with severity and evidence
    judge      (fresh context, only if no blocking finding)
  gate per draft (code): checks AND no blocking finding AND judge PASS AND every condition met
  passed -> frozen; BLOCKED or an unfixable blocking finding -> dropped; same failure twice -> failed
  a fact disputed for the first time -> passed drafts citing it are reopened
  stop on: all resolved, maxIterations, no progress for maxStalled rounds
  revise only the failed drafts, with their exact reasons and fixes
package   -> only passed drafts, by version, with content hashes (written by the hook)
```

Termination reasons: `quality_gate_passed`, `max_iterations`, `no_progress`, `repeated_failure`, `blocked`, `invalid_plan`, `max_agents`, `budget_exhausted`, `agent_failure`, `invalid_agent_output`, `missing_context`, `missing_plan`, `missing_source`, `missing_drafts`, `invalid_args`, `unrecoverable_error`.

## Outer loop

Marketing results take days, so the outer loop is a sequence of separate, short runs that read and write `.kleosloop/`.

```text
/kleosloop:distribute   state.mjs package | approve (asks you) | publish (asks you, GitHub only) | record
/kleosloop:engage       state.mjs collects public comments (HN API, gh)  -> followup.js: community-analyst
/kleosloop:measure      state.mjs collects metrics (gh, HN API, --metric) -> followup.js: marketing-analyst
/kleosloop:learn        followup.js: experiment verdicts in code, then marketing-analyst, then rules in code
/kleosloop:optimize     followup.js: growth-strategist; recommendations without evidence become assumptions
/kleosloop:launch       next campaign; the planner receives active learnings with their status and scope
```

Data collection and publishing are deterministic Node code in `state.mjs`, not agents.
The agents interpret; the code decides what counts as evidence.

## Permissions

| Actor | Can | Cannot |
| --- | --- | --- |
| Agents | Read, Glob, Grep; WebSearch (researcher); WebFetch (researcher, reviewer) | Bash, Edit, Write, nested agents, MCP tools (frontmatter plus a hook that denies) |
| Workflow script | Call agents, decide | Files, network, shell (runtime) |
| Hook | Write `.kleosloop/`, deny, ask | Never returns allow |
| state.mjs | Collect data, write `.kleosloop/`, publish approved GitHub items | Publish without a matching approval hash; publish to any other channel |
| Main session | Run state.mjs commands the skill pre-approves | Approve or publish without your confirmation (the hook asks) |

See docs/SECURITY.md for the full model.

## Models

Each agent's frontmatter sets a default alias; nothing hardcodes a model ID.

| Role | Default | Why |
| --- | --- | --- |
| product-analyst, market-researcher, channel-specialist, community-analyst, marketing-analyst | sonnet | reading, research and adaptation |
| positioning-strategist, campaign-planner, growth-strategist | fable | strategy and reasoning |
| content-creator | opus | writing |
| reviewer, judge | fable | a different model family from the writer, so the verdict does not come from the model that wrote the draft |
| recorder | haiku | copies a constant |

Overrides: `--model ROLE=MODEL`, or `models` in `~/.claude/kleosloop.json` or `.kleosloop/config.json`.
An override is tried first, then the agent default, then the session model (`inherit`); every fallback is recorded in the report.
Claude Code's own `CLAUDE_CODE_SUBAGENT_MODEL`, `availableModels` and `fallbackModel` settings also apply.

## Testing layers

1. `node --test`: the real workflow scripts run with mocked runtime globals (`tests/harness.mjs`); every mock output is validated against the schema the script passes, as the runtime does.
2. State, hook and publishing tests run against throwaway projects, a fake `gh` on `PATH` and a local fake Hacker News API.
3. Repository tests check names, permissions and contracts between files.
4. Real Claude Code runs (installation, headless skills, the Areteloop campaign) are manual and recorded in docs/USAGE.md.
