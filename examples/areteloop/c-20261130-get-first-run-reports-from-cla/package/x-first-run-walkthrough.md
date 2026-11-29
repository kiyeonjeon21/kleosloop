# x-first-run-walkthrough (X, thread)

Campaign: c-20261130-get-first-run-reports-from-cla. Version 3. Content hash: `74296539c4620b08c1c448ef80d1de6e2d77af0f1aff1756bee961683eaa3a50`.
Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.

- Channel: X (manual-only)
- Target: your own account
- Audience: S1 and S2 - Claude Code users deciding whether a first run is worth the time and usage
- Publish: manually, by you
- Suggested timing: 2 day(s) after the campaign starts
- Link: https://github.com/kiyeonjeon21/areteloop?utm_source=x&utm_medium=social&utm_campaign=c-20261130-get-first-run-reports-from-cla&utm_content=x-first-run-walkthrough

## Text

```text
What a first run of areteloop involves, so you know what to expect.

It is a Claude Code plugin that loops Define, Plan, Build, Test, Review, Simplify and Judge, and ships only on PASS.

v0.2.1, early. Thread:
---
Requirements: Claude Code 2.1.323+ with dynamic workflows enabled (on Pro, enable in /config), Node.js 20+, git.

Install:
/plugin marketplace add kiyeonjeon21/areteloop
/plugin install areteloop@areteloop

Then /reload-plugins or start a new session.
---
Start with /areteloop:run and one scoped requirement.

Since v0.2.1 you can also ask Claude for areteloop by name, in your own words.

By design, requests that do not mention it do not start it.
---
What to expect: the work happens on its own areteloop/<run id> branch, and it refuses to start on uncommitted changes.

In default permission mode my full run asked for approval about twenty times.

Default hard caps: 5 iterations, 60 agent invocations.
---
Headless runs cost about $0.6 to $2.1 each in my tests on small Node.js sample projects, as claude -p reports it.

A run may stop with needs_clarification (ambiguous requirement) or build_failed and ship nothing. Stopping beats shipping unverified work.
---
Try one scoped requirement on a small Node.js repo, then open a GitHub issue with:
- OS
- how you started the run
- where it stopped and the stop reason
- rough cost, if you have it (claude -p reports it)

Failed runs count. My runs were macOS only.
https://github.com/kiyeonjeon21/areteloop?utm_source=x&utm_medium=social&utm_campaign=c-20261130-get-first-run-reports-from-cla&utm_content=x-first-run-walkthrough
```

## Disclosure

Posted by the author of areteloop, from their own account. areteloop is the author's free, MIT-licensed project.

## Before you post

- [ ] Non-API automation (scraping, browser automation) results in permanent suspension. ([source](https://docs.x.com/developer-guidelines.md))
- [ ] Each post is limited to 280 characters for non-Premium accounts, with every URL counted as 23 characters. Separate thread posts with a line containing only ---. ([source](https://developers.buffer.com/guides/character-limits.md))
- [ ] Never ask for upvotes, likes, stars or reshares. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No fake or AI-generated testimonials or reviews, and no fake social proof such as bought followers or views. ([source](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials))
- [ ] Say plainly that the product is yours when that is not obvious from the post. ([source](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking))
- [ ] Read the target community's own rules today; they change.
- [ ] Check every link opens.

## Posting notes

Post by hand from the author's account, 2 days after the main source story. Every post is under 280 characters, and the last one counts the tracked URL as 23. No hashtags. Nothing has been posted. Revision: the claim that English requests were tested was removed from post 3, because the cited facts do not record the request language beyond F10's "any language" behavior. Do not add a tested-languages claim unless the README run 12 states it. Before posting, check: (1) the repo's Issues tab is enabled. (2) The README still says v0.2.1. (3) The "$0.6 to $2.1" figure, the "about twenty prompts" note and the "as claude -p reports it" wording still match the README. (4) The first-person "my tests" and "my runs" wording fits the posting account. (5) /reload-plugins is still the step the README and docs/USAGE.md give after install. Post 6 is meant to bring in first-run reports. Do not ask anyone to like or reshare, and reply to issue reports rather than to the thread's reach.

## After you post

Record the real URL so kleosloop can verify it and measure it later:

```text
/kleosloop:distribute --record x-first-run-walkthrough <url>
```
