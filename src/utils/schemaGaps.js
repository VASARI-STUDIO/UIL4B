// What structured data still needs before it says anything, as one line for the
// page, or null when it is ready to copy. `f.url` is the checked address: empty
// when what was typed is not a full web address.

const has = (v) => typeof v === 'string' && v.trim() !== ''

export function schemaMissing(type, f, faqs = []) {
  switch (type) {
    case 'WebSite':
      if (!has(f.name)) return 'Add the site name to copy this.'
      return has(f.url) ? null : 'Add the site\u2019s web address to copy this.'
    case 'Organization':
      return has(f.name) ? null : 'Add the organisation name to copy this.'
    case 'LocalBusiness':
      if (!has(f.name)) return 'Add the business name to copy this.'
      return has(f.streetAddress) || has(f.addressLocality) ? null : 'Add the address to copy this.'
    case 'Article':
      return has(f.name) ? null : 'Add the headline to copy this.'
    case 'FAQPage':
      return faqs.some((x) => has(x.q) && has(x.a)) ? null : 'Add a question and its answer to copy this.'
    default:
      return null
  }
}
