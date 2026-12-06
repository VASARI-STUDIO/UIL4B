export const uses = [
  { id: 'website', label: 'Website image', scene: 'website', viewport: ({ item }) => ({ width: item.width || 960, height: item.height || 600 }), exportId: 'text', caption: 'Your image at its prepared proportions, with the current alternative text. Screen reader presentation varies.' },
  { id: 'cms', label: 'CMS field', scene: 'cms', viewport: { width: 960, height: 600 }, exportId: 'html', caption: 'Your editable alternative text. Copies an HTML image element with a relative filename, not the preview data URL.' },
  { id: 'handoff', label: 'Image handoff', scene: 'handoff', viewport: { width: 960, height: 720 }, exportId: 'csv', caption: 'Current output rows. The CSV contains filenames and alternative text, with empty text for decorative images.' },
]
