// Throwaway projects, a fake gh on PATH, and a fake Hacker News API for state and hook tests.

import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

const FAKE_BIN = fileURLToPath(new URL('./fake-bin', import.meta.url))
export const HOOK = fileURLToPath(new URL('../plugin/scripts/hook.mjs', import.meta.url))
export const STATE = fileURLToPath(new URL('../plugin/scripts/state.mjs', import.meta.url))

export function tempProject({ git = true, files = {} } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'kleosloop-test-')))
  const all = { 'README.md': '# Widget\n\nWidget is an open-source CLI that formats YAML files.\n', ...files }
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  if (git) {
    const g = args => execFileSync('git', args, { cwd: root, stdio: 'ignore' })
    g(['init', '-q', '-b', 'main'])
    g(['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'add', '.'])
    g(['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'feat: initial'])
    g(['tag', 'v1.0.0'])
    g(['remote', 'add', 'origin', 'https://github.com/acme/widget.git'])
  }
  return root
}

// Installs the fake gh for this process (state.mjs runs gh through PATH). The anonymous visibility
// check (git ls-remote) is pointed at a local directory, so tests never reach github.com; repositories
// made with anonymousRepo() answer there as public ones would.
export function fakeGh(state = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'kleosloop-gh-'))
  const file = join(dir, 'state.json')
  mkdirSync(join(dir, 'anonymous'))
  process.env.KLEOSLOOP_GITHUB_GIT = `file://${realpathSync(join(dir, 'anonymous'))}`
  writeFileSync(file, JSON.stringify({ auth: true, login: 'octo', visibility: 'PUBLIC', tags: ['acme/widget@v1.0.0'], ...state }))
  process.env.FAKE_GH_STATE = file
  if (!process.env.PATH.startsWith(FAKE_BIN)) process.env.PATH = `${FAKE_BIN}:${process.env.PATH}`
  return {
    read: () => JSON.parse(readFileSync(file, 'utf8')),
    set: patch => writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), ...patch })),
    calls: () => (JSON.parse(readFileSync(file, 'utf8')).calls || []),
    anonymousRepo: repo => execFileSync('git', ['init', '-q', '--bare', join(dir, 'anonymous', repo)], { stdio: 'ignore' }),
  }
}

export async function fakeHn(items) {
  const server = createServer((req, res) => {
    const m = /\/item\/(\d+)\.json$/.exec(req.url)
    const item = m ? items[m[1]] : undefined
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(item === undefined ? null : item))
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  // A filtered run may skip every test (and the after() hook that closes the server); the open
  // socket must not keep the process alive.
  server.unref()
  process.env.KLEOSLOOP_HN_API = `http://127.0.0.1:${server.address().port}/v0`
  return { close: () => new Promise(r => server.close(r)) }
}

export function runHook(input) {
  const out = execFileSync('node', [HOOK], { input: JSON.stringify(input), encoding: 'utf8', env: process.env })
  return out ? JSON.parse(out) : null
}

export function runState(root, args, input = '') {
  try {
    const stdout = execFileSync('node', [STATE, ...args], { cwd: root, input, encoding: 'utf8', env: process.env, stdio: ['pipe', 'pipe', 'pipe'] })
    return { code: 0, stdout, stderr: '' }
  } catch (e) {
    return { code: e.status, stdout: String(e.stdout || ''), stderr: String(e.stderr || '') }
  }
}

export const readJSON = path => JSON.parse(readFileSync(path, 'utf8'))
export const readLines = path => { try { return readFileSync(path, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) } catch { return [] } }
