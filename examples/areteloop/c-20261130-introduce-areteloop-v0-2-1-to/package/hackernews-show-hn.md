# hackernews-show-hn (Hacker News, show-hn)

Campaign: c-20261130-introduce-areteloop-v0-2-1-to. Version 5. Content hash: `afd0970a2c3c970d71dc734adbf5d76faf805489e72f40149fa8e031a34db638`.
Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.

- Channel: Hacker News (manual-only)
- Target: your own account
- Audience: S2 - skeptical engineers interested in how agent completion is decided
- Publish: manually, by you
- Suggested timing: 9 day(s) after the campaign starts
- Link: https://github.com/kiyeonjeon21/areteloop

## Brief for the human author

Hacker News asks for text written by a person. Write the post yourself from this brief.

BRIEF FOR THE HUMAN AUTHOR (not post text). Hacker News does not allow generated text. Write the title, the first comment and every reply yourself, in your own words. Do not run the title or any comment through an AI editor. Nothing below is meant to be pasted. The Q&A answers are facts to restate in your own words, not reply text.

GO / NO-GO BEFORE POSTING
- Go only if the terminal recording exists (see mediaBriefs). It does not exist yet.
- Go only if first-run feedback has not exposed a blocking install problem.
- Check that the v0.2.1 tag is pushed and the repo is public, and that the install steps work on a clean machine: the two commands, then /reload-plugins or start a new session (README line 39).
- Bring the README in line with this brief before posting, so your first comment and the linked README do not contradict each other. README line 25 says the hook "denies git push" without scope. README line 28 says "never merges" without qualification. README line 27 says eight agents plus a recorder while plugin/agents/ holds ten files. Use the scoped wording below.
- Show HN needs something people can try. Present the project (an agent loop where completion is computed), not the 0.2.1 point release. Minor releases do not qualify.

ANGLE
Lead with what you learned, not a pitch. The question is who decides an agent is done. Say it as your own experience, if it is true for you: in your use, Claude Code has said it was done while the tests still failed. That is your observation, not a documented property of the product or of Claude Code in general. Your answer: move control flow out of the prompt into JavaScript, and compute completion from evidence. Skeptical engineers will want to read the code, so point them at the workflow (plugin/workflows/loop.js) and the guard (plugin/scripts/guard.mjs). The hook is registered in plugin/hooks/hooks.json, and plugin/scripts/hook.mjs is the entry point; confirm both when you open the repo.

