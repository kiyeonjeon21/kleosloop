#!/usr/bin/env node
// kleosloop state CLI. The skills call it; it is the only code that publishes anything.
//
//   preflight                          facts about the project, shown to the skill
//   procedure [name]                   the instructions a skill follows
//   prepare <phase>                    parse the skill's ARGUMENTS (stdin), collect data, write the run
//   status [campaign] [--json]         what is in the marketing memory
//   capabilities [--json]              the channel capability matrix
//   package [campaign] [--json]        the approved-content package and its approval state
//   approve <campaign> <id>=<hash>...  record your approval of exact content (asks you first)
//   publish <campaign> <id>            publish one approved GitHub item (asks you first)
//   record <campaign> <id> <url>       record a publication you made yourself
//   invalidate <learning> <reason>     mark a learning as no longer valid
//   finish <runId>                     store a workflow result (stdin) if the hook did not

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  PLUGIN_ROOT, projectRoot, readJSON, writeJSON, appendJSONL, readJSONL, redact, isoNow, now, newId, git, run, loadConfig,
  pluginVersion, LIMIT_RANGES, ROLES, sha256, localDate,
} from './lib.mjs'
import {
  paths, ensureMemory, channelData, writeRun, readRun, listRuns, campaignDir, listCampaigns, readCampaign, latestDrafts, latestResearch,
  learnings, activeLearnings, invalidateLearning, readPackage, itemHash, draftFile, finalizeRun, STALE_DAYS,
} from './memory.mjs'
import {
  ChannelError, classifyGhError, githubPublicWithoutCredentials, parseGithubTarget, githubAccount, findGithub, publishGithub, githubRepoMetrics, githubPublicationMetrics, githubFeedback,
  verifyHn, hnMetrics, hnFeedback, hnItemId,
} from './channels.mjs'

const CAMPAIGN_PHASES = { init: 'context', research: 'research', position: 'position', plan: 'plan', create: 'create', adapt: 'adapt', review: 'review', launch: 'launch', resume: 'launch' }
const FOLLOWUP_PHASES = ['engage', 'measure', 'learn', 'optimize']
const URL_HOSTS = { linkedin: /(^|\.)linkedin\.com$/, x: /(^|\.)(x|twitter)\.com$/, reddit: /(^|\.)reddit\.com$/, hackernews: /^news\.ycombinator\.com$/, github: /^github\.com$/, blog: /./ }
const LIVE_STATUSES = ['published', 'draft-created', 'user-reported', 'unknown']
// publications.jsonl also logs refused and rate-limited attempts; only these records change an item's state.
const STATE_STATUSES = LIVE_STATUSES.concat(['failed'])

class UserError extends Error {}

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------

export function tokenize(text) {
  const out = []
  let cur = ''
  let quote = null
  let has = false
  for (const ch of String(text || '')) {
    if (quote) {
      if (ch === quote) quote = null
      else cur += ch
    } else if (ch === '"' || ch === "'" || ch === '“' || ch === '”') {
      quote = ch === '“' ? '”' : ch
      has = true
    } else if (/\s/.test(ch)) {
      if (cur || has) out.push(cur)
      cur = ''
      has = false
    } else {
      cur += ch
    }
  }
  if (cur || has) out.push(cur)
  return out
}

const FLAG_LIMITS = { '--max-iterations': 'maxIterations', '--max-stalled': 'maxStalled', '--max-agents': 'maxAgents', '--max-parallel': 'maxParallel', '--max-artifacts': 'maxArtifacts', '--max-publications': 'maxPublications' }

export function parseArgs(text) {
  const t = tokenize(text)
  const flags = { limits: {}, models: {}, metrics: [], channels: null, campaign: null, notes: null, window: '', research: null, refresh: false, recreate: false, run: null }
  const words = []
  for (let i = 0; i < t.length; i++) {
    let tok = t[i]
    let val = null
    if (tok.startsWith('--') && tok.includes('=')) { val = tok.slice(tok.indexOf('=') + 1); tok = tok.slice(0, tok.indexOf('=')) }
    const next = () => {
      if (val !== null) return val
      if (i + 1 >= t.length) throw new UserError(`${tok} needs a value`)
      return t[++i]
    }
    if (FLAG_LIMITS[tok]) {
      const n = Number(next())
      const key = FLAG_LIMITS[tok]
      const [lo, hi] = LIMIT_RANGES[key]
      if (!Number.isInteger(n) || n < lo || n > hi) throw new UserError(`${tok} must be an integer from ${lo} to ${hi}`)
      flags.limits[key] = n
    } else if (tok === '--model') {
      const v = next()
      const m = /^([a-z-]+)=(.+)$/.exec(v)
      if (!m || !ROLES.includes(m[1])) throw new UserError(`--model takes ROLE=MODEL with a role from: ${ROLES.join(', ')}`)
      flags.models[m[1]] = m[2]
    } else if (tok === '--channels') {
      flags.channels = next().split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
    } else if (tok === '--campaign') {
      flags.campaign = next()
    } else if (tok === '--notes') {
      flags.notes = next()
    } else if (tok === '--window') {
      flags.window = next()
    } else if (tok === '--metric') {
      flags.metrics.push(parseMetric(next()))
    } else if (tok === '--run') {
      flags.run = next()
    } else if (tok === '--no-research') {
      flags.research = false
    } else if (tok === '--research') {
      flags.research = true
    } else if (tok === '--refresh') {
      flags.refresh = true
    } else if (tok === '--recreate') {
      flags.recreate = true
    } else if (tok.startsWith('--')) {
      throw new UserError(`unknown flag ${tok}`)
    } else {
      words.push(tok)
    }
  }
  return { flags, text: words.join(' ').trim() }
}

function parseMetric(spec) {
  const m = /^(?:([a-z0-9][a-z0-9-]{0,39}):)?([A-Za-z][\w:.-]{0,60})=(-?\d+(?:\.\d+)?)$/.exec(spec)
  if (!m) throw new UserError(`--metric takes [deliverable:]metric=number, for example linkedin-launch:impressions=1200 (got "${spec}")`)
  return { artifactId: m[1] || '', metric: m[2], value: Number(m[3]) }
}

