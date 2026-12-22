import { useCloseOnBack } from './useCloseOnBack.js'

// Makes the system Back button close a full-screen dialog instead of leaving
// the page. It is useCloseOnBack, so it shares the one overlay stack, with a
// `dialogBack` marker on its history entry for callers that look for it.
const MARK = { dialogBack: 1 }

export default function useBackClosesDialog(active, onClose) {
  useCloseOnBack(active, onClose, MARK)
}
