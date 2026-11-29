# Example: areteloop campaigns

Real output of kleosloop on the public areteloop repository (v0.2.1), 2026-11-30, draft-only.
Nothing here was published.

- `product.json`: the product context from `/kleosloop:init`, with the facts reviewers later disputed.
- `c-20261130-introduce-areteloop-v0-2-1-to/`: the first launch (runs 4 and 5 in docs/USAGE.md). Five of six deliverables passed; the GitHub discussion was blocked because the repository has discussions turned off.
- `c-20261130-get-first-run-reports-from-cla/`: an X-only campaign (runs 6 and 7). All four drafts passed.

Each `package/` folder is what you would publish from: one file per passed deliverable, with the exact text (or, for Hacker News, a brief for the human author), the target, the channel rules to check and how to record the URL.
These packages were produced before the checklist fix, so they still list two rules about kleosloop itself ("kleosloop does not call the X API", "kleosloop does not post to Reddit").
The release item would be refused by `/kleosloop:distribute`, because v0.2.1 already has a published release and kleosloop never edits one; plans made now reject it up front.