// Channel names people type, mapped to channel ids.
function channelIds(list, enabled) {
  const alias = { twitter: 'x', 'x.com': 'x', hn: 'hackernews', 'hacker news': 'hackernews', 'hacker-news': 'hackernews', gh: 'github', newsletter: 'blog' }
  const out = []
  for (const raw of list) {
    const id = alias[raw] || raw.replace(/\s+/g, '')
    if (!enabled.includes(id)) throw new UserError(`unknown or disabled channel "${raw}"; enabled: ${enabled.join(', ')}`)
    if (!out.includes(id)) out.push(id)
  }
  return out
}

// ---------------------------------------------------------------------------
// Project facts
// ---------------------------------------------------------------------------

function sanitizeUrl(u) {
  return String(u || '').replace(/\/\/[^@/]+@/, '//')
}

const MAX_SOURCE_FILES = 5000

export function repoFacts(root) {
  const isGit = !!git(['rev-parse', '--git-dir'], root)
  const remote = isGit ? sanitizeUrl(git(['remote', 'get-url', 'origin'], root) || '') : ''
  const gh = /github\.com[/:]([A-Za-z0-9-]+\/[A-Za-z0-9._-]+?)(?:\.git)?$/.exec(remote)
  const vis = gh ? repoVisibility(gh[1]) : { visibility: 'unknown', source: '', error: '' }
  const listed = isGit ? (git(['ls-files'], root) || '').split('\n').filter(Boolean) : walk(root, 3)
  const doc = /\.(md|mdx)$|(^|\/)(license|licence|copying)[^/]*$|(^|\/)(package\.json|pyproject\.toml|cargo\.toml|go\.mod|gemfile|composer\.json|plugin\.json|marketplace\.json)$/i
  const code = /\.(m?[jt]sx?|py|go|rs|rb|java|kt|swift|c|cc|cpp|h|cs|php|sh)$/i
  const visible = listed.filter(f => !f.startsWith('.kleosloop/') && !/(^|\/)(node_modules|vendor|dist|build)\//.test(f))
  // Every file a fact may cite as its source (tracked or not ignored), for the source check (issue #3).
  const all = isGit ? (git(['ls-files', '--cached', '--others', '--exclude-standard'], root) || '').split('\n').filter(f => f && !f.startsWith('.kleosloop/')) : null
  return {
    root,
    isGit,
    visibility: vis.visibility,
    visibilitySource: vis.source,
    visibilityError: vis.error,
    remote,
    githubRepo: gh ? gh[1] : '',
    headSha: isGit ? git(['rev-parse', 'HEAD'], root) || '' : '',
    tags: isGit ? (git(['tag', '--sort=-creatordate'], root) || '').split('\n').filter(Boolean).slice(0, 10) : [],
    recentCommits: isGit ? (git(['log', '-20', '--format=%h %s'], root) || '').split('\n').filter(Boolean) : [],
    files: visible.filter(f => doc.test(f)).slice(0, 120),
    sourceFiles: visible.filter(f => code.test(f)).slice(0, 60),
    layout: Array.from(new Set(visible.map(f => f.split('/')[0]))).slice(0, 40),
    allFiles: all ? all.slice(0, MAX_SOURCE_FILES) : null,
    filesTruncated: !!all && all.length > MAX_SOURCE_FILES,
    github: gh ? githubFacts(gh[1]) : null,
  }
}

// Whether the GitHub repository is public. gh answers for any repository you can access; when gh
// fails (not installed, not logged in, or inside Claude Code's sandbox, issue #1), an anonymous
// git request can still confirm a public one. The reason gh failed is kept so the report says it.
export function repoVisibility(repo) {
  let error = ''
  try {
    const v = run('gh', ['repo', 'view', repo, '--json', 'visibility', '--jq', '.visibility'], { timeout: 20000 })
    if (v) return { visibility: v.toLowerCase(), source: 'gh', error: '' }
    error = 'gh printed no visibility'
  } catch (e) {
    error = classifyGhError(e).message
  }
  if (githubPublicWithoutCredentials(repo)) return { visibility: 'public', source: 'anonymous git', error }
  return { visibility: 'unknown', source: '', error }
}

// What the planner must know to target GitHub correctly: tags that already have a release, and
// whether discussions exist and in which categories. Null fields mean gh could not tell.
function githubFacts(repo) {
  const errors = []
  const ask = args => {
    try { return run('gh', args, { timeout: 20000 }) } catch (e) { errors.push(classifyGhError(e).message); return null }
  }
  const rel = ask(['release', 'list', '--repo', repo, '--limit', '50', '--json', 'tagName,isDraft'])
  const [owner, name] = repo.split('/')
  const q = `query { repository(owner: "${owner}", name: "${name}") { hasDiscussionsEnabled discussionCategories(first: 25) { nodes { name } } } }`
  const disc = ask(['api', 'graphql', '-f', `query=${q}`])
  let releases = null
  let discussions = null
  try { releases = JSON.parse(rel).map(r => r.tagName) } catch {}
  try {
    const r = JSON.parse(disc).data.repository
    discussions = { enabled: !!r.hasDiscussionsEnabled, categories: r.hasDiscussionsEnabled ? r.discussionCategories.nodes.map(n => n.name) : [] }
  } catch {}
  return { repo, releasedTags: releases, discussions, error: Array.from(new Set(errors)).join('; ') }
}

function walk(dir, depth, prefix = '') {
  if (depth < 0) return []
  let out = []
  let entries = []
  try { entries = readdirSync(join(dir, prefix), { withFileTypes: true }) } catch { return [] }
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    if (e.isDirectory()) out = out.concat(walk(dir, depth - 1, rel))
    else out.push(rel)
    if (out.length > 500) break
  }
  return out
}

function ghStatus() {
  const installed = !!run('gh', ['--version'], { allowFail: true, timeout: 10000 })
  return { installed, authenticated: installed && run('gh', ['auth', 'status'], { allowFail: true, timeout: 15000 }) !== null }
}

// ---------------------------------------------------------------------------
// preflight, procedure, capabilities
// ---------------------------------------------------------------------------

function preflight(root) {
  const p = paths(root)
  const product = readJSON(p.product)
  const campaigns = listCampaigns(root)
  return {
    pluginVersion: pluginVersion(),
    root,
    gitRepository: !!git(['rev-parse', '--git-dir'], root),
    memory: existsSync(p.dir) ? relative(root, p.dir) : 'not created yet',
    productContext: product ? { name: product.name, version: product.version, updatedAt: product.updatedAt } : null,
    campaigns: campaigns.length,
    latestCampaign: campaigns[0] ? { id: campaigns[0].campaignId, status: campaigns[0].status, stage: campaigns[0].stage } : null,
    defaultMode: 'draft-only: nothing is published unless you run /kleosloop:distribute and approve exact content',
  }
}

