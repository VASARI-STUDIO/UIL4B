// Per-route <title> and <meta name="description">.
//
// These lived inside App.jsx's route-meta effect, which meant only a running
// browser could ever read them — so the build had no way to put them into the
// served HTML, and every URL shipped the homepage's title, description and
// canonical to any crawler or social unfurler that does not execute JS.
// They are plain data here so scripts/prerender.mjs and the runtime import the
// SAME table and cannot drift.
//
// The Learn articles bring their own titles and descriptions. They are spread
// in rather than typed out again because this table is what decides whether a
// route is prerendered at all (scripts/route-matrix.mjs excludes anything with
// no entry here), and an article that exists but is missing from this file
// would render fine in the browser and be invisible to every crawler.
import { LEARN_PAGE_DESCRIPTIONS, LEARN_PAGE_TITLES } from './learnIndex.js'
// The 3D Model Converter's description lists its formats from the same table its loader
// dispatch reads, so it cannot advertise a format the page does not open.
// Plain data, no three.js — safe in the entry graph and in Node.
import { COMMUNITY_PIECE_DESCRIPTIONS, COMMUNITY_PIECE_TITLES } from './communityPieceMetaMap.js'
import { INPUT_FORMATS, listForProse, outputLabels } from '../utils/meshFormats.js'

// Every input by name no longer fits a search result (160 characters), so the
// description names the best-known few and counts the rest.
const NAMED_3D_INPUTS = ['step', 'iges', 'fbx', 'obj', 'stl'].map((id) => INPUT_FORMATS.find((f) => f.id === id).label)

// A title without the site name, whichever end it sits at: tool pages lead with
// the search phrase ("Type Scale Generator for CSS | UI L4B"), the rest with the
// brand ("Checkout | UI L4B").
export function pageName(title) {
  if (!title) return null
  return title.replace(/^UI L4B \| /, '').replace(/ \| UI L4B$/, '').trim() || null
}

// /login in its sign-up form (`?signup=1`). Set at runtime only: the served
// shell is the log-in page.
export const LOGIN_SIGNUP_TITLE = 'Create your free account | UI L4B'
// The sales page's own title; `/` and `/home` share it.
export const HOME_TITLE = 'UI L4B: your UI and brand kit, from one app'

// The sales page's share image: a 1200x630 JPEG rendered from the built page
// by scripts/render-home-og.mjs. `path` is site-relative; both the prerendered
// `/` shell and routeMeta.js prefix it with SITE_ORIGIN, because og:image must
// be absolute.
export const HOME_SHARE_IMAGE = Object.freeze({
  path: '/og/home.jpg',
  width: 1200,
  height: 630,
  alt: 'The UI L4B homepage: the headline "Your UI and brand kit, from one app." above the Export panel, with Toolbook chosen and Foundry, Fieldwork and Daybook on Pro.',
})

