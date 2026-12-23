import { Link } from 'react-router-dom'
import {
  ALT_TEXT, CONTRAST_TEXT, DOT, EMOJI, PALETTE, PASSES_AA, TOOLS, TYPE_RATIO, TYPE_SCALE, bookmarksOf,
} from './bookmarksData.js'
import { BRAND, ICON_SEARCH, PHOTO, SAMPLE_PAGE, TYPE } from './uil4bKit.js'
import { ICON_SET, SEMANTIC, TINT } from './bookmarksSample.jsx'

// THE PHONE LAYOUT'S PANE: the open folder's tools at work, four layers in one
// grid cell, one height for every folder so nothing below it moves. The same UI L4B
// kit sample as the desktop window, drawn for a narrow column.
//
// A row is a tool's output, its name and the bookmarks it replaces, and the whole row is
// the link to that tool. Only the tool's name is its spoken name; the bookmarks are its
// description. The closed folders' layers are `visibility: hidden`, so their links are
// out of reach.

function Card({ j, tall, children }) {
  const tool = TOOLS[j]
  return (
    <Link className={`bmp-card${tall ? ' bmp-tall' : ''}`} to={tool.href} data-j={j} aria-describedby={`bmp-d-${tool.key}`}>
      <div className="bmp-art" aria-hidden="true">{children}</div>
      <div className="bmp-ft">
        <span className="bmp-nm">{tool.name}</span>
        <span className="bmp-was" aria-hidden="true">
          {bookmarksOf(j).map((name) => <span key={name}><i style={{ background: DOT[tool.group] }} />{name}</span>)}
        </span>
      </div>
      <svg className="bmp-go" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 2.5 8 6l-3.5 3.5" /></svg>
    </Link>
  )
}

/** A photo from the section's own encodes, chosen by the width the column needs. */
function Photo({ name, w, className, sizes }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`/home-bookmarks/${name}-${w}.avif ${w}w, /home-bookmarks/${name}-${w * 2}.avif ${w * 2}w`} sizes={sizes} />
      <source type="image/webp" srcSet={`/home-bookmarks/${name}-${w}.webp ${w}w, /home-bookmarks/${name}-${w * 2}.webp ${w * 2}w`} sizes={sizes} />
      <img className={`bmp-ph ${className}`} src={`/home-bookmarks/${name}-${w}.webp`} alt="" aria-hidden="true" width={w} height={Math.round(w * (name === 'riders' ? 0.608 : 1.25))} loading="lazy" decoding="async" />
    </picture>
  )
}

export default function BookmarkPhonePane({ open }) {
  const [blue] = PALETTE
  const gradient = `${PALETTE[1].hex}, ${blue.hex} 55%, ${PALETTE[2].hex}`
  const lyr = (i) => (i === open ? 'bmp-lyr on' : 'bmp-lyr')
  return (
    <div className="bmp-pane">
      <div className="bmp-lyrs">
        <div className={lyr(0)}>
          <div className="bmp-grid bmp-grid0">
            <Card j={0}>
              <div className="bmp-pv">
                <div className="bmp-pal">
                  {PALETTE.map((c) => (
                    <i key={c.name} style={{ background: c.hex }} />
                  ))}
                </div>
              </div>
            </Card>
            <Card j={1}>
              <div className="bmp-pv bmp-mid">
                <div className="bmp-sem">
                  {SEMANTIC.map(([name, ramp]) => (
                    <div key={name}>{ramp.map((c, k) => <i key={c} className={k === 5 ? 'b' : undefined} style={{ background: c }} />)}</div>
                  ))}
                </div>
              </div>
            </Card>
            <Card j={2}>
              <div className="bmp-pv">
                <div className="bmp-tint">{TINT.map((c, k) => <i key={c} className={k === 5 ? 'b' : undefined} style={{ background: c }} />)}</div>
              </div>
            </Card>
            <Card j={3}>
              <div className="bmp-pv"><div className="bmp-grad" style={{ '--g': gradient }} /></div>
            </Card>
            <Card j={4}>
              <div className="bmp-pv bmp-mid">
                <div className="bmp-ctr"><b>{CONTRAST_TEXT}<small>:1</small></b>{PASSES_AA ? <span >AA</span> : null}</div>
              </div>
            </Card>
          </div>
        </div>

        <div className={lyr(1)}>
          <div className="bmp-grid bmp-grid1">
            <Card j={5}>
              <div className="bmp-pv">
                <div className="bmp-gal">
                  <div><div className="bmp-gn bmp-word">{TYPE.family}</div><div className="bmp-gm">Sans serif &middot; 8 styles</div></div>
                  <div><div className="bmp-gn bmp-dms">{TYPE.mono}</div><div className="bmp-gm">Monospace &middot; 9 weights</div></div>
                </div>
              </div>
            </Card>
            <Card j={6}>
              <div className="bmp-pv bmp-fp">
                <div className="bmp-word bmp-w22">{BRAND}</div>
                <div className="bmp-dm">{SAMPLE_PAGE.tagline}</div>
              </div>
            </Card>
            <Card j={7}>
              <div className="bmp-pv bmp-ts">
                {[TYPE_SCALE[1], TYPE_SCALE[2], TYPE_SCALE[3]].map((size) => (
                  <div key={size} className="bmp-aa" style={{ fontSize: size }}>Aa</div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        <div className={lyr(2)}>
          <div className="bmp-grid bmp-grid2">
            <Card j={8} tall>
              <div className="bmp-pv bmp-ic">
                <div className="bmp-ic5">
                  {ICON_SET.map((shape, k) => (
                    <span key={k} className={k === 0 ? 'sel' : undefined}>
                      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shape}</svg>
                    </span>
                  ))}
                </div>
                <div className="bmp-meta"><span>{ICON_SEARCH}</span><span className="bmp-sv">SVG &middot;<code className="bmp-mono">24px</code></span></div>
              </div>
            </Card>
            <Card j={9} tall>
              <div className="bmp-pv bmp-em">
                <div className="bmp-em6">{EMOJI.map((e, k) => <span key={e} className={k === EMOJI.length - 1 ? 'sel' : undefined}>{e}</span>)}</div>
              </div>
            </Card>
          </div>
        </div>

        <div className={lyr(3)}>
          <div className="bmp-grid bmp-grid3">
            <Card j={12} tall>
              <div className="bmp-pv bmp-altc">
                <Photo name="riders" w={322} className="bmp-alt" sizes="144px" />
                <p className="bmp-at">{ALT_TEXT}</p>
              </div>
            </Card>
            <Card j={10}>
              <div className="bmp-pv bmp-fc">
                <Photo name="riders" w={322} className="bmp-fcp" sizes="78px" />
                <div className="bmp-fcc">
                  <code className="bmp-mono">{PHOTO.file}</code>
                  <div className="bmp-cv">JPG &rarr; WEBP</div>
                  <code className="bmp-mono bmp-out">{PHOTO.file.replace('.jpg', '.webp')}</code>
                </div>
              </div>
            </Card>
            <Card j={11}>
              <div className="bmp-pv bmp-asr">
                <Photo name="blue-jacket" w={224} className="bmp-asp" sizes="62px" />
                <div ><b>1080<i>w</i></b><b>1350<i>h</i></b><small>4:5</small></div>
              </div>
            </Card>
          </div>
        </div>
      </div>
      {/* Outside the links, so each describes its tool without becoming part of its name */}
      {TOOLS.map((tool, j) => <span key={tool.id} id={`bmp-d-${tool.key}`} hidden>Replaces {bookmarksOf(j).join(' and ')}.</span>)}
    </div>
  )
}
