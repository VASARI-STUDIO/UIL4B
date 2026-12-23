import { BOOKMARK_COUNT } from './bookmarkFolders.js'
import { DOT, FOLDERS, TOOLS } from './bookmarksData.js'
import { FolderIcon } from './BookmarkGlyphs.jsx'
import BookmarkPhonePane from './BookmarkPhonePane.jsx'

// THE BOOKMARKS SECTION FOR A NARROW SCREEN (below 1024px; the desktop stage is hidden at these
// widths). Four folders on one line, then the toolkit window with the open folder's tools at work,
// each beside the bookmarks it replaces. Each row is the link to its tool. The window is one height for every folder,
// and it changes only when a folder is pressed.

// How many of our tools stand in for each folder's bookmarks
const TOOL_COUNT = FOLDERS.map((_, i) => TOOLS.filter((tool) => tool.group === i).length)

// Four folders fit one line, so two of them go by the kind of thing they hold
const SHORT = { 'Icons and emoji': 'Icons', 'Image tools': 'Images' }

export default function BookmarkPhone({ tour }) {
  const { open } = tour
  return (
    <div className="bmp">
      <div className="bmp-bar">
        <FolderIcon size={15} stroke={1.8} style={{ flex: 'none', opacity: 0.8 }} />
        <span className="bmp-bar-n">Graphic design</span>
        <span className="bmp-bar-c">{BOOKMARK_COUNT} bookmarks</span>
      </div>
      <div className="bmp-folds" role="group" aria-label="Folders inside Graphic design">
        {FOLDERS.map((f, i) => (
          <button key={f.name} type="button" className={i === open ? 'bmp-fold on' : 'bmp-fold'} aria-pressed={i === open} onClick={tour.folder(i).onClick}>
            <span className="bmp-fold-n">{SHORT[f.name] || f.name}</span>
            <span className="bmp-cnt"><span className="bm-dot" aria-hidden="true" style={{ background: DOT[i] }} /><span>{f.count}</span><span className="bm-sr"> bookmarks</span></span>
          </button>
        ))}
      </div>

      <div className="bmp-win" role="group" aria-label="UI L4B tools">
        <div className="bmp-win-h">
          <svg aria-hidden="true" width="26" height="16" viewBox="0 0 323.61 200" fill="currentColor"><path d="M0 0H100V123.61A123.61 123.61 0 0 0 126.43 200H76.39A76.39 76.39 0 0 1 0 123.61Z" /><path d="M125 0H177.79A47.21 47.21 0 0 1 225 47.21V125H276.39A47.21 47.21 0 0 1 323.61 172.21V200H201.39A76.39 76.39 0 0 1 125 123.61Z" /></svg>
          <span className="bmp-win-t">UI L4B toolkit</span>
          {/* One line per folder in the same place, so a new number never slides the words */}
          <span className="bmp-win-c">
            {FOLDERS.map((f, i) => <span key={f.name} className={i === open ? 'on' : undefined}>{TOOL_COUNT[i]} tools replace {f.count} bookmarks</span>)}
          </span>
        </div>
        <BookmarkPhonePane open={open} />
      </div>
    </div>
  )
}
