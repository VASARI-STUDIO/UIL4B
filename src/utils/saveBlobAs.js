import { exportMade } from './productEvents'

/** Hand a blob to the browser as a file download, and count it. `from` names the tool where the address cannot. */
export function saveBlobAs(blob, fileName, from) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  exportMade(fileName, from)
}
