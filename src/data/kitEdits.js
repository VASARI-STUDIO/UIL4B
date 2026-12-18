// Held off until the kitEdits rules are in: against the old rules every write to
// users/{uid}/projects/{projectId}/kitEdits/{kitId} is refused. While false, a person's
// kit edits stay in this browser only. `npm run apply:gated` flips it to true together
// with the rules patch (docs/design/kit-edits-rules.patch, scripts/gated-patches.mjs).
export const KIT_EDITS_SYNC_ENABLED = false
