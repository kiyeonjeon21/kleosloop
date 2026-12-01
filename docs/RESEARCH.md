# Research

This file records what kleosloop is built on, and how sure we are of each point.
Research date: 2026-11-30. Claude Code version used: 2.1.332.

Labels:

- **verified**: run and observed in this project (the experiment is described).
- **docs**: stated in official documentation (URL given), not separately tested here.
- **source**: read on an official vendor or platform page (URL given).
- **unverified**: from a secondary source, or a page that could not be read. Not relied on for behavior.
- **decision**: a design choice this project made, with the reason.

## 1. Claude Code platform

### Plugins and marketplaces

- **docs** A plugin is a directory with an optional `.claude-plugin/plugin.json`; `skills/`, `agents/`, `hooks/hooks.json`, `.mcp.json` and `workflows/` at the plugin root are discovered automatically. https://code.claude.com/docs/en/plugins/manifest-reference.md
- **docs** A plugin can ship workflows: a script in `workflows/` whose `meta.name` is `x` runs as `/<plugin>:x`. https://code.claude.com/docs/en/workflows.md
- **docs** A marketplace is a repository with `.claude-plugin/marketplace.json`; a plugin entry with `"source": "./plugin"` resolves relative to the marketplace root. https://code.claude.com/docs/en/plugins/marketplace-reference.md
- **docs** Users install with `/plugin marketplace add owner/repo` and `/plugin install <plugin>@<marketplace>`, or `claude plugin marketplace add` and `claude plugin install` from a shell. https://code.claude.com/docs/en/plugins/install.md
- **docs** An installed plugin keeps its cached copy until `version` changes; third-party marketplaces do not auto-update by default. https://code.claude.com/docs/en/plugins/loading.md
- **docs** `${CLAUDE_PLUGIN_ROOT}` changes on every update, so state must not live there. https://code.claude.com/docs/en/plugins/manifest-reference.md
- **verified** `claude plugin marketplace add <local path>`, `claude plugin install kleosloop@kleosloop`, `claude plugin details`, `claude plugin update`, `claude plugin uninstall` and `claude plugin marketplace remove` all work in an isolated `CLAUDE_CONFIG_DIR`, and the installed copy contains only the `plugin/` folder (no tests or docs).
- **verified** `claude plugin validate --strict plugin` passes. The directory profile reports that Anthropic's plugin directory would refuse the submission without a README in the plugin folder or repository root; that is now present.
- **verified** (areteloop, 2026-11-30) Anthropic's plugin directory refuses workflow scripts, hooks and script files from organizations that are not Verified. kleosloop depends on all three, so it is distributed through its own GitHub marketplace.

### Skills

