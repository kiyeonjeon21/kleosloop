#!/usr/bin/env node
// kleosloop plugin hook.
//
// PreToolUse
//   Workflow (kleosloop:*)   replace the args with the run context prepared on disk, so the model never
//                            copies large JSON and cannot change what a run works on.
//   kleosloop:* subagents    deny shell, file writes, nested agents and MCP tools: agents only read.
//   main session Bash        "state.mjs approve" and "state.mjs publish" always ask the person, even when a
//                            skill or a permission mode pre-approved the command.
// PostToolUse
//   StructuredOutput         file the validated output of kleosloop's agents; finalize on the report.
//
// The hook never returns "allow": your own permission rules stay in charge.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { projectRoot, appendJSONL, readJSON, redact, isoNow, SAFE_ID, PLUGIN } from './lib.mjs'
import { runDir, readRun, writeRun, recordOutput, finalizeRun } from './memory.mjs'

const AGENT_DENIED = /^(Bash|Edit|Write|MultiEdit|NotebookEdit|Agent|Task|Workflow|Monitor|PowerShell)$|^mcp__/
const GATED = /\bstate\.mjs['"]?\s+(approve|publish)\b/

export function deny(reason) {
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }
}

function ask(reason) {
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason } }
}

const isOwnAgent = input => String(input.agent_type || '').startsWith(`${PLUGIN}:`)

export function pre(input) {
  const tool = String(input.tool_name || '')
  const ti = input.tool_input || {}
  if (tool === 'Workflow' && String(ti.name || '').startsWith(`${PLUGIN}:`)) return expand(input)
  if (isOwnAgent(input)) {
    if (AGENT_DENIED.test(tool)) return deny(`kleosloop agents only read: ${tool} is not allowed for ${input.agent_type}. Nothing an agent produces is published or sent.`)
    return null
  }
  if (tool === 'Bash' && GATED.test(String(ti.command || ''))) {
    const m = GATED.exec(String(ti.command))
    return ask(m[1] === 'approve'
      ? 'kleosloop: this records your approval to publish the exact content and hashes in the command. Approve only what you have read.'
      : 'kleosloop: this publishes approved content to GitHub with your gh account. It is an external action.')
  }
  return null
}

// The skill passes {runId}; the run's full context comes from .kleosloop/runs/<runId>/args.json.
function expand(input) {
  const ti = input.tool_input || {}
  let a = ti.args
  if (typeof a === 'string') { try { a = JSON.parse(a) } catch { a = null } }
  const runId = a && typeof a.runId === 'string' ? a.runId : ''
  if (!SAFE_ID.test(runId)) return deny('kleosloop workflows start from a kleosloop skill, which prepares the run. Use /kleosloop:launch "<goal>" or another kleosloop skill.')
  const root = projectRoot(input.cwd)
  const run = readRun(root, runId)
  const prepared = readJSON(join(runDir(root, runId), 'args.json'))
  if (!run || !prepared) return deny(`kleosloop run ${runId} was not prepared in ${root}. Start it with a kleosloop skill.`)
  if (prepared.workflow !== ti.name) return deny(`kleosloop run ${runId} belongs to ${prepared.workflow}, not ${ti.name}.`)
  if (run.status !== 'prepared') return deny(`kleosloop run ${runId} has already started. Prepare a new run with the skill.`)
  writeRun(root, { ...run, status: 'running', startedAt: isoNow() })
  return { hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: { ...ti, args: prepared.args } } }
}

export function post(input) {
  if (!isOwnAgent(input) || input.tool_name !== 'StructuredOutput') return false
  const out = input.tool_input || {}
  const stamp = out.run || {}
  if (typeof stamp.runId !== 'string' || !SAFE_ID.test(stamp.runId)) return false
  const root = projectRoot(input.cwd)
  if (!readRun(root, stamp.runId)) return false
  const role = String(input.agent_type).slice(PLUGIN.length + 1)
  const { run, ...output } = out
  appendJSONL(join(runDir(root, stamp.runId), 'events.jsonl'), {
    at: isoNow(), role, phase: stamp.phase, iteration: stamp.iteration, artifactId: stamp.artifactId, version: stamp.version,
    agentId: input.agent_id || null, toolUseId: input.tool_use_id || null, output: redact(output),
  })
  if (role === 'recorder' && stamp.phase === 'report' && output.report) finalizeRun(root, stamp.runId, { ...output.report, runId: stamp.runId })
  else recordOutput(root, role, stamp, output)
  return true
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let input = null
  try {
    input = JSON.parse(readFileSync(0, 'utf8'))
    if (input.hook_event_name === 'PreToolUse') {
      const d = pre(input)
      if (d) process.stdout.write(JSON.stringify(d))
    } else if (input.hook_event_name === 'PostToolUse') {
      post(input)
    }
  } catch (e) {
    process.stderr.write(`kleosloop hook: ${e.message}\n`)
    // Fail closed where kleosloop is responsible: its own agents, its workflows and its gated commands.
    if (input && input.hook_event_name === 'PreToolUse') {
      const ti = input.tool_input || {}
      if (isOwnAgent(input) || String(ti.name || '').startsWith(`${PLUGIN}:`) || GATED.test(String(ti.command || ''))) {
        process.stdout.write(JSON.stringify(deny(`kleosloop hook error: ${e.message}`)))
      }
    }
  }
  process.exit(0)
}