function capabilities() {
  const data = channelData()
  const rows = Object.entries(data.channels).map(([id, c]) => ({ id, name: c.name, status: c.status, statusText: data.statuses[c.status], draftMode: c.draftMode, ...c.capabilities }))
  return { checkedAt: data.checkedAt, channels: rows, researchedOnly: data.researchedOnly }
}

// ---------------------------------------------------------------------------
// prepare
// ---------------------------------------------------------------------------

function slug(text) {
  return String(text || 'campaign').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/g, '') || 'campaign'
}

function newCampaign(root, request, contextVersion) {
  const day = localDate().replace(/-/g, '')
  const base = `c-${day}-${slug(request)}`
  let id = base
  for (let n = 2; existsSync(campaignDir(root, id)); n++) id = `${base}-${n}`
  const c = { campaignId: id, request: redact(request), createdAt: isoNow(), contextVersion: contextVersion || '', status: 'created', stage: 'created' }
  writeJSON(join(campaignDir(root, id), 'campaign.json'), c)
  return c
}

function pickCampaign(root, wanted) {
  if (wanted) {
    const c = readCampaign(root, wanted)
    if (!c) throw new UserError(`no campaign ${wanted}; see /kleosloop:status`)
    return c
  }
  const latest = listCampaigns(root)[0]
  if (!latest) throw new UserError('there is no campaign yet; start one with /kleosloop:plan "<goal>" or /kleosloop:launch "<goal>"')
  return readCampaign(root, latest.campaignId)
}

function draftsArg(root, campaignId) {
  const pkg = readPackage(root, campaignId)
  const out = {}
  for (const [id, rec] of Object.entries(latestDrafts(root, campaignId))) {
    out[id] = { version: rec.version, draft: rec.draft, priorPass: pkg.items.some(x => x.artifactId === id && x.version === rec.version) }
  }
  return out
}

function knowledgeArg(root) {
  return activeLearnings(root).map(l => ({ id: l.id, claim: l.claim, kind: l.kind, channel: l.channel, audience: l.audience, scope: l.scope, confidence: l.confidence, limitations: l.limitations, evidenceIds: l.evidenceIds, stale: l.stale, contextChanged: l.contextChanged }))
}

function contextArgs(root) {
  const p = paths(root)
  const product = readJSON(p.product)
  return { product, brand: readJSON(p.brand), audience: readJSON(p.audience), positioning: readJSON(p.positioning) }
}

export async function prepare(root, phase, input) {
  const { flags, text } = parseArgs(input)
  const data = channelData()
  const allIds = Object.keys(data.channels)
  const { config, errors } = loadConfig(root, { limits: flags.limits, models: flags.models }, allIds)
  if (errors.length) throw new UserError(errors.join('\n'))
  const enabled = config.channels
  const p = ensureMemory(root)
  const runId = newId()
  const today = localDate()
  const base = { runId, today, limits: config.limits, models: config.models }
  let workflow
  let args

  if (CAMPAIGN_PHASES[phase]) {
    workflow = 'kleosloop:campaign'
    const wfPhase = CAMPAIGN_PHASES[phase]
    const ctx = contextArgs(root)
    const channels = {}
    // For plan and launch, --channels limits the channels the planner may use.
    const usable = flags.channels && ['plan', 'launch'].includes(wfPhase) && phase !== 'resume' ? channelIds(flags.channels, enabled) : enabled
    // "/kleosloop:create LinkedIn, X, Reddit": for create and adapt, plain text names the channels.
    const named = ['create', 'adapt'].includes(wfPhase) && !flags.channels && text ? text.toLowerCase().split(/\s*(?:,|\band\b|\s)\s*/).filter(Boolean) : null
    const only = flags.channels && usable === enabled ? channelIds(flags.channels, enabled) : named ? channelIds(named, enabled) : []
    for (const id of usable) channels[id] = data.channels[id]
    if (wfPhase !== 'context' && wfPhase !== 'launch' && !ctx.product) throw new UserError('there is no product context yet; run /kleosloop:init first')
    if (wfPhase === 'context' && ctx.product && !flags.refresh && !text) throw new UserError('product context already exists; run /kleosloop:init --refresh to rebuild it, or pass new information as text')
    let campaign = null
    if (['plan', 'launch'].includes(wfPhase) && phase !== 'resume') {
      if (!text && wfPhase === 'launch') throw new UserError('say what the campaign is for, for example /kleosloop:launch "Release v0.1.0"')
      campaign = newCampaign(root, text || 'campaign', ctx.product && ctx.product.version)
    } else if (['create', 'adapt', 'review'].includes(wfPhase) || phase === 'resume') {
      campaign = pickCampaign(root, flags.campaign)
      if (!campaign.plan && phase !== 'resume') throw new UserError(`campaign ${campaign.campaignId} has no plan yet; run /kleosloop:plan "<goal>"`)
      if (wfPhase === 'adapt' && !campaign.source) throw new UserError(`campaign ${campaign.campaignId} has no source content yet; run /kleosloop:create`)
    }
    let releaseNotes = ''
    if (flags.notes) {
      const file = join(root, flags.notes)
      if (!existsSync(file) || relative(root, file).startsWith('..')) throw new UserError(`--notes must be a file inside the project: ${flags.notes}`)
      releaseNotes = redact(readFileSync(file, 'utf8')).slice(0, 20000)
    }
    const drafts = campaign ? draftsArg(root, campaign.campaignId) : {}
    if (wfPhase === 'review' && !Object.keys(drafts).length) throw new UserError(`campaign ${campaign.campaignId} has no drafts; run /kleosloop:create`)
    args = {
      ...base,
      campaignId: campaign ? campaign.campaignId : '',
      phase: wfPhase,
      request: redact(phase === 'resume' ? (campaign.request || '') : text),
      repo: repoFacts(root),
      releaseNotes,
      channels,
      globalRules: data.globalRules,
      product: ctx.product,
      brand: ctx.brand,
      audience: ctx.audience,
      positioning: flags.refresh && wfPhase === 'launch' ? null : ctx.positioning,
      research: latestResearch(root),
      plan: campaign ? campaign.plan : null,
      source: campaign && !flags.recreate ? campaign.source : null,
      drafts: wfPhase === 'create' ? {} : drafts,
      learnings: knowledgeArg(root),
      options: { research: flags.research === null ? config.research : flags.research, onlyChannels: only, recreate: flags.recreate },
    }
  } else if (FOLLOWUP_PHASES.includes(phase)) {
    workflow = 'kleosloop:followup'
    const ctx = contextArgs(root)
    const needsCampaign = ['engage', 'measure'].includes(phase)
    const campaign = needsCampaign || flags.campaign ? pickCampaign(root, flags.campaign) : (listCampaigns(root)[0] ? readCampaign(root, listCampaigns(root)[0].campaignId) : null)
    const cid = campaign ? campaign.campaignId : ''
    const pubs = cid ? currentPublications(root, cid) : []
    let collected = { metrics: 0, feedback: 0, notes: [] }
    if (phase === 'engage') {
      if (!pubs.length) throw new UserError(`campaign ${cid} has no recorded publications; record them with /kleosloop:distribute first`)
      collected = await collectFeedback(root, cid, pubs, runId)
    }
    if (phase === 'measure') {
      if (!pubs.length && !flags.metrics.length) throw new UserError(`campaign ${cid} has no recorded publications; record them with /kleosloop:distribute, or pass --metric`)
      collected = await collectMetrics(root, campaign, pubs, flags, text, runId)
    }
    const allMetrics = phase === 'learn' || phase === 'optimize' ? allCampaignData(root, 'metrics.jsonl') : readJSONL(join(campaignDir(root, cid), 'metrics.jsonl'))
    const allFeedback = phase === 'learn' || phase === 'optimize' ? allCampaignData(root, 'feedback.jsonl') : readJSONL(join(campaignDir(root, cid), 'feedback.jsonl'))
    if (phase === 'learn' && !allMetrics.length && !allFeedback.length) throw new UserError('there are no metrics or feedback to learn from yet; run /kleosloop:measure or /kleosloop:engage first')
    args = {
      ...base,
      campaignId: cid,
      phase,
      product: ctx.product ? { name: ctx.product.name, description: ctx.product.description, valueProposition: ctx.product.valueProposition } : null,
      positioning: ctx.positioning ? { statement: ctx.positioning.statement, pillars: ctx.positioning.pillars } : null,
      plan: campaign ? campaign.plan : null,
      publications: phase === 'learn' || phase === 'optimize' ? allPublications(root) : pubs,
      metrics: allMetrics,
      feedback: allFeedback,
      learnings: learnings(root).filter(l => l.status === 'active'),
      experiments: phase === 'learn' ? allExperiments(root) : [],
      channelIds: enabled,
      window: flags.window || text || '',
      collected,
    }
  } else {
    throw new UserError(`unknown phase ${phase}`)
  }

  const runRec = {
    runId, workflow, phase: args.phase, skill: phase, campaignId: args.campaignId || '', createdAt: isoNow(), pluginVersion: pluginVersion(),
    request: redact(text), limits: config.limits, models: config.models, window: args.window || '', status: 'prepared',
    contextVersion: args.product && args.product.version ? args.product.version : '',
  }
  writeRun(root, runRec)
  writeJSON(join(p.runs, runId, 'args.json'), { workflow, args })
  return { workflow, args: { runId }, campaignId: runRec.campaignId, phase: args.phase, collected: args.collected || undefined }
}

