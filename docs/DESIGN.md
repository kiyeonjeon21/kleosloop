# Design

This file records the main design decisions and the reasons for them.
Facts behind them are in docs/RESEARCH.md.

## Principles

- Simplicity first: Node.js built-ins, plain files, two workflow scripts.
- Authenticity over volume: fewer, better deliverables; community channels get contributions, and Hacker News gets a brief for a human author.
- Evidence over assumptions: claims cite facts, numbers must appear in facts, findings need sources, learnings need evidence.
- Distribution and learning over content generation: the loop continues past drafting into approval, publication records, measurement and learning.
- Conversion over vanity metrics: metrics are classified (engagement, traffic, interest, conversion, negative) and the analyst must keep them apart.
- Deterministic orchestration: order, loops, gates and stop conditions are code.
- Human control over external side effects: approval by content hash, confirmation forced by the hook, official interfaces only.
- Local-first: everything lives in `<project>/.kleosloop/`.

## Decisions

### The workflow decides; agents produce

Each agent returns schema-validated output; the workflow script decides what happens next.
Plan validation, the deterministic content checks, the gate, the revision loop, stop conditions, learning status and experiment verdicts are all JavaScript.
A model is used only for what needs judgment: analysis, writing, review, and the judge's assessment of conditions code cannot check.

### Args come from disk, through the hook

A skill's model would otherwise copy a large JSON object into the Workflow call, and could mistype or alter it.
`state.mjs prepare` writes the full run context to `.kleosloop/runs/<run>/args.json`; the skill passes only `{"runId"}`; the PreToolUse hook replaces the args with the file's content (verified in a spike, see RESEARCH.md).
The hook also refuses to start a run twice, or a run that was not prepared.

Rejected: passing the context inline (copy errors), letting agents read the state files (the workflow could not then run deterministic checks on content it never saw).

### Evidence is written by the hook as it arrives

The PostToolUse hook files every agent output immediately: context, research, positioning, plan, source, each draft version, each review and verdict.
A run that is interrupted loses nothing that finished, and `/kleosloop:resume` rebuilds the workflow input from those files.
The workflow's own decisions arrive at the end, in a compact report the recorder agent can only copy (a schema constant); the hook applies them (package, demoted pillars, excluded findings, learning status).

Rejected: native `resumeFromRunId` as the main mechanism (same session only).

### The gate cannot be argued with

A draft passes only if:

1. every deterministic check passes;
2. the reviewer reported no blocking finding (blocking, high or critical, with evidence);
3. the judge returned PASS;
4. every condition the judge must assess is reported and met;
5. the plan-level conditions (objective, audience, measurement) hold.

The judge is called only when 1 and 2 hold, and it can only add failures.
A score is recorded but never decides.
BLOCKED drafts leave the loop, and so does a draft with a blocking finding the reviewer marks as not fixable by revision (for example a target that does not exist); the same failure twice stops revising that draft.

### Problems with facts are shared

