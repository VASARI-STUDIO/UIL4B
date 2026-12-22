// A list that could not be read says so where it would be, with a way to ask again.
export default function LibraryReadFailed({ children, onRetry }) {
  return (
    <div className="lockt-status lockt-status--row" role="alert">
      <div className="lockt-cta-copy"><p className="lockt-cta-body">{children}</p></div>
      <button type="button" className="ui-pill ui-pill-out" onClick={onRetry}>Try again</button>
    </div>
  )
}