function allCampaignData(root, file) {
  return listCampaigns(root).flatMap(c => readJSONL(join(campaignDir(root, c.campaignId), file)))
}

function allPublications(root) {
  return listCampaigns(root).flatMap(c => currentPublications(root, c.campaignId))
}

function allExperiments(root) {
  return listCampaigns(root).flatMap(c => {
    const plan = readJSON(join(campaignDir(root, c.campaignId), 'plan.json'))
    return plan ? plan.experiments.map(x => ({ ...x, id: `${c.campaignId}:${x.id}`, campaignId: c.campaignId })) : []
  })
}

// The current state of each artifact's publication: its last record.
export function currentPublications(root, campaignId) {
  const byArtifact = new Map()
  for (const r of readJSONL(join(campaignDir(root, campaignId), 'publications.jsonl'))) if (STATE_STATUSES.includes(r.status)) byArtifact.set(r.artifactId, r)
  return Array.from(byArtifact.values()).filter(r => LIVE_STATUSES.includes(r.status))
}

const KIND = [
  [/^(stars|forks|watchers)$/, 'interest'],
  [/^(repo-views|repo-clones|clicks|link-clicks|visits|sessions|referrer:.*|repo-views-unique|repo-clones-unique)$/, 'traffic'],
  [/^(signups|sign-ups|installs|activations|activated|conversions|purchases|revenue|trials|release-downloads|downloads)$/, 'conversion'],
  [/^(unsubscribes|negative-feedback|reports|hides|spam-reports)$/, 'negative'],
]

export function metricKind(name) {
  for (const [re, kind] of KIND) if (re.test(name)) return kind
  return 'engagement'
}

