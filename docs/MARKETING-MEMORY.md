# Marketing memory

kleosloop keeps what it learns about a product in `<project>/.kleosloop/`, as plain JSON, JSONL and Markdown.
Every later run reads it: the planner sees active learnings, the reviewer and judge see the facts, and resume continues from it.

## Layout

```text
.kleosloop/
  .gitignore                 runs/, history/, metrics and feedback stay out of git
  config.json                optional: limits, models, channels, research
  product.json               product context, sourced facts, open questions (versioned)
  brand.json                 voice, tone, words to avoid (versioned)
  audience.json              segments and where they are (versioned)
  positioning.json           ICP, USP, pillars backed by facts, hypotheses (versioned)
  research/<run>.json        findings with source URL, date, kind, confidence
  campaigns/<campaign>/
    campaign.json            request, status, stage, context version
    plan.json                objective, channels, deliverables, measurement, experiments
    source.json              the core story
    content/<deliverable>/v<n>.json   every draft version
    reviews.jsonl            review findings per draft version
    verdicts.jsonl           judge verdicts per draft version
    report.json              the last run's result for this campaign
    results.jsonl            every run's result
    package/                 index.json, README.md and one .md per passed deliverable
    approvals.jsonl          your approvals, by content hash
    publications.jsonl       publication attempts and results
    metrics.jsonl            collected and reported metrics
    feedback.jsonl           collected public comments
    engagement.json          themes, questions, reply drafts (never sent)
    analysis.json            measurement analysis
    recommendations.json     next-campaign recommendations
  learnings.jsonl            append-only knowledge log
  experiments.jsonl          experiment evaluations
  handoff/<run>-<n>.md       feature requests as engineering requirements
  history/                   earlier versions of the versioned files
  runs/<run>/                run.json, args.json, events.jsonl, result.json
```

You may edit `product.json`, `brand.json`, `audience.json`, `positioning.json`, `plan.json` and `source.json` by hand; later runs use your version.
Editing a draft file after packaging invalidates its package hash and any approval.

## Records

### Facts (product.json)

```json
{ "id": "F3", "statement": "...", "source": "README.md", "sourceType": "file", "visibility": "public" }
```

`sourceType` is `file`, `url`, `git`, `release-notes` or `user`.
Only public facts back public content, and for a private repository facts from code or git history are never public.
Two fields are added by kleosloop, never by the analyst, and dropped when the context is rebuilt:

- `disputed`: problems reviewers found with the fact itself, with evidence (at most three). No draft can cite a disputed fact.
- `sourceProblem`: the latest source check failed, for example the cited file does not exist. No draft can cite the fact until the check passes again.

### Metrics (metrics.jsonl)

```json
{ "id": "M-<run>-3", "campaignId": "...", "artifactId": "hn-show", "channel": "hackernews", "metric": "points", "kind": "engagement", "value": 57, "unit": "points", "source": "hackernews-api", "window": { "label": "last 7 days", "end": "..." }, "collectedAt": "...", "limitations": "..." }
```

`kind` is `engagement`, `traffic`, `interest`, `conversion` or `negative`.
`source` is `github-cli`, `hackernews-api` or `user-reported`.
A metric that could not be read is stored with `value: null` and the reason, never estimated.

### Learnings (learnings.jsonl)

```json
{
  "id": "L-<run>-C1", "claim": "...", "kind": "observation", "status": "active",
  "evidenceIds": ["M-...", "FB-..."], "source": "kleosloop learn run <run>",
  "productId": "...", "campaignId": "...", "channel": "hackernews", "audience": "...", "scope": "...",
  "confidence": 0.3, "limitations": "...", "createdAt": "...", "measurementWindow": "...",
  "reviewAfter": "...", "contextVersion": "..."
}
```

- `kind`: `observation` (one data point), `hypothesis` (a pattern across posts), `validated` (two campaigns, or a supported experiment).
- Code caps `confidence` per kind (0.4, 0.6, 0.9) and downgrades a kind the evidence does not support.
- A candidate whose evidence is already covered by an existing learning is dropped unless it supersedes it.
- `status`: `active`, `superseded` (with `supersededBy`) or `invalidated` (with a reason).
- The file is a log: a status change is a new line with the same `id`, and the last line wins.

### Experiments

A plan's experiment changes one variable and states a primary metric, a minimum sample and a minimum relative lift.
`/kleosloop:learn` computes the verdict without a model: `supported`, `refuted` or `inconclusive` (missing data, sample too small, control 0, or difference below the threshold).

## Keeping knowledge current

- Product context older than 90 days, research older than 60 days, and learnings past their `reviewAfter` date are listed under "Needs review" by `/kleosloop:status`.
- A learning recorded against an older product context version is flagged as `contextChanged`.
- Stale learnings still reach the planner, marked as stale; invalidated and superseded ones do not.
- `/kleosloop:learn` can invalidate or supersede learnings when new evidence contradicts them, and you can do it yourself:

```text
node <plugin>/scripts/state.mjs invalidate <learning id> <reason>
```

## What is not stored

- Credentials of any kind.
- Commenters' user names (a pseudonymous hash instead).
- The conversation.
- Cost or token usage, which the workflow runtime does not expose.
