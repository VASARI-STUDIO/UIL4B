import { useState, useCallback, useRef, useEffect } from 'react'
import { TOAST_PHONE_CONFIRM_MAX_MS, TOAST_RETURN_MIN_MS, toastDuration } from '../utils/toastDuration'

export function useToast({ listen = true } = {}) {
  const [message, setMessage] = useState('')
  const [type, setType] = useState('success')
  const [visible, setVisible] = useState(false)
  const [action, setAction] = useState(null)
  const timer = useRef(null)
  const lastMs = useRef(0)
  const actionRef = useRef(null)
  // What is on screen, and an action toast (`returns`) waiting behind a plain one that covered it.
  const shown = useRef(null) // { msg, kind, act, until }
  const waiting = useRef(null)
  const covers = useRef(0) // how many sheets are over the page, hiding the toast

  useEffect(() => {
    return () => clearTimeout(timer.current)
  }, [])

  // The clock scales with the message, and an error stays until it is
  // dismissed or six seconds have passed, whichever is later; see
  // utils/toastDuration.js for the numbers.
  const onEnd = useRef(null)
  const present = useCallback((next, ms, end) => {
    onEnd.current = end
    shown.current = { ...next, until: Date.now() + ms }
    setMessage(next.msg)
    setType(next.kind)
    setAction(next.act)
    actionRef.current = next.act
    setVisible(true)
    clearTimeout(timer.current)
    lastMs.current = ms
    if (!covers.current) timer.current = setTimeout(end, ms)
  }, [])

  // The toast on screen is done: bring back an action it covered, else hide.
  const dismiss = useCallback(function end() {
    clearTimeout(timer.current)
    shown.current = null
    const back = waiting.current
    waiting.current = null
    if (back) present(back, back.left, end)
    else setVisible(false)
  }, [present])

  // `options.action` = { label, onAction } puts one action button on the
  // toast (Undo). An action toast holds for TOAST_ACTION_MIN_MS at least, and
  // the clock stops while the pointer or focus is on it (hold/release), so the
  // action cannot vanish under a person who is reaching for it.
  const toast = useCallback((msg, kind = 'success', options = null) => {
    const act = options?.action && typeof options.action.onAction === 'function' ? options.action : null
    // A plain message must not take an action marked `returns` away for good: it comes back after,
    // with the time it had left. A newer action replaces it, as only the last change can be undone.
    // An action that expires with its toast (an undo before a delayed commit) is not marked.
    const now = shown.current
    if (act) waiting.current = null
    else if (now?.act?.returns) waiting.current = { ...now, left: Math.max(TOAST_RETURN_MIN_MS, now.until - Date.now()) }
    const ms = toastDuration(msg, kind, { action: !!act })
    // On a phone the message lies over the header, so a plain confirmation leaves sooner.
    const brief = !act && kind === 'success' && window.matchMedia?.('(max-width: 767px)').matches
    present({ msg, kind, act }, brief ? Math.min(ms, TOAST_PHONE_CONFIRM_MAX_MS) : ms, dismiss)
  }, [present, dismiss])

  // Components with no toast of their own (the header) ask for one with
  //   window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type } }))
  // `detail.action` ({ label, onAction }) adds the action button, and the
  // listener marks `detail.handled` so a sender can tell a toast was shown.
  // `listen: false` is for a caller that shows its own toast on demand.
  useEffect(() => {
    if (!listen) return undefined
    const onToast = (event) => {
      const { message: msg, type: kind, action: act } = event.detail || {}
      if (!msg) return
      event.detail.handled = true
      toast(msg, kind, act ? { action: act } : null)
    }
    window.addEventListener('uil4b:toast', onToast)
    return () => window.removeEventListener('uil4b:toast', onToast)
  }, [toast, listen])

  // A sender whose action no longer applies (a retry for an account that has
  // signed out) takes its own toast down: `detail.onAction` names the action.
  useEffect(() => {
    if (!listen) return undefined
    const onDismiss = (event) => {
      const onAction = event.detail?.onAction
      if (!onAction) return
      if (waiting.current?.act.onAction === onAction) waiting.current = null
      if (actionRef.current?.onAction === onAction && shown.current) dismiss()
    }
    window.addEventListener('uil4b:toast-dismiss', onDismiss)
    return () => window.removeEventListener('uil4b:toast-dismiss', onDismiss)
  }, [dismiss, listen])

  const hold = useCallback(() => { clearTimeout(timer.current) }, [])
  const release = useCallback(() => {
    clearTimeout(timer.current)
    if (!covers.current) timer.current = setTimeout(() => onEnd.current?.(), lastMs.current || 1800)
  }, [])

  // A sheet that hides the page's messages dispatches 'uil4b:toast-cover' with
  // `detail.on` true when it opens and false when it closes. The clock stops
  // while one is open, so a message is still there to read afterwards.
  useEffect(() => {
    const onCover = (event) => {
      covers.current = Math.max(0, covers.current + (event.detail?.on ? 1 : -1))
      if (covers.current) hold()
      else release()
    }
    window.addEventListener('uil4b:toast-cover', onCover)
    return () => window.removeEventListener('uil4b:toast-cover', onCover)
  }, [hold, release])

  return { message, visible, type, action, toast, dismiss, hold, release }
}
