// The local marketing memory in <project>/.kleosloop/. Plain JSON, JSONL and Markdown.
//
// Writers:
//   state.mjs  prepares runs, campaigns, approvals, publications, metrics and feedback;
//   hook.mjs   files each agent's validated output as it arrives, and finalizes a run from the
//              workflow's report. The workflow decides; this module only applies its decisions.

import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { memoryDir, readJSON, writeJSON, writeText, appendJSONL, readJSONL, redact, sha256, isoNow, now, safeId, SAFE_ID, PLUGIN_ROOT } from './lib.mjs'

export const STALE_DAYS = { product: 90, research: 60, learning: 90 }
const GITIGNORE = [
  '# kleosloop: run logs and collected data stay local. Context, plans, content and learnings may be committed.',
  'runs/',
  'history/',
  '**/metrics.jsonl',
  '**/feedback.jsonl',
  '*.tmp-*',
  '',
].join('\n')

export function paths(root) {
  const m = memoryDir(root)
  return {
    dir: m,
    config: join(m, 'config.json'),
    product: join(m, 'product.json'),
    brand: join(m, 'brand.json'),
    audience: join(m, 'audience.json'),
    positioning: join(m, 'positioning.json'),
    research: join(m, 'research'),
    campaigns: join(m, 'campaigns'),
    learnings: join(m, 'learnings.jsonl'),
    experiments: join(m, 'experiments.jsonl'),
    handoff: join(m, 'handoff'),
    history: join(m, 'history'),
    runs: join(m, 'runs'),
  }
}

export function ensureMemory(root) {
  const p = paths(root)
  const gi = join(p.dir, '.gitignore')
  if (!existsSync(gi)) writeText(gi, GITIGNORE)
  return p
}

export function channelData() {
  return readJSON(join(PLUGIN_ROOT, 'references', 'channels.json'))
}

// --- Runs --------------------------------------------------------------------

export function runDir(root, runId) {
  return join(paths(root).runs, safeId(runId, 'run id'))
}

export function readRun(root, runId) {
  if (!SAFE_ID.test(String(runId || ''))) return null
  return readJSON(join(runDir(root, runId), 'run.json'))
}

export function writeRun(root, run) {
  writeJSON(join(runDir(root, run.runId), 'run.json'), run)
}

