// Which icons are line drawings, so their stroke, ends and corners can be edited, told from the
// pack and the name alone. The grid sorts before any artwork has loaded, so it cannot look inside.
// Each rule was checked against its pack's artwork; a pack whose names do not say is left out.
// Mage's company marks are solid shapes.
const MAGE_MARKS = /^(adobe|after|amazon|apple|behance|discord|dribbble|facebook|figma|github|google|illustrator|instagram|line$|linkedin|medium|messenger|meta|microsoft|netflix|notion|paypal|photoshop|pinterest|playstore|premier|reddit|slack|snapchat|spotify|steam|stripe|telegram|threads|tiktok|twitter|twtich|visa|we-chat|whatsapp|x$|x-square|youtube)|-fill(ed)?$/
const all = () => true
const not = (re) => (name) => !re.test(name)
const only = (re) => (name) => re.test(name)

export const LINE_ICON_RULES = Object.freeze({
  lucide: all,
  tabler: not(/-filled$/),
  iconoir: not(/-solid$/),
  heroicons: not(/-solid$/),
  hugeicons: all,
  'icon-park-outline': all,
  solar: only(/-(linear|broken|line-duotone)$/),
  iconamoon: not(/-fill$/),
  mynaui: not(/-solid$/),
  'akar-icons': not(/-fill$/),
  mage: not(MAGE_MARKS),
  tdesign: not(/-filled$/),
  glyphs: only(/-(outline|duo)$/),
  majesticons: only(/-line$/),
  'lets-icons': only(/-light$/),
  ion: only(/^(?!ios-|android-|social-).*-outline$/),
})

/** Whether an icon's lines can be edited, as far as its name says. */
export const isLineIcon = (pack, name) => LINE_ICON_RULES[pack]?.(String(name)) ?? false
