// Where the Google One Tap prompt may load: nowhere.
//
// One Tap needs Google's sign-in script (accounts.google.com/gsi/client) on the
// page before it can show anything, so offering it meant sending a signed-out
// visitor's IP address and browser details to Google, and setting Google's own
// cookie, on a plain page view. For visitors in the EU and UK that needs
// consent first, and the prompt is not worth a consent bar of its own.
//
// "Continue with Google" does not use this script. It opens Firebase's own
// sign-in popup, which loads Google's code only after the click, so signing up
// with Google is unchanged; only the automatic prompt is gone, for everyone.
//
// Leave this list empty. Adding a route puts the script back on that page for
// every signed-out visitor, and needs a consent choice first.
export const ONE_TAP_ROUTES = Object.freeze([])

/** Whether One Tap may mount on `pathname` (case and trailing slash ignored). */
export function oneTapAllowed(pathname) {
  const path = String(pathname || '').toLowerCase().replace(/\/+$/, '') || '/'
  return ONE_TAP_ROUTES.includes(path)
}
