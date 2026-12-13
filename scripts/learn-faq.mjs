// The questions at the end of each Learn guide.
//
// Source: handover/26_stage1_docs_2026_12_12/05_seo/02_copy/COMPARE-AND-LEARN.md,
// Part 2. Every answer was re-read against the guide's own prose on 12 Dec 2026
// (src/data/learn/*.jsx), and the lines the copy flagged UNVERIFIED were either
// confirmed there or reworded to say only what the guide says. The numbers are
// the guide's, not new ones. Every question is rendered visibly
// under the guide (components/LearnFaq.jsx) and as FAQPage data in the shell
// (scripts/page-shell.mjs), from this one table, so the two cannot differ.
//
// Plain data, no imports, parseable by bare Node.

export const LEARN_FAQ = {
  'colour-contrast': [
    ['What contrast ratio does WCAG require for text?', 'Most text needs at least 4.5:1 against its background. Large text needs 3:1. The stricter AAA level asks for 7:1 on body text and 4.5:1 on large text.'],
    ['What counts as large text?', 'Text of 24px or more, or 18.66px or more when it is bold (700 or heavier). WCAG writes the sizes as 18pt and 14pt bold, which is 24px and about 18.66px in CSS.'],
    ['Does a form field’s border need to pass contrast?', 'Yes, when a 1px border is the only thing that shows where the field is. It needs 3:1 against what surrounds it. The same goes for a checkbox tick, a switch thumb and a focus ring.'],
    ['If a pair passes, is it easy to read?', 'Not always. The formula is blind to hue, so a red and a green can pass and still look the same to someone with deuteranopia, and it ignores stroke weight. That is why colour must also never be the only cue.'],
  ],
  'type-scales': [
    ['What is a modular type scale?', 'You pick a base size and a ratio. Every other size is the base multiplied by the ratio, raised to the power of its distance from the base: size = base × ratio^step. At a 16px base and a ratio of 1.25, three steps up is 31.25px.'],
    ['Which ratio should I pick?', 'The usual ratios are musical intervals, which is a historical habit and not a claim about perception. As a rule of thumb from design practice: 1.125 for dense product screens and tables, 1.2 as a safe default for applications, 1.25 as the common web default, 1.333 for marketing pages and 1.5 for display-led layouts with few steps.'],
    ['Why do large ratios get too big so fast?', 'The ratio is applied again and again, so small gaps compound. 1.5 is 20% larger than 1.25 as a number, but six steps up it gives a size three times as large.'],
    ['How do I make a type scale fluid?', 'Use one scale for a small screen and one for a large screen, each with its own base and ratio, and blend between them with clamp(). The size then grows in a straight line with the viewport width between the two widths and stops at both ends.'],
  ],
  'typeface-metrics': [
    ['Why do two fonts at the same size look different?', 'font-size sets the em box, the square the typeface was drawn on, not the height of any letter. The designer placed the letters wherever they chose inside that square, so two faces at the same size are not the same size on screen.'],
    ['What is the aspect value?', 'The x-height of a font divided by its font size. A face with a high aspect value has tall lowercase letters and holds up at small sizes. A face with a low one looks smaller at the identical font-size.'],
    ['Can I make a fallback font match the web font?', 'Yes. Because the difference is a ratio, it can be cancelled out, and CSS gives the arithmetic: font-size-adjust applies adjusted size = (aspect value you set ÷ aspect value of the actual font) × font-size.'],
    ['Can font weight be a range?', 'Yes. Bold is a position on a numeric axis, not a state. Valid weights run from 1 to 1000, and a variable font declares the span it actually contains.'],
  ],
  'font-loading': [
    ['What happens before a web font loads?', 'CSS divides the wait into three periods. In the block period the text is drawn in an invisible fallback face. In the swap period it is drawn in a visible fallback face. After that comes the failure period, when a font that has not loaded is marked as failed and normal fallback applies.'],
    ['Why does the page jump when the font arrives?', 'The fallback and the web font have different advance widths, so every line is broken again at the moment of the swap and everything below it moves. Browsers report that as layout shift, and Core Web Vitals count it in Cumulative Layout Shift.'],
    ['Can I stop the jump?', 'The shift is not inevitable. It happens when the fallback was never adjusted to take up the same space, and CSS has descriptors, such as size-adjust, that do exactly that.'],
    ['Does the whole font always download?', 'No. A typeface with full Latin coverage is large and most pages use a small part of it, so unicode-range states a character range per file and lets the browser fetch only the files text needs. It is a choice, not a requirement: a rule with no range covers every code point.'],
  ],
  'colour-spaces': [
    ['Why is HSL lightness not reliable for building a ramp?', 'HSL’s L is arithmetic on the sRGB channels: the midpoint between the largest and the smallest. So every fully saturated hue lands at exactly 50%, even though those colours differ a lot in how light they look.'],
    ['What is OKLCH?', 'Björn Ottosson published Oklab in December 2020, and it is now in CSS Color 4. oklch() is its polar form, with L for perceptual lightness, C for chroma and H for hue in degrees. Two colours at the same L look about equally light.'],
    ['What is gamut?', 'The range of colours a screen can show. OKLCH can name colours that no sRGB screen can produce, because its coordinates describe appearance. The browser has to map such a colour to one it can display.'],
    ['Does the Tint tool use this?', 'Yes. Its Spacing control chooses between steps that look evenly spaced, by OKLCH lightness, and steps evenly spaced in light.'],
  ],
  'theme-systems': [
    ['How do dark and light themes work in code?', 'A theme is a second set of values bound to the same set of names. A name such as --bg-0 holds one value in the light theme and another in the dark one, and nothing that uses the name is told which theme is active. There is no second stylesheet and no duplicated component.'],
    ['Is a dark theme just the light theme inverted?', 'No. Neutrals nearly invert, because the inverse of a near-grey is another near-grey. Nothing chromatic survives: a red of #DC2626 inverts to a cyan, and a green of #16A34A inverts to a pink.'],
    ['Which way does elevation run in a dark theme?', 'In a light theme a raised surface is usually lighter than the page and a shadow gives it an edge. In a dark theme the shadow stops carrying the information, so each level up is a slightly lighter surface than the one below. The steps have to be small.'],
    ['Do status colours need re-picking for each theme?', 'Yes. Error, success and warning carry meaning and not hierarchy, so they are re-picked for each theme, not re-used.'],
  ],
  'brand-colour': [
    ['Why does one brand colour need a ramp?', 'A brand colour arrives as one hex, and the interface asks it to do four jobs: a fill with a label on it, a link in running text, the border of a focused input, and a large flat area behind something else. A ramp keeps the hue and gives each job a value that passes its own test.'],
    ['Will my brand colour pass contrast on both light and dark backgrounds?', 'Probably not on both. In the guide’s worked ramp, not one of the eleven stops measures 4.5:1 against both a light and a dark ground. Two of them clear 3:1 against both, so a brand-coloured border can be one value, but a brand-coloured link cannot.'],
    ['What is the neutral colour for?', 'Most of an interface is neutral: grounds, surfaces, borders, body text and disabled states. The brand colour covers far fewer pixels, so the neutral ramp does much of the work of giving a product its look. That is a design view, not a measured figure.'],
    ['What if my brand hue is already used for errors?', 'Error, success and warning sit in three regions of the hue wheel that readers have learnt elsewhere, and a brand colour that lands in one of them takes on that meaning. In the guide’s example a brand red of #E11D48 and an error red of #DC2626 measure 1.03:1 against each other. Either move the brand hue, or push the state palette away from it, which usually costs the state colours their usual meaning.'],
  ],
  'improving-value-proposition': [
    ['What does the research say about framing?', 'Framing in risky choices is strong and has been repeated many times. Framing in persuasive messages is not: across large reviews, gain-framed and loss-framed messages differ by almost nothing. So “loss wording always beats gain wording” is not supported, and neither is the reverse.'],
    ['Should I show the total price?', 'Yes. Show the total price, including mandatory fees, with the headline price.'],
    ['Should cancelling be as easy as signing up?', 'The guide’s rule is to make cancelling as easy as joining, and to remind people before a trial turns into a charge.'],
    ['When does a persuasion tactic become a dark pattern?', 'When it states something that is not true. Every number, deadline, stock level, rating and “was” price must be true when it is shown. The last section of the guide takes each idea in turn and says where it crosses the line.'],
    ['Is this legal advice?', 'No. The guide is a summary, not legal advice. Laws change and the rules differ by country, so read the current text for the places you sell in.'],
  ],
}

/** The questions for a guide slug, or undefined. */
export const learnFaqFor = (slug) => LEARN_FAQ[slug]