async function collectMetrics(root, campaign, pubs, flags, text, runId) {
  const cid = campaign.campaignId
  const file = join(campaignDir(root, cid), 'metrics.jsonl')
  const window = flags.window || text || 'since publication'
  const at = isoNow()
  const notes = []
  let n = 0
  const add = (m, source, pub) => appendJSONL(file, {
    id: `M-${runId}-${++n}`, campaignId: cid, artifactId: (pub && pub.artifactId) || m.artifactId || '', channel: (pub && pub.channel) || m.channel || '',
    metric: m.metric, kind: metricKind(m.metric), value: m.value, unit: m.unit || 'count', source, window: { label: window, end: at }, collectedAt: at, limitations: m.limitations || '',
  })
  let rateLimited = false
  for (const pub of pubs) {
    if (rateLimited) { add({ metric: 'collection', value: null, limitations: 'Skipped after a rate limit.' }, 'kleosloop', pub); continue }
    try {
      const ms = pub.channel === 'github' ? githubPublicationMetrics(pub) : pub.channel === 'hackernews' && pub.externalId ? await hnMetrics(pub) : null
      if (!ms) { notes.push(`${pub.artifactId}: ${pub.channel} metrics are not readable through an official API; pass them with --metric`); continue }
      for (const m of ms) add(m, pub.channel === 'github' ? 'github-cli' : 'hackernews-api', pub)
    } catch (e) {
      if (e.code === 'rate_limited') rateLimited = true
      add({ metric: 'collection', value: null, limitations: `Unavailable: ${e.message}` }, pub.channel, pub)
      notes.push(`${pub.artifactId}: ${e.message}`)
    }
  }
  const repo = /github\.com\/([A-Za-z0-9-]+\/[A-Za-z0-9._-]+)/.exec(String((readJSON(paths(root).product) || {}).repository || ''))
  if (repo && !rateLimited) {
    try {
      for (const m of githubRepoMetrics(repo[1].replace(/\.git$/, ''))) add({ ...m, channel: 'github' }, 'github-cli', null)
    } catch (e) {
      notes.push(`repository metrics: ${e.message}`)
    }
  }
  for (const m of flags.metrics) {
    const pub = pubs.find(x => x.artifactId === m.artifactId)
    if (m.artifactId && !pub && !(campaign.plan && campaign.plan.deliverables.some(d => d.id === m.artifactId))) throw new UserError(`--metric names unknown deliverable ${m.artifactId}`)
    add({ ...m, limitations: 'Reported by the user; kleosloop could not verify it.' }, 'user-reported', pub || { artifactId: m.artifactId, channel: '' })
  }
  return { metrics: n, feedback: 0, notes }
}

async function collectFeedback(root, cid, pubs, runId) {
  const file = join(campaignDir(root, cid), 'feedback.jsonl')
  const seen = new Set(readJSONL(file).map(f => f.id))
  const notes = []
  let n = 0
  for (const pub of pubs) {
    let items = null
    try {
      if (pub.channel === 'hackernews' && pub.externalId) items = await hnFeedback(pub)
      else if (pub.channel === 'github') items = githubFeedback(pub)
    } catch (e) {
      notes.push(`${pub.artifactId}: ${e.message}`)
      if (e.code === 'rate_limited') break
      continue
    }
    if (!items) { notes.push(`${pub.artifactId}: ${pub.channel} comments are not readable through an official API`); continue }
    for (const it of items) {
      const id = `FB-${pub.channel}-${sha256(it.externalId).slice(0, 10)}`
      if (seen.has(id)) continue
      seen.add(id)
      // Public comments, stored with a pseudonymous author key instead of the user name.
      appendJSONL(file, { id, campaignId: cid, artifactId: pub.artifactId, channel: pub.channel, url: it.url, text: redact(it.text).slice(0, 4000), author: it.author ? sha256(`${pub.channel}:${it.author}`).slice(0, 12) : '', at: it.at, collectedAt: isoNow(), runId })
      n++
    }
  }
  return { metrics: 0, feedback: n, notes }
}

// ---------------------------------------------------------------------------
// Distribution: package, approve, publish, record
// ---------------------------------------------------------------------------

function approvalsFor(root, cid) {
  const byArtifact = new Map()
  for (const a of readJSONL(join(campaignDir(root, cid), 'approvals.jsonl'))) byArtifact.set(a.artifactId, a)
  return byArtifact
}

function lastPublication(root, cid, artifactId) {
  const recs = readJSONL(join(campaignDir(root, cid), 'publications.jsonl')).filter(r => r.artifactId === artifactId && STATE_STATUSES.includes(r.status))
  return recs.length ? recs[recs.length - 1] : null
}

// Rebuilds the item from the stored draft, so any change after packaging shows up as a new hash.
function currentItem(root, cid, pkgItem) {
  const rec = readJSON(draftFile(root, cid, pkgItem.artifactId, pkgItem.version))
  if (!rec) return null
  const item = { ...pkgItem, title: rec.draft.title, body: rec.draft.body, link: rec.draft.link }
  item.sha256 = itemHash(item)
  return item
}

// The gh account for display and approvals; a gh that cannot reach GitHub says so instead of
// looking like a missing login.
function ghLogin() {
  try {
    const account = githubAccount()
    return { account: account || '', problem: account ? '' : 'not logged in to gh' }
  } catch (e) {
    return { account: '', problem: e.message }
  }
}

export function packageView(root, cid) {
  const pkg = readPackage(root, cid)
  const approvals = approvalsFor(root, cid)
  let account = null
  const items = pkg.items.map(x => {
    const cur = currentItem(root, cid, x)
    const changed = !cur || cur.sha256 !== x.sha256 || itemHash(x) !== x.sha256
    const a = approvals.get(x.artifactId)
    const pub = lastPublication(root, cid, x.artifactId)
    if (x.publish === 'official-cli' && account === null) account = ghLogin()
    return {
      artifactId: x.artifactId, channel: x.channel, format: x.format, target: x.target, version: x.version, method: x.publish,
      account: x.publish === 'official-cli' ? (account.account || account.problem) : 'your own account (manual)',
      hash: x.sha256, changedSincePackaging: changed,
      approval: !a ? 'not approved' : a.sha256 === x.sha256 && !changed ? 'approved' : 'stale: the content changed after approval',
      publication: pub ? { status: pub.status, url: pub.url || '', verified: !!pub.verified } : null,
      file: relative(root, join(campaignDir(root, cid), 'package', x.file)),
      publishAfterDays: x.publishAfterDays,
    }
  })
  return { campaignId: cid, items, nothingPublished: !items.some(i => i.publication) }
}

export function approve(root, cid, specs) {
  if (!specs.length) throw new UserError('approve needs <deliverable>=<hash> for each item you approve')
  const pkg = readPackage(root, cid)
  const recs = []
  for (const spec of specs) {
    const m = /^([a-z0-9][a-z0-9-]{0,39})=([0-9a-f]{12,64})$/.exec(spec)
    if (!m) throw new UserError(`"${spec}" is not <deliverable>=<hash> (at least 12 hex characters of the hash shown by package)`)
    const x = pkg.items.find(i => i.artifactId === m[1])
    if (!x) throw new UserError(`${m[1]} is not in the package: only drafts that passed the quality gate can be approved`)
    const cur = currentItem(root, cid, x)
    if (!cur || cur.sha256 !== x.sha256) throw new UserError(`${m[1]}: the content changed after packaging; run /kleosloop:review again`)
    if (!x.sha256.startsWith(m[2])) throw new UserError(`${m[1]}: the hash ${m[2]} does not match the current content (${x.sha256.slice(0, 12)}); look at the package again`)
    recs.push({ at: isoNow(), artifactId: x.artifactId, version: x.version, sha256: x.sha256, channel: x.channel, format: x.format, target: x.target, method: x.publish, account: x.publish === 'official-cli' ? ghLogin().account : '', approvedBy: 'user' })
  }
  for (const r of recs) appendJSONL(join(campaignDir(root, cid), 'approvals.jsonl'), r)
  return { approved: recs.map(r => ({ artifactId: r.artifactId, hash: r.sha256.slice(0, 12), method: r.method, account: r.account })) }
}

