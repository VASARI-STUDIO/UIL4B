// "Export my data" — everything we hold, not everything someone remembered to
// list.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY THIS EXISTS (2026-08-12 account lifecycle audit § A4)
// ─────────────────────────────────────────────────────────────────────────────
// The export iterated a HAND-MAINTAINED list of 15 keys. The app writes roughly
// forty. Measured on a real browser: 16 keys present, 9 of them absent from the
// list and therefore silently missing from a file the user was told was their
// data. `vs-accounts` — email, display name and photo URL for up to five
// accounts — was neither disclosed, exported, nor cleared.
//
// It also read localStorage and nothing else, so for a signed-in user it
// omitted the Firestore profile and `users/{uid}/sync/data`, which is where
// their projects, prompts and current design actually live.
//
// THE RULE: enumerate by PREFIX, never by list. A list is a promise that
// someone will remember to update it, and that promise had already been broken
// nine times. Anything we store is namespaced, so anything namespaced gets
// exported — including keys added after this file was written.
//
// DOM-free: takes plain storage-like objects so the collection rules are
// testable without a browser.

import { ownerPrefix } from './kitEdits/keys.js'

// Edits to an export kit: one key per account, project and kit (kitEdits/keys.js).
const KIT_EDITS = 'kitEdits:'

// Everything else the app writes is namespaced `vs-`. `ab-palette-transfer` is the
// one legacy exception (an A/B palette hand-off predating the convention);
// named explicitly so it cannot be lost, and so the exception is visible.
export const OWNED_PREFIXES = Object.freeze(['vs-', KIT_EDITS])
export const OWNED_EXACT = Object.freeze(['ab-palette-transfer'])

export function isOwnedKey(key) {
  if (typeof key !== 'string' || !key) return false
  return OWNED_EXACT.includes(key) || OWNED_PREFIXES.some((p) => key.startsWith(p))
}

