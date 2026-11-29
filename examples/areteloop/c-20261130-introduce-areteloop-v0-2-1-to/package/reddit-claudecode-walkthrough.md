# reddit-claudecode-walkthrough (Reddit, post)

Campaign: c-20261130-introduce-areteloop-v0-2-1-to. Version 3. Content hash: `69535a589e1ae6e0acd117c65cc0eb9c65313c24ceabcfd63f2aea21639bb6ff`.
Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.

- Channel: Reddit (manual-only)
- Target: r/ClaudeCode
- Audience: S1 - Claude Code power users who have seen the agent say done while tests fail
- Publish: manually, by you
- Suggested timing: 2 day(s) after the campaign starts
- Link: https://github.com/kiyeonjeon21/areteloop?utm_source=reddit&utm_medium=community&utm_campaign=c-20261130-introduce-areteloop-v0-2-1-to&utm_content=reddit-claudecode-walkthrough

## Title

```text
How areteloop, a Claude Code plugin, computes "done" from exit codes and review findings, so a model's PASS cannot override a failing test (12 recorded runs, some shipped nothing)
```

## Text

```text
Disclosure: I used AI assistance to draft this write-up. I reviewed and edited it, and I built the project it describes.

Claude Code tells you it is done, you run the tests, and they fail. I think the cause is partly structural. The same model is asked to write the code, follow the process, and decide when the process is over.

So I built a plugin, areteloop, around one rule: the model does not get to decide the work is finished. This post covers how it works, what 12 recorded runs showed, and what is still rough.

**1. The loop is code, not prose**

Phase order, iterations, branching, limits and termination are JavaScript in a native Claude Code workflow (`plugin/workflows/loop.js`). The phases are define, plan, build, test, review, simplify, then an independent judge. On FAIL it makes targeted fixes and goes around again. Defaults are 5 iterations, 2 stalled iterations and 60 agent invocations, with up to 3 parallel builders. Those limits and the per-role models are configurable in `~/.claude/areteloop.json`, `<repo>/.claude/areteloop.json`, or with flags.

**2. "Done" is computed, and the judge is one input out of four**

The gate passes only if all of these hold:

- required checks pass by exit code
- blocking review findings are resolved
- required acceptance criteria are met
- the judge says PASS

A judge PASS cannot override a failing test. The judge is another model, so on its own it is no more trustworthy than the builder. That is why it is one condition and not the whole gate.

Each role agent has one job. The reviewer, judge and tester are read-only. A plugin hook records schema-validated agent outputs in the run log, so you can check afterwards what was verified.

**3. Ship is locked twice**

The workflow reaches ship only through the passing branch. Separately, a hook denies `git push` and `gh pr create` unless the latest verdict is PASS. It refuses to start on uncommitted changes and works on its own branch, `areteloop/<run id>`. It never pushes unless you ask, and it never merges, force-pushes, tags, releases or deploys. Modes are plan, local (default) and pr, which opens a draft pull request after a PASS.

**What the 12 recorded runs show**

The README records 12 end-to-end runs on small Node.js sample projects, on macOS, with Claude Code 2.1.332. They include a real draft PR against a private repo and a three-milestone roadmap that built a CLI with 41 passing tests.

Read that as a development log, not a benchmark. The runs were made while I was building it. The earliest ran on code from before later hardening, some rows are plan-only, and the roadmap run passed only after resuming and two fixes.

Some runs shipped nothing, for different reasons:

- one failed a required check by exit code and stopped with `build_failed`. That is the gate doing its job.
- one stopped at the definition step with `needs_clarification`. That is also working as designed: the requirement needed something the run could not reach, so the definer stopped before any change.
- one stopped on a commit-convention problem in the plugin itself. That one was a real plugin bug, and it has since been fixed.

Headless runs cost about $0.6 to $2.1 each, as reported by `claude -p`, on small samples, paid from your own Claude Code usage.

**Limitations (from the README)**

- A full run in default permission mode prompts for approval about twenty times.
- A roadmap stops at the first failing milestone and does not re-plan. Resume retries that milestone.
- The hook cannot cross-check the exit codes the tester reports.
- Guard shell filtering is best-effort.
- There is no wall-clock timeout.
- Cost is not recorded per run.
- End-to-end runs have only been done on macOS. I have not run it end to end on other stacks, large repos, or other operating systems.

It needs a repo with automated checks that fail by exit code. Without them the gate has no evidence. It is also more loop than a one-line edit needs.

**Newest bit (v0.2.1)**

You can start it by asking Claude for areteloop by name in plain words, in any language. That can start a run, roadmap, resume or status. Requests that do not mention areteloop never start it. In default permission mode Claude first asks whether to use the skill. Slash commands still work.

**Install**

It is not in Anthropic's plugin directory, which accepts workflows, hooks and scripts only from Verified organizations. It installs from the repo's own marketplace. You need Claude Code 2.1.323 or later with dynamic workflows enabled (on Pro, in `/config`), Node.js 20 or later, and git.

```
/plugin marketplace add kiyeonjeon21/areteloop
```

```
/plugin install areteloop@areteloop
```

```
/reload-plugins
```

Then commit your work and give it one small requirement, for example:

```
/areteloop:run "Add input validation to the signup function"
```

It is free and MIT-licensed, and the workflow and hook code are in the repo if you want to read them before running anything.

**What I would like from you**

If you have a small Node.js repo with tests, try one run on a branch and tell me where it broke. Useful details: stack and OS, how you started it (slash command or plain request, and which language), the stop reason, whether the approval prompts or the custom marketplace got in the way, and roughly what it cost. Failed runs are as useful as passing ones.

Repo: https://github.com/kiyeonjeon21/areteloop?utm_source=reddit&utm_medium=community&utm_campaign=c-20261130-introduce-areteloop-v0-2-1-to&utm_content=reddit-claudecode-walkthrough
```

