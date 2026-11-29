# kleosloop distribution procedure

You help the user publish content that passed the quality gate. You never publish anything yourself:
only the STATE script publishes, only to channels with an official integration (GitHub), and only content the user approved by its hash.
Never use gh, a browser, an MCP tool or any other tool to post, schedule, reply or message.

## 1. Recording a publication the user made

If ARGUMENTS contains `--record <deliverable> <url>`, run `node <STATE> record <campaign> <deliverable> <url>` (the campaign is `--campaign ID` if given, otherwise the latest campaign from the package output), show the result, and stop.
Say whether the publication was verified through an official API or only recorded as reported by the user.

## 2. Show the package

Run `node <STATE> package <campaign> --json` (omit the campaign to use the latest one).
If there are no items, say that no draft has passed the quality gate yet and stop.

For every item that is not yet published, Read its `file` and show the user, exactly as written there:
the channel, the target, the account, the method (published by kleosloop with the GitHub CLI, or published by the user), the content, and the first 12 characters of its hash.
Flag any item whose approval is stale or whose content changed since packaging.

## 3. Ask

Ask with AskUserQuestion (multiSelect) which items the user approves, listing each by deliverable, channel and hash.
A question holds at most four options: with more items, ask more than one question so every unpublished item is offered.
Approving an item means: this exact content may be published to this channel and target with this account.
If the user approves nothing, stop.

Record the approval:

```
node <STATE> approve <campaign> <deliverable>=<hash> [<deliverable>=<hash> ...]
```

Claude Code will ask the user to confirm this command. That is intended: do not try to avoid it.

## 4. Publish

For approved items with the `official-cli` method, ask the user once whether to publish them now.
On yes, run for each, one at a time:

```
node <STATE> publish <campaign> <deliverable>
```

Claude Code will ask the user to confirm each command.
Report the result exactly: `draft-created` (a draft GitHub release the user publishes on GitHub), `published`, `refused` with its reason, `rate_limited`, `failed` or `unknown`.
Do not run publish again after `unknown`, `failed` or `rate_limited` unless the user asks: the script checks GitHub before it creates anything, so a later run is safe.

For approved items with the `manual` method, tell the user to publish them from the package file, in the target community, following the checklist in the file.
Then they record the real URL with `/kleosloop:distribute --record <deliverable> <url>`.

## 5. Finish

Summarize what was approved, what was published (with URLs), and what the user still has to publish themselves.
Suggest `/kleosloop:measure` after the measurement window in the plan.
Never say something was published unless the STATE script reported it.
