// Two devices signed in to one account, for the saved-project tests (unit, and on the emulator).
// `sync` is src/utils/projectSync.js; `fs` is any Firestore with the methods it calls.

/** The sync code as it was before covers: an app somebody has not reloaded since. `source` is projectSync.js. */
export async function beforeCovers(source) {
  const older = source.replace(/, cover: 'coverAt'/, '')
  if (older === source) throw new Error('projectSync.js no longer names the cover the way this expects')
  return import(`data:text/javascript;base64,${Buffer.from(older).toString('base64')}`)
}

// Relative to today: old delete notes are pruned.
const DAY = Date.now() - 10 * 3600_000
export const T = (n) => new Date(DAY + n * 3600_000).toISOString()
export const OFFLINE = () => Object.assign(new Error('the client is offline'), { code: 'unavailable' })
export const base = () => ({ id: 'p', name: 'A', design: { v: 'OLD' }, createdAt: T(0), updatedAt: T(1) })

/** What a person can change without touching the design. */
export const CHANGES = {
  rename: { name: 'B', make: (d, at) => d.change({ name: 'B' }, ['name'], at), check: (p) => { if (p.name !== 'B') throw new Error(`name is ${p.name}`) } },
  archive: { make: (d, at) => d.change({ archived: true }, ['archived'], at), check: (p) => { if (!p.archived) throw new Error('not archived') } },
  icon: { make: (d, at) => d.change({ icon: 'star', iconAt: at }), check: (p) => { if (p.icon !== 'star') throw new Error(`icon is ${p.icon}`) } },
  cover: { make: (d, at) => d.change({ cover: 'fields', coverAt: at }), check: (p) => { if (p.cover !== 'fields') throw new Error(`cover is ${p.cover}`) } },
  colour: { make: (d, at) => d.change({ savedColors: [{ hex: '#112233' }], colorsAt: at }), check: (p) => { if (p.savedColors?.[0]?.hex !== '#112233') throw new Error('colour lost') } },
}

/** `theirs` is the sync code device b runs, when it is not the same version. */
export async function twoDevices(fs, sync, seed = [base()], uid = 'u', theirs = sync) {
  const now = Date.now()
  const device = (sync) => ({
    list: [], notes: {}, stored: new Map(), removed: [],
    change(patch, parts, at) {
      this.list = this.list.map((p) => ({ ...p, ...patch, ...(parts ? sync.stampParts(p, parts, at) : null) }))
    },
    edit(v, at) { this.change({ design: { v } }, ['design'], at) },
    remove(at) { this.notes = { p: sync.deleteStamp(this.list[0], at) }; this.list = [] },
    reload() { this.list = JSON.parse(JSON.stringify(this.list)); this.stored = new Map() },
    take(list, tombstones) {
      const merged = sync.mergeProjects(this.list, list, { localTombstones: this.notes, remoteTombstones: tombstones })
      this.list = merged.list
      this.notes = merged.tombstones
      this.removed.push(...merged.removed)
    },
    async pull() {
      const remote = await sync.pullRemoteProjects(fs, uid, { now })
      this.stored = remote.stored
      this.take(remote.list, remote.tombstones)
    },
    async push() {
      const result = await sync.writeRemoteProjects(fs, uid, { list: this.list, tombstones: this.notes, stored: this.stored, now })
      if (result.stored) this.stored = result.stored
      if (result.settled) this.take(result.settled.list, result.settled.tombstones)
      return result
    },
  })
  const [a, b, third] = [device(sync), device(theirs), device(sync)]
  a.list = seed
  await a.push(); await a.pull(); await b.pull()
  return { a, b, third, account: () => sync.pullRemoteProjects(fs, uid, { now }) }
}
