import { outputFormat } from '../../../utils/meshFormats.js'

export function supportedUses(uses, stats) {
  const pointsOnly = stats?.points > 0 && stats?.triangles === 0
  return uses.filter(use => {
    const format = outputFormat(use.exportId)
    return format && (!pointsOnly || format.points)
  })
}