// What each key is for, in plain English. Anything NOT in here is still
// exported and still disclosed — it just shows an honest "not yet described"
// rather than being dropped, which is what the old list-driven version did.
export const KEY_PURPOSES = Object.freeze({
  'vs-lang': { purpose: 'Selected interface language', pii: 'no' },
  'vs-appearance': { purpose: 'Reduced-motion and appearance preferences', pii: 'no' },
  'vs-t': { purpose: 'Selected theme', pii: 'no' },
  'vs-nav-open': { purpose: 'Sidebar category state', pii: 'no' },
  'vs-pinned-tools': { purpose: 'Tools you pinned for quick access', pii: 'no' },
  'vs-pinned-v': { purpose: 'Pinned-tools schema version', pii: 'no' },
  'vs-recent-tools': { purpose: 'Recently used tools list', pii: 'no' },
  'vs-visited': { purpose: 'Which surfaces you have opened before', pii: 'no' },
  // Now also carries an uploaded LOGO, as a data: URI, when one has been added
  // for the brand guidelines export — so this pair became content the user
  // supplied rather than settings the product generated, and the disclosure has
  // to say so. The prefix rule already EXPORTED it the day it existed; what a
  // stale purpose line breaks is the promise that the table explains what is in
  // the file, which is the half people actually read.
  'vs-current-design': { purpose: 'Active palette, fonts, type scale, any logo you uploaded and any name or description you gave your kit', pii: 'local' },
  'vs-projects': { purpose: 'Saved design projects, including any logo, kit name or description you added', pii: 'local' },
  'vs-project-folders': { purpose: 'Project folder organisation', pii: 'local' },
  'vs-project-icons': { purpose: 'Icons saved into projects', pii: 'local' },
  'vs-custom-icons': { purpose: 'Icons you customised and saved', pii: 'local' },
  'vs-recent-icons': { purpose: 'Recently viewed icons', pii: 'no' },
  'vs-icon-stroke': { purpose: 'Icon stroke-width preference (pre-2.8 viewBox units)', pii: 'no' },
  'vs-icon-stroke-px': { purpose: 'Icon stroke-width preference, in pixels', pii: 'no' },
  'vs-icon-download-format': { purpose: 'Icon download format (SVG or PNG scale)', pii: 'no' },
  'vs-icon-copy-day': { purpose: 'Daily icon copy counter', pii: 'no' },
  'vs-prompts': { purpose: 'Your AI prompt library', pii: 'local' },
  'vs-saved-prompt-ids': { purpose: 'Community prompts you saved', pii: 'no' },
  'vs-prompt-tab': { purpose: 'Last prompt library tab', pii: 'no' },
  'vs-community-submissions': { purpose: 'Designs submitted from this browser', pii: 'local' },
  'vs-community-saves': { purpose: 'Community designs you saved', pii: 'no' },
  'vs-community-handle': { purpose: 'Your public community handle', pii: 'local' },
  'vs-palette-history': { purpose: 'Palette Builder recovery history', pii: 'no' },
  'vs-palette-likes': { purpose: 'Palettes you liked', pii: 'no' },
  'vs-palette-session-seed': { purpose: 'Palette shuffle seed for this session', pii: 'no' },
  'vs-gradient-likes': { purpose: 'Gradients you liked', pii: 'no' },
  'vs-gradient-submissions': { purpose: 'Gradients an earlier visit left in this browser, waiting to be kept with an account', pii: 'local' },
  'vs-gradient-keep-dismissed': { purpose: 'Whether you answered "Not mine" to keeping this browser’s gradients, this tab session', pii: 'no' },
  'vs-pending-save': { purpose: 'A project name held while you sign up, so Save can reopen afterwards (this tab only)', pii: 'local' },
  'vs-state-shades': { purpose: 'Cached state colour shades', pii: 'no' },
  'vs-gf-catalog': { purpose: 'Cached Google Fonts catalogue', pii: 'no' },
  'vs-preview-device': { purpose: 'Preview device preference', pii: 'no' },
  'vs-preview-rounding': { purpose: 'Preview corner-rounding preference', pii: 'no' },
  'vs-profile-cache': { purpose: 'Cached copy of your profile', pii: 'yes' },
  // Holds an email address, display name and photo URL for up to five accounts,
  // so it is disclosed, exported for the account it belongs to, removed by
  // "Clear local data", and forgotten at sign-out unless the person turned on
  // "Remember accounts on this device".
  'vs-accounts': { purpose: 'Email, name and photo of up to five accounts used here. Cleared at sign-out unless remembered', pii: 'yes' },
  'vs-remember-device': { purpose: 'Whether to keep the accounts used on this device after you sign out', pii: 'no' },
  'vs-signed-out': { purpose: 'A random value that changes when someone signs out here', pii: 'no' },
  'vs-google-returning': { purpose: 'Whether you have signed in with Google before', pii: 'no' },
  'vs-onboarded': { purpose: 'Whether you completed onboarding', pii: 'no' },
  'vs-previous-design': { purpose: 'Unsaved work put aside so Undo can bring it back; cleared at sign-out', pii: 'local' },
  'vs-previous-designs': { purpose: 'Older unsaved work waiting behind the one put aside; cleared at sign-out', pii: 'local' },
  'vs-resume-after-onboarding': { purpose: 'Where to send you after onboarding', pii: 'no' },
  'vs-sessions': { purpose: 'Local session history used for your own usage stats', pii: 'local' },
  'vs-analytics': { purpose: 'Local, in-browser usage counters', pii: 'local' },
  'vs-design-analytics': { purpose: 'Local counters about designs you have built', pii: 'local' },
  'vs-feedback': { purpose: 'Feedback drafts written in this browser', pii: 'local' },
  'vs-draft-seo-meta': { purpose: 'SEO Inspector page details you are typing, for this tab only', pii: 'local' },
  'vs-draft-seo-schema': { purpose: 'SEO Inspector structured data you are typing, for this tab only', pii: 'local' },
  'vs-draft-seo-content': { purpose: 'SEO Inspector page copy you are checking, for this tab only', pii: 'local' },
  'vs-draft-type-scale': { purpose: 'Type Scale settings a project does not store (mobile sizes, steps, rounding), for this tab only', pii: 'no' },
  'vs-draft-feedback': { purpose: 'The feedback message you are typing, for this tab only, until it is sent', pii: 'local' },
  'vs-draft-onboarding': { purpose: 'The colour, fonts and project name you are choosing while setting up, for this tab only, until you finish', pii: 'local' },
  'vs-draft-owner': { purpose: 'Which account the drafts in this tab belong to, so they go when you sign out', pii: 'local' },
  'vs-emoji-tone': { purpose: 'Chosen emoji skin tone', pii: 'no' },
  'vs-font-view': { purpose: 'Font Gallery list or grid view', pii: 'no' },
  'vs-font-compare': { purpose: 'Fonts picked for comparing in the Font Gallery', pii: 'no' },
  'vs-usage': { purpose: 'AI generations used, per tool per day', pii: 'no' },
  'vs-uikit-guide': { purpose: 'Whether you are part-way through the brand kit walkthrough', pii: 'no' },
  'vs-current-design-at': { purpose: 'When your working design last changed, so the brand kit asks whether to carry on after a long gap', pii: 'no' },
  'vs-kit-session': { purpose: 'Whether the brand kit question was already answered in this tab', pii: 'no' },
  'vs-uikit-guide-at': { purpose: 'When you last used a step of the brand kit walkthrough, so an old one stops showing', pii: 'no' },
  // `vs-uib-intro-dismissed` was here. Its only writer was src/pages/UIBuilder.jsx,
  // deleted in the 2026-09-06 dead-source sweep (no importer, no route, absent
  // from every sourcemap in a production build). A purpose entry for a key
  // nothing writes is the same shape of stale record as an allowlist entry that
  // outlives what it excused: it never fires, so it cannot announce itself, and
  // it makes the privacy table describe storage this app does not use.
  // Nothing else reads the key, so no describeKey() caller loses an answer —
  // stemOf() would fall through to the undescribed path only if a browser still
  // held the value, and the export's `vs-mystery` case already covers that.
  'vs-info-intro': { purpose: 'Info page intro dismissal state', pii: 'no' },
  'vs-palette-coach': { purpose: 'Whether you have dismissed the first-palette tips on the Palette Builder, synced to your account', pii: 'no' },
  'vs-admin-unlocked': { purpose: 'Admin panel access flag', pii: 'no' },
  'vs-chunk-reload': { purpose: 'Guard against a reload loop after a deploy', pii: 'no' },
  'vs-gradient-shuffle-filters': { purpose: 'Gradient Shuffle settings for this tab session', pii: 'no' },
  'vs-gradient-locks': { purpose: 'Gradient type and angle locks for this tab session', pii: 'no' },
  'vs-billing-dismissed': { purpose: 'Billing notices dismissed this session', pii: 'no' },
  'vs-recent-exports': { purpose: 'Files you exported recently (name, type, size, tool, time), synced to your account', pii: 'local' },
  'vs-sync-meta': { purpose: 'Which account this browser’s copy belongs to, and when each setting last changed', pii: 'no' },
  'ab-palette-transfer': { purpose: 'Palette handed between tools', pii: 'no' },
})

