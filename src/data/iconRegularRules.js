// Each pack's Regular weight excludes its alternate glyph variants. Kept apart
// from the page so scripts/snapshot-icon-heads.mjs applies the same rule the
// grid does when it records the names the default listing starts from.
export const REGULAR_RULES = {
  ph: n => !/-(?:thin|light|bold|fill|duotone)$/.test(n),
  heroicons: n => !/-solid$/.test(n),
  iconoir: n => !/-solid$/.test(n),
  tabler: n => !/-filled$/.test(n),
  mdi: n => !/-outline$/.test(n),
  'material-symbols': n => !/-(?:outline(?:-(?:rounded|sharp))?|rounded|sharp)$/.test(n),
  solar: n => /-bold(?:-duotone)?$/.test(n),
  // Every Fluent glyph repeats at 10 to 48px; the 24px Regular one is one per concept.
  fluent: n => /-24-regular$/.test(n),
  bi: n => !/-fill$/.test(n),
  // -sharp is a square-cornered alternate of the same glyph, -solid its fill.
  pixelarticons: n => !/-(?:sharp|solid)$/.test(n),
  // These weights share one prefix as name suffixes; the bare name is the Regular line glyph.
  iconamoon: n => !/-(?:thin|light|bold|fill|duotone)$/.test(n),
  stash: n => !/-(?:light|solid|duotone)$/.test(n),
  // Glyphs: -outline is a heavier tinted twin of the bare line glyph, so it stays out of Regular.
  glyphs: n => !/-(?:bold|duo|outline)$/.test(n),
  'lets-icons': n => !/-(?:light|fill|duotone(?:-line|-fill)?|fill-duotone)$/.test(n),
  mynaui: n => !/-solid$/.test(n),
  // The line glyph is the Regular one. Majesticons bare names are solid and -line is the outline; Ionicons bare names are filled and -outline is the line (logo-* have one form).
  majesticons: n => /-line$/.test(n),
  mage: n => !/-fill$/.test(n),
  'akar-icons': n => !/-fill$/.test(n),
  'gravity-ui': n => !/-fill$/.test(n),
  'ant-design': n => !/-(?:filled|twotone)$/.test(n),
  tdesign: n => !/-filled$/.test(n),
  ion: n => /-outline$/.test(n) || /^logo-/.test(n),
}
export const matchesRegular = (pack, name) => REGULAR_RULES[pack]?.(name) ?? true
