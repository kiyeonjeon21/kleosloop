// Runs the kleosloop workflows outside Claude Code with mocked runtime globals.
// Mock agent outputs are validated against the schema the script passes,
// the same way the real runtime validates StructuredOutput.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const CAMPAIGN_PATH = fileURLToPath(new URL('../plugin/workflows/campaign.js', import.meta.url))
export const FOLLOWUP_PATH = fileURLToPath(new URL('../plugin/workflows/followup.js', import.meta.url))
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor

export function loadScript(path) {
  const source = readFileSync(path, 'utf8')
  if (!source.startsWith('export const meta = {')) throw new Error('meta must be the first statement')
  // The runtime forbids these because they would break resume; fail tests the same way.
  for (const banned of [/\bDate\.now\(/, /\bMath\.random\(/, /new Date\(\)/, /\bimport\s*\(/, /^\s*import\s/m, /\brequire\(/]) {
    if (banned.test(source)) throw new Error(`workflow uses a forbidden construct: ${banned}`)
  }
  return new AsyncFunction('agent', 'parallel', 'pipeline', 'phase', 'log', 'args', 'budget', 'workflow',
    source.replace(/^export const meta/, 'const meta'))
}

export function readMeta(path) {
  const source = readFileSync(path, 'utf8')
  const end = source.indexOf('\n}\n')
  return new Function(source.slice(0, end + 2).replace(/^export const meta = /, 'return '))()
}

export function validate(schema, value, path = '$') {
  const errors = []
  const check = (s, v, p) => {
    if (s.const !== undefined && JSON.stringify(v) !== JSON.stringify(s.const)) errors.push(`${p}: expected const ${JSON.stringify(s.const)}`)
    if (s.enum && !s.enum.includes(v)) errors.push(`${p}: ${JSON.stringify(v)} not in enum`)
    switch (s.type) {
      case 'object':
        if (!v || typeof v !== 'object' || Array.isArray(v)) { errors.push(`${p}: expected object`); return }
        for (const k of s.required || []) if (!(k in v)) errors.push(`${p}.${k}: required`)
        for (const [k, sub] of Object.entries(s.properties || {})) if (k in v) check(sub, v[k], `${p}.${k}`)
        break
      case 'array':
        if (!Array.isArray(v)) { errors.push(`${p}: expected array`); return }
        v.forEach((x, i) => check(s.items || {}, x, `${p}[${i}]`))
        break
      case 'string': if (typeof v !== 'string') errors.push(`${p}: expected string`); break
      case 'boolean': if (typeof v !== 'boolean') errors.push(`${p}: expected boolean`); break
      case 'integer': if (!Number.isInteger(v)) errors.push(`${p}: expected integer`); break
      case 'number': if (typeof v !== 'number') errors.push(`${p}: expected number`); break
    }
  }
  check(schema, value, path)
  return errors
}

// responders: { role: fn(ctx) | value | [values...] }, where ctx = { prompt, opts, run, roleCall, calls }
function makeRuntime(responders, budget) {
  const calls = []
  const logs = []
  const roleCounts = {}
  const agent = async (prompt, opts = {}) => {
    const role = (opts.agentType || '').replace(/^kleosloop:/, '')
    roleCounts[role] = (roleCounts[role] || 0) + 1
    const run = {}
    for (const [k, s] of Object.entries(opts.schema.properties.run.properties)) run[k] = s.const
    const ctx = { prompt, opts, role, run, roleCall: roleCounts[role] - 1, calls }
    const entry = { role, label: opts.label, phase: opts.phase, model: opts.model, run, prompt }
    calls.push(entry)
    let r = responders[role]
    if (r === undefined) throw new Error(`no mock for role ${role}`)
    if (Array.isArray(r)) r = r[Math.min(ctx.roleCall, r.length - 1)]
    if (typeof r === 'function') r = await r(ctx)
    if (r === null || r === undefined) { entry.result = null; return null }
    if (r instanceof Error) throw r
    const value = { run, ...r }
    const errors = validate(opts.schema, value)
    if (errors.length) throw new Error(`mock for ${role} does not match schema: ${errors.join('; ')}`)
    entry.result = value
    return value
  }
  const parallel = async thunks => Promise.all(thunks.map(t => Promise.resolve().then(t).catch(() => null)))
  const pipeline = async () => { throw new Error('pipeline is not used by kleosloop') }
  const workflow = async () => { throw new Error('kleosloop workflows do not nest') }
  return { agent, parallel, pipeline, workflow, calls, logs }
}

const DEFAULT_BUDGET = { total: null, spent: () => 0, remaining: () => Infinity }

export async function runWorkflow(path, args, responders, { budget = DEFAULT_BUDGET } = {}) {
  const rt = makeRuntime(responders, budget)
  const fn = loadScript(path)
  const result = await fn(rt.agent, rt.parallel, rt.pipeline, () => {}, m => rt.logs.push(m), args, budget, rt.workflow)
  const recorded = rt.calls.filter(c => c.role === 'recorder')
  const work = rt.calls.filter(c => c.role !== 'recorder')
  return { result, calls: work, recorded, logs: rt.logs, roles: work.map(c => c.role) }
}

export const runCampaign = (args, responders, opts) => runWorkflow(CAMPAIGN_PATH, args, responders, opts)
export const runFollowup = (args, responders, opts) => runWorkflow(FOLLOWUP_PATH, args, responders, opts)

// The recorder returns the schema's constants, as the real one is forced to.
export const recorder = ({ opts }) => Object.fromEntries(Object.entries(opts.schema.properties).filter(([k]) => k !== 'run').map(([k, v]) => [k, v.const]))