FACTS WORTH MENTIONING (with fact ids)
- What it is: a Claude Code loop of Define, Plan, Build, Test, Review, Simplify, Judge. It makes targeted fixes on FAIL and ships only on PASS. [F1]
- The loop is code. Phase order, iterations, branching, limits and termination are JavaScript in plugin/workflows/loop.js, a native Claude Code workflow. [F3]
- Defaults: 5 iterations, 2 stalled iterations, 60 agent invocations, 3 parallel builders. Configurable in ~/.claude/areteloop.json, <repo>/.claude/areteloop.json and with flags. [F11]
- The gate has four conditions. Required checks pass by exit code. Blocking review findings are resolved. Required acceptance criteria are met. The judge says PASS. A judge PASS cannot override a failing test. [F4] Do not claim you have seen a judge PASS overruled in a recorded run; none is documented. If you want to show the rule, point to the mocked-agent test in tests/loop.test.mjs near line 157 (named "a judge PASS cannot override a failing required check"; confirm the name). Describe it by what it asserts: with a failing required check the run stops and the judge is never invoked, so its verdict cannot count. Say it is a test, not a run. Tests near lines 167 and 177 cover other gate conditions; read them before citing.
- Role agents: single-job agents plus a recorder. The reviewer, judge and tester are read-only. A plugin hook records schema-validated agent outputs in the run log. [F6] Do not quote a number of agents. README.md line 27 says eight plus a recorder, but plugin/agents/ holds ten files (builder, definer, judge, planner, recorder, reviewer, roadmapper, shipper, simplifier, tester), so the code shows eight loop roles plus a roadmapper and a recorder.
- Ship is locked twice. The workflow reaches Ship only through the passing branch. Separately, a hook denies git push and gh pr create. [F5] Scope it exactly as guard.mjs publishBlocker does, and confirm by reading it: the hook evaluates commands from areteloop's own agents only. Every areteloop agent except the shipper is always denied. The shipper is allowed only with an active run in pr mode, a latest judge PASS with no builder or simplifier output after it, and then only the exact run-branch push or a draft PR. It does not restrict you or the main Claude Code session; a git push you type yourself is not blocked. Do not describe it as a general push block. Because the workflow starts the shipper only on the passing branch, a normal run does not produce a "push denied before PASS" event.
- Defaults are conservative. It refuses to start on uncommitted changes and works on areteloop/<run id>. It never pushes unless asked, and never force-pushes, tags, releases or deploys. It never merges into your base or default branch; parallel builder lanes are merged into the run branch only (guard.mjs allows git merge there for non-read-only roles, and the README says builders were merged one at a time). State lives in .git/areteloop/. [F7] Do not say "never merges" without that qualification.
- Modes are plan, local (default) and pr (draft PR after PASS). Roadmap splits a spec into milestones that each pass their own gate. [F8, F9]
- Evidence: the README records 12 recorded scenarios (table rows, some covering several runs) on small Node.js samples, on macOS, with Claude Code 2.1.332. Do not say "12 end-to-end runs that all reached the gate". Go through the table and sort the rows into three groups, then state the counts in your own words: (a) passed the gate, (b) reached the judge and failed, (c) plan-only or stopped earlier (build_failed, needs_clarification, or at define), which shipped nothing. The scenarios include a real draft PR against a private repo and a three-milestone roadmap CLI with 41 passing tests. That roadmap run needed two retries that exposed design flaws, since fixed, and it passed on the third resume (README row 11). Say so; do not present it as a clean first pass. Headless runs cost about $0.6 to $2.1 each. [F13]
- Status is v0.2.1 and early. MIT license. [F2, F16]
- Install: Claude Code 2.1.323+ with dynamic workflows enabled (on Pro, in /config), Node.js 20+, git. Then /plugin marketplace add kiyeonjeon21/areteloop and /plugin install areteloop@areteloop, then /reload-plugins or start a new session. [F12] The reload step is from README line 39.

DEMO PLAN
One terminal recording of a real run on a small Node.js repo with real tests. Use only steps that occur in a real run:
1. Start a run with one small requirement.
2. Show the phases in order, the checks and their exit codes, the reviewer and judge outputs, and the gate result. If the run reaches PASS, show it. If it stops with build_failed or needs_clarification, show that and say so; it is a legitimate result.
3. If your recorded run happens to fail the gate and recover on a later iteration, show the targeted fix. Do not promise this; no recorded run is documented as doing so. If you want to show it, seed the failure on purpose (for example a requirement a first implementation is likely to miss) and label it as seeded in the recording and in your first comment.
4. In pr mode, show the shipper opening the draft PR after PASS, with the hook allowing it. A denial is not part of a normal run.
5. Show the run log for that run at .git/areteloop/runs/<run id>/events.jsonl with schema-validated output and the stop reason.
If you also want to show a denial, do it as a separate segment labelled "deliberately triggered, not part of a normal run", and say which check denied it (role, mode or verdict). Do not label a role or mode denial as a verdict denial.
Keep it under about 2 minutes.

