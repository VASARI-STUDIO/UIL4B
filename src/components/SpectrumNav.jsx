import PillNav from './PillNav'

// The marketing pages' header is the app's: one header on every page, drawn by
// PillNav (destinations in data/navigation.js). This stays as the name the
// marketing pages import, so they never hold a second implementation.
export default function SpectrumNav() {
  return <PillNav />
}
