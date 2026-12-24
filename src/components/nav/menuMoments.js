export const HOVER_FINE = '(hover: hover) and (pointer: fine)'
export const INTENT_MS = 80

export function finePointer() {
  return typeof window !== 'undefined' && !!window.matchMedia?.(HOVER_FINE).matches
}
