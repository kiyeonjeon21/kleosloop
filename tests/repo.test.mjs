// Checks on the plugin's own files: names, permissions, and the contracts between its parts.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readMeta, CAMPAIGN_PATH, FOLLOWUP_PATH, loadScript } from './harness.mjs'
import { CHANNEL_DATA } from './fixtures.mjs'
import { ROLES } from '../plugin/scripts/lib.mjs'
import { tempProject } from './helpers.mjs'

const PLUGIN = fileURLToPath(new URL('../plugin', import.meta.url))
const frontmatter = file => {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(file, 'utf8'))
  return Object.fromEntries(m[1].split('\n').map(l => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]))
}
const skills = readdirSync(join(PLUGIN, 'skills'))
const agents = readdirSync(join(PLUGIN, 'agents')).map(f => f.replace(/\.md$/, ''))

test('no workflow shares its slash command with a skill', () => {
  for (const path of [CAMPAIGN_PATH, FOLLOWUP_PATH]) {
    const meta = readMeta(path)
    assert.ok(!skills.includes(meta.name), `workflow ${meta.name} would shadow the skill of the same name`)
  }
})

test('workflow scripts load under the runtime rules and their phases match meta', () => {
  for (const path of [CAMPAIGN_PATH, FOLLOWUP_PATH]) {
    loadScript(path)
    const titles = readMeta(path).phases.map(p => p.title)
    const used = new Set([...readFileSync(path, 'utf8').matchAll(/call\('[a-z-]+', '([A-Z][a-z]+)'/g)].map(m => m[1]))
    for (const t of used) assert.ok(titles.includes(t), `${path}: phase ${t} is not in meta.phases`)
  }
})

test('every skill is user-invoked and injects only the state script', () => {
  for (const s of skills) {
    const file = join(PLUGIN, 'skills', s, 'SKILL.md')
    const fm = frontmatter(file)
    assert.equal(fm.name, s)
    assert.equal(fm['disable-model-invocation'], 'true', `${s} must only run when the user invokes it`)
    assert.match(fm.description, /Use only when the user invokes \/kleosloop:/)
    for (const m of readFileSync(file, 'utf8').matchAll(/!`([^`]+)`/g)) assert.match(m[1], /^node \$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/state\.mjs (preflight|procedure|procedure distribute|status)$/, `${s}: ${m[1]}`)
    assert.doesNotMatch(fm['allowed-tools'], /Edit|Write|WebFetch|mcp__|Bash\(gh|Bash\(\*/, `${s} pre-approves too much`)
  }
})

test('every skill that starts a workflow uses one that exists, with a prepared phase', () => {
  const names = [CAMPAIGN_PATH, FOLLOWUP_PATH].map(p => `kleosloop:${readMeta(p).name}`)
  for (const s of skills) {
    const fm = frontmatter(join(PLUGIN, 'skills', s, 'SKILL.md'))
    for (const m of fm['allowed-tools'].matchAll(/Workflow\(([^)]+)\)/g)) assert.ok(names.includes(m[1]), `${s}: unknown workflow ${m[1]}`)
  }
})

test('agents are read-only, only the researcher searches, and none can run commands', () => {
  for (const a of agents) {
    const fm = frontmatter(join(PLUGIN, 'agents', `${a}.md`))
    const tools = fm.tools.split(',').map(t => t.trim())
    const denied = fm.disallowedTools.split(',').map(t => t.trim())
    assert.equal(fm.name, a)
    for (const t of ['Bash', 'Edit', 'Write', 'NotebookEdit', 'Agent']) {
      assert.ok(!tools.includes(t), `${a} must not have ${t}`)
      assert.ok(denied.includes(t), `${a} must explicitly disallow ${t}`)
    }
    if (tools.includes('WebSearch')) assert.equal(a, 'market-researcher')
    if (tools.includes('WebFetch')) assert.ok(['market-researcher', 'reviewer'].includes(a), `${a} must not browse`)
    assert.match(fm.model, /^(sonnet|opus|haiku|fable|inherit)$/, `${a}: model must be an alias, not a hardcoded id`)
  }
})

test('every role the scripts know has an agent definition, and the reverse', () => {
  assert.deepEqual([...ROLES, 'recorder'].sort(), agents.slice().sort())
  for (const path of [CAMPAIGN_PATH, FOLLOWUP_PATH]) {
    for (const m of readFileSync(path, 'utf8').matchAll(/call\('([a-z-]+)'/g)) assert.ok(agents.includes(m[1]), `${path}: no agent ${m[1]}`)
  }
})

test('the channel data is complete and every rule has a source', () => {
  const statuses = Object.keys(CHANNEL_DATA.statuses)
  for (const [id, c] of Object.entries(CHANNEL_DATA.channels)) {
    assert.ok(statuses.includes(c.status), `${id}: status ${c.status}`)
    assert.ok(['post', 'brief'].includes(c.draftMode))
    assert.ok(c.formats.length)
    for (const k of ['titleRequired', 'titleMax', 'bodyMax', 'maxLinks', 'urlWeight', 'threadMax', 'maxHashtags']) assert.ok(k in c.limits, `${id}: limits.${k}`)
    for (const k of ['validateConnection', 'validateContent', 'preparePublication', 'publish', 'schedule', 'verify', 'metrics', 'feedback']) assert.ok(k in c.capabilities, `${id}: capabilities.${k}`)
    for (const r of c.rules) assert.ok(r.source && r.text && typeof r.blocking === 'boolean', `${id}: rule ${r.id}`)
    if (c.utm) assert.ok(c.utmMedium, `${id}: utmMedium`)
  }
  // Only channels with an implemented official integration may claim to publish.
  for (const [id, c] of Object.entries(CHANNEL_DATA.channels)) if (c.capabilities.publish !== 'manual') assert.equal(id, 'github')
  assert.equal(CHANNEL_DATA.channels.github.status, 'supported-verified', 'verified by the recorded run 9 in docs/USAGE.md')
  assert.equal(CHANNEL_DATA.channels.hackernews.draftMode, 'brief', 'HN asks for human-written text')
})

test('plain channel names in create arguments are parsed without the model', async () => {
  const { prepare } = await import('../plugin/scripts/state.mjs')
  const root = tempProject()
  writeFileSync(join(root, 'p.json'), '')
  mkdirSync(join(root, '.kleosloop'), { recursive: true })
  writeFileSync(join(root, '.kleosloop', 'product.json'), JSON.stringify({ name: 'Widget', facts: [] }))
  const plan = await prepare(root, 'plan', '"Launch"')
  writeFileSync(join(root, '.kleosloop', 'campaigns', plan.campaignId, 'plan.json'), JSON.stringify({ deliverables: [], experiments: [] }))
  const p = await prepare(root, 'create', 'LinkedIn, X and Hacker-News')
  const args = JSON.parse(readFileSync(join(root, '.kleosloop', 'runs', p.args.runId, 'args.json'), 'utf8')).args
  assert.deepEqual(args.options.onlyChannels, ['linkedin', 'x', 'hackernews'])
  await assert.rejects(prepare(root, 'create', 'LinkedIn, MySpace'), /unknown or disabled channel "myspace"/)
})

test('the hook manifest routes the tools the guard and recorder rely on', () => {
  const hooks = JSON.parse(readFileSync(join(PLUGIN, 'hooks', 'hooks.json'), 'utf8')).hooks
  const pre = new RegExp(`^(${hooks.PreToolUse[0].matcher})$`)
  for (const t of ['Workflow', 'Bash', 'Write', 'Edit', 'Agent', 'mcp__postiz__create_post']) assert.ok(pre.test(t), t)
  assert.equal(hooks.PostToolUse[0].matcher, 'StructuredOutput')
})

test('the manifests agree on name and version', () => {
  const plugin = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin', 'plugin.json'), 'utf8'))
  const market = JSON.parse(readFileSync(fileURLToPath(new URL('../.claude-plugin/marketplace.json', import.meta.url)), 'utf8'))
  const pkg = JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'))
  assert.equal(market.plugins[0].name, plugin.name)
  assert.equal(market.plugins[0].source, './plugin')
  assert.equal(pkg.version, plugin.version)
})

test('repository text never uses the em dash', () => {
  const files = []
  const walk = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (['.git', 'node_modules', '.kleosloop', 'examples'].includes(e.name)) continue
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.(md|mjs|js|json)$/.test(e.name)) files.push(p)
    }
  }
  walk(fileURLToPath(new URL('..', import.meta.url)))
  for (const f of files) assert.ok(!readFileSync(f, 'utf8').includes(String.fromCharCode(0x2014)), `${f} contains an em dash`)
})

// Coding agents check one change with a filtered run; a filter that matches nothing must still exit
// cleanly (#4: an open test server kept tests/state.test.mjs alive until the tool timeout).
test('every test file exits cleanly when a name filter matches none of its tests', () => {
  const dir = fileURLToPath(new URL('.', import.meta.url))
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  for (const file of readdirSync(dir).filter(f => f.endsWith('.test.mjs'))) {
    const r = spawnSync(process.execPath, ['--test', '--test-name-pattern=no test has this name', join(dir, file)], { env, encoding: 'utf8', timeout: 20000 })
    assert.ok(!r.error, `${file} did not exit within 20 s (${r.error && r.error.code})`)
    assert.equal(r.status, 0, `${file} failed with no test selected:\n${r.stdout.slice(-1500)}`)
  }
})
