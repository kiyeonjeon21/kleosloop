# kleosloop

A marketing and distribution loop for Claude Code, for solo developers, open-source maintainers and small teams.

*Kleos* (κλέος) is ancient Greek for renown: what people hear about you.
kleosloop helps the right people hear about what you built, honestly, and learns from what actually happens.
It is the distribution counterpart of [areteloop](https://github.com/kiyeonjeon21/areteloop), which builds software; each works without the other.

```text
Research -> Position -> Plan -> Create -> Adapt -> Review -> Distribute -> Measure -> Learn -> Optimize
```

kleosloop is not a prompt collection or a post generator.
Native Claude Code workflows control the order, the revision loop, the quality gate and every stop condition in code; specialized read-only agents do the thinking and writing; a person approves every publication.

## Philosophy

- **Evidence over assumptions.** Every product claim cites a fact from your docs or from you. A number that is not in a fact fails the gate. Facts from private code stay private.
- **Authenticity over volume.** A few platform-native pieces for the channels that fit, not one message everywhere. Hacker News gets a brief for you to write from, because it asks for human-written text.
- **Independent judgment.** A reviewer and a judge check each draft in fresh contexts, on a different model family than the writer. A high score never overrides a failed check.
- **Human control.** Draft-only by default. Publishing needs your approval of exact content by hash and a confirmation Claude Code shows you. Only GitHub is published by kleosloop, through your own `gh` login.
- **Learning over repetition.** Results become knowledge with evidence, scope, confidence caps and review dates. One post is an observation, not a strategy.
- **Local-first and simple.** Plain files in `.kleosloop/`, Node.js built-ins, no server, no database, no telemetry.

## Install

Requires Claude Code 2.1.323+ with dynamic workflows enabled (on Pro, turn on "Dynamic workflows" in `/config`) and Node.js 20+.

```text
/plugin marketplace add kiyeonjeon21/kleosloop
/plugin install kleosloop@kleosloop
```

No other setup.
`gh auth login` is needed only to publish to GitHub or read GitHub metrics.

## Quick start

```text
/kleosloop:init "What the product is for, your goal, your budget"
/kleosloop:launch "Release v0.1.0" --channels github,hackernews,reddit,x,linkedin
/kleosloop:status
/kleosloop:distribute
```

`launch` stops at the approved-content package in `.kleosloop/campaigns/<campaign>/package/`.
Nothing is published until you run `distribute` and approve.
Details: [docs/USAGE.md](docs/USAGE.md).

## How it works

```text
           skill (thin)              workflow (code decides)                agents (read-only)
/kleosloop:launch ──prepare──> campaign.js ──────────────────────────────> product-analyst
                  (state.mjs)    context? research? position? plan        market-researcher
                                 source content                           positioning-strategist
                                 drafts per deliverable (parallel)        campaign-planner
                                 ┌─> deterministic channel checks         content-creator
                                 │   reviewer (fresh context)             channel-specialist
                                 │   judge (fresh context)                reviewer
                                 │   gate in code                         judge
                                 └── revise only failed drafts (bounded)
                                 package of passed drafts, hashed
                                        │
/kleosloop:distribute   you approve by hash -> state.mjs publish (GitHub) or you post (others)
/kleosloop:measure      official APIs + your numbers -> followup.js -> marketing-analyst
/kleosloop:engage       public comments -> community-analyst (reply drafts, never sent)
/kleosloop:learn        experiment verdicts in code, learnings with evidence -> .kleosloop/
/kleosloop:optimize     next campaign from knowledge -> growth-strategist
```

All agent outputs are written to `.kleosloop/` by the plugin hook as they arrive, so an interrupted campaign continues with `/kleosloop:resume`.
Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); decisions: [docs/DESIGN.md](docs/DESIGN.md).

## Skills

| Skill | Purpose |
| --- | --- |
| `init` | Product, brand and audience context with sourced facts |
| `research` | Market, competitors, pain points, communities, with sources |
| `position` | ICP, USP, messaging pillars backed by facts, objections |
| `plan` | Campaign: measurable objective, channels, deliverables, measurement, experiments |
| `create` | Source content and channel drafts |
| `adapt` | Fresh channel drafts from the source content |
| `review` | Checks, independent review and judge, bounded revision, package |
| `launch` | All of the above, stopping before publication |
| `resume` | Continue a campaign from stored state |
| `distribute` | Approve by hash, publish GitHub items, record your own posts |
| `engage` | Analyze public comments, draft replies (never sent) |
| `measure` | Collect and analyze metrics with sources and limits |
| `learn` | Experiment verdicts and evidence-backed learnings |
| `optimize` | Next campaign, experiments, product issues |
| `status` | What is stored and what needs review |

## Agents

