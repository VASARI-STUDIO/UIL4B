// What each prerendered shell says and where it sits, matched to the real page.
//
// Measured from the rendered pages on 12 Dec 2026 (1440 wide): the shell used
// the page NAME ("Privacy", "Community") and the meta description, centred in a
// 720px column, so when React took over the heading changed words, size and
// position ("Privacy" -> "Privacy & data."). These rows give each shell the
// page's own h1 (and intro where the page has a fixed one) and the column and
// size the page uses. A route not listed here keeps the old generic shell.
//
// `size`   display = the page's big h1 (clamp 36 to 64px); heading = a 24px
//          library title; label = the small 15px tool label.
// `w`      the page's content column in px, centred. 720 reading column, 1168 /
//          1240 / 1336 the wider layouts, 1312 the tool pages.
// `intro`  only where the page's own intro is fixed copy. Dynamic or dated lines
//          ("5 libraries open", "Last updated: ...") are not copied, so the
//          shell cannot go stale: the head description stands in.
//
// This is shell text only: React replaces it on mount. If a page's h1 changes
// and this row does not, the shell is a little off until hydration, nothing
// more. tests/user-sim/231-prerender-page-shell.spec.js still guards that every
// shell has an h1 and an intro.

const row = (h1, size, w, intro) => ({ h1, size, w, ...(intro ? { intro } : {}) })

export const SHELL_COPY = {
  '/community': row('Community Hub', 'display', 1336, 'Brand kits, exports and inspiration made with UI L4B.'),
  '/credits': row('Credits & licences.', 'display', 720, 'UI L4B is built on other people’s work. Everything below is here because its licence asks for it, or because leaving it out would be mean.'),
  '/discover': row('Discover', 'display', 1240),
  '/discover/buttons': row('Button Library', 'heading', 1134, 'Ten buttons for the jobs a button does, each with hover, pressed, focus and disabled states built in. Copy the HTML and CSS, free.'),
  '/discover/gradients': row('Gradient Library', 'heading', 1134),
  '/discover/palettes': row('Palette Library', 'heading', 1134, 'Palettes, named for the job they do. Open one and it lands in the builder with every stop editable.'),
  '/feedback': row('Feedback', 'display', 1336, 'Help us make UI L4B even better. Share your bugs, feature ideas, or general feedback.'),
  '/info': row('Everything you need to know about UI L4B', 'display', 1168, 'What each tool does, the keyboard shortcuts, and how your screen measures up, all on one page.'),
  '/learn': row('Learn', 'display', 1240),
  '/learn/help': row('Open any tool. It starts with something in it.', 'display', 720, 'No more trying to remember the name of the specific app for the tool you liked.'),
  '/learn/principles': row('Every rule here is enforced by a screen.', 'display', 1168, 'Nothing on this page is only a statement. Each one names the tool that applies it, and the figures beside it were measured when the page loaded.'),
  '/mobile': row('The same tools on a phone.', 'display', 1336, 'Every tool runs the same on a phone. Pick colours on the train, check contrast in a meeting, then copy the tokens when you get back to your desk.'),
  '/plans': row('Improve your design systems for less than 1 coffee per month.', 'display', 1240),
  '/privacy': row('Privacy & data.', 'display', 720),
  '/terms': row('Terms of Service', 'display', 720),
  '/tools': row('Thirteen tools, one tab.', 'display', 1336, 'Each one opens without an account. Start with the six below, or jump to the one you came for.'),
  '/seo': row('Meta & SERP Inspector', 'label', 1312),
  '/create/3d-converter': row('3D Model Converter', 'label', 1312),
  '/create/alt-text': row('Alt Text Generator', 'label', 1312),
  '/create/aspect-ratio': row('Aspect & Resolution', 'label', 1312),
  '/create/auto-builder': row('Brand Starter', 'label', 1312),
  '/create/contrast': row('Contrast Checker', 'label', 1312),
  '/create/emoji': row('Emoji Library', 'heading', 1312, 'Browse every emoji by category, switch skin tone for the whole set, and click to copy. Free, always.'),
  '/create/file-converter': row('File Converter', 'label', 1312),
  '/create/font-gallery': row('Font Gallery', 'label', 1312),
  '/create/font-pair': row('Font Pair', 'heading', 1312),
  '/create/gradient': row('Gradient', 'label', 1312),
  '/create/icons': row('Icon Library', 'heading', 1312, 'Recolor, resize and restyle any icon: adjust the stroke, set the color, then copy clean SVG or export in a click.'),
  '/create/icons/groups': row('Icon Groups', 'heading', 1312, 'Sets of icons from multiple packs that follow a similar style and fit a theme or task.'),
  '/create/palette': row('Palette Generator', 'heading', 1312),
  '/create/semantic-color': row('Semantic Colour', 'label', 1312),
  '/create/tint': row('Tint', 'label', 1312),
  '/create/type-scale': row('Type Scale', 'heading', 1312),
}

/** Learn guides use the registry's own title and dek, in the guide column. */
export const GUIDE_LAYOUT = { size: 'display', w: 1168 }
export const DEFAULT_LAYOUT = { size: 'display', w: 720 }
