import { FLUID_VIEWPORTS, sizeAtViewport } from '../../../utils/fluidType.js'

// Consume the exact rounded endpoints and leading used by the page serializer.
export function resolveScale(steps, fluid, width) {
  return {
    steps: steps.map(step => {
      const previewPx = fluid ? sizeAtViewport(step.mobilePx, step.px, width)
        : width >= FLUID_VIEWPORTS.max ? step.px : step.mobilePx
      return { ...step, previewPx, lineHeight: +(previewPx * step.lead).toFixed(1) }
    }),
    missing: [3, 2, 0, -1].filter(exp => !steps.some(step => step.exp === exp)),
  }
}
