// What a failed build may be logged with: code positions and a fixed-shape code. Never the message, which can quote the person's design.

// The first stack frame inside api/_lib, as a path relative to it with line and column, e.g. "exportThemes/engine/brand.js:95:11".
// Code positions only, so it is safe to log. The stack opens with "Name: message", and the message can run over several lines, so that
// head is cut off first and only frame lines ("    at ") are read: a message that quotes a path cannot pass itself off as the throw site.
export function thrownAt(e) {
  const stack0 = String(e?.stack ?? '')
  let head
  try { head = `${e?.name ?? 'Error'}: ${e?.message ?? ''}` } catch { return '' }
  let stack = stack0
  if (stack.startsWith(head)) stack = stack.slice(head.length)
  else if (e?.message) return ''
  for (const line of stack.split('\n')) {
    if (!line.startsWith('    at ')) continue
    const m = /api[\\/]_lib[\\/]([\w./\\-]+:\d+:\d+)/.exec(line)
    if (m) return m[1].replace(/\\/g, '/')
  }
  return ''
}

const CODE = /^[A-Z0-9_]{1,40}$/

/** { name, code?, at } for a log line. */
export const failureFields = (e) => ({ name: e?.name, ...(typeof e?.code === 'string' && CODE.test(e.code) ? { code: e.code } : {}), at: thrownAt(e) })
