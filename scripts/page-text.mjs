// A rendered page cut down to its words and links, for a shell's hidden prose.
// Kept: headings below h1, paragraphs, lists, tables and links within the site
// or to the web. Dropped: every attribute but href, anything that would load a
// file, the site navigation, loading lines, and the h1, which the shell already
// writes itself.

const DROP_WHOLE = /<(svg|style|script|select|textarea|canvas|video|audio|iframe|picture|nav|h1)\b[\s\S]*?<\/\1>/gi
const KEEP = new Set(['h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a', 'section', 'article', 'dl', 'dt', 'dd', 'strong', 'em'])

export function pageText(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(DROP_WHOLE, ' ')
    .replace(/(?:—\s*)?Checking the live price…/g, ' ')
    // The build has no visitor, so it cannot know which currency symbol is theirs.
    .replace(/\b(?:A|US)\$0(?![\d.,]*\d)/g, '$0')
    .replace(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>/g, (_, close, name, attrs) => {
      const tag = name.toLowerCase()
      if (!KEEP.has(tag)) return ' '
      const href = !close && tag === 'a' && /\shref="((?:\/|https?:|mailto:)[^"]*)"/.exec(attrs)
      return `<${close}${tag}${href ? ` href="${href[1]}"` : ''}>`
    })
    .replace(/\s+/g, ' ')
    .trim()
}
