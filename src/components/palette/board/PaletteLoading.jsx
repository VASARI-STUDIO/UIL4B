import { LOADING_CSS, LOADING_HTML } from './loadingMarkup'
import './palette-loading.css'

// The Palette page before its code arrives, in the page's own layout so nothing jumps.
export default function PaletteLoading() {
  return <div className="pal-load" dangerouslySetInnerHTML={{ __html: `<style>${LOADING_CSS}</style>${LOADING_HTML}` }} />
}