// Dated and per-item keys (`vs-usage-alt-text-2026-08-12`,
// `vs-billing-dismissed:payment:123`) share a stem. Describing the stem means a
// new day or a new invoice does not create an undescribed key.
function stemOf(key) {
  if (KEY_PURPOSES[key]) return key
  const colon = key.indexOf(':')
  if (colon > 0 && KEY_PURPOSES[key.slice(0, colon)]) return key.slice(0, colon)
  // Strip a trailing -YYYY-MM-DD, then try progressively shorter dashed stems.
  const dateless = key.replace(/-\d{4}-\d{2}-\d{2}$/, '')
  if (KEY_PURPOSES[dateless]) return dateless
  const parts = dateless.split('-')
  for (let i = parts.length; i > 1; i--) {
    const candidate = parts.slice(0, i).join('-')
    if (KEY_PURPOSES[candidate]) return candidate
  }
  return null
}

export function describeKey(key) {
  if (key.startsWith(KIT_EDITS)) return { key, purpose: 'Words and pages you changed in an export kit', pii: 'yes' }
  const stem = stemOf(key)
  if (stem) return { key, ...KEY_PURPOSES[stem] }
  // Honest fallback. An undescribed key is a documentation gap, not a reason to
  // hide it from the person whose data it is.
  return { key, purpose: 'Not yet described, but included in full in your export', pii: 'unknown' }
}

