// A tiny model built in code (a cube, well under 2 KB) for the "Try a sample"
// button on the 3D converter, so the stage and Convert can be tried with no file.
// It is a real binary glTF (GLB): a JSON chunk and one buffer chunk.

const FACES = [
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
]

export function sampleGlbBytes() {
  const pos = []
  const nor = []
  const idx = []
  FACES.forEach((f, i) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      for (let k = 0; k < 3; k++) {
        pos.push((f.n[k] + a * f.u[k] + b * f.v[k]) * 0.5)
        nor.push(f.n[k])
      }
    }
    const o = i * 4
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  })
  const posBytes = pos.length * 4
  const idxOffset = posBytes * 2
  const idxBytes = idx.length * 2
  const binLen = Math.ceil((idxOffset + idxBytes) / 4) * 4
  const bin = new ArrayBuffer(binLen)
  const dv = new DataView(bin)
  pos.forEach((x, i) => dv.setFloat32(i * 4, x, true))
  nor.forEach((x, i) => dv.setFloat32(posBytes + i * 4, x, true))
  idx.forEach((x, i) => dv.setUint16(idxOffset + i * 2, x, true))
  const json = {
    asset: { version: '2.0', generator: 'UIL4B sample cube' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Sample cube' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    materials: [{ name: 'Sample', pbrMetallicRoughness: { baseColorFactor: [0.16, 0.38, 0.91, 1], metallicFactor: 0.1, roughnessFactor: 0.6 } }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 24, type: 'VEC3', min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] },
      { bufferView: 1, componentType: 5126, count: 24, type: 'VEC3' },
      { bufferView: 2, componentType: 5123, count: idx.length, type: 'SCALAR' },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: posBytes, byteLength: posBytes, target: 34962 },
      { buffer: 0, byteOffset: idxOffset, byteLength: idxBytes, target: 34963 },
    ],
    buffers: [{ byteLength: binLen }],
  }
  let text = JSON.stringify(json)
  while (text.length % 4) text += ' '
  const jsonBytes = new TextEncoder().encode(text)
  const total = 12 + 8 + jsonBytes.length + 8 + binLen
  const out = new Uint8Array(total)
  const o = new DataView(out.buffer)
  o.setUint32(0, 0x46546c67, true)
  o.setUint32(4, 2, true)
  o.setUint32(8, total, true)
  o.setUint32(12, jsonBytes.length, true)
  o.setUint32(16, 0x4e4f534a, true)
  out.set(jsonBytes, 20)
  const b = 20 + jsonBytes.length
  o.setUint32(b, binLen, true)
  o.setUint32(b + 4, 0x004e4942, true)
  out.set(new Uint8Array(bin), b + 8)
  return out
}

export function sampleModelFile() {
  return new File([sampleGlbBytes()], 'sample-cube.glb', { type: 'model/gltf-binary' })
}
