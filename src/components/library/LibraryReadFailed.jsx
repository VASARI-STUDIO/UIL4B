import useTryAgain from '../../hooks/useTryAgain'

// A list that could not be read says so where it would be, with a way to ask again.
export default function LibraryReadFailed({ children, onRetry, id }) {
  const { busy, tries, run } = useTryAgain(onRetry)
  return (
    <div id={id} className="lockt-status lockt-status--row" role="alert">
      <div className="lockt-cta-copy"><p key={tries} className="lockt-cta-body">{children}</p></div>
      <button type="button" className="ui-pill ui-pill-out" aria-disabled={busy || undefined} onClick={run}>{busy ? 'Trying…' : 'Try again'}</button>
    </div>
  )
}
