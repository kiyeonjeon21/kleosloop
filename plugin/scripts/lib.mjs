// Shared helpers for kleosloop scripts. Node.js built-ins only.

import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, renameSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'

export const PLUGIN = 'kleosloop'
export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/
export const SAFE_MODEL = /^[A-Za-z0-9][A-Za-z0-9._\-[\]]{0,80}$/
export const ROLES = [
  'product-analyst', 'market-researcher', 'positioning-strategist', 'campaign-planner', 'content-creator',
  'channel-specialist', 'reviewer', 'judge', 'community-analyst', 'marketing-analyst', 'growth-strategist',
]
export const LIMIT_RANGES = {
  maxIterations: [1, 10],
  maxStalled: [1, 5],
  maxAgents: [5, 300],
  maxParallel: [1, 8],
  maxArtifacts: [1, 20],
  maxPublications: [1, 20],
}
export const DEFAULT_LIMITS = { maxIterations: 3, maxStalled: 2, maxAgents: 60, maxParallel: 4, maxArtifacts: 8, maxPublications: 5 }

export function pluginVersion() {
  return readJSON(join(PLUGIN_ROOT, '.claude-plugin', 'plugin.json'), {}).version || 'unknown'
}

// Tests pin the clock with KLEOSLOOP_NOW so records are reproducible.
export function now() {
  return process.env.KLEOSLOOP_NOW ? new Date(process.env.KLEOSLOOP_NOW) : new Date()
}

export function isoNow() {
  return now().toISOString()
}

// The user's calendar date (local time zone), for "today" in prompts and for campaign ids.
export function localDate() {
  const d = now()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function newId(prefix) {
  const t = isoNow().replace(/[-:]/g, '').replace('T', '-').slice(0, 15)
  return `${prefix ? prefix + '-' : ''}${t}-${randomBytes(2).toString('hex')}`
}

export function sha256(value) {
  const text = typeof value === 'string' ? value : canonical(value)
  return createHash('sha256').update(text).digest('hex')
}

// JSON with sorted keys, so a hash does not depend on key order.
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}'
  }
  return JSON.stringify(value === undefined ? null : value)
}

export function run(cmd, args, { cwd, input, env, timeout = 30000, allowFail = false } = {}) {
  try {
    return execFileSync(cmd, args, { cwd, input, env, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], timeout }).trim()
  } catch (e) {
    if (allowFail) return null
    const err = new Error(`${cmd} ${args.join(' ')} failed: ${String(e.stderr || e.message || '').trim()}`)
    err.stderr = String(e.stderr || '')
    err.status = e.status
    err.code = e.code
    err.timedOut = e.signal === 'SIGTERM' || e.code === 'ETIMEDOUT'
    throw err
  }
}

export function git(args, cwd) {
  return run('git', args, { cwd, allowFail: true, timeout: 15000 })
}

// The project root: the main repository root inside git (also from a linked worktree), else the directory itself.
export function projectRoot(cwd) {
  const dir = resolve(cwd || process.cwd())
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], dir)
  if (!common) return dir
  if (common.endsWith('/.git')) return dirname(common)
  return git(['rev-parse', '--show-toplevel'], dir) || dir
}

export function memoryDir(root) {
  return join(root, '.kleosloop')
}

export function readJSON(path, fallback = null) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return fallback
  }
}

export function writeJSON(path, value) {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp-${process.pid}`
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n')
  renameSync(tmp, path)
}

export function writeText(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp-${process.pid}`
  writeFileSync(tmp, text)
  renameSync(tmp, path)
}

export function appendJSONL(path, value) {
  mkdirSync(dirname(path), { recursive: true })
  appendFileSync(path, JSON.stringify(value) + '\n')
}

export function readJSONL(path) {
  if (!existsSync(path)) return []
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(l => { try { return JSON.parse(l) } catch { return null } })
    .filter(Boolean)
}

export function safeId(id, what = 'id') {
  if (typeof id !== 'string' || !SAFE_ID.test(id)) throw new Error(`unsafe ${what}: ${JSON.stringify(id)}`)
  return id
}

// ---------------------------------------------------------------------------
// Secret and personal data redaction for everything kleosloop writes
// ---------------------------------------------------------------------------

