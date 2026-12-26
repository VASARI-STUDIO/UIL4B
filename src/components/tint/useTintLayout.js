import useMediaQuery from '../../hooks/useMediaQuery'

// em, so a larger default text size gets the roomier layout. Text enlarged by the phone or the browser alone
// moves no media query, so `big` steps the layout down once more.
export default function useTintLayout(big) {
  const wide = useMediaQuery('(min-width: 68.75em)')
  const mid = useMediaQuery('(min-width: 48em)')
  const layout = wide ? 'desk' : mid ? 'tab' : 'phone'
  return big ? { desk: 'tab', tab: 'phone', phone: 'phone' }[layout] : layout
}