export function publish(root, cid, artifactId, limits) {
  const pkg = readPackage(root, cid)
  const x = pkg.items.find(i => i.artifactId === artifactId)
  if (!x) throw new UserError(`${artifactId} is not in the package: only drafts that passed the quality gate can be published`)
  if (x.publish !== 'official-cli') throw new UserError(`${artifactId} is a ${x.channel} item: kleosloop does not publish to ${x.channel}. Post it yourself from ${x.file}, then record the URL.`)
  const item = currentItem(root, cid, x)
  if (!item || item.sha256 !== x.sha256) return outcome(root, cid, x, 'refused', 'content_changed', 'The content changed after it was packaged. Nothing was published; run /kleosloop:review again.')
  const a = approvalsFor(root, cid).get(artifactId)
  if (!a) return outcome(root, cid, x, 'refused', 'approval_missing', 'There is no approval for this item. Nothing was published.')
  if (a.sha256 !== item.sha256) return outcome(root, cid, x, 'refused', 'approval_stale', 'The approval was for different content. Nothing was published; approve the current content first.')
  const last = lastPublication(root, cid, artifactId)
  if (last && ['published', 'draft-created', 'user-reported'].includes(last.status)) return outcome(root, cid, x, 'refused', 'duplicate', `Already published: ${last.url || last.status}. Nothing was published again.`)
  const live = currentPublications(root, cid).filter(r => r.artifactId !== artifactId)
  if (live.length >= limits.maxPublications) return outcome(root, cid, x, 'refused', 'max_publications', `The campaign reached its limit of ${limits.maxPublications} publications.`)
  let account
  try {
    account = githubAccount()
  } catch (e) {
    return outcome(root, cid, x, e.code === 'rate_limited' ? 'rate_limited' : 'refused', e.code || 'gh_failed', `${e.message} Nothing was published.`)
  }
  if (!account) return outcome(root, cid, x, 'refused', 'missing_credentials', 'The GitHub CLI is not logged in. Run `gh auth login` yourself; kleosloop never handles your credentials.')
  if (a.account && a.account !== account) return outcome(root, cid, x, 'refused', 'account_changed', `Approved for GitHub account ${a.account}, but gh is logged in as ${account}.`)
  parseGithubTarget(x.target, x.format)

  // Never publish twice: look for an existing publication first (also resolves an earlier unknown outcome).
  let existing
  try {
    existing = findGithub(item)
  } catch (e) {
    return outcome(root, cid, x, e.code === 'rate_limited' ? 'rate_limited' : 'refused', e.code || 'verify_failed', `Could not check for an existing publication: ${e.message}. Nothing was published.`)
  }
  if (existing && existing.matches) return record(root, cid, x, { status: existing.draft ? 'draft-created' : 'published', externalId: existing.id, url: existing.url, verified: true, verification: 'found an identical existing publication; nothing new was created', account })
  if (existing) return outcome(root, cid, x, 'refused', 'target_exists', `${existing.url} already exists with different content. kleosloop does not overwrite or edit publications.`)
  let response = ''
  try {
    response = publishGithub(item).response
  } catch (e) {
    if (e.code === 'rate_limited') return record(root, cid, x, { status: 'rate_limited', verified: false, verification: e.message, account })
    // The request may or may not have reached GitHub: check before anyone retries.
    let found = null
    try { found = findGithub(item) } catch { return record(root, cid, x, { status: 'unknown', verified: false, verification: `publish failed (${e.message}) and the result could not be checked; run publish again later, it checks before creating anything`, account }) }
    if (found && found.matches) return record(root, cid, x, { status: found.draft ? 'draft-created' : 'published', externalId: found.id, url: found.url, verified: true, verification: 'the command failed but the publication exists', account })
    return record(root, cid, x, { status: 'failed', verified: false, verification: `not published: ${e.message}`, account })
  }
  let check = null
  // Verify by the URL gh printed when there is one, else by looking the item up again.
  const printed = /^https:\/\/github\.com\/\S+$/.test(response) ? response : ''
  try { check = findGithub(printed && x.format === 'discussion' ? { ...item, url: printed } : item) } catch (e) { check = null }
  if (!check || !check.matches) return record(root, cid, x, { status: 'unknown', response, verified: false, verification: 'gh reported success, but the publication could not be found with the approved content', account })
  return record(root, cid, x, { status: check.draft ? 'draft-created' : 'published', externalId: check.id, url: check.url, response, verified: true, verification: 'read back from GitHub; content matches the approved hash', account })
}

function record(root, cid, x, fields) {
  const rec = { id: `P-${newId()}`, at: isoNow(), campaignId: cid, artifactId: x.artifactId, version: x.version, sha256: x.sha256, channel: x.channel, format: x.format, target: x.target, method: x.publish, externalId: '', url: '', publishedAt: ['published', 'draft-created', 'user-reported'].includes(fields.status) ? isoNow() : '', ...fields }
  appendJSONL(join(campaignDir(root, cid), 'publications.jsonl'), redact(rec))
  return { result: fields.status, artifactId: x.artifactId, url: rec.url, verified: rec.verified, detail: rec.verification }
}

function outcome(root, cid, x, result, reason, detail) {
  appendJSONL(join(campaignDir(root, cid), 'publications.jsonl'), { id: `P-${newId()}`, at: isoNow(), campaignId: cid, artifactId: x.artifactId, status: result === 'rate_limited' ? 'rate_limited' : 'refused', reason, detail })
  return { result, reason, artifactId: x.artifactId, detail }
}

