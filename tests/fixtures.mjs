// Fixtures for workflow scenarios. Channel rules come from the real plugin data.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { recorder } from './harness.mjs'

export const CHANNEL_DATA = JSON.parse(readFileSync(fileURLToPath(new URL('../plugin/references/channels.json', import.meta.url)), 'utf8'))
export const RUN = '20261130-120000-ab12'
export const CAMPAIGN = 'c-20261130-launch'

export const facts = () => [
  { id: 'F1', statement: 'Widget is an open-source CLI that formats YAML files.', source: 'README.md', sourceType: 'file', visibility: 'public' },
  { id: 'F2', statement: 'Widget formats a 10,000-line file in 2x less time than v0.1.', source: 'docs/benchmarks.md', sourceType: 'file', visibility: 'public' },
  { id: 'F3', statement: 'Widget is MIT licensed.', source: 'LICENSE', sourceType: 'file', visibility: 'public' },
  { id: 'F9', statement: 'An enterprise customer pilots Widget internally.', source: 'notes/sales.md', sourceType: 'file', visibility: 'internal' },
]

export const product = (over = {}) => ({
  name: 'Widget',
  description: 'A YAML formatter CLI',
  website: 'https://widget.dev',
  repository: 'https://github.com/acme/widget',
  links: ['https://widget.dev/docs'],
  license: 'MIT',
  pricing: 'free',
  maturity: 'beta',
  coreFeatures: [{ name: 'format', description: 'formats YAML', factIds: ['F1'] }],
  targetUsers: ['DevOps engineers'],
  problems: ['inconsistent YAML'],
  valueProposition: 'Consistent YAML in one command',
  alternatives: [],
  existingChannels: [],
  community: '',
  objectives: ['first 100 real users'],
  constraints: [],
  budget: '0',
  facts: facts(),
  ...over,
})

export const brand = () => ({ voice: 'plain and technical', tone: ['direct'], avoid: ['hype'], vocabulary: [] })
export const audience = () => ({ segments: [{ id: 'devops', name: 'DevOps engineers', description: 'maintain CI configs', pains: ['YAML diffs'], whereTheyAre: ['reddit', 'hackernews'] }] })

export const contextOut = (over = {}) => {
  const p = product()
  delete p.facts
  return { product: p, brand: brand(), audience: audience(), facts: facts(), openQuestions: [], unverified: [], ...over }
}

export const researchOut = (over = {}) => ({
  question: 'market',
  findings: [{ id: 'R1', statement: 'Developers complain about YAML indentation.', kind: 'observation', sourceUrl: 'https://news.ycombinator.com/item?id=1', sourceTitle: 'HN thread', sourceDate: '', confidence: 'medium' }],
  competitors: [],
  painPoints: [{ pain: 'indentation', audience: 'devops', findingIds: ['R1'] }],
  communities: [{ name: 'r/devops', url: 'https://reddit.com/r/devops', channel: 'reddit', selfPromotion: 'restricted', rulesSummary: 'self-promotion on Saturdays', findingIds: ['R1'] }],
  opportunities: [],
  keywords: ['yaml formatter'],
  gaps: [],
  ...over,
})

export const positionOut = (over = {}) => ({
  icp: { description: 'DevOps engineers with large YAML repos', segmentIds: ['devops'], mustHave: [], disqualifiers: [] },
  usp: 'Consistent YAML in one command',
  statement: 'For DevOps engineers, Widget formats YAML consistently.',
  pillars: [{ id: 'P1', message: 'Fast formatting', factIds: ['F2'], findingIds: [] }],
  narrative: 'story',
  differentiation: [],
  objections: [],
  hypotheses: [],
  ...over,
})

export const deliverable = (id, channel, over = {}) => ({
  id,
  channel,
  format: { github: 'release', hackernews: 'show-hn', reddit: 'post', linkedin: 'post', x: 'post', blog: 'article' }[channel],
  target: { github: 'acme/widget@v1.0.0', reddit: 'r/devops' }[channel] || '',
  audience: 'devops',
  angle: 'consistency',
  cta: 'try it',
  link: channel === 'hackernews' || channel === 'github' ? '' : 'https://widget.dev',
  publishAfterDays: 0,
  pillarIds: ['P1'],
  ...over,
})

export const planOut = (over = {}) => ({
  name: 'Widget 1.0 launch',
  objective: { goal: 'first 100 real users', primaryMetric: 'GitHub stars from campaign referrers', target: '', window: '14 days' },
  audienceSegmentIds: ['devops'],
  channels: [{ channel: 'linkedin', priority: 1, rationale: 'r' }, { channel: 'x', priority: 2, rationale: 'r' }],
  excludedChannels: [],
  deliverables: [deliverable('linkedin-launch', 'linkedin'), deliverable('x-launch', 'x')],
  experiments: [],
  measurement: { primaryMetric: 'stars', secondaryMetrics: ['visits'], sources: ['github'], window: '14 days', notes: '' },
  budget: { amount: 0, currency: 'USD', notes: '' },
  successCriteria: ['20 stars'],
  risks: [],
  ...over,
})

