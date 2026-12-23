// A misspelt search shows the icons of the word meant. The icon service is stood in for by the
// saved pack name lists, so this runs offline.
//
// MUTATION: planSearch returns the words as typed         -> the misspellings and two-word tests fail.
// MUTATION: misspeltIds returns []                        -> "filed under a wrong spelling" fails.
// MUTATION: meantAsTyped returns false                    -> "a brand or a word with plenty" fails.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

import { MAX_SEARCH_REQUESTS, clearSearchCache, loadLexicon, planSearch, searchIcons } from '../../src/utils/iconSearch.js'
import { loadSearch } from '../helpers/iconSearchPage.js'

const DIR = new URL('../../public/iconify/collections/', import.meta.url)
const ICONS = readdirSync(DIR).flatMap((file) => {
  const d = JSON.parse(readFileSync(new URL(file, DIR), 'utf8'))
  return [...new Set([...(d.uncategorized ?? []), ...Object.values(d.categories ?? {}).flat()])].map((name) => [`${file.slice(0, -5)}:${name}`, name])
})
const service = (extra = []) => async (query) => {
  const words = query.split(' ')
  return [...extra, ...ICONS].filter(([, name]) => words.every((w) => name.includes(w))).map(([id]) => id).slice(0, 999)
}
const lexicon = await loadLexicon()

async function run(query, extra) {
  clearSearchCache()
  const asked = []
  const fetch = service(extra)
  const out = await searchIcons({ query, lexicon, packOrder: ['lucide', 'tabler', 'ph'], fetchIds: (q) => { asked.push(q); return fetch(q) } })
  return { ...out, asked }
}

const pairs = (text) => text.split(' ').map((pair) => pair.split(':'))
const MISSPELT = pairs('recieve:receive umbrela:umbrella calender:calendar snowflke:snowflake chiler:chiller resturant:restaurant bycicle:bicycle ambulence:ambulance accomodation:accommodation seach:search serach:search setings:settings settigns:settings mesage:message messege:message pasword:password passwrod:password emial:email envelop:envelope envolope:envelope telphone:telephone camra:camera camrea:camera vidoe:video musci:music pictrue:picture imge:image downlod:download dowload:download uplaod:upload delte:delete trsah:trash garabge:garbage pencl:pencil pensil:pencil scisors:scissors sissors:scissors documnet:document foldr:folder fodler:folder notfication:notification notifcation:notification alrm:alarm clok:clock calandar:calendar calnder:calendar shedule:schedule buton:button swich:switch toogle:toggle chekbox:checkbox dashbord:dashboard analitics:analytics grpah:graph chrat:chart wallat:wallet paymnet:payment credti:credit dolar:dollar shoping:shopping baskte:basket delivary:delivery packge:package locaton:location loaction:location navigaton:navigation aiplane:airplane trian:train motorcyle:motorcycle helicoptor:helicopter hosptial:hospital medicin:medicine docter:doctor stethascope:stethoscope thermomiter:thermometer temprature:temperature wether:weather thunderstrom:thunderstorm sunglases:sunglasses mountian:mountain cofee:coffee hambuger:hamburger vegtable:vegetable choclate:chocolate elefant:elephant penguine:penguin flowr:flower heratbeat:heartbeat freind:friend porfile:profile acount:account securty:security sheild:shield microphon:microphone speker:speaker keybord:keyboard batery:battery wirless:wireless databse:database buliding:building libary:library magnifing:magnifying umbrlla:umbrella')

test('100 common misspellings lead with the right word, within the request cap', async () => {
  assert.ok(MISSPELT.length >= 100)
  const missed = []
  for (const [typed, meant] of MISSPELT) {
    const out = await run(typed)
    const right = await run(meant)
    if (out.query !== meant || out.ids[0] !== right.ids[0]) missed.push(`${typed}->${out.query}`)
    assert.ok(out.asked.length <= MAX_SEARCH_REQUESTS, `${typed} asked ${out.asked}`)
  }
  if (missed.length) console.log('misspellings missed:', missed.join(' '))
  assert.ok(missed.length <= 5, missed.join(' '))
})

