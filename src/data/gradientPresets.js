// The starter presets: twelve finished gradients for real interfaces, four meshes and eight linear or
// radial. Each says what it is good for. The first one is what a first visit and Reset open on.
//
// A preset is a whole look: type, angle, space, stops, and where they apply a mesh's points (`mesh`,
// one per stop in position order), a centre, and a fill style with its strength. A fill that is not
// named is Plain. None repeats a gradient from the library.

// [colour, across, down, size]
const mesh = (n, use, points, look) => ({
  n, use, type: 'Mesh', angle: 160, space: 'oklch',
  stops: points.map(([color], i) => ({ color, position: i * 25 })),
  mesh: points.map(([, x, y, size]) => ({ x, y, size, soft: true })),
  ...look,
})
const ramp = (n, use, type, angle, colours, look) => ({
  n, use, type, angle, space: 'oklch', stops: colours.map(([color, position]) => ({ color, position })), ...look,
})
const GRAIN = { fill: 'grain', strength: 100 }

export const PRESETS = [
  mesh('Afterglow', 'Landing page hero', [['#FFD9A0', 30, 100, 46], ['#FF7A5C', 50, 82, 112], ['#E0788C', 98, 54, 105], ['#14234F', 18, 0, 110], ['#C2497A', 10, 64, 135]], GRAIN),
  mesh('Rose Quartz', 'Soft hero or card wash', [['#FFE9EC', 12, 8, 85], ['#B58CF0', 96, 96, 95], ['#FFD0C2', 82, 6, 100], ['#F48FB4', 30, 90, 120], ['#FFE3EC', 50, 50, 100]]),
  mesh('Aurora', 'Feature or banner', [['#8CF0B4', 72, 24, 46], ['#2CC79A', 46, 52, 80], ['#118F96', 90, 14, 84], ['#071429', 2, 2, 112], ['#1A4C86', 14, 98, 110]]),
  mesh('Deep Water', 'Dashboard or header', [['#7FE8E8', 96, 98, 42], ['#1E9FBF', 80, 90, 88], ['#0B5E8A', 42, 46, 115], ['#04243A', 0, 4, 150], ['#0E3F78', 4, 98, 100]]),
  // sRGB: in OKLCH the way from blue to lime passes through a hard green band.
  ramp('House Signal', 'App or hero', 'Linear', 160, [['#0F0F10', 0], ['#2A60E8', 50], ['#8FC3DC', 78], ['#E9FF64', 100]], { space: 'srgb' }),
  ramp('Citrus Glow', 'Banner or button', 'Linear', 120, [['#FFD84D', 0], ['#FF8A3D', 55], ['#F0436A', 100]]),
  ramp('Carbon', 'Dark surface', 'Linear', 145, [['#0B0D11', 0], ['#343B49', 52], ['#9AA5BA', 100]], GRAIN),
  ramp('Rose Ember', 'Behind a product', 'Radial', 90, [['#FFC48C', 0], ['#E0476B', 44], ['#3A1238', 100]], { centre: { x: 0, y: 100 }, ...GRAIN }),
  ramp('Lilac Halo', 'Behind a card', 'Radial', 90, [['#6F5DE6', 0], ['#9A8AF2', 20], ['#F3E6F8', 44], ['#F3E6F8', 52], ['#C9B9FC', 74], ['#8574EA', 100]], { centre: { x: 50, y: 100 } }),
  ramp('Tidepool', 'Cool background', 'Radial', 90, [['#081A46', 0], ['#17559F', 40], ['#35A9CF', 68], ['#C6F3EA', 100]], { centre: { x: 62, y: 58 } }),
  ramp('Sage Paper', 'Quiet background', 'Linear', 160, [['#F8EBC0', 0], ['#A8CB95', 50], ['#2E7463', 100]], GRAIN),
  ramp('Fog Bank', 'Header or footer', 'Linear', 180, [['#FBDCC6', 0], ['#C2B4D6', 42], ['#3F4E78', 100]], GRAIN),
]

export const OPENING_GRADIENT = PRESETS[0]