- **docs** Skill frontmatter supports `description`, `argument-hint`, `disable-model-invocation`, `allowed-tools` (a pre-approval for the skill's turn, not a restriction) and dynamic context with `` !`command` ``. https://code.claude.com/docs/en/skills.md
- **verified** (areteloop) `${CLAUDE_PLUGIN_ROOT}` is substituted in `SKILL.md` text, but not inside the output of an injected command. Each kleosloop skill therefore names the state script path itself.
- **verified** (areteloop) In the default permission mode, an injected `` !`node <plugin script>` `` that `allowed-tools` covers runs; `` !`cat <plugin file>` `` does not, because `cat` may only read the working directories.
- **verified** (areteloop) A skill's `allowed-tools` apply only during the skill's own turn; a command after a workflow's completion notification asks again. kleosloop therefore finalizes runs in its hook, not with a later command.

### Subagents and models

- **docs** Agent frontmatter supports `tools`, `disallowedTools`, `model` (`sonnet`, `opus`, `haiku`, `fable`, a full model ID, or `inherit`), `effort`, `maxTurns` and `color`. Plugin agents ignore `permissionMode`, `hooks` and `mcpServers`. https://code.claude.com/docs/en/sub-agents.md and https://code.claude.com/docs/en/plugins/components.md
- **docs** Model resolution: a per-invocation model, then the agent's `model`, then `CLAUDE_CODE_SUBAGENT_MODEL`, then the parent's model; `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` forces one model. https://code.claude.com/docs/en/sub-agents.md
- **docs** Current aliases resolve to Opus 5.5 (`opus`), Sonnet 5.5 (`sonnet`), Haiku 5.5 (`haiku`) and Fable 5.2 (`fable`) on the Anthropic API. https://code.claude.com/docs/en/model-config.md
- **docs** Subagents cannot start workflows: the Workflow tool is removed from every subagent. https://code.claude.com/docs/en/sub-agents.md
- **verified** (areteloop) `agent()` with an unknown model returns `null` instead of throwing; kleosloop uses that for its fallback chain.
- **verified** (spike, this project) A plugin agent with `tools: Read, WebSearch, WebFetch` used WebSearch inside a plugin workflow.

### Workflows

- **docs** Workflow scripts are plain JavaScript; `meta` must be the first statement; `agent()`, `parallel()`, `pipeline()`, `phase()`, `log()` and `args` are available; `Date.now()`, `Math.random()` and argument-less `new Date()` throw; there is no filesystem, shell or module access. https://code.claude.com/docs/en/workflows.md
- **docs** Limits: up to 16 concurrent agents (fewer with fewer CPUs), 1,000 agents per run, 4,096 items per `parallel()` call; schema-invalid output is retried, then `agent()` throws. https://code.claude.com/docs/en/workflows.md
- **docs** `resumeFromRunId` works only within the same session. https://code.claude.com/docs/en/workflows.md
- **docs** In `claude -p`, the `ultracode` keyword does not opt in; a permission rule `Workflow` or `Workflow(<name>)` does. https://code.claude.com/docs/en/workflows.md
- **docs** There is no documented wall-clock timeout inside a workflow; `claude -p` waits for background work up to `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` (default 10 minutes). https://code.claude.com/docs/en/headless.md
- **verified** (areteloop) `agent()` accepts `agentType: '<plugin>:<agent>'` and `schema`; JSON Schema `const` is enforced, so the run stamp and the recorder's report cannot be altered.
- **verified** (areteloop) A skill's `allowed-tools` entry `Workflow(<plugin>:<name>)` is enough to start a plugin workflow in `claude -p`.
- **verified** (areteloop) A top-level `const` declared after the script's top-level `return` is never initialized; kleosloop keeps all constants above it.
- **verified** (areteloop) A workflow and a skill with the same name share a slash command; kleosloop's workflows are `campaign` and `followup`, and a test keeps them distinct from skill names.

### Hooks

- **docs** PreToolUse can return `permissionDecision` `allow`, `deny`, `ask` or `defer`, and `updatedInput`; precedence is deny over ask over allow. https://code.claude.com/docs/en/hooks.md
- **verified** (areteloop) Plugin hooks fire for workflow subagents, and the input carries `agent_type`, for example `kleosloop:judge`.
- **verified** (areteloop) The `StructuredOutput` call is visible to PostToolUse, with the full validated object in `tool_input`.
- **verified** (spike, this project) A PreToolUse hook on the `Workflow` tool can replace `args` with `updatedInput`: the skill passed `{"runId": "r1"}` and the workflow received a 20,000-character argument added by the hook. kleosloop relies on this so the model never copies run context.
- **verified** (spike, this project) A file written by the PostToolUse hook for one agent's StructuredOutput exists before the next agent in the workflow starts: the second agent read it.
- **verified** (this project, run 8 in docs/USAGE.md) In an interactive session in auto mode, `/kleosloop:distribute` ran `state.mjs approve` and Claude Code showed the kleosloop hook's confirmation before recording the approval.
- **verified** (this project) AskUserQuestion offers at most four options per question; the distribution procedure splits larger packages into several questions.
- **verified** (spike, this project) A hook `ask` overrides a skill's `allowed-tools` pre-approval: interactively Claude Code showed "Hook PreToolUse:Bash requires confirmation for this command" with Yes or No; in `claude -p` the command was blocked, also with `--permission-mode bypassPermissions`. kleosloop uses this for `approve` and `publish`.

### Scheduling and recovery

- **docs** `/loop` and the Cron tools run inside an open session on your machine and fire only skills Claude may invoke itself, so they cannot run kleosloop's user-invoked skills. https://code.claude.com/docs/en/scheduled-tasks.md
- **docs** Cloud scheduled tasks (`/schedule`) run from a fresh clone in Anthropic's cloud without local files or locally installed plugins. https://code.claude.com/docs/en/routines.md
- **docs** GitHub Actions (`anthropics/claude-code-action`) can run on a cron schedule and load plugins from a marketplace. https://code.claude.com/docs/en/github-actions.md
- **decision** kleosloop does not implement a scheduler. Recurring measurement is documented as system cron with `claude -p` (see docs/USAGE.md); an unattended run can never approve or publish, because the hook's `ask` blocks those commands without a person.
- **decision** Cross-session resume rebuilds the workflow input from `.kleosloop/` (plan, source, latest drafts, drafts that passed) instead of `resumeFromRunId`.

### Browser automation

- **docs** Claude in Chrome acts in the user's own browser session, pauses for logins and CAPTCHAs, and needs a direct Anthropic plan. https://code.claude.com/docs/en/chrome.md
- **decision** kleosloop does not post through a browser. LinkedIn, X and Reddit prohibit automated use outside their APIs (section 3), and Hacker News asks people not to automate posting.

## 2. Areteloop

Read from the local checkout and the public repository (v0.2.1 at the time of the example campaign).

- **source** Areteloop keeps the plugin in `plugin/` with the marketplace at the repository root, ships workflows in `plugin/workflows/`, keeps skills as thin launchers that call a Node state script, records evidence from a PostToolUse hook on `StructuredOutput`, and tests workflows with mocked `agent()` under `node --test`.
- **decision** kleosloop reuses these patterns (layout, thin skills, hook-recorded evidence, schema stamps, the recorder report, the model fallback chain, the mock harness) as copied and adapted code. It does not import or require areteloop.
- **decision** kleosloop's state lives in `<project>/.kleosloop/` in the working tree, unlike areteloop's `.git/areteloop/`: marketing memory is meant to be read, edited and optionally committed, and it must work outside git.
- **source** Areteloop has no formal release-notes artifact. kleosloop integrates through files: `--notes <file>` takes release notes or a pull request body, and optimize writes feature requests as Markdown requirements in `.kleosloop/handoff/`.

## 3. Channels

The capability matrix that kleosloop enforces is `plugin/references/channels.json`; the human-readable version is docs/CHANNELS.md.

### LinkedIn

- **source** Share on LinkedIn (self-serve, `w_member_social`) can post for a member. https://learn.microsoft.com/en-us/linkedin/consumer/integrations/self-serve/share-on-linkedin
- **source** Member post analytics are in the Community Management API, which is "only available to registered legal organizations for commercial use cases". https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview
- **source** The User Agreement prohibits bots, browser plugins and other unauthorized automated methods. https://www.linkedin.com/legal/user-agreement
- **source** A post is limited to 3,000 characters. https://www.linkedin.com/help/linkedin/answer/86780
- **decision** Manual only in v0.1.0.

### X

- **source** API posting is pay-per-use (higher price for a post with a URL). https://docs.x.com/x-api/getting-started/pricing
- **source** Developer guidelines: label automated accounts; non-API automation such as browser automation leads to suspension. https://docs.x.com/developer-guidelines.md
- **source** Owned-post metrics such as link clicks need user context and are available for posts from the last 30 days. https://docs.x.com/x-api/fundamentals/metrics
- **unverified** The 280-character limit and the 23-character URL weight come from Buffer's documentation; help.x.com returned 403. https://developers.buffer.com/guides/character-limits.md
- **decision** Manual only in v0.1.0.

### Reddit

- **source** The Responsible Builder Policy requires approval before any API access, written approval for commercial use, and forbids identical or substantially similar content across subreddits. https://support.reddithelp.com/hc/en-us/articles/42728983564564-Responsible-Builder-Policy
- **source** The spam policy asks people whose contributions are mostly links to their own business to be thoughtful about frequency; moderators decide. https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam
- **source** AI-generated content must not present itself as human-generated. https://support.reddithelp.com/hc/en-us/articles/41180423371156
- **unverified** The 300-character title limit (reddit.com/dev/api could not be read).
- **decision** Manual only; one deliverable per subreddit; drafts for different subreddits must not be near-duplicates (checked in code).

### Hacker News

- **source** "Please don't put generated text in HN posts. Write your text yourself" and "please don't automate posting". https://news.ycombinator.com/newsguidelines.html
- **source** Show HN is for things people can try; do not ask friends to upvote or comment. https://news.ycombinator.com/showhn.html
- **source** The official API is read-only. https://github.com/HackerNews/API
- **verified** The HN Algolia search API answered without a key (research agent test).
- **decision** kleosloop writes a brief for the human author, never a ready-to-post title or text; the title field must be empty (checked in code). Points and comments are read from the official API after the user records the item URL.

### GitHub

- **verified** `gh` 2.104.0 provides `gh release create` with `--verify-tag` and `--draft`, `gh release view --json`, `gh discussion create|list|view --json`. Local help output.
- **source** The traffic API covers 14 days and needs push access. https://docs.github.com/en/rest/metrics/traffic
- **source** The Acceptable Use Policies prohibit automated starring and coordinated inauthentic activity. https://docs.github.com/en/site-policy/acceptable-use-policies/github-acceptable-use-policies
- **decision** The only channel kleosloop publishes to in v0.1.0: draft releases for existing tags, and discussions, through the user's own `gh` login, after hash-bound approval.
- **verified** (run 9 in docs/USAGE.md) Against a private test repository: `gh release create --verify-tag --draft`, `gh discussion create`, read-back of both, duplicate refusal, comment collection with `gh discussion view --json comments` and repository metrics.
- **verified** `gh discussion list --json` prints `{"discussions": [...], "totalCount": n}`, not a list; `--comments` cannot be combined with `--json`; GitHub's discussion search does not find a discussion created seconds earlier, so kleosloop lists instead of searching and verifies a new discussion by its URL.
- **verified** The `repo` scope cannot delete a repository (`delete_repo` is needed); kleosloop never deletes anything.
- **verified** (issue #1, 2026-12-01, Claude Code 2.1.332) Inside Claude Code's macOS sandbox, every `gh` call fails with `tls: failed to verify certificate: x509: OSStatus -26276`, also with `github.com` and `api.github.com` in `sandbox.network.allowedDomains`; without those domains it fails with the sandbox proxy's `not in this command's allowed_domains`.
- **verified** In the same sandbox, `git ls-remote https://github.com/<owner>/<repo> HEAD` works, because the sandbox passes its proxy settings to git (`HTTPS_PROXY` and `http.proxyAuthMethod=basic` in `GIT_CONFIG_PARAMETERS`); without that git setting the proxy aborts the CONNECT.
- **verified** An anonymous `git ls-remote` (no git config but the proxy and certificate keys, an empty `HOME`, no askpass, no prompt) answers for a public repository and fails for a private one, on a machine where plain `git ls-remote` reaches the same private repository with stored credentials.
- **decision** kleosloop asks `gh` for the repository visibility first and, when `gh` fails, accepts only an anonymous answer as proof of public; otherwise the visibility stays unknown and the report says why `gh` failed.

### Researched, not implemented

- **source** Bluesky: free API with an app password; bots should self-label and interact only when tagged. https://github.com/bluesky-social/bsky-docs
- **source** DEV: AI-assisted articles should not promote a business, program or course, including your own. https://dev.to/guidelines-for-ai-assisted-articles-on-dev
- **source** Threads: the API can post to your own account as an app tester; 500 characters, at most 5 links. https://developers.facebook.com/docs/threads/posts
- **source** Mastodon: free API with `Idempotency-Key` and `scheduled_at`; rules differ per server. https://docs.joinmastodon.org/methods/statuses/
- **source** Product Hunt: an official MCP server can prepare draft launches with human confirmation; the API v2 must not be used commercially. https://www.producthunt.com/mcp/install and https://api.producthunt.com/v2/docs
- **source** Instagram: publishing needs a professional account. https://developers.facebook.com/docs/instagram-platform/content-publishing
- **source** YouTube: `videos.insert` is quota-limited; realistic AI content must be disclosed. https://developers.google.com/youtube/v3/docs/videos/insert and https://support.google.com/youtube/answer/14328491

## 4. Existing solutions

| Solution | What it is | Strength | What it does not do |
| --- | --- | --- | --- |
| coreyhaines31/marketingskills (MIT, about 63k stars) | Library of about 50 marketing skills (copywriting, launch, SEO, CRO) | Broad expert prompts | No orchestration, state, review gate, publishing or measurement |
| anthropics/knowledge-work-plugins `marketing` (Apache-2.0) | Official Anthropic plugin with commands for content, campaigns, brand review, reports; MCP for HubSpot, Canva and others | Team tool integrations | No evidence gate, no social publishing, no learning loop |
| Postiz (AGPL-3.0) | Self-hosted or cloud scheduler for 28+ channels with public API, MCP and CLI | Broadest open-source channel coverage | You run a server; no strategy, evidence or learning layer |
| Mixpost (MIT Lite, Pro license) | Self-hosted scheduler with a REST API | Self-hosting, approvals | Same as Postiz |
| Buffer | SaaS scheduler with a GraphQL API and an official MCP server | Mature, metrics per post | No evidence gate; strategy is yours |
| Hootsuite | SaaS suite with Publish and Analytics APIs | Enterprise features | Paid; app review |
| Typefully, Ayrshare, Zernio | Posting APIs (Typefully also MCP) | Simple automated posting | Posting only |
| langchain-ai/social-media-agent (MIT) | Drafts X and LinkedIn posts from a URL with human approval | Human-in-the-loop | Single step; third-party auth service |
| vercel-labs/marketing-team-eve-template (MIT) | Lead agent and five specialists; posts through Typefully with approval | Multi-agent with approval | No independent judge, no measurement loop |

Sources: GitHub repository pages and READMEs (2026-11-30), https://docs.postiz.com/public-api, https://postiz.com/pricing, https://docs.mixpost.app/api/, https://developers.buffer.com/, https://developer.hootsuite.com/docs/, https://typefully.com/docs/api.md, https://www.ayrshare.com/pricing/, https://zernio.com/pricing.md.

**decision** Where kleosloop differs:

1. Orchestration in code: order, revision, termination and the gate are a workflow script, not prompt instructions.
2. Evidence gating: every claim cites a public fact; numbers must appear in a fact; facts from private code are not public (all checked in code).
3. Platform rules as checks with sources, including channels where the right output is a brief for a human (Hacker News).
4. An independent reviewer and judge per draft, in separate contexts, and a gate that a high score cannot override.
5. Human control: content hashes, approval per item, a hook that forces a person to confirm, and only official interfaces.
6. A learning loop with evidence, confidence caps, experiments evaluated arithmetically, and invalidation.
7. Local-first: plain files in the project, no server, no database, no runtime dependencies.

kleosloop does not replace a scheduler. If you already use Postiz or Buffer, you can paste approved package content there.

## 5. Policy and compliance

- **source** The FTC rule on consumer reviews and testimonials (16 CFR Part 465, effective 2024-10-21) bans fake reviews and testimonials, including AI-generated ones, and buying fake social media indicators. https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials
- **source** The FTC Endorsement Guides Q&A says material connections must be disclosed in the post itself. https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking
- **source** EU AI Act Article 50(4) requires disclosure of AI-generated text published to inform the public on matters of public interest, unless it underwent human review or editorial control. https://artificialintelligenceact.eu/article/50/ (unofficial consolidated text)
- **source** GA4 recognizes `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content` and `utm_id`; values are case sensitive. https://support.google.com/analytics/answer/10917952
- **decision** kleosloop generates lowercase UTM parameters `utm_source=<channel>`, `utm_medium=<social|community|referral>`, `utm_campaign=<campaign id>`, `utm_content=<deliverable id>`, and omits them on Hacker News and GitHub.

## 6. Not verified

- Behavior when an account cannot use an agent's default model (for example `fable`); the fallback chain is tested with mocks only.
- Plugin workflows on the Pro plan with workflows disabled.
- Windows and Linux.
- Whether `Workflow(kleosloop:campaign)` in a user's permission rules is matched by plugin workflow names in every permission mode (it is in `claude -p` default mode, per areteloop).
- The 80-character Hacker News title limit, the 300-character Reddit title limit and X's 280-character limit (vendor sources only).