Each draft is reviewed in its own context, so a problem one reviewer finds in a shared fact would otherwise stay with that draft.
The first real campaign showed this: one reviewer found that a README statement overstated what the code does, while drafts citing the same statement passed.
Reviewers therefore report problems with the facts themselves (`factIssues`, with evidence).
The workflow records each one, shows it to every later writer, reviewer and judge as `knownProblems` on the fact, marked `doNotCite`, and reopens any draft that already passed while citing it.
A disputed fact cannot be cited at all until the context is corrected: a claim that cites it fails the deterministic checks, so such a draft goes back to its writer without a review or a judge.
An earlier version allowed citing a disputed fact if the claim was qualified, and reopened passed drafts for every new wording of a known dispute.
A real campaign (issue #2) showed both failing together: reviewers restated the same disputes in their own words every round, writers kept citing the facts, every passed draft was reopened every round, and the run ended `no_progress` with nothing packaged after spending most of its tokens on review.
Whether a claim is qualified enough is a judgment no code can check, while whether a draft cites a fact is; so a fact is disputed once, the first time, and the fix belongs in the product context.
The report names the facts to correct, the hook stores the dispute on the fact in `product.json` (at most three wordings), later runs see it, and `/kleosloop:status` lists it until the source is fixed and `/kleosloop:init --refresh` rebuilds the context without the old disputes.

### Fact sources are checked in code

`prepare` passes the list of repository files, and the workflow checks that every `file` source names a file or directory that exists.
A fact that fails goes back to the product analyst once with the problem; if it still fails, it stays in the context but no draft can cite it, and the report and `/kleosloop:status` name it.
Before this check, a source path the analyst got wrong was first found by launch reviewers, per draft, in the most expensive phase (issue #3).
kleosloop does not check that the statement's wording appears in the file: facts are paraphrases, so a text match would fail correct facts, and reviewers already compare claims with sources.
Without a complete file list (outside git, or more than 5,000 files) nothing is judged.

### Facts the planner cannot know are collected for it

`state.mjs prepare` asks `gh` which tags already have a GitHub release and whether discussions are enabled, and in which categories.
Plan validation rejects a release for a tag that does not exist or already has a release (kleosloop never edits published releases), and a discussion in a category that does not exist.
The first real campaign planned both mistakes before this check existed; the reviewer then spent three rounds on a deliverable no rewrite could fix.

### Revise only what failed

Passed drafts are frozen at their version; only failed drafts go back to the channel specialist, with the exact reasons and fixes.
Drafts that passed in an earlier run are re-checked deterministically on resume and not reviewed again.

### Independence

The reviewer and the judge run in fresh contexts and see the draft, the facts, the channel rules and the objective, never the writer's reasoning.
Their default model (`fable`) differs from the writer's (`opus`).
Agents receive only the context their task needs, never the conversation.

### Facts, visibility and private repositories

A fact can back public content only if it is marked public and, when it comes from code or git history, the repository is public.
The product analyst is told to mark internal anything from private code, internal docs, customer data or unreleased work; the code enforces the repository rule regardless.
`prepare` asks `gh` for the visibility; when `gh` fails (not installed, not logged in, or inside Claude Code's sandbox), an anonymous `git ls-remote` that succeeds proves the repository public.
If neither answers, the visibility is unknown and treated as private, and the report's `repoIssues` say why, in code, instead of leaving the analyst to ask the user whether the repository is public.

### Publishing is a script, not an agent

The Publisher role is `state.mjs publish`, deterministic code, as the brief allowed ("deterministic scripts where possible").
No agent can run commands, so no agent can publish, and a prompt-injected agent has nothing to call.
The script checks, in order: the item passed the gate and is in the package; its current content hash equals the packaged hash and the approved hash; there is no earlier publication; the campaign limit; the GitHub login and that it is the approved account; whether the release or discussion already exists.
Only then does it create, then reads GitHub back to verify the content.
If the outcome is unclear it records `unknown` and never retries blindly; the next attempt looks before it creates.

### Only official interfaces

GitHub publishing uses the official `gh` CLI with the user's existing login.
Hacker News is read through its official read-only API.
Every other channel gets a manual publishing package.
Browser automation is not used for posting: LinkedIn, X and Reddit prohibit it, and Hacker News asks people not to automate posting.
Real API integrations for other channels (for example Bluesky, Mastodon or a scheduler such as Postiz) fit the same shape as `channels.mjs` and the capability matrix, but are not built until a user needs and can verify them.

### Draft-only by default

Every skill except `/kleosloop:distribute` is draft-only.
Distribution needs that explicit command, an approval of exact hashes, and a confirmation Claude Code shows because the hook asks.
Headless runs cannot approve or publish: the hook's `ask` blocks those commands without a person, even in bypass mode.

### Learning is conservative

One post is an observation (confidence at most 0.4).
A pattern across posts is a hypothesis (at most 0.6).
Validated (at most 0.9) needs evidence from two campaigns or a supported experiment.
Experiment verdicts are arithmetic against the planned minimum sample and lift; too little data is inconclusive.
Learnings have a review date (90 days) and are flagged when the product context changed; they can be superseded or invalidated, and the log is append-only.

### Configuration

Defaults work without configuration.
Optional files: `~/.claude/kleosloop.json` (user) and `.kleosloop/config.json` (project), with `limits`, `models`, `channels` and `research`; flags override both.
Plugin `userConfig` is not used, because install does not prompt for it in every path and its values are not visible to the scripts the skills run.

## Areteloop integration

kleosloop works without areteloop and does not read areteloop's internal state.
The contract is files:

- In: `--notes <file>` takes release notes, a changelog section or a pull request body (for example the one areteloop's shipper writes) as campaign input. Claims from it still need facts.
- Out: `/kleosloop:optimize` writes feature requests as Markdown requirements with acceptance criteria to `.kleosloop/handoff/`, which a person can pass to `/areteloop:run "$(cat <file>)"`. kleosloop never starts engineering work or edits a backlog.

## What was left out on purpose

- A scheduler: Claude Code's scheduling options cannot run user-invoked plugin skills with local files (see RESEARCH.md); cron with `claude -p` is documented instead.
- A database, a vector store, a server, telemetry.
- An adapter framework for channels nobody can verify yet.
- Automated replies, messages, ads or any spending.
