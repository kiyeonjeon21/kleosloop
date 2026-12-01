// Channel integrations. Only official interfaces: the GitHub CLI (gh) and the read-only Hacker News
// API. Every other channel is manual: kleosloop prepares the package and you publish it yourself.

import { tmpdir, devNull } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { run, sha256, redact } from './lib.mjs'

const HN_API = () => process.env.KLEOSLOOP_HN_API || 'https://hacker-news.firebaseio.com/v0'
const GH_TARGET = /^([A-Za-z0-9-]+\/[A-Za-z0-9._-]+)(@[A-Za-z0-9._\/-]+|#.+)$/

export class ChannelError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

export function parseGithubTarget(target, format) {
  const m = GH_TARGET.exec(String(target || '').trim())
  if (!m) throw new ChannelError('invalid_target', `GitHub target "${target}" must be owner/repo@tag or owner/repo#Category`)
  if (format === 'release' && m[2][0] !== '@') throw new ChannelError('invalid_target', 'A GitHub release target is owner/repo@tag')
  if (format === 'discussion' && m[2][0] !== '#') throw new ChannelError('invalid_target', 'A GitHub discussion target is owner/repo#Category')
  return { repo: m[1], ref: m[2].slice(1) }
}

// Turns a failed gh call into a code and a message that says what to do. Shared with state.mjs, which
// reports why it could not read repository facts instead of silently treating them as unknown.
export function classifyGhError(e, args = []) {
  const text = `${e.message || ''}\n${e.stderr || ''}`
  const first = redact(String(e.stderr || e.message || '').trim().split('\n')[0]).slice(0, 240)
  if (e.code === 'ENOENT' || /spawnSync gh ENOENT|gh: command not found/.test(text)) return { code: 'gh_missing', message: 'The GitHub CLI (gh) is not installed.' }
  if (/rate limit|secondary rate|HTTP 429|abuse detection/i.test(text)) return { code: 'rate_limited', message: 'GitHub rate limit reached. Nothing was retried; try again later.' }
  // Inside Claude Code's macOS sandbox, gh cannot verify GitHub's certificate (kleosloop issue #1).
  if (/x509|failed to verify certificate|certificate signed by unknown authority/i.test(text)) return { code: 'gh_unreachable', message: `gh could not verify GitHub's TLS certificate. This happens inside Claude Code's sandbox; run this outside the sandbox. (${first})` }
  if (/allowed_domains|sandbox/i.test(text)) return { code: 'gh_unreachable', message: `Claude Code's sandbox did not let gh reach GitHub; allow github.com and api.github.com in the sandbox network settings, or run this outside the sandbox. (${first})` }
  if (/dial tcp|no such host|network is unreachable|connection refused|i\/o timeout/i.test(text)) return { code: 'gh_unreachable', message: `gh could not reach GitHub; check the network or the sandbox's allowed domains. (${first})` }
  if (/not logged|authentication|auth login|HTTP 401|bad credentials/i.test(text)) return { code: 'missing_credentials', message: 'The GitHub CLI is not logged in. Run `gh auth login` yourself, then try again.' }
  if (e.timedOut) return { code: 'timeout', message: `gh ${args[0] || ''} ${args[1] || ''} timed out` }
  if (/HTTP 404|not found|could not resolve/i.test(text)) return { code: 'not_found', message: first }
  return { code: 'gh_failed', message: first }
}

function gh(args, opts = {}) {
  try {
    return run('gh', args, { timeout: opts.timeout || 60000 })
  } catch (e) {
    const c = classifyGhError(e, args)
    throw new ChannelError(c.code, c.message)
  }
}

// True when the repository answers an anonymous git request, which only a public repository does.
// Used when gh cannot answer (for example inside Claude Code's sandbox). Nothing of the user's git
// setup that could authenticate or redirect the request may take part, or a private repository could
// answer with the user's credentials: no config (credential helpers, url rewrites, extra headers), no
// ~/.netrc (HOME is an empty directory), no askpass program and no terminal prompt. Only the network
// settings are carried over: proxy variables, and the proxy and certificate keys of the git config
// (the sandbox's proxy needs http.proxyAuthMethod, which it passes in GIT_CONFIG_PARAMETERS).
export function githubPublicWithoutCredentials(repo) {
  if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo)) return false
  const home = mkdtempSync(join(tmpdir(), 'kleosloop-anon-'))
  try {
    run('git', anonymousLsRemoteArgs(repo, networkGitConfig(home)), { cwd: home, env: anonymousGitEnv(home), timeout: 20000 })
    return true
  } catch {
    return false
  } finally {
    rmSync(home, { recursive: true, force: true })
  }
}

const KEPT_ENV = /^(PATH|TMPDIR|LANG|LC_ALL|SYSTEMROOT|(https?|all|no)_proxy|SSL_CERT_(FILE|DIR)|GIT_SSL_CAINFO|GIT_SSL_CAPATH)$/i
const NETWORK_KEYS = /^http\.(proxy|proxyauthmethod|sslcainfo|sslcapath)$/

