// iOS colours: the colour tokens as Swift, for SwiftUI (`Color`) and UIKit (`UIColor`).
//
// One file. Two small helpers come first (a colour from 0xRRGGBB, and a colour that
// follows light or dark through the trait collection), then an extension of each type
// with one static property per token: `Color.successHover`, `UIColor.successHover`.
// A token that is the same in both modes is a plain colour; one that changes with
// the mode is `Color(light:dark:)`. Names are the CSS file's in camel case
// (--color-success-on-disabled is successOnDisabled); the palette's own `primary`,
// `secondary` and `accent` end in Base so they do not shadow SwiftUI's.
// Pure function over a plain design object.

import { colorEntries, camelName, assertUnique, hexNumber, safe, stamp, CREDIT } from './tokenColors.js'

const HELPERS = `import SwiftUI
import UIKit

// MARK: Helpers (delete the ones you already have)

extension UIColor {
    /// A colour from 0xRRGGBB.
    convenience init(hex: UInt32) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: 1
        )
    }

    /// A colour that follows the interface style: light in light mode, dark in dark mode.
    convenience init(light: UInt32, dark: UInt32) {
        self.init(dynamicProvider: { traits in
            UIColor(hex: traits.userInterfaceStyle == .dark ? dark : light)
        })
    }
}

extension Color {
    init(hex: UInt32) {
        self.init(UIColor(hex: hex))
    }

    init(light: UInt32, dark: UInt32) {
        self.init(UIColor(light: light, dark: dark))
    }
}`

const group = (e) => e.path[1]

function extensionOf(type, entries) {
  const lines = [`// MARK: ${type}`, '', `extension ${type} {`]
  let last = null
  for (const e of entries) {
    if (group(e) !== last) {
      if (last !== null) lines.push('')
      lines.push(`    // ${group(e)}`)
      last = group(e)
    }
    const value = e.moded ? `${type}(light: ${hexNumber(e.light)}, dark: ${hexNumber(e.dark)})` : `${type}(hex: ${hexNumber(e.light)})`
    lines.push(`    static let ${camelName(e.path)} = ${value}`)
  }
  lines.push('}')
  return lines.join('\n')
}

/**
 * The Swift file as a string. `scope` 'semantic' keeps the semantic colours and
 * interface roles. `watermark` adds the free-tier credit as the last line.
 */
export function buildIosColors(design, { projectName = 'Design System', watermark = true, date = new Date(), scope = 'system' } = {}) {
  const entries = colorEntries(design, { scope })
  assertUnique(entries, camelName, 'swift')
  const lines = [
    `// ${safe(projectName)}: colours for iOS`,
    `// Generated ${stamp(date)}.`,
    '//',
    '// Color.successHover for SwiftUI, UIColor.successHover for UIKit. A colour that',
    '// changes with the mode follows the interface style on its own.',
    '',
    HELPERS,
    '',
    extensionOf('Color', entries),
    '',
    extensionOf('UIColor', entries),
  ]
  if (watermark) lines.push('', `// ${CREDIT}`)
  return `${lines.join('\n')}\n`
}
