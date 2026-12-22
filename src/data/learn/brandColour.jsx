// Article: Choosing a brand colour. Metadata in src/data/learnIndex.js, sources in src/data/learn/sources.js.
//
// The ramp in the middle of this article is tintsFor() from
// src/utils/projectTints.js, the ramp the Tint tool opens with, and every ratio
// in it comes from contrastRatio() — so the table cannot disagree with the tool
// that produces the same ramp. Every figure quoted in the prose around it is
// recomputed from the same functions by tests/unit/learn-figures.test.js,
// including the two grounds. The dark one (#060607) is still read back out of
// src/styles/global.css; the light one (#EFEEE9) is the ground this article was
// measured on; the product's own light page is now #F5F5F2. It is pinned rather than re-read so the worked example
// stays true to itself; the prose no longer calls it this product's ground.
//
// The two thresholds the article measures against are quoted from WCAG 2.2 with
// links to the clauses.

import { Aside, DataTable, Spec } from '../../components/LearnParts'
import BrandRampTable from '../../components/BrandRampTable'
import { contrastRatio, hslToHex } from '../../utils/colors'

const WCAG = 'https://www.w3.org/TR/WCAG22'
const LIGHT_GROUND = '#EFEEE9'

// Pure grey against the same HSL lightness pulled 8% and 16% towards the brand
// hue. Computed, because the claim under the table is that the first column and
// the last are close, and how close is the entire point.
const NEUTRAL_ROWS = [50, 40, 30].map((l) => {
  const grey = hslToHex(0, 0, l)
  const soft = hslToHex(221, 8, l)
  const strong = hslToHex(221, 16, l)
  return [
    `HSL lightness ${l}%`,
    `${grey.toUpperCase()} · ${contrastRatio(grey, LIGHT_GROUND).toFixed(2)}:1`,
    `${soft.toUpperCase()} · ${contrastRatio(soft, LIGHT_GROUND).toFixed(2)}:1`,
    `${strong.toUpperCase()} · ${contrastRatio(strong, LIGHT_GROUND).toFixed(2)}:1`,
  ]
})

