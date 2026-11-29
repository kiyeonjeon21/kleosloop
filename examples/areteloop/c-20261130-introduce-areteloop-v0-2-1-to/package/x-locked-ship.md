# x-locked-ship (X, post)

Campaign: c-20261130-introduce-areteloop-v0-2-1-to. Version 2. Content hash: `abb776af609d3827c28c21416d24aeb2c49558f33b94b4787412ce561fbe3e80`.
Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.

- Channel: X (manual-only)
- Target: your own account
- Audience: S2 - engineers wary of agents pushing unreviewed work
- Publish: manually, by you
- Suggested timing: 6 day(s) after the campaign starts
- Link: https://github.com/kiyeonjeon21/areteloop?utm_source=x&utm_medium=social&utm_campaign=c-20261130-introduce-areteloop-v0-2-1-to&utm_content=x-locked-ship

## Text

```text
areteloop (Claude Code): ship is locked without a PASS.
A hook denies git push and gh pr create without a PASS. Work stays on its own branch; never merges or force-pushes.
v0.2.1, early: small Node.js repos on macOS only.
Try it on a small repo with tests.
https://github.com/kiyeonjeon21/areteloop?utm_source=x&utm_medium=social&utm_campaign=c-20261130-introduce-areteloop-v0-2-1-to&utm_content=x-locked-ship
```

## Disclosure

Drafted with AI assistance; the author reviews and posts it manually.

## Before you post

- [ ] Non-API automation (scraping, browser automation) results in permanent suspension. ([source](https://docs.x.com/developer-guidelines.md))
- [ ] Each post is limited to 280 characters for non-Premium accounts, with every URL counted as 23 characters. Separate thread posts with a line containing only ---. ([source](https://developers.buffer.com/guides/character-limits.md))
- [ ] Never ask for upvotes, likes, stars or reshares. ([source](https://news.ycombinator.com/showhn.html))
- [ ] No fake or AI-generated testimonials or reviews, and no fake social proof such as bought followers or views. ([source](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials))
- [ ] Say plainly that the product is yours when that is not obvious from the post. ([source](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking))
- [ ] Read the target community's own rules today; they change.
- [ ] Check every link opens.

## Posting notes

Post manually from the author's account, no automation, no hashtags. Planned for 6 days after launch (publishAfterDays 6). Length is about 279 characters with the URL counted as 23, so paste it into X and confirm the counter shows no overflow. Revision: the opening no longer says "nothing leaves"; it uses the README wording "ship is locked", and the guard is described only as a hook on git push and gh pr create. Do not add totals like "never leaves" when editing, because the README calls guard shell filtering best-effort. Check first that the v0.2.1 tag is pushed and the repo is public. Do not ask for reshares. Same length, maturity line, link and call to action as the control, so only the hook differs.

## After you post

Record the real URL so kleosloop can verify it and measure it later:

```text
/kleosloop:distribute --record x-locked-ship <url>
```
