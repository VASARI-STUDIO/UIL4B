import { BOOKMARK_COUNT } from './bookmarkFolders.js'
import { DOT, FOLDERS } from './bookmarksData.js'
import { FolderIcon } from './BookmarkGlyphs.jsx'
import BookmarkPhonePane from './BookmarkPhonePane.jsx'

// THE BOOKMARKS SECTION FOR A NARROW SCREEN (below 1024px; the desktop stage is hidden at these
// widths). A 2x2 grid of folders, then the toolkit window with the open folder's tools at work.
// Each picture in the window is the link to its tool. The window is one height for every folder,
// and it changes only when a folder is pressed.

export default function BookmarkPhone({ tour }) {
  const { open } = tour
  return (
    <div className="bmp">
      <div className="bmp-bar">
        <FolderIcon size={15} stroke={1.8} style={{ flex: 'none', opacity: 0.8 }} />
        <span className="bmp-bar-n">Graphic design</span>
        <span className="bmp-bar-c">{BOOKMARK_COUNT} bookmarks</span>
      </div>
      <div className="bm-run bmp-run" aria-hidden="true" style={{ gridTemplateColumns: FOLDERS.map((f) => `${f.count}fr`).join(' ') }}>
        {FOLDERS.map((f, i) => <i key={f.name} className={i === open ? 'on' : undefined} style={{ '--c': DOT[i] }} />)}
      </div>
      <div className="bmp-folds" role="group" aria-label="Folders inside Graphic design">
        {FOLDERS.map((f, i) => (
          <button key={f.name} type="button" className={i === open ? 'bmp-fold on' : 'bmp-fold'} aria-pressed={i === open} onClick={tour.folder(i).onClick}>
            <span className="bmp-fold-n">{f.name}</span>
            <span className="bmp-cnt"><span className="bm-dot" aria-hidden="true" style={{ background: DOT[i] }} /><span>{f.count}</span><span className="bm-sr"> bookmarks</span></span>
          </button>
        ))}
      </div>

      <div className="bmp-win" role="group" aria-label="UI L4B tools">
        <div className="bmp-win-h">
          <svg aria-hidden="true" width="26" height="16" viewBox="0 0 323.61 200" fill="currentColor"><path d="M0 0H100V123.61A123.61 123.61 0 0 0 126.43 200H76.39A76.39 76.39 0 0 1 0 123.61Z" /><path d="M125 0H177.79A47.21 47.21 0 0 1 225 47.21V125H276.39A47.21 47.21 0 0 1 323.61 172.21V200H201.39A76.39 76.39 0 0 1 125 123.61Z" /></svg>
          UI L4B toolkit
          <span>Open any tool</span>
        </div>
        <BookmarkPhonePane open={open} />
      </div>
    </div>
  )
}