## Disclosure

Opens with: "Disclosure: I used AI assistance to draft this write-up. I reviewed and edited it, and I built the project it describes." Also add the subreddit's AI or self-promotion flair or tag if it has one.

## Before you post

- [ ] No identical or substantially similar content across subreddits. ([source](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy))
- [ ] If your contributions are primarily links to a business you run or benefit from, be thoughtful about posting frequency. Each subreddit's moderators decide what counts as spam: read its rules first. ([source](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam))
- [ ] AI-generated or AI-modified content must not present itself as human-generated; add a disclosure tag. ([source](https://support.reddithelp.com/hc/en-us/articles/41180423371156))
- [ ] The User Agreement bars automated use that interferes with the services and data collection except as permitted. ([source](https://redditinc.com/policies/user-agreement))
- [ ] Never ask for upvotes, likes, stars or reshares. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No fake or AI-generated testimonials or reviews, and no fake social proof such as bought followers or views. ([source](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials))
- [ ] Say plainly that the product is yours when that is not obvious from the post. ([source](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking))
- [ ] Read the target community's own rules today; they change.
- [ ] Check every link opens.

## Posting notes

Target r/ClaudeCode. Reddit rules could not be fetched, so read the sidebar and rules on self-promotion and project posts first, and use the required flair if any. If project links or this format are not allowed, adjust or skip. Do not post the same text to other subreddits. Planned for about 2 days after campaign start. Post it yourself from your own account and edit it into your own words. Check before posting: (1) the v0.2.1 tag and README are live and the tracked link resolves; (2) the run-record paragraph matches README.md run table (lines about 113-144): run 4 build_failed by exit code, run 3 needs_clarification as intended behaviour, run 1 commit-convention plugin fix, earliest runs before guard hardening, plan-only rows, roadmap passed on the third resume after two fixed flaws. These details are not in the public fact list; (3) the agent count is intentionally omitted: the repo has nine roles plus a recorder while README.md line 27 and fact F6 say eight, so fix README and F6; (4) the cost sentence says only about $0.6 to $2.1 per headless run as reported by claude -p (README line 144) on small samples; (5) the sentence that Claude first asks whether to use the skill in default permission mode matches docs/USAGE.md line 87; (6) the example run command and /reload-plugins step work on a fresh install. README says deterministic tests were run on Linux; the post says only that end-to-end runs were macOS, which is accurate. The UTM campaign value is long; swap in a neutral one if you prefer. Do not ask for upvotes or stars, and be ready to answer comments. The 300-character title limit is unconfirmed but the title is under it. No media attached; add a terminal recording later if one exists.

## After you post

Record the real URL so kleosloop can verify it and measure it later:

```text
/kleosloop:distribute --record reddit-claudecode-walkthrough <url>
```
