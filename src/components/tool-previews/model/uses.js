export const uses = [
  { id: 'web', label: 'Web model', scene: 'web', viewport: { width: 1200, height: 900 }, exportId: 'glb', caption: 'Your model in the existing interactive viewer. Downloads GLB, not an image of this viewport.' },
  { id: 'blender', label: 'Blender handoff', scene: 'blender', viewport: { width: 1440, height: 900 }, exportId: 'glb', caption: 'Your model with the existing Blender preset. The neutral viewer and grid are retained.' },
  { id: 'print', label: 'Print geometry', scene: 'print', viewport: { width: 1000, height: 1000 }, exportId: 'stl', caption: 'Geometry inspection in the neutral perspective viewer. STL loses materials and textures. This does not certify a watertight or printable object.' },
]