export function anonymousGitEnv(home) {
  const env = {}
  for (const [k, v] of Object.entries(process.env)) if (KEPT_ENV.test(k)) env[k] = v
  return { ...env, HOME: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: devNull, GIT_TERMINAL_PROMPT: '0' }
}

// The proxy and certificate settings of your effective git config (run outside any repository), as
// -c pairs. Nothing else is read.
export function networkGitConfig(cwd) {
  const out = run('git', ['config', '--get-regexp', '^http\\.(proxy|proxyauthmethod|sslcainfo|sslcapath)$'], { cwd, allowFail: true, timeout: 10000 }) || ''
  const pairs = []
  for (const line of out.split('\n')) {
    const i = line.indexOf(' ')
    const key = i > 0 ? line.slice(0, i) : line
    if (NETWORK_KEYS.test(key)) pairs.push('-c', `${key}=${i > 0 ? line.slice(i + 1) : ''}`)
  }
  return pairs
}

export function anonymousLsRemoteArgs(repo, carried = []) {
  const base = process.env.KLEOSLOOP_GITHUB_GIT || 'https://github.com'
  return [...carried, '-c', 'credential.helper=', '-c', 'http.extraHeader=', '-c', 'core.askPass=', 'ls-remote', '--', `${base}/${repo}`, 'HEAD']
}

export function githubAccount() {
  try {
    return gh(['api', 'user', '--jq', '.login'], { timeout: 20000 }) || null
  } catch (e) {
    // Not logged in (or gh refused) means no account; an unreachable GitHub is reported, not hidden.
    if (['missing_credentials', 'gh_failed', 'gh_missing'].includes(e.code)) return null
    throw e
  }
}

const bodyHash = text => sha256(String(text || '').replace(/\r\n/g, '\n').trim())

// Looks for an existing publication of this item, so nothing is published twice.
export function findGithub(item) {
  const t = parseGithubTarget(item.target, item.format)
  if (item.format === 'release') {
    let rel
    try {
      rel = JSON.parse(gh(['release', 'view', t.ref, '--repo', t.repo, '--json', 'url,isDraft,name,body,createdAt,tagName,databaseId']))
    } catch (e) {
      if (e.code === 'not_found') return null
      throw e
    }
    return { id: String(rel.databaseId), url: rel.url, title: rel.name, matches: bodyHash(rel.body) === bodyHash(item.body) && rel.name === item.title, draft: rel.isDraft, createdAt: rel.createdAt }
  }
  if (item.url) return viewDiscussion(t.repo, item.url, item)
  // The plain list, not --search: GitHub's search index lags behind a just-created discussion.
  // gh prints {"discussions": [...], "totalCount": n}.
  const res = JSON.parse(gh(['discussion', 'list', '--repo', t.repo, '--json', 'number,title,url,body,createdAt', '--limit', '50']))
  const list = Array.isArray(res) ? res : (res && res.discussions) || []
  const hit = list.find(x => x.title === item.title)
  if (!hit) return null
  return { id: String(hit.number), url: hit.url, title: hit.title, matches: bodyHash(hit.body) === bodyHash(item.body), draft: false, createdAt: hit.createdAt }
}

function viewDiscussion(repo, url, item) {
  const n = /\/discussions\/(\d+)/.exec(url)
  if (!n) return null
  let d
  try {
    d = JSON.parse(gh(['discussion', 'view', n[1], '--repo', repo, '--json', 'number,title,url,body,createdAt']))
  } catch (e) {
    if (e.code === 'not_found') return null
    throw e
  }
  return { id: String(d.number), url: d.url, title: d.title, matches: bodyHash(d.body) === bodyHash(item.body) && d.title === item.title, draft: false, createdAt: d.createdAt }
}

