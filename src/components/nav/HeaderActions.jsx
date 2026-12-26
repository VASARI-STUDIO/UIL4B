// THE HEADER'S RIGHT SIDE: search, Export, then you, in that order.
//
// Export is a word; search, Log in and the account disc are outlined and wear
// the shared chroma ring. A Pro account keeps the disc's ring on. PillNav owns the state and passes it in; this file owns the look
// and the Export popover.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import usePopover from '../../hooks/usePopover'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'

const ICON = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

function SearchIcon() {
  return <svg className="pnav-act-ico" {...ICON}><circle cx="11" cy="11" r="7.25" /><path d="m20 20-3.65-3.65" /></svg>
}

export default function HeaderActions({
  path, menu, onToggleMenu, onCloseMenu,
  search, exporter, account, youRef, youPopRef,
}) {
  // Fetches the search window as the pointer or focus arrives; opening it tries again if this fails.
  const reach = () => { search.onReach?.() }

  const exportOpen = menu === 'export' && !exporter.canExport
  const { triggerRef: exportRef, popRef: exportPopRef } = usePopover(exportOpen, onCloseMenu)

  // On a phone the header's popovers are sheets, and Back closes them.
  const phone = useMediaQuery('(max-width: 767px)')
  const closeToTrigger = () => {
    const trigger = (menu === 'export' ? exportRef : youRef).current
    onCloseMenu()
    trigger?.focus({ preventScroll: true })
  }
  useCloseOnBack(phone && (menu === 'export' || menu === 'account'), closeToTrigger)
  // Stands behind the sheet and closes it on the click, so a tap never reaches the page below.
  const scrim = (id) => phone && <div className="pnav-scrim" data-pop-scrim={id} aria-hidden="true" onClick={closeToTrigger} />

  // Work that arrives while the popover is open leaves nothing to explain. Focus that was
  // inside it goes to Export, which now works.
  const stale = menu === 'export' && exporter.canExport
  const close = useCallback(() => onCloseMenu(), [onCloseMenu])
  useEffect(() => {
    if (!stale) return
    if (!document.activeElement || document.activeElement === document.body) exportRef.current?.focus({ preventScroll: true })
    close()
  }, [stale, close, exportRef])
  const searchRef = useRef(null)
  // Offline, Log in cannot open: pressing it shows the reason under it until focus leaves.
  const [whyNot, setWhyNot] = useState(false)
  // A photo that will not load gives way to the initials.
  const [brokenPhoto, setBrokenPhoto] = useState(null)

  return (
    <div className="pnav-actions" aria-busy={account.pending || undefined}>
      <button
        type="button"
        ref={searchRef}
        className="pnav-act pnav-find pnav-ring"
        aria-haspopup="dialog"
        aria-expanded={search.open}
        aria-label={search.ask}
        aria-keyshortcuts={search.shortcut === 'Ctrl K' ? 'Control+K' : 'Meta+K'}
        title={`Search (${search.shortcut})`}
        onClick={search.onOpen}
        onPointerEnter={reach}
        onFocus={reach}
      >
        <SearchIcon />
        <span className="pnav-find-text">{search.ask}</span>
        <kbd className="pnav-find-kbd" aria-hidden="true">{search.shortcut}</kbd>
      </button>

      {exporter.show && (
        <div className="pnav-pop-wrap pnav-export-wrap">
          <button
            type="button"
            ref={exportRef}
            className={'pnav-act pnav-export' + (exporter.canExport ? ' is-live' : '')}
            aria-haspopup="dialog"
            aria-expanded={exporter.canExport ? exporter.dialogOpen : exportOpen}
            aria-controls={exportOpen ? 'pnav-export-pop' : undefined}
            onClick={exporter.canExport ? exporter.onExport : () => onToggleMenu('export')}
          >
            <span className="pnav-act-label">Export</span>
          </button>
          {exportOpen && scrim('pnav-export-pop')}
          {exportOpen && (
            <div className="pop pnav-pop pnav-pop--export" ref={exportPopRef} id="pnav-export-pop" role="dialog" aria-label="Export" tabIndex={-1}>
              {phone && (
                <div className="pnav-pop-top">
                  <h2>Export</h2>
                  <button type="button" className="pnav-pop-x" aria-label="Close" onClick={closeToTrigger}><svg {...ICON}><path d="M18 6 6 18M6 6l12 12" /></svg></button>
                </div>
              )}
              <p className="pnav-pop-note"><b>Nothing to export here yet</b>{exporter.hint}</p>
              {exporter.latest
                ? <Link className="pnav-pop-cta pnav-ring" to={`/projects/${encodeURIComponent(exporter.latest.id)}`} onClick={onCloseMenu}><span className="pnav-pop-name">Open {exporter.latest.name || 'your last project'}</span></Link>
                : <Link className="pnav-pop-cta pnav-ring" to="/create/palette" onClick={onCloseMenu}><span>Open Palette</span></Link>}
              {path !== '/projects' && <Link className="pnav-pop-cta pnav-ring" to="/projects" onClick={onCloseMenu}><span>Go to your dashboard</span></Link>}
            </div>
          )}
        </div>
      )}

      {account.pending ? (
        <div className="pnav-pop-wrap pnav-you-wrap">
          <span className="pnav-avatar-slot" aria-hidden="true" />
        </div>
      ) : account.signedIn ? (
        <div className="pnav-pop-wrap pnav-you-wrap">
          <button
            type="button"
            className={'pnav-act pnav-you pnav-avatar-btn' + (account.current ? ' is-active' : '') + (account.pro ? ' is-pro' : '')}
            ref={youRef}
            aria-haspopup={phone ? 'dialog' : undefined}
            aria-expanded={menu === 'account' || !!account.sheetOpen}
            aria-controls={menu === 'account' ? 'pnav-account-pop' : undefined}
            aria-label="Account and settings"
            aria-current={account.current ? 'page' : undefined}
            onClick={() => onToggleMenu('account')}
          >
            <span className="pnav-av pnav-ring" aria-hidden="true">
              {account.avatarUrl && account.avatarUrl !== brokenPhoto ? (
                <img className="pnav-avatar" src={account.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setBrokenPhoto(account.avatarUrl)} />
              ) : (
                <span className="pnav-avatar">{account.initials}</span>
              )}
            </span>
          </button>
          {menu === 'account' && scrim('pnav-account-pop')}
          {menu === 'account' && (
            <div
              className="pop pnav-pop pnav-pop--account"
              ref={youPopRef}
              id="pnav-account-pop"
              role="group"
              aria-label="Account and settings"
              tabIndex={-1}
            >
              {account.menu}
            </div>
          )}
        </div>
      ) : (
        // Signed out, one click opens the sign-in dialog.
        <div className="pnav-pop-wrap pnav-you-wrap">
          <button
            type="button"
            className="pnav-act pnav-you pnav-loginpill pnav-ring"
            ref={youRef}
            aria-haspopup="dialog"
            onClick={(e) => { if (account.offlineNote) e.currentTarget.focus(); setWhyNot(!!account.offlineNote); account.onLogin() }}
            onBlur={() => setWhyNot(false)}
            onKeyDown={(e) => { if (e.key === 'Escape') setWhyNot(false) }}
            {...account.gate}
          >
            Log in
          </button>
          {account.offlineNote && <div className={'pnav-whynot' + (whyNot ? ' is-shown' : '')}>{account.offlineNote}</div>}
        </div>
      )}
    </div>
  )
}
