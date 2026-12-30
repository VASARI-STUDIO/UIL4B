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

import { LOADING_CSS, LOADING_HTML } from '../src/components/palette/board/loadingMarkup.js'
import { TOOLS_LEAD } from '../src/data/toolsLead.js'
import { PAGE_HEADINGS } from '../src/data/pageHeadings.js'

export const SHELL_COPY = {
  '/community': row('Community', 'display', 1336, 'Brand kits, icons and exports made with UI L4B.'),
  '/credits': row('Credits & licences.', 'display', 720, 'UI L4B is built on other people’s work. Everything below is here because its licence asks for it, or because leaving it out would be mean.'),
  '/discover': row('Discover', 'display', 1240),
  '/discover/buttons': row('Button Library', 'heading', 1134, 'Ten buttons for the jobs a button does, each with hover, pressed, focus and disabled states built in. Copy the HTML and CSS, free.'),
  '/discover/gradients': row('Gradient Library', 'heading', 1134),
  '/discover/palettes': row('Palette Library', 'heading', 1134, 'Palettes, named for the job they do. Open one and it lands in the builder with every stop editable.'),
  '/feedback': row('Feedback', 'display', 1336, 'Help us make UI L4B even better. Share your bugs, feature ideas, or general feedback.'),
  '/info': row('Everything you need to know about UI L4B', 'display', 1168, 'What each tool does, the keyboard shortcuts, and how your screen measures up, all on one page.'),
  '/learn': row('Learn', 'display', 1240),
  '/learn/help': row(PAGE_HEADINGS['/learn/help'], 'display', 720, 'No more trying to remember the name of the specific app for the tool you liked.'),
  '/learn/principles': row(PAGE_HEADINGS['/learn/principles'], 'display', 1168, 'Nothing on this page is only a statement. Each one names the tool that applies it, and the figures beside it were measured when the page loaded.'),
  '/mobile': row('The same tools on a phone.', 'display', 1336, 'Every tool works on a phone. Pick colours on the train, check contrast in a meeting, then copy the tokens when you get back to your desk.'),
  '/plans': row(PAGE_HEADINGS['/plans'], 'display', 1240),
  '/privacy': row('Privacy & data.', 'display', 720),
  '/sitemap': row(PAGE_HEADINGS['/sitemap'], 'display', 720),
  '/terms': row('Terms of Service', 'display', 720),
  '/tools': row('Tools', 'display', 1336, TOOLS_LEAD),
  '/seo': row('SEO Investigator', 'label', 1312),
  '/create/3d-converter': row('3D Model Converter', 'label', 1312),
  '/create/alt-text': row('Alt Text', 'label', 1312),
  '/create/aspect-ratio': row('Aspect & Resolution', 'label', 1312),
  '/create/auto-builder': row('Brand Starter', 'label', 1312),
  '/create/contrast': row('Contrast Checker', 'label', 1312),
  '/create/emoji': row('Emoji Library', 'heading', 1312, 'Browse every emoji by category, switch skin tone for the whole set, and click to copy. Free, always.'),
  '/create/file-converter': row('File Converter', 'label', 1312),
  '/create/font-gallery': row('Font Gallery', 'label', 1312),
  '/create/font-pair': row('Font Pair', 'heading', 1312),
  '/create/gradient': row('Gradient', 'label', 1312),
  '/create/icons': row('Icon Library', 'heading', 1312, 'Recolour, resize and restyle any icon: adjust the stroke, set the colour, then copy clean SVG or export in a click.'),
  '/create/icons/groups': row('Icon Groups', 'heading', 1312, 'Sets of icons from multiple packs that follow a similar style and fit a theme or task.'),
  // `lead`: the page's own first screen, so nothing jumps when the app arrives.
  // The heading stays in the document but out of sight, as it is on the page.
  '/create/palette': { ...row('Palette Generator', 'heading', 1312), lead: `<style>${LOADING_CSS}
#boot-shell.boot-shell{min-height:0;padding:0}#boot-shell .boot-nav{max-width:none;height:56px;margin:0;border-width:0 0 1px;border-radius:0}
#boot-shell .boot-page,#boot-shell .boot-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style>${LOADING_HTML}` },
  '/create/semantic-color': row('Semantic Colour', 'label', 1312),
  '/create/tint': row('Tint', 'label', 1312),
  '/create/type-scale': row('Type Scale', 'heading', 1312),
}

