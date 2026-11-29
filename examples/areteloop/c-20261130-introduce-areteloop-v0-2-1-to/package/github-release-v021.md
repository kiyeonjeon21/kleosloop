# github-release-v021 (GitHub, release)

Campaign: c-20261130-introduce-areteloop-v0-2-1-to. Version 2. Content hash: `8e5cc7e8865a9f4aa79d4a9056a0158f0d06fd82c3e151633b21ac7b74e18464`.
Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.

- Channel: GitHub (supported-unverified)
- Target: kiyeonjeon21/areteloop@v0.2.1
- Audience: S1 - Claude Code users arriving at the repository from any other piece
- Publish: with /kleosloop:distribute after your approval (GitHub CLI)
- Suggested timing: at the campaign start
- Link: https://github.com/kiyeonjeon21/areteloop

## Title

```text
v0.2.1: start areteloop by asking for it by name, in your own words
```

## Text

```text
## What's new in v0.2.1

You can now ask Claude for areteloop by name in plain words, in any language.
Claude can then start a run, a roadmap, a resume or a status check.
Requests that do not mention areteloop never start it.

The slash commands still work.
`/areteloop:run` takes a requirement.
`/areteloop:roadmap` splits a spec or requirement into ordered milestones, and each milestone must pass its own gate on one shared branch.
In an empty directory, roadmap offers to run `git init` and make an initial commit after you confirm.

The step commands define, plan, build, test, review, simplify and ship are unchanged.
They still need the slash command, so a plain request such as "areteloop, review this branch" is not covered by this release.

## What areteloop is

areteloop is a Claude Code plugin that runs a loop: define, plan, build, test, review, simplify, then an independent judge.
On FAIL it makes targeted fixes and goes around again.
Ship happens only on PASS.

- The loop is code, not a prompt. Phase order, iterations, branching, limits and termination are JavaScript in `plugin/workflows/loop.js`.
- The quality gate is computed from evidence. Required checks must pass by exit code, blocking review findings must be resolved, required acceptance criteria must be met, and the judge must say PASS. A judge PASS cannot override a failing test.
- Ship is locked twice. The workflow reaches it only through the passing branch, and a hook denies `git push` and `gh pr create` unless the latest verdict is PASS.
- Defaults are conservative. It refuses to start on uncommitted changes, works on the run branch `areteloop/<run id>`, never pushes unless you ask, and never merges, force-pushes, tags, releases or deploys. Run state lives in `.git/areteloop/`.
- Default limits are 5 iterations, 2 stalled iterations, 60 agent invocations and 3 parallel builders. Limits and per-role models can be changed in `~/.claude/areteloop.json`, `<repo>/.claude/areteloop.json` or with flags.
- Modes are plan, local (the default) and pr, which opens a draft pull request after a PASS.

## Requirements and install

- Claude Code 2.1.323 or later with dynamic workflows enabled (on Pro, enable them in `/config`)
- Node.js 20 or later
- git

```
/plugin marketplace add kiyeonjeon21/areteloop
/plugin install areteloop@areteloop
```

areteloop is not in Anthropic's plugin directory, which accepts workflows, hooks and scripts only from Verified organizations.
It installs from this repository's own marketplace.

## What has been tested

This is v0.2.1 and it is early.
The README records 12 end-to-end runs on small Node.js sample projects, on macOS, with Claude Code 2.1.332.
They include a real draft pull request against a private GitHub repo and a three-milestone roadmap that built a CLI with 41 passing tests.
Some runs stopped with `build_failed` or `needs_clarification` and shipped nothing.
Headless runs cost about $0.6 to $2.1 each.

## Known limitations

- In default permission mode, a full run prompts for approval about twenty times.
- A roadmap stops at the first failing milestone and does not re-plan. Resume retries that milestone.
- The hook cannot cross-check the exit codes the tester reports.
- Guard shell filtering is best-effort.
- There is no wall-clock timeout.
- Cost is not recorded per run.
- End-to-end runs have been done only on macOS.

It is not a fit for a repository with no automated checks, because the gate then has no evidence to work from.

## Try it

Commit your work, then give it one small, scoped requirement on a repository with real tests.
areteloop is free and MIT-licensed, and the workflow and hook code are in the repository if you want to read them first.

If you try it, I would like to know your stack and OS, how you started the run (slash command or plain request, and in which language), where it stopped and with which stop reason, and whether the approval prompts or the custom marketplace got in the way.
Failed and abandoned runs are just as useful as runs that passed.

https://github.com/kiyeonjeon21/areteloop
```

## Disclosure

Drafted with AI assistance from the project README and docs. The author reviews and approves it before publishing.

## Before you post

- [ ] No automated or coordinated inauthentic activity such as starring, following or bulk issues. ([source](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies))
- [ ] Never ask for upvotes, likes, stars or reshares. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No fake or AI-generated testimonials or reviews, and no fake social proof such as bought followers or views. ([source](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials))
- [ ] Say plainly that the product is yours when that is not obvious from the post. ([source](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking))
- [ ] Read the target community's own rules today; they change.
- [ ] Check every link opens.

## Posting notes

Target is kiyeonjeon21/areteloop@v0.2.1. Before publishing, confirm the v0.2.1 tag exists on GitHub (kleosloop passes --verify-tag and never creates tags). Publish as a draft first and read it once in the GitHub preview. The release title is plain text and has no hashtags. The first-run discussion thread is not linked here. If Discussions are enabled, add its URL under "Try it" after confirming. Check that the statement that step commands (define, plan, build, test, review, simplify, ship) still need the slash command matches docs/USAGE.md, since it is inferred from the fact that only run, roadmap, resume and status are listed for plain requests. Publish on day 0, alongside the other pieces, so visitors from them land on a release that matches. Do not add star, like or share requests. The body mentions no user counts or testimonials; keep it that way. Also check that the release notes do not duplicate the auto-generated CHANGELOG if you attach it.

## After you post

Record the real URL so kleosloop can verify it and measure it later:

```text
/kleosloop:distribute --record github-release-v021 <url>
```