export default function BrandColour() {
  return (
    <>
      <section id="jobs">
        <h2>One value, several jobs</h2>
        <p>
          A brand colour arrives as a single hex. The interface at once asks it to
          do four separate jobs. It is a fill with a label on it. It is a link in
          running text. It is the border that marks a focused input. It is also a
          large flat area behind something else. Only the fourth has no contrast
          requirement.
        </p>

        <Spec
          source="WCAG 2.2: SC 1.4.3 Contrast (Minimum)"
          href={`${WCAG}/#contrast-minimum`}
          level="Level AA"
        >
          The visual presentation of text and images of text has a contrast ratio
          of at least 4.5:1
        </Spec>

        <Spec
          source="WCAG 2.2: SC 1.4.11 Non-text Contrast"
          href={`${WCAG}/#non-text-contrast`}
          level="Level AA"
        >
          The visual presentation of the following have a contrast ratio of at
          least 3:1 against adjacent color(s): <b>User Interface Components</b> —
          visual information required to identify user interface components and
          states, except for inactive components or where the appearance of the
          component is determined by the user agent and not modified by the
          author.
        </Spec>

        <p>
          There are two numbers, and each applies to a different pair of colours.
          As a link, the brand colour is measured against the page background. As a
          fill, it is measured against its own label. That is a different pair,
          and the brand colour is the background, not the ink. As a border, it is
          measured against whatever sits on both sides of it, at 3:1 and not
          4.5:1.
        </p>
        <p>
          The ratio is symmetric. The formula takes the lighter and the darker
          luminance and does not care which one is text. So the first two look
          like the same test when the label is white and the ground is white. They
          stop being the same test as soon as either one changes, and one always
          does. The ground changes in the dark theme. The label changes the first
          time a colour is too light to carry white.
        </p>
      </section>

      <section id="the-ramp">
        <h2>What the ramp is for</h2>
        <p>
          A ramp is not a set of decorative variants of the brand colour. It is
          the set of values the brand hue takes so that each job gets a colour
          that passes its own test. The hue stays constant, so the identity
          survives.
        </p>

        <BrandRampTable />

        <p>
          Read the two ratio columns against each other, not down their own
          length. On the light ground the first stop that clears 4.5:1 is 600. On
          the dark ground the last one that does is 400. The stops that work for
          text on light and the stops that work for text on dark do not overlap.
        </p>
      </section>

      <section id="no-single-stop">
        <h2>No single stop clears both grounds</h2>
        <p>
          Not one of the eleven stops in that ramp measures 4.5:1 against both{' '}
          <code>#EFEEE9</code> and <code>#060607</code>. Two of them, 400 and 500,
          clear 3:1 against both. That is why a brand-coloured border can be one
          value in a theme system, while a brand-coloured link cannot.
        </p>
        <p>
          This is the arithmetic behind the rule in the previous guide: a role
          token has to hold a different value per theme. It is not a style
          preference for lighter accents on dark backgrounds. The values that
          pass on light and the values that pass on dark share no member, so no
          single value can be chosen.
        </p>
        <p>
          The seed colour needs its own line. <code>#2563EB</code> is the colour
          the Tint tool opens on in a new project. It measures 4.45:1
          against <code>#EFEEE9</code>. That is five hundredths under the
          threshold, against an off-white and not a pure white. A brand colour
          that fails by that margin is one no reviewer catches by eye. The number
          is different again on <code>#FFFFFF</code>. The ground you test against
          is part of the result.
        </p>
        <Aside>
          These stops hold the seed at 500 and step OKLCH lightness towards a
          light end and a dark end, the ramp the Tint tool opens with. Another
          curve, or the seed on another step, changes the values, and the stop
          numbers that clear each test can change with them.
        </Aside>
      </section>

      <section id="neutrals">
        <h2>The neutral carries more of the screen than the brand colour</h2>
        <p>
          Most of an interface is neutral. That means grounds, surfaces, borders,
          body text and every disabled state. In most interfaces the brand colour
          covers far fewer pixels than the neutrals do. This is a design view, not
          a measured figure. The neutral ramp therefore does much of the work of
          giving a product its look.
        </p>
        <p>
          A neutral does not have to be grey. Pulling it a few percent towards the
          brand hue ties the two together. The cost in contrast is small.
        </p>

        <DataTable
          head={['Lightness', 'Pure grey', '8% towards hue 221', '16% towards hue 221']}
          numeric={[1, 2, 3]}
          rows={NEUTRAL_ROWS}
          caption={`Built with hslToHex() and measured with contrastRatio() against ${LIGHT_GROUND}. Saturation is the only variable; HSL lightness is held.`}
        />

        <p>
          Every one of those moves is under four tenths of a ratio point at 8%
          saturation and under seven tenths at 16%, and every one of them moves{' '}
          <i>upwards</i>, which is the detail to keep. Adding saturation at a
          fixed HSL lightness makes the colour darker in luminance, because HSL
          lightness is not luminance. So a tinted neutral is not a contrast risk
          compared with the grey it replaces. It is slightly safer. Any pair that
          passed with the grey still passes.
        </p>
      </section>

      <section id="state-collision">
        <h2>When the brand hue is already spoken for</h2>
        <p>
          Error, success and warning sit in three regions of the hue wheel that
          readers have learnt elsewhere. A brand colour that lands in one of them
          takes on that meaning. The clash is closer than it looks on a swatch
          card. A brand red of <code>#E11D48</code> and an error red of{' '}
          <code>#DC2626</code> measure 1.03:1 against each other. For any
          contrast-based test, they are the same colour.
        </p>
        <p>
          There are two sound fixes and one that is not. The brand hue can move,
          to a magenta instead of a red. Or the state palette can be pushed away
          from it, which usually costs the state colours their usual meaning. The
          fix that does not work is to keep both and rely on position to tell them
          apart. That makes colour the only carrier of the difference at the very
          moment the difference matters.
        </p>

        <Spec
          source="WCAG 2.2: SC 1.4.1 Use of Color"
          href={`${WCAG}/#use-of-color`}
          level="Level A"
        >
          Color is not used as the only visual means of conveying information,
          indicating an action, prompting a response, or distinguishing a visual
          element.
        </Spec>

        <p>
          1.4.1 does not forbid the clash. It makes the clash survivable. An error
          with an icon and a sentence is still an error when its red is the brand
          red. An error shown only as a red border on a field looks the same as a
          brand-coloured focus ring. It never looked different to a reader who
          cannot see the hue at all.
        </p>
      </section>
    </>
  )
}
