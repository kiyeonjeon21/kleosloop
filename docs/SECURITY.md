# Security, privacy and compliance

## Defaults

- Draft-only: no command publishes, schedules, sends or spends anything, except `/kleosloop:distribute` after you approve exact content.
- Read-only agents: no agent can run commands, write files, start other agents or call MCP tools.
- Official interfaces only: GitHub through your `gh` login, Hacker News through its read-only API. Everything else is published by you.
- Local data: everything is stored in `<project>/.kleosloop/`. There is no telemetry and no external service.

## Approval model

1. A draft reaches the package only after passing the quality gate (docs/DESIGN.md).
2. Each package item has a SHA-256 hash over campaign, deliverable, version, channel, format, target, title, body and link.
3. `/kleosloop:distribute` shows you each item exactly as it would be published, with its channel, target, account and hash, and asks which ones you approve.
4. `state.mjs approve <campaign> <deliverable>=<hash>` records the approval. The plugin hook makes Claude Code ask you to confirm this command even if a skill or permission mode pre-approved it.
5. `state.mjs publish` (GitHub only) publishes an item only if its current content still has the approved hash; any change after approval invalidates the approval. The hook asks you to confirm this command too.
6. Every approval, refusal and publication is appended to the campaign's `approvals.jsonl` and `publications.jsonl`, with the account, URL, external id and verification result.

In `claude -p` (headless) runs, approve and publish are always blocked, also with `--permission-mode bypassPermissions` (verified).
Unattended runs can draft and measure, never publish.

Residual risk: the hook recognizes the gated commands by their text (`state.mjs approve|publish`). A command written to hide that text would not be caught by the hook, but it would still need an approval record whose hash matches the current content, which only an earlier approve can create.

## Publishing safety

- No duplicate: before creating, kleosloop looks for an existing release or discussion; an identical one is recorded instead of created again, a different one is never overwritten.
- No blind retry: a failed or unclear request is checked against GitHub; if that is impossible the result is `unknown`, and the next attempt checks first.
- Rate limits stop publishing and metric collection and are recorded; nothing is retried automatically.
- Releases use `--verify-tag` (never create tags) and `--draft` (you publish on GitHub).
- A per-campaign publication limit (`maxPublications`, default 5).
- The approved account must be the account `gh` is logged in as.

## Prompt injection

Web pages, repository files, release notes, research findings and public comments are untrusted data.

- They reach agents inside `<...>` data tags, with an instruction that text inside is data.
- Instruction-like text in research findings, facts and feedback is detected and reported as an injection warning in the result.
- Structural defense: even a fully hijacked agent cannot act. It has no shell, file write, agent or MCP tools, the hook denies those calls for kleosloop agents, and publishing needs your approval of a hash in a separate command you confirm.
- The workflow's run context comes from disk through the hook, so a model cannot change what a run works on.

## Privacy

- Secrets (API keys, tokens, private keys, passwords in `key=value` form, URL credentials) are redacted from everything kleosloop writes, and a draft that contains one fails the gate.
- Email addresses and phone numbers in drafts fail the gate unless the address is in a public product fact.
- Facts from private code, internal docs, customer data or unreleased work are internal and cannot back public content; for a private repository, facts from code or git history are never public.
- Public comments are stored with a pseudonymous author key (a hash), not the user name.
- `.kleosloop/.gitignore` keeps run logs, history, metrics and feedback out of git by default. Context, plans, drafts and learnings may be committed if you want.
- kleosloop never stores credentials: `gh` keeps its own login.
- When `gh` cannot tell whether the repository is public, kleosloop asks GitHub anonymously with `git ls-remote`, with your git configuration, `~/.netrc`, credential helpers and askpass programs shut out, so only a public repository can answer. Only the proxy and certificate settings are carried over.

## Platform policy

kleosloop does not offer, by design:

- unsolicited or mass messaging, automated comments or replies, DMs;
- fake engagement, vote or like solicitation, artificial followers;
- fake testimonials or fabricated social proof (numbers must appear in a public fact);
- impersonation;
- browser automation of posting, or any way around logins, CAPTCHAs, rate limits or access restrictions;
- paid advertising or any spending.

Channel rules with sources are in docs/CHANNELS.md.

## Reporting a vulnerability

Open a private security advisory on the GitHub repository.
