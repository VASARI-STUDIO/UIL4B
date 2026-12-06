export function physicalSize(out, ppi) {
  if (!out || ![out.width, out.height, Number(ppi)].every(n => Number.isFinite(n) && n > 0)) return null
  return `${(out.width / Number(ppi) * 25.4).toFixed(2)} × ${(out.height / Number(ppi) * 25.4).toFixed(2)} mm at ${Number(ppi)} PPI`
}

// Store inputs, rather than a rounded result, so returning also restores the editor.
export function destinationState(saved, id, currentId, current, preset) {
  return { saved: { ...saved, [currentId]: { ...current } }, next: saved[id] || {
    rw: String(preset.w), rh: String(preset.h), known: String(preset.w), side: 'both', ppi: String(preset.ppi),
  } }
}