export const sourceOut = (over = {}) => ({
  title: 'Widget 1.0',
  summary: 'Widget formats YAML.',
  body: 'Widget is an open-source CLI that formats YAML files.',
  keyMessages: [{ message: 'formats YAML', factIds: ['F1'] }],
  claims: [{ text: 'formats YAML', factIds: ['F1'] }],
  cta: 'try it',
  assumptions: [],
  ...over,
})

export const tracked = (channel, id, medium = 'social', link = 'https://widget.dev') =>
  `${link}?utm_source=${channel}&utm_medium=${medium}&utm_campaign=${CAMPAIGN}&utm_content=${id}`

// A draft that passes the deterministic checks for the deliverable it is written for.
export function goodDraft(ctx, over = {}) {
  const run = ctx.run
  const unique = `${run.artifactId} ${run.channel} ${run.version}`
  const words = Array.from({ length: 12 }, (_, i) => `${run.channel}word${i}`).join(' ')
  const link = run.channel === 'linkedin' || run.channel === 'x' ? tracked(run.channel, run.artifactId) : ''
  const titles = { github: 'Widget 1.0', reddit: 'I built a YAML formatter', blog: 'Widget 1.0' }
  return {
    title: titles[run.channel] || '',
    body: run.channel === 'x' ? `Widget formats YAML files. ${link}` : `Widget is an open-source CLI that formats YAML files. ${words} ${unique} ${link}`.trim(),
    link,
    mediaBriefs: [],
    claims: [{ text: 'formats YAML', factIds: ['F1'] }],
    disclosure: '',
    postingNotes: 'post on a weekday',
    ...over,
  }
}

export const review = (findings = [], factIssues = []) => ({ summary: 'reviewed', findings, linksChecked: [], factIssues })
export const finding = (id, over = {}) => ({ id, category: 'claim-support', severity: 'high', blocking: true, fixable: true, evidence: 'F2 says 2x, draft says 10x', issue: 'unsupported claim', fix: 'use the stated number', ...over })

export const JUDGE_CONDITIONS = ['claims-supported', 'audience-relevant', 'channel-appropriate', 'brand-voice', 'links-and-cta-valid', 'no-fabricated-proof', 'no-private-information', 'no-policy-violations', 'no-spam-or-duplication']
export const verdict = (v = 'PASS', over = {}) => ({
  verdict: v,
  conditions: JUDGE_CONDITIONS.map(id => ({ id, status: v === 'PASS' ? 'met' : (id === 'claims-supported' ? 'unmet' : 'met'), evidence: 'checked' })),
  requiredFixes: v === 'PASS' ? [] : ['fix the claim'],
  rationale: v === 'PASS' ? 'all conditions met' : 'a condition is unmet',
  score: v === 'PASS' ? 0.9 : 0.4,
  ...over,
})

export function campaignArgs(over = {}) {
  const enabled = over.channelIds || Object.keys(CHANNEL_DATA.channels)
  const channels = {}
  for (const id of enabled) channels[id] = CHANNEL_DATA.channels[id]
  const a = {
    runId: RUN,
    campaignId: CAMPAIGN,
    phase: 'launch',
    request: 'Launch Widget 1.0',
    today: '2026-11-30',
    repo: { root: '/tmp/widget', isGit: true, visibility: 'public', remote: 'https://github.com/acme/widget', tags: ['v1.0.0'], recentCommits: [], files: ['README.md'] },
    releaseNotes: '',
    channels,
    globalRules: CHANNEL_DATA.globalRules,
    product: null,
    brand: null,
    audience: null,
    positioning: null,
    research: [],
    plan: null,
    source: null,
    drafts: {},
    learnings: [],
    options: { research: true, onlyChannels: [], recreate: false },
    ...over,
  }
  delete a.channelIds
  return a
}

// Args for a campaign whose context, positioning and plan already exist.
export function readyArgs(over = {}) {
  return campaignArgs({ product: product(), brand: brand(), audience: audience(), positioning: positionOut(), plan: planOut(), source: sourceOut(), research: [researchOut()], ...over })
}

export function happy(over = {}) {
  return {
    'product-analyst': contextOut(),
    'market-researcher': researchOut(),
    'positioning-strategist': positionOut(),
    'campaign-planner': planOut(),
    'content-creator': sourceOut(),
    'channel-specialist': ctx => goodDraft(ctx),
    reviewer: review(),
    judge: verdict('PASS'),
    recorder,
    ...over,
  }
}