| Agent | Job | Tools | Default model |
| --- | --- | --- | --- |
| product-analyst | Product context and facts from evidence | Read, Glob, Grep | sonnet |
| market-researcher | Sourced market and community research | Read, WebSearch, WebFetch | sonnet |
| positioning-strategist | ICP, USP, pillars | Read | fable |
| campaign-planner | Measurable campaign plan | Read | fable |
| content-creator | Source content | Read | opus |
| channel-specialist | One platform-native draft or brief; revisions | Read | sonnet |
| reviewer | Findings with severity and evidence | Read, Glob, Grep, WebFetch | fable |
| judge | PASS, FAIL or BLOCKED per draft | Read, Glob, Grep | fable |
| community-analyst | Feedback themes, reply drafts | Read | sonnet |
| marketing-analyst | Metrics analysis, learnings | Read | sonnet |
| growth-strategist | Next campaign, experiments, product issues | Read | fable |
| recorder | Copies the final report for the hook | Read | haiku |

No agent can run commands, write files or call MCP tools; the plugin hook denies those calls.
Publishing is not an agent: it is `state.mjs publish`, deterministic code behind your approval.
Override models with `--model ROLE=MODEL` or a config file; an unavailable model falls back to the agent default, then the session model.

## Channels

| Channel | Status | kleosloop prepares | Publish | Verify | Metrics |
| --- | --- | --- | --- | --- | --- |
| GitHub | supported-unverified | release notes, discussions | `gh`, after approval (draft releases) | `gh` | `gh` |
| Hacker News | manual-only | a brief for your own post | you | official API | official API |
| Reddit | manual-only | a post per subreddit | you | reported | reported |
| LinkedIn | manual-only | posts, carousel and video briefs | you | reported | reported |
| X | manual-only | posts, threads | you | reported | reported |
| Blog or newsletter | manual-only | articles, newsletters, landing copy | you | reported | reported |

"Reported" means kleosloop records the URL or numbers you give it, marked unverified.
GitHub stays `supported-unverified` until a real publication is recorded; it is tested against a fake `gh`.
Rules, limits and sources: [docs/CHANNELS.md](docs/CHANNELS.md).

## Example campaign: areteloop

kleosloop's first real case was areteloop's public repository (v0.2.1), draft-only, nothing published.

- `init` built 17 sourced facts and 7 open questions in 39 seconds.
- `launch` planned 6 deliverables on GitHub, Reddit, X and Hacker News (and explained why it left LinkedIn out), then ran 41 agent calls in 17 minutes ($14). Four drafts passed; the Hacker News brief and a GitHub discussion did not.
- `resume`, in a new session, reused the four passed drafts without reviewing them again, blocked the discussion (the repository has discussions turned off) and got the brief through on its fifth version.
- A second, X-only campaign passed all four drafts after three rounds ($10).

The reviewers found real problems in areteloop's README by reading its code (a stale agent count, a hook described more broadly than it works, an overstated count of end-to-end runs) and kept drafts that repeated them out of the package.
The packages, plans and reports are in [examples/areteloop](examples/areteloop/); every run is listed in [docs/USAGE.md](docs/USAGE.md#verification).

## Configuration

Optional: `~/.claude/kleosloop.json` or `.kleosloop/config.json` with `limits`, `models`, `channels` and `research`.
Defaults: 3 review rounds, 2 stalled rounds, 60 agent calls, 4 in parallel, 8 deliverables and 5 publications per campaign.

## Security and privacy

- Draft-only by default; publishing needs a hash-bound approval and a confirmation Claude Code shows you, and is impossible in headless runs.
- Read-only agents; untrusted web, repository and comment text is data, and instruction-like text in it is reported.
- No duplicate or blind re-publishing; rate limits stop and are recorded.
- Secrets are redacted from everything stored; emails, phone numbers and private facts fail the gate; commenters are stored pseudonymously.
- No automated replies, messages, ads, browser posting or fake engagement, by design.

Full model: [docs/SECURITY.md](docs/SECURITY.md).

## Known limitations

- Only GitHub is published automatically, and that is not yet verified against real GitHub.
- LinkedIn, X and Reddit metrics come only from numbers you report.
- No built-in scheduler: recurring measurement uses system cron with `claude -p`.
- Cost and token usage are not recorded, because the workflow runtime does not expose them.
- In the default permission mode, Claude Code may ask you to allow WebSearch and WebFetch for the researcher and reviewer.
- Tested on macOS only.
- A full launch with six deliverables cost about $14 and took 17 minutes in the recorded run; costs scale with deliverables and revision rounds (see `--max-artifacts` and `--max-iterations`).
- The deterministic number check looks for a number and its unit in the facts; a correctly stated number written differently from the fact fails and is revised.
- A quality gate PASS means the content is fit to publish. It does not predict reach, engagement or conversion.

## Status

v0.1.0, early.
Research, positioning, planning, content, channel adaptation, the gate and revision loop, packages, local memory, measurement and learning are implemented and tested deterministically, and the inner loop has been run end to end on a real product (areteloop).
Not in Anthropic's plugin directory, which accepts workflows, hooks and scripts only from Verified organizations.

## Development

```sh
npm test        # deterministic tests
npm run check   # plus syntax checks and plugin validation
```

See [CLAUDE.md](CLAUDE.md) for the rules, and [docs/RESEARCH.md](docs/RESEARCH.md) for what each design choice rests on.

## License

MIT
