const viewport = model => model.out
export const uses = [
  { id: 'video', label: 'Video frame', scene: 'video', viewport, exportId: 'size', caption: 'player outline. Copies dimensions only. Selecting a new destination applies its size preset.' },
  { id: 'social', label: 'Social canvas', scene: 'social', viewport, exportId: 'size', caption: 'measured canvas. Copies dimensions only; this tool does not crop images.' },
  { id: 'print', label: 'Print sheet', scene: 'print', viewport, exportId: 'physical', caption: 'sheet at the current pixel ratio. Copies millimetres with PPI. PPI is metadata, not on-screen physical size.' },
]
