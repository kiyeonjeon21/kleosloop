# Channels

kleosloop enforces the rules in `plugin/references/channels.json`.
This page explains them.
Checked 2026-11-30; platform rules change, so the package checklist always asks you to read the community's current rules.
Run `/kleosloop:status` and then the `capabilities` command it mentions to see the matrix from your installed version.

## Integration status

| Status | Meaning |
| --- | --- |
| supported-verified | Supported, and verified by a recorded real run |
| supported-unverified | Implemented, tested against fakes, not yet verified against the real platform |
| manual-only | kleosloop prepares a package; you publish it yourself and record the URL |
| unsupported | Not supported |
| needs-credentials | Requires additional credentials |
| needs-paid-api | Requires paid API access |

## Capability matrix (v0.1.0)

| Channel | Status | Draft | Validate content | Publish | Schedule | Verify | Metrics | Feedback |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| GitHub | supported-unverified | post (release, discussion) | local | official CLI (`gh`), after approval | unsupported | official CLI | official CLI | official CLI (discussions) |
| Hacker News | manual-only | brief for a human author | local | manual | unsupported | official API | official API | official API |
| Reddit | manual-only | post | local | manual | unsupported | user-reported | user-reported | unsupported |
| LinkedIn | manual-only | post, carousel, video script | local | manual | unsupported | user-reported | user-reported | unsupported |
| X | manual-only | post, thread, video script | local | manual | unsupported | user-reported | user-reported | unsupported |
| Blog or newsletter | manual-only | article, technical post, newsletter, landing copy | local | manual | unsupported | user-reported | user-reported | unsupported |

"Local" validation means the deterministic checks in the campaign workflow, against the limits below.
"User-reported" means kleosloop records the URL or the numbers you give it and marks them as not verified.

## Rules per channel

### GitHub

- Formats: `release` (target `owner/repo@tag`) and `discussion` (target `owner/repo#Category`).
- Releases are created only for tags that already exist (`--verify-tag`) and always as drafts; you publish the draft on GitHub.
- kleosloop never edits or overwrites an existing release or discussion.
- No automated starring, following or coordinated activity ([Acceptable Use Policies](https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies)).
- Metrics: stars, forks and watchers (totals), traffic views and clones (last 14 days, push access needed), top referrers, release downloads, discussion comments and reactions.

### Hacker News

- kleosloop writes a brief, not a post: facts worth mentioning with their sources, the angle, what to demo, likely questions, and the rules. The title field must stay empty.
- Why: "Please don't put generated text in HN posts. Write your text yourself" and "please don't automate posting" ([guidelines](https://news.ycombinator.com/newsguidelines.html)).
- Show HN is for something people can try; never ask anyone to upvote or comment ([Show HN](https://news.ycombinator.com/showhn.html)).
- At most one Hacker News deliverable per campaign; no UTM parameters.
- After you post, record the item URL; points and comments are read from the [official API](https://github.com/HackerNews/API).

### Reddit

- One deliverable per subreddit (the target), and drafts for different subreddits must not be near-duplicates ([Responsible Builder Policy](https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy)).
- Read each subreddit's own rules; moderators decide what counts as spam ([Spam](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam)).
- AI-modified content must not present itself as human-generated ([Reddit AI policy](https://support.reddithelp.com/hc/en-us/articles/41180423371156)).
- Title up to 300 characters (not confirmed by an official page), body up to 40,000, at most 3 links.

### LinkedIn

- Posts up to 3,000 characters ([LinkedIn Help](https://www.linkedin.com/help/linkedin/answer/86780)), no title, at most 2 links and 5 hashtags.
- LinkedIn prohibits bots and browser automation ([User Agreement](https://www.linkedin.com/legal/user-agreement)); kleosloop does not post.

### X

- 280 characters per post with URLs counted as 23 (vendor source), threads of up to 6 posts separated by a line with only `---`, 1 link, 2 hashtags.
- Non-API automation leads to suspension ([developer guidelines](https://docs.x.com/developer-guidelines.md)); API posting is paid ([pricing](https://docs.x.com/x-api/getting-started/pricing)). kleosloop does not post.

### Blog or newsletter

- Your own site; titles up to 120 characters.
- Disclose AI assistance where your audience or jurisdiction expects it.

## Rules for every channel

- Never ask for upvotes, likes or reshares (checked in code).
- No fake or AI-generated testimonials or reviews, and no fake social proof ([FTC rule](https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials)).
- Say the product is yours when that is not obvious ([FTC Endorsement Guides](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking)).
- Links must be product URLs from the product context; product links on channels that allow tracking use the campaign's UTM link.

## UTM parameters

For channels with tracking, the planned link gets lowercase parameters:

```text
utm_source=<channel>&utm_medium=<social|community|referral>&utm_campaign=<campaign id>&utm_content=<deliverable id>
```

The draft must use exactly that link.
Hacker News and GitHub links stay clean.

## Researched, not implemented

- Bluesky: free API with an app password; bots should self-label.
- DEV Community: its guidelines say AI-assisted articles should not promote your own product, so kleosloop does not draft for DEV.
- Threads, Mastodon, Instagram: official APIs exist; not implemented.
- Product Hunt: an official MCP server prepares draft launches with human confirmation; not implemented.
- YouTube: kleosloop writes video scripts and briefs only.

Sources for all of these are in docs/RESEARCH.md.
