// Reads a Stripe secret typed or pasted into the terminal. It is never shown,
// written to a file, taken from the command line or read from the environment,
// so it is not left in shell history or in a settings file.

/** 'live', 'test', or null for anything that is not a Stripe secret or restricted key. */
export function modeOfKey(key) {
  const found = typeof key === 'string' ? /^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/.exec(key) : null
  return found ? found[1] : null
}

/** Whether an argument carries a key, so a script can refuse it without repeating it. */
export const holdsKey = (arg) => /(?:sk|rk|pk)_(?:live|test)_|whsec_/i.test(String(arg))

// Terminals wrap a paste in these two sequences when bracketed paste is on.
const ESCAPES = /\u001b\[[0-9;?]*[ -/]*[@-~]/g

/**
 * Asks for one line without echoing it. Resolves to the trimmed text, or null
 * when the person presses Ctrl+C. Rejects when there is no terminal to hide the
 * text in, because a piped or echoed key would be readable.
 */
export function askHidden(question, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(new Error('no-terminal'))
  }
  return new Promise((resolve) => {
    let typed = ''
    const finish = (value) => {
      input.off('data', onData)
      input.setRawMode(false)
      input.pause()
      output.write('\n')
      resolve(value)
    }
    const onData = (chunk) => {
      for (const ch of String(chunk).replace(ESCAPES, '')) {
        if (ch === '\u0003') { finish(null); return }
        if (ch === '\r' || ch === '\n') { finish(typed.trim()); return }
        if (ch === '\u007f' || ch === '\b') typed = typed.slice(0, -1)
        else if (ch >= ' ') typed += ch
      }
    }
    // Hidden before the question shows, so a quick paste cannot be echoed.
    input.setRawMode(true)
    input.setEncoding('utf8')
    input.on('data', onData)
    input.resume()
    output.write(question)
  })
}