LIMITATIONS TO STATE UP FRONT [F14, F13]
- Only macOS and small Node.js samples were tested end to end. Other stacks, large repos and other OSes were not.
- About twenty approval prompts per full run in default permission mode.
- A roadmap does not re-plan after a failed milestone. Resume retries it.
- The hook cannot cross-check the tester's reported exit codes. The README mitigation is that the judge re-runs checks, but neither report is verified by the hook. State both.
- Guard shell filtering is best-effort.
- The push and PR guard covers areteloop's own agents, not the user or the main session.
- There is no wall-clock timeout, and cost is not recorded per run.
- It is not in Anthropic's plugin directory; it installs from the repo's own marketplace. [F15] The reason (directory accepts workflows, hooks and scripts only from Verified organizations) comes only from the project's README. Before posting, confirm it against an Anthropic source you can link, or say only what you can show: it is not in the directory and installs from its own marketplace.
- UNCONFIRMED, not a documented limitation: that it does not fit a repo with no automated checks. No fact, README line or recorded run says this. It is only your expectation that the gate has little evidence there. State it as your expectation, or confirm how the workflow behaves with no required checks by reading loop.js (around line 580) or by a run, before saying more.

QUESTIONS READERS WILL ASK, WITH SOURCED FACTS (restate in your own words)
- "Isn't the judge just another LLM?" Yes. That is why it is one of four conditions, and a judge PASS cannot override a failing test. [F4] If you confirm it, say the rule is covered by a mocked-agent test in tests/loop.test.mjs: with a failing required check the run stops and the judge is not invoked. Say you have not seen it in a recorded run.
- "Who checks the exit codes?" The tester reports them, the judge re-runs checks per the README, and the hook cannot cross-check either report. This is a known gap. [F14]
- "What stops it burning money?" Caps on iterations, stalls and agent invocations, enforced in JavaScript. There is no wall-clock timeout and no per-run cost record. Observed headless cost was about $0.6 to $2.1. [F3, F11, F13, F14]
- "Can it push something bad?" Scoped: the hook denies git push and gh pr create for every areteloop agent except the shipper. The shipper is allowed only in pr mode, after a latest judge PASS with no later builder or simplifier output, and only for the exact run branch or a draft PR. The hook does not restrict you or the main session. By default it never pushes unless asked, never force-pushes, tags, releases or deploys, and never merges into your base branch (it merges parallel builder lanes into the run branch). CI and human review still decide. [F5, F7, F14]
- "Why not a prompt?" Prompts are followed on a best-effort basis. Here the order and the stop rule are code you can read. [F3]
- "Does it work on my stack?" Unknown. Only small Node.js samples on macOS were tested. [F13, F14]
- "Why a custom marketplace?" [F15] with the caveat above.
- Do not compare against other loop plugins. No fact supports claims about them.

HN RULES
- Title: plain, Show HN prefix, under 80 characters (the limit is not officially confirmed). No uppercase emphasis, no exclamation points, no site name, no editorializing. Title is left empty on purpose.
- Link to https://github.com/kiyeonjeon21/areteloop. Post the first comment yourself with the backstory, the limits and what kind of technical feedback you want (for example, where the gate design is weak).
- Replies must also be written by you, not generated or AI-edited.
- Do not solicit engagement from anyone, including friends, colleagues or other channels. Let the post stand on its content. Do not automate posting.
- Be present for several hours to answer. Answer critiques on the gate design directly, and concede real gaps.
- Use no unverified numbers: no popularity counts, user numbers or testimonials. Do not use em dashes.
- Disclose AI assistance where you used it for preparation. The posted text must be yours.

## Media briefs

kleosloop did not create these assets. Make them, or skip them.

- video: Terminal recording (asciinema or screen capture, about 2 minutes, to be made by the author, not yet created) of one real areteloop run on a small Node.js repo with real tests. Show: starting with one small requirement; phases in order with check exit codes and the gate result; PASS or an honest stop reason such as build_failed; in pr mode, the draft PR opened by the shipper after PASS; the run log at .git/areteloop/runs/<run id>/events.jsonl with a schema-validated output. If a failure-then-fix is shown, it must be seeded on purpose and labelled as seeded. Any hook denial must be a separate segment labelled as deliberately triggered, naming the check that denied it. No unlabelled staging. (alt text: Terminal recording of an areteloop run showing phases, check exit codes, the gate result and the run log.)
- screenshot: Optional: an excerpt of events.jsonl for one run in .git/areteloop/ showing schema-validated agent outputs and a stop reason such as build_failed. Not yet created. (alt text: Excerpt of an areteloop run log with schema-validated agent outputs and a stop reason.)