test('real words, brands and pack names are searched as typed', async () => {
  const real = 'ion uil figma lucide visa cafe tyre grey lense asana trello vite deno vercel stripe slack notion canva vimeo tabler mdi mage solar stash carbon bootstrap feather remix phosphor paypal spotify netflix reddit discord telegram shopify docker nginx mongo colour color organise centre horse house moose chop sail lake bake pork yoga'.split(' ')
  assert.ok(real.length >= 40)
  const changed = []
  for (const word of real) {
    const out = await run(word)
    if (out.query !== word) changed.push(`${word}->${out.query}`)
  }
  assert.deepEqual(changed, [])
})

test('a brand or a word with plenty of its own icons is left alone', async () => {
  const brand = await run('spotifx', [['logos:spotifx', 'spotifx']])
  assert.equal(brand.query, 'spotifx')
  const many = Array.from({ length: 20 }, (_, i) => [`x:umbrela-${i}`, `umbrela-${i}`])
  assert.equal((await run('umbrela', many)).query, 'umbrela')
})

test('icons filed under a wrong spelling are found under the right word, in one order both ways', async () => {
  const right = await run('calendar')
  assert.ok(right.ids.indexOf('uil:calender') < right.ids.indexOf('ph:calendar-bold'), 'ranked as if spelled right')
  assert.deepEqual((await run('calender')).ids, right.ids)
  assert.ok((await run('shield')).ids.includes('lets-icons:chield'))
  assert.ok((await run('dimond')).ids.includes('lucide:diamond'))
})

test('two wrong words, plurals, -ing and two-word searches', async () => {
  assert.equal((await run('shoping baskte')).query, 'shopping basket')
  assert.equal((await run('umbrelas')).query.startsWith('umbrella'), true)
  assert.equal((await run('chargin battery')).query, 'charging battery')
  for (const phrase of ['log in', 'thumbs up', 'shopping cart', 'arrows', 'loading']) {
    const out = await run(phrase)
    assert.equal(out.query, phrase)
    assert.ok(out.ids.length, phrase)
  }
})

test('the library page shows the right icons for a misspelling, in at most five requests', async () => {
  const search = await loadSearch()
  for (const [typed, meant] of [['calender', 'calendar'], ['umbrela', 'umbrella'], ['chiler', 'chiller']]) {
    const out = await search(typed)
    assert.ok(out.requests.length <= 5, `${typed}: ${out.requests}`)
    assert.ok(out.requests.includes(meant) && out.tiles.length, `${typed}: ${out.requests}`)
  }
})

test('working out a correction takes a few milliseconds', () => {
  const words = 'notficaton thunderstrom accomodaton umbrellla xqzzyk chilerr'.split(' ')
  const start = performance.now()
  for (const word of words) lexicon.correct(word)
  assert.ok((performance.now() - start) / words.length < 20)
})

test('they are known in advance: no extra request, and only from the packs being searched', async () => {
  assert.ok(!(await run('shield')).asked.includes('chield'))
  clearSearchCache()
  const out = await searchIcons({ query: 'shield', lexicon, packs: ['ph'], fetchIds: async () => ['ph:shield'] })
  assert.deepEqual(out.ids, ['ph:shield'])
})

test("an icon's own name, pasted with its hyphens, is searched as it is", async () => {
  assert.equal((await run('magnifer-bold')).query, 'magnifer bold')
  assert.equal((await run('magnifer')).query, 'magnifier')
})

// MUTATION: ICON_KEPT_WORDS is ''  -> every word here is rewritten.
test('ordinary words and brand names that look like a slip are left alone', async () => {
  const real = 'mother will stir snarl clove cello viola locket loafer trial quiet dairy plums bride gray dill barge lute sitar liter plough crows brine swine twine whine crime slime untied quite strike blown clop hoot handcuff herring workshop barony cooperate'.split(' ')
  const brands = 'fiat chase bose dior razer chroma wish shein shopee axios drift neat monday spyder waku parse riot solr weave lada macys modal wise warp stencyl jpeg tide merge'.split(' ')
  const changed = [...real, ...brands].filter((word) => planSearch(word, lexicon).query !== word)
  assert.deepEqual(changed, [])
})

test('slips that used to find nothing', () => {
  for (const [typed, meant] of [['restraunt', 'restaurant'], ['ladar', 'ladder'], ['bateries', 'battery'], ['chilli peper', 'chilli pepper'], ['massege', 'message']]) {
    assert.equal(planSearch(typed, lexicon).query, meant)
  }
})