/** Learn guides use the registry's own title and dek, in the guide column. */
export const GUIDE_LAYOUT = { size: 'display', w: 1168 }
export const DEFAULT_LAYOUT = { size: 'display', w: 720 }

// ── What a TOOL page's shell carries beyond its heading ─────────────────────
//
// Source: handover/26_stage1_docs_2026_12_12/05_seo/02_copy/TOOL-COPY.md, with
// every line the copy marked UNVERIFIED or "Plan, not live" left out, and the
// Brand Starter (held, hidden and beta) and /plans (says 14 days; the code says
// 7) not here at all. The answers below are true of the code as it stands on
// 12 Dec 2026. The claims about what needs an account (icons' daily copies, the
// converters' downloads, saving) change when the gates ship: re-read this table
// then, before anything else.
//
// Rendered by scripts/page-shell.mjs into the shell's visually hidden prose
// (the same off-screen block a Learn guide uses) and into FAQPage structured
// data by the same function, so the two cannot differ.
//
// `name`     the tool's name, for sibling links.
// `promise`  the one line printed under the name on its share card.
// `section`  the share-card section whose hue the card wears.
// `opener`   the answer-first paragraph.
// `facts`    short, checkable statements.
// `faq`      [question, answer] pairs, verified ones only.
// `learn`    Learn slugs, `siblings` tool slugs (under /create/).
export const TOOL_CONTENT = {
  contrast: {
    name: 'Contrast Checker',
    promise: 'Check WCAG AA and AAA, then fix a failing pair',
    opener: 'Check colour contrast against WCAG. Enter a text colour and a background colour to see the contrast ratio, with a pass or fail for AA and AAA on normal text, large text and interface parts. If a pair fails, the tool offers the nearest colours that pass. It is free and needs no account.',
    facts: [
      'Tests five rules: normal text AA 4.5:1 and AAA 7:1, large text AA 3:1 and AAA 4.5:1, interface components and graphics AA 3:1.',
      'Offers one-click nearest passing colours, aiming for AA first, then AAA.',
      'Can check a pair from your saved palette.',
      'Free to use with no account.',
    ],
    faq: [
      ['What contrast ratio does WCAG AA need?', 'Normal text needs at least 4.5:1. Large text and interface parts such as input borders and icons need at least 3:1. AAA raises normal text to 7:1.'],
      ['How do I fix a colour that fails?', 'Use the nearest passing colours list. It moves one side of the pair the smallest distance that reaches 4.5:1, then 7:1, and you apply it in one click.'],
      ['Is it free, and do I need an account?', 'Yes, it is free, and no account is needed.'],
    ],
    learn: ['colour-contrast'],
    siblings: ['palette', 'semantic-color', 'tint'],
  },
  'type-scale': {
    name: 'Type Scale',
    promise: 'Pick a ratio, preview it, copy the CSS',
    opener: 'Build a type scale for a website or app. Set a base size and a ratio, such as 1.25 for major third, and the tool works out every heading and text size, with line heights, then shows them in a real layout. Copy the result as CSS variables, free. Pro adds Tailwind and SCSS.',
    facts: [
      'Ten named ratios from 1.067 (minor second) to 2 (octave), plus a custom ratio.',
      'Copies as CSS variables. Pro adds Tailwind v4, Tailwind v3 and SCSS.',
      'Sizes are given in px and rem, with rounding options and a fluid mobile-to-desktop option.',
      'Free to build and to copy as CSS, no account. Saving to a project needs an account, and the free plan holds 3 projects.',
    ],
    faq: [
      ['What is a type scale ratio?', 'It is the number each size is multiplied by to get the next one up. With a 16px base and a ratio of 1.25, the steps run 16, 20, 25, 31 and so on.'],
      ['Which ratio should I use?', 'The tool’s own hints: 1.2 (minor third) is a safe default for apps, 1.25 (major third) is the common web default, 1.333 (perfect fourth) suits marketing pages, and 1.067 to 1.125 suit dense interfaces.'],
      ['Can I copy it into Tailwind?', 'Yes, with Pro. Choose Tailwind v4 or v3 and copy the config. SCSS comes with Pro too, and CSS variables are free.'],
      ['Is it free, and do I need an account?', 'Building a scale and copying it as CSS is free, with no account. Tailwind and SCSS come with Pro. Saving the scale into a project needs a free account.'],
    ],
    learn: ['type-scales'],
    siblings: ['font-pair', 'font-gallery', 'palette'],
  },
  tint: {
    name: 'Tint',
    promise: 'One colour into a 50 to 950 scale',
    opener: 'Turn one colour into a full tint and shade scale. Enter a hex colour and the tool builds a ramp from light to dark, numbered 50 to 950 like Tailwind. Tune the lightness, saturation, curve and spacing, check the result on a preview, then copy the CSS variables. Copying is free and needs no account.',
    facts: [
      'Builds scales of 9, 11 or 13 steps, named 50 to 950.',
      'Spacing is “perceived” (even to the eye, by OKLCH lightness) or “linear” (even in light).',
      'Copy CSS is free with no account. Save to project, Download and Export design system ask for an account.',
    ],
    faq: [
      ['How many shades should a colour scale have?', 'Eleven is the usual choice for UI work: 50, 100, 200 up to 900, then 950. The tool offers 9, 11 or 13 so you can pick.'],
      ['What do the numbers 50 to 950 mean?', 'They are step names. 50 is the lightest and 950 the darkest, with 500 near the middle.'],
      ['What is the difference between a tint and a shade?', 'A tint mixes a colour with white and a shade mixes it with black. This tool makes both in one scale.'],
      ['Is it free, and do I need an account?', 'Building the scale and copying CSS is free with no account. Saving to a project or downloading a file needs a free account.'],
    ],
    learn: ['colour-spaces', 'brand-colour'],
    siblings: ['palette', 'contrast', 'semantic-color'],
  },
  palette: {
    name: 'Palette Generator',
    promise: 'A palette from one seed colour, on a live UI',
    opener: 'Generate a colour palette for an interface from one seed colour. The tool builds harmonious colours, tonal ramps and accessibility checks, and shows them on a live UI preview, so you see how the palette behaves before you copy the hex values. Free palettes hold up to eight colours.',
    facts: [
      'Free palettes hold up to 8 colours. Going past that is a Pro gate.',
      'Saving needs an account, and the free plan holds 3 projects.',
      'Sends a palette on to the Gradient generator, the Tint tool or Font Pair.',
    ],
    faq: [
      ['How many colours should a UI palette have?', 'A brand colour, a neutral ramp and a few status colours cover most products. The tool caps free palettes at 8.'],
      ['Can I check accessibility in the palette?', 'Yes, the page has accessibility checks. For one pair, use the Contrast Checker.'],
      ['Can I send the palette to other tools?', 'Yes: to the Gradient generator, the Tint tool or Font Pair.'],
    ],
    learn: ['colour-spaces', 'brand-colour'],
    siblings: ['tint', 'gradient', 'contrast'],
  },
  'semantic-color': {
    name: 'Semantic Colour',
    promise: 'Success, warning, error and info that match your brand',
    opener: 'Generate semantic colours for success, warning, error and info that match your brand palette. Each one is built to stay legible in light and dark mode, and you can copy them as design tokens. Use it when your product needs status colours that do not clash with your brand.',
    facts: [
      'Builds success, warning, error and info colours from your palette.',
      'Targets light and dark themes.',
    ],
    faq: [
      ['What are semantic colours?', 'Colours named for what they mean, such as success, warning, error and info, not for how they look.'],
      ['How do I make error and success colours accessible?', 'Check each against its background at 4.5:1 for text, using the Contrast Checker.'],
      ['Does it work in dark mode?', 'Yes, it targets light and dark themes.'],
    ],
    learn: ['theme-systems', 'colour-contrast'],
    siblings: ['palette', 'contrast', 'tint'],
  },
  gradient: {
    name: 'Gradient',
    promise: 'Linear, radial, conic and mesh. Copy the CSS',
    opener: 'Design a CSS gradient and copy the code. Choose linear, radial, conic or mesh, move the stops, set the angle and see the result on a preview. Copy the CSS or a Tailwind class in one click. Gradients can be built in the OKLCH colour space where your browser supports it. No account is needed to copy.',
    facts: [
      'Linear, radial, conic and mesh types.',
      'Copy CSS and Copy Tailwind class.',
      'OKLCH interpolation is used only where the browser supports it, sRGB otherwise.',
    ],
    faq: [
      ['How do I make a CSS gradient?', 'Pick a type, set two or more colour stops, adjust the angle, then copy the CSS into your stylesheet.'],
      ['What is a conic gradient?', 'A gradient that sweeps around a centre point, like a colour wheel, instead of running along a line.'],
      ['Can I use Tailwind?', 'Yes, use Copy Tailwind class.'],
    ],
    learn: [],
    siblings: ['palette', 'tint'],
    extraLinks: [['/discover/gradients', 'Gradient Library']],
  },
  'font-pair': {
    name: 'Font Pair',
    promise: 'Pick a heading font, see the body fonts that suit it',
    opener: 'Find fonts that work together. Pick a heading font from Google Fonts and the tool shows which body fonts pair well under it, with the reasoning, previewed on a real page. Then copy the import and CSS. It is free to use.',
    facts: [
      'Heading font in, matched body fonts out, with reasons.',
      'Fonts come from the Google Fonts catalogue.',
      'Saving to a project needs an account, and the free plan holds 3 projects.',
    ],
    faq: [
      ['How do I pair fonts?', 'Choose the heading font first, then a body font that contrasts with it, for example a serif heading with a plain sans body. The tool lists its suggestions with reasons.'],
      ['Are the fonts free to use?', 'The catalogue is Google Fonts, which are openly licensed. Check each family’s licence on its page.'],
    ],
    learn: ['font-loading', 'typeface-metrics'],
    siblings: ['font-gallery', 'type-scale', 'palette'],
  },
  'font-gallery': {
    name: 'Font Gallery',
    promise: 'Google Fonts with full specimens, side by side',
    opener: 'Browse Google Fonts in one place. Filter by category, open a full specimen and compare families side by side. When you find one you like, carry it straight into a font pairing or a type scale. Browsing is free and does not need an account.',
    facts: [
      'Google Fonts catalogue with specimens, category filters and comparison.',
      'If the catalogue cannot load, a bundled list is shown with a visible notice.',
      'Opens a family in Font Pair or Type Scale.',
    ],
    faq: [
      ['Where can I preview Google Fonts?', 'Open the gallery, search or filter, and click a family for its specimen.'],
      ['Can I compare two fonts?', 'Yes, side by side.'],
      ['How do I use a font I like?', 'Open it in Font Pair to find a partner, or in Type Scale to set sizes.'],
    ],
    learn: ['font-loading'],
    siblings: ['font-pair', 'type-scale'],
  },
  icons: {
    name: 'Icon Library',
    promise: 'Recolour, restyle and copy clean SVG',
    opener: 'Search icons from many open packs and copy them as SVG or JSX. Recolour an icon, change its size and stroke, and preview it before you copy. Browsing is free and needs no account. Icon groups give you matching sets that share one style, so a screen does not mix several looks.',
    facts: [
      'Search across icon packs, copy SVG or JSX.',
      'Without an account, copies are limited to 10 a day.',
      'Some packs, sizes and line styles, and saving icon groups past the free project limit, are Pro.',
    ],
    faq: [
      ['How do I copy an icon as SVG?', 'Open the icon and choose copy SVG. You can change colour and stroke first.'],
      ['What are icon groups?', 'Sets from several packs that share a style and suit a theme or task.'],
    ],
    learn: [],
    siblings: ['emoji', 'file-converter', 'palette'],
  },
  emoji: {
    name: 'Emoji Library',
    promise: 'Every emoji, one click to copy',
    opener: 'Find an emoji and copy it. Browse by category, search, switch the skin tone for the whole set, and click any emoji to copy it. Browsing and copying are free. You can also open an emoji to see its details and export options.',
    facts: [
      'Browse by category, set skin tone for the whole set, click to copy.',
      'Some export options are Pro.',
    ],
    faq: [
      ['How do I copy an emoji?', 'Click it.'],
      ['Can I change the skin tone?', 'Yes, for the whole set at once.'],
      ['Is it free?', 'Browsing and copying are free. Some exports are Pro.'],
    ],
    learn: [],
    siblings: ['icons', 'palette'],
  },
  'file-converter': {
    name: 'File Converter',
    promise: 'Convert images and video. Files never leave your device',
    opener: 'Convert images and short videos in your browser. Change PNG, JPEG and WebP files, make a favicon ICO, build animations from frames, and crop or speed up GIFs and videos. Your files never leave your device, because the work happens in the browser. Converting is free. Downloading a file needs a free account.',
    facts: [
      'Runs in the browser. Files are never uploaded.',
      'Image outputs: PNG, JPEG, WebP, AVIF where the browser supports it, and favicon ICO. Animations and video save as GIF, WebP, APNG, MP4 or WebM.',
      'The video tools download an engine of about 9 MB from a public code CDN on first use, then cache it. Image conversion works offline.',
      'Converting and previewing need no account. Taking the file away needs a free account today.',
      'Files over 50 MB show a “may be slow” warning.',
    ],
    faq: [
      ['Does the file converter upload my files?', 'No. Conversion runs in your browser, so the file stays on your device. The one network request is the video engine, fetched once from a public code CDN.'],
      ['Which formats can it convert?', 'Images: PNG, JPEG, WebP, AVIF (browser permitting) and ICO. Animation and video: GIF, WebP, APNG, MP4 and WebM.'],
      ['Does it work offline?', 'Image conversion does. Video tools need the engine downloaded once.'],
      ['Is it free, and do I need an account?', 'Converting is free. Today you need a free account to download the result.'],
    ],
    learn: [],
    siblings: ['aspect-ratio', '3d-converter', 'icons'],
  },
  'aspect-ratio': {
    name: 'Aspect & Resolution',
    promise: 'From a device or one side to the full size and ratio',
    opener: 'Work out an aspect ratio or a matching resolution. Start from anything you know: a device, a screen, a social post format, a ratio, one side or a full size. The tool gives the other dimensions, the simplified ratio, the nearest standard ratio, pixel density and the diagonal. It is free.',
    facts: [
      'Starts from a device, screen, social format, ratio, one dimension or a full size.',
      'Returns dimensions, simplified and nearest standard ratio, PPI, and the diagonal in pixels and inches.',
      'Includes device presets such as iPhone 16 Pro and Pixel 9 Pro XL.',
    ],
    faq: [
      ['How do I calculate an aspect ratio?', 'Divide width by height and simplify. Enter both sizes and the tool simplifies for you.'],
      ['What is the aspect ratio of an iPhone 16 Pro?', 'The preset holds 1206 by 2622 pixels at 460 PPI.'],
      ['How do I resize and keep the ratio?', 'Enter one side and pick the ratio, and the tool gives the other.'],
    ],
    learn: [],
    siblings: ['file-converter', 'icons'],
  },
  '3d-converter': {
    name: '3D Model Converter',
    promise: 'View and convert 3D models in your browser',
    opener: 'Convert a 3D model to another format in your browser. Open an OBJ, FBX, STL, STEP, glTF or similar file, view it, and save it as GLB, OBJ, STL, 3MF, glTF or USDZ. Nothing is uploaded: the work happens in your browser tab. The tool is in beta.',
    facts: [
      'Reads many formats including OBJ, FBX, DAE, 3DS, STL, 3MF, glTF, GLB, STEP, IGES, 3DM and IFC.',
      'Writes GLB, OBJ, PLY, STL, 3MF, glTF, compressed GLB and USDZ.',
      'Nothing is uploaded. CAD, Rhino and IFC files fetch a pinned converter engine, a few MB, once.',
      'Downloading a result asks for a free account today.',
    ],
    faq: [
      ['Does the 3D converter upload my model?', 'No. It is read and converted in your tab. CAD, Rhino and IFC files need a converter engine, fetched once from a pinned address.'],
      ['Which format suits 3D printing?', 'STL and 3MF, which the tool groups as print formats.'],
    ],
    learn: [],
    siblings: ['file-converter', 'aspect-ratio'],
  },
  'alt-text': {
    name: 'Alt Text Generator',
    promise: 'Alt text for your images, written by AI',
    opener: 'Write alt text for images with AI. Add an image, choose the style you need, and get a description you can edit and copy. You need a free account to generate. Images are sent to our server to be described, so do not use it for images you must keep private. Free accounts get 5 a day.',
    facts: [
      'A free account is asked for when you generate, not when you open the page.',
      'Free allowance: 5 a day and 40 a month. Pro: 30 a day and 300 a month.',
      'Images are resized to 1600 px on the longest side and sent to our server, so they leave your device.',
      'The daily limit resets at 00:00 UTC.',
    ],
    faq: [
      ['What is alt text?', 'A short written description of an image for people who cannot see it, and for search engines.'],
      ['Is my image uploaded?', 'Yes. It is shrunk and sent to our server to be described.'],
      ['Is it free, and do I need an account?', 'There is a free allowance of 5 a day with a free account. Pro raises it to 30 a day.'],
    ],
    learn: [],
    siblings: ['file-converter', 'aspect-ratio'],
  },
}

