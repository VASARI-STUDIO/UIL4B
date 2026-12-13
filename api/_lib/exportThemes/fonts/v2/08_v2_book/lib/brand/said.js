// What a customer's project has actually said, and the pages a kit leaves out until it has. One helper for the server (which hands the
// kits empty values for anything unsaid) and for every kit (which reads those values back), so both agree on what "empty" means.
// A sample book has all its copy, so nothing is left out of it.

const text = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const some = (list) => Array.isArray(list) && list.some((x) => x && Object.values(x).some((v) => text(v)));

/** Which kinds of copy a brand holds: { line, about, voice, words, contact } as booleans. */
export function said(b) {
  const c = b?.contact || {};
  return {
    line: !!text(b?.lines?.primary), about: !!text(b?.description),
    voice: some(b?.voice), words: some(b?.words),
    contact: ['name', 'role', 'email', 'phone', 'site'].some((k) => text(c[k])),
  };
}

/** `list` with the ids in `omit` removed from PRO, FREE and every section, then every opener whose section has no page left. */
export function trimList(list, omit) {
  const gone = new Set(omit);
  const left = (ids) => ids.filter((x) => !gone.has(x));
  for (const s of list.SECTIONS) {
    const rest = left(s.ids);
    if (rest.length && rest.every((x) => x.startsWith('open-'))) rest.forEach((x) => gone.add(x));
  }
  return { ...list, PRO: left(list.PRO), FREE: left(list.FREE), SECTIONS: list.SECTIONS.map((s) => ({ ...s, ids: left(s.ids) })).filter((s) => s.ids.length).map((s, i) => ({ ...s, n: i + 1 })) };
}
