// Checks the built output (run after `npm run build`): the comparison routes and
// the Learn FAQs. For each route in dist/ it proves the head tags, the share card
// file, the BreadcrumbList (comparisons), and that the FAQPage questions equal the
// questions in the shell's text (what the visible page also draws from the same
// table). Also that the sitemap and llms.txt list the comparisons, and that every
// comparison is linked from a tool's shell. Exits 1 with every failure listed.
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { COMPARE_ROUTES, COMPARE } from './compare-copy.mjs'
import { LEARN_FAQ } from './learn-faq.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const fails = []
const ok = (cond, msg) => { if (!cond) fails.push(msg) }
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')

const routes = [
  ...COMPARE_ROUTES,
  ...Object.keys(LEARN_FAQ).map((s) => `/learn/${s}`),
]
for (const route of routes) {
  const file = path.join(dist, route.slice(1), 'index.html')
  if (!existsSync(file)) { fails.push(`${route}: no prerendered shell`); continue }
  const html = await readFile(file, 'utf8')
  ok(/<title>[^<]+<\/title>/.test(html) && !/<title>UI L4B: your UI/.test(html), `${route}: no own title`)
  ok(html.includes(`<link rel="canonical" href="https://uil4b.com${route}" />`), `${route}: canonical`)
  ok(/<meta name="description" content="[^"]{60,}"/.test(html), `${route}: description`)
  const og = /<meta property="og:image" content="https:\/\/uil4b\.com\/([^"]+)"/.exec(html)
  ok(og && existsSync(path.join(root, 'public', og[1])), `${route}: og:image file missing (${og?.[1]})`)
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
  const faq = ld.find((b) => b['@type'] === 'FAQPage')
  ok(faq, `${route}: no FAQPage data`)
  if (route.startsWith('/compare/')) ok(ld.some((b) => b['@type'] === 'BreadcrumbList'), `${route}: no BreadcrumbList`)
  const all = html.slice(html.indexOf('<div class="boot-prose"'))
  const from = all.indexOf('<h2>Questions</h2>')
  ok(from > -1, `${route}: no Questions block in the shell text`)
  const prose = all.slice(from, all.indexOf('<h2>', from + 5) > -1 ? all.indexOf('<h2>', from + 5) : undefined)
  const shown = [...prose.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => decode(m[1]))
  const marked = (faq?.mainEntity || []).map((q) => q.name)
  ok(marked.length > 0 && JSON.stringify(shown) === JSON.stringify(marked), `${route}: FAQPage questions differ from the page's questions`)
  const answers = [...prose.matchAll(/<\/h3><p>([^<]+)<\/p>/g)].map((m) => decode(m[1]))
  ok(JSON.stringify(answers) === JSON.stringify((faq?.mainEntity || []).map((q) => q.acceptedAnswer.text)), `${route}: FAQPage answers differ from the page's answers`)
  if (route.startsWith('/learn/')) ok(all.includes('href="/create/'), `${route}: no link to its tool`)
}

const sitemap = await readFile(path.join(root, 'public', 'sitemap.xml'), 'utf8')
const llms = await readFile(path.join(dist, 'llms.txt'), 'utf8')
for (const r of COMPARE_ROUTES) {
  ok(sitemap.includes(`<loc>https://uil4b.com${r}</loc>`), `${r}: not in sitemap.xml`)
  ok(llms.includes(`(https://uil4b.com${r})`), `${r}: not in llms.txt`)
  let linked = false
  for (const t of COMPARE[r.split('/').pop()].tools) {
    const f = path.join(dist, t[0].slice(1), 'index.html')
    if (existsSync(f) && (await readFile(f, 'utf8')).includes(`href="${r}"`)) linked = true
  }
  ok(linked, `${r}: no tool shell links to it`)
}

if (fails.length) { console.error(`check-seo3: ${fails.length} failure(s)\n- ${fails.join('\n- ')}`); process.exit(1) }
console.log(`check-seo3: ${routes.length} routes ok (head, card, breadcrumb, FAQPage = page questions), sitemap, llms.txt and tool links ok`)