// Pull every owned key out of a Storage-like object. Values are parsed when
// they are JSON so the export is readable rather than a wall of escaped
// strings; anything else is kept verbatim.
export function collectStorage(storage) {
  const out = {}
  if (!storage) return out
  let length
  try { length = storage.length } catch { return out }
  for (let i = 0; i < length; i++) {
    let key
    try { key = storage.key(i) } catch { continue }
    if (!isOwnedKey(key)) continue
    let raw
    try { raw = storage.getItem(key) } catch { continue }
    if (raw === null) continue
    try { out[key] = JSON.parse(raw) } catch { out[key] = raw }
  }
  return out
}

// Keys to remove for "Clear local data". Everything owned EXCEPT the ones whose
// removal would log the user out or lose an entitlement — clearing preferences
// should not sign you out of your own account. The remembered-accounts list
// (`vs-accounts`) is NOT an exception: it holds other people's email addresses
// and photos, and Clear local data is the way to remove them from this browser.
export const CLEAR_EXCEPTIONS = Object.freeze(['vs-admin-unlocked', 'vs-onboarded'])

export function keysToClear(storage) {
  return Object.keys(collectStorage(storage)).filter((k) => !CLEAR_EXCEPTIONS.includes(k))
}

// Browser keys that hold OTHER accounts' details are not part of this
// account's file. `vs-accounts` is the device's list of remembered accounts
// (email, name, photo for each, including this one, whose details are already
// in `account`). `vs-profile-cache` is the profile cache keyed by uid, so only
// the entry for the signed-in uid is kept; signed out, there is no account to
// keep an entry for. Clearing and counting still use collectStorage, which sees
// every owned key.
export const OTHER_ACCOUNT_KEYS = Object.freeze(['vs-accounts', 'vs-profile-cache'])

export function withoutOtherAccounts(store, uid) {
  const out = { ...store }
  const withheld = []
  for (const key of OTHER_ACCOUNT_KEYS) {
    if (!(key in out)) continue
    const mine = key === 'vs-profile-cache' && uid && out[key] && typeof out[key] === 'object'
      ? out[key][uid]
      : undefined
    if (mine !== undefined) out[key] = { [uid]: mine }
    else { delete out[key]; withheld.push(key) }
  }
  // another account's kit edits: left out, and said once without its id
  for (const key of Object.keys(out)) {
    if (!key.startsWith(KIT_EDITS) || key.startsWith(ownerPrefix(uid)) || key.startsWith(ownerPrefix(null))) continue
    delete out[key]
    if (!withheld.includes('kitEdits')) withheld.push('kitEdits')
  }
  return { store: out, withheld }
}

// The finished export object.
//
// `firestore` and `account` are null for a signed-out user, and the file says
// so explicitly rather than omitting the section — "no server data" and "we
// didn't look" must not be indistinguishable in something someone may rely on.
// Keys left out because they hold other accounts' details are listed in
// `about.withheldKeys`, for the same reason.
export function buildExport({ local: rawLocal = {}, session: rawSession = {}, firestore = null, account = null, now = new Date() } = {}) {
  const uid = account?.uid || null
  const { store: local, withheld: withheldLocal } = withoutOtherAccounts(rawLocal, uid)
  const { store: session, withheld: withheldSession } = withoutOtherAccounts(rawSession, uid)
  const withheldKeys = [...new Set([...withheldLocal, ...withheldSession])].sort()
  const keys = [...new Set([...Object.keys(local), ...Object.keys(session)])].sort()
  return {
    exportedAt: now.toISOString(),
    format: 'uil4b-data-export/2',
    about: {
      description: 'Everything UI L4B holds about you, from this browser and from our server.',
      browserKeys: keys.length,
      includesServerData: !!firestore || !!account,
      withheldKeys,
    },
    // The what-and-why table, generated from the keys actually present rather
    // than from a list someone has to remember to update.
    disclosure: keys.map(describeKey),
    account,
    server: firestore,
    browser: { local, session },
  }
}