// Titles/descriptions for real destinations only. Legacy redirect-only paths
// (/dashboard, /resources, /docs-*) are intentionally absent — they render a
// <Navigate> and inherit their target's metadata, so an entry here would only
// describe a page that no longer exists (AUDIT-B2).
export const PAGE_TITLES = {
  ...COMMUNITY_PIECE_TITLES,
  '/': HOME_TITLE,
  '/home': HOME_TITLE,
  '/create/color': 'Color System Generator for UI Design | UI L4B',
  '/create/palette': 'Color Palette Generator with Live UI Preview | UI L4B',
  '/create/semantic-color': 'Semantic Color Generator for Design Tokens | UI L4B',
  '/create/tint': 'Tint and Shade Generator for Color Scales | UI L4B',
  '/create/gradient': 'CSS Gradient Generator | UI L4B',
  '/create/contrast': 'Color Contrast Checker for WCAG AA and AAA | UI L4B',
  '/create/typography': 'Typography Tools for UI Design | UI L4B',
  '/create/type-scale': 'Type Scale Generator for CSS | UI L4B',
  '/create/font-pair': 'Font Pairing Tool for Google Fonts | UI L4B',
  '/create/font-gallery': 'Google Fonts Gallery for UI Design | UI L4B',
  '/create/icons': 'SVG Icon Library: Recolour and Export Icons | UI L4B',
  '/create/icons/groups': 'Matching SVG Icon Sets for UI Design | UI L4B',
  '/create/imagery': 'Imagery | UI L4B',
  '/create/icons-emoji': 'SVG Icons and Emoji Library | UI L4B',
  '/discover': 'Design Libraries: Palettes, Gradients and Buttons | UI L4B',
  '/discover/gradients': 'CSS Gradient Library and Ideas | UI L4B',
  '/discover/palettes': 'Color Palette Ideas for UI Design | UI L4B',
  '/learn': 'Learn UI Design: Colour, Type and Accessibility | UI L4B',
  '/create/alt-text': 'AI Alt Text Generator for Images | UI L4B',
  '/create/ai-prompt': 'AI Image Prompt Generator | UI L4B',
  '/create/ai-tools': 'AI Tools | UI L4B',
  '/create/landing-prompts': 'AI Landing Page Prompts | UI L4B',
  '/discover/prompts': 'AI Website Design Prompts Library | UI L4B',
  '/discover/buttons': 'CSS Button Library: Copy-Ready HTML and CSS | UI L4B',
  '/create/emoji': 'Emoji Library: Copy and Paste Emoji | UI L4B',
  '/create/aspect-ratio': 'Aspect Ratio and Resolution Calculator | UI L4B',
  '/create/box-shadow': 'A box shadow tool is being built. Until it is ready, this page has no editor.',
  '/create/components': 'A component builder is being built. Until it is ready, this page has no editor.',
  '/create/component-designer': 'A component designer is being built. Until it is ready, this page has no editor.',
  '/projects': 'Projects | UI L4B',
  '/settings': 'Settings | UI L4B',
  '/login': 'Log in | UI L4B',
  '/reset-password': 'Link expired | UI L4B',
  '/plans': 'Pricing & Plans | UI L4B',
  '/mobile': 'On mobile | UI L4B',
  '/tools': 'Tools: Colour, Type, Icons, Media and AI | UI L4B',
  '/checkout': 'Checkout | UI L4B',
  '/community': 'Design Community: Share and Find Ideas | UI L4B',
  '/feedback': 'Feedback | UI L4B',
  '/compare/coolors': 'Coolors Alternative for UI Work, Compared | UI L4B',
  '/compare/guideit': 'Guideit Alternative for Brand Guidelines | UI L4B',
  '/learn/help': 'Help & Getting Started | UI L4B',
  '/learn/principles': 'Design Principles | UI L4B',
  '/info': 'Information Centre | UI L4B',
  '/seo': 'SEO Specialist | UI L4B',
  '/privacy': 'Privacy | UI L4B',
  '/terms': 'Terms | UI L4B',
  '/credits': 'Credits & Licences | UI L4B',
  '/sitemap': 'Sitemap | UI L4B',
  '/admin': 'Admin | UI L4B',
  '/create/auto-builder': 'Brand Starter | UI L4B',
  '/create/file-converter': 'Image and Video File Converter | UI L4B',
  '/create/3d-converter': '3D Model Converter for STEP, FBX, OBJ and STL | UI L4B',
  ...LEARN_PAGE_TITLES,
}
// THE "CSS EXPORTS" CLAUSE WAS FALSE AND IS DELETED, not reworded.
//
// exportFormats.js has `css` at live:false — the CSS export renders a Soon
// badge over a disabled button — so every page on the site described an
// export nobody can run. This constant is the worst possible home for that:
// on 2026-09-14 the homepage was carrying four DIFFERENT descriptions and
// they were all unified onto this one, which made a single false claim
// consistent across meta, og, twitter AND the JSON-LD on every route.
//
// Deleted rather than rewritten because a replacement is a new claim and
// those are the owner's to write. What is left is only what ships. The
// tools DO have per-tool Copy CSS buttons, and index.html already words that
// honestly — "Copy colour values and CSS from the individual tools that
// support them" — so if CSS should be mentioned here, that sentence is the
// shape, and it is the owner's call.
export const DEFAULT_DESCRIPTION = 'Free browser-based design toolkit. Colour palettes, type scales, font pairing, icon library, image conversion and video frames.'
// The sales page's own description; `/` and `/home` share it.
export const HOME_DESCRIPTION = 'Colours, type, icons and imagery in one app, exported as one file. Free to use, no account needed.'
export const PAGE_DESCRIPTIONS = {
  ...COMMUNITY_PIECE_DESCRIPTIONS,
  '/': HOME_DESCRIPTION,
  '/home': HOME_DESCRIPTION,
  // THE SAME DELETED CLAUSE AS DEFAULT_DESCRIPTION, LEFT BEHIND ON THE ONE
  // ROUTE THAT RENDERS A CREATE HOME. This ended "Export CSS, Tailwind, PNG and
  // SVG." Against src/config/exportFormats.js on 2026-09-15: `css` carries no
  // live flag, `tailwind` carries no live flag, and the only SVG anywhere in
  // the panel is inside `assets` ("SVG + PNG"), which carries no live flag
  // either — three of the four named formats render a Soon badge over a
  // disabled button. The fourth, PNG, is the style-guide sheet, which is real.
  // ColorStudio.jsx's own "Tailwind" is a semantic-colour PRESET (`name:
  // 'Tailwind'`), not an export. Deleted rather than reworded, as the two
  // comments below already did for the sibling routes.
  '/create/color': 'Build professional colour systems with palette generation, tint scales, gradient builder, and named colour libraries.',
  // The same deleted clause as DEFAULT_DESCRIPTION above: the CSS export is
  // not live, so the promise of one came out. The rest is what the page does.
  '/create/palette': 'Generate a professional colour palette from one seed colour. Harmony systems, tonal ramps and accessibility checks.',
  '/create/semantic-color': 'Generate semantic UI colours for success, warning, error and info that stay legible and consistent with your palette in light and dark mode.',
  '/create/tint': 'Turn any colour into a production-ready 50 to 950 tint scale. Tune the curve, hue drift, and end stops, then copy swatches or CSS variables.',
  '/create/gradient': 'Design CSS gradients across your palette. Linear, radial, conic and mesh, with editable stops and angle. Copy production-ready CSS in one click.',
  '/create/contrast': 'Free WCAG colour contrast checker. Test text and background pairs against AA and AAA, preview the pair live, and get one-click fixes that pass.',
  '/create/typography': 'Typography tools for designers and developers. Pair fonts, build type scales, and browse the Google Fonts catalogue.',
  '/create/type-scale': 'Free modular type scale generator. Set a base size and a ratio, preview the whole scale in a real layout, and copy CSS custom properties, Tailwind or SCSS.',
  '/create/font-pair': 'Free font pairing tool. Pick a heading face and see which body faces work under it, with the reasoning, previewed as a real page. Copy the import and CSS.',
  '/create/font-gallery': 'Browse the Google Fonts catalogue with full specimens, category filters and side-by-side comparison, then carry a family into a pairing or a type scale.',
  '/create/icons': 'Search icons from popular packs. Preview, customise colours, and copy SVG or JSX code instantly.',
  '/create/icons/groups': 'Sets of icons from multiple packs that follow a similar style and fit a theme or task. Recolour a whole set and export it in one go.',
  '/create/imagery': 'Image tools for the web. Convert and compress images, extract video frames, and calculate aspect ratios.',
  '/create/icons-emoji': 'Search icons and browse every emoji by category. Copy SVG or emoji to your clipboard instantly.',
  '/discover': 'The UI L4B library of curated colour palettes, CSS gradients and copy-ready buttons, plus community inspiration.',
  '/discover/gradients': 'Browse curated gradients, copy the CSS, or open a complete gradient directly in the UI L4B Gradient Generator.',
  '/discover/palettes': 'Browse curated colour palettes, copy any swatch, or open a complete palette directly in the UI L4B Palette Builder.',
  '/learn': 'Reference guides on colour, typography, accessibility and psychology for people who build interfaces, with the thresholds, formulas and standards behind them.',
  '/create/alt-text': 'Generate accessible alt text for images using AI. Improve SEO and screen-reader support in seconds.',
  '/create/ai-prompt': 'Generate detailed AI image prompts with style, lighting, and composition controls. Copy-ready for Midjourney, DALL-E, and Stable Diffusion.',
  '/create/ai-tools': 'AI design tools for image prompts, alt text, and landing page copy. Powered by OpenRouter and Gemini.',
  '/create/landing-prompts': 'Generate AI-powered landing page copy, headlines, and CTAs. Tailored to your product and audience.',
  '/discover/prompts': 'A curated library of high-quality, ready-to-use prompts for UI, web design and marketing. A free selection for everyone; the full library with Pro.',
  '/discover/buttons': 'Ten button designs with hover, pressed, focus and disabled states. Copy the HTML and CSS free; edit size, corners and colour, and get an AI prompt, with Pro.',
  '/create/emoji': 'Browse, search, and copy emojis by category. Preview skin tones and find the perfect emoji for any context.',
  '/create/aspect-ratio': 'Free aspect ratio and resolution calculator. Pick a device, screen, social format or ratio for exact dimensions, PPI, and diagonal with a live shape preview.',
  '/create/box-shadow': 'A box shadow tool is being built. Until it is ready, this page has no editor.',
  '/create/components': 'A component builder is being built. Until it is ready, this page has no editor.',
  '/create/component-designer': 'A component designer is being built. Until it is ready, this page has no editor.',
  '/create/auto-builder': 'Describe what you are making and get a palette, a font pairing and a type scale to start from. Each one opens in its own tool.',
  '/projects': 'Manage and organise your saved design projects. Access colour palettes, font selections, and exported assets.',
  '/settings': 'Customise your UI L4B experience. Manage theme, appearance, subscription, and account preferences.',
  '/login': 'Log in to UI L4B to keep your palettes, type scales and icon sets as projects.',
  '/reset-password': 'This link has expired. Ask for a new one to carry on.',
  // 192 chars was ~35 over what Google renders, so the sentence that names what
  // Pro actually buys was the part being cut. Front-loaded and trimmed to 154.
  // The Spectrum design's own sentence for its "On mobile" screen, verbatim —
  // see src/pages/SpectrumMobile.jsx for what was checked against the product.
  '/mobile': 'Every tool works on a phone. Pick colours on the train, check contrast in a meeting, then copy the tokens when you get back to your desk.',
  '/plans': 'Honest pricing for UI L4B. Every tool is free forever. Pro adds three more kits, more AI and removes the “Made with UI L4B” line from exports.',
  '/tools': 'Every UI L4B tool, grouped by job and searchable: colour, type, icons, media and AI. Most open without an account.',
  '/checkout': 'Upgrade to UI L4B Pro for more AI, every colour system, unlimited saved projects and all four kits, with no “Made with UI L4B” line.',
  // A CLAUSE DELETED, NOT A SENTENCE REWRITTEN. This ended "and connect with
  // other designers and developers", and there is no connecting to do: no
  // follow, no message, no profile, no comment anywhere on the page or in
  // Community.jsx. The three matches for those words in that file are
  // "follow you across devices", "follow the account" and "the message says
  // so" — none of them a person reaching another person.
  //
  // The two claims that survive were checked rather than assumed. "Share
  // designs" is real: the Submit a design dialog publishes to the shared review
  // queue in utils/communityQueue.js. "Discover inspiration" is the twelve
  // seeded entries the page renders and openly labels as seeded.
  '/community': 'Share your designs with the UI L4B community and browse community inspiration for colour, type and interface work.',
  '/feedback': 'Share your feedback, report bugs, or request features for UI L4B. We read every submission.',
  '/compare/coolors': 'How UI L4B and Coolors differ. Coolors is a palette generator with apps and plugins. UI L4B adds type scales, tint scales and WCAG fixes in one site.',
  '/compare/guideit': 'Guideit makes brand guideline documents inside Adobe Illustrator. UI L4B is a browser toolkit for colour, type and exports. See which fits.',
  '/learn/help': 'Start with most UI L4B tools without an account or setup. What each tool opens with, what the free plan covers, and where your work is stored.',
  '/learn/principles': 'The rules UI L4B holds to when building an interface system, each one shown beside the tool that enforces it and the measurement that proves it.',
  '/info': 'The UI L4B Information Centre: one searchable guide to every tool, keyboard shortcuts, privacy, and a live screen-size inspector.',
  '/seo': 'Free SEO Meta & SERP Inspector. Preview your Google search snippet and social card live, and get an instant, actionable SEO score as you type.',
  '/privacy': 'UI L4B privacy policy. Learn how we handle your data, cookies, and third-party services.',
  '/terms': 'UI L4B terms of service. Usage rules, intellectual property, and account policies.',
  // Every claim in this sentence is a count the page derives rather than a
  // promise: the icon sets come from iconPackTiers.js, the typefaces from
  // public/fonts/, the packages from package.json. It names the licences a
  // reader is most likely to be looking for rather than describing the page.
  '/credits': 'Every icon set, typeface and package UI L4B is built on, with its licence (CC BY, MIT, Apache 2.0 or the SIL Open Font License) and a link to each project.',
  '/sitemap': 'The complete UI L4B sitemap: every page across Create, Discover and Learn, plus your workspace, help and legal, laid out end to end.',
  '/admin': DEFAULT_DESCRIPTION,
  '/create/file-converter': 'Convert files between formats directly in your browser. Fast, private, client-side processing.',
  // Functional, not marketing: what it opens, what it writes, where the work
  // happens.
  '/create/3d-converter': `View ${NAMED_3D_INPUTS.join(', ')} and ${INPUT_FORMATS.length - NAMED_3D_INPUTS.length} more 3D formats in your browser and convert them to ${listForProse(outputLabels())}.`,
  ...LEARN_PAGE_DESCRIPTIONS,
}
