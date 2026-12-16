// The Gradient preview's scenes, in picker order, and the icon sizes the Icon scene draws.
/** The sizes the stores and home screens ask for, and the size each is drawn at. */
export const ICON_SIZES = [[1024, 240], [180, 180], [120, 120], [87, 87], [60, 60], [40, 40]]

export const GRADIENT_SCENES = [
  { id: 'hero', name: 'Hero', hint: '1440', width: 1440, height: 810, fill: true },
  { id: 'social', name: 'Social card', hint: '1200 × 630', width: 1200, height: 630, fill: false },
  { id: 'icon', name: 'App icon', hint: 'Sizes', width: 920, height: 640, fill: true },
  { id: 'spec', name: 'Spec card', hint: 'CSS', width: 1280, height: 720, fill: true },
]
