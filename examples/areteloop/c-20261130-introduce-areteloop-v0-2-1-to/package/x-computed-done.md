# x-computed-done (X, post)

Campaign: c-20261130-introduce-areteloop-v0-2-1-to. Version 2. Content hash: `4d790ea65dcf2a47997f373bda286d45202845c72d1fcf747092213393059211`.
Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.

- Channel: X (manual-only)
- Target: your own account
- Audience: S1 - Claude Code users following plugin and agent-workflow talk
- Publish: manually, by you
- Suggested timing: 3 day(s) after the campaign starts
- Link: https://github.com/kiyeonjeon21/areteloop?utm_source=x&utm_medium=social&utm_campaign=c-20261130-introduce-areteloop-v0-2-1-to&utm_content=x-computed-done

## Text

```text
Claude Code says done, the tests fail.

I built areteloop, a Claude Code plugin, where done is computed: checks must pass by exit code, and a judge PASS can't override a failing test. Early v0.2.1, MIT, tested on small Node.js repos on macOS. Try it:
https://github.com/kiyeonjeon21/areteloop?utm_source=x&utm_medium=social&utm_campaign=c-20261130-introduce-areteloop-v0-2-1-to&utm_content=x-computed-done
```

## Disclosure

Drafted by an AI assistant (kleosloop Channel Specialist). A person must review, edit into their own words and publish it manually.

## Before you post

- [ ] Non-API automation (scraping, browser automation) results in permanent suspension. ([source](https://docs.x.com/developer-guidelines.md))
- [ ] Each post is limited to 280 characters for non-Premium accounts, with every URL counted as 23 characters. Separate thread posts with a line containing only ---. ([source](https://developers.buffer.com/guides/character-limits.md))
- [ ] Never ask for upvotes, likes, stars or reshares. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No fake or AI-generated testimonials or reviews, and no fake social proof such as bought followers or views. ([source](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials))
- [ ] Say plainly that the product is yours when that is not obvious from the post. ([source](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking))
- [ ] Read the target community's own rules today; they change.
- [ ] Check every link opens.

## Posting notes

Single post, about 274 counted characters (URL counts as 23), under the 280 limit, no hashtags. Recount after any edit; headroom is only about 6 characters. Post manually, no automation. Planned for about 3 days after launch (publishAfterDays 3). Before posting, check that the v0.2.1 tag is pushed, the repo is public, and the tracked link resolves. This is the control (pain hook) for the hook-pain-vs-safety experiment, so keep the hook line if a safety variant is posted too. Do not ask for likes or reshares. Prepared replies for questions: (1) verified only on small Node.js samples, end-to-end runs on macOS only, other stacks and OSes untested; (2) a full run in default permission mode prompts for approval about twenty times; (3) tester exit codes are not cross-checked by the hook, so the exit-code evidence is as reported by the tester agent; (4) a judge PASS cannot override a failing test, but the hook does not independently re-run checks; say this plainly and point to the README limitations list. Ask repliers for stack, OS and where the first run stopped.

## After you post

Record the real URL so kleosloop can verify it and measure it later:

```text
/kleosloop:distribute --record x-computed-done <url>
```