## Disclosure

This brief was prepared with AI assistance. Hacker News does not allow generated text, so no post text, title, comment or reply is provided. The author writes the title, the first comment and all replies in his own words.

## Before you post

- [ ] Please don't put generated text in HN posts. Write your text yourself. kleosloop therefore prepares a brief (facts, angle, demo plan, rules), never ready-to-paste text. ([source](https://news.ycombinator.com/newsguidelines.html))
- [ ] Please don't automate posting. ([source](https://news.ycombinator.com/newsguidelines.html))
- [ ] Don't solicit upvotes, comments, or submissions. Don't ask friends to upvote or comment. ([source](https://news.ycombinator.com/showhn.html))
- [ ] Show HN is for something people can try. Blog posts, sign-up pages and landing pages are off topic, and minor releases do not qualify. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No uppercase for emphasis, no exclamation points, no site name, do not editorialize. ([source](https://news.ycombinator.com/newsguidelines.html))
- [ ] Please don't use HN primarily for promotion. It's ok to post your own stuff part of the time. ([source](https://news.ycombinator.com/newsguidelines.html))
- [ ] Never ask for upvotes, likes, stars or reshares. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No fake or AI-generated testimonials or reviews, and no fake social proof such as bought followers or views. ([source](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials))
- [ ] Say plainly that the product is yours when that is not obvious from the post. ([source](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking))
- [ ] Read the target community's own rules today; they change.
- [ ] Check every link opens.

## Posting notes

Manual only. Do not automate posting. Planned about 9 days after the campaign start (publishAfterDays 9). Before posting, check that: (1) the terminal recording exists, shows only steps from a real run, and labels any seeded failure or deliberately triggered denial as such, in the recording and in your first comment; (2) you have read plugin/scripts/guard.mjs (publishBlocker) and your wording matches it: every areteloop agent except the shipper is denied, the shipper is allowed only in pr mode after a latest PASS with no later builder or simplifier output and only for the exact run branch or a draft PR, and the user and main session are not restricted; (3) README line 25 (unscoped "denies git push") and line 28 (unqualified "never merges") are edited to match the scoped wording in this brief, so your comment and the README do not contradict each other, and you never say "never merges" without the qualification that parallel builder lanes are merged into the run branch; (4) README line 27 agent count matches plugin/agents/ (ten files) or you quote no number; (5) you sorted the 12 README table rows into passed the gate, reached the judge and failed, and plan-only or stopped earlier, and you describe the roadmap run as needing two retries before passing on the third resume; (6) you do not claim a judge PASS was overridden by a failing exit code unless a real run shows it, and you describe the test at tests/loop.test.mjs line 157 as asserting that the run stops and the judge is not invoked, after confirming the name; (7) the Anthropic directory reason is confirmed against an Anthropic source you can link, or omitted; (8) first-run feedback from earlier channels shows no blocking install problem; (9) the repo is public, the v0.2.1 tag is pushed, and the install works on a clean machine: the two commands, then /reload-plugins or a new session; (10) the README limitations match the brief; (11) the "no repo with automated checks" point is stated only as your expectation unless you confirmed it in loop.js or by a run; (12) you can stay online for several hours and write all replies yourself. Post as a Show HN with a plain title written by you, linking to https://github.com/kiyeonjeon21/areteloop, and add your own first comment. Do not solicit engagement from anyone. After posting, record the item URL so points and replies can be read from the official Firebase API. If no recording exists or an install blocker is open, do not post.

## After you post

Record the real URL so kleosloop can verify it and measure it later:

```text
/kleosloop:distribute --record hackernews-show-hn <url>
```
