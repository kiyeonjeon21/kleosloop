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

## Claude Code's sandbox

Inside Claude Code's macOS sandbox, `gh` cannot verify GitHub's TLS certificate, even with `github.com` and `api.github.com` allowed.
kleosloop then still confirms a public repository with an anonymous `git ls-remote` (allow `github.com` in the sandbox network settings), and the report's `repoIssues` say that `gh` failed.
What only `gh` can do does not work in the sandbox: reading releases and discussion categories for planning, publishing, and GitHub metrics and comments.
Run `/kleosloop:distribute`, `/kleosloop:measure` and `/kleosloop:engage` outside the sandbox; inside it they say that `gh` could not reach GitHub (`gh_unreachable`) instead of reporting a missing login.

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

## Verification

Real Claude Code runs, on macOS with Claude Code 2.1.332, 2026-11-30 (runs 1 to 10) and 2026-12-01 (runs 11 and 12).
Costs are what `claude -p` reported (`total_cost_usd`), including the main session.
Runs 3 to 5 ran on code from before the fixes they led to (listed under "What the runs changed").

| # | Run | Result | Agent calls | Time | Cost |
| --- | --- | --- | --- | --- | --- |
| 1 | Spike plugin, `claude -p` and tmux | Hook `updatedInput` on Workflow, PostToolUse write before the next agent, plugin agent WebSearch, hook `ask` over `allowed-tools` (interactive prompt; blocked in `-p`, also with bypass mode) | 2 | not measured | $0.37 (first `-p` run) |
| 2 | Install from a local marketplace in an isolated `CLAUDE_CONFIG_DIR` | add, install (15 skills, 12 agents, 2 hooks), details, update, uninstall, marketplace remove | - | - | - |
| 3 | `/kleosloop:init` on a fresh clone of public areteloop (v0.2.1) | `context_ready`: 17 sourced facts, 7 open questions, 5 unverified points | 1 | 39 s | $0.39 |
| 4 | `/kleosloop:launch "Introduce Areteloop v0.2.1 ..." --channels github,hackernews,reddit,x,linkedin` | `partial` / `max_iterations`: 6 deliverables, 4 passed and packaged, 2 failed; LinkedIn left out by the planner with a reason | 41 | 17 min | $14.13 |
| 5 | `/kleosloop:resume` in a new session | 4 passed drafts reused with no agent calls; the impossible discussion blocked on its first review; the HN brief passed at v5; 5 of 6 packaged | 9 | 9.5 min | $5.05 |
| 6 | `/kleosloop:plan "Get first-run reports ..." --channels github,x` | The planner left GitHub out because every tag already has a release and discussions are off; experiment metric `link-clicks` | 1 | 79 s (API time) | $0.79 |
| 7 | `/kleosloop:resume --campaign <run 6>` | `quality_gate_passed`: 4 X drafts packaged after 3 rounds (8, 6, 0 open failures); reviewers disputed facts F5, F7 and F13 with code evidence | 32 | 13 min | $9.82 |
| 8 | `/kleosloop:distribute` interactively (tmux, auto mode) | Package shown with hashes; multi-select approval; Claude Code showed the kleosloop hook's confirmation for `approve`; approval recorded; nothing published | - | 1 min | - |
| 9 | `state.mjs` approve and publish against a private test repository (kiyeonjeon21/kleosloop-publish-check-6779), driven by a script without models | Refused without approval; draft release created for an existing tag and read back with a matching hash; repeat refused as a duplicate; discussion created and verified by its URL; a first discussion attempt ran into GitHub's search lag, was recorded as `unknown`, and the next attempt found it instead of creating a second one; a comment collected with a pseudonymous author; 9 metrics collected | - | - | - |
| 10 | `claude plugin marketplace add kiyeonjeon21/kleosloop` and `claude plugin install kleosloop@kleosloop` in an isolated `CLAUDE_CONFIG_DIR`, after the v0.1.0 push | Installed from GitHub: 15 skills, 12 agents, 2 hooks, workflows and icon in the cache; uninstalled and removed cleanly | - | - | - |
| 11 | `/kleosloop:init` on a fresh clone of public peiraloop, headless, with Claude Code's sandbox on and `github.com`, `api.github.com` allowed (issue #1) | `context_ready`: `gh` failed TLS verification as in the issue; the anonymous check confirmed the repository public, 16 of 16 facts public (15 of 15 internal before the fix); the report said why `gh` failed and asked nothing about visibility | 1 | 52 s (API time) | $0.44 |
| 12 | `/kleosloop:init`, then the issue #2 launch `"Introduce Peiraloop v0.1.0 to developers who let coding agents optimize code" --channels github,x`, on a fresh clone of peiraloop | init: 19 facts, every file source exists (the issue's init cited a missing file). Launch: `partial` / `max_iterations`, 4 of 5 X drafts packaged (issue run: 0 of 5, `no_progress`, 44 calls, $13.24); F4 and F5 disputed once each and named in the report; the one failed draft kept citing F5. GitHub left out by the planner (both tags released, discussions off) | 1 + 36 | 14 min | $0.48 + $11.45 |

Nothing was published to any public platform.
The test release and discussions of run 9 were deleted afterwards; deleting the test repository needs the `delete_repo` scope, which the `gh` login did not have.

### What the runs changed

- Run 4 planned a release for a tag that already had a published release and a discussion on a repository with discussions off; the reviewer spent three rounds on a deliverable no rewrite could fix. Now `prepare` collects those facts from `gh`, plan validation rejects such deliverables (run 6), and a blocking finding marked not fixable blocks the draft at once (run 5).
- Run 4's experiment named its metric in prose, so its verdict could never be computed. Experiment metrics must now be metric names (run 6).
- In run 8 the main session found claims that passed in some drafts while another draft's reviewer had flagged the same fact. Reviewers now report problems with facts, which are shared with every later writer, reviewer and judge, reopen passed drafts that cite them, and are stored on the fact (run 7).
- The package checklist no longer lists rules about kleosloop itself, and the approval question is split when there are more than four items.
- `/kleosloop:status` clips long text and lists open questions one per line.
- Issue #1: inside Claude Code's sandbox `gh` cannot reach GitHub, and every fact silently became internal. The visibility now falls back to an anonymous `git ls-remote`, and the report says why `gh` failed (run 11).
- Issue #2: reviewers restated known fact problems in their own words, each wording reopened every passed draft, and a launch ended with nothing packaged. A fact is now disputed once, and a draft that cites a disputed fact fails the checks before any review (run 12).
- Issue #3: init cited a file that does not exist, found only by launch reviewers. File sources are now checked in code during init (run 12).
- Run 9 found three differences between the real `gh` and the fake one used in tests (the discussion list JSON shape, `--comments` with `--json`, and search lag) and one state bug (a logged refusal hid the publication it refused to repeat). All four are fixed, and the fake `gh` now behaves like the real one in those cases.

### What the gate found in areteloop

These are real problems in areteloop's public README that the reviewers found by reading the code; kleosloop kept drafts that repeated them out of the package:

- The README says "Eight role agents ... plus a recorder", but `plugin/agents/` has nine roles plus the recorder.
- "A hook denies `git push` and `gh pr create` unless the latest verdict is PASS" holds only for areteloop's own agents, not the user or the main session.
- "Never merges" holds for the base branch and pull requests; the loop merges builder worktree branches into its run branch.
- The "12 end-to-end runs" table includes plan-only runs and a row that groups several requests.

The outputs of runs 4 to 7 are in [examples/areteloop](../examples/areteloop/).
