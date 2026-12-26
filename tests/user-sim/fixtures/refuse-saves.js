// A save fails when this device is offline and its browser store is full or blocked: online, the app holds the
// project and sends it to the account. Both are true here until told otherwise.
export const refuseSaves = (page, refuse = true) => page.evaluate((on) => {
  if (!window.__realSetItem) window.__realSetItem = Storage.prototype.setItem
  const real = window.__realSetItem
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => !on })
  Storage.prototype.setItem = on
    ? function setItem(key, value) {
      if (key.startsWith('vs-projects')) throw new DOMException('refused', 'QuotaExceededError')
      return real.call(this, key, value)
    }
    : real
}, refuse)