export function listRuns(root) {
  const dir = paths(root).runs
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(id => SAFE_ID.test(id) && existsSync(join(dir, id, 'run.json')))
    .map(id => readJSON(join(dir, id, 'run.json'))).filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

// --- Campaigns ---------------------------------------------------------------

export function campaignDir(root, campaignId) {
  return join(paths(root).campaigns, safeId(campaignId, 'campaign id'))
}

export function listCampaigns(root) {
  const dir = paths(root).campaigns
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(id => SAFE_ID.test(id) && existsSync(join(dir, id, 'campaign.json')))
    .map(id => readJSON(join(dir, id, 'campaign.json'))).filter(Boolean)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

export function readCampaign(root, campaignId) {
  if (!SAFE_ID.test(String(campaignId || ''))) return null
  const dir = campaignDir(root, campaignId)
  const c = readJSON(join(dir, 'campaign.json'))
  if (!c) return null
  return {
    ...c,
    plan: readJSON(join(dir, 'plan.json')),
    source: readJSON(join(dir, 'source.json')),
  }
}

export function updateCampaign(root, campaignId, patch) {
  const file = join(campaignDir(root, campaignId), 'campaign.json')
  const c = readJSON(file)
  if (!c) return null
  const next = { ...c, ...patch, updatedAt: isoNow() }
  writeJSON(file, next)
  return next
}

// The latest version of every draft in a campaign.
export function latestDrafts(root, campaignId) {
  const dir = join(campaignDir(root, campaignId), 'content')
  const out = {}
  if (!existsSync(dir)) return out
  for (const id of readdirSync(dir)) {
    if (!SAFE_ID.test(id)) continue
    const versions = readdirSync(join(dir, id)).map(f => /^v(\d+)\.json$/.exec(f)).filter(Boolean).map(m => Number(m[1]))
    if (!versions.length) continue
    const v = Math.max(...versions)
    const rec = readJSON(join(dir, id, `v${v}.json`))
    if (rec) out[id] = rec
  }
  return out
}

export function draftFile(root, campaignId, artifactId, version) {
  return join(campaignDir(root, campaignId), 'content', safeId(artifactId, 'artifact id'), `v${Number(version)}.json`)
}

// --- Knowledge ---------------------------------------------------------------

export function latestResearch(root, n = 3) {
  const dir = paths(root).research
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(f => f.endsWith('.json')).map(f => readJSON(join(dir, f))).filter(Boolean)
    .sort((a, b) => String(b.collectedAt).localeCompare(String(a.collectedAt))).slice(0, n)
    .map(r => ({ ...r, findings: (r.findings || []).filter(f => !f.excluded) }))
}

// learnings.jsonl is an append-only log; the current state of a learning is its last record.
export function learnings(root) {
  const byId = new Map()
  for (const rec of readJSONL(paths(root).learnings)) byId.set(rec.id, { ...(byId.get(rec.id) || {}), ...rec })
  const at = now().getTime()
  const product = readJSON(paths(root).product)
  return Array.from(byId.values()).map(l => ({
    ...l,
    stale: !!l.reviewAfter && Date.parse(l.reviewAfter) < at,
    contextChanged: !!(product && l.contextVersion && product.version !== l.contextVersion),
  }))
}

export function activeLearnings(root) {
  return learnings(root).filter(l => l.status === 'active')
}

export function invalidateLearning(root, id, reason, by = 'user') {
  const current = learnings(root).find(l => l.id === id)
  if (!current) throw new Error(`no learning with id ${id}`)
  appendJSONL(paths(root).learnings, { id, status: 'invalidated', invalidatedAt: isoNow(), invalidationReason: redact(reason), invalidatedBy: by })
}

function saveVersioned(root, file, name, value) {
  const prev = readJSON(file)
  const version = sha256({ ...value, updatedAt: undefined, version: undefined }).slice(0, 12)
  if (prev && prev.version && prev.version !== version) writeJSON(join(paths(root).history, `${name}.${prev.version}.json`), prev)
  writeJSON(file, { ...value, version, updatedAt: isoNow() })
}

// --- Recording agent outputs -------------------------------------------------

// Files one validated agent output. `run` is the schema-enforced stamp.
export function recordOutput(root, role, run, output) {
  const out = redact(output)
  const p = paths(root)
  const cid = run.campaignId
  if (role === 'product-analyst') {
    saveVersioned(root, p.product, 'product', { ...out.product, facts: out.facts.map(({ disputed, sourceProblem, ...f }) => f), openQuestions: out.openQuestions, unverified: out.unverified, runId: run.runId })
    saveVersioned(root, p.brand, 'brand', { ...out.brand, runId: run.runId })
    saveVersioned(root, p.audience, 'audience', { ...out.audience, runId: run.runId })
  } else if (role === 'market-researcher') {
    writeJSON(join(p.research, `${run.runId}.json`), { id: run.runId, collectedAt: isoNow(), ...out })
  } else if (role === 'positioning-strategist') {
    saveVersioned(root, p.positioning, 'positioning', { ...out, runId: run.runId })
  } else if (role === 'campaign-planner' && cid) {
    writeJSON(join(campaignDir(root, cid), 'plan.json'), { ...out, runId: run.runId, attempt: run.iteration, createdAt: isoNow() })
  } else if (role === 'content-creator' && cid) {
    writeJSON(join(campaignDir(root, cid), 'source.json'), { ...out, runId: run.runId, createdAt: isoNow() })
  } else if (role === 'channel-specialist' && cid && run.artifactId) {
    writeJSON(draftFile(root, cid, run.artifactId, run.version), { artifactId: run.artifactId, version: run.version, channel: run.channel, format: run.format, runId: run.runId, createdAt: isoNow(), draft: out })
  } else if (role === 'reviewer' && cid && run.artifactId) {
    appendJSONL(join(campaignDir(root, cid), 'reviews.jsonl'), { at: isoNow(), runId: run.runId, artifactId: run.artifactId, version: run.version, iteration: run.iteration, ...out })
  } else if (role === 'judge' && cid && run.artifactId) {
    appendJSONL(join(campaignDir(root, cid), 'verdicts.jsonl'), { at: isoNow(), runId: run.runId, artifactId: run.artifactId, version: run.version, iteration: run.iteration, ...out })
  }
}

// The last output an agent role produced in a run, from the run's event log.
function lastOutput(root, runId, role) {
  const events = readJSONL(join(runDir(root, runId), 'events.jsonl')).filter(e => e.role === role)
  return events.length ? events[events.length - 1].output : null
}

// --- Finalizing a run --------------------------------------------------------

// Reviewers restate a known problem in their own words; a few wordings per fact are enough.
const MAX_DISPUTES = 3

export function finalizeRun(root, runId, report) {
  const run = readRun(root, runId)
  if (!run) return false
  const r = redact(report)
  const dir = runDir(root, runId)
  writeJSON(join(dir, 'result.json'), { at: isoNow(), ...r })
  const finishedAt = isoNow()
  writeRun(root, { ...run, status: r.status, terminationReason: r.terminationReason, finishedAt, durationMs: Date.parse(finishedAt) - Date.parse(run.createdAt), agentCalls: r.agentCalls })
  const d = r.decisions || {}
  const p = paths(root)
  if (d.demotedPillars && d.demotedPillars.length) {
    const pos = readJSON(p.positioning)
    if (pos) {
      const demoted = pos.pillars.filter(x => d.demotedPillars.includes(x.id))
      pos.pillars = pos.pillars.filter(x => !d.demotedPillars.includes(x.id))
      pos.hypotheses = (pos.hypotheses || []).concat(demoted.map(x => ({ id: x.id, claim: x.message, howToTest: 'Find product evidence for it, or test it as an experiment.' })))
      writeJSON(p.positioning, pos)
    }
  }
  const disputes = d.disputedFacts || []
  // unverifiedFacts is the latest source check of every fact, so it also clears problems that were fixed.
  const sourceChecked = Array.isArray(d.unverifiedFacts)
  if (disputes.length || sourceChecked) {
    const product = readJSON(p.product)
    if (product) {
      for (const df of disputes) {
        const f = product.facts.find(x => x.id === df.factId)
        if (f && (f.disputed || []).length < MAX_DISPUTES && !(f.disputed || []).some(x => x.issue === df.issue)) f.disputed = (f.disputed || []).concat({ issue: df.issue, evidence: df.evidence, runId, at: isoNow() })
      }
      if (sourceChecked) {
        for (const f of product.facts) {
          const u = d.unverifiedFacts.find(x => x.factId === f.id)
          if (u) f.sourceProblem = u.reason
          else delete f.sourceProblem
        }
      }
      writeJSON(p.product, product)
    }
  }
  if (d.unsourcedFindings && d.unsourcedFindings.length) {
    const file = join(p.research, `${runId}.json`)
    const res = readJSON(file)
    if (res) writeJSON(file, { ...res, findings: res.findings.map(f => (d.unsourcedFindings.includes(f.id) ? { ...f, excluded: true, excludedReason: 'no source URL' } : f)) })
  }
  const cid = run.campaignId
  if (cid && existsSync(join(campaignDir(root, cid), 'campaign.json'))) {
    const cdir = campaignDir(root, cid)
    appendJSONL(join(cdir, 'results.jsonl'), { at: isoNow(), runId, ...r })
    if (run.workflow === 'kleosloop:campaign') {
      writeJSON(join(cdir, 'report.json'), { at: isoNow(), runId, ...r })
      if (Array.isArray(r.artifacts) && r.artifacts.some(a => a.state === 'passed' || a.state === 'failed' || a.state === 'blocked')) buildPackage(root, cid, r, runId)
      updateCampaign(root, cid, { stage: r.phase, status: r.status, lastRunId: runId })
    }
    if (run.workflow === 'kleosloop:followup') finalizeFollowup(root, run, r)
  } else if (run.workflow === 'kleosloop:followup') {
    finalizeFollowup(root, run, r)
  }
  return true
}

function finalizeFollowup(root, run, r) {
  const d = r.decisions || {}
  const p = paths(root)
  const cid = run.campaignId
  const cdir = cid ? campaignDir(root, cid) : null
  if (r.phase === 'engage' && cdir) {
    const out = lastOutput(root, run.runId, 'community-analyst')
    if (out) {
      const known = new Set(readJSONL(join(cdir, 'feedback.jsonl')).map(f => f.id))
      writeJSON(join(cdir, 'engagement.json'), { at: isoNow(), runId: run.runId, ...out, responseDrafts: out.responseDrafts.filter(x => known.has(x.feedbackId)), sent: false, notes: d.droppedReferences || [] })
    }
  }
  if (r.phase === 'measure' && cdir) {
    const out = lastOutput(root, run.runId, 'marketing-analyst')
    if (out) writeJSON(join(cdir, 'analysis.json'), { at: isoNow(), runId: run.runId, ...out, aggregates: d.aggregates || [], primaryMetricMissing: !!d.primaryMetricMissing })
  }
  if (r.phase === 'learn') {
    const out = lastOutput(root, run.runId, 'marketing-analyst')
    const product = readJSON(p.product)
    const reviewAfter = new Date(now().getTime() + STALE_DAYS.learning * 86400000).toISOString()
    for (const x of d.experiments || []) appendJSONL(p.experiments, { at: isoNow(), runId: run.runId, ...x })
    if (out) {
      for (const a of d.learnings || []) {
        const c = out.candidates.find(x => x.id === a.id)
        if (!c) continue
        const id = `L-${run.runId}-${a.id}`.replace(/[^A-Za-z0-9._-]/g, '-')
        appendJSONL(p.learnings, {
          id,
          claim: c.claim,
          kind: a.kind,
          status: 'active',
          evidenceIds: a.evidenceIds,
          source: `kleosloop learn run ${run.runId}`,
          productId: product ? product.name : '',
          campaignId: cid || '',
          channel: c.channel,
          audience: c.audience,
          scope: c.scope,
          confidence: a.confidence,
          limitations: c.limitations,
          downgraded: a.downgraded,
          createdAt: isoNow(),
          measurementWindow: run.window || '',
          reviewAfter,
          contextVersion: product ? product.version : '',
        })
        for (const old of a.supersedes || []) appendJSONL(p.learnings, { id: old, status: 'superseded', supersededBy: id, supersededAt: isoNow() })
      }
      for (const inv of d.invalidations || []) {
        const why = out.invalidations.find(x => x.learningId === inv.learningId)
        appendJSONL(p.learnings, { id: inv.learningId, status: 'invalidated', invalidatedAt: isoNow(), invalidationReason: why ? why.reason : '', invalidationEvidence: inv.evidenceIds, invalidatedBy: run.runId })
      }
    }
  }
  if (r.phase === 'optimize') {
    const out = lastOutput(root, run.runId, 'growth-strategist')
    if (out) {
      const forced = new Set(d.assumptionRecommendations || [])
      const recs = { at: isoNow(), runId: run.runId, ...out, recommendations: out.recommendations.map(x => (forced.has(x.id) ? { ...x, basis: 'assumption', note: 'cited no known evidence' } : x)) }
      writeJSON(join(cdir || p.dir, cdir ? 'recommendations.json' : 'recommendations.json'), recs)
      out.featureRequests.forEach((f, i) => writeText(join(p.handoff, `${run.runId}-${i + 1}.md`), handoffMarkdown(f, run)))
    }
  }
}

// A feature request as an engineering requirement another tool (for example areteloop) can take as
// input. kleosloop only writes the file; it never starts engineering work or edits a backlog.
function handoffMarkdown(f, run) {
  return [
    `# ${f.title}`,
    '',
    `Source: kleosloop optimize run ${run.runId}${run.campaignId ? `, campaign ${run.campaignId}` : ''}.`,
    `Evidence: ${f.evidenceIds.join(', ') || 'none cited'}.`,
    'Status: suggestion. Nothing has been filed or started.',
    '',
    '## Problem',
    '',
    f.problem,
    '',
    '## Acceptance criteria',
    '',
    ...f.acceptanceCriteria.map(a => `- ${a}`),
    '',
  ].join('\n')
}

// --- Packages ----------------------------------------------------------------

// The hash a person approves. It covers everything that would be published.
export function itemHash(item) {
  return sha256({ campaignId: item.campaignId, artifactId: item.artifactId, version: item.version, channel: item.channel, format: item.format, target: item.target, title: item.title, body: item.body, link: item.link })
}

function buildPackage(root, campaignId, report, runId) {
  const cdir = campaignDir(root, campaignId)
  const plan = readJSON(join(cdir, 'plan.json'))
  const channels = channelData()
  const indexFile = join(cdir, 'package', 'index.json')
  const previous = readJSON(indexFile, { items: [] })
  // Only drafts this run gated replace their package entries; drafts it did not review keep theirs.
  const touched = new Set(report.artifacts.filter(a => ['passed', 'failed', 'blocked'].includes(a.state)).map(a => a.id))
  const items = previous.items.filter(x => !touched.has(x.artifactId))
  for (const a of report.artifacts.filter(x => x.state === 'passed')) {
    const rec = readJSON(draftFile(root, campaignId, a.id, a.version))
    const d = plan && plan.deliverables.find(x => x.id === a.id)
    if (!rec || !d) continue
    const ch = channels.channels[d.channel]
    const item = {
      campaignId, artifactId: a.id, version: a.version, channel: d.channel, format: d.format, target: d.target,
      title: rec.draft.title, body: rec.draft.body, link: rec.draft.link,
      publish: ch.capabilities.publish === 'official-cli' ? 'official-cli' : 'manual',
      publishAfterDays: d.publishAfterDays,
      runId,
    }
    item.sha256 = itemHash(item)
    item.file = `${a.id}.md`
    writeText(join(cdir, 'package', item.file), packageMarkdown(item, rec.draft, d, ch, channels.globalRules))
    items.push(item)
  }
  items.sort((x, y) => x.artifactId.localeCompare(y.artifactId))
  writeJSON(indexFile, { campaignId, updatedAt: isoNow(), items })
  writeText(join(cdir, 'package', 'README.md'), packageReadme(campaignId, items, report))
}

function packageMarkdown(item, draft, d, ch, globalRules) {
  const lines = [
    `# ${item.artifactId} (${ch.name}, ${d.format})`,
    '',
    `Campaign: ${item.campaignId}. Version ${item.version}. Content hash: \`${item.sha256}\`.`,
    `Status: passed the kleosloop quality gate. A pass means the draft is fit to publish; it does not predict results.`,
    '',
    `- Channel: ${ch.name} (${ch.status})`,
    `- Target: ${d.target || 'your own account'}`,
    `- Audience: ${d.audience}`,
    `- Publish: ${item.publish === 'official-cli' ? 'with /kleosloop:distribute after your approval (GitHub CLI)' : 'manually, by you'}`,
    `- Suggested timing: ${d.publishAfterDays ? `${d.publishAfterDays} day(s) after the campaign starts` : 'at the campaign start'}`,
    item.link ? `- Link: ${item.link}` : '- Link: none',
    '',
  ]
  if (ch.draftMode === 'brief') {
    lines.push('## Brief for the human author', '', `${ch.name} asks for text written by a person. Write the post yourself from this brief.`, '', draft.body, '')
  } else {
    if (draft.title) lines.push('## Title', '', '```text', draft.title, '```', '')
    lines.push('## Text', '', '```text', draft.body, '```', '')
  }
  if (draft.mediaBriefs.length) {
    lines.push('## Media briefs', '', 'kleosloop did not create these assets. Make them, or skip them.', '')
    for (const m of draft.mediaBriefs) lines.push(`- ${m.kind}: ${m.description} (alt text: ${m.altText || 'none'})`)
    lines.push('')
  }
  if (draft.disclosure) lines.push('## Disclosure', '', draft.disclosure, '')
  lines.push('## Before you post', '')
  for (const r of ch.rules.concat(globalRules).filter(x => x.forAuthor !== false)) lines.push(`- [ ] ${r.text} (${r.source.startsWith('http') ? `[source](${r.source})` : `source: ${r.source}`})`)
  lines.push('- [ ] Read the target community\'s own rules today; they change.', '- [ ] Check every link opens.', '')
  if (draft.postingNotes) lines.push('## Posting notes', '', draft.postingNotes, '')
  lines.push('## After you post', '', 'Record the real URL so kleosloop can verify it and measure it later:', '', '```text', `/kleosloop:distribute --record ${item.artifactId} <url>`, '```', '')
  return lines.join('\n')
}

function packageReadme(campaignId, items, report) {
  return [
    `# Approved-content package: ${campaignId}`,
    '',
    `Updated by run ${report.runId || ''}: ${report.detail || report.terminationReason}`,
    '',
    '| Deliverable | Channel | Version | Publish | Hash |',
    '| --- | --- | --- | --- | --- |',
    ...items.map(i => `| [${i.artifactId}](${i.file}) | ${i.channel} | ${i.version} | ${i.publish} | \`${i.sha256.slice(0, 12)}\` |`),
    '',
    'Only drafts that passed the quality gate are here. Nothing has been published.',
    '',
  ].join('\n')
}

export function readPackage(root, campaignId) {
  return readJSON(join(campaignDir(root, campaignId), 'package', 'index.json'), { items: [] })
}
