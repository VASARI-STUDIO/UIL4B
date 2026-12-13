// Raster previews belonged to the retired files view. Kits use exportLivePreview.
export async function serveExportPreview(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Vary', 'Authorization')
  return res.status(400).json({ error: 'Unknown export format', code: 'unknown_format' })
}