export async function recordManual(root, cid, artifactId, url) {
  const pkg = readPackage(root, cid)
  const x = pkg.items.find(i => i.artifactId === artifactId)
  if (!x) throw new UserError(`${artifactId} is not in the package of ${cid}`)
  let u
  try { u = new URL(url) } catch { throw new UserError(`"${url}" is not a URL`) }
  if (u.protocol !== 'https:') throw new UserError('record needs the https URL of the publication')
  if (!URL_HOSTS[x.channel].test(u.hostname)) throw new UserError(`${url} is not a ${x.channel} URL`)
  const last = lastPublication(root, cid, artifactId)
  if (last && last.url === url && LIVE_STATUSES.includes(last.status)) return { result: last.status, artifactId, url, verified: !!last.verified, detail: 'already recorded' }
  if (x.channel === 'hackernews') {
    let v
    try { v = await verifyHn(url) } catch (e) { return record(root, cid, x, { status: 'unknown', url, externalId: hnItemId(url) || '', verified: false, verification: `could not check: ${e.message}`, method: 'manual' }) }
    if (!v.verified) return outcome(root, cid, x, 'refused', 'verification_failed', `Hacker News: ${v.reason}. Nothing was recorded.`)
    return record(root, cid, x, { status: 'user-reported', url, externalId: v.externalId, verified: true, verification: `item exists on Hacker News (${v.title})`, method: 'manual' })
  }
  return record(root, cid, x, { status: 'user-reported', url, verified: false, verification: `${x.channel} offers no official API kleosloop can use to confirm this; recorded as reported`, method: 'manual' })
}

// ---------------------------------------------------------------------------
// status
// ---------------------------------------------------------------------------

export function status(root, wanted) {
  const p = paths(root)
  const product = readJSON(p.product)
  const ageDays = iso => (iso ? Math.floor((now().getTime() - Date.parse(iso)) / 86400000) : null)
  const campaigns = listCampaigns(root)
  const focus = wanted ? readCampaign(root, wanted) : campaigns[0] ? readCampaign(root, campaigns[0].campaignId) : null
  const ls = learnings(root)
  const stale = []
  if (product && ageDays(product.updatedAt) > STALE_DAYS.product) stale.push(`product context is ${ageDays(product.updatedAt)} days old: run /kleosloop:init --refresh`)
  for (const f of (product && product.facts) || []) if ((f.disputed || []).length) stale.push(`fact ${f.id} is disputed (${f.disputed.length} problem(s), latest: ${short(f.disputed[f.disputed.length - 1].issue, 140)}). Fix the source, then /kleosloop:init --refresh`)
  for (const f of (product && product.facts) || []) if (f.sourceProblem) stale.push(`fact ${f.id} cannot be cited: ${short(f.sourceProblem, 140)}. Fix the source, then /kleosloop:init --refresh`)
  for (const r of latestResearch(root, 10)) if (ageDays(r.collectedAt) > STALE_DAYS.research) stale.push(`research ${r.id} is ${ageDays(r.collectedAt)} days old`)
  for (const l of ls.filter(x => x.status === 'active' && (x.stale || x.contextChanged))) stale.push(`learning ${l.id} needs review (${l.stale ? 'past its review date' : 'product context changed'})`)
  let detail = null
  if (focus) {
    const report = readJSON(join(campaignDir(root, focus.campaignId), 'report.json'))
    detail = {
      campaignId: focus.campaignId, request: focus.request, status: focus.status, stage: focus.stage,
      plan: focus.plan ? { objective: focus.plan.objective, channels: focus.plan.channels.map(c => c.channel), deliverables: focus.plan.deliverables.map(d => `${d.id} (${d.channel} ${d.format}${d.target ? ` -> ${d.target}` : ''})`), measurement: focus.plan.measurement } : null,
      lastReport: report ? { runId: report.runId, terminationReason: report.terminationReason, detail: report.detail, iterations: report.iterations, agentCalls: report.agentCalls, artifacts: report.artifacts } : null,
      package: packageView(root, focus.campaignId).items.map(i => ({ artifactId: i.artifactId, channel: i.channel, version: i.version, approval: i.approval, publication: i.publication })),
      metrics: readJSONL(join(campaignDir(root, focus.campaignId), 'metrics.jsonl')).length,
      feedback: readJSONL(join(campaignDir(root, focus.campaignId), 'feedback.jsonl')).length,
    }
  }
  const runs = listRuns(root)
  return {
    root,
    product: product ? { name: product.name, version: product.version, updatedAt: product.updatedAt, facts: (product.facts || []).length, openQuestions: product.openQuestions || [] } : null,
    positioning: !!readJSON(p.positioning),
    research: latestResearch(root, 10).length,
    campaigns: campaigns.map(c => ({ id: c.campaignId, status: c.status, stage: c.stage, createdAt: c.createdAt })),
    campaign: detail,
    learnings: { active: ls.filter(l => l.status === 'active').length, superseded: ls.filter(l => l.status === 'superseded').length, invalidated: ls.filter(l => l.status === 'invalidated').length },
    needsReview: stale,
    lastRun: runs[0] ? { runId: runs[0].runId, skill: runs[0].skill, status: runs[0].status, terminationReason: runs[0].terminationReason || '', durationMs: runs[0].durationMs ?? null, agentCalls: runs[0].agentCalls ?? null } : null,
  }
}

function short(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : t.slice(0, max - 3).trimEnd() + '...'
}

