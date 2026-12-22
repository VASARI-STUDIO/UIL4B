// The covers a person can choose between, by stored id. Kept apart from the drawing so the
// project store can check a choice without loading it.
export const KIND = Object.freeze({
  split: 'Spread',
  page: 'Title page',
  type: 'Type',
  fields: 'Colour blocks',
  letter: 'Initial',
  poster: 'Full name',
  crop: 'Big name',
})

/** A stored cover value, or null (the automatic choice) for anything unknown. */
export const coverChoice = (value) => (typeof value === 'string' && Object.hasOwn(KIND, value) ? value : null)