export const SECRET_PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '[REDACTED PRIVATE KEY]'],
  [/\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{10,}/g, '[REDACTED]'],
  [/\bAIza[0-9A-Za-z_-]{30,}/g, '[REDACTED]'],
  [/\bglpat-[A-Za-z0-9_-]{16,}/g, '[REDACTED]'],
  [/\bnpm_[A-Za-z0-9]{30,}/g, '[REDACTED]'],
  [/\bhf_[A-Za-z0-9]{30,}/g, '[REDACTED]'],
  [/\bsk-ant-[A-Za-z0-9_-]{10,}/g, '[REDACTED]'],
  [/\bsk-[A-Za-z0-9_-]{20,}/g, '[REDACTED]'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, '[REDACTED]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, '[REDACTED]'],
  [/\b(AKIA|ASIA)[A-Z0-9]{16}\b/g, '[REDACTED]'],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, '[REDACTED]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[REDACTED JWT]'],
  [/(\bBearer\s+)[A-Za-z0-9._~+/=-]{16,}/gi, '$1[REDACTED]'],
  [/(\b[A-Za-z0-9_-]*(?:password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret)[A-Za-z0-9_-]*["']?\s*[:=]\s*["']?)[^\s"',;}]{6,}/gi, '$1[REDACTED]'],
  [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)[^\s@/]+@/gi, '$1[REDACTED]@'],
]

export function redact(value) {
  if (typeof value === 'string') {
    let s = value
    for (const [re, rep] of SECRET_PATTERNS) s = s.replace(re, rep)
    return s
  }
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = redact(v)
    return out
  }
  return value
}

// ---------------------------------------------------------------------------
// Configuration: user file < project file < command-line flags
// ---------------------------------------------------------------------------

const CONFIG_KEYS = ['limits', 'models', 'channels', 'research']

export function configPaths(root) {
  const base = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')
  return [join(base, 'kleosloop.json'), join(memoryDir(root), 'config.json')]
}

export function validateConfig(c, source, channelIds) {
  const errors = []
  if (!c || typeof c !== 'object' || Array.isArray(c)) return [`${source}: must be a JSON object`]
  for (const k of Object.keys(c)) if (!CONFIG_KEYS.includes(k)) errors.push(`${source}: unknown key "${k}"`)
  for (const [k, v] of Object.entries(c.limits || {})) {
    const r = LIMIT_RANGES[k]
    if (!r) errors.push(`${source}: unknown limit "${k}"`)
    else if (!Number.isInteger(v) || v < r[0] || v > r[1]) errors.push(`${source}: limits.${k} must be an integer from ${r[0]} to ${r[1]}`)
  }
  for (const [k, v] of Object.entries(c.models || {})) {
    if (!ROLES.includes(k)) errors.push(`${source}: unknown role "${k}" in models`)
    else if (typeof v !== 'string' || !SAFE_MODEL.test(v)) errors.push(`${source}: models.${k} is not a valid model name`)
  }
  if (c.channels !== undefined) {
    if (!Array.isArray(c.channels) || !c.channels.every(x => channelIds.includes(x))) errors.push(`${source}: channels must be a list of ${channelIds.join(', ')}`)
  }
  if (c.research !== undefined && typeof c.research !== 'boolean') errors.push(`${source}: research must be true or false`)
  return errors
}

export function loadConfig(root, flags, channelIds) {
  const merged = { limits: { ...DEFAULT_LIMITS }, models: {}, channels: channelIds.slice(), research: true }
  const errors = []
  const apply = c => {
    Object.assign(merged.limits, c.limits || {})
    Object.assign(merged.models, c.models || {})
    if (c.channels) merged.channels = c.channels.slice()
    if (c.research !== undefined) merged.research = c.research
  }
  for (const path of configPaths(root)) {
    if (!existsSync(path)) continue
    const c = readJSON(path)
    const errs = c === null ? [`${path}: not valid JSON`] : validateConfig(c, path, channelIds)
    if (errs.length) errors.push(...errs)
    else apply(c)
  }
  const errs = validateConfig(flags || {}, 'flags', channelIds)
  if (errs.length) errors.push(...errs)
  else apply(flags || {})
  return { config: merged, errors }
}
