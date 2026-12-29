// Where a person's kit edits sit in localStorage. Apart from the store so sign-out can find them without loading the kits.
export const SIGNED_OUT = 'anon'
export const NO_PROJECT = 'none'
const ID = /^[A-Za-z0-9_-]{1,128}$/
const idOr = (v, other) => (typeof v === 'string' && ID.test(v) ? v : other)

/** Every key of one account starts with this (sign-out with "discard" removes them). */
export const ownerPrefix = (uid) => `kitEdits:${idOr(uid, SIGNED_OUT)}:`
export const storageKey = (uid, projectId, kit) => `${ownerPrefix(uid)}${idOr(projectId, NO_PROJECT)}:${kit}`
