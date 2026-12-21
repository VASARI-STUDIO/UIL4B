// What CanPlate and the scenes around it share: the plate's alt text, its two slots and the
// `sizes` rule. Plain data, so a scene can quote the alt text without loading the component.
export const CAN_PLATE_ALT = 'Three Kettlebird cans standing close together: Red Shift in front, Second Wind behind on the left and Gold Hour behind on the right, a few drops of condensation low on the front can.'

/** The two slots: size in scene px, and the candidate widths the script writes. */
export const CROPS = {
  wide: { width: 704, height: 396, files: [[720, '09-plate-720.webp'], [1080, '09-plate-1080.webp'], [1440, '09-plate-1440.webp'], [2048, '09-plate-2048.webp']] },
  phone: { width: 390, height: 334, files: [[390, '09-plate-phone-390.webp'], [780, '09-plate-phone-780.webp'], [1170, '09-plate-phone-1170.webp']] },
}

/** The `sizes` value: the plate's on-screen width (slot width times the frame's scale), rounded up. */
export const plateSizes = (slotWidth, scale = 1) => `${Math.ceil(slotWidth * scale)}px`
