# Usage

## Requirements

- Claude Code 2.1.323 or later with dynamic workflows (on Pro, turn on "Dynamic workflows" in `/config`). Verified on 2.1.332.
- Node.js 20 or later.
- Optional: the GitHub CLI (`gh`), logged in, for GitHub publishing and GitHub metrics.

## Install

In Claude Code:

```text
/plugin marketplace add kiyeonjeon21/kleosloop
/plugin install kleosloop@kleosloop
```

From a shell:

```sh
claude plugin marketplace add kiyeonjeon21/kleosloop
claude plugin install kleosloop@kleosloop
```

Update, uninstall:

```sh
claude plugin marketplace update kleosloop
claude plugin update kleosloop@kleosloop
claude plugin uninstall kleosloop@kleosloop
```

Third-party marketplaces do not auto-update by default; an update arrives when the plugin's `version` changes.

## Commands

| Command | What it does | External effects |
| --- | --- | --- |
| `/kleosloop:init ["what the product is for, goals, budget"] [--refresh]` | Product, brand and audience context with sourced facts | none |
| `/kleosloop:research ["question"]` | Market, competitors, pain points, communities, with sources | web reads |
| `/kleosloop:position` | ICP, USP, pillars backed by facts, objections | none |
| `/kleosloop:plan "<goal>" [--channels a,b]` | New campaign: objective, channels, deliverables, measurement, experiments | none |
| `/kleosloop:create [LinkedIn, X, ...]` | Source content and channel drafts | none |
| `/kleosloop:adapt [channels]` | New drafts from the current source content | none |
| `/kleosloop:review` | Checks, review, judge, bounded revision, package | web reads (link checks) |
| `/kleosloop:launch "<goal>" [--channels a,b] [--notes FILE] [--no-research]` | Everything from context to the package | web reads |
| `/kleosloop:resume [--campaign ID]` | Continue a campaign from its stored state | as launch |
| `/kleosloop:distribute [--record <deliverable> <url>]` | Show the package, approve by hash, publish GitHub items, record your own posts | GitHub, only after you approve and confirm |
| `/kleosloop:engage` | Collect and analyze public comments; draft replies (never sent) | reads HN API, GitHub |
| `/kleosloop:measure ["last 7 days"] [--metric deliverable:name=value]` | Collect and analyze metrics | reads HN API, GitHub |
| `/kleosloop:learn` | Experiment verdicts and evidence-backed learnings | none |
| `/kleosloop:optimize` | Next campaign, experiments, product issues, feature requests | none |
| `/kleosloop:status [campaign]` | What is stored, what needs review | none |

Common flags: `--max-iterations N` (default 3), `--max-stalled N` (2), `--max-agents N` (60), `--max-parallel N` (4), `--max-artifacts N` (8), `--max-publications N` (5), `--model ROLE=MODEL`, `--campaign ID`.

## Modes

| Mode | Commands |
| --- | --- |
| Research-only | `init`, `research`, `position` |
| Draft-only (default) | `plan`, `create`, `adapt`, `review`, `launch`, `resume` |
| Assisted distribution | `distribute` |
| Campaign measurement | `measure`, `engage`, `learn` |
| Optimization | `optimize`, then `launch` for the next campaign |

Nothing leaves your machine except web reads and, after your approval and confirmation, GitHub publications.

## A first campaign

```text
/kleosloop:init "Open-source CLI for X. Goal: 50 real users. No budget."
/kleosloop:launch "Release v0.1.0" --channels github,hackernews,reddit,x,linkedin
/kleosloop:status
```

Read the package in `.kleosloop/campaigns/<campaign>/package/`.
Each file has the exact text (or, for Hacker News, a brief for you to write from), the target, the checklist of channel rules with sources, and how to record the URL.

```text
/kleosloop:distribute
```

kleosloop shows each item and asks which ones you approve.
Claude Code then asks you to confirm the approval command, and again for each GitHub publication.
Post the manual items yourself, then:

```text
/kleosloop:distribute --record hn-show https://news.ycombinator.com/item?id=...
/kleosloop:distribute --record linkedin-launch https://www.linkedin.com/posts/...
```

After the plan's measurement window:

```text
/kleosloop:measure "first 7 days" --metric linkedin-launch:impressions=1800 --metric linkedin-launch:link-clicks=42
/kleosloop:engage
/kleosloop:learn
/kleosloop:optimize
```

## Configuration

Optional.
`~/.claude/kleosloop.json` applies to every project; `.kleosloop/config.json` to one project; flags override both.

```json
{
  "limits": { "maxIterations": 3, "maxAgents": 60, "maxParallel": 4, "maxArtifacts": 8, "maxPublications": 5 },
  "models": { "content-creator": "opus", "judge": "fable" },
  "channels": ["github", "hackernews", "reddit", "linkedin", "x", "blog"],
  "research": true
}
```

Roles for `models`: product-analyst, market-researcher, positioning-strategist, campaign-planner, content-creator, channel-specialist, reviewer, judge, community-analyst, marketing-analyst, growth-strategist.

## Permissions

The skills pre-approve only `node <plugin>/scripts/state.mjs ...` and their own workflow.
Agents read files with Read, Glob and Grep; the researcher also uses WebSearch and WebFetch, and the reviewer WebFetch, which Claude Code may ask you to allow.
To allow them for a project, add to `.claude/settings.json`:

```json
{ "permissions": { "allow": ["WebSearch", "WebFetch"] } }
```

## Headless and recurring runs

```sh
claude -p --allowedTools "WebSearch,WebFetch" '/kleosloop:launch "Release v0.2.0" --channels github,x'
```

Headless runs can draft and measure but never approve or publish (the hook's confirmation cannot be given without a person).
Long runs may need `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` raised (default 10 minutes).

kleosloop has no scheduler of its own.
For recurring measurement, use system cron with `claude -p`, for example weekly:

```text
0 9 * * 1  cd /path/to/project && claude -p '/kleosloop:measure "last 7 days"' >> .kleosloop/cron.log 2>&1
```

Claude Code's `/loop` and cloud `/schedule` do not fit: `/loop` cannot fire user-invoked skills, and cloud tasks have no local files or local plugins.

## Areteloop

- Release notes or a pull request body as input: `/kleosloop:launch "Release v0.3.0" --notes CHANGELOG.md`.
- Feature requests from `/kleosloop:optimize` are written to `.kleosloop/handoff/*.md`; pass one to areteloop yourself if you want it built: `/areteloop:run "$(cat .kleosloop/handoff/<file>.md)"`.

## Local development

```sh
git clone https://github.com/kiyeonjeon21/kleosloop && cd kleosloop
npm test            # deterministic tests, no model calls
npm run check       # also syntax checks and plugin validation
claude --plugin-dir ./plugin     # try the working copy in a session
```

A marketplace added from a local path loads the plugin in place, so edits apply after `/reload-plugins`.