/** `/create/<slug>` for a TOOL_CONTENT key. */
export const toolRoute = (slug) => `/create/${slug}`
/** The tool slug a route belongs to, or undefined. */
export const toolSlugFor = (route) => {
  const m = /^\/create\/([^/]+)$/.exec(String(route).toLowerCase().replace(/\/+$/, ''))
  return m && TOOL_CONTENT[m[1]] ? m[1] : undefined
}

/**
 * The share card of a tool route (`/create/<slug>`), in the shape cardFor() returns,
 * or undefined. Drawn by scripts/og-tool-cards.mjs into public/previews/tools/.
 */
export function toolCardFor(route) {
  const slug = toolSlugFor(route)
  if (!slug) return undefined
  const t = TOOL_CONTENT[slug]
  return { id: `tool-${slug}`, file: `tools/${slug}.png`, alt: `${t.name} on UI L4B: ${t.promise}.` }
}

/**
 * The plain links a tool page ends with: its Learn guides, sibling tools, extras.
 * `learnTitle(slug)` names a guide (undefined = not registered). One function for the
 * hidden shell and the visible section in the app, so the two cannot differ.
 */
export function toolLinks(slug, learnTitle) {
  const t = TOOL_CONTENT[slug]
  return [
    ...t.learn.map((s) => {
      const title = learnTitle(s)
      if (!title) throw new Error(`shell-copy: ${slug} links to the Learn guide ${s}, which is not registered`)
      return [`/learn/${s}`, `Learn: ${title}`]
    }),
    ...t.siblings.map((s) => {
      if (!TOOL_CONTENT[s]) throw new Error(`shell-copy: ${slug} links to the tool ${s}, which has no copy`)
      return [toolRoute(s), TOOL_CONTENT[s].name]
    }),
    ...(t.extraLinks || []),
  ]
}
