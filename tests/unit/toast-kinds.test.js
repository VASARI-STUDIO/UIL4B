// A message that says something did not happen must say so in its kind.
//
// `toast(message)` is a success: no icon, a polite announcement, and gone in as
// little as 1.8 seconds. A failure or a refusal is an 'error'; a job that partly
// worked is an 'info'. This reads every toast call in src/ and fails for one
// whose words are a failure and whose kind is missing or 'success'.
//
// MUTATION: drop `, 'error'` from any "Failed to copy" call.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SRC = new URL('../../src/', import.meta.url)
const FAILS = /(['"`])(?=[^'"`\n]*(?:\b(?:fail(?:ed|s)?|could ?n[o’']t|could not|cannot|can[’']t|unable|did not (?:save|open|work|load)|(?:is|was|are) locked|at least (?:one|two)|max out|can contain up to|too large|must be|not available|nothing to copy|not supported|only [\w ]+ are supported|choose a [\w ]+ first|limit reached|no other pair fits|no images found|no palette to import)\b))/i

/** The text of each toast(...) call, brackets balanced, strings skipped. */
export function toastCalls(code) {
  const calls = []
  for (const m of code.matchAll(/\btoast(?:\?\.)?\(/g)) {
    let depth = 1
    let quote = ''
    let i = m.index + m[0].length
    const start = i
    for (; i < code.length && depth; i += 1) {
      const c = code[i]
      if (quote) { if (c === '\\') i += 1; else if (c === quote) quote = ''; continue }
      if (c === "'" || c === '"' || c === '`') quote = c
      else if (c === '(') depth += 1
      else if (c === ')') depth -= 1
    }
    calls.push({ line: code.slice(0, m.index).split('\n').length, text: code.slice(start, i - 1) })
  }
  return calls
}

const hasKind = (text) => /'(?:error|info|warning)'/.test(text)

test('the reader sees a failure without a kind, and passes one that has it', () => {
  const [bad, good, split] = toastCalls("toast('Failed to copy')\ntoast?.('Failed to copy', 'error')\ntoast(a\n ? 'It failed (twice)'\n : 'x', 'error')")
  assert.ok(FAILS.test(bad.text) && !hasKind(bad.text))
  assert.ok(hasKind(good.text) && hasKind(split.text))
})

test('no failure or refusal is raised as a success', () => {
  const wrong = []
  let seen = 0
  for (const name of readdirSync(SRC, { recursive: true })) {
    if (!/\.jsx?$/.test(name)) continue
    for (const call of toastCalls(readFileSync(new URL(name.replaceAll('\\', '/'), SRC), 'utf8'))) {
      seen += 1
      if (FAILS.test(call.text) && !hasKind(call.text)) wrong.push(`${join('src', name)}:${call.line} ${call.text.slice(0, 90)}`)
    }
  }
  assert.ok(seen > 150, `only ${seen} toast calls were read`)
  assert.deepEqual(wrong, [])
})
