// Best match, word by word: what has to be in the first row (13 tiles) and what must not be.
// Runs the page's own search callback on saved service answers, so it needs no network.
// Refresh the answers with: node scripts/icon-search-fixtures.mjs --fresh
// ICON_SEARCH_ROOT runs the same list against another copy of the source.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadSearch } from '../helpers/iconSearchPage.js'
import { expandQuery } from '../../src/data/iconConcepts.js'
import { sortLibraryList, SORT_KEYS } from '../../src/utils/librarySort.js'
import { isLineIcon } from '../../src/data/iconLineNames.js'

const ROW = 13
// word | first tile is one of these | also in the first row | never in the first row
const CASES = `
snow | snowflake | snow-flake snowflake-variant cloud-snow | castle tent sunrise fort snowflake-off sun-snow
cold | snowflake | snow-flake thermometer-cold | castle fan
sun | sun | sunny | sunrise sun-snow cloud-sun
rain | cloud-rain | rain weather-rainy | rainbow train brain
home | home | house house-line | home-off house-cog homepage
user | user | user-round | user-x car-profile person-simple
money | money | cash dollar-sign money-bag | pig-money document-currency-dollar
love | heart | love | hand-love-you
heart | heart | | heart-pulse
search | search | search-alt | car-find wifi-find
time | clock | time-line access-time-24-regular | time-zone file-time
settings | settings | gear setting | car-settings gear-box
food | utensils | fork-knife food | organic-food
car | car | car-front | card cart carrot
music | music music-3 | music-note | music-off
mail | mail | envelope email |
phone | phone | telephone call |
chat | message-circle | message chat comment |
bell | bell | notification |
calendar | calendar | calendar-days |
location | map-pin | location |
map | map | |
camera | camera | |
image | image | photo picture |
file | file | document |
folder | folder | |
download | download | |
upload | upload | |
trash | trash | delete bin |
edit | pencil | edit |
lock | lock | | unlock
shield | shield | security shield-check |
key | key | | keyboard
star | star | |
robots | robot | | robot-off bot-off bot-x
anchors | anchor | |
crowns | crown | | crown-off
rockets | rocket | | rocket-off
umbrellas | umbrella | | umbrella-off
github | github brand-github logo-github | brand-github logo-github |
facebook | facebook brand-facebook logo-facebook | brand-facebook logo-facebook |
youtube | youtube brand-youtube logo-youtube | brand-youtube logo-youtube |
coffee cup | coffee-cup coffee | | cup-off
shopping carts | shopping-cart | | shopping-bag
glasses | glasses | | glass
boots | boots | boot |
shorts | shorts shorts-line | shorts-pants | shortcut
news | newspaper news | | plus
canvas | canvas | |
check | check | tick done |
close | x | close | cross
plus | plus | add |
menu | menu | hamburger |
arrow | arrow-right | arrow-left arrow-up |
refresh | refresh | reload sync |
play | play | player-play | playstation
video | video | film |
link | link | |
share | share | |
filter | filter | funnel |
eye | eye | | eyedropper
print | printer | print |
save | save | floppy-disk |
cart | shopping-cart | cart |
gift | gift | present |
wallet | wallet | |
bank | bank | landmark |
globe | globe | world earth |
wifi | wifi | |
battery | battery | |
moon | moon | |
cloud | cloud | |
fire | fire | flame |
water | droplet | drop water |
tree | tree | |
dog | dog | | dogecoin
cat | cat | | category
coffee | coffee | |
book | book | book-open | bookmark
bus | bus | | business
truck | truck | delivery-truck |
bolt | bolt | lightning |
like | thumbs-up | like |
fingerprint | fingerprint | |
mic | microphone | mic |
send | send | paper-plane |
`.trim().split('\n').map(line => line.split('|').map((part, i) => (i ? part.trim().split(' ').filter(Boolean) : [part.trim()])))

const run = await loadSearch(process.env.ICON_SEARCH_ROOT)
const name = tile => tile.id.split(':')[1]

test('the list covers at least 60 words', () => assert.ok(CASES.length >= 60))

for (const [[word], first, wanted, unwanted] of CASES) {
  test(`${word}: the first row is what the word means`, async () => {
    const { tiles, missing } = await run(word)
    assert.deepEqual(missing, [], 'no saved answer: run the fixture script')
    const row = tiles.slice(0, ROW).map(name)
    assert.ok(first.includes(row[0]), `starts with ${row[0]}, wanted ${first}: ${row.join(' ')}`)
    for (const want of wanted) assert.ok(row.includes(want), `${want} is not in: ${row.join(' ')}`)
    for (const not of unwanted) assert.ok(!row.includes(not), `${not} is in: ${row.join(' ')}`)
  })
}

// HOW TO SEE EACH FAIL (src/utils/iconSearchRank.js): drop `first` from `within` -> the first;
// drop `lead` from `within` -> the second (money opens on cash).
test('among equal matches the icons whose lines can be edited come first', async () => {
  const lineOf = tile => isLineIcon(...tile.id.split(':'))
  for (const [word, count] of [['arrow', 3], ['cart', 5], ['trash', 7]]) {
    const { tiles } = await run(word)
    assert.ok(tiles.slice(0, count).every(lineOf), `${word}: ${tiles.slice(0, count).map(t => t.id).join(' ')}`)
  }
})

test('an editable icon never goes ahead of a better match', async () => {
  for (const word of ['money', 'fire', 'bank']) assert.equal(name((await run(word)).tiles[0]), word)
  assert.equal(name((await run('arrow')).tiles[0]), 'arrow-right')
})

test('one word asks the service at most five times, two words six', async () => {
  for (const [[word]] of CASES) {
    const extra = word.includes(' ') ? 1 : 0
    assert.ok(expandQuery(word).terms.length <= 3 + extra, word)
    assert.ok((await run(word)).requests.length <= 5 + extra, word)
  }
})

test('every sort choice still orders the results', async () => {
  const { tiles } = await run('snow')
  const by = { nameOf: tile => name(tile), packOf: tile => tile.id.split(':')[0] }
  assert.equal(sortLibraryList(tiles, 'recommended', by), tiles, 'Best match keeps the search order')
  const names = key => sortLibraryList(tiles, key, by).map(key === 'pack' ? by.packOf : by.nameOf)
  const inOrder = list => list.every((value, i) => !i || list[i - 1].localeCompare(value, 'en', { numeric: true }) <= 0)
  assert.ok(inOrder(names('az')))
  assert.ok(inOrder(names('za').reverse()))
  assert.ok(inOrder(names('pack')))
  assert.deepEqual(SORT_KEYS, ['recommended', 'az', 'za', 'pack'])
})