// Publishes one approved item and returns what GitHub reports. Callers record the result.
export function publishGithub(item) {
  const t = parseGithubTarget(item.target, item.format)
  const dir = mkdtempSync(join(tmpdir(), 'kleosloop-'))
  const file = join(dir, 'body.md')
  writeFileSync(file, item.body)
  try {
    if (item.format === 'release') {
      // --verify-tag: kleosloop never creates tags. --draft: you publish the release on GitHub.
      const out = gh(['release', 'create', t.ref, '--repo', t.repo, '--verify-tag', '--draft', '--title', item.title, '--notes-file', file])
      return { response: out.split('\n').pop() }
    }
    const out = gh(['discussion', 'create', '--repo', t.repo, '--category', t.ref, '--title', item.title, '--body-file', file])
    return { response: out.split('\n').pop() }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export function githubRepoMetrics(repo) {
  const r = JSON.parse(gh(['api', `repos/${repo}`]))
  const out = [
    { metric: 'stars', value: r.stargazers_count, unit: 'count', limitations: 'Total at collection time, not only from this campaign.' },
    { metric: 'forks', value: r.forks_count, unit: 'count', limitations: 'Total at collection time.' },
    { metric: 'watchers', value: r.subscribers_count, unit: 'count', limitations: 'Total at collection time.' },
  ]
  for (const [path, metric] of [['traffic/views', 'repo-views'], ['traffic/clones', 'repo-clones']]) {
    try {
      const t = JSON.parse(gh(['api', `repos/${repo}/${path}`]))
      out.push({ metric, value: t.count, unit: 'count', limitations: 'Last 14 days only (GitHub traffic API).' })
      out.push({ metric: `${metric}-unique`, value: t.uniques, unit: 'count', limitations: 'Last 14 days only (GitHub traffic API).' })
    } catch (e) {
      if (e.code === 'rate_limited') throw e
      out.push({ metric, value: null, unit: 'count', limitations: `Unavailable: ${e.message}. Traffic needs push access to the repository.` })
    }
  }
  try {
    const refs = JSON.parse(gh(['api', `repos/${repo}/traffic/popular/referrers`]))
    for (const ref of refs) out.push({ metric: `referrer:${ref.referrer}`, value: ref.count, unit: 'views', limitations: 'Top 10 referrers, last 14 days only.' })
  } catch (e) {
    if (e.code === 'rate_limited') throw e
  }
  return out
}

export function githubPublicationMetrics(pub) {
  const t = parseGithubTarget(pub.target, pub.format)
  if (pub.format === 'release') {
    const rel = JSON.parse(gh(['release', 'view', t.ref, '--repo', t.repo, '--json', 'assets,isDraft']))
    const downloads = (rel.assets || []).reduce((n, a) => n + (a.downloadCount || 0), 0)
    return [{ metric: 'release-downloads', value: downloads, unit: 'count', limitations: rel.isDraft ? 'The release is still a draft.' : 'Asset downloads since publication.' }]
  }
  const d = JSON.parse(gh(['discussion', 'view', pub.externalId, '--repo', t.repo, '--json', 'comments,reactionGroups']))
  const reactions = (d.reactionGroups || []).reduce((n, g) => n + ((g.users && g.users.totalCount) || g.totalCount || 0), 0)
  return [
    { metric: 'comments', value: commentCount(d.comments), unit: 'count', limitations: 'Top-level comments.' },
    { metric: 'reactions', value: reactions, unit: 'count', limitations: 'All reaction types.' },
  ]
}

function commentCount(c) {
  if (Array.isArray(c)) return c.length
  if (c && typeof c.totalCount === 'number') return c.totalCount
  if (c && Array.isArray(c.nodes)) return c.nodes.length
  return 0
}

export function githubFeedback(pub) {
  if (pub.format !== 'discussion') return []
  const t = parseGithubTarget(pub.target, pub.format)
  // --json comments already includes the comment bodies (gh refuses --comments together with --json).
  const d = JSON.parse(gh(['discussion', 'view', pub.externalId, '--repo', t.repo, '--json', 'comments']))
  const nodes = Array.isArray(d.comments) ? d.comments : (d.comments && d.comments.nodes) || []
  return nodes.map(c => ({ externalId: String(c.id || c.url || ''), url: c.url || pub.url, text: c.body || '', author: (c.author && c.author.login) || '', at: c.createdAt || '' }))
}

// --- Hacker News (read-only official API) --------------------------------------

export function hnItemId(url) {
  const m = /news\.ycombinator\.com\/item\?id=(\d+)/.exec(String(url))
  return m ? m[1] : null
}

async function hnGet(id) {
  const res = await fetch(`${HN_API()}/item/${id}.json`, { signal: AbortSignal.timeout(15000) })
  if (res.status === 429) throw new ChannelError('rate_limited', 'Hacker News API rate limit reached.')
  if (!res.ok) throw new ChannelError('hn_failed', `Hacker News API returned ${res.status}`)
  return res.json()
}

export async function verifyHn(url) {
  const id = hnItemId(url)
  if (!id) return { verified: false, reason: 'not a news.ycombinator.com/item?id= URL' }
  const item = await hnGet(id)
  if (!item || item.dead || item.deleted) return { verified: false, reason: 'the item does not exist or is dead' }
  return { verified: true, externalId: id, title: item.title || '', at: item.time ? new Date(item.time * 1000).toISOString() : '' }
}

export async function hnMetrics(pub) {
  const item = await hnGet(pub.externalId)
  if (!item) return []
  return [
    { metric: 'points', value: item.score ?? null, unit: 'points', limitations: 'Hacker News points; ranking also depends on age and moderation.' },
    { metric: 'comments', value: item.descendants ?? null, unit: 'count', limitations: 'All comments in the thread.' },
  ]
}

export async function hnFeedback(pub, max = 200) {
  const root = await hnGet(pub.externalId)
  const out = []
  const queue = (root && root.kids) ? root.kids.slice() : []
  while (queue.length && out.length < max) {
    const item = await hnGet(queue.shift())
    if (!item || item.dead || item.deleted) continue
    out.push({ externalId: String(item.id), url: `https://news.ycombinator.com/item?id=${item.id}`, text: htmlToText(item.text || ''), author: item.by || '', at: item.time ? new Date(item.time * 1000).toISOString() : '' })
    if (item.kids) queue.push(...item.kids)
  }
  return out
}

function htmlToText(html) {
  return String(html).replace(/<p>/g, '\n\n').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&#x2F;/g, '/').replace(/&amp;/g, '&').trim()
}
