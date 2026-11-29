// Theme 37, Market Day: the showcase copy (the demo brand). In the showcase edition the pages print this copy so the book reads as finished;
// a real export is the slot edition and never sees this table: it keeps the user's words, or a neutral placeholder where a field is empty. The demo brand's own words
// (its name, growers, foods, prices) live ONLY here, never as a page fallback: Export's test fails on demo trade words.
//
// The demo name is set once, in NAME below; every line that says it builds from NAME.
//
//   copy(ctx, 'page.cover.ver', fallback)   a line a page writes itself (keys start "page."): the showcase line in showcase, else `fallback` (neutral)
//   copy(ctx, 'voice.boilerplate25')        a brand path: the showcase line in showcase, else whatever ctx.brand holds (a placeholder sentinel in a slot)
// The result is plain text: pass it through ctx.esc() and never slice, split or match it.

export const NAME = 'Bluebush';

export const SHOWCASE = {
  // brand paths (ctx.brand)
  'name': NAME,
  'logo.showcase.wordmark': NAME,
  'description': `${NAME} is a native-food grocer in Adelaide. We sell what is in season, from local growers, by the handful.`,
  'lines.primary': 'Grown here. Sold by the handful.',
  'voice.boilerplate25': `${NAME} sells native food from growers within a day's drive of Adelaide. What's in changes every week. Prices are by the handful, and when it's gone, it's gone.`,
  'voice.writeThis.0.write': "Muntries are in.",
  'voice.writeThis.0.not': "Indulge in nature's finest!",
  'voice.writeThis.1.write': '$8 a handful.',
  'voice.writeThis.1.not': 'Superfood bundle.',
  'voice.writeThis.2.write': 'Gone till February.',
  'voice.writeThis.2.not': 'Out of stock.',
  // the price cards, one per field (kit.js FIELDS)
  'page.card.0.food': 'Karkalla', 'page.card.0.grower': 'Fellmonger Point, Coorong', 'page.card.0.km': '158 km', 'page.card.0.price': '$6 a handful',
  'page.card.1.food': 'Muntries', 'page.card.1.grower': "Tully's Rise, Fleurieu", 'page.card.1.km': '96 km', 'page.card.1.price': '$8 a handful',
  'page.card.2.food': 'Finger limes', 'page.card.2.grower': 'Ostler Creek, Riverland', 'page.card.2.km': '212 km', 'page.card.2.price': '$9 a handful',
  'page.card.3.food': 'Sea parsley', 'page.card.3.grower': "Hartnett's Landing", 'page.card.3.km': '64 km', 'page.card.3.price': '$4 a bunch',
  'page.card.4.food': 'Samphire', 'page.card.4.grower': 'Pell & Daughters, Mid North', 'page.card.4.km': '181 km', 'page.card.4.price': '$5 a bag',
  'page.card.5.food': 'Warrigal greens', 'page.card.5.grower': 'Gant Road growers', 'page.card.5.km': '38 km', 'page.card.5.price': '$5 a bunch',
  'page.card.6.food': 'Quandongs', 'page.card.6.grower': 'Lindqvist block, Flinders', 'page.card.6.km': '344 km', 'page.card.6.price': '$12 a handful',
  'page.card.7.food': 'Karkalla', 'page.card.7.grower': 'Fellmonger Point, Coorong', 'page.card.7.km': '158 km', 'page.card.7.price': '$6 a handful',
  // foot
  'page.foot.brand': `${NAME}. Brand guidelines.`,
  // page 1 Cover
  'page.cover.line': 'Grown here. Sold by the handful.',
  'page.cover.title': 'Brand guidelines.',
  'page.cover.ver': 'Version 1.0, December 2026.',
  // page 2 Contents
  'page.contents.title': 'On the board',
  'page.contents.line': 'Saturdays from 7. Stall 14, Kestrel Yard.',
  // page 4 Who we are
  'page.who.body': "Open at seven, closed when it's gone.",
  // page 5 Voice
  'page.voice.0': "Muntries are in. Tully's Rise.",
  'page.voice.0.p': '$8 a handful.',
  'page.voice.rule.0': 'Say what\'s in, then where from.',
  'page.voice.1': 'Finger limes. Riverland.',
  'page.voice.1.p': '$9.',
  'page.voice.rule.1': 'Name, place, price. Nothing else fits.',
  'page.voice.2': 'Picked Thursday.',
  'page.voice.rule.2': 'One fact, the freshest one.',
  // page 8 The mark
  'page.mark.text': 'Three berries on one stem: a handful. The berries are Quandong, the stem is Bluestone.',
  'page.mark.cap': 'Muntries on the stall scale, 6.52 am.',
  // page 9 Versions
  'page.versions.0': 'Crate', 'page.versions.1': 'Bag', 'page.versions.2': 'Card', 'page.versions.3': 'Sticker',
  // page 10 Space and size
  'page.space.text': 'Clear space: one berry, b, on every side.',
  'page.space.min': '8 mm in print, 24 px on screen.',
  // page 11 Misuse
  'page.misuse.word': 'Seconds', 'page.misuse.label': 'Seconds',
  'page.misuse.0': 'Berries recoloured.', 'page.misuse.1': 'Name in capitals.', 'page.misuse.2': 'Stem removed.',
  'page.misuse.3': 'Stretched.', 'page.misuse.4': 'On Wattle at small size.', 'page.misuse.5': 'Over produce in a photo.',
  // page 18 Typefaces
  'page.faces.word': 'Quandongs',
  // page 19 Scale
  'page.scale.0': 'Quandongs', 'page.scale.1': 'In from the Lindqvist block', 'page.scale.2': '344 km to the stall',
  'page.scale.3': '$12 a handful, while they last.', 'page.scale.4': 'Picked Wednesday. Sold Saturday.',
  // page 20 In use (the bag label; also on the season card of page 24)
  'page.use.product': 'Quandongs', 'page.use.weight': '300 g', 'page.use.price': '$12', 'page.use.picked': 'Picked Wednesday.',
  // page 21 Type rules
  'page.rules.lede': 'Name in Young Serif, price beside it.',
  'page.rules.0.food': 'Karkalla', 'page.rules.0.price': '$6', 'page.rules.0.unit': 'a handful', 'page.rules.0.place': 'Coorong, 158 km', 'page.rules.0.fault': 'Name in capitals.',
  'page.rules.1.food': 'Muntries', 'page.rules.1.price': '$8', 'page.rules.1.unit': 'a handful', 'page.rules.1.place': 'Fleurieu, 96 km', 'page.rules.1.fault': 'Price smaller than the name.',
  // page 26 Digital
  'page.digital.phone.title': 'Your box.', 'page.digital.phone.a': 'Quandongs', 'page.digital.phone.aw': '300 g', 'page.digital.phone.b': 'Muntries', 'page.digital.phone.bw': '200 g',
  'page.digital.phone.pick': '7.30 am, Stall 14.', 'page.digital.phone.cta': 'Collect',
  'page.digital.hero.title': 'Quandongs are in.', 'page.digital.hero.sub': 'From the Lindqvist block, 344 km. Pick-up Saturday from 7.', 'page.digital.hero.cta': 'Order a box',
  // page 28 Social
  'page.social.0': 'In: quandongs.', 'page.social.1': 'Lindqvist block, 344 km.', 'page.social.2': 'Last handfuls.', 'page.social.3': 'Gone till November.',
  'page.social.story.food': 'Quandongs', 'page.social.story.price': '$12 a handful.',
  // page 31 Contact
  'page.contact.title': "Closed when it's gone.", 'page.contact.email': 'hello@bluebush.example',
  'page.rules.2.food': 'Finger limes', 'page.rules.2.price': '$9', 'page.rules.2.price2': '$7', 'page.rules.2.place': 'Riverland, 212 km', 'page.rules.2.fault': 'Two prices on one card.',
};

const PAGE = /^page\./;
const done = new WeakSet();

function put(obj, pathStr, value) {
  const parts = pathStr.split('.');
  let node = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
    if (node[k] == null || typeof node[k] !== 'object') node[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    node = node[k];
  }
  node[/^\d+$/.test(parts[parts.length - 1]) ? Number(parts[parts.length - 1]) : parts[parts.length - 1]] = value;
}

export const isShowcase = (ctx) => ctx.edition === 'showcase';

// Writes the table's brand paths into ctx.brand (showcase only, once per ctx).
export function applyShowcase(ctx) {
  if (!isShowcase(ctx) || done.has(ctx)) return ctx;
  done.add(ctx);
  for (const [k, v] of Object.entries(SHOWCASE)) if (!PAGE.test(k)) put(ctx.brand, k, v);
  return ctx;
}

export function copy(ctx, pathStr, fallback) {
  if (isShowcase(ctx) && Object.hasOwn(SHOWCASE, pathStr)) { applyShowcase(ctx); return SHOWCASE[pathStr]; }
  if (PAGE.test(pathStr)) return fallback;
  return pathStr.split('.').reduce((n, k) => (n == null ? n : n[k]), ctx.brand);
}