function statusText(s) {
  const lines = [`kleosloop memory in ${s.root}/.kleosloop`]
  lines.push(s.product ? `Product: ${s.product.name} (context ${s.product.version}, ${s.product.facts} facts, updated ${s.product.updatedAt})` : 'Product: no context yet. Run /kleosloop:init.')
  if (s.product && s.product.openQuestions.length) lines.push('Open questions (answer with /kleosloop:init <answers>):', ...s.product.openQuestions.map(q => `  - ${q}`))
  lines.push(`Positioning: ${s.positioning ? 'yes' : 'no'}. Research documents: ${s.research}. Learnings: ${s.learnings.active} active, ${s.learnings.superseded} superseded, ${s.learnings.invalidated} invalidated.`)
  lines.push(`Campaigns: ${s.campaigns.length ? s.campaigns.map(c => `${c.id} (${c.status})`).join(', ') : 'none'}`)
  const c = s.campaign
  if (c) {
    lines.push('', `Campaign ${c.campaignId}: ${c.status}, stage ${c.stage}. Request: ${c.request}`)
    if (c.plan) lines.push(`Objective: ${short(c.plan.objective.goal, 200)}`, `Primary metric: ${short(c.plan.objective.primaryMetric, 160)} (window: ${short(c.plan.objective.window, 60)})`, `Deliverables: ${c.plan.deliverables.join('; ')}`)
    if (c.lastReport) {
      lines.push(`Last run ${c.lastReport.runId}: ${c.lastReport.terminationReason}. ${c.lastReport.detail} (${c.lastReport.iterations} review round(s), ${c.lastReport.agentCalls} agent calls)`)
      for (const a of c.lastReport.artifacts || []) lines.push(`  - ${a.id} v${a.version}: ${a.state}${a.reasons.length ? `; ${a.reasons.slice(0, 3).join('; ')}` : ''}`)
    }
    if (c.package.length) {
      lines.push('Package:')
      for (const i of c.package) lines.push(`  - ${i.artifactId} (${i.channel} v${i.version}): ${i.approval}; ${i.publication ? `${i.publication.status}${i.publication.url ? ` ${i.publication.url}` : ''}${i.publication.verified ? ' (verified)' : ''}` : 'not published'}`)
    }
    lines.push(`Metrics: ${c.metrics} record(s). Feedback: ${c.feedback} item(s).`)
  }
  if (s.needsReview.length) lines.push('', 'Needs review:', ...s.needsReview.map(x => `  - ${x}`))
  if (s.lastRun) lines.push('', `Last run: ${s.lastRun.runId} (${s.lastRun.skill}) ${s.lastRun.status}${s.lastRun.terminationReason ? ` / ${s.lastRun.terminationReason}` : ''}`)
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

function readStdin() {
  try { return readFileSync(0, 'utf8') } catch { return '' }
}

async function main(argv) {
  const [cmd, ...rest] = argv
  const root = projectRoot(process.cwd())
  const json = rest.includes('--json')
  const pos = rest.filter(x => x !== '--json')
  const print = v => process.stdout.write((typeof v === 'string' ? v : JSON.stringify(v, null, json ? 2 : 0)) + '\n')
  switch (cmd) {
    case 'preflight': {
      try { print(JSON.stringify(preflight(root), null, 2)) } catch (e) { print(JSON.stringify({ error: e.message })) }
      return 0
    }
    case 'procedure': {
      const name = pos[0] || 'procedure'
      if (!/^[a-z-]+$/.test(name)) throw new UserError('bad procedure name')
      print(readFileSync(join(PLUGIN_ROOT, 'references', `${name}.md`), 'utf8'))
      return 0
    }
    case 'prepare': {
      const out = await prepare(root, pos[0], readStdin())
      print(JSON.stringify(out))
      return 0
    }
    case 'status': {
      const s = status(root, pos[0])
      print(json ? s : statusText(s))
      return 0
    }
    case 'capabilities': {
      const c = capabilities()
      if (json) { print(c); return 0 }
      const lines = [`Channel capabilities (checked ${c.checkedAt})`, '', '| Channel | Status | Draft | Publish | Verify | Metrics | Feedback |', '| --- | --- | --- | --- | --- | --- | --- |']
      for (const r of c.channels) lines.push(`| ${r.name} | ${r.status} | ${r.draftMode} | ${r.publish} | ${r.verify} | ${r.metrics} | ${r.feedback} |`)
      lines.push('', 'Researched, not implemented:', ...Object.entries(c.researchedOnly).map(([k, v]) => `- ${k}: ${v}`))
      print(lines.join('\n'))
      return 0
    }
    case 'package': {
      const cid = pos[0] || pickCampaign(root, null).campaignId
      const v = packageView(root, cid)
      if (json) { print(v); return 0 }
      if (!v.items.length) { print(`Campaign ${cid} has no approved-content package yet: no draft has passed the quality gate. Run /kleosloop:review.`); return 0 }
      const lines = [`Package for campaign ${cid}`, '']
      for (const i of v.items) {
        lines.push(`- ${i.artifactId}: ${i.channel} ${i.format}${i.target ? ` -> ${i.target}` : ''}, version ${i.version}`)
        lines.push(`  method: ${i.method === 'official-cli' ? 'kleosloop publishes with gh after your approval' : 'you publish it yourself'}; account: ${i.account}`)
        lines.push(`  hash: ${i.hash.slice(0, 12)}  approval: ${i.approval}  publication: ${i.publication ? `${i.publication.status} ${i.publication.url}` : 'none'}`)
        lines.push(`  file: ${i.file}`)
      }
      print(lines.join('\n'))
      return 0
    }
    case 'approve': {
      const [cid, ...specs] = pos
      if (!cid) throw new UserError('approve <campaign> <deliverable>=<hash> ...')
      print(approve(root, pickCampaign(root, cid).campaignId, specs))
      return 0
    }
    case 'publish': {
      const [cid, artifactId] = pos
      if (!cid || !artifactId) throw new UserError('publish <campaign> <deliverable>')
      const { config } = loadConfig(root, {}, Object.keys(channelData().channels))
      const r = publish(root, pickCampaign(root, cid).campaignId, artifactId, config.limits)
      print(r)
      return ['published', 'draft-created'].includes(r.result) ? 0 : 3
    }
    case 'record': {
      const [cid, artifactId, url] = pos
      if (!cid || !artifactId || !url) throw new UserError('record <campaign> <deliverable> <url>')
      print(await recordManual(root, pickCampaign(root, cid).campaignId, artifactId, url))
      return 0
    }
    case 'invalidate': {
      const [id, ...why] = pos
      if (!id || !why.length) throw new UserError('invalidate <learning id> <reason>')
      invalidateLearning(root, id, why.join(' '))
      print({ invalidated: id })
      return 0
    }
    case 'finish': {
      const runId = pos[0]
      const r = readRun(root, runId)
      if (!r) throw new UserError(`no run ${runId}`)
      if (r.finishedAt) { print({ recorded: true, already: true }); return 0 }
      let result
      try { result = JSON.parse(readStdin()) } catch { throw new UserError('finish reads the workflow result JSON on stdin') }
      finalizeRun(root, runId, result)
      print({ recorded: true })
      return 0
    }
    default:
      throw new UserError(`unknown command ${cmd || ''}; see the header of state.mjs`)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(code => process.exit(code), e => {
    process.stderr.write(`kleosloop: ${e instanceof UserError || e instanceof ChannelError ? e.message : (e.stack || e.message)}\n`)
    process.exit(2)
  })
}

export { UserError, preflight, capabilities }
