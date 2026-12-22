// /learn/help search finds everyday words, and only points at answers that exist.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { HELP_PAGES, searchHelp } from '../../src/utils/helpSearch.js'
import { HELP_ANSWERS, HELP_JOBS } from '../../src/data/helpStart.js'
import { LEARN_ARTICLES } from '../../src/data/learnIndex.js'

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')

const jobs = HELP_JOBS.filter((j) => !j.adminOnly).map((job) => ({
  job,
  texts: [job.label, job.heading, job.lede, ...(job.more || []).flatMap((id) => {
    const a = HELP_ANSWERS.find((x) => x.id === id)
    return [a.q, a.a]
  })],
}))
const run = (q, bodies) => searchHelp(q, { jobs, guides: LEARN_ARTICLES, bodies })
const first = (q) => run(q).hits[0]?.article.slug

test('everyday account and money words lead to the page that answers them', () => {
  assert.equal(first('cancel'), 'page:cancel')
  assert.equal(first('subscription'), 'page:cancel')
  assert.equal(first('delete account'), 'page:cancel')
  assert.equal(first('refund'), 'page:refunds')
  assert.equal(first('password'), 'page:sign-in')
})

test('American spelling finds what the British one finds', () => {
  const slugs = (q) => run(q).hits.map((h) => h.article.slug)
  assert.ok(slugs('color').length > 0)
  assert.deepEqual(slugs('color'), slugs('colour'))
})

test('a plain question is matched on the words that name something', () => {
  assert.equal(first('How do I cancel my subscription?'), 'page:cancel')
  const part = run('can I get a refund for my giraffe')
  assert.equal(part.closest, true)
  assert.equal(part.hits[0].article.slug, 'page:refunds')
})

test('a word only a guide mentions shows that guide, and an unknown one shows nothing', () => {
  assert.equal(run('logo', { 'colour-contrast': 'Logos are exempt.' }).hits[0].article.slug, 'colour-contrast')
  assert.deepEqual(run('logo').hits, [])
  assert.deepEqual(run('xxxxxxxxxxxx').hits, [])
  assert.deepEqual(run('how do i').hits, [])
})

test('a policy or help answer comes before words found only in guide text', () => {
  const bodies = { 'colour-contrast': 'Charged twice. How much does it cost.' }
  assert.equal(run('I was charged twice', bodies).hits[0].article.slug, 'page:refunds')
  assert.equal(run('how much does it cost', bodies).hits[0].kind, 'job')
})

test('every page the search points at has the section it names', () => {
  const terms = read('src/pages/Terms.jsx')
  const info = read('src/pages/InfoCentre.jsx')
  for (const p of HELP_PAGES) {
    const [path, id] = p.to.split('#')
    assert.ok((path === '/terms' ? terms : info).includes(`id: '${id}'`), p.to)
  }
})

test('a very long search word wraps inside the page', () => {
  assert.match(read('src/styles/pages/help-router.css'), /\.hlr-rc\{[^}]*overflow-wrap:anywhere/)
})
