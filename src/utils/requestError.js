// What a failed request says on screen: a cause a person knows and what to do
// next, never a status code or the browser's own wording.

const DROPPED = /failed to fetch|networkerror|load failed|network request failed/i

/** The line for a reply that failed without a message of its own. */
export function statusMessage(status) {
  if (status === 401 || status === 403) return 'We couldn’t confirm your sign-in. Reload the page, then try again.'
  if (status === 413) return 'That picture is too large to send. Try a smaller one.'
  if (status === 429) return 'Busy right now. Wait a minute, then try again.'
  if (status >= 500) return 'The service isn’t answering. Wait a minute, then try again.'
  return 'That didn’t work. Try again.'
}

/** The line for a thrown error: a dropped connection reads as one. */
export function requestErrorMessage(err) {
  const message = String(err?.message || '')
  if (DROPPED.test(message)) return 'The connection dropped. Check it, then try again.'
  return message || 'That didn’t work. Try again.'
}
